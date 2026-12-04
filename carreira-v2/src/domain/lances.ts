// CAMPO-001, etapa 4 — os lances no campinho: a coreografia de cada tipo
// (gol, pênalti, chance, defesa, escanteio, falta), o texto do destaque e o
// placar/feed "da tela", que acompanham a cena (EVT-03). Funções puras: os
// lances chegam prontos do motor (motor/destaques.js) pela ponte; aqui só se
// decide como mostrar.
import type { Lance, MatchSnapshot } from "../adapters/match.ts";
import { BEATS_PER_BLOCK, blockBeats, blockProgress, rng, sceneAt, sceneOfBeat, smooth, type Beat, type BeatOpts, type Restart, type Scene, type SceneInput, type TeamInput } from "./pitchscene.ts";
import { shortName } from "./lineup.ts";

/** Ponto do lance (0 a 1) em que a bola entra ou a cobrança sai: é ali que o
 *  placar e o feed mudam na tela. O mesmo do motor (destaques.js). */
// O ponto (0 a 1) em que o desfecho acontece no campo: a bola entra (gol),
// a cobrança sai (pênalti), o chute sai pela linha (ataque), o goleiro
// defende (defesa), a bola vai à bandeirinha (escanteio), sai a falta
// (falta). Antes disso, nem o feed, nem o placar, nem o destaque contam o
// desfecho (EVT-03, CAMPO-003). Espelho de motor/destaques.js.
export const LANCE_CLIMAX: Record<Lance["tipo"], number> = { gol: 0.5, penalti: 0.55, ataque: 0.76, defesa: 0.74, escanteio: 0.5, falta: 0.5 };
/** Pênalti: o instante em que o juiz marca (o cobrador já foi derrubado). */
export const PENALTI_MARCADO = 0.3;
const climaxOf = (l: Lance) => LANCE_CLIMAX[l.tipo] ?? LANCE_CLIMAX.falta;
/** Quando cada evento do lance entra na tela (a marcação do pênalti antes da cobrança). */
const revealOf = (l: Lance, k: number) => (l.tipo === "penalti" && k === 0 && l.eventos.length > 1 ? PENALTI_MARCADO : climaxOf(l));

interface Key { t: number; beat: Beat; opts?: BeatOpts }
type Side = "mine" | "opp";

// ---------- quem é quem ----------

function pieceKey(team: TeamInput, side: Side, id: string | null, name: string | null): string | null {
  const live = team.slots.filter((p): p is NonNullable<typeof p> => !!p);
  if (id) { const p = live.find((x) => x.id === id); if (p) return `${side}:${p.id}`; }
  if (name) { const same = live.filter((x) => x.name === name); if (same.length === 1) return `${side}:${same[0].id}`; }
  return null;
}
// Sem ID (dado antigo ou lance sem autor): a vaga mais plausível para a cena,
// sem publicar nome inferido (MOV-03).
function plausibleShooter(team: TeamInput, side: Side): string | null {
  const order = ["F", "M", "D"] as const;
  for (const g of order) { const p = [...team.slots].reverse().find((x) => x && x.group === g); if (p) return `${side}:${p.id}`; }
  return null;
}

// ---------- coreografias ----------

/** Lado do lance (−1 esquerda, +1 direita da tela), estável por partida e lance. */
const sideOf = (seed: string, l: Lance) => (rng(`${seed}|lance|${l.id}`)() < 0.5 ? -1 : 1);

/** Onde o lance termina (é de onde o jogo recomeça): saída de bola depois de
 *  gol, bola com o goleiro, ou a sobra afastada depois do escanteio. */
export function lanceEnd(seed: string, l: Lance): Beat {
  const A: Side = l.meu ? "mine" : "opp", D: Side = l.meu ? "opp" : "mine";
  if (l.convertido) return { poss: D, bd: 0.5, bx: 0.5, kickoff: true };
  if (l.tipo === "escanteio") return { poss: D, bd: D === "mine" ? 0.32 : 0.68, bx: 0.5 + sideOf(seed, l) * 0.2, kickoff: false };
  return { poss: D, bd: D === "mine" ? 0.07 : 0.93, bx: 0.5, kickoff: false };
}

