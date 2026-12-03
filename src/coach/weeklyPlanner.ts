import type { PlanId } from '../data/workoutPlans';

export interface WeeklyRecommendation {
  planId: PlanId;
  label: string;
  targetReached: boolean;
}

export function getWeeklyRecommendation(completedThisWeek: number): WeeklyRecommendation {
  if (completedThisWeek <= 0) return { planId:'A', label:'PRIMERA SESIÓN DE LA SEMANA', targetReached:false };
  if (completedThisWeek === 1) return { planId:'B', label:'SIGUIENTE SESIÓN', targetReached:false };
  if (completedThisWeek === 2) return { planId:'C', label:'COMPLETA TU OBJETIVO', targetReached:false };
  return { planId:'OPTIONAL', label:'SESIÓN OPCIONAL', targetReached:true };
}
