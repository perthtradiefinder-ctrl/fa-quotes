// Run with node scripts/autopilot.mjs in a trusted development checkout after npm ci.
// Verification only. --repair-copy tries one known fix inside a temporary copy.
// No git writes, releases, remote services, arbitrary task commands or paid model calls.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, symlinkSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
if (args.length > 1 || args.some(a => a !== '--repair-copy')) throw Error('Use --repair-copy or no arguments');
const dir = mkdtempSync(join(tmpdir(), 'tqg-check-'));
const pricing = 'src/domain/makquote/pricing.ts';
const events = [];
const report = state => {
  console.log(JSON.stringify({ time: new Date().toISOString(), state, events }, null, 2));
  process.exitCode = state === 'verified' ? 0 : 1;
};
function check(stage, params) {
  const r = spawnSync(process.execPath, params, {
    cwd: dir, encoding: 'utf8', timeout: 90000, maxBuffer: 2 ** 21,
    env: { PATH: process.env.PATH, SystemRoot: process.env.SystemRoot, CI: 'true', HOME: dir }
  });
  const log = (r.stdout || '') + (r.stderr || '');
  const passed = stage === 'tests' ? Number(log.match(/(?:#|ℹ) pass (\d+)/)?.[1]) : undefined;
  const ok = r.status === 0 && (stage !== 'tests' || passed >= 100);
  events.push({ stage, ok, passed, exit: r.status, signal: r.signal,
    diagnostic: log.match(/error TS\d+/)?.[0] ?? r.error?.code });
  return {ok, log};
}
function pipeline() {
  const tests = check('tests', ['--experimental-strip-types','--test','--test-reporter=tap','tests/*.test.ts']);
  if (!tests.ok) return {ok:false};
  const types = check('types', ['node_modules/typescript/bin/tsc','-p','tsconfig.json']);
  if (!types.ok) return {ok:false, failure:types.log};
  const bundle = check('bundle', ['node_modules/vite/bin/vite.js','build']);
  return {ok:bundle.ok && existsSync(join(dir,'dist/index.html'))};
}
function run() {
  for (const path of ['src','tests','docs/makquote-recovery','index.html','package.json','tsconfig.json','vite.config.ts']) {
    cpSync(join(root,path),join(dir,path),{recursive:true});
  }
  symlinkSync(join(root,'node_modules'),join(dir,'node_modules'),'junction');
  const file = join(dir, pricing);
  const before = readFileSync(file,'utf8');
  const hash = value => createHash('sha256').update(value).digest('hex');
  events.push({stage:'intake', pricingSha256:hash(before)});
  const first = pipeline();
  if (first.ok) return 'verified';
  const known = first.failure?.includes('makquote/pricing.ts') &&
    first.failure.includes('TS2345') && first.failure.includes('wasteBasisPoints');
  if (!known || !args.length) return 'blocked';
  const start = 'const normalizedLine: PricingLineInput = {';
  const end = '};\n    normalizedLines.push(normalizedLine);';
  if (before.split(start).length !== 2 || before.split(end).length !== 2) return 'blocked';
  const after = before.replace(start,'const normalizedLine = {')
    .replace(end,'} satisfies PricingLineInput;\n    normalizedLines.push(normalizedLine);');
  writeFileSync(file,after);
  events.push({stage:'repair-copy',recipe:'infer-normalised-line',candidateSha256:hash(after)});
  return pipeline().ok ? 'candidate_requires_review' : 'blocked';
}
try { report(run()); } finally { rmSync(dir,{recursive:true,force:true}); }
