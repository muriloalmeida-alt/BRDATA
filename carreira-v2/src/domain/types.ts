// Recorte TIPADO do estado CAREER que a v2 lê (contrato real mapeado em
// docs/IMPLEMENTACAO_INVENTARIO_REAL.md §4). A única escrita da v2 é a
// escalação (formation/starters/bench/activeSchemeId — ver
// adapters/gateways.ts, CareerGateway.updateLineup); o resto do save é
// devolvido intacto. Campos ausentes em saves antigos são opcionais.

// SAF-002: a negociação de SAF em andamento na temporada (motor/saf.js, safRadar).
export interface SafTalkInfo { interesse: boolean; dono?: string; rodada?: number; chance?: number; avancou?: boolean | null; encerrado?: string; coletiva?: string | null }
export interface SafName { antigo: string; novo: string; formato?: string }
export interface SafInfo {
  dono: string; desde: number; divida?: number; parcela: number; total?: number; pagas?: number; retidas?: number; recebido?: number;
  // SAF-003: aporte da compra, nome novo, estádio e CT (opcionais).
  aporte?: number; nome?: SafName; nomePendente?: SafName;
  estadio?: { nome: string; lugares: number; temporada: number; rodada: number; pronto: boolean };
  ct?: { nivel: number; desde: number };
}
export interface Team {
  id: string | number;
  name: string;
  short?: string;
  logo?: string | null;
  c1?: string;
  c2?: string;
  c3?: string;
}

export interface Fixture { home: string | number; away: string | number }
export interface StandingRow { id: string | number; j: number; v: number; e: number; d: number; gp: number; gc: number; sg: number; pts: number }

export interface CalendarWeek { d: string; p: "ferias" | "pre" | "temporada" | "pausa"; r: number | null; c?: number; a?: number; j?: 0 | 1 } // a, j: ano e janela (save do mundo)
export interface Friendly { wi: number; invites?: (string | number)[]; optional?: boolean; opp?: string | number | null; played?: boolean; result?: { gh: number; ga: number } | null }

export interface NewsItem { type?: string; mine?: boolean; texto: string; resumo?: string; round?: number; seasonYear?: number; dt?: string; pe?: number } // dt, pe: data e período do relógio (SEMANA-001); resumo: AJUSTES-007 (d)

export type PlayerGroup = "G" | "D" | "M" | "F";
export interface Player {
  id: string;
  name: string;
  group: PlayerGroup;
  overall: number;
  status?: "ok" | "contundido" | "suspenso" | string;
  posicoesExtras?: ("D" | "M" | "F")[]; // SEMANA-001 (R05): legado; vira posicoesSec (POSICOES-001)
  posicao?: string; // POSICOES-001: posição natural (ZAG, LD, VOL, MC, PD, CA...)
  posicoesSec?: string[]; // POSICOES-001: até 3 secundárias
  promessaMinutos?: { jogos: number; desde: number; ate: number; apps0: number; temporada?: number }; // SEMANA-001 (R09)
  outUntilRound?: number | null;
  condition?: number | null;
  origin?: "principal" | "loan" | "base" | string;
  atk?: number; def?: number; phys?: number;
  morale?: number | null;
  apps?: number; goalsSeason?: number; goalsCareer?: number; assistsCareer?: number;
  wantsTransfer?: boolean;
  contractUntil?: number;
  estrangeiro?: string | boolean; // LACUNAS-001 (G7d): chegou de clube de outro país
  wage?: number;
  potential?: number;
  // Fase 7 (ficha completa, conversa, contratos)
  scoutRevealed?: boolean;
  age?: number; value?: number; benchStreak?: number; lastTalkRound?: number; moraleReason?: string;
  yellowCards?: number; assistsSeason?: number; appsSeason?: number;
  // Fase 6 (Evolução e condição): históricos do motor.
  fatigueHistory?: { round: number; fadiga: number }[];
  injuryHistory?: { round: number; severity?: string; durationRounds: number; fadigaAtInjury?: number }[];
  seasonHistory?: { year: number; clubName?: string; apps?: number; goals?: number; assists?: number; overall?: number }[];
  // Fase 8 (mercado): empréstimos.
  onLoanFromClubId?: string | number; loanFromClubId?: string | number; loanReturnRound?: number | null;
  loanBuyOption?: { mandatory: boolean; value: number } | null; loanOriginalWage?: number; loanWagePct?: number;
  // EMPRESTIMO-DISPONIVEL (15/11): seu jogador disponível para empréstimo.
  loanListed?: boolean;
  // CAMPO-001 (03/12): número fixo da camisa no clube (motor/camisas.js).
  camisa?: number;
}
export interface Lineup {
  formation?: string;
  starters: (string | null)[];
  bench?: string[];
  tactics?: Record<string, number>;
}

