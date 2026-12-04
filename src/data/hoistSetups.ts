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
    exerciseId: 'hoist-chest-press',
    station: 'press-arms',
    attachment: 'Brazos V4',
    preparation: [
      'Configura los brazos para press de pecho.',
      'Ajusta el asiento para que las empuñaduras queden a una altura cómoda respecto al pecho.',
      'Apoya la espalda y comprueba el recorrido antes de seleccionar la carga.'
    ]
  },

  {
    exerciseId: 'hoist-incline-press',
    station: 'press-arms',
    attachment: 'Brazos V4',
    preparation: [
      'Configura los brazos para press inclinado.',
      'Ajusta el respaldo y la posición inicial.',
      'Comprueba que el recorrido diagonal sea cómodo antes de seleccionar la carga.'
    ]
  },

  {
    exerciseId: 'hoist-pec-fly',
    station: 'press-arms',
    attachment: 'Brazos V4',
    preparation: [
      'Configura los brazos para apertura de pecho.',
      'Ajusta el asiento y la posición inicial.',
      'Comprueba el recorrido sin llevar los hombros excesivamente hacia atrás.'
    ]
  },

  {
    exerciseId: 'hoist-row',
    station: 'mid-pulley',
    attachment: 'Empuñaduras ajustables',
    preparation: [
      'Conecta las empuñaduras a la polea media.',
      'Ajusta el asiento y la longitud de las correas.',
      'Comprueba que el cable tenga recorrido libre antes de seleccionar la carga.'
    ]
  },

  {
    exerciseId: 'hoist-rear-delt',
    station: 'press-arms',
    attachment: 'Brazos V4',
    preparation: [
      'Configura los brazos para deltoide posterior.',
      'Ajusta el asiento para trabajar con el pecho apoyado.',
      'Comprueba que puedas abrir los brazos con un recorrido cómodo antes de seleccionar la carga.'
    ]
  },

  {
    exerciseId: 'hoist-lat-pulldown',
    station: 'high-pulley',
    attachment: 'Barra larga',
    preparation: [
      'Conecta la barra larga a la polea alta.',
      'Ajusta el asiento y comprueba el mosquetón.',
      'Selecciona la carga y verifica que la barra tenga recorrido libre.'
    ]
  },

  {
    exerciseId: 'hoist-biceps-curl',
    station: 'low-pulley',
    attachment: 'Barra metálica mediana giratoria',
    preparation: [
      'Conecta la barra metálica a la polea baja.',
      'Comprueba que el mosquetón esté completamente cerrado.',
      'Selecciona la carga y verifica el recorrido antes de comenzar.'
    ]
  },

  {
    exerciseId: 'hoist-triceps',
    station: 'high-pulley',
    attachment: 'Barra metálica mediana giratoria',
    preparation: [
      'Conecta la barra metálica a la polea alta.',
      'Comprueba que el mosquetón esté completamente cerrado.',
      'Selecciona la carga y comprueba el recorrido manteniendo los codos cerca del cuerpo.'
    ]
  },

  {
    exerciseId: 'hoist-leg-extension',
    station: 'leg-module',
    attachment: 'Rodillos del módulo de piernas',
    preparation: [
      'Configura el módulo para extensión de piernas.',
      'Ajusta el asiento y los rodillos para alinear cómodamente las rodillas con el movimiento.',
      'Bloquea completamente el pasador amarillo antes de aplicar carga.'
    ]
  },

  {
    exerciseId: 'hoist-leg-curl',
    station: 'leg-module',
    attachment: 'Rodillos del módulo de piernas',
    preparation: [
      'Configura el módulo para curl femoral.',
      'Ajusta el asiento y los rodillos para mantener la cadera estable.',
      'Bloquea completamente el pasador amarillo antes de aplicar carga.'
    ]
  },

  {
    exerciseId: 'hoist-seated-leg-extension',
    station: 'leg-module',
    attachment: 'Rodillos del módulo de piernas',
    preparation: [
      'Selecciona la posición de extensión sentado.',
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
      'Ajusta el rodillo detrás de la parte inferior de la pierna.',
      'Bloquea completamente el pasador amarillo.',
      'Comprueba una pierna a la vez que el recorrido sea cómodo antes de seleccionar la carga.'
    ]
  }
];

export function getHoistSetup(id: string): HoistSetup | undefined {
  return hoistSetups.find(setup => setup.exerciseId === id);
}
