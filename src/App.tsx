import { useEffect, useMemo, useState } from 'react';
import { AudioTest } from './components/AudioTest';
import {
  CalendarDays,
  Clock3,
  Dumbbell,
  Flame,
  Play,
  Settings,
  TrendingDown,
  LogOut
} from 'lucide-react';
import { unlockTrainoAudio } from './audio/trainoAudio';
import { readWorkoutCheckpoint, clearWorkoutCheckpoint, type WorkoutCheckpoint } from './coach/workoutRecovery';
import { WorkoutPlayer } from './components/WorkoutPlayer';

import { WelcomeScreen } from './components/WelcomeScreen';

import {
  buildWorkoutPlan,
  type WorkoutDuration
} from './data/workoutPlans';

import { getHistory, pullCloudHistory } from './storage/history';

import { getContinuousPlan } from './coach/continuousPlanner';

import { WeeklyDots } from './components/WeeklyDots';

import { VolumeReview } from './components/VolumeReview';

import { ExerciseSettings } from './components/ExerciseSettings';

import {
  getSession,
  getStorageKey,
  setGuestSession,
  setAccountSession,
  clearSessionMode,
  type TrainoSession
} from './storage/sessionMode';

type AppTab = 'home' | 'train' | 'plan' | 'settings';

const API_URL = '';

const DURATION_KEY = 'traino-duration';

function readDuration(): WorkoutDuration {
  try {
    if (!getSession()) return 30;

    return Number(
      localStorage.getItem(
        getStorageKey(DURATION_KEY)
      )
    ) === 45
      ? 45
      : 30;
  } catch {
    return 30;
  }
}

interface AuthResponse {
  ok?: boolean;
  authenticated?: boolean;
  user?: {
    id: string;
    displayName: string;
  } | null;
}

