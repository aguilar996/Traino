import type { CatalogExercise } from '../types/catalog';

export const hoistLegExercises: CatalogExercise[] = [
  {
    id: 'hoist-standing-leg-curl', nameEs: 'Curl femoral de pie', nameEn: 'Standing Leg Curl',
    movement: 'knee-flexion', primaryMuscles: ['hamstrings'], secondaryMuscles: ['calves'],
    equipment: ['hoist'], difficulty: 'intermediate', mode: 'reps', loadType: 'machine',
    defaultSets: 2, repRange: [10, 12], restSeconds: 45, weightSuggestion: '10–20 lb',
    coaching: [
      'Módulo de piernas: ajusta el brazo para colocar el rodillo detrás de la parte inferior de la pierna.',
      'Bloquea completamente el pasador amarillo antes de aplicar carga.',
      'Apóyate de forma estable y flexiona la rodilla sin balancear la cadera.',
      'Realiza las repeticiones de ambos lados con control.'
    ],
    compound: false, unilateral: true, fatLossScore: 2, hypertrophyScore: 4, fatigueScore: 2
  },
  {
    id: 'hoist-seated-leg-curl', nameEs: 'Curl femoral sentado', nameEn: 'Seated Leg Curl',
    movement: 'knee-flexion', primaryMuscles: ['hamstrings'], secondaryMuscles: ['calves'],
    equipment: ['hoist'], difficulty: 'beginner', mode: 'reps', loadType: 'machine',
    defaultSets: 3, repRange: [10, 15], restSeconds: 45, weightSuggestion: '20–40 lb',
    coaching: [
      'Módulo de piernas: selecciona una posición inicial de flexión sentado.',
      'Ajusta el asiento y los rodillos al cuerpo; bloquea el pasador amarillo.',
      'Flexiona ambas rodillas tirando del rodillo hacia abajo con control.'
    ],
    compound: false, unilateral: false, fatLossScore: 2, hypertrophyScore: 4, fatigueScore: 2
  },
  {
    id: 'hoist-seated-leg-extension', nameEs: 'Extensión de piernas sentado', nameEn: 'Seated Leg Extension',
    movement: 'knee-extension', primaryMuscles: ['quadriceps'], secondaryMuscles: [],
    equipment: ['hoist'], difficulty: 'beginner', mode: 'reps', loadType: 'machine',
    defaultSets: 3, repRange: [10, 15], restSeconds: 45, weightSuggestion: '20–40 lb',
    coaching: [
      'Módulo de piernas: selecciona una posición inicial de extensión sentado.',
      'Ajusta el asiento y los rodillos al cuerpo; bloquea el pasador amarillo.',
      'Extiende ambas rodillas elevando el rodillo sin golpear el tope.'
    ],
    compound: false, unilateral: false, fatLossScore: 2, hypertrophyScore: 4, fatigueScore: 2
  }
];
