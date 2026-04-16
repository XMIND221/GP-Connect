/**
 * Flags build / env — documentés dans .env.example
 */
export function allowAdminPromotion(): boolean {
  if (typeof __DEV__ !== 'undefined' && __DEV__) return true;
  const v = process.env.EXPO_PUBLIC_ALLOW_ADMIN_PROMOTION;
  return v === 'true' || v === '1';
}

export type PaymentMode = 'mock' | 'edge';

export function getPaymentMode(): PaymentMode {
  const m = process.env.EXPO_PUBLIC_PAYMENT_MODE;
  return m === 'edge' ? 'edge' : 'mock';
}

export function getPaymentEdgeUrl(): string | undefined {
  const u = process.env.EXPO_PUBLIC_PAYMENT_EDGE_URL;
  return u && u.length > 0 ? u : undefined;
}

/**
 * true = pas d’appel SMS Supabase ; OTP démo 123456 (voir AuthContext).
 *
 * - **EXPO_PUBLIC_AUTH_DEMO=false** → toujours flux SMS réel via Supabase (si provider OK).
 * - **EXPO_PUBLIC_AUTH_DEMO=true** → toujours démo.
 * - **Non défini** : en `__DEV__` → démo par défaut ; en build release → SMS réel si variable absente.
 *
 * Pour tester un **vrai SMS en local**, mettez explicitement `EXPO_PUBLIC_AUTH_DEMO=false` dans `.env`
 * et configurez Vonage/Twilio dans Supabase (voir docs/SMS_REAL.md).
 */
export function isDemoAuth(): boolean {
  const v = process.env.EXPO_PUBLIC_AUTH_DEMO;
  if (v === 'false' || v === '0') return false;
  if (v === 'true' || v === '1') return true;
  if (typeof __DEV__ !== 'undefined' && __DEV__) return true;
  return false;
}
