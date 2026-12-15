# Hava Chat — Stage 1 development checkpoint (15 December 2026)

Status: partial implementation, not production approved.

## Implemented
- Preserve the existing shared paving/concrete quote engine, approval revisions and connected and demo interfaces.
- Optional excavation, loose spoil, compacted base and haunch takeoffs; verified inputs required.
- Rectangular full-sheet reinforcement grid, comparing two orientations with contractor-specified dimensions and overlap; no engineering design or offcut reuse.
- Existing rate-book pricing integration, explicit selection and review, and batch addition of reviewed lines.
- Unverified demo-only rates, empty demo draft to avoid double counting.

## Local verification
Node 22.16.0: 15/15 takeoff tests passed. Git blob hashes for the tested source and tests matched ebb49ca70968d112587547d7c1a8b7484d95d065 and 4dc7dd4c421f135af63ac841e0de26e73cb084b6. TypeScript 5.8.3 strict check of the takeoff domain passed. These results do not certify the UI or database.
Mesh test assumptions: 6000 × 2400 mm sheets, 300 mm overlap, no offcut reuse: 8 × 10 m = 8 sheets; 1.8 × 16 m = 3 sheets; 6 × 12 m = 6 sheets. Actual specifications and area coverage must be checked on each job.

## Remaining Stage 1 acceptance gates
- Automated geometry, border lengths, levels and remote quote conditions; complex slab/mesh cutting layouts.
- Complete scope capture including drainage, formwork, joints, demolition, equipment, access, labour productivity, overheads, markup/margin and provisional items; manually price missing tasks for now.
- Persist takeoff inputs and scope checks with saved drafts; reconcile changes with existing priced lines; validate approval does not omit required scope or duplicate manual lines.
- Verify configurable GST handling and contractor pricing rules; current engine uses 10% GST.
- Full dependency install, TypeScript/Vite build and browser workflow test for final commit; isolated staging authentication/database and two-contractor security verification.
- Complete founder pricing decisions, especially paving module 10 and concreting trade knowledge.
- Trial with real contractor-reviewed job estimates before launch. No live customer communication, production changes, integrations, charges or deployments authorised.

No production changes were made. This checkpoint belongs to build/hava-chat-phase-2, not main or trade-quote-bot.

## Development continuation — cost-based pricing
Implemented `src/domain/jobCost.ts` and `src/JobCosting.tsx`, wired into both demo and connected quote builders. Tasks use crew area/day or explicit elapsed hours, rounded per task; durations are sequential. Equipment supports hourly/day/fixed quantity and delivery. Overheads are fixed plus prorated or whole crew days. Profit uses markup on cost or target margin on sale. Optional materials-at-cost setting applies only to markup mode. No founder rates are imposed on contractor accounts.

The estimator accepts manually verified ex-GST direct costs; rate-book sales prices are NOT treated as costs. The reviewed fixed-price line replaces the draft's existing lines only after confirmation. Approved versions are not edited. The cost breakdown is transient and is not saved or exported; this is not yet an integrated cost catalogue or persisted job costing system. GST remains 10%. No automatic customer communication.

Local verification: Node 22.16.0, 24/24 tests passed (15 takeoff and 9 job cost); strict TypeScript domain check passed. Local source and tests matched committed Git blob hashes:
- jobCost.ts: eba732f58e3fdb3eeefc6c51d94de1fba75f59f5
- jobCost.test.ts: 7a66a68d7455faace336fc9125c87d90acacbcc5
- quote.ts: 7f61dde8904ab728410466e443d6687066210a6e
- takeoff and tests: hashes in earlier checkpoint above.

Full React/Vite build, browser tests, connected database and two-tenant tests are still outstanding. Next: contractor-specific cost catalogue, direct takeoff-to-cost conversion, save internal costing snapshots and scope review, prevent stale or duplicate lines, complete geometry and remaining trade tasks. No production deployment, accounting integration, paid services or changes to trade-quote-bot.

## Development continuation — linked supplier purchase costs
- `src/domain/materialCost.ts`: separate taxable purchase-rate catalogue, matching material and unit, with supplier/product and contractor-entered verification date. Uses order quantities after takeoff waste and pack rounding; calculates costs in integer cents with recoverable GST selection. Customer-supplied materials explicitly cost zero. Missing, mismatched and invalid rates block calculation.
- `src/MaterialCosting.tsx`: per-draft private catalogue, manual entry, JSON import/export for reuse, reviewed material breakdown and subtotal. No live supplier prices or persistent contractor account catalogue yet.
- `src/TradeQuoteTools.tsx`: links current takeoff to purchase-cost review and optional cost-based job pricing in both quote builders. Recalculating or editing measurements, or changing selected rates, clears the reviewed material subtotal. Job-cost calculation requires a fresh linked subtotal and an explicit recalculation after changes. Additional materials not covered by the takeoff remain a separate input.
- No database schema changes, integrations, paid services or production deployments. Rate-book sell prices are never assumed to be purchase costs. Existing itemised quote and approval paths remain unchanged.

Local verification: 7/7 new material costing tests passed on Node 22.16.0; strict TypeScript check of material costing domain passed against the existing Quantity type declaration. Tested Git blob hashes match the committed source and test: 38ab7cd2ca595f896723befdf16f715c1678222c and c70402f3ce0b4adce0c049e1c029176515071223. Earlier checkpoint reported 24 passing tests; not rerun in this continuation. Full UI build, browser, end-to-end linkage and connected staging tests remain unverified.

Remaining: persistent workspace-scoped cost catalogue, versioned cost snapshots, stale-price policy, bulk supplier imports and real supplier feeds, automatic quote scope completion, geometry, drainage/formwork, labour/equipment cost profiles, and approval guards against stale already-inserted pricing lines. A linked subtotal invalidation does not retroactively change an already-inserted quote. Contractor must recalculate and replace it before approval.
