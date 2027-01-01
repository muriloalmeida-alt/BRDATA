/* ===================================================================
   MOTOR — VIRADA DE TEMPORADA, COPA E CRIAÇÃO (plano "sem página
   escondida", etapa F, 09/11)
   -------------------------------------------------------------------
   Extraídas de carreira.js sem mudar regra nem texto (os comentários de
   cada regra continuam junto dos atalhos em carreira.js):
   - a virada de temporada (advanceSeason): histórico, premiações,
     reputação, objetivos, demissão, patrocínio, empréstimos que voltam,
     renovação dos elencos, acesso e rebaixamento, orçamento, campeões,
     tabela e calendário novos, meta da diretoria e propostas de clube;
   - a montagem da Copa da temporada (setupCup, nos 2 formatos);
   - a criação de carreira (montarCarreira, os elencos de todos os
     clubes, a escalação automática, as divisões, o patrocínio inicial).

   O que vem da página entra pelo ambiente (motor/semana.js): os nomes, o
   sorteio por chave, a temporada real, os jogadores de cada clube
   (buscarJogadores, que pode ir à API), os times da Série D, o escudo, a
   fonte de dados (modoReal) e a herança do técnico que trocou de clube.
   Não chama a tela: avisos viram o evento "aviso".
=================================================================== */
import { carreiraAtual, definirCarreira, ligaAtual, definirLigaAtual, todosTimes, definirTodosTimes, competicaoAtual, definirCompeticaoAtual, timePorId, forcaMediaDoElenco, PARIDADE_CPU, divisoesDoPais, DIVISOES_BRASIL, rodadasDaTemporada } from "./estado.js";
import * as estado from "./estado.js";
import { ambiente, abrirRazao, applyCalendarMonthlyFinances, avisar, CALENDAR_PHASE_BY_MONTH, leagueSquadFor, marketTeamsPool, MAX_LEAGUE_SQUAD, MAX_LEAGUE_SQUAD_OTHER_DIVISION, MAX_PRINCIPAL, MIN_LEAGUE_SQUAD, MIN_LEAGUE_SQUAD_OTHER_DIVISION, minSquadSizeFor, pushTransferLog, viradaDoCaixaCpu, AGENTES_LIVRES_MAX, limiteDeAgentesLivres, entrarNoElencoCpu, caixaDaCpu, maxSquadSizeFor } from "./semana.js";
import { CUP_PRELIM_ROUND, CUP_ROUNDS, CUP_ROUNDS_EXPANDED, FORMATIONS, SECTOR_IDS, SECTOR_INSTRUCTIONS, freshCareerTotals, freshCupTie, materializarAdversarioDaCopa, resolveCupPhase, settleLoanIn, settleLoanOut, shuffleWithRng } from "./fechamento.js";
import { ensureObjectivesFresh, evaluateSeasonEndAchievements, freshAchievementsState, freshObjectiveList, freshObjectivesState, pushNotification } from "./registro.js";
import { freshTeamStats } from "./aovivo.js";
import { boardGoalMet, derivePotentialForAdult, promotionRelegation, seasonAwards } from "./temporada.js";
import { defaultTrainingPlan } from "./treino.js";
import * as financas from "./financas.js";
import * as economia from "./economia.js";
import * as tabela from "./tabela.js";
import * as temporada from "./temporada.js";
import * as treino from "./treino.js";
import * as calendario from "./calendario.js";
import * as registro from "./registro.js";
import * as posicoes from "./posicoes.js";
import { fmtBRL } from "./texto.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const teamById = (id) => timePorId(id);
const squadAvgOverallOf = (clubId) => forcaMediaDoElenco(clubId);
const averageOverall = (list) => estado.mediaOverall(list);
const sortedStandings = () => tabela.sortRows(carreiraAtual().standings);
const sortedDivisionRows = (compId) => tabela.sortRows(divisionStandingsFor(compId));
const myLeaguePosition = () => sortedStandings().findIndex((r) => String(r.id) === String(carreiraAtual().clubId)) + 1;
const wageBillOf = (squad) => financas.wageBill(squad);
const initialFinances = (squad) => financas.initialFinances(squad);
const technicalStaffMonthlyCost = () => financas.staffMonthlyCost(carreiraAtual().squad);
const scoutsMonthlyCost = () => financas.scoutsMonthlyCost(carreiraAtual().scouts);
const applySeasonReputationDelta = (goalWasMet, award) => { const c = carreiraAtual(); c.reputation = temporada.seasonReputation(c.reputation, goalWasMet, award, c.clubId); };
// ECON-001b: contrato gerado na escala do clube (economia v2; sem ela, null).
const escalaDoClube = (id) => economia.escalaDe(carreiraAtual(), id);
const envJogador = () => ({ firstNames: ambiente.primeirosNomes, lastNames: ambiente.sobrenomes, liveSeason: ambiente.temporadaReal(), escala: escalaDoClube });
const buildBasePlayer = (club, idx, rng) => temporada.buildBasePlayer(club, idx, rng, envJogador());
const buildGeneratedProPlayer = (club, idx, rng) => temporada.buildGeneratedProPlayer(club, idx, rng, envJogador());
const computeContractFields = (overall, age, potential, rng, clubId = null, grupo = null) => temporada.computeContractFields(overall, age, potential, rng, ambiente.temporadaReal(), clubId == null ? null : escalaDoClube(clubId), grupo);

export function defaultSectorTactics() {
  const out = {};
  SECTOR_IDS.forEach((sector) => {
    out[sector] = {};
    SECTOR_INSTRUCTIONS[sector].forEach((instr) => { out[sector][instr.id] = 3; });
  });
  return out;
}

// As 3 do Brasil (a tela antiga e saves brasileiros). No motor, use
// estado.divisoesDoPais(): no save do mundo são as divisões do país.
export const ALL_COMPETITIONS_ORDER = DIVISOES_BRASIL;

export function mapPositionGroup(raw) {
  const s = String(raw || "").toLowerCase();
  if (!s) return null;
  if (s.includes("goal") || s.includes("goleiro")) return "G";
  if (s.includes("defen") || s.includes("zagueiro") || s.includes("lateral") || s.includes("back")) return "D";
  if (s.includes("mid") || s.includes("meia") || s.includes("volante")) return "M";
  if (s.includes("attack") || s.includes("forward") || s.includes("ataque") || s.includes("atacante")) return "F";
  return null;
}

export function backfillPlayerPotential(p) {
  if (p.potential != null) return;
  p.potential = derivePotentialForAdult(p.overall, p.age, ambiente.rngDaChave(`potential-backfill:${p.id}`));
}

export function buildRealPlayer(raw, club, rng) {
  const group = mapPositionGroup(raw.position) || ["D", "M", "F"][Math.floor(rng() * 3)];
  const ratingBase = raw.rating != null ? clamp((raw.rating - 5) / 4, 0, 1) : 0.5;
  const gpg = raw.games ? (raw.goals || 0) / raw.games : 0;
  const apg = raw.games ? (raw.assists || 0) / raw.games : 0;
  const prod = clamp(gpg * 3 + apg * 1.6, 0, 1);
  const clubFactor = (group === "F" || group === "M") ? club.atk : (2 - club.def);
  // MUNDO-001 (M6b-3): `club.ajusteNivel` desloca o overall pelo nível da
  // liga do clube no mundo (MUN-02, força comparável entre ligas); clube do
  // Brasil não tem o campo (0, como sempre).
  const overall = Math.round(clamp(56 + ratingBase * 18 + prod * 10 + (clubFactor - 1) * 10 + (club.ajusteNivel || 0) + (rng() * 10 - 5), 42, 92));
  const atk = clamp(Math.round(overall + (group === "F" ? 6 : group === "M" ? 2 : -10) + Math.round(rng() * 6 - 3)), 30, 96);
  const def = clamp(Math.round(overall + (group === "D" || group === "G" ? 6 : -10) + Math.round(rng() * 6 - 3)), 30, 96);
  const phys = clamp(Math.round(58 + rng() * 30), 40, 92);
  // AJUSTE (pedido do usuário: "a idade de todos os atletas está
  // incorreta... buscar a idade na API, pois ela é fundamental pra
  // moral do atleta") — raw.age agora vem de verdade do fornecedor
  // (ver mapPlayerEntry em adapter.js / mapPlayerFromSquad em
  // sportmonks.js) — o sorteio 18-35 continua só como rede de
  // segurança pra quando o fornecedor não tiver esse dado (ex.: Modo
  // Exemplo sem chave configurada, ou resposta incompleta da API).
  const age = Number.isFinite(raw.age) && raw.age > 0 ? Math.round(raw.age) : 18 + Math.floor(rng() * 18);
  // Nova feature (pedido do usuário: "atributos precisam ser mais
  // reais... evolução menos agressiva") — teto de crescimento por
  // idade, ver derivePotentialForAdult (bloco de comentário grande
  // acima de buildRealPlayer).
  const potential = derivePotentialForAdult(overall, age, rng);
  return {
    id: `real_${raw.id}`, name: raw.name || "Jogador", photo: raw.photo || null,
    group, age, overall, atk, def, phys, potential,
    origin: "principal", real: true,
    status: "ok", outUntilRound: null, yellowCards: 0, condition: 100, morale: 70,
    // FASE 4 (item 1) — relacionamento jogador-técnico, ver bloco de
    // comentário logo acima de applyMoraleAfterMatch.
    benchStreak: 0, moraleReason: "Neutro no clube", moraleTrend: "estavel",
    wantsTransfer: false, lastTalkRound: null,
    goalsCareer: 0, assistsCareer: 0, apps: 0,
    ...computeContractFields(overall, age, potential, rng, club && club.id, group),
  };
}

export async function buildSquad(club) {
  const rng = ambiente.rngDaChave(`squad:${club.id}:${ambiente.temporadaReal()}`); // global de js/data.js
  const raw = await ambiente.buscarJogadores(club.id);
  const realPlayers = raw.slice(0, MAX_PRINCIPAL).map((p) => buildRealPlayer(p, club, rng));
  const missing = Math.max(0, temporada.MIN_PRINCIPAL - realPlayers.length);
  const filler = Array.from({ length: missing }, (_, i) => buildGeneratedProPlayer(club, i, rng));
  const base = Array.from({ length: 16 }, (_, i) => buildBasePlayer(club, i, rng));
  return [...realPlayers, ...filler, ...base];
}

export function sponsorshipTier() {
  const CAREER = carreiraAtual();
  return financas.sponsorshipTier((CAREER.seasonHistory || [])[0], !!(CAREER.cup && CAREER.cup.championIsHuman));
}

export function generateSponsorProposals(kind) {
  const e = carreiraAtual() && carreiraAtual().economia;
  return financas.sponsorProposals(kind, sponsorshipTier(), Math.random, (e && e.versao >= 2 && e.patrocinio) || 1);
}

export function initSponsorship() {
  const CAREER = carreiraAtual();
  const sign = (kind) => {
    const p = generateSponsorProposals(kind)[0];
    return { empresa: p.empresa, valorTemporada: p.valorTemporada, temporadasRestantes: p.duracao };
  };
  CAREER.sponsorship = { master: sign("master"), material: sign("material") };
  CAREER.sponsorProposals = { master: null, material: null };
}

export function advanceSponsorshipSeason() {
  const CAREER = carreiraAtual();
  ["master", "material"].forEach((kind) => {
    const deal = CAREER.sponsorship[kind];
    if (deal) {
      deal.temporadasRestantes -= 1;
      if (deal.temporadasRestantes <= 0) {
        CAREER.sponsorship[kind] = null;
        CAREER.sponsorProposals[kind] = generateSponsorProposals(kind);
      }
    } else if (!CAREER.sponsorProposals[kind]) {
      CAREER.sponsorProposals[kind] = generateSponsorProposals(kind);
    }
  });
}

export function computeBoardGoal() {
  const CAREER = carreiraAtual();
  const leagueSquadsOwnDivision = Object.entries(CAREER.leagueSquads || {})
    .filter(([teamId]) => Object.prototype.hasOwnProperty.call(CAREER.standings, teamId))
    .flatMap(([, squad]) => squad);
  return temporada.computeBoardGoal(CAREER.squad.filter((p) => p.origin === "principal"), leagueSquadsOwnDivision);
}

export const CLUB_PROPOSAL_MIN_OVR_GAP = 3;

