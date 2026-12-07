import type { WorkoutHistoryEntry } from '../types/history';
export type StrengthPlan = 'A' | 'B' | 'C';
export interface WeeklyStatus { main: number; optional: number; next: StrengthPlan; }
const order: StrengthPlan[] = ['A', 'B', 'C'];
const strengthLetter = (name: string): StrengthPlan | undefined => {
  const letter = name.match(/Full Body ([ABC])\b/i)?.[1]?.toUpperCase();
  return letter === 'A' || letter === 'B' || letter === 'C' ? letter : undefined;
};
const isOptional = (name: string) => /(?:opcional|optional)/i.test(name);
export function getContinuousPlan(history: WorkoutHistoryEntry[], now = new Date()): WeeklyStatus {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const sorted = history.filter(w => w.completedAt && !Number.isNaN(Date.parse(w.completedAt)))
    .sort((a, b) => Date.parse(a.completedAt!) - Date.parse(b.completedAt!));
  const week = sorted.filter(w => new Date(w.completedAt!) >= start && new Date(w.completedAt!) <= now);
  const main = week.filter(w => strengthLetter(w.workoutName)).length;
  const optional = week.filter(w => isOptional(w.workoutName)).length;
  const last = [...sorted].reverse().find(w => strengthLetter(w.workoutName));
  const letter = last ? strengthLetter(last.workoutName) : undefined;
  return { main, optional, next: letter ? order[(order.indexOf(letter) + 1) % 3] : 'A' };
}
