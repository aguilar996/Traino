import { useEffect, useRef, useState } from 'react';

type Mode = 'A' | 'C';
type AudioSessionLike = { type: string };
const DURATION = 8;
const fmt = (n: number) => `00:${String(n).padStart(2, '0')}`;

export function AudioTest() {
  const [active, setActive] = useState<Mode | null>(null);
  const [seconds, setSeconds] = useState(DURATION);
  const [volume, setVolume] = useState(0.35);
  const [status, setStatus] = useState('Reproduce música y prueba cada opción.');
  const [ambientStatus, setAmbientStatus] = useState('Sin comprobar');
  const deadline = useRef<number | null>(null);
  const mode = useRef<Mode | null>(null);
  const announced = useRef(new Set<string>());
  const ctx = useRef<AudioContext | null>(null);
  const master = useRef<GainNode | null>(null);
  const liveNodes = useRef<OscillatorNode[]>([]);
  const volumeRef = useRef(volume);
  volumeRef.current = volume;

  function tryAmbient() {
    // Experimental Web Audio Session API: not available on every Safari version.
    const nav = navigator as Navigator & { audioSession?: AudioSessionLike };
    if (!nav.audioSession) {
      setAmbientStatus('No disponible en este Safari');
      return;
    }
    try {
      nav.audioSession.type = 'ambient';
      setAmbientStatus(`Solicitada: ${nav.audioSession.type}`);
    } catch {
      setAmbientStatus('Safari rechazó modo ambiental');
    }
  }

  function stopSound() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    for (const node of liveNodes.current) {
      try { node.stop(); } catch { /* already stopped */ }
    }
    liveNodes.current = [];
  }

  function beep(frequency: number, length = 0.15) {
    const context = ctx.current;
    const gain = master.current;
    if (!context || !gain) return;
    const osc = context.createOscillator();
    const envelope = context.createGain();
    const t = context.currentTime;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, t);
    envelope.gain.setValueAtTime(0.0001, t);
    envelope.gain.exponentialRampToValueAtTime(0.6, t + 0.018);
    envelope.gain.exponentialRampToValueAtTime(0.0001, t + length);
    osc.connect(envelope).connect(gain);
    osc.start(t);
    osc.stop(t + length + 0.02);
    liveNodes.current.push(osc);
    osc.onended = () => { liveNodes.current = liveNodes.current.filter(n => n !== osc); };
  }

  function say(text: string) {
    if (!('speechSynthesis' in window)) {
      setStatus('La voz del navegador no está disponible.');
      return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'es-ES';
    utterance.rate = 1.08;
    utterance.volume = volumeRef.current;
    const voices = window.speechSynthesis.getVoices();
    const voice = voices.find(v => v.lang.toLowerCase().startsWith('es') && v.localService)
      ?? voices.find(v => v.lang.toLowerCase().startsWith('es'));
    if (voice) utterance.voice = voice;
    window.speechSynthesis.speak(utterance);
  }

  function announce(label: string, currentMode: Mode) {
    if (currentMode === 'A') say(label);
    else if (label === 'Completado') { beep(880, 0.22); window.setTimeout(() => beep(1100, 0.24), 240); }
    else if (label === 'Comenzamos el ejercicio') beep(660, 0.18);
    else beep(500 + Number(label) * 90, 0.14);
    setStatus(`${currentMode}: ${label}`);
  }

  function stop() {
    mode.current = null;
    deadline.current = null;
    stopSound();
    setActive(null);
    setSeconds(DURATION);
    setStatus('Prueba detenida.');
  }

  async function start(nextMode: Mode) {
    stopSound();
    tryAmbient();
    if (nextMode === 'C') {
      try {
        if (!ctx.current) {
          ctx.current = new AudioContext();
          master.current = ctx.current.createGain();
          master.current.connect(ctx.current.destination);
        }
        master.current!.gain.value = volumeRef.current;
        await ctx.current.resume();
      } catch {
        setStatus('Safari bloqueó Web Audio. Toca de nuevo para probar.');
        return;
      }
    }
    announced.current.clear();
    mode.current = nextMode;
    deadline.current = Date.now() + DURATION * 1000;
    setSeconds(DURATION);
    setActive(nextMode);
    announce('Comenzamos el ejercicio', nextMode);
  }

  useEffect(() => {
    const tick = () => {
      if (deadline.current === null || mode.current === null) return;
      const left = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
      setSeconds(left);
      if (left <= 3) {
        // Do not replay missed countdown numbers when returning from background.
        const label = left === 0 ? 'Completado' : String(left);
        if (!announced.current.has(label)) {
          announced.current.add(label);
          announce(label, mode.current);
        }
      }
      if (left === 0) {
        mode.current = null;
        deadline.current = null;
        setActive(null);
      }
    };
    const id = window.setInterval(tick, 150);
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, []);

  useEffect(() => {
    if (master.current) master.current.gain.value = volume;
  }, [volume]);

  useEffect(() => () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    for (const node of liveNodes.current) { try { node.stop(); } catch { /* done */ } }
    void ctx.current?.close();
  }, []);

  return (
    <main className="traino-audio-lab" style={{ maxWidth: 520, minHeight: '100dvh', margin: 'auto', padding: '28px 20px', background: '#06101c', color: '#eef6ff' }}>
      <a href="/" style={{ color: '#7edfaf' }}>← Volver a Traino</a>
      <h1>🎧 Traino Audio Lab</h1>
      <p>Dos pruebas de 8 segundos. Sin cuentas, archivos externos ni llamadas a Cloudflare.</p>
      <label htmlFor="lab-volume">Volumen de avisos: {Math.round(volume * 100)}%</label>
      <input id="lab-volume" type="range" min="0" max="1" step="0.05" value={volume}
        onChange={e => setVolume(Number(e.target.value))} style={{ display: 'block', width: '100%', margin: '14px 0 22px' }} />
      <p style={{ fontSize: 13, color: '#9bb0c1' }}>Sesión ambiental: {ambientStatus}</p>
      <div style={{ display: 'grid', gap: 16 }}>
        <section style={{ padding: 18, background: '#102538', borderRadius: 16, border: '1px solid #28465e' }}>
          <h2>A. Voz del dispositivo</h2>
          <p>Solicita audio ambiental y utiliza la voz natural de Safari. <strong>No puede reanudar Spotify o Apple Music automáticamente.</strong></p>
          <button type="button" disabled={active !== null} onClick={() => void start('A')} className="primary">Probar voz A</button>
          <div style={{ textAlign: 'center', fontSize: 42, fontWeight: 800, marginTop: 12 }}>{active === 'A' ? fmt(seconds) : '00:08'}</div>
        </section>
        <section style={{ padding: 18, background: '#102538', borderRadius: 16, border: '1px solid #28465e' }}>
          <h2>C. Web Audio ambiental</h2>
          <p>Tonos suaves generados localmente, sin MP3 ni voz. Prueba si pueden sonar sin quitarle el control de la música al iPhone.</p>
          <button type="button" disabled={active !== null} onClick={() => void start('C')} className="primary">Probar avisos C</button>
          <div style={{ textAlign: 'center', fontSize: 42, fontWeight: 800, marginTop: 12 }}>{active === 'C' ? fmt(seconds) : '00:08'}</div>
        </section>
      </div>
      <button type="button" onClick={stop} style={{ width: '100%', marginTop: 18, padding: 14, border: 0, borderRadius: 12, background: '#28465e', color: 'white' }}>Detener</button>
      <p role="status" aria-live="polite">{status}</p>
      <h3>Prueba con música</h3>
      <ol>
        <li>Inicia música desde Spotify o Apple Music.</li>
        <li>Prueba A y observa si la música se pausa o reduce.</li>
        <li>Reanuda la música manualmente y prueba C.</li>
        <li>Comprueba si Control Center conserva la música como reproductor principal.</li>
      </ol>
      <p style={{ color: '#9bb0c1', fontSize: 13 }}>Safari puede suspender audio en segundo plano. El contador recupera el tiempo al volver, pero los avisos no están garantizados con el teléfono bloqueado.</p>
    </main>
  );
}
