// Tipos de public/js/motor/diario.js (INICIO-NOTICIAS-001, R3).
export interface OpcaoDoDia { id: string; rotulo: string; efeito: string; acao: { tipo: string; [k: string]: any } }
export interface RespostaDoDia { opcao: string; rotulo: string; por: "tecnico" | "comissao"; efeito: string | null; dt: string; pe: number }
export interface EntradaDoDia {
  data: string; clube: string | null; jogo?: boolean;
  noticia: { titulo: string; origem: "evento" | "boletim"; tema: string };
  decisao: {
    id: string; tema: string; origem: "evento" | "boletim"; chave?: string; rota?: string; adiamentos0?: number;
    titulo: string | null; pergunta: string; opcoes: OpcaoDoDia[]; padrao: string | null; delegavel: boolean;
    prazo: string; resposta: RespostaDoDia | null; outra?: { texto: string };
  };
}
export interface EstadoDoDiario { desde: string | null; delegar?: boolean; tarefa?: any; temas: Record<string, string>; dias: EntradaDoDia[] }
export const MAX_DIAS: number;
export const TEMAS_DE_ROTINA: string[];
export function entradaDe(career: any, data: string): EntradaDoDia | null;
export function delegando(career: any): boolean;
export function definirDelegacao(career: any, sim: boolean): boolean;
export function garantir(career: any, ctx: any): { entrada: EntradaDoDia | null; criada: boolean; noticia: any };
export function responder(career: any, data: string, opcao: string, por: "tecnico" | "comissao", ctx?: { per?: number }): { ok: boolean; motivo?: string; resposta?: RespostaDoDia; efeito?: string };
export function atualizar(career: any, data: string, per?: number): EntradaDoDia | null;
export function fechado(career: any, data: string): boolean;
export function delegarSePuder(career: any, data: string, per?: number): boolean;
export function hoje(career: any, data: string): (EntradaDoDia & { fechado: boolean }) | null;
