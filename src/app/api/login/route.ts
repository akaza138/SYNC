import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE, SESSION_MAX_AGE, createSessionToken, safeEqual } from '@/lib/auth';

export async function POST(req: NextRequest) {
  const validEmail = process.env.APP_LOGIN_EMAIL;
  const validPassword = process.env.APP_LOGIN_PASSWORD;
  if (!validEmail || !validPassword || !process.env.AUTH_SECRET) {
    console.error('[Login] APP_LOGIN_EMAIL, APP_LOGIN_PASSWORD or AUTH_SECRET is not set');
    return NextResponse.json({ error: 'Login is not configured' }, { status: 500 });
  }

  let email = '';
  let password = '';
  try {
    const body = await req.json();
    email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    password = typeof body?.password === 'string' ? body.password : '';
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const [emailOk, passwordOk] = await Promise.all([
    safeEqual(email, validEmail.trim().toLowerCase()),
    safeEqual(password, validPassword),
  ]);
  if (!emailOk || !passwordOk) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  const token = await createSessionToken();
  if (!token) {
    return NextResponse.json({ error: 'Login is not configured' }, { status: 500 });
  }

  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
