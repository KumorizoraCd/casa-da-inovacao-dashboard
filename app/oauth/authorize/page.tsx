import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validarPedido } from "@/lib/autorizacao";
import { autorizar, negar } from "./actions";

export default async function Autorizar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const bruto = await searchParams;
  const p: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(bruto)) p[k] = Array.isArray(v) ? v[0] : v;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(p)) if (v) q.set(k, v);
    redirect(`/login?next=${encodeURIComponent(`/oauth/authorize?${q}`)}`);
  }

  const r = await validarPedido(p);
  const { data: perfil } = await supabase
    .from("profiles")
    .select("nome")
    .eq("id", user.id)
    .single();

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-lg">
        <div className="h-2 bg-gradient-to-r from-cdi-blue via-cdi-yellow to-cdi-orange" />
        <div className="flex flex-col gap-4 p-8">
          <Image
            src="/logo.png"
            alt="Casa da Inovação"
            width={160}
            height={160}
            className="mx-auto h-28 w-auto"
          />
          {!r.ok ? (
            <>
              <h1 className="text-center text-lg font-semibold text-red-700">
                Pedido inválido
              </h1>
              <p className="text-center text-sm text-slate-600">{r.erro}</p>
            </>
          ) : (
            <>
              <h1 className="text-center text-xl font-semibold text-cdi-blue-dark">
                Conectar a IA à sua conta
              </h1>
              <p className="text-sm text-slate-700">
                <strong>{r.pedido.client_name}</strong> quer registrar, no painel
                da Casa da Inovação, os documentos que você enviar ao Drive,
                em nome de <strong>{perfil?.nome}</strong>.
              </p>
              <ul className="list-disc pl-5 text-sm text-slate-600">
                <li>Pode apenas adicionar registros de envio.</li>
                <li>Não lê seus relatórios nem acessa seu Drive.</li>
                <li>
                  Você pode revogar a qualquer momento na aba Conexão com a IA.
                </li>
              </ul>
              <p className="text-xs text-slate-400">
                Retorno para: {new URL(r.pedido.redirect_uri).host}
              </p>
              <form className="flex flex-col gap-3">
                <input type="hidden" name="response_type" value="code" />
                <input type="hidden" name="code_challenge_method" value="S256" />
                <input type="hidden" name="client_id" value={r.pedido.client_id} />
                <input type="hidden" name="redirect_uri" value={r.pedido.redirect_uri} />
                <input type="hidden" name="code_challenge" value={r.pedido.code_challenge} />
                <input type="hidden" name="state" value={r.pedido.state} />
                <button
                  formAction={autorizar}
                  className="rounded-lg bg-cdi-orange px-4 py-2.5 font-semibold text-white hover:brightness-95"
                >
                  Autorizar
                </button>
                <button
                  formAction={negar}
                  className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm hover:bg-slate-50"
                >
                  Cancelar
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </main>
  );
}
