import type {Quantity} from './takeoff.ts';

export type PurchaseRate={id:string;material:string;unit:Quantity['unit'];supplier:string;unitCostCents:number;basis:'exclusive'|'inclusive';priceDate:string};
export type MaterialChoice={rateId:string}|{customerSupplied:true};
export type MaterialSummary={lines:{material:string;unit:Quantity['unit'];order:number;supplier:string;costCents:number}[];totalCents:number};
const SUPPLY=new Set(['Main pavers','Border pavers','Bedding sand','Concrete supply','Reinforcement mesh','Compacted base supply','Haunching mix']);
const MAX=1000000000000n;
export const materialRows=(rows:readonly Quantity[])=>rows.filter(r=>SUPPLY.has(r.label));
function integer(n:number,label:string,min=0){if(!Number.isSafeInteger(n)||n<min||n>Number(MAX))throw new Error(label+' out of range');return BigInt(n);}
function round(n:bigint,d:bigint){return (n+d/2n)/d;}
export function validateCatalogue(value:unknown):PurchaseRate[]{
 if(!Array.isArray(value)||value.length>500)throw new Error('Catalogue must contain at most 500 rates');
 const seen=new Set<string>();
 return value.map((x:PurchaseRate)=>{
  if(!x||typeof x!=='object'||typeof x.id!=='string'||!x.id.trim()||x.id==='customer-supplied'||x.id.length>100||seen.has(x.id))throw new Error('Invalid or duplicate rate ID');
  seen.add(x.id);
  if(typeof x.material!=='string'||!SUPPLY.has(x.material)||!['m²','m³','each','linear m'].includes(x.unit))throw new Error('Invalid material or unit');
  if(typeof x.supplier!=='string'||!x.supplier.trim()||x.supplier.length>160)throw new Error('Enter supplier or product name');
  integer(x.unitCostCents,'Purchase unit cost',1);
  if(x.basis!=='exclusive'&&x.basis!=='inclusive')throw new Error('Invalid purchase GST basis');
  if(typeof x.priceDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x.priceDate)||!Number.isFinite(Date.parse(x.priceDate))||new Date(x.priceDate).toISOString().slice(0,10)!==x.priceDate)throw new Error('Enter a valid verified price date');
  return {id:x.id,material:x.material,unit:x.unit,supplier:x.supplier.trim(),unitCostCents:x.unitCostCents,basis:x.basis,priceDate:x.priceDate};
 });
}
export function calculateMaterials(rows:readonly Quantity[],catalogue:readonly PurchaseRate[],choices:Record<string,MaterialChoice>,recoverGst:boolean):MaterialSummary{
 const required=materialRows(rows);
 if(!required.length)throw new Error('Calculate at least one material quantity first');
 const rates=validateCatalogue(catalogue),seen=new Set<string>();
 let total=0n;
 const lines=required.map(row=>{
  if(seen.has(row.label))throw new Error('Duplicate material row');seen.add(row.label);
  const scaled=row.order*1000;
  if(!Number.isFinite(scaled)||Math.abs(scaled-Math.round(scaled))>1e-6)throw new Error('Invalid order precision');
  const q=integer(Math.round(scaled),'Order quantity',1),choice=choices[row.label];
  if(!choice)throw new Error('Select a purchase rate or customer-supplied for '+row.label);
  if('customerSupplied' in choice&&choice.customerSupplied===true)return {material:row.label,unit:row.unit,order:row.order,supplier:'Customer supplied',costCents:0};
  const rate='rateId' in choice?rates.find(r=>r.id===choice.rateId):undefined;
  if(!rate||rate.material!==row.label||rate.unit!==row.unit)throw new Error('Missing or mismatched purchase rate for '+row.label);
  const cents=BigInt(rate.unitCostCents);
  // Purchase rates are taxable at 10%. Round the entered line first, then convert GST basis.
  const entered=round(q*cents,1000n);
  const cost=recoverGst?(rate.basis==='inclusive'?round(entered*10n,11n):entered):(rate.basis==='exclusive'?entered+round(entered,10n):entered);
  total+=cost;if(total>MAX)throw new Error('Material cost exceeds supported range');
  return {material:row.label,unit:row.unit,order:row.order,supplier:rate.supplier,costCents:Number(cost)};
 });
 return {lines,totalCents:Number(total)};
}
