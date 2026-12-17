// LACUNAS-001 (G7e/f/g): bastidores do confronto.
export function nomeGerado(chave: string): string;
export function estiloDoTreinador(perfil: number | null | undefined): { id: "defensivo" | "ofensivo" | "equilibrado"; texto: string };
export interface Retrospecto { jogos: number; v: number; e: number; d: number; golsPro: number; golsContra: number }
export function retrospecto(matchLog: any[] | undefined, clubId: string | number): Retrospecto;
export function treinadorDaCpu(CAREER: any, clubId: string | number): { nome: string; estilo: { id: string; texto: string }; retrospecto: Retrospecto };
export const RIVALIDADE: { jogos: number; vantagem: number };
export function rivalidade(matchLog: any[] | undefined, clubId: string | number): (Retrospecto & { lado: "voce" | "eles" }) | null;
export function empresarioDoAtleta(playerId: string | number): { nome: string };
export function noticiasDoConfronto(CAREER: any, adv: { id: string | number; nome: string }, o: { grande: boolean; pro: number; contra: number }): { type: string; mine: boolean; texto: string }[];
