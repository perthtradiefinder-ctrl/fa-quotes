// Local development only. Use a trusted, credential-free checkout.
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,readdirSync,lstatSync,mkdtempSync,cpSync,symlinkSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';
import {generate,validate,propose} from './work.mjs';

import {policy, reserve, inspect, decide} from './control.mjs';
import {dashboard} from './dashboard.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const home=join(root,'.tqg-local');
mkdirSync(home,{recursive:true,mode:0o700});
const db=new DatabaseSync(join(home,'engineering.db'));
db.exec(`PRAGMA busy_timeout=3000;
CREATE TABLE IF NOT EXISTS jobs(snapshot TEXT,id TEXT,state TEXT,owner TEXT,expires INTEGER,evidence TEXT,PRIMARY KEY(snapshot,id));
CREATE TABLE IF NOT EXISTS history(snapshot TEXT,id TEXT,state TEXT,evidence TEXT,stamp TEXT DEFAULT CURRENT_TIMESTAMP);`);
policy(db);
const files=['src','tests','docs/makquote-recovery','index.html','package.json','package-lock.json','tsconfig.json','vite.config.ts','scripts/autopilot.mjs','engineering'];
function fingerprint(dir){
  const h=createHash('sha256');
  function visit(p){
    const path=join(dir,p), s=lstatSync(path);
    if(s.isSymbolicLink())throw Error('Linked input refused');
    if(s.isDirectory())for(const name of readdirSync(path).sort())visit(join(p,name));
    else h.update(JSON.stringify([p,s.size])).update(readFileSync(path));
  }
  files.forEach(visit);
  return h.digest('hex');
}
const raw=process.argv.slice(2);
const decision=raw[0]==='--decide';
const args=decision?['--status']:raw;
if(decision&&raw.length!==4)throw Error('Expected task ID, SHA256 and choice');
if(args.includes('--import')&&args.includes('--local-model'))throw Error('Choose one proposal source');
if(args.some(x=>!['--watch','--status','--import','--local-model','--retry'].includes(x)))throw Error('Unknown flag');
const owner=randomUUID();
function select(key,tasks,retry){
  db.exec('BEGIN IMMEDIATE');
  try{
    const now=Date.now();
    db.prepare("INSERT INTO history(snapshot,id,state,evidence) SELECT snapshot,id,'blocked','expired lease' FROM jobs WHERE snapshot=? AND state='running' AND expires<?").run(key,now);
    db.prepare("UPDATE jobs SET state='blocked' WHERE snapshot=? AND state='running' AND expires<?").run(key,now);
    if(retry)db.prepare("DELETE FROM jobs WHERE snapshot=? AND state='blocked'").run(key);
    const rows=db.prepare('SELECT id,state FROM jobs WHERE snapshot=?').all(key);
    const states=new Map(rows.map(r=>[r.id,r.state]));
    const t=tasks.find(t=>!states.has(t.id)&&t.needs.every(id=>states.get(id)==='passed')&&(t.kind!=='proposal'||args.includes('--local-model')||args.includes('--import')));
    if(t)db.prepare("INSERT INTO jobs VALUES(?,?,'running',?,?,NULL)").run(key,t.id,owner,now+600000);
    db.exec('COMMIT');
    return t;
  }catch(e){db.exec('ROLLBACK');throw e}
}
function finish(key,id,state,proof){
  const body=JSON.stringify(proof);
  db.exec('BEGIN IMMEDIATE');
  const saved=db.prepare("UPDATE jobs SET state=?,evidence=? WHERE snapshot=? AND id=? AND owner=? AND state='running'").run(state,body,key,id,owner);
  if(saved.changes)db.prepare('INSERT INTO history(snapshot,id,state,evidence) VALUES(?,?,?,?)').run(key,id,state,body);
  db.exec('COMMIT');
  if(!saved.changes)throw Error('Lease lost');
}
async function execute(task,key){
  const dir=mkdtempSync(join(tmpdir(),'tqg-worker-'));
  try{
    for(const p of files)cpSync(join(root,p),join(dir,p),{recursive:true});
    if(fingerprint(dir)!==key)throw Error('Snapshot changed');
    symlinkSync(join(root,'node_modules'),join(dir,'node_modules'),'junction');
    if(task.kind==='proposal'){
      const imported=args.includes('--import');
      if(!imported)reserve(db,randomUUID());
      const code=imported?readFileSync(join(home,task.id+'.diff'),'utf8'):await propose(task,readFileSync(join(dir,task.file),'utf8'));
      const hash=inspect(dir,task.file,code);
      const name=key+'-'+task.id+'-'+owner+'.txt';
      writeFileSync(join(home,name),code,{flag:'wx',mode:0o600});
      return ['review',{name,digest:hash,source:imported?'import':'local model'}];
    }
    let candidate;
    if(task.kind==='fixture'){
      candidate=generate(task);
      writeFileSync(join(dir,'tests',task.id+'.test.ts'),candidate,{flag:'wx'});
    }
    const r=spawnSync(process.execPath,['scripts/autopilot.mjs','--repair-copy'],{
      cwd:dir,timeout:550000,encoding:'utf8',maxBuffer:262144,
      env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,HOME:dir,CI:'true'}
    });
    const report=JSON.parse(r.stdout);
    const passed=r.status===0&&report.state==='verified'&&
      ['tests','types','bundle'].every(stage=>report.events.some(e=>e.stage===stage&&e.ok))&&
      report.events.find(e=>e.stage==='tests')?.passed>=(candidate?103:102);
    if(passed&&candidate){
      const name=key+'-'+task.id+'.ts.txt';
      writeFileSync(join(home,name),candidate,{mode:0o600});
      report.candidate=name;
    }
    return [passed?'passed':report.state==='candidate_requires_review'?'review':'blocked',report];
  } finally {rmSync(dir,{recursive:true,force:true})}
}
let retry=args.includes('--retry');
do{
  const key=fingerprint(root);
  const tasks=JSON.parse(readFileSync(join(root,'engineering/tasks.json'),'utf8'));
  validate(tasks);
  if(key!==fingerprint(root))throw Error('Inputs changed during planning');
  if(decision)decide(db,home,key,...raw.slice(1));
  if(!args.includes('--status'))for(let i=0;i<tasks.length;i++){
    const t=select(key,tasks,retry);retry=false;
    if(!t)break;
    let outcome;
    try{outcome=await execute(t,key)}catch(e){outcome=['blocked',{reason:e.code||e.name}]}
    if(fingerprint(root)!==key)outcome=['blocked',{reason:'source changed'}];
    finish(key,t.id,...outcome);
    if(outcome[0]!=='passed')break;
  }
  const rows=db.prepare('SELECT id,state,evidence FROM jobs WHERE snapshot=?').all(key);
  const summary=tasks.map(t=>rows.find(r=>r.id===t.id)??{id:t.id,state:t.kind==='proposal'&&!args.includes('--local-model')?'disabled':'pending'});
  dashboard(db,home,key,summary);
  console.log(JSON.stringify({key,summary}));
  if(!args.includes('--watch')){
    if(!decision&&!args.includes('--status')&&summary.some(t=>!['passed','disabled'].includes(t.state)))process.exitCode=1;
    break;
  }
  await sleep(30000);
}while(true);
db.close();
