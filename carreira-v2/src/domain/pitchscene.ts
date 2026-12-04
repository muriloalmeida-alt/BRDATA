// CAMPO-001, etapa 3 — a cena do campinho da partida ao vivo. Funções puras
// e determinísticas: a mesma partida, o mesmo bloco e o mesmo instante dão
// sempre as mesmas posições. Só apresentação: não lê nem muda nada do motor
// (placar, eventos e escalações chegam prontos pela ponte).
//
// Coordenadas da tela: x de 0 (esquerda) a 1 (direita), y de 0 (topo) a 1
// (base). O seu time ataca para cima; o adversário, para baixo, espelhado
// (o lado direito dele aparece à esquerda da tela) — CAM-04.
//
// Referencial do time: profundidade d (0 = a própria linha de fundo, 1 = a
// do adversário) e lateral w (−1 = o lado esquerdo do time, +1 = o direito).
//
// Movimento (MOV-01..03): cada bloco de 15' é contado por uma sequência de
// "batidas" (posse e posição da bola) sorteadas de forma determinística;
// entre uma batida e a seguinte, as peças deslizam (interpolação suave).
// A posse desloca o bloco, cada função tem a sua faixa e o seu corredor, e
// a bola fica sempre com um atleta do time que tem a posse.
import { FORMATIONS } from "./lineup.ts";
import type { PlayerGroup } from "./types.ts";

export type Role = "GK" | "CB" | "FB" | "WBD" | "WBM" | "DM" | "CM" | "WM" | "AM" | "SS" | "ST" | "CF" | "W";
export interface PiecePlayer { id: string; name: string; camisa: number | null; group: PlayerGroup }
export interface TeamInput { formation: string | null; slots: (PiecePlayer | null)[] }
export interface SceneInput { seed: string; mine: TeamInput; opp: TeamInput }
export interface ScenePiece { key: string; team: "mine" | "opp"; id: string; name: string; camisa: number | null; gk: boolean; role: Role; label: string; x: number; y: number }
export interface Scene { pieces: ScenePiece[]; ball: { x: number; y: number }; possession: "mine" | "opp"; kickoff: boolean }

// ---------- funções e posições-base ----------

const ROLE_OF_LABEL: Record<string, Role> = {
  GOL: "GK", ZAG: "CB", "LAT D": "FB", "LAT E": "FB", VOL: "DM", MEI: "CM", "MEI D": "WM", "MEI E": "WM",
  "MEIA D": "AM", "MEIA C": "AM", "MEIA E": "AM", ENGANCHE: "AM", "SEGUNDO ATA": "SS", ATA: "ST", "CENTROAV.": "CF",
  "PONTA D": "W", "PONTA E": "W",
};
// Rótulo por extenso da função (texto acessível e identificação da peça).
export const ROLE_WORD: Record<Role, string> = {
  GK: "goleiro", CB: "zagueiro", FB: "lateral", WBD: "ala", WBM: "ala", DM: "volante", CM: "meia", WM: "meia aberto",
  AM: "meia ofensivo", SS: "segundo atacante", ST: "atacante", CF: "centroavante", W: "ponta",
};
const GROUP_ROLE: Record<PlayerGroup, Role> = { G: "GK", D: "CB", M: "CM", F: "ST" };

