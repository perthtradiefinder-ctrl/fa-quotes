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
  {id: 'r5', label: 'Limestone border', unit: 'linear m', unitPriceCents: 3000, kind: 'supply', taxBasis: 'inclusive', supplier: 'Sample supplier B'}
];
export const sampleSuppliers = [
  {name: 'Sample supplier A', category: 'Pavers and blocks', products: 1},
  {name: 'Sample supplier B', category: 'Limestone and edging', products: 1}
];
