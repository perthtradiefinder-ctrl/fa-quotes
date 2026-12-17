import {useState} from 'react';
import {calculateJobCost,type JobCostInput} from './domain/jobCost';
import type {MaterialSummary} from './domain/materialCost';
import {parseAudCents,parseQuantityMilli} from './domain/parse';
import {aud,type PricingLine} from './domain/quote';

type Task={name:string;mode:'area'|'hours';area:string;productivity:string;hours:string;workers:string;workerRate:string;assistants:string;assistantRate:string};
type Equipment={name:string;unit:'hour'|'day'|'fixed';quantity:string;rate:string;delivery:string};
const newTask=():Task=>({name:'',mode:'area',area:'',productivity:'',hours:'',workers:'1',workerRate:'',assistants:'0',assistantRate:'0'});
const newEquipment=():Equipment=>({name:'',unit:'day',quantity:'1',rate:'',delivery:'0'});
const count=(s:string)=>{if(!/^\d+$/.test(s))throw new Error('Enter a whole crew count');return Number(s);};
const rate=(s:string,n:number)=>n===0?0:parseAudCents(s);
const bp=(s:string)=>parseAudCents(s);
type Props={lines:PricingLine[];disabled?:boolean;onReplace:(line:PricingLine)=>void;materialSummary?:MaterialSummary|null};
export default function JobCosting({lines,disabled=false,onReplace,materialSummary=null}:Props){
 const [tasks,setTasks]=useState<Task[]>([]);
 const [equipment,setEquipment]=useState<Equipment[]>([]);
 const [fields,setFields]=useState({materials:'',additional:'0',other:'0',dayHours:'8',increment:'0.25',overhead:'0',fixed:'0',profit:'',scope:''});
 const [mode,setMode]=useState<'markup'|'margin'>('markup');
 const [wholeDays,setWholeDays]=useState(false);
 const [materialsAtCost,setMaterialsAtCost]=useState(false);
 const [confirmed,setConfirmed]=useState(false);
 const [attempted,setAttempted]=useState(false);
 const [useLinked,setUseLinked]=useState(false);
 const [sourceAtCalculation,setSourceAtCalculation]=useState<MaterialSummary|null>(null);
 const invalidate=()=>{setConfirmed(false);setAttempted(false);};
 const update=(k:keyof typeof fields,v:string)=>{setFields(old=>({...old,[k]:v}));invalidate();};
 const taskChange=(i:number,patch:Partial<Task>)=>{setTasks(old=>old.map((t,j)=>j===i?{...t,...patch}:t));invalidate();};
 const equipmentChange=(i:number,patch:Partial<Equipment>)=>{setEquipment(old=>old.map((e,j)=>j===i?{...e,...patch}:e));invalidate();};
 const input=(label:string,value:string,change:(s:string)=>void,step='0.01')=><label>{label}<input type="number" min="0" step={step} disabled={disabled} value={value} onChange={e=>change(e.target.value)}/></label>;
 const field=(k:keyof typeof fields,label:string,step='0.01')=>input(label,fields[k],v=>update(k,v),step);
 let result:ReturnType<typeof calculateJobCost>|null=null,issue='';
 if(attempted){
  try{
   if(useLinked&&(!materialSummary||sourceAtCalculation!==materialSummary))throw new Error('Material takeoff or rates changed. Review material costs and calculate again.');
   const x:JobCostInput={
    tasks:tasks.map(t=>{
     if(!t.name.trim())throw new Error('Name each labour task');
     const workers=count(t.workers),assistants=count(t.assistants);
     return {mode:t.mode,areaMilli:t.mode==='area'?parseQuantityMilli(t.area):0,productivityMilli:t.mode==='area'?parseQuantityMilli(t.productivity):0,hoursMilli:t.mode==='hours'?parseQuantityMilli(t.hours):0,workers,assistants,workerRateCents:rate(t.workerRate,workers),assistantRateCents:rate(t.assistantRate,assistants)};
    }),
    equipment:equipment.map(e=>{
     if(!e.name.trim())throw new Error('Name each equipment item');
     return {quantityMilli:e.unit==='fixed'?1000:parseQuantityMilli(e.quantity),rateCents:parseAudCents(e.rate),deliveryCents:parseAudCents(e.delivery)};
    }),
    materialsCents:useLinked?materialSummary!.totalCents+parseAudCents(fields.additional):parseAudCents(fields.materials),otherCents:parseAudCents(fields.other),dayHoursMilli:parseQuantityMilli(fields.dayHours),hourIncrementMilli:parseQuantityMilli(fields.increment),overheadDayCents:parseAudCents(fields.overhead),fixedOverheadCents:parseAudCents(fields.fixed),wholeOverheadDays:wholeDays,profitMode:mode,profitBp:bp(fields.profit),materialsAtCost:mode==='markup'&&materialsAtCost
   };
   result=calculateJobCost(x);
  }catch(e){issue=e instanceof Error?e.message:String(e);}
 }
 function apply(){
  if(disabled||!result||!confirmed||!fields.scope.trim())return;
  if(lines.length&&!window.confirm('Replace ALL existing draft pricing lines with this one fixed-price scope? Existing itemised lines will be removed.'))return;
  onReplace({id:crypto.randomUUID(),label:fields.scope.trim(),kind:'other',quantityMilli:1000,unitPriceCents:result.netCents,taxBasis:'exclusive'});
  setConfirmed(false);
 }
 return <section className="panel no-print"><h2>Cost-based job pricing</h2>
  <p className="muted">Optional private estimator for either trade. Enter actual job costs excluding recoverable GST, including labour on-costs. Existing quote lines are selling prices and are not automatically counted as costs. No internal cost breakdown is sent to the customer.</p>
  <details><summary>Build a cost-based estimate</summary>
   <label><input type="checkbox" checked={useLinked} disabled={disabled} onChange={e=>{setUseLinked(e.target.checked);invalidate();}}/> Use reviewed material takeoff purchase costs</label>
   {useLinked&&<p>{materialSummary?'Linked purchase subtotal: '+aud(materialSummary.totalCents):'Review purchase costs above before calculating.'}</p>}
   <div className="field-grid">{useLinked?field('additional','Additional materials not in takeoff (AUD)'):field('materials','Total material cost (AUD; enter 0 if none)')}{field('other','Other direct costs (AUD)')}{field('dayHours','Working hours per day','0.25')}{field('increment','Round each task up to hours','0.001')}</div>
   <h3>Labour tasks</h3><p className="muted">Tasks are assumed sequential. Daily output is for the entire selected crew, not each person. Include travel and delays as additional hours when needed.</p>
   {tasks.map((t,i)=><div className="line-editor" key={i}><div className="line-title"><strong>Task {i+1}</strong><button type="button" className="text-button" disabled={disabled} onClick={()=>{setTasks(old=>old.filter((_,j)=>j!==i));invalidate();}}>Remove</button></div>
    <label>Task name<input disabled={disabled} value={t.name} onChange={e=>taskChange(i,{name:e.target.value})}/></label>
    <label>Calculation<select disabled={disabled} value={t.mode} onChange={e=>taskChange(i,{mode:e.target.value as Task['mode']})}><option value="area">Area and crew output</option><option value="hours">Estimated elapsed hours</option></select></label>
    <div className="field-grid">{t.mode==='area'?<>{input('Task area (m²)',t.area,v=>taskChange(i,{area:v}),'0.001')}{input('Crew output (m²/day)',t.productivity,v=>taskChange(i,{productivity:v}),'0.001')}</>:input('Elapsed hours',t.hours,v=>taskChange(i,{hours:v}),'0.001')}
    {input('Tradespeople',t.workers,v=>taskChange(i,{workers:v}),'1')}{input('Cost per tradesperson / hour',t.workerRate,v=>taskChange(i,{workerRate:v}))}{input('Assistants',t.assistants,v=>taskChange(i,{assistants:v}),'1')}{input('Cost per assistant / hour',t.assistantRate,v=>taskChange(i,{assistantRate:v}))}</div>
    {result&&<p>{result.taskResults[i].hoursMilli/1000} crew hours · {aud(result.taskResults[i].costCents)}</p>}
   </div>)}
   <button type="button" className="secondary" disabled={disabled||tasks.length>=100} onClick={()=>{setTasks(old=>[...old,newTask()]);invalidate();}}>+ Add labour task</button>
   <h3>Equipment and machinery</h3><p className="muted">Use hire costs or internal owned-equipment costs. Include fuel, delivery and collection only once.</p>
   {equipment.map((e,i)=><div className="line-editor" key={i}><div className="line-title"><strong>Equipment {i+1}</strong><button type="button" className="text-button" disabled={disabled} onClick={()=>{setEquipment(old=>old.filter((_,j)=>j!==i));invalidate();}}>Remove</button></div>
    <label>Equipment name<input disabled={disabled} value={e.name} onChange={v=>equipmentChange(i,{name:v.target.value})}/></label>
    <label>Cost basis<select disabled={disabled} value={e.unit} onChange={v=>equipmentChange(i,{unit:v.target.value as Equipment['unit']})}><option value="hour">Hourly</option><option value="day">Daily</option><option value="fixed">Fixed cost</option></select></label>
    <div className="field-grid">{e.unit!=='fixed'&&input('Billable '+e.unit+'s',e.quantity,v=>equipmentChange(i,{quantity:v}),'0.001')}{input('Cost per '+e.unit,e.rate,v=>equipmentChange(i,{rate:v}))}{input('Delivery / collection',e.delivery,v=>equipmentChange(i,{delivery:v}))}</div>
    {result&&<p>{aud(result.equipmentResults[i])}</p>}
   </div>)}
   <button type="button" className="secondary" disabled={disabled||equipment.length>=100} onClick={()=>{setEquipment(old=>[...old,newEquipment()]);invalidate();}}>+ Add equipment</button>
   <h3>Overheads and profit</h3><div className="field-grid">{field('overhead','Overhead cost per working day')}{field('fixed','Additional fixed overhead')}{field('profit','Target '+mode+' (%)')}</div>
   <label><input type="checkbox" checked={wholeDays} disabled={disabled} onChange={e=>{setWholeDays(e.target.checked);invalidate();}}/> Recover overhead for whole working days (otherwise prorated)</label>
   <label>Profit calculation<select value={mode} disabled={disabled} onChange={e=>{setMode(e.target.value as typeof mode);invalidate();}}><option value="markup">Markup on total cost</option><option value="margin">Margin on selling price</option></select></label>
   {mode==='markup'&&<label><input type="checkbox" checked={materialsAtCost} disabled={disabled} onChange={e=>{setMaterialsAtCost(e.target.checked);invalidate();}}/> Pass materials through at cost; apply markup only to other job costs</label>}
   <button type="button" className="secondary" disabled={disabled} onClick={()=>{setSourceAtCalculation(materialSummary);setAttempted(true);setConfirmed(false);}}>Calculate job price</button>
   {issue&&<p className="error" role="alert">{issue}</p>}
   {result&&<><div className="paper-totals"><div><span>Crew time (sequential)</span><strong>{result.hoursMilli/1000} h / {result.crewDays.toFixed(2)} days</strong></div><div><span>Labour cost</span><strong>{aud(result.labourCents)}</strong></div><div><span>Equipment cost</span><strong>{aud(result.equipmentCents)}</strong></div><div><span>Overheads</span><strong>{aud(result.overheadCents)}</strong></div><div><span>Total job cost</span><strong>{aud(result.totalCostCents)}</strong></div><div><span>Estimated profit before tax</span><strong>{aud(result.profitCents)} ({result.marginPercent.toFixed(2)}% margin)</strong></div><div><span>Sell price ex GST</span><strong>{aud(result.netCents)}</strong></div><div><span>GST (10%)</span><strong>{aud(result.gstCents)}</strong></div><div className="total"><span>Customer price incl GST</span><strong>{aud(result.grossCents)}</strong></div></div>
    <label>Customer-facing agreed scope<textarea disabled={disabled} value={fields.scope} onChange={e=>{setFields(old=>({...old,scope:e.target.value}));setConfirmed(false);}} placeholder="Supply and install paving to agreed areas and specification"/></label>
    <p className="muted">This is a fixed-price package. It replaces all current draft pricing lines; internal inputs remain temporary and are not saved with the quote. Use the existing itemised builder instead if you need separate customer line items.</p>
    <label><input type="checkbox" checked={confirmed} disabled={disabled} onChange={e=>setConfirmed(e.target.checked)}/> I reviewed all direct costs, scope, overheads, profit and GST and want one fixed-price line.</label>
    <button type="button" className="primary" disabled={disabled||!confirmed||!fields.scope.trim()} onClick={apply}>Use fixed-price quote</button>
   </>}
  </details>
 </section>;
}
