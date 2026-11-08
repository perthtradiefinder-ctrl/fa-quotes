# FA-Quotes — Fast Accurate Quotes
**The Quote Guy presents FA-Quotes** — independent, mobile-friendly quoting software for Australian paving contractors.

## State of the first build
This repository is an **active development build**, not production-ready software.

- React/TypeScript/Vite responsive contractor interface and editable paving quote demo
- Deterministic **integer-cent AUD/GST** engine with quantity precision to 0.001 units
- Contractor approval, immutable revision rules and an approved-only print/PDF workflow in the demo
- Sample supplier/rate-book data, clearly labelled unverified
- New Supabase schema with tenant-scoped foreign keys, row-level security, draft-only edits and an atomic, server-priced approval function
- Follow-up schedule and accounting integration metadata only — no live sends or OAuth connections

The demo is **in-memory** and does not authenticate or persist to Supabase yet. The SQL migration is not applied to any external database. Do not use the sample prices for customer quotations.

## Start the app (Node 22.16+)
```sh
npm install
npm run check
npm run dev
```
Navigate to the Vite local URL. Use **Quote builder** to edit quantities and rates, approve the quote and use your browser's **Print / Save as PDF** option. Print is available only after approval.

## Staging database
Apply `supabase/migrations/202611090001_foundation.sql` **only to a new dedicated staging Supabase project**. Validate every policy, server-side approval, and independent business login with real Supabase users before wiring the interface to it. Never apply this migration to the existing MakQuote database.

## Invariants
1. Each customer, supplier, rate-book item, quote, revision and line is scoped to a workspace; cross-workspace foreign keys are blocked.
2. Only authenticated contractor members with write roles may edit.
3. All monetary amounts are integer cents; quantities are integer thousandths. GST is deterministic and explicitly labelled.
4. Approved revisions and their lines are immutable. Further changes are new drafts, requiring reapproval.
5. Customer exports use allow-listed fields. Internal costs are excluded.
6. No outbound communication, accounting OAuth, paid API, payments or deployment without separate authorisation.
7. This service is **not** the contractor-lead marketplace and has **no paving makeover feature**.

## Next development gates
See [docs/NEXT_GATES.md](docs/NEXT_GATES.md). Keep the legacy `trade-quote-bot` repository read-only and isolated.
