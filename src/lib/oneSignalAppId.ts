// Pure App ID check so startup can skip OneSignal without loading the native SDK.

const PENDING = 'PENDING';

/** A usable OneSignal App ID, or null when the value is missing or still a placeholder. */
export function resolveOneSignalAppId(raw: string | null | undefined): string | null {
  const id = (raw ?? '').trim();
  if (!id || id.toUpperCase() === PENDING) return null;
  return id;
}

/**
 * Prefer EXPO_PUBLIC_ONESIGNAL_APP_ID. When that env var is unset, use the app
 * config extra (`oneSignalAppId`). An explicit PENDING value does not fall through.
 */
export function pickOneSignalAppId(envValue: string | null | undefined, extraValue: string | null | undefined): string | null {
  const env = envValue?.trim() ?? '';
  if (env) return resolveOneSignalAppId(env);
  return resolveOneSignalAppId(extraValue);
}
