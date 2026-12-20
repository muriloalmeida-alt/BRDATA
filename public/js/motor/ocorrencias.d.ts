export interface Ocorrencia {
  id: string; chave?: string; nivel: "decisao" | "atencao" | "info"; tipo: string; texto: string; sub?: string; rota?: string;
  dt: string; pe: number; estado: "aberta" | "decidida" | "info"; prazo?: string | null; adiamentos?: number; venceu?: boolean; fim?: string;
}
export const MAX_OCORRENCIAS: number;
export function sincronizar(career: any, decisoes: { chave: string; tipo: string; titulo: string; sub: string; rota: string; prazo?: string }[], rel: { data: string; per: number }): { novas: number; decididas: number };
export function marcarResolvidas(career: any, decisoes: { chave: string }[], rel: { data: string; per: number }): number;
export function adiar(career: any, chave: string, prazo: string): Ocorrencia | null;
export function marcarVencida(career: any, chave: string): Ocorrencia | null;
export function decisoes(career: any): Ocorrencia[];
