/* ===================================================================
   MOTOR — FECHAMENTO DA RODADA (plano "sem página escondida", etapa C3, 09/11)
   -------------------------------------------------------------------
   O que acontece quando uma rodada acaba, extraído de carreira.js sem
   mudar regra nem texto (os comentários de cada regra continuam junto
   dos atalhos em carreira.js):
   - jogos da CPU (escalação, gols, cartões, lesões, desgaste) e a tabela,
     inclusive das outras divisões;
   - fase da Copa do Brasil (ida e volta, pênaltis, premiação);
   - ajuste automático da escalação e volta de empréstimos no meio da
     temporada;
   - finanças da rodada, mercado, propostas, notícias, notificações e a
     virada da semana (com as peças de motor/semana.js);
   - força do seu time (formação, tática e instruções por setor).

   A partida ao vivo (quando o seu time joga) continua na página até a
   etapa D; ela chama este fechamento quando acaba.
   Lê e grava a carreira de motor/estado.js. Não chama a tela: avisos
   viram o evento "aviso" (motor/eventos.js).
=================================================================== */
import * as taticafases from "./taticafases.js";
import { LACUNAS, carreiraAtual, ligaAtual, todosTimes, timePorId, forcaMediaDoElenco, ganchosMundo, PARIDADE_CPU, forcaDeJogo, partidaAtual } from "./estado.js";
import { pushNotification, generateRoundNews } from "./registro.js";
import { fmtBRL, abbreviateName } from "./texto.js";
import { ganchos, advanceCalendarWeek, ambiente, applyFinanceEntries, avisar, calendarOn, finalizeIncomingPurchase, leagueSquadFor, maybeGenerateOffer, moverCaixaCpu, processPendingInstallments, estadoFinanceiroDoTecnico, processPendingReceivables, pushLedger, pushTransferLog, refreshAvailability, resolveLoanListingsRound, resolvePendingListingsRound, resolvePendingOffersOutRound, simulateAiTransfers, tickScoutMissions, tickStadiumUpgrade, transferWindowStatus, entrarNoElencoCpu, aplicarSuspensaoPendente, caixaDaCpu } from "./semana.js";
import * as financas from "./financas.js";
import * as economia from "./economia.js";
import * as partida from "./partida.js";
import * as subst from "./substituicao.js";
import * as rodada from "./rodada.js";
import * as treino from "./treino.js";
import * as mercado from "./mercado.js";
import * as tabela from "./tabela.js";
import * as registro from "./registro.js";
import * as promessas from "./promessas.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const avg = (arr) => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : null);

// Mesmos atalhos de carreira.js para regras de outros módulos.
const teamById = (id) => timePorId(id);
const squadAvgOverallOf = (clubId) => forcaMediaDoElenco(clubId);
const sortedStandings = () => tabela.sortRows(carreiraAtual().standings);
const positionInStandings = (standings) => tabela.positionOf(standings, carreiraAtual().clubId);
// MUNDO-001 (M6b-4b): no save do mundo, o placar da liga do técnico também vai
// para o plano da temporada (formatos sul-americanos, carreiramundo.js).
const applyResultToStandings = (r, standings = carreiraAtual().standings) => {
  tabela.applyResult(standings, r);
  if (carreiraAtual().mundo && ganchosMundo.resultadoDoMundo && standings === carreiraAtual().standings) ganchosMundo.resultadoDoMundo(carreiraAtual().competitionId, r);
};
const wageBillOf = (squad) => financas.wageBill(squad);
// "Veterano" usa a data de criação da CONTA, que não é do save (ambiente).
const evaluateAlwaysCheckableAchievements = () => registro.evaluateAlwaysCheckableAchievements(ambiente.contaCriadaEm());

