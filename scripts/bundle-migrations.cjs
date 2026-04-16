/* eslint-env node */
/**
 * Concatène supabase/migrations/*.sql dans l’ordre → supabase/_combined_for_sql_editor.sql
 * Usage : npm run sql:bundle
 * À coller une seule fois dans SQL Editor si les migrations n’ont jamais été appliquées.
 */
const fs = require('fs');
const path = require('path');

const migDir = path.join(__dirname, '..', 'supabase', 'migrations');
const files = fs.readdirSync(migDir).filter((f) => f.endsWith('.sql')).sort();

let out =
  '-- Généré par npm run sql:bundle (exécuté aussi après npm install).\n' +
  '-- Ne pas éditer à la main. Si une migration a déjà été appliquée, exécutez les fichiers manquants un par un.\n\n';

for (const f of files) {
  out += `-- ========== ${f} ==========\n\n`;
  out += fs.readFileSync(path.join(migDir, f), 'utf8');
  out += '\n\n';
}

const outPath = path.join(__dirname, '..', 'supabase', '_combined_for_sql_editor.sql');
fs.writeFileSync(outPath, out, 'utf8');
console.log('[sql:bundle] Fichier écrit :', outPath);
console.log('[sql:bundle] Collez ce fichier dans Supabase > SQL Editor (ou utilisez npm run db:push).');
