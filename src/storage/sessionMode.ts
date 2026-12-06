export type SessionMode = 'account' | 'guest';

export interface TrainoSession {
  mode: SessionMode;
  userId?: string;
  displayName?: string;
}

const SESSION_KEY = 'traino-session-mode-v1';

export function getSession(): TrainoSession | null {
  try {
    const value = JSON.parse(
      sessionStorage.getItem(SESSION_KEY) ?? 'null'
    );

    if (!value || typeof value !== 'object') {
      return null;
    }

    if (value.mode === 'guest') {
      return { mode: 'guest' };
    }

    if (
      value.mode === 'account' &&
      typeof value.userId === 'string' &&
      value.userId.length > 0
    ) {
      return {
        mode: 'account',
        userId: value.userId,
        displayName: value.displayName
      };
    }

    return null;
  } catch {
    return null;
  }
}

export function getSessionMode(): SessionMode | null {
  return getSession()?.mode ?? null;
}

export function setGuestSession(): void {
  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({ mode: 'guest' })
  );

  window.dispatchEvent(
    new Event('traino-session-changed')
  );
}

export function setAccountSession(
  userId: string,
  displayName: string
): void {
  if (!userId.trim()) {
    throw new Error('Invalid account identity');
  }

  sessionStorage.setItem(
    SESSION_KEY,
    JSON.stringify({
      mode: 'account',
      userId,
      displayName
    })
  );

  window.dispatchEvent(
    new Event('traino-session-changed')
  );
}

export function clearSessionMode(): void {
  sessionStorage.removeItem(SESSION_KEY);

  window.dispatchEvent(
    new Event('traino-session-changed')
  );
}

export function isGuestMode(): boolean {
  return getSessionMode() === 'guest';
}

export function isAccountMode(): boolean {
  return getSessionMode() === 'account';
}

export function canUseCloud(): boolean {
  const session = getSession();

  return Boolean(
    session?.mode === 'account' &&
    session.userId
  );
}

export function getStorageKey(baseKey: string): string {
  const session = getSession();

  if (!session) {
    throw new Error('Traino session required');
  }

  if (session.mode === 'guest') {
    return `${baseKey}-guest`;
  }

  return `${baseKey}-account-${session.userId}`;
}
