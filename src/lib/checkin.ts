import * as Notifications from 'expo-notifications';

export const REMINDER_ID = 'klarity-daily';

/** Schedule (or cancel) the evening check-in. Returns false if iOS notification permission is off. */
export async function setCheckin(on: boolean, hour = 20): Promise<boolean> {
  if (!on) {
    await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
    return true;
  }
  const p = await Notifications.requestPermissionsAsync();
  if (!p.granted) return false;
  await Notifications.cancelScheduledNotificationAsync(REMINDER_ID).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: REMINDER_ID,
    content: { title: 'Klarity', body: 'Take a minute to see how today went.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute: 0 },
  });
  return true;
}
