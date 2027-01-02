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
  // HOME-REDESIGN-005: "Quarta, 29 de abril de 2026", "Manhã" e "Jogo em 4 dias".
  fullDate: string; period: string; countdown: string | null;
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
  let countdown: string | null = null;
  if (next) {
    const n = dia.diasEntre(rel.data, next);
    if (n === 0) { sub = `${per} · dia de jogo`; matchDay = true; countdown = "Jogo hoje"; }
    else if (n > 0) { sub = `${per} · ${n} ${n === 1 ? "dia" : "dias"} para o jogo`; countdown = n === 1 ? "Jogo amanhã" : `Jogo em ${n} dias`; }
  }
  const decisions = decisionsOf(career, rel.data, coletiva);
  const feed = career.newsFeed || [];
  const headlines = feed.slice(0, 5).map((n, i) => ({ key: `h${i}`, title: n.texto, mine: !!n.mine, meta: n.dt ? shortDate(n.dt) : n.round != null ? `Rodada ${n.round}` : "" }));
  return {
    title: dia.rotuloData(rel.data),
    sub,
    fullDate: `${dia.rotuloData(rel.data)} de ${rel.data.slice(0, 4)}`, period: per, countdown,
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
// HOME-NOTICIAS-002 (R03): cada item tem chave estável (não o índice da
// lista), turno quando existe, um rótulo editorial curto e, ao abrir, só o
// que o save tem de real: o desfecho da decisão daquele dia e um atalho.
export interface NewsLink { to: string; label: string }
export interface NewsDayItem {
  key: string; title: string; meta: string; mine: boolean; cat: NewsFilter; level: "decisao" | "atencao" | "info";
  label: string; turn: string | null; body: string | null; link: NewsLink | null; dt: string | null;
}
export interface NewsDayModel {
  short: string;
  today: string | null;
  waiting: DayDecision[];
  attention: { id: string; text: string }[];
  groups: { key: string; label: string; items: NewsDayItem[] }[];
  counts: Record<NewsFilter, number>;
}
// Hash curto e determinístico do texto (chave estável da notícia).
function hashText(t: string): string {
  let h = 2166136261;
  for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(36);
}
const MEDICO = /^(lesao|grave|leve|desfalque|goleiro_improvisado)$/;
// Rótulo editorial (subcategoria de Clube quando couber), sem taxonomia nova.
export function newsLabel(type: string | undefined, cat: NewsFilter): string {
  const t = String(type || "");
  if (MEDICO.test(t)) return "Médico";
  if (t === "comissao") return "Comissão";
  if (t === "saf") return "SAF";
  if (t === "diretoria") return "Diretoria";
  return NEWS_FILTERS.find((f) => f.id === cat)?.label || "Clube";
}
// O atalho real da notícia (um só), quando há destino útil.
export function newsLink(type: string | undefined, cat: NewsFilter, level: NewsDayItem["level"], mine: boolean): NewsLink | null {
  if (MEDICO.test(String(type || "")) || (mine && level === "atencao" && cat === "clube")) return { to: "/elenco", label: "Ver elenco" };
  if (cat === "mercado") return { to: "/mercado", label: "Ver mercado" };
  if (cat === "competicoes") return { to: "/tabela", label: "Ver tabela" };
  return null;
}
// O desfecho da decisão do diário do dia da notícia (só dias passados: a de
// hoje já está na "Decisão do dia").
function dailyOutcome(career: Career, dt: string | null, title: string, today: string | null): string | null {
  const d = career.diario;
  if (!dt || dt === today || !d || !Array.isArray(d.dias)) return null;
  const e = d.dias.find((x) => x.data === dt && x.noticia && x.noticia.titulo === title);
  if (!e || e.livre) return null;
  const r = e.decisao.resposta;
  if (r) return `${r.por === "comissao" ? "Decidido pela comissão" : "Decidido por você"}: ${r.rotulo}.${r.efeito ? ` ${r.efeito}` : ""}`;
  if (e.decisao.outra) return `Você decidiu em outro módulo: ${e.decisao.outra.texto}.`;
  return null;
}
const MESES_CAPS = MESES_CURTOS;
export function groupLabel(dt: string, today: string | null): string {
  const d = today ? dia.diasEntre(dt, today) : 99;
  const [, mm, dd] = dt.split("-").map(Number);
  const curta = `${String(dd).padStart(2, "0")} ${MESES_CAPS[mm - 1]}`;
  return d === 0 ? `Hoje · ${curta}` : d === 1 ? `Ontem · ${curta}` : dia.rotuloData(dt);
}
// A data do jogo de uma rodada desta temporada (calendário real), para
// datar as notícias da rodada que só guardam o número dela.
function roundDate(career: Career, round: number | undefined, season: number | undefined): string | null {
  const cal = career.calendar;
  if (round == null || !cal || !Array.isArray(cal.weeks) || season !== career.seasonYear) return null;
  const wi = cal.weeks.findIndex((w) => w.r === round);
  if (wi < 0 || wi > cal.idx) return null;
  const seg = dia.segundaDaSemana(career, wi);
  return seg ? dia.somarDias(seg, dia.DIA_DO_JOGO.dia) : null;
}
export function buildNewsDay(career: Career, filter: NewsFilter, coletiva = false): NewsDayModel {
  const rel = dia.relogio(career);
  const today = rel ? rel.data : null;
  type Row = NewsDayItem & { round: number | null; order: number; pe: number };
  const all: Row[] = [];
  const seen = new Map<string, number>();
  const stable = (base: string) => { const n = seen.get(base) || 0; seen.set(base, n + 1); return n ? `${base}~${n}` : base; };
  const turn = (pe: number | undefined) => (pe != null && dia.PERIODOS[pe] ? dia.PERIODOS[pe] : null);
  (career.newsFeed || []).forEach((n, i) => {
    const cat = dia.categoriaDaNoticia(n) as NewsFilter;
    const mine = !!n.mine;
    const dt = n.dt || roundDate(career, n.round, n.seasonYear);
    all.push({
      key: stable(`n:${n.dt || (n.round != null ? `r${n.round}` : "")}:${hashText(n.texto)}`), title: n.texto,
      meta: [mine ? "Seu clube" : null, n.type ? NEWS_TAG[n.type] : null].filter(Boolean).join(" · "), mine, cat, level: "info",
      label: newsLabel(n.type, cat), turn: turn(n.pe), body: [n.resumo || null, mine ? dailyOutcome(career, n.dt || null, n.texto, today) : null].filter(Boolean).join(" ") || null, // AJUSTES-007 (d): o resumo do motor, quando houver
      link: newsLink(n.type, cat, "info", mine), dt, round: n.round ?? null, order: i, pe: n.pe ?? -1,
    });
  });
  ((career as { notifications?: { text: string; type?: string; dt?: string; pe?: number; id?: string; ts?: number }[] }).notifications || []).forEach((a, i) => {
    const cat = dia.categoriaDaNoticia({ type: a.type, mine: true }) as NewsFilter;
    const level = dia.nivelDoAviso(a) as NewsDayItem["level"];
    all.push({
      key: a.id || stable(`a:${a.dt || ""}:${hashText(a.text)}`), title: a.text, meta: "Aviso", mine: true, cat, level,
      label: newsLabel(a.type, cat), turn: turn(a.pe), body: null, link: newsLink(a.type, cat, level, true),
      dt: a.dt || null, round: null, order: 1000 + i, pe: a.pe ?? -1,
    });
  });
  const decs = ocorrencias.decisoes(career);
  const diarias = dailyHistory(career);
  const counts = { todas: all.length, clube: 0, mercado: 0, competicoes: 0, mundo: 0, decisoes: decs.length + diarias.length } as Record<NewsFilter, number>;
  all.forEach((x) => { counts[x.cat]++; });
  const dec = (key: string, title: string, meta: string, level: NewsDayItem["level"], dt: string | null, order: number): Row =>
    ({ key, title, meta, mine: true, cat: "decisoes", level, label: "Decisões", turn: null, body: null, link: null, dt, round: null, order, pe: -1 });
  const shown: Row[] = filter === "decisoes"
    ? [
      ...diarias.map((x, i) => dec(x.key, x.title, x.meta, "info", x.dt, i)),
      ...decs.map((o, i) => dec(o.id, o.texto, decisionOutcome(o, today), o.estado === "aberta" ? "decisao" : "info", o.dt, 500 + i)),
    ]
    : filter === "todas" ? all : all.filter((x) => x.cat === filter);
  const groups = new Map<string, { key: string; label: string; rows: Row[]; sort: string }>();
  for (const x of shown) {
    let key: string, label: string, sort: string;
    if (x.dt) { key = x.dt; sort = x.dt; label = groupLabel(x.dt, today); }
    else if (x.round != null) { key = `r${x.round}`; label = `Rodada ${x.round}`; sort = `0000-r${String(x.round).padStart(3, "0")}`; }
    else { key = "antes"; label = "Antes"; sort = "0000"; }
    if (!groups.has(key)) groups.set(key, { key, label, rows: [], sort });
    groups.get(key)!.rows.push(x);
  }
  // Dentro do dia: turno mais recente primeiro; empate pela ordem do feed (estável).
  const strip = ({ round: _r, order: _o, pe: _p, ...it }: Row): NewsDayItem => it;
  const attention = (career.squad || [])
    .filter((p) => p.status === "contundido" || p.status === "suspenso")
    .map((p) => ({ id: p.id, text: `${p.name} · ${p.status === "contundido" ? "lesionado" : "suspenso"}${p.outUntilRound != null ? ` · volta na rodada ${p.outUntilRound}` : ""}` }));
  return {
    short: rel ? `${dia.DIAS[rel.dia]}, ${shortDate(rel.data)} · ${dia.PERIODOS[rel.per]}` : `${career.seasonYear} · ${career.clubName}`,
    today,
    waiting: decisionsOf(career, today, coletiva),
    attention,
    groups: [...groups.values()].sort((a, b) => b.sort.localeCompare(a.sort))
      .map(({ key, label, rows }) => ({ key, label, items: rows.slice().sort((a, b) => b.pe - a.pe || a.order - b.order).map(strip) })),
    counts,
  };
}

// HOME-NOTICIAS-002 (R04): até duas notícias do seu clube, de hoje (ou de
// ontem, como o jogo da véspera), abrem sozinhas. Prioridade: atenção
// (lesão, suspensão, prazo) → mercado → competições → demais do clube com
// desfecho; hoje antes de ontem. Só abre o que tem algo a mostrar; nunca a
// manchete que já está no topo (exclude). Determinístico.
export function pickHighlights(news: NewsDayModel, exclude: string[] = []): string[] {
  if (!news.today) return [];
  const ontem = dia.somarDias(news.today, -1);
  const rank = (it: NewsDayItem) => (it.level === "atencao" || it.label === "Médico" ? 1 : it.cat === "mercado" ? 2 : it.cat === "competicoes" ? 3 : it.body ? 4 : 9);
  return news.groups
    .filter((g) => g.key === news.today || g.key === ontem)
    .flatMap((g) => g.items.map((it, i) => ({ it, i, d: g.key === news.today ? 0 : 1, r: rank(it) })))
    .filter(({ it, r }) => it.mine && r < 9 && (it.body || it.link) && !exclude.includes(it.title))
    .sort((a, b) => a.d - b.d || a.r - b.r || a.i - b.i)
    .slice(0, 2)
    .map(({ it }) => it.key);
}
// R04: no máximo duas abertas; abrir uma terceira fecha a aberta há mais tempo.
export function toggleOpen(open: string[], key: string, max = 2): string[] {
  if (open.includes(key)) return open.filter((k) => k !== key);
  const next = [...open, key];
  return next.length > max ? next.slice(next.length - max) : next;
}

// HOME-REDESIGN-005 (HOME-05): a data do próximo jogo no cartão.
export function matchDateLabel(iso: string | null, today: string | null): string | null {
  if (!iso) return null;
  const n = today ? dia.diasEntre(today, iso) : null;
  if (n === 0) return "Hoje";
  if (n === 1) return "Amanhã";
  const d = new Date(`${iso}T12:00:00Z`);
  const [, m, dd] = iso.split("-").map(Number);
  return `${dia.DIAS[(d.getUTCDay() + 6) % 7].slice(0, 3)}, ${String(dd).padStart(2, "0")} ${MESES_CURTOS[m - 1]}`;
}
// HOME-REDESIGN-005 (HOME-06): as últimas notícias do resumo da Home. Do
// histórico "Todas", mais novas primeiro; sem a manchete que já está na
// decisão do dia (exclude) e sem repetir o mesmo placar do mesmo dia com
// outra redação (fica a primeira; o histórico completo guarda todas).
export interface HomeNewsItem extends NewsDayItem { when: string }
const PLACAR = /(\d+)\s*(?:×|x)\s*(\d+)/i;
export function homeNews(news: NewsDayModel, exclude: string[] = [], max = 8): HomeNewsItem[] {
  const out: HomeNewsItem[] = [];
  for (const g of news.groups) {
    const placares = new Set<string>();
    for (const it of g.items) {
      if (out.length >= max) return out;
      // As decisões (com a origem "Decidido por…") ficam no histórico.
      if (exclude.includes(it.title) || it.cat === "decisoes") continue;
      const p = it.title.match(PLACAR);
      if (p && it.cat === "competicoes") {
        const k = `${p[1]}-${p[2]}`;
        if (placares.has(k)) continue;
        placares.add(k);
      }
      const when = !it.dt ? g.label : news.today && it.dt === news.today ? "Hoje" : news.today && it.dt === dia.somarDias(news.today, -1) ? "Ontem" : shortDate(it.dt);
      // HOME-03: no Início a origem só aparece quando importa (a comissão).
      const body = it.body ? it.body.replace(/(^|\s)Decidido por você:\s*/, "$1") : it.body;
      out.push({ ...it, body, when });
    }
  }
  return out;
}
// Total do histórico completo ("Ver todas (N)").
export function newsTotal(news: NewsDayModel): number { return news.counts.todas; }

// ---------- INICIO-NOTICIAS-001: forma de avançar e o diário do clube ----------
// R1: a forma de avançar (preferência da conta) e o destino do motor.
export type AdvanceMode = "dia" | "decisao" | "partida" | "data";
export const ADVANCE_MODES: { id: AdvanceMode; title: string; sub: string }[] = [
  { id: "dia", title: "Um dia", sub: "Vai ao dia seguinte e abre as notícias dele" },
  { id: "decisao", title: "Próxima decisão", sub: "Para na primeira decisão que pede você" },
  { id: "partida", title: "Próxima partida", sub: "Segue até o pré-jogo, com as paradas obrigatórias" },
  { id: "data", title: "Até uma data", sub: "Segue até a data escolhida, mesmo depois de pausas" },
];
export const MODE_DEST: Record<AdvanceMode, "dia" | "evento" | "partida" | "data"> = { dia: "dia", decisao: "evento", partida: "partida", data: "data" };
export const isAdvanceMode = (v: unknown): v is AdvanceMode => v === "dia" || v === "decisao" || v === "partida" || v === "data";
export const modeTitle = (m: AdvanceMode) => ADVANCE_MODES.find((x) => x.id === m)!.title;

// O destino de "Até uma data" guardado no save (null: sem destino ou já chegou).
export function savedTarget(career: Career): { date: string; reached: boolean } | null {
  const d = career.avanco && career.avanco.destino;
  if (!d) return null;
  const rel = dia.relogio(career);
  return { date: d, reached: !!rel && d <= rel.data };
}
// O rótulo do botão de avançar para o modo (sem modo: "Avançar").
export function advanceLabel(mode: AdvanceMode | null, career: Career): string {
  if (!mode) return "Avançar";
  if (mode === "dia") return "Avançar um dia";
  if (mode === "decisao") return "Ir à próxima decisão";
  if (mode === "partida") return "Ir à próxima partida";
  const t = savedTarget(career);
  return t && !t.reached ? `Avançar até ${shortDate(t.date)}` : "Definir nova data";
}

// R3: a notícia do clube e a decisão de hoje (motor/diario.js).
export interface DailyOption { id: string; label: string; effect: string }
export interface DailyModel {
  date: string; headline: string; origin: "evento" | "boletim" | "livre"; integrated: boolean;
  // DIARIO-RITMO-004: dia sem decisão (fechado; o avanço passa direto).
  free: boolean;
  title: string | null; question: string; options: DailyOption[];
  answer: { label: string; by: "tecnico" | "comissao" | "auto"; effect: string | null } | null;
  other: string | null; closed: boolean; route: string | null; key: string | null; match: boolean; delegated: boolean;
  // VISUAL-001: a opção que a comissão escolheria (decisão delegável).
  suggested: string | null;
}
// VISUAL-001: o efeito da opção em um chip ("Moral +12"), lido do texto do
// motor; sem número de moral, sem chip.
export function effectChip(effect: string | null | undefined): { label: string; tone: "up" | "down" } | null {
  if (!effect || !/moral/i.test(effect)) return null;
  const m = /\(([+\-−])(\d+)\)/.exec(effect);
  if (m) return m[1] === "+" ? { label: `Moral +${m[2]}`, tone: "up" } : { label: `Moral −${m[2]}`, tone: "down" };
  if (/moral (sobe)/i.test(effect)) return { label: "Moral ▲", tone: "up" };
  if (/moral (cai|desce)/i.test(effect) && !/quebrada, a moral cai/i.test(effect)) return { label: "Moral ▼", tone: "down" };
  return null;
}
export function buildDaily(career: Career): DailyModel | null {
  const rel = dia.relogio(career);
  const d = career.diario;
  if (!rel || !d || !Array.isArray(d.dias)) return null;
  const e = d.dias.find((x) => x.data === rel.data);
  if (!e) return null;
  const dec = e.decisao;
  const r = dec.resposta;
  return {
    date: e.data, headline: e.noticia.titulo, origin: e.noticia.origem, integrated: !dec.titulo, free: !!e.livre,
    title: dec.titulo, question: dec.pergunta,
    options: dec.opcoes.map((o) => ({ id: o.id, label: o.rotulo, effect: o.efeito })),
    answer: r ? { label: r.rotulo, by: r.por, effect: r.efeito } : null,
    other: dec.outra ? dec.outra.texto : null,
    closed: !!(r || dec.outra), route: dec.rota || null, key: dec.chave || null, match: !!e.jogo, delegated: !!d.delegar && !!dec.delegavel,
    suggested: dec.delegavel && dec.padrao && dec.opcoes.some((o) => o.id === dec.padrao) ? dec.padrao : null,
  };
}
// O histórico das decisões do diário (Notícias → filtro Decisões).
export function dailyHistory(career: Career): { key: string; title: string; meta: string; dt: string }[] {
  const d = career.diario;
  if (!d || !Array.isArray(d.dias)) return [];
  return d.dias.filter((e) => !e.livre).map((e) => {
    const r = e.decisao.resposta;
    const quem = r ? (r.por === "comissao" ? "Decidido pela comissão" : "Decidido por você") : e.decisao.outra ? "Você decidiu em outro módulo" : "Aguardando você";
    return { key: e.decisao.id, title: e.decisao.titulo || e.noticia.titulo, meta: [quem, r ? r.rotulo : null, r && r.efeito ? r.efeito : null].filter(Boolean).join(" · "), dt: e.data };
  });
}
