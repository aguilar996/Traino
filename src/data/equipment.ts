export const homeGymInventory = {
  dumbbells: { available: true, pairs: true, minLb: 5, maxLb: 50, stepLb: 5 },
  kettlebells: { available: true, pairs: false, weightsLb: [5,10,15,20,25,30] },
  medicineBalls: { available: true, weightsLb: [8,12,16,20,25] },
  plyoBox: { available: true, heightsIn: [16,20,24] },
  stabilityBalls: { available: true, count: 3 },
  benches: { available: true, adjustable: true, count: 2 },
  powerTower: { available: true, pullUp: true, verticalKneeRaise: true },
  hoistV4: { available: true, stackKgApprox: 68 },
  treadmill: { available: true, brand: 'Precor', likelyModel: 'TRM 835/P30', speedKph: [0.8,25.5], inclinePercent: [-3,15] },
  elliptical: { available: true, brand: 'Precor', likelyModel: 'EFX 833/P30', resistanceLevels: 20, crossRampDegrees: [10,35] },
  stationaryBike: { available: true },
  rower: { available: true }
} as const;
