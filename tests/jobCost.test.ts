import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateJobCost,type JobCostInput} from '../src/domain/jobCost.ts';
import {calculateQuote,customerQuote} from '../src/domain/quote.ts';
const sample:JobCostInput={
 tasks:[{mode:'area',areaMilli:60000,productivityMilli:60000,hoursMilli:0,workers:2,workerRateCents:4500,assistants:1,assistantRateCents:3500}],
 equipment:[{quantityMilli:1000,rateCents:15000,deliveryCents:5000}],
 materialsCents:150000,otherCents:10000,dayHoursMilli:8000,overheadDayCents:33000,fixedOverheadCents:0,wholeOverheadDays:false,hourIncrementMilli:250,profitMode:'markup',profitBp:2000
};
test('60 m² founder crew illustration; 20% markup',()=>{
 const r=calculateJobCost(sample);
 assert.equal(r.hoursMilli,8000);assert.equal(r.labourCents,100000);
 assert.equal(r.equipmentCents,20000);assert.equal(r.overheadCents,33000);
 assert.equal(r.totalCostCents,313000);assert.equal(r.netCents,375600);
 assert.equal(r.gstCents,37560);assert.equal(r.grossCents,413160);
 assert.equal(r.profitCents,62600);
});
test('20% margin differs from 20% markup',()=>{
 const r=calculateJobCost({...sample,profitMode:'margin'});
 assert.equal(r.netCents,391250);assert.equal(r.grossCents,430375);
 assert.equal(r.marginPercent,20);
});
test('fractional hours round up and sequential tasks accumulate',()=>{
 const t={...sample.tasks[0],mode:'hours' as const,hoursMilli:1100};
 const r=calculateJobCost({...sample,tasks:[t,t]});
 assert.equal(r.hoursMilli,2500);assert.equal(r.labourCents,31250);
 assert.equal(r.overheadCents,10313);
 assert.equal(calculateJobCost({...sample,tasks:[t,t],wholeOverheadDays:true}).overheadCents,33000);
});
test('hourly equipment and delivery round to cents',()=>{
 assert.equal(calculateJobCost({...sample,equipment:[{quantityMilli:1500,rateCents:1001,deliveryCents:200}]}).equipmentCents,1702);
});
test('materials only and fixed overhead; zero profit permitted',()=>{
 const r=calculateJobCost({...sample,tasks:[],equipment:[],materialsCents:10000,otherCents:0,fixedOverheadCents:500,profitBp:0});
 assert.equal(r.totalCostCents,10500);assert.equal(r.grossCents,11550);assert.equal(r.profitCents,0);
});
test('invalid costs, crew, productivity, margin, and overflow rejected',()=>{
 assert.throws(()=>calculateJobCost({...sample,materialsCents:-1}));
 assert.throws(()=>calculateJobCost({...sample,profitMode:'margin',profitBp:10000}));
 assert.throws(()=>calculateJobCost({...sample,tasks:[{...sample.tasks[0],workers:0,assistants:0}]}));
 assert.throws(()=>calculateJobCost({...sample,tasks:[{...sample.tasks[0],productivityMilli:0}]}));
 assert.throws(()=>calculateJobCost({...sample,dayHoursMilli:0}));
 assert.throws(()=>calculateJobCost({...sample,hourIncrementMilli:0}));
 assert.throws(()=>calculateJobCost({...sample,materialsCents:1000000000000}));
 assert.throws(()=>calculateJobCost({...sample,materialsCents:0,otherCents:0,tasks:[],equipment:[]}));
});
test('margin target rounds sale up and fixed-price line matches existing GST engine',()=>{
 const r=calculateJobCost({...sample,materialsCents:150001,profitMode:'margin'});
 const line={id:'one',label:'Agreed paving works',kind:'other' as const,quantityMilli:1000,unitPriceCents:r.netCents,taxBasis:'exclusive' as const};
 assert.equal(calculateQuote([line]).grossCents,r.grossCents);
 assert.ok(r.marginPercent>=20);
 const payload=customerQuote({id:'r',workspaceId:'w',quoteId:'q',version:1,status:'approved',lines:[line]});
 assert.equal(payload.grossCents,r.grossCents);
 for(const field of ['labourCents','totalCostCents','profitCents','marginPercent','overheadCents'])assert.ok(!JSON.stringify(payload).includes(field));
});
test('materials at cost: markup applies only to remaining job costs',()=>{
 const r=calculateJobCost({...sample,materialsAtCost:true});
 assert.equal(r.netCents,345600);assert.equal(r.grossCents,380160);
 assert.equal(r.profitCents,32600);
});
test('material pass-through is not confused with whole-job margin target',()=>{
 assert.throws(()=>calculateJobCost({...sample,materialsAtCost:true,profitMode:'margin'}));
});