export function maybeGenerateClubProposals() {
  const CAREER = carreiraAtual();
  CAREER.clubProposals = CAREER.clubProposals || [];
  if (CAREER.clubProposals.length) return;
  const myOverall = averageOverall(CAREER.squad.filter((p) => p.origin === "principal"));
  const reputation = CAREER.reputation == null ? 50 : CAREER.reputation;
  const rng = ambiente.rngDaChave(`club-proposal:${CAREER.clubId}:${CAREER.seasonYear}`);
  const candidates = ligaAtual().filter((t) => String(t.id) !== String(CAREER.clubId)).map((t) => {
    const theirOverall = squadAvgOverallOf(t.id);
    const gap = theirOverall - myOverall;
    const reputationRequired = clamp(Math.round(55 + gap * 3), 40, 95);
    return { t, gap, reputationRequired };
  }).filter((c) => c.gap >= CLUB_PROPOSAL_MIN_OVR_GAP && reputation >= c.reputationRequired);
  if (!candidates.length) return;
  candidates.sort((a, b) => b.gap - a.gap);
  const chosen = candidates[0];
  const budgetOffered = Math.round(wageBillOf(CAREER.leagueSquads[String(chosen.t.id)] || []) * 1.35 * (0.9 + rng() * 0.3) / 1000) * 1000;
  CAREER.clubProposals.push({
    clubId: String(chosen.t.id), clubName: chosen.t.name,
    reputationRequired: chosen.reputationRequired, budgetOffered, seasonYear: CAREER.seasonYear,
  });
}

export const CUP_SEED_COUNT = 4;

export function setupCup(fastForwardFromRound) {
  const CAREER = carreiraAtual();
  return CAREER.serieDPool ? setupCupExpanded(fastForwardFromRound) : setupCupLegacy(fastForwardFromRound);
}

export function setupCupLegacy(fastForwardFromRound) {
  const CAREER = carreiraAtual();
  const strengths = ligaAtual().map((t) => ({ id: t.id, avg: squadAvgOverallOf(t.id) }));
  strengths.sort((a, b) => b.avg - a.avg);
  const qualifiers = strengths.slice(0, 16).map((s) => s.id);
  const humanIn = qualifiers.some((id) => String(id) === String(CAREER.clubId));
  const rng = ambiente.rngDaChave(`cup-draw:${CAREER.clubId}:${CAREER.seasonYear}`);
  const shuffled = shuffleWithRng(qualifiers, rng);
  const r16 = [];
  for (let i = 0; i < shuffled.length; i += 2) r16.push({ home: shuffled[i], away: shuffled[i + 1], gh: null, ga: null, winner: null, penalties: false });
  CAREER.cup = {
    expanded: false,
    active: humanIn,
    phase: "r16",
    humanAlive: humanIn,
    humanEliminatedAtRound: null,
    humanEliminatedStage: null,
    champion: null,
    championIsHuman: false,
    ties: { r16, qf: [], sf: [], final: [] },
  };
  // Módulo de Estatísticas completo — conta mais uma edição disputada
  // (histórico do clube), tanto numa virada de temporada normal quanto
  // na migração de um save antigo que nunca teve Copa (a participação
  // NESTA temporada é real nos dois casos).
  if (humanIn) {
    if (!CAREER.careerTotals) CAREER.careerTotals = freshCareerTotals();
    CAREER.careerTotals.copaEditions = (CAREER.careerTotals.copaEditions || 0) + 1;
  }
  // Migração de save no meio de uma temporada em andamento (ver
  // migrateCareerDefaults): fases cujo round já passou não podem ser
  // "jogadas de verdade" retroativamente — resolve elas por trás
  // (silent:true, sem prêmio nem log) só pra fechar o chaveamento até a
  // fase que ainda está por vir, e a Copa volta ao normal dali em diante.
  if (fastForwardFromRound != null) {
    // Copa inativa (seu clube fora dos 16) nunca é resolvida
    // (resolveCupPhase devolve null sem avançar a fase): sem o
    // `cup.active` aqui, esse laço não terminava e a página travava ao
    // carregar um save antigo depois da rodada 6 (defeito achado na etapa
    // C3, corrigido em 09/11).
    while (CAREER.cup.active && CAREER.cup.phase !== "done" && CUP_ROUNDS[CAREER.cup.phase] < fastForwardFromRound) {
      resolveCupPhase(CUP_ROUNDS[CAREER.cup.phase], { silent: true });
    }
  }
}

export function setupCupExpanded(fastForwardFromRound) {
  const CAREER = carreiraAtual();
  const allTeams = todosTimes();
  // SERIED-001: com a Série D, a Copa tem mais de 64 clubes e ganha uma fase
  // preliminar em jogo único (decisão do Murilo, 13/11).
  const dTeams = (CAREER.serieDPool || []).filter((t) => !allTeams.some((x) => String(x.id) === String(t.id)));
  if (allTeams.length + dTeams.length > 64) setupCupComPreliminar(allTeams, dTeams);
  else {
    const strengths = allTeams.map((t) => ({ id: String(t.id), avg: squadAvgOverallOf(t.id) }));
    strengths.sort((a, b) => b.avg - a.avg);
    const seeds = strengths.slice(0, CUP_SEED_COUNT).map((s) => s.id);
    const seedSet = new Set(seeds);
    const others = allTeams.map((t) => String(t.id)).filter((id) => !seedSet.has(id));
    const rng = ambiente.rngDaChave(`cup-draw:${CAREER.clubId}:${CAREER.seasonYear}`);
    const shuffled = shuffleWithRng(others, rng);
    const fase1 = [];
    for (let i = 0; i < shuffled.length; i += 2) fase1.push(freshCupTie(shuffled[i], shuffled[i + 1]));
    CAREER.cup = {
      expanded: true,
      active: true,
      phase: "fase1",
      seeds,
      pendingLiveLeg: null,
      humanAlive: true,
      humanEliminatedAtRound: null,
      humanEliminatedStage: null,
      champion: null,
      championIsHuman: false,
      ties: { fase1, r32: [], r16: [], qf: [], sf: [], final: [] },
    };
  }
  if (!CAREER.careerTotals) CAREER.careerTotals = freshCareerTotals();
  CAREER.careerTotals.copaEditions = (CAREER.careerTotals.copaEditions || 0) + 1;
  // Mesmo espírito do fast-forward legado (ver setupCupLegacy) — fecha
  // por trás (silent) qualquer perna cujo round já passou numa
  // migração no meio da temporada.
  if (fastForwardFromRound != null) {
    let guard = 0; // defensivo — nunca deveria passar de 13 pernas (7 fases)
    while (CAREER.cup.phase !== "done" && guard++ < 20) {
      const rounds = CAREER.cup.phase === "prelim" ? { ida: CUP_PRELIM_ROUND, volta: null } : CUP_ROUNDS_EXPANDED[CAREER.cup.phase];
      const nextRound = rounds.volta == null || CAREER.cup.ties[CAREER.cup.phase].some((t) => t.leg1.gh == null) ? rounds.ida : rounds.volta;
      if (nextRound >= fastForwardFromRound) break;
      resolveCupPhase(nextRound, { silent: true });
    }
  }
}

function novaCopa({ phase, seeds, ties, prelim, participantes }) {
  return {
    expanded: true, active: true, phase, seeds, prelim, participantes,
    pendingLiveLeg: null, humanAlive: true, humanEliminatedAtRound: null, humanEliminatedStage: null,
    champion: null, championIsHuman: false, ties,
  };
}

// Preliminar (SERIED-001): para chegar a 64 na fase 1, os 2 x (N - 64) clubes
// de menor divisão (D, depois C, depois os mais fracos da B...) jogam um jogo
// único; os outros entram direto na fase 1. Sem cabeças de chave.
export function setupCupComPreliminar(allTeams, dTeams) {
  const CAREER = carreiraAtual();
  const ordemDiv = { brasileirao: 0, serie_b: 1, serie_c: 2, serie_d: 3 };
  const todos = [...allTeams.map((t) => ({ id: String(t.id), div: ordemDiv[t.competitionId] ?? 2 })), ...dTeams.map((t) => ({ id: String(t.id), div: 3 }))];
  const forca = new Map(todos.map((t) => [t.id, squadAvgOverallOf(t.id)]));
  // Ordem de entrada: divisão mais alta primeiro; na mesma divisão, o mais forte.
  todos.sort((a, b) => (a.div - b.div) || (forca.get(b.id) - forca.get(a.id)) || a.id.localeCompare(b.id));
  const N = todos.length;
  const nPrelim = Math.min(N, 2 * (N - 64));
  const direct = todos.slice(0, N - nPrelim).map((t) => t.id);
  const prelimIds = todos.slice(N - nPrelim).map((t) => t.id);
  const shuffled = shuffleWithRng(prelimIds, ambiente.rngDaChave(`cup-prelim-draw:${CAREER.clubId}:${CAREER.seasonYear}`));
  const prelim = [];
  for (let i = 0; i < shuffled.length; i += 2) prelim.push(freshCupTie(shuffled[i], shuffled[i + 1]));
  CAREER.cup = novaCopa({ phase: "prelim", seeds: [], prelim: { direct, round: CUP_PRELIM_ROUND }, participantes: N, ties: { prelim, fase1: [], r32: [], r16: [], qf: [], sf: [], final: [] } });
  materializarAdversarioDaCopa();
}

// Elenco de um clube da Série D (gerado, como o de quem sobe sem dado real):
// para a força na Copa e para enfrentar o técnico. Mesma semente de
// buildLeagueSquad: se o clube subir, os jogadores são os mesmos.
// PARIDADE-CPU · D7 (17/11, decisão do Murilo): 22 jogadores (11 titulares e
// 11 reservas). Os 12 primeiros são os de sempre (mesma semente, mesma
// ordem); os outros 10 vêm em seguida. Não vai para o save, salvo o
// adversário do seu time na Copa (materializarAdversarioDaCopa).
export const ELENCO_SERIE_D = 22;
const elencosGerados = new Map();
export function elencoSerieD(club) {
  const chave = `${club.id}:${ambiente.temporadaReal()}`;
  if (!elencosGerados.has(chave)) {
    const rng = ambiente.rngDaChave(`league-squad:${club.id}:${ambiente.temporadaReal()}`);
    elencosGerados.set(chave, Array.from({ length: ELENCO_SERIE_D }, (_, i) => buildGeneratedProPlayer(club, i, rng)));
  }
  return elencosGerados.get(chave);
}
estado.ganchosMundo.elencoGerado = elencoSerieD;

// PARIDADE-CPU · E1a (18/11): a convocação da CPU é a mesma escalação
// automática do seu time (autoLineup: titulares pela formação, banco de 11
// com goleiro, prefere o principal e desce para a base por posição). Formação
// 4-4-2 até o perfil do técnico (E1b, D1). Disponível = status "ok" (a CPU
// volta de lesão e suspensão em semana.refreshAvailability). Elenco curto
// (D7, decisão do Murilo 17/11): entram jogadores da base gerados na hora,
// sempre os mesmos por clube e temporada, sem ir para o save.
// O2 (decisão do Murilo 19/11, "Base de emergência"): sem goleiro disponível
// para titular e banco, o seu time sobe da base goleiros gerados na hora (o
// mesmo gerador da base), que ficam no elenco. `faltam`: quantos (1 ou 2).
// Sempre os mesmos para o mesmo clube, temporada e ordem de subida.
export function goleirosDeEmergencia(faltam) {
  const CAREER = carreiraAtual();
  const club = teamById(CAREER.clubId);
  // Conta os que já subiram assim (outro socorro na mesma rodada não repete).
  const ja = CAREER.squad.filter((p) => String(p.id).startsWith(`base_${CAREER.clubId}_gol_`)).length;
  const usados = new Set(CAREER.squad.map((p) => p.id));
  return Array.from({ length: faltam }, (_, k) => {
    const n = ja + k;
    const rng = ambiente.rngDaChave(`base-emergencia-gol:${CAREER.clubId}:${CAREER.seasonYear}:${n}`);
    const p = buildBasePlayer(club, 0, rng); // posição 0 da base = goleiro
    let id = `base_${club.id}_gol_${CAREER.seasonYear}_${n}`;
    while (usados.has(id)) id += "x";
    usados.add(id);
    return { ...p, id, group: "G" };
  });
}

