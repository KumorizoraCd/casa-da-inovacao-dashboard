import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { formatarData } from "@/lib/format";
import TokenForm from "@/components/TokenForm";
import { revogarToken } from "./actions";

export default async function Conta() {
  const supabase = await createClient();
  const { data: tokens } = await supabase
    .from("api_tokens")
    .select("id, rotulo, created_at, last_used_at")
    .order("created_at", { ascending: false });

  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  const url = `${proto}://${host}/api/registros`;

  const instrucao = `Sempre que você enviar um documento ao Google Drive, registre o envio no painel da Casa da Inovação fazendo uma requisição HTTP POST:

URL: ${url}
Cabeçalhos:
  Authorization: Bearer SEU_TOKEN
  Content-Type: application/json
Corpo (JSON):
  {
    "nome_documento": "<nome do arquivo enviado>",
    "data_envio": "<data/hora ISO 8601; se omitir, usa o momento atual>",
    "demandado_por": "<quem pediu o relatório; só se a pessoa informar>",
    "link_drive": "<link do arquivo no Drive; opcional>"
  }
Só "nome_documento" é obrigatório.`;

  return (
    <section className="flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold text-cdi-blue-dark">
          Conexão com a IA
        </h1>
        <p className="text-sm text-slate-500">
          Gere um token e cole a instrução abaixo no Claude/ChatGPT que envia
          seus relatórios ao Drive. Cada token registra em seu nome.
        </p>
      </div>

      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-3 font-semibold">1. Seus tokens</h2>
        <TokenForm />
        <ul className="mt-5 divide-y divide-slate-100 text-sm">
          {(tokens ?? []).map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-3 py-2">
              <span>
                <span className="font-medium">{t.rotulo ?? "Sem nome"}</span>
                <span className="ml-2 text-slate-400">
                  criado em {formatarData(t.created_at)}
                  {t.last_used_at && ` · usado em ${formatarData(t.last_used_at)}`}
                </span>
              </span>
              <form action={revogarToken}>
                <input type="hidden" name="id" value={t.id} />
                <button className="text-red-600 hover:underline">Revogar</button>
              </form>
            </li>
          ))}
          {(tokens ?? []).length === 0 && (
            <li className="py-2 text-slate-400">Nenhum token ainda.</li>
          )}
        </ul>
      </div>

      <div className="rounded-xl bg-white p-6 shadow-sm">
        <h2 className="mb-1 font-semibold">2. Conectar na IA (recomendado)</h2>
        <p className="mb-4 text-sm text-slate-600">
          Na sua IA, adicione um <strong>conector personalizado (MCP)</strong>{" "}
          e cole o <strong>link do conector</strong> gerado acima, sem login
          extra. A IA passa a ter a ferramenta{" "}
          <code>registrar_envio_drive</code> e registra sozinha sempre que
          enviar algo ao Drive. Trate o link como uma senha: quem o tiver
          registra em seu nome. Se vazar, revogue o token.
        </p>
        <h2 className="mb-3 font-semibold">Método manual (alternativo)</h2>
        <pre className="overflow-x-auto whitespace-pre-wrap rounded-lg bg-slate-50 p-4 text-sm">
          {instrucao}
        </pre>
      </div>
    </section>
  );
}
