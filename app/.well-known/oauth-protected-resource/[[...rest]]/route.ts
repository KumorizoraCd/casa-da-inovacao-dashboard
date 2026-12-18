import { CORS, baseUrl, metadadosRecurso } from "@/lib/oauth";

export async function GET(request: Request) {
  return Response.json(metadadosRecurso(baseUrl(request)), { headers: CORS });
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}
