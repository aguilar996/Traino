export type AdaptiveDecision = 'accepted' | 'original';

export interface AdaptivePlanDecision {
  date: string;
  decision: AdaptiveDecision;
}

const KEY = 'traino-adaptive-plan-v1';

export function getAdaptivePlanDecision(
  date = new Date().toLocaleDateString('en-CA')
): AdaptivePlanDecision | undefined {
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? 'null');

    if (!value || value.date !== date) return undefined;

    return value as AdaptivePlanDecision;
  } catch {
    return undefined;
  }
}

export function saveAdaptivePlanDecision(
  decision: AdaptiveDecision,
  date = new Date().toLocaleDateString('en-CA')
) {
  const value: AdaptivePlanDecision = {
    date,
    decision
  };

  localStorage.setItem(KEY, JSON.stringify(value));
}
