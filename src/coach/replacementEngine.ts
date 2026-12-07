import { exerciseCatalog } from '../data/exercises';
import type { CatalogExercise } from '../types/catalog';
import { isExerciseAllowed } from '../storage/exerciseAvailability';

export type ReplacementReason = 'occupied' | 'variation' | 'easier' | 'harder';
export interface RankedReplacement { exercise: CatalogExercise; score: number; note: string; }
const difficultyRank = { beginner: 1, intermediate: 2, advanced: 3 } as const;
const overlap = <T,>(a: T[], b: T[]) => a.filter(value => b.includes(value)).length;

export function findReplacements(currentId: string, reason: ReplacementReason, limit = 4): RankedReplacement[] {
  const cardioAliases: Record<string, string> = {
    'elliptical-warmup': 'cardio-elliptical', 'elliptical-finisher': 'cardio-elliptical',
    'treadmill-warmup': 'cardio-treadmill', 'treadmill-finisher': 'cardio-treadmill',
    'bike-warmup': 'cardio-bike', 'bike-finisher': 'cardio-bike',
    'rower-warmup': 'cardio-rower', 'rower-finisher': 'cardio-rower'
  };
  const current = exerciseCatalog.find(e => e.id === (cardioAliases[currentId] ?? currentId));
  if (!current) return [];
  return exerciseCatalog
    .filter(candidate => candidate.id !== current.id && isExerciseAllowed(candidate.id))
    .map(candidate => {
      let score = 0;
      if (candidate.movement === current.movement) score += 55;
      score += overlap(candidate.primaryMuscles, current.primaryMuscles) * 18;
      score += overlap(candidate.secondaryMuscles, current.secondaryMuscles) * 4;
      if (candidate.mode === current.mode) score += 5;
      const sameEquipment = candidate.equipment.every(e => current.equipment.includes(e));
      if (reason === 'occupied') score += sameEquipment ? -18 : 14;
      if (reason === 'variation') score += candidate.movement === current.movement ? 12 : 0;
      if (reason === 'easier') score += difficultyRank[candidate.difficulty] < difficultyRank[current.difficulty] ? 20 : candidate.fatigueScore < current.fatigueScore ? 12 : -5;
      if (reason === 'harder') score += difficultyRank[candidate.difficulty] > difficultyRank[current.difficulty] ? 20 : candidate.fatigueScore > current.fatigueScore ? 12 : -5;
      return { exercise: candidate, score, sameEquipment };
    })
    .filter(result => result.score >= 55)
    .sort((a, b) => b.score - a.score || a.exercise.id.localeCompare(b.exercise.id))
    .slice(0, limit)
    .map(({ exercise, score, sameEquipment }) => ({
      exercise, score,
      note: reason === 'occupied' ? `${exercise.movement === current.movement ? 'Mismo patrón' : 'Patrón compatible'} · ${sameEquipment ? 'usa parte del mismo equipo' : 'equipo diferente'}`
        : reason === 'easier' ? 'Alternativa más estable o de menor fatiga.'
        : reason === 'harder' ? 'Alternativa con mayor demanda.'
        : 'Variante compatible con el mismo objetivo principal.'
    }));
}