export default function App() {
  const [session, setSession] = useState<TrainoSession | null>(
    () => getSession()
  );

  const [training, setTraining] = useState(false);
  const [recovery, setRecovery] = useState<WorkoutCheckpoint | null>(null);
  const [recoveryPrompt, setRecoveryPrompt] = useState<WorkoutCheckpoint | null>(() => getSession() ? readWorkoutCheckpoint() : null);
useEffect(() => {
  if (session?.mode !== 'account') return;

  void pullCloudHistory();
}, [session?.mode, session?.userId]);

useEffect(() => {
  const refresh = () => {
    setHistoryVersion(n => n + 1);
  };

  window.addEventListener(
    'traino-history-updated',
    refresh
  );

  return () => {
    window.removeEventListener(
      'traino-history-updated',
      refresh
    );
  };
}, []);
  const [activeTab, setActiveTab] = useState<AppTab>('home');

  const [historyVersion, setHistoryVersion] = useState(0);

  const [duration, setDuration] = useState<WorkoutDuration>(
    () => readDuration()
  );

  const [authLoading, setAuthLoading] = useState(false);

  const [authMessage, setAuthMessage] = useState('');

  const [awaitingPasskey, setAwaitingPasskey] = useState(false);

  const refreshWeekly = () => {
    setHistoryVersion(n => n + 1);
  };

  const activateSession = () => {
    setSession(getSession());
    setDuration(readDuration());
    setActiveTab('home');
    setTraining(false);
    setRecovery(null);
    setRecoveryPrompt(readWorkoutCheckpoint());
    refreshWeekly();
  };

  const enterGuest = () => {
    setGuestSession();
    setAuthMessage('');
    setAwaitingPasskey(false);
    activateSession();
  };

  const checkAccount = async () => {
    setAuthLoading(true);
    setAuthMessage('');

    try {
      const response = await fetch(
        `${API_URL}/api/me`,
        {
          method: 'GET',
          credentials: 'include'
        }
      );

      if (!response.ok) {
        setAuthMessage(
          'Primero autentícate con tu Passkey y vuelve a Traino.'
        );

        return false;
      }

      const data: AuthResponse = await response.json();

      if (
        data.ok !== true ||
        data.authenticated !== true
      ) {
        setAuthMessage(
          'No pudimos verificar tu identidad.'
        );

        return false;
      }

      if (!data.user?.id) {
        setAuthMessage(
          'Tu Passkey es válido, pero todavía no tienes una cuenta Traino autorizada.'
        );

        return false;
      }

      setAccountSession(
        data.user.id,
        data.user.displayName
      );

      setAwaitingPasskey(false);
      activateSession();

      return true;
    } catch {
      setAuthMessage(
        'No pudimos conectar con Traino Cloud. Comprueba tu conexión e inténtalo nuevamente.'
      );

      return false;
    } finally {
      setAuthLoading(false);
    }
  };
useEffect(() => {
  const params = new URLSearchParams(window.location.search);

  if (params.get('auth') !== 'complete') {
    return;
  }

  window.history.replaceState(
    {},
    '',
    window.location.pathname
  );

  void checkAccount();
}, []);
  const signIn = () => {
    if (authLoading) return;

    if (awaitingPasskey) {
      void checkAccount();
      return;
    }

    
    window.location.assign('/api/auth/complete');


    setAwaitingPasskey(true);

    setAuthMessage(
      'Completa la autenticación con Passkey en la nueva pestaña. Después vuelve aquí y pulsa Continuar.'
    );
  };

  const signOut = () => {
    clearSessionMode();

    setSession(null);
    setTraining(false);
    setRecovery(null);
    setRecoveryPrompt(null);
    setActiveTab('home');
    setDuration(30);
    setAuthMessage('');
    setAwaitingPasskey(false);

    refreshWeekly();
  };

  useEffect(() => {
    if (!training && session) {
      refreshWeekly();
    }
  }, [training, session]);

  const status = useMemo(
    () => getContinuousPlan(session ? getHistory() : []),
    [historyVersion, session]
  );

  const weeklyDone = Math.min(status.main, 3);

  const optional = status.main >= 3;

  const planId = optional ? 'OPTIONAL' : status.next;

  const plan = useMemo(
    () => session
      ? buildWorkoutPlan(planId, duration)
      : null,
    [session, planId, duration, historyVersion]
  );

  const changeDuration = (value: WorkoutDuration) => {
    if (!session) return;

    setDuration(value);

    localStorage.setItem(
      getStorageKey(DURATION_KEY),
      String(value)
    );
  };
if (window.location.pathname === '/audiotest') {
  return <AudioTest />;
}
  if (!session) {
    return (
      <>
        <WelcomeScreen
          onSignIn={signIn}
          onGuest={enterGuest}
        />
      </>
    );
  }

  if (!plan) return null;

  const displayName =
    session.mode === 'guest'
      ? 'Guest'
      : session.displayName || 'Usuario';

  const initials =
    session.mode === 'guest'
      ? 'G'
      : displayName
          .split(' ')
          .map(part => part.charAt(0))
          .join('')
          .slice(0, 2)
          .toUpperCase();

  if (training) {
    return (
      <WorkoutPlayer
        recovery={recovery}
        exercises={recovery?.exercises ?? plan.exercises}
        workoutName={recovery?.workoutName ?? plan.name}
        targetDuration={recovery?.targetDuration ?? duration}
        onExit={() => {
          setTraining(false);
          setRecovery(null);
          setRecoveryPrompt(readWorkoutCheckpoint());
          refreshWeekly();
        }}
      />
    );
  }
    const recoveryBanner = recoveryPrompt && (
      <section className="today" role="alert" style={{ border: '2px solid #eab85b', marginBottom: 18 }}>
        <strong>Entrenamiento interrumpido</strong>
        <h2>{recoveryPrompt.workoutName}</h2>
        <p>Ejercicio {recoveryPrompt.index + 1}/{recoveryPrompt.exercises.length} · Serie {recoveryPrompt.setNo}. Tus series registradas no se borrarán.</p>
       <button
  type="button"
  className="start"
  onClick={() => {
    void unlockTrainoAudio();
    setRecovery(recoveryPrompt);
    setRecoveryPrompt(null);
    setTraining(true);
  }}
>
  Continuar entrenamiento
</button>
        <button type="button" className="replace" onClick={() => { clearWorkoutCheckpoint(); setRecoveryPrompt(null); }}>Descartar recuperación local</button>
      </section>
    );
  const renderTrainingCard = () => (
    <section className="today">
      <div className="today-top">
        <span className="pill">
          {optional
            ? 'SESIÓN OPCIONAL'
            : `SIGUIENTE EN ROTACIÓN · ${status.next}`}
        </span>

        <span>{duration} min</span>
      </div>

      <h2>{plan.name}</h2>
      <p>{plan.subtitle}</p>

      <div className="tags">
        <span>
          <Dumbbell size={16} />
          Full body
        </span>

        <span>
          <Flame size={16} />
          Grasa + músculo
        </span>
      </div>

      <div
        className="duration-picker"
        aria-label="Duración del entrenamiento"
      >
        <span>
          <Clock3 size={16} />
          Duración
        </span>

        <div>
          <button
            type="button"
            className={duration === 30 ? 'active' : ''}
            onClick={() => changeDuration(30)}
          >
            30 min
          </button>

          <button
            type="button"
            className={duration === 45 ? 'active' : ''}
            onClick={() => changeDuration(45)}
          >
            45 min
          </button>
        </div>
      </div>

      <button
        type="button"
        className="start"
        onClick={() => { if (recoveryPrompt) { setActiveTab('home'); return; } setRecovery(null); setTraining(true); }}
      >
        <Play fill="currentColor" />

        {optional
          ? 'Comenzar sesión opcional'
          : 'Comenzar entrenamiento'}
      </button>
    </section>
  );

  return (
    <main className="app-shell">
      <header className="hero">
        <div>
          <span className="eyebrow">TRAINO</span>

          <h1>Hola, {displayName}</h1>

          <p>
            Tu primera etapa: consistencia, pérdida de grasa y fuerza.
          </p>

          <small>
            {session.mode === 'guest'
              ? 'Modo invitado · Solo almacenamiento local'
              : 'Cuenta Traino · Cloud Sync'}
          </small>
        </div>

        <div className="avatar">{initials}</div>
      </header>

      {activeTab === 'home' && (
        <>
          <section className="week-card">
            <div>
              <span>ESTA SEMANA</span>
              <h2>{weeklyDone} de 3 sesiones</h2>
            </div>

            <WeeklyDots
              main={status.main}
              optional={status.optional}
            />
          </section>

          {optional && (
            <section className="goal-reached">
              <strong>✓ Objetivo semanal alcanzado</strong>

              <span>
                La siguiente sesión es opcional y no avanza la rotación A/B/C.
              </span>
            </section>
          )}

          {recoveryBanner}
            {renderTrainingCard()}
 </>
     )}

      {activeTab === 'train' && (
        <>
          <section>
            <span className="eyebrow">ENTRENAR</span>

            <h2>Tu próxima sesión</h2>

            <p>
              Entrenamiento preparado según tu rotación, Recovery y decisiones adaptativas.
            </p>
          </section>

          {renderTrainingCard()}
        </>
      )}

      {activeTab === 'plan' && (
        <>
          <section>
            <span className="eyebrow">PLAN</span>

            <h2>Plan de adaptación</h2>

            <p>
              La duración y la carga de trabajo evolucionan con tu historial y recuperación.
            </p>

            <div className="roadmap">
              <div className={duration === 30 ? 'active' : ''}>
                Base <b>30 min</b>
              </div>

              <div className={duration === 45 ? 'active' : ''}>
                Progresión <b>45 min</b>
              </div>
            </div>
          </section>

          <section className="week-card">
            <div>
              <span>ESTA SEMANA</span>
              <h2>{weeklyDone} de 3 principales</h2>
            </div>

            <WeeklyDots
              main={status.main}
              optional={status.optional}
            />
          </section>
        </>
      )}

      {activeTab === 'settings' && (
        <>
          <section>
            <span className="eyebrow">AJUSTES</span>

            <h2>Entrenamiento adaptativo</h2>

            <p>
              Revisa recuperación, volumen, trabajo muscular y disponibilidad de ejercicios.
            </p>
          </section>

          <VolumeReview />

          <ExerciseSettings />

          <section style={{ marginTop: '24px' }}>
            <button
              type="button"
              onClick={signOut}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '10px',
                width: '100%',
                padding: '15px',
                borderRadius: '14px',
                border: '1px solid #52677b',
                background: 'transparent',
                color: 'inherit',
                fontWeight: 600
              }}
            >
              <LogOut size={18} />
              Volver a Welcome
            </button>
          </section>
        </>
      )}

      <nav>
        <button
          type="button"
          className={activeTab === 'home' ? 'active' : ''}
          onClick={() => setActiveTab('home')}
        >
          <Flame />
          Inicio
        </button>

        <button
          type="button"
          className={activeTab === 'train' ? 'active' : ''}
          onClick={() => setActiveTab('train')}
        >
          <Dumbbell />
          Entrenar
        </button>

        <button
          type="button"
          className={activeTab === 'plan' ? 'active' : ''}
          onClick={() => setActiveTab('plan')}
        >
          <CalendarDays />
          Plan
        </button>

        <button
          type="button"
          className={activeTab === 'settings' ? 'active' : ''}
          onClick={() => setActiveTab('settings')}
        >
          <Settings />
          Ajustes
        </button>
      </nav>
    </main>
  );
}
