#!/usr/bin/env bash
set -euo pipefail
umask 077

mode=${1:?Pass clean, upgrade, or captcha-fail}
case "$mode" in clean|upgrade|captcha-fail) ;; *) exit 2 ;; esac
if [[ $(uname -s) != Linux ]]; then
  echo 'This test requires a Linux runner with a local Docker engine.' >&2
  exit 2
fi

repo=$(git rev-parse --show-toplevel)
cd "$repo"
baseline=d36eba8aa613502e2ff813bf556387497a275b70
structural=false
if [[ -f supabase/tests/phase04_integrity.sql ]]; then structural=true; fi
if [[ "$mode" == upgrade && "$structural" != true ]]; then
  echo 'The upgrade scenario requires the structural branch.' >&2
  exit 2
fi

docker_host=${DOCKER_HOST:-$(docker context inspect --format '{{.Endpoints.docker.Host}}')}
if [[ -n "${DOCKER_CONTEXT:-}" ]]; then
  docker_host=$(docker context inspect --format '{{.Endpoints.docker.Host}}' "$DOCKER_CONTEXT")
fi
if [[ "$docker_host" != unix://* ]]; then
  echo 'Use a local Docker Unix socket for the disposable stack.' >&2
  exit 2
fi
docker info --format '{{.OSType}}' | grep -qx linux
sandbox=$(mktemp -d "${RUNNER_TEMP:-/tmp}/novelo-ci.XXXXXXXX")
project_id="novelo-ci-$(basename "$sandbox" | cut -d . -f 2 | tr '[:upper:]' '[:lower:]')"
container="supabase_db_$project_id"
cli=(npx --yes supabase@2.113.0 --workdir "$sandbox")

cleanup() {
  local code=$?
  trap - EXIT
  if ! "${cli[@]}" stop --project-id "$project_id" --no-backup >/dev/null 2>&1; then
    echo 'Supabase CLI could not clean up the disposable project.' >&2
    if [[ "$code" == 0 ]]; then code=1; fi
  fi
  rm -rf -- "$sandbox"
  exit "$code"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

mkdir -p "$sandbox/supabase"
# Copy only tracked configuration and migrations. The historical seed path had no file.
sed -e "s/^project_id = .*/project_id = \"$project_id\"/" \
    -e '/^\[db\.seed\]/,/^\[/{s/^enabled = true/enabled = false/;s/^sql_paths = .*/sql_paths = []/;}' \
    -e '/^\[auth\.email\]/,/^\[/{s/^enable_signup = false/enable_signup = true/;}' \
    supabase/config.toml > "$sandbox/supabase/config.toml"

# These are Cloudflare's documented public test secrets, applied only to this
# mode-077 disposable CI project. The application and production configuration
# remain untouched.
captcha_secret=1x0000000000000000000000000000000AA
if [[ "$mode" == captcha-fail ]]; then
  captcha_secret=2x0000000000000000000000000000000AA
fi
cat >> "$sandbox/supabase/config.toml" <<EOF

[auth.captcha]
enabled = true
provider = "turnstile"
secret = "$captcha_secret"
EOF

if [[ "$mode" == upgrade ]]; then
  git archive "$baseline" supabase/migrations | tar -xf - -C "$sandbox"
else
  cp -R supabase/migrations "$sandbox/supabase/"
fi

# Status contains keys for this disposable instance. Never print or upload the file.
if ! "${cli[@]}" start > "$sandbox/start.log" 2>&1; then
  echo 'The disposable Supabase stack did not start. Check Docker and the local stack ports.' >&2
  exit 1
fi
psql_local() {
  docker exec -i "$container" psql -X -qAt -U postgres -d postgres -v ON_ERROR_STOP=1 "$@"
}
migration_count() {
  psql_local -c 'select count(*) from supabase_migrations.schema_migrations'
}
expected_migration_count=$(find supabase/migrations -maxdepth 1 -type f -name '*.sql' -print | wc -l | tr -d ' ')
test "$(psql_local -c 'show server_version_num')" -ge 170000
test "$(psql_local -c 'show server_version_num')" -lt 180000

if [[ "$mode" == captcha-fail ]]; then
  test "$(migration_count)" -eq "$expected_migration_count"
  "${cli[@]}" status -o json > "$sandbox/status.json"
  NOVELO_CI_CAPTCHA_MODE=always-fail \
    node scripts/ci/lead-metric-rls.integration.mjs "$sandbox/status.json" "$container"
  exit 0
fi

application=$repo
if [[ "$mode" == upgrade ]]; then
  test "$(migration_count)" -eq 18
  # This file contains local keys, so keep it inside the mode-077 disposable sandbox.
  "${cli[@]}" status -o json > "$sandbox/pre-upgrade-status.json"
  node scripts/ci/report-deletion.integration.mjs prepare-legacy "$sandbox/pre-upgrade-status.json" "$container"
  psql_local < supabase/tests/fixtures/phase04-upgrade.sql
  cp supabase/migrations/*.sql "$sandbox/supabase/migrations/"
  "${cli[@]}" migration up --local
  application="$sandbox/rollback-app"
  mkdir -p "$application"
  git archive "$baseline" | tar -xf - -C "$application"
  npm ci --prefix "$application" --no-audit --no-fund
fi

if [[ "$structural" == true ]]; then
  test "$(migration_count)" -eq "$expected_migration_count"
  psql_local -c "set phase04.storage_metadata_fixture = 'off'" -f - < supabase/tests/phase04_integrity.sql >/dev/null
  echo 'Phase 04 PostgreSQL assertions passed.'
else
  test "$(migration_count)" -eq 18
fi

"${cli[@]}" status -o json > "$sandbox/status.json"
if [[ "$structural" == true ]]; then
  node scripts/ci/client-deletion.integration.mjs "$sandbox/status.json" "$container"
  psql_local < scripts/ci/client-deletion-audit.integration.sql
  node scripts/ci/report-deletion.integration.mjs validate "$sandbox/status.json" "$container"
  NOVELO_CI_CAPTCHA_MODE=always-pass \
    node scripts/ci/lead-metric-rls.integration.mjs "$sandbox/status.json" "$container"
  node scripts/ci/demo-readonly.integration.mjs "$sandbox/status.json" "$container"
fi
node scripts/ci/supabase-integration.mjs "$sandbox/status.json" "$container" "$structural" "$mode" "$application"