export const FORMATIONS = {
  "4-4-2":     [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","MEI D"],["M","VOL"],["M","VOL"],["M","MEI E"],["F","ATA"],["F","ATA"]],
  "4-3-3":     [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","VOL"],["M","MEI"],["M","MEI"],["F","PONTA D"],["F","CENTROAV."],["F","PONTA E"]],
  "4-2-3-1":   [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","VOL"],["M","VOL"],["M","MEIA D"],["M","MEIA C"],["M","MEIA E"],["F","CENTROAV."]],
  "3-5-2":     [["G","GOL"],["D","ZAG"],["D","ZAG"],["D","ZAG"],["M","ALA D"],["M","VOL"],["M","MEI"],["M","VOL"],["M","ALA E"],["F","ATA"],["F","ATA"]],
  "4-5-1":     [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","MEI D"],["M","VOL"],["M","MEI"],["M","VOL"],["M","MEI E"],["F","CENTROAV."]],
  "5-3-2":     [["G","GOL"],["D","ALA D"],["D","ZAG"],["D","ZAG"],["D","ZAG"],["D","ALA E"],["M","VOL"],["M","MEI"],["M","VOL"],["F","ATA"],["F","ATA"]],
  // Pedido do usuário ("precisamos expandir as formações, existem
  // outras várias que não estão disponíveis") — mesmo padrão de sempre
  // (grupo real G/D/M/F + rótulo só ilustrativo do rótulo da vaga, ver
  // comentário de SUBPOS_ORDER acima sobre por que não existe posição
  // mais fina que isso). Cobre esquemas clássicos do futebol brasileiro
  // que ainda não tinham representante (linha de 5 só tinha o mais
  // defensivo 5-3-2; faltava toda a família 3-4-X; faltava um losango
  // de meio-campo e o "quadrado mágico", os dois bem característicos
  // do Brasileirão).
  "4-1-4-1":   [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","VOL"],["M","MEI D"],["M","MEI"],["M","MEI"],["M","MEI E"],["F","CENTROAV."]],
  "4-4-1-1":   [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","MEI D"],["M","VOL"],["M","VOL"],["M","MEI E"],["F","SEGUNDO ATA"],["F","CENTROAV."]],
  "3-4-3":     [["G","GOL"],["D","ZAG"],["D","ZAG"],["D","ZAG"],["M","ALA D"],["M","VOL"],["M","VOL"],["M","ALA E"],["F","PONTA D"],["F","CENTROAV."],["F","PONTA E"]],
  "4-1-3-2":   [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","VOL"],["M","MEIA D"],["M","MEIA C"],["M","MEIA E"],["F","ATA"],["F","ATA"]],
  "3-4-2-1":   [["G","GOL"],["D","ZAG"],["D","ZAG"],["D","ZAG"],["M","ALA D"],["M","VOL"],["M","VOL"],["M","ALA E"],["F","MEIA D"],["F","MEIA E"],["F","CENTROAV."]],
  "4-3-1-2":   [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","VOL"],["M","MEI D"],["M","MEI E"],["M","ENGANCHE"],["F","ATA"],["F","ATA"]],
  "4-2-2-2":   [["G","GOL"],["D","LAT D"],["D","ZAG"],["D","ZAG"],["D","LAT E"],["M","VOL"],["M","VOL"],["M","MEIA D"],["M","MEIA E"],["F","ATA"],["F","ATA"]],
  "5-4-1":     [["G","GOL"],["D","ALA D"],["D","ZAG"],["D","ZAG"],["D","ZAG"],["D","ALA E"],["M","MEI D"],["M","VOL"],["M","VOL"],["M","MEI E"],["F","CENTROAV."]],
};

export const FORMATION_MOD = {
  "4-4-2": { atk: 1.00, def: 1.00 },
  "4-3-3": { atk: 1.06, def: 0.96 },
  "4-2-3-1": { atk: 1.02, def: 1.02 },
  "3-5-2": { atk: 1.05, def: 0.95 },
  "4-5-1": { atk: 0.93, def: 1.07 },
  "5-3-2": { atk: 0.90, def: 1.10 },
  "4-1-4-1": { atk: 0.97, def: 1.05 },
  "4-4-1-1": { atk: 0.98, def: 1.03 },
  "3-4-3": { atk: 1.10, def: 0.88 },
  "4-1-3-2": { atk: 1.07, def: 0.95 },
  "3-4-2-1": { atk: 1.04, def: 0.94 },
  "4-3-1-2": { atk: 1.05, def: 0.96 },
  "4-2-2-2": { atk: 1.08, def: 0.92 },
  "5-4-1": { atk: 0.88, def: 1.12 },
};

export const TACTIC_AXES = [
  { id: "ritmo", label: "Ritmo de jogo", lowLabel: "Muito paciente", highLabel: "Muito direto" },
  { id: "pressao", label: "Pressão", lowLabel: "Baixa", highLabel: "Alta" },
  { id: "linhaDefensiva", label: "Linha defensiva", lowLabel: "Recuada", highLabel: "Adiantada" },
  { id: "estiloPasse", label: "Estilo de passe", lowLabel: "Curto", highLabel: "Bola longa" },
];

export const TACTIC_AXIS_DELTA = {
  ritmo: { atk: 0.025, def: -0.02 },
  pressao: { atk: 0.02, def: -0.025 },
  linhaDefensiva: { atk: 0.015, def: -0.025 },
  estiloPasse: { atk: 0.02, def: -0.015 },
};

export function tacticAxisMod(axisId, level) {
  const d = TACTIC_AXIS_DELTA[axisId];
  const steps = (level == null ? 3 : level) - 3; // -2..+2
  return { atk: 1 + d.atk * steps, def: 1 + d.def * steps };
}

// PARIDADE-CPU · E1b: o efeito dos 4 eixos de uma tática qualquer (o mesmo
// cálculo do seu time, sem as instruções por setor, que a CPU deixa neutras).
export function tacticModDe(t) {
  let atk = 1, def = 1;
  TACTIC_AXES.forEach((ax) => {
    const m = tacticAxisMod(ax.id, (t || {})[ax.id]);
    atk *= m.atk; def *= m.def;
  });
  return { atk: clamp(atk, 0.7, 1.35), def: clamp(def, 0.7, 1.35) };
}

export function combinedTacticMod() {
  const CAREER = carreiraAtual();
  const t = CAREER.lineup.tactics || {};
  let atk = 1, def = 1;
  TACTIC_AXES.forEach((ax) => {
    const m = tacticAxisMod(ax.id, t[ax.id]);
    atk *= m.atk; def *= m.def;
  });
  const sectorMod = combinedSectorTacticMod();
  atk *= sectorMod.atk; def *= sectorMod.def;
  // Segurança: 19 dials ao todo (4 eixos gerais + 15 instruções por
  // setor) combinados multiplicativamente PODERIAM, no extremo teórico
  // de maximizar todos na mesma direção, compor um multiplicador bem
  // maior que qualquer categoria isolada já produzia antes — trava no
  // mesmo teto que o resto do motor já respeita pra atk/def efetivos
  // (computeHumanStrength usa 0.7-1.3 pros outros multiplicadores).
  return { atk: clamp(atk, 0.7, 1.35), def: clamp(def, 0.7, 1.35) };
}

export const SECTOR_INSTRUCTIONS = {
  defesa: [
    { id: "linhaDefensivaSetor", label: "Linha defensiva", lowLabel: "Recuada", highLabel: "Adiantada", atk: 0.008, def: -0.01 },
    { id: "pressaoPosPerda", label: "Pressão pós-perda", lowLabel: "Baixa", highLabel: "Alta", atk: 0.006, def: -0.01 },
    { id: "compactacao", label: "Compactação", lowLabel: "Aberta", highLabel: "Compacta", atk: -0.004, def: 0.01 },
    { id: "saidaDeBola", label: "Saída de bola", lowLabel: "Direta", highLabel: "Construída", atk: 0.006, def: 0.004 },
    { id: "bolaParadaDefensiva", label: "Bola parada defensiva", lowLabel: "Zona", highLabel: "Individual", atk: 0, def: 0.008 },
  ],
  meio: [
    { id: "marcacaoIntensidade", label: "Intensidade de marcação", lowLabel: "Leve", highLabel: "Severa", atk: 0.004, def: 0.008 },
    { id: "amplitude", label: "Amplitude", lowLabel: "Estreito", highLabel: "Largo", atk: 0.008, def: -0.004 },
    { id: "transicao", label: "Transição defesa-ataque", lowLabel: "Lenta", highLabel: "Rápida", atk: 0.01, def: -0.006 },
    { id: "rotacaoDeBola", label: "Rotação de bola", lowLabel: "Direta", highLabel: "Construída", atk: 0.006, def: 0.004 },
    { id: "coberturaEspacos", label: "Cobertura de espaços", lowLabel: "Individual", highLabel: "Coletiva", atk: -0.004, def: 0.01 },
  ],
  ataque: [
    { id: "amplitudeOfensiva", label: "Amplitude ofensiva", lowLabel: "Concentrado", highLabel: "Aberto", atk: 0.008, def: -0.004 },
    { id: "movimentacao", label: "Movimentação sem bola", lowLabel: "Estática", highLabel: "Dinâmica", atk: 0.01, def: -0.002 },
    { id: "ultimosPasses", label: "Últimos passes", lowLabel: "Seguros", highLabel: "Arriscados", atk: 0.012, def: -0.008 },
    { id: "finalizacao", label: "Finalização", lowLabel: "Seletiva", highLabel: "Voluntariosa", atk: 0.01, def: -0.006 },
    { id: "bolaParadaOfensiva", label: "Bola parada ofensiva", lowLabel: "Direta", highLabel: "Trabalhada", atk: 0.008, def: 0 },
  ],
};

export const SECTOR_IDS = Object.keys(SECTOR_INSTRUCTIONS); // ["defesa", "meio", "ataque"]

export function combinedSectorTacticMod() {
  const CAREER = carreiraAtual();
  const st = CAREER.lineup && CAREER.lineup.sectorTactics;
  let atk = 1, def = 1;
  if (!st) return { atk, def };
  SECTOR_IDS.forEach((sector) => {
    const values = st[sector] || {};
    SECTOR_INSTRUCTIONS[sector].forEach((instr) => {
      const level = values[instr.id] == null ? 3 : values[instr.id];
      const steps = level - 3;
      atk *= 1 + instr.atk * steps;
      def *= 1 + instr.def * steps;
    });
  });
  return { atk, def };
}

export const CUP_PHASES = ["r16", "qf", "sf", "final"];

export const CUP_ROUNDS = { r16: 6, qf: 14, sf: 22, final: 30 };

export const CUP_PRIZE = {
  // NOVOS (GE-COPA-001) — prêmio por avançar da Fase 1 (r32) e da 2ª
  // fase (r16). Sem colisão com o formato legado: lá "r16" é a fase de
  // ENTRADA (ninguém "avança pra" ela, CUP_PRIZE.r16 nunca é lido —
  // ver CUP_PHASES.indexOf(phase)+1 em resolveCupPhaseLegacy), a mesma
  // fórmula de indexação no formato expandido (CUP_PHASES_EXPANDED)
  // agora sim lê essa chave ao avançar da r32 pra r16.
  r32: 150000, r16: 350000,
  qf: 500000, sf: 1500000, final: 4000000, champion: 10000000, runnerUp: 3000000, // preservados tal e qual
};

export const CUP_PHASES_EXPANDED = ["fase1", "r32", "r16", "qf", "sf", "final"];
// SERIED-001: a fase preliminar (jogo único, rodada 1) só existe nas edições
// com a Série D (CAREER.cup.prelim); fica fora das listas acima de propósito
// (as edições sem a D seguem iguais).
export const CUP_PRELIM_ROUND = 1;

export const CUP_ROUNDS_EXPANDED = {
  fase1: { ida: 3, volta: 6 }, r32: { ida: 9, volta: 12 }, r16: { ida: 15, volta: 18 },
  qf: { ida: 21, volta: 24 }, sf: { ida: 27, volta: 30 }, final: { ida: 33, volta: 36 },
};

export function shuffleWithRng(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function freshCupTie(home, away) {
  return { home, away, leg1: { gh: null, ga: null }, leg2: { gh: null, ga: null }, winner: null, penalties: false };
}

export function simulateCupLeg(hostId, guestId, round) {
  const CAREER = carreiraAtual();
  const host = teamById(hostId), guest = teamById(guestId);
  const isHost = String(hostId) === String(CAREER.clubId), isGuest = String(guestId) === String(CAREER.clubId);
  // PARIDADE-CPU · E2 (A7): Copa CPU × CPU com os jogadores, como na liga.
  if (PARIDADE_CPU.divisoes && !isHost && !isGuest) {
    const { gh, ga } = jogoCpuComJogadores({ home: hostId, away: guestId }, round, host, guest);
    return { gh, ga };
  }
  const ph = isHost ? null : posturaDaCpu(hostId, guestId, true), pg = isGuest ? null : posturaDaCpu(guestId, hostId, false);
  const fh = ph ? ph.formation : undefined, fg = pg ? pg.formation : undefined;
  const hs = isHost ? computeHumanStrength(host) : forcaDaCpu(hostId, host, xiDaCpu(hostId, round, fh), 0, fh, tacticModDe(ph && ph.tactics));
  const as = isGuest ? computeHumanStrength(guest) : forcaDaCpu(guestId, guest, xiDaCpu(guestId, round, fg), 0, fg, tacticModDe(pg && pg.tactics));
  // GE-BALANCE-003 (issue #30) — club.def é "menor = defesa melhor"
  // (coeficiente de propensão a sofrer gol, não uma força — ver
  // buildRealPlayer/buildGeneratedProPlayer, que já fazem
  // (2 - club.def) pra inverter isso quando precisam de "maior =
  // melhor"). A fórmula de gol multiplica pelo def do DEFENSOR (não
  // divide) pra respeitar esse sentido: defesa melhor (def menor) ->
  // lambda menor (menos gols esperados contra ela).
  let { gh, ga } = partida.scoreGoals(hs, as, 1, Math.random);
  if (isHost) applyConditionRecovery(hs.starters.map((p) => p.id));
  if (isGuest) applyConditionRecovery(as.starters.map((p) => p.id));
  if (partida.EXPULSAO.ativa) {
    // EXPULSAO (17/11): cartões do seu lado antes dos autores; o expulso
    // pesa do minuto dele até o fim.
    // PARIDADE-CPU · E2: o lado da CPU também leva cartões, lesões e gols.
    const cpuJoga = PARIDADE_CPU.divisoes;
    const wh = isHost || cpuJoga ? applyMatchWearChunk(hs.starters, round, 1, new Set()) : null;
    const wa = isGuest || cpuJoga ? applyMatchWearChunk(as.starters, round, 1, new Set()) : null;
    ({ gh, ga } = partida.golsComExpulsoes(gh, ga, partida.goalLambdas(hs, as), wh ? wh.redCardIds.length : 0, wa ? wa.redCardIds.length : 0, Math.random));
    if (isHost || cpuJoga) attributeGoals(hs.starters, gh);
    if (isGuest || cpuJoga) attributeGoals(as.starters, ga);
    if (cpuJoga) recuperarCpu(isHost ? guestId : hostId, (isHost ? as : hs).starters.map((p) => p.id));
    fecharSuspensoesCpu(isHost ? guestId : hostId, round);
    return { gh, ga };
  }
  if (isHost || PARIDADE_CPU.divisoes) simulatePlayerEvents(hs.starters, gh, round);
  if (isGuest || PARIDADE_CPU.divisoes) simulatePlayerEvents(as.starters, ga, round);
  if (PARIDADE_CPU.divisoes) recuperarCpu(isHost ? guestId : hostId, (isHost ? as : hs).starters.map((p) => p.id));
  fecharSuspensoesCpu(isHost ? guestId : hostId, round);
  return { gh, ga };
}

export function simulateCupTie(homeId, awayId, round) {
  const { gh, ga } = simulateCupLeg(homeId, awayId, round);
  let winner, penalties = false;
  if (gh > ga) winner = homeId;
  else if (ga > gh) winner = awayId;
  else {
    // Empate no jogo único -> pênaltis (sem prorrogação simulada, vai
    // direto pra decisão). Levemente enviesado pelo overall médio dos
    // 2 elencos, mas ainda bem sujeito ao acaso — pênalti é loteria
    // até no futebol de verdade.
    penalties = true;
    winner = partida.cupPenaltyHomeWins(squadAvgOverallOf(homeId), squadAvgOverallOf(awayId), Math.random) ? homeId : awayId;
  }
  return { gh, ga, penalties, winner };
}

export function resolveCupPhase(round, opts = {}) {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  if (!cup || !cup.active || cup.phase === "done") return null;
  return cup.expanded ? resolveCupPhaseExpanded(round, opts) : resolveCupPhaseLegacy(round, opts);
}

export function settleCupTieOutcome({ phase, winner, myGoals, oppGoals, round, silent, nextPrizeKey }) {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  const humanWon = String(winner) === String(CAREER.clubId);
  if (!silent) {
    if (!CAREER.careerTotals) CAREER.careerTotals = freshCareerTotals();
    CAREER.careerTotals.copaJ++;
    CAREER.careerTotals.copaGp += myGoals;
    CAREER.careerTotals.copaGc += oppGoals;
    if (myGoals > oppGoals) CAREER.careerTotals.copaV++;
    else if (myGoals === oppGoals) CAREER.careerTotals.copaE++;
    else CAREER.careerTotals.copaD++;
    if (phase === "sf") CAREER.careerTotals.copaSemisReached = (CAREER.careerTotals.copaSemisReached || 0) + 1;
    if (phase === "final") CAREER.careerTotals.copaFinalsReached = (CAREER.careerTotals.copaFinalsReached || 0) + 1;
  }
  if (humanWon) {
    if (!silent) {
      const prize = phase === "final" ? CUP_PRIZE.champion : CUP_PRIZE[nextPrizeKey];
      if (prize) {
        CAREER.finances.cash += prize;
        pushTransferLog(`Copa do Brasil: classificação${phase === "final" ? " como campeão" : ""} rendeu ${fmtBRL(prize)} aos cofres do clube.`, round);
        pushLedger("premiacao", `Copa do Brasil — premiação${phase === "final" ? " de campeão" : ""}`, prize, round);
      }
    }
  } else {
    cup.humanAlive = false;
    cup.humanEliminatedAtRound = silent ? null : round;
    cup.humanEliminatedStage = phase;
    if (phase === "final" && !silent) {
      CAREER.finances.cash += CUP_PRIZE.runnerUp;
      pushTransferLog(`Copa do Brasil: vice-campeão rendeu ${fmtBRL(CUP_PRIZE.runnerUp)} aos cofres do clube.`, round);
      pushLedger("premiacao", "Copa do Brasil — premiação de vice-campeão", CUP_PRIZE.runnerUp, round);
    }
  }
}

export function resolveCupPhaseLegacy(round, { silent = false } = {}) {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  const phase = cup.phase;
  if (!silent && CUP_ROUNDS[phase] !== round) return null;
  const ties = cup.ties[phase];
  ties.forEach((tie) => {
    const r = silent
      ? { gh: 0, ga: 0, penalties: true, winner: (squadAvgOverallOf(tie.home) + Math.random() * 10) >= (squadAvgOverallOf(tie.away) + Math.random() * 10) ? tie.home : tie.away }
      : simulateCupTie(tie.home, tie.away, round);
    tie.gh = r.gh; tie.ga = r.ga; tie.winner = r.winner; tie.penalties = r.penalties;
    const humanInvolved = String(tie.home) === String(CAREER.clubId) || String(tie.away) === String(CAREER.clubId);
    if (!humanInvolved) return;
    const isHomeTie = String(tie.home) === String(CAREER.clubId);
    const myGoals = isHomeTie ? r.gh : r.ga, oppGoals = isHomeTie ? r.ga : r.gh;
    settleCupTieOutcome({ phase, winner: r.winner, myGoals, oppGoals, round, silent, nextPrizeKey: CUP_PHASES[CUP_PHASES.indexOf(phase) + 1] });
  });
  const results = ties.map((t) => ({ ...t }));
  if (phase === "final") {
    cup.champion = ties[0].winner;
    cup.championIsHuman = String(cup.champion) === String(CAREER.clubId);
    cup.phase = "done";
    // Retenção/Engajamento — "Campeão da Copa" (conquista permanente,
    // nunca reseta). Contador cumulativo, não boolean direto, pro
    // mesmo motivo do "Ídolo"/"Joia da Base": um save de migração
    // "silent" não deveria contar título nenhum retroativo que a
    // simulação normal (com prêmio/notícia de verdade) nunca gerou.
    if (!silent && cup.championIsHuman) {
      CAREER.titlesWonCopa = (CAREER.titlesWonCopa || 0) + 1;
      evaluateAlwaysCheckableAchievements();
    }
  } else {
    const winners = ties.map((t) => t.winner);
    const nextPhase = CUP_PHASES[CUP_PHASES.indexOf(phase) + 1];
    const nextTies = [];
    for (let i = 0; i < winners.length; i += 2) nextTies.push({ home: winners[i], away: winners[i + 1], gh: null, ga: null, winner: null, penalties: false });
    cup.ties[nextPhase] = nextTies;
    cup.phase = nextPhase;
  }
  return { phase, results };
}

export function resolveCupPhaseExpanded(round, { silent = false } = {}) {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  const phase = cup.phase;
  if (phase === "prelim") return resolvePrelim(round, silent);
  const rounds = CUP_ROUNDS_EXPANDED[phase];
  const ties = cup.ties[phase];
  let leg;
  if (silent) {
    leg = ties.some((t) => t.leg1.gh == null) ? 1 : 2;
  } else if (round === rounds.ida) leg = 1;
  else if (round === rounds.volta) leg = 2;
  else return null; // essa rodada não é dia de Copa nesta fase
  let deferredHuman = false;
  ties.forEach((tie) => {
    const humanInvolved = String(tie.home) === String(CAREER.clubId) || String(tie.away) === String(CAREER.clubId);
    if (humanInvolved && !silent) {
      cup.pendingLiveLeg = { phase, leg, round };
      deferredHuman = true;
      return;
    }
    const hostId = leg === 1 ? tie.home : tie.away;
    const guestId = leg === 1 ? tie.away : tie.home;
    const r = silent ? { gh: 0, ga: 0 } : simulateCupLeg(hostId, guestId, round);
    const legScore = leg === 1 ? tie.leg1 : tie.leg2;
    // gh/ga do "tie" são sempre relativos à identidade home/away DO
    // CONFRONTO (não de quem jogou em casa nesta perna) — a perna de
    // volta inverte o mando de campo, então inverte a atribuição aqui.
    if (leg === 1) { legScore.gh = r.gh; legScore.ga = r.ga; }
    else { legScore.gh = r.ga; legScore.ga = r.gh; }
  });
  if (deferredHuman) return { phase, leg, deferred: true, results: ties.map((t) => ({ ...t })) };
  if (leg === 1) return { phase, leg: 1, results: ties.map((t) => ({ ...t })) };
  return finalizeCupPhaseExpanded(phase, round, silent);
}

export function finalizeCupPhaseExpanded(phase, round, silent) {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  const ties = cup.ties[phase];
  ties.forEach((tie) => {
    const aggHome = tie.leg1.gh + tie.leg2.gh, aggAway = tie.leg1.ga + tie.leg2.ga;
    let winner, penalties = false;
    if (aggHome > aggAway) winner = tie.home;
    else if (aggAway > aggHome) winner = tie.away;
    else {
      // Empate no agregado -> pênaltis direto (sem regra de gols fora
      // — abolida na Copa do Brasil e na UEFA de verdade desde 2021,
      // ver checkpoint de desenho aprovado). Mesmo enviesamento leve
      // do formato legado.
      penalties = true;
      winner = partida.cupPenaltyHomeWins(forcaCopa(tie.home), forcaCopa(tie.away), Math.random) ? tie.home : tie.away;
    }
    tie.winner = winner; tie.penalties = penalties;
    const humanInvolved = String(tie.home) === String(CAREER.clubId) || String(tie.away) === String(CAREER.clubId);
    if (!humanInvolved) return;
    const isHomeTie = String(tie.home) === String(CAREER.clubId);
    const myGoals = isHomeTie ? aggHome : aggAway, oppGoals = isHomeTie ? aggAway : aggHome;
    settleCupTieOutcome({ phase, winner, myGoals, oppGoals, round, silent, nextPrizeKey: CUP_PHASES_EXPANDED[CUP_PHASES_EXPANDED.indexOf(phase) + 1] });
  });
  const results = ties.map((t) => ({ ...t }));
  if (phase === "final") {
    cup.champion = ties[0].winner;
    cup.championIsHuman = String(cup.champion) === String(CAREER.clubId);
    cup.phase = "done";
    registrarEdicaoDaCopa(ties[0]);
    if (!silent && cup.championIsHuman) {
      CAREER.titlesWonCopa = (CAREER.titlesWonCopa || 0) + 1;
      evaluateAlwaysCheckableAchievements();
    }
  } else {
    const winners = ties.map((t) => t.winner);
    const nextPhase = CUP_PHASES_EXPANDED[CUP_PHASES_EXPANDED.indexOf(phase) + 1];
    let nextTies;
    if (nextPhase === "r32") {
      // Funde os vencedores da Fase 1 com os cabeças de chave — mesmo
      // sorteio determinístico de sempre, chave própria (não reusa a
      // seed do sorteio da Fase 1, pra não repetir o mesmo embaralhado).
      const pool = shuffleWithRng([...winners, ...cup.seeds], ambiente.rngDaChave(`cup-r32-draw:${CAREER.clubId}:${CAREER.seasonYear}`));
      nextTies = [];
      for (let i = 0; i < pool.length; i += 2) nextTies.push(freshCupTie(pool[i], pool[i + 1]));
    } else {
      nextTies = [];
      for (let i = 0; i < winners.length; i += 2) nextTies.push(freshCupTie(winners[i], winners[i + 1]));
    }
    cup.ties[nextPhase] = nextTies;
    cup.phase = nextPhase;
    materializarAdversarioDaCopa();
  }
  return { phase, leg: 2, results };
}

// ---------- SERIED-001: Série D na Copa ----------

// Força para pênaltis e sorteios: a do elenco (o da D vem do elenco gerado).
export function forcaCopa(clubId) {
  return squadAvgOverallOf(clubId);
}

// Fase preliminar (jogo único, rodada 1): só nas edições com a Série D.
export function resolvePrelim(round, silent = false) {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  if (!silent && round !== CUP_PRELIM_ROUND) return null;
  let deferred = false;
  cup.ties.prelim.forEach((tie) => {
    if (tie.winner != null) return;
    const humanInvolved = String(tie.home) === String(CAREER.clubId) || String(tie.away) === String(CAREER.clubId);
    if (humanInvolved && !silent) {
      cup.pendingLiveLeg = { phase: "prelim", leg: 1, round };
      deferred = true;
      return;
    }
    const r = silent
      ? { gh: 0, ga: 0, penalties: true, winner: (forcaCopa(tie.home) + Math.random() * 10) >= (forcaCopa(tie.away) + Math.random() * 10) ? tie.home : tie.away }
      : simulateCupTie(tie.home, tie.away, round);
    tie.leg1.gh = r.gh; tie.leg1.ga = r.ga; tie.winner = r.winner; tie.penalties = r.penalties;
  });
  if (deferred) return { phase: "prelim", leg: 1, deferred: true, results: cup.ties.prelim.map((t) => ({ ...t })) };
  return finalizePrelim(round, silent);
}

// Decide o jogo único do técnico na preliminar (o placar já está no leg1).
export function decidirPrelimDoTecnico(tie) {
  if (tie.leg1.gh > tie.leg1.ga) { tie.winner = tie.home; tie.penalties = false; }
  else if (tie.leg1.ga > tie.leg1.gh) { tie.winner = tie.away; tie.penalties = false; }
  else { tie.penalties = true; tie.winner = partida.cupPenaltyHomeWins(forcaCopa(tie.home), forcaCopa(tie.away), Math.random) ? tie.home : tie.away; }
}

// Fecha a preliminar: o resultado do técnico (se jogou) e o sorteio da fase 1
// com os vencedores e quem entrou direto.
export function finalizePrelim(round, silent = false) {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  const ties = cup.ties.prelim;
  ties.forEach((tie) => {
    const isHome = String(tie.home) === String(CAREER.clubId);
    if (!isHome && String(tie.away) !== String(CAREER.clubId)) return;
    settleCupTieOutcome({ phase: "prelim", winner: tie.winner, myGoals: isHome ? tie.leg1.gh : tie.leg1.ga, oppGoals: isHome ? tie.leg1.ga : tie.leg1.gh, round, silent, nextPrizeKey: "fase1" });
  });
  const pool = shuffleWithRng([...ties.map((t) => t.winner), ...(cup.prelim.direct || [])], ambiente.rngDaChave(`cup-fase1-draw:${CAREER.clubId}:${CAREER.seasonYear}`));
  const fase1 = [];
  for (let i = 0; i < pool.length; i += 2) fase1.push(freshCupTie(pool[i], pool[i + 1]));
  cup.ties.fase1 = fase1;
  cup.phase = "fase1";
  materializarAdversarioDaCopa();
  return { phase: "prelim", leg: 1, results: ties.map((t) => ({ ...t })) };
}

// O adversário do técnico na Copa, se for da Série D, ganha elenco no save
// (gerado uma vez, o mesmo que teria ao subir) para a partida ao vivo.
export function materializarAdversarioDaCopa() {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  if (!cup || !cup.ties || cup.phase === "done" || !ganchosMundo.elencoGerado) return;
  const tie = (cup.ties[cup.phase] || []).find((t) => String(t.home) === String(CAREER.clubId) || String(t.away) === String(CAREER.clubId));
  if (!tie) return;
  const opp = String(String(tie.home) === String(CAREER.clubId) ? tie.away : tie.home);
  const d = (CAREER.serieDPool || []).find((t) => String(t.id) === opp);
  if (!d || (CAREER.leagueSquads || {})[opp] || (CAREER.elencosSerieD || {})[opp]) return;
  CAREER.elencosSerieD = CAREER.elencosSerieD || {};
  CAREER.elencosSerieD[opp] = ganchosMundo.elencoGerado(d).map((p) => ({ ...p }));
}

// Histórico por edição (separado das ligas): campeão, vice e a campanha do
// técnico. Guarda as últimas MAX_COPA_HISTORICO edições.
export const MAX_COPA_HISTORICO = 15;
export function registrarEdicaoDaCopa(finalTie) {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  if (!cup || !cup.expanded) return;
  const me = String(CAREER.clubId);
  const meus = [];
  ["prelim", ...CUP_PHASES_EXPANDED].forEach((ph) => ((cup.ties || {})[ph] || []).forEach((t) => {
    if (String(t.home) !== me && String(t.away) !== me) return;
    const casa = String(t.home) === me;
    const placar = (l) => (l && l.gh != null ? (casa ? [l.gh, l.ga] : [l.ga, l.gh]) : null);
    meus.push({ fase: ph, adversario: String(casa ? t.away : t.home), ida: placar(t.leg1), volta: ph === "prelim" ? null : placar(t.leg2), venceu: String(t.winner) === me, penaltis: !!t.penalties });
  }));
  const vice = String(finalTie.winner) === String(finalTie.home) ? finalTie.away : finalTie.home;
  CAREER.copaHistorico = [...(CAREER.copaHistorico || []), {
    ano: CAREER.seasonYear, campeao: String(cup.champion), vice: String(vice), participantes: cup.participantes || null,
    fase: cup.championIsHuman ? "campeao" : (cup.humanEliminatedStage || null), jogos: meus,
  }].slice(-MAX_COPA_HISTORICO);
}


// PARIDADE-CPU · E1a: a escalação da CPU (11 titulares e 11 reservas, pela
// mesma escalação automática do seu time, virada.convocacaoDaCpu). Com a
// regra desligada (testes de equivalência), o XI de sempre (pickCpuXI).
export function escalacaoDaCpu(clubId, round, formation) {
  if (PARIDADE_CPU.convocacao && ganchosMundo.convocacaoCpu) return ganchosMundo.convocacaoCpu(clubId, round, formation);
  return { formation: null, starters: pickCpuXI(leagueSquadFor(clubId)), bench: [] };
}
export function xiDaCpu(clubId, round, formation) { return escalacaoDaCpu(clubId, round, formation).starters; }

// ---------- PARIDADE-CPU · E1b: o técnico da CPU ----------
// `PARIDADE_CPU.tecnico` (estado.js): false só nos testes de equivalência.
// Perfil (D1, decisão do Murilo 19/11, "Do clube + variação"): ousadia de −1
// (retranca) a +1 (ofensivo), do porte do clube (força de jogo contra a média
// da divisão) mais uma variação sorteada uma vez por clube e guardada no save
// (CAREER.perfisCpu). A comissão técnica da CPU fica embutida aqui (D12).
const mediasDaDivisao = new WeakMap();
export function perfilDoTecnico(clubId) {
  const CAREER = carreiraAtual();
  CAREER.perfisCpu = CAREER.perfisCpu || {};
  const id = String(clubId);
  if (CAREER.perfisCpu[id] == null) {
    const r = ambiente.rngDaChave(`perfil-tecnico:${id}`)();
    CAREER.perfisCpu[id] = Math.round((r * 0.6 - 0.3) * 100) / 100;
  }
  const forca = (t) => { const f = forcaDeJogo(t); return f.atk && f.def ? f.atk / f.def : 1; };
  const club = teamById(clubId);
  const lista = ligaAtual().some((t) => String(t.id) === id) ? ligaAtual() : (CAREER.divisionTeams[club.competitionId] || ligaAtual());
  // A média da divisão, guardada só na memória durante a rodada (E2: a
  // rodada das 3 divisões pede o perfil de ~120 técnicos).
  const chave = `${CAREER.seasonYear}:${CAREER.currentRound}:${lista.length}:${lista.map((t) => t.id).join(",")}`;
  let media = mediasDaDivisao.get(lista);
  if (!media || media.chave !== chave) {
    const pares = lista.map(forca);
    media = { chave, valor: pares.length ? pares.reduce((a, b) => a + b, 0) / pares.length : 1 };
    mediasDaDivisao.set(lista, media);
  }
  media = media.valor;
  const porte = clamp((forca(club) / media - 1) * 2, -0.6, 0.6);
  return clamp(porte + CAREER.perfisCpu[id], -1, 1);
}
// As 4 posturas, da mais fechada à mais aberta: formação e eixos (ritmo,
// pressão, linha defensiva; passe neutro), pelas mesmas tabelas do seu time.
export const POSTURAS_CPU = [
  { id: "retranca", nome: "retranca", formation: "5-4-1", tactics: { ritmo: 2, pressao: 3, linhaDefensiva: 2, estiloPasse: 3 } },
  { id: "defensiva", nome: "postura defensiva", formation: "4-5-1", tactics: { ritmo: 3, pressao: 3, linhaDefensiva: 3, estiloPasse: 3 } },
  { id: "equilibrada", nome: "postura equilibrada", formation: "4-4-2", tactics: { ritmo: 3, pressao: 3, linhaDefensiva: 3, estiloPasse: 3 } },
  { id: "ofensiva", nome: "postura ofensiva", formation: "4-3-3", tactics: { ritmo: 4, pressao: 4, linhaDefensiva: 3, estiloPasse: 3 } },
];
const NEUTRA = 2;
// Postura no pré-jogo: o perfil, a diferença de força para o adversário
// (observável: a força de jogo dos clubes) e o mando. O mais fraco tende a
// se fechar contra o mais forte; o mais forte, a propor o jogo.
export function posturaDaCpu(clubId, adversarioId, mandante) {
  if (!PARIDADE_CPU.tecnico) return null; // sem a regra: a escalação e a tática neutras de antes
  const forca = (id) => { const f = forcaDeJogo(teamById(id)); return f.atk && f.def ? f.atk / f.def : 1; };
  const razao = forca(clubId) / Math.max(0.01, forca(adversarioId));
  // Calibrado (baseline 20/11) para a maioria dos jogos sair equilibrada e a
  // retranca ficar para quem é bem mais fraco; a média de gols da divisão
  // fica na da GOLS-REAIS.
  const ponto = 0.5 * perfilDoTecnico(clubId) + clamp((razao - 1) * 1.2, -0.8, 0.8) + (mandante ? 0.1 : -0.1);
  const nivel = ponto <= -0.9 ? 0 : ponto <= -0.4 ? 1 : ponto < 0.5 ? 2 : 3;
  return { ...POSTURAS_CPU[nivel], nivel };
}
// E1b, PR2: as substituições da CPU na sua partida, no início de cada bloco
// (sem sorteio), dentro da mesma cota do seu time (`limite`):
// 1) lesionado em campo sai na hora (reserva da mesma posição, senão o melhor);
// 2) nas janelas do 2º tempo (45', 60', 75'), os 2 mais cansados (condição
//    abaixo de 55) dão lugar a reservas da posição;
// 3) aos 75', perdendo, troca o pior defensor/meia pelo melhor atacante do banco.
// O expulso não volta (já saiu do XI). Devolve os lances ("substituicao").
export const CANSACO_TROCA_CPU = 55;
export function substituicoesDaCpu(lm, minuto, perdendo, limite) {
  if (!PARIDADE_CPU.tecnico || !lm.cpuBench) return [];
  lm.cpuSubs = lm.cpuSubs || 0;
  const lances = [];
  const disponiveis = () => lm.cpuBench.filter((p) => p.status === "ok");
  const trocar = (sai, entra) => {
    const i = lm.cpuXI.indexOf(sai);
    if (i < 0 || !entra || lm.cpuSubs >= limite) return false;
    if (!subst.cpuPodeTrocarAgora(lm, minuto)) return false; // SUBST-FIFA-001: 3 paradas
    lm.cpuXI[i] = entra;
    // CAMPO-001: quem entra assume a vaga de quem sai.
    if (Array.isArray(lm.cpuVagas)) lm.cpuVagas = lm.cpuVagas.map((id) => (id === sai.id ? entra.id : id));
    lm.cpuBench = lm.cpuBench.filter((p) => p !== entra);
    lm.cpuSubs++;
    subst.cpuGastarParada(lm, minuto);
    lances.push({ type: "substituicao", minute: minuto, mine: false, entra: entra.name, saiu: sai.name });
    return true;
  };
  const daPosicao = (g) => disponiveis().filter((p) => p.group === g).sort((a, b) => b.overall - a.overall)[0] || disponiveis().filter((p) => p.group !== "G").sort((a, b) => b.overall - a.overall)[0];
  // 1) Lesionado em campo.
  lm.cpuXI.filter((p) => p.status === "contundido").forEach((p) => {
    const entra = p.group === "G" ? disponiveis().find((x) => x.group === "G") : daPosicao(p.group);
    trocar(p, entra);
  });
  // 2) Cansaço, nas janelas do 2º tempo.
  if (minuto >= 45) {
    lm.cpuXI.filter((p) => p.group !== "G" && (p.condition == null ? 100 : p.condition) < CANSACO_TROCA_CPU)
      .sort((a, b) => (a.condition ?? 100) - (b.condition ?? 100)).slice(0, 2)
      .forEach((p) => { const entra = disponiveis().filter((x) => x.group === p.group && (x.condition ?? 100) > (p.condition ?? 100)).sort((a, b) => b.overall - a.overall)[0]; trocar(p, entra); });
  }
  // 3) Plano: aos 75', perdendo, mais um atacante.
  if (minuto === 75 && perdendo && !lm.cpuPlanoUsado) {
    const atacante = disponiveis().filter((p) => p.group === "F").sort((a, b) => b.overall - a.overall)[0];
    const sai = lm.cpuXI.filter((p) => p.group === "D" || p.group === "M").sort((a, b) => a.overall - b.overall)[0];
    if (atacante && sai && trocar(sai, atacante)) lm.cpuPlanoUsado = true;
  }
  return lances;
}

// No intervalo: perdendo, abre um nível; ganhando, fecha um (o perfil
// ousado segura a vantagem só com 2+ gols); empate, mantém. Devolve a
// postura nova ou null (sem mudança). Só eixos: a formação fica (como o seu
// time, mudar a formação no meio do jogo custa efetividade).
export function posturaNoIntervalo(clubId, atual, golsPro, golsContra) {
  if (!PARIDADE_CPU.tecnico) return null;
  const saldo = golsPro - golsContra;
  const ousadia = perfilDoTecnico(clubId);
  let nivel = atual.nivel;
  if (saldo < 0) nivel = Math.min(3, nivel + 1);
  else if (saldo >= (ousadia > 0.3 ? 2 : 1)) nivel = Math.max(0, nivel - 1);
  if (nivel === atual.nivel) return null;
  return { ...POSTURAS_CPU[nivel], formation: atual.formation, nivel };
}
// Recuperação de condição da CPU depois do jogo: quem não jogou recupera,
// pela mesma regra do seu elenco (applyConditionRecovery).
export function recuperarCpu(clubId, jogaramIds) {
  if (!PARIDADE_CPU.convocacao) return;
  recuperar(leagueSquadFor(clubId), new Set(jogaramIds));
}

export const CPU_XI_MIX = { G: 1, D: 4, M: 4, F: 2 };

export function pickCpuXI(squad) {
  if (!squad.length) return [];
  const okFirst = squad.filter((p) => p.status === "ok");
  const pool = okFirst.length >= 11 ? okFirst : squad; // sem gente "ok" suficiente, usa todo mundo mesmo
  const used = new Set();
  const xi = [];
  Object.entries(CPU_XI_MIX).forEach(([g, n]) => {
    pool.filter((p) => p.group === g && !used.has(p.id)).sort((a, b) => b.overall - a.overall)
      .slice(0, n).forEach((p) => { xi.push(p); used.add(p.id); });
  });
  if (xi.length < 11) {
    pool.filter((p) => !used.has(p.id)).sort((a, b) => b.overall - a.overall)
      .slice(0, 11 - xi.length).forEach((p) => { xi.push(p); used.add(p.id); });
  }
  return xi;
}

export function resolveOtherDivisionsRound(round) {
  const CAREER = carreiraAtual();
  if (!CAREER.otherDivisions) return; // carreira sem o sistema ativado (ver migrateCareerDefaults) — nada a fazer
  Object.entries(CAREER.otherDivisions).forEach(([compId, division]) => {
    // PARIDADE-CPU · E2: com os jogadores, como os jogos CPU × CPU da sua
    // divisão (minutos, cartões, lesões, autores e recuperação por atleta).
    if (PARIDADE_CPU.divisoes) {
      const times = new Map((CAREER.divisionTeams[compId] || []).map((t) => [String(t.id), { ...t, competitionId: t.competitionId || compId }]));
      (division.schedule[round] || []).forEach((fx) => {
        const home = times.get(String(fx.home)), away = times.get(String(fx.away));
        if (!home || !away) return;
        const { gh, ga } = jogoCpuComJogadores(fx, round, home, away, true);
        tabela.applyResult(division.standings, { home: fx.home, away: fx.away, gh, ga });
        if (CAREER.mundo && ganchosMundo.resultadoDoMundo) ganchosMundo.resultadoDoMundo(compId, { home: fx.home, away: fx.away, gh, ga });
      });
      return;
    }
    // GOLS-REAIS: a força de jogo (nível de gols da divisão).
    const teamsById = new Map((CAREER.divisionTeams[compId] || []).map((t) => [String(t.id), forcaDeJogo({ ...t, competitionId: t.competitionId || compId })]));
    // Fase 12, etapa 2: rodada só de placar (motor/rodada.js).
    const feitos = rodada.playSimpleRound(division.schedule[round] || [], teamsById, division.standings, Math.random);
    if (CAREER.mundo && ganchosMundo.resultadoDoMundo) feitos.forEach((r) => ganchosMundo.resultadoDoMundo(compId, r));
  });
}

export const CASH_HISTORY_MAX = 8;

export function pushCashSnapshot(round) {
  const CAREER = carreiraAtual();
  CAREER.cashHistory = CAREER.cashHistory || [];
  CAREER.cashHistory.push({ round, cash: CAREER.finances.cash });
  if (CAREER.cashHistory.length > CASH_HISTORY_MAX) CAREER.cashHistory.shift();
}

// PARIDADE-CPU · E3, PR3 (CPU-08): a CPU exerce a opção facultativa pelo
// preço (até 1,2× o valor de mercado), pelo caixa e pela contribuição (ele
// seria titular ou rotação no elenco dela), em vez de sorteio.
export function shouldExerciseBuyOption(option, { human, clubId, player }) {
  if (!option) return false;
  if (option.mandatory) return true;
  if (human) return false;
  if (PARIDADE_CPU.contratos && clubId != null && player) {
    const caixa = caixaDaCpu(clubId);
    const papel = mercado.papelNoElenco(player, leagueSquadFor(clubId));
    return option.value <= (player.value || 0) * 1.2 && (caixa == null || caixa >= option.value) && papel !== "reserva";
  }
  return Math.random() < 0.55;
}

export function settleLoanOut(clubId, p) {
  const CAREER = carreiraAtual();
  const club = teamById(clubId);
  const option = p.loanBuyOption;
  if (shouldExerciseBuyOption(option, { human: false, clubId, player: p })) {
    CAREER.finances.cash += option.value;
    moverCaixaCpu(clubId, -option.value); // PARIDADE-CPU · E3 (D2)
    delete p.onLoanFromClubId; delete p.loanReturnRound; delete p.loanBuyOption;
    pushTransferLog(`${club.name} acionou a cláusula de compra e ficou definitivamente com ${p.name} por ${fmtBRL(option.value)}.`, CAREER.currentRound);
    pushLedger("transferencia", `Cláusula de compra — ${p.name} (${club.name})`, option.value, CAREER.currentRound);
    avisar(`${abbreviateName(p.name)} foi comprado em definitivo pelo ${club.name}!`);
    return;
  }
  CAREER.leagueSquads[clubId] = (CAREER.leagueSquads[clubId] || []).filter((x) => x !== p);
  delete p.onLoanFromClubId; delete p.loanReturnRound; delete p.loanBuyOption;
  CAREER.squad.push(p);
  pushTransferLog(`${p.name} voltou do empréstimo no ${club.name}.`, CAREER.currentRound);
  avisar(`${abbreviateName(p.name)} voltou do empréstimo!`, { type: "pos" });
}

export function settleLoanIn(p) {
  const CAREER = carreiraAtual();
  const option = p.loanBuyOption;
  let buys = false;
  if (option) {
    if (option.mandatory) buys = true;
    else {
      // Opcional do seu lado: só compra se realmente couber no
      // orçamento com o salário CHEIO de volta (contrato definitivo
      // não sai mais pelo valor reduzido do empréstimo).
      const wageAfter = wageBillOf(CAREER.squad) - p.wage + p.loanOriginalWage;
      buys = CAREER.finances.cash >= option.value && wageAfter <= CAREER.finances.wageCap;
      // MERCADO-001 (v6): a opção revalida caixa, folha, parcelas e orçamento
      // pela mesma avaliação (a taxa fixada na assinatura e o salário cheio).
      if (buys && economia.economiaV6(CAREER)) buys = economia.avaliarOperacao(estadoFinanceiroDoTecnico(CAREER), { taxa: option.value, salario: Math.max(0, p.loanOriginalWage - p.wage) }).ok;
    }
  }
  // A obrigação registrada na assinatura sai dos compromissos (uma vez).
  if (CAREER.compromissos) CAREER.compromissos = CAREER.compromissos.filter((c) => c.playerId !== p.id);
  if (buys) {
    CAREER.finances.cash -= option.value;
    moverCaixaCpu(p.loanFromClubId, option.value); // PARIDADE-CPU · E3 (D2)
    p.wage = p.loanOriginalWage;
    p.origin = "principal";
    delete p.loanFromClubId; delete p.loanOriginalWage; delete p.loanWagePct; delete p.loanReturnRound; delete p.loanBuyOption;
    pushTransferLog(`Você acionou a cláusula e comprou ${p.name} em definitivo por ${fmtBRL(option.value)}.`, CAREER.currentRound);
    pushLedger("transferencia", `Cláusula de compra — ${p.name}`, -option.value, CAREER.currentRound);
    avisar(`${abbreviateName(p.name)} contratado em definitivo!`, { type: "pos" });
    return;
  }
  const fromId = String(p.loanFromClubId);
  const fromClub = teamById(fromId);
  CAREER.squad = CAREER.squad.filter((x) => x !== p);
  p.origin = "principal";
  if (p.loanOriginalWage != null) p.wage = p.loanOriginalWage;
  delete p.loanFromClubId; delete p.loanOriginalWage; delete p.loanWagePct; delete p.loanReturnRound; delete p.loanBuyOption;
  entrarNoElencoCpu(fromId, p);
  const remainingIds = new Set(CAREER.squad.map((x) => x.id));
  CAREER.lineup.starters = CAREER.lineup.starters.map((id) => (id && remainingIds.has(id) ? id : null));
  CAREER.lineup.bench = CAREER.lineup.bench.filter((id) => remainingIds.has(id));
  pushTransferLog(`${p.name} voltou pro ${fromClub.name} depois do empréstimo.`, CAREER.currentRound);
  avisar(`Empréstimo de ${abbreviateName(p.name)} terminou — ele voltou pro ${fromClub.name}.`);
}

export function checkMidSeasonLoanReturns(round) {
  const CAREER = carreiraAtual();
  Object.keys(CAREER.leagueSquads).forEach((clubId) => {
    const due = (CAREER.leagueSquads[clubId] || []).filter((p) =>
      p.onLoanFromClubId && String(p.onLoanFromClubId) === String(CAREER.clubId) && p.loanReturnRound != null && p.loanReturnRound <= round
    );
    due.forEach((p) => settleLoanOut(clubId, p));
  });
  CAREER.squad.filter((p) => p.origin === "loan" && p.loanReturnRound != null && p.loanReturnRound <= round)
    .forEach((p) => settleLoanIn(p));
}

export function autoFixLineup(round) {
  const CAREER = carreiraAtual();
  const changes = [];
  const usedIds = new Set([...CAREER.lineup.starters.filter(Boolean), ...CAREER.lineup.bench]);
  CAREER.lineup.starters = CAREER.lineup.starters.map((id, idx) => {
    const p = id ? CAREER.squad.find((x) => x.id === id) : null;
    if (p && p.status === "ok") return id;
    const grp = FORMATIONS[CAREER.lineup.formation][idx][0];
    const benchPlayers = CAREER.lineup.bench.map((bid) => CAREER.squad.find((x) => x.id === bid)).filter(Boolean);
    let repl = benchPlayers.find((x) => x.status === "ok" && x.group === grp)
      || benchPlayers.find((x) => x.status === "ok")
      || CAREER.squad.filter((x) => x.status === "ok" && !usedIds.has(x.id)).sort((a, b) => b.overall - a.overall)
        .find((x) => x.group === grp)
      || CAREER.squad.filter((x) => x.status === "ok" && !usedIds.has(x.id)).sort((a, b) => b.overall - a.overall)[0];
    if (repl) {
      usedIds.delete(id); usedIds.add(repl.id);
      CAREER.lineup.bench = CAREER.lineup.bench.filter((x) => x !== repl.id);
      if (p) changes.push(`${abbreviateName(repl.name)} entra no time titular no lugar de ${abbreviateName(p.name)} (indisponível)`);
      return repl.id;
    }
    return null;
  });
  return changes;
}

// PARIDADE-CPU · E1a, PR2 (19/11): a força de jogo de um lado, a MESMA regra
// para o seu time e para a CPU (antes era só a sua; a CPU jogava com a força
// do clube). Sobre a força de jogo do clube (GOLS-REAIS, forcaDeJogo):
// - XI em campo contra a média do elenco principal (ataque e defesa);
// - completude (titulares aptos; o expulso conta na vaga, EXPULSAO);
// - formação e tática (tacticMod);
// - condição média do XI.
// o: { club, elenco, titulares (jogadores), formation, tacticMod, expulsosEmCampo }
export function forcaDoLado({ club, elenco, titulares, formation, tacticMod, expulsosEmCampo = 0 }) {
  // "loan" conta junto com "principal" aqui — jogador emprestado é
  // força de verdade do seu elenco enquanto estiver com você (mesmo
  // critério de wageBillOf).
  const principal = elenco.filter((p) => p.origin === "principal" || p.origin === "loan");
  const baselineAtk = avg(principal.map((p) => p.atk)) || 60;
  const baselineDef = avg(principal.map((p) => p.def)) || 60;
  const starters = titulares.filter((p) => p && p.status === "ok");
  const usable = starters.length ? starters : principal.filter((p) => p.status === "ok").slice(0, 11);
  const startAtk = avg(usable.map((p) => p.atk)) || baselineAtk;
  const startDef = avg(usable.map((p) => p.def)) || baselineDef;
  // GOLS-REAIS: a força de jogo do clube (nível de gols do campeonato).
  const base = forcaDeJogo(club);
  const completeness = clamp((usable.length + expulsosEmCampo) / 11, 0.6, 1);
  let atkMult = clamp(startAtk / baselineAtk, 0.7, 1.3) * completeness;
  let defMult = clamp(startDef / baselineDef, 0.7, 1.3) * completeness;
  const fMod = FORMATION_MOD[formation] || { atk: 1, def: 1 };
  atkMult *= fMod.atk * tacticMod.atk;
  defMult *= fMod.def * tacticMod.def;
  const avgCond = avg(usable.map((p) => p.condition)) ?? 100;
  atkMult *= 0.85 + 0.15 * (avgCond / 100);
  defMult *= 0.90 + 0.10 * (avgCond / 100);
  // GOLS-001: o fator de gols da carreira, metade no ataque e metade na
  // defesa (o λ é ataque × defesa do outro: os dois juntos dão o fator).
  const g = partida.GOLS.ativa ? Math.sqrt(partida.GOLS.fator) : 1;
  return {
    atk: clamp(base.atk * atkMult * g, 0.35, 2.6),
    def: clamp((base.def / clamp(defMult, 0.55, 1.6)) * g, 0.3, 2.6),
    starters: usable,
  };
}

export function computeHumanStrength(club) {
  const CAREER = carreiraAtual();
  // EXPULSAO (17/11): o expulso da partida ao vivo continua contando aqui
  // (a vaga não é reposta); o peso de jogar com menos vem de
  // partida.comExpulsoes, aplicado no bloco (aovivo.resolverBloco).
  const lm = partidaAtual();
  const expulsosEmCampo = partida.EXPULSAO.ativa && lm && !lm.finished && Array.isArray(lm.expulsos)
    ? [...lm.expulsos, ...(lm.foraSemTroca || [])].filter((id) => CAREER.lineup.starters.includes(id)).length : 0; // SUBST-001: e quem saiu sem troca
  const r = forcaDoLado({
    club, elenco: CAREER.squad,
    // LACUNAS-001 (G3): quem joga fora da posição natural rende menos.
    titulares: (() => {
      const t = CAREER.lineup.starters.map((id) => id && CAREER.squad.find((p) => p.id === id));
      return LACUNAS.foraDePosicao ? taticafases.titularesNaVaga(t, FORMATIONS[CAREER.lineup.formation]) : t;
    })(),
    formation: CAREER.lineup.formation, tacticMod: comFases(CAREER, combinedTacticMod()), expulsosEmCampo,
  });
  // POSICOES-001: os titulares devolvidos são os atletas do elenco (jogos,
  // gols e cansaço caem neles), não as cópias com o rendimento da vaga.
  if (LACUNAS.foraDePosicao) r.starters = r.starters.map((p) => CAREER.squad.find((q) => q.id === p.id) || p);
  return r;
}

// SEMANA-001 (R06): os desenhos com bola / sem bola e as instruções
// individuais (motor/taticafases.js). Sem nada disso no save, igual a antes.
export function comFases(CAREER, tacticMod) {
  if (!CAREER.taticaFases && !CAREER.instrucoesIndividuais) return tacticMod;
  const titulares = (CAREER.lineup.starters || []).map((id) => id && CAREER.squad.find((p) => p.id === id)).filter(Boolean);
  const f = taticafases.modificador({ vagas: FORMATIONS[CAREER.lineup.formation], fases: CAREER.taticaFases, instrucoes: CAREER.instrucoesIndividuais, titulares });
  return { ...tacticMod, atk: tacticMod.atk * f.atk, def: tacticMod.def * f.def };
}

// PARIDADE-CPU · E1a, PR2: a força da CPU pela mesma regra (forcaDoLado), com
// o XI convocado (escalacaoDaCpu), a formação dela e a tática neutra até o
// perfil do técnico (E1b). `expulsosEmCampo`: os expulsos dela na partida ao
// vivo (o XI já não tem o expulso; o peso vem de partida.comExpulsoes).
// Com a regra desligada (testes de equivalência): a força do clube, como antes.
export const TATICA_NEUTRA = { atk: 1, def: 1 };
export function forcaDaCpu(clubId, club, titulares, expulsosEmCampo = 0, formation = "4-4-2", tacticMod = TATICA_NEUTRA) {
  if (!PARIDADE_CPU.forca) return { ...forcaDeJogo(club), starters: titulares };
  let elenco = leagueSquadFor(clubId);
  if (!elenco.length) {
    const d = (carreiraAtual().serieDPool || []).find((t) => String(t.id) === String(clubId));
    elenco = d && ganchosMundo.elencoGerado ? ganchosMundo.elencoGerado(d) : titulares;
  }
  // POSICOES-001: a CPU também rende menos fora da posição (mesma regra do
  // seu time); só com o XI completo e na ordem das vagas.
  const vagas = FORMATIONS[formation];
  const xi = LACUNAS.foraDePosicao && vagas && Array.isArray(titulares) && titulares.length === vagas.length ? taticafases.titularesNaVaga(titulares, vagas) : titulares;
  const r = forcaDoLado({ club, elenco, titulares: xi, formation, tacticMod, expulsosEmCampo });
  // Os titulares devolvidos são os atletas de verdade (jogos, gols, cartões
  // e cansaço caem neles), não as cópias com o rendimento da vaga.
  if (xi !== titulares) { const orig = new Map(titulares.filter(Boolean).map((p) => [p.id, p])); r.starters = r.starters.map((p) => orig.get(p.id) || p); }
  return r;
}

export const INJURY_HISTORY_MAX = 10;
export const INJURY_HISTORY_MAX_CPU = 3;

export const INJURY_SEVERITY = [
  { type: "leve", label: "Leve", chance: 0.70, minRounds: 1, maxRounds: 3 },
  { type: "media", label: "Média", chance: 0.25, minRounds: 4, maxRounds: 7 },
  { type: "grave", label: "Grave", chance: 0.05, minRounds: 8, maxRounds: 14 },
];

export function injurySeverityLabel(type) {
  return (INJURY_SEVERITY.find((t) => t.type === type) || INJURY_SEVERITY[0]).label;
}

export function rollInjurySeverity() {
  const roll = Math.random();
  let acc = 0;
  for (const tier of INJURY_SEVERITY) {
    acc += tier.chance;
    if (roll < acc) return tier;
  }
  return INJURY_SEVERITY[0];
}

export function injuryChanceFor(p) {
  const physFactor = clamp((70 - (p.phys || 70)) / 100, 0, 0.3);
  const condFactor = clamp((70 - (p.condition == null ? 100 : p.condition)) / 100, 0, 0.3);
  return clamp(0.02 + physFactor * 0.02 + condFactor * 0.02, 0.02, 0.04);
}

export function attributeGoals(starters, goals, suppress) {
  const events = [];
  if (!starters || !starters.length || !goals) return events;
  // FASE 2 (b) — moral pesa no sorteio (ver moraleFactor); factor 1
  // pra quem nunca teve moral mexida (CPU/moral neutra), não muda nada.
  // Fase 12, etapa 1: quem marca e quem dá o passe vem do motor
  // (motor/partida.js, pickGoalAuthors, mesmos pesos e mesma ordem de
  // sorteio); aqui só se aplica no jogador o que foi sorteado.
  // - goalsSeason: contador SÓ da temporada atual, zerado na virada de
  //   ano (ver renewHumanSquad/renewLeagueSquad); goalsCareer nunca zera.
  // - Gol e assistência são UM evento atômico (assistPlayer); ~8% dos
  //   gols viram "de pênalti" na narrativa (sem assistência), sem somar
  //   gol nenhum (o placar já estava fechado pelo lambda).
  const picks = partida.pickGoalAuthors(starters, goals, Math.random, suppress);
  picks.forEach(({ scorer, assister }) => {
    scorer.goalsCareer = (scorer.goalsCareer || 0) + 1;
    scorer.goalsSeason = (scorer.goalsSeason || 0) + 1;
    if (assister) {
      assister.assistsCareer = (assister.assistsCareer || 0) + 1;
      assister.assistsSeason = (assister.assistsSeason || 0) + 1;
    }
  });
  // UX-MERCADO-001 — ids junto dos nomes pra o lance virar link pro
  // perfil do jogador (ver playerLinkHTML/matchEventsSummaryHTML).
  events.push(...partida.goalEvents(picks));
  return events;
}

// SAF-003 (S4): o CT novo do dono (nível 2) corta o risco de lesão em 15%.
// Só os clubes SAF podem ter o CT novo: procura o time dos titulares neles.
export function multLesaoDoCt(CAREER, starters) {
  const g = ganchosMundo.saf;
  if (!g || !g.nivelDoCt || !CAREER || !CAREER.saf || !starters || !starters.length) return 1;
  for (const id of Object.keys(CAREER.saf)) {
    if (g.nivelDoCt(id) < 2) continue;
    const sq = String(id) === String(CAREER.clubId) ? CAREER.squad : (CAREER.leagueSquads || {})[id];
    if (sq && sq.includes(starters[0])) return 1 - treino.CT_EFEITO.lesao;
  }
  return 1;
}

export function applyMatchWearChunk(starters, round, chunkShare, appearedSet) {
  const CAREER = carreiraAtual();
  const events = [];
  const redCardIds = [];
  if (!starters || !starters.length) return { events, redCardIds };
  const multCt = multLesaoDoCt(CAREER, starters);
  starters.forEach((p) => {
    if (appearedSet && !appearedSet.has(p.id)) {
      p.apps = (p.apps || 0) + 1;
      // Item 6 da lista de melhorias ("histórico individual do
      // jogador... jogos/gols/assistências por ano") — appsSeason
      // reaproveita o MESMO padrão de goalsSeason/assistsSeason
      // (reseta na virada de temporada, ver renewHumanSquad/
      // renewLeagueSquad); p.apps continua sendo o total DE CARREIRA,
      // nunca zera, como sempre foi.
      p.appsSeason = (p.appsSeason || 0) + 1;
      appearedSet.add(p.id);
    }
    const roll = Math.random();
    if (roll < 0.012 * chunkShare) {
      p.status = "suspenso"; p.outUntilRound = round + 1; p.yellowCards = 0;
      events.push({ type: "vermelho", player: p.name, playerId: p.id });
      redCardIds.push(p.id);
    } else if (roll < 0.11 * chunkShare) {
      p.yellowCards = (p.yellowCards || 0) + 1;
      events.push({ type: "amarelo", player: p.name, playerId: p.id });
      if (p.yellowCards >= 3) {
        if (partida.EXPULSAO.ativa) {
          // EXPULSAO (17/11): o 3º amarelo acumulado só suspende para o
          // próximo jogo — o jogador segue em campo (não é expulsão). No seu
          // elenco a suspensão fica pendente até o fim da rodada
          // (semana.refreshAvailability); na CPU, como sempre.
          p.yellowCards = 0;
          // PARIDADE-CPU · E1a, PR2: na CPU também (ele segue em campo e conta
          // na força); a suspensão vale no fim da rodada (refreshAvailability).
          if ((CAREER.squad && CAREER.squad.includes(p)) || PARIDADE_CPU.forca) p.suspensaoPendente = round + 1;
          else { p.status = "suspenso"; p.outUntilRound = round + 1; }
        } else {
          p.status = "suspenso"; p.outUntilRound = round + 1; p.yellowCards = 0;
          redCardIds.push(p.id);
        }
      }
    }
    if (p.status === "ok" && Math.random() < injuryChanceFor(p) * chunkShare * multCt) {
      const severity = rollInjurySeverity();
      const dur = severity.minRounds + Math.floor(Math.random() * (severity.maxRounds - severity.minRounds + 1));
      // Bloco 5 ("pendentes" — tela "Histórico de fadiga") — snapshot da
      // fadiga ANTES desta lesão (a linha de baixo ainda vai atualizar
      // p.condition pelo desgaste deste chunk) — injuryChanceFor já pesa
      // condição/físico na chance de lesão, então essa correlação é
      // real, não só decorativa.
      const fadigaAntes = Math.round(100 - (p.condition == null ? 100 : p.condition));
      p.status = "contundido"; p.outUntilRound = round + dur; p.injurySeverity = severity.type;
      p.injuryHistory = p.injuryHistory || [];
      // PARIDADE-CPU · E2: o jogador da CPU guarda as últimas 3 lesões, sem a
      // fadiga (só a preparação física do seu elenco mostra o histórico),
      // para o save caber com as 3 divisões jogando com os jogadores.
      const daCpu = PARIDADE_CPU.divisoes && !(CAREER.squad && CAREER.squad.includes(p));
      p.injuryHistory.push(daCpu ? { round, severity: severity.type, durationRounds: dur } : { round, severity: severity.type, durationRounds: dur, fadigaAtInjury: fadigaAntes });
      while (p.injuryHistory.length > (daCpu ? INJURY_HISTORY_MAX_CPU : INJURY_HISTORY_MAX)) p.injuryHistory.shift();
      // Central de notificações (Bloco 8 pendentes) — só o SEU clube
      // (applyMatchWearChunk também roda pros outros 19 times, ver
      // resolveCpuFixture; CAREER.squad contém as MESMAS referências de
      // jogador do seu elenco, então .includes() por identidade basta,
      // sem precisar de um parâmetro extra só pra isso). Gate pelo
      // toggle "Alertas de lesão" de Configurações.
      if (CAREER.squad && CAREER.squad.includes(p)) {
        pushNotification("lesao", `${abbreviateName(p.name)} sofreu uma lesão (${injurySeverityLabel(severity.type)}) — fora por ${dur} rodada(s).`, { gateBy: "lesao" });
      }
      // AJUSTE (Play-by-Play v2, pedido do usuário — documento "BR Data
      // Play-by-Play", catálogo INJURY) — a lesão já existia (a
      // mecânica em si é de antes desta sessão), só era silenciosa: não
      // virava evento nenhum no feed ao vivo. Agora narrada como
      // qualquer outro evento (ver COMMENTARY_BANK.lesao).
      events.push({ type: "lesao", player: p.name, playerId: p.id });
    }
    p.condition = clamp((p.condition == null ? 100 : p.condition) - (15 + Math.random() * 15) * chunkShare, 25, 100);
  });
  return { events, redCardIds };
}

export function simulatePlayerEvents(starters, goals, round) {
  if (!starters || !starters.length) return [];
  const appeared = new Set(); // local — replica o "apps += 1 uma vez" de sempre numa chamada só
  const wear = applyMatchWearChunk(starters, round, 1, appeared);
  return [...attributeGoals(starters, goals), ...wear.events];
}

export function freshMatchBucket() { return { j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0 }; }

export function freshCareerTotals() {
  return {
    j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, cleanSheets: 0, yellow: 0, red: 0, assists: 0,
    home: freshMatchBucket(), away: freshMatchBucket(),
    biggestWin: null, biggestLoss: null,
    longestWinStreak: 0, longestUnbeatenStreak: 0,
    seasonsPlayed: 0,
    // Copa do Brasil — separada do campeonato de pontos corridos (jogo
    // único eliminatório, decisão do usuário: "incluir, separado dos
    // números do Brasileirão").
    copaEditions: 0, copaJ: 0, copaV: 0, copaE: 0, copaD: 0, copaGp: 0, copaGc: 0,
    copaSemisReached: 0, copaFinalsReached: 0,
  };
}

// PARIDADE-CPU · E1a, PR2 (decisão do Murilo 19/11, "Corrigir e
// recalibrar"): quem JOGOU também recupera depois do jogo, uma fração do que
// falta para 100 (sem sorteio). Antes, o seu titular só se recuperava porque
// cada jogo CPU × CPU da rodada chamava, por engano, a recuperação do seu
// elenco (~9 vezes por rodada). Com 45%, quem joga toda rodada entra em campo
// com ~80 de condição; com dois jogos na semana, menos (rodar o elenco vale).
export const RECUPERACAO_POS_JOGO = 0.45;
function recuperar(lista, jogaram) {
  lista.forEach((p) => {
    const c = p.condition == null ? 100 : p.condition;
    if (!jogaram.has(p.id)) p.condition = clamp(c + (10 + Math.random() * 12), 0, 100);
    else if (PARIDADE_CPU.forca) p.condition = clamp(Math.round(c + RECUPERACAO_POS_JOGO * (100 - c)), 0, 100);
  });
}
export function applyConditionRecovery(starterIds) {
  recuperar(carreiraAtual().squad, new Set(starterIds));
}

export function myLeaguePosition() {
  const CAREER = carreiraAtual();
  return sortedStandings().findIndex((r) => String(r.id) === String(CAREER.clubId)) + 1;
}

export function resolveCpuFixture(fx, round) {
  const CAREER = carreiraAtual();
  const { gh, ga, events } = jogoCpuComJogadores(fx, round, teamById(fx.home), teamById(fx.away), true);
  const result = { home: fx.home, away: fx.away, gh, ga };
  if (events.length) result.events = events;
  applyResultToStandings(result);
  (CAREER.resultsByRound[round] = CAREER.resultsByRound[round] || []).push(result);
  return result;
}

// O jogo CPU × CPU com os jogadores (PARIDADE-CPU, E2: o mesmo da sua divisão,
// das outras divisões e da Copa): postura, XI, força, cartões e lesões,
// autores dos gols e recuperação de quem jogou. Devolve o placar e os lances.
// O 3º amarelo da CPU vale logo depois do jogo dela (a suspensão pendente só
// existia para o jogador terminar a partida em campo). Aplicar aqui, e não no
// fim da rodada, deixa o jogo do meio da semana (Copa) e qualquer tela vendo o
// mesmo elenco (PARIDADE-CPU · E3).
export function fecharSuspensoesCpu(clubId, round) {
  if (!PARIDADE_CPU.mercado) return;
  leagueSquadFor(clubId).forEach((p) => aplicarSuspensaoPendente(p, round));
}
// PARIDADE-CPU · E4: depois do jogo de liga da CPU, a mesma evolução por
// rodada jogada do seu elenco (treino.agingWeek) e a moral pela regra da sua
// partida (gancho moralCpu, em aovivo.js).
export function depoisDoJogoDaCpu(clubId, titulares, banco, golsPro, golsContra) {
  if (!PARIDADE_CPU.evolucao) return;
  const sq = leagueSquadFor(clubId);
  if (!sq.length) return;
  const patches = treino.agingWeek({ squad: sq, playedIds: titulares.map((p) => p.id), roundsSoFar: Math.max(0, carreiraAtual().currentRound - 1) }, Math.random);
  sq.forEach((p) => { Object.assign(p, patches.get(p.id)); delete p.attrTrend; });
  if (ganchosMundo.moralCpu) ganchosMundo.moralCpu(sq, titulares, banco, golsPro, golsContra);
}
export function jogoCpuComJogadores(fx, round, home, away, liga = false) {
  // E1b: a postura de cada técnico (formação e eixos) no pré-jogo.
  const ph = posturaDaCpu(fx.home, fx.away, true), pa = posturaDaCpu(fx.away, fx.home, false);
  const fh = ph ? ph.formation : undefined, fa = pa ? pa.formation : undefined;
  const eh = escalacaoDaCpu(fx.home, round, fh), ea = escalacaoDaCpu(fx.away, round, fa);
  const hs = forcaDaCpu(fx.home, home, eh.starters, 0, fh, tacticModDe(ph && ph.tactics));
  const as = forcaDaCpu(fx.away, away, ea.starters, 0, fa, tacticModDe(pa && pa.tactics));
  // GE-BALANCE-003 (issue #30) — ver comentário em simulateCupLeg.
  const placar = partida.scoreGoals(hs, as, 1, Math.random);
  let { gh, ga } = placar;
  let homeEvents, awayEvents;
  if (partida.EXPULSAO.ativa) {
    // EXPULSAO (17/11): cartões antes dos autores dos gols; o expulso pesa
    // do minuto dele até o fim (partida.golsComExpulsoes).
    const wh = applyMatchWearChunk(hs.starters, round, 1, new Set());
    const wa = applyMatchWearChunk(as.starters, round, 1, new Set());
    ({ gh, ga } = partida.golsComExpulsoes(gh, ga, partida.goalLambdas(hs, as), wh.redCardIds.length, wa.redCardIds.length, Math.random));
    homeEvents = [...attributeGoals(hs.starters, gh), ...wh.events];
    awayEvents = [...attributeGoals(as.starters, ga), ...wa.events];
  }
  // FASE 2 (a) — pedido do usuário: "estatísticas reais de todos os
  // times". Antes só o SEU time tinha elenco individual — o
  // adversário virava "Gol do <Time>" sem autor (ver histórico desse
  // comentário no git). Agora TODO clube tem elenco (ver
  // buildLeagueSquads/pickCpuXI), então toda partida da rodada —
  // não só a sua — credita gol/assistência/cartão a um jogador de
  // verdade, alimentando o ranking de artilheiros da competição
  // inteira (ver renderEstatisticas) mesmo em jogos CPU x CPU.
  if (!partida.EXPULSAO.ativa) {
    homeEvents = simulatePlayerEvents(hs.starters, gh, round);
    awayEvents = simulatePlayerEvents(as.starters, ga, round);
  }
  // PARIDADE-CPU · E1a, PR2: jogo CPU × CPU não recupera mais o SEU elenco
  // (era engano: ~9 recuperações extras por rodada para o seu time).
  if (!PARIDADE_CPU.forca) {
    applyConditionRecovery(hs.starters.map((p) => p.id));
    applyConditionRecovery(as.starters.map((p) => p.id));
  }
  recuperarCpu(fx.home, hs.starters.map((p) => p.id));
  recuperarCpu(fx.away, as.starters.map((p) => p.id));
  fecharSuspensoesCpu(fx.home, round); fecharSuspensoesCpu(fx.away, round);
  if (liga) { depoisDoJogoDaCpu(fx.home, hs.starters, eh.bench, gh, ga); depoisDoJogoDaCpu(fx.away, as.starters, ea.bench, ga, gh); }
  return { gh, ga, events: [...homeEvents, ...awayEvents] };
}

export function finishRoundTail(round, allResults, humanMatch, standingsBefore) {
  const CAREER = carreiraAtual();
  // BUG CORRIGIDO: resultsByRound guardava o placar (e os eventos) de
  // TODOS os 380 jogos da temporada pra sempre, mas só a rodada
  // imediatamente anterior é lida em algum lugar (renderCentral, "Último
  // jogo"). Isso fazia o save crescer sem parar e, num relato real de
  // "não dá pra salvar o progresso" ao simular rodada, passar do limite
  // de 400KB do careerStore (server/src/careerStore.js) depois de
  // algumas dezenas de rodadas — daí em diante TODO PUT /api/career
  // falhava (413). Mantém só a rodada atual e a anterior.
  Object.keys(CAREER.resultsByRound).forEach((k) => {
    if (Number(k) < round - 1) delete CAREER.resultsByRound[k];
  });
  // Nova feature — Marcação individual: a designação só vale pro
  // confronto que acabou de rolar (é sobre um jogador ESPECÍFICO do
  // adversário DESSA rodada) — sempre limpa depois do jogo, força o
  // técnico a decidir de novo antes da próxima partida em vez de deixar
  // um efeito antigo grudado sem ninguém perceber.
  CAREER.manMarking = null;
  const nextRound = round + 1;
  refreshAvailability(nextRound);
  const lineupChanges = autoFixLineup(nextRound);
  CAREER.currentRound = nextRound;
  // LACUNAS-001 (G6): a promessa de minutos é avaliada no apito final do
  // jogo da liga (cumprida assim que o 3º jogo acontece; quebrada quando a
  // última rodada do prazo passa), e não só quando o relógio volta a andar.
  for (const h of promessas.avaliar(CAREER)) {
    pushNotification("conversa", h.resultado === "cumprida"
      ? `${abbreviateName(h.nome)}: promessa de minutos cumprida. A moral subiu.`
      : `${abbreviateName(h.nome)}: promessa de minutos quebrada. A moral caiu.`);
  }
  // FASE 3 (item 3) — empréstimo de 6 meses (loanReturnRound definido)
  // pode terminar NO MEIO da temporada — checa isso toda rodada, antes
  // do resto do fluxo (folha salarial, mercado) rodar com o elenco já
  // atualizado. Empréstimo de temporada inteira só resolve em
  // advanceSeason (ver resolveLoanReturns).
  checkMidSeasonLoanReturns(nextRound);
  // FASE 2 (b) — paga a folha salarial do elenco PRINCIPAL a cada
  // rodada simulada (aproximação: ~4 rodadas por mês numa temporada de
  // 38 rodadas, então 1/4 da folha mensal por rodada) — o caixa vai
  // diminuindo de verdade ao longo da temporada mesmo antes de existir
  // mercado de transferências (fase seguinte) pra gastar nele.
  // GE-CALENDAR-001 — com calendário, salário/patrocínio/TV são MENSAIS
  // (cobrados quando a semana vira o mês, ver advanceCalendarWeek, no fim
  // deste turno); sem calendário (carreira antiga até a próxima virada),
  // segue 1/4 do mês por rodada como sempre.
  let wagePaid = 0, sponsorIncome = 0;
  if (!calendarOn()) {
    // FASE 2 (b)/FASE 4 (item 5)/Bloco 6: 1/4 do mês de folha, comissão e
    // olheiros por rodada e 1/38 do patrocínio da temporada (motor/financas.js).
    const m = financas.roundEntries({
      squad: CAREER.squad, staffHired: !!(CAREER.technicalStaff && CAREER.technicalStaff.hired), scouts: CAREER.scouts, sponsorship: CAREER.sponsorship,
    });
    applyFinanceEntries(m.entries, round);
    wagePaid = m.wagePaid; sponsorIncome = m.sponsorIncome;
  }
  // Nova feature (Bloco 3) — parcelas de contratações já FECHADAS
  // (ver finalizeIncomingPurchase) continuam descontando o caixa a
  // cada rodada MESMO fora da janela de contratações (é dívida já
  // assumida, não uma negociação nova) — ver processPendingInstallments.
  const installmentsPaid = processPendingInstallments();
  if (installmentsPaid) pushLedger("parcela", "Parcela de contratação", -installmentsPaid, round);
  // Nova feature (Bloco 3, 3/4) — parcelas de vendas já FECHADAS (ver
  // acceptListingOffer) entram no caixa a cada rodada, mesmo espírito
  // de installmentsPaid acima, só que dinheiro chegando em vez de
  // saindo (ver processPendingReceivables).
  const installmentsReceived = processPendingReceivables();
  if (installmentsReceived) pushLedger("transferencia", "Parcela de venda", installmentsReceived, round);
  // Bloco 4 — extrato/mini-gráfico de caixa (ver pushCashSnapshot/
  // pushLedger) e andamento de obra do estádio (ver
  // tickStadiumUpgrade): 1x por rodada simulada, igual ao resto do
  // pagamento acima. ticketRevenue (bilheteria) já foi somado ao caixa
  // antes, em finishLiveMatch — só falta registrar no extrato aqui.
  if (humanMatch && humanMatch.ticketRevenue) {
    pushLedger("bilheteria", "Renda de bilheteria (jogo em casa)", humanMatch.ticketRevenue.revenue, round);
  }
  tickStadiumUpgrade();
  tickScoutMissions(round);
  pushCashSnapshot(round);
  // FASE 2 (c) — mercado de transferências: os outros 19 times também
  // negociam entre si (ver simulateAiTransfers) e, de vez em quando,
  // um deles propõe comprar um jogador SEU (ver maybeGenerateOffer,
  // resolvido em Mercado com aceitar/recusar).
  // FASE 1 (item 2) — só roda dentro da janela de transferências (ver
  // transferWindowStatus): fora da janela o mercado inteiro esfria,
  // não só a sua ação de comprar — senão os outros 19 times
  // continuariam negociando por baixo dos panos, minando a mesma
  // tensão de prazo que a janela existe pra criar.
  // JANELA-001 (J4): na janela aberta, os acordos chegam antes do mercado da CPU.
  if (ganchos.efetivarAcordos) ganchos.efetivarAcordos(round);
  if (transferWindowStatus(round).open) {
    simulateAiTransfers(round);
    maybeGenerateOffer(round);
  }
  // Nova feature (Bloco 3) — resolve as propostas de compra pendentes
  // (ver resolvePendingOffersOutRound) MESMO fora da janela: a
  // proposta já foi enviada legitimamente dentro dela, só a resposta
  // do clube que pode cair um pouco depois do fechamento.
  resolvePendingOffersOutRound(round);
  // Nova feature (Bloco 3, 3/4) — sorteia propostas novas pros anúncios
  // de venda ativos (ver resolvePendingListingsRound) — mesmo raciocínio
  // de rodar fora da janela também (vender sempre foi liberado o ano
  // inteiro, ver transferWindowStatus).
  resolvePendingListingsRound();
  resolveLoanListingsRound(); // EMPRESTIMO-DISPONIVEL
  // Nova feature (pedido do usuário: "reinicie o tema do
  // rebaixamento") — a tabela das 2 divisões que o técnico não joga
  // avança 1 rodada em segundo plano, junto com a sua (ver
  // resolveOtherDivisionsRound — sem efeito nenhum em carreira sem o
  // sistema ativado).
  resolveOtherDivisionsRound(round);
  // FASE 2 (a) — Copa do Brasil: só resolve alguma coisa nas 4 rodadas
  // certas (ver CUP_ROUNDS) e só se seu clube ainda estiver na
  // competição (resolveCupPhase devolve null em qualquer outro caso —
  // ver comentário lá).
  const cup = resolveCupPhase(round);
  // FASE 4 (item 3) — notícias da rodada (ver generateRoundNews) — só
  // faz sentido calcular DEPOIS de tudo (tabela e Copa já atualizadas
  // pra essa rodada), mas usando o standingsBefore capturado no início
  // de simulateRound (ANTES de qualquer resultado dessa rodada mexer
  // na tabela) pra saber quem virou líder etc.
  const news = generateRoundNews(round, allResults, standingsBefore);
  // AJUSTE (pedido do usuário: "esperava uma tela exclusiva pra
  // notícias nos padrões de um portal de esportes") — até aqui as
  // manchetes só existiam durante o modal de resultados da rodada, sem
  // ficar guardadas em lugar nenhum. Agora também entram num feed
  // navegável (ver renderNewsScreen), com round/temporada anexados pra
  // dar contexto — mais NOVAS primeiro, capado em NEWS_FEED_MAX pra
  // não pesar o save (mesmo espírito de MAX_SEASON_HISTORY). AJUSTE
  // (pedido do usuário, revisão das modais de pós-jogo) — o flash
  // rápido dentro do modal de resultados da rodada foi removido (a
  // cobertura completa já mora na tela de Notícias, que abre antes
  // dele no mesmo fluxo); `news` não sai mais no objeto devolvido
  // abaixo, só alimenta CAREER.newsFeed aqui.
  const roundEntries = news.map((n) => ({ ...n, round, seasonYear: CAREER.seasonYear }));
  CAREER.newsFeed = roundEntries.concat(CAREER.newsFeed || []);
  if (CAREER.newsFeed.length > registro.NEWS_FEED_MAX) CAREER.newsFeed.length = registro.NEWS_FEED_MAX;
  // SAF-002: rumores e andamento das negociações de SAF (motor/saf.js).
  if (ganchosMundo.saf && ganchosMundo.saf.rodada) ganchosMundo.saf.rodada(CAREER, round);
  // Central de notificações (Bloco 8 pendentes) — "posicao" não tem
  // toggle no mockup (sempre entra); "partida" (lembrete do próximo
  // jogo) tem toggle em Configurações. Comparado contra standingsBefore
  // (capturado ANTES desta rodada em simulateRound), não um campo à
  // parte — evita divergir se algo mudar a tabela no meio do caminho.
  const posBefore = positionInStandings(standingsBefore);
  const posAfter = myLeaguePosition();
  if (posBefore && posAfter && posBefore !== posAfter) {
    const verbo = posAfter < posBefore ? "subiu para" : "caiu para";
    pushNotification("posicao", `${CAREER.clubName} ${verbo} o ${posAfter}º lugar após a rodada.`);
  }
  if (calendarOn()) {
    const money = advanceCalendarWeek();
    wagePaid = money.wagePaid; sponsorIncome = money.sponsorIncome;
  }
  const nextFixture = (CAREER.schedule[nextRound] || []).find((m) => String(m.home) === String(CAREER.clubId) || String(m.away) === String(CAREER.clubId));
  if (nextFixture) {
    const oppId = String(nextFixture.home) === String(CAREER.clubId) ? nextFixture.away : nextFixture.home;
    const opp = teamById(oppId);
    if (opp) pushNotification("partida", `Seu próximo jogo é contra o ${opp.name}.`, { gateBy: "partida" });
  }
  return { round, humanMatch, allResults, lineupChanges, wagePaid, sponsorIncome, installmentsPaid, installmentsReceived, newOffer: CAREER.pendingOffer, cup };
}

export function resolveRoundInstant(round, fixtures, standingsBefore) {
  const allResults = fixtures.map((fx) => resolveCpuFixture(fx, round));
  return finishRoundTail(round, allResults, null, standingsBefore);
}
