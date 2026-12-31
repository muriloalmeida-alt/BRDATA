// Partida ao vivo (CAP04-T02 / referencias_anteriores/partida.png) — o que
// a tela mostra a partir do estado da ponte (adapters/match.ts). Rótulos
// fixos por tipo de evento ("Gol · B. Santos"), como a prancha — não o
// texto sorteado do feed atual. Só exibição: nenhuma regra de jogo aqui.
import type { MatchEvent, MatchSnapshot } from "../adapters/match.ts";
import { COMPETITION_NAME } from "./home.ts";
import { CUP_PHASE_LABEL } from "./table.ts";
import { buildLineup, shortName, type LineupModel } from "./lineup.ts";
import { positionLabel } from "./positions.ts";
import type { Career } from "./types.ts";

// player: o jogador do lance como link (decisão do Murilo, 12/11/2026) —
// o seu vai para a ficha; o do adversário, para o perfil no Mercado. O
// título termina com `player.label`.
export interface TimelinePlayer { label: string; href: string; mine: boolean }
export interface TimelineItem { key: string; minute: number; title: string; sub: string; kind: "gol-meu" | "gol" | "neutro" | "inicio"; player?: TimelinePlayer }
const LINKED = new Set(["gol", "amarelo", "vermelho", "lesao", "chance_perdida", "defesa", "penalty_missed"]);
export function eventPlayer(e: MatchEvent, oppId: string | number): TimelinePlayer | undefined {
  if (!e.jogadorId || !e.jogador || !LINKED.has(e.tipo)) return undefined;
  const id = encodeURIComponent(String(e.jogadorId));
  return { label: nm(e.jogador), mine: e.meu, href: e.meu ? `/elenco/ficha?id=${id}` : `/mercado/alvo?clube=${encodeURIComponent(String(oppId))}&id=${id}` };
}
export interface MatchModel {
  phase: MatchSnapshot["fase"];
  saved: boolean | null;
  kicker: string;
  home: { id: string; name: string }; away: { id: string; name: string };
  gh: number; ga: number;
  minute: string; period: string;
  last: null | { minute: number; title: string; sub: string; goal: boolean; mine: boolean };
  timeline: TimelineItem[];
  speed: 1 | 2;
  // SUBST-FIFA-001: `stops` = paradas (até 3 durante o jogo; o intervalo não gasta).
  subs: { used: number; total: number; stops: SubStops | null };
  // Fase 4 (P6/P5): linha do agregado na volta da Copa e, decidida, quem passou.
  cup: null | { aggregate: string | null; outcome: string | null };
  // PAUSA-EVENTO (15/11): faixa da Pausa aberta sozinha ("Jogo parado: …").
  stoppage: null | { key: string; lines: string[] };
}

// Lances que contam como "último evento", por importância: no mesmo
// minuto (o motor resolve 15' de cada vez), o gol vem antes do cartão.
const KEY_RANK: Record<string, number> = { gol: 6, vermelho: 5, penalty_missed: 4, lesao: 3, amarelo: 2, substituicao: 1 };
const rank = (t: string) => KEY_RANK[t] || 0;
const nm = (s: string | null) => (s ? shortName(s) : "");

function describe(e: MatchEvent, team: string): { title: string; sub: string } {
  switch (e.tipo) {
    case "gol": return { title: `${e.penalti ? "Gol de pênalti" : "Gol"} · ${nm(e.jogador)}`, sub: e.assistencia ? `${team} · assistência de ${nm(e.assistencia)}` : team };
    case "amarelo": return { title: `Cartão amarelo · ${nm(e.jogador)}`, sub: team };
    case "vermelho": return { title: `Cartão vermelho · ${nm(e.jogador)}`, sub: team };
    case "lesao": return { title: `Lesão · ${nm(e.jogador)}`, sub: team };
    case "substituicao": return { title: "Substituição", sub: `${team} · entra ${nm(e.entra)}, sai ${nm(e.sai)}` };
    case "chance_perdida": return { title: `Chance perdida · ${nm(e.jogador)}`, sub: team };
    case "defesa": return { title: `Finalização defendida · ${nm(e.jogador)}`, sub: team };
    case "penalty_awarded": return { title: "Pênalti marcado", sub: team };
    case "penalty_missed": return { title: `Pênalti perdido · ${nm(e.jogador)}`, sub: team };
    case "var_check": return { title: "Revisão do VAR", sub: team };
    // PARIDADE-CPU E1b: o técnico adversário muda a postura (intervalo).
    case "tatica": return { title: "Mudança tática", sub: e.texto ? `${team} ${e.texto}` : team };
    default: return { title: "Lance", sub: team };
  }
}

