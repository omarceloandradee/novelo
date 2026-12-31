# Novelo

Novelo is a marketing-reporting platform for managing client portfolios, monthly performance reports, consolidated reports, and controlled public sharing.

[Open the hosted demonstration](https://novelo-demo.vercel.app)

> The demonstration uses fictional data and a read-only visitor profile. It is hosted separately from the operational environment.

## Product scope

- Dashboard with period selection, monthly indicators, and six-month report history.
- Client portfolio with client profiles, platform and lead-source configuration, and report metrics.
- Monthly report creation, metric entry, period comparison, completion, and publication.
- Consolidated reports built from published monthly reports, including frozen published payloads.
- Token-based public views for monthly and consolidated reports.
- Browser-based PDF export using the report print layouts.
- Light and dark themes, responsive layouts, and a read-only demonstration visitor flow.

Platform values are entered and managed in Novelo. Direct integrations with social, advertising, analytics, or CRM APIs are outside the current scope.

## Technology

- Next.js 16 App Router, React 19, and TypeScript.
- Tailwind CSS 4, shadcn/ui, Radix UI, and Lucide icons.
- Supabase Auth, PostgreSQL, Storage, Row Level Security (RLS), and database RPCs.
- React Hook Form and Zod for form state and validation.
- Recharts for dashboard and report visualizations.
- Playwright for browser-level integration checks.
- Supabase CLI migrations; the repository currently contains 26 ordered migrations.

## Architecture

The application is organized around the Next.js App Router. Server-rendered routes load authorized data through the Supabase server client; client components handle interactive forms, filters, charts, and theme selection. Server Actions call narrowly scoped database RPCs for operations that require transaction boundaries.

The database stores clients, configured platforms, metric definitions, lead sources, reports, report snapshots, consolidated reports, and public-link records. Report creation copies the active client configuration into report-owned rows so later client configuration changes do not rewrite historical reports. Consolidated publication stores a frozen payload.

```text
src/app/                 Route handlers and pages
src/components/          Shared UI and domain components
src/lib/                 Supabase clients, queries, actions, and domain helpers
src/types/               Generated and application TypeScript types
supabase/migrations/     Ordered database schema and policy changes
scripts/ci/              Disposable-stack integration and migration checks
```

## Security and environment separation

- Internal sign-in uses Supabase Auth with email and password, protected by Cloudflare Turnstile.
- Authorization is enforced by server-side checks, restricted RPCs, database constraints, and RLS. Hiding controls in the interface is not the authorization boundary.
- Public report access uses opaque, revocable tokens. Anonymous roles do not receive direct table access to report records or public-link records.
- Client and report deletion operations enforce their dependency rules in the database. Report deletion records are audited transactionally. Logo cleanup uses a retryable Storage outbox and confirms object absence.
- The demonstration has its own Vercel project and Supabase project. Its records are fictional; visitors receive read-only access enforced by the database. Operational credentials and data are not used by the demonstration.
- Browser-exposed environment variables are limited to the Supabase URL, a publishable/anonymous key, and the Turnstile site key. Never put a Supabase `service_role` key, Turnstile secret, database password, or other privileged value in a `NEXT_PUBLIC_*` variable or in Git.

## Local development

Requirements: Node.js 22, npm, and Docker Desktop for the local Supabase stack.

```bash
npm ci
npx supabase@2.113.0 start
```

Apply the migrations to the local database only:

```bash
npx supabase@2.113.0 db reset
```

This command replaces data in the local Supabase database. Use it only for the local synthetic stack and never add `--linked`.

Create an ignored local environment file:

```powershell
Copy-Item .env.example .env.local
```

Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and `NEXT_PUBLIC_TURNSTILE_SITE_KEY` to values for the **local synthetic stack only**. Obtain the local API URL and public key from the local Supabase CLI status output; do not copy its service-role key. Configure matching Cloudflare Turnstile test credentials in the local Auth stack when testing authentication. Do not disable CAPTCHA to make sign-in pass.

Start the application:

```bash
npm run dev
```

The local application is served at `http://localhost:3000`. Do not link this workflow to an operational Supabase project and do not use a remote `db push` command from this README.

## Verification

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

The GitHub Actions workflow also runs locked dependency installation, dependency audits, a clean migration install, an upgrade-path integration run, disposable-stack application checks, and isolated Turnstile rejection tests. Integration scripts under `scripts/ci/` are intended for disposable synthetic stacks; follow their safeguards and do not point them at a hosted project containing operational data.

## PDF export

PDF export uses the browser print flow with the report-specific A4 landscape print layout. The user chooses **Save as PDF** in the browser print dialog. PDFs are not generated or stored by a server-side PDF service.

## Screenshots

The following screenshots show the hosted Novelo Demo with fictional records. They are stored in [`docs/screenshots/`](docs/screenshots/) so the documentation remains self-contained.

### Dashboard themes

<p align="center">
  <img src="docs/screenshots/dashboard-dark.webp" width="49%" alt="Novelo dashboard in the dark theme" />
  <img src="docs/screenshots/dashboard-light.webp" width="49%" alt="Novelo dashboard in the light theme" />
</p>

### Client portfolio and monthly reports

<p align="center">
  <img src="docs/screenshots/clients.webp" width="49%" alt="Fictional client portfolio in Novelo Demo" />
  <img src="docs/screenshots/monthly-report.webp" width="49%" alt="Monthly report library in Novelo Demo" />
</p>

<p align="center">
  <img src="docs/screenshots/monthly-report-overview.webp" width="49%" alt="Monthly report executive overview" />
  <img src="docs/screenshots/monthly-report-detail.webp" width="49%" alt="Monthly report metric details" />
</p>

<p align="center">
  <img src="docs/screenshots/monthly-report-charts.webp" width="75%" alt="Monthly report comparison charts" />
</p>

### Consolidated reports and PDF

<p align="center">
  <img src="docs/screenshots/consolidated-report.webp" width="49%" alt="Consolidated report library" />
  <img src="docs/screenshots/consolidated-report-detail.webp" width="49%" alt="Consolidated report overview" />
</p>

<p align="center">
  <img src="docs/screenshots/consolidated-report-charts.webp" width="75%" alt="Consolidated report trend charts" />
</p>

<p align="center">
  <img src="docs/screenshots/pdf-preview.webp" width="75%" alt="A4 landscape report preview in the browser print dialog" />
</p>

### Login

<p align="center">
  <img src="docs/screenshots/login.webp" width="75%" alt="Novelo login page with the demonstration access option" />
</p>

## License and repository status

The repository is private and no public license has been selected. Do not redistribute the source or assets until the owner chooses a license and approves public visibility.

Before any future visibility change, the owner must confirm how to handle the historical author email present in Git commit metadata. No history rewrite or email replacement is included here.
