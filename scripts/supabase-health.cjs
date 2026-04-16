/**
 * Vérifie que le projet Supabase répond (Auth health) avec les variables du .env.
 */
const https = require('https');
const { URL } = require('url');
const { loadDotenv } = require('./load-dotenv.cjs');

function httpsGetJson(urlStr, headers = {}) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const opts = {
      hostname: u.hostname,
      path: u.pathname + u.search,
      method: 'GET',
      headers: { ...headers, Accept: 'application/json' },
    };
    const req = https.request(opts, (res) => {
      let body = '';
      res.on('data', (c) => (body += c));
      res.on('end', () => {
        let json = null;
        try {
          json = body ? JSON.parse(body) : null;
        } catch {
          /* ignore */
        }
        resolve({ status: res.statusCode ?? 0, json, body: body.slice(0, 200) });
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  const env = loadDotenv();
  const url = env.EXPO_PUBLIC_SUPABASE_URL?.trim();
  const anon = env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !url.startsWith('http')) {
    console.error('[supabase-health] EXPO_PUBLIC_SUPABASE_URL manquant ou invalide dans .env');
    process.exit(1);
  }
  if (!anon) {
    console.error('[supabase-health] EXPO_PUBLIC_SUPABASE_ANON_KEY manquant dans .env');
    process.exit(1);
  }

  const base = url.replace(/\/$/, '');
  const healthUrl = `${base}/auth/v1/health`;
  const apiHeaders = {
    apikey: anon,
    Authorization: `Bearer ${anon}`,
  };
  try {
    const r = await httpsGetJson(healthUrl, apiHeaders);
    if (r.status >= 200 && r.status < 300) {
      console.log('[supabase-health] OK —', healthUrl, '→', r.status);
      if (r.json && typeof r.json === 'object') {
        const v = r.json.version || r.json.name;
        if (v) console.log('[supabase-health]', JSON.stringify(r.json));
      }
      process.exit(0);
    }
    console.error('[supabase-health] Réponse inattendue :', r.status, r.body);
    process.exit(1);
  } catch (e) {
    console.error('[supabase-health] Erreur réseau :', e.message || e);
    process.exit(1);
  }
}

main();
