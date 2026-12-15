/** Deterministic takeoff. Inputs: confirmed non-overlapping m², depth in mm, waste in basis points. */
export type Unit = 'm²' | 'm³' | 'each' | 'linear m';
export type Quantity = {label:string; unit:Unit; net:number; order:number};
const check=(n:number,min:number,max:number,label:string)=>{if(!Number.isFinite(n)||n<min||n>max)throw new Error(label+' must be between '+min+' and '+max);return n;};
const fixed=(n:number,scale:number,label:string)=>{const v=n*scale; if(Math.abs(v-Math.round(v))>1e-6)throw new Error(label+' has too many decimal places');return BigInt(Math.round(v));};
const area=(n:number)=>fixed(check(n,0,1000000,'Area'),10000,'Area');
const mm=(n:number)=>fixed(check(n,0,10000,'Depth (mm)'),1,'Depth');
const waste=(n:number)=>fixed(check(n,0,10000,'Waste (basis points)'),1,'Waste');
const ceil=(n:bigint,d:bigint)=>(n+d-1n)/d;
// Integer rational arithmetic; order is rounded UP to the specified increment.
function qty(label:string,unit:Unit,n:bigint,d:bigint,w:bigint,step:number):Quantity {
 const s=fixed(check(step,0.001,100000,'Purchase increment'),1000,'Purchase increment');
 const order=ceil(n*(10000n+w)*1000n,d*10000n*s)*s;
 if(order>1000000000000n)throw new Error('Order exceeds supported range');
 return {label,unit,net:Number(n)/Number(d),order:Number(order)/1000};
}
export type PavingInput={areaM2:number;borderM2:number;mainWasteBp:number;borderWasteBp:number;mainPackM2:number;borderPackM2:number;beddingMm:number;bedFactor:number;bedIncrementM3:number};
export function paving(x:PavingInput):Quantity[] {
 const a=area(x.areaM2),b=area(x.borderM2);if(a===0n||b>a)throw new Error('Area must be positive and border cannot exceed total area');
 const f=fixed(check(x.bedFactor,1,5,'Bedding order factor'),1000,'Bedding factor');
 const out:Quantity[]=[];
 if(a>b)out.push(qty('Main pavers','m²',a-b,10000n,waste(x.mainWasteBp),x.mainPackM2));
 if(b>0n)out.push(qty('Border pavers','m²',b,10000n,waste(x.borderWasteBp),x.borderPackM2));
 const depth=mm(x.beddingMm);
 if(depth>0n){const net=a*depth;const q=qty('Bedding sand','m³',net*f,10000000000n,0n,x.bedIncrementM3);out.push({...q,net:Number(net)/10000000});}
 out.push(qty('Paving installation','m²',a,10000n,0n,0.001));return out;
}
export type ConcreteZone={areaM2:number;depthMm:number};
export function concrete(zones:ConcreteZone[],wasteBp:number,incrementM3:number):Quantity[]{
 if(!zones.length||zones.length>100)throw new Error('Enter 1–100 measured zones');
 let a=0n,v=0n;for(const z of zones){const za=area(z.areaM2),d=mm(z.depthMm);if(za===0n||d===0n)throw new Error('Each zone needs positive area and thickness');a+=za;v+=za*d;}
 if(a>10000000000n)throw new Error('Total area exceeds supported range');
 return [qty('Concrete supply','m³',v,10000000n,waste(wasteBp),incrementM3),qty('Concrete placement','m²',a,10000n,0n,0.001)];
}

/** Optional preparation quantities; use verified depth, not a site-design recommendation. */
export type PreparationInput={areaM2:number;excavationMm:number;baseMm:number;baseFactor:number;disposalFactor:number;incrementM3:number;haunchLengthM:number;haunchWidthMm:number;haunchDepthMm:number};
export function preparation(x:PreparationInput):Quantity[]{
 const a=area(x.areaM2),e=mm(x.excavationMm),b=mm(x.baseMm);
 if(a===0n)throw new Error('Preparation area must be positive');
 const bf=fixed(check(x.baseFactor,1,5,'Base order factor'),1000,'Base factor');
 const df=fixed(check(x.disposalFactor,1,5,'Loose disposal factor'),1000,'Disposal factor');
 const l=fixed(check(x.haunchLengthM,0,1000000,'Haunch length'),1000,'Haunch length'),w=mm(x.haunchWidthMm),d=mm(x.haunchDepthMm);
 const rows:Quantity[]=[];
 if(e>0n){
  rows.push(qty('Excavation','m³',a*e,10000000n,0n,0.001));
  const q=qty('Loose spoil disposal','m³',a*e*df,10000000000n,0n,x.incrementM3);
  rows.push(q);
 }
 if(b>0n){
  const q=qty('Compacted base supply','m³',a*b*bf,10000000000n,0n,x.incrementM3);
  rows.push({...q,net:Number(a*b)/10000000});
  rows.push(qty('Base preparation','m²',a,10000n,0n,0.001));
 }
 if(l>0n){
  if(w===0n||d===0n)throw new Error('Enter positive haunch width and depth');
  rows.push(qty('Haunching mix','m³',l*w*d,1000000000n,0n,x.incrementM3));
  rows.push(qty('Haunching labour','linear m',l,1000n,0n,0.001));
 }
 return rows;
}
export type MeshZone={lengthMm:number;widthMm:number};
export type MeshLayout={sheets:number;along:number;across:number;rotated:boolean};
/** Full-sheet grid estimate per rectangular zone. No offcut reuse or engineering design. */
export function meshLayout(z:MeshZone,sheetLengthMm:number,sheetWidthMm:number,overlapMm:number):MeshLayout{
 const l=mmDimension(z.lengthMm,'Zone length'),w=mmDimension(z.widthMm,'Zone width');
 const sl=mmDimension(sheetLengthMm,'Sheet length'),sw=mmDimension(sheetWidthMm,'Sheet width');
 const o=fixed(check(overlapMm,0,10000,'Overlap'),1,'Overlap');
 if(o>=sl||o>=sw)throw new Error('Overlap must be less than both sheet dimensions');
 const count=(n:bigint,s:bigint)=>n<=s?1n:1n+ceil(n-s,s-o);
 const layout=(a:bigint,b:bigint,rotated:boolean)=>{
  const along=count(l,a),across=count(w,b),total=along*across;
  if(total>1000000000n)throw new Error('Mesh quantity exceeds supported range');
  return {sheets:Number(total),along:Number(along),across:Number(across),rotated};
 };
 const direct=layout(sl,sw,false),rotated=layout(sw,sl,true);
 return rotated.sheets<direct.sheets?rotated:direct;
}
function mmDimension(n:number,label:string){return fixed(check(n,1,1000000,label),1,label);}
export function meshTakeoff(zones:MeshZone[],sheetLengthMm:number,sheetWidthMm:number,overlapMm:number,wasteBp:number,expectedAreaM2:number):{quantity:Quantity;layouts:MeshLayout[]}{
 if(!zones.length||zones.length>100)throw new Error('Enter 1–100 mesh rectangles');
 const layouts=zones.map(z=>meshLayout(z,sheetLengthMm,sheetWidthMm,overlapMm));
 const measured=zones.reduce((sum,z)=>sum+BigInt(z.lengthMm)*BigInt(z.widthMm),0n);
 if(measured!==area(expectedAreaM2)*100n)throw new Error('Mesh rectangle area must equal measured concrete area (or price reinforcement manually)');
 const total=layouts.reduce((sum,z)=>sum+BigInt(z.sheets),0n);
 return {quantity:qty('Reinforcement mesh','each',total,1n,waste(wasteBp),1),layouts};
}
