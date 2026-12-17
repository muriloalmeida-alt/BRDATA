// SEMANA-001 (R01): o relógio diário pelo motor (comandos avancarAte e
// adiarDecisao da ponte, public/js/motor/jogo.js). Como a semana
// (adapters/week.ts): se a gravação falha, o motor é recarregado.
import { engine } from "./engine.ts";
import type { WeekSummary } from "../domain/week.ts";
import type { Pause } from "../domain/day.ts";

export type Destination = "evento" | "dia" | "partida" | "data";
export type AdvanceResult = { ok: true; pausa: Pause | null; resumo: WeekSummary | null } | { ok: false; motivo?: string; pausa?: Pause | null };
// Paradas que não são falha (o motor não mudou nada que o servidor não tenha).
const SEM_FALHA = new Set(["amistoso", "partida", "continental", "sem-semana", "em-andamento", "data-invalida", "destino-invalido", "sem-decisao", "carregando"]);

async function guarded<T extends { ok: boolean; motivo?: string }>(name: string, ...args: unknown[]): Promise<T> {
  try {
    const s = await engine.get();
    const r = await s.run<T | Promise<T>>(name, ...args);
    if (!r.ok && !SEM_FALHA.has(String(r.motivo))) engine.reset();
    return r;
  } catch {
    engine.reset();
    return { ok: false, motivo: "falha" } as T;
  }
}

export const DayGateway = {
  advance: (to: Destination, date?: string) => guarded<AdvanceResult>("avancarAte", to, date ? { data: date } : {}),
  postpone: (key: string) => guarded<{ ok: boolean; motivo?: string; prazo?: string }>("adiarDecisao", key),
};

// A última parada fica em memória para o Início mostrar o porquê.
let last: { pause: Pause | null; summary: boolean } | null = null;
export const dayStore = {
  set(v: { pause: Pause | null; summary: boolean } | null) { last = v; },
  get() { return last; },
};
