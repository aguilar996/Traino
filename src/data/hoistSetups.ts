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

// HOIST V4 Press Arm / V4 Elite: conservamos los IDs existentes.
// Fuente de referencia: póster de ejercicios V4 y manual V4 Press Arm.
// El póster no especifica números de posición ni orientación exacta del asiento.
export const hoistSetups: HoistSetup[] = [
  {
    exerciseId: 'hoist-chest-press',
    station: 'press-arms',
    attachment: 'Empuñaduras rígidas del brazo V4',
    preparation: [
      'Ajusta el brazo V4 a una posición de press vertical compatible con el recorrido.',
      'Ajusta el respaldo para mantener la espalda apoyada y las empuñaduras a una altura cómoda del pecho.',
      'Sujeta las empuñaduras rígidas del brazo de press; no necesitas las correas para esta variante.',
      'Comprueba el recorrido con carga mínima antes de comenzar.'
    ]
  },
  {
    exerciseId: 'hoist-incline-press',
    station: 'press-arms',
    attachment: 'Empuñaduras articuladas del brazo V4',
    preparation: [
      'Ajusta el brazo V4 y el respaldo para el press inclinado.',
      'Utiliza las empuñaduras articuladas indicadas para Incline Press en el póster HOIST.',
      'Comprueba que el movimiento diagonal resulte cómodo y que ambos lados tengan recorrido libre.',
      'Empieza con carga ligera y no fuerces la posición de los hombros.'
    ]
  },
  {
    exerciseId: 'hoist-pec-fly',
    station: 'press-arms',
    attachment: 'Dos correas con asas del V4',
    preparation: [
      'Ajusta el brazo V4 y el respaldo para Pectoral Fly.',
      'Utiliza las dos correas con asas indicadas por HOIST, conectadas a los puntos de ejercicio correspondientes.',
      'No confundas este movimiento con un press usando las empuñaduras rígidas.',
      'Comprueba el recorrido de apertura y cierre con carga mínima, sin forzar los hombros.'
    ]
  },
  {
    exerciseId: 'hoist-row',
    station: 'press-arms',
    attachment: 'Empuñaduras rígidas del brazo V4 (Seated Midrow)',
    preparation: [
      'El póster HOIST describe Seated Midrow utilizando los agarres del brazo V4.',
      'Ajusta el brazo V4 y el respaldo para la posición de remo sentado.',
      'Comprueba el recorrido con carga mínima y mantén el torso estable.',
      'Este ejercicio continúa excluido globalmente en Traino hasta validar su compatibilidad física en tu gimnasio.'
    ]
  },
  {
    exerciseId: 'hoist-rear-delt',
    station: 'press-arms',
    attachment: 'Dos correas con asas del V4',
    preparation: [
      'Selecciona la configuración Seated Rear Delt del brazo V4, no la de Reverse Pec Deck de otra máquina.',
      'Ajusta los rodillos multifunción para estabilizar la posición, como indica el póster HOIST.',
      'Sujeta ambas correas con asas conectadas a los puntos de ejercicio previstos para el V4.',
      'No utilices las empuñaduras rígidas como sustituto automático de las correas.',
      'La orientación exacta del asiento y los números de ajuste no están especificados en el material revisado: confirma la posición con el diagrama del ejercicio antes de cargar.',
      'Comprueba con carga mínima que ambos brazos se muevan sin obstáculos y sin forzar los hombros.'
    ]
  },
  {
    exerciseId: 'hoist-lat-pulldown',
    station: 'high-pulley',
    attachment: 'Barra larga de jalón',
    preparation: [
      'Ajusta el brazo V4 según la configuración Lat Pulldown del fabricante.',
      'Sujeta la barra larga de jalón y verifica que el mecanismo y los puntos de conexión estén asegurados.',
      'Ajusta el asiento y comprueba que el recorrido hacia el pecho quede libre.',
      'Empieza con una carga ligera y evita tirar detrás de la cabeza.'
    ]
  },
  {
    exerciseId: 'hoist-biceps-curl',
    station: 'low-pulley',
    attachment: 'Barra de curl de polea baja',
    preparation: [
      'Conecta la barra de curl a la polea baja correspondiente.',
      'Verifica que el mosquetón esté cerrado y que el cable tenga recorrido libre.',
      'Mantén los codos estables y comienza con carga ligera.'
    ]
  },
  {
    exerciseId: 'hoist-triceps',
    station: 'high-pulley',
    attachment: 'Barra metálica mediana giratoria',
    preparation: [
      'Conecta la barra metálica a la polea alta para la variante Triceps Pushdown.',
      'Comprueba que el mosquetón esté cerrado y que la barra tenga recorrido libre.',
      'Mantén los codos cerca del cuerpo y comienza con carga ligera.',
      'No confundir con Seated Triceps Extension, que utiliza dos correas desde la polea media.'
    ]
  },
  {
    exerciseId: 'hoist-seated-leg-extension',
    station: 'leg-module',
    attachment: 'Rodillos del módulo de piernas',
    preparation: [
      'Selecciona la posición de extensión de piernas sentado.',
      'Ajusta el asiento y los rodillos autoalineables a la longitud de tus piernas.',
      'Bloquea completamente el pasador amarillo y comprueba el recorrido antes de cargar.'
    ]
  },
  {
    exerciseId: 'hoist-seated-leg-curl',
    station: 'leg-module',
    attachment: 'Rodillos del módulo de piernas',
    preparation: [
      'Selecciona la posición de curl femoral sentado.',
      'Ajusta el asiento y los rodillos autoalineables a la longitud de tus piernas.',
      'Bloquea completamente el pasador amarillo y comprueba el recorrido antes de cargar.'
    ]
  },
  {
    exerciseId: 'hoist-standing-leg-curl',
    station: 'leg-module',
    attachment: 'Rodillo posterior',
    preparation: [
      'Esta variante de pie requiere validación específica; la ficha V4 Elite confirma el curl sentado, no el de pie.',
      'No improvises la posición del módulo ni del rodillo para hacerla de pie.',
      'Mantén este ejercicio desactivado hasta confirmar una configuración documentada y compatible.'
    ]
  }
];

export function getHoistSetup(id: string): HoistSetup | undefined {
  return hoistSetups.find(setup => setup.exerciseId === id);
}
