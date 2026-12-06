// Tipos de public/js/motor/substituicao.js (SUBST-001, 06/12/2026).
export interface LineupLike { starters: (string | null)[]; bench: string[] }
export interface PlayerLike { id: string; name?: string; group: string; status?: string | null; overall?: number; def?: number }
export interface LiveLike { finished?: boolean; subsUsed?: number; subsBonus?: number; expulsos?: string[]; foraSemTroca?: string[]; goleiroImprovisado?: string | null; cpuXI?: PlayerLike[]; cpuBench?: PlayerLike[]; cpuSubs?: number; cpuVagas?: (string | null)[]; expulsosCpu?: number; cpuForaSemTroca?: number; cpuGoleiroImprovisado?: string | null }
export type Pendencia = { tipo: "lesao"; id: string; goleiro: boolean } | { tipo: "goleiro" };
export function emCampo(lm: LiveLike, lineup: LineupLike, squad: PlayerLike[]): PlayerLike[];
export function goleiroImprovisadoAtivo(lm: LiveLike, lineup: LineupLike, squad: PlayerLike[]): boolean;
export function subsRestantes(lm: LiveLike, max: number): number;
export function reservasDisponiveis(lineup: LineupLike, squad: PlayerLike[]): PlayerLike[];
export function pendencias(lm: LiveLike, lineup: LineupLike, squad: PlayerLike[]): Pendencia[];
export function opcoes(lm: LiveLike, lineup: LineupLike, squad: PlayerLike[], max: number): { restam: number; podeTrocar: boolean; podeTrocarGoleiro: boolean };
export function sairSemTroca(lm: LiveLike, lineup: LineupLike, squad: PlayerLike[], id: string, max: number): string | null;
export function irParaOGol(lm: LiveLike, lineup: LineupLike, squad: PlayerLike[], id: string, max: number): string | null;
export function reservaPara(sai: PlayerLike, reservas: PlayerLike[]): PlayerLike | null;
export function linhaQueSai(jogadores: PlayerLike[]): PlayerLike | null;
export function linhaParaOGol(jogadores: PlayerLike[]): PlayerLike | null;
export function resolverPelaComissao(lm: LiveLike, lineup: LineupLike, squad: PlayerLike[], max: number, trocar: (sai: string, entra: string) => string | null): { tipo: string; sai?: string; entra?: string; id?: string }[];
export function obrigatoriasDaCpu(lm: LiveLike, minuto: number, limite: number): unknown[];
export function desfalquesCpu(lm: LiveLike): number;
export function goleiroImprovisadoCpuAtivo(lm: LiveLike): boolean;