/** As batidas-chave de um lance, do ponto em que o jogo estava (`start`). */
export function lanceKeys(input: SceneInput, l: Lance, start: Beat): Key[] {
  const A: Side = l.meu ? "mine" : "opp";
  const team = A === "mine" ? input.mine : input.opp;
  const bdOf = (a: number) => (A === "mine" ? a : 1 - a);
  const gy = A === "mine" ? 0 : 1; // a meta atacada, na tela
  const s = A === "mine" ? 1 : -1; // da meta para o campo
  const r = rng(`${input.seed}|lance|${l.id}`);
  const side = r() < 0.5 ? -1 : 1; // o mesmo de sideOf
  const beat = (a: number, bx: number, poss: Side = A): Beat => ({ poss, bd: bdOf(a), bx, kickoff: false });
  const shooter = pieceKey(team, A, l.jogadorId, l.jogador) ?? plausibleShooter(team, A);
  const assister = pieceKey(team, A, l.assistenciaId, l.assistencia);
  const net = (dx: number) => ({ x: 0.5 + dx, y: gy + s * 0.004 });
  const end = lanceEnd(input.seed, l);
  const k0: Key = { t: 0, beat: start };
  switch (l.tipo) {
    case "gol": {
      const shot = beat(0.85, 0.5 + side * 0.1);
      return [k0,
        { t: 0.2, beat: beat(0.7, 0.5 + side * 0.28), opts: { holder: assister ?? shooter } },
        { t: 0.38, beat: shot, opts: { holder: shooter } },
        { t: LANCE_CLIMAX.gol, beat: shot, opts: { holder: shooter, ball: net(side * 0.035) } },
        { t: 0.84, beat: shot, opts: { holder: shooter, ball: net(side * 0.035) } },
        { t: 1, beat: end }];
    }
    case "penalti": {
      const spot = { x: 0.5, y: gy + s * (11 / 105) };
      const set = { kind: "penalty" as const, team: A, spot, taker: shooter };
      const out = l.convertido ? net(side * 0.05) : { x: 0.5 + side * 0.035, y: gy + s * 0.022 };
      return [k0,
        { t: 0.18, beat: beat(0.86, 0.5 + side * 0.12), opts: { holder: shooter } },
        { t: 0.34, beat: beat(0.86, 0.5), opts: { set } },
        { t: 0.47, beat: beat(0.86, 0.5), opts: { set } },
        { t: LANCE_CLIMAX.penalti, beat: beat(0.86, 0.5), opts: { set, ball: out } },
        { t: 0.86, beat: beat(0.86, 0.5), opts: { set, ball: out } },
        { t: 1, beat: end }];
    }
    case "ataque": {
      const shot = beat(0.84, 0.5 + side * 0.14);
      return [k0,
        { t: 0.3, beat: beat(0.72, 0.5 + side * 0.28) },
        { t: 0.55, beat: shot, opts: { holder: shooter } },
        { t: 0.76, beat: shot, opts: { holder: shooter, ball: { x: 0.5 + side * 0.17, y: gy + s * 0.003 } } },
        { t: 1, beat: end }];
    }
    case "defesa": {
      const shot = beat(0.84, 0.5 + side * 0.12);
      return [k0,
        { t: 0.3, beat: beat(0.72, 0.5 + side * 0.28) },
        { t: 0.55, beat: shot, opts: { holder: shooter } },
        { t: 0.74, beat: shot, opts: { holder: shooter, ball: { x: 0.5 + side * 0.03, y: gy + s * 0.035 } } },
        { t: 1, beat: end }];
    }
    case "escanteio": {
      const shot = beat(0.84, 0.5 + side * 0.12);
      const flag = { x: side < 0 ? 0.015 : 0.985, y: gy + s * 0.004 };
      const set = { kind: "corner" as const, team: A, spot: flag };
      return [k0,
        { t: 0.16, beat: beat(0.72, 0.5 + side * 0.28) },
        { t: 0.3, beat: shot, opts: { holder: shooter } },
        { t: 0.4, beat: shot, opts: { holder: shooter, ball: { x: 0.5 + side * 0.04, y: gy + s * 0.03 } } },
        { t: 0.5, beat: shot, opts: { holder: shooter, ball: flag } },
        { t: 0.62, beat: beat(0.88, flag.x), opts: { set } },
        { t: 0.72, beat: beat(0.88, flag.x), opts: { set } },
        { t: 0.84, beat: beat(0.88, flag.x), opts: { set, ball: { x: 0.5, y: gy + s * 0.1 } } },
        { t: 1, beat: end }];
    }
    case "falta":
    default: {
      const a = 0.68 + r() * 0.08;
      const spot = { x: 0.5 + side * (0.1 + r() * 0.18), y: 1 - bdOf(a) };
      const set = { kind: "freekick" as const, team: A, spot };
      return [k0,
        { t: 0.2, beat: beat(a - 0.05, spot.x) },
        { t: 0.34, beat: beat(a, spot.x) },
        { t: 0.5, beat: beat(a, spot.x), opts: { set } },
        { t: 0.66, beat: beat(a, spot.x), opts: { set } },
        { t: 0.84, beat: beat(a, spot.x), opts: { set, ball: { x: 0.5 + side * 0.05, y: gy + s * 0.002 } } },
        { t: 1, beat: end }];
    }
  }
}

