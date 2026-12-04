export type HoistStation =
  | 'high-pulley'
  | 'mid-pulley'
  | 'low-pulley'
  | 'press-arms'
  | 'leg-module';

export interface HoistSetup {
  exerciseId: string;
  station: HoistStation;
  attachment: string;
  preparation: string[];
}

export const hoistSetups: HoistSetup[] = [
  {
    exerciseId: 'hoist-lat-pulldown',
    station: 'high-pulley',
    attachment: 'Barra larga',
    preparation: [
      'Conecta la barra larga a la polea alta.',
      'Ajusta el asiento y comprueba el mosquetón.',
      'Selecciona la placa y verifica el recorrido libre.'
    ]
  },

  {
    exerciseId: 'hoist-row',
    station: 'mid-pulley',
    attachment: 'Empuñaduras ajustables',
    preparation: [
      'Conecta las empuñaduras a la polea media.',
      'Ajusta el asiento y la longitud de las correas.',
      'Comprueba que el cable no roce los apoyos.'
    ]
  },

  {
    exerciseId: 'hoist-biceps-curl',
    station: 'low-pulley',
    attachment: 'Barra metálica mediana giratoria',
    preparation: [
      'Conecta la barra a la polea baja.',
      'Verifica el mosquetón y selecciona la placa.'
    ]
  },

  {
    exerciseId: 'hoist-triceps',
    station: 'high-pulley',
    attachment: 'Barra metálica mediana giratoria',
    preparation: [
      'Conecta la barra a la polea alta.',
      'Verifica el mosquetón y selecciona la placa.'
    ]
  },

  {
    exerciseId: 'hoist-chest-press',
    station: 'press-arms',
    attachment: 'Brazos V4',
    preparation: [
      'Ajusta el asiento y los brazos de press.',
      'Comprueba la posición inicial antes de aplicar carga.'
    ]
  },

  {
    exerciseId: 'hoist-incline-press',
    station: 'press-arms',
    attachment: 'Brazos V4',
    preparation: [
      'Configura los brazos para el press inclinado.',
      'Ajusta el respaldo y la posición inicial.',
      'Comprueba que el recorrido diagonal sea cómodo antes de aplicar carga.'
    ]
  },

  {
    exerciseId: 'hoist-pec-fly',
    station: 'press-arms',
    attachment: 'Brazos V4',
    preparation: [
      'Configura los brazos para la apertura de pecho.',
      'Ajusta el asiento y la posición inicial.',
      'Comprueba el recorrido sin llevar los hombros excesivamente hacia atrás.'
    ]
  },

  {
    exerciseId: 'hoist-rear-delt',
    station: 'press-arms',
    attachment: 'Brazos V4',
    preparation: [
      'Configura los brazos para el trabajo de deltoide posterior.',
      'Ajusta el asiento y la posición inicial para realizar la apertura hacia atrás.',
      'Comprueba el recorrido antes de seleccionar la carga de trabajo.'
    ]
  },

  {
    exerciseId: 'hoist-seated-leg-extension',
    station: 'leg-module',
    attachment: 'Rodillos del módulo de piernas',
    preparation: [
      'Selecciona la posición de extensión.',
      'Ajusta los rodillos y el asiento.',
      'Bloquea completamente el pasador amarillo.'
    ]
  },

  {
    exerciseId: 'hoist-seated-leg-curl',
    station: 'leg-module',
    attachment: 'Rodillos del módulo de piernas',
    preparation: [
      'Selecciona la posición de flexión sentado.',
      'Ajusta los rodillos y el asiento.',
      'Bloquea completamente el pasador amarillo.'
    ]
  },

  {
    exerciseId: 'hoist-standing-leg-curl',
    station: 'leg-module',
    attachment: 'Rodillo posterior',
    preparation: [
      'Ajusta el rodillo detrás de la pierna.',
      'Bloquea completamente el pasador amarillo.',
      'Realiza una pierna a la vez.'
    ]
  }
];

export function getHoistSetup(id: string): HoistSetup | undefined {
  return hoistSetups.find(setup => setup.exerciseId === id);
}
