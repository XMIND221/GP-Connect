/**
 * Enchaîne les commandes utiles : npm install (optionnel), .env, vérifications, Expo (optionnel).
 *
 * Usage :
 *   node scripts/automate.cjs
 *   node scripts/automate.cjs --start          # + expo start
 *   node scripts/automate.cjs --skip-install   # sans npm install
 *   node scripts/automate.cjs --skip-install --start
 */
const { execSync } = require('child_process');
const path = require('path');

process.chdir(path.join(__dirname, '..'));

const argv = process.argv.slice(2);
const skipInstall = argv.includes('--skip-install');
const startExpo = argv.includes('--start') || argv.includes('-s');

function run(cmd) {
  console.log(`\n━━━ ${cmd} ━━━\n`);
  execSync(cmd, { stdio: 'inherit', shell: true, env: process.env });
}

try {
  if (!skipInstall) {
    run('npm install');
  }
  run('node scripts/setup-env.cjs');
  run('npm run verify');
  console.log('\n[automate] OK — vérifications terminées.');
  console.log(
    '[automate] Avec .env + Supabase configurés : npm run ready (vérifie aussi l’API distante).\n'
  );
  if (startExpo) {
    run('npx expo start');
  }
} catch {
  console.error('\n[automate] Échec — voir les messages ci-dessus.\n');
  process.exit(1);
}
