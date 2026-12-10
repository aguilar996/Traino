export type LiveEffort = 'strong' | 'normal' | 'tired' | 'exhausted';
export interface LiveAdjustment { loadFactor: number; repReduction: number; extraRest: number; cardioFactor: number; }
export const LIVE_ADJUSTMENTS: Record<LiveEffort, LiveAdjustment> = {
  strong: { loadFactor: 1, repReduction: 0, extraRest: 0, cardioFactor: 1 },
  normal: { loadFactor: 1, repReduction: 0, extraRest: 0, cardioFactor: 1 },
  tired: { loadFactor: 0.9, repReduction: 2, extraRest: 15, cardioFactor: 0.85 },
  exhausted: { loadFactor: 0.8, repReduction: 3, extraRest: 30, cardioFactor: 0.7 }
};
export function adaptReps(original: number, effort: LiveEffort): number {
  return Math.max(1, original - LIVE_ADJUSTMENTS[effort].repReduction);
}
export function adaptRest(original: number, effort: LiveEffort): number {
  return original + LIVE_ADJUSTMENTS[effort].extraRest;
}
export function adaptCardioResistance(original: number, effort: LiveEffort): number {
  return Math.max(1, Math.round(original * LIVE_ADJUSTMENTS[effort].cardioFactor));
}
