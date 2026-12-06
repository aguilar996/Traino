export type SessionMode = 'account' | 'guest';

const SESSION_KEY = 'traino-session-mode-v1';

export function getSessionMode(): SessionMode | null {
  const value = sessionStorage.getItem(SESSION_KEY);

  if (value === 'account' || value === 'guest') {
    return value;
  }

  return null;
}

export function setSessionMode(mode: SessionMode): void {
  sessionStorage.setItem(SESSION_KEY, mode);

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
  return isAccountMode();
}

export function getStorageKey(baseKey: string): string {
  const mode = getSessionMode();

  if (mode === 'guest') {
    return `${baseKey}-guest`;
  }

  if (mode === 'account') {
    return `${baseKey}-account`;
  }

  throw new Error(
    'Traino session mode must be selected before accessing user data.'
  );
}
