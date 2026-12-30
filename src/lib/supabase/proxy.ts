import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getCurrentAppAccess } from "@/lib/auth/app-access";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import type { Database } from "@/types/database";

const protectedPaths = [
  "/dashboard",
  "/clientes",
  "/relatorios",
  "/configuracoes",
  "/imprimir",
];

function isProtectedPath(pathname: string) {
  return protectedPaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

function redirectTo(request: NextRequest, pathname: string) {
  const url = request.nextUrl.clone();
  url.pathname = pathname;
  url.search = "";

  return NextResponse.redirect(url);
}

export async function updateSession(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/r/")) {
    return NextResponse.next({ request });
  }

  if (!isSupabaseConfigured()) {
    return isProtectedPath(pathname)
      ? redirectTo(request, "/login")
      : NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet, headersToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({ request });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });

          Object.entries(headersToSet).forEach(([key, value]) => {
            supabaseResponse.headers.set(key, value);
          });
        },
      },
    },
  );

  const { data } = await supabase.auth.getClaims();
  const userId =
    typeof data?.claims?.sub === "string" ? data.claims.sub : null;
  const isAuthenticated = Boolean(userId);
  let hasAppAccess = false;

  if (userId) {
    hasAppAccess = await getCurrentAppAccess(
      supabase,
      userId,
      data?.claims?.is_anonymous === true,
    );
  }

  if ((!isAuthenticated || !hasAppAccess) && isProtectedPath(pathname)) {
    return redirectTo(request, "/login");
  }

  if (isAuthenticated && hasAppAccess && pathname === "/login") {
    return redirectTo(request, "/dashboard");
  }

  return supabaseResponse;
}
