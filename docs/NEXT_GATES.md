# FA-Quotes: build gates
Status is conservative. A checked source file is not evidence of a deployed integration.

## Implemented in source
- Domain pricing with integer cents, GST included/excluded, thousandths quantities and tests.
- Static React mobile-first in-memory quote UI, rate book, approved-only print layout.
- Supabase migration defining tenant workspace, RLS, ratebooks, catalogues, immutable approval, follow-up schedules, accounting metadata.
- Github Actions test/build workflow (requires CI results before claiming a passing build).

## Required before real customers
1. Execute migration in *new* staging Supabase, audit permissions using 2+ separate authenticated business accounts. Verify cross-tenant read/write/delete and cross-tenant FK abuse are blocked.
2. Connect Supabase Auth and persist workspaces, customers, suppliers, ratebooks, quotes and revisions; remove seeded demo data from authenticated flows.
3. Move all approval UI state to the database RPC. Approval requires version compare and server-generated snapshot.
4. Build a versioned downloadable PDF from approved_payload only; test business branding, quote totals and internal-cost non-disclosure. Print-to-PDF is a preview, not a server PDF service.
5. Add quote delivery with explicit business consent, message audit log and idempotent follow-ups; no real emails/SMS until authorised.
6. Implement Xero in staging first; then MYOB and QuickBooks with token vault, callbacks and accounting reconciliation.
7. Complete Playwright mobile Safari/Chromium, accessibility, fixture and database-integration tests.
8. Add formal rate-book versioning, supplier catalogue permissions/verification, custom logo, GST treatment, invoices and subscription billing only after security gates.
9. Independently review Australian business legal terms, GST presentation, security and backup/restore before production.

### Do not do
No live deploys, billable providers, production credentials, customer communications, changes to legacy MakQuote, or external supplier scraping without approval.
