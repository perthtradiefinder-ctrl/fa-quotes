import {useState} from 'react';
import {pavingPreparation} from './domain/pavingPreparation';
import {paving,concrete,preparation,meshTakeoff,type Quantity} from './domain/takeoff';
import {aud, type PricingLine} from './domain/quote';

type Rate={id:string;label:string;unit:string;unitPriceCents:number;kind:PricingLine['kind'];taxBasis:PricingLine['taxBasis']};
type Props={rates:Rate[];lines:PricingLine[];onAdd:(line:PricingLine)=>void;onQuantities?:(rows:Quantity[])=>void;disabled?:boolean};
const defaults={area:'',border:'0',mainWaste:'5',borderWaste:'5',mainPack:'',borderPack:'',bedding:'0',factor:'1',sandStep:'',concreteWaste:'5',concreteStep:'',zones:'',excavation:'0',base:'0',baseFactor:'1',disposalFactor:'1',prepStep:'',haunchLength:'0',haunchWidth:'100',haunchDepth:'100',meshZones:'',sheetLength:'',sheetWidth:'',overlap:'300',meshWaste:'0'};
type Field=keyof typeof defaults;
const n=(v:string,label:string)=>{if(!v.trim())throw new Error('Enter '+label);const value=Number(v);if(!Number.isFinite(value))throw new Error('Invalid '+label);return value;};
const fmt=(v:number)=>v.toLocaleString('en-AU',{maximumFractionDigits:7});
export default function TradeTakeoff({rates,lines,onAdd,onQuantities,disabled=false}:Props) {
 const [autoPrep,setAutoPrep]=useState(false);
 const [surface,setSurface]=useState<'grass'|'sand'|'paving'|'concrete'>('sand');
 const [paverMm,setPaverMm]=useState('60');
 const [prepSummary,setPrepSummary]=useState('');
 const [trade,setTrade]=useState<'paving'|'concrete'>('paving');
 const [fields,setFields]=useState(defaults);
 const [rows,setRows]=useState<Quantity[]>([]);
 const [choices,setChoices]=useState<Record<number,string>>({});
 const [issue,setIssue]=useState('');
 const [confirmed,setConfirmed]=useState(false);
 const [meshSummary,setMeshSummary]=useState('');
 const invalidate=()=>{onQuantities?.([]);setRows([]);setChoices({});setIssue('');setConfirmed(false);setMeshSummary('');setPrepSummary('');};
 const change=(k:Field,v:string)=>{setFields(old=>({...old,[k]:v}));invalidate();};
 const field=(k:Field,label:string,step='0.01')=><label>{label}<input type="number" step={step} min="0" value={fields[k]} disabled={disabled} onChange={e=>change(k,e.target.value)}/></label>;
 const value=(k:Field)=>n(fields[k],k);
 function calculate(){
  invalidate();
  try {
   let result:Quantity[], totalArea:number;
   if(trade==='paving'){
    const areaM2=value('area'),borderM2=value('border'),beddingMm=value('bedding');
    totalArea=areaM2;
    result=paving({areaM2,borderM2,mainWasteBp:Math.round(value('mainWaste')*100),borderWasteBp:Math.round(value('borderWaste')*100),mainPackM2:areaM2>borderM2?value('mainPack'):1,borderPackM2:borderM2>0?value('borderPack'):1,beddingMm,bedFactor:beddingMm>0?value('factor'):1,bedIncrementM3:beddingMm>0?value('sandStep'):1});
   } else {
    const zones=fields.zones.trim().split(/\r?\n/).map((s,i)=>{const parts=s.split(',');if(parts.length!==2)throw new Error('Zone '+(i+1)+': enter area, thickness');return {areaM2:n(parts[0],'zone area'),depthMm:n(parts[1],'zone thickness')};});
    result=concrete(zones,Math.round(value('concreteWaste')*100),value('concreteStep'));
    totalArea=Math.round(zones.reduce((sum,z)=>sum+z.areaM2,0)*10000)/10000;
    if(fields.meshZones.trim()){
     const rectangles=fields.meshZones.trim().split(/\r?\n/).map((line,i)=>{const p=line.split(',');if(p.length!==2)throw new Error('Mesh rectangle '+(i+1)+': enter length mm, width mm');return {lengthMm:n(p[0],'mesh length'),widthMm:n(p[1],'mesh width')};});
     const mesh=meshTakeoff(rectangles,value('sheetLength'),value('sheetWidth'),value('overlap'),Math.round(value('meshWaste')*100),totalArea);
     result.push(mesh.quantity);setMeshSummary(mesh.layouts.map((l,i)=>'Zone '+(i+1)+': '+l.along+' × '+l.across+' = '+l.sheets+' sheets'+(l.rotated?' (rotated)':'')).join('; '));
    }
   }
   const automatic=trade==='paving'&&autoPrep?pavingPreparation({areaM2:totalArea,surface,paverMm:n(paverMm,'paver height'),beddingMm:value('bedding'),newBaseMm:value('base'),haunchM:value('haunchLength'),cementCoverageM:20,disposalRatePerM3:0,handlingFee:0}):null;
   const excavationMm=automatic?.excavationMm??value('excavation'),baseMm=value('base'),haunchLengthM=trade==='paving'?value('haunchLength'):0;
   if([excavationMm,baseMm,haunchLengthM].some(v=>v<0))throw new Error('Preparation depths and lengths cannot be negative');
   if(excavationMm>0||baseMm>0||haunchLengthM>0)result.push(...preparation({areaM2:totalArea,excavationMm,baseMm,baseFactor:baseMm>0?value('baseFactor'):1,disposalFactor:automatic?1:excavationMm>0?value('disposalFactor'):1,incrementM3:value('prepStep'),haunchLengthM,haunchWidthMm:haunchLengthM>0?value('haunchWidth'):0,haunchDepthMm:haunchLengthM>0?value('haunchDepth'):0}));
   if(automatic){result.push({label:'Subgrade compaction',unit:'m²',net:totalArea,order:Math.ceil(totalArea*1000)/1000});setPrepSummary('Cement estimate: '+automatic.cementBags+' × 20 kg bags. '+(automatic.requiresDemolitionReview?'Confirm demolition and separate disposal charges.':'Confirm mixed grass/sand disposal suitability.')+' Add handling separately; avoid double charging haunch mix.');}
   setRows(result);onQuantities?.(result);
  } catch(e){setMeshSummary('');setIssue(e instanceof Error?e.message:String(e));}
 }
 const suitable=(row:Quantity)=>rates.filter(r=>r.unit.trim()===row.unit && r.kind===(['Paving installation','Concrete placement','Haunching labour'].includes(row.label)?'installation':['Excavation','Loose spoil disposal','Base preparation','Subgrade compaction'].includes(row.label)?'preparation':'supply') && Number.isSafeInteger(r.unitPriceCents)&&r.unitPriceCents>0);
 const prefix=(row:Quantity)=>'Takeoff: '+row.label+' — ';
 const exists=(row:Quantity)=>lines.some(l=>l.label.startsWith(prefix(row)));
 const selectedRate=(row:Quantity,i:number)=>suitable(row).find(r=>r.id===choices[i]);
 const outstanding=rows.map((row,i)=>({row,i})).filter(({row})=>!exists(row));
 const ready=confirmed&&outstanding.length>0&&outstanding.every(({row,i})=>!!selectedRate(row,i));
 function add(row:Quantity,i:number){
  if(disabled||!confirmed||exists(row))return;
  const rate=selectedRate(row,i);if(!rate)return;
  onAdd({id:crypto.randomUUID(),label:prefix(row)+rate.label+' ('+row.unit+')',kind:rate.kind,quantityMilli:Math.round(row.order*1000),unitPriceCents:rate.unitPriceCents,taxBasis:rate.taxBasis});
 }
 return <section className="panel no-print"><h2>Hava Chat · Trade takeoff</h2>
  <p className="muted">Use verified, non-overlapping measurements and supplier purchase increments. No automatic border geometry, levels or structural design. Mesh grids assume full sheets, no offcut reuse. Calculate and review before adding priced lines.</p>
  <label>Trade<select value={trade} disabled={disabled} onChange={e=>{setTrade(e.target.value as 'paving'|'concrete');invalidate();}}><option value="paving">Paving</option><option value="concrete">Concreting</option></select></label>
  {trade==='paving'?<div className="field-grid">{field('area','Total measured area (m²)','0.0001')}{field('border','Verified border area (m²)','0.0001')}{field('mainWaste','Main wastage (%)')}{field('borderWaste','Border wastage (%)')}{field('mainPack','Main purchase increment (m²)','0.001')}{field('borderPack','Border purchase increment (m²)','0.001')}{field('bedding','Bedding depth (mm)','1')}{field('factor','Bedding order factor','0.001')}{field('sandStep','Sand purchase increment (m³)','0.001')}</div>:<><label>Measured zones (one per line: area m², thickness mm)<textarea rows={4} value={fields.zones} placeholder="50,100" disabled={disabled} onChange={e=>change('zones',e.target.value)}/></label><div className="field-grid">{field('concreteWaste','Concrete wastage (%)')}{field('concreteStep','Concrete purchase increment (m³)','0.001')}</div><details><summary>Optional reinforcement mesh</summary><p className="muted">Use engineer / job-specified mesh, sheet size and lap. Rectangles must be non-overlapping and match the concrete area. No structural specification is inferred.</p><label>Rectangles (one per line: length mm, width mm)<textarea rows={3} value={fields.meshZones} disabled={disabled} placeholder="8000,10000" onChange={e=>change('meshZones',e.target.value)}/></label><div className="field-grid">{field('sheetLength','Sheet length (mm)','1')}{field('sheetWidth','Sheet width (mm)','1')}{field('overlap','Specified overlap (mm)','1')}{field('meshWaste','Additional whole-sheet allowance (%)')}</div></details></>}
  <details><summary>Optional site preparation and edging</summary>{trade==='paving'&&<><label><input type="checkbox" checked={autoPrep} disabled={disabled} onChange={e=>{setAutoPrep(e.target.checked);if(e.target.checked)setFields(old=>({...old,bedding:'30',factor:'1.2',disposalFactor:'1'}));invalidate();}}/> Use contractor paving preparation defaults</label>{autoPrep&&<><label>Existing surface<select value={surface} disabled={disabled} onChange={e=>{setSurface(e.target.value as typeof surface);invalidate();}}><option value="sand">Natural sand</option><option value="grass">Grass</option><option value="paving">Existing paving</option><option value="concrete">Existing concrete</option></select></label><label>Paver height (mm)<input type="number" min="1" value={paverMm} disabled={disabled} onChange={e=>{setPaverMm(e.target.value);invalidate();}}/></label><p>Automatic excavation uses paver height + bedding + new base. Manual excavation and loose spoil factor are ignored in this mode.</p></>}</>}<p className="muted">Depths apply to the whole measured area; use separate manually priced lines for partial or mixed-depth areas. Set unused depths to zero. Confirm loose spoil and base order factors.</p><div className="field-grid">{field('excavation','Excavation depth (mm)','1')}{field('disposalFactor','Loose spoil factor','0.001')}{field('base','Compacted base depth (mm)','1')}{field('baseFactor','Base order factor','0.001')}{field('prepStep','Volume purchase increment (m³)','0.001')}{trade==='paving'&&<>{field('haunchLength','Haunch length (linear m)','0.001')}{field('haunchWidth','Haunch width (mm)','1')}{field('haunchDepth','Haunch depth (mm)','1')}</>}</div></details>
  <button type="button" className="secondary" disabled={disabled} onClick={calculate}>Calculate quantities</button>
  {issue&&<p className="error" role="alert">{issue}</p>}
  {rows.length>0&&<>{meshSummary&&<p>{meshSummary}</p>}{prepSummary&&<p>{prepSummary}</p>}<label><input type="checkbox" checked={confirmed} disabled={disabled} onChange={e=>setConfirmed(e.target.checked)}/> I checked measured areas, depth, waste, supplier increments and rate units.</label>
  <p className="muted">Add each material or labour line using a positive, matching-unit rate from your rate book. Existing takeoff lines are not overwritten; remove obsolete lines manually. Review all scope before approval, including access, demolition, drainage, cutting, formwork, chairs, joints, pumps, equipment, overheads and any remaining labour. Do not double-charge items included in another rate.</p>
  <button type="button" className="primary" disabled={disabled||!ready} onClick={()=>{if(ready&&!disabled)outstanding.forEach(({row,i})=>add(row,i));}}>Add all reviewed takeoff lines</button>
  {rows.map((row,i)=><div className="line-editor" key={row.label}><strong>{row.label}</strong><p>Net {fmt(row.net)} {row.unit} · Order / quote quantity {fmt(row.order)} {row.unit}</p>
   <label>Rate<select disabled={disabled||exists(row)} value={choices[i]??''} onChange={e=>setChoices(old=>({...old,[i]:e.target.value}))}><option value="">Choose matching rate</option>{suitable(row).map(r=><option value={r.id} key={r.id}>{r.label} · {aud(r.unitPriceCents)} / {r.unit}</option>)}</select></label>
   {!suitable(row).length&&<p className="muted">No matching positive rate. Create one in your rate book before adding.</p>}
   <button type="button" className="secondary" disabled={disabled||!confirmed||exists(row)||!selectedRate(row,i)} onClick={()=>add(row,i)}>{exists(row)?'Already in draft':'Add priced line'}</button></div>)}</>}
 </section>;
}
