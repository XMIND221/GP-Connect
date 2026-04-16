# Edge Functions (SamaGP)

Les secrets du dashboard (**Edge Functions → Secrets**) sont lus **uniquement** par le code déployé ici, pas par l’app Expo.

## `payment-intent`

- Déploiement : `npx supabase functions deploy payment-intent`
- URL affichée après déploiement → copier dans le `.env` de l’app : `EXPO_PUBLIC_PAYMENT_EDGE_URL`
- Mode paiement : `EXPO_PUBLIC_PAYMENT_MODE=edge` (voir `.env.example`)

Pour brancher Wave / Orange Money / autre PSP : modifier `payment-intent/index.ts` et ajouter les variables nécessaires dans **Secrets** (sans préfixe `EXPO_PUBLIC_`).

## Documentation

- Secrets vs app mobile : **`docs/CLOUD_ET_STORES.md` §5**
