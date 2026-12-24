// One explicit, review-only submission. Never used by the unattended watch loop.
import {spawnSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {DatabaseSync} from 'node:sqlite';
import {randomUUID} from 'node:crypto';
import {policy,reserve,inspect} from './control.mjs';
import {validate} from './work.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const home=join(root,'.tqg-local');
const tasks=JSON.parse(readFileSync(join(root,'engineering/tasks.json'),'utf8'));
validate(tasks);
const t=tasks.find(x=>x.kind==='proposal'&&x.id===process.argv[2]);
if(!t||process.argv.length!==3)throw Error('Specify one proposal ID');
mkdirSync(home,{recursive:true,mode:0o700});
const out=join(home,t.id+'.codex.diff');
if(existsSync(out))throw Error('Existing proposal preserved');
const dir=mkdtempSync(join(tmpdir(),'tqg-model-'));
try {
  const source=readFileSync(join(root,t.file),'utf8');
  if(source.length>32000)throw Error('Input too large');
  const env={PATH:process.env.PATH,HOME:process.env.HOME,CODEX_HOME:process.env.CODEX_HOME,SystemRoot:process.env.SystemRoot};
  const options={cwd:dir,env,encoding:'utf8',timeout:90000,maxBuffer:262144};
  const login=spawnSync('codex',['login','status'],options);
  if(login.status!==0||!/logged in using chatgpt/i.test(login.stdout+login.stderr))throw Error('ChatGPT sign-in unavailable');
  const db=new DatabaseSync(join(home,'engineering.db'));
  policy(db);reserve(db,randomUUID());db.close();
  const prompt='Return ONLY a plain unified diff. No tools or commands. Start with --- a/'+t.file+' then +++ b/'+t.file+' then a valid @@ hunk. '+t.goal+'\nSource:\n'+source;
  const r=spawnSync('codex',['-a','never','exec','--ephemeral','--ignore-user-config','--skip-git-repo-check','--sandbox','read-only','-'],{...options,input:prompt});
  if(r.status!==0)throw Error('Provider failed: '+(r.error?.code??r.status)+' '+(r.stderr.match(/(Read-only file system|401|403|429|502|503|connection refused|not supported|usage limit|stream disconnected|failed to connect)/i)?.[0]??'unavailable'));
  const diff=r.stdout.trimEnd()+'\n';
  const hash=inspect(root,t.file,diff);
  writeFileSync(out,diff,{flag:'wx',mode:0o600});
  console.log(t.id,hash,'review only');
} finally {rmSync(dir,{recursive:true,force:true})}