// Profundidade na saída de bola (campo próprio, d ≤ 0,48).
const KICK_D: Record<Role, number> = { GK: 0.04, CB: 0.17, FB: 0.19, WBD: 0.21, DM: 0.27, WBM: 0.3, CM: 0.33, WM: 0.34, AM: 0.4, W: 0.43, SS: 0.43, ST: 0.46, CF: 0.47 };
// Largura das funções de corredor.
const SIDE_W: Partial<Record<Role, number>> = { FB: 0.8, WBD: 0.86, WBM: 0.88, WM: 0.76, W: 0.84, AM: 0.52 };
// Quanto a linha acompanha a bola (profundidade) e o lado da bola (lateral).
const FOLLOW_D: Record<Role, number> = { GK: 0.06, CB: 0.52, FB: 0.58, WBD: 0.64, WBM: 0.78, DM: 0.6, CM: 0.66, WM: 0.64, AM: 0.6, W: 0.56, SS: 0.56, ST: 0.5, CF: 0.5 };
const FOLLOW_W: Record<Role, number> = { GK: 0.18, CB: 0.2, FB: 0.22, WBD: 0.22, WBM: 0.24, DM: 0.34, CM: 0.36, WM: 0.28, AM: 0.32, W: 0.18, SS: 0.3, ST: 0.26, CF: 0.24 };
// Com a bola: quem apoia por fora sobe mais; sem a bola: o bloco recua.
const PUSH: Record<Role, number> = { GK: 0, CB: 0.02, FB: 0.09, WBD: 0.1, WBM: 0.13, DM: 0.02, CM: 0.04, WM: 0.05, AM: 0.04, W: 0.06, SS: 0.04, ST: 0.04, CF: 0.05 };
const DROP: Record<Role, number> = { GK: 0, CB: 0.03, FB: 0.04, WBD: 0.05, WBM: 0.07, DM: 0.04, CM: 0.05, WM: 0.06, AM: 0.06, W: 0.06, SS: 0.05, ST: 0.04, CF: 0.02 };

export interface SlotGeo { role: Role; label: string; d: number; w: number }

// Lateral de quem joga por dentro: distribui os do mesmo papel pelo centro,
// na ordem das vagas (que vai da direita para a esquerda, como na Escalação).
const CENTRAL_SPREAD: Record<number, number[]> = { 1: [0], 2: [0.28, -0.28], 3: [0.42, 0, -0.42], 4: [0.54, 0.18, -0.18, -0.54] };

/** Posições-base (saída de bola) das vagas de uma formação. Sem a formação
 *  (dado antigo), monta pelas posições amplas dos jogadores. */
export function formationGeometry(formation: string | null, groups: (PlayerGroup | null)[] = []): SlotGeo[] {
  const spec = formation && FORMATIONS[formation]
    ? FORMATIONS[formation].map(([g, label]) => ({ g, label }))
    : groups.map((g) => ({ g: g || "M", label: "" }));
  const roles: Role[] = spec.map(({ g, label }) => {
    let r = ROLE_OF_LABEL[label] || GROUP_ROLE[g];
    if (label.startsWith("ALA")) r = g === "D" ? "WBD" : "WBM";
    return r;
  });
  const sideOf = (label: string) => (/ D$/.test(label) ? 1 : / E$/.test(label) ? -1 : 0);
  // Centrais do mesmo papel (e do mesmo grupo amplo) dividem o centro.
  const centralKey = (i: number) => `${roles[i]}`;
  const centrals = new Map<string, number[]>();
  spec.forEach(({ label }, i) => {
    if (roles[i] === "GK" || sideOf(label) !== 0) return;
    const k = centralKey(i);
    centrals.set(k, [...(centrals.get(k) || []), i]);
  });
  return spec.map(({ label }, i) => {
    const role = roles[i];
    const side = sideOf(label);
    let w = 0;
    if (role !== "GK") {
      if (side) w = side * (SIDE_W[role] ?? 0.6);
      else {
        const list = centrals.get(centralKey(i)) || [i];
        const spread = CENTRAL_SPREAD[Math.min(list.length, 4)] || [0];
        w = spread[Math.min(list.indexOf(i), spread.length - 1)] ?? 0;
        if (role === "CB" && list.length === 3) w *= 1.08; // três zagueiros cobrem o centro todo
      }
    }
    return { role, label, d: KICK_D[role], w };
  });
}

// ---------- sorteio determinístico ----------

