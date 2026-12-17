/** Cost-based pricing. All amounts are cents, quantities and hours are thousandths. */
export type LabourTask = {
  mode:'area'|'hours'; areaMilli:number; productivityMilli:number; hoursMilli:number;
  workers:number; workerRateCents:number; assistants:number; assistantRateCents:number;
};
export type EquipmentCost = {quantityMilli:number; rateCents:number; deliveryCents:number};
export type JobCostInput = {
  tasks:LabourTask[]; equipment:EquipmentCost[]; materialsCents:number; otherCents:number;
  dayHoursMilli:number; overheadDayCents:number; fixedOverheadCents:number; wholeOverheadDays:boolean;
  hourIncrementMilli:number; profitMode:'markup'|'margin'; profitBp:number; materialsAtCost?:boolean;
};
const CAP=1000000000000n;
function integer(n:number,label:string,min=0,max=1000000000000):bigint{
 if(!Number.isSafeInteger(n)||n<min||n>max)throw new Error(label+' out of range');
 return BigInt(n);
}
const ceil=(n:bigint,d:bigint)=>(n+d-1n)/d;
const round=(n:bigint,d:bigint)=>(n+d/2n)/d;
function safe(n:bigint):number{if(n<0n||n>CAP)throw new Error('Amount or quantity exceeds supported range');return Number(n);}
export function calculateJobCost(x:JobCostInput){
 if(x.tasks.length>100||x.equipment.length>100)throw new Error('Maximum 100 tasks and equipment items');
 const day=integer(x.dayHoursMilli,'Working day',1,24000);
 const inc=integer(x.hourIncrementMilli,'Hour increment',1,24000);
 let time=0n,labour=0n,equipment=0n;
 const taskResults=x.tasks.map(t=>{
  if(t.mode!=='area'&&t.mode!=='hours')throw new Error('Invalid labour method');
  const workers=integer(t.workers,'Worker count',0,100),assistants=integer(t.assistants,'Assistant count',0,100);
  if(workers+assistants===0n)throw new Error('Labour task needs a crew');
  const wr=integer(t.workerRateCents,'Worker hourly cost'),ar=integer(t.assistantRateCents,'Assistant hourly cost');
  const raw=t.mode==='area'?ceil(integer(t.areaMilli,'Task area',1)*day,integer(t.productivityMilli,'Crew daily output',1)):integer(t.hoursMilli,'Task hours',1);
  const hours=ceil(raw,inc)*inc;
  const cost=round(hours*(workers*wr+assistants*ar),1000n);
  time+=hours;labour+=cost;
  return {hoursMilli:safe(hours),costCents:safe(cost)};
 });
 const equipmentResults=x.equipment.map(e=>{
  const cost=round(integer(e.quantityMilli,'Equipment quantity',1)*integer(e.rateCents,'Equipment rate'),1000n)+integer(e.deliveryCents,'Equipment delivery');
  equipment+=cost;return safe(cost);
 });
 const materials=integer(x.materialsCents,'Materials cost'),other=integer(x.otherCents,'Other direct costs');
 const daily=integer(x.overheadDayCents,'Daily overhead'),fixed=integer(x.fixedOverheadCents,'Fixed overhead');
 const overhead=(x.wholeOverheadDays?ceil(time,day)*daily:round(time*daily,day))+fixed;
 const direct=materials+other+labour+equipment,cost=direct+overhead;
 if(cost===0n)throw new Error('Enter at least one positive job cost');
 if(x.profitMode!=='markup'&&x.profitMode!=='margin')throw new Error('Invalid profit method');
 const bp=integer(x.profitBp,'Profit percentage',0,x.profitMode==='margin'?9999:100000);
 if(x.materialsAtCost&&x.profitMode!=='markup')throw new Error('Material pass-through requires markup mode');
 const markupBase=x.materialsAtCost?cost-materials:cost;
 const sale=x.profitMode==='margin'?ceil(cost*10000n,10000n-bp):cost+ceil(markupBase*bp,10000n);
 const gst=round(sale,10n);
 return {taskResults,equipmentResults,hoursMilli:safe(time),crewDays:Number(time)/Number(day),
  labourCents:safe(labour),equipmentCents:safe(equipment),directCents:safe(direct),overheadCents:safe(overhead),
  totalCostCents:safe(cost),netCents:safe(sale),gstCents:safe(gst),grossCents:safe(sale+gst),
  profitCents:safe(sale-cost),marginPercent:Number(sale-cost)*100/Number(sale)};
}