export const FORMACAO_CPU = "4-4-2";
const baseDaCpu = new Map();
export function baseSobDemanda(club, ano) {
  const chave = `${club.id}:${ano}`;
  if (!baseDaCpu.has(chave)) {
    const rng = ambiente.rngDaChave(`cpu-base:${club.id}:${ano}`);
    baseDaCpu.set(chave, Array.from({ length: 11 }, (_, i) => ({ ...buildBasePlayer(club, i, rng), id: `cpubase_${club.id}_${ano}_${i}` })));
  }
  return baseDaCpu.get(chave);
}
export function convocacaoDaCpu(clubId, round, formation = FORMACAO_CPU) {
  const CAREER = carreiraAtual();
  let elenco = leagueSquadFor(clubId);
  const d = (CAREER.serieDPool || []).find((t) => String(t.id) === String(clubId));
  if (!elenco.length && d) elenco = elencoSerieD(d);
  const aptos = elenco.filter((p) => p.status === "ok");
  const curto = aptos.length < 22 || aptos.filter((p) => p.group === "G").length < 2;
  const club = d || teamById(clubId);
  const base = curto ? baseSobDemanda(club, CAREER.seasonYear) : [];
  const l = autoLineup([...elenco, ...base], FORMATIONS[formation] ? formation : FORMACAO_CPU, true);
  const porId = new Map([...elenco, ...base].map((p) => [p.id, p]));
  const starters = l.starters.map((id) => porId.get(id)).filter(Boolean);
  const bench = l.bench.map((id) => porId.get(id)).filter(Boolean);
  if (PARIDADE_CPU.evolucao) minutosParaJovem(starters, bench, elenco);
  return {
    formation: l.formation,
    starters, bench,
    baseUsada: [...l.starters, ...l.bench].filter((id) => id && String(id).startsWith("cpubase_")).length,
  };
}
estado.ganchosMundo.convocacaoCpu = convocacaoDaCpu;

// PARIDADE-CPU · E4 (decisão do Murilo 24/11, "Dar minutos para os jovens"):
// a CPU escala, por jogo, até 2 jovens do banco de maior potencial (até 21
// anos, com espaço de crescimento), cada um no lugar do titular mais fraco da
// posição dele, quando a diferença de overall é pequena (JOVENS_CPU.margem). Jogando, ele
// evolui pela regra da rodada jogada (treino.agingWeek), como os seus.
export const JOVENS_CPU = { idadeMax: 21, espaco: 6, margem: 12, porJogo: 2 };
export function minutosParaJovem(starters, bench, elenco = bench) {
  const escalados = [];
  for (let k = 0; k < JOVENS_CPU.porJogo; k++) {
    const j = umJovem(starters, bench, elenco);
    if (!j) break;
    escalados.push(j);
  }
  return escalados;
}
function umJovem(starters, bench, elenco) {
  const jovens = elenco.filter((p) => !starters.includes(p) && p.status === "ok" && (p.age || 99) <= JOVENS_CPU.idadeMax && p.group !== "G"
    && (p.potential || 0) - (p.overall || 0) >= JOVENS_CPU.espaco)
    .sort((a, b) => (b.potential || 0) - (a.potential || 0) || String(a.id).localeCompare(String(b.id)));
  for (const j of jovens) {
    const alvo = starters.filter((p) => p.group === j.group).sort((a, b) => (a.overall || 0) - (b.overall || 0))[0];
    if (!alvo || (alvo.overall || 0) - (j.overall || 0) > JOVENS_CPU.margem) continue;
    starters[starters.indexOf(alvo)] = j;
    // Quem sai do time vai para o banco: no lugar do jovem, se ele estava lá;
    // senão, no do reserva mais fraco da mesma posição (ou no último).
    let vaga = bench.indexOf(j);
    if (vaga < 0) {
      const mesmo = bench.filter((p) => p.group === j.group).sort((a, b) => (a.overall || 0) - (b.overall || 0))[0];
      vaga = mesmo ? bench.indexOf(mesmo) : bench.length - 1;
    }
    if (vaga >= 0) bench[vaga] = alvo;
    return j;
  }
  return null;
}

export function initialStadium() {
  return { capacityBonus: 0, pendingUpgrade: null, completed: [] };
}

export const MAX_SEASON_HISTORY = 15;

// PARIDADE-CPU · E3, PR3 (CPU-08; decisão do Murilo "Lista de agentes
// livres"): na virada, quem a CPU não renova vai para os agentes livres, e a
// reposição usa primeiro um agente livre da mesma posição e do nível de quem
// saiu (até 2 abaixo), com o contrato e o salário do gerado que ocuparia a
// vaga. Quem ficou uma temporada inteira sem clube sai da lista.
export function renovarElencoDaCpu(club, squad) {
  const novo = renewLeagueSquad(club, squad);
  if (!PARIDADE_CPU.contratos) return novo;
  const CAREER = carreiraAtual();
  const ficam = new Set(novo.map((p) => p.id));
  const sairam = squad.filter((p) => !ficam.has(p.id) && p.onLoanFromClubId == null);
  CAREER.agentesLivres = CAREER.agentesLivres || [];
  const gerados = new Set(novo.filter((p) => !squad.some((x) => x.id === p.id)).map((p) => p.id));
  const final = novo.map((f) => {
    if (!gerados.has(f.id)) return f;
    const i = CAREER.agentesLivres.findIndex((a) => a.group === f.group && (a.overall || 0) >= (f.overall || 0) - 2 && (a.age || 0) <= 33 && String(a.ultimoClube) !== String(club.id) && !novo.some((x) => x.id === a.id));
    if (i < 0) return f;
    const a = CAREER.agentesLivres.splice(i, 1)[0];
    delete a.livreDesde; delete a.ultimoClube;
    a.contractUntil = f.contractUntil; a.wage = f.wage; a.status = "ok"; a.outUntilRound = null; a.injurySeverity = null;
    a.appsSeason = 0; a.goalsSeason = 0; a.assistsSeason = 0;
    pushTransferLog(`${club.name} contratou ${a.name}, que estava livre no mercado.`, CAREER.currentRound);
    return a;
  });
  sairam.forEach((p) => {
    CAREER.agentesLivres.push({ ...p, age: (p.age || 0) + 1, status: "ok", outUntilRound: null, injurySeverity: null, livreDesde: { temporada: CAREER.seasonYear - 1, rodada: 0 }, ultimoClube: String(club.id) });
  });
  const comBase = PARIDADE_CPU.evolucao ? promoverBaseDaCpu(club, final) : final;
  // O histórico de lesões da CPU só serve dentro da temporada (nenhuma tela o
  // mostra para a CPU): na virada ele recomeça, para o save não crescer
  // temporada a temporada (a lesão em curso segue pelo status).
  if (PARIDADE_CPU.evolucao) comBase.forEach((p) => { delete p.injuryHistory; });
  while (CAREER.agentesLivres.length > limiteDeAgentesLivres(CAREER)) CAREER.agentesLivres.shift();
  return comBase;
}
// PARIDADE-CPU · E4 (decisão do Murilo 23/11, "Base da CPU"): na virada, cada
// clube da CPU olha 20 jovens da base (o gerador da sua base, com o potencial
// pelo porte do clube) e promove os de maior potencial ao profissional,
// prontos para jogar (overall em BASE_CPU.fatorOverall do potencial), cada um
// no lugar do mais velho da posição (que vai para os agentes livres). Sem isso, com a
// evolução semanal, o nível dos elencos caía ~1,2 por temporada.
export const BASE_CPU = { olhados: 20, promovidos: 3, fatorOverall: 0.9, idadeMin: 18, idadeMax: 20 };
export function promoverBaseDaCpu(club, elenco) {
  const CAREER = carreiraAtual();
  const rng = ambiente.rngDaChave(`base-cpu:${club.id}:${CAREER.seasonYear}`);
  const env = { ...envJogador(), liveSeason: CAREER.seasonYear };
  const gerados = Array.from({ length: BASE_CPU.olhados }, (_, i) => temporada.buildBasePlayer(club, i, rng, env));
  gerados.forEach((j, i) => {
    j.id = `basecpu_${club.id}_${CAREER.seasonYear}_${i}`;
    j.age = BASE_CPU.idadeMin + Math.floor(rng() * (BASE_CPU.idadeMax - BASE_CPU.idadeMin + 1));
  });
  // Decisão do Murilo 24/11 ("a base é do clube"): a base que um treinador
  // deixou no clube (CAREER.basesCpu, ver trocarDeClube) é olhada primeiro,
  // junto com os gerados; ela envelhece um ano e quem passa de 21 sem subir
  // sai do clube.
  const guardada = (CAREER.basesCpu || {})[String(club.id)];
  const daBase = [];
  if (guardada) {
    guardada.forEach((p) => { p.age = (p.age || 0) + 1; });
    const fica = guardada.filter((p) => p.age <= JOVENS_CPU.idadeMax);
    daBase.push(...fica.filter((p) => p.age >= BASE_CPU.idadeMin));
    CAREER.basesCpu[String(club.id)] = fica;
  }
  const jovens = [...daBase, ...gerados]
    .sort((a, b) => (b.potential || 0) - (a.potential || 0) || (daBase.includes(b) - daBase.includes(a))).slice(0, BASE_CPU.promovidos);
  if (guardada) {
    const sobe = new Set(jovens.map((j) => j.id));
    const resto = CAREER.basesCpu[String(club.id)].filter((p) => !sobe.has(p.id));
    if (resto.length) CAREER.basesCpu[String(club.id)] = resto; else delete CAREER.basesCpu[String(club.id)];
  }
  const lista = elenco.slice();
  jovens.forEach((j) => {
    j.origin = "principal";
    j.overall = Math.max(j.overall, Math.round((j.potential || 60) * BASE_CPU.fatorOverall));
    j.atk = Math.max(j.atk, j.overall + (j.group === "F" ? 4 : j.group === "M" ? 1 : -8));
    j.def = Math.max(j.def, j.overall + (j.group === "D" || j.group === "G" ? 4 : -8));
    Object.assign(j, temporada.computeContractFields(j.overall, j.age, j.potential, rng, CAREER.seasonYear - 1, escalaDoClube(club.id), j.group));
    // Sempre no lugar do mais velho da posição (o elenco não cresce).
    {
      const velho = lista.filter((p) => p.onLoanFromClubId == null && p.group === j.group && !voltaramNaVirada.has(String(p.id))).sort((a, b) => (b.age || 0) - (a.age || 0) || a.overall - b.overall)[0];
      if (!velho) return;
      lista.splice(lista.indexOf(velho), 1);
      CAREER.agentesLivres.push({ ...velho, status: "ok", outUntilRound: null, injurySeverity: null, livreDesde: { temporada: CAREER.seasonYear - 1, rodada: 0 }, ultimoClube: String(club.id) });
    }
    lista.push(j);
  });
  return lista;
}
// Na virada (antes das renovações): sai da lista quem está livre desde antes
// da temporada que acabou.
export function viradaDosAgentesLivres() {
  const CAREER = carreiraAtual();
  if (!PARIDADE_CPU.contratos || !CAREER.agentesLivres) return;
  CAREER.agentesLivres = CAREER.agentesLivres.filter((a) => !a.livreDesde || a.livreDesde.temporada >= CAREER.seasonYear - 1);
}
// ECON-005 (R3, recalibração da ECON-004): o elenco da CPU acompanha a
// divisão, para o mercado da CPU não travar com o tempo. Na divisão do
// técnico, quem tem menos de `alvoPropria` é completado. Nas outras (teto de
// 16 pelo tamanho do save), o elenco fica entre `minOutras` e `alvoOutras`:
// sobra 1 vaga para comprar e há peças para vender. Completa primeiro com
// agentes livres do nível, depois com profissionais gerados perto do nível da
// posição no clube, pela `composicao`; corta para os agentes livres o pior
// reserva de posição coberta (o mais velho no empate).
export const ELENCOS_CPU = { alvoPropria: 22, minOutras: 14, alvoOutras: MAX_LEAGUE_SQUAD_OTHER_DIVISION - 1, composicao: { G: 2, D: 7, M: 7, F: 6 }, cobertura: { G: 2, D: 4, M: 4, F: 3 } };
function completarElencoDaCpu(CAREER, id, club, sq, alvo, env) {
  const rng = ambiente.rngDaChave(`elenco-cpu:${id}:${CAREER.seasonYear}`);
  const ids = new Set(sq.map((p) => String(p.id)));
  let n = 0;
  for (let i = 0; sq.length < alvo; i++) {
    const conta = (g) => sq.filter((p) => p.group === g).length;
    const g = Object.keys(ELENCOS_CPU.composicao).sort((a, b) => (conta(a) - ELENCOS_CPU.composicao[a]) - (conta(b) - ELENCOS_CPU.composicao[b]))[0];
    const daPosicao = sq.filter((p) => p.group === g).sort((a, b) => (a.overall || 0) - (b.overall || 0));
    const nivel = daPosicao.length ? daPosicao[Math.floor(daPosicao.length / 2)].overall : Math.round(sq.reduce((s, p) => s + (p.overall || 0), 0) / Math.max(1, sq.length));
    const k = CAREER.agentesLivres.findIndex((a) => a.group === g && Math.abs((a.overall || 0) - nivel) <= 3 && (a.age || 0) <= 33 && String(a.ultimoClube) !== id && !ids.has(String(a.id)));
    let p;
    if (k >= 0) {
      p = CAREER.agentesLivres.splice(k, 1)[0];
      delete p.livreDesde; delete p.ultimoClube;
      Object.assign(p, temporada.computeContractFields(p.overall, p.age, p.potential || null, rng, CAREER.seasonYear - 1, escalaDoClube(id), p.group));
      p.status = "ok"; p.outUntilRound = null; p.injurySeverity = null; p.appsSeason = 0; p.goalsSeason = 0; p.assistsSeason = 0;
      pushTransferLog(`${club.name} contratou ${p.name}, que estava livre no mercado.`, CAREER.currentRound);
    } else {
      p = temporada.buildGeneratedProPlayer(club, i, rng, env);
      temporada.reporNoNivel(p, { group: g, overall: nivel }, rng, env, escalaDoClube(id));
      p.id = `gen_${id}_${CAREER.seasonYear}_c${i}`;
    }
    ids.add(String(p.id));
    sq.push(p);
    n++;
  }
  return n;
}
function cortarElencoDaCpu(CAREER, id, sq, alvo) {
  let n = 0;
  while (sq.length > alvo) {
    const cob = ELENCOS_CPU.cobertura;
    const cands = sq.filter((p) => p.onLoanFromClubId == null && sq.filter((x) => x.group === p.group).length > (cob[p.group] || 1));
    const sai = cands.sort((a, b) => ((a.overall || 0) - (b.overall || 0)) || ((b.age || 0) - (a.age || 0)) || String(a.id).localeCompare(String(b.id)))[0];
    if (!sai) break;
    sq.splice(sq.indexOf(sai), 1);
    CAREER.agentesLivres.push({ ...sai, status: "ok", outUntilRound: null, injurySeverity: null, livreDesde: { temporada: CAREER.seasonYear - 1, rodada: 0 }, ultimoClube: id });
    n++;
  }
  return n;
}
export function ajustarElencosDaCpu() {
  const CAREER = carreiraAtual();
  if (!estado.RECALIBRAGEM.elencosCpu || !CAREER || !CAREER.leagueSquads) return { completados: 0, cortados: 0 };
  CAREER.agentesLivres = CAREER.agentesLivres || [];
  const env = { ...envJogador(), liveSeason: CAREER.seasonYear };
  let completados = 0, cortados = 0;
  Object.keys(CAREER.leagueSquads).sort().forEach((id) => {
    if (id === String(CAREER.clubId)) return;
    const sq = CAREER.leagueSquads[id];
    const club = teamById(id) || { id, name: id, atk: 1.3, def: 1.0 };
    if (maxSquadSizeFor(id) === MAX_LEAGUE_SQUAD) {
      if (sq.length < ELENCOS_CPU.alvoPropria) completados += completarElencoDaCpu(CAREER, id, club, sq, ELENCOS_CPU.alvoPropria, env);
    } else if (sq.length > ELENCOS_CPU.alvoOutras) cortados += cortarElencoDaCpu(CAREER, id, sq, ELENCOS_CPU.alvoOutras);
    else if (sq.length < ELENCOS_CPU.minOutras) completados += completarElencoDaCpu(CAREER, id, club, sq, ELENCOS_CPU.minOutras, env);
  });
  while (CAREER.agentesLivres.length > limiteDeAgentesLivres(CAREER)) CAREER.agentesLivres.shift();
  return { completados, cortados };
}
export function renewLeagueSquad(club, squad) {
  const CAREER = carreiraAtual();
  return temporada.renewLeagueSquad({
    club, squad, seasonYear: CAREER.seasonYear, minSize: minSquadSizeFor(club.id),
    evoRng: ambiente.rngDaChave(`cpu-evo:${club.id}:${CAREER.seasonYear}`),
    evolucaoAnual: !PARIDADE_CPU.evolucao,
    rng: ambiente.rngDaChave(`renew-league:${club.id}:${CAREER.seasonYear}`),
    // A14 (17/11): o gerado na virada (reposição da CPU, base e profissionais
    // do seu elenco) ganha contrato contado do ano da CARREIRA, não do ano do
    // catálogo (antes, da 2ª temporada em diante, nascia com contrato vencido).
    env: { ...envJogador(), liveSeason: temporada.RENOVACAO_CPU.ativa ? CAREER.seasonYear : ambiente.temporadaReal() },
  });
}

