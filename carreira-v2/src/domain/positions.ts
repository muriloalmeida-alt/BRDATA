// POSICOES-001 (21/12/2026): posição natural + secundárias do atleta,
// lidas do motor (public/js/motor/posicoes.js). Aqui só o que a tela mostra.
import * as posicoes from "../../../public/js/motor/posicoes.js";
import type { Posicao } from "../../../public/js/motor/posicoes.js";
import type { PlayerGroup } from "./types.ts";

export type { Posicao };
export const POSICOES_LINHA: Posicao[] = ["ZAG", "LD", "LE", "VOL", "MC", "MD", "ME", "PD", "PE", "CA"];
const GROUP_NAME: Record<string, string> = { G: "Goleiro", D: "Defensor", M: "Meio-campo", F: "Atacante" };

type ComPosicao = { id: string | number; group: string; posicao?: string; posicoesSec?: string[]; posicoesExtras?: string[]; at?: number[] };

/** Nome da posição natural ("Lateral direito"); sem dados, o nome do setor. */
export function positionName(p: ComPosicao | null | undefined): string {
  if (!p) return "";
  const n = posicoes.posicoesDe(p).natural;
  return n ? posicoes.rotulo(n) : GROUP_NAME[p.group] || "";
}
/** Sigla da posição natural ("LD"). */
export function positionCode(p: ComPosicao | null | undefined): string {
  return (p && posicoes.posicoesDe(p).natural) || "";
}
/** Secundárias por extenso ("Meia direita, Zagueiro"), ou "" se não tiver. */
export function secondaryNames(p: ComPosicao | null | undefined): string {
  return p ? posicoes.posicoesDe(p).secundarias.map((x) => posicoes.rotulo(x)).join(", ") : "";
}
/** Filtro por posição: setor (G/D/M/F) ou posição (natural ou secundária). */
export function matchesPosition(p: ComPosicao, pos: string): boolean {
  if (pos === "todas") return true;
  if (pos === "G" || pos === "D" || pos === "M" || pos === "F") return p.group === (pos as PlayerGroup);
  return posicoes.todasDe(p).includes(pos as Posicao);
}
export const positionLabel = (pos: string): string => posicoes.rotulo(pos);
export { posicoes };
