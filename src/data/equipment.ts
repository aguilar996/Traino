export const trainingProfile = {
  experienceLevel: 'intermediate-advanced'
} as const;

// =====================================================
// AVAILABLE WEIGHTS
// =====================================================

export const dumbbellWeightsLb = [
  5, 10, 12.5, 15, 17.5, 20,
  25, 30, 35, 40, 45, 50
] as const;

export const kettlebellWeightsLb = [
  5, 10, 15, 20, 25, 30
] as const;

export const medicineBallWeightsLb = [
  8, 12, 16, 20, 25
] as const;

export const plyoBoxHeightsIn = [
  16, 20, 24
] as const;

export const hoistV4Plates = [
  { plate: 1, lb: 10, kg: 5 },
  { plate: 2, lb: 20, kg: 9 },
  { plate: 3, lb: 30, kg: 14 },
  { plate: 4, lb: 40, kg: 18 },
  { plate: 5, lb: 50, kg: 23 },
  { plate: 6, lb: 60, kg: 27 },
  { plate: 7, lb: 70, kg: 32 },
  { plate: 8, lb: 80, kg: 36 },
  { plate: 9, lb: 90, kg: 41 },
  { plate: 10, lb: 100, kg: 45 },
  { plate: 11, lb: 110, kg: 50 },
  { plate: 12, lb: 120, kg: 54 },
  { plate: 13, lb: 130, kg: 59 },
  { plate: 14, lb: 140, kg: 64 },
  { plate: 15, lb: 150, kg: 68 }
] as const;

// =====================================================
// EQUIPMENT IDENTIFIERS
// =====================================================

export type EquipmentId =
  | 'dumbbells'
  | 'kettlebell'
  | 'medicineball'
  | 'stabilityball'
  | 'plyobox'
  | 'bench'
  | 'hoist'
  | 'powertower'
  | 'treadmill'
  | 'elliptical'
  | 'bike'
  | 'rower'
  | 'bodyweight';

// =====================================================
// EQUIPMENT CATALOG
// =====================================================

export interface EquipmentDefinition {
  id: EquipmentId;
  name: string;
  category:
    | 'strength'
    | 'functional'
    | 'cardio'
    | 'bodyweight';
  quantity: number;
  brand?: string;
  model?: string;
  capabilities: readonly string[];
}

export const equipmentCatalog: EquipmentDefinition[] = [
  {
    id: 'dumbbells',
    name: 'Mancuernas',
    category: 'strength',
    quantity: 24,
    capabilities: [
      'free-weight',
      'unilateral',
      'bilateral',
      'adjustable-load'
    ]
  },
  {
    id: 'kettlebell',
    name: 'Kettlebells',
    category: 'functional',
    quantity: 6,
    capabilities: [
      'hinge',
      'carry',
      'squat',
      'press'
    ]
  },
  {
    id: 'medicineball',
    name: 'Balones medicinales',
    category: 'functional',
    quantity: 5,
    capabilities: [
      'core',
      'rotation',
      'loaded-movement'
    ]
  },
  {
    id: 'stabilityball',
    name: 'Balones de estabilidad',
    category: 'functional',
    quantity: 3,
    capabilities: [
      'core',
      'balance',
      'stability'
    ]
  },
  {
    id: 'plyobox',
    name: 'Cajón pliométrico 3 en 1',
    category: 'functional',
    quantity: 1,
    capabilities: [
      'step-up',
      'box-squat',
      'plyometric'
    ]
  },
  {
    id: 'bench',
    name: 'Banco ajustable',
    category: 'strength',
    quantity: 2,
    capabilities: [
      'flat',
      'incline',
      'seated-support'
    ]
  },
  {
    id: 'hoist',
    name: 'HOIST V4 Select Series',
    category: 'strength',
    quantity: 1,
    brand: 'HOIST',
    model: 'V4 Select Series',
    capabilities: [
      'high-pulley',
      'mid-pulley',
      'low-pulley',
      'press-arms',
      'leg-module'
    ]
  },
  {
    id: 'powertower',
    name: 'Power Tower / Captain’s Chair',
    category: 'strength',
    quantity: 1,
    capabilities: [
      'pull-up',
      'knee-raise',
      'bodyweight'
    ]
  },
  {
    id: 'treadmill',
    name: 'Caminadora Precor',
    category: 'cardio',
    quantity: 2,
    brand: 'Precor',
    capabilities: [
      'walking',
      'running',
      'incline',
      'intervals'
    ]
  },
  {
    id: 'elliptical',
    name: 'Precor EFX 833',
    category: 'cardio',
    quantity: 1,
    brand: 'Precor',
    model: 'EFX 833',
    capabilities: [
      'low-impact-cardio',
      'resistance',
      'crossramp',
      'intervals'
    ]
  },
  {
    id: 'bike',
    name: 'Spinning Spinner Ride',
    category: 'cardio',
    quantity: 2,
    brand: 'Spinning',
    model: 'Spinner Ride',
    capabilities: [
      'cycling',
      'resistance',
      'intervals',
      'recovery-cardio'
    ]
  },
  {
    id: 'rower',
    name: 'Concept2',
    category: 'cardio',
    quantity: 2,
    brand: 'Concept2',
    capabilities: [
      'rowing',
      'distance',
      'intervals',
      'endurance'
    ]
  },
  {
    id: 'bodyweight',
    name: 'Peso corporal',
    category: 'bodyweight',
    quantity: 1,
    capabilities: [
      'strength',
      'mobility',
      'core',
      'balance'
    ]
  }
];

// =====================================================
// EXISTING INVENTORY API
// =====================================================

export const homeGymInventory = {
  dumbbells: {
    weightsLb: dumbbellWeightsLb,
    pairs: true,
    quantity: 24
  },

  kettlebells: {
    weightsLb: kettlebellWeightsLb,
    quantityPerWeight: 1,
    count: 6
  },

  medicineBalls: {
    weightsLb: medicineBallWeightsLb,
    count: 5
  },

  stabilityBalls: {
    count: 3
  },

  plyoBox: {
    heightsIn: plyoBoxHeightsIn,
    count: 1
  },

  benches: {
    adjustable: true,
    count: 2
  },

  hoistV4: {
    plates: hoistV4Plates,
    count: 1
  },

  powerTower: {
    pullUp: true,
    verticalKneeRaise: true,
    count: 1
  },

  treadmill: {
    brand: 'Precor',
    count: 2
  },

  elliptical: {
    brand: 'Precor',
    model: 'EFX 833',
    count: 1
  },

  stationaryBike: {
    brand: 'Spinning',
    model: 'Spinner Ride',
    available: true,
    count: 2
  },

  rower: {
    brand: 'Concept2',
    available: true,
    count: 2
  }
} as const;

// =====================================================
// HELPERS
// =====================================================

export function getEquipment(
  id: EquipmentId
): EquipmentDefinition | undefined {
  return equipmentCatalog.find(
    equipment => equipment.id === id
  );
}

export function hasEquipment(
  id: EquipmentId
): boolean {
  return Boolean(
    equipmentCatalog.find(
      equipment =>
        equipment.id === id &&
        equipment.quantity > 0
    )
  );
}
