import { useState } from 'react';

import {
  Dumbbell,
  Footprints,
  Timer
} from 'lucide-react';

import type { ExerciseMode } from '../types/workout';

interface Props {
  query?: string;
  fallback: string;
  mode: ExerciseMode;
}

export function ExerciseVisual({
  query,
  fallback,
  mode
}: Props) {
  const [failedSource, setFailedSource] = useState<string | null>(null);

  const src = query
    ? `${import.meta.env.BASE_URL}exercises/${query}`
    : null;

  const failed = src !== null && failedSource === src;

  if (src && !failed) {
    const isVideo = /\.(mp4|webm)$/i.test(query ?? '');

    return (
      <div className="exercise-media">
        {isVideo ? (
          <video
            key={src}
            src={src}
            autoPlay
            loop
            muted
            playsInline
            preload="metadata"
            onError={() => setFailedSource(src)}
            aria-label={`Demostración de ${fallback}`}
          />
        ) : (
          <img
            key={src}
            src={src}
            alt={`Demostración de ${fallback}`}
            loading="eager"
            onError={() => setFailedSource(src)}
          />
        )}

        <small>Demostración del ejercicio</small>
      </div>
    );
  }

  const Icon =
    mode === 'cardio'
      ? Footprints
      : mode === 'timer'
        ? Timer
        : Dumbbell;

  const text =
    mode === 'cardio'
      ? 'Sigue la configuración de la máquina'
      : mode === 'timer'
        ? 'Mantén la posición durante el tiempo indicado'
        : 'Sigue las indicaciones de técnica';

  return (
    <div
      className="exercise-media visual-fallback"
      aria-label={`Ilustración genérica para ${fallback}`}
    >
      <Icon
        className="fallback-icon"
        size={72}
        strokeWidth={1.5}
      />

      <small>{text}</small>
    </div>
  );
}
