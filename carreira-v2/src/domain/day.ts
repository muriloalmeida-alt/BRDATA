// SEMANA-001 (R01, R02 — "A semana do treinador", etapa 1): o dia do
// treinador no Início, a tela "Avançar até…" e o histórico de notícias por
// dia. Funções puras sobre o save; o relógio, as decisões abertas e os
// prazos vêm do motor (public/js/motor/dia.js), sem lista paralela.
import type { Career } from "./types.ts";
import * as dia from "../../../public/js/motor/dia.js";
import * as ocorrencias from "../../../public/js/motor/ocorrencias.js";
import { NEWS_TAG } from "./week.ts";

export type Strip = dia.DiaDaFaixa[];
export interface DayDecision { key: string; kind: string; title: string; sub: string; to: string; due: string | null; dueLabel: string | null }
export interface DayModel {
  title: string; // "Quarta, 13 de janeiro"
  sub: string; // "Tarde · 4 dias para o jogo"
  short: string; // "Quarta, 13 jan · Tarde"
  strip: Strip;
  decisions: DayDecision[];
  headlines: { key: string; title: string; meta: string; mine: boolean }[];
  matchDay: boolean;
  // Datas para a tela "Avançar até…".
  today: string; tomorrow: string; nextMatch: string | null; nextDecision: DayDecision | null;
}

