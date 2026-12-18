import { createHash } from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export type ResultadoRegistro =
  | { ok: true; id: string; nome_documento: string }
  | { ok: false; status: number; erro: string };

// Valida o corpo recebido (API HTTP ou ferramenta MCP) e devolve os valores prontos.
type Valores = {
  nome_documento: string;
  data_envio: string;
  demandado_por: string | null;
  link_drive: string | null;
};
type Validacao = { valores: Valores; erro?: undefined } | { erro: string; valores?: undefined };

function validar(body: unknown): Validacao {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { erro: "Corpo precisa ser um objeto JSON" } as const;
  }
  const b = body as Record<string, unknown>;

  const nome = typeof b.nome_documento === "string" ? b.nome_documento.trim() : "";
  if (!nome || nome.length > 300) {
    return { erro: "nome_documento é obrigatório (até 300 caracteres)" } as const;
  }

  let dataEnvio = new Date();
  if (b.data_envio != null && b.data_envio !== "") {
    if (typeof b.data_envio !== "string") {
      return { erro: "data_envio inválida (use ISO 8601)" } as const;
    }
    const d = new Date(b.data_envio);
    if (Number.isNaN(d.getTime())) {
      return { erro: "data_envio inválida (use ISO 8601)" } as const;
    }
    dataEnvio = d;
  }

  const demandado =
    typeof b.demandado_por === "string"
      ? b.demandado_por.trim().slice(0, 200) || null
      : null;

  let link: string | null = null;
  if (typeof b.link_drive === "string" && b.link_drive.trim()) {
    try {
      const u = new URL(b.link_drive.trim());
      if (u.protocol !== "https:" && u.protocol !== "http:") throw new Error();
      link = u.toString();
      if (link.length > 1000) {
        return { erro: "link_drive muito longo (máximo 1000 caracteres)" } as const;
      }
    } catch {
      return { erro: "link_drive deve ser uma URL http(s)" } as const;
    }
  }

  return {
    valores: {
      nome_documento: nome,
      data_envio: dataEnvio.toISOString(),
      demandado_por: demandado,
      link_drive: link,
    },
  } as const;
}

// somenteManual: usado pelo link com token no caminho da URL; tokens do login único (OAuth)
// só valem no cabeçalho Authorization, para não vazarem em logs de URL.
export async function registrarComToken(
  token: string,
  body: unknown,
  somenteManual = false,
): Promise<ResultadoRegistro> {
  if (!token) return { ok: false, status: 401, erro: "Token ausente" };

  const v = validar(body);
  if (!v.valores) return { ok: false, status: 400, erro: v.erro };

  const admin = createAdminClient();
  const hash = createHash("sha256").update(token).digest("hex");
  const { data: t, error: erroToken } = await admin
    .from("api_tokens")
    .select("id, user_id, origem")
    .eq("token_hash", hash)
    .maybeSingle();
  if (erroToken) {
    return { ok: false, status: 503, erro: "Serviço indisponível, tente de novo" };
  }
  if (!t || (somenteManual && t.origem !== "manual")) {
    return { ok: false, status: 401, erro: "Token inválido ou revogado" };
  }

  // Limite simples contra abuso: no máximo 60 registros por minuto por pessoa.
  const desde = new Date(Date.now() - 60_000).toISOString();
  const { count, error: erroCount } = await admin
    .from("registros")
    .select("id", { count: "exact", head: true })
    .eq("user_id", t.user_id)
    .gte("created_at", desde);
  if (erroCount) {
    return { ok: false, status: 503, erro: "Serviço indisponível, tente de novo" };
  }
  if ((count ?? 0) >= 60) {
    return { ok: false, status: 429, erro: "Muitos registros em pouco tempo. Aguarde 1 minuto." };
  }

  const { data, error } = await admin
    .from("registros")
    .insert({ user_id: t.user_id, ...v.valores })
    .select("id")
    .single();
  if (error) return { ok: false, status: 500, erro: "Falha ao salvar o registro" };

  await admin
    .from("api_tokens")
    .update({ last_used_at: new Date().toISOString() })
    .eq("id", t.id);

  return { ok: true, id: data.id, nome_documento: v.valores.nome_documento };
}

// Só confere se o token existe (usado pelo servidor MCP antes de responder).
export async function tokenValido(
  token: string,
  somenteManual = false,
): Promise<boolean | "indisponivel"> {
  if (!token) return false;
  const hash = createHash("sha256").update(token).digest("hex");
  const { data, error } = await createAdminClient()
    .from("api_tokens")
    .select("id, origem")
    .eq("token_hash", hash)
    .maybeSingle();
  if (error) return "indisponivel";
  if (!data) return false;
  return !somenteManual || data.origem === "manual";
}
