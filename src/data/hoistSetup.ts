export interface HoistSetup {
  station: string;
  accessory: string;
  position: string;
  verification: string;
}

export const hoistSetups: Record<string, HoistSetup> = {
  'hoist-standing-leg-curl': {
    station: 'Módulo de piernas HOIST V4',
    accessory: 'Rodillo de piernas',
    position:
      'De pie. Coloca el rodillo detrás de la parte inferior de la pierna.',
    verification:
      'Bloquea el pasador amarillo y comprueba que la cadera permanezca estable.'
  },

  'hoist-seated-leg-curl': {
    station: 'Módulo de piernas HOIST V4',
    accessory: 'Rodillos de piernas',
    position:
      'Sentado. Ajusta el asiento y los rodillos para realizar la flexión de rodillas.',
    verification:
      'Comprueba que el pasador amarillo esté completamente bloqueado.'
  },

  'hoist-seated-leg-extension': {
    station: 'Módulo de piernas HOIST V4',
    accessory: 'Rodillo de piernas',
    position:
      'Sentado. Ajusta el asiento y el rodillo para realizar la extensión de rodillas.',
    verification:
      'Bloquea el pasador amarillo y verifica que el movimiento sea libre y controlado.'
  }
};

export function getHoistSetup(exerciseId: string): HoistSetup | null {
  return hoistSetups[exerciseId] ?? null;
}
