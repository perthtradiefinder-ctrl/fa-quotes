import {useState} from 'react';
import {calculateMaterials,materialRows,validateCatalogue,type PurchaseRate,type MaterialChoice,type MaterialSummary} from './domain/materialCost';
import {parseAudCents} from './domain/parse';
import {aud} from './domain/quote';
import type {Quantity} from './domain/takeoff';

type Props={rows:Quantity[];summary:MaterialSummary|null;onReview:(summary:MaterialSummary|null)=>void;disabled?:boolean};
export default function MaterialCosting({rows,summary,onReview,disabled=false}:Props){
 const [catalogue,setCatalogue]=useState<PurchaseRate[]>([]);
 const [selected,setSelected]=useState<Record<string,string>>({});
 const [material,setMaterial]=useState('');
 const [supplier,setSupplier]=useState('');
 const [price,setPrice]=useState('');
 const [basis,setBasis]=useState<'exclusive'|'inclusive'>('exclusive');
 const [date,setDate]=useState('');
 const [recover,setRecover]=useState(true);
 const [issue,setIssue]=useState('');
 const supplies=materialRows(rows);
 const current=supplies.find(r=>r.label===material)??supplies[0];
 const invalidate=()=>{onReview(null);setIssue('');};
 function add(){
  if(disabled||!current)return;
  try{
   const entry:PurchaseRate={id:crypto.randomUUID(),material:current.label,unit:current.unit,supplier,unitCostCents:parseAudCents(price),basis,priceDate:date};
   const next=validateCatalogue([...catalogue,entry]);
   setCatalogue(next);setSelected(old=>({...old,[entry.material]:entry.id}));setPrice('');setSupplier('');invalidate();
  }catch(e){setIssue(e instanceof Error?e.message:String(e));}
 }
 async function load(file:File){
  if(disabled)return;
  invalidate();
  try{
   if(file.size>500000)throw new Error('Catalogue file is too large');
   const data:unknown=JSON.parse(await file.text());
   const next=validateCatalogue(data);
   setCatalogue(next);setSelected({});onReview(null);
  }catch(e){setIssue(e instanceof Error?e.message:String(e));}
 }
 function download(){
  const url=URL.createObjectURL(new Blob([JSON.stringify(catalogue,null,2)],{type:'application/json'}));
  const a=document.createElement('a');a.href=url;a.download='hava-private-purchase-rates.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function review(){
  if(disabled)return;
  invalidate();
  try{
   const choices:Record<string,MaterialChoice>={};
   for(const row of supplies){const id=selected[row.label];if(id)choices[row.label]=id==='customer-supplied'?{customerSupplied:true}:{rateId:id};}
   onReview(calculateMaterials(rows,catalogue,choices,recover));
  }catch(e){setIssue(e instanceof Error?e.message:String(e));}
 }
 return <section className="panel no-print"><h2>Private supplier purchase costs</h2>
  <p className="muted">Purchase rates are separate from your customer rate book. Use confirmed supplier prices per displayed purchase unit. This catalogue is held in this draft session; export it for reuse in another job. No supplier prices are fetched automatically.</p>
  <details><summary>Purchase catalogue and material costing</summary>
   <label>Import private purchase catalogue (JSON)<input type="file" accept=".json,application/json" disabled={disabled} onChange={e=>{const f=e.target.files?.[0];if(f)void load(f);e.target.value='';}}/></label>
   <button type="button" className="secondary" disabled={!catalogue.length} onClick={download}>Download private purchase catalogue ({catalogue.length} rates)</button>
   {!supplies.length?<p className="muted">Calculate trade takeoff quantities first.</p>:<>
    <h3>Add verified purchase rate</h3>
    <label>Material<select value={current?.label??''} disabled={disabled} onChange={e=>{setMaterial(e.target.value);setPrice('');setSupplier('');}}>{supplies.map(r=><option key={r.label} value={r.label}>{r.label} ({r.unit})</option>)}</select></label>
    <div className="field-grid">
     <label>Supplier / product name<input disabled={disabled} value={supplier} onChange={e=>setSupplier(e.target.value)}/></label>
     <label>Purchase price per {current?.unit}<input type="number" min="0.01" step="0.01" disabled={disabled} value={price} onChange={e=>setPrice(e.target.value)}/></label>
     <label>Purchase GST basis<select disabled={disabled} value={basis} onChange={e=>setBasis(e.target.value as typeof basis)}><option value="exclusive">Excludes GST</option><option value="inclusive">Includes GST</option></select></label>
     <label>Price verified on<input type="date" disabled={disabled} value={date} onChange={e=>setDate(e.target.value)}/></label>
    </div><button type="button" className="secondary" disabled={disabled} onClick={add}>Save purchase rate in session</button>
    <h3>Match purchase rates to quantities</h3>
    {supplies.map(r=><div className="line-editor" key={r.label}><strong>{r.label} — {r.order} {r.unit}</strong><label>Supplier purchase rate<select disabled={disabled} value={selected[r.label]??''} onChange={e=>{setSelected(old=>({...old,[r.label]:e.target.value}));invalidate();}}>
     <option value="">Choose verified purchase rate</option><option value="customer-supplied">Customer supplied — no purchase cost</option>
     {catalogue.filter(p=>p.material===r.label&&p.unit===r.unit).map(p=><option key={p.id} value={p.id}>{p.supplier} · {aud(p.unitCostCents)} / {p.unit} · {p.basis==='inclusive'?'incl':'ex'} GST · {p.priceDate}</option>)}
    </select></label></div>)}
    <label><input type="checkbox" checked={recover} disabled={disabled} onChange={e=>{setRecover(e.target.checked);invalidate();}}/> Exclude recoverable purchase GST from costs</label>
    <p className="muted">All catalogue rates assume taxable purchases at 10%. Confirm supplier prices, pack quantities and GST treatment. Labour, excavation, disposal, delivery and other costs are not included in this material subtotal.</p>
    <button type="button" className="primary" disabled={disabled} onClick={review}>Review and use material costs</button>
    {summary&&<div className="paper-totals">{summary.lines.map(l=><div key={l.material}><span>{l.material} — {l.supplier}</span><strong>{aud(l.costCents)}</strong></div>)}<div className="total"><span>Reviewed material cost</span><strong>{aud(summary.totalCents)}</strong></div></div>}
   </>}
   {issue&&<p className="error" role="alert">{issue}</p>}
  </details>
 </section>;
}
