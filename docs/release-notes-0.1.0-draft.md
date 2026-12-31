# Novelo 0.1.0 — draft release notes

> Draft only. No GitHub Release has been created.

## Included

- Rebranded Novelo application with light and dark themes, responsive navigation, dashboard period filtering, and monthly report history.
- Client portfolio, platform and lead-source configuration, custom metrics, and client activation/deactivation.
- Monthly report creation, metric entry, comparisons, publication, and consolidated reports.
- Public monthly and consolidated report pages with revocable links.
- A4 landscape browser-print layouts for PDF export.
- Read-only, synthetic-data Novelo Demo hosted separately from operational infrastructure.
- Authentication protections with Supabase Auth and Cloudflare Turnstile, RLS-based data boundaries, transactional report deletion audit records, and retryable client-logo cleanup.

## Verification

- GitHub Actions for `ce39a14e04d51bdfb7146295e8fbfe680ccf24c3` completed successfully. The `quality` and `Supabase integration` jobs passed.
- CI covered ESLint, TypeScript, unit tests, production build, dependency audits, clean and upgrade migration paths, integration checks, and isolated CAPTCHA rejection behavior.

## Scope and limitations

- Platform and lead values are entered in Novelo; direct third-party platform API integrations are not included.
- PDF files are produced through the browser print dialog and are not generated or stored server-side.
- The demonstration uses synthetic data and a database-enforced read-only visitor profile.
- Public repository visibility and licensing remain unapproved.
- Current screenshots of the hosted demonstration are stored in `docs/screenshots/`; they contain fictional records.
- Before any future repository visibility change, the owner must confirm how to handle the historical author email in Git commit metadata. No history rewrite is included.
