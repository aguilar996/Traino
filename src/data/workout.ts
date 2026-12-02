import type { Exercise } from '../types/workout';

export const starterWorkout: Exercise[] = [
  {
    id: 'treadmill-warmup', nameEs: 'Calentamiento en caminadora', nameEn: 'Treadmill Warm-up', mode: 'cardio',
    equipment: ['treadmill'], sets: 1, workSeconds: 240, restSeconds: 20,
    coaching: ['Camina erguido y sin sostenerte', 'Mantén un ritmo que permita hablar en frases cortas'],
    cardio: { machine: 'Precor Treadmill', program: 'MANUAL', speedKph: 5.2, inclinePercent: 3 },
    alternatives: ['elliptical-warmup']
  },
  {
    id: 'goblet-squat', nameEs: 'Sentadilla goblet', nameEn: 'Goblet Squat', mode: 'reps',
    equipment: ['dumbbells'], sets: 3, reps: '10–12', restSeconds: 45, weightSuggestion: '20–25 lb',
    coaching: ['Pecho alto', 'Rodillas siguen la línea de los pies', 'Termina con 2–3 repeticiones en reserva'],
    alternatives: ['dumbbell-squat']
  },
  {
    id: 'db-bench', nameEs: 'Press de pecho con mancuernas', nameEn: 'Dumbbell Bench Press', mode: 'reps',
    equipment: ['dumbbells', 'bench'], sets: 3, reps: '8–12', restSeconds: 60, weightSuggestion: '15–25 lb por mano',
    coaching: ['Escápulas apoyadas', 'Muñecas sobre codos', 'No rebotes al final'],
    alternatives: ['incline-pushup', 'hoist-chest-press']
  },
  {
    id: 'db-row', nameEs: 'Remo con mancuerna a una mano', nameEn: 'One-arm Dumbbell Row', mode: 'reps',
    equipment: ['dumbbells', 'bench'], sets: 3, reps: '10 por lado', restSeconds: 45, weightSuggestion: '20–30 lb',
    coaching: ['Espalda neutra', 'Lleva el codo hacia la cadera', 'Evita rotar el torso'],
    alternatives: ['hoist-seated-row']
  },
  {
    id: 'db-rdl', nameEs: 'Peso muerto rumano con mancuernas', nameEn: 'Dumbbell Romanian Deadlift', mode: 'reps',
    equipment: ['dumbbells'], sets: 3, reps: '10–12', restSeconds: 60, weightSuggestion: '20–30 lb por mano',
    coaching: ['Cadera hacia atrás', 'Pesas cerca de las piernas', 'Detente antes de perder la espalda neutra'],
    alternatives: ['kettlebell-deadlift']
  },
  {
    id: 'plank', nameEs: 'Plancha', nameEn: 'Plank', mode: 'timer',
    equipment: ['bodyweight'], sets: 3, workSeconds: 30, restSeconds: 25,
    coaching: ['Aprieta glúteos', 'Costillas hacia abajo', 'Respira sin perder la posición'],
    alternatives: ['dead-bug']
  },
  {
    id: 'treadmill-finisher', nameEs: 'Final en caminadora inclinada', nameEn: 'Incline Treadmill Finisher', mode: 'cardio',
    equipment: ['treadmill'], sets: 1, workSeconds: 240, restSeconds: 0,
    coaching: ['No corras si pierdes estabilidad', 'Reduce primero la inclinación si el esfuerzo supera 8/10'],
    cardio: { machine: 'Precor Treadmill', program: 'MANUAL', speedKph: 5.5, inclinePercent: 6 },
    alternatives: ['elliptical-finisher']
  }
];
