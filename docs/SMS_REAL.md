# SMS réel (OTP) — checklist SamaGP

L’app utilise `supabase.auth.signInWithOtp` / `verifyOtp` avec `type: 'sms'`. Pour que **un vrai SMS** parte :

## 1. Supabase Dashboard

1. **Authentication** → **Providers** → **Phone** : activer.
2. Choisir un fournisseur pris en charge (ex. **Vonage**, **Twilio** — voir [Phone Login | Supabase](https://supabase.com/docs/guides/auth/phone-login)).
3. Renseigner les identifiants (API Key / Secret Vonage, etc.) **dans ce formulaire** — ce n’est pas remplacé par les seuls secrets *Edge Functions* (ceux-ci servent au code Deno si tu en as besoin à part).

## 2. Fichier `.env` (projet + EAS en prod)

```env
EXPO_PUBLIC_AUTH_DEMO=false
```

- **`false`** = l’app envoie les vrais appels OTP Supabase et tu saisis le **code reçu par SMS**.
- En **développement** (`expo start`), sans cette ligne, le mode démo (code **123456**) reste actif par défaut — pour forcer le SMS réel en local, **`false` est obligatoire**.

Redémarrer Expo après modification : `npx expo start --clear`.

## 3. Numéro de téléphone

Format **E.164** (ex. `+221771234567`). Pas d’espaces obligatoires (l’app les enlève).

## 4. Vérifications

- Compte Vonage (ou autre) **actif**, crédit / facturation OK.
- Pas d’erreur côté Supabase **Logs** → **Auth** lors de l’envoi.
- Lancer `npm run ready` pour valider URL + clé anon.

## 5. Rappel code

| `EXPO_PUBLIC_AUTH_DEMO` | Comportement |
|-------------------------|--------------|
| `true` ou non défini en **dev** | Code **123456**, **aucun** SMS Supabase pour la connexion (évite coûts / erreur provider). |
| `false` | SMS réel si Phone provider configuré dans Supabase. |
