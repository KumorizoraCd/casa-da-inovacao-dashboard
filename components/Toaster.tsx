"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

type Aviso = {
  id: string;
  nome_documento: string;
  demandado_por: string | null;
};

// Pop-up em tempo real: aparece quando alguém registra um envio ao Drive.
// O registro fica guardado e pode ser consultado na aba Histórico.
export default function Toaster() {
  const router = useRouter();
  const [avisos, setAvisos] = useState<Aviso[]>([]);

  useEffect(() => {
    const supabase = createClient();
    const canal = supabase
      .channel("registros-novos")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "registros" },
        (payload) => {
          const r = payload.new as Aviso;
          setAvisos((a) => [...a, r]);
          router.refresh();
          setTimeout(
            () => setAvisos((a) => a.filter((x) => x.id !== r.id)),
            9000,
          );
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(canal);
    };
  }, [router]);

  return (
    <div
      aria-live="polite"
      className="fixed right-4 top-20 z-50 flex w-80 flex-col gap-3"
    >
      {avisos.map((a) => (
        <div
          key={a.id}
          className="toast-in rounded-xl border-l-4 border-cdi-orange bg-white p-4 shadow-lg"
        >
          <p className="text-xs font-semibold uppercase text-cdi-orange">
            Novo envio ao Drive
          </p>
          <p className="mt-1 font-medium break-words">{a.nome_documento}</p>
          {a.demandado_por && (
            <p className="text-sm text-slate-500">
              Demandado por {a.demandado_por}
            </p>
          )}
          <button
            onClick={() => setAvisos((l) => l.filter((x) => x.id !== a.id))}
            className="mt-2 text-xs text-cdi-blue hover:underline"
          >
            Fechar
          </button>
        </div>
      ))}
    </div>
  );
}
