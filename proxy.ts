import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll(list) {
          list.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          list.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Redirecionamentos precisam levar os cookies de sessão renovados.
  const redirecionar = (destino: string) => {
    const r = NextResponse.redirect(new URL(destino, request.url));
    response.cookies.getAll().forEach((c) => r.cookies.set(c));
    return r;
  };

  const path = request.nextUrl.pathname;
  if (!user && !path.startsWith("/login")) return redirecionar("/login");
  if (user && path === "/login") return redirecionar("/relatorios");
  return response;
}

export const config = {
  // /api/registros usa token próprio (Bearer), não sessão de navegador.
  matcher: [
    "/((?!api/registros|api/mcp|_next/static|_next/image|favicon.ico|logo.png).*)",
  ],
};
