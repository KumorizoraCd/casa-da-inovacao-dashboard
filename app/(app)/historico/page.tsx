import { createClient } from "@/lib/supabase/server";
import { type Registro } from "@/lib/format";
import HistoricoLive from "@/components/HistoricoLive";

export default async function Historico() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("registros")
    .select("id, nome_documento, data_envio, demandado_por, link_drive, profiles(nome)")
    .order("data_envio", { ascending: false })
    .limit(500)
    .returns<Registro[]>();

  return (
    <section>
      <h1 className="text-2xl font-semibold text-cdi-blue-dark">Histórico</h1>
      <p className="mb-6 text-sm text-slate-500">
        Envios ao Drive de toda a equipe, registrados pelas IAs. Os novos
        sobem de baixo em tempo real, e o mais recente fica sempre na base.
      </p>
      {error && (
        <p role="alert" className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
          Não foi possível carregar o histórico agora. Recarregue a página.
        </p>
      )}
      <HistoricoLive iniciais={data ?? []} />
    </section>
  );
}
