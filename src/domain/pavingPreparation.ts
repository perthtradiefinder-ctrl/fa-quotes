/** Contractor-specific paving preparation. All depths are confirmed site measurements. */
export type PavingPreparation = {
 areaM2:number; surface:'grass'|'sand'|'paving'|'concrete';
 paverMm:number; beddingMm:number; newBaseMm:number;
 excavationOverrideMm?:number; haunchM:number; cementCoverageM:number;
 disposalRatePerM3:number; handlingFee:number;
};
export function pavingPreparation(x:PavingPreparation) {
 const values=[x.areaM2,x.paverMm,x.beddingMm,x.newBaseMm,x.haunchM,x.cementCoverageM,x.disposalRatePerM3,x.handlingFee];
 if(values.some(v=>!Number.isFinite(v)||v<0)||!x.areaM2||!x.paverMm||!x.cementCoverageM) throw new Error('Invalid preparation inputs');
 if(!['grass','sand','paving','concrete'].includes(x.surface)) throw new Error('Invalid surface');
 const depth=x.excavationOverrideMm??(x.paverMm+x.beddingMm+x.newBaseMm);
 if(!Number.isFinite(depth)||depth<0) throw new Error('Invalid excavation depth');
 const excavationM3=x.areaM2*depth/1000;
 return {excavationMm:depth,excavationM3,compactionM2:x.areaM2,
 disposalM3:excavationM3,disposalCostCents:Math.round(excavationM3*x.disposalRatePerM3*100),
 handlingCostCents:excavationM3>0?Math.round(x.handlingFee*100):0,
 wasteStream:x.surface==='grass'||x.surface==='sand'?'grass-and-sand': 'confirm-separate-stream',
 cementBags:Math.ceil(x.haunchM/x.cementCoverageM),
 haunchMixM3:x.haunchM*0.01,
 requiresDemolitionReview:x.surface==='paving'||x.surface==='concrete'};
}
export const contractor001PreparationDefaults={beddingMm:30,cementCoverageM:20} as const;
