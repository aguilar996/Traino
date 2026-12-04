interface Props { main: number; optional: number; }
export function WeeklyDots({ main, optional }: Props) {
  return <div className="traino-week-status" aria-label={`${Math.min(main,3)} de 3 sesiones principales; ${Math.min(optional,4)} de 4 opcionales`}>
    <div className="traino-week-dots">{Array.from({length:7},(_,i) => {
      const isOptional = i>=3;
      const filled = isOptional ? i-3<optional : i<main;
      return <span key={i} className={`traino-week-dot ${isOptional?'optional':''} ${filled?'done':''}`} title={isOptional?`Opcional ${i-2}`:`Principal ${i+1}`}/>;
    })}</div>
    <small>{Math.min(main,3)}/3 principales · {Math.min(optional,4)}/4 opcionales</small>
  </div>;
}
