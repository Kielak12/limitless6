// Prosty login: login=123, hasło=123. Ustawia ciasteczko sesyjne i przekierowuje do /admin
export const onRequestPost = async ({ request, env }) => {
  let body = {};
  try { body = await request.json(); } catch {}
  const { username, password } = body;
  if (username !== '123' || password !== '123') {
    return json({ error: 'Nieprawidłowe dane logowania' }, 401);
  }
  const cookie = makeCookie('admin_session', makeToken(env), { httpOnly: true, secure: true, sameSite: 'Strict', path: '/', maxAge: 60*60*8 });
  return json({ ok: true }, 200, { 'Set-Cookie': cookie });
};

export const onRequestGet = async () => new Response('Use POST', { status: 405, headers: { 'Allow': 'POST' } });

const json = (obj, status=200, headers={}) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });

const makeToken = (env) => {
  const secret = env.SESSION_SECRET || 'dev-secret';
  // Minimalny, nieskomplikowany token (nie-JWT)
  const stamp = Date.now().toString(36);
  const sig = Array.from(stamp + secret).reduce((a,c)=> (a + c.charCodeAt(0)) % 997, 0).toString(36);
  return `${stamp}.${sig}`;
};

const makeCookie = (name, val, opts={}) => {
  const parts = [`${name}=${val}`];
  if (opts.maxAge) parts.push(`Max-Age=${opts.maxAge}`);
  if (opts.path) parts.push(`Path=${opts.path}`);
  if (opts.sameSite) parts.push(`SameSite=${opts.sameSite}`);
  if (opts.secure) parts.push('Secure');
  if (opts.httpOnly) parts.push('HttpOnly');
  return parts.join('; ');
};
