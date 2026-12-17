"use server";

import { createHash, randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export type EstadoToken = { token?: string; erro?: string };

export async function gerarToken(
  _anterior: EstadoToken,
  formData: FormData,
): Promise<EstadoToken> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { erro: "Sessão expirada. Entre novamente." };

  const rotulo = String(formData.get("rotulo") ?? "").trim().slice(0, 80) || null;
  const token = "cdi_" + randomBytes(24).toString("hex");
  const token_hash = createHash("sha256").update(token).digest("hex");

  try {
    const { error } = await createAdminClient()
      .from("api_tokens")
      .insert({ user_id: user.id, token_hash, rotulo });
    if (error) return { erro: "Não foi possível gerar o token." };
  } catch {
    return { erro: "Servidor sem a chave SUPABASE_SERVICE_ROLE_KEY." };
  }
  revalidatePath("/conta");
  return { token };
}

export async function revogarToken(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // RLS limita aos tokens do próprio usuário; select() confirma a exclusão.
  const { data, error } = await supabase
    .from("api_tokens")
    .delete()
    .eq("id", id)
    .select("id");
  if (error || !data?.length) {
    throw new Error("Não foi possível revogar o token. Tente novamente.");
  }
  revalidatePath("/conta");
}
