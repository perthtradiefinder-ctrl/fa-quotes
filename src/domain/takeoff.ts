/** Deterministic takeoff. Inputs: confirmed non-overlapping m², depth in mm, waste in basis points. */
export type Unit = 'm²' | 'm³' | 'each';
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
