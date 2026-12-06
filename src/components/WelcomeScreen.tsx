import { Dumbbell, KeyRound } from 'lucide-react';

interface Props {
  onSignIn: () => void;
  onGuest: () => void;
}

export function WelcomeScreen({ onSignIn, onGuest }: Props) {
  return (
    <main className="traino-welcome">
      <div className="welcome-content">
        <div className="welcome-logo" aria-hidden="true">
          💪
          <Dumbbell className="welcome-dumbbell" size={30} />
        </div>

        <h1>Welcome to Traino</h1>

        <p className="welcome-subtitle">
          Your training. Your progress.
        </p>

        <div className="welcome-actions">
          <button
            type="button"
            className="welcome-primary"
            onClick={onSignIn}
          >
            <KeyRound size={21} />
            Sign in with Passkey
          </button>

          <small>Face ID · Cloud sync</small>

          <button
            type="button"
            className="welcome-secondary"
            onClick={onGuest}
          >
            Continue as Guest
          </button>

          <small>
            Only on this device. No account needed.
          </small>
        </div>
      </div>

      <footer className="welcome-footer">
        Train your way.
      </footer>
    </main>
  );
}
