/**
 * Vérifie la présence de .env et signale les placeholders.
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const envPath = path.join(root, '.env');

if (!fs.existsSync(envPath)) {
  console.error('[verify] Fichier .env manquant — exécutez : npm run setup');
  process.exit(1);
}

const raw = fs.readFileSync(envPath, 'utf8');
const hasUrl = /EXPO_PUBLIC_SUPABASE_URL=\s*https?:\/\//.test(raw);
const placeholder =
  raw.includes('xxxx.supabase.co') ||
  raw.includes('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...');

if (!hasUrl) {
  console.warn('[verify] EXPO_PUBLIC_SUPABASE_URL semble manquant ou invalide.');
}
if (placeholder) {
  console.warn('[verify] .env contient encore des placeholders — remplacez par vos vraies valeurs Supabase.');
}

console.log('[verify] .env OK (structure).');
