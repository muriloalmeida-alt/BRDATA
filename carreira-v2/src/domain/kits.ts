// CAMPO-004 — as cores dos dois times no campinho da partida.
//
// Regra (como no futebol de verdade):
// - o mandante joga com a cor principal (c1);
// - o visitante joga com a principal se ela não se confunde com a do
//   mandante; senão troca para a 2ª (c2) ou a 3ª (c3); se todas se
//   confundem, branco ou grafite (o que mais se afasta do mandante);
// - cada peça tem um aro numa cor do próprio time que se distingue do
//   preenchimento e do gramado (time verde não some na grama);
// - o número fica preto ou branco, o de maior contraste.
// Sem cores cadastradas, as cores do DS de antes (verde-limão/azul).
// Função pura e determinística: a mesma partida, as mesmas cores.

export interface Kit { fill: string; ring: string; text: string }
export interface KitTeam { c1?: string; c2?: string; c3?: string }

/** Cores do DS (tokens.css) para quem não tem cor cadastrada. */
export const FALLBACK_MINE: Kit = { fill: "#b4e64b", ring: "#0b1508", text: "#0b1508" };
export const FALLBACK_OPP: Kit = { fill: "#8fd0f7", ring: "#08182a", text: "#08182a" };
const GRASS = ["#1f6a36", "#237440"];
const WHITE = "#f5f7fa", DARK = "#1a1d23";

/** Diferença a partir da qual duas cores não se confundem em campo (ΔE76). */
export const CLASH = 38;
/** Mínimo para o aro se destacar do preenchimento e do gramado. */
const RING_MIN = 30;

function rgb(hex: string): [number, number, number] | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}
const valid = (c?: string | null): c is string => !!c && !!rgb(c);

function lab(hex: string): [number, number, number] {
  const lin = (rgb(hex) || [0, 0, 0]).map((v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  const [r, g, b] = lin;
  const x = (r * 0.4124 + g * 0.3576 + b * 0.1805) / 0.95047, y = r * 0.2126 + g * 0.7152 + b * 0.0722, z = (r * 0.0193 + g * 0.1192 + b * 0.9505) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}

/** Distância perceptual entre duas cores (ΔE76). */
export function colorDistance(a: string, b: string): number {
  const [l1, a1, b1] = lab(a), [l2, a2, b2] = lab(b);
  return Math.hypot(l1 - l2, a1 - a2, b1 - b2);
}

function luminance(hex: string): number {
  const [r, g, b] = (rgb(hex) || [0, 0, 0]).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a: string, b: string) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Preto ou branco sobre a cor, o de maior contraste. */
export const textOn = (fill: string) => (contrast(fill, "#0b0f14") >= contrast(fill, "#ffffff") ? "#0b0f14" : "#ffffff");

const nearGrass = (c: string) => GRASS.some((g) => colorDistance(c, g) < RING_MIN);

function kitWith(fill: string, team: KitTeam): Kit {
  const own = [team.c1, team.c2, team.c3].filter(valid);
  // O aro: uma cor do time que se distingue do preenchimento (e do gramado,
  // quando o preenchimento se confunde com ele); senão branco ou grafite.
  const ok = (c: string) => colorDistance(c, fill) >= RING_MIN && (!nearGrass(fill) || !nearGrass(c));
  const ring = own.find(ok) ?? (colorDistance(WHITE, fill) >= colorDistance(DARK, fill) ? WHITE : DARK);
  return { fill, ring, text: textOn(fill) };
}

/** As cores dos dois times. `home`/`away` pelo mando da partida. */
export function matchKits(home: KitTeam | null | undefined, away: KitTeam | null | undefined, mineIsHome: boolean): { home: Kit; away: Kit } {
  const fbHome = mineIsHome ? FALLBACK_MINE : FALLBACK_OPP, fbAway = mineIsHome ? FALLBACK_OPP : FALLBACK_MINE;
  const homeKit = home && valid(home.c1) ? kitWith(home.c1, home) : fbHome;
  if (!away || !valid(away.c1)) {
    // Sem cor do visitante: a do DS, desde que não se confunda com o mandante.
    const plain = (fill: string): Kit => ({ fill, ring: fill === WHITE ? DARK : WHITE, text: textOn(fill) });
    const away = [fbAway, fbHome, plain(WHITE), plain(DARK)].find((k) => colorDistance(k.fill, homeKit.fill) >= CLASH) ?? fbAway;
    return { home: homeKit, away };
  }
  const options = [away.c1, away.c2, away.c3].filter(valid);
  const fill = options.find((c) => colorDistance(c, homeKit.fill) >= CLASH)
    ?? (colorDistance(WHITE, homeKit.fill) >= colorDistance(DARK, homeKit.fill) ? WHITE : DARK);
  return { home: homeKit, away: kitWith(fill, away) };
}
