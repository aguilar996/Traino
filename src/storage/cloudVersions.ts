const KEY = 'traino-cloud-versions-v1';

type VersionMap = Record<string, number>;

function readVersions(): VersionMap {
  try {
    const value = JSON.parse(
      localStorage.getItem(KEY) ?? '{}'
    );

    return value && typeof value === 'object' && !Array.isArray(value)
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
  if (!Number.isInteger(version) || version < 1) return;

  const versions = readVersions();

  versions[workoutId] = version;

  localStorage.setItem(
    KEY,
    JSON.stringify(versions)
  );
}
