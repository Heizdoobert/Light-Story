import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import { ROUTES } from "@/lib/constants/routes";
import { getConfiguredGatewayOrigin } from "@/lib/utils/gateway-url";

const ADMIN_ROLES = ["superadmin", "admin", "employee"];

function addSecurityHeaders(res: NextResponse, isDev: boolean): NextResponse {
  const r2Domain = process.env.R2_CLOUDFLARE_STORAGE_DOMAIN || "*.r2.cloudflarestorage.com";
  const workerDomain = getConfiguredGatewayOrigin() ?? "";
  
  const csp = `
    default-src 'self';
    script-src 'self' 'unsafe-inline' ${isDev ? "'unsafe-eval'" : ""} https://va.vercel.com https://pagead2.googlesyndication.com https://*.googlesyndication.com https://shope.ee https://affiliate.shopee.vn;
    style-src 'self' 'unsafe-inline';
    img-src 'self' data: blob: https://*.r2.dev https://${r2Domain} https://placehold.co https://*.googlesyndication.com https://shope.ee https://affiliate.shopee.vn ${workerDomain};
    connect-src 'self' https://*.supabase.co wss://*.supabase.co https://va.vercel.com https://pagead2.googlesyndication.com https://*.adtrafficquality.google ${workerDomain} ${isDev ? "http://localhost:* http://127.0.0.1:* http://host.docker.internal:* ws: wss:" : ""};
    font-src 'self' data:;
    object-src 'none';
    worker-src 'self' blob:;
    base-uri 'self';
    form-action 'self';
    frame-src https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.googlesyndication.com https://www.google.com;
    frame-ancestors 'none';
    ${isDev ? "" : "upgrade-insecure-requests;"}
  `.replace(/\s{2,}/g, " ").trim();

  res.headers.set("Content-Security-Policy", csp);
  res.headers.set("Cross-Origin-Resource-Policy", "same-origin");
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), browsing-topics=(), payment=(), usb=(), display-capture=()");
  
  return res;
}

function createRedirectWithCookies(
  url: URL,
  sourceResponse: NextResponse,
  isDev: boolean
): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  // Transfer any refreshed auth cookies to the redirect response
  sourceResponse.cookies.getAll().forEach((cookie) => {
    redirectResponse.cookies.set(cookie.name, cookie.value, cookie);
  });
  return addSecurityHeaders(redirectResponse, isDev);
}

async function handleRequest(request: NextRequest): Promise<NextResponse> {
  const isDev = process.env.NODE_ENV === "development";
  const pathname = request.nextUrl.pathname;

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY;

  const isAdminPath = pathname.startsWith(ROUTES.ADMIN.ROOT);
  const isUserPath = pathname.startsWith(ROUTES.USER.ROOT);

  if (!supabaseUrl || !supabaseKey) {
    // Without auth config no session can be verified, so private areas fail closed.
    if (isAdminPath) {
      return addSecurityHeaders(
        NextResponse.redirect(new URL(ROUTES.ERROR.UNAUTHORIZED, request.url)),
        isDev
      );
    }
    if (isUserPath) {
      return addSecurityHeaders(NextResponse.redirect(new URL(ROUTES.LOGIN, request.url)), isDev);
    }
    return addSecurityHeaders(response, isDev);
  }

  const supabase = createServerClient(supabaseUrl, supabaseKey, {
    cookieOptions: {
      path: "/",
      sameSite: "lax",
      secure: !isDev,
    },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({
          request,
        });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  // Always verify/refresh session across all routes (standard Supabase SSR pattern)
  const { data: { user }, error } = await supabase.auth.getUser();

  // If user is already logged in and visits login/register, redirect to appropriate dashboard
  if (user && (pathname === ROUTES.LOGIN || pathname === ROUTES.REGISTER)) {
    const role = (
      user.app_metadata?.role ?? ""
    ).toString().trim().toLowerCase();

    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = ADMIN_ROLES.includes(role)
      ? ROUTES.ADMIN.DASHBOARD
      : ROUTES.USER.DASHBOARD;
    return createRedirectWithCookies(redirectUrl, response, isDev);
  }

  // Admin route protection
  if (isAdminPath) {
    if (error || !user) {
      const url = request.nextUrl.clone();
      url.pathname = ROUTES.ERROR.UNAUTHORIZED;
      return createRedirectWithCookies(url, response, isDev);
    }

    let role = (
      user.app_metadata?.role ?? ""
    ).toString().trim().toLowerCase();

    // Fallback: DB check
    if (!ADMIN_ROLES.includes(role)) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (profile?.role) {
        role = profile.role.toString().trim().toLowerCase();
      }
    }

    if (!ADMIN_ROLES.includes(role)) {
      const url = request.nextUrl.clone();
      url.pathname = ROUTES.ERROR.FORBIDDEN;
      return createRedirectWithCookies(url, response, isDev);
    }

    // Granular: analytics and settings are superadmin only
    if (pathname.startsWith("/admin/analytics") && role !== "superadmin") {
      const url = request.nextUrl.clone();
      url.pathname = ROUTES.ERROR.FORBIDDEN;
      return createRedirectWithCookies(url, response, isDev);
    }
    if (pathname.startsWith("/admin/settings") && role !== "superadmin") {
      const url = request.nextUrl.clone();
      url.pathname = ROUTES.ERROR.FORBIDDEN;
      return createRedirectWithCookies(url, response, isDev);
    }
  }

  // User route protection
  if (isUserPath) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = ROUTES.LOGIN;
      return createRedirectWithCookies(url, response, isDev);
    }
  }

  return addSecurityHeaders(response, isDev);
}

// Private areas must never be indexed even when linked externally; robots.txt disallow alone does not prevent indexing.
const NOINDEX_PATH = /^\/(admin|user|profile|auth|handle-exception)(\/|$)/;

export async function middleware(request: NextRequest) {
  let response: NextResponse;
  try {
    response = await handleRequest(request);
  } catch (error) {
    console.error('middleware failed', error instanceof Error ? error.message : String(error));
    const pathname = request.nextUrl.pathname;
    const fallback = pathname.startsWith(ROUTES.ADMIN.ROOT)
      ? NextResponse.redirect(new URL(ROUTES.ERROR.UNAUTHORIZED, request.url))
      : pathname.startsWith(ROUTES.USER.ROOT)
        ? NextResponse.redirect(new URL(ROUTES.LOGIN, request.url))
        : NextResponse.next();
    response = addSecurityHeaders(fallback, process.env.NODE_ENV === "development");
  }
  if (NOINDEX_PATH.test(request.nextUrl.pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
