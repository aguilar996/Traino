import type {
  SetResult,
  WorkoutHistoryEntry
} from '../types/history';

import {
  getCloudVersion,
  saveCloudVersion
} from './cloudVersions';

import {
  getSession,
  getSessionMode,
  getStorageKey,
  canUseCloud
} from './sessionMode';

const KEY = 'traino-history-v1';
const PENDING_KEY = 'traino-cloud-pending-v1';
const CONFLICT_KEY = 'traino-cloud-conflicts-v1';

const API_URL =  '';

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
  | 'conflict'
  | 'loading'
  | 'unavailable'
  | 'local';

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

type HistoryLoadState =
  | 'not-loaded'
  | 'loading'
  | 'ready'
  | 'unavailable';

let historyLoadState: HistoryLoadState = 'not-loaded';
let historyLoadUserId: string | null = null;

function setHistoryLoadState(
  userId: string,
  state: HistoryLoadState
) {
  historyLoadUserId = userId;
  historyLoadState = state;
  notifyCloudStatus();
}

function sessionKey(baseKey: string): string | null {
  if (!getSession()) return null;

  return getStorageKey(baseKey);
}

function historyKey(): string | null {
  return sessionKey(KEY);
}

function pendingKey(): string | null {
  if (!canUseCloud()) return null;

  return sessionKey(PENDING_KEY);
}

function conflictKey(): string | null {
  if (!canUseCloud()) return null;

  return sessionKey(CONFLICT_KEY);
}

function notifyCloudStatus() {
  window.dispatchEvent(
    new Event('traino-cloud-status')
  );
}

