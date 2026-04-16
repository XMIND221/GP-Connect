# Supabase cloud, admin, EAS, stores — guide SamaGP

Après avoir configuré `.env` et Supabase, un contrôle global :

```bash
npm run ready
```

(équivalent à `npm run supabase:check` — exécute `verify` + ping API + rappels.)

## 1. Migrations SQL (001 → 004)

**Option A — CLI** (depuis la racine du projet) :

1. Connexion au compte Supabase (une fois par machine) :

```bash
npm run supabase:login
```

2. Lier le projet distant (la **référence** est dans le dashboard : **Settings → General → Reference ID**) :

```bash
npx supabase link --project-ref VOTRE_PROJECT_REF
```

3. Remplir automatiquement `.env` avec l’URL et la clé **anon** (après login CLI) :

```bash
npm run supabase:sync-env
```

Si le fichier `supabase/.temp/project-ref` n’existe pas encore, passez la ref explicitement :

```bash
npm run supabase:sync-env -- --project-ref VOTRE_PROJECT_REF
```

4. Appliquer les migrations :

```bash
npm run db:push
```

5. Vérifier que tout répond (`.env` + API Supabase + rappels) :

```bash
npm run supabase:check
```

**Option B — un seul fichier à coller** :

Le fichier `supabase/_combined_for_sql_editor.sql` est **régénéré automatiquement** après chaque `npm install` et sur demande avec :

```bash
npm run sql:bundle
```

Ouvrir ce fichier et le coller dans **Supabase → SQL Editor → Run** (base vide ou première install).  
Si une partie du schéma existe déjà, exécuter plutôt les fichiers manquants un par un dans `supabase/migrations/`.

## 2. Storage

- Le bucket **`bagages`** est créé par la migration `003` ; les politiques **UPDATE / DELETE** pour l’upload avec remplacement (`upsert`) sont dans **`005_storage_upsert_policies.sql`** — exécutez `npm run db:push` après mise à jour du dépôt.
- Dashboard **Storage** : en cas de doute, vérifier que le bucket **`bagages`** existe et est cohérent avec les migrations.

## 3. Realtime

- **Database → Replication** (ou Realtime selon l’UI) : la table **`public.messages`** doit être dans la publication (la migration 004 le fait ; sinon activer manuellement).

## 4. SMS réel (production)

Guide pas à pas (démo vs OTP, Vonage, `.env`) : **[`docs/SMS_REAL.md`](SMS_REAL.md)**.

1. Créer un compte **Twilio**, **Vonage**, etc.
2. Supabase : **Authentication → Providers → Phone** : renseigner les identifiants (pas seulement les secrets Edge).
3. Dans l’app / build : **`EXPO_PUBLIC_AUTH_DEMO=false`** (EAS secrets ou `.env`).

**Vonage** : si vous utilisez Vonage au lieu de Twilio, la configuration se fait au même endroit (**Authentication → Providers → Phone**) selon ce que Supabase propose pour votre compte, **ou** via une **Edge Function** personnalisée qui lit `VONAGE_API_KEY` / `VONAGE_API_SECRET` (voir §5 ci‑dessous).

## 5. Edge Functions — secrets (dashboard)

Guide court dédié (erreurs fréquentes, exemples de noms) : **[`docs/EDGE_SECRETS.md`](EDGE_SECRETS.md)**.

### À ne pas confondre

| Où | À quoi ça sert |
|----|----------------|
| **`.env` local / EAS** (`EXPO_PUBLIC_*`) | **Application mobile** Expo (URL projet, clé **anon**, flags démo). **Jamais** la `service_role` dans l’app. |
| **Edge Functions → Secrets** | **Uniquement** le code exécuté sur les **Edge Functions** (Deno), ex. `payment-intent`, futur envoi SMS custom. |

Les secrets Edge **ne remplacent pas** le `.env` de l’app : le téléphone n’y a pas accès.

### Bonnes pratiques (dashboard Secrets)

- **Nom de variable** : `MAJUSCULES_AVEC_UNDERSCORES` (ex. `VONAGE_API_KEY`, `VONAGE_API_SECRET`). **Ne pas** utiliser le titre du projet ou une adresse e‑mail comme nom de secret — supprimez toute entrée erronée du type « nom du projet ».
- **VONAGE_*** : utiles **seulement** si une Edge Function (ou un webhook) appelle l’API Vonage. Si vous utilisez **uniquement** le fournisseur Phone intégré au dashboard Supabase, les champs se remplissent dans **Authentication → Providers → Phone**, pas forcément via ces noms dans Secrets.
- **Service role** : si une fonction doit bypasser la RLS, utilisez la **service role** comme secret **dans la fonction** (ex. `SUPABASE_SERVICE_ROLE_KEY`), **jamais** dans l’app cliente.

### Déploiement d’une fonction

```bash
npx supabase functions deploy payment-intent
```

Puis dans l’app : `EXPO_PUBLIC_PAYMENT_EDGE_URL` = URL HTTPS de la fonction (voir `.env.example`). Détails : `supabase/functions/README.md`.

## 6. Compte administrateur

1. S’inscrire une première fois, puis copier l’UUID dans **Authentication → Users**.
2. Exécuter dans **SQL Editor** (voir aussi `supabase/promote_admin.sql`) :

```sql
update public.users set role = 'admin' where id = 'COLLER_UUID_ICI';
```

## 7. Build mobile (EAS)

```bash
npm install -g eas-cli
eas login
```

Secrets (exemples — remplacer les valeurs) :

```bash
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_URL --value "https://xxx.supabase.co"
eas secret:create --scope project --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value "eyJ..."
eas secret:create --scope project --name EXPO_PUBLIC_AUTH_DEMO --value "false"
```

Builds :

```bash
eas build --profile production --platform android
eas build --profile production --platform ios
eas submit --profile production
```

## 8. Légal & fiches stores

- Texte modèle dans l’app : `constants/legal.ts` (à faire valider par un professionnel).
- Gabarits textes : `store/LISTINGS.md`.
- Captures d’écran : prévoir 2–8 captures par store (flux principal, sans données personnelles réelles).

## 9. Clés exposées

Si une clé anon a fuité : **Supabase → Settings → API → régénérer** la clé `anon` et mettre à jour EAS / `.env`.
