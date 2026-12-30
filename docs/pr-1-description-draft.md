# Draft description for PR #1

**Title:** Novelo rebranding and pre-production hardening

## Summary

- Consolidates the approved Novelo identity and workflows for dashboard, clients, monthly reports, consolidated reports, public report views, and browser-based PDF printing.
- Enforces client and report lifecycle rules in PostgreSQL RPCs, constraints, and RLS, including transactional report-deletion audit records and retryable Storage cleanup.
- Adds synthetic read-only visitor access for the separately hosted Novelo Demo.
- Keeps the Demo Vercel and Supabase projects separate from operational infrastructure and uses fictional records only.
- Disables automatic Vercel Git deployments for `feat/novelo-rebranding` while preserving the operational `main` branch configuration.
- Adds English and Portuguese project documentation, current Novelo Demo screenshots under `docs/screenshots/`, and draft release notes. Captures use fictional demo records.

## Security and data boundaries

- Internal authentication uses Supabase Auth and Cloudflare Turnstile.
- Data access is protected by RLS and server/database authorization checks; visitor write permissions are denied by the Demo read-only profile.
- Public report routes use revocable opaque tokens rather than direct anonymous table reads.
- No production database migration or deployment is included in this PR.

## Validation

Latest CI for head `ce39a14e04d51bdfb7146295e8fbfe680ccf24c3` passed on GitHub Actions run [52683938261](https://github.com/omarceloandradee/novelo/actions/runs/52683938261):

- `quality`: locked install, ESLint, TypeScript, unit tests, production build, and full/production dependency audits.
- `Supabase integration`: clean migration install, upgrade from migration 18 to current, integration and application smoke checks, and isolated Turnstile rejection behavior.

This PR remains a draft for review. Do not merge or deploy as part of this change.

Before any future change to repository visibility, the owner must confirm how to handle the historical author email in Git commit metadata. No history rewrite or email replacement is included in this PR.
