import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {cpSync,mkdtempSync,rmSync,readFileSync} from 'node:fs';
test('new process quarantines expired jobs without replaying paid or live work',t=>{
  const cwd=mkdtempSync(join(tmpdir(),'tqg-restart-'));
  t.after(()=>rmSync(cwd,{force:true,recursive:true}));
  for(const p of ['src','tests','docs/makquote-recovery','index.html','package.json','package-lock.json','tsconfig.json','vite.config.ts','scripts/autopilot.mjs','engineering'])cpSync(p,join(cwd,p),{recursive:true});
  function run(...args){
    const r=spawnSync(process.execPath,['engineering/worker.mjs',...args],{cwd,encoding:'utf8',timeout:10000});
    assert.equal(r.status,args.length?0:1,r.stderr);
    return JSON.parse(r.stdout);
  }
  const {key}=run('--status');
  const file=join(cwd,'.tqg-local/engineering.db');
  const db=new DatabaseSync(file);
  db.prepare("INSERT INTO jobs VALUES(?,'BASELINE','running','interrupted',0,NULL)").run(key);
  db.close();
  for(let i=0;i<2;i++){
    const result=run();
    assert.deepEqual(result.summary.map(r=>r.state),['blocked','pending','pending','disabled']);
  }
  const after=new DatabaseSync(file);
  assert.equal(after.prepare("SELECT count(*) n FROM history WHERE evidence='expired lease'").get().n,1);
  assert.equal(after.prepare('SELECT count(*) n FROM reservations').get().n,0);
  after.close();
  assert.match(readFileSync(join(cwd,'.tqg-local/dashboard.html'),'utf8'),/Recent blocked jobs/);
});
