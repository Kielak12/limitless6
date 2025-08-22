export const onRequest = async (ctx) => {
  const { request, env, params } = ctx;
  const db = getDb(env);
  if (!db) return json({ error: "Brak powiązania bazy D1." }, 500);
  await ensureSchema(db);

  const id = Number(params.id);
  if (!Number.isFinite(id)) return json({ error: 'Nieprawidłowe ID' }, 400);

  if (request.method === 'PATCH') {
    let body = {};
    try { body = await request.json(); } catch {}
    const status = (body.status||'').trim();
    if (!['new','in_review','done','archived'].includes(status)) {
      return json({ error: 'Niedozwolony status' }, 400);
    }
    await db.prepare(`UPDATE quotes SET status=? WHERE id=?`).bind(status, id).run();
    return json({ ok: true });
  }

  if (request.method === 'DELETE') {
    await db.prepare(`DELETE FROM quotes WHERE id=?`).bind(id).run();
    return json({ ok: true });
  }

  return json({ error: 'Method Not Allowed' }, 405, { 'Allow': 'PATCH, DELETE' });
};

const json = (obj, status=200, headers={}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });

const ensureSchema = async (db) => {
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
  `);
};

const getDb = (env) => env.DB || env.BLOG_DB || env.MAIN_DB || env.D1 || env.__D1_BETA__DB || null;
