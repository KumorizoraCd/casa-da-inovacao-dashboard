import { baseUrl } from "@/lib/oauth";
import { naoPermitido, tratarMcp } from "@/lib/mcp";

// Login único (OAuth): a IA envia "Authorization: Bearer <token>".
// Sem token, respondemos 401 apontando onde fazer o login.
export async function POST(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  const desafio = `Bearer resource_metadata="${baseUrl(request)}/.well-known/oauth-protected-resource"`;
  return tratarMcp(request, token, desafio);
}

export const GET = naoPermitido;
