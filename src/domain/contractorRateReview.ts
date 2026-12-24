import { resolvePricebook, type ContractorRate, type CustomItem, type Unit } from './masterPricebook.ts';
export type RequiredRate={itemId:string;unit:Unit};
export function reviewContractorRates(contractorId:string,rates:readonly ContractorRate[],required:readonly RequiredRate[],custom:readonly CustomItem[]=[]){
 const items=resolvePricebook(contractorId,rates,custom);
 const blockers:string[]=[];
 const missingRates: (RequiredRate & {missingCost:boolean;missingSell:boolean})[]=[];
 if(!required.length)blockers.push('No required services selected');
 for(const r of rates.filter(r=>r.contractorId===contractorId&&r.active)){
  if(!items.some(i=>i.id===r.itemId))blockers.push('Unknown service: '+r.itemId);
 }
 for(const req of required){
  const item=items.find(i=>i.id===req.itemId);
  const rate=item?.rates.find(r=>r.unit===req.unit);
  if(!item?.units.includes(req.unit))blockers.push('Invalid service/unit: '+req.itemId+'/'+req.unit);
  else if(!rate||rate.sellCents===null||rate.costCents===null){
    missingRates.push({itemId:req.itemId,unit:req.unit,missingCost:rate?.costCents==null,missingSell:rate?.sellCents==null});
    blockers.push('Missing explicit cost or sell rate: '+req.itemId+'/'+req.unit);
  }
 }
 return {readyForReview:blockers.length===0,blockers,items,missingRates};
}
// Readiness is not approval. Server must authorize actor and persist immutable approved version.
