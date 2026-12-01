import Constants from 'expo-constants';

import { pickOneSignalAppId } from './oneSignalAppId';

function extraAppId(): string | undefined {
  const extra = Constants.expoConfig?.extra as { oneSignalAppId?: unknown } | null | undefined;
  return typeof extra?.oneSignalAppId === 'string' ? extra.oneSignalAppId : undefined;
}

/**
 * Initialize OneSignal once a real App ID is configured.
 * Missing, blank, or PENDING (`EXPO_PUBLIC_ONESIGNAL_APP_ID` or extra.oneSignalAppId) is a no-op.
 * A binary that does not include the native module also no-ops.
 */
export async function initOneSignal(): Promise<void> {
  const appId = pickOneSignalAppId(process.env.EXPO_PUBLIC_ONESIGNAL_APP_ID, extraAppId());
  if (!appId) return;
  try {
    const { OneSignal } = await import('react-native-onesignal');
    OneSignal.initialize(appId);
  } catch {
    // Expo Go and binaries built before the config plugin have no native module.
  }
}
