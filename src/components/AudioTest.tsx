import { useEffect, useRef, useState } from 'react';

type Method = 'speech' | 'clips';
const DURATION = 8;
const base = `${import.meta.env.BASE_URL}audio-test/`;
const clips: Record<string, string> = {
  '3': 'tres.mp3', '2': 'dos.mp3', '1': 'uno.mp3',
  'Completado': 'completado.mp3', 'Comenzamos el ejercicio': 'inicio.mp3'
};

export function AudioTest() {
  const [running, setRunning] = useState<Method | null>(null);
  const [remaining, setRemaining] = useState(DURATION);
  const [message, setMessage] = useState('Elige una prueba. Reproduce música antes de comenzar.');
  const [volume, setVolume] = useState(0.65);
  const endAt = useRef<number | null>(null);
  const active = useRef<Method | null>(null);
  const spoken = useRef<Set<string>>(new Set());
  const audio = useRef<HTMLAudioElement | null>(null);
  const speech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stopSound = () => {
    window.speechSynthesis?.cancel();
    if (audio.current) { audio.current.pause(); audio.current.currentTime = 0; }
    audio.current = null;
  };
  const stop = () => {
    active.current = null;
    endAt.current = null;
    stopSound();
    setRunning(null);
    setRemaining(DURATION);
    setMessage('Prueba detenida.');
  };
  const play = (word: string, method: Method) => {
    if (method === 'speech') {
      if (!speech) { setMessage('La síntesis de voz no está disponible en este navegador.'); return; }
      const utterance = new SpeechSynthesisUtterance(word);
      utterance.lang = 'es-ES';
      utterance.rate = 1;
      utterance.volume = volume;
      const voices = window.speechSynthesis.getVoices();
      const spanish = voices.find(v => v.lang.toLowerCase().startsWith('es') && v.localService)
        ?? voices.find(v => v.lang.toLowerCase().startsWith('es'));
      if (spanish) utterance.voice = spanish;
      window.speechSynthesis.speak(utterance);
    } else {
      const filename = clips[word];
      if (!filename) return;
      if (audio.current) audio.current.pause();
      const sound = new Audio(`${base}${filename}`);
      sound.volume = volume;
      audio.current = sound;
      void sound.play().catch(() => setMessage('iPhone bloqueó el audio. Toca Iniciar de nuevo.'));
    }
    setMessage(`Aviso: ${word}`);
  };
  const start = (method: Method) => {
    stopSound();
    spoken.current.clear();
    active.current = method;
    endAt.current = Date.now() + DURATION * 1000;
    setRunning(method);
    setRemaining(DURATION);
    setMessage(method === 'speech' ? 'Probando voz del dispositivo…' : 'Probando clips locales…');
    play('Comenzamos el ejercicio', method);
  };
  useEffect(() => {
    const tick = () => {
      if (endAt.current === null || active.current === null) return;
      const seconds = Math.max(0, Math.ceil((endAt.current - Date.now()) / 1000));
      setRemaining(seconds);
      const method = active.current;
      if (seconds <= 3) {
        const word = seconds === 0 ? 'Completado' : String(seconds);
        if (!spoken.current.has(word)) {
          spoken.current.add(word);
          play(word, method);
        }
      }
      if (seconds === 0) { active.current = null; endAt.current = null; setRunning(null); }
    };
    const interval = window.setInterval(tick, 120);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => { window.clearInterval(interval); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick); };
  }, [volume]);
  useEffect(() => () => { window.speechSynthesis?.cancel(); if (audio.current) audio.current.pause(); }, []);

  return <main style={{ maxWidth: 520, margin: '0 auto', minHeight: '100dvh', padding: '28px 20px', color: '#eef6ff', background: '#06101c' }}>
    <a href="/" style={{ color: '#7edfaf' }}>← Volver a Traino</a>
    <h1>🎧 Traino Audio Lab</h1>
    <p>Dos pruebas independientes de 8 segundos. Sin cuentas, sin llamadas a IA y sin guardar datos.</p>
    <label htmlFor="audio-volume">Volumen de avisos: {Math.round(volume * 100)}%</label>
    <input id="audio-volume" style={{ display: 'block', width: '100%', margin: '12px 0 24px' }} type="range" min="0" max="1" step="0.05" value={volume} onChange={e => setVolume(Number(e.target.value))} />
    <section style={{ display: 'grid', gap: 14 }}>
      {(['speech', 'clips'] as const).map(method => <article key={method} style={{ background: '#102538', borderRadius: 18, padding: 18, border: '1px solid #28465e' }}>
        <h2 style={{ marginTop: 0 }}>{method === 'speech' ? 'A. Voz del dispositivo' : 'B. Audio pregrabado'}</h2>
        <p>{method === 'speech' ? 'Web Speech API integrada en el navegador. Puede utilizar voces locales o servicios del sistema.' : 'Cinco archivos MP3 incluidos en Traino, sin servicios externos.'}</p>
        <button type="button" disabled={running !== null} onClick={() => start(method)} style={{ width: '100%', minHeight: 52, border: 0, borderRadius: 12, background: '#5ce1a6', color: '#052116', fontWeight: 800 }}>Iniciar prueba {method === 'speech' ? 'A' : 'B'}</button>
        <strong style={{ display: 'block', textAlign: 'center', fontSize: 42, marginTop: 12 }}>{running === method ? remaining : '00:08'}</strong>
      </article>)}
    </section>
    <button type="button" onClick={stop} style={{ width: '100%', marginTop: 18, padding: 14, borderRadius: 12, background: '#28465e', color: 'white', border: 0 }}>Detener audio</button>
    <p role="status" aria-live="polite">{message}</p>
    <h2>Prueba con música</h2>
    <ol><li>Reproduce Spotify o Apple Music.</li><li>Regresa a esta página sin detener la música.</li><li>Ejecuta A. Comprueba si la música se pausa o baja de volumen.</li><li>Reanuda la música si hace falta y ejecuta B.</li><li>Prueba también cambiar a Notas y regresar.</li></ol>
    <p style={{ color: '#9bb0c1' }}>En iPhone, el navegador puede suspender audio y JavaScript en segundo plano. El contador se ajusta al volver, pero la voz puede no emitirse durante la suspensión.</p>
  </main>;
}