const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export function shortDate(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES_CURTOS[m - 1]}`;
}

// Data do próximo jogo da liga (domingo da semana da rodada atual).
export function nextMatchDate(career: Career): string | null {
  const cal = career.calendar;
  if (!cal) return null;
  const wi = cal.weeks.findIndex((w, i) => i >= cal.idx && w.r === career.currentRound);
  if (wi < 0) return null;
  const seg = dia.segundaDaSemana(career, wi);
  return seg ? dia.somarDias(seg, dia.DIA_DO_JOGO.dia) : null;
}

// LACUNAS-001 (G1): o prazo tem hora (fim do período): "vence quinta, 13 jan, 18h".
export function dueText(due: string, today: string): string {
  const q = dia.lerPrazo(due);
  if (!q) return "";
  const n = dia.diasEntre(today, q.data);
  if (n < 0) return "prazo vencido";
  if (n === 0) return `vence hoje, ${q.hora}h`;
  if (n === 1) return `vence amanhã, ${q.hora}h`;
  return `vence ${dia.DIAS[dia.diaDaSemana(q.data)].toLowerCase()}, ${shortDate(q.data)}, ${q.hora}h`;
}

export function decisionsOf(career: Career, today: string | null, coletiva = false): DayDecision[] {
  const list = dia.decisoesAbertas(career, { coletiva });
  return list
    .map((d) => ({ key: d.chave, kind: d.tipo, title: d.titulo, sub: d.sub, to: d.rota, due: d.prazo || null, dueLabel: d.prazo && today ? dueText(d.prazo, today) : null }))
    .sort((a, b) => (a.due || "9999").localeCompare(b.due || "9999"));
}

export function buildDay(career: Career, coletiva = false): DayModel | null {
  const rel = dia.relogio(career);
  if (!rel) return null;
  const next = nextMatchDate(career);
  const per = dia.PERIODOS[rel.per];
  let sub = per;
  let matchDay = false;
  if (next) {
    const n = dia.diasEntre(rel.data, next);
    if (n === 0) { sub = `${per} · dia de jogo`; matchDay = true; }
    else if (n > 0) sub = `${per} · ${n} ${n === 1 ? "dia" : "dias"} para o jogo`;
  }
  const decisions = decisionsOf(career, rel.data, coletiva);
  const feed = career.newsFeed || [];
  const headlines = feed.slice(0, 5).map((n, i) => ({ key: `h${i}`, title: n.texto, mine: !!n.mine, meta: n.dt ? shortDate(n.dt) : n.round != null ? `Rodada ${n.round}` : "" }));
  return {
    title: dia.rotuloData(rel.data),
    sub,
    short: `${dia.DIAS[rel.dia]}, ${shortDate(rel.data)} · ${per}`,
    strip: dia.faixaDaSemana(career),
    decisions: decisions.slice(0, 3),
    headlines,
    matchDay,
    today: rel.data,
    tomorrow: dia.somarDias(rel.data, 1),
    nextMatch: next,
    nextDecision: decisions[0] || null,
  };
}

// Texto da parada do avanço (o motor diz por que parou).
export interface Pause { tipo: string; titulo?: string; sub?: string; rota?: string; chave?: string }
export function pauseText(p: Pause | null | undefined): string | null {
  if (!p) return null;
  switch (p.tipo) {
    case "decisao": return `Nova decisão: ${p.titulo}`;
    case "prazo": return `Prazo de hoje: ${p.titulo}`;
    case "partida": return "Dia de jogo. Prepare a partida.";
    case "amistoso": return "Dia de amistoso.";
    case "continental": return `${p.titulo || "Jogo da copa"}${p.sub ? ` contra ${p.sub}` : ""}.`;
    case "evento": return p.titulo || null;
    case "semana": return "Começou uma nova semana.";
    case "fim-temporada": return "Fim da temporada.";
    default: return null;
  }
}

// ---------- Notícias por dia (R02, tela 03) ----------
export type NewsFilter = "todas" | "clube" | "mercado" | "competicoes" | "mundo" | "decisoes";
export const NEWS_FILTERS: { id: NewsFilter; label: string }[] = [
  { id: "todas", label: "Todas" }, { id: "clube", label: "Clube" }, { id: "mercado", label: "Mercado" }, { id: "competicoes", label: "Competições" }, { id: "mundo", label: "Mundo" }, { id: "decisoes", label: "Decisões" },
];
// LACUNAS-001 (G2): o desfecho de cada decisão do registro único.
export function decisionOutcome(o: { estado: string; adiamentos?: number; venceu?: boolean; fim?: string; prazo?: string | null }, today: string | null): string {
  const adiada = o.adiamentos ? `adiada ${o.adiamentos}×` : null;
  if (o.estado === "decidida") return ["Decidida", o.fim ? dia.rotuloData(o.fim) : null, adiada].filter(Boolean).join(" · ");
  return ["Aberta", o.venceu ? "prazo chegou" : null, adiada, o.prazo && today ? dueText(o.prazo, today) : null].filter(Boolean).join(" · ");
}
export interface NewsDayItem { key: string; title: string; meta: string; mine: boolean; cat: NewsFilter; level: "decisao" | "atencao" | "info" }
export interface NewsDayModel {
  short: string;
  waiting: DayDecision[];
  attention: { id: string; text: string }[];
  groups: { key: string; label: string; items: NewsDayItem[] }[];
  counts: Record<NewsFilter, number>;
}
export function buildNewsDay(career: Career, filter: NewsFilter, coletiva = false): NewsDayModel {
  const rel = dia.relogio(career);
  const today = rel ? rel.data : null;
  const all: (NewsDayItem & { dt: string | null; round: number | null; order: number })[] = [];
  (career.newsFeed || []).forEach((n, i) => {
    all.push({ key: `n${i}`, title: n.texto, meta: [n.mine ? "Seu clube" : null, n.type ? NEWS_TAG[n.type] : null].filter(Boolean).join(" · "), mine: !!n.mine, cat: dia.categoriaDaNoticia(n), level: "info", dt: n.dt || null, round: n.round ?? null, order: i });
  });
  ((career as { notifications?: { text: string; type?: string; dt?: string; pe?: number; id?: string }[] }).notifications || []).forEach((a, i) => {
    all.push({ key: a.id || `a${i}`, title: a.text, meta: "Aviso", mine: true, cat: dia.categoriaDaNoticia({ type: a.type, mine: true }), level: dia.nivelDoAviso(a), dt: a.dt || null, round: null, order: 1000 + i });
  });
  const decs = ocorrencias.decisoes(career);
  const counts = { todas: all.length, clube: 0, mercado: 0, competicoes: 0, mundo: 0, decisoes: decs.length } as Record<NewsFilter, number>;
  all.forEach((x) => { counts[x.cat]++; });
  const shown = filter === "decisoes"
    ? decs.map((o, i) => ({ key: o.id, title: o.texto, meta: decisionOutcome(o, today), mine: true, cat: "decisoes" as NewsFilter, level: (o.estado === "aberta" ? "decisao" : "info") as NewsDayItem["level"], dt: o.dt, round: null, order: i }))
    : filter === "todas" ? all : all.filter((x) => x.cat === filter);
  const groups = new Map<string, { key: string; label: string; items: NewsDayItem[]; sort: string }>();
  for (const x of shown) {
    let key: string, label: string, sort: string;
    if (x.dt) {
      key = x.dt; sort = x.dt;
      const d = today ? dia.diasEntre(x.dt, today) : 99;
      label = d === 0 ? "Hoje" : d === 1 ? "Ontem" : dia.rotuloData(x.dt);
    } else if (x.round != null) { key = `r${x.round}`; label = `Rodada ${x.round}`; sort = `0000-r${String(x.round).padStart(3, "0")}`; }
    else { key = "antes"; label = "Antes"; sort = "0000"; }
    if (!groups.has(key)) groups.set(key, { key, label, items: [], sort });
    groups.get(key)!.items.push({ key: x.key, title: x.title, meta: x.meta, mine: x.mine, cat: x.cat, level: x.level });
  }
  const attention = (career.squad || [])
    .filter((p) => p.status === "contundido" || p.status === "suspenso")
    .map((p) => ({ id: p.id, text: `${p.name} · ${p.status === "contundido" ? "lesionado" : "suspenso"}${p.outUntilRound != null ? ` · volta na rodada ${p.outUntilRound}` : ""}` }));
  return {
    short: rel ? `${dia.DIAS[rel.dia]}, ${shortDate(rel.data)} · ${dia.PERIODOS[rel.per]}` : `${career.seasonYear} · ${career.clubName}`,
    waiting: decisionsOf(career, today, coletiva),
    attention,
    groups: [...groups.values()].sort((a, b) => b.sort.localeCompare(a.sort)).map(({ key, label, items }) => ({ key, label, items })),
    counts,
  };
}
