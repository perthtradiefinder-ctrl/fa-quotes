import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewContractorRates} from '../src/domain/contractorRateReview.ts';
import type {ContractorRate} from '../src/domain/masterPricebook.ts';
const rate:ContractorRate={contractorId:'001',itemId:'standard',unit:'m2',costCents:0,sellCents:4000,includesLabour:true,includesMaterials:false,active:true};
const required=[{itemId:'standard',unit:'m2'}] as const;
test('explicit zero cost is valid',()=>assert.equal(reviewContractorRates('001',[rate],required).readyForReview,true));
test('missing rates block review',()=>assert.equal(reviewContractorRates('001',[],required).readyForReview,false));
test('unknown cost blocks review',()=>assert.equal(reviewContractorRates('001',[{...rate,costCents:null}],required).readyForReview,false));
test('other contractor rate cannot fill gap',()=>assert.equal(reviewContractorRates('001',[{...rate,contractorId:'002'}],required).readyForReview,false));
test('inactive rate cannot fill gap',()=>assert.equal(reviewContractorRates('001',[{...rate,active:false}],required).readyForReview,false));
test('empty selection cannot pass',()=>assert.equal(reviewContractorRates('001',[rate],[]).readyForReview,false));

test('distinguishes missing costs and selling prices without disclosing rates',()=>{
  for (const [costCents,sellCents] of [[0,null],[null,0],[null,null]] as const) {
    const result=reviewContractorRates('001',[{...rate,costCents,sellCents}],required);
    assert.equal(result.readyForReview,false);
    assert.deepEqual(result.missingRates,[{...required[0],missingCost:costCents===null,missingSell:sellCents===null}]);
  }
  assert.deepEqual(reviewContractorRates('001',[rate],required).missingRates,[]);
});
test('foreign rates still leave both amounts unknown',()=>{
  const result=reviewContractorRates('001',[{...rate,contractorId:'002'}],required);
  assert.deepEqual(result.missingRates,[{...required[0],missingCost:true,missingSell:true}]);
});