function lerpScene(a: Scene, b: Scene, frac: number): Scene {
  if (frac <= 0) return a;
  if (frac >= 1) return b;
  const byKey = new Map(a.pieces.map((p) => [p.key, p]));
  const lerp = (u: number, v: number) => u + (v - u) * frac;
  return {
    pieces: b.pieces.map((p) => { const o = byKey.get(p.key); return o ? { ...p, x: lerp(o.x, p.x), y: lerp(o.y, p.y) } : p; }),
    ball: { x: lerp(a.ball.x, b.ball.x), y: lerp(a.ball.y, b.ball.y) },
    possession: frac < 0.5 ? a.possession : b.possession,
    kickoff: b.kickoff && frac >= 0.5,
  };
}

/** A cena no instante `t` (0 a 1) de um lance. Movimento reduzido: um estado
 *  parado por batida-chave, sem deslizar (UI-05). */
export function lanceSceneAt(input: SceneInput, l: Lance, t: number, start: Beat, reduce = false): Scene {
  const keys = lanceKeys(input, l, start);
  const tt = Math.max(0, Math.min(1, t));
  let k = 0;
  while (k < keys.length - 2 && tt >= keys[k + 1].t) k++;
  const a = keys[k], b = keys[k + 1];
  const sa = sceneOfBeat(input, a.beat, a.opts);
  if (reduce) return tt >= b.t ? sceneOfBeat(input, b.beat, b.opts) : sa;
  const frac = smooth(Math.max(0, Math.min(1, (tt - a.t) / Math.max(1e-6, b.t - a.t))));
  return lerpScene(sa, sceneOfBeat(input, b.beat, b.opts), frac);
}

// ---------- encadeamento com os blocos ----------

/** O recomeço de cada bloco: onde terminou o último lance do bloco anterior. */
export function restartOf(seed: string, lances: Lance[] | undefined): Restart {
  return (block) => {
    const prev = (lances || []).filter((l) => l.bloco === block - 1);
    return prev.length ? lanceEnd(seed, prev[prev.length - 1]) : null;
  };
}

/** De onde um lance começa: o fim do lance anterior do mesmo bloco ou o fim
 *  do próprio bloco. */
export function lanceStart(input: SceneInput, lances: Lance[], l: Lance, mineIsHome: boolean): Beat {
  const same = lances.filter((x) => x.bloco === l.bloco);
  const i = same.findIndex((x) => x.id === l.id);
  if (i > 0) return lanceEnd(input.seed, same[i - 1]);
  return blockBeats(input.seed, Math.max(0, Math.min(5, l.bloco)), mineIsHome, restartOf(input.seed, lances))[BEATS_PER_BLOCK];
}

// ---------- o que está na tela ----------

export interface PresentationNow { lance: Lance; t: number; index: number; total: number; running: boolean; ms: number }

/** O lance em apresentação agora (ou null) e o ponto dele. */
export function presentationNow(snap: MatchSnapshot, now: number): PresentationNow | null {
  const a = snap.apresentacao;
  if (!a || !snap.lances || snap.fase === "encerrada") return null;
  const lance = snap.lances.find((l) => l.id === a.ids[a.atual]);
  if (!lance) return null;
  const ms = a.ms || 1;
  const running = a.desde != null && snap.fase === "jogando";
  const t = a.desde != null ? (now - a.desde) / ms : a.decorrido != null ? a.decorrido / ms : 0;
  return { lance, t: Math.max(0, Math.min(1, t)), index: a.atual, total: a.ids.length, running, ms };
}

