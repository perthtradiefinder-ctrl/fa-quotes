/** Founder trade preferences, not statutory construction requirements. */
export const pavingDefaults = Object.freeze({
 beddingDepthMm:30,
 beddingAllowancePercent:20,
 paverWastePercent:5,
 typicalHardBaseDepthMm:100,
 preferredFallMmPerMetre:[10,15] as const,
 preferredDoorClearanceMm:100,
 haunchWidthMm:100,
 haunchDepthMm:100,
 cementBagKg:20,
 haunchMetresPerBag:20,
 sandShovelsPerCementBag:16,
 compactAfterExcavation:true,
 disposalVolumeFactor:1,
 workingHoursPerDay:8,
 paverHourlyCostCents:4500,
 labourerHourlyCostCents:3500,
 materialMarkupPercent:0,
 productivityM2PerDay:{solo:20,paverAndLabourer:50,twoPaversAndLabourer:60}
});
/** Unconfirmed overhead basis and supplier rates must be configured separately. */
