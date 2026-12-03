export interface ExerciseDbItem {
  exerciseId: string;
  name: string;
  gifUrl: string;
  equipments: string[];
  targetMuscles: string[];
  secondaryMuscles: string[];
  instructions: string[];
}

const API = 'https://oss.exercisedb.dev/api/v1/exercises';
const CACHE_KEY = 'traino-exercisedb-v1';
let memory: ExerciseDbItem[] | null = null;

function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function getExerciseVisual(query: string): Promise<ExerciseDbItem | null> {
  if (!query) return null;

  if (!memory) {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      try {
        memory = JSON.parse(cached) as ExerciseDbItem[];
      } catch {
        localStorage.removeItem(CACHE_KEY);
      }
    }
  }

  if (!memory) {
    const response = await fetch(API);
    if (!response.ok) throw new Error(`ExerciseDB respondió ${response.status}`);
    const payload = await response.json();
    const loaded: ExerciseDbItem[] = Array.isArray(payload)
      ? payload
      : payload.data ?? payload.exercises ?? [];
    memory = loaded;
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(loaded)); } catch { /* cache optional */ }
  }

  const catalog: ExerciseDbItem[] = memory ?? [];
  const wanted = normalize(query);

  return catalog.find(item => normalize(item.name) === wanted)
    ?? catalog.find(item => normalize(item.name).includes(wanted))
    ?? catalog.find(item => wanted.includes(normalize(item.name)))
    ?? null;
}
