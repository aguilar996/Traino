import { getSessionMode, getStorageKey } from './sessionMode';

export type AdaptiveDecision = 'accepted' | 'original';

export interface AdaptivePlanDecision {
  date: string;
  decision: AdaptiveDecision;
}

const KEY = 'traino-adaptive-plan-v1';

function adaptiveKey(): string | null {
  if (!getSessionMode()) return null;

  return getStorageKey(KEY);
}

export function getAdaptivePlanDecision(
  date = new Date().toLocaleDateString('en-CA')
): AdaptivePlanDecision | undefined {
  const key = adaptiveKey();

  if (!key) return undefined;

  try {
    const value = JSON.parse(
      localStorage.getItem(key) ?? 'null'
    );

    if (!value || value.date !== date) {
      return undefined;
    }

    return value as AdaptivePlanDecision;
  } catch {
    return undefined;
  }
}

export function saveAdaptivePlanDecision(
  decision: AdaptiveDecision,
  date = new Date().toLocaleDateString('en-CA')
): void {
  const key = adaptiveKey();

  if (!key) return;

  const value: AdaptivePlanDecision = {
    date,
    decision
  };

  localStorage.setItem(
    key,
    JSON.stringify(value)
  );
}
