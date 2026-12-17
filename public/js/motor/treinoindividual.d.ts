// Tipos de public/js/motor/treinoindividual.js (SEMANA-001, R05).
export type PlanoTipo = "atributo" | "recuperacao" | "posicao";
export interface PlanoIndividual { tipo: PlanoTipo; atributo?: string; grupo?: "D" | "M" | "F"; semanas?: number }
export const PLANOS: PlanoTipo[];
export const SEMANAS_PARA_POSICAO: number;
export const RECUPERACAO_SEMANA: number;
export const GRUPOS_POSICAO: Record<"G" | "D" | "M" | "F", string>;
export function planoDaComissao(a: { squad: unknown[]; preseason?: boolean }): { id: string; motivo: string };
export function atencaoDaComissao(a: { squad: unknown[]; titulares?: (string | null)[] }): { id: string; name: string; condicao: number }[];
export function validarPlano(p: { group: string }, plano: PlanoIndividual | null): boolean;
export function semanaIndividual(a: { squad: unknown[]; planos: Record<string, PlanoIndividual> | undefined }, rng: () => number): { id: string; tipo: PlanoTipo; atributo?: string; ganho?: number; semanas?: number; aprendeu?: string }[];
