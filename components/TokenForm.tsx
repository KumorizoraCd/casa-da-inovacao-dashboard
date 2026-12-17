"use client";

import { useActionState } from "react";
import { gerarToken, type EstadoToken } from "@/app/(app)/conta/actions";

export default function TokenForm() {
  const [estado, acao, pendente] = useActionState<EstadoToken, FormData>(
    gerarToken,
    {},
  );
  return (
    <div className="flex flex-col gap-3">
      <form action={acao} className="flex flex-wrap gap-2">
        <input
          name="rotulo"
          placeholder="Nome (ex.: Claude da Maria)"
          maxLength={80}
          className="w-64 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-cdi-blue"
        />
        <button
          disabled={pendente}
          className="rounded-lg bg-cdi-orange px-4 py-2 text-sm font-semibold text-white hover:brightness-95 disabled:opacity-60"
        >
          {pendente ? "Gerando..." : "Gerar novo token"}
        </button>
      </form>
      {estado.erro && <p className="text-sm text-red-600">{estado.erro}</p>}
      {estado.token && (
        <div className="rounded-lg border border-cdi-yellow bg-cdi-yellow/15 p-4">
          <p className="mb-2 text-sm font-semibold">
            Copie agora. Por segurança, ele não será mostrado de novo.
          </p>
          <code className="block break-all rounded bg-white p-2 text-sm">
            {estado.token}
          </code>
        </div>
      )}
    </div>
  );
}
