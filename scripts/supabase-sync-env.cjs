/**
 * Synchronise .env avec l’URL projet et la clé anon Supabase via la CLI (déjà connectée).
 *
 * Prérequis :
 *   npx supabase login
 *   npx supabase link --project-ref VOTRE_REF   (optionnel mais recommandé pour db push)
 *
 * Usage :
 *   node scripts/supabase-sync-env.cjs
 *   node scripts/supabase-sync-env.cjs --project-ref abcdefghijklmnopqr
 *
 * Variables lues : SUPABASE_PROJECT_REF (sinon fichier supabase/.temp/project-ref ou --project-ref)
 */
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const root = path.join(__dirname, '..');
const envPath = path.join(root, '.env');
const examplePath = path.join(root, '.env.example');
const tempRefPath = path.join(root, 'supabase', '.temp', 'project-ref');

function parseArgs() {
  const argv = process.argv.slice(2);
  let projectRef = process.env.SUPABASE_PROJECT_REF || '';
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--project-ref' && argv[i + 1]) {
      projectRef = argv[i + 1];
      break;
    }
  }
  return projectRef.trim();
}

function readLinkedProjectRef() {
  if (fs.existsSync(tempRefPath)) {
    const raw = fs.readFileSync(tempRefPath, 'utf8').trim();
    if (raw) return raw;
  }
  return '';
}

function extractAnonKeyFromJson(data) {
  if (!data) return null;
  if (Array.isArray(data)) {
    for (const row of data) {
      const name = String(row.name || row.id || row.type || '').toLowerCase();
      if (name === 'anon' || name === 'anonymous' || name.includes('anon')) {
        const k = row.api_key || row.apiKey || row.key;
        if (k) return String(k);
      }
    }
    for (const row of data) {
      const k = row.api_key || row.apiKey || row.key;
      if (k && String(k).startsWith('eyJ')) return String(k);
    }
  }
  if (typeof data === 'object' && data !== null) {
    if (data.anon) return String(data.anon);
    if (data.anon_key) return String(data.anon_key);
  }
  return null;
}

function mergeEnvFile(url, anonKey) {
  let lines = [];
  if (fs.existsSync(envPath)) {
    lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  } else if (fs.existsSync(examplePath)) {
    lines = fs.readFileSync(examplePath, 'utf8').split(/\r?\n/);
    console.log('[supabase-sync-env] .env absent — copie depuis .env.example puis mise à jour des clés Supabase.');
  } else {
    lines = ['# SamaGP'];
  }

  const setOrAppend = (key, value) => {
    const prefix = `${key}=`;
    let found = false;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith(prefix) || lines[i].startsWith(`${key} =`)) {
        lines[i] = `${key}=${value}`;
        found = true;
        break;
      }
    }
    if (!found) {
      if (lines.length && lines[lines.length - 1] !== '') lines.push('');
      lines.push(`${key}=${value}`);
    }
  };

  setOrAppend('EXPO_PUBLIC_SUPABASE_URL', url);
  setOrAppend('EXPO_PUBLIC_SUPABASE_ANON_KEY', anonKey);

  fs.writeFileSync(envPath, lines.join('\n'), 'utf8');
  console.log('[supabase-sync-env] .env mis à jour : EXPO_PUBLIC_SUPABASE_URL, EXPO_PUBLIC_SUPABASE_ANON_KEY');
  console.log('[supabase-sync-env] URL :', url);
}

function main() {
  let projectRef = parseArgs();
  if (!projectRef) projectRef = readLinkedProjectRef();
  if (!projectRef) {
    console.error(
      '[supabase-sync-env] Référence projet manquante.\n' +
        '  1) npx supabase link --project-ref VOTRE_REF\n' +
        '  ou 2) node scripts/supabase-sync-env.cjs --project-ref VOTRE_REF\n' +
        '  ou 3) set SUPABASE_PROJECT_REF=VOTRE_REF'
    );
    process.exit(1);
  }

  function tryEnvOutput() {
    try {
      const envRaw = execSync(
        `npx supabase projects api-keys --project-ref "${projectRef}" -o env`,
        {
          cwd: root,
          encoding: 'utf8',
          stdio: ['pipe', 'pipe', 'pipe'],
          maxBuffer: 2 * 1024 * 1024,
        }
      );
      const lines = envRaw.split(/\r?\n/);
      for (const line of lines) {
        const m = line.match(/^(?:export\s+)?(?:SUPABASE_)?ANON_KEY=(.+)$/i);
        if (m) return m[1].trim().replace(/^["']|["']$/g, '');
        const m2 = line.match(/anon[_-]?key\s*=\s*(.+)$/i);
        if (m2) return m2[1].trim().replace(/^["']|["']$/g, '');
      }
    } catch {
      /* ignore */
    }
    return null;
  }

  let jsonRaw;
  try {
    jsonRaw = execSync(
      `npx supabase projects api-keys --project-ref "${projectRef}" -o json`,
      {
        cwd: root,
        encoding: 'utf8',
        stdio: ['pipe', 'pipe', 'pipe'],
        maxBuffer: 2 * 1024 * 1024,
      }
    );
  } catch (e) {
    const stderr = e.stderr instanceof Buffer ? e.stderr.toString('utf8') : '';
    const stdout = e.stdout instanceof Buffer ? e.stdout.toString('utf8') : '';
    const msg = stderr || stdout || e.message || String(e);
    console.error('[supabase-sync-env] Échec de la commande Supabase CLI.\n');
    if (/Access token not provided|not logged in|login/i.test(msg)) {
      console.error('→ Connectez-vous : npm run supabase:login\n');
    }
    console.error(msg);
    process.exit(1);
  }

  let data;
  try {
    data = JSON.parse(jsonRaw);
  } catch {
    console.error('[supabase-sync-env] Réponse JSON invalide :\n', jsonRaw.slice(0, 500));
    process.exit(1);
  }

  let anonKey = extractAnonKeyFromJson(data);
  if (!anonKey) {
    anonKey = tryEnvOutput();
  }
  if (!anonKey) {
    console.error('[supabase-sync-env] Impossible de trouver la clé anon dans la réponse CLI.');
    console.error(JSON.stringify(data, null, 2).slice(0, 2000));
    process.exit(1);
  }

  const url = `https://${projectRef}.supabase.co`;
  mergeEnvFile(url, anonKey);
  console.log('[supabase-sync-env] Pensez à : npm run verify && npm run db:push (si migrations à appliquer).');
}

main();
