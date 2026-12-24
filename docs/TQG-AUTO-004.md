# Local owner controls

Use a trusted Node 24 checkout with git and npm ci. No production credentials.
Run node --test engineering/*.test.mjs and node engineering/worker.mjs.
To reproduce the review, copy ops/RATES-003.diff to .tqg-local/RATES-003.diff
and run node engineering/worker.mjs --import. A pending review returns exit 1.
Use --status to refresh .tqg-local/dashboard.html. The page is static.
Review the exact proposal, then use one command displayed on the local page.
Decisions belong to the local OS user and SQLite database. They are single-use
records, not deploy permission. They do not apply patches or release dependencies.
An imported patch must be plain unified diff for the task file, with no git headers.
Inspection checks target and applicability only. Treat code as untrusted.

No paid integration exists. Optional --local-model and --import are mutually
exclusive. Local generation is limited to three attempts per UTC day per database,
including failures. Keep the SQLite state private. Never rely on this as a
provider-wide billing limit. Local incidents include blocked tasks and expired
leases. No external notifications. A broken worker process cannot report itself.

The inactive Linux unit in ops assumes a dedicated unprivileged tqg account,
trusted checkout in /srv/tqg, Node 24 on the service PATH, installed dependencies,
and a private writable .tqg-local directory. It uses private networking and
cannot reach a host model. It watches the local checkout only. No deployment,
provisioning or remote sync has been performed. Validate resource usage and
restart behaviour on a chosen host before enabling.
