import type { RecoveryEntry, RecoveryLevel, SessionEffort } from '../types/recovery'; import { getSessionMode, getStorageKey } from './sessionMode';
const KEY = 'traino-recovery-v1';  function recoveryKey(): string | null {   if (!getSessionMode()) return null;   return getStorageKey(KEY); }
export function getRecoveryEntries(): RecoveryEntry[] {
  try { const value = JSON.parse(localStorage.getItem(recoveryKey() ?? '') ?? '[]'); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function update(date: string, patch: Partial<RecoveryEntry>) {
  const entries = getRecoveryEntries();
  const index = entries.findIndex(x => x.date === date);
  if (index >= 0) entries[index] = { ...entries[index], ...patch };
  else entries.push({ id: crypto.randomUUID(), date, ...patch });
  const key = recoveryKey(); if (key) localStorage.setItem(key, JSON.stringify(entries.slice(-120)));
}
export function saveRecovery(level: RecoveryLevel, date = new Date().toLocaleDateString('en-CA')) { update(date, { recovery: level }); }
export function saveEffort(effort: SessionEffort, date = new Date().toLocaleDateString('en-CA')) { update(date, { effort }); }
