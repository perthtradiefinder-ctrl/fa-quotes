import type {PricingLine} from './domain/quote';
export interface RateBookItem {
  id: string;
  label: string;
  unit: string;
  unitPriceCents: number;
  kind: PricingLine['kind'];
  taxBasis: PricingLine['taxBasis'];
  supplier: string;
}
export const rateBook: RateBookItem[] = [
  {id: 'r1', label: 'Charcoal paving — supply', unit: 'm²', unitPriceCents: 4500, kind: 'supply', taxBasis: 'inclusive', supplier: 'Sample supplier A'},
  {id: 'r2', label: 'Paving installation labour', unit: 'm²', unitPriceCents: 4500, kind: 'installation', taxBasis: 'inclusive', supplier: 'In-house'},
  {id: 'r3', label: 'Site preparation and compaction', unit: 'm²', unitPriceCents: 2500, kind: 'preparation', taxBasis: 'inclusive', supplier: 'In-house'},
  {id: 'r4', label: 'Remove existing paving', unit: 'm²', unitPriceCents: 3500, kind: 'preparation', taxBasis: 'inclusive', supplier: 'In-house'},
  {id: 'r5', label: 'Limestone border', unit: 'linear m', unitPriceCents: 3000, kind: 'supply', taxBasis: 'inclusive', supplier: 'Sample supplier B'},
  {id:'r6',label:'Illustrative concrete supply',unit:'m³',unitPriceCents:25000,kind:'supply',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r7',label:'Illustrative concrete placement',unit:'m²',unitPriceCents:5000,kind:'installation',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r8',label:'Illustrative bedding sand',unit:'m³',unitPriceCents:8000,kind:'supply',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r9',label:'Illustrative border paver supply',unit:'m²',unitPriceCents:4500,kind:'supply',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r10',label:'Illustrative excavation',unit:'m³',unitPriceCents:9000,kind:'preparation',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r11',label:'Illustrative loose spoil disposal',unit:'m³',unitPriceCents:6500,kind:'preparation',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r12',label:'Illustrative compacted base supply',unit:'m³',unitPriceCents:11000,kind:'supply',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r13',label:'Illustrative base preparation',unit:'m²',unitPriceCents:1000,kind:'preparation',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r14',label:'Illustrative haunch mix',unit:'m³',unitPriceCents:20000,kind:'supply',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r15',label:'Illustrative haunch labour',unit:'linear m',unitPriceCents:1000,kind:'installation',taxBasis:'inclusive',supplier:'Demo only — unverified'},
  {id:'r16',label:'Illustrative reinforcement mesh sheet',unit:'each',unitPriceCents:10000,kind:'supply',taxBasis:'inclusive',supplier:'Demo only — unverified'}
];
export const sampleSuppliers = [
  {name: 'Sample supplier A', category: 'Pavers and blocks', products: 1},
  {name: 'Sample supplier B', category: 'Limestone and edging', products: 1}
];
