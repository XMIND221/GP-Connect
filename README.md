# SamaGP

Application **Expo / React Native** (navigation par onglets, Supabase).

## Démarrage rapide

```bash
npm install
npm run setup          # crée .env depuis .env.example si besoin
```

Branchement **Supabase** (une fois) : voir [`docs/CLOUD_ET_STORES.md`](docs/CLOUD_ET_STORES.md) (`login`, `link`, `supabase:sync-env`, `db:push`).

**Clés API pour l’app** : uniquement dans le fichier **`.env`** (`EXPO_PUBLIC_SUPABASE_*`). Ce n’est **pas** dans *Edge Functions → Secrets* — voir [`docs/EDGE_SECRETS.md`](docs/EDGE_SECRETS.md) si tu hésites.

**SMS réel (OTP)** : [`docs/SMS_REAL.md`](docs/SMS_REAL.md) — `EXPO_PUBLIC_AUTH_DEMO=false` + fournisseur **Phone** dans Supabase (Vonage, etc.).

## Commandes utiles

| Commande | Rôle |
|----------|------|
| `npm start` | Expo (QR / émulateur) |
| `npm run verify` | `.env` + TypeScript + ESLint |
| `npm run ready` | **verify** + ping API Supabase + rappels (à lancer après avoir rempli `.env`) |
| `npm run db:push` | Appliquer les migrations SQL sur le projet lié |
| `npm run sql:bundle` | Régénère `supabase/_combined_for_sql_editor.sql` |

Documentation cloud, **SMS / Vonage / secrets Edge**, EAS, stores : **`docs/CLOUD_ET_STORES.md`**.
