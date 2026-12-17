export function formatarData(iso: string) {
  return new Date(iso).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export type Registro = {
  id: string;
  nome_documento: string;
  data_envio: string;
  demandado_por: string | null;
  link_drive: string | null;
  profiles: { nome: string } | null;
};
