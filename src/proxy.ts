import { NextResponse, type NextRequest } from "next/server";
import createIntlMiddleware from "next-intl/middleware";
import { createServerClient } from "@supabase/ssr";
import { routing } from "@/i18n/routing";

const intl = createIntlMiddleware(routing);

const LOCALE_RE = /^\/(mk|sq|en)(?=\/|$)/;

function stripLocale(pathname: string) {
  const m = pathname.match(LOCALE_RE);
  return { locale: m?.[1] ?? routing.defaultLocale, path: pathname.replace(LOCALE_RE, "") || "/" };
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isAdmin = pathname === "/admin" || pathname.startsWith("/admin/");
  const response = isAdmin ? NextResponse.next({ request }) : intl(request);

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return response;

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet) => {
        toSet.forEach(({ name, value }) => request.cookies.set(name, value));
        toSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  // Refreshes the session cookie when needed. Authorization is enforced again server-side in layouts and RLS.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  const { locale, path } = stripLocale(pathname);
  const isStudentApp = path === "/app" || path.startsWith("/app/");
  if ((isStudentApp || isAdmin) && !signedIn) {
    const prefix = isAdmin || locale === routing.defaultLocale ? "" : `/${locale}`;
    const login = new URL(`${prefix}/login`, request.url);
    login.searchParams.set("next", pathname);
    const redirect = NextResponse.redirect(login);
    response.cookies.getAll().forEach((c) => redirect.cookies.set(c));
    return redirect;
  }
  if (isStudentApp || isAdmin) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    response.headers.set("Cache-Control", "private, no-store");
  }
  return response;
}

export const config = {
  matcher: ["/((?!api|auth|_next|_vercel|apple-icon|icon|.*\\..*).*)"],
};
