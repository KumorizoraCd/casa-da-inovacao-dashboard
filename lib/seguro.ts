// Só aceita destinos dentro do próprio site (evita open redirect, inclusive "/\\evil.com").
export function destinoSeguro(next: string | null | undefined, padrao = "/relatorios") {
  if (!next) return padrao;
  try {
    const u = new URL(next, "http://interno.local");
    if (u.origin !== "http://interno.local") return padrao;
    return u.pathname + u.search + u.hash;
  } catch {
    return padrao;
  }
}
