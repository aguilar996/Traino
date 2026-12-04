import type {
  SetResult,
  WorkoutHistoryEntry
} from '../types/history';

import { saveCloudVersion } from './cloudVersions';  const KEY = 'traino-history-v1';
const PENDING_KEY = 'traino-cloud-pending-v1';

const API_URL =
  'https://traino-api.aguilar996.workers.dev';

export type CloudSyncStatus =
  | 'synced'
  | 'pending'
  | 'syncing'
  | 'conflict';

let syncing = false;
let retryTimer: number | undefined;

const RETRY_DELAY = 15000; const SYNC_DEBOUNCE = 5000;  let syncTimer: number | undefined;
const CONFLICT_KEY = 'traino-cloud-conflicts-v1';

function getConflictIds(): string[] {
  try {
    const value = JSON.parse(
      localStorage.getItem(CONFLICT_KEY) ?? '[]'
    );

    return Array.isArray(value)
      ? value.filter((id): id is string => typeof id === 'string')
      : [];
  } catch {
    return [];
  }
}

function markConflict(workoutId: string) {
  const ids = new Set(getConflictIds());
  ids.add(workoutId);

  localStorage.setItem(CONFLICT_KEY, JSON.stringify([...ids]));
  window.dispatchEvent(new Event('traino-cloud-status'));
}

function readAll(): WorkoutHistoryEntry[] {
  try {
    const value = JSON.parse(
      localStorage.getItem(KEY) ?? '[]'
    );

    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function writeAll(entries: WorkoutHistoryEntry[]) {
  localStorage.setItem(
    KEY,
    JSON.stringify(entries)
  );
}

function getPendingIds(): string[] {
  try {
    const value = JSON.parse(
      localStorage.getItem(PENDING_KEY) ?? '[]'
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

function savePendingIds(ids: string[]) {
  localStorage.setItem(
    PENDING_KEY,
    JSON.stringify([...new Set(ids)])
  );

  window.dispatchEvent(
    new Event('traino-cloud-status')
  );
}

export function getCloudSyncStatus(): CloudSyncStatus {
  if (getConflictIds().length > 0) return 'conflict';
  if (syncing) return 'syncing';

  return getPendingIds().length > 0
    ? 'pending'
    : 'synced';
}

export function getPendingSyncCount(): number {
  return getPendingIds().length;
}

function scheduleRetry() {
  if (retryTimer !== undefined) return;

  retryTimer = window.setTimeout(() => {
    retryTimer = undefined;
    void flushCloudQueue();
  }, RETRY_DELAY);
}



async function sendWorkout(
  workout: WorkoutHistoryEntry
): Promise<boolean> {
  try {
    const response = await fetch(
      `${API_URL}/api/history/sync`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(workout)
      }
    );

    if (!response.ok) {
      console.warn(
        '[Traino Cloud] Sync failed:',
        response.status
      );

      return false;
    }

const result = await response.json();

if (
  result?.ok === true &&
  Number.isInteger(result?.synced?.version)
) {
  saveCloudVersion(
    workout.id,
    result.synced.version
  );
}

return result?.ok === true;
  } catch (error) {
    console.warn(
      '[Traino Cloud] Offline or unavailable:',
      error
    );

    return false;
  }
}

export async function flushCloudQueue(): Promise<void> {
  if (syncing) return;

  if (!navigator.onLine) {
    scheduleRetry();
    return;
  }

  const pending = getPendingIds();

  if (pending.length === 0) return;

  syncing = true;

  window.dispatchEvent(
    new Event('traino-cloud-status')
  );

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

      const success = await sendWorkout(workout);

      if (!success) {
        scheduleRetry();
        break;
      }

      const current = readAll().find(
        item => item.id === workoutId
      );

      if (
        current &&
        JSON.stringify(current) !== snapshot
      ) {
        // La sesión cambió durante el envío.
        // Conservamos el ID pendiente.
        continue;
      }

      savePendingIds(
        getPendingIds().filter(
          id => id !== workoutId
        )
      );
    }
  } finally {
    syncing = false;

    window.dispatchEvent(
      new Event('traino-cloud-status')
    );

    if (getPendingIds().length > 0) {
      scheduleRetry();
    }
  }
}

function queueWorkout(workoutId: string) {
  const ids = getPendingIds();

  if (!ids.includes(workoutId)) {
    ids.push(workoutId);
  }

  savePendingIds(ids);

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
  const id =
    `${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 8)}`;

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
