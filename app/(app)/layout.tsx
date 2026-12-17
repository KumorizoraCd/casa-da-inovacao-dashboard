import Image from "next/image";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import NavLinks from "@/components/NavLinks";
import Toaster from "@/components/Toaster";
import { sair } from "./actions";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: perfil } = await supabase
    .from("profiles")
    .select("nome, role")
    .eq("id", user.id)
    .single();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-3">
          <Image
            src="/logo.png"
            alt="Casa da Inovação"
            width={64}
            height={64}
            className="h-14 w-auto"
          />
          <NavLinks />
          <div className="ml-auto flex items-center gap-3 text-sm">
            <span className="text-slate-600">
              {perfil?.nome}
              {perfil?.role === "admin" && (
                <span className="ml-2 rounded-full bg-cdi-yellow/30 px-2 py-0.5 text-xs font-semibold text-cdi-blue-dark">
                  admin
                </span>
              )}
            </span>
            <form action={sair}>
              <button className="rounded-lg border border-slate-300 px-3 py-1.5 hover:bg-slate-50">
                Sair
              </button>
            </form>
          </div>
        </div>
        <div className="h-1 bg-gradient-to-r from-cdi-blue via-cdi-yellow to-cdi-orange" />
      </header>
      <Toaster />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        {children}
      </main>
    </>
  );
}
