"use client";

import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { destinoSeguro } from "@/lib/seguro";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setErro("");
    setCarregando(true);
    const { error } = await createClient().auth.signInWithPassword({
      email,
      password: senha,
    });
    if (error) {
      setErro("E-mail ou senha incorretos.");
      setCarregando(false);
      return;
    }
    // Volta para onde a pessoa estava indo (ex.: autorizar a IA), só dentro do próprio site.
    const destino = destinoSeguro(new URLSearchParams(window.location.search).get("next"));
    router.replace(destino);
    router.refresh();
  }

  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-lg">
        <div className="h-2 bg-gradient-to-r from-cdi-blue via-cdi-yellow to-cdi-orange" />
        <form onSubmit={entrar} className="flex flex-col gap-4 p-8">
          <Image
            src="/logo.png"
            alt="Casa da Inovação"
            width={220}
            height={220}
            priority
            className="mx-auto h-40 w-auto"
          />
          <h1 className="text-center text-xl font-semibold text-cdi-blue-dark">
            Painel de relatórios
          </h1>
          <label className="flex flex-col gap-1 text-sm font-medium">
            E-mail
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-cdi-blue focus:ring-2 focus:ring-cdi-blue/30"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm font-medium">
            Senha
            <input
              type="password"
              required
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-cdi-blue focus:ring-2 focus:ring-cdi-blue/30"
            />
          </label>
          {erro && (
            <p role="alert" className="text-sm text-red-600">
              {erro}
            </p>
          )}
          <button
            type="submit"
            disabled={carregando}
            className="rounded-lg bg-cdi-orange px-4 py-2.5 font-semibold text-white transition hover:brightness-95 disabled:opacity-60"
          >
            {carregando ? "Entrando..." : "Entrar"}
          </button>
        </form>
      </div>
    </main>
  );
}
