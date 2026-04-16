import type { CarrierPlan, CarrierSubscriptionState } from '../types';

export const BASIC_MONTHLY_FCFA = 15000;
export const PRO_MONTHLY_FCFA = 30000;
export const BASIC_MAX_TRIPS_PER_MONTH = 10;

export function monthKeyNow(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function subscriptionIsActive(sub: CarrierSubscriptionState | null | undefined): boolean {
  if (!sub?.plan || !sub.endsAt) return false;
  return new Date(sub.endsAt) > new Date();
}

/** Remet le compteur trajets si on a changé de mois. */
export function resetMonthIfNeeded(sub: CarrierSubscriptionState): CarrierSubscriptionState {
  const mk = monthKeyNow();
  if (sub.monthKey !== mk) {
    return { ...sub, monthKey: mk, tripsThisMonth: 0 };
  }
  return sub;
}

export function canPublishTrip(sub: CarrierSubscriptionState | null | undefined): boolean {
  if (!sub) return false;
  const s = resetMonthIfNeeded(sub);
  if (!subscriptionIsActive(s)) return false;
  if (s.plan === 'basic' && s.tripsThisMonth >= BASIC_MAX_TRIPS_PER_MONTH) return false;
  return true;
}

export function planLabel(plan: CarrierPlan | null): string {
  if (plan === 'basic') return 'Basic';
  if (plan === 'pro') return 'Pro';
  return '—';
}
