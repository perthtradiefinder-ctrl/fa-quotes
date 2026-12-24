import assert from 'node:assert/strict';

export function validate(tasks){
  assert(Array.isArray(tasks)&&tasks.length>0&&tasks.length<=20);
  const seen=new Set();
  for(const t of tasks){
    assert(typeof t.id==='string'&&/^[A-Z][A-Z0-9-]{0,39}$/.test(t.id)&&!seen.has(t.id));
    assert(Array.isArray(t.needs)&&t.needs.every(id=>seen.has(id)));
    assert(['check','fixture','proposal'].includes(t.kind));
    if(t.kind==='fixture')generate(t);
    if(t.kind==='proposal'){
      assert(/^src\/domain\/[a-zA-Z0-9]+\.ts$/.test(t.file)&&typeof t.file==='string');
      assert(typeof t.goal==='string'&&t.goal.length<=500);
    }
    seen.add(t.id);
  }
}
export function generate({area,rateCents,expectedCents}){
  for(const n of [area,rateCents,expectedCents])assert(Number.isSafeInteger(n)&&n>=0);
  assert(area>0);
  return `import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateQuote} from '../src/domain/makquote/pricing.ts';
test('synthetic labour subtotal, no inferred material costs or profit',async()=>{
  const result=await calculateQuote({
    businessId:'synthetic',currencyCode:'AUD',gstRegistered:false,gstRateBasisPoints:1000,
    defaultMarkupBasisPoints:0,depositBasisPoints:0,depositItemTypes:['material'],
    lines:[{lineId:'labour',itemCode:'LAB',itemName:'Inclusive labour',itemType:'labour',
      unitCode:'m2',quantity:'${area}',pricingMode:'fixed_sell',unitCostCentsExGst:null,
      unitSellCentsExGst:${rateCents},source:{kind:'price_book_item_version',itemId:'labour',version:1}}]
  });
  assert.equal(result.lines[0].lineSellCentsExGst,${expectedCents});
  assert.equal(result.grossProfitCentsExGst,null);
});
`;
}
export async function propose(task,source,request=fetch){
  assert(source.length<32000);
  const response=await request('http://127.0.0.1:11434/api/generate',{
    method:'POST',redirect:'error',signal:AbortSignal.timeout(90000),
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({model:'qwen2.5-coder:7b',stream:false,options:{num_predict:1800},
      prompt:'Return one plain unified diff only starting with --- a/PATH and +++ b/PATH then @@ hunks. Substitute the supplied file path. No fences or commands. Task: '+task.goal+'\nFile: '+task.file+'\n'+source})
  });
  if(!response.ok)throw Error('Local provider unavailable');
  const {response:diff}=await response.json();
  assert(typeof diff==='string'&&diff.length<64000&&diff.includes('@@')&&diff.includes(task.file));
  return diff;
}
