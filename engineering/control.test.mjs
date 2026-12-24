import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {policy,reserve,decide,digest,inspect} from './control.mjs';
test('deny paid calls and bound local attempts, even after failures',()=>{
 const db=new DatabaseSync(':memory:');policy(db);
 assert.throws(()=>reserve(db,'paid',1));
 for(const i of ['a','b','c'])reserve(db,i);
 assert.throws(()=>reserve(db,'four'));
 db.close();
});
test('approval is bound to snapshot, file and hash, once only',t=>{
 const home=mkdtempSync(join(tmpdir(),'tqg-test-'));t.after(()=>rmSync(home,{recursive:true,force:true}));
 const db=new DatabaseSync(':memory:');policy(db);db.exec('CREATE TABLE jobs(snapshot,id,state,evidence)');
 const name='abc-JOB-123.txt',hash=digest('test'),file=join(home,name);
 db.prepare("INSERT INTO jobs VALUES('key','JOB','review',?)").run(JSON.stringify({name,digest:hash}));
 const accept=(k,h)=>decide(db,home,k,'JOB',h,'accept-for-testing');
 writeFileSync(file,'changed');assert.throws(()=>accept('key',hash));
 writeFileSync(file,'test');assert.throws(()=>accept('old',hash));assert.throws(()=>accept('key','bad'));
 accept('key',hash);assert.throws(()=>accept('key',hash));db.close();
});
test('only a single matching and applicable diff is eligible',t=>{
 const dir=mkdtempSync(join(tmpdir(),'tqg-diff-'));t.after(()=>rmSync(dir,{recursive:true,force:true}));
 const file='src/domain/rates.ts';
 mkdirSync(join(dir,'src/domain'),{recursive:true});writeFileSync(join(dir,file),'old\n');
 const patch='--- a/'+file+'\n+++ b/'+file+'\n@@ -1 +1 @@\n-old\n+new\n';
 assert.equal(inspect(dir,file,patch),digest(patch));
 for(const bad of [patch+patch,patch.replace('old','missing'),patch.replace('b/src','b/../src')])assert.throws(()=>inspect(dir,file,bad));
});