/** A cena do instante atual: o lance em apresentação ou o bloco. */
export function matchScene(input: SceneInput, snap: MatchSnapshot, now: number, reduce = false): Scene {
  const scene = sceneOfMatch(input, snap, now, reduce);
  // CAMPO-006: no 2º tempo os times trocam de lado (o campo gira 180°).
  return secondHalf(snap, now) ? flipScene(scene) : scene;
}

/** O bloco que está na tela agora: o do lance em apresentação ou o do bloco
 *  (parado, o último jogado). */
export function blockOnScreen(snap: MatchSnapshot, now: number): number {
  const p = presentationNow(snap, now);
  return p ? p.lance.bloco : blockProgress(snap.bloco, now).block;
}

/** 2º tempo na tela (blocos 3 a 5: 45' a 90'). No intervalo, ainda o 1º. */
export function secondHalf(snap: MatchSnapshot, now: number): boolean {
  return blockOnScreen(snap, now) >= 3;
}

/** O campo girado 180°: quem atacava para cima passa a atacar para baixo. */
export function flipScene(s: Scene): Scene {
  return { ...s, pieces: s.pieces.map((p) => ({ ...p, x: 1 - p.x, y: 1 - p.y })), ball: { x: 1 - s.ball.x, y: 1 - s.ball.y } };
}

function sceneOfMatch(input: SceneInput, snap: MatchSnapshot, now: number, reduce: boolean): Scene {
  const mineIsHome = !!snap.souMandante;
  const lances = snap.lances || [];
  const p = presentationNow(snap, now);
  if (p) return lanceSceneAt(input, p.lance, p.t, lanceStart(input, lances, p.lance, mineIsHome), reduce);
  const b = snap.bloco;
  const restart = restartOf(input.seed, lances);
  let { block, t } = blockProgress(b, now);
  // Nenhum bloco correndo depois de um bloco com lances: o fim do último lance.
  if (b && b.desde == null && b.decorrido == null && b.indice > 0) {
    const last = lances.filter((l) => l.bloco === b.indice - 1).pop();
    if (last) return sceneOfBeat(input, lanceEnd(input.seed, last));
  }
  if (reduce) t = Math.floor(t * BEATS_PER_BLOCK) / BEATS_PER_BLOCK;
  return sceneAt(input, block, t, mineIsHome, restart);
}

/**
 * O snapshot "da tela" (EVT-03): durante a fila de lances, os gols e os
 * eventos de lances ainda não mostrados ficam de fora do placar e do feed; o
 * gol entra quando a bola entra (LANCE_CLIMAX). Fora da fila (e ao pular,
 * encerrar ou retomar), é o oficial. `next`: quando a tela muda de novo
 * sozinha (o próximo gol), para reler sem laço de quadros.
 */
export function visualSnapshot(snap: MatchSnapshot, now: number): { snap: MatchSnapshot; next: number | null; hidden: number } {
  const p = presentationNow(snap, now);
  const a = snap.apresentacao;
  if (!p || !a || !snap.lances) return { snap, next: null, hidden: 0 };
  const hide = new Set<number>();
  const ofLances = new Set<number>();
  let next: number | null = null;
  // O 1º evento do lance mais cedo ainda sem desfecho na tela: os outros
  // eventos do bloco que vêm depois dele esperam (CAMPO-003).
  let firstPending = Infinity;
  a.ids.forEach((id, i) => {
    const l = snap.lances!.find((x) => x.id === id);
    if (!l) return;
    l.eventos.forEach((e, k) => {
      ofLances.add(e);
      const r = revealOf(l, k);
      if (i < a.atual || (i === a.atual && p.t >= r)) return;
      hide.add(e);
      if (i === a.atual && p.running && a.desde != null) { const at = a.desde + r * p.ms + 5; if (next == null || at < next) next = at; }
    });
    const done = i < a.atual || (i === a.atual && p.t >= climaxOf(l));
    if (!done && l.eventos.length) firstPending = Math.min(firstPending, ...l.eventos);
  });
  const evs = snap.eventos || [];
  const end = a.fimEventos ?? null;
  if (end != null && Number.isFinite(firstPending)) {
    for (let e = firstPending + 1; e < Math.min(end, evs.length); e++) if (!ofLances.has(e)) hide.add(e);
  }
  if (!hide.size) return { snap, next, hidden: 0 };
  let gh = snap.gh || 0, ga = snap.ga || 0;
  evs.forEach((e, i) => {
    if (!hide.has(i) || e.tipo !== "gol") return;
    const homeScored = e.meu === !!snap.souMandante;
    if (homeScored) gh--; else ga--;
  });
  return { snap: { ...snap, gh: Math.max(0, gh), ga: Math.max(0, ga), eventos: evs.filter((_, i) => !hide.has(i)) }, next, hidden: hide.size };
}