export function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
export function rng(seed: string): () => number {
  let a = hash(seed) || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- batidas (posse e bola) ----------

export const BEATS_PER_BLOCK = 8;
/** Uma batida: quem tem a bola e onde ela está. `bd` é a profundidade da bola
 *  no referencial do SEU time (0 = sua meta, 1 = a meta adversária). */
export interface Beat { poss: "mine" | "opp"; bd: number; bx: number; kickoff: boolean }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

/** Quem dá a saída em cada tempo: o mandante no 1º, o visitante no 2º. */
function kickoffBeat(block: number, mineIsHome: boolean): Beat {
  const homeKicks = block < 3;
  return { poss: homeKicks === mineIsHome ? "mine" : "opp", bd: 0.5, bx: 0.5, kickoff: true };
}

/** As batidas de um bloco (BEATS_PER_BLOCK + 1 estados, do início ao fim).
 *  Encadeadas: o bloco começa onde o anterior terminou, salvo a saída de bola
 *  (início de cada tempo). */
/** Recomeço de um bloco depois dos lances do bloco anterior (etapa 4): a
 *  batida em que o último lance terminou (saída de bola depois de gol, tiro
 *  de meta, bola com o goleiro...). null: segue de onde o bloco anterior
 *  terminou. */
export type Restart = (block: number) => Beat | null;

export function blockBeats(seed: string, block: number, mineIsHome = true, restart?: Restart): Beat[] {
  const after = block === 0 || block === 3 ? null : restart?.(block) ?? null;
  const start = block === 0 || block === 3 ? kickoffBeat(block, mineIsHome)
    : after ? { ...after }
    : { ...blockBeats(seed, block - 1, mineIsHome, restart)[BEATS_PER_BLOCK], kickoff: false };
  const r = rng(`${seed}|bloco${block}`);
  const out: Beat[] = [start];
  let cur = start;
  for (let k = 1; k <= BEATS_PER_BLOCK; k++) {
    const fwd = cur.poss === "mine" ? 1 : -1; // sentido do ataque de quem tem a bola, no seu referencial
    const deep = cur.poss === "mine" ? cur.bd : 1 - cur.bd; // quanto quem tem a bola já avançou
    const keep = cur.kickoff ? 1 : deep > 0.82 ? 0.38 : 0.72;
    let next: Beat;
    if (r() < keep) {
      // Segue com a bola: avança e muda de corredor (às vezes inverte o jogo).
      const step = 0.06 + r() * 0.16;
      const bx = r() < 0.2 ? clamp(1 - cur.bx + (r() - 0.5) * 0.1, 0.1, 0.9) : clamp(cur.bx + (r() - 0.5) * 0.42, 0.1, 0.9);
      next = { poss: cur.poss, bd: clamp(cur.bd + fwd * step, 0.06, 0.94), bx, kickoff: false };
    } else {
      // Perde a bola (desarme, interceptação ou finalização para fora): o
      // outro time sai de perto de onde ela estava.
      const poss = cur.poss === "mine" ? "opp" : "mine";
      const back = deep > 0.82 ? 0.16 + r() * 0.12 : 0.02 + r() * 0.06; // tiro de meta/defesa recomeça mais atrás
      next = { poss, bd: clamp(cur.bd - fwd * back, 0.06, 0.94), bx: clamp(cur.bx + (r() - 0.5) * 0.2, 0.1, 0.9), kickoff: false };
    }
    out.push(next);
    cur = next;
  }
  return out;
}

// ---------- posições ----------

const FIELD_W = 68, FIELD_L = 105; // metros (para a distância mínima)
const MIN_GAP = 4.2;

interface Placed { key: string; team: "mine" | "opp"; p: PiecePlayer; geo: SlotGeo; x: number; y: number }

function toScreen(team: "mine" | "opp", d: number, w: number): { x: number; y: number } {
  const x = 0.5 + (team === "mine" ? w : -w) * 0.44;
  const y = team === "mine" ? 1 - d : d;
  return { x: clamp(x, 0.04, 0.96), y: clamp(y, 0.025, 0.975) };
}

function placeTeam(team: "mine" | "opp", input: TeamInput, beat: Beat): Placed[] {
  const geo = formationGeometry(input.formation, input.slots.map((p) => (p ? p.group : null)));
  const poss = beat.poss === team;
  // A bola no referencial deste time.
  const bt = team === "mine" ? beat.bd : 1 - beat.bd;
  const bw = team === "mine" ? (beat.bx - 0.5) / 0.44 : -(beat.bx - 0.5) / 0.44;
  const out: Placed[] = [];
  input.slots.forEach((p, i) => {
    const g = geo[i];
    if (!p || !g) return; // vaga vazia (expulsão): sem peça
    let d: number, w: number;
    if (beat.kickoff) { d = g.d; w = g.w; }
    else if (g.role === "GK") {
      d = clamp(0.035 + 0.07 * bt, 0.025, 0.12);
      w = clamp(0.22 * bw, -0.2, 0.2);
    } else {
      d = g.d * 1.32 + FOLLOW_D[g.role] * (bt - 0.45) + (poss ? PUSH[g.role] : -DROP[g.role]);
      d = clamp(d, 0.07, 0.93);
      w = g.w * (poss ? 1.04 : 0.8) + FOLLOW_W[g.role] * bw;
      w = clamp(w, -0.98, 0.98);
    }
    const s = toScreen(team, d, w);
    out.push({ key: `${team}:${p.id}`, team, p, geo: g, x: s.x, y: s.y });
  });
  return out;
}

function separate(all: Placed[], fixed: Set<string>) {
  for (let it = 0; it < 4; it++) {
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      const dx = (b.x - a.x) * FIELD_W, dy = (b.y - a.y) * FIELD_L;
      const dist = Math.hypot(dx, dy);
      if (dist >= MIN_GAP) continue;
      const push = (MIN_GAP - dist) / 2;
      const ux = dist > 1e-6 ? dx / dist : (i % 2 ? 1 : -1), uy = dist > 1e-6 ? dy / dist : 0;
      const fa = fixed.has(a.key) ? 0 : fixed.has(b.key) ? 2 : 1;
      const fb = fixed.has(b.key) ? 0 : fixed.has(a.key) ? 2 : 1;
      a.x = clamp(a.x - (ux * push * fa) / FIELD_W, 0.03, 0.97); a.y = clamp(a.y - (uy * push * fa) / FIELD_L, 0.02, 0.98);
      b.x = clamp(b.x + (ux * push * fb) / FIELD_W, 0.03, 0.97); b.y = clamp(b.y + (uy * push * fb) / FIELD_L, 0.02, 0.98);
    }
  }
}

