import { createAdminClient } from "@/lib/supabase/admin";
import { CORS, SEM_CACHE, aleatorio, redirectUriValida } from "@/lib/oauth";

// Registro dinâmico de cliente (RFC 7591): a IA se cadastra sozinha ao adicionar o conector.
const H = { ...CORS, ...SEM_CACHE };
const erro = (error: string, descricao: string, status = 400) =>
  Response.json({ error, error_description: descricao }, { status, headers: H });

export async function POST(request: Request) {
  let body: Record<string, unknown>;
  try {
    const b: unknown = await request.json();
    if (!b || typeof b !== "object" || Array.isArray(b)) throw new Error();
    body = b as Record<string, unknown>;
  } catch {
    return erro("invalid_client_metadata", "Corpo precisa ser um objeto JSON");
  }

  const uris = body.redirect_uris;
  if (
    !Array.isArray(uris) ||
    uris.length < 1 ||
    uris.length > 5 ||
    !uris.every(redirectUriValida)
  ) {
    return erro("invalid_redirect_uri", "redirect_uris inválido (use https, até 5)");
  }
  const nome =
    typeof body.client_name === "string" && body.client_name.trim()
      ? body.client_name.trim().slice(0, 100)
      : "Cliente MCP";

  const admin = createAdminClient();

  // Teto global simples contra cadastros em massa.
  const desde = new Date(Date.now() - 3_600_000).toISOString();
  const { count, error: erroCount } = await admin
    .from("oauth_clients")
    .select("client_id", { count: "exact", head: true })
    .gte("created_at", desde);
  if (erroCount) return erro("server_error", "Serviço indisponível", 503);
  if ((count ?? 0) >= 200) {
    return erro("temporarily_unavailable", "Muitos cadastros agora. Tente mais tarde.", 429);
  }

  const client_id = "cdi_c_" + aleatorio(16);
  const { error } = await admin
    .from("oauth_clients")
    .insert({ client_id, client_name: nome, redirect_uris: uris });
  if (error) return erro("server_error", "Falha ao registrar o cliente", 500);

  return Response.json(
    {
      client_id,
      client_name: nome,
      redirect_uris: uris,
      grant_types: ["authorization_code"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
      client_id_issued_at: Math.floor(Date.now() / 1000),
    },
    { status: 201, headers: H },
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
