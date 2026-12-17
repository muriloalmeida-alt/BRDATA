// Tipos de public/js/motor/atributos.js (SEMANA-001, etapa 2): 32 atributos detalhados.
export interface Atributo { id: string; nome: string; grupo: "tecnico" | "mental" | "fisico" | "goleiro" }
export const ATRIBUTOS: Atributo[];
export const GRUPOS: Record<string, string>;
export function eixosDe(group: string): Record<"atk" | "def" | "phys" | "overall", number[]>;
export function gerar(p: any): number[];
export function derivar(at: number[], group: string): { atk: number; def: number; phys: number; overall: number };
export function atributosDe(p: any): number[];
export function sincronizar(p: any): boolean;
export function sincronizarElenco(career: any): number;
export function aplicarGanho(p: any, atributoId: string, ganho: number): { atributo: string; antes: number; depois: number } | null;
export interface GrupoDaFicha { grupo: string; nome: string; itens: { id: string; nome: string; valor: number; pesa: boolean }[] }
export function ficha(p: any): GrupoDaFicha[];
