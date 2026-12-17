export type QuoteMethod='lay_only'|'supply_and_lay'|'labour_materials'|'time';
export type Charge={id:string; sellCents:number; costCents:number|null; includedInBase:boolean};
export type ContractorQuoteInput={method:QuoteMethod;quantityMilli:number;rateCents:number;materialSellCents:number;minimumCents:number;fixedOverrideCents?:number;charges:Charge[];baseCostCents:number|null;gstRegistered:boolean;areaMilli:number};
function money(n:number){if(!Number.isSafeInteger(n)||n<0)throw new Error('Invalid non-negative integer amount');return n;}
function safe(n:bigint){const v=Number(n);if(!Number.isSafeInteger(v))throw new Error('Amount exceeds safe range');return v;}
export function contractorQuote(x:ContractorQuoteInput){
 if(!['lay_only','supply_and_lay','labour_materials','time'].includes(x.method))throw new Error('Invalid method');
 [x.quantityMilli,x.rateCents,x.materialSellCents,x.minimumCents,x.areaMilli].forEach(money);
 if(!x.quantityMilli)throw new Error('Quantity required');
 const seen=new Set<string>();let extras=0n;let cost=BigInt(x.baseCostCents===null?0:money(x.baseCostCents));let complete=x.baseCostCents!==null;
 for(const c of x.charges){if(!c.id||seen.has(c.id))throw new Error('Duplicate or missing charge ID');seen.add(c.id);money(c.sellCents);if(c.costCents!==null)money(c.costCents);if(c.includedInBase)continue;extras+=BigInt(c.sellCents);if(c.costCents===null)complete=false;else cost+=BigInt(c.costCents);}
 const base=(BigInt(x.quantityMilli)*BigInt(x.rateCents)+500n)/1000n;
 const calculated=base+extras+(x.method==='labour_materials'?BigInt(x.materialSellCents):0n);
 const minimum=BigInt(x.minimumCents);
 const subtotal=x.fixedOverrideCents===undefined?(calculated>minimum?calculated:minimum):BigInt(money(x.fixedOverrideCents));
 const gst=x.gstRegistered?(subtotal+5n)/10n:0n;
 const profit=complete?safe(subtotal-cost):null;
 return {subtotalCents:safe(subtotal),gstCents:safe(gst),totalCents:safe(subtotal+gst),costCents:complete?safe(cost):null,profitCents:profit,marginPercent:profit!==null&&subtotal>0n?profit/safe(subtotal)*100:null,breakEvenPerM2Cents:complete&&x.areaMilli>0?safe((cost*1000n+BigInt(x.areaMilli)-1n)/BigInt(x.areaMilli)):null,warnings:[...(!complete?['Incomplete job costs']:[]),...(profit!==null&&profit<0?['Below break-even']:[]),...(subtotal<minimum?['Override below minimum']:[])]};
}
