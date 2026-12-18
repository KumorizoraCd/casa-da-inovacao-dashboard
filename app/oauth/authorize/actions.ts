"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { aleatorio, sha256Hex } from "@/lib/oauth";
import { validarPedido } from "@/lib/autorizacao";

function campos(formData: FormData) {
  const o: Record<string, string> = {};
  formData.forEach((v, k) => {
    if (typeof v === "string") o[k] = v;
  });
  return o;
}

function voltar(redirectUri: string, params: Record<string, string>): never {
  const u = new URL(redirectUri);
  for (const [k, v] of Object.entries(params)) if (v) u.searchParams.set(k, v);
  redirect(u.toString());
}

export async function autorizar(formData: FormData) {
  const r = await validarPedido(campos(formData));
  if (!r.ok) throw new Error(r.erro);
  const { pedido } = r;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const code = aleatorio(32);
  const { error } = await createAdminClient()
    .from("oauth_codes")
    .insert({
      code_hash: sha256Hex(code),
      client_id: pedido.client_id,
      user_id: user.id,
      redirect_uri: pedido.redirect_uri,
      code_challenge: pedido.code_challenge,
      expires_at: new Date(Date.now() + 10 * 60_000).toISOString(),
    });
  if (error) throw new Error("Não foi possível autorizar agora. Tente de novo.");

  voltar(pedido.redirect_uri, { code, state: pedido.state });
}

export async function negar(formData: FormData) {
  const r = await validarPedido(campos(formData));
  if (!r.ok) throw new Error(r.erro);
  voltar(r.pedido.redirect_uri, { error: "access_denied", state: r.pedido.state });
}
