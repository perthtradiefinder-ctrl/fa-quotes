import test from 'node:test';
import assert from 'node:assert/strict';
import {generate,validate,propose} from './work.mjs';
import {readFileSync} from 'node:fs';
const queue=JSON.parse(readFileSync(new URL('./tasks.json',import.meta.url)));
test('queue order and cap',()=>{
  validate(queue);
  assert.throws(()=>validate([...queue].reverse()));
  assert.throws(()=>validate([queue[0],queue[0]]));
  assert.throws(()=>validate(Array(21).fill(queue[0])));
});
test('no arbitrary tasks or paths',()=>{
  for(const change of [{kind:'shell'},{id:'../x'},{file:'src/domain/../../.env'}]){
    assert.throws(()=>validate([{...queue[3],needs:[],...change}]));
  }
});
test('fixture accepts only integer inputs',()=>{
  assert.match(generate(queue[1]),/225000/);
  for(const area of [0,-1,'1;exit()',Infinity,1.1])assert.throws(()=>generate({...queue[1],area}));
});
test('local provider is loopback only and returns inert text',async()=>{
  const task=queue[3], diff='+++ '+task.file+'\n@@ -1 +1 @@\n-a\n+b';
  assert.equal(await propose(task,'a',async(url,options)=>{
    assert.equal(new URL(url).hostname,'127.0.0.1');
    assert.equal(options.redirect,'error');
    return Response.json({response:diff});
  }),diff);
});
test('model failures never count as successful proposals',async()=>{
  for(const r of [new Response('',{status:500}),Response.json({response:'ok'})])
    await assert.rejects(propose(queue[3],'a',async()=>r));
});
