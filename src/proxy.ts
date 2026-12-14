import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const protectedPaths = ['/dashboard', '/onboarding', '/profile', '/progress', '/notifications', '/live-classes', '/quizzes', '/admin', '/lessons/'];
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;
  const supabase = createServerClient(url, key, { cookies: {
    getAll() { return request.cookies.getAll(); },
    setAll(cookies) { cookies.forEach(({ name, value }) => request.cookies.set(name, value)); response = NextResponse.next({ request }); cookies.forEach(({ name, value, options }) => response.cookies.set(name, value, options)); },
  } });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user && protectedPaths.some((path) => request.nextUrl.pathname.startsWith(path))) {
    const redirect = new URL('/login', request.url); redirect.searchParams.set('next', request.nextUrl.pathname); return NextResponse.redirect(redirect);
  }
  return response;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|pdf|.*\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)'] };