export function buildMatch(s: MatchSnapshot, competitionId?: string, competitionLabel?: string): MatchModel | null {
  if (!s.mandante || !s.visitante) return null;
  const mine = s.souMandante ? s.mandante : s.visitante;
  const opp = s.souMandante ? s.visitante : s.mandante;
  const kicker = s.contexto === "copa" && s.copa
    ? `Copa do Brasil · ${CUP_PHASE_LABEL[s.copa.fase] || s.copa.fase} · ${s.copa.perna === 2 ? "Volta" : "Ida"}`
    : s.contexto === "continental" && s.continental ? continentalKicker(s.continental)
    : s.contexto === "amistoso" ? "Amistoso"
    : `${competitionLabel || COMPETITION_NAME[competitionId || "brasileirao"] || "Competição"} · Rodada ${s.rodada}`;
  const events = s.eventos || [];
  const teamOf = (e: MatchEvent) => (e.meu ? mine.nome : opp.nome);
  // Mais recente primeiro; no mesmo minuto, o mais importante primeiro.
  const ordered = events.map((e, i) => ({ e, i })).sort((a, b) => (b.e.minuto - a.e.minuto) || (rank(b.e.tipo) - rank(a.e.tipo)) || (b.i - a.i));
  const timeline: TimelineItem[] = ordered.map(({ e, i }) => {
    const d = describe(e, teamOf(e));
    const kind: TimelineItem["kind"] = e.tipo === "gol" ? (e.meu ? "gol-meu" : "gol") : "neutro";
    const player = eventPlayer(e, opp.id);
    return { key: `e${i}`, minute: e.minuto, ...d, kind, ...(player ? { player } : {}) };
  });
  timeline.push({ key: "inicio", minute: 0, title: "Início da partida", sub: `${s.mandante.nome} × ${s.visitante.nome}`, kind: "inicio" });
  const lastKey = ordered.find(({ e }) => rank(e.tipo) > 0)?.e;
  const last = lastKey ? (() => {
    const team = teamOf(lastKey);
    const d = describe(lastKey, team);
    const goal = lastKey.tipo === "gol";
    return {
      minute: lastKey.minuto, goal, mine: lastKey.meu,
      title: goal ? `Gol do ${team}` : d.title.split(" · ")[0],
      sub: goal ? nm(lastKey.jogador) + (lastKey.penalti ? " (pênalti)" : "") : lastKey.tipo === "substituicao" ? `Entra ${nm(lastKey.entra)}, sai ${nm(lastKey.sai)}` : `${nm(lastKey.jogador)} · ${team}`,
    };
  })() : null;
  const phase = s.fase;
  return {
    phase, saved: s.gravada ?? null, kicker,
    home: { id: s.mandante.id, name: s.mandante.nome }, away: { id: s.visitante.id, name: s.visitante.nome },
    gh: s.gh || 0, ga: s.ga || 0,
    minute: `${s.minuto || 0}’`,
    period: phase === "encerrada" ? "Encerrado" : phase === "intervalo" ? "Intervalo" : s.segundoTempo ? "2º tempo" : "1º tempo",
    last, timeline,
    speed: s.velocidade === 2 ? 2 : 1,
    subs: { used: s.substituicoes?.usadas || 0, total: s.substituicoes?.total || 5, stops: stopsOf(s) },
    stoppage: stoppageOf(s),
    cup: s.contexto === "copa" && s.copa ? cupLine(s.copa, mine.nome, opp.nome, s.souMandante ? s.gh || 0 : s.ga || 0, s.souMandante ? s.ga || 0 : s.gh || 0)
      : s.contexto === "continental" && s.continental ? continentalLine(s.continental, mine.nome, opp.nome, s.souMandante ? s.gh || 0 : s.ga || 0, s.souMandante ? s.ga || 0 : s.gh || 0) : null,
  };
}

