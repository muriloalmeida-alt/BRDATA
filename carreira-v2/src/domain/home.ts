// Início (CAP01-T07 / CAP02-T01) — tudo que a tela mostra, derivado do
// save real. Funções puras: mesmo save ⇒ mesmo resultado; nada é gravado.
// As regras de ordenação/fase reproduzem as do legado (carreira.js:
// sortedStandings, renderCentral) só para EXIBIR — não decidem jogo.
import type { Career, CalendarWeek, Team } from "./types.ts";
import { sortRows } from "../../../public/js/motor/tabela.js";

export const COMPETITION_NAME: Record<string, string> = {
  brasileirao: "Brasileirão Série A",
  serie_b: "Brasileirão Série B",
  serie_c: "Brasileirão Série C",
};
export const MONTH = ["JAN", "FEV", "MAR", "ABR", "MAI", "JUN", "JUL", "AGO", "SET", "OUT", "NOV", "DEZ"];
const PHASE: Record<CalendarWeek["p"], string> = { ferias: "Férias", pre: "Pré-temporada", temporada: "Temporada", pausa: "Pausa de julho" };
export const ROUNDS = 38;
// MUNDO-001 (M10c): saves do mundo têm o número de rodadas da liga
// (rodadasLiga: 32 na Argentina, 46 na Championship...) e o nome das ligas
// no save (nomesDasLigas); o Brasil continua com 38 e os nomes acima.
export function roundsOf(career: Career): number { return career.rodadasLiga || ROUNDS; }
export function competitionName(career: Career, id?: string | null): string {
  const c = id || career.competitionId || "brasileirao";
  return COMPETITION_NAME[c] || career.nomesDasLigas?.[c] || "Competição";
}

export type FormResult = "V" | "E" | "D";
export type CtaAction = "preparar" | "avancar-semana" | "amistoso" | "proxima-temporada" | "continental";

export interface HomeModel {
  club: { name: string; short: string; crest: Team; season: number };
  competition: string;
  state: "match" | "offweek" | "ended";
  next: null | { home: Team; away: Team; line: string; phase: string | null };
  cta: { label: string; action: CtaAction };
  alerts: { id: "escalacao" | "proposta"; title: string; sub: string }[];
  position: number | null;
  form: FormResult[];
  objective: string | null;
  cash: string | null;
  news: string | null;
  // Fase 3: amistoso opcional (julho) ainda sem convite aceito — linha no
  // Início que abre o Pré-jogo de amistoso para escolher.
  optionalFriendly: null | { invites: number };
  // MUNDO-001 (M9c): o jogo do clube na Libertadores ou na Sul-Americana na
  // semana (vem antes do resto da semana).
  continental: null | { line: string; opponent: string; home: boolean };
  // VISUAL-001: pontos na tabela e os três atalhos do dia (Treino, Time,
  // Mercado), cada um com o estado em poucas palavras.
  points: number | null;
  quick: QuickTiles;
}
export type QuickTone = "ok" | "warn" | "neutral";
export interface QuickTiles {
  treino: { sub: string; tone: QuickTone };
  time: { sub: string; tone: QuickTone };
  mercado: { sub: string; tone: QuickTone };
}

// VISUAL-001: o estado de cada atalho da tela Hoje, do próprio save.
export function quickTiles(career: Career, filled: number): QuickTiles {
  const treino = career.treinoDelegado ? { sub: "Com a comissão", tone: "neutral" as const } : { sub: "Você monta", tone: "neutral" as const };
  const time = career.lineup && filled < 11 ? { sub: `${filled}/11 titulares`, tone: "warn" as const } : { sub: "Pronto", tone: "ok" as const };
  const propostas = (career.pendingListings || []).reduce((n, l) => n + (l.offers || []).length, 0) + (career.loanOffersIn || []).length;
  const negoc = (career.pendingOffersOut || []).length;
  const mercado = propostas ? { sub: `${propostas} ${propostas === 1 ? "proposta" : "propostas"}`, tone: "warn" as const }
    : negoc ? { sub: `${negoc} ${negoc === 1 ? "negociação" : "negociações"}`, tone: "neutral" as const }
    : { sub: "Buscar reforços", tone: "neutral" as const };
  return { treino, time, mercado };
}

// Critério da tabela (pontos → vitórias → saldo → gols pró): o mesmo do
// motor (public/js/motor/tabela.js), usado também pela versão anterior.
export function sortedStandings(career: Career) {
  return sortRows(career.standings || {});
}