/** Bola parada (etapa 4): quem ataca (`team`) e onde. */
export interface SetPiece { kind: "penalty" | "corner" | "freekick"; team: "mine" | "opp"; spot: { x: number; y: number }; taker?: string | null }
/** Ajustes de uma batida de lance (etapa 4): o portador escolhido, a bola
 *  fora do pé (em voo, na rede, com o goleiro) e a bola parada. */
export interface BeatOpts { holder?: string | null; ball?: { x: number; y: number } | null; set?: SetPiece | null }

const roleRank: Record<Role, number> = { CB: 0, CF: 1, ST: 2, SS: 3, AM: 4, DM: 5, CM: 6, WBD: 7, FB: 8, WM: 9, WBM: 10, W: 11, GK: 99 };

/** Bola parada: arruma as peças envolvidas (ficam fixas na separação). */
function arrangeSetPiece(sp: SetPiece, mine: Placed[], opp: Placed[], fixed: Set<string>): Placed | null {
  const atk = sp.team === "mine" ? mine : opp, def = sp.team === "mine" ? opp : mine;
  const gy = sp.team === "mine" ? 0 : 1; // a meta atacada
  const s = sp.team === "mine" ? 1 : -1; // da meta para o campo
  const at = (p: Placed, x: number, y: number) => { p.x = clamp(x, 0.03, 0.97); p.y = clamp(y, 0.01, 0.99); fixed.add(p.key); };
  const outfield = (t: Placed[]) => t.filter((p) => p.geo.role !== "GK");
  const near = (t: Placed[], x: number, y: number) => [...t].sort((a, b) => Math.hypot((a.x - x) * FIELD_W, (a.y - y) * FIELD_L) - Math.hypot((b.x - x) * FIELD_W, (b.y - y) * FIELD_L));
  const takerOf = () => (sp.taker && atk.find((p) => p.key === sp.taker && p.geo.role !== "GK")) || near(outfield(atk), sp.spot.x, sp.spot.y)[0] || null;
  const gk = def.find((p) => p.geo.role === "GK");
  if (gk) at(gk, 0.5, gy + s * 0.012);
  const taker = takerOf();
  if (sp.kind === "penalty") {
    // Só o cobrador e o goleiro dentro da área; os demais na entrada dela.
    const edge = 0.19;
    const inBox = [...atk, ...def].filter((p) => p !== taker && p.geo.role !== "GK" && (p.y - gy) * s < edge + 0.02);
    inBox.sort((a, b) => a.x - b.x).forEach((p, i, arr) => at(p, 0.14 + (0.72 * (i + 0.5)) / Math.max(arr.length, 1), gy + s * (edge + 0.012 * (i % 2))));
    if (taker) at(taker, sp.spot.x, sp.spot.y + s * 0.022);
    return taker;
  }
  if (sp.kind === "corner") {
    const spots: [number, number][] = [[0.4, 0.07], [0.5, 0.095], [0.6, 0.07], [0.45, 0.13], [0.56, 0.125]];
    const runners = outfield(atk).filter((p) => p !== taker).sort((a, b) => roleRank[a.geo.role] - roleRank[b.geo.role]).slice(0, spots.length);
    runners.forEach((p, i) => at(p, spots[i][0], gy + s * spots[i][1]));
    const markers = near(outfield(def), 0.5, gy + s * 0.1).slice(0, runners.length);
    markers.forEach((p, i) => at(p, spots[i][0] + 0.045, gy + s * (spots[i][1] - 0.028)));
    if (taker) at(taker, sp.spot.x < 0.5 ? 0.045 : 0.955, sp.spot.y + s * 0.03);
    return taker;
  }
  // Falta: barreira de três a 9,15 m, entre a bola e o centro da meta.
  const dx = (0.5 - sp.spot.x) * FIELD_W, dy = (gy - sp.spot.y) * FIELD_L;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  const cx = sp.spot.x + (ux * 9.15) / FIELD_W, cy = sp.spot.y + (uy * 9.15) / FIELD_L;
  near(outfield(def), cx, cy).slice(0, 3).forEach((p, i) => at(p, cx + ((i - 1) * -uy * 4.6) / FIELD_W, cy + ((i - 1) * ux * 4.6) / FIELD_L));
  if (taker) at(taker, sp.spot.x - (ux * 2.2) / FIELD_W, sp.spot.y - (uy * 2.2) / FIELD_L);
  return taker;
}

