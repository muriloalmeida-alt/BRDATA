// SEMANA-001 (R01): o relógio diário pelo motor (comandos avancarAte e
// adiarDecisao da ponte, public/js/motor/jogo.js). Como a semana
// (adapters/week.ts): se a gravação falha, o motor é recarregado.
import { engine } from "./engine.ts";
import type { WeekSummary } from "../domain/week.ts";
import { isAdvanceMode, type AdvanceMode, type Pause } from "../domain/day.ts";

export type Destination = "evento" | "dia" | "partida" | "data";
export type AdvanceResult = { ok: true; pausa: Pause | null; resumo: WeekSummary | null } | { ok: false; motivo?: string; pausa?: Pause | null };
// Paradas que não são falha (o motor não mudou nada que o servidor não tenha).
const SEM_FALHA = new Set(["data-chegou", "ja-respondida", "opcao-invalida", "indisponivel", "sem-dia", "amistoso", "partida", "continental", "sem-semana", "em-andamento", "data-invalida", "destino-invalido", "sem-decisao", "carregando"]);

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

// Garantir o dia ao abrir o Início não recarrega o motor quando falha: o
// pedido só cria a entrada do dia (idempotente) e é refeito na próxima
// abertura; recarregar aqui descartaria o estado em memória de outro
// comando em andamento.
async function semRecarga<T extends { ok: boolean; motivo?: string }>(name: string): Promise<T> {
  try {
    const s = await engine.get();
    return await s.run<T | Promise<T>>(name);
  } catch {
    return { ok: false, motivo: "falha" } as T;
  }
}

export const DayGateway = {
  advance: (to: Destination, date?: string) => guarded<AdvanceResult>("avancarAte", to, date ? { data: date } : {}),
  postpone: (key: string) => guarded<{ ok: boolean; motivo?: string; prazo?: string }>("adiarDecisao", key),
  // INICIO-NOTICIAS-001 (R3): o diário do clube.
  ensure: () => semRecarga<{ ok: boolean; motivo?: string; criada?: boolean; mudou?: boolean }>("garantirDia"),
  answer: (option: string) => guarded<{ ok: boolean; motivo?: string }>("responderDia", option),
  setDelegation: (on: boolean) => guarded<{ ok: boolean; motivo?: string }>("definirDelegacao", on),
};

// INICIO-NOTICIAS-001 (R1): a forma de avançar mora na conta
// (PUT /api/account/preferences) e numa cópia local (offline). Se a
// gravação na conta falha, a escolha continua valendo aqui e é reenviada
// sozinha (rede de volta ou próxima abertura), sem perguntar de novo.
const LOCAL = (u: string) => `brdata:forma-avancar:${u}`;
const PENDENTE = (u: string) => `brdata:forma-avancar-pendente:${u}`;
let prefUser: { id: string; local: boolean } | null = null;
let prefMode: AdvanceMode | null = null;
const ler = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const gravar = (k: string, v: string | null) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* sem armazenamento: vale a da conta */ } };
async function enviar(mode: AdvanceMode): Promise<boolean> {
  try {
    const r = await fetch("/api/account/preferences", { method: "PUT", credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ formaDeAvancar: mode }) });
    return r.ok;
  } catch { return false; }
}
export const AdvancePrefs = {
  // Com o perfil carregado: a cópia local pendente vence (e sobe); senão,
  // vale a da conta (e vira a cópia local); sem as duas, a local.
  init(user: { id: string; local?: boolean; offline?: boolean; preferences?: { formaDeAvancar?: unknown } }) {
    prefUser = { id: String(user.id), local: !!user.local };
    const local = ler(LOCAL(prefUser.id));
    const conta = user.preferences && user.preferences.formaDeAvancar;
    if (ler(PENDENTE(prefUser.id)) && isAdvanceMode(local)) { prefMode = local; if (!user.offline) void AdvancePrefs.sync(); return; }
    if (isAdvanceMode(conta)) { prefMode = conta; gravar(LOCAL(prefUser.id), conta); return; }
    prefMode = isAdvanceMode(local) ? local : null;
  },
  get(): AdvanceMode | null { return prefMode; },
  async set(mode: AdvanceMode): Promise<void> {
    prefMode = mode;
    if (!prefUser) return;
    gravar(LOCAL(prefUser.id), mode);
    if (prefUser.local) return;
    gravar(PENDENTE(prefUser.id), "1");
    if (await enviar(mode)) gravar(PENDENTE(prefUser.id), null);
  },
  async sync(): Promise<void> {
    if (!prefUser || prefUser.local || !ler(PENDENTE(prefUser.id)) || !prefMode) return;
    if (await enviar(prefMode)) gravar(PENDENTE(prefUser.id), null);
  },
};

// A última parada fica em memória para o Início mostrar o porquê.
let last: { pause: Pause | null; summary: boolean } | null = null;
export const dayStore = {
  set(v: { pause: Pause | null; summary: boolean } | null) { last = v; },
  get() { return last; },
};