function readAll(): WorkoutHistoryEntry[] {
  const key = historyKey();

  if (!key) return [];

  try {
    const value = JSON.parse(
      localStorage.getItem(key) ?? '[]'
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

function readIdList(key: string | null): string[] {
  if (!key) return [];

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
  return readIdList(pendingKey());
}

function getConflictIds(): string[] {
  return readIdList(conflictKey());
}

function savePendingIds(ids: string[]) {
  const key = pendingKey();

  if (!key) return;

  localStorage.setItem(
    key,
    JSON.stringify([...new Set(ids)])
  );

  notifyCloudStatus();
}

function saveConflictIds(ids: string[]) {
  const key = conflictKey();

  if (!key) return;

  localStorage.setItem(
    key,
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
  const session = getSession();

  if (session?.mode !== 'account') {
    return 'local';
  }

  if (getConflictIds().length > 0) {
    return 'conflict';
  }

  if (syncing) {
    return 'syncing';
  }

  if (getPendingIds().length > 0) {
    return 'pending';
  }

  if (historyLoadUserId !== session.userId) {
    return 'loading';
  }

  if (historyLoadState === 'unavailable') {
    return 'unavailable';
  }

  if (historyLoadState !== 'ready') {
    return 'loading';
  }

  return 'synced';
}

export function getPendingSyncCount(): number {
  if (!canUseCloud()) return 0;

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
  if (!canUseCloud()) return;
  if (!navigator.onLine || authRequired) return;
  if (retryTimer !== undefined) return;
  if (getPendingIds().length === 0) return;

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
  workout: WorkoutHistoryEntry,
  userId: string
): Promise<SyncResult> {
  const session = getSession();

  if (
    session?.mode !== 'account' ||
    session.userId !== userId
  ) {
    return 'auth';
  }

  try {
    if (!workout.id.startsWith('v2-')) {
      console.warn(
        '[Traino Cloud] Legacy workout requires migration:',
        workout.id
      );

      return 'conflict';
    }

    const response = await fetch(
      `${API_URL}/api/history/sync-v2`,
      {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          ...workout,
          expectedVersion:
            getCloudVersion(workout.id) ?? 0
        })
      }
    );

    if (
      response.status === 401 ||
      response.status === 403
    ) {
      return 'auth';
    }

    if (response.status === 409) {
      return 'conflict';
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
      return 'retry';
    }

    const currentSession = getSession();

    if (
      currentSession?.mode !== 'account' ||
      currentSession.userId !== userId
    ) {
      return 'auth';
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

export async function flushCloudQueue(): Promise<void> {
  const session = getSession();

  if (
    session?.mode !== 'account' ||
    !session.userId
  ) {
    return;
  }

  if (syncing) return;
  if (!navigator.onLine) return;
  if (authRequired) return;

  const userId = session.userId;

  const pending = getPendingIds().filter(
    id => !getConflictIds().includes(id)
  );

  if (pending.length === 0) return;

  syncing = true;
  notifyCloudStatus();

  let shouldRetry = false;

  try {
    for (const workoutId of pending) {
      const currentSession = getSession();

      if (
        currentSession?.mode !== 'account' ||
        currentSession.userId !== userId
      ) {
        break;
      }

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

      const result = await sendWorkout(
        workout,
        userId
      );

      const sessionAfterSend = getSession();

      if (
        sessionAfterSend?.mode !== 'account' ||
        sessionAfterSend.userId !== userId
      ) {
        break;
      }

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

function queueWorkout(workoutId: string) {
  if (!canUseCloud()) return;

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
    throw new Error(
      'Selecciona Guest o Cuenta antes de entrenar.'
    );
  }

  const id =
    `v2-${Date.now()}-${crypto.randomUUID()}`;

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

// Cardio data lives on the existing set result, so it is queued with the same
// workout version and never creates a second, independent synchronization queue.
export function recordCardio(
  workoutId: string,
  result: SetResult & { cardio: {
    durationSeconds: number;
    speedKph?: number;
    inclinePercent?: number;
    crossRamp?: number;
    resistance?: number;
  } }
) {
  recordSet(workoutId, result);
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

export async function pullCloudHistory(): Promise<boolean> {
  const session = getSession();

  if (session?.mode !== 'account' || !session.userId) {
    return false;
  }

  const userId = session.userId;

  setHistoryLoadState(userId, 'loading');

  try {
    const response = await fetch('/api/history', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store'
    });

    if (!response.ok) {
      setHistoryLoadState(userId, 'unavailable');
      return false;
    }

    const data = await response.json();

    if (
      data?.ok !== true ||
      data.userId !== userId ||
      !Array.isArray(data.workouts)
    ) {
      setHistoryLoadState(userId, 'unavailable');
      return false;
    }

    const currentSession = getSession();

    if (
      currentSession?.mode !== 'account' ||
      currentSession.userId !== userId
    ) {
      return false;
    }

    const local = readAll();

    const pending = new Set([
      ...getPendingIds(),
      ...getConflictIds()
    ]);

    const merged = new Map(
      local.map(workout => [workout.id, workout])
    );

    for (const cloudWorkout of data.workouts) {
      if (
        !cloudWorkout ||
        typeof cloudWorkout.id !== 'string' ||
        !Array.isArray(cloudWorkout.sets)
      ) {
        continue;
      }

      if (pending.has(cloudWorkout.id)) {
        continue;
      }

      merged.set(
        cloudWorkout.id,
        cloudWorkout as WorkoutHistoryEntry
      );

      if (
        Number.isInteger(cloudWorkout.version) &&
        cloudWorkout.version > 0
      ) {
        saveCloudVersion(
          cloudWorkout.id,
          cloudWorkout.version
        );
      }
    }

    const entries = [...merged.values()].sort(
      (a, b) =>
        new Date(b.startedAt).getTime() -
        new Date(a.startedAt).getTime()
    );

    writeAll(entries);

    setHistoryLoadState(userId, 'ready');

    window.dispatchEvent(
      new Event('traino-history-updated')
    );

    console.log(
      '[Traino Cloud] History recovered:',
      data.workouts.length,
      'cloud workouts'
    );

    return true;
  } catch (error) {
    const currentSession = getSession();

    if (
      currentSession?.mode === 'account' &&
      currentSession.userId === userId
    ) {
      setHistoryLoadState(userId, 'unavailable');
    }

    console.warn(
      '[Traino Cloud] History unavailable:',
      error
    );

    return false;
  }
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
  window.addEventListener(
    'traino-session-changed',
    () => {
      resetRetry();
      authRequired = false;

      if (syncTimer !== undefined) {
        window.clearTimeout(syncTimer);
        syncTimer = undefined;
      }

      notifyCloudStatus();
    }
  );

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

// Latest completed cardio block with actual machine parameters, independent of strength history.
export function getLastCardio(exerciseId: string): SetResult | null {
  const workouts = readAll()
    .filter(workout => workout.completedAt)
    .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime());
  for (const workout of workouts) {
    const matching = workout.sets
      .filter(set => set.exerciseId === exerciseId && set.cardio && Number.isFinite(set.cardio.durationSeconds))
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
    if (matching.length) return matching[0];
  }
  return null;
}
