// Screen Time (Family Controls) bridge for Klarity.
// Individual authorization only: Klarity is a self-control tool for the person holding the phone.
// Selected apps are opaque tokens kept by iOS in the shared App Group; Klarity never sees their names
// or what happens inside them. Every call is guarded so web, Expo Go and tests keep working.
import { Platform } from 'react-native';
import * as DA from 'react-native-device-activity';

export const SELECTION_ID = 'klarity-apps';
export const GRACE_ACTIVITY = 'klarity_grace';
/** DeviceActivity schedules must be at least 15 minutes long, so the grace window is too. */
export const GRACE_MIN = 15;

export type AuthState = 'unavailable' | 'notDetermined' | 'denied' | 'approved';

const rgb = (hex: string) => ({
  red: parseInt(hex.slice(1, 3), 16),
  green: parseInt(hex.slice(3, 5), 16),
  blue: parseInt(hex.slice(5, 7), 16),
});

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function isSupported(): boolean {
  return Platform.OS === 'ios' && safe(() => DA.isAvailable(), false);
}

export function authState(): AuthState {
  if (!isSupported()) return 'unavailable';
  const s = safe(() => DA.getAuthorizationStatus(), 0 as const);
  return s === 2 ? 'approved' : s === 1 ? 'denied' : 'notDetermined';
}

/** Ask iOS for Screen Time access for this person (never `.child`). */
export async function requestAuth(): Promise<AuthState> {
  if (!isSupported()) return 'unavailable';
  try {
    await DA.requestAuthorization('individual');
  } catch {
    // user declined or the system sheet failed: fall through to the current status
  }
  return authState();
}

/** Persist the picker token under our fixed id and return how many apps it holds. */
export function saveSelection(token: string | null): number {
  if (!isSupported() || !token) return 0;
  safe(() => DA.setFamilyActivitySelectionId({ id: SELECTION_ID, familyActivitySelection: token }), undefined);
  return selectionCount(token);
}

export function selectionCount(token: string | null): number {
  if (!token) return 0;
  const m = safe(() => DA.activitySelectionMetadata({ activitySelectionToken: token }), undefined);
  return m ? m.applicationCount + m.categoryCount + m.webDomainCount : 0;
}

/**
 * Shield the selected apps with Klarity's styling. Primary button opens Klarity for the breathing
 * pause; secondary just closes the app. In strict mode there is no way through from the shield.
 */
export function applyShield(opts: { strict: boolean; name?: string }): boolean {
  if (authState() !== 'approved') return false;
  const title = opts.strict ? 'Not right now' : 'Pause first';
  const subtitle = opts.strict
    ? 'You set this as a focus time. It will open again when the block ends.'
    : `${opts.name ? opts.name + ', take' : 'Take'} one calm breath with Klarity, then choose.`;
  return safe(() => {
    DA.updateShield(
      {
        title,
        subtitle,
        backgroundColor: rgb('#070C0B'),
        titleColor: rgb('#F2F6F4'),
        subtitleColor: rgb('#8FA39C'),
        iconSystemName: 'leaf.circle',
        iconTint: rgb('#6EE0C4'),
        primaryButtonLabel: opts.strict ? 'Close' : 'Take a breath',
        primaryButtonBackgroundColor: rgb('#6EE0C4'),
        primaryButtonLabelColor: rgb('#06241C'),
        secondaryButtonLabel: opts.strict ? undefined : 'Not now',
        secondaryButtonLabelColor: rgb('#8FA39C'),
      },
      opts.strict
        ? { primary: { behavior: 'close', actions: [] } }
        : {
            primary: { behavior: 'defer', actions: [{ type: 'openApp' }] },
            secondary: { behavior: 'close', actions: [] },
          },
    );
    DA.blockSelection({ activitySelectionId: SELECTION_ID }, 'klarity-shield');
    return true;
  }, false);
}

export function removeShield(): void {
  if (!isSupported()) return;
  safe(() => DA.unblockSelection({ activitySelectionId: SELECTION_ID }, 'klarity-off'), undefined);
}

const comps = (d: Date) => ({ hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() });

/**
 * After a finished pause: lift the shield for GRACE_MIN minutes, then iOS re-applies it from the
 * Device Activity Monitor extension (works even if Klarity is closed). The window avoids an
 * immediate re-shield bounce when the user goes back to the app.
 */
export async function graceUnlock(): Promise<boolean> {
  if (authState() !== 'approved') return false;
  try {
    DA.unblockSelection({ activitySelectionId: SELECTION_ID }, 'klarity-grace');
    DA.stopMonitoring([GRACE_ACTIVITY]);
    DA.configureActions({
      activityName: GRACE_ACTIVITY,
      callbackName: 'intervalDidEnd',
      actions: [{ type: 'blockSelection', familyActivitySelectionId: SELECTION_ID }],
    });
    const now = new Date();
    await DA.startMonitoring(
      GRACE_ACTIVITY,
      { intervalStart: comps(now), intervalEnd: comps(new Date(now.getTime() + GRACE_MIN * 60_000)), repeats: false },
      [],
    );
    return true;
  } catch {
    return false;
  }
}

/** URL the Shield Action opens (library default). Routed to the pause screen in _layout. */
export const SHIELD_URL_PREFIX = 'device-activity://';

export const CAP_ACTIVITY = 'klarity_cap';
const CAP_EVENT = 'cap_reached';

/**
 * Daily time cap (Pro). A repeating all-day DeviceActivity schedule with one threshold event on the
 * selected apps. When the threshold is reached the Monitor extension re-applies the shield, and
 * capReachedToday() makes the app refuse grace unlocks until midnight. Pass null to turn it off.
 */
export async function setDailyCap(minutes: number | null): Promise<boolean> {
  if (!isSupported()) return false;
  try {
    DA.stopMonitoring([CAP_ACTIVITY]);
    if (!minutes || authState() !== 'approved') return !minutes;
    const token = DA.getFamilyActivitySelectionId(SELECTION_ID);
    if (!token) return false;
    DA.configureActions({
      activityName: CAP_ACTIVITY,
      callbackName: 'eventDidReachThreshold',
      eventName: CAP_EVENT,
      actions: [{ type: 'blockSelection', familyActivitySelectionId: SELECTION_ID }],
    });
    await DA.startMonitoring(
      CAP_ACTIVITY,
      { intervalStart: { hour: 0, minute: 0, second: 0 }, intervalEnd: { hour: 23, minute: 59, second: 59 }, repeats: true },
      [{ eventName: CAP_EVENT, familyActivitySelection: token, threshold: { hour: Math.floor(minutes / 60), minute: minutes % 60 } }],
    );
    return true;
  } catch {
    return false;
  }
}

/** True when today's cap threshold fired (read from the extension's event log). */
export function capReachedToday(now = new Date()): boolean {
  if (!isSupported()) return false;
  return safe(
    () =>
      DA.getEvents(CAP_ACTIVITY).some(
        (e) => e.callbackName === 'eventDidReachThreshold' && new Date(e.lastCalledAt).toDateString() === now.toDateString(),
      ),
    false,
  );
}
