import type { WorkoutHistoryEntry } from '../types/history';
export type StrengthPlan = 'A' | 'B' | 'C';
export interface WeeklyStatus { main: number; optional: number; next: StrengthPlan; }
const order: StrengthPlan[] = ['A','B','C'];
const isStrength = (name: string): name is string => /Full Body [ABC]\b/i.test(name);
export function getContinuousPlan(history: WorkoutHistoryEntry[], now = new Date()): WeeklyStatus {
  const start = new Date(now);
  start.setHours(0,0,0,0);
  start.setDate(start.getDate() - ((start.getDay()+6)%7));
  const completed = history.filter(w => w.completedAt && !Number.isNaN(Date.parse(w.completedAt)));
  const sorted = [...completed].sort((a,b) => Date.parse(a.completedAt!) - Date.parse(b.completedAt!));
  const thisWeek = sorted.filter(w => new Date(w.completedAt!) >= start && new Date(w.completedAt!) <= now);
  const main = thisWeek.filter(w => isStrength(w.workoutName)).length;
  const optional = thisWeek.filter(w => /Cardio \+ Core opcional/i.test(w.workoutName)).length;
  const lastStrength = [...sorted].reverse().find(w => isStrength(w.workoutName));
  const lastLetter = lastStrength?.workoutName.match(/Full Body ([ABC])\b/i)?.[1]?.toUpperCase() as StrengthPlan | undefined;
  return { main, optional, next: lastLetter ? order[(order.indexOf(lastLetter)+1)%3] : 'A' };
}
