// AJUSTES-007 (a), TL-117 (31/12/2026): resumo da semana no domingo. Lido só
// do save (vale para quem já está no domingo, em save antigo): o seu jogo e
// os resultados da rodada da semana, o treino, a moral, as finanças da
// rodada e as notícias da semana.
import * as dia from "../../../public/js/motor/dia.js";
import { TRAINING_SCHEMES } from "../../../public/js/motor/treino.js";
import { moneyShort } from "./home.ts";
import type { Career, Team } from "./types.ts";

export interface WeekReviewModel {
  title: string;
  sub: string;
  match: null | { score: string; outcome: "v" | "e" | "d"; note: string };
  matchToday: string | null; // o jogo da rodada ainda é hoje
  results: { key: string; text: string; mine: boolean }[];
  training: { scheme: string; choice: string | null };
  morale: { average: string; low: string[] };
  finance: { label: string; value: string; tone?: "pos" | "neg" }[];
  news: { key: string; text: string; mine: boolean }[];
}

/** Hoje é domingo no relógio da carreira (o dia em que o resumo aparece). */
export function isSunday(career: Career): boolean {
  const rel = dia.relogio(career);
  return !!rel && rel.dia === 6;
}

type Week = { r?: number | null; p?: string };
type Ledger = { round: number; type: string; label: string; amount: number };
type Entry = { data?: string; semana?: string; decisao?: { tema?: string; resposta?: { rotulo?: string } | null } | null };

export function buildWeekReview(career: Career, teamById: (id: string | number) => Team): WeekReviewModel | null {
  const rel = dia.relogio(career);
  const cal = career.calendar;
  if (!rel || rel.dia !== 6 || !cal) return null;
  const w = (cal.weeks[cal.idx] || {}) as Week;
  const round = typeof w.r === "number" ? w.r : null;
  const seg = rel.segunda as string;
  const fim = dia.somarDias(seg, 6);
  const name = (id: string | number) => (teamById(id) || { name: "?" }).name;
  const me = String(career.clubId);

  // O seu jogo da semana (rodada da liga).
  const log = (career.matchLog || []).find((m) => round != null && m.round === round && m.seasonYear === career.seasonYear);
  let match: WeekReviewModel["match"] = null;
  if (log) {
    const pro = log.home ? log.gh : log.ga, contra = log.home ? log.ga : log.gh;
    const outcome = pro > contra ? "v" : pro < contra ? "d" : "e";
    match = {
      score: log.home ? `${career.clubName} ${log.gh} x ${log.ga} ${name(log.opponentId)}` : `${name(log.opponentId)} ${log.gh} x ${log.ga} ${career.clubName}`,
      outcome, note: `${outcome === "v" ? "Vitória" : outcome === "d" ? "Derrota" : "Empate"} ${log.home ? "em casa" : "fora de casa"} pela rodada ${round}.`,
    };
  }
  const results = round != null ? ((career.resultsByRound || {})[String(round)] || []).map((r, i) => ({
    key: `${i}:${r.home}-${r.away}`, text: `${name(r.home)} ${r.gh} x ${r.ga} ${name(r.away)}`, mine: String(r.home) === me || String(r.away) === me,
  })).sort((a, b) => Number(b.mine) - Number(a.mine)) : [];

  // Treino: o esquema em uso e a decisão de treino da semana (diário).
  const sid = (career as { trainingSchemeId?: string }).trainingSchemeId;
  const scheme = (TRAINING_SCHEMES.find((s: { id: string }) => s.id === sid) || TRAINING_SCHEMES[0]) as { name: string };
  const dias = ((career.diario as { dias?: Entry[] } | null | undefined)?.dias || []).filter((e) => e.data && e.data >= seg && e.data <= fim);
  const tr = dias.find((e) => e.decisao && e.decisao.tema === "treino" && e.decisao.resposta);
  const training = { scheme: scheme.name, choice: tr && tr.decisao && tr.decisao.resposta ? tr.decisao.resposta.rotulo || null : null };

  // Moral do elenco.
  const squad = career.squad || [];
  const mor = squad.map((p) => p.morale).filter((v): v is number => typeof v === "number");
  const avg = mor.length ? Math.round(mor.reduce((s, v) => s + v, 0) / mor.length) : null;
  const morale = { average: avg == null ? "—" : `${avg}`, low: squad.filter((p) => typeof p.morale === "number" && p.morale < 35).map((p) => p.name).slice(0, 4) };

  // Finanças da rodada da semana (razão de lançamentos) e o caixa.
  const led = ((career.financeLedger || []) as Ledger[]).filter((t) => round != null && t.round === round);
  const ent = led.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
  const sai = led.filter((t) => t.amount < 0).reduce((s, t) => s - t.amount, 0);
  const finance: WeekReviewModel["finance"] = [
    { label: "Entradas", value: `+${moneyShort(ent)}`, tone: ent > 0 ? "pos" : undefined },
    { label: "Saídas", value: `−${moneyShort(sai)}`, tone: sai > 0 ? "neg" : undefined },
    { label: "Caixa", value: moneyShort(career.finances?.cash ?? 0) },
  ];

  // Notícias da semana (do relógio, segunda a domingo); as suas primeiro.
  const news = (career.newsFeed || []).filter((n) => n.dt && n.dt >= seg && n.dt <= fim)
    .map((n, i) => ({ key: `${n.dt}:${i}`, text: n.texto, mine: !!n.mine }))
    .sort((a, b) => Number(b.mine) - Number(a.mine)).slice(0, 5);

  return {
    title: "Resumo da semana",
    sub: `${dia.rotuloData(seg, false)} a ${dia.rotuloData(fim, false)}${round != null ? ` · rodada ${round}` : ""}`,
    match, matchToday: !match && round != null ? `O jogo da rodada ${round} é hoje.` : null,
    results: match ? results : [], training, morale, finance, news,
  };
}
