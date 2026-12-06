// AOVIVO-TABELA (05/12/2026) — a rodada ao vivo durante a partida: o placar
// parcial dos outros jogos e a classificação com os placares do momento.
// Pedido do Murilo: "durante o jogo deve ser possível ver a classificação
// em tempo real e os resultados de outros jogos".
// O motor manda os outros jogos com o minuto de cada gol e a tabela de antes
// da rodada (carga.js, rodadaAoVivo); aqui, pelo minuto que está na tela:
// - placar de cada jogo = os gols até aquele minuto;
// - classificação = a de antes + todos os jogos da rodada com o placar do
//   momento (o seu com o placar mostrado), pelo critério do motor.
// Só leitura; funções puras.
import type { MatchSnapshot, LiveRound } from "../adapters/match.ts";
import type { StandingRow, Team } from "./types.ts";
import { sortRows } from "../../../public/js/motor/tabela.js";
import { blockProgress } from "./pitchscene.ts";
import { zoneOf, type Zone } from "./table.ts";

export interface LiveGame { home: Team; away: Team; gh: number; ga: number; mine: boolean }
export interface LiveRow { pos: number; team: Team; pts: number; j: number; sg: number; zone: Zone; mine: boolean; move: number }
export interface LiveRoundModel { minute: number; started: boolean; games: LiveGame[]; rows: LiveRow[] }

/** O minuto que está na tela (o mesmo do relógio do campinho). */
export function liveMinuteOf(snap: MatchSnapshot, now: number): number {
  const b = snap.bloco;
  const running = snap.fase === "jogando" && !!b && b.desde != null && !!b.ms;
  const frozen = snap.fase === "pausada" && !!b && b.decorrido != null && !!b.ms;
  if ((!running && !frozen) || !b) return snap.minuto ?? 0;
  const { t } = blockProgress(b, now);
  return Math.min(90, b.indice * 15 + Math.floor(15 * t));
}

/** Placar de um jogo até o minuto (gols em [minuto, "c" | "f"]). */
export function scoreAt(gols: [number, "c" | "f"][], minute: number): { gh: number; ga: number } {
  let gh = 0, ga = 0;
  for (const [m, lado] of gols) if (m <= minute) { if (lado === "c") gh++; else ga++; }
  return { gh, ga };
}

function apply(t: Record<string, StandingRow>, home: string, away: string, gh: number, ga: number) {
  const H = t[home], A = t[away];
  if (!H || !A) return;
  H.j++; A.j++; H.gp += gh; H.gc += ga; A.gp += ga; A.gc += gh;
  if (gh > ga) { H.v++; H.pts += 3; A.d++; } else if (gh < ga) { A.v++; A.pts += 3; H.d++; } else { H.e++; A.e++; H.pts++; A.pts++; }
  H.sg = H.gp - H.gc; A.sg = A.gp - A.gc;
}

/**
 * A rodada no minuto `minute`. `mine` é o seu jogo com o placar mostrado na
 * tela. Antes do apito (minuto 0) a classificação é a de antes da rodada.
 */
export function buildLiveRound(r: LiveRound, minute: number, mine: { home: string; away: string; gh: number; ga: number }, myId: string, teamById: (id: string | number) => Team, compId: string): LiveRoundModel {
  const started = minute >= 1;
  const others = r.jogos.map((j) => ({ home: j.casa, away: j.fora, ...scoreAt(j.gols, minute) }));
  const before: Record<string, StandingRow> = {};
  for (const t of r.tabelaAntes) before[t.id] = { ...t };
  const now: Record<string, StandingRow> = {};
  for (const t of r.tabelaAntes) now[t.id] = { ...t };
  if (started) for (const g of [mine, ...others]) apply(now, g.home, g.away, g.gh, g.ga);
  const posBefore = new Map(sortRows(Object.values(before)).map((t: StandingRow, i: number) => [String(t.id), i + 1]));
  const sorted: StandingRow[] = sortRows(Object.values(now));
  const rows = sorted.map((t, i) => ({
    pos: i + 1, team: teamById(t.id), pts: t.pts, j: t.j, sg: t.sg,
    zone: zoneOf(i + 1, sorted.length, compId), mine: String(t.id) === myId,
    move: started ? (posBefore.get(String(t.id)) ?? i + 1) - (i + 1) : 0,
  }));
  const isMine = (g: { home: string; away: string }) => g.home === myId || g.away === myId;
  const games = [mine, ...others].map((g) => ({ home: teamById(g.home), away: teamById(g.away), gh: g.gh, ga: g.ga, mine: isMine(g) }));
  return { minute, started, games, rows };
}
