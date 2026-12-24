import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {join} from 'node:path';
import {readFileSync,lstatSync} from 'node:fs';

export const digest = text=>createHash('sha256').update(text).digest('hex');
export function policy(db){
  db.exec(`CREATE TABLE IF NOT EXISTS reservations(day TEXT,id TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS decisions(snapshot TEXT,id TEXT,digest TEXT,choice TEXT,stamp TEXT DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(snapshot,id));`);
}
export function reserve(db,id,cents=0,day=new Date().toISOString().slice(0,10)){
  // There is no billing connector. A failed attempt still counts.
  if(cents!==0)throw Error('Paid calls disabled');
  const r=db.prepare('INSERT INTO reservations SELECT ?,? WHERE (SELECT count(*) FROM reservations WHERE day=?)<3').run(day,id,day);
  if(!r.changes)throw Error('Daily call limit');
}
export function inspect(dir,file,diff){
  if(!/^src\/domain\/[a-zA-Z0-9]+\.ts$/.test(file)||diff.length>64000||/[\x00-\x08\x0b-\x1f]/.test(diff))throw Error('Invalid proposal');
  const lines=diff.split('\n');
  if(lines[0]!=='--- a/'+file||lines[1]!=='+++ b/'+file||!lines[2]?.startsWith('@@ ')||
     lines.slice(2).some(l=>l&&!/^(?:@@ |[ +\-])/.test(l)||/^(--- |\+\+\+ )/.test(l)))throw Error('Expected one plain unified diff');
  const git=(...args)=>spawnSync('git',['apply',...args,'-'],{input:diff,cwd:dir,encoding:'utf8',timeout:5000,
    env:{PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:process.platform==='win32'?'NUL':'/dev/null'}});
  const stats=git('--numstat');
  if(stats.status!==0||stats.stdout.trim().split('\n').length!==1||stats.stdout.trim().split('\t')[2]!==file||git('--check').status!==0)throw Error('Patch does not apply');
  return digest(diff);
}
export function content(home,e){
  if(!/^[a-f0-9-]+-[A-Z0-9-]+-[a-f0-9-]+\.txt$/.test(e.name))throw Error('Invalid artifact');
  const p=join(home,e.name);
  if(!lstatSync(p).isFile())throw Error('Not a regular file');
  const s=readFileSync(p,'utf8');
  if(digest(s)!==e.digest)throw Error('Proposal changed');
  return s;
}
export function decide(db,home,key,id,hash,choice){
  if(!['accept-for-testing','reject'].includes(choice))throw Error('Invalid choice');
  const row=db.prepare("SELECT evidence FROM jobs WHERE snapshot=? AND id=? AND state='review'").get(key,id);
  if(!row)throw Error('No pending review');
  const e=JSON.parse(row.evidence);
  content(home,e);
  if(hash!==e.digest)throw Error('Review the exact proposal');
  db.prepare('INSERT INTO decisions(snapshot,id,digest,choice) VALUES(?,?,?,?)').run(key,id,hash,choice);
}
