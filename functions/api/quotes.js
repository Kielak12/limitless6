export const onRequest = async (ctx) => {
  const { request, env } = ctx;
  const db = getDb(env);
  if (!db) {
    return json({ error: "Brak powiązania bazy D1. Utwórz bazę i dodaj binding o nazwie DB (lub BLOG_DB/MAIN_DB)." }, 500);
  }
  await ensureSchema(db);

  if (request.method === 'GET') {
    const { results } = await db.prepare(`SELECT id, created_at, name, email, phone, project_type, budget, message, status FROM quotes ORDER BY datetime(created_at) DESC`).all();
    return json(results || []);
  }

  if (request.method === 'POST') {
    let body = {};
    try { body = await request.json(); } catch {}
    const name = (body.name||'').trim();
    const email = (body.email||'').trim();
    const phone = (body.phone||'').trim();
    const project_type = (body.project_type||'').trim();
    const budget = (body.budget||'').trim();
    const message = (body.message||'').trim();

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ error: 'Nieprawidłowe dane (wymagane: name, email).' }, 400);
    }
    const ip = request.headers.get('CF-Connecting-IP') || request.headers.get('x-forwarded-for') || '';
    const ua = request.headers.get('User-Agent') || '';

    const stmt = db.prepare(`INSERT INTO quotes (name, email, phone, project_type, budget, message, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    const info = await stmt.bind(name, email, phone, project_type, budget, message, ip, ua).run();
    return json({ ok: true, id: info.lastRowId });
  }

  return json({ error: 'Method Not Allowed' }, 405, { 'Allow': 'GET, POST' });
};

const json = (obj, status=200, headers={}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });

const ensureSchema = async (db) => {
  // Tworzymy schemat bezpiecznie (idempotentnie)
  await db.exec(`
    CREATE TABLE IF NOT EXISTS quotes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
      name TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT,
      project_type TEXT,
      budget TEXT,
      message TEXT,
      status TEXT NOT NULL DEFAULT 'new',
      ip TEXT,
      user_agent TEXT
    );
    CREATE INDEX IF NOT EXISTS idx_quotes_created ON quotes(created_at);
    CREATE INDEX IF NOT EXISTS idx_quotes_status ON quotes(status);
  `);
};

const getDb = (env) => env.DB || env.BLOG_DB || env.MAIN_DB || env.D1 || env.__D1_BETA__DB || null;
