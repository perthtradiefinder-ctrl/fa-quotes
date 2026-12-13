# FA-Quotes Day 1 validation — 9 November 2026

**Branch:** `build/phase-1-foundation`  
**Draft PR:** https://github.com/perthtradiefinder-ctrl/fa-quotes/pull/1

## Delivered in source
- Email-link Supabase login path, individual contractor workspaces and editable business profile (name, ABN, contact details).
- Contractor customer register (create/edit/reuse), manual supplier directory and editable materials/labour/preparation/other rates.
- Saved/reopened quote drafts with job and site edits, atomic line/metadata updates, edit-counter concurrency protection.
- Immutable approved snapshots, contractor-only approval, reapproval guard and version-cloning workflow.
- No paid services, customer messaging or production deployment.

## Verification available in CI
- Domain suite: 14 Node tests.
- Database suite: tenant isolation, RLS, customer and supplier separation, cross-tenant foreign-key rejection, profile permissions, stale-edit refusal, frozen approval snapshot, 10% Australian GST and A$4,950 regression.
- TypeScript and Vite build.
- Current runs: https://github.com/perthtradiefinder-ctrl/fa-quotes/actions

## Blocked / not verified
- No dedicated FA-Quotes Supabase staging project was found. None of the existing projects has been modified.
- Disposable PostgreSQL CI uses simulated Supabase auth claims, not live email-link sign-in.
- No real staging browser validation, live two-account tests, Safari/iPhone UAT or restore test has been performed.
- Branded server-generated PDFs, communication automations, accounting connections and subscription billing remain future gates.

## Next authorisation boundary
A dedicated approved staging Supabase project is required to validate real sessions, data persistence, RLS under real access tokens and browser quote-to-approval flows. A deployment, billable service, customer communication and production changes remain out of scope.
