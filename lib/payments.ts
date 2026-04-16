/**
 * Paiements Mobile Money — mock local ou appel HTTP vers Edge Function / backend.
 */
import { getPaymentEdgeUrl, getPaymentMode } from './config';

export type MobileMoneyProvider = 'wave' | 'orange_money';

export interface MobileMoneyPaymentRequest {
  amountFcfa: number;
  phone: string;
  provider: MobileMoneyProvider;
  envoiId?: string;
}

export interface MobileMoneyPaymentResult {
  success: boolean;
  transactionId: string;
  message: string;
  externalRef?: string;
}

export async function mockMobileMoneyPay(
  req: MobileMoneyPaymentRequest
): Promise<MobileMoneyPaymentResult> {
  await new Promise((r) => setTimeout(r, 1500));
  const ok = req.phone.replace(/\D/g, '').length >= 8;
  if (!ok) {
    return {
      success: false,
      transactionId: '',
      message: 'Numéro invalide pour le mock.',
    };
  }
  return {
    success: true,
    transactionId: `MOCK-${req.provider.toUpperCase()}-${Date.now()}`,
    message: 'Paiement simulé réussi. Fonds en escrow jusqu’à confirmation livraison.',
    externalRef: `mock-${Date.now()}`,
  };
}

/**
 * Point d’entrée unique : mock ou POST JSON vers EXPO_PUBLIC_PAYMENT_EDGE_URL.
 */
export async function runMobileMoneyPayment(
  req: MobileMoneyPaymentRequest
): Promise<MobileMoneyPaymentResult> {
  const mode = getPaymentMode();
  const edgeUrl = getPaymentEdgeUrl();
  if (mode === 'edge' && edgeUrl) {
    try {
      const res = await fetch(edgeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amountFcfa: req.amountFcfa,
          phone: req.phone.replace(/\D/g, ''),
          provider: req.provider,
          envoiId: req.envoiId,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        transactionId?: string;
        message?: string;
        externalRef?: string;
      };
      if (!res.ok) {
        return {
          success: false,
          transactionId: '',
          message: json.message ?? `Erreur HTTP ${res.status}`,
        };
      }
      return {
        success: Boolean(json.success),
        transactionId: json.transactionId ?? '',
        message: json.message ?? '',
        externalRef: json.externalRef,
      };
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Réseau indisponible';
      return { success: false, transactionId: '', message: msg };
    }
  }
  return mockMobileMoneyPay(req);
}

export async function mockEscrowRelease(_transactionId: string): Promise<boolean> {
  await new Promise((r) => setTimeout(r, 800));
  return true;
}
