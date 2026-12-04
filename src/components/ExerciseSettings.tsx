import { useMemo, useState } from 'react';
import { exerciseCatalog } from '../data/exercises';
import { getExerciseAvailability, setExerciseAvailability, type Availability } from '../storage/exerciseAvailability';

const statuses: { value: Availability; label: string }[] = [
  { value: 'confirmed', label: 'Confirmado' },
  { value: 'pending', label: 'Por verificar' },
  { value: 'disabled', label: 'Desactivado' }
];
export function ExerciseSettings() {
  const [filter, setFilter] = useState('');
  const [onlyHoist, setOnlyHoist] = useState(true);
  const [revision, setRevision] = useState(0);
  const items = useMemo(() => exerciseCatalog.filter(e => (!onlyHoist || e.equipment.includes('hoist')) && `${e.nameEs} ${e.nameEn}`.toLowerCase().includes(filter.toLowerCase())), [filter, onlyHoist]);
  void revision;
  return <section className="exercise-settings">
    <h2>Disponibilidad de ejercicios</h2>
    <p>Confirma los movimientos que puedes realizar con el equipo y los accesorios reales. Los desactivados no se propondrán en rutinas nuevas.</p>
    <label className="settings-search-label">Buscar ejercicio<input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Nombre en español o inglés" /></label>
    <label className="settings-checkbox"><input type="checkbox" checked={onlyHoist} onChange={e => setOnlyHoist(e.target.checked)} /> Solo HOIST V4</label>
    <div className="settings-items">{items.map(ex => <article key={ex.id}>
      <strong>{ex.nameEs}</strong><small>{ex.nameEn}</small><span>Equipo: {ex.equipment.join(' + ')}</span>
      <div className="settings-status" role="group" aria-label={`Disponibilidad de ${ex.nameEs}`}>{statuses.map(status => <button key={status.value} type="button" aria-pressed={getExerciseAvailability(ex.id) === status.value} onClick={() => { setExerciseAvailability(ex.id, status.value); setRevision(n => n + 1); }}>{status.label}</button>)}</div>
    </article>)}</div>
    <p className="settings-note">Se guarda automáticamente en este navegador. Los ejercicios por verificar siguen disponibles para pruebas; desactiva cualquier ejercicio que no puedas realizar.</p>
  </section>;
}