// MUNDO-001 (M9c): Libertadores / Sul-Americana.
export const CONTINENTAL_PHASE_LABEL: Record<string, string> = {
  fase_1: "Fase 1", fase_2: "Fase 2", fase_3: "Fase 3", primeira_fase: "1ª fase", grupos: "Fase de grupos", playoff: "Playoff",
  oitavas: "Oitavas de final", quartas: "Quartas de final", semifinal: "Semifinal", final: "Final",
  // UEFA (M10b)
  Q3: "3ª pré-eliminatória", PO: "Playoff de qualificação", liga: "Fase de liga", playoff_mata_mata: "Playoff",
};
export function continentalKicker(c: NonNullable<MatchSnapshot["continental"]>): string {
  const fase = CONTINENTAL_PHASE_LABEL[c.fase] || c.fase;
  const extra = c.fase === "grupos" && c.grupo ? `Grupo ${c.grupo}` : c.fase === "liga" && c.rodadaLiga ? `Rodada ${c.rodadaLiga}` : c.pernas === 2 && c.perna ? (c.perna === 2 ? "Volta" : "Ida") : c.neutro ? "Jogo único" : null;
  return [c.nomeCopa, fase, extra].filter(Boolean).join(" · ");
}
function continentalLine(c: NonNullable<MatchSnapshot["continental"]>, me: string, opp: string, my: number, their: number) {
  const aggregate = c.perna === 2 && c.ida ? `Agregado: ${me} ${c.ida.meus + my} × ${c.ida.deles + their} ${opp}` : null;
  const como = c.como === "penaltis" ? "Decidido nos pênaltis · " : c.como === "prorrogacao" ? "Decidido na prorrogação · " : "";
  const outcome = c.decidido ? `${como}${c.classificadoSouEu ? (c.fase === "final" ? `Campeão da ${c.nomeCopa}!` : "Classificado") : "Eliminado"}` : null;
  return aggregate || outcome ? { aggregate, outcome } : null;
}

// Agregado = ida + o placar atual da volta (do seu ponto de vista).
// P5: o jogo não guarda o placar da disputa de pênaltis, só quem passou.
function cupLine(c: NonNullable<MatchSnapshot["copa"]>, me: string, opp: string, my: number, their: number) {
  const aggregate = c.perna === 2 && c.ida ? `Agregado: ${me} ${c.ida.meus + my} × ${c.ida.deles + their} ${opp}` : null;
  const outcome = c.classificado ? `${c.penaltis ? "Decidido nos pênaltis · " : ""}Classificado: ${c.classificado}` : null;
  return aggregate || outcome ? { aggregate, outcome } : null;
}

// "Revisar time" (Pausa): a escalação AO VIVO vinda da ponte, desenhada
// pelo mesmo campo da Escalação (buildLineup) — só leitura.

// SUBST-001 (06/12): as vagas do seu time ao vivo — o jogador de linha que
// foi para o gol aparece na vaga do goleiro (índice 0 de toda formação), com a
// camisa de goleiro; expulso e quem saiu sem troca deixam a vaga vazia.
export function liveSlots<T extends { expulso?: boolean; foraDeCampo?: boolean; goleiroImprovisado?: boolean }>(titulares: (T | null)[]): (T | null)[] {
  const slots = titulares.map((p) => (p && !p.expulso && !p.foraDeCampo ? p : null));
  const gi = slots.findIndex((p) => !!p && !!p.goleiroImprovisado);
  if (gi > 0 && !slots[0]) { slots[0] = slots[gi]; slots[gi] = null; }
  return slots;
}

