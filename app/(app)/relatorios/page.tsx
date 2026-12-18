import { createClient } from "@/lib/supabase/server";
import { formatarData, type Registro } from "@/lib/format";

export default async function Relatorios({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // O Histórico mostra o envio de todos; aqui só os da própria pessoa.
  let query = supabase
    .from("registros")
    .select("id, nome_documento, data_envio, demandado_por, link_drive, profiles(nome)")
    .eq("user_id", user?.id ?? "")
    .order("data_envio", { ascending: false })
    .limit(200);
  if (q?.trim()) {
    const termo = q.trim().replace(/[%,()]/g, " ");
    query = query.ilike("nome_documento", `%${termo}%`);
  }
  const { data } = await query.returns<Registro[]>();
  const registros = data ?? [];

  return (
    <section>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-cdi-blue-dark">
            Meus relatórios
          </h1>
          <p className="text-sm text-slate-500">
            {registros.length} relatório(s) enviado(s) ao Drive
          </p>
        </div>
        <form className="flex gap-2">
          <input
            name="q"
            defaultValue={q}
            placeholder="Buscar pelo nome do documento"
            className="w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-cdi-blue"
          />
          <button className="rounded-lg bg-cdi-blue px-4 py-2 text-sm font-medium text-white hover:bg-cdi-blue-dark">
            Buscar
          </button>
        </form>
      </div>

      {registros.length === 0 ? (
        <p className="rounded-xl bg-white p-10 text-center text-slate-500 shadow-sm">
          Nenhum relatório por aqui ainda. Quando a IA registrar um envio ao
          Drive, ele aparece aqui.
        </p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {registros.map((r) => (
            <li
              key={r.id}
              className="flex flex-col gap-2 rounded-xl border-t-4 border-cdi-yellow bg-white p-5 shadow-sm"
            >
              <h2 className="font-semibold break-words">{r.nome_documento}</h2>
              <p className="text-sm text-slate-500">
                {formatarData(r.data_envio)}
              </p>
              {r.demandado_por && (
                <p className="text-sm">
                  <span className="text-slate-500">Demandado por </span>
                  {r.demandado_por}
                </p>
              )}
              {r.profiles?.nome && (
                <p className="text-xs text-slate-400">por {r.profiles.nome}</p>
              )}
              {r.link_drive && (
                <a
                  href={r.link_drive}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-auto pt-2 text-sm font-medium text-cdi-orange hover:underline"
                >
                  Abrir no Drive →
                </a>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
