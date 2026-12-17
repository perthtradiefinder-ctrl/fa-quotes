export type Unit='m2'|'m3'|'tonne'|'lm'|'each'|'hour'|'day'|'bag'|'load'|'km'|'fixed';
export type PricebookItem={id:string;name:string;category:string;units:readonly Unit[];aliases:readonly string[]};
const item=(id:string,name:string,category:string,units:Unit[],aliases:string[]=[]):PricebookItem=>({id,name,category,units,aliases});
export const masterPricebook:readonly PricebookItem[]=[
item('grass','Grass removal','Preparation',['m2']),item('paving-removal','Existing paving removal','Preparation',['m2']),item('concrete-removal','Concrete removal','Preparation',['m2']),item('excavation','Excavation','Preparation',['m3','hour'],['dig out']),item('disposal','Soil disposal','Preparation',['m3','load']),item('skip','Skip bin','Preparation',['each']),item('handling','Disposal handling','Preparation',['fixed','m3']),
item('roadbase','Road base','Base',['m3','tonne']),item('cracker','Cracker dust','Base',['m3','tonne']),item('sand','Yellow sand','Base',['m3']),item('compaction','Levelling and compaction','Base',['m2']),
item('standard','Standard paving','Installation',['m2']),item('large','Large-format paving','Installation',['m2']),item('stone','Natural stone','Installation',['m2']),item('crazy','Crazy paving','Installation',['m2']),item('relay','Lift and relay','Installation',['m2']),item('herringbone','Herringbone','Installation',['m2']),
item('straight-cut','Straight cuts','Finishing',['lm']),item('curve-cut','Curved cuts','Finishing',['lm']),item('border','Border installation','Finishing',['lm']),item('haunch','Haunching','Finishing',['lm']),item('jointing','Jointing sand','Finishing',['bag','m2']),item('seal','Sealing','Finishing',['m2']),
item('soakwell','Soakwells','Drainage',['each']),item('downpipe','Downpipe connections','Drainage',['each']),item('pipe','Stormwater pipe','Drainage',['lm']),item('strip','Strip drains','Drainage',['lm']),
item('excavator','Excavator','Machinery',['hour','day']),item('skid','Skid steer','Machinery',['hour','day']),item('compactor','Compactor','Machinery',['day']),item('saw','Brick saw','Machinery',['day']),
item('delivery','Delivery','Other',['fixed']),item('access','Difficult access','Other',['fixed','hour']),item('travel','Travel','Other',['fixed','km']),item('labour','Additional labour','Other',['hour']),item('minimum','Minimum job charge','Other',['fixed'])];
export type ContractorRate={contractorId:string;itemId:string;unit:Unit;costCents:number|null;sellCents:number|null;includesLabour:boolean;includesMaterials:boolean;active:boolean};
export type CustomItem=PricebookItem & {contractorId:string;active:boolean};
export function resolvePricebook(contractorId:string,rates:readonly ContractorRate[],custom:readonly CustomItem[]=[]){
 if(!contractorId.trim())throw new Error('Contractor required');
 const items=[...masterPricebook,...custom.filter(c=>c.contractorId===contractorId&&c.active)];
 const ids=new Set<string>();for(const i of items){if(!i.id||ids.has(i.id))throw new Error('Duplicate item ID');ids.add(i.id);}
 const seen=new Set<string>();
 return items.map(i=>({...i,rates:rates.filter(r=>r.contractorId===contractorId&&r.itemId===i.id&&r.active).map(r=>{
 if(!i.units.includes(r.unit))throw new Error('Invalid unit');
 const key=r.itemId+':'+r.unit;if(seen.has(key))throw new Error('Duplicate rate');seen.add(key);
 for(const v of [r.costCents,r.sellCents])if(v!==null&&(!Number.isSafeInteger(v)||v<0))throw new Error('Invalid rate');
 return {...r};
 })}));
}
// Caller must authenticate and authorize contractorId server-side. This is not a security boundary.
