/**
 * Contrôle projet complet : TypeScript + ESLint + .env + ping API Supabase + rappels.
 * Usage : npm run ready   (alias : npm run supabase:check)
 */
const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const root = path.join(__dirname, '..');

function reminders() {
  const envPath = path.join(root, '.env');
  const raw = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
  const authDemo = /EXPO_PUBLIC_AUTH_DEMO\s*=\s*true/i.test(raw);

  console.log('\n--- Prochaines étapes (manuel) ---');
  console.log('• Lancer l’app : npm start  (ou npm run android / ios)');
  console.log('• SMS réel (OTP) : docs/SMS_REAL.md — EXPO_PUBLIC_AUTH_DEMO=false + Phone dans Supabase');
  console.log('• Edge Secrets vs .env app : docs/EDGE_SECRETS.md');
  console.log('• Vonage / paiement Edge : docs/CLOUD_ET_STORES.md §5');
  console.log('• Build stores : docs/CLOUD_ET_STORES.md §7 (EAS)');
  if (!authDemo) {
    console.log('• EXPO_PUBLIC_AUTH_DEMO n’est pas à true — OTP SMS réel requis.');
  }
  console.log('• Nouvelle migration SQL : npm run db:push && npm run sql:bundle\n');
}

function main() {
  console.log('\n=== SamaGP — prêt à développer (code + cloud) ===\n');

  try {
    execSync('npm run verify', { cwd: root, stdio: 'inherit', shell: true, env: process.env });
  } catch {
    process.exit(1);
  }

  try {
    execSync('node scripts/supabase-health.cjs', { cwd: root, stdio: 'inherit' });
  } catch {
    console.error(
      '\n[ready] Ping Supabase échoué — vérifiez .env (npm run supabase:sync-env) ou le réseau.\n'
    );
    process.exit(1);
  }

  reminders();
  console.log('=== OK — tout est vert ===\n');
}

main();
