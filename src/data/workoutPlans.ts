import type { Exercise } from '../types/workout';
import { exerciseCatalog } from './exercises';

export type PlanId = 'A' | 'B' | 'C' | 'OPTIONAL';
export type WorkoutDuration = 30 | 45;

export interface WorkoutPlan {
  id: PlanId;
  name: string;
  subtitle: string;
  duration: WorkoutDuration;
  exercises: Exercise[];
}

function fromCatalog(id: string, sets?: number): Exercise {
  const item = exerciseCatalog.find(exercise => exercise.id === id);
  if (!item) throw new Error(`Exercise not found in catalog: ${id}`);
  return {
    id: item.id,
    nameEs: item.nameEs,
    nameEn: item.nameEn,
    mode: item.mode,
    equipment: item.equipment,
    sets: sets ?? item.defaultSets,
    reps: item.repRange ? `${item.repRange[0]}–${item.repRange[1]}` : undefined,
    workSeconds: item.workSeconds,
    restSeconds: item.restSeconds,
    weightSuggestion: item.weightSuggestion,
    coaching: item.coaching,
    exerciseDbQuery: item.visualFile,
    alternatives: []
  };
}

const treadmillWarmup: Exercise = {
  id:'treadmill-warmup', nameEs:'Calentamiento en caminadora', nameEn:'Treadmill Warm-up',
  mode:'cardio', equipment:['treadmill'], sets:1, workSeconds:240, restSeconds:20,
  coaching:['Camina erguido y sin sostenerte','Mantén un ritmo que permita hablar en frases cortas'],
  cardio:{machine:'Precor Treadmill',program:'MANUAL',speedKph:5.2,inclinePercent:3}, alternatives:[]
};

const ellipticalWarmup: Exercise = {
  id:'elliptical-warmup', nameEs:'Calentamiento en elíptica', nameEn:'Elliptical Warm-up',
  mode:'cardio', equipment:['elliptical'], sets:1, workSeconds:240, restSeconds:20,
  coaching:['Mantén el torso alto','Usa un ritmo continuo y controlado'],
  cardio:{machine:'Precor EFX Elliptical',program:'MANUAL',resistance:5,crossRamp:12}, alternatives:[]
};

const treadmillFinisher: Exercise = {
  id:'treadmill-finisher', nameEs:'Final en caminadora inclinada', nameEn:'Incline Treadmill Finisher',
  mode:'cardio', equipment:['treadmill'], sets:1, workSeconds:300, restSeconds:0,
  coaching:['No corras si pierdes estabilidad','Reduce primero la inclinación si el esfuerzo supera 8/10'],
  cardio:{machine:'Precor Treadmill',program:'MANUAL',speedKph:5.5,inclinePercent:6}, alternatives:[]
};

const ellipticalFinisher: Exercise = {
  id:'elliptical-finisher', nameEs:'Final en elíptica', nameEn:'Elliptical Finisher',
  mode:'cardio', equipment:['elliptical'], sets:1, workSeconds:300, restSeconds:0,
  coaching:['Mantén una cadencia constante','Sube resistencia antes que perder postura'],
  cardio:{machine:'Precor EFX Elliptical',program:'MANUAL',resistance:8,crossRamp:16}, alternatives:[]
};

function setsFor(duration: WorkoutDuration) { return duration === 45 ? 3 : 2; }

export function buildWorkoutPlan(id: PlanId, duration: WorkoutDuration): WorkoutPlan {
  const sets = setsFor(duration);
  const plans: Record<PlanId, Omit<WorkoutPlan,'duration'>> = {
    A: {
      id:'A', name:'Full Body A', subtitle:'Fuerza base · Piernas, pecho y espalda',
      exercises:[treadmillWarmup,fromCatalog('goblet-squat',sets),fromCatalog('db-bench',sets),fromCatalog('db-row',sets),fromCatalog('db-rdl',sets),fromCatalog('plank',sets),treadmillFinisher]
    },
    B: {
      id:'B', name:'Full Body B', subtitle:'Espalda, hombros y trabajo unilateral',
      exercises:[ellipticalWarmup,fromCatalog('db-reverse-lunge',sets),fromCatalog('hoist-lat-pulldown',sets),fromCatalog('db-shoulder-press',sets),fromCatalog('hoist-row',sets),fromCatalog('dead-bug',sets),ellipticalFinisher]
    },
    C: {
      id:'C', name:'Full Body C', subtitle:'Fuerza completa + acondicionamiento',
      exercises:[treadmillWarmup,fromCatalog('goblet-squat',sets),fromCatalog('hoist-chest-press',sets),fromCatalog('hoist-row',sets),fromCatalog('db-rdl',sets),fromCatalog('hanging-knee-raise',sets),treadmillFinisher]
    },
    OPTIONAL: {
      id:'OPTIONAL', name:'Cardio + Core opcional', subtitle:'Objetivo semanal alcanzado · Sesión ligera',
      exercises:[ellipticalWarmup,fromCatalog('dead-bug',2),fromCatalog('plank',2),ellipticalFinisher]
    }
  };
  return { ...plans[id], duration };
}
