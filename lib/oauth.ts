import { createHash, randomBytes } from "node:crypto";

export const sha256Hex = (s: string) =>
  createHash("sha256").update(s).digest("hex");

export const sha256Base64Url = (s: string) =>
  createHash("sha256").update(s).digest("base64url");

export const aleatorio = (bytes = 32) => randomBytes(bytes).toString("hex");

// Endereço público do site, a partir da requisição (Vercel envia host e proto).
// Não confia cegamente em cabeçalhos: usa SITE_URL se existir; senão só aceita hosts conhecidos.
const PADRAO = "https://casa-da-inovacao-dashboard.vercel.app";
const HOST_OK = /^(casa-da-inovacao-dashboard(-[a-z0-9-]+)?\.vercel\.app|localhost(:\d+)?)$/;

export function baseUrl(request: Request) {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = request.headers;
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").toLowerCase();
  if (!HOST_OK.test(host)) return PADRAO;
  return `${host.startsWith("localhost") ? "http" : "https"}://${host}`;
}

export const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, MCP-Protocol-Version",
};

export const SEM_CACHE = { "Cache-Control": "no-store", Pragma: "no-cache" };

export function metadadosRecurso(base: string) {
  return {
    resource: `${base}/api/mcp`,
    authorization_servers: [base],
    bearer_methods_supported: ["header"],
    resource_name: "Casa da Inovação - registro de envios ao Drive",
  };
}

export function metadadosServidor(base: string) {
  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/api/oauth/token`,
    registration_endpoint: `${base}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["registrar"],
  };
}

// Aceita https, ou http só para localhost (clientes de desenvolvimento).
export function redirectUriValida(uri: unknown): uri is string {
  if (typeof uri !== "string" || uri.length > 500) return false;
  try {
    const u = new URL(uri);
    if (u.hash) return false;
    if (u.protocol === "https:") return true;
    return (
      u.protocol === "http:" &&
      (u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname === "[::1]")
    );
  } catch {
    return false;
  }
}
