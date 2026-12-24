# TQG AUTO 002 · Development recovery

Base branch build/hava-chat-phase-2 at 49e9cb3042550bf9634ca2c1cc42075ed15ec2c1.
The pricing change preserves inferred required fields through TypeScript satisfies.
It leaves the financial formulas unchanged. The added test compares the entire
normalised snapshot and totals with omitted and explicit defaults.

## Local engineering workflow

Use a trusted development checkout with Node 24, npm ci and no production
credentials. Review all source, tests and build configuration before running.
A temporary copy protects the source from the repair recipe. It is not a
security sandbox for untrusted code.

- Run npm run check for the ordinary tests and application build.
- Run node scripts/watch-engineering.mjs --once for one recorded check.
- Run node scripts/watch-engineering.mjs to check on startup and after edits.
  Stop with Ctrl+C. Only one supervisor should run per checkout.
- Check .tqg-local/checks.jsonl for evidence. Keep it local.
- Restart after dependency changes and run npm ci again before checking.

The supervisor polls every 15 seconds and handles one snapshot at a time.
Changes during verification invalidate the result. The worker requires at
least 100 passing tests, successful type checking and a Vite bundle.
If TS2345 affects the known wastage path, it attempts the specific inference
repair once in a disposable copy and repeats verification. A successful repair
returns candidate_requires_review with the candidate digest. The copy expires,
so review the recipe in scripts/autopilot.mjs before applying anything.
Other failures block. No model, repository write, release or message transport
is integrated. The supervisor is a local process and has no remote scheduler.

## Evidence and limits

The original 99 tests passed before TS2345 stopped compilation. After repair
100 tests, the TypeScript build and Vite passed on Node 24. A temporary
reproduction of the old type annotation exercised the review path.
A disposable PostgreSQL 17.10 server passed the bootstrap, five migrations and
day1_security.sql using session variables for psql gset substitutions.
Use the existing CI PostgreSQL job for the canonical psql run. Never run the
test bootstrap on a live project. Database tests are separate from the watcher.

Before commercial use verify the hosted schema and migration history,
two real staging identities, contractor price approvals, SMS deduplication,
and owner-controlled release and rollback. No live system was changed.
