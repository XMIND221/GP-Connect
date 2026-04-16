/**
 * Edge Function modèle — déployer : supabase functions deploy payment-intent
 * Définir EXPO_PUBLIC_PAYMENT_EDGE_URL vers l’URL HTTPS de la fonction.
 * Brancher ici les appels Wave / Orange Money avec les secrets (variables Edge).
 */
import { serve } from 'https://deno.land/std@0.177.0/http/server.ts';

serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ success: false, message: 'POST uniquement' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  try {
    await req.json();
  } catch {
    return new Response(JSON.stringify({ success: false, message: 'JSON invalide' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }
  return new Response(
    JSON.stringify({
      success: true,
      transactionId: `EDGE-${Date.now()}`,
      message: 'Placeholder — connecter le PSP et valider le montant côté serveur.',
      externalRef: `ext-${Date.now()}`,
    }),
    { headers: { 'Content-Type': 'application/json' } }
  );
});