export function buildLiveLineup(s: MatchSnapshot): LineupModel | null {
  const esc = s.escalacao;
  if (!esc || s.rodada == null) return null;
  const players = [...esc.titulares, ...esc.banco].filter((p): p is NonNullable<typeof p> => !!p);
  const career: Career = {
    clubId: "", clubName: "", seasonYear: 0, currentRound: s.rodada, schedule: {}, standings: {},
    squad: players.map((p) => ({ id: p.id, name: p.nome, group: p.goleiroImprovisado ? "G" : p.grupo, overall: p.overall, status: p.status, outUntilRound: p.voltaRodada, condition: p.condicao, ...(p.camisa != null ? { camisa: p.camisa } : {}) })),
    lineup: { formation: esc.formacao, starters: liveSlots(esc.titulares).map((p) => (p ? p.id : null)), bench: esc.banco.map((p) => p.id) },
  };
  const l = buildLineup(career);
  // EXPULSAO (17/11): a vaga do expulso fica vazia, marcada com o nome dele.
  const expulsos = new Map(esc.titulares.map((p, i) => [i, p && p.expulso ? shortName(p.nome) : null] as const).filter(([, n]) => n));
  if (!expulsos.size) return l;
  return { ...l, rows: l.rows.map((row) => row.map((s) => (expulsos.has(s.index) ? { ...s, expelled: expulsos.get(s.index) } : s))) };
}

// Substituição ao vivo — mesmos universos da tela atual (openLiveSubModal):
// sai = qualquer titular em campo (menos o expulso: a vaga dele fica vazia,
// EXPULSAO 17/11); entra = reserva com status "ok".
// AJUSTES-007 (c): posição específica na troca (sem ela, o setor).
const GROUP_CODE: Record<string, string> = { G: "GOL", D: "DEF", M: "MEI", F: "ATA" };
const GROUP_LONG: Record<string, string> = { G: "Goleiro", D: "Defesa", M: "Meio-campo", F: "Ataque" };
export interface SubPlayer { id: string; name: string; short: string; group: "G" | "D" | "M" | "F"; pos: string; posName: string; overall: number; condition: number | null; status: string; camisa?: number | null }
export interface SubStops { used: number; total: number; free: boolean; open: boolean; canNow: boolean }
export function stopsOf(s: MatchSnapshot): SubStops | null {
  const p = s.substituicoes?.paradas;
  return p ? { used: p.usadas, total: p.total, free: p.livre, open: p.aberta, canNow: p.podeTrocar } : null;
}
// Linha do contador: "2 de 5 trocas · 1 de 3 paradas" (+ o intervalo).
export function subsLine(subs: { used: number; total: number; stops: SubStops | null }): string {
  const base = `${subs.used} de ${subs.total} trocas`;
  if (!subs.stops) return base;
  const st = subs.stops;
  return `${base} · ${st.used} de ${st.total} paradas${st.free ? " · no intervalo não gasta parada" : ""}`;
}
// Por que não dá para trocar agora (null = dá).
export function subsBlocked(subs: { used: number; total: number; stops: SubStops | null }): string | null {
  if (subs.used >= subs.total) return "Sem substituições disponíveis";
  if (subs.stops && !subs.stops.canNow) return "As 3 paradas para substituição já foram usadas";
  return null;
}
export interface SubModel { used: number; total: number; left: number; stops: SubStops | null; starters: SubPlayer[]; bench: SubPlayer[]; gone: SubPlayer[] }
export function buildSubs(s: MatchSnapshot): SubModel | null {
  const esc = s.escalacao;
  if (!esc) return null;
  const map = (p: NonNullable<typeof esc.titulares[number]>): SubPlayer => ({ id: p.id, name: p.nome, short: shortName(p.nome), group: p.grupo, pos: p.posicao || GROUP_CODE[p.grupo], posName: p.posicao ? positionLabel(p.posicao) : GROUP_LONG[p.grupo], overall: p.overall, condition: p.condicao, status: p.status, camisa: p.camisa ?? null });
  const used = s.substituicoes?.usadas || 0, total = s.substituicoes?.total || 5;
  const stops = stopsOf(s);
  return {
    used, total, left: stops && !stops.canNow ? 0 : Math.max(0, total - used), stops,
    starters: esc.titulares.filter((p): p is NonNullable<typeof p> => !!p && !p.expulso && !p.foraDeCampo).map(map),
    // SUBST-FIFA-001: quem saiu não volta (fica fora da lista de quem entra).
    bench: esc.banco.filter((p) => p.status === "ok" && !p.substituido).map(map),
    gone: esc.banco.filter((p) => p.substituido).map(map),
  };
}

