"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { formatarData, type Registro } from "@/lib/format";

const SELECT =
  "id, nome_documento, data_envio, demandado_por, link_drive, profiles(nome)";
const LIMITE = 500;

// Une listas por id, ordena por data (desempate pelo id) e mantém os LIMITE mais recentes.
function mesclar(...listas: Registro[][]): Registro[] {
  const mapa = new Map<string, Registro>();
  for (const lista of listas) for (const r of lista) mapa.set(r.id, r);
  return [...mapa.values()]
    .sort(
      (a, b) =>
        a.data_envio.localeCompare(b.data_envio) || a.id.localeCompare(b.id),
    )
    .slice(-LIMITE);
}

function movimentoReduzido() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Tabela em tempo real: o mais antigo em cima, o mais novo na base.
// Cada envio novo sobe de baixo até encostar no fim da tabela.
export default function HistoricoLive({ iniciais }: { iniciais: Registro[] }) {
  const [recebidos, setRecebidos] = useState<Registro[]>([]);
  const registros = useMemo(
    () => mesclar(iniciais, recebidos),
    [iniciais, recebidos],
  );
  const [novos, setNovos] = useState<Set<string>>(new Set());
  const [aoVivo, setAoVivo] = useState(false);
  const [erro, setErro] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const conhecidos = useRef<Set<string>>(new Set());
  const timers = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());
  const frame = useRef<number | null>(null);

  const rolarParaBase = useCallback((suave: boolean) => {
    const el = caixa.current;
    if (!el) return;
    el.scrollTo({
      top: el.scrollHeight,
      behavior: suave && !movimentoReduzido() ? "smooth" : "auto",
    });
  }, []);

  // Ids já exibidos (inclui o que vem do servidor após router.refresh): não animam.
  useEffect(() => {
    registros.forEach((r) => conhecidos.current.add(r.id));
  }, [registros]);

  useEffect(() => {
    rolarParaBase(false);
  }, [rolarParaBase]);

  useEffect(() => {
    const supabase = createClient();
    let ativo = true;

    function acrescentar(recebidos: Registro[]) {
      if (!ativo || recebidos.length === 0) return;
      const el = caixa.current;
      const pertoDaBase =
        !el || el.scrollHeight - el.scrollTop - el.clientHeight < 160;
      const ineditos = recebidos.filter((r) => !conhecidos.current.has(r.id));
      recebidos.forEach((r) => conhecidos.current.add(r.id));

      setRecebidos((atual) => mesclar(atual, recebidos));
      if (ineditos.length > 0) {
        setNovos((s) => new Set([...s, ...ineditos.map((r) => r.id)]));
        const t = setTimeout(() => {
          timers.current.delete(t);
          setNovos((s) => {
            const n = new Set(s);
            ineditos.forEach((r) => n.delete(r.id));
            return n;
          });
        }, 2500);
        timers.current.add(t);
        if (pertoDaBase) {
          if (frame.current) cancelAnimationFrame(frame.current);
          frame.current = requestAnimationFrame(() => rolarParaBase(true));
        }
      }
    }

    // Busca os mais recentes: cobre o intervalo antes de conectar e reconexões.
    async function reconciliar() {
      const { data, error } = await supabase
        .from("registros")
        .select(SELECT)
        .order("data_envio", { ascending: false })
        .limit(LIMITE)
        .returns<Registro[]>();
      if (!ativo) return;
      if (error || !data) {
        setErro(true);
        return;
      }
      setErro(false);
      acrescentar(data);
    }

    const canal = supabase
      .channel("historico-ao-vivo")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "registros" },
        async (payload) => {
          const id = (payload.new as { id: string }).id;
          const { data, error } = await supabase
            .from("registros")
            .select(SELECT)
            .eq("id", id)
            .returns<Registro[]>()
            .single();
          if (error || !data) {
            await reconciliar(); // falha pontual: recupera pela lista
            return;
          }
          acrescentar([data]);
        },
      )
      .subscribe((status) => {
        if (!ativo) return;
        setAoVivo(status === "SUBSCRIBED");
        if (status === "SUBSCRIBED") void reconciliar();
      });

    const pendentes = timers.current;
    return () => {
      ativo = false;
      pendentes.forEach(clearTimeout);
      pendentes.clear();
      if (frame.current) cancelAnimationFrame(frame.current);
      supabase.removeChannel(canal);
    };
  }, [rolarParaBase]);

  return (
    <div className="rounded-xl bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2 text-xs text-slate-500">
        <span>{registros.length} envio(s)</span>
        <span className="flex items-center gap-2">
          {erro && (
            <span role="alert" className="text-red-600">
              Falha ao atualizar. Tentaremos de novo.
            </span>
          )}
          <span
            className={`h-2 w-2 rounded-full ${aoVivo ? "bg-green-500" : "bg-slate-300"}`}
          />
          {aoVivo ? "Ao vivo" : "Conectando..."}
        </span>
      </div>
      <div ref={caixa} className="max-h-[65vh] overflow-auto">
        <table className="w-full text-left text-sm">
          <thead className="sticky top-0 z-10 bg-cdi-blue text-white">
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
                  Nenhum registro ainda. Quando alguém enviar, aparece aqui.
                </td>
              </tr>
            )}
            {registros.map((r) => (
              <tr
                key={r.id}
                className={`border-t border-slate-100 hover:bg-cdi-yellow/10 ${
                  novos.has(r.id) ? "linha-nova" : ""
                }`}
              >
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
    </div>
  );
}