export function renewHumanSquad() {
  const CAREER = carreiraAtual();
  const r = temporada.renewHumanSquad({
    club: teamById(CAREER.clubId), clubName: CAREER.clubName, squad: CAREER.squad, lineup: CAREER.lineup,
    seasonYear: CAREER.seasonYear,
    rng: ambiente.rngDaChave(`renew-human:${CAREER.clubId}:${CAREER.seasonYear}`),
    // A14 (17/11): o gerado na virada (reposição da CPU, base e profissionais
    // do seu elenco) ganha contrato contado do ano da CARREIRA, não do ano do
    // catálogo (antes, da 2ª temporada em diante, nascia com contrato vencido).
    env: { ...envJogador(), liveSeason: temporada.RENOVACAO_CPU.ativa ? CAREER.seasonYear : ambiente.temporadaReal() },
  });
  CAREER.squad = r.squad;
  CAREER.lineup.starters = r.starters;
  CAREER.lineup.bench = r.bench;
  return r.summary;
}

export function computeSeasonAwards() {
  const CAREER = carreiraAtual();
  return temporada.seasonAwards({
    rows: tabela.sortRows(CAREER.standings), humanClubId: CAREER.clubId, humanSquad: CAREER.squad,
    leagueSquads: CAREER.leagueSquads, teamName: (id) => teamById(id).name, cup: CAREER.cup, seasonYear: CAREER.seasonYear,
  });
}

export function applySeasonAwardMoraleBoost(award) {
  const CAREER = carreiraAtual();
  temporada.awardedPlayerIds(award, CAREER.clubId).forEach((id) => {
    const p = CAREER.squad.find((x) => x.id === id);
    if (p) p.morale = clamp((p.morale == null ? 70 : p.morale) + temporada.AWARD_MORALE_BOOST, 0, 100);
  });
}

