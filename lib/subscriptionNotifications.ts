/** Rappels d’expiration d’abonnement (bonus). */
import * as Notifications from 'expo-notifications';

export async function scheduleSubscriptionExpiryReminder(endsAtIso: string): Promise<string | null> {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
      }),
    });
    const end = new Date(endsAtIso).getTime();
    const remind = end - 3 * 86400000;
    if (remind <= Date.now()) return null;
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title: 'SamaGP — Abonnement',
        body: 'Votre abonnement transporteur expire bientôt. Renouvelez pour continuer à publier des trajets.',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(remind),
      },
    });
    return id;
  } catch {
    return null;
  }
}