/** A cena de uma batida: as 22 (ou menos) peças e a bola com um portador.
 *  `opts` (lances, etapa 4): portador escolhido, bola fora do pé, bola parada. */
export function sceneOfBeat(input: SceneInput, beat: Beat, opts?: BeatOpts): Scene {
  const mine = placeTeam("mine", input.mine, beat);
  const opp = placeTeam("opp", input.opp, beat);
  const all = [...mine, ...opp];
  const bx = beat.bx, by = 1 - beat.bd;
  const holders = beat.poss === "mine" ? mine : opp;
  const fixed = new Set<string>();
  let ball = { x: bx, y: by };
  if (opts?.set) {
    arrangeSetPiece(opts.set, mine, opp, fixed);
    ball = { ...opts.set.spot };
    if (opts.ball) ball = { ...opts.ball };
  } else if (opts?.holder && all.some((p) => p.key === opts.holder)) {
    // Portador escolhido pelo lance (autor do gol, do chute, goleiro...).
    const c = all.find((p) => p.key === opts.holder)!;
    c.x = c.x + (bx - c.x) * 0.9;
    c.y = c.y + (by - c.y) * 0.9;
    fixed.add(c.key);
    const ahead = c.team === "mine" ? -1 : 1;
    ball = opts.ball ? { ...opts.ball } : { x: c.x, y: clamp(c.y + ahead * 0.018, 0.01, 0.99) };
  } else if (opts?.ball) {
    ball = { ...opts.ball };
  } else if (beat.kickoff) {
    ball = { x: 0.5, y: 0.5 };
    // Quem dá a saída fica junto da bola, no próprio campo.
    const kicker = [...holders].filter((h) => h.geo.role !== "GK").sort((a, b) => Math.abs(a.y - 0.5) - Math.abs(b.y - 0.5) || Math.abs(a.x - 0.5) - Math.abs(b.x - 0.5))[0];
    if (kicker) { kicker.x = 0.5; kicker.y = beat.poss === "mine" ? 0.52 : 0.48; fixed.add(kicker.key); }
  } else {
    // A bola fica com o atleta do time da posse mais perto dela; ele vai até ela.
    const outfield = holders.filter((h) => h.geo.role !== "GK" || (beat.poss === "mine" ? beat.bd < 0.12 : beat.bd > 0.88));
    const pool = outfield.length ? outfield : holders;
    const carrier = pool.reduce<Placed | null>((best, h) => {
      const dist = Math.hypot((h.x - bx) * FIELD_W, (h.y - by) * FIELD_L);
      return !best || dist < Math.hypot((best.x - bx) * FIELD_W, (best.y - by) * FIELD_L) ? h : best;
    }, null);
    if (carrier) {
      carrier.x = carrier.x + (bx - carrier.x) * 0.8;
      carrier.y = carrier.y + (by - carrier.y) * 0.8;
      fixed.add(carrier.key);
      const ahead = carrier.team === "mine" ? -1 : 1;
      ball = { x: carrier.x, y: clamp(carrier.y + ahead * 0.018, 0.01, 0.99) };
    }
  }
  separate(all, fixed);
  return {
    pieces: all.map((a) => ({ key: a.key, team: a.team, id: a.p.id, name: a.p.name, camisa: a.p.camisa, gk: a.geo.role === "GK", role: a.geo.role, label: a.geo.label, x: a.x, y: a.y })),
    ball, possession: beat.poss, kickoff: beat.kickoff,
  };
}

