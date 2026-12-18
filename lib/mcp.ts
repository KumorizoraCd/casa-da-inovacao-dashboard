import { registrarComToken, tokenValido } from "@/lib/registros";

// Servidor MCP (Streamable HTTP, sem estado). Usado por:
//  - /api/mcp           -> token no cabeçalho Authorization (login único via OAuth)
//  - /api/mcp/[token]   -> token no caminho da URL (link manual)

const VERSOES = ["2025-06-18", "2025-03-26", "2024-11-05"];
const MAX_CORPO = 32_000; // caracteres
const MAX_LOTE = 10;

const FERRAMENTA = {
  name: "registrar_envio_drive",
  description:
    "Registra no painel da Casa da Inovação que um documento foi enviado ao Google Drive. " +
    "Chame SEMPRE logo depois de enviar um arquivo ao Drive. Informe o nome do arquivo. " +
    "Informe demandado_por somente se o usuário disser quem pediu o documento.",
  inputSchema: {
    type: "object",
    properties: {
      nome_documento: { type: "string", description: "Nome do arquivo enviado ao Drive" },
      demandado_por: { type: "string", description: "Quem pediu o documento (opcional)" },
      data_envio: {
        type: "string",
        description: "Data/hora do envio em ISO 8601 (opcional; padrão: agora)",
      },
      link_drive: { type: "string", description: "Link do arquivo no Drive (opcional)" },
    },
    required: ["nome_documento"],
  },
};

type Rpc = {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
};

const resposta = (id: Rpc["id"], result: unknown) => ({ jsonrpc: "2.0", id, result });
const erroRpc = (id: Rpc["id"], code: number, message: string) => ({
  jsonrpc: "2.0",
  id,
  error: { code, message },
});

async function tratar(msg: Rpc, token: string, somenteManual: boolean) {
  const id = msg.id ?? null;
  switch (msg.method) {
    case "initialize": {
      const pedida = String(msg.params?.protocolVersion ?? "");
      return resposta(id, {
        protocolVersion: VERSOES.includes(pedida) ? pedida : VERSOES[0],
        capabilities: { tools: {} },
        serverInfo: { name: "casa-da-inovacao", version: "1.0.0" },
        instructions:
          "Depois de enviar qualquer documento ao Google Drive, chame registrar_envio_drive.",
      });
    }
    case "ping":
      return resposta(id, {});
    case "tools/list":
      return resposta(id, { tools: [FERRAMENTA] });
    case "tools/call": {
      if (msg.params?.name !== FERRAMENTA.name) {
        return erroRpc(id, -32602, "Ferramenta desconhecida");
      }
      const r = await registrarComToken(token, msg.params.arguments, somenteManual);
      if (!r.ok) {
        return resposta(id, {
          isError: true,
          content: [{ type: "text", text: `Não registrado: ${r.erro}` }],
        });
      }
      return resposta(id, {
        content: [{ type: "text", text: `Registrado no painel: ${r.nome_documento}` }],
      });
    }
    default:
      return erroRpc(id, -32601, "Método não suportado");
  }
}

export async function tratarMcp(
  request: Request,
  token: string,
  desafio?: string, // valor do WWW-Authenticate quando o token faltar/for inválido
  somenteManual = false, // true no link com token na URL: não aceita tokens do login único
) {
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  const negar = (status: number, msg: string, comDesafio = false) => {
    const h = { ...headers };
    if (comDesafio && desafio) h["WWW-Authenticate"] = desafio;
    return Response.json(erroRpc(null, -32001, msg), { status, headers: h });
  };

  // Clientes MCP de servidor não enviam Origin. Se vier de um navegador, só o próprio site.
  const origem = request.headers.get("origin");
  if (origem) {
    let hostOrigem = "invalida";
    try {
      hostOrigem = new URL(origem).host;
    } catch {}
    if (hostOrigem !== request.headers.get("host")) return negar(403, "Origem não permitida");
  }

  const valido = await tokenValido(token, somenteManual);
  if (valido === "indisponivel") return negar(503, "Serviço indisponível");
  if (!valido) return negar(401, "Autorização inválida ou revogada", true);

  let corpo: unknown;
  try {
    const texto = await request.text();
    if (texto.length > MAX_CORPO) {
      return Response.json(erroRpc(null, -32600, "Corpo grande demais"), { status: 413, headers });
    }
    corpo = JSON.parse(texto);
  } catch {
    return Response.json(erroRpc(null, -32700, "JSON inválido"), { status: 400, headers });
  }

  const lote = Array.isArray(corpo);
  if (lote && ((corpo as unknown[]).length === 0 || (corpo as unknown[]).length > MAX_LOTE)) {
    return Response.json(erroRpc(null, -32600, "Lote inválido"), { status: 400, headers });
  }
  const mensagens = (lote ? corpo : [corpo]) as Rpc[];
  const saidas: unknown[] = [];
  for (const m of mensagens) {
    if (
      !m ||
      typeof m !== "object" ||
      m.jsonrpc !== "2.0" ||
      typeof m.method !== "string" ||
      (m.id !== undefined && typeof m.id !== "string" && typeof m.id !== "number")
    ) {
      saidas.push(erroRpc(null, -32600, "Requisição inválida"));
      continue;
    }
    if (m.id === undefined) continue; // notificação (ex.: notifications/initialized)
    try {
      saidas.push(await tratar(m, token, somenteManual));
    } catch {
      saidas.push(erroRpc(m.id, -32603, "Erro interno"));
    }
  }

  if (saidas.length === 0) return new Response(null, { status: 202, headers });
  return Response.json(lote ? saidas : saidas[0], { headers });
}

// Este servidor não abre fluxo SSE: só responde a POST.
export function naoPermitido() {
  return new Response("Use POST (MCP Streamable HTTP).", {
    status: 405,
    headers: { Allow: "POST" },
  });
}
