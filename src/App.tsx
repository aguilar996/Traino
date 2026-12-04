import { useEffect, useMemo, useState } from 'react';

import {
  CalendarDays,
  Clock3,
  Dumbbell,
  Flame,
  Play,
  Settings,
  TrendingDown
} from 'lucide-react';

import { WorkoutPlayer } from './components/WorkoutPlayer';

import {
  buildWorkoutPlan,
  type WorkoutDuration
} from './data/workoutPlans';

import { getHistory } from './storage/history';

import { getContinuousPlan } from './coach/continuousPlanner';

import { WeeklyDots } from './components/WeeklyDots';

import { VolumeReview } from './components/VolumeReview';

import { ExerciseSettings } from './components/ExerciseSettings';

type AppTab = 'home' | 'train' | 'plan' | 'settings';

export default function App() {
  const [training, setTraining] = useState(false);

  const [activeTab, setActiveTab] = useState<AppTab>('home');

  const [historyVersion, setHistoryVersion] = useState(0);

  const [duration, setDuration] = useState<WorkoutDuration>(() =>
    Number(localStorage.getItem('traino-duration')) === 45 ? 45 : 30
  );

  const status = useMemo(
    () => getContinuousPlan(getHistory()),
    [historyVersion]
  );

  const weeklyDone = Math.min(status.main, 3);

  const optional = status.main >= 3;

  const planId = optional ? 'OPTIONAL' : status.next;

  const plan = useMemo(
    () => buildWorkoutPlan(planId, duration),
    [planId, duration, historyVersion]
  );

  const refreshWeekly = () =>
    setHistoryVersion(n => n + 1);

  useEffect(() => {
    if (!training) refreshWeekly();
  }, [training]);

  const changeDuration = (value: WorkoutDuration) => {
    setDuration(value);
    localStorage.setItem('traino-duration', String(value));
  };

  if (training) {
    return (
      <WorkoutPlayer
        exercises={plan.exercises}
        workoutName={plan.name}
        onExit={() => {
          setTraining(false);
          refreshWeekly();
        }}
      />
    );
  }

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
            className={duration === 30 ? 'active' : ''}
            onClick={() => changeDuration(30)}
          >
            30 min
          <
