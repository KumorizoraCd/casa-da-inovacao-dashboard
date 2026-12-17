import { createClient } from "@/lib/supabase/server";
import { formatarData, type Registro } from "@/lib/format";

export default async function Historico() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("registros")
    .select("id, nome_documento, data_envio, demandado_por, link_drive, profiles(nome)")
    .order("data_envio", { ascending: false })
    .limit(500)
    .returns<Registro[]>();
  const registros = data ?? [];

  return (
    <section>
      <h1 className="text-2xl font-semibold text-cdi-blue-dark">Histórico</h1>
      <p className="mb-6 text-sm text-slate-500">
        Todo envio ao Drive registrado pelas IAs. Novos envios aparecem aqui e
        como aviso na tela.
      </p>
      <div className="overflow-x-auto rounded-xl bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead className="bg-cdi-blue text-white">
            <tr>
              <th className="px-4 py-3 font-medium">Data</th>
              <th className="px-4 py-3 font-medium">Documento</th>
              <th className="px-4 py-3 font-medium">Demandado por</th>
              <th className="px-4 py-3 font-medium">Registrado por</th>
            </tr>
          </thead>
          <tbody>
            {registros.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                  Nenhum registro ainda.
                </td>
              </tr>
            )}
            {registros.map((r) => (
              <tr key={r.id} className="border-t border-slate-100 hover:bg-cdi-yellow/10">
                <td className="whitespace-nowrap px-4 py-3">
                  {formatarData(r.data_envio)}
                </td>
                <td className="px-4 py-3 font-medium break-words">
                  {r.link_drive ? (
                    <a
                      href={r.link_drive}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-cdi-blue hover:underline"
                    >
                      {r.nome_documento}
                    </a>
                  ) : (
                    r.nome_documento
                  )}
                </td>
                <td className="px-4 py-3">{r.demandado_por ?? "—"}</td>
                <td className="px-4 py-3">{r.profiles?.nome ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
