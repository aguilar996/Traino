export type SessionMinutes = 30 | 45;
export interface FinisherDecision { seconds: number; remainingSeconds: number; overTarget: boolean; }
export function calculateFinisherDuration(targetMinutes: SessionMinutes, elapsedSeconds: number): FinisherDecision {
  const target = targetMinutes * 60;
  const remainingSeconds = Math.max(0, target - Math.max(0, elapsedSeconds));
  const cap = targetMinutes === 30 ? 300 : 480;
  // Never extend a workout solely to fill time. A very short remainder becomes an optional finish.
  return { seconds: Math.min(cap, remainingSeconds), remainingSeconds, overTarget: remainingSeconds === 0 };
}
export function estimateStrengthSeconds(sets: number, mode: string, workSeconds: number | undefined, restSeconds: number): number {
  const effort = mode === 'reps' ? 55 : workSeconds ?? 35;
  return sets * effort + Math.max(0, sets - 1) * restSeconds + 50;
}
