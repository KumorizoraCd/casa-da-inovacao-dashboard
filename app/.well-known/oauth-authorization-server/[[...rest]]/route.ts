import { CORS, baseUrl, metadadosServidor } from "@/lib/oauth";

export async function GET(request: Request) {
  return Response.json(metadadosServidor(baseUrl(request)), { headers: CORS });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
