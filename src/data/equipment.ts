export const trainingProfile = {
  experienceLevel: 'intermediate-advanced'
} as const;

export const dumbbellWeightsLb = [5, 10, 12.5, 15, 17.5, 20, 25, 30, 35, 40, 45, 50] as const;
export const kettlebellWeightsLb = [5, 10, 15, 20, 25, 30] as const;
export const medicineBallWeightsLb = [8, 12, 16, 20, 25] as const;
export const plyoBoxHeightsIn = [16, 20, 24] as const;

export const hoistV4Plates = [
  { plate: 1, lb: 10, kg: 5 }, { plate: 2, lb: 20, kg: 9 },
  { plate: 3, lb: 30, kg: 14 }, { plate: 4, lb: 40, kg: 18 },
  { plate: 5, lb: 50, kg: 23 }, { plate: 6, lb: 60, kg: 27 },
  { plate: 7, lb: 70, kg: 32 }, { plate: 8, lb: 80, kg: 36 },
  { plate: 9, lb: 90, kg: 41 }, { plate: 10, lb: 100, kg: 45 },
  { plate: 11, lb: 110, kg: 50 }, { plate: 12, lb: 120, kg: 54 },
  { plate: 13, lb: 130, kg: 59 }, { plate: 14, lb: 140, kg: 64 },
  { plate: 15, lb: 150, kg: 68 }
] as const;

export const homeGymInventory = {
  dumbbells: { weightsLb: dumbbellWeightsLb, pairs: true },
  kettlebells: { weightsLb: kettlebellWeightsLb, quantityPerWeight: 1 },
  medicineBalls: { weightsLb: medicineBallWeightsLb },
  plyoBox: { heightsIn: plyoBoxHeightsIn, count: 1 },
  benches: { adjustable: true, count: 2 },
  hoistV4: { plates: hoistV4Plates },
  powerTower: { pullUp: true, verticalKneeRaise: true },
  treadmill: { brand: 'Precor' }, elliptical: { brand: 'Precor' },
  stationaryBike: { available: true }, rower: { available: true }
} as const;