export function moneyShort(v: number): string {
  const abs = Math.abs(v || 0), sign = v < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}R$ ${(abs / 1_000_000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (abs >= 1_000) return `${sign}R$ ${(abs / 1_000).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`;
  return `${sign}R$ ${abs.toLocaleString("pt-BR")}`;
}

// "18 AGO" do domingo da semana da rodada (calendário: semana começa na
// segunda; o jogo da liga é no domingo, +6 dias — mesma regra do legado).
export function matchDay(career: Career, round: number): string | null {
  const cal = career.calendar;
  const w = cal?.weeks?.find((x) => x.r === round);
  if (!cal || !w) return null;
  const [m, d] = w.d.split("-").map(Number);
  const dt = new Date(Date.UTC(w.a || cal.year, m - 1, d + 6));
  return `${String(dt.getUTCDate()).padStart(2, "0")} ${MONTH[dt.getUTCMonth()]}`;
}

export function buildHome(career: Career, teamById: (id: string | number) => Team): HomeModel {
  const me = String(career.clubId);
  const crest = teamById(me);
  const club = { name: career.clubName, short: career.clubShort || career.clubName, crest, season: career.seasonYear };
  const competition = competitionName(career);
  const round = career.currentRound;
  const cal = career.calendar;
  const week = cal ? cal.weeks[cal.idx] : null;

  let state: HomeModel["state"] = "match";
  let next: HomeModel["next"] = null;
  let cta: HomeModel["cta"] = { label: "Preparar partida", action: "preparar" };
  let optionalFriendly: HomeModel["optionalFriendly"] = null;
  if (round > roundsOf(career)) {
    state = "ended";
    cta = { label: "Próxima temporada", action: "proxima-temporada" };
  } else {
    const fx = (career.schedule[round] || []).find((m) => String(m.home) === me || String(m.away) === me);
    const offWeek = !!(week && !week.r);
    let phase: string | null = null;
    if (offWeek && week && cal) {
      const month = week.d.slice(0, 2);
      const same = cal.weeks.filter((w) => w.p === week.p && w.d.slice(0, 2) === month);
      phase = `${PHASE[week.p]} · semana ${same.indexOf(week) + 1} de ${same.length}`;
      state = "offweek";
      const fr = (cal.friendlies || []).find((f) => f.wi === cal.idx);
      const friendlyOn = !!(fr && !fr.played && (!fr.optional || fr.opp));
      cta = friendlyOn ? { label: "Ir para o amistoso", action: "amistoso" } : { label: "Avançar semana", action: "avancar-semana" };
      if (fr && !fr.played && fr.optional && !fr.opp) optionalFriendly = { invites: (fr.invites || []).length };
    }
    if (fx) {
      const day = matchDay(career, round);
      next = { home: teamById(fx.home), away: teamById(fx.away), line: [day, `RODADA ${round}`].filter(Boolean).join(" · "), phase };
    }
  }

  let continental: HomeModel["continental"] = null;
  const pend = career.copas?.conmebol?.pendente || career.copas?.uefa?.pendente;
  if (pend && state !== "ended") {
    const [, m, d] = pend.data.split("-").map(Number);
    const fase = pend.fase === "grupos" && pend.grupo ? `Grupo ${pend.grupo}` : pend.fase === "liga" && pend.rodada ? `${pend.nomeFase} · rodada ${pend.rodada}` : pend.nomeFase;
    continental = { line: `${String(d).padStart(2, "0")} ${MONTH[m - 1]} · ${pend.nomeCopa.toUpperCase()} · ${fase.toUpperCase()}`, opponent: pend.adversario.nome, home: pend.souMandante };
    cta = { label: `Jogar a ${pend.nomeCopa}`, action: "continental" };
  }

  const alerts: HomeModel["alerts"] = [];
  const filled = (career.lineup?.starters || []).filter(Boolean).length;
  if (state !== "ended" && career.lineup && filled < 11) alerts.push({ id: "escalacao", title: "Escalação incompleta", sub: `${filled}/11 titulares definidos` });
  const prop = (career.clubProposals || [])[0];
  if (prop) alerts.push({ id: "proposta", title: `Proposta do ${prop.clubName}`, sub: "Outro clube quer você no comando" });

  const myRow = career.standings?.[me];
  const position = myRow && myRow.j > 0 ? sortedStandings(career).findIndex((r) => String(r.id) === me) + 1 : null;
  const form = (career.recentForm || []).slice(-5).map((p) => (p === 3 ? "V" : p === 1 ? "E" : "D") as FormResult);
  const feed = career.newsFeed || [];
  const news = (feed.find((n) => n.mine) || feed[0])?.texto || null;

  return {
    club, competition, state, next, cta, alerts, position, form,
    objective: career.boardGoal?.label || null,
    cash: career.finances ? moneyShort(career.finances.cash) : null,
    news,
    optionalFriendly,
    continental,
    points: myRow && myRow.j > 0 ? myRow.pts ?? null : null,
    quick: quickTiles(career, filled),
  };
}
