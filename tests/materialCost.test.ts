import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateMaterials,validateCatalogue,materialRows,type PurchaseRate} from '../src/domain/materialCost.ts';
import type {Quantity} from '../src/domain/takeoff.ts';
const rows:Quantity[]=[
 {label:'Main pavers',unit:'m²',net:50,order:52.5},
 {label:'Bedding sand',unit:'m³',net:1.5,order:1.8},
 {label:'Paving installation',unit:'m²',net:50,order:50}
];
const rates:PurchaseRate[]=[
 {id:'p',material:'Main pavers',unit:'m²',supplier:'Example paver',unitCostCents:3300,basis:'inclusive',priceDate:'2026-12-15'},
 {id:'s',material:'Bedding sand',unit:'m³',supplier:'Example sand',unitCostCents:7000,basis:'exclusive',priceDate:'2026-12-15'}
];
const choices={ 'Main pavers':{rateId:'p'}, 'Bedding sand':{rateId:'s'} };
test('use order quantity, not net area; exclude installation and recover GST',()=>{
 const r=calculateMaterials(rows,rates,choices,true);
 assert.deepEqual(r.lines.map(l=>l.costCents),[157500,12600]);assert.equal(r.totalCents,170100);
 assert.equal(materialRows(rows).length,2);
});
test('include GST when not recoverable',()=>assert.equal(calculateMaterials(rows,rates,choices,false).totalCents,187110));
test('customer-supplied item is explicit, not an absent price',()=>{
 assert.equal(calculateMaterials(rows,rates,{'Main pavers':{customerSupplied:true},'Bedding sand':{rateId:'s'}},true).totalCents,12600);
 assert.throws(()=>calculateMaterials(rows,rates,{'Bedding sand':{rateId:'s'}},true));
});
test('reject wrong material, unit, missing rate and duplicate row',()=>{
 assert.throws(()=>calculateMaterials(rows,rates,{...choices,'Main pavers':{rateId:'s'}},true));
 assert.throws(()=>calculateMaterials(rows,[{...rates[0],unit:'each'},rates[1]],choices,true));
 assert.throws(()=>calculateMaterials(rows,[],choices,true));
 assert.throws(()=>calculateMaterials([...rows,rows[0]],rates,choices,true));
});
test('validate catalogue structure, unique IDs, positive price and actual dates',()=>{
 assert.deepEqual(validateCatalogue(JSON.parse(JSON.stringify(rates))),rates);
 assert.throws(()=>validateCatalogue([rates[0],rates[0]]));
 assert.throws(()=>validateCatalogue([{...rates[0],unitCostCents:0}]));
 assert.throws(()=>validateCatalogue([{...rates[0],priceDate:'2026-02-30'}]));
 assert.throws(()=>validateCatalogue([{...rates[0],id:'customer-supplied'}]));
 assert.throws(()=>validateCatalogue({rates}));
});
test('concrete mesh and preparation materials included but disposal excluded',()=>{
 const concrete:Quantity[]=[{label:'Concrete supply',unit:'m³',net:5,order:5.3},{label:'Reinforcement mesh',unit:'each',net:8,order:9},{label:'Loose spoil disposal',unit:'m³',net:4,order:4.5},{label:'Compacted base supply',unit:'m³',net:3,order:3.6}];
 assert.deepEqual(materialRows(concrete).map(r=>r.label),['Concrete supply','Reinforcement mesh','Compacted base supply']);
});
test('fractional line cents rounded before GST conversion; invalid quantity rejected',()=>{
 const r=calculateMaterials([{...rows[0],order:0.001}],[{...rates[0],unitCostCents:550}],{'Main pavers':{rateId:'p'}},true);
 assert.equal(r.totalCents,1);
 assert.throws(()=>calculateMaterials([{...rows[0],order:1.00001}],rates,choices,true));
});
