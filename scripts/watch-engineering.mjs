// Local supervisor. Run only on trusted development code, without production credentials.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, lstatSync, mkdirSync, appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const root = fileURLToPath(new URL('../', import.meta.url));
const once = process.argv.includes('--once');
const history = join(root, '.tqg-local');
mkdirSync(history, {recursive:true, mode:0o700});
function fingerprint() {
  const hash = createHash('sha256');
  function add(name) {
    const path = join(root,name);
    const info = lstatSync(path);
    if (info.isSymbolicLink()) throw Error('Refusing linked input');
    if (info.isDirectory()) {
      for (const file of readdirSync(path).sort()) add(join(name,file));
    } else {
      hash.update(JSON.stringify([name,info.size])).update(readFileSync(path));
    }
  }
  for (const item of ['src','tests','docs/makquote-recovery','index.html','package.json','package-lock.json','tsconfig.json','vite.config.ts','scripts/autopilot.mjs']) add(item);
  return hash.digest('hex');
}
let last;
do {
  const snapshot = fingerprint();
  if (last !== snapshot) {
    const child = spawnSync(process.execPath,['scripts/autopilot.mjs','--repair-copy'], {
      cwd:root, timeout:540000, encoding:'utf8', maxBuffer:256*1024
    });
    let result;
    try { result = JSON.parse(child.stdout); }
    catch { result = {state:'blocked', reason:'worker unavailable or invalid report'}; }
    if (snapshot !== fingerprint()) result = {state:'superseded'};
    if (child.status !== 0 && result.state === 'verified') result = {state:'blocked'};
    const entry = JSON.stringify({recordedAt:new Date().toISOString(),snapshot,result});
    appendFileSync(join(history,'checks.jsonl'),entry+'\n',{mode:0o600});
    console.log(entry);
    last = snapshot;
    if (once && result.state !== 'verified') process.exitCode = 1;
  }
  if (!once) await sleep(15000);
} while (!once);
