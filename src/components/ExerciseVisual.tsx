import { useEffect, useState } from 'react';
import { getExerciseVisual, type ExerciseDbItem } from '../lib/exerciseDb';

interface Props { query?: string; fallback: string; }

export function ExerciseVisual({ query, fallback }: Props) {
  const [item, setItem] = useState<ExerciseDbItem | null>(null);
  const [status, setStatus] = useState<'loading'|'ready'|'missing'|'error'>('loading');

  useEffect(() => {
    let active = true;
    setStatus('loading');
    getExerciseVisual(query ?? '').then(result => {
      if (!active) return;
      setItem(result);
      setStatus(result ? 'ready' : 'missing');
    }).catch(() => active && setStatus('error'));
    return () => { active = false; };
  }, [query]);

  if (status === 'ready' && item) return <div className="exercise-media"><img src={item.gifUrl} alt={`Demostración de ${fallback}`} loading="eager" /><small>Visual: ExerciseDB / AscendAPI</small></div>;
  return <div className="exercise-media visual-fallback"><div className="silhouette">🏋️</div><small>{status === 'loading' ? 'Cargando demostración…' : 'Demostración no disponible'}</small></div>;
}
