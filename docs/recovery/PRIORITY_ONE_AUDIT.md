# Priority-one recovery audit — 2026-12-18

13 entries inspected: 7 Talk2Quote documents (two partial reads), workbook (first 100 lines), five cumulative ZIP archives. All five ZIP CRC checks passed. Latest contractor setup archive extracted locally; node --test pricing-engine/test/*.test.mjs: 63 passed, 0 failed. No live database tests or Hava integration tests.

| IDs | Decision |
|---|---|
| HR-001–006, HR-008 | Extract trade formulas and workflow; current founder defaults supersede historical conflicts. |
| HR-026 | Reuse workbook data model and approval/actuals concepts; sample rates not approved. |
| HR-032,035,039,041,043 | Cumulative software; latest setup archive contains earlier modules. Reuse tests and workflow contracts; do not blindly migrate schema. |

Historical conflicts: bedding 20/30mm vs approved 30mm; bedding allowance 10% vs 20%; spoil factor 1.25 vs 1; labourer $30 vs $35; crew 55 vs 50 m2/day; cement 7 bags/m3 vs one 20kg bag/20lm. Historical supplier rates and engineering claims not verified. Base density, loose factor, jointing coverage and skip weight limits require supplier/contractor confirmation. Historical benchmark pricing defaults GST registered, 30% margin, $45 per worker are not Contractor001 approvals.

Recovered code includes contractor setup validation, rate snapshots, PostgreSQL adapter, intake contract, customer PDF, quote approval/release, auth and tests. Legacy tenant scope uses app.contractor_id; must not substitute for current auth.uid workspace RLS. Historical setup fallback benchmark and positive-only rates need review for missing and legitimate zero rates. No LLM, production migration or deployment. Next: complete document/workbook reads, compare source files and port regression fixtures to current branch.
