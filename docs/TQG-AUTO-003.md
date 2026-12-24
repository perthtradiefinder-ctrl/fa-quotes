# AUTO-003 local engineering worker

Use a trusted development checkout with Node 24 and npm ci. Keep production
credentials out of the checkout. This runs repository code, including tests
and Vite plugins. Temporary copies are not a security sandbox.

## Operation

- Run node --test engineering/work.test.mjs to check the controller.
- Run node engineering/worker.mjs for one queue sweep.
- Add --watch for 30 second polling while this local process runs. Stop with Ctrl+C.
- Add --status alone to view current results without dispatch.
- Use --retry once after diagnosing a blocked job. Expired ten minute leases
  become blocked on the next sweep. Completed work is reused for the same inputs.
- Use a fresh checkout after toolchain changes. The snapshot covers source,
  configuration, lockfile and queue, not the installed dependencies or runtime.

Jobs run in dependency order. Edit engineering/tasks.json in a reviewed branch.
The local SQLite database under .tqg-local retains jobs and history. Keep it private.
An input change invalidates old results. The earlier supervisor is separate.
The test minimum for this branch is 102, plus one for generated fixtures.

PATIO-001 checks synthetic labour only, with GST off for this fixture.
The expected 225000 cents is supplied independently. No live rates change.
A successful generated test is kept locally as text for review. QUALITY
checks the unmodified application again. A review state blocks dependants.

## Optional coding proposals

Disabled by default. Only add --local-model with a trusted preconfigured
Ollama instance on 127.0.0.1:11434 running qwen2.5-coder:7b locally.
A proposal sends the selected domain file and goal to that local service.
The worker saves the response as untrusted text and never executes it.
Review it manually before making any separate branch change. This interface
was tested using mock responses only. No installation, remote scheduling,
automatic merge, paid model use or deployment is part of this workflow.
