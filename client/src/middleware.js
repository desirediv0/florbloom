import { NextResponse } from "next/server";

// Define private routes that require authentication.
// NOTE: /wishlist and /cart are intentionally NOT here — guests get a
// localStorage cart/wishlist that syncs to their account on login.
// /checkout is also NOT here — an unauthenticated visitor sees a guest
// details form there (Shopify-style) instead of being bounced to /auth.
const privateRoutes = ["/profile", "/orders", "/account"];

export function middleware(request) {
    const { pathname } = request.nextUrl;

    // Get the authentication cookie
    const isAuthenticated =
        request.cookies.has("accessToken") || request.cookies.has("user_session");

    // Check if the path is a private route
    const isPrivateRoute = privateRoutes.some((route) =>
        pathname.startsWith(route)
    );

    // If accessing a private route without authentication, redirect to login
    if (isPrivateRoute && !isAuthenticated) {
        return NextResponse.redirect(new URL("/auth", request.url));
    }

    // /auth is never redirected from here: a cookie can be there while the
    // session is no longer valid, and that customer must be able to sign in
    // again. The page itself moves on once the API confirms who they are.
    return NextResponse.next();
}

// Configure the paths that middleware should run on
export const config = {
    matcher: [
        /*
         * Match all request paths except for:
         * - _next/static (static files)
         * - _next/image (image optimization files)
         * - favicon.ico (favicon file)
         * - images/ (app's images)
         * - public/ (public files)
         * - api/ (API routes)
         */
        "/((?!_next/static|_next/image|favicon.ico|images|public|api).*)",
    ],
};