// MUNDO-001 (M9c): o jogo do clube na copa continental da semana.
export interface ContinentalPending {
  id: string; confed?: "UEFA"; copa: "LIB" | "SUD" | "UCL" | "UEL" | "UECL"; nomeCopa: string; rodada?: number | null; fase: string; nomeFase: string; grupo: string | null;
  perna: number | null; pernas: number; data: string; souMandante: boolean; neutro: boolean;
  adversario: { id: string; nome: string; escudo: string | null }; ida: { meus: number; deles: number } | null;
}
export interface Career {
  clubId: string;
  clubName: string;
  clubShort?: string;
  clubLogo?: string | null;
  competitionId?: string;
  // Assistente de início: false numa carreira recém-criada (startCareer).
  startupWizardSeen?: boolean;
  seasonYear: number;
  currentRound: number;
  schedule: Record<string, Fixture[]>;
  standings: Record<string, StandingRow>;
  lineup?: Lineup;
  squad?: Player[];
  activeSchemeId?: string | null;
  updatedAt?: number;
  matchLog?: { seasonYear: number; round: number; opponentId: string | number; home: boolean; gh: number; ga: number }[];
  otherDivisions?: Record<string, { standings?: Record<string, StandingRow> }>;
  resultsByRound?: Record<string, { home: string | number; away: string | number; gh: number; ga: number }[]>;
  cup?: import("./table.ts").Cup;
  recentForm?: number[];
  boardGoal?: { label: string; target?: number };
  objectives?: { season?: { title: string; status?: string; target?: number; currentProgress?: number }[] };
  seasonHistory?: { year: number; position: number; points?: number; goalLabel: string; goalWasMet: boolean }[];
  finances?: { cash: number; wageCap?: number };
  financeLedger?: { round: number; type: string; label: string; amount: number }[];
  // MERCADO-001 (economia v5, carreiras novas): a base financeira do clube, o
  // orçamento de transferências da temporada e as parcelas mensais das compras.
  economia?: {
    versao: number;
    clube?: { receitaAnual?: number; tvMensal?: number; despesasMensais?: number; orcamentoTransferencias?: number; liga?: string } | null;
    orcamento?: { temporada: number; gasto?: number; vendas?: number };
    // ECON-002 (economia v7): verba que a diretoria autorizou na temporada.
    autorizacao?: { temporada: number; compras?: number; folhaMensal?: number };
  };
  // ECON-002 (economia v7): razão da temporada (entradas/saídas por tipo).
  razao?: { temporada: number; saldoInicial: number; entradas: Record<string, number>; saidas: Record<string, number>; n?: number };
  parcelasMensais?: { valor: number; meses: number; label: string; banco?: boolean }[];
  // FAVORITOS-001: ids dos jogadores favoritos (ausente = nenhum).
  favoritos?: string[];
  // PARCEIROS-001: parcerias avulsas do seu clube (as de grupo vêm de saf).
  parceiros?: { avulsas?: { clubId: string; desde: number; ate: number; encerrar?: boolean }[] };
  // BANCO-001: empréstimo bancário ativo (null/ausente = nenhum).
  emprestimoBancario?: { valor: number; taxa: number; meses: number; parcela: number; pagas: number; temporada?: number } | null;
  // SAF-001: clubes que viraram SAF (o seu e os da CPU), por id.
  saf?: Record<string, SafInfo>;
  safRadar?: Record<string, SafTalkInfo>;
  newsFeed?: NewsItem[];
  clubProposals?: { clubId?: string; clubName: string; reputationRequired?: number; budgetOffered?: number; seasonYear?: number }[];
  reputation?: number;
  leagueSquads?: Record<string, Player[]>;
  pendingListings?: Listing[];
  // EMPRESTIMO-DISPONIVEL: propostas de empréstimo dos seus disponíveis (na janela).
  loanOffersIn?: LoanOfferIn[];
  // Fase 8 (mercado)
  pendingOffersOut?: OfferOut[];
  // SEMANA-001: relógio diário da semana atual e prazos das decisões abertas (motor/dia.js).
  relogioDia?: { ano: number; wi: number; feitos: number; dia: number; per: number; pausas?: string[] } | null;
  // SEMANA-001 (R05, R06): treino delegado, planos individuais, desenhos e instruções.
  treinoDelegado?: boolean;
  promessasHistorico?: { id: string; nome: string; resultado: "cumprida" | "quebrada"; rodada: number; temporada: number }[];
  treinoDaComissao?: { id: string; nome: string; motivo: string };
  planosIndividuais?: Record<string, { tipo: "atributo" | "recuperacao" | "posicao"; atributo?: string; grupo?: "D" | "M" | "F"; semanas?: number }>;
  taticaFases?: { comBola?: string; semBola?: string };
  instrucoesIndividuais?: Record<string, string>;
  prazos?: Record<string, string>;
  // INICIO-NOTICIAS-001: o diário do clube (motor/diario.js) e o destino de "Até uma data".
  diario?: import("../../../public/js/motor/diario.js").EstadoDoDiario | null;
  avanco?: { destino?: string | null } | null;
  pendingOffer?: { playerId: string; playerName: string; clubId: string; clubName: string; fee: number; round?: number } | null;
  transferLog?: { round: number; text: string; jan?: string }[];
  nextSigningDiscountPct?: number | null;
  marketScope?: "multi" | "single" | string;
  // Fase 9 (clube)
  scouts?: import("./club.ts").Scout[];
  scoutMissionProspects?: import("./club.ts").Prospect[];
  scoutSuggestions?: import("./club.ts").ScoutSuggestion[];
  technicalStaff?: { hired: boolean };
  manMarking?: { opponentId: string | number; myPlayerId: string; rivalPlayerId: string } | null;
  tacticalSchemes?: { id: string; name: string }[];
  negativeSeasonsStreak?: number;
  seasonAwards?: SeasonAward[];
  // Fase 10 (estatísticas, conquistas, loja, preferências)
  teamStats?: import("./games.ts").StatsBucket;
  careerTotals?: import("./games.ts").CareerTotals;
  currentWinStreak?: number; currentUnbeatenStreak?: number;
  leagueChampions?: { year: number; championId: string | number; championName: string; viceId?: string | number | null; viceName?: string | null; myPosition?: number | null }[];
  titlesWonCopa?: number; titlesWonNacional?: number;
  boardDecision?: string | null; lastBoardRequestRound?: number | null;
  calendar?: { year: number; idx: number; weeks: CalendarWeek[]; friendlies?: Friendly[] };
  divisionTeams?: Record<string, Team[]>;
  serieDPool?: Team[];
  // MUNDO-001 (M10c): save do mundo (rodadas da liga, nomes e divisões do país).
  rodadasLiga?: number;
  nomesDasLigas?: Record<string, string>;
  divisoes?: string[];
  mundoLeve?: unknown;
  // ONBOARDING-001: ligas no Mercado e copas do clube (saves anteriores: sem o campo).
  mundoConfig?: { formato: number; ligas: string[]; copas: Record<string, boolean> };
  // MUNDO-001: clubes de fora no save (M8) e copas continentais (M9).
  exterior?: { clubes: Record<string, Team> };
  copas?: { conmebol?: { pendente?: ContinentalPending | null; edicao?: unknown; historico?: unknown[] }; uefa?: { pendente?: ContinentalPending | null; edicao?: unknown; historico?: unknown[] } };
  notifications?: import("./week.ts").Notice[];
}

