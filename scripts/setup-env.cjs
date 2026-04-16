/**
 * Crée .env depuis .env.example s'il est absent (sans écraser une config existante).
 * CI=true : ne fait rien (pipelines).
 */
const fs = require('fs');
const path = require('path');

if (process.env.CI === 'true') {
  process.exit(0);
}

const root = path.join(__dirname, '..');
const envPath = path.join(root, '.env');
const examplePath = path.join(root, '.env.example');

if (fs.existsSync(envPath)) {
  console.log('[setup] .env existe déjà — aucune modification.');
  process.exit(0);
}

if (!fs.existsSync(examplePath)) {
  console.error('[setup] .env.example introuvable.');
  process.exit(1);
}

fs.copyFileSync(examplePath, envPath);
console.log('[setup] .env créé depuis .env.example');
console.log('[setup] Renseignez EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY puis lancez npm run verify.');
