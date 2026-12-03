import { Bike, Dumbbell, Footprints, Timer } from 'lucide-react';
import type { ExerciseMode } from '../types/workout';

interface Props {
  query?: string;
  fallback: string;
  mode: ExerciseMode;
}

export function ExerciseVisual({ query, fallback, mode }: Props) {
  if (query) {
    const src = `${import.meta.env.BASE_URL}exercises/${query}`;
    return (
      <div className="exercise-media">
        <img src={src} alt={`Demostración de ${fallback}`} loading="eager" />
        <small>Visual: ExerciseDB / AscendAPI</small>
      </div>
    );
  }

  const Icon = mode === 'cardio' ? Footprints : mode === 'timer' ? Timer : Dumbbell;
  const text = mode === 'cardio'
    ? 'Sigue la configuración de la máquina'
    : mode === 'timer'
      ? 'Mantén la posición durante el tiempo indicado'
      : 'Sigue las indicaciones de técnica';

  return (
    <div className="exercise-media visual-fallback" aria-label={`Ilustración genérica para ${fallback}`}>
      <Icon className="fallback-icon" size={72} strokeWidth={1.5} />
      <small>{text}</small>
    </div>
  );
}
