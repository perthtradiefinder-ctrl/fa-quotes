# Four workstreams
1. Staging: identify dedicated non-production project, verify existing migrations, review draft SQL, apply schema and seed only in staging, verify 36 IDs and repeatability.
2. Contractor 001: bind configuration to verified workspace UUID, confirm GST, overhead and rates; preserve null unknowns.
3. Pricing: enforce allowed service-unit pairs in database; test invalid units, cross-workspace IDs and null prices. Reconcile with existing rate_book_items before selecting authoritative storage.
4. Admin: implement platform-admin authorization separate from workspace roles; server-side assignment, audit log, existing UI integration. Test ordinary users cannot assign master services.
Release gate: execute two-workspace role tests, build and regression suite. No production migration, public deployment, LLM or expenditure.
Status: preparation only; no agents launched and no staging changes verified.
