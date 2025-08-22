export const onRequest = async () => {
  const cookie = `admin_session=; Path=/; Max-Age=0; SameSite=Strict; Secure; HttpOnly`;
  return new Response('OK', { status: 204, headers: { 'Set-Cookie': cookie } });
};