export const smooth = (f: number) => f * f * (3 - 2 * f);

/** A cena no instante `t` (0 a 1) do bloco `block`. Peças que existem nas
 *  duas batidas deslizam; quem acabou de entrar aparece já no lugar. */
export function sceneAt(input: SceneInput, block: number, t: number, mineIsHome = true, restart?: Restart): Scene {
  const beats = blockBeats(input.seed, clamp(Math.floor(block), 0, 5), mineIsHome, restart);
  const f = clamp(t, 0, 1) * BEATS_PER_BLOCK;
  const k = Math.min(BEATS_PER_BLOCK - 1, Math.floor(f));
  const frac = smooth(clamp(f - k, 0, 1));
  const a = sceneOfBeat(input, beats[k]);
  if (frac <= 0) return a;
  const b = sceneOfBeat(input, beats[k + 1]);
  if (frac >= 1) return b;
  const byKey = new Map(a.pieces.map((p) => [p.key, p]));
  const lerp = (u: number, v: number) => u + (v - u) * frac;
  return {
    pieces: b.pieces.map((p) => { const o = byKey.get(p.key); return o ? { ...p, x: lerp(o.x, p.x), y: lerp(o.y, p.y) } : p; }),
    ball: { x: lerp(a.ball.x, b.ball.x), y: lerp(a.ball.y, b.ball.y) },
    possession: frac < 0.5 ? a.possession : b.possession,
    kickoff: a.kickoff && frac < 0.5,
  };
}

/** Em que bloco e em que ponto dele a cena está, pelo estado do bloco da
 *  ponte. Sem bloco correndo (pausa, intervalo, destaque): parada no ponto
 *  em que ficou — o fim do bloco anterior ou a fração já jogada. */
export function blockProgress(b: { indice: number; desde: number | null; decorrido: number | null; ms: number | null } | null | undefined, now: number): { block: number; t: number } {
  if (!b) return { block: 0, t: 0 };
  const ms = b.ms || 1;
  if (b.desde != null) return { block: Math.min(b.indice, 5), t: clamp((now - b.desde) / ms, 0, 1) };
  if (b.decorrido != null) return { block: Math.min(b.indice, 5), t: clamp(b.decorrido / ms, 0, 1) };
  // Nenhum bloco correndo: o início do jogo, ou o fim do último bloco jogado.
  return b.indice <= 0 ? { block: 0, t: 0 } : { block: Math.min(b.indice - 1, 5), t: 1 };
}
