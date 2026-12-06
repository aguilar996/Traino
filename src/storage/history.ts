import type {
  SetResult,
  WorkoutHistoryEntry
} from '../types/history';

import { getCloudVersion, saveCloudVersion } from './cloudVersions'; import { getSessionMode, canUseCloud } from './sessionMode';

const KEY = 'traino-history-v1';  function historyKey(): string {   const mode = getSessionMode();    if (mode === 'guest') return `${KEY}-guest`;   if (mode === 'account') return `${KEY}-account`;    return ''; }
const PENDING_KEY = 'traino-cloud-pending-v1';
const CONFLICT_KEY = 'traino-cloud-conflicts-v1';

const API_URL =
  'https://traino-api.aguilar996.workers.dev';

const SYNC_DEBOUNCE = 5000;

const RETRY_DELAYS = [
  15000,
  30000,
  60000,
  120000,
  300000
];

export type CloudSyncStatus =
  | 'synced'
  | 'pending'
  | 'syncing'
  | 'conflict';

type SyncResult =
  | 'success'
  | 'retry'
  | 'auth'
  | 'conflict';

let syncing = false;

let retryTimer: number | undefined;
let syncTimer: number | undefined;

let retryAttempt = 0;
let authRequired = false;

function notifyCloudStatus() {
  window.dispatchEvent(
    new Event('traino-cloud-status')
  );
}

function readAll(): WorkoutHistoryEntry[] {
  try {
    const value = JSON.parse(
      localStorage.getItem(historyKey()) ?? '[]'
    );

    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeAll(entries: WorkoutHistoryEntry[]) {
  const key = historyKey();

  if (!key) return;

  localStorage.setItem(
    key,
    JSON.stringify(entries)
  );
}

function readIdList(key: string): string[] {
  try {
    const value = JSON.parse(
      localStorage.getItem(key) ?? '[]'
    );

    return Array.isArray(value)
      ? value.filter(
          (id): id is string =>
            typeof id === 'string'
        )
      : [];
  } catch {
    return [];
  }
}

function getPendingIds(): string[] {
  return readIdList(PENDING_KEY);
}

function getConflictIds(): string[] {
  return readIdList(CONFLICT_KEY);
}

function savePendingIds(ids: string[]) {
  localStorage.setItem(
    PENDING_KEY,
    JSON.stringify([...new Set(ids)])
  );

  notifyCloudStatus();
}

function saveConflictIds(ids: string[]) {
  localStorage.setItem(
    CONFLICT_KEY,
    JSON.stringify([...new Set(ids)])
  );

  notifyCloudStatus();
}

function markConflict(workoutId: string) {
  const conflicts = new Set(getConflictIds());

  conflicts.add(workoutId);

  saveConflictIds([...conflicts]);
}

export function getCloudSyncStatus(): CloudSyncStatus {
  if (getConflictIds().length > 0) {
    return 'conflict';
  }

  if (syncing) {
    return 'syncing';
  }

  return getPendingIds().length > 0
    ? 'pending'
    : 'synced';
}

export function getPendingSyncCount(): number {
  return getPendingIds().length;
}

function clearRetryTimer() {
  if (retryTimer !== undefined) {
    window.clearTimeout(retryTimer);
    retryTimer = undefined;
  }
}

function resetRetry() {
  retryAttempt = 0;
  clearRetryTimer();
}

function scheduleRetry() {
  if (!navigator.onLine || authRequired) {
    return;
  }

  if (retryTimer !== undefined) {
    return;
  }

  if (getPendingIds().length === 0) {
    return;
  }

  const index = Math.min(
    retryAttempt,
    RETRY_DELAYS.length - 1
  );

  const delay = RETRY_DELAYS[index];

  retryAttempt++;

  retryTimer = window.setTimeout(() => {
    retryTimer = undefined;

    void flushCloudQueue();
  }, delay);
}

async function sendWorkout(
  workout: WorkoutHistoryEntry
): Promise<SyncResult> {
  if (!canUseCloud()) return 'auth';
  try {
    const response = await fetch(
      `${API_URL}/api/history/${workout.id.startsWith('v2-') ? 'sync-v2' : 'sync'}`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({   ...workout,   expectedVersion: getCloudVersion(workout.id) ?? 0 })
      }
    );

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      console.warn(
        '[Traino Cloud] Authentication required:',
        response.status
      );

      return 'auth';
    }

    if (response.status === 409) {
      console.warn(
        '[Traino Cloud] Version conflict:',
        workout.id
      );

      return 'conflict';
    }

    if (response.status === 429) {
      console.warn(
        '[Traino Cloud] Rate limited'
      );

      return 'retry';
    }

    if (!response.ok) {
      console.warn(
        '[Traino Cloud] Sync failed:',
        response.status
      );

      return 'retry';
    }

    const result = await response.json();

    if (result?.ok !== true) {
      console.warn(
        '[Traino Cloud] Unexpected response:',
        result
      );

      return 'retry';
    }

    if (
      Number.isInteger(result?.synced?.version)
    ) {
      saveCloudVersion(
        workout.id,
        result.synced.version
      );
    }

    return 'success';
  } catch (error) {
    console.warn(
      '[Traino Cloud] Connection unavailable:',
      error
    );

    return 'retry';
  }
}

