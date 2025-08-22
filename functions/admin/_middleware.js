// Middleware chroniące /admin przed dostępem bez sesji.
// Pozwala wejść tylko gdy istnieje ciasteczko admin_session.
// Wyjątek: /admin/login.html (i assety w tym katalogu).
export const onRequest = async ({ request, next }) => {
  const url = new URL(request.url);
  const path = url.pathname;

  // Zawsze przepuść login
  if (path === '/admin/login' || path === '/admin/login.html') {
    return next();
  }

  const cookies = Object.fromEntries((request.headers.get('Cookie')||'').split(';').map(c => {
    const [k,...v] = c.trim().split('=');
    return [decodeURIComponent(k||''), decodeURIComponent(v.join('=')||'')];
  }).filter(([k]) => k));

  if (!cookies['admin_session']) {
    return Response.redirect('/admin/login.html', 302);
  }

  return next();
};
