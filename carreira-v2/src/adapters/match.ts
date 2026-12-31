// MatchGateway — os tipos da porta da v2 para o motor do jogo (a sessão e o
// estado da partida). Desde a etapa G2d do plano "sem página escondida", a
// sessão é aberta só pelo motor como módulo (adapters/hosted.ts, com
// /js/motor/v2.js); o quadro escondido em /carreira/motor saiu. Quem abre e
// reaproveita a sessão é adapters/engine.ts.

export type MatchPhase = "carregando" | "sem-partida" | "jogando" | "pausada" | "intervalo" | "encerrada" | "pos-jogo";
export interface MatchEvent {
  minuto: number; tipo: string; meu: boolean;
  jogador: string | null; assistencia: string | null; entra: string | null; sai: string | null; penalti: boolean;
  // Nome clicável (12/11/2026): ids dos jogadores do lance, quando o motor tem.
  jogadorId?: string | null; assistenciaId?: string | null;
  // PARIDADE-CPU E1b (20/11): mudança tática do adversário ("tatica"), em texto.
  texto?: string | null;
}
export interface MatchSnapshot {
  fase: MatchPhase;
  gravada?: boolean | null;
  erroGravacao?: SaveError | null;
  salvando?: boolean;
  resultadoPronto?: boolean;
  semanaPronta?: boolean; // fase 3: amistoso encerrado, resumo da semana pronto
  posJogo?: "em-andamento" | "concluido";
  minuto?: number; segundoTempo?: boolean;
  contexto?: "liga" | "copa" | "amistoso" | "continental";
  rodada?: number; copa?: CupLegInfo | null;
  // MUNDO-001 (M9c): jogo da Libertadores ou da Sul-Americana.
  continental?: ContinentalInfo | null;
  mandante?: { id: string; nome: string }; visitante?: { id: string; nome: string };
  souMandante?: boolean; gh?: number; ga?: number; velocidade?: 1 | 2;
  // SUBST-FIFA-001: paradas durante o jogo (até 3; o intervalo não gasta).
  substituicoes?: { usadas: number; total: number; paradas?: { usadas: number; total: number; livre: boolean; aberta: boolean; podeTrocar: boolean } };
  // EXPULSAO (17/11): quantos cada lado perdeu por expulsão (sem reposição).
  expulsos?: { meus: number; adversario: number };
  // SUBST-001 (06/12): substituição obrigatória pendente (null sem pendência)
  // e quantos saíram lesionados sem troca, de cada lado.
  obrigatoria?: MandatorySub | null;
  foraSemTroca?: { meus: number; adversario: number };
  eventos?: MatchEvent[];
  escalacao?: { formacao: string; titulares: (LivePlayer | null)[]; banco: LivePlayer[] };
  // CAMPO-001 (etapa 2): o adversário — formação, XI por vaga (null = vaga
  // vazia, por expulsão) e banco, com as camisas.
  adversario?: { formacao: string | null; titulares: (LivePlayer | null)[]; banco: LivePlayer[] } | null;
  // AOVIVO-TABELA: os outros jogos da rodada (minuto e lado de cada gol) e
  // a tabela de antes da rodada; null fora do campeonato.
  rodadaAoVivo?: LiveRound | null;
  // CAMPO-001 (etapa 3): o bloco de 15' em exibição — índice do próximo a
  // ser resolvido, desde quando corre (relógio do aparelho; null parado),
  // quanto já correu quando pausado e quanto dura.
  bloco?: { indice: number; desde: number | null; decorrido: number | null; ms: number | null } | null;
  // CAMPO-001 (etapa 4): lances apresentados no campo (de todos os blocos já
  // jogados) e o que está na tela agora. Ausentes em partida aberta por uma
  // versão anterior do app: a tela mostra o oficial, sem lances.
  lances?: Lance[];
  apresentacao?: Presentation | null;
  tatica?: { formacao: string; eixos: TacticAxis[]; formacoes: string[]; penalidadeBlocos: number };
  // PAUSA-EVENTO (15/11): o jogo parou sozinho por lesão ou expulsão de um
  // jogador seu (enquanto estiver parado).
  paradaPor?: { tipo: "lesao" | "vermelho"; jogador: string | null; minuto: number }[] | null;
}
// Fase 4 (P5/P6): perna de Copa — placar da ida do seu ponto de vista (só na
// volta) e, decidida a volta, pênaltis e quem passou.
export interface LiveRound {
  jogos: { casa: string; fora: string; gols: [number, "c" | "f"][] }[];
  tabelaAntes: { id: string; j: number; v: number; e: number; d: number; gp: number; gc: number; sg: number; pts: number }[];
}
export interface ContinentalInfo {
  copa: "LIB" | "SUD" | "UCL" | "UEL" | "UECL"; nomeCopa: string; fase: string; perna: number | null; pernas: number; grupo: string | null; neutro: boolean;
  rodadaLiga?: number | null; // fase de liga das copas da UEFA
  ida: { meus: number; deles: number } | null; decidido: boolean; classificadoSouEu: boolean | null; como: string | null;
}
export interface CupLegInfo { fase: string; perna: number; ida?: { meus: number; deles: number } | null; penaltis?: boolean; classificado?: string | null; classificadoSouEu?: boolean | null }
// Motivo da falha ao gravar o resultado (AUD-02): sessão expirada, outra
// conta logada neste navegador, ou qualquer outra falha (rede, servidor).
export type SaveError = "sessao" | "outra-conta" | "falha";
export interface TacticAxis { id: string; nome: string; baixo: string; alto: string; nivel: number }
export type CommandResult = { ok: boolean; motivo?: string };
export type LanceKind = "gol" | "penalti" | "ataque" | "defesa" | "escanteio" | "falta";
export interface Lance {
  id: string; bloco: number; tipo: LanceKind; meu: boolean; convertido: boolean; projecao: boolean; var: boolean;
  cartao: "amarelo" | "vermelho" | null; faltoso: string | null; faltosoId: string | null;
  jogador: string | null; jogadorId: string | null; assistencia: string | null; assistenciaId: string | null;
  eventos: number[];
}
// `fimEventos` (CAMPO-003): onde terminam os eventos do bloco em `eventos`
// (ausente em dados antigos).
export interface Presentation { bloco: number; ids: string[]; atual: number; desde: number | null; decorrido: number | null; ms: number | null; fimEventos?: number | null }
// SUBST-001 (06/12): `foraDeCampo` = saiu lesionado sem troca (vaga vazia);
// `goleiroImprovisado` = jogador de linha que foi para o gol.
export interface LivePlayer { id: string; nome: string; grupo: "G" | "D" | "M" | "F"; posicao?: string | null; overall: number; status: string; voltaRodada: number | null; condicao: number | null; expulso?: boolean; foraDeCampo?: boolean; goleiroImprovisado?: boolean; camisa?: number | null; substituido?: boolean }
// SUBST-001: o que falta resolver antes de o jogo seguir.
export type MandatoryPending = { tipo: "lesao"; jogadorId: string; jogador: string; goleiro: boolean } | { tipo: "goleiro" };
export interface MandatorySub { pendencias: MandatoryPending[]; substituicoesRestantes: number; podeTrocar: boolean; podeTrocarGoleiro: boolean; semParada?: boolean }
export interface MatchSession {
  snapshot(): MatchSnapshot;
  subscribe(cb: (s: MatchSnapshot) => void): () => void;
  start(): { ok: boolean; motivo?: string };
  pause(): void; resume(): void; continueHalftime(): void;
  speed(v: 1 | 2): void; skip(): void;
  substitute(outId: string, inId: string): CommandResult;
  applyTactics(formation: string, axes: Record<string, number>): CommandResult;
  // AUD-02: repete só a gravação do resultado já calculado (sem simular).
  retrySave(): Promise<CommandResult>;
  // Conta dona do save em memória (para conferir um novo login).
  account(): string | null;
  // Fase 1 — versão (updatedAt) do save em memória no motor.
  saveVersion(): number | null;
  // Fase 1 — esquece a partida já encerrada (motor reaproveitado).
  discard(): CommandResult;
  // Fase 1 — porta genérica: run("nomeDoComando", ...args).
  run<T = unknown>(name: string, ...args: unknown[]): T;
  destroy(): void;
}

export interface OpenOptions { timeoutMs?: number; signal?: AbortSignal }

// CONSELHO-INTERVALO (16/11): conselhos da comissão no intervalo
// (motor/conselho.js, comandos conselhoIntervalo / aplicarConselho).
export interface HalftimeAdvice {
  categoria: "placar" | "cansaco" | "desempenho" | "formacao";
  estado: "mudanca" | "manter" | "info";
  resumo: string; motivo: string; nota?: string; chave: string;
}
export interface HalftimeAdviceResult { ok: boolean; motivo?: string; contratada?: boolean; itens?: HalftimeAdvice[]; aplicado?: { categoria: string; resumo: string } }
