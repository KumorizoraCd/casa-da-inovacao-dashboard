import { createAdminClient } from "@/lib/supabase/admin";

export type Pedido = {
  client_id: string;
  client_name: string;
  redirect_uri: string;
  code_challenge: string;
  state: string;
};

export type ResultadoPedido = { ok: true; pedido: Pedido } | { ok: false; erro: string };

// Valida o pedido de autorização OAuth (usado pela tela e pelas ações). Nunca confia só no que a tela exibiu.
export async function validarPedido(
  p: Record<string, string | undefined>,
): Promise<ResultadoPedido> {
  if (p.response_type !== "code") return { ok: false, erro: "response_type deve ser code" };
  if (p.code_challenge_method !== "S256") {
    return { ok: false, erro: "Só PKCE com S256 é aceito" };
  }
  const desafio = p.code_challenge ?? "";
  if (!/^[A-Za-z0-9_-]{43,128}$/.test(desafio)) {
    return { ok: false, erro: "code_challenge inválido" };
  }
  if (!p.client_id || !p.redirect_uri) return { ok: false, erro: "Faltam client_id ou redirect_uri" };
  if ((p.state ?? "").length > 2000) return { ok: false, erro: "state grande demais" };

  const { data: cliente } = await createAdminClient()
    .from("oauth_clients")
    .select("client_id, client_name, redirect_uris")
    .eq("client_id", p.client_id)
    .maybeSingle();
  if (!cliente) return { ok: false, erro: "Aplicativo desconhecido" };
  if (!cliente.redirect_uris.includes(p.redirect_uri)) {
    return { ok: false, erro: "redirect_uri não cadastrado para este aplicativo" };
  }

  return {
    ok: true,
    pedido: {
      client_id: cliente.client_id,
      client_name: cliente.client_name,
      redirect_uri: p.redirect_uri,
      code_challenge: desafio,
      state: p.state ?? "",
    },
  };
}
