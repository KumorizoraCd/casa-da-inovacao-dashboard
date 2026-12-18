import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { destinoSeguro } from "@/lib/seguro";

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
  if (!user && !path.startsWith("/login")) {
    // Guarda o destino para voltar depois do login (ex.: /oauth/authorize?...).
    const volta = path === "/" ? "" : `?next=${encodeURIComponent(path + request.nextUrl.search)}`;
    return redirecionar(`/login${volta}`);
  }
  if (user && path === "/login") {
    return redirecionar(destinoSeguro(request.nextUrl.searchParams.get("next")));
  }
  return response;
}

export const config = {
  // /api/registros usa token próprio (Bearer), não sessão de navegador.
  matcher: [
    "/((?!api/registros|api/mcp|api/oauth|\\.well-known|_next/static|_next/image|favicon.ico|logo.png).*)",
  ],
};
