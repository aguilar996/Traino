import { useEffect, useRef, useState } from 'react';

type Mode = 'A' | 'C';
type Profile = 'classic' | 'arcade' | 'premium';
const DURATION = 8;
const styles = { panel: { background: '#102538', border: '1px solid #28465e', borderRadius: 16, padding: 18, marginBottom: 14 }, button: { width: '100%', minHeight: 52, border: 0, borderRadius: 12, background: '#5ce1a6', color: '#052116', fontWeight: 800, cursor: 'pointer' } } as const;

export function AudioTest() {
  const [mode, setMode] = useState<Mode | null>(null);
  const [seconds, setSeconds] = useState(DURATION);
  const [volume, setVolume] = useState(0.8);
  const [profile, setProfile] = useState<Profile>('premium');
  const [status, setStatus] = useState('Reproduce música y prueba A o C.');
  const [ambient, setAmbient] = useState('Sin comprobar');
  const deadline = useRef<number | null>(null);
  const modeRef = useRef<Mode | null>(null);
  const spoken = useRef(new Set<string>());
  const context = useRef<AudioContext | null>(null);
  const master = useRef<GainNode | null>(null);
  const oscillators = useRef<OscillatorNode[]>([]);
  const volumeRef = useRef(volume);
  const profileRef = useRef(profile);
  volumeRef.current = volume;
  profileRef.current = profile;

  function requestAmbient() {
    const nav = navigator as Navigator & { audioSession?: { type: string } };
    if (!nav.audioSession) { setAmbient('No disponible en este Safari'); return; }
    try { nav.audioSession.type = 'ambient'; setAmbient(`Solicitada: ${nav.audioSession.type}`); }
    catch { setAmbient('Safari rechazó modo ambiental'); }
  }

  function stopSound() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    oscillators.current.forEach(node => { try { node.stop(); } catch { /* already stopped */ } });
    oscillators.current = [];
  }

  function tone(freq: number, duration = 0.19, delay = 0) {
    const ctx = context.current;
    const gain = master.current;
    if (!ctx || !gain) return;
    const osc = ctx.createOscillator();
    const envelope = ctx.createGain();
    const start = ctx.currentTime + delay;
    osc.type = profileRef.current === 'arcade' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, start);
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(profileRef.current === 'premium' ? 0.95 : 0.75, start + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(envelope).connect(gain);
    osc.start(start); osc.stop(start + duration + 0.02);
    oscillators.current.push(osc);
    osc.onended = () => { oscillators.current = oscillators.current.filter(n => n !== osc); };
  }

  function chime(label: string) {
    if (label === 'Comenzamos el ejercicio') { tone(660, 0.17); tone(880, 0.2, 0.18); return; }
    if (label === 'Completado') { tone(784, 0.16); tone(988, 0.19, 0.18); tone(1175, 0.29, 0.38); return; }
    const number = Number(label);
    tone(profileRef.current === 'premium' ? 880 : profileRef.current === 'arcade' ? 990 : 740, 0.19);
    if (number === 1) tone(1175, 0.12, 0.08);
  }

  function say(label: string) {
    if (!('speechSynthesis' in window)) { setStatus('Voz no disponible.'); return; }
    const utterance = new SpeechSynthesisUtterance(label);
    utterance.lang = 'es-ES'; utterance.rate = 1.05; utterance.volume = volumeRef.current;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang.toLowerCase().startsWith('es') && v.localService)
      ?? voices.find(v => v.lang.toLowerCase().startsWith('es'));
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }

  function announce(label: string, which: Mode) {
    if (which === 'A') say(label); else chime(label);
    setStatus(`${which}: ${label}`);
  }

  function stop() {
    deadline.current = null; modeRef.current = null; stopSound();
    setMode(null); setSeconds(DURATION); setStatus('Prueba detenida.');
  }

  async function start(which: Mode) {
    stopSound(); requestAmbient();
    if (which === 'C') {
      try {
        if (!context.current) {
          context.current = new AudioContext();
          master.current = context.current.createGain();
          master.current.connect(context.current.destination);
        }
        master.current!.gain.value = volumeRef.current;
        await context.current.resume();
      } catch { setStatus('Web Audio bloqueado. Vuelve a pulsar Iniciar.'); return; }
    }
    spoken.current.clear(); modeRef.current = which;
    deadline.current = Date.now() + DURATION * 1000;
    setMode(which); setSeconds(DURATION);
    announce('Comenzamos el ejercicio', which);
  }

  useEffect(() => {
    const tick = () => {
      if (deadline.current === null || modeRef.current === null) return;
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setSeconds(left);
      if (left <= 3) {
        const label = left === 0 ? 'Completado' : String(left);
        if (!spoken.current.has(label)) { spoken.current.add(label); announce(label, modeRef.current); }
      }
      if (left === 0) { deadline.current = null; modeRef.current = null; setMode(null); }
    };
    const id = window.setInterval(tick, 150);
    document.addEventListener('visibilitychange', tick); window.addEventListener('focus', tick);
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', tick); window.removeEventListener('focus', tick); };
  }, []);

  useEffect(() => { if (master.current) master.current.gain.value = volume; }, [volume]);
  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    oscillators.current.forEach(node => { try { node.stop(); } catch { /* done */ } });
    void context.current?.close();
  }, []);

  return <main style={{ maxWidth: 540, minHeight: '100dvh', margin: 'auto', padding: '28px 20px', color: '#eef6ff', background: '#06101c' }}>
    <a href="/" style={{ color: '#7edfaf' }}>← Volver a Traino</a>
    <h1>🎧 Traino Audio Lab</h1>
    <p>Última comparación: voz del Coach frente a sonidos Traino, con música y AirPods.</p>
    <label htmlFor="lab-volume">Volumen de avisos: {Math.round(volume * 100)}%</label>
    <input id="lab-volume" type="range" min="0" max="1" step="0.05" value={volume} onChange={e => setVolume(Number(e.target.value))} style={{ display: 'block', width: '100%', margin: '12px 0 20px' }} />
    <p style={{ color: '#9bb0c1', fontSize: 13 }}>Audio ambiental: {ambient}</p>
    <section style={styles.panel}>
      <h2>A. Voz del Coach</h2>
      <p>Voz española del iPhone. Intenta solicitar sesión ambiental, pero <strong>no puede reanudar Spotify ni Apple Music</strong> si iOS pausa la música.</p>
      <button type="button" style={styles.button} disabled={mode !== null} onClick={() => void start('A')}>Probar voz A</button>
      <div style={{ fontSize: 44, fontWeight: 900, textAlign: 'center', marginTop: 12 }}>{mode === 'A' ? `00:${String(seconds).padStart(2, '0')}` : '00:08'}</div>
    </section>
    <section style={styles.panel}>
      <h2>C. Sonidos Traino</h2>
      <p>Web Audio ambiental, sin MP3 ni APIs externas. Elige el perfil que mejor se escuche con música.</p>
      <fieldset disabled={mode !== null} style={{ border: 0, padding: 0, margin: '12px 0' }}>
        <legend style={{ marginBottom: 8 }}>Perfil sonoro</legend>
        {(['classic', 'arcade', 'premium'] as const).map(item => <label key={item} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, marginRight: 12, marginBottom: 10 }}>
          <input type="radio" checked={profile === item} onChange={() => setProfile(item)} />{item === 'classic' ? 'Classic' : item === 'arcade' ? 'Arcade' : 'Premium'}
        </label>)}
      </fieldset>
      <button type="button" style={styles.button} disabled={mode !== null} onClick={() => void start('C')}>Probar sonidos C</button>
      <div style={{ fontSize: 44, fontWeight: 900, textAlign: 'center', marginTop: 12 }}>{mode === 'C' ? `00:${String(seconds).padStart(2, '0')}` : '00:08'}</div>
    </section>
    <button type="button" onClick={stop} style={{ width: '100%', padding: 14, border: 0, borderRadius: 12, background: '#28465e', color: '#fff' }}>Detener prueba</button>
    <p role="status" aria-live="polite">{status}</p>
    <h3>Prueba final en iPhone</h3>
    <ol><li>Reproduce música en Spotify o Apple Music.</li><li>Prueba A con el altavoz y luego con AirPods.</li><li>Si la música se pausa, reanúdala manualmente.</li><li>Prueba C en los tres perfiles, especialmente con AirPods.</li><li>Comprueba si Control Center mantiene la música como reproductor principal.</li></ol>
    <small>Safari puede suspender JavaScript y audio en segundo plano. El contador recupera el tiempo al regresar, pero los avisos no están garantizados con el iPhone bloqueado.</small>
  </main>;
}