// Fase 8 (mercado): propostas enviadas e anúncios de venda (carreira.js,
// pendingOffersOut / pendingListings).
export interface OfferOut {
  id: string; playerId: string; playerName: string; clubId: string; clubName: string;
  marketValue: number; offerValue: number; installments: number; roundsLeft: number;
  status: "pending" | "countered" | string; counterValue: number | null; submittedRound?: number; counterRounds?: number;
  rivalOffer?: { clubId: string; clubName: string; offerValue: number; installments: number } | null;
  // FASE1-MER: termos oferecidos ao atleta e a resposta (motivo).
  salario?: number; papel?: OfferRole; anos?: number;
  motivo?: string | null; salarioPedido?: number | null; recusadoPor?: "clube" | "atleta";
  // JANELA-001: enviada fora da janela; "acordada" = acordo que chega na
  // abertura (chegaEm: "em julho"); tipo "emprestimo" = pedido de empréstimo.
  foraDaJanela?: boolean; chegaEm?: string; tipo?: "emprestimo";
  emprestimo?: { duracao?: string; percentual?: number; buyOption?: { mandatory: boolean; value: number } | null };
  // LACUNAS-001 (G7a): atleta seu como parte do pagamento.
  troca?: { playerId: string; nome: string; credito: number };
}
export type OfferRole = "titular" | "rotacao" | "reserva";
export interface Listing {
  id?: string; playerId: string | number; playerName?: string; askingValue?: number; marketValue?: number; listedRound?: number;
  offers?: { id: string; clubId: string; clubName: string; value: number; installments: number; round?: number }[];
}

export interface AwardEntry { jogadorId: string; nome: string; clubeId: string | number; clubeName: string; valor: number }
export interface SeasonAward {
  seasonYear: number;
  brasileirao?: { campeao?: string | number | null; vice?: string | number | null; artilheiro?: AwardEntry | null; assistencias?: AwardEntry | null; melhorJogador?: AwardEntry | null };
  copaDoBrasil?: { disputou?: boolean; campeao?: string | number | null; vice?: string | number | null };
}

// EMPRESTIMO-DISPONIVEL (15/11): proposta de um clube da CPU por um jogador
// seu disponível para empréstimo (motor/semana.js, resolveLoanListingsRound).
export interface LoanOfferIn { id: string; playerId: string; playerName: string; clubId: string; clubName: string; papel: "titular" | "rotacao"; fee: number; round: number }
