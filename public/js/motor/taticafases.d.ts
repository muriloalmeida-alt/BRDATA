// Tipos de public/js/motor/taticafases.js (SEMANA-001, R06).
export const DESENHOS_COM_BOLA: string[];
export const DESENHOS_SEM_BOLA: string[];
export interface Instrucao { nome: string; grupos: ("D" | "M" | "F")[]; atk: number; def: number }
export const INSTRUCOES: Record<string, Instrucao>;
export interface Linhas { D: number; M: number; F: number }
export function linhasDoDesenho(desenho: string): Linhas | null;
export function linhasDaFormacao(vagas: [string, string][]): Linhas;
export function trocasDeLinha(a: Linhas | null, b: Linhas | null): number;
export function modificador(a: { vagas: [string, string][]; fases?: { comBola?: string; semBola?: string } | null; instrucoes?: Record<string, string> | null; titulares?: { id: string; group: string }[] }): { atk: number; def: number; trocas: number; instrucoes: number };
export function distribuir(vagas: [string, string][], desenho: string | null | undefined): number[][];
export function sugestaoDaComissao(a: { postura?: { nivel?: number } | null; razao?: number; adversario?: string }): { titulo: string; texto: string; fases: { comBola?: string; semBola?: string } };
export const FORA_DE_POSICAO: { linha: number; gol: number };
export function fatorDePosicao(p: { group: string; posicao?: string; posicoesSec?: string[]; posicoesExtras?: string[] } | null | undefined, vaga: string | [string, string | null] | null | undefined): number;
export function titularesNaVaga<T>(titulares: T[], vagas: [string, string][] | undefined): T[];
