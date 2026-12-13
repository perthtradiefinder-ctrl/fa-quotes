# FA-Quotes: verified and outstanding development gates

## Implemented in source
- React/TypeScript mobile-first contractor portal and separate unconnected demo mode.
- Deterministic AUD cents/GST domain, validation tests and approved-only customer output.
- Authenticated staging portal code: Supabase email-link sign-in, business profile, customer register, supplier directory, editable rate book, saved drafts, atomic quote detail/price edits, approval, revision cloning, approved history and print/save-PDF.
- Per-job append-only notes, private photos/receipts/documents, removal/download controls and a manual ZIP export of job details, notes and attachments.
- Staging-only SQL migrations 001–005: RLS, membership permissions, tenant-safe foreign keys, immutable approved revisions, customer reuse, job folders and edit-counter-based server-side approval/draft updates.
- GitHub Actions npm install, TypeScript build and domain tests. Check the actual PR workflow status for the latest commit.

## Not yet verified externally
1. **Dedicated staging Supabase:** create a new project; apply migrations 001–005 and test with two independent signed-in contractors.
2. Audit RLS, Storage policies, SECURITY DEFINER routines, workspace roles and concurrent revision updates on real Supabase/PostgreSQL. Explicitly test cross-tenant SELECT/INSERT/UPDATE/DELETE, cross-tenant FK inserts, private signed downloads and job ZIP contents.
3. Complete mobile Safari/Chromium UI tests, accessibility, email link sign-in and PDF layout tests.
4. Build a downloadable, versioned **server-generated PDF** from approved_payload, apply custom company logo/ABN details and validate that no cost/margin fields leak. Browser Print/Save-as-PDF is currently the only export route.
5. Build contractor/customer contact details, quote delivery with explicit consent, recipient actions, audit trail, idempotent follow-up reminders and failure handling. No real outbound messages are authorised yet.
6. Implement staged Xero OAuth/contact/invoice sync, then MYOB, then QuickBooks. Keep access/refresh tokens out of public tables and browser bundles.
7. Supplier product/variation catalogue with image permission register, rate-book versioning and pricing verification.
8. Add staged subscriptions, tenant lifecycle, backup/restore, observability and an incident response plan. No billing or public launch without separate sign-off.

## Hard boundaries
No billable services, public launch, live customer email/SMS, accounting sync, changes to existing MakQuote/trade-quote-bot, or scraping suppliers without approval. Do not treat passing CI as database integration or security sign-off.
