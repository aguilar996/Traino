import type {
  SetResult,
  WorkoutHistoryEntry
} from '../types/history';

const KEY = 'traino-history-v1';

const API_URL =
  'https://traino-api.aguilar996.workers.dev';

function readAll(): WorkoutHistoryEntry[] {
  try {
    return JSON.parse(
      localStorage.getItem(KEY) ?? '[]'
    ) as WorkoutHistoryEntry[];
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

async function syncWorkout(
  workout: WorkoutHistoryEntry
): Promise<void> {
  console.log(
    '[Traino Cloud] Sync starting',
    workout.id,
    workout.workoutName,
    workout.sets.length
  );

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
        'Traino cloud sync failed:',
        response.status
      );

      return;
    }

    const result = await response.json();  console.log(   '[Traino Cloud] Sync response',   response.status,   result );

    if (!result?.ok) {
      console.warn(
        'Traino cloud sync rejected:',
        result
      );
    }
  } catch (error) {
    console.warn(
      'Traino cloud sync unavailable. Local data was preserved.',
      error
    );
  }
}

function syncWorkoutById(
  workoutId: string,
  entries: WorkoutHistoryEntry[]
) {
  const workout = entries.find(
    item => item.id === workoutId
  );

  if (workout) {
    void syncWorkout(workout);
  }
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

  const limitedEntries = entries.slice(0, 100);

  writeAll(limitedEntries);
  syncWorkoutById(id, limitedEntries);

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
  syncWorkoutById(workoutId, entries);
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
  syncWorkoutById(workoutId, entries);
}

export function getHistory():
  WorkoutHistoryEntry[] {
  return readAll();
}

export function getWorkout(
  workoutId: string
) {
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

  end.setDate(
    end.getDate() + 7
  );

  return readAll().filter(
    workout =>
      workout.completedAt &&
      new Date(workout.completedAt) >= start &&
      new Date(workout.completedAt) < end
  ).length;
}
