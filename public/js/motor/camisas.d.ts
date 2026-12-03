// Tipos de public/js/motor/camisas.js (CAMPO-001, etapa 1).
export interface ComCamisa { id: string | number; camisa?: number; camisasAnteriores?: Record<string, number>; camisaOrigem?: number; [k: string]: unknown }
export const FAIXA_PREFERIDA: number;
export function memoriaDaCarreira(C: object): Map<string, string>;
export function atribuirCamisas<T extends ComCamisa>(lista: T[], clubId: string | number, memoria?: Map<string, string>): T[];
export function garantirCamisas<C>(C: C): C;
export function trocarCamisa(lista: ComCamisa[], id: string | number, numero: number): { ok: true; camisa: number; trocadoCom: { id: string | number; camisa: number | null } | null } | { ok: false; motivo: "numero-invalido" | "jogador-invalido" };
export function rotuloCamisa(p: { camisa?: number } | null | undefined): string;
