import {
  getSession,
  getStorageKey
} from './sessionMode';

const KEY = 'traino-cloud-versions-v1';

type VersionMap = Record<string, number>;

function versionsKey(): string | null {
  const session = getSession();

  if (
    session?.mode !== 'account' ||
    !session.userId
  ) {
    return null;
  }

  return getStorageKey(KEY);
}

function readVersions(): VersionMap {
  const key = versionsKey();

  if (!key) return {};

  try {
    const value = JSON.parse(
      localStorage.getItem(key) ?? '{}'
    );

    return value &&
      typeof value === 'object' &&
      !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}

export function getCloudVersion(
  workoutId: string
): number | undefined {
  const version = readVersions()[workoutId];

  return Number.isInteger(version) && version > 0
    ? version
    : undefined;
}

export function saveCloudVersion(
  workoutId: string,
  version: number
): void {
  const key = versionsKey();

  if (!key) return;

  if (
    !Number.isInteger(version) ||
    version < 1
  ) {
    return;
  }

  const versions = readVersions();

  versions[workoutId] = version;

  localStorage.setItem(
    key,
    JSON.stringify(versions)
  );
}