export async function advanceSeason() {
  const CAREER = carreiraAtual();
  if (CAREER.currentRound <= rodadasDaTemporada(CAREER)) return null;
  const finishedYear = CAREER.seasonYear;
  const finishedPos = myLeaguePosition();
  const finishedPts = (CAREER.standings[CAREER.clubId] || {}).pts || 0;
  // FASE 1 (item 3) — checa a meta da temporada que ACABOU de terminar
  // (a que estava valendo o ano inteiro, ver CAREER.boardGoal) antes de
  // sortear a próxima; goalWasMet decide se a sequência de temporadas
  // sem bater meta reseta ou soma mais uma (ver DISMISSAL_STREAK).
  const finishedGoal = CAREER.boardGoal || computeBoardGoal();
  const goalWasMet = boardGoalMet(finishedPos, finishedGoal);
  CAREER.seasonHistory = CAREER.seasonHistory || [];
  CAREER.seasonHistory.unshift({ year: finishedYear, position: finishedPos, points: finishedPts, goalLabel: finishedGoal.label, goalWasMet });
  if (CAREER.seasonHistory.length > MAX_SEASON_HISTORY) CAREER.seasonHistory.length = MAX_SEASON_HISTORY;
  // FASE 4 (item 6) — premiações da temporada que ACABOU de terminar
  // (ver computeSeasonAwards) — guarda mesmo numa temporada de
  // demissão (ver DISMISSAL_STREAK logo abaixo), o que aconteceu NA
  // temporada vale pro hall da fama independente do que acontece com
  // o técnico depois.
  CAREER.seasonAwards = CAREER.seasonAwards || [];
  CAREER.seasonAwards.unshift(computeSeasonAwards());
  if (CAREER.seasonAwards.length > MAX_SEASON_HISTORY) CAREER.seasonAwards.length = MAX_SEASON_HISTORY;
  // FASE 4 (item 4) — reputação reflete o que ACONTECEU nessa temporada
  // mesmo quando ela termina em demissão (a penalidade de demissão em
  // si só entra depois, quando o usuário confirma "Escolher outro
  // clube" — ver endCurrentClubStint).
  applySeasonReputationDelta(goalWasMet, CAREER.seasonAwards[0]);

  // Retenção/Engajamento — igual premiações/reputação acima, o que
  // ACONTECEU nesta temporada vale independente do que vem depois
  // (mesmo numa temporada de demissão): objetivo de "termine entre os
  // 4 primeiros" e as 2 conquistas que só fazem sentido conferir no
  // FIM de uma temporada (gols/faltas acumulados o ano inteiro, ver
  // evaluateSeasonEndAchievements).
  ensureObjectivesFresh();
  const top4Obj = CAREER.objectives.season.find((o) => o.objectiveId === "obj_top4");
  if (top4Obj && top4Obj.status === "in_progress" && finishedPos <= 4) {
    top4Obj.currentProgress = top4Obj.target;
    top4Obj.status = "completed";
    avisar({ title: "Objetivo concluído!", detail: top4Obj.title }, { type: "pos" });
  }
  if (finishedPos === 1) CAREER.titlesWonNacional = (CAREER.titlesWonNacional || 0) + 1;
  evaluateSeasonEndAchievements(CAREER.seasonTeamGoals || 0, CAREER.seasonTeamFouls || 0);
  evaluateAlwaysCheckableAchievements();

  CAREER.negativeSeasonsStreak = goalWasMet ? 0 : (CAREER.negativeSeasonsStreak || 0) + 1;
  // FASE 1 (item 3) — demissão: a diretoria não segue com o treinador
  // depois de DISMISSAL_STREAK temporadas seguidas sem bater a meta.
  // Não mexe em MAIS NADA do save (elenco, calendário, teto) — o fim
  // de carreira nesse clube é definitivo (ver showDismissalModal, que
  // apaga o save inteiro quando o usuário confirma).
  if (CAREER.negativeSeasonsStreak >= temporada.DISMISSAL_STREAK) {
    return { dismissed: true, finishedYear, finishedPos, finishedGoal, goalWasMet, streak: CAREER.negativeSeasonsStreak };
  }

  // FASE 4 (item 5) — patrocínio: precisa rodar ANTES de setupCup()
  // resetar CAREER.cup mais abaixo (sponsorshipTier lê
  // cup.championIsHuman da temporada que ACABOU de terminar).
  // Item 4 da lista de melhorias ("compartilhar... título conquistado")
  // — mesmo motivo: guarda ANTES do reset, pro "share card" de campeão
  // da Copa (ver showSeasonModal/shareTitleCard) ainda saber quem foi
  // campeão da temporada que terminou.
  const wasCupChampion = !!(CAREER.cup && CAREER.cup.championIsHuman);
  // SAF-001: quem fechou a temporada com caixa negativo vira SAF; as SAFs
  // recebem (ou não) a parcela do aporte. Antes do patrocínio e da volta do
  // caixa da CPU ao normal (saf.js).
  const saf = estado.ganchosMundo.saf ? estado.ganchosMundo.saf.virada(CAREER, CAREER.seasonYear + 1) : null;
  advanceSponsorshipSeason();
  CAREER.seasonYear += 1;
  // ECON-002 (v7): fecha o razão da temporada e abre o da nova (o caixa segue).
  if (CAREER.razao) abrirRazao(CAREER);
  // FASE 2 (c) — empréstimos (nos dois sentidos) sempre voltam pro dono
  // de origem na virada de temporada — ANTES da renovação normal, pra
  // quem voltou também envelhecer/ter o contrato checado como qualquer
  // outro jogador do elenco (ver resolveLoanReturns).
  resolveLoanReturns();
  // EMPRESTIMO-003 (E4): os jovens emprestados dentro dos grupos SAF voltam.
  if (estado.ganchosMundo.parceiros) estado.ganchosMundo.parceiros.devolver(CAREER);
  const humanRenewal = renewHumanSquad();
  // FASE 4 (item 6) — efeito em cascata já possível hoje: moral já
  // existe desde a Fase 2 (b), mesmo sem o sistema completo de
  // "relacionamento jogador-técnico" da Fase 4 item 1 ainda existir —
  // prêmio individual pro SEU jogador sobe a moral dele. Depois do
  // reset de moral de renewHumanSquad acima (senão o boost seria
  // parcialmente engolido pela regressão ao neutro da própria virada
  // de temporada). Patrocínio já escala sozinho com título/posição
  // (ver sponsorshipTier), sem precisar de nada extra aqui.
  applySeasonAwardMoraleBoost(CAREER.seasonAwards[0]);
  viradaDosAgentesLivres();
  Object.keys(CAREER.leagueSquads).forEach((clubId) => {
    CAREER.leagueSquads[clubId] = renovarElencoDaCpu(teamById(clubId), CAREER.leagueSquads[clubId]);
  });

  // Nova feature (pedido do usuário: "reinicie o tema do
  // rebaixamento") — acesso/rebaixamento entre A/B/C + repositório da
  // Série D, ANTES do calendário/tabela da temporada nova serem
  // gerados mais abaixo (ver applyPromotionRelegation) — se o SEU
  // clube subiu ou caiu de divisão, ligaAtual() já reflete a divisão
  // nova a partir daqui (sem efeito nenhum em carreira sem o sistema
  // ativado, ver migrateCareerDefaults).
  // MUNDO-001 (M9b): Brasil com o mundo anexado guarda a classificação para as copas.
  if (!CAREER.mundo && CAREER.mundoLeve && estado.ganchosMundo.fimDaTemporada) estado.ganchosMundo.fimDaTemporada(CAREER);
  // MUNDO-001 (M6b-4): no save do mundo, a virada do país (carreiramundo.js).
  const promotionRelegation = CAREER.mundo && estado.ganchosMundo.viradaDoPais ? await estado.ganchosMundo.viradaDoPais(CAREER) : await applyPromotionRelegation();

  // "Novo orçamento" (pedido do usuário) — teto recalculado pelo
  // elenco renovado; caixa NÃO reseta, transfere pro ano que vem
  // (também pedido do usuário: "com transferência para o próximo ano").
  CAREER.finances.wageCap = Math.round(wageBillOf(CAREER.squad) * 1.35 / 1000) * 1000;
  // TETO-CAIXA: o que o técnico reservou na temporada não passa para a
  // próxima, nem volta ao caixa (decisão do Murilo, 15/11).
  CAREER.finances.wageCapBought = 0;

  // Módulo de Estatísticas completo (pedido do usuário) — histórico de
  // campeões do campeonato: sabemos a tabela final de TODOS os clubes
  // (não só a sua), então dá pra registrar quem foi campeão/vice a
  // cada temporada — grava ANTES da tabela resetar pra próxima
  // temporada logo abaixo. seasonsPlayed conta TODA temporada
  // encerrada neste clube (mesmo além do teto de MAX_SEASON_HISTORY
  // que seasonHistory/leagueChampions guardam em detalhe).
  if (!CAREER.careerTotals) CAREER.careerTotals = freshCareerTotals();
  CAREER.careerTotals.seasonsPlayed = (CAREER.careerTotals.seasonsPlayed || 0) + 1;
  const finishedTable = sortedStandings();
  const championRow = finishedTable[0], viceRow = finishedTable[1];
  if (championRow) {
    CAREER.leagueChampions = CAREER.leagueChampions || [];
    CAREER.leagueChampions.unshift({
      year: finishedYear,
      championId: championRow.id, championName: teamById(championRow.id).name,
      viceId: viceRow ? viceRow.id : null, viceName: viceRow ? teamById(viceRow.id).name : null,
      myPosition: finishedPos,
    });
    if (CAREER.leagueChampions.length > MAX_SEASON_HISTORY) CAREER.leagueChampions.length = MAX_SEASON_HISTORY;
  }

  CAREER.schedule = calendario.generateAllRounds(ligaAtual().map((t) => t.id)); // Fase 12: motor/calendario.js
  const standings = tabela.emptyStandings(ligaAtual().map((t) => t.id));
  CAREER.standings = standings;
  // ECON-005 (R3): com a tabela da temporada nova (ela diz quem é da sua
  // divisão), os elencos da CPU no tamanho da divisão de cada um.
  if (!CAREER.mundo) ajustarElencosDaCpu();
  CAREER.currentRound = 1;
  CAREER.resultsByRound = {};
  CAREER.recentForm = [];
  // FASE 4 (item 3) — jejum de vitória zera junto com a tabela (é "da
  // temporada", mesmo critério de CAREER.teamStats logo abaixo).
  CAREER.teamWinlessStreak = {};
  CAREER.teamStats = freshTeamStats(); // estatísticas da Estatísticas são "da temporada", zeram junto com a tabela
  // Retenção/Engajamento — contadores "desta temporada" (ver
  // evaluateSeasonEndAchievements acima) e objetivos de temporada,
  // mesmo espírito de reset dos outros campos "por temporada" logo
  // acima.
  CAREER.seasonTeamGoals = 0;
  CAREER.seasonTeamFouls = 0;
  CAREER.objectives.season = freshObjectiveList("season");
  pushTransferLog(`Início da Temporada ${CAREER.seasonYear}.`, 1);

  // FASE 1 (item 3) — meta da temporada nova, já em cima do elenco
  // RENOVADO (reflete quem saiu/chegou agora, não o elenco velho).
  CAREER.boardGoal = computeBoardGoal();
  // SAF-001 (R6): o novo dono sobe a meta da 1ª temporada um degrau.
  if (estado.ganchosMundo.saf) estado.ganchosMundo.saf.meta(CAREER);
  // SAF-003 (S5): o nome novo do clube que virou SAF vale daqui em diante
  // (a temporada que acabou já foi registrada com o nome antigo).
  if (estado.ganchosMundo.saf && estado.ganchosMundo.saf.posVirada) estado.ganchosMundo.saf.posVirada(CAREER);
  // PARCEIROS-001 (P3): as parcerias vencidas ou encerradas terminam.
  if (estado.ganchosMundo.parceiros) estado.ganchosMundo.parceiros.virada(CAREER);
  // FASE 2 (a) — novo chaveamento da Copa do Brasil, mesmo motivo do
  // boardGoal acima (elenco renovado de todo mundo, não só o seu).
  // ONBOARDING-001 (O6): Copa do Brasil desligada na criação: sem a copa.
  if (!CAREER.mundo && !(CAREER.mundoConfig && CAREER.mundoConfig.copas && CAREER.mundoConfig.copas.copa_brasil === false)) setupCup(); // save do mundo: sem Copa do Brasil
  // FASE 4 (item 4) — checa proposta de outro clube pra temporada que
  // está começando agora (reputação já atualizada acima, elenco já
  // renovado nos dois lados) — ver showSeasonModal/btnSeasonContinue,
  // que abre a notificação depois do resumo da virada de temporada.
  maybeGenerateClubProposals();

  // ECON-001b: escalas de quem entrou e fluxos do clube na temporada nova.
  if (estado.ganchosMundo.economiaDaTemporada) estado.ganchosMundo.economiaDaTemporada(CAREER);
  // GE-CALENDAR-001 — toda temporada nova (inclusive a 1ª de uma carreira
  // de antes do calendário) começa em janeiro, nas férias, com a folha
  // de janeiro já cobrada (12 meses por ano, ver applyCalendarMonthlyFinances).
  if (CAREER.mundo && estado.ganchosMundo.novaTemporada) {
    // MUNDO-001 (M6b-4): calendário, rodadas e tabela da temporada nova pelo
    // relógio (a temporada europeia começa na pré-temporada de julho).
    estado.ganchosMundo.novaTemporada(CAREER);
    applyCalendarMonthlyFinances(Number(CAREER.calendar.weeks[0].d.slice(0, 2)) - 1);
  } else {
    CAREER.calendar = buildSeasonCalendar(CAREER.seasonYear);
    // SERIED-001: a semana da preliminar da Copa (com a Série D) tem 2 jogos.
    if (CAREER.cup && CAREER.cup.prelim) CAREER.calendar.weeks.forEach((w) => { if (w.r === CAREER.cup.prelim.round) w.c = 1; });
    CAREER.calendar.friendlies = buildFriendlySlots(CAREER.calendar);
    applyCalendarMonthlyFinances(0);
  }
  // MUNDO-001 (M8): clubes de fora sem vínculo com o técnico saem do save.
  if (CAREER.exterior && estado.ganchosMundo.podarExterior) estado.ganchosMundo.podarExterior(CAREER);
  // MUNDO-001 (M8b): sem proposta da própria liga, a de um clube de outro país.
  if (CAREER.mundoLeve && estado.ganchosMundo.propostaDeFora) estado.ganchosMundo.propostaDeFora(CAREER);
  // P0-IDS-001 — reposição de base/elenco e times vindos da Série D
  // reusam ids (`base_<clube>_<n>`, `gen_<clube>_<n>`) — garante ids
  // únicos de novo antes da temporada nova começar.
  ensureUniquePlayerIds();
  return { dismissed: false, finishedYear, finishedPos, finishedGoal, goalWasMet, newYear: CAREER.seasonYear, humanRenewal, newGoal: CAREER.boardGoal, promotionRelegation, wasCupChampion, ...(saf ? { saf } : {}) };
}

export async function buildLeagueSquad(club) {
  const rng = ambiente.rngDaChave(`league-squad:${club.id}:${ambiente.temporadaReal()}`);
  // AJUSTE (pedido do usuário: "o mercado deve trazer jogadores das 3
  // ligas") — club.competitionId só existe pra times de OUTRA divisão
  // (ver loadOtherCompetitionsTeams); time da própria divisão não tem
  // esse campo, fetchRealPlayers já assume competicaoAtual() nesse
  // caso (mesmo comportamento de sempre).
  const otherDivision = !!club.competitionId && club.competitionId !== competicaoAtual();
  const maxSquad = otherDivision ? MAX_LEAGUE_SQUAD_OTHER_DIVISION : MAX_LEAGUE_SQUAD;
  const minSquad = otherDivision ? MIN_LEAGUE_SQUAD_OTHER_DIVISION : MIN_LEAGUE_SQUAD;
  const raw = await ambiente.buscarJogadores(club.id, club.competitionId).catch(() => []);
  const realPlayers = raw.slice(0, maxSquad).map((p) => buildRealPlayer(p, club, rng));
  const missing = Math.max(0, minSquad - realPlayers.length);
  const filler = Array.from({ length: missing }, (_, i) => buildGeneratedProPlayer(club, i, rng));
  return [...realPlayers, ...filler];
}

export async function buildLeagueSquads(humanClubId, teams = ligaAtual()) {
  const others = teams.filter((t) => String(t.id) !== String(humanClubId));
  const entries = await Promise.all(others.map(async (club) => [String(club.id), await buildLeagueSquad(club)]));
  return Object.fromEntries(entries);
}

export function ensureUniquePlayerIds() {
  const CAREER = carreiraAtual();
  if (!CAREER) return 0;
  const used = new Set();
  const renames = []; // { clubId, from, to }
  const claim = (p, clubId) => {
    if (!used.has(p.id)) { used.add(p.id); return; }
    let n = 2;
    while (used.has(`${p.id}~${n}`)) n++;
    const to = `${p.id}~${n}`;
    renames.push({ clubId: clubId == null ? null : String(clubId), from: p.id, to });
    p.id = to;
    used.add(to);
  };
  (CAREER.squad || []).forEach((p) => claim(p, null));
  const squads = Object.entries(CAREER.leagueSquads || {}).sort(([a], [b]) => a.localeCompare(b));
  // Emprestados por você continuam "seus" (voltam pro seu elenco) —
  // reservam o id antes do resto do mundo.
  squads.forEach(([clubId, sq]) => sq.forEach((p) => {
    if (p.onLoanFromClubId && String(p.onLoanFromClubId) === String(CAREER.clubId)) claim(p, clubId);
  }));
  squads.forEach(([clubId, sq]) => sq.forEach((p) => {
    if (!(p.onLoanFromClubId && String(p.onLoanFromClubId) === String(CAREER.clubId))) claim(p, clubId);
  }));
  // Referências por (clube, jogador) a jogador de OUTRO clube — só a
  // ocorrência renomeada NAQUELE clube muda; jogador do seu elenco
  // renomeado (2ª cópia de um id repetido) nunca era o referenciado.
  const renamed = (clubId, id) => {
    const r = renames.find((x) => x.clubId === String(clubId) && x.from === id);
    return r ? r.to : id;
  };
  (CAREER.pendingOffersOut || []).forEach((o) => { o.playerId = renamed(o.clubId, o.playerId); });
  (CAREER.scoutSuggestions || []).forEach((sg) => { sg.playerId = renamed(sg.clubId, sg.playerId); });
  if (CAREER.manMarking && CAREER.manMarking.rivalPlayerId) {
    CAREER.manMarking.rivalPlayerId = renamed(CAREER.manMarking.opponentId, CAREER.manMarking.rivalPlayerId);
  }
  return renames.length;
}

