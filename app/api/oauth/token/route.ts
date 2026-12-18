import { createAdminClient } from "@/lib/supabase/admin";
import { CORS, SEM_CACHE, aleatorio, sha256Base64Url, sha256Hex } from "@/lib/oauth";

const H = { ...CORS, ...SEM_CACHE };
const erro = (error: string, descricao: string, status = 400) =>
  Response.json({ error, error_description: descricao }, { status, headers: H });

async function lerCampos(request: Request): Promise<Record<string, string>> {
  const tipo = request.headers.get("content-type") ?? "";
  const texto = await request.text();
  if (texto.length > 8000) return {};
  const saida: Record<string, string> = {};
  if (tipo.includes("application/json")) {
    const j: unknown = JSON.parse(texto);
    if (j && typeof j === "object") {
      for (const [k, v] of Object.entries(j)) if (typeof v === "string") saida[k] = v;
    }
  } else {
    new URLSearchParams(texto).forEach((v, k) => (saida[k] = v));
  }
  return saida;
}

export async function POST(request: Request) {
  let c: Record<string, string>;
  try {
    c = await lerCampos(request);
  } catch {
    return erro("invalid_request", "Corpo ilegível");
  }

  if (c.grant_type !== "authorization_code") {
    return erro("unsupported_grant_type", "Só authorization_code é suportado");
  }
  if (!c.code || !c.client_id || !c.redirect_uri || !c.code_verifier) {
    return erro("invalid_request", "Faltam code, client_id, redirect_uri ou code_verifier");
  }
  if (c.code_verifier.length < 43 || c.code_verifier.length > 128) {
    return erro("invalid_grant", "code_verifier inválido");
  }

  const admin = createAdminClient();

  // O código vale uma vez só: removemos já na leitura (mesmo que a verificação falhe).
  const { data: codigo, error: erroCodigo } = await admin
    .from("oauth_codes")
    .delete()
    .eq("code_hash", sha256Hex(c.code))
    .select("client_id, user_id, redirect_uri, code_challenge, expires_at")
    .maybeSingle();
  if (erroCodigo) return erro("server_error", "Serviço indisponível", 503);

  if (
    !codigo ||
    codigo.client_id !== c.client_id ||
    codigo.redirect_uri !== c.redirect_uri ||
    new Date(codigo.expires_at).getTime() < Date.now() ||
    sha256Base64Url(c.code_verifier) !== codigo.code_challenge
  ) {
    return erro("invalid_grant", "Código inválido, expirado ou já usado");
  }

  const { data: cliente } = await admin
    .from("oauth_clients")
    .select("client_name")
    .eq("client_id", codigo.client_id)
    .maybeSingle();

  // O token de acesso é um token comum da pessoa (aparece na aba Conexão e pode ser revogado).
  const access_token = "cdi_" + aleatorio(24);
  const { error } = await admin.from("api_tokens").insert({
    user_id: codigo.user_id,
    token_hash: sha256Hex(access_token),
    rotulo: `Conector: ${cliente?.client_name ?? "IA"}`.slice(0, 80),
    origem: "oauth",
  });
  if (error) return erro("server_error", "Falha ao emitir o token", 500);

  return Response.json(
    { access_token, token_type: "Bearer", scope: "registrar" },
    { headers: H },
  );
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
