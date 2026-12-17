# FA-Quotes staging setup (no production changes)

This is a runbook, **not evidence that a database has been provisioned or migrations applied**.

1. Create a **new, dedicated** Supabase staging project. Do not reuse the MakQuote/QuickQuote database.
2. Apply the four SQL files in filename order:
   - `supabase/migrations/202611090001_foundation.sql`
   - `supabase/migrations/202611090002_quote_rpc.sql`
   - `supabase/migrations/202611090003_replace_draft_lines.sql`
   - `supabase/migrations/202611090004_day1_hardening.sql`
   - `supabase/migrations/202611090005_job_memory.sql`
3. In Supabase Auth, configure the development callback / site URL and email sign-in according to the intended staging URL.
4. Create a local `.env.local` (gitignored), populated with **public** staging credentials only:
   ```env
   VITE_SUPABASE_URL=https://YOUR-STAGING-PROJECT.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_OR_PUBLISHABLE_KEY
   ```
5. Run `npm install && npm run check && npm run dev`. Request a sign-in email to **your own testing account** using the form (the form initiates an actual auth email when clicked).
6. Test independent contractors with 2+ unrelated Supabase user accounts. Each must see only its own workspaces, rates, customers, quotes and approved documents.
7. Attempt cross-workspace SELECT/INSERT/UPDATE/DELETE and mismatched workspace foreign keys. Confirm rejected as expected. Test a viewer membership cannot edit.
8. Verify approval uses the RPC with expected version AND edit counter, approved payload has exact GST totals, and line editing/deletion/reapproval of the approved revision is blocked. Confirm stale second sessions cannot overwrite or approve newer drafts.
9. Create a revised draft and verify the approved document remains byte-for-byte equivalent as an immutable JSON snapshot. Change live customer and business records and confirm the original approved export does not change.
10. Confirm browser PDF/print contains no internal costs, comments, margins or database IDs not intended for customers. Check on iPhone Safari and desktop Chromium.
11. Confirm job notes, private file uploads, file downloads, removal and the per-job ZIP backup work for two isolated contractor accounts. Check HEIC photos from iPhone and the 25 MB file-size limit.

### Security boundaries
- Use `VITE_*` variables for **public client keys only**. Supabase service-role keys, OAuth refresh tokens and messaging provider credentials are server-side secrets and must not be used here.
- The database functions check `auth.uid()`, membership and draft status. RLS is enabled on tenant tables.
- Job folders use a private Supabase Storage bucket with workspace/quote-scoped policies. The browser backup ZIP contains job details, notes and downloaded attachments; it is a manual export, not an automatic disaster-recovery backup.
- No billing, outgoing customer email/SMS, real accounting connections, or production access are provisioned in this stage.
- Rate book amounts must be confirmed by the contractor; the sample rates in the demo are illustrative only.

### Go/no-go blockers
A passing GitHub CI result verifies TypeScript build and domain unit tests. It does **not** validate migrations against PostgreSQL, real auth flows, RLS, WebKit/Safari, data recoverability or business correctness. These remain mandatory before a commercial launch.
