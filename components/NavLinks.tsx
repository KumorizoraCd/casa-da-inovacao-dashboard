"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const links = [
  { href: "/relatorios", label: "Meus relatórios" },
  { href: "/historico", label: "Histórico" },
  { href: "/conta", label: "Conexão com a IA" },
];

export default function NavLinks() {
  const pathname = usePathname();
  return (
    <nav className="flex gap-1">
      {links.map((l) => {
        const ativo = pathname.startsWith(l.href);
        return (
          <Link
            key={l.href}
            href={l.href}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              ativo
                ? "bg-cdi-blue text-white"
                : "text-slate-600 hover:bg-cdi-blue/10"
            }`}
          >
            {l.label}
          </Link>
        );
      })}
    </nav>
  );
}
