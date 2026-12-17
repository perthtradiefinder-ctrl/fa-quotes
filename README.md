# FA-Quotes — Fast Accurate Quotes
**The Quote Guy presents FA-Quotes** — an independent paving-contractor quoting SaaS for Australia.

## Development status
**Code exists and is in a draft pull request. It has not been deployed to production.**

- React/TypeScript/Vite responsive contractor UI for phone and desktop.
- Exact AUD pricing: integer cents and quantities in thousandths, GST-inclusive and exclusive.
- Immutable revisions and approved-only browser Print/Save-as-PDF. The approved customer export excludes internal costs.
- Contractor-specific materials/labour/preparation rate books, reusable customers, supplier directory and multi-business Supabase workspace model.
- **With staging Supabase credentials:** email-link sign-in, contractor profile, customer records, supplier directory, editable rate books, customer reuse, save/reopen drafts, atomic job/price changes, stale-edit protection, server-side approval, new revisions and approved history.
- Private per-job folders for append-only notes and photos, receipts or documents, with removal/download controls and a manual ZIP export of job details, notes and files.
- **Without credentials:** in-memory illustrated preview with *unverified sample prices*, no authentication or persistence.
- Follow-up schedules and accounting integration metadata **only**. No outbound customer messages, accounting OAuth, Xero/MYOB/QuickBooks sync, payments or subscriptions are active.

## Local development
Requires Node 22.16 or later.
```sh
npm ci
npm run check
npm run dev
```
For an offline UI preview leave the `VITE_SUPABASE_*` variables empty. The page will show the labelled demonstration.

For authenticated **staging only**, create a new isolated Supabase project and follow
[docs/STAGING_SETUP.md](docs/STAGING_SETUP.md), including migrations 001–005. Use only the public anon/publishable key in the browser. Never commit secrets or embed a service-role key.

## Pricing contract
Every monetary amount is represented as whole cents, every quantity as a whole number of thousandths. GST is calculated per line, with rounded net/tax/gross totals. The A$4,500 + A$450 = **A$4,950 including GST** regression is automated. For customer output only approved server snapshots are permissible.

## Explicit exclusions
FA-Quotes is separate from both the older MakQuote repository and The Quote Guy customer-to-contractor marketplace. There is no paving visualiser/makeover. No production migrations, paid services, live messaging, external supplier scraping, customer submissions or deployment are authorised by this draft.

## Production readiness
The migrations and live authentication/database path have **not** undergone staging integration or cross-tenant penetration tests. A CI build is not a security certification. See [docs/NEXT_GATES.md](docs/NEXT_GATES.md).
