import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

function json(body: unknown, status: number) {
  return Response.json(body, { status });
}

export async function POST(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) return json({ erro: "Token ausente (Authorization: Bearer ...)" }, 401);

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return json({ erro: "Corpo precisa ser um objeto JSON" }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ erro: "Corpo precisa ser JSON válido" }, 400);
  }

  const nome = typeof body.nome_documento === "string" ? body.nome_documento.trim() : "";
  if (!nome || nome.length > 300) {
    return json({ erro: "nome_documento é obrigatório (até 300 caracteres)" }, 400);
  }

  let dataEnvio = new Date();
  if (body.data_envio != null && body.data_envio !== "") {
    const d = new Date(String(body.data_envio));
    if (Number.isNaN(d.getTime())) {
      return json({ erro: "data_envio inválida (use ISO 8601)" }, 400);
    }
    dataEnvio = d;
  }

  const demandado =
    typeof body.demandado_por === "string" ? body.demandado_por.trim().slice(0, 200) || null : null;

  let link: string | null = null;
  if (typeof body.link_drive === "string" && body.link_drive.trim()) {
    try {
      const u = new URL(body.link_drive.trim());
      if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
      link = u.toString().slice(0, 1000);
    } catch {
      return json({ erro: "link_drive deve ser uma URL http(s)" }, 400);
    }
  }

  const admin = createAdminClient();
  const hash = createHash("sha256").update(token).digest("hex");
  const { data: t, error: erroToken } = await admin
    .from("api_tokens")
    .select("id, user_id")
    .eq("token_hash", hash)
    .maybeSingle();
  if (erroToken) return json({ erro: "Serviço indisponível, tente de novo" }, 503);
  if (!t) return json({ erro: "Token inválido ou revogado" }, 401);

  const { data, error } = await admin
    .from("registros")
    .insert({
      user_id: t.user_id,
      nome_documento: nome,
      data_envio: dataEnvio.toISOString(),
      demandado_por: demandado,
      link_drive: link,
    })
    .select("id")
    .single();
  if (error) return json({ erro: "Falha ao salvar o registro" }, 500);

  await admin
    .from("api_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", t.id);

  return json({ ok: true, id: data.id }, 201);
}