export function freshDivisionRound(teams) {
  const ids = teams.map((t) => String(t.id));
  return { schedule: calendario.generateAllRounds(ids), standings: tabela.emptyStandings(ids) };
}

export function initDivisionSystem() {
  const CAREER = carreiraAtual();
  CAREER.divisionTeams = {};
  divisoesDoPais().forEach((compId) => {
    const source = compId === competicaoAtual() ? ligaAtual() : todosTimes().filter((t) => t.competitionId === compId);
    CAREER.divisionTeams[compId] = source.map((t) => ({ ...t, competitionId: compId }));
  });
  CAREER.serieDPool = ambiente.timesSerieD().map((t) => ({ ...t, competitionId: "serie_d" })); // global de js/data.js
  CAREER.otherDivisions = {};
  divisoesDoPais().filter((id) => id !== competicaoAtual()).forEach((compId) => {
    CAREER.otherDivisions[compId] = freshDivisionRound(CAREER.divisionTeams[compId]);
  });
}

export function divisionStandingsFor(compId) {
  const CAREER = carreiraAtual();
  if (compId === competicaoAtual()) return CAREER.standings;
  return (CAREER.otherDivisions && CAREER.otherDivisions[compId] && CAREER.otherDivisions[compId].standings) || {};
}

export async function applyPromotionRelegation() {
  const CAREER = carreiraAtual();
  if (!CAREER.serieDPool) return null; // carreira sem o sistema ativado — nada a fazer
  // Fase 12, etapa 6: quem sobe, quem cai, o perdão da tradição e a força
  // de quem troca de divisão vêm do motor (motor/temporada.js); aqui só
  // se aplica a força nova nos objetos de clube e se montam as divisões.
  const dPool = CAREER.serieDPool.slice();
  const plan = temporada.promotionRelegation({
    rows: { A: sortedDivisionRows("brasileirao"), B: sortedDivisionRows("serie_b"), C: sortedDivisionRows("serie_c") },
    teams: { A: CAREER.divisionTeams.brasileirao || [], B: CAREER.divisionTeams.serie_b || [], C: CAREER.divisionTeams.serie_c || [] },
    dPool,
    protectedC: competicaoAtual() === "serie_c" ? CAREER.clubId : null,
    reprieveRng: {
      A: ambiente.rngDaChave(`tradition:brasileirao:${CAREER.seasonYear}`),
      B: ambiente.rngDaChave(`tradition:serie_b:${CAREER.seasonYear}`),
      C: ambiente.rngDaChave(`tradition:serie_c:${CAREER.seasonYear}`),
    },
    rng: Math.random,
  });
  // GE-BALANCE-004 — os objetos de time são os mesmos de
  // CAREER.divisionTeams/serieDPool, então a força nova vai pra
  // temporada seguinte (e pro save).
  plan.strength.forEach(({ team, atk, def }) => { team.atk = atk; team.def = def; });
  const { relegatedA, promotedB, relegatedB, promotedC, relegatedC } = plan;
  const { newA, newB, newC, newDPool, teamsFor, promotedD } = plan.compose();

  const humanNewCompId = newA.some((t) => String(t.id) === String(CAREER.clubId)) ? "brasileirao"
    : newB.some((t) => String(t.id) === String(CAREER.clubId)) ? "serie_b" : "serie_c";
  const divisionChanged = humanNewCompId !== competicaoAtual();

  // Time relegado pra Série D não é mais playável — elenco dele some
  // do save (ver marketTeamsPool, que já o exclui do universo de
  // negociação); time promovido de lá ganha elenco novo (mesmo
  // fallback de sempre pra catálogo fictício, ver buildLeagueSquad —
  // sem fonte de dado real nenhuma configurada pra "serie_d"). Mantém
  // o total de elencos em CAREER.leagueSquads sempre em 59 (60 times
  // ativos - o seu), do mesmo jeito que já era antes desta mudança.
  teamsFor(relegatedC).forEach((t) => { delete CAREER.leagueSquads[String(t.id)]; });
  await Promise.all(promotedD.map(async (t) => { CAREER.leagueSquads[String(t.id)] = await buildLeagueSquad(t); }));
  // A14 (17/11): o elenco de quem sobe é o mesmo gerado de sempre (mesma
  // semente), mas o contrato passa a contar do ano da carreira.
  if (temporada.RENOVACAO_CPU.ativa) {
    const desloca = CAREER.seasonYear - ambiente.temporadaReal();
    promotedD.forEach((t) => (CAREER.leagueSquads[String(t.id)] || []).forEach((p) => { if (desloca > 0) p.contractUntil += desloca; }));
  }
  // PARIDADE-CPU · E3 (D2): receitas da temporada menos a folha no caixa da CPU.
  viradaDoCaixaCpu();

  CAREER.divisionTeams = {
    brasileirao: newA.map((t) => ({ ...t, competitionId: "brasileirao" })),
    serie_b: newB.map((t) => ({ ...t, competitionId: "serie_b" })),
    serie_c: newC.map((t) => ({ ...t, competitionId: "serie_c" })),
  };
  CAREER.serieDPool = newDPool.map((t) => ({ ...t, competitionId: "serie_d" }));
  // SERIED-001: elencos da D materializados para a Copa valem só na edição.
  delete CAREER.elencosSerieD;

  if (divisionChanged) {
    // GE-BALANCE-004 — explica o contexto da força nova (CLAUDE.md §45).
    const promoted = ALL_COMPETITIONS_ORDER.indexOf(humanNewCompId) < ALL_COMPETITIONS_ORDER.indexOf(competicaoAtual());
    const divName = COMPETITION_SHORT[humanNewCompId] || humanNewCompId;
    pushNotification("posicao", promoted
      ? `Recém-promovido à ${divName}: o elenco chega abaixo da média da divisão — a diretoria espera permanência, não título.`
      : `Rebaixado à ${divName}: o elenco ainda está entre os mais fortes da divisão nesta temporada — a cobrança é pelo acesso imediato.`);
    definirCompeticaoAtual(humanNewCompId);
    CAREER.competitionId = humanNewCompId;
  }
  definirLigaAtual(CAREER.divisionTeams[competicaoAtual()]);
  definirTodosTimes(divisoesDoPais().flatMap((id) => CAREER.divisionTeams[id]));
  CAREER.otherDivisions = {};
  divisoesDoPais().filter((id) => id !== competicaoAtual()).forEach((compId) => {
    CAREER.otherDivisions[compId] = freshDivisionRound(CAREER.divisionTeams[compId]);
  });

  return {
    relegatedA: teamsFor(relegatedA), promotedB: teamsFor(promotedB),
    relegatedB: teamsFor(relegatedB), promotedC: teamsFor(promotedC),
    relegatedC: teamsFor(relegatedC), promotedD,
    divisionChanged, newCompetitionId: humanNewCompId,
  };
}

export const CALENDAR_EXTRA_MONTHS = 12 - 38 / 4;

export function buildSeasonCalendar(year) {
  const CAREER = carreiraAtual();
  const jan1 = new Date(Date.UTC(year, 0, 1));
  const firstMonday = new Date(jan1.getTime() + ((8 - jan1.getUTCDay()) % 7) * 86400000);
  const cupRounds = new Set(Object.values(CUP_ROUNDS_EXPANDED).flatMap((leg) => [leg.ida, leg.volta]));
  const weeks = [];
  for (let d = firstMonday; d.getUTCFullYear() === year; d = new Date(d.getTime() + 7 * 86400000)) {
    weeks.push({ d: `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`, p: CALENDAR_PHASE_BY_MONTH[d.getUTCMonth()], r: null });
  }
  let round = 1;
  weeks.forEach((w) => {
    if (w.p === "temporada" && round <= 38) {
      w.r = round;
      if (cupRounds.has(round)) w.c = 1; // semana de 2 jogos
      round++;
    }
  });
  const monthlyCosts = wageBillOf(CAREER.squad) + (CAREER.technicalStaff && CAREER.technicalStaff.hired ? technicalStaffMonthlyCost() : 0) + scoutsMonthlyCost();
  return { year, idx: 0, weeks, tvMonthly: Math.round(monthlyCosts * CALENDAR_EXTRA_MONTHS / 12 / 1000) * 1000 };
}

// Quem volta de empréstimo nesta virada (para a base da CPU não promover um
// jovem no lugar de quem acabou de voltar ao clube; só na memória).
const voltaramNaVirada = new Set();
export function resolveLoanReturns() {
  const CAREER = carreiraAtual();
  voltaramNaVirada.clear();
  CAREER.squad.filter((p) => p.origin === "loan").forEach((p) => voltaramNaVirada.add(String(p.id)));
  Object.keys(CAREER.leagueSquads).forEach((clubId) => {
    const returning = (CAREER.leagueSquads[clubId] || []).filter((p) => p.onLoanFromClubId && String(p.onLoanFromClubId) === String(CAREER.clubId));
    returning.forEach((p) => settleLoanOut(clubId, p));
  });
  CAREER.squad.filter((p) => p.origin === "loan").forEach((p) => settleLoanIn(p));
}

export function autoLineup(squad, formation, includeBase = true) {
  const slots = FORMATIONS[formation];
  const eligible = squad.filter((p) => p.status === "ok" && (includeBase || p.origin !== "base"));
  // "loan" conta junto com "principal" aqui — jogador emprestado é
  // força de verdade do seu elenco enquanto estiver com você (mesmo
  // critério de sempre, ver computeHumanStrength/wageBillOf). Na
  // criação da carreira isso não muda nada (squad novo nunca tem
  // "loan" ainda).
  const principalPool = eligible.filter((p) => p.origin === "principal" || p.origin === "loan").sort((a, b) => b.overall - a.overall);
  const fullPool = eligible.sort((a, b) => b.overall - a.overall);
  const used = new Set();
  // Escolhe o melhor disponível pro grupo pedido; prioriza o elenco
  // principal, só desce pra base se NINGUÉM do principal tiver esse
  // grupo reconhecido (comum pro goleiro quando o fornecedor de dado
  // não informa posição — ver mapPositionGroup — sem esse fallback, a
  // escalação automática colocaria por padrão um jogador de outra
  // posição no gol); nos 2 últimos degraus, quando nem a base tem
  // ninguém daquele grupo sobrando, aceita qualquer jogador só pra não
  // deixar a vaga vazia à toa. Compartilhado entre titulares e banco.
  function pickForGroup(grp) {
    const pick = principalPool.find((p) => !used.has(p.id) && p.group === grp)
      || fullPool.find((p) => !used.has(p.id) && p.group === grp)
      || principalPool.find((p) => !used.has(p.id))
      || fullPool.find((p) => !used.has(p.id));
    if (pick) used.add(pick.id);
    return pick ? pick.id : null;
  }
  // POSICOES-001 (21/12/2026): os titulares pela posição da vaga — o par
  // (vaga, atleta) de maior overall × rendimento na vaga primeiro; primeiro
  // o elenco principal no setor certo, depois a base, depois qualquer um.
  // Desligado (testes de equivalência): pelo grupo, como antes.
  const starters = estado.LACUNAS.foraDePosicao ? porPosicao() : slots.map(([grp]) => pickForGroup(grp));
  function porPosicao() {
    const out = slots.map(() => null);
    // Nota = overall x rendimento na vaga, com +2 para a posição natural e
    // +1 para a secundária: o titular da posição só perde a vaga para quem
    // rende claramente mais improvisado.
    const rodada = (pool, minimo, vagaOk = () => true) => {
      const pares = [];
      slots.forEach((v, i) => { if (out[i] == null && vagaOk(v)) for (const p of pool) if (!used.has(p.id)) { const f = posicoes.fatorNaVaga(p, v); if (f >= minimo) pares.push([posicoes.notaNaVaga(p, v), f, i, p]); } });
      pares.sort((a, b) => b[0] - a[0] || b[1] - a[1] || a[2] - b[2]);
      for (const [, , i, p] of pares) if (out[i] == null && !used.has(p.id)) { out[i] = p.id; used.add(p.id); }
    };
    // Base só entra (como no pickForGroup) quando o principal não tem mais
    // ninguém daquele grupo; senão o principal completa, mesmo improvisado.
    const semPrincipal = ([grp]) => !principalPool.some((p) => p.group === grp && !used.has(p.id));
    rodada(principalPool, posicoes.FATOR.setor);
    rodada(fullPool, posicoes.FATOR.setor, semPrincipal);
    rodada(principalPool, 0);
    rodada(fullPool, 0);
    return out;
  }
  // AJUSTE (pedido do usuário: "a escalação automática deve sempre
  // conter 1 goleiro, 4 defensores, 3 meias e 3 atacantes [no banco].
  // Se não tiver atletas liberados para essas posições deve-se chamar
  // atletas da base") — banco de reservas segue essa forma fixa (os
  // mesmos 11 do MAX_BENCH), independente da formação titular
  // escolhida; antes eram só "os próximos melhores do elenco
  // principal" sem nenhuma garantia de posição (um banco podia sair
  // sem reserva de goleiro nenhum). pickForGroup já cai pra base
  // sozinho no 2º degrau quando o principal não tem mais ninguém
  // daquele grupo.
  const BENCH_SHAPE = [["G", 1], ["D", 4], ["M", 3], ["F", 3]];
  const bench = BENCH_SHAPE.flatMap(([grp, count]) => Array.from({ length: count }, () => pickForGroup(grp))).filter(Boolean);
  // AJUSTE (Bloco 2 M3) — tactics nasce com os 4 eixos reais, todos
  // neutros (nível 3/5, centro da barra segmentada — ver TACTIC_AXES).
  return { formation, starters, bench, tactics: { ritmo: 3, pressao: 3, linhaDefensiva: 3, estiloPasse: 3 }, sectorTactics: defaultSectorTactics() };
}

