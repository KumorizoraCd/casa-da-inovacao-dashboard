import { naoPermitido, tratarMcp } from "@/lib/mcp";

// Link manual: https://<site>/api/mcp/<token>
export async function POST(
  request: Request,
  ctx: { params: Promise<{ token: string }> },
) {
  const { token } = await ctx.params;
  return tratarMcp(request, token, undefined, true);
}

export const GET = naoPermitido;