// ---------- o texto do destaque ----------

export interface LanceBanner { title: string; sub: string; tone: "gol-meu" | "gol" | "neutro"; goal: "top" | "bottom" | null }

/** Camisa de um atleta do lance (pela escalação ao vivo dos dois times). */
function camisaOf(snap: MatchSnapshot, mine: boolean, id: string | null, name: string | null): number | null {
  const list = mine ? [...(snap.escalacao?.titulares || []), ...(snap.escalacao?.banco || [])] : [...(snap.adversario?.titulares || []), ...(snap.adversario?.banco || [])];
  const live = list.filter((p): p is NonNullable<typeof p> => !!p);
  const p = (id && live.find((x) => x.id === id)) || (name ? live.filter((x) => x.nome === name).length === 1 ? live.find((x) => x.nome === name) : null : null);
  return p ? p.camisa ?? null : null;
}

export function lanceBanner(snap: MatchSnapshot, l: Lance, t: number, mineName: string, oppName: string): LanceBanner {
  const team = l.meu ? mineName : oppName;
  const who = (mine: boolean, id: string | null, name: string | null) => {
    if (!name) return null;
    const n = camisaOf(snap, mine, id, name);
    return `${n != null ? `${n} · ` : ""}${shortName(name)}`;
  };
  const autor = who(l.meu, l.jogadorId, l.jogador);
  const after = t >= climaxOf(l);
  const goal = l.meu ? "top" : "bottom";
  const scoredTone = l.meu ? "gol-meu" as const : "gol" as const;
  // CAMPO-003: até o desfecho acontecer no campo, o destaque não o conta
  // (todo lance começa como um ataque; o pênalti aparece quando é marcado).
  if (l.tipo === "penalti" ? t < PENALTI_MARCADO : !after) return { title: "Ataque perigoso", sub: team, tone: "neutro", goal: null };
  switch (l.tipo) {
    case "gol":
      return { title: "GOL!", sub: [autor, team, l.var ? "VAR confirma" : null].filter(Boolean).join(" · "), tone: scoredTone, goal };
    case "penalti":
      if (!after) return { title: `Pênalti para o ${team}`, sub: autor ? `${autor} na cobrança` : "Cobrança", tone: "neutro", goal: null };
      return l.convertido
        ? { title: "GOL! De pênalti", sub: [autor, team, l.var ? "VAR confirma" : null].filter(Boolean).join(" · "), tone: scoredTone, goal }
        : { title: "Pênalti perdido", sub: [autor, team].filter(Boolean).join(" · "), tone: "neutro", goal: null };
    case "ataque":
      return { title: "Chance perdida", sub: [autor, team].filter(Boolean).join(" · "), tone: "neutro", goal: null };
    case "defesa":
      return { title: "Defesa do goleiro", sub: autor ? `Chute de ${autor} · ${team}` : team, tone: "neutro", goal: null };
    case "escanteio":
      return { title: `Escanteio para o ${team}`, sub: autor ? `Depois da defesa no chute de ${autor}` : "Depois da defesa do goleiro", tone: "neutro", goal: null };
    case "falta":
    default: {
      const card = l.cartao === "vermelho" ? "vermelho" : "amarelo";
      const faltoso = who(!l.meu, l.faltosoId, l.faltoso);
      return { title: `Falta para o ${team}`, sub: faltoso ? `Cartão ${card} para ${faltoso}` : `Cartão ${card}`, tone: "neutro", goal: null };
    }
  }
}
