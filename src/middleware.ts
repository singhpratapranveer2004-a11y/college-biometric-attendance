import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export default withAuth(
  function middleware(request) {
    const token = request.nextauth.token;
    const { pathname } = request.nextUrl;

    console.log('Middleware - pathname:', pathname, 'token:', token?.userType);

    // Allow access to public routes
    if (
      pathname.startsWith('/auth/') ||
      pathname === '/' ||
      pathname.startsWith('/api/auth') ||
      pathname.startsWith('/api/test') ||
      pathname.startsWith('/_next') ||
      pathname.startsWith('/favicon')
    ) {
      return NextResponse.next();
    }

    // If user is not authenticated, redirect to signin
    if (!token) {
      const url = new URL('/auth/signin', request.url);
      return NextResponse.redirect(url);
    }

    // Check userType and redirect accordingly
    if (pathname.startsWith('/student/') && token.userType !== 'student') {
      const url = new URL('/auth/signin?userType=student', request.url);
      return NextResponse.redirect(url);
    }

    if (pathname.startsWith('/faculty/') && token.userType !== 'faculty') {
      const url = new URL('/auth/signin?userType=faculty', request.url);
      return NextResponse.redirect(url);
    }

    return NextResponse.next();
  },
  {
    callbacks: {
      authorized: ({ token, req }) => {
        const { pathname } = req.nextUrl;
        
        // Allow access to public routes without token
        if (
          pathname.startsWith('/auth/') ||
          pathname === '/' ||
          pathname.startsWith('/api/auth') ||
          pathname.startsWith('/api/test') ||
          pathname.startsWith('/_next') ||
          pathname.startsWith('/favicon')
        ) {
          return true;
        }

        // For protected routes, require token
        return !!token;
      },
    },
  }
);

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api/auth (auth routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public files (public folder)
     */
    "/((?!api/auth|_next/static|_next/image|favicon.ico|public/).*)",
  ],
};
