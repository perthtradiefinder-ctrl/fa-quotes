# Development checks

The dedicated push workflow is scoped to dev/tqg-auto-005-remote-checks.
Each hosted job has a five-minute timeout and a fresh local SQLite database.
It exercises two worker starts on one runner. There is no cross-run state,
production access, deployment, artifact upload or model invocation.
Look up the exact head commit in Actions before treating a check as passed.

For local recovery, use a trusted Node 24 checkout and npm ci, then
node --test engineering/*.test.mjs and node engineering/worker.mjs.
The recovery test simulates an expired lease and checks a single incident
after two restarts. An interrupted task stays blocked for review.

An optional interactive CLI proposal adapter exists for a writable, signed-in
ChatGPT Codex runtime. It is separate from the unattended worker. Its calls
use the existing local quota counter and can consume subscription usage.
Run node engineering/codex-proposal.mjs RATES-003 only in a trusted development
environment with authorised usage. It writes a plain diff to .tqg-local.
Never auto-apply a proposal. The managed workspace could not initialise the
CLI client. No live CLI output has been verified.