// Resultado final (CAP04-T06, pranchas/02_resultados.png col. 1). Título e
// frase a partir do placar (sem avaliação de desempenho inventada); gols
// da partida em ordem de minuto.
export interface ResultModel {
  title: string; line: string;
  goals: { minute: number; scorer: string; team: string; mine: boolean; penalty: boolean }[];
}
export function buildResult(s: MatchSnapshot, competitionName: string): ResultModel | null {
  if (!s.mandante || !s.visitante) return null;
  const mine = s.souMandante ? s.mandante : s.visitante;
  const opp = s.souMandante ? s.visitante : s.mandante;
  const my = s.souMandante ? s.gh || 0 : s.ga || 0;
  const their = s.souMandante ? s.ga || 0 : s.gh || 0;
  const pts = s.contexto === "liga";
  const title = my > their ? `Vitória do ${mine.nome}.` : my < their ? `Derrota do ${mine.nome}.` : "Empate.";
  const line = my > their ? (pts ? `O ${mine.nome} venceu o ${opp.nome} e somou três pontos no ${competitionName}.` : `O ${mine.nome} venceu o ${opp.nome}.`)
    : my < their ? (pts ? `O ${mine.nome} perdeu para o ${opp.nome} e não pontuou nesta rodada.` : `O ${mine.nome} perdeu para o ${opp.nome}.`)
    : (pts ? `${mine.nome} e ${opp.nome} empataram: um ponto para cada lado.` : `${mine.nome} e ${opp.nome} empataram.`);
  const goals = (s.eventos || []).filter((e) => e.tipo === "gol")
    .map((e) => ({ minute: e.minuto, scorer: e.jogador ? shortName(e.jogador) : "", team: e.meu ? mine.nome : opp.nome, mine: e.meu, penalty: e.penalti }))
    .sort((a, b) => a.minute - b.minute);
  return { title, line, goals };
}

// PAUSA-EVENTO (15/11): o motivo da parada automática, uma linha por lance.
// `key` muda a cada parada (para a tela abrir a Pausa uma vez por parada).
export function stoppageOf(s: MatchSnapshot): MatchModel["stoppage"] {
  const p = s.paradaPor;
  if (!p || !p.length) return null;
  const lines = p.map((x) => `${x.jogador ? nm(x.jogador) : "Um jogador seu"} ${x.tipo === "lesao" ? "se lesionou" : "foi expulso"} (${x.minuto}’)`);
  // EXPULSAO (17/11): expulso não é reposto — o time segue com menos.
  const meus = s.expulsos?.meus || 0;
  if (p.some((x) => x.tipo === "vermelho") && meus > 0) lines.push(`Seu time joga com ${11 - meus - (s.foraSemTroca?.meus || 0)}, sem reposição`);
  return { key: p.map((x) => `${x.tipo}:${x.jogador}:${x.minuto}`).join("|"), lines };
}