export const COMPETITION_SHORT = { brasileirao: "Série A", serie_b: "Série B", serie_c: "Série C" };

// Promover ao elenco principal (Elenco → Promover e a decisão do diário,
// DIARIO-PESSOAS-001). Mesma trava de teto salarial; conta para o
// objetivo de revelar da base e para a conquista "Joia da Base".
export function promoverAtleta(p) {
  const CAREER = carreiraAtual();
  if (!p) return { ok: false, motivo: "jogador-invalido" };
  if (financas.wageBill(CAREER.squad) + p.wage > CAREER.finances.wageCap) return { ok: false, motivo: "teto", mensagem: `Promover esse jogador estouraria o teto salarial (${fmtBRL(CAREER.finances.wageCap)}).` };
  p.origin = "principal";
  // Retenção/Engajamento — "revelar" um jogador da base (objetivo de
  // temporada + conquista permanente "Joia da Base", que NUNCA
  // reseta — 2 contadores separados de propósito, ver
  // freshAchievementsState/OBJECTIVE_TEMPLATES.season).
  registro.ensureObjectivesFresh();
  registro.bumpObjective("season", "obj_reveal_base", 1);
  CAREER.baseRevealedCount = (CAREER.baseRevealedCount || 0) + 1;
  evaluateAlwaysCheckableAchievements();
  return { ok: true };
}

export function evaluateAlwaysCheckableAchievements() {
  // "Veterano" usa a data de criação da CONTA (ME), que não é do save.
  return registro.evaluateAlwaysCheckableAchievements(ambiente.contaCriadaEm());
}

export function buildFriendlySlots(cal) {
  const CAREER = carreiraAtual();
  const ordem = divisoesDoPais();
  const myComp = ordem.indexOf(competicaoAtual());
  const pool = marketTeamsPool().filter((t) => String(t.id) !== String(CAREER.clubId)
    && leagueSquadFor(t.id).length >= 11
    && ordem.indexOf(t.competitionId || competicaoAtual()) >= myComp);
  const slots = [];
  const addFor = (phase, count, optional) => {
    const idxs = cal.weeks.map((w, i) => (w.p === phase ? i : -1)).filter((i) => i >= 0).slice(-count);
    idxs.forEach((wi) => {
      const rng = ambiente.rngDaChave(`friendly:${CAREER.clubId}:${cal.year}:${wi}`);
      const invites = shuffleWithRng(pool.slice(), rng).slice(0, 3).map((t) => String(t.id));
      if (invites.length) slots.push({ wi, invites, opp: null, optional, played: false, result: null });
    });
  };
  addFor("pre", 3, false);
  addFor("pausa", 2, true);
  return slots;
}

// A regra da criação de carreira (etapa F): o startCareer da página carrega
// os times e os elencos, chama esta função e depois grava e abre a primeira
// entrada. O texto é o de antes (dentro do try do startCareer).
// `extras` (MUNDO-001, M6b-3): campos do save do mundo gravados já na criação
// (divisoes, rodadasLiga), antes de montar as divisões; vazio no Brasil.
export function montarCarreira(club, squad, leagueSquads, liveModeByCompetition, extras = {}) {
  const formation = "4-3-3";
  const lineup = autoLineup(squad, formation);
  const schedule = calendario.generateAllRounds(ligaAtual().map((t) => t.id)); // Fase 12: motor/calendario.js
  const standings = tabela.emptyStandings(ligaAtual().map((t) => t.id));
  const CAREER = definirCarreira({
    version: 1,
    // Etapa B (08/11): versão do save para as migrações numeradas
    // (motor/estado.js). O campo `version` acima é antigo e nunca é lido.
    schemaVersion: estado.SCHEMA_VERSION,
    // BUG CORRIGIDO ("erro 400 — Formato de save inválido." toda vez
    // que tentava salvar, só em produção com dados reais, nunca no
    // Modo Exemplo): careerStore.js exige typeof clubId === "string"
    // (server/src/careerStore.js, isValidCareerShape). Com dados
    // reais (API-Sports/Sportmonks), club.id vem NÚMERO puro da API —
    // no Modo Exemplo os ids já são string ("fla", "pal"...), por
    // isso nunca reproduzia testando aqui. String() garante o mesmo
    // formato nos dois casos (o resto do código já compara clubId com
    // String() dos dois lados em todo lugar, então não muda nada além
    // de deixar de quebrar o save).
    clubId: String(club.id), clubName: club.name, clubShort: club.short || club.name.slice(0, 3).toUpperCase(),
    clubLogo: ambiente.escudo(club), clubColors: { c1: club.c1, c2: club.c2, c3: club.c3 },
    // AJUSTE (pedido do usuário: "acrescentar a Série B, C [ao Modo
    // Carreira] com dados reais") — grava em qual campeonato essa
    // carreira nasceu (ver renderCompetitionPicker/competicaoAtual())
    // pra reabrir no campeonato certo da próxima vez (ver
    // enterAfterAuth, que lê isso ANTES de chamar loadLeague de novo).
    competitionId: competicaoAtual(),
    liveMode: ambiente.modoReal(), createdAt: Date.now(), updatedAt: Date.now(),
    // AJUSTE (pedido do usuário: "o mercado deve trazer jogadores
    // das 3 ligas") — marca essa carreira como "mercado de 60
    // times" (toda carreira nova passa a nascer assim; carreira já
    // existente antes desta mudança fica sem esse campo — ver
    // migrateCareerDefaults — e continua com o mercado só da
    // própria divisão, por decisão do usuário, sem migração
    // automática). liveModeByCompetition grava a fonte de dado das
    // OUTRAS 2 competições (a própria já está em `liveMode` acima),
    // lido de novo em enterAfterAuth pra decidir forceDemo por
    // competição ao retomar essa carreira.
    marketScope: "multi", liveModeByCompetition,
    squad, lineup, leagueSquads,
    // AJUSTE (pedido do usuário: "vamos evoluir o método de
    // treinos") — nasce no esquema padrão "Equilíbrio Semanal" (ver
    // TRAINING_SCHEMES/defaultTrainingPlan) — nunca aplicado ainda
    // (trainingAppliedForRound null), então a 1ª "Ir para o jogo"
    // já aplica a semana padrão sozinha (ver goToMatch).
    trainingSchemeId: "equilibrio", trainingPlan: defaultTrainingPlan("equilibrio"), trainingAppliedForRound: null,
    schedule, currentRound: 1, standings, resultsByRound: {},
    // Agregado da temporada pra aba Estatísticas (gols já vêm de
    // standings[clubId].gp, não precisa duplicar aqui).
    teamStats: freshTeamStats(),
    // Módulo de Estatísticas completo — soma de TODAS as temporadas
    // nesta passagem pelo clube (nunca zera, ver tallyMatchOutcomeStats/
    // advanceSeason), sequências vivas e histórico de campeões do
    // campeonato.
    careerTotals: freshCareerTotals(), currentWinStreak: 0, currentUnbeatenStreak: 0, leagueChampions: [],
    // FASE 2 (b) — pedido do usuário: contrato/salário/valor com
    // orçamento real limitando ação (ver initialFinances/wageBillOf).
    finances: initialFinances(squad),
    // Bloco 4 (mockups brtreinadorbloco4clube.html/
    // brtreinadorbloco4pendentes.html) — mini-gráfico de caixa (tela
    // Clube) e extrato financeiro estruturado (ver pushCashSnapshot/
    // pushLedger, chamados de finishRoundTail): nascem vazios, vão se
    // populando rodada a rodada — sem histórico retroativo pra
    // reconstruir.
    cashHistory: [], financeLedger: [],
    // FASE 2 (c) — mercado de transferências (ver simulateAiTransfers/
    // maybeGenerateOffer/pushTransferLog).
    transferLog: [], pendingOffer: null,
    // FASE 3 (a) — diretoria (ver askBoard/evaluateBoardRequest).
    lastBoardRequestRound: null, boardDecision: "",
    // FASE 3 (b) — forma recente pro público do estádio (ver
    // pushRecentForm/currentAttendancePct).
    recentForm: [],
    // Bloco 4 — melhorias de estádio (mecânica nova, ver
    // STADIUM_UPGRADES/startStadiumUpgrade/tickStadiumUpgrade).
    stadium: initialStadium(),
    // Bloco 6 (mockups brtreinadorbloco6base.html/
    // brtreinadorbloco6pendentes.html) — olheiros contratados (ver
    // SCOUT_MARKET/hireScout) e promissores encontrados em missão
    // ainda não decididos (ver tickScoutMissions/
    // recruitProspectToBase): nascem vazios, sem staff nenhum de
    // cara — carreira só ganha isso se o técnico contratar.
    scouts: [], scoutMissionProspects: [],
    // Assistente de início (pedido do usuário: "criar perguntas
    // formato onboarding para o treinador montar sua formação
    // favorita, contratar comissão e olheiros e fazer tudo o que for
    // necessário para iniciar o jogo") — controla se já rodou NESTA
    // carreira (persistido, não só em memória — sobrevive a fechar o
    // navegador no meio do assistente, ver maybeOpenStartupWizard/
    // showGameScreen). Toda carreira NOVA nasce com isso false —
    // decisão do usuário: aparece toda vez (1ª carreira, "Reiniciar",
    // "Escolher outro clube"), não só uma vez por conta.
    startupWizardSeen: false,
    // FASE 3 (c) — multitemporadas (ver advanceSeason). seasonYear
    // começa em ambiente.temporadaReal() (a temporada real dos dados) e só sobe
    // quando VOCÊ avança de temporada — ambiente.temporadaReal() em si é fixo.
    seasonYear: ambiente.temporadaReal(), seasonHistory: [],
    // Nova feature — Histórico de confrontos (H2H, ver finishLiveMatch).
    matchLog: [],
    // Nova feature — Meus esquemas (Bloco 2, brtreinadorbloco2pendentes.html):
    // formação+titulares+banco+táticas salvos juntos (ver
    // saveTacticalScheme/applyTacticalScheme). activeSchemeId aponta
    // pro esquema em uso agora — null = "Personalizado" (mesmo
    // conceito já usado em CAREER.trainingSchemeId no módulo de
    // Treinos), fica null sozinho quando o técnico mexe em algo
    // manualmente depois de carregar um esquema (ver markLineupDirty).
    tacticalSchemes: [], activeSchemeId: null,
    // Nova feature — Marcação individual (Bloco 2): designação vale
    // só pro PRÓXIMO jogo (ver applyManMarking/finishRoundTail, que
    // limpa depois de cada rodada — nunca fica "esquecida" de uma
    // rodada pra outra).
    manMarking: null,
    // Nova feature — Comissão Técnica (pedido do usuário: "ajudar nos
    // treinos, escalação, táticas e outras opções pra garantir que
    // sempre o melhor time estará em campo"): assistente que SUGERE,
    // o técnico decide (ver suggestLineup/suggestTraining/
    // suggestTactics/suggestMarket) — nunca decide sozinho. Custa
    // salário mensal quando contratada (technicalStaffMonthlyCost),
    // igual à folha do elenco.
    technicalStaff: { hired: false },
    // Nova feature (Bloco 3, pedido do usuário — mockups
    // brtreinadorbloco3mercado.html/brtreinadorbloco3pendentes.html)
    // — negociação de compra (ver openOfferModal/
    // resolvePendingOffersOutRound) e parcelas de contratações já
    // fechadas (ver finalizeIncomingPurchase/processPendingInstallments).
    pendingOffersOut: [],
    pendingInstallments: [],
    // Nova feature (Bloco 3, 3/4 — pedido do usuário: "colocar à
    // venda") — anúncios de venda ativos (ver openListModal/
    // resolvePendingListingsRound) e parcelas de vendas já fechadas
    // que ainda faltam RECEBER (ver acceptListingOffer/
    // processPendingReceivables — mesmo espírito de
    // pendingInstallments acima, só que o dinheiro entra em vez de
    // sair).
    pendingListings: [],
    pendingReceivables: [],
    // Nova feature (pedido do usuário: "mostrar a posição do atleta
    // e incluir um botão recusar sugestão") — "Indicações dos
    // olheiros": lista de jogadores de outros clubes com espaço real
    // de crescimento (ver searchScoutSuggestions/potential), buscada
    // sob demanda (botão "Buscar indicações", com cooldown de 1x por
    // rodada — ver lastScoutSearchRound) — aceitar abre a mesma
    // proposta real do Mercado, recusar só tira da lista.
    scoutSuggestions: [],
    lastScoutSearchRound: null,
    // FASE 4 (item 3) — jejum de vitória por time, pra manchete
    // "encerra jejum de X jogos" (ver updateWinlessStreaks).
    teamWinlessStreak: {},
    // FASE 4 (item 6) — hall da fama de premiações por temporada (ver
    // computeSeasonAwards).
    seasonAwards: [],
    // FASE 4 (item 4) — reputação e currículo são do TÉCNICO, não do
    // clube: se essa carreira nasceu de uma demissão ou de uma
    // proposta aceita (ver endCurrentClubStint), ambiente.herancaDoTecnico()
    // carrega reputação e histórico pra frente — "Reiniciar" e a 1ª
    // escolha de clube nascem no neutro (reputação 50, sem currículo).
    reputation: ambiente.herancaDoTecnico() ? ambiente.herancaDoTecnico().reputation : 50,
    clubHistory: ambiente.herancaDoTecnico() ? ambiente.herancaDoTecnico().clubHistory : [],
    clubProposals: [],
    // AJUSTE — feed navegável de notícias (ver renderNewsScreen),
    // nasce vazio (nova carreira, nenhuma rodada simulada ainda).
    newsFeed: [],
    // FASE 4 (item 2) — histórico de coletivas respondidas (ver
    // applyPressAnswer) — "tecnico.historico_coletivas" do documento.
    pressLog: [],
    metaRiskWarnedSeason: null,
    // Retenção/Engajamento (BRDataRetencaoEspecificacao) — objetivos
    // e conquistas nascem do zero numa carreira nova (ver
    // freshObjectivesState/freshAchievementsState); contadores
    // lifetime/temporada começam em 0.
    objectives: freshObjectivesState(), achievements: freshAchievementsState(),
    baseRevealedCount: 0, titlesWonNacional: 0, titlesWonCopa: 0,
    seasonTeamGoals: 0, seasonTeamFouls: 0,
    // Bloco 8 pendentes — Central de notificações (feed real, ver
    // pushNotification) + Configurações (toggles que decidem o que
    // entra nele, mesmos defaults do mockup).
    notifications: [],
    notificationSettings: { partida: true, loja: false, lesao: true },
    // Bloco 7 pendentes — Histórico de compras: registra USO real de
    // item/recompensa (ver applyDailyLoginReward), não uma compra de
    // verdade (a Loja ainda não cobra nada — ver aviso em renderLoja).
    purchaseHistory: [],
    ...extras,
  });
  ensureUniquePlayerIds(); // P0-IDS-001 — catálogos de divisões diferentes repetem ids
  // GE-CALENDAR-001 — carreira nova começa na pré-temporada (fevereiro,
  // janela aberta); férias só existem entre uma temporada e outra.
  CAREER.calendar = buildSeasonCalendar(CAREER.seasonYear);
  CAREER.calendar.idx = Math.max(0, CAREER.calendar.weeks.findIndex((w) => w.p === "pre"));
  CAREER.calendar.friendlies = buildFriendlySlots(CAREER.calendar);
  // Nova feature (pedido do usuário: "reinicie o tema do
  // rebaixamento") — só carreira NOVA nasce com o sistema de acesso/
  // rebaixamento ativado (ver initDivisionSystem/migrateCareerDefaults).
  initDivisionSystem();
  // FASE 1 (item 3) — meta da diretoria da 1ª temporada, calculada
  // já com o elenco recém-montado (ver computeBoardGoal).
  CAREER.boardGoal = computeBoardGoal();
  CAREER.negativeSeasonsStreak = 0;
  // FASE 2 (a) — chaveamento da Copa do Brasil da 1ª temporada.
  setupCup();
  // SERIED-001: a semana da preliminar da Copa (com a Série D) tem 2 jogos.
  if (CAREER.cup && CAREER.cup.prelim) CAREER.calendar.weeks.forEach((w) => { if (w.r === CAREER.cup.prelim.round) w.c = 1; });
  // FASE 4 (item 5) — contrato inicial de patrocínio/material
  // esportivo (ver initSponsorship).
  initSponsorship();
  return CAREER;
}

