interface Props {
  query?: string;
  fallback: string;
}

export function ExerciseVisual({ query, fallback }: Props) {
  if (query) {
    const src = `${import.meta.env.BASE_URL}exercises/${query}`;
    return (
      <div className="exercise-media">
        <img src={src} alt={`Demostración de ${fallback}`} loading="eager" />
        <small>Visual: ExerciseDB / AscendAPI</small>
      </div>
    );
  }

  return (
    <div className="exercise-media visual-fallback">
      <div className="silhouette">⏱️</div>
      <small>Visual no necesario</small>
    </div>
  );
}
