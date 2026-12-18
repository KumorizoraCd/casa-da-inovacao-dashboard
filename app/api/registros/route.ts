import { registrarComToken } from "@/lib/registros";

export async function POST(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7).trim() : "";
  if (!token) {
    return Response.json(
      { erro: "Token ausente (Authorization: Bearer ...)" },
      { status: 401 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ erro: "Corpo precisa ser JSON válido" }, { status: 400 });
  }

  const r = await registrarComToken(token, body);
  if (!r.ok) return Response.json({ erro: r.erro }, { status: r.status });
  return Response.json({ ok: true, id: r.id }, { status: 201 });
}