export async function flushCloudQueue(): Promise<void> {   if (!canUseCloud()) return;
  if (syncing) return;

  if (!navigator.onLine) {
    return;
  }

  if (authRequired) {
    return;
  }

  const pending = getPendingIds().filter(
    id => !getConflictIds().includes(id)
  );

  if (pending.length === 0) {
    return;
  }

  syncing = true;
  notifyCloudStatus();

  let shouldRetry = false;

  try {
    for (const workoutId of pending) {
      const workout = readAll().find(
        item => item.id === workoutId
      );

      if (!workout) {
        savePendingIds(
          getPendingIds().filter(
            id => id !== workoutId
          )
        );

        continue;
      }

      const snapshot = JSON.stringify(workout);

      const result = await sendWorkout(workout);

      if (result === 'auth') {
        authRequired = true;

        clearRetryTimer();

        break;
      }

      if (result === 'conflict') {
        markConflict(workoutId);

        continue;
      }

      if (result === 'retry') {
        shouldRetry = true;

        break;
      }

      const current = readAll().find(
        item => item.id === workoutId
      );

      if (
        current &&
        JSON.stringify(current) !== snapshot
      ) {
        // Hubo cambios mientras se enviaba.
        // Conservamos la sesión pendiente.
        shouldRetry = true;

        continue;
      }

      savePendingIds(
        getPendingIds().filter(
          id => id !== workoutId
        )
      );

      resetRetry();
    }
  } finally {
    syncing = false;

    notifyCloudStatus();

    if (shouldRetry) {
      scheduleRetry();
    }
  }
}

function queueWorkout(workoutId: string) {   if (!canUseCloud()) return;
  const pending = getPendingIds();

  if (!pending.includes(workoutId)) {
    pending.push(workoutId);
  }

  savePendingIds(pending);

  if (syncTimer !== undefined) {
    window.clearTimeout(syncTimer);
  }

  syncTimer = window.setTimeout(() => {
    syncTimer = undefined;

    void flushCloudQueue();
  }, SYNC_DEBOUNCE);
}

export function startWorkout(
  workoutName: string
): string {
  if (!getSessionMode()) {
    throw new Error('Selecciona Guest o Cuenta antes de entrenar.');
  }
  const id = `v2-${Date.now()}-${crypto.randomUUID()}`;

  const entries = readAll();

  entries.unshift({
    id,
    startedAt: new Date().toISOString(),
    workoutName,
    sets: []
  });

  writeAll(entries.slice(0, 100));

  queueWorkout(id);

  return id;
}

export function recordSet(
  workoutId: string,
  result: SetResult
) {
  const entries = readAll();

  const workout = entries.find(
    item => item.id === workoutId
  );

  if (!workout) return;

  const existing = workout.sets.findIndex(
    set =>
      set.exerciseId === result.exerciseId &&
      set.setNumber === result.setNumber
  );

  if (existing >= 0) {
    workout.sets[existing] = result;
  } else {
    workout.sets.push(result);
  }

  writeAll(entries);

  queueWorkout(workoutId);
}

export function completeWorkout(
  workoutId: string
) {
  const entries = readAll();

  const workout = entries.find(
    item => item.id === workoutId
  );

  if (!workout) return;

  workout.completedAt =
    new Date().toISOString();

  writeAll(entries);

  queueWorkout(workoutId);
}

export function getHistory(): WorkoutHistoryEntry[] {
  return readAll();
}

export function getWorkout(workoutId: string) {
  return readAll().find(
    item => item.id === workoutId
  );
}

export function getLastSets(
  exerciseId: string,
  limit = 3
): SetResult[] {
  const workouts = readAll().filter(
    workout => workout.completedAt
  );

  const latestWorkout = workouts.find(
    workout =>
      workout.sets.some(
        set => set.exerciseId === exerciseId
      )
  );

  if (!latestWorkout) return [];

  return latestWorkout.sets
    .filter(
      set => set.exerciseId === exerciseId
    )
    .sort(
      (a, b) =>
        a.setNumber - b.setNumber
    )
    .slice(0, limit);
}

export function getCompletedThisWeek(
  now = new Date()
): number {
  const start = new Date(now);

  const day = start.getDay();

  const sinceMonday =
    day === 0 ? 6 : day - 1;

  start.setDate(
    start.getDate() - sinceMonday
  );

  start.setHours(0, 0, 0, 0);

  const end = new Date(start);

  end.setDate(end.getDate() + 7);

  return readAll().filter(
    workout =>
      workout.completedAt &&
      new Date(workout.completedAt) >= start &&
      new Date(workout.completedAt) < end
  ).length;
}

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => {
    resetRetry();

    void flushCloudQueue();
  });

  window.addEventListener('focus', () => {
    void flushCloudQueue();
  });

  document.addEventListener(
    'visibilitychange',
    () => {
      if (!document.hidden) {
        void flushCloudQueue();
      }
    }
  );

  window.setTimeout(() => {
    void flushCloudQueue();
  }, 1000);
}
