import { estimateStrengthSeconds } from '../coach/durationEngine';
import type { Exercise } from '../types/workout';
import { generateStrengthBlock, toWorkoutExercise } from '../coach/workoutGenerator';
import { exerciseCatalog } from './exercises';
import { getHistory } from '../storage/history';
import { getRecoveryEntries } from '../storage/recovery';
import { getRecoveryAdvice } from '../coach/recoveryEngine';
import { getEffectiveSets, getMuscleWork } from '../coach/muscleWork';
import { isExerciseAllowed } from '../storage/exerciseAvailability';
export type PlanId = 'A' | 'B' | 'C' | 'OPTIONAL';
export type WorkoutDuration = 30 | 45;
export interface WorkoutPlan { id: PlanId; name: string; subtitle: string; duration: WorkoutDuration; exercises: Exercise[]; }
type CardioMachine = 'treadmill' | 'elliptical' | 'bike' | 'rower';
const cardioMachines: CardioMachine[] = ['treadmill', 'elliptical', 'bike', 'rower'];
const cardioNames: Record<CardioMachine, [string, string]> = {
  treadmill: ['Caminadora', 'Treadmill'], elliptical: ['Elíptica', 'Elliptical'],
  bike: ['Bicicleta de spinning', 'Spinning Bike'], rower: ['Remo Concept2', 'Concept2 Rower']
};
function cardio(machine: CardioMachine, finish: boolean, seconds: number): Exercise {
  const names = cardioNames[machine];
  const presets = { treadmill: { machine: 'Precor Treadmill', program: 'MANUAL', speedKph: finish ? 5 : 4.5, inclinePercent: finish ? 2 : 1 }, elliptical: { machine: 'Precor EFX Elliptical', program: 'MANUAL', crossRamp: finish ? 10 : 8, resistance: finish ? 6 : 4 }, bike: { machine: 'Stationary Bike', program: 'MANUAL' }, rower: { machine: 'Rowing Machine', program: 'MANUAL' } } as const;
  return { id: `${machine}-${finish ? 'finisher' : 'warmup'}`,
    nameEs: `${finish ? 'Cardio final' : 'Calentamiento'}: ${names[0]}`,
    nameEn: `${finish ? 'Cardio Finisher' : 'Warm-up'}: ${names[1]}`,
    loadType: 'none', mode: 'cardio', equipment: [machine], sets: 1,
    workSeconds: seconds, restSeconds: finish ? 0 : 20,
    coaching: [finish ? 'Cardio final suave o moderado, no un sprint.' : 'Calentamiento suave y progresivo.', 'Ajusta la intensidad para poder hablar sin quedarte sin aire.'],
    cardio: presets[machine], alternatives: [] };
}
function lastCardioMachine(): CardioMachine | undefined {
  const completed = getHistory().filter(w => w.completedAt).sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!));
  for (const workout of completed) for (const set of workout.sets) {
    const match = cardioMachines.find(m => set.exerciseId.includes(m));
    if (match) return match;
  }
  return undefined;
}
function chooseCardio(preferred: CardioMachine): CardioMachine {
  const last = lastCardioMachine();
  const allowed = cardioMachines.filter(m => isExerciseAllowed(`cardio-${m}`));
  return allowed.find(m => m !== last && m === preferred) ?? allowed.find(m => m !== last) ?? allowed[0] ?? preferred;
}
// Match the main coach's current-week + half-weight previous-week coverage.
function optionalCoverage() {
  const now = new Date();
  const monday = new Date(now);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  monday.setHours(0, 0, 0, 0);
  const previousMonday = new Date(monday);
  previousMonday.setDate(previousMonday.getDate() - 7);
  const completed = getHistory().filter(w => w.completedAt);
  const current = getMuscleWork(completed.filter(w => new Date(w.completedAt!) >= monday && new Date(w.completedAt!) <= now));
  const previous = getMuscleWork(completed.filter(w => new Date(w.completedAt!) >= previousMonday && new Date(w.completedAt!) < monday));
  const result: typeof current = {};
  const muscles = new Set([...Object.keys(current), ...Object.keys(previous)]);
  for (const muscle of muscles) {
    result[muscle as keyof typeof current] = {
      directSets: (current[muscle as keyof typeof current]?.directSets ?? 0) + 0.5 * (previous[muscle as keyof typeof previous]?.directSets ?? 0),
      indirectSets: (current[muscle as keyof typeof current]?.indirectSets ?? 0) + 0.5 * (previous[muscle as keyof typeof previous]?.indirectSets ?? 0)
    };
  }
  return result;
}
function optionalCore(): Exercise | undefined {
  const history = getHistory();
  const recentIds = new Set(history.filter(w => w.completedAt)
    .sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!))
    .slice(0, 3).flatMap(w => w.sets.map(s => s.exerciseId)));
  const candidates = exerciseCatalog.filter(x => x.primaryMuscles.includes('core') && x.mode !== 'cardio' && isExerciseAllowed(x.id));
  const chosen = candidates.sort((a, b) => Number(recentIds.has(a.id)) - Number(recentIds.has(b.id))
    || a.fatigueScore - b.fatigueScore || a.id.localeCompare(b.id))[0];
  // Core is still useful for the optional variant, but do not repeat the same exercise unnecessarily.
  return chosen ? toWorkoutExercise(chosen, 2) : undefined;
}
function optionalBalance(excludeIds: string[] = []): Exercise | undefined {
  const history = getHistory();
  const work = optionalCoverage();
  const recent = history.filter(w => w.completedAt)
    .sort((a, b) => Date.parse(b.completedAt!) - Date.parse(a.completedAt!)).slice(0, 2);
  const recentIds = new Set(recent.flatMap(w => w.sets.map(s => s.exerciseId)));
  const muscles = ['hamstrings', 'quadriceps', 'biceps', 'triceps', 'calves', 'shoulders', 'back', 'chest'];
  const candidates = exerciseCatalog.filter(x => !x.compound && x.mode === 'reps' && isExerciseAllowed(x.id)
    && !excludeIds.includes(x.id) && x.primaryMuscles.some(m => muscles.includes(m)));
  const chosen = candidates.sort((a, b) => {
    const aWork = Math.min(...a.primaryMuscles.map(m => getEffectiveSets(work[m] ?? { directSets: 0, indirectSets: 0 })));
    const bWork = Math.min(...b.primaryMuscles.map(m => getEffectiveSets(work[m] ?? { directSets: 0, indirectSets: 0 })));
    const aScore = aWork + (recentIds.has(a.id) ? 5 : 0) + (a.primaryMuscles.includes('calves') ? 2 : 0);
    const bScore = bWork + (recentIds.has(b.id) ? 5 : 0) + (b.primaryMuscles.includes('calves') ? 2 : 0);
    return aScore - bScore || a.fatigueScore - b.fatigueScore || a.id.localeCompare(b.id);
  })[0];
  return chosen ? toWorkoutExercise(chosen, 2) : undefined;
}
export type OptionalVariant = 'recovery' | 'core' | 'balance' | 'conditioning';
export interface OptionalDecision {
  variant: OptionalVariant;
  reason: string;
  recoveryScore: number;
  coreWeightedSets: number;
  gaps: { muscle: string; weightedSets: number }[];
}
// Single decision source for both the optional generator and the Train tab.
export function getOptionalDecision(): OptionalDecision {
  const recovery = getRecoveryAdvice(getRecoveryEntries());
  const work = optionalCoverage();
  const coreWeightedSets = work.core?.directSets ?? 0;
  const muscles = ['chest', 'back', 'quadriceps', 'hamstrings', 'biceps', 'triceps'];
  const gaps = muscles.map(muscle => ({ muscle, weightedSets: work[muscle as keyof typeof work]?.directSets ?? 0 }))
    .filter(item => item.weightedSets < 3).sort((a, b) => a.weightedSets - b.weightedSets);
  let variant: OptionalVariant;
  let reason: string;
  if (recovery.score < 0) {
    variant = 'recovery'; reason = 'Recuperación baja: priorizar cardio suave sin accesorios de fuerza.';
  } else if (coreWeightedSets < 3) {
    variant = 'core'; reason = `Core con ${coreWeightedSets.toFixed(1)} series directas ponderadas, por debajo del umbral de 3.`;
  } else if (gaps.length > 0) {
    variant = 'balance'; reason = `Cobertura baja en ${gaps.map(g => g.muscle).join(', ')}: priorizar un accesorio complementario.`;
  } else {
    variant = 'conditioning'; reason = 'Cobertura muscular suficiente: priorizar acondicionamiento sin añadir series de core.';
  }
  return { variant, reason, recoveryScore: recovery.score, coreWeightedSets, gaps };
}
function buildOptional(duration: WorkoutDuration): WorkoutPlan {
  const decision = getOptionalDecision();
  const { variant } = decision;
  const machine = chooseCardio(variant === 'recovery' ? 'treadmill' : variant === 'conditioning' ? 'rower' : 'bike');
  const total = duration * 60;
  const warmSeconds = variant === 'recovery' ? Math.round(total * 0.55) : Math.round(total * 0.3);
  const exercises: Exercise[] = [cardio(machine, false, warmSeconds)];
  if (variant === 'balance') {
    const balance = optionalBalance(); if (balance) exercises.push(balance);
    // Balance fills the selected deficit. Core is added only in the core variant.
  } else if (variant === 'core') {
    const core = optionalCore(); if (core) exercises.push(core);
  }
  const middleSeconds = exercises.slice(1).reduce((sum, ex) => sum + ex.sets * ((ex.mode === 'reps' ? 50 : ex.workSeconds ?? 30) + ex.restSeconds), 0);
  const finishSeconds = Math.max(180, total - warmSeconds - 20 - middleSeconds);
  // Prefer a different available cardio machine for the finisher, as in main Full Body sessions.
  const finishMachine = cardioMachines.find(m => m !== machine && isExerciseAllowed(`cardio-${m}`)) ?? machine;
  exercises.push(cardio(finishMachine, true, finishSeconds));
  const titles = {
    recovery: ['Recuperación activa opcional', 'Cardio suave y recuperación, sin perseguir fatiga.'],
    balance: ['Equilibrio muscular opcional', 'Accesorios para grupos menos trabajados y cardio.'],
    core: ['Cardio + Core opcional', 'Resistencia y estabilidad del tronco.'],
    conditioning: ['Acondicionamiento opcional', 'Cardio variado y estabilidad.']
  } as const;
  return { id: 'OPTIONAL', name: titles[variant][0], subtitle: titles[variant][1], duration, exercises };
}
export function buildWorkoutPlan(id: PlanId, duration: WorkoutDuration): WorkoutPlan {
  if (id === 'OPTIONAL') return buildOptional(duration);
  const names = {
    A: ['Full Body A', 'Fuerza base · Piernas, pecho y espalda'],
    B: ['Full Body B', 'Espalda, hombros y trabajo unilateral'],
    C: ['Full Body C', 'Cadena posterior y fuerza equilibrada']
  } as const;
  const machine = chooseCardio(id === 'B' ? 'elliptical' : 'treadmill');
  const warm = cardio(machine, false, 240);
  const finisherMachine = cardioMachines.filter(m => m !== machine && isExerciseAllowed(`cardio-${m}`))[0] ?? machine;
  const strength = generateStrengthBlock(id, duration);
  const estimated = strength.reduce((sum, ex) => sum + estimateStrengthSeconds(ex.sets, ex.mode, ex.workSeconds, ex.restSeconds), 0);
  const cap = duration === 30 ? 300 : 480;
  const finish = cardio(finisherMachine, true, Math.min(cap, Math.max(0, duration * 60 - 240 - estimated)));
  return { id, name: names[id][0], subtitle: names[id][1], duration, exercises: [warm, ...strength, finish] };
}
