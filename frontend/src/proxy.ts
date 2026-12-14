import type { NextRequest } from 'next/server';
import { NextResponse } from 'next/server';

const publicRoutes = ['/login', '/signup', '/shark-tank'];
const AUTH_COOKIE = 'rivalwatch_session';

function isPublicRoute(pathname: string) {
  return publicRoutes.some((route) => pathname === route || pathname.startsWith(`${route}/`));
}

/**
 * Optimistic route guard only. Session tokens are verified by the API on every
 * protected request; an expired cookie may still pass this check briefly.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(AUTH_COOKIE);

  if (pathname === '/' && !hasSession) {
    return NextResponse.redirect(new URL('/shark-tank', request.url));
  }
  if (!isPublicRoute(pathname) && pathname !== '/' && !hasSession) {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)'],
};
