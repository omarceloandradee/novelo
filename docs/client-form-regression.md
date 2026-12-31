# Client form initialization regression

The browser check requires Node 22, Playwright with Chromium, a disposable
local Supabase stack, a local Novelo server configured for that stack, and an
active synthetic user and synthetic client. It must not target real data. It
uses the configured Turnstile test keys through the normal login flow.

Set the following environment variables before running
`node scripts/ci/client-form.browser.mjs`:

- `NOV_PLAYWRIGHT`: absolute path to the installed Playwright package directory.
- `NOV_BASE_URL`: loopback application origin, such as `http://127.0.0.1:3000`.
- `NOV_TEST_EMAIL` and `NOV_TEST_PASSWORD`: synthetic account credentials.
- `NOV_CLIENT_PATH`: synthetic client path, `/clientes/<uuid>`.

The script edits that client and persists a synthetic name. It checks the
server-rendered disabled controls without JavaScript, holds local JavaScript
requests to examine the initializing form, attempts an early submission, and
then verifies rapid typing, URL integrity, and the persisted name after
reopening the form. It releases the held requests before proceeding.

Run against each relevant schema and branch. A development-server pass is not
a production-build pass. This check is separate from `npm test` and the
existing hosted workflow; it requires its own local Playwright installation
and disposable services.
