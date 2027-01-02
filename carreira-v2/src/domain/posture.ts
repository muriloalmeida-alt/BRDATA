// VISUAL-001 (etapa 3) — Ao vivo e plano de jogo em poucos toques.
// Postura: atalho para os 3 eixos que a sugestão de tática do motor já usa
// (ritmo, pressão e linha defensiva; ver suggestTactics em motor/carga.js),
// todos no mesmo nível. O estilo de passe fica como está. Pressão: quanto
// cada lado atacou em cada trecho de 15', contado dos lances que a tela já
// mostrou. Troca sugerida: o titular mais cansado por um reserva do mesmo
// setor. Nada aqui muda regra do jogo.
import type { MatchSnapshot } from "../adapters/match.ts";
import type { SubModel, SubPlayer } from "./match.ts";

export type PostureId = "atacar" | "equilibrio" | "segurar";
export const POSTURES: { id: PostureId; label: string; level: number }[] = [
  { id: "segurar", label: "Segurar", level: 2 },
  { id: "equilibrio", label: "Equilíbrio", level: 3 },
  { id: "atacar", label: "Atacar", level: 4 },
];
export const POSTURE_AXES = ["ritmo", "pressao", "linhaDefensiva"] as const;

type AxesIn = Record<string, number> | { id: string; nivel: number }[] | null | undefined;
function toRecord(axes: AxesIn): Record<string, number> {
  if (!axes) return {};
  if (Array.isArray(axes)) return Object.fromEntries(axes.map((a) => [a.id, a.nivel]));
  return axes;
}

/** A postura em que os 3 eixos estão, ou null (tática personalizada). Eixo ausente vale 3. */
export function postureOf(axes: AxesIn): PostureId | null {
  const r = toRecord(axes);
  const lv = POSTURE_AXES.map((id) => r[id] || 3);
  if (lv.some((v) => v !== lv[0])) return null;
  return POSTURES.find((p) => p.level === lv[0])?.id ?? null;
}

/** Os eixos com a postura aplicada (os outros eixos ficam como estão). */
export function postureAxes(id: PostureId, axes: AxesIn): Record<string, number> {
  const level = POSTURES.find((p) => p.id === id)!.level;
  const out = { ...toRecord(axes) };
  POSTURE_AXES.forEach((a) => { out[a] = level; });
  return out;
}

// Peso de cada lance na pressão: gol vale mais que chance.
const PRESS_WEIGHT: Record<string, number> = { gol: 3, penalty_awarded: 2, penalty_missed: 2, chance_perdida: 1, defesa: 1 };
export interface PressureModel { blocks: { mine: number; opp: number; played: boolean }[]; mine: number; opp: number }

/** Pressão por trecho de 15' (6 trechos), dos eventos já mostrados. Null sem eventos de ataque. */
export function pressureOf(snap: MatchSnapshot): PressureModel | null {
  const evs = snap.eventos || [];
  const blocks = Array.from({ length: 6 }, () => ({ mine: 0, opp: 0, played: false }));
  const now = snap.fase === "encerrada" ? 90 : Math.max(0, snap.minuto || 0);
  blocks.forEach((b, i) => { b.played = now > i * 15 || (i === 0 && now > 0); });
  let any = false;
  for (const e of evs) {
    const w = PRESS_WEIGHT[e.tipo];
    if (!w) continue;
    const i = Math.max(0, Math.min(5, Math.floor((Math.max(1, e.minuto) - 1) / 15)));
    if (e.meu) blocks[i].mine += w; else blocks[i].opp += w;
    blocks[i].played = true;
    any = true;
  }
  if (!any) return null;
  const mine = blocks.reduce((t, b) => t + b.mine, 0), opp = blocks.reduce((t, b) => t + b.opp, 0);
  return { blocks, mine, opp };
}

export interface SubSuggestion { out: SubPlayer; in: SubPlayer }
const TIRED = 70;

/**
 * Troca sugerida: o titular de linha mais cansado (condição abaixo de 70)
 * pelo reserva disponível do mesmo setor de maior overall. Null quando não
 * há substituição disponível, ninguém cansado ou reserva do setor.
 */
export function suggestedSub(subs: SubModel | null, blocked: string | null): SubSuggestion | null {
  if (!subs || blocked || subs.left <= 0) return null;
  const tired = subs.starters
    .filter((p) => p.group !== "G" && p.condition != null && p.condition < TIRED)
    .sort((a, b) => (a.condition! - b.condition!) || a.id.localeCompare(b.id));
  for (const out of tired) {
    const cand = subs.bench
      .filter((p) => p.group === out.group && (p.condition == null || p.condition > out.condition!))
      .sort((a, b) => (b.overall - a.overall) || a.id.localeCompare(b.id));
    if (cand.length) return { out, in: cand[0] };
  }
  return null;
}