// ---------- PARIDADE-CPU · E4, PR2: troca de clube sem recomeçar (CPU-10, A12) ----------
// Decisão do Murilo (22/11, "Mundo segue, clube novo como está"): tabela,
// calendário, rodada, divisões, Copa, elencos e contas da CPU, agentes livres,
// notícias, reputação e histórico do técnico seguem. O seu clube antigo volta
// à CPU (o elenco principal e o caixa); quem você pegou emprestado volta ao
// dono; quem você emprestou volta ao elenco do clube antigo; a base do clube
// antigo fica com ele (não vai para a CPU, que não tem base). Você assume o
// elenco e o caixa guardado do clube novo; estádio, patrocínio, metas,
// conselho, comissão, olheiros, esquemas e estatísticas da passagem começam
// como numa carreira nova.
export const MUNDO_NA_TROCA = ["schemaVersion", "competitionId", "liveMode", "liveModeByCompetition", "marketScope", "createdAt",
  "schedule", "currentRound", "standings", "resultsByRound", "leagueChampions", "transferLog", "seasonYear", "teamWinlessStreak",
  "calendar", "divisionTeams", "serieDPool", "otherDivisions", "cup", "nivelGols", "agentesLivres", "caixaCpu", "perfisCpu",
  "elencosSerieD", "economia", "newsFeed", "notifications", "notificationSettings", "purchaseHistory", "achievements", "objectives",
  "titlesWonNacional", "titlesWonCopa", "seasonAwards", "trainingAppliedForRound", "baseRevealedCount", "pressLog", "basesCpu"];
// O que as parcelas pendentes ainda valem: a receber menos a pagar.
export function saldoDasParcelas(c) {
  const soma = (l) => (l || []).reduce((s, x) => s + (x.roundsLeft || 0) * (x.perRoundAmount || 0), 0);
  return soma(c.pendingReceivables) - soma(c.pendingInstallments);
}
export function trocarDeClube(clubId) {
  const prev = carreiraAtual();
  const club = ligaAtual().find((t) => String(t.id) === String(clubId));
  if (!prev || !club || String(clubId) === String(prev.clubId)) return false;
  const velho = String(prev.clubId), novo = String(club.id);
  // 1) O clube antigo volta à CPU.
  prev.leagueSquads[velho] = [];
  Object.entries(prev.leagueSquads).forEach(([cid, sq]) => {
    if (cid === velho) return;
    sq.filter((p) => String(p.onLoanFromClubId) === velho).forEach((p) => {
      sq.splice(sq.indexOf(p), 1);
      delete p.onLoanFromClubId; delete p.loanReturnRound; delete p.loanBuyOption;
      prev.leagueSquads[velho].push(p);
    });
  });
  prev.squad.forEach((p) => {
    if (p.origin === "loan" && p.loanFromClubId != null) {
      const dono = String(p.loanFromClubId);
      if (p.loanOriginalWage != null) p.wage = p.loanOriginalWage;
      delete p.loanFromClubId; delete p.loanOriginalWage; delete p.loanWagePct; delete p.loanReturnRound; delete p.loanBuyOption;
      if (dono !== novo) entrarNoElencoCpu(dono, p);
      else (prev.leagueSquads[novo] = prev.leagueSquads[novo] || []).push(p);
      return;
    }
    if (p.origin === "base") return;
    delete p.promessa; delete p.loanListed;
    entrarNoElencoCpu(velho, p);
  });
  // Decisão do Murilo 24/11 ("o orçamento e a base são do clube, não do
  // treinador"): a base fica guardada no clube antigo (ele promove dela na
  // virada) e as parcelas a pagar e a receber ficam com ele, no caixa dele.
  prev.basesCpu = prev.basesCpu || {};
  const baseVelha = prev.squad.filter((p) => p.origin === "base");
  if (baseVelha.length) prev.basesCpu[velho] = baseVelha.map((p) => { const c = { ...p }; delete c.promessa; delete c.loanListed; return c; });
  else delete prev.basesCpu[velho];
  prev.caixaCpu = prev.caixaCpu || {};
  prev.caixaCpu[velho] = Math.round(((prev.finances && prev.finances.cash) || 0) + saldoDasParcelas(prev));
  // 2) O clube novo: o elenco, o caixa e a base dele (a guardada, se um
  // treinador a deixou lá; senão, a de uma carreira nova nesse clube).
  const caixaNovo = caixaDaCpu(novo);
  const squad = (prev.leagueSquads[novo] || []).map((p) => ({ ...p, origin: "principal" }));
  const rngBase = ambiente.rngDaChave(`base-troca:${novo}:${prev.seasonYear}`);
  const baseNova = prev.basesCpu[novo]
    ? prev.basesCpu[novo].map((p) => ({ ...p, origin: "base" }))
    : Array.from({ length: 16 }, (_, i) => ({ ...buildBasePlayer(club, i, rngBase), id: `basetroca_${novo}_${prev.seasonYear}_${i}` }));
  squad.push(...baseNova);
  delete prev.basesCpu[novo];
  if (!Object.keys(prev.basesCpu).length) delete prev.basesCpu;
  delete prev.leagueSquads[novo];
  delete prev.caixaCpu[novo];
  // 3) A carreira do clube novo, como numa carreira nova, com o mundo de antes.
  montarCarreira(club, squad, prev.leagueSquads, prev.liveModeByCompetition);
  const CAREER = carreiraAtual();
  MUNDO_NA_TROCA.forEach((k) => { if (k in prev) CAREER[k] = prev[k]; });
  if (caixaNovo != null) CAREER.finances.cash = caixaNovo;
  // ECON-001b: os fluxos do clube novo (economia v2).
  if (estado.ganchosMundo.economiaDaTemporada) estado.ganchosMundo.economiaDaTemporada(CAREER, { troca: true });
  // ECON-002 (v7): clube novo, caixa novo — o razão recomeça com ele.
  if (CAREER.economia && CAREER.economia.versao >= 7) { delete CAREER.razao; abrirRazao(CAREER); }
  CAREER.clubProposals = [];
  pushTransferLog(`Você deixou o ${prev.clubName} e assumiu o ${club.name}.`, CAREER.currentRound);
  return true;
}
