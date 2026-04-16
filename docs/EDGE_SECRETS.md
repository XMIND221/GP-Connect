# Edge Functions → Secrets (Supabase)

## Ce que tu dois savoir en 30 secondes

| Besoin | Où ça se configure |
|--------|-------------------|
| **L’app Expo** (téléphone, émulateur) | Fichier **`.env`** à la racine : `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY` → `npm run supabase:sync-env` ou **Settings → API** dans le dashboard. |
| **Edge Functions** (serveur Supabase) | **Edge Functions → Secrets** : uniquement ce que ton code Deno lit avec `Deno.env.get('NOM')`. |

**Les deux ne sont pas interchangeables.** Mettre des clés dans Secrets Edge ne remplit pas ton `.env` local.

---

## Si tu es sur « Add secret » et tu ne sais pas quoi mettre

1. **Ne crée rien** — ferme le formulaire ou vide les champs.  
2. Pour l’app : ouvre ton projet en local et vérifie **`.env`** (pas le dashboard Secrets).

---

## Nom du secret (champ *Name*)

### Correct

- `VONAGE_API_KEY`
- `VONAGE_API_SECRET`
- `VONAGE_APPLICATION_ID`
- `SUPABASE_SERVICE_ROLE_KEY` (uniquement si **une fonction** en a besoin, jamais dans l’app)

### Incorrect (à ne jamais enregistrer)

- Un titre du type `xxx@outlook.fr's Project`
- Le nom affiché du projet dans la barre latérale
- Une phrase ou un email comme *nom de variable*

Le **nom** = identifiant technique en `MAJUSCULES_AVEC_UNDERSCORES`. La **valeur** = la clé secrète.

---

## Déjà en place dans le dépôt

- Détail long : [`CLOUD_ET_STORES.md`](./CLOUD_ET_STORES.md) §5  
- Fonction exemple : [`supabase/functions/README.md`](../supabase/functions/README.md)
