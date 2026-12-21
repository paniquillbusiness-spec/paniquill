import { NextResponse } from 'next/server';

// Quick gate for signed-in areas. Express API still verifies JWT & sessionVersion on every request.
export function middleware(req) {
  if (!req.cookies.get('pq_access') && !req.cookies.get('pq_session')) {
    const url = new URL('/login', req.url);
    url.searchParams.set('next', req.nextUrl.pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = { matcher: ['/hub/:path*', '/account/:path*'] };
