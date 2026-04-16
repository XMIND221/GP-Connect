/* eslint-env node */
/**
 * Vérifications avant build store / mise en prod (local, sans appeler Supabase).
 * Usage : npm run release:check
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const envPath = path.join(root, '.env');

let exitCode = 0;
const warn = (msg) => {
  console.warn(`[release] ⚠ ${msg}`);
};
const ok = (msg) => console.log(`[release] ✓ ${msg}`);
const info = (msg) => console.log(`[release] ℹ ${msg}`);

if (!fs.existsSync(envPath)) {
  console.error('[release] .env manquant — npm run setup');
  process.exit(1);
}

const raw = fs.readFileSync(envPath, 'utf8');

const urlLine = raw.split('\n').find((l) => l.trim().startsWith('EXPO_PUBLIC_SUPABASE_URL='));
const urlVal = urlLine ? urlLine.split('=').slice(1).join('=').trim() : '';
const hasRealUrl =
  urlVal.startsWith('http') && !urlVal.includes('xxxx.supabase.co');
const hasPlaceholderKey =
  raw.includes('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...') || raw.includes('xxxx.supabase.co');

if (hasPlaceholderKey) {
  warn('Remplacez les placeholders Supabase dans .env avant la prod.');
  exitCode = 1;
} else if (hasRealUrl) {
  ok('EXPO_PUBLIC_SUPABASE_URL semble renseignée.');
} else {
  warn('EXPO_PUBLIC_SUPABASE_URL absente ou invalide.');
  exitCode = 1;
}

if (/EXPO_PUBLIC_AUTH_DEMO=\s*true/i.test(raw) || /EXPO_PUBLIC_AUTH_DEMO=\s*1/.test(raw)) {
  warn(
    'EXPO_PUBLIC_AUTH_DEMO=true : OK pour tests. Pour le store, mettez false + SMS (Twilio) sur Supabase.'
  );
}

if (/EXPO_PUBLIC_ALLOW_ADMIN_PROMOTION=\s*true/i.test(raw)) {
  warn('EXPO_PUBLIC_ALLOW_ADMIN_PROMOTION=true : désactivez en production.');
}

if (/EXPO_PUBLIC_PAYMENT_MODE=\s*edge/i.test(raw)) {
  if (!/EXPO_PUBLIC_PAYMENT_EDGE_URL=\s*https?:\/\//.test(raw)) {
    warn('PAYMENT_MODE=edge sans EXPO_PUBLIC_PAYMENT_EDGE_URL valide.');
    exitCode = 1;
  }
}

console.log('');
info('Checklist manuelle :');
console.log('  [ ] Migrations 001→004 appliquées sur le projet Supabase');
console.log('  [ ] Bucket Storage "bagages" + Realtime sur public.messages');
console.log('  [ ] Compte admin : update public.users set role = \'admin\' where id = \'…\';');
console.log('  [ ] eas secret:create pour EXPO_PUBLIC_* (voir INSTALL.txt)');
console.log('  [ ] Politique de confidentialité + fiches stores');
console.log('');

if (exitCode === 0) {
  ok('Contrôle terminé (aucun blocage critique détecté).');
} else {
  console.error('[release] Corrigez les points ci-dessus avant eas build --profile production.\n');
}

process.exit(exitCode);
