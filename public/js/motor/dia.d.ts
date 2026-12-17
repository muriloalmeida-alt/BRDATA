// Tipos de public/js/motor/dia.js (SEMANA-001, etapa 1): o relógio diário.
export const PERIODOS: string[];
export const DIAS: string[];
export const DIAS_CURTOS: string[];
export const DIA_DO_JOGO: { dia: number; per: number };
export const DIA_DO_AMISTOSO: { dia: number; per: number };
export const PRAZO_DIAS: number;
export function somarDias(s: string, n: number): string;
export function diasEntre(a: string, b: string): number;
export function segundaDaSemana(career: any, wi?: number): string | null;
export interface Relogio { dia: number; per: number; data: string; segunda: string; feitos: number; temJogo: boolean; fase: string }
export function relogio(career: any): Relogio | null;
export function posicao(dia: number, per: number): number;
export function rotuloData(s: string, comDiaDaSemana?: boolean): string;
export function rotuloCurto(s: string): string;
export function diaDaSemana(s: string): number;
export interface DiaDaFaixa { dia: number; rotulo: string; numero: number; data: string; hoje: boolean; passado: boolean; marca: "jogo" | "amistoso" | "copa" | null }
export function faixaDaSemana(career: any): DiaDaFaixa[];
export function continentalPendente(career: any): any;
export interface Decisao { chave: string; tipo: string; titulo: string; sub: string; rota: string; prazo?: string }
export function decisoesAbertas(career: any, extra?: { coletiva?: boolean }): Decisao[];
export function atualizarPrazos(career: any, decisoes: Decisao[], hoje: string, per?: number): string[];
export const HORA_FIM_DO_PERIODO: number[];
export function lerPrazo(p: string | null | undefined): { data: string; per: number; hora: number } | null;
export function montarPrazo(data: string, per: number): string;
export function prazoChegou(p: string, data: string, per: number): boolean;
export function adiarPrazo(career: any, chave: string, hoje: string): string | null;
export function carimbar(career: any): number;
export function decisoesNovas(antes: Decisao[], depois: Decisao[]): Decisao[];
export function nivelDoAviso(it: any): "decisao" | "atencao" | "info";
export function categoriaDaNoticia(it: any): "clube" | "mercado" | "competicoes" | "mundo";
