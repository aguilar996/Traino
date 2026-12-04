import type { RecoveryEntry, RecoveryLevel, SessionEffort } from '../types/recovery';
const KEY = 'traino-recovery-v1';
export function getRecoveryEntries(): RecoveryEntry[] {
  try { const value = JSON.parse(localStorage.getItem(KEY) ?? '[]'); return Array.isArray(value) ? value : []; }
  catch { return []; }
}
function update(date: string, patch: Partial<RecoveryEntry>) {
  const entries = getRecoveryEntries();
  const index = entries.findIndex(x => x.date === date);
  if (index >= 0) entries[index] = { ...entries[index], ...patch };
  else entries.push({ id: crypto.randomUUID(), date, ...patch });
  localStorage.setItem(KEY, JSON.stringify(entries.slice(-120)));
}
export function saveRecovery(level: RecoveryLevel, date = new Date().toLocaleDateString('en-CA')) { update(date, { recovery: level }); }
export function saveEffort(effort: SessionEffort, date = new Date().toLocaleDateString('en-CA')) { update(date, { effort }); }
