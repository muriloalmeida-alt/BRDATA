// Tipos de public/js/motor/promessas.js (SEMANA-001, R09).
export const PROMESSA: { jogos: number; prazo: number; moralCumprida: number; moralQuebrada: number; historicoMax: number };
export function prometerMinutos(p: any, a: { rodada: number; temporada: number }): { jogos: number; desde: number; ate: number; apps0: number; temporada: number };
export function progresso(p: any): { feitos: number; jogos: number; ate: number } | null;
export function avaliar(CAREER: any): { id: string; nome: string; resultado: "cumprida" | "quebrada"; rodada: number; temporada: number }[];
