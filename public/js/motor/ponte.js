/* ===================================================================
   MOTOR — PONTE: CONSULTA E GESTÃO (plano "sem página escondida",
   etapa G1a, 10/11)
   -------------------------------------------------------------------
   Os comandos de consulta e de gestão da ponte que a v2 usa
   (window.BRDATA_PONTE), extraídos de carreira.js sem mudar o texto:
   elenco (renovação, conversa), mercado (propostas, anúncios,
   empréstimos), clube (comissão, estádio, patrocínio, olheiros,
   diretoria, conquistas, ranking, loja), preferências, tática, esquemas,
   marcação e treino. Também o estado da ponte (o que nunca é salvo) e as
   funções da página que só esses comandos usavam (comissão técnica,
   esquemas táticos, projeção de desgaste).

   Ficam na página até as próximas entregas: partida, pós-jogo e semana
   (G1b); entrada, recompensa, loja paga e nome do técnico, que vão à API
   (G1c); e os comandos que ainda desenham a tela antiga (ação no
   jogador, modelo de treino, avisos lidos, som).

   Gravar é com a página (ambiente.gravar, a ponteGravar de sempre) até a
   G1c. Não chama a tela: avisos viram o evento "aviso".
=================================================================== */
import * as promessas from "./promessas.js";
import * as treinoInd from "./treinoindividual.js";
import * as posicoes from "./posicoes.js";
import * as taticafases from "./taticafases.js";
import { carreiraAtual, ligaAtual, todosTimes, competicaoAtual, partidaAtual, coletivaPendente } from "./estado.js";
import { stadiumUpgradeBonusFor, MAX_SUBS_PER_MATCH } from "./aovivo.js";
import { garantirCamisas, trocarCamisa } from "./camisas.js";
import { BOARD_REQUEST_COOLDOWN, OFFER_WAIT_ROUNDS, SCOUT_GROUP_LABEL, SCOUT_MARKET, STADIUM_UPGRADES, acceptCounterOffer, acceptListingOffer, acceptLoanOfferIn, acceptOffer, aplicarRenovacao, applyTalkEffect, boardRequest, canTalkTo, podeLiberar, cancelListing, computeLeaderboardScore, createListing, declineOffer, finalizeLoanIn, finalizeLoanOut, findInterestedBuyer, fireTechnicalStaff, hireScout, hireTechnicalStaff, increaseOffer, isContractExpiring, isLoanOutRefused, listingFor, markLineupDirty, recruitProspectToBase, rejectListingOffer, rejectLoanOfferIn, releaseScout, renewalVerdict, scoutAllowedRegions, scoutingAvailableRegions, setLoanListed, signSponsorProposal, startScoutMission, startStadiumUpgrade, submitOfferOut, withdrawOffer, contratarAgenteLivre, salarioDoAgenteLivre, mesesAteORetorno } from "./clube.js";
import { FORMATIONS, SECTOR_IDS, SECTOR_INSTRUCTIONS, TACTIC_AXES, computeHumanStrength, posturaDaCpu } from "./fechamento.js";
import { firePressConference } from "./posjogo.js";
import { noticiaDoBanco, calendarOn, calendarWeek, MAX_PRINCIPAL, revendaLiberadaDe, REGION_LABEL, SCOUT_MISSION_DURATIONS, SCOUT_MISSION_TYPES, SUBPOS_LABEL, ambiente, applyWeeklyTraining, avisar, calendarTurnKey, leagueSquadFor, marketTeamsPool, pendingOfferOutFor, capacidadeDoTecnico, estadoFinanceiroDoTecnico, pushLedger, subPositionOf, transferWindowStatus } from "./semana.js";
import { abbreviateName, fmtBRL } from "./texto.js";
import { autoLineup, defaultSectorTactics, evaluateAlwaysCheckableAchievements, generateSponsorProposals, goleirosDeEmergencia, initialStadium } from "./virada.js";
import * as financas from "./financas.js";
import * as mercado from "./mercado.js";
import * as treino from "./treino.js";
import * as temporada from "./temporada.js";
import * as partida from "./partida.js";
import * as tabela from "./tabela.js";
import * as registro from "./registro.js";
import * as estado from "./estado.js";
import * as calendario from "./calendario.js";
import * as rodada from "./rodada.js";
import * as escalacao from "./escalacao.js";
import * as negociacao from "./negociacao.js";
import * as economia from "./economia.js";
import * as banco from "./banco.js";
import * as favoritos from "./favoritos.js";
import * as acordos from "./acordos.js";
import * as parceiros from "./parceiros.js";

function achievementProgressFor(id) {
  return registro.achievementProgressFor(id);
}
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function motorPartida() {
  const m = window.BRDATA_MOTOR && window.BRDATA_MOTOR.partida;
  if (!m) throw new Error("Motor da partida (js/motor/partida.js) não carregou.");
  return m;
}
function reputationLabel(rep) {
  return temporada.reputationLabel(rep);
}
function scoutsMonthlyCost() {
  return financas.scoutsMonthlyCost(carreiraAtual().scouts);
}
function sponsorshipSeasonTotal() {
  return financas.sponsorshipSeasonTotal(carreiraAtual().sponsorship);
}
function stadiumCapacityFor(club) {
  return financas.stadiumCapacity(club, ambiente.rngDaChave(`stadium:${club.id}`), stadiumUpgradeBonusFor(club));
}
// O2 (decisão do Murilo 19/11, "Base de emergência"): menos de 2 goleiros
// disponíveis (titular e banco) e nenhum outro para chamar → sobem da base,
// gerados na hora (virada.goleirosDeEmergencia), com aviso.
function promoverGoleirosDeEmergencia(CAREER) {
  const disp = CAREER.squad.filter((p) => p.group === "G" && escalacao.disponivel(p, CAREER.currentRound)).length;
  const faltam = Math.max(0, 2 - disp);
  if (!faltam) return [];
  const novos = goleirosDeEmergencia(faltam);
  CAREER.squad.push(...novos);
  return novos;
}
function desfazerGoleirosDeEmergencia(CAREER, novos) {
  if (!novos.length) return;
  const ids = new Set(novos.map((p) => p.id));
  CAREER.squad = CAREER.squad.filter((p) => !ids.has(p.id));
}
function avisarGoleirosDeEmergencia(novos) {
  if (!novos.length) return;
  const nomes = novos.map((p) => abbreviateName(p.name)).join(" e ");
  avisar({ title: "Goleiro da base", detail: `Sem goleiro disponível, ${nomes} ${novos.length > 1 ? "subiram" : "subiu"} da base para completar a escalação.` }, { type: "info" });
  registro.pushNotification("lesao", `${nomes} ${novos.length > 1 ? "subiram" : "subiu"} da base: sem goleiro disponível para a escalação.`);
}

function teamById(id) {
  return estado.timePorId(id);
}
function wageBillOf(squad) {
  // "loan" conta pro teto igual "principal" — você paga o salário
  // (reduzido) de quem pega emprestado, ver loanInPlayer. (motor/financas.js)
  return financas.wageBill(squad);
}

// ONBOARDING-001 (O5/O9/O11): ligas fora do Mercado (CAREER.mundoConfig). A
// liga de um clube de fora é a que ele joga agora no mundo leve (o Mercado
// segue a liga). Sem a configuração, todos os clubes, como antes.
function ligaDoClubeNoMercado(CAREER, t) {
  if (t && t.exterior) {
    const g = estado.ganchosMundo.mercadoMundo;
    const agora = g && g.liga ? g.liga(CAREER, t.id) : null;
    return agora || t.competitionId || null;
  }
  return (t && t.competitionId) || competicaoAtual();
}
function clubeNoMercado(CAREER, clubId) {
  const cfg = CAREER && CAREER.mundoConfig;
  if (!cfg || !Array.isArray(cfg.ligas)) return true;
  const S = String(clubId);
  const t = marketTeamsPool().find((x) => String(x.id) === S);
  if (!t) return false;
  return cfg.ligas.includes(String(ligaDoClubeNoMercado(CAREER, t)));
}
const FORA_DO_MERCADO = { ok: false, motivo: "fora-do-mercado", mensagem: "Este clube é de uma liga que você deixou fora do Mercado ao criar a carreira." };

export const ponte = { pronta: false, ultimo: null, fim: null, ouvintes: new Set(), resumo: null, posJogo: false, salvando: false, erroGravacao: null, semana: null, antesSemana: null, seq: null };

export const SECTOR_LABEL = { defesa: "Defesa", meio: "Meio", ataque: "Ataque" };

export const SPONSOR_KIND_LABEL = { master: "Patrocinador Master", material: "Material Esportivo" };

export const LOAN_HALF_SEASON_ROUNDS = 19; // "6 meses" ≈ metade das 38 rodadas

export const TRAINING_GROUP_LABEL = { principal: "Elenco", misto: "Misto c/ Sub-20", individual: "Individual" };

export const TRAINING_DURATION_MIN = 15, TRAINING_DURATION_MAX = 120, TRAINING_DURATION_STEP = 15;

export const ACHIEVEMENT_CATEGORY_LABEL = { carreira: "Carreira", titulos: "Títulos", ofensivo: "Ofensivo", disciplina: "Disciplina", formacao: "Formação", fidelidade: "Fidelidade" };

export const CREDIT_PACKAGES = [
  { id: "bronze", name: "Pacote Bronze", tier: "bronze", priceBRL: 4.90, baseCoins: 490, bonusPct: 0, totalCoins: 490 },
  { id: "prata", name: "Pacote Prata", tier: "prata", priceBRL: 14.90, baseCoins: 1600, bonusPct: 5, totalCoins: 1680 },
  { id: "ouro", name: "Pacote Ouro", tier: "ouro", priceBRL: 34.90, baseCoins: 4000, bonusPct: 12, totalCoins: 4480, featured: true },
  { id: "platina", name: "Pacote Platina", tier: "platina", priceBRL: 69.90, baseCoins: 8500, bonusPct: 20, totalCoins: 10200 },
  { id: "diamante", name: "Pacote Diamante", tier: "diamante", priceBRL: 149.90, baseCoins: 19500, bonusPct: 30, totalCoins: 25350 },
];

export const BOOST_ITEMS = [
  { id: "recuperacao_instantanea", name: "Recuperação Instantânea", desc: "Zera o tempo de recuperação de condição física de 1 jogador", duration: "IMEDIATO", priceCredits: 90, category: "conveniencia", icon: "⚡" },
  { id: "reset_moral", name: "Reset de Moral", desc: "Leva a moral do elenco para “Feliz” instantaneamente", duration: "IMEDIATO", priceCredits: 120, category: "conveniencia", icon: "☺" },
  { id: "treino_extra", name: "Treino Extra", desc: "1 sessão extra fora do ciclo semanal, sem consumir folga protegida", duration: "DURA 1 SEMANA", priceCredits: 150, category: "conveniencia", icon: "＋" },
  { id: "injecao_moral", name: "Injeção de Moral", desc: "+Moral em todo o elenco, cortesia do patrocinador", duration: "DURA 3 PARTIDAS", priceCredits: 210, category: "patrocinio", icon: "↑" },
  { id: "desconto_contratacao", name: "Desconto de Contratação", desc: "-15% no custo da próxima contratação", duration: "1 JANELA DE TRANSFERÊNCIA", priceCredits: 300, category: "patrocinio", icon: "%" },
  { id: "uniforme_alternativo", name: "Uniforme Alternativo", desc: "Novo uniforme visual, sem efeito de jogo", duration: "PERMANENTE (VISUAL)", priceCredits: 180, category: "cosmetico", icon: "👕" },
];

export const BOOST_CATEGORY_LABEL = { conveniencia: "CONVENIÊNCIA", patrocinio: "PATROCÍNIOS", cosmetico: "COSMÉTICOS" };

export const MAX_TACTICAL_SCHEMES = 8;

export const COMISSAO_COND_DESGASTE = 70, COMISSAO_COND_DESCANSADO = 85, COMISSAO_OVR_TOLERANCIA = 3, COMISSAO_FORMACAO_GANHO = 1.03;

export const COMISSAO_POSTURAS = { 4: "Ofensiva", 3: "Equilibrada", 2: "Cautelosa" };

export function isProtectedTrainingDay(i) { return treino.isProtectedTrainingDay(i); }

export function trainingTargets(entry) { const CAREER = carreiraAtual(); return treino.trainingTargets(entry, CAREER.squad); }

export function projectWeekPeakFatigue() {
  const CAREER = carreiraAtual();
  const cond = new Map(CAREER.squad.map((p) => [p.id, p.condition == null ? 100 : p.condition]));
  const worst = new Map(cond);
  CAREER.trainingPlan.forEach((entry, i) => {
    if (i === treino.TRAINING_GAME_DAY || !entry || !entry.foco) return;
    if (entry.foco === "descanso") {
      CAREER.squad.forEach((p) => cond.set(p.id, clamp(cond.get(p.id) + 12, 0, 100)));
    } else {
      const mult = treino.TRAINING_INTENSITY_MULT[entry.intensidade] || 1;
      const fatigueCost = Math.round(6 * mult);
      trainingTargets(entry).forEach((p) => cond.set(p.id, clamp(cond.get(p.id) - fatigueCost, 0, 100)));
    }
    cond.forEach((v, id) => { if (v < worst.get(id)) worst.set(id, v); });
  });
  return worst;
}

export function saveTacticalScheme(name) {
  const CAREER = carreiraAtual();
  const trimmed = (name || "").trim();
  if (!trimmed) return { ok: false, reason: "Dê um nome pro esquema." };
  if (CAREER.tacticalSchemes.length >= MAX_TACTICAL_SCHEMES) {
    return { ok: false, reason: `Limite de ${MAX_TACTICAL_SCHEMES} esquemas salvos — apague um antes de criar outro.` };
  }
  const scheme = {
    id: `scheme_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed.slice(0, 30),
    formation: CAREER.lineup.formation,
    starters: [...CAREER.lineup.starters],
    bench: [...CAREER.lineup.bench],
    tactics: { ...CAREER.lineup.tactics },
    createdRound: Math.min(CAREER.currentRound, estado.rodadasDaTemporada(CAREER)),
  };
  CAREER.tacticalSchemes.push(scheme);
  CAREER.activeSchemeId = scheme.id;
  return { ok: true, scheme };
}

export function applyTacticalScheme(id) {
  const CAREER = carreiraAtual();
  const scheme = CAREER.tacticalSchemes.find((s) => s.id === id);
  if (!scheme) return false;
  CAREER.lineup.formation = scheme.formation;
  CAREER.lineup.starters = [...scheme.starters];
  CAREER.lineup.bench = [...scheme.bench];
  CAREER.lineup.tactics = { ...scheme.tactics };
  CAREER.activeSchemeId = scheme.id;
  // Redesign Cap. 3 · T04 — "data de uso" real (campo opcional: esquemas
  // salvos antes disto ficam sem e mostram só a rodada em que foram salvos).
  scheme.lastUsedRound = CAREER.currentRound;
  scheme.lastUsedSeason = CAREER.seasonYear;
  return true;
}

export function renameTacticalScheme(id, rawName) {
  const CAREER = carreiraAtual();
  const scheme = CAREER.tacticalSchemes.find((s) => s.id === id);
  if (!scheme) return { ok: false, error: "Esquema não encontrado." };
  const name = String(rawName || "").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, error: "Dê um nome ao esquema." };
  if (name.length > 30) return { ok: false, error: "Use no máximo 30 caracteres." };
  if (CAREER.tacticalSchemes.some((s) => s.id !== id && s.name.toLowerCase() === name.toLowerCase())) return { ok: false, error: "Já existe um esquema com esse nome." };
  scheme.name = name;
  return { ok: true, scheme };
}

export function deleteTacticalScheme(id) {
  const CAREER = carreiraAtual();
  CAREER.tacticalSchemes = CAREER.tacticalSchemes.filter((s) => s.id !== id);
  if (CAREER.activeSchemeId === id) CAREER.activeSchemeId = null;
}

export function nextOpponentId() {
  const CAREER = carreiraAtual();
  const round = CAREER.currentRound;
  if (round > estado.rodadasDaTemporada()) return null;
  const fx = (CAREER.schedule[round] || []).find((m) => String(m.home) === String(CAREER.clubId) || String(m.away) === String(CAREER.clubId));
  if (!fx) return null;
  return String(fx.home) === String(CAREER.clubId) ? fx.away : fx.home;
}

export function comissaoJogador(id) { const CAREER = carreiraAtual(); return id ? CAREER.squad.find((p) => p.id === id) || null : null; }

export function comissaoNome(p) { return p ? abbreviateName(p.name) : "—"; }

export function comissaoReservasDisponiveis() {
  const CAREER = carreiraAtual();
  const titulares = new Set(CAREER.lineup.starters.filter(Boolean));
  return CAREER.squad.filter((p) => p.status === "ok" && !titulares.has(p.id) && (p.origin === "principal" || p.origin === "loan"));
}

export function comissaoEscalacao() {
  const CAREER = carreiraAtual();
  const f = CAREER.lineup.formation, slots = FORMATIONS[f];
  if (!slots || !CAREER.squad.length) return { estado: "sem-dados" };
  const reservas = comissaoReservasDisponiveis();
  const melhor = (lista) => lista.slice().sort((a, b) => b.overall - a.overall)[0] || null;
  // POSICOES-002: com as posições, a comissão compara quem rende mais na
  // vaga (posicoes.notaNaVaga), não o overall do grupo.
  const pos = estado.LACUNAS.foraDePosicao;
  const nota = (p, i) => (p ? (pos ? posicoes.notaNaVaga(p, slots[i]) : p.overall) : 0);
  const serve = (p, i) => (pos ? posicoes.fatorNaVaga(p, slots[i]) >= posicoes.FATOR.setor : p.group === slots[i][0]);
  const melhorNaVaga = (lista, i) => lista.filter((p) => serve(p, i)).sort((a, b) => nota(b, i) - nota(a, i))[0] || null;
  // FASE1-ESC: a orientação usa a mesma troca da escalação manual
  // (motor/escalacao.js). Se a troca tirar o goleiro do banco, a sugestão
  // já traz a recomposição (aplicada junto, num toque só); sem goleiro
  // para recompor, não sugere a troca e explica.
  const troca = (idx, sai, entra, motivo, nota) => {
    const r = escalacao.trocarComRecomposicao(CAREER.lineup, CAREER.squad, CAREER.currentRound, { alvo: { tipo: "titular", vaga: idx }, saiEsperado: sai ? sai.id : null, entraId: entra.id });
    if (r.bloqueio || r.conflito) return { estado: "manter", resumo: "Manter escalação atual", motivo: r.mensagem || r.conflito };
    const rec = r.precisaRecompor ? r.proposta : null;
    const recTexto = rec ? ` · ${comissaoNome(comissaoJogador(rec.entra))} no banco${rec.sai ? ` no lugar de ${comissaoNome(comissaoJogador(rec.sai))}` : ""}` : "";
    return {
      estado: "mudanca", resumo: `${comissaoNome(entra)} no lugar de ${sai ? comissaoNome(sai) : "vaga vazia"}${recTexto}`, motivo, nota,
      detalhe: { slot: idx, sai: sai ? { id: sai.id, nome: comissaoNome(sai) } : null, entra: { id: entra.id, nome: comissaoNome(entra) }, ...(rec ? { recomposicao: rec } : {}) },
    };
  };
  // 1) Titular indisponível (lesão, suspensão, fora do elenco).
  for (let i = 0; i < slots.length; i++) {
    const p = comissaoJogador(CAREER.lineup.starters[i]);
    if (p && p.status === "ok") continue;
    const cand = pos ? melhorNaVaga(reservas, i) : melhor(reservas.filter((r) => r.group === slots[i][0]));
    if (!cand) continue;
    const why = !p ? "A vaga está sem titular." : p.status === "contundido" ? `${comissaoNome(p)} está lesionado.` : p.status === "suspenso" ? `${comissaoNome(p)} está suspenso.` : `${comissaoNome(p)} não está disponível.`;
    return troca(i, p, cand, why, "Melhor reserva disponível na posição");
  }
  // 2) Titular desgastado.
  const cond = (p) => (p.condition == null ? 100 : p.condition);
  let pior = null;
  slots.forEach((s, i) => {
    const p = comissaoJogador(CAREER.lineup.starters[i]);
    if (p && cond(p) < COMISSAO_COND_DESGASTE && (!pior || cond(p) < cond(pior.p))) pior = { i, p };
  });
  if (pior) {
    const cand = pos
      ? melhorNaVaga(reservas.filter((r) => cond(r) >= COMISSAO_COND_DESCANSADO && nota(r, pior.i) >= nota(pior.p, pior.i) - COMISSAO_OVR_TOLERANCIA), pior.i)
      : melhor(reservas.filter((r) => r.group === slots[pior.i][0] && cond(r) >= COMISSAO_COND_DESCANSADO && r.overall >= pior.p.overall - COMISSAO_OVR_TOLERANCIA));
    if (cand) return troca(pior.i, pior.p, cand, `${comissaoNome(pior.p)} está desgastado para começar (condição ${Math.round(cond(pior.p))}%).`, "Mais energia desde o início");
  }
  // 3) Maior ganho de overall da escalação automática.
  const auto = autoLineup(CAREER.squad, f, false);
  const titulares = new Set(CAREER.lineup.starters.filter(Boolean));
  let best = null;
  auto.starters.forEach((id, i) => {
    if (!id || id === CAREER.lineup.starters[i] || titulares.has(id)) return;
    const entra = comissaoJogador(id), sai = comissaoJogador(CAREER.lineup.starters[i]);
    if (!entra || !serve(entra, i)) return;
    const ganho = Math.round(nota(entra, i) - nota(sai, i));
    if (ganho > 0 && (!best || ganho > best.ganho)) best = { i, entra, sai, ganho };
  });
  if (best && pos) {
    const como = (p) => (p ? `${posicoes.posicoesDe(p).natural}, ${p.overall}` : "—");
    const vaga = posicoes.rotulo(posicoes.posicaoDaVaga(slots[best.i])).toLowerCase();
    return troca(best.i, best.sai, best.entra, `${comissaoNome(best.entra)} (${como(best.entra)}) rende mais que ${comissaoNome(best.sai)} (${como(best.sai)}) como ${vaga}.`, `+${best.ganho} de rendimento na posição`);
  }
  if (best) return troca(best.i, best.sai, best.entra, `${comissaoNome(best.entra)} (${best.entra.overall}) rende mais que ${comissaoNome(best.sai)} (${best.sai ? best.sai.overall : "—"}) nesta posição.`, `+${best.ganho} de overall na posição`);
  return { estado: "manter", resumo: "Manter escalação atual", motivo: "Os titulares estão disponíveis e descansados para esta formação." };
}

export function comissaoForca(lineup, club) {
  const CAREER = carreiraAtual();
  const original = CAREER.lineup;
  CAREER.lineup = { ...original, formation: lineup.formation, starters: lineup.starters, bench: lineup.bench };
  try { return computeHumanStrength(club); } finally { CAREER.lineup = original; }
}

export function comissaoProximoJogo() {
  const CAREER = carreiraAtual();
  const round = CAREER.currentRound;
  if (round > estado.rodadasDaTemporada()) return null;
  const fx = (CAREER.schedule[round] || []).find((m) => String(m.home) === String(CAREER.clubId) || String(m.away) === String(CAREER.clubId));
  if (!fx) return null;
  const casa = String(fx.home) === String(CAREER.clubId);
  return { adversarioId: casa ? fx.away : fx.home, casa, rodada: round };
}

// opcoes.ganhoMin: o ganho mínimo para sugerir a troca (tela da comissão:
// COMISSAO_FORMACAO_GANHO). O diário (DIARIO-RITMO-004) pede a melhor
// alternativa mesmo um pouco abaixo (troca de perfil: ataque × defesa).
export function comissaoFormacao(jogo, opcoes = {}) {
  const ganhoMin = opcoes.ganhoMin == null ? COMISSAO_FORMACAO_GANHO : opcoes.ganhoMin;
  const CAREER = carreiraAtual();
  const myClub = teamById(CAREER.clubId), opp = teamById(jogo.adversarioId);
  if (!myClub || !opp || !opp.atk || !opp.def) return { estado: "sem-dados" };
  const fOpp = estado.forcaDeJogo(opp); // GOLS-REAIS: força de jogo, como a sua
  const razao = (s) => {
    const l = partida.goalLambdas(jogo.casa ? s : fOpp, jogo.casa ? fOpp : s);
    return jogo.casa ? l.home / l.away : l.away / l.home;
  };
  const atual = CAREER.lineup.formation;
  const avaliar = (f) => { const a = autoLineup(CAREER.squad, f, false); const s = comissaoForca({ formation: f, starters: a.starters, bench: a.bench }, myClub); return { f, a, s, r: razao(s) }; };
  const base = avaliar(atual);
  // A melhor alternativa à formação atual (pode ser pior que ela).
  let best = null;
  Object.keys(FORMATIONS).forEach((f) => { if (f === atual) return; const v = avaliar(f); if (!best || v.r > best.r) best = v; });
  if (!best) best = base;
  if (best.f === atual || best.r < base.r * ganhoMin) {
    return { estado: "manter", resumo: "Manter formação atual", motivo: `O ${atual} é a melhor formação para os jogadores disponíveis contra o ${opp.name}.` };
  }
  const pct = (x, y) => Math.round((x / y - 1) * 100);
  const atk = pct(best.s.atk, base.s.atk), def = pct(base.s.def, best.s.def);
  const melhor = best.r >= base.r;
  const sinal = (x) => (x > 0 ? `+${x}` : `${x}`);
  const ganhos = melhor ? [atk > 0 ? `ataque +${atk}%` : null, def > 0 ? `defesa +${def}%` : null].filter(Boolean) : [atk ? `ataque ${sinal(atk)}%` : null, def ? `defesa ${sinal(def)}%` : null].filter(Boolean);
  const titularesAgora = new Set(CAREER.lineup.starters.filter(Boolean));
  const novos = new Set(best.a.starters.filter(Boolean));
  const entram = best.a.starters.filter((id) => id && !titularesAgora.has(id)).map((id) => comissaoNome(comissaoJogador(id)));
  const saem = CAREER.lineup.starters.filter((id) => id && !novos.has(id)).map((id) => comissaoNome(comissaoJogador(id)));
  return {
    estado: "mudanca", resumo: `${best.f} para este jogo`,
    motivo: melhor
      ? `Com os jogadores disponíveis, o ${best.f} rende mais que o ${atual} contra o ${opp.name}${ganhos.length ? ` (${ganhos.join(", ")})` : ""}.`
      : `O ${best.f} é a melhor alternativa ao ${atual} contra o ${opp.name}${ganhos.length ? ` (${ganhos.join(", ")})` : ""}, mas a comissão vê o ${atual} um pouco à frente.`,
    nota: `Gols esperados a favor/contra: ${Math.abs(Math.round((best.r / base.r - 1) * 100))}% ${melhor ? "melhor" : "pior"}`,
    detalhe: { de: atual, para: best.f, entram, saem, starters: best.a.starters, bench: best.a.bench },
  };
}

export function comissaoPostura(jogo) {
  const CAREER = carreiraAtual();
  const myClub = teamById(CAREER.clubId), opp = teamById(jogo.adversarioId);
  if (!myClub || !opp || !opp.atk || !opp.def) return { estado: "sem-dados" };
  // Mesma conta de suggestTactics (força bruta do catálogo, sem mando).
  const ratio = (myClub.atk * opp.def) / (opp.atk * myClub.def);
  const nivel = ratio > 1.15 ? 4 : ratio < 0.87 ? 2 : 3;
  const motivo = nivel === 4 ? `Seu time é favorito contra o ${opp.name}.` : nivel === 2 ? `O ${opp.name} é favorito neste confronto.` : `Times parelhos contra o ${opp.name}.`;
  const eixos = ["ritmo", "pressao", "linhaDefensiva"];
  const t = CAREER.lineup.tactics || {};
  const antes = Object.fromEntries(eixos.map((id) => [id, t[id] || 3]));
  if (eixos.every((id) => antes[id] === nivel)) return { estado: "manter", resumo: "Manter postura atual", motivo: `${COMISSAO_POSTURAS[nivel]} já está aplicada. ${motivo}` };
  return {
    estado: "mudanca", resumo: `${COMISSAO_POSTURAS[nivel]} para começar`, motivo,
    nota: `Ritmo, pressão e linha defensiva no nível ${nivel}`,
    detalhe: { nivel, nome: COMISSAO_POSTURAS[nivel], antes },
  };
}

export function comissaoChave(cat, item) {
  const CAREER = carreiraAtual();
  const l = CAREER.lineup;
  const estado = cat === "postura" ? JSON.stringify(l.tactics || {}) : JSON.stringify([l.formation, l.starters, l.bench]);
  return JSON.stringify([cat, item.estado, item.detalhe || null, estado]);
}

// Aplica uma sugestão da comissão (escalação, formação ou postura) à
// escalação, sem gravar. Usada pela tela da comissão e pelo diário
// (DIARIO-RITMO-004). Devolve o "desfazer" ou null se a troca não vale mais.
export function aplicarItemDaComissao(item) {
  const CAREER = carreiraAtual();
  const l = CAREER.lineup;
  const cat = item.categoria;
  let desfazer;
  if (cat === "escalacao") {
    const { slot, sai, entra, recomposicao } = item.detalhe;
    const r = escalacao.trocarComRecomposicao(l, CAREER.squad, CAREER.currentRound, { alvo: { tipo: "titular", vaga: slot }, saiEsperado: sai ? sai.id : null, entraId: entra.id, recomposicao: recomposicao || undefined });
    if (!r.lineup) return null;
    desfazer = { categoria: cat, antes: { starters: [...l.starters], bench: [...l.bench] }, depois: { starters: [...r.lineup.starters], bench: [...r.lineup.bench] }, resumo: item.resumo };
    l.starters = r.lineup.starters; l.bench = r.lineup.bench;
  } else if (cat === "formacao") {
    const d = item.detalhe;
    desfazer = { categoria: cat, antes: { formation: l.formation, starters: [...l.starters], bench: [...l.bench] }, depois: { formation: d.para, starters: [...d.starters], bench: [...d.bench] }, resumo: item.resumo };
    l.formation = d.para; l.starters = [...d.starters]; l.bench = [...d.bench];
  } else {
    const d = item.detalhe;
    l.tactics = l.tactics || {};
    desfazer = { categoria: cat, antes: d.antes, nivel: d.nivel, resumo: item.resumo };
    Object.keys(d.antes).forEach((id) => { l.tactics[id] = d.nivel; });
  }
  markLineupDirty();
  return desfazer;
}

export function comissaoRecomendacoes() {
  const CAREER = carreiraAtual();
  const contratada = !!(CAREER.technicalStaff && CAREER.technicalStaff.hired);
  if (!contratada) return { contratada, jogo: null, itens: [] };
  const jogo = comissaoProximoJogo();
  if (!jogo) return { contratada, jogo: null, itens: [] };
  const opp = teamById(jogo.adversarioId);
  const itens = [["escalacao", comissaoEscalacao()], ["formacao", comissaoFormacao(jogo)], ["postura", comissaoPostura(jogo)]]
    .map(([cat, item]) => ({ categoria: cat, ...item, chave: comissaoChave(cat, item) }));
  return { contratada, jogo: { adversario: opp ? opp.name : "", casa: jogo.casa, rodada: jogo.rodada }, itens };
}

export function ponteOpcoesEmprestimo(duracao, clausula, valorClausula) {
  const CAREER = carreiraAtual();
  if (!["temporada", "meia"].includes(duracao) || !["nenhuma", "opcional", "obrigatoria"].includes(clausula)) return null;
  const buyValue = Math.max(0, Math.round(Number(valorClausula) || 0));
  const buyOption = clausula === "nenhuma" ? null : { mandatory: clausula === "obrigatoria", value: buyValue };
  const returnRound = duracao === "meia" ? Math.min(CAREER.currentRound + Math.round(estado.rodadasDaTemporada(CAREER) / 2), estado.rodadasDaTemporada(CAREER)) : null;
  return { returnRound, buyOption };
}

// Pedido de empréstimo de entrada (FASE1-MER), sem gravar (comOperacao grava).
async function pegarEmprestadoAgora(clubId, playerId, duracao, percentual, clausula, valorClausula) {
      const CAREER = carreiraAtual();
      // JANELA-001 (J1/J2): fora da janela o pedido corre igual e vira acordo.
      const fora = !transferWindowStatus(CAREER.currentRound).open;
      if (fora && acordos.vagasDeAcordo(CAREER) <= 0) return { ok: false, motivo: "limite-acordos", mensagem: acordos.limiteTexto() };
      const p = leagueSquadFor(String(clubId)).find((x) => x.id === playerId);
      if (!p) return { ok: false, motivo: "indisponivel", mensagem: "Esse jogador não está mais disponível." };
      const jaTem = pendingOfferOutFor(playerId);
      if (fora && jaTem && jaTem.status !== "recusada") return { ok: false, motivo: "ja-proposta", mensagem: "Você já tem uma negociação por esse jogador." };
      const pct = Number(percentual);
      const v6 = economia.economiaV6(CAREER);
      // MERCADO-001 (v6): desenvolvimento (20%–50%, jovem que vai jogar) e fora dos planos (50%–100%).
      // EMPRESTIMO-003 (E1): 0% — o clube de origem paga todo o salário.
      if (!(v6 ? economia.EMPRESTIMO_V6.percentuais : [0, 50, 75, 100]).includes(pct)) return { ok: false, motivo: "opcao-invalida" };
      const opts = ponteOpcoesEmprestimo(duracao, clausula, valorClausula);
      if (!opts) return { ok: false, motivo: "opcao-invalida" };
      const zero = pct === 0;
      // E5: no máximo 3 emprestados a 0% no seu elenco (com os acordos).
      if (zero && parceiros.emprestadosAZero(CAREER) >= parceiros.PARCEIROS_CFG.zeroMax) return { ok: false, motivo: "limite-zero", mensagem: parceiros.limiteZeroTexto() };
      if (v6 && pct < economia.EMPRESTIMO_V6.desenvolvimentoMax && !zero) {
        const papelAqui = mercado.papelNoElenco(p, CAREER.squad);
        if ((p.age || 30) > economia.EMPRESTIMO_V6.desenvolvimentoIdade) return { ok: false, motivo: "recusa", mensagem: `Empréstimo de desenvolvimento (menos de 50% do salário) é para jovem de até ${economia.EMPRESTIMO_V6.desenvolvimentoIdade} anos.` };
        if (papelAqui === "reserva") return { ok: false, motivo: "recusa", mensagem: "No empréstimo de desenvolvimento o clube de origem quer minutos: ele seria reserva no seu time." };
      }
      // E2: a 0%, a regra do 0% (parceiro aceita; fora disso, jovem reserva lá que seria titular aqui).
      const av = zero ? parceiros.avaliarEmprestimoZero(CAREER, String(clubId), p, duracao) : negociacao.avaliarPedidoDeEmprestimo(clubId, p, duracao, pct);
      if (av.decisao === "recusa") return { ok: false, motivo: "recusa", mensagem: `${av.lado === "jogador" ? abbreviateName(p.name) : teamById(clubId).name} recusou: ${av.motivo}` };
      if (av.decisao === "contra") return { ok: false, motivo: "contra", pctPedido: av.pctPedido, mensagem: av.motivo };
      const loanWage = Math.round((p.wage * (pct / 100)) / 100) * 100;
      if (!economia.economiaV7(CAREER) && wageBillOf(CAREER.squad) + acordos.folhaDosAcordos(CAREER) + loanWage > CAREER.finances.wageCap) return { ok: false, motivo: "teto", mensagem: `Pegar esse jogador emprestado estouraria o teto salarial (${fmtBRL(CAREER.finances.wageCap)}).` };
      if (v6) {
        // Taxa, a parte do salário e a obrigação de compra (com o salário cheio
        // depois dela) pela mesma avaliação de caixa, folha e projeção.
        const taxa = parceiros.taxaDoEmprestimo(CAREER, clubId, p, pct);
        const comp = opts.buyOption && opts.buyOption.mandatory ? [{ mes: mesesAteORetorno(CAREER, opts.returnRound), valor: opts.buyOption.value, salarioExtra: Math.max(0, p.wage - loanWage) }] : [];
        const e = estadoFinanceiroDoTecnico(CAREER);
        const cap = economia.avaliarOperacao(e, { taxa, salario: loanWage, compromissos: comp });
        if (!cap.ok) return { ok: false, motivo: cap.motivo, mensagem: `Empréstimo bloqueado: ${cap.motivo === "fluxo" ? "o caixa ficaria negativo com a compra obrigatória" : cap.motivo === "folha" ? "o salário passa do espaço na folha" : cap.motivo === "caixa" ? "a taxa passa do caixa livre" : cap.motivo === "reserva" ? "o caixa está abaixo da reserva de 1 mês de despesas (a 0% de salário e sem taxa, passa)" : "a taxa passa do orçamento de transferências"} (faltam ${fmtBRL(cap.faltam)}).${cap.motivo === "folha" || cap.motivo === "orcamento" ? " Peça verba à diretoria em Finanças ou ofereça uma parte menor do salário." : ""}`, faltam: cap.faltam };
      }
      if (CAREER.squad.length + acordos.acordos(CAREER).length >= MAX_PRINCIPAL + 20) return { ok: false, motivo: "elenco-grande", mensagem: "Elenco já está muito grande — dispense ou negocie alguém antes." };
      if (fora) {
        if (jaTem) CAREER.pendingOffersOut = CAREER.pendingOffersOut.filter((x) => x !== jaTem);
        const o = acordos.acordoDeEmprestimo(CAREER, String(clubId), teamById(clubId).name, p, { duracao, percentual: pct, buyOption: opts.buyOption, salario: loanWage, taxa: v6 ? parceiros.taxaDoEmprestimo(CAREER, clubId, p, pct) : 0 });
        return { ok: true, acordo: true, chegaEm: o.chegaEm, salario: loanWage, ...(v6 ? { taxa: parceiros.taxaDoEmprestimo(CAREER, clubId, p, pct), modalidade: economia.modalidadeDoEmprestimo(p, pct) } : {}) };
      }
      const ok = await finalizeLoanIn(String(clubId), playerId, { ...opts, wagePct: pct, avaliado: true });
      if (!ok) return { ok: false, motivo: "recusa", mensagem: "O empréstimo não foi feito." };
      return { ok: true, salario: loanWage, ...(v6 ? { taxa: parceiros.taxaDoEmprestimo(CAREER, clubId, p, pct), modalidade: economia.modalidadeDoEmprestimo(p, pct) } : {}) };
}

// SEMANA-001 (R07): a preparação do próximo jogo da liga — adversário
// (formação provável pela postura do técnico dele, ponto forte, desfalques,
// últimos 5), regras do jogo e a sugestão da comissão (um desenho de fase).
// Só leitura (a postura da CPU é a mesma que o jogo vai usar).
export function prepararJogo() {
  const CAREER = carreiraAtual();
  const jogo = comissaoProximoJogo();
  if (!jogo) return null;
  const opp = teamById(jogo.adversarioId), me = teamById(CAREER.clubId);
  if (!opp || !me) return null;
  const postura = posturaDaCpu(jogo.adversarioId, CAREER.clubId, !jogo.casa);
  const f = (t) => estado.forcaDeJogo(t);
  const fo = f(opp), fm = f(me);
  const liga = ligaAtual().map(f).filter((x) => x.atk && x.def);
  const mAtk = liga.reduce((t, x) => t + x.atk, 0) / Math.max(1, liga.length), mDef = liga.reduce((t, x) => t + x.def, 0) / Math.max(1, liga.length);
  const atkRel = fo.atk / mAtk, defRel = mDef / fo.def; // > 1 = melhor que a média
  const sq = leagueSquadFor(String(jogo.adversarioId)).slice().sort((a, b) => b.overall - a.overall);
  const top = sq.slice(0, 11);
  const fora = top.filter((p) => p.status && p.status !== "ok");
  const destaque = sq.find((p) => !p.status || p.status === "ok");
  const res = [];
  for (let r = CAREER.currentRound - 1; r >= 1 && res.length < 5; r--) {
    const m = ((CAREER.resultsByRound || {})[r] || []).find((x) => String(x.home) === String(jogo.adversarioId) || String(x.away) === String(jogo.adversarioId));
    if (!m) continue;
    const casa = String(m.home) === String(jogo.adversarioId);
    const gp = casa ? m.gh : m.ga, gc = casa ? m.ga : m.gh;
    res.push(gp > gc ? "V" : gp < gc ? "D" : "E");
  }
  const razao = (fm.atk / Math.max(0.01, fm.def)) / Math.max(0.01, fo.atk / Math.max(0.01, fo.def));
  const bloq = escalacao.bloqueioInicio(CAREER.lineup, CAREER.squad, CAREER.currentRound);
  const sugestao = taticafases.sugestaoDaComissao({ postura, razao, adversario: `O ${opp.name}` });
  const fases = CAREER.taticaFases || {};
  return {
    adversario: {
      id: String(jogo.adversarioId), nome: opp.name, casa: jogo.casa, rodada: jogo.rodada,
      formacao: postura ? postura.formation : null, postura: postura ? postura.nome : null,
      pontoForte: atkRel >= defRel ? "Ataque" : "Defesa", pontoFraco: atkRel >= defRel ? "Defesa" : "Ataque",
      desfalques: fora.length, desfalquesNomes: fora.slice(0, 3).map((p) => abbreviateName(p.name)),
      destaque: destaque ? { nome: abbreviateName(destaque.name), overall: destaque.overall } : null,
      ultimos: res,
    },
    regras: { banco: escalacao.RESERVAS, substituicoes: MAX_SUBS_PER_MATCH, pendencias: bloq && bloq.pendencias ? bloq.pendencias.length : 0 },
    sugestao: { ...sugestao, aplicada: Object.entries(sugestao.fases).every(([k, v]) => fases[k] === v) },
    fases,
  };
}

// Comandos de gestão da ponte (mesmo texto de window.BRDATA_PONTE).
export const comandosGestao = {
    async renovar(id, salario, anos) {
      const CAREER = carreiraAtual();
      const p = CAREER && CAREER.squad.find((x) => x.id === id);
      if (!p) return { ok: false, motivo: "jogador-invalido" };
      if (!isContractExpiring(p)) return { ok: false, motivo: "fora-do-prazo" };
      const newWage = Math.max(0, Math.round(Number(salario) || 0));
      const duration = Math.round(Number(anos));
      if (!(duration >= 1 && duration <= 5)) return { ok: false, motivo: "duracao-invalida" };
      const v = renewalVerdict(p, newWage, duration);
      if (v && v.motivo === "teto") return { ok: false, motivo: "teto", mensagem: v.texto };
      if (v) {
        firePressConference("19", CAREER.currentRound, false);
        return { ok: true, aceita: false, motivo: v.texto, salario: newWage, anos: duration, coletiva: !!coletivaPendente() };
      }
      aplicarRenovacao(p, newWage, duration);
      const r = await ambiente.gravar();
      return r.ok ? { ok: true, aceita: true, salario: p.wage, anos: duration, ate: p.contractUntil } : r;
    },
    // CAMPO-001 (adendo): o treinador escolhe o número da camisa de um atleta
    // do elenco. Número ocupado: os dois trocam. Fora da partida em andamento
    // (a camisa não muda com a bola rolando).
    async definirCamisa(id, numero) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const lm = partidaAtual();
      if (lm && !lm.finished) return { ok: false, motivo: "partida-em-andamento" };
      garantirCamisas(CAREER);
      const r = trocarCamisa(CAREER.squad, id, numero);
      if (!r.ok) return r;
      if (r.trocadoCom && r.trocadoCom.camisa == null) garantirCamisas(CAREER);
      const outro = r.trocadoCom && CAREER.squad.find((x) => String(x.id) === String(r.trocadoCom.id));
      const g = await ambiente.gravar();
      return g.ok ? { ok: true, camisa: r.camisa, trocadoCom: outro ? { id: outro.id, nome: outro.name, camisa: outro.camisa } : null } : g;
    },
    coletivaAtual() {
      const e = coletivaPendente() && coletivaPendente().entry;
      return e ? { ok: true, pergunta: e.pergunta, respostas: e.respostas.map((r) => ({ letra: r.letra, texto: r.texto })) } : { ok: false, motivo: "sem-coletiva" };
    },
    async conversar(id, opcao) {
      const CAREER = carreiraAtual();
      const p = CAREER && CAREER.squad.find((x) => x.id === id);
      if (!p) return { ok: false, motivo: "jogador-invalido" };
      if (!canTalkTo(p)) return { ok: false, motivo: "sem-conversa" };
      if (!["apoiar", "prometer", "cobrar", "liberar"].includes(opcao)) return { ok: false, motivo: "opcao-invalida" };
      if (opcao === "liberar" && !podeLiberar(p)) return { ok: false, motivo: "sem-liberar" };
      const fx = applyTalkEffect(p, opcao);
      // SEMANA-001 (R09): a promessa de mais chances ganha prazo (3 de 5 jogos).
      if (opcao === "prometer") promessas.prometerMinutos(p, { rodada: CAREER.currentRound, temporada: CAREER.seasonYear });
      const r = await ambiente.gravar();
      return r.ok ? { ok: true, efeito: fx.applied, texto: fx.resultText, moral: p.morale } : r;
    },
    mercado() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const w = transferWindowStatus(CAREER.currentRound);
      const texto = w.open
        ? (w.closesLabel ? `Janela aberta ${w.closesLabel}` : w.closesAtRound ? `Janela aberta até a rodada ${w.closesAtRound}` : "Janela aberta")
        : (w.opensLabel ? `Janela fechada · ${w.opensLabel}` : w.opensAtRound ? `Janela fechada · reabre na rodada ${w.opensAtRound}` : "Janela fechada · próxima temporada");
      // FASE1-MER: "Pedir empréstimo" fica indisponível quando o clube de
      // origem recusaria mesmo pagando 100% do salário (avaliação nova).
      // ECON-002 (v7): com o motivo de verdade (ex.: "precisa de minutos"), para a tela explicar.
      const recusaEmprestimo = [], motivoRecusaEmprestimo = {};
      Object.entries(CAREER.leagueSquads || {}).forEach(([cid, sq]) => sq.forEach((p) => {
        const r = negociacao.avaliarPedidoDeEmprestimo(cid, p, "temporada", 100);
        if (r.decisao === "recusa") { recusaEmprestimo.push(String(p.id)); if (r.motivo) motivoRecusaEmprestimo[String(p.id)] = r.motivo; }
      }));
      CAREER.squad.forEach((p) => { if (isLoanOutRefused(p)) recusaEmprestimo.push(String(p.id)); });
      // EMPRESTIMO-DISPONIVEL: quem cada clube da CPU põe para empréstimo.
      const disponiveisEmprestimo = [];
      // ECON-002 (v7): só quem o clube libera PARA VOCÊ — ele seria titular ou
      // rotação no seu time (o clube só empresta para ele jogar).
      const v7 = economia.economiaV7(CAREER);
      const principalAqui = CAREER.squad.filter((x) => x.origin !== "base");
      Object.values(CAREER.leagueSquads || {}).forEach((sq) => sq.forEach((p) => {
        if (!mercado.precisaDeMinutos(p, sq)) return;
        if (v7 && mercado.papelNoElenco(p, [...principalAqui, p]) === "reserva") return;
        disponiveisEmprestimo.push(String(p.id));
      }));
      // VENDA-DISPONIVEL: quem cada clube da CPU põe à venda, com os motivos
      // e a chance de vir (papel que ele teria no seu time; divisão do seu
      // clube igual ou acima da dele). A v2 ordena por chance e overall.
      const RANK = { titular: 2, rotacao: 1, reserva: 0 };
      const meuElenco = CAREER.squad.filter((p) => p.origin === "principal" || p.origin === "loan");
      const minhaDivisao = negociacao.divisaoDoClube(CAREER.clubId);
      const aVenda = [];
      Object.entries(CAREER.leagueSquads || {}).forEach(([cid, sq]) => {
        if (String(cid) === String(CAREER.clubId)) return;
        sq.forEach((p) => {
          const motivos = negociacao.motivosAVendaNoClube(p, cid);
          if (!motivos.length) return;
          const papel = mercado.papelNoElenco(p, meuElenco);
          aVenda.push({ id: String(p.id), clubeId: String(cid), motivos, motivo: motivos.map((m) => mercado.MOTIVO_A_VENDA[m]).join(" · "),
            papelNoSeuTime: papel, chance: RANK[papel] * 2 + (minhaDivisao <= negociacao.divisaoDoClube(cid) ? 1 : 0),
            valorMinimo: Math.round((p.value || 0) * mercado.A_VENDA.pctMinimo / 1000) * 1000 });
        });
      });
      return {
        // JANELA-001: quando os acordos chegam e quantos ainda cabem (J7).
        ok: true, janela: { aberta: !!w.open, texto, chegaEm: w.open ? null : acordos.quandoChega(CAREER), vagasAcordo: acordos.vagasDeAcordo(CAREER) }, multi: CAREER.marketScope === "multi", aVenda,
        clubes: marketTeamsPool().filter((t) => clubeNoMercado(CAREER, t.id)).map((t) => ({ id: String(t.id), nome: t.name, sigla: t.short || null, divisao: ligaDoClubeNoMercado(CAREER, t) })),
        desconto: CAREER.nextSigningDiscountPct || 0, parcelas: [1, 2, 3, 4], esperaRodadas: OFFER_WAIT_ROUNDS,
        recusaEmprestimo, motivoRecusaEmprestimo, disponiveisEmprestimo,
        // PARIDADE-CPU · E3, PR3: agentes livres (sem taxa, só o salário).
        agentesLivres: (CAREER.agentesLivres || []).map((p) => ({
          id: String(p.id), nome: p.name, grupo: p.group, idade: p.age, overall: p.overall, potencial: p.potential == null ? null : p.potential,
          salario: salarioDoAgenteLivre(p), ultimoClube: p.ultimoClube ? (teamById(p.ultimoClube) || {}).name || null : null,
          lesionado: p.status === "contundido",
        })).sort((a, b) => b.overall - a.overall),
      };
    },
    async contratarAgenteLivre(id) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const r = contratarAgenteLivre(String(id));
      if (!r.ok) return { ok: false, motivo: r.motivo, mensagem: r.texto };
      const g = await ambiente.gravar();
      return g.ok ? { ok: true, salario: r.salario } : g;
    },
    // FASE1-MER: a proposta leva salário, papel prometido e duração
    // (termos = { salario, papel, anos }); sem termos, os do jogador hoje.
    // opId: a mesma operação repetida não cria outra proposta (MER-07).
    async fazerProposta(clubId, playerId, valor, parcelas, termos, opId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (!clubeNoMercado(CAREER, clubId)) return { ...FORA_DO_MERCADO };
      return negociacao.comOperacao(opId, () => {
        // JANELA-001 (J2/J7): fora da janela a proposta corre igual (fechada, vira acordo).
        const fora = !transferWindowStatus(CAREER.currentRound).open;
        const anterior = pendingOfferOutFor(playerId);
        if (anterior && anterior.status !== "recusada") return { ok: false, motivo: "ja-proposta", mensagem: "Você já tem uma proposta por esse jogador." };
        if (![1, 2, 3, 4].includes(Number(parcelas))) return { ok: false, motivo: "parcelas-invalidas" };
        const p = leagueSquadFor(String(clubId)).find((x) => x.id === playerId);
        if (!p) return { ok: false, motivo: "indisponivel", mensagem: "Esse jogador não está mais disponível." };
        const t = negociacao.termosDaProposta(termos || {}, p);
        if (termos && (!negociacao.PAPEIS.includes(termos.papel) || !negociacao.ANOS.includes(Number(termos.anos)) || !(Number(termos.salario) > 0))) return { ok: false, motivo: "opcao-invalida" };
        if (fora && acordos.vagasDeAcordo(CAREER) <= 0) return { ok: false, motivo: "limite-acordos", mensagem: acordos.limiteTexto() };
        if (wageBillOf(CAREER.squad) + acordos.folhaDosAcordos(CAREER) + t.salario > CAREER.finances.wageCap) return { ok: false, motivo: "teto", mensagem: `Esse salário estouraria o teto salarial (${fmtBRL(CAREER.finances.wageCap)}).` };
        if (CAREER.squad.length + acordos.acordos(CAREER).length >= MAX_PRINCIPAL + 20) return { ok: false, motivo: "elenco-grande", mensagem: "Elenco já está muito grande — dispense ou venda alguém antes." };
        // ECON-001b: a capacidade de compra (economia v2), com o motivo.
        // v5: a oferta parcelada por mês (termos.entrada, termos.meses).
        const mensal = termos && Number(termos.meses) > 0 ? { entrada: Math.max(0, Math.round(Number(termos.entrada) || 0)), meses: Math.min(24, Math.round(Number(termos.meses))) } : null;
        // LACUNAS-001 (G7a): um atleta seu como parte do pagamento.
        let troca = null;
        if (termos && termos.troca != null) {
          const meu = CAREER.squad.find((x) => String(x.id) === String(termos.troca));
          const motivo = mercado.motivoSemTroca(CAREER, meu);
          if (motivo) return { ok: false, motivo: "troca-invalida", mensagem: motivo };
          troca = { playerId: meu.id, nome: meu.name, credito: mercado.creditoDaTroca(meu, valor) };
        }
        const cap = capacidadeDoTecnico(Math.max(1000, Math.round(Number(valor) || 0)) - (troca ? troca.credito : 0), Number(parcelas), t.salario, mensal);
        if (cap && !cap.ok) return { ok: false, motivo: cap.motivo === "folha" ? "teto" : cap.motivo, mensagem: cap.mensagem, limites: cap.limites };
        // SEMANA-001 (R04): bônus por jogos (até metade do valor; 5 a 30 jogos), validado antes de enviar.
        const bonus = termos && termos.bonus && Number(termos.bonus.valor) > 0
          ? { valor: Math.round(Number(termos.bonus.valor) / 1000) * 1000, jogos: Math.round(Number(termos.bonus.jogos)) } : null;
        if (bonus && (bonus.valor > Math.round(Number(valor) || 0) / 2 || !(bonus.jogos >= 5 && bonus.jogos <= 30))) return { ok: false, motivo: "bonus-invalido", mensagem: "Bônus de até metade do valor, por 5 a 30 jogos." };
        const r = submitOfferOut(String(clubId), playerId, valor, parcelas);
        if (!r.ok) return { ok: false, motivo: r.motivo, mensagem: r.texto };
        // Uma nova proposta substitui a recusada pelo mesmo jogador.
        if (anterior) CAREER.pendingOffersOut = CAREER.pendingOffersOut.filter((x) => x !== anterior);
        Object.assign(r.offer, t);
        if (mensal) Object.assign(r.offer, mensal);
        if (fora) r.offer.foraDaJanela = true;
        // v6: percentual de revenda (10%–20%) em troca de uma taxa fixa menor.
        if (economia.economiaV6(CAREER) && termos && Number(termos.revendaPct) >= economia.REVENDA.faixa[0] && Number(termos.revendaPct) <= economia.REVENDA.faixa[1]) r.offer.revendaPct = Math.round(Number(termos.revendaPct));
        if (bonus) r.offer.bonusJogos = bonus;
        if (termos && termos.sigilosa) r.offer.sigilosa = true;
        if (troca) r.offer.troca = troca;
        return { ok: true, id: r.offer.id, valor: r.value, ...(troca ? { troca } : {}), ...(fora ? { foraDaJanela: true, chegaEm: acordos.quandoChega(CAREER) } : {}) };
      });
    },
    // Antes de enviar (MER-03): custo inicial, salário, caixa e folha antes
    // e depois, teto e o salário que o atleta aceitaria em cada papel.
    // termos (v5, opcional): { entrada, meses } da oferta parcelada por mês.
    previaProposta(clubId, playerId, valor, parcelas, salario, termos) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (!clubeNoMercado(CAREER, clubId)) return { ...FORA_DO_MERCADO };
      const p = leagueSquadFor(String(clubId)).find((x) => x.id === playerId);
      if (!p) return { ok: false, motivo: "indisponivel", mensagem: "Esse jogador não está mais disponível." };
      const v = Math.max(1000, Math.round(Number(valor) || p.value));
      const n = [1, 2, 3, 4].includes(Number(parcelas)) ? Number(parcelas) : 1;
      const porParcela = Math.round(v / n / 1000) * 1000;
      const primeira = n === 1 ? v : porParcela;
      const sal = Math.max(1, Math.round(Number(salario) || p.wage));
      const ctx = negociacao.contextoDoAtleta(p, clubId);
      const sugerido = Object.fromEntries(negociacao.PAPEIS.map((papel) => [papel, mercado.salarioSugerido(p, papel, ctx)]));
      return { ok: true, valor: v, parcelas: n, porParcela, primeira, salarioAtual: p.wage, salario: sal, papelAtual: ctx.papelAtual, sugerido,
        caixaAntes: CAREER.finances.cash, caixaDepois: CAREER.finances.cash - primeira,
        folhaAntes: wageBillOf(CAREER.squad), folhaDepois: wageBillOf(CAREER.squad) + sal, teto: CAREER.finances.wageCap,
        capacidade: capacidadeDoTecnico(v, n, sal, termos && Number(termos.meses) > 0 ? { entrada: Math.max(0, Math.round(Number(termos.entrada) || 0)), meses: Math.min(24, Math.round(Number(termos.meses))) } : null) };
    },
    async aumentarProposta(offerId, valor) {
      const CAREER = carreiraAtual();
      const o = CAREER && (CAREER.pendingOffersOut || []).find((x) => x.id === offerId);
      if (!o) return { ok: false, motivo: "proposta-invalida" };
      if (o.status === "acordada") return { ok: false, motivo: "acordo", mensagem: "Acordo fechado não muda: o jogador chega quando a janela abrir." };
      const v = Math.round(Number(valor) || 0);
      if (v <= o.offerValue) return { ok: false, motivo: "valor-baixo", mensagem: `A nova proposta precisa ser maior que ${fmtBRL(o.offerValue)}.` };
      increaseOffer(offerId, v);
      return ambiente.gravar();
    },
    async retirarProposta(offerId) {
      const CAREER = carreiraAtual();
      if (!CAREER || !(CAREER.pendingOffersOut || []).some((x) => x.id === offerId)) return { ok: false, motivo: "proposta-invalida" };
      if (CAREER.pendingOffersOut.some((x) => x.id === offerId && x.status === "acordada")) return { ok: false, motivo: "acordo", mensagem: "Acordo fechado não pode ser desfeito." };
      withdrawOffer(offerId);
      return ambiente.gravar();
    },
    previaCompra(offerId) {
      const CAREER = carreiraAtual();
      const o = CAREER && (CAREER.pendingOffersOut || []).find((x) => x.id === offerId);
      if (!o || o.counterValue == null) return { ok: false, motivo: "proposta-invalida" };
      const p = leagueSquadFor(o.clubId).find((x) => String(x.id) === String(o.playerId));
      if (!p) return { ok: false, motivo: "indisponivel", mensagem: `${abbreviateName(o.playerName)} não está mais disponível.` };
      const valor = o.counterValue;
      const perInstallment = Math.round(valor / o.installments / 1000) * 1000;
      const primeira = o.installments === 1 ? valor : perInstallment;
      return { ok: true, valor, parcelas: o.installments, porParcela: perInstallment, primeira, caixaAntes: CAREER.finances.cash, caixaDepois: CAREER.finances.cash - primeira,
        folhaAntes: wageBillOf(CAREER.squad), folhaDepois: wageBillOf(CAREER.squad) + (o.salario || p.wage), teto: CAREER.finances.wageCap };
    },
    // FASE1-MER: o clube aceita o valor e o atleta decide; se ele pedir mais
    // salário ou recusar, a proposta fica na lista com o motivo.
    async aceitarContraproposta(offerId, opId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return negociacao.comOperacao(opId, () => {
        const o = (CAREER.pendingOffersOut || []).find((x) => x.id === offerId);
        if (!o || o.counterValue == null) return { ok: false, motivo: "proposta-invalida" };
        const r = negociacao.aceitarContraDoClube(offerId);
        return { ok: true, comprado: !!r.comprado, acordo: !!r.acordo, mensagem: r.comprado ? null : r.texto, atleta: r.atleta || null, coletiva: !!(r.comprado && coletivaPendente()) };
      });
    },
    async aceitarSalarioPedido(offerId, opId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return negociacao.comOperacao(opId, () => {
        const o = (CAREER.pendingOffersOut || []).find((x) => x.id === offerId);
        if (!o || o.status !== "pede-salario") return { ok: false, motivo: "proposta-invalida" };
        if (wageBillOf(CAREER.squad) + acordos.folhaDosAcordos(CAREER) + o.salarioPedido > CAREER.finances.wageCap) return { ok: false, motivo: "teto", mensagem: `Esse salário estouraria o teto salarial (${fmtBRL(CAREER.finances.wageCap)}).` };
        const r = negociacao.aceitarSalarioPedido(offerId);
        return { ok: true, comprado: !!r.comprado, acordo: !!r.acordo, mensagem: r.comprado ? null : r.texto, coletiva: !!(r.comprado && coletivaPendente()) };
      });
    },
    // Tira da lista uma proposta recusada (ou pedido que o técnico não quer).
    async dispensarProposta(offerId) {
      const CAREER = carreiraAtual();
      const o = CAREER && (CAREER.pendingOffersOut || []).find((x) => x.id === offerId);
      if (!o || !["recusada", "pede-salario"].includes(o.status)) return { ok: false, motivo: "proposta-invalida" };
      CAREER.pendingOffersOut = CAREER.pendingOffersOut.filter((x) => x.id !== offerId);
      return ambiente.gravar();
    },
    async anunciar(playerId, valor) {
      const CAREER = carreiraAtual();
      const p = CAREER && CAREER.squad.find((x) => x.id === playerId);
      if (!p) return { ok: false, motivo: "jogador-invalido" };
      if (listingFor(playerId)) return { ok: false, motivo: "ja-anunciado", mensagem: "Esse jogador já está à venda." };
      if (p.origin !== "principal") return { ok: false, motivo: "nao-principal", mensagem: "Só jogadores do elenco principal podem ser anunciados." };
      if (CAREER.squad.filter((x) => x.origin === "principal").length <= 14) return { ok: false, motivo: "minimo", mensagem: "O elenco principal não pode ficar com menos de 14 jogadores." };
      // VENDA-DISPONIVEL: contratado nesta janela só é anunciado a partir da próxima.
      if (!revendaLiberadaDe(p)) return { ok: false, motivo: "recem-contratado", mensagem: "Ele chegou nesta janela: só pode ser anunciado a partir da próxima janela de transferências." };
      const l = createListing(p, valor);
      const g = await ambiente.gravar();
      return g.ok ? { ok: true, id: l.id, valor: l.askingValue } : g;
    },
    async retirarAnuncio(listingId) {
      const CAREER = carreiraAtual();
      if (!CAREER || !(CAREER.pendingListings || []).some((l) => l.id === listingId)) return { ok: false, motivo: "anuncio-invalido" };
      cancelListing(listingId);
      return ambiente.gravar();
    },
    previaVenda(listingId, offerId) {
      const CAREER = carreiraAtual();
      const l = CAREER && (CAREER.pendingListings || []).find((x) => x.id === listingId);
      const o = l && l.offers.find((x) => x.id === offerId);
      if (!o) return { ok: false, motivo: "proposta-invalida" };
      const p = CAREER.squad.find((x) => x.id === l.playerId);
      const perInstallment = Math.round(o.value / o.installments / 1000) * 1000;
      const primeira = o.installments === 1 ? o.value : perInstallment;
      return { ok: true, valor: o.value, parcelas: o.installments, porParcela: perInstallment, primeira, caixaAntes: CAREER.finances.cash, caixaDepois: CAREER.finances.cash + primeira,
        folhaAntes: wageBillOf(CAREER.squad), folhaDepois: wageBillOf(CAREER.squad) - (p ? p.wage || 0 : 0) };
    },
    async aceitarOfertaVenda(listingId, offerId, opId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return negociacao.comOperacao(opId, () => {
        const r = acceptListingOffer(listingId, offerId);
        if (!r || (!r.ok && /não encontrad/.test(r.texto))) return { ok: false, motivo: "proposta-invalida" };
        return { ok: true, vendido: !!r.ok, mensagem: r.ok ? null : r.texto, coletiva: !!(r.ok && coletivaPendente()) };
      });
    },
    async recusarOfertaVenda(listingId, offerId) {
      const CAREER = carreiraAtual();
      const l = CAREER && (CAREER.pendingListings || []).find((x) => x.id === listingId);
      if (!l) return { ok: false, motivo: "anuncio-invalido" };
      const ids = offerId ? [offerId] : l.offers.map((o) => o.id);
      if (!ids.length || ids.some((id) => !l.offers.some((o) => o.id === id))) return { ok: false, motivo: "proposta-invalida" };
      ids.forEach((id) => rejectListingOffer(listingId, id));
      return ambiente.gravar();
    },
    prepararEmprestimo(playerId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (!transferWindowStatus(CAREER.currentRound).open) return { ok: false, motivo: "janela-fechada", mensagem: "Janela de contratações encerrada — não dá pra negociar empréstimo agora." };
      const p = CAREER.squad.find((x) => x.id === playerId);
      if (!p) return { ok: false, motivo: "jogador-invalido" };
      if (p.origin !== "principal") return { ok: false, motivo: "nao-principal", mensagem: "Só dá pra emprestar jogador do elenco principal." };
      if (CAREER.squad.filter((x) => x.origin === "principal").length <= 14) return { ok: false, motivo: "minimo", mensagem: "O elenco principal não pode ficar com menos de 14 jogadores." };
      if (isLoanOutRefused(p)) return { ok: false, motivo: "recusa", mensagem: `${abbreviateName(p.name)} não aceita ser emprestado — quer continuar brigando por espaço no elenco principal.` };
      // FASE1-MER: o interessado sai de um sorteio com chave (o mesmo
      // jogador na mesma semana dá o mesmo clube), e o jogador avalia o
      // papel que teria lá.
      const buyer = negociacao.comSorteio(`emprestimo:${p.id}:${calendarTurnKey()}`, () => findInterestedBuyer(CAREER.clubId, p));
      if (!buyer) { ponte.emprestimo = null; return { ok: false, motivo: "sem-interessado", mensagem: `Nenhum time demonstrou interesse em pegar ${abbreviateName(p.name)} emprestado agora.` }; }
      const aceita = negociacao.jogadorAceitaIrEmprestado(p, buyer.id);
      if (!aceita.ok) { ponte.emprestimo = null; return { ok: false, motivo: "recusa", mensagem: aceita.motivo }; }
      ponte.emprestimo = { playerId, buyer };
      const taxa = (meia) => Math.round((p.value * 0.10 * (meia ? 0.5 : 1)) / 1000) * 1000;
      return { ok: true, clube: { id: String(buyer.id), nome: buyer.name }, taxaTemporada: taxa(false), taxaMeia: taxa(true), valorMercado: p.value };
    },
    async emprestar(playerId, duracao, clausula, valorClausula, opId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return negociacao.comOperacao(opId, async () => {
        if (!ponte.emprestimo || ponte.emprestimo.playerId !== playerId) return { ok: false, motivo: "sem-emprestimo" };
        if (!transferWindowStatus(CAREER.currentRound).open) return { ok: false, motivo: "janela-fechada", mensagem: "Janela de contratações encerrada — não dá pra negociar empréstimo agora." };
        const opts = ponteOpcoesEmprestimo(duracao, clausula, valorClausula);
        if (!opts) return { ok: false, motivo: "opcao-invalida" };
        const ok = await finalizeLoanOut(playerId, { ...opts, buyer: ponte.emprestimo.buyer });
        ponte.emprestimo = null;
        if (!ok) return { ok: false, motivo: "recusa", mensagem: "O empréstimo não foi feito." };
        return { ok: true };
      });
    },
    // FASE1-MER: o clube de origem e o jogador avaliam (MER-05): aceita,
    // contrapõe com um percentual de salário maior ("contra", pctPedido)
    // ou recusa com o motivo. opId: sem duplicar (MER-07).
    async pegarEmprestado(clubId, playerId, duracao, percentual, clausula, valorClausula, opId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (!clubeNoMercado(CAREER, clubId)) return { ...FORA_DO_MERCADO };
      return negociacao.comOperacao(opId, () => pegarEmprestadoAgora(clubId, playerId, duracao, percentual, clausula, valorClausula));
    },
    // EMPRESTIMO-DISPONIVEL (15/11): seu jogador disponível para empréstimo
    // e as propostas que ele recebe na janela.
    async disponivelEmprestimo(playerId, ligado) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const r = setLoanListed(playerId, !!ligado);
      if (!r.ok) return r;
      const g = await ambiente.gravar();
      return g.ok ? r : g;
    },
    async aceitarPropostaEmprestimo(offerId, opId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return negociacao.comOperacao(opId, () => acceptLoanOfferIn(offerId));
    },
    async recusarPropostaEmprestimo(offerId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const r = rejectLoanOfferIn(offerId);
      if (!r.ok) return r;
      const g = await ambiente.gravar();
      return g.ok ? r : g;
    },
    async propostaPendente(decisao) {
      const CAREER = carreiraAtual();
      if (!CAREER || !CAREER.pendingOffer) return { ok: false, motivo: "sem-proposta" };
      if (decisao === "aceitar") acceptOffer();
      else if (decisao === "recusar") declineOffer();
      else return { ok: false, motivo: "decisao-invalida" };
      return ambiente.gravar();
    },
    async contratarComissao() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (CAREER.technicalStaff && CAREER.technicalStaff.hired) return { ok: false, motivo: "ja-contratada" };
      hireTechnicalStaff();
      return ambiente.gravar();
    },
    async demitirComissao() {
      const CAREER = carreiraAtual();
      if (!CAREER || !(CAREER.technicalStaff && CAREER.technicalStaff.hired)) return { ok: false, motivo: "sem-comissao" };
      fireTechnicalStaff();
      return ambiente.gravar();
    },
    estadio() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const club = teamById(CAREER.clubId);
      const st = CAREER.stadium || initialStadium();
      // SAF-003 (S3): o estádio novo pago pelo dono (em obra ou pronto).
      const sf = CAREER.saf && CAREER.saf[String(CAREER.clubId)];
      const novo = sf && sf.estadio ? { nome: sf.estadio.nome, lugares: sf.estadio.lugares, pronto: !!sf.estadio.pronto, rodada: sf.estadio.rodada, temporada: sf.estadio.temporada, dono: sf.dono } : null;
      return {
        ok: true, nome: (novo && novo.pronto ? novo.nome : null) || (club && club.venue && club.venue.name) || null, capacidade: stadiumCapacityFor(club), caixa: CAREER.finances.cash, ...(novo ? { estadioNovo: novo } : {}),
        obra: st.pendingUpgrade ? { id: st.pendingUpgrade.id, nome: st.pendingUpgrade.name, rodadasRestantes: st.pendingUpgrade.roundsLeft } : null,
        melhorias: STADIUM_UPGRADES.map((u) => {
          const req = u.requires ? STADIUM_UPGRADES.find((x) => x.id === u.requires) : null;
          const estado = st.completed.includes(u.id) ? "concluida" : st.pendingUpgrade && st.pendingUpgrade.id === u.id ? "em-obra"
            : u.requires && !st.completed.includes(u.requires) ? "bloqueada" : st.pendingUpgrade ? "aguardando" : "disponivel";
          return { id: u.id, nome: u.name, custo: u.cost, rodadas: u.roundsNeeded, lugares: u.capacityGain, requer: req ? req.name : null, estado };
        }),
      };
    },
    // SAF-003 (S4): o centro de treinamento (nível 1; nível 2 = o CT novo do dono).
    ct() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const sf = CAREER.saf && CAREER.saf[String(CAREER.clubId)];
      const g = estado.ganchosMundo.saf;
      const nivel = g && g.nivelDoCt ? g.nivelDoCt(CAREER.clubId) : 1;
      return {
        ok: true, nivel, dono: sf && sf.ct ? sf.dono : null, prontoEm: sf && sf.ct ? sf.ct.desde : null,
        evolucao: nivel >= 2 ? Math.round(treino.CT_EFEITO.evolucao * 100) : 0, lesao: nivel >= 2 ? Math.round(treino.CT_EFEITO.lesao * 100) : 0,
      };
    },
    // PARCEIROS-001 (P4): os clubes parceiros, os candidatos e os benefícios.
    parceiros() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const P = parceiros.PARCEIROS_CFG;
      return {
        ok: true, max: P.maxAvulsas, vagas: Math.max(0, P.maxAvulsas - parceiros.avulsas(CAREER).length), temporadas: P.temporadas,
        temporada: CAREER.seasonYear, reputacao: CAREER.reputation == null ? 50 : Math.round(CAREER.reputation),
        lista: parceiros.parceirosDoMeuClube(CAREER).map((x) => ({ ...x, divisao: parceiros.competicaoDe(CAREER, x.clubId), renova: x.tipo === "avulsa" && x.ate <= CAREER.seasonYear })),
        candidatos: parceiros.candidatosAParceria(CAREER).map((c) => ({ clubId: c.clubId, nome: c.nome, divisao: c.divisao, aceita: c.avaliacao.ok, motivo: c.avaliacao.ok ? null : c.avaliacao.mensagem })),
        zero: { usados: parceiros.emprestadosAZero(CAREER), max: P.zeroMax },
      };
    },
    async firmarParceria(clubId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const antes = CAREER.parceiros ? JSON.parse(JSON.stringify(CAREER.parceiros)) : undefined;
      const r = parceiros.firmar(CAREER, String(clubId));
      if (!r.ok) return r;
      const g = await ambiente.gravar();
      if (!g.ok) { if (antes === undefined) delete CAREER.parceiros; else CAREER.parceiros = antes; return g; }
      return r;
    },
    async encerrarParceria(clubId, ligar = true) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const antes = CAREER.parceiros ? JSON.parse(JSON.stringify(CAREER.parceiros)) : undefined;
      const r = parceiros.encerrar(CAREER, String(clubId), ligar !== false);
      if (!r.ok) return r;
      const g = await ambiente.gravar();
      if (!g.ok) { CAREER.parceiros = antes; return g; }
      return r;
    },
    async renovarParceria(clubId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const antes = CAREER.parceiros ? JSON.parse(JSON.stringify(CAREER.parceiros)) : undefined;
      const r = parceiros.renovar(CAREER, String(clubId));
      if (!r.ok) return r;
      const g = await ambiente.gravar();
      if (!g.ok) { CAREER.parceiros = antes; return g; }
      return r;
    },
    async iniciarObra(id) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const u = STADIUM_UPGRADES.find((x) => x.id === id);
      const st = CAREER.stadium;
      if (!u || !st) return { ok: false, motivo: "obra-invalida" };
      if (st.pendingUpgrade) return { ok: false, motivo: "obra-em-andamento", mensagem: "Já existe uma obra em andamento — espere terminar antes de iniciar outra." };
      if (st.completed.includes(id)) return { ok: false, motivo: "concluida", mensagem: "Essa melhoria já foi concluída." };
      if (u.requires && !st.completed.includes(u.requires)) return { ok: false, motivo: "bloqueada", mensagem: "Essa melhoria depende de outra ainda não concluída." };
      if (CAREER.finances.cash < u.cost) return { ok: false, motivo: "caixa", mensagem: `Caixa insuficiente — a obra custa ${fmtBRL(u.cost)}.` };
      startStadiumUpgrade(id);
      return ambiente.gravar();
    },
    async patrocinios() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      let gerou = false;
      ["master", "material"].forEach((k) => { if (!CAREER.sponsorship[k] && !CAREER.sponsorProposals[k]) { CAREER.sponsorProposals[k] = generateSponsorProposals(k); gerou = true; } });
      if (gerou) { const g = await ambiente.gravar(); if (!g.ok) return g; }
      const tipo = (k) => ({ tipo: k, nome: SPONSOR_KIND_LABEL[k], contrato: CAREER.sponsorship[k] || null, propostas: CAREER.sponsorship[k] ? null : CAREER.sponsorProposals[k] });
      return { ok: true, tipos: [tipo("master"), tipo("material")], totalTemporada: sponsorshipSeasonTotal() };
    },
    async assinarPatrocinio(kind, idx) {
      const CAREER = carreiraAtual();
      if (!CAREER || !["master", "material"].includes(kind)) return { ok: false, motivo: "tipo-invalido" };
      if (CAREER.sponsorship[kind]) return { ok: false, motivo: "com-contrato" };
      if (!(CAREER.sponsorProposals[kind] || [])[idx]) return { ok: false, motivo: "proposta-invalida" };
      signSponsorProposal(kind, idx);
      return ambiente.gravar();
    },
    olheiros() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return {
        ok: true,
        catalogo: SCOUT_MARKET.map((c) => ({ id: c.id, nome: c.name, especialidade: c.specialty, avaliacao: c.evaluation, rede: c.network, salario: c.monthlyCost, regioes: c.regionScope === "any" ? scoutingAvailableRegions() : c.regionScope })),
        regioes: scoutingAvailableRegions().map((r) => ({ id: r, nome: REGION_LABEL[r] })),
        tipos: Object.entries(SCOUT_MISSION_TYPES).map(([id, t]) => ({ id, nome: t.label })),
        duracoes: Object.entries(SCOUT_MISSION_DURATIONS).map(([id, d]) => ({ id, nome: d.label, rodadas: d.rounds, tentativas: d.rolls })),
        permitidas: Object.fromEntries((CAREER.scouts || []).map((sc) => [sc.id, scoutAllowedRegions(sc)])),
        custoMensal: scoutsMonthlyCost(),
      };
    },
    async contratarOlheiro(marketId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (!SCOUT_MARKET.some((c) => c.id === marketId)) return { ok: false, motivo: "olheiro-invalido" };
      if ((CAREER.scouts || []).some((s) => s.marketId === marketId)) return { ok: false, motivo: "ja-contratado", mensagem: "Esse olheiro já faz parte do seu staff." };
      hireScout(marketId);
      return ambiente.gravar();
    },
    async dispensarOlheiro(scoutId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const r = releaseScout(scoutId);
      if (!r.ok) return { ok: false, motivo: r.motivo, mensagem: r.texto };
      return ambiente.gravar();
    },
    async enviarMissao(scoutId, regiao, tipo, posicao, duracao) {
      const CAREER = carreiraAtual();
      const scout = CAREER && (CAREER.scouts || []).find((s) => s.id === scoutId);
      if (!scout) return { ok: false, motivo: "olheiro-invalido" };
      if (scout.mission) return { ok: false, motivo: "em-missao", mensagem: "Esse olheiro já está em missão." };
      if (!SCOUT_MISSION_TYPES[tipo] || !SCOUT_MISSION_DURATIONS[duracao] || (posicao && !SCOUT_GROUP_LABEL[posicao])) return { ok: false, motivo: "opcao-invalida" };
      if (!scoutAllowedRegions(scout).includes(regiao)) return { ok: false, motivo: "regiao-invalida", mensagem: "Esse olheiro não atua nessa região." };
      startScoutMission(scoutId, regiao, { type: tipo, group: posicao || null, duration: duracao });
      return ambiente.gravar();
    },
    async trazerParaBase(prospectId) {
      const CAREER = carreiraAtual();
      if (!CAREER || !(CAREER.scoutMissionProspects || []).some((p) => p.id === prospectId)) return { ok: false, motivo: "prospecto-invalido" };
      recruitProspectToBase(prospectId);
      return ambiente.gravar();
    },
    async indicacao(id, decisao) {
      const CAREER = carreiraAtual();
      const s = CAREER && (CAREER.scoutSuggestions || []).find((x) => x.id === id);
      if (!s) return { ok: false, motivo: "indicacao-invalida" };
      if (!["propor", "recusar"].includes(decisao)) return { ok: false, motivo: "decisao-invalida" };
      CAREER.scoutSuggestions = CAREER.scoutSuggestions.filter((x) => x.id !== id);
      const g = await ambiente.gravar();
      return g.ok ? { ok: true, alvo: decisao === "propor" ? { clubId: String(s.clubId), playerId: s.playerId } : null } : g;
    },
    async pedirOrcamento() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const r = boardRequest();
      if (!r.ok) return { ok: false, motivo: r.motivo, espera: r.wait, mensagem: r.texto };
      const g = await ambiente.gravar();
      return g.ok ? { ok: true, aprovado: r.approved, aumentoTeto: r.raise, aporte: r.cashBoost, motivoTexto: r.reason, posicao: r.pos, ...(r.verbaCompras != null ? { verbaCompras: r.verbaCompras } : {}) } : g;
    },
    orcamento() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const last = CAREER.lastBoardRequestRound;
      const wait = last != null && CAREER.currentRound - last < BOARD_REQUEST_COOLDOWN ? BOARD_REQUEST_COOLDOWN - (CAREER.currentRound - last) : 0;
      return { ok: true, espera: wait, decisao: CAREER.boardDecision || null, teto: CAREER.finances.wageCap, caixa: CAREER.finances.cash, intervalo: BOARD_REQUEST_COOLDOWN, ...(economia.economiaV7(CAREER) ? { v7: true } : {}) };
    },
    // ECON-002 (v7): verba da diretoria. Os recursos livres dos próximos 12
    // meses (o pior caixa projetado com a folha no teto e o orçamento todo
    // gasto, menos a reserva) são autorizados entre compras e folha. O caixa
    // não muda no ato; a parte da folha vira teto mensal (÷ 12) até a virada.
    verbaDaDiretoria() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (!economia.economiaV7(CAREER)) return { ok: false, motivo: "sem-economia-v7" };
      const e = estadoFinanceiroDoTecnico(CAREER);
      const env = economia.envelopes(e);
      const a = CAREER.economia.autorizacao && CAREER.economia.autorizacao.temporada === CAREER.seasonYear ? CAREER.economia.autorizacao : null;
      return { ok: true, livres: economia.recursosLivres(e), caixa: CAREER.finances.cash, reserva: Math.round(env.reserva), teto: e.teto, folha: e.folha,
        espacoFolha: Math.round(env.folha), orcamento: Number.isFinite(env.orcamento) ? Math.round(env.orcamento) : null,
        autorizado: a ? { compras: a.compras || 0, folhaMensal: a.folhaMensal || 0 } : { compras: 0, folhaMensal: 0 },
        partes: economia.POLITICA.partesFolha, horizonte: economia.POLITICA.horizonte,
        previas: economia.POLITICA.partesFolha.map((p) => economia.redistribuicao(e, p)) };
    },
    async redistribuirVerba(pctFolha) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (!economia.economiaV7(CAREER)) return { ok: false, motivo: "sem-economia-v7" };
      const p = Number(pctFolha);
      if (!economia.POLITICA.partesFolha.includes(p)) return { ok: false, motivo: "opcao-invalida" };
      const r = economia.redistribuicao(estadoFinanceiroDoTecnico(CAREER), p);
      if (r.livres <= 0 || (r.compras <= 0 && r.folhaMensal <= 0)) return { ok: false, motivo: "sem-recursos", mensagem: "A diretoria não tem recursos livres para autorizar agora: o caixa projetado dos próximos 12 meses, com a folha no teto e o orçamento todo gasto, não passa da reserva." };
      const a = CAREER.economia.autorizacao && CAREER.economia.autorizacao.temporada === CAREER.seasonYear ? CAREER.economia.autorizacao : { temporada: CAREER.seasonYear, compras: 0, folhaMensal: 0 };
      a.compras = (a.compras || 0) + r.compras; a.folhaMensal = (a.folhaMensal || 0) + r.folhaMensal;
      CAREER.economia.autorizacao = a;
      CAREER.finances.wageCap += r.folhaMensal;
      registro.pushNotification("financas", `A diretoria autorizou ${fmtBRL(r.compras)} para contratações e ${fmtBRL(r.folhaMensal)}/mês a mais na folha até o fim da temporada. O caixa não mudou.`);
      const g = await ambiente.gravar();
      return g.ok ? { ok: true, ...r, teto: CAREER.finances.wageCap, autorizado: { compras: a.compras, folhaMensal: a.folhaMensal } } : g;
    },
    // TETO-CAIXA (15/11): aumentar o teto com o caixa (12×) ou devolver o
    // que foi reservado na temporada (financas.wageCapTrade). Na economia v7
    // não existe mais (cobrava os salários duas vezes): a verba da diretoria
    // (verbaDaDiretoria/redistribuirVerba) faz o papel, sem tirar caixa.
    tetoSalarial() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const f = CAREER.finances;
      const atual = { wageCap: f.wageCap, bill: wageBillOf(CAREER.squad), cash: f.cash, bought: f.wageCapBought || 0 };
      return { ok: true, teto: atual.wageCap, folha: atual.bill, caixa: atual.cash, reservado: atual.bought, caixaMinimo: atual.bill,
        multiplicador: financas.WAGE_CAP_CASH_MULT, passo: financas.WAGE_CAP_STEP, ...financas.wageCapTradeLimits(atual), ...(economia.economiaV7(CAREER) ? { v7: true } : {}) };
    },
    async ajustarTeto(delta) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (economia.economiaV7(CAREER)) return { ok: false, motivo: "use-verba", mensagem: "Agora o teto sobe pela verba da diretoria (Finanças → Verba da diretoria), sem tirar dinheiro do caixa." };
      const f = CAREER.finances;
      const r = financas.wageCapTrade({ wageCap: f.wageCap, bill: wageBillOf(CAREER.squad), cash: f.cash, bought: f.wageCapBought || 0 }, Number(delta));
      if (!r.ok) {
        const mensagem = r.motivo === "caixa" ? `O caixa não cobre: depois da troca ele precisa guardar 1 mês de folha. Dá para aumentar até ${fmtBRL(r.maxUp)} por mês.`
          : r.motivo === "reservado" ? `Só dá para devolver o que você reservou nesta temporada: até ${fmtBRL(r.maxDown)} por mês.`
          : r.motivo === "folha" ? `O teto não pode ficar abaixo da folha atual. Dá para devolver até ${fmtBRL(r.maxDown)} por mês.`
          : "Escolha um valor em passos de R$ 1 mil.";
        return { ok: false, motivo: r.motivo, mensagem, maxUp: r.maxUp, maxDown: r.maxDown };
      }
      f.wageCap = r.wageCap; f.cash = r.cash; f.wageCapBought = r.bought;
      const d = Number(delta);
      pushLedger("salario", d > 0 ? `Reserva para salários (teto +${fmtBRL(d)}/mês)` : `Reserva para salários devolvida (teto −${fmtBRL(-d)}/mês)`, r.movimento, CAREER.currentRound);
      const g = await ambiente.gravar();
      return g.ok ? { ok: true, teto: r.wageCap, caixa: r.cash, reservado: r.bought, movimento: r.movimento } : g;
    },
    // FAVORITOS-001 (06/12): liga/desliga o favorito (motor/favoritos.js).
    async favoritar(id, ligar) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const antes = CAREER.favoritos;
      const r = favoritos.alternar(CAREER, id, ligar);
      if (!r.ok) return { ...r, mensagem: r.motivo === "limite" ? `Limite de ${favoritos.FAVORITOS_MAX} favoritos. Tire um para marcar outro.` : "Esse jogador não está mais disponível." };
      const g = await ambiente.gravar();
      if (!g.ok) { CAREER.favoritos = antes; return g; }
      return r;
    },
    // BANCO-001 (06/12): empréstimo bancário para clube sem dinheiro
    // (motor/banco.js). Leitura: a oferta do banco ou o empréstimo ativo.
    emprestimoBancario() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const o = banco.oferta(CAREER, wageBillOf(CAREER.squad), { calendario: calendarOn() });
      const e = o.ativo || null;
      return { ok: true, ...o, ativo: e && { valor: e.valor, taxa: e.taxa, meses: e.meses, parcela: e.parcela, pagas: e.pagas || 0, temporada: e.temporada }, saldo: o.saldo || 0 };
    },
    async contratarEmprestimoBancario(valor, meses) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const antes = { cash: CAREER.finances.cash, e: CAREER.emprestimoBancario, parcelas: CAREER.parcelasMensais, news: CAREER.newsFeed, ledger: CAREER.financeLedger, razao: CAREER.razao ? JSON.parse(JSON.stringify(CAREER.razao)) : CAREER.razao, notif: CAREER.notifications ? [...CAREER.notifications] : CAREER.notifications };
      const r = banco.contratar(CAREER, wageBillOf(CAREER.squad), valor, meses, { calendario: calendarOn() });
      if (!r.ok) {
        const mensagem = r.motivo === "valor-invalido" ? `Escolha um valor entre ${fmtBRL(r.minimo)} e ${fmtBRL(r.maximo)}, em passos de ${fmtBRL(banco.BANCO_CFG.passo)}.`
          : r.motivo === "prazo-invalido" ? "Escolha 12, 24 ou 36 meses."
          : r.motivo === "ja-tem" ? "O clube já tem um empréstimo bancário. Quite o atual antes de pedir outro."
          : r.motivo === "caixa-saudavel" ? `O banco só empresta com o caixa abaixo de ${fmtBRL(banco.BANCO_CFG.limiteCaixa)}.`
          : "O banco não oferece empréstimo agora.";
        return { ok: false, motivo: r.motivo, mensagem };
      }
      const e = r.emprestimo, nome = (estado.timePorId(CAREER.clubId) || {}).name || "O clube";
      pushLedger("banco", `Empréstimo bancário recebido (${e.meses}x de ${fmtBRL(e.parcela)})`, e.valor, CAREER.currentRound);
      registro.pushNotification("banco", `Empréstimo bancário de ${fmtBRL(e.valor)} no caixa: ${e.meses} parcelas de ${fmtBRL(e.parcela)} (juros de ${(e.taxa * 100).toLocaleString("pt-BR")}% ao mês).`);
      noticiaDoBanco(CAREER, `${nome} recorre a empréstimo bancário de ${fmtBRL(e.valor)} para equilibrar as contas.`);
      const g = await ambiente.gravar();
      if (!g.ok) {
        CAREER.finances.cash = antes.cash; CAREER.emprestimoBancario = antes.e; CAREER.parcelasMensais = antes.parcelas;
        CAREER.newsFeed = antes.news; CAREER.financeLedger = antes.ledger; CAREER.razao = antes.razao; CAREER.notifications = antes.notif;
        return g;
      }
      return { ok: true, valor: e.valor, parcela: e.parcela, meses: e.meses, taxa: e.taxa, total: r.total, juros: r.juros, caixa: CAREER.finances.cash };
    },
    async quitarEmprestimoBancario() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const antes = { cash: CAREER.finances.cash, e: CAREER.emprestimoBancario, parcelas: CAREER.parcelasMensais, news: CAREER.newsFeed, ledger: CAREER.financeLedger, razao: CAREER.razao ? JSON.parse(JSON.stringify(CAREER.razao)) : CAREER.razao, notif: CAREER.notifications ? [...CAREER.notifications] : CAREER.notifications };
      const r = banco.quitar(CAREER);
      if (!r.ok) return { ok: false, motivo: r.motivo, mensagem: "O clube não tem empréstimo bancário." };
      const nome = (estado.timePorId(CAREER.clubId) || {}).name || "O clube";
      pushLedger("banco", "Empréstimo bancário quitado antes do prazo", -r.valor, CAREER.currentRound);
      registro.pushNotification("banco", `Empréstimo bancário quitado antes do prazo por ${fmtBRL(r.valor)}.`);
      noticiaDoBanco(CAREER, `${nome} quita o empréstimo bancário antes do prazo.`);
      const g = await ambiente.gravar();
      if (!g.ok) {
        CAREER.finances.cash = antes.cash; CAREER.emprestimoBancario = antes.e; CAREER.parcelasMensais = antes.parcelas;
        CAREER.newsFeed = antes.news; CAREER.financeLedger = antes.ledger; CAREER.razao = antes.razao; CAREER.notifications = antes.notif;
        return g;
      }
      return { ok: true, valor: r.valor, economia: r.economia, caixa: CAREER.finances.cash };
    },
    async conquistas() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const antes = JSON.stringify(CAREER.achievements || null);
      evaluateAlwaysCheckableAchievements();
      if (JSON.stringify(CAREER.achievements) !== antes) { const g = await ambiente.gravar(); if (!g.ok) return g; }
      return {
        ok: true, categorias: ACHIEVEMENT_CATEGORY_LABEL,
        lista: registro.ACHIEVEMENT_CATALOG.map((t) => { const e = achievementProgressFor(t.achievementId); return { id: t.achievementId, titulo: t.title, descricao: t.description, categoria: t.category, nivel: t.tier, meta: t.target, icone: t.icon, progresso: e.currentProgress || 0, desbloqueadaEm: e.unlockedAt || null }; }),
      };
    },
    pontuacaoRanking() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const { score, breakdown } = computeLeaderboardScore();
      return { ok: true, pontos: score, detalhe: breakdown, clube: CAREER.clubName };
    },
    loja() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return { ok: true, pacotes: CREDIT_PACKAGES, itens: BOOST_ITEMS, categorias: BOOST_CATEGORY_LABEL, historico: CAREER.purchaseHistory || [] };
    },
    preferencias() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return { ok: true, notificacoes: CAREER.notificationSettings || { partida: true, loja: false, lesao: true }, som: !!ambiente.somLigado(), reputacao: CAREER.reputation == null ? 50 : CAREER.reputation };
    },
    async assistenteVisto() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      CAREER.startupWizardSeen = true;
      return ambiente.gravar();
    },
    async alternarNotificacao(chave) {
      const CAREER = carreiraAtual();
      if (!CAREER || !["partida", "loja", "lesao"].includes(chave)) return { ok: false, motivo: "opcao-invalida" };
      CAREER.notificationSettings = CAREER.notificationSettings || { partida: true, loja: false, lesao: true };
      CAREER.notificationSettings[chave] = !CAREER.notificationSettings[chave];
      return ambiente.gravar();
    },
    tatica() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const t = CAREER.lineup.tactics || {};
      const st = CAREER.lineup.sectorTactics || defaultSectorTactics();
      return {
        ok: true, formacao: CAREER.lineup.formation,
        eixos: TACTIC_AXES.map((ax) => ({ id: ax.id, nome: ax.label, baixo: ax.lowLabel, alto: ax.highLabel, nivel: t[ax.id] || 3 })),
        setores: SECTOR_IDS.map((sec) => ({ id: sec, nome: SECTOR_LABEL[sec], instrucoes: SECTOR_INSTRUCTIONS[sec].map((i) => ({ id: i.id, nome: i.label, baixo: i.lowLabel, alto: i.highLabel, nivel: (st[sec] || {})[i.id] || 3 })) })),
      };
    },
    comissaoSugestoes() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (partidaAtual() && !partidaAtual().finished) return { ok: false, motivo: "partida" };
      return { ok: true, ...comissaoRecomendacoes() };
    },
    async comissaoAplicar(cat, chave) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (partidaAtual() && !partidaAtual().finished) return { ok: false, motivo: "partida" };
      const atual = comissaoRecomendacoes();
      const item = atual.itens.find((i) => i.categoria === cat);
      if (!item || item.estado !== "mudanca") return { ok: false, motivo: "sem-sugestao", ...atual };
      if (item.chave !== chave) return { ok: false, motivo: "desatualizada", ...atual };
      const l = CAREER.lineup;
      // FASE1-ESC (ESC-04): a escalação confirmada antes do toque volta
      // inteira se a gravação falhar.
      const confirmada = { formation: l.formation, starters: [...l.starters], bench: [...(l.bench || [])], tactics: { ...(l.tactics || {}) } };
      const desfazer = aplicarItemDaComissao(item);
      if (!desfazer) return { ok: false, motivo: "desatualizada", ...atual };
      const r = await ambiente.gravar();
      if (!r.ok) { Object.assign(l, confirmada); return r; }
      return { ok: true, desfazer, ...comissaoRecomendacoes() };
    },
    async comissaoDesfazer(d) {
      const CAREER = carreiraAtual();
      if (!CAREER || !d) return { ok: false, motivo: "sem-carreira" };
      if (partidaAtual() && !partidaAtual().finished) return { ok: false, motivo: "partida" };
      const l = CAREER.lineup;
      if (d.categoria === "escalacao") {
        if (!d.antes || !d.depois || JSON.stringify(l.starters) !== JSON.stringify(d.depois.starters) || JSON.stringify(l.bench) !== JSON.stringify(d.depois.bench)) return { ok: false, motivo: "mudou" };
        l.starters = [...d.antes.starters]; l.bench = [...d.antes.bench];
      } else if (d.categoria === "formacao") {
        if (l.formation !== d.depois.formation || JSON.stringify(l.starters) !== JSON.stringify(d.depois.starters) || JSON.stringify(l.bench) !== JSON.stringify(d.depois.bench)) return { ok: false, motivo: "mudou" };
        l.formation = d.antes.formation; l.starters = [...d.antes.starters]; l.bench = [...d.antes.bench];
      } else if (d.categoria === "postura") {
        const t = l.tactics || {};
        if (!Object.keys(d.antes).every((id) => (t[id] || 3) === d.nivel)) return { ok: false, motivo: "mudou" };
        Object.entries(d.antes).forEach(([id, v]) => { t[id] = v; });
      } else return { ok: false, motivo: "categoria-invalida" };
      markLineupDirty();
      const r = await ambiente.gravar();
      if (!r.ok) return r;
      return { ok: true, ...comissaoRecomendacoes() };
    },
    async salvarTatica(eixos) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      CAREER.lineup.tactics = CAREER.lineup.tactics || {};
      TACTIC_AXES.forEach((ax) => { const v = Math.round(Number(eixos && eixos[ax.id])); if (v >= 1 && v <= 5) CAREER.lineup.tactics[ax.id] = v; });
      markLineupDirty();
      return ambiente.gravar();
    },
    async salvarInstrucoesSetor(setor, valores) {
      const CAREER = carreiraAtual();
      if (!CAREER || !SECTOR_INSTRUCTIONS[setor]) return { ok: false, motivo: "setor-invalido" };
      if (!CAREER.lineup.sectorTactics) CAREER.lineup.sectorTactics = defaultSectorTactics();
      SECTOR_INSTRUCTIONS[setor].forEach((i) => { const v = Math.round(Number(valores && valores[i.id])); if (v >= 1 && v <= 5) CAREER.lineup.sectorTactics[setor][i.id] = v; });
      return ambiente.gravar();
    },
    esquemas() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      return { ok: true, max: MAX_TACTICAL_SCHEMES, ativo: CAREER.activeSchemeId || null, lista: (CAREER.tacticalSchemes || []).map((sc) => ({
        id: sc.id, nome: sc.name, formacao: sc.formation, titulares: sc.starters.filter(Boolean).length,
        eixos: TACTIC_AXES.map((ax) => ({ id: ax.id, nome: ax.label, nivel: (sc.tactics || {})[ax.id] || 3 })),
        criadoRodada: sc.createdRound, usadoRodada: sc.lastUsedRound != null ? sc.lastUsedRound : null,
      })) };
    },
    async salvarEsquema(nome) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if ((CAREER.tacticalSchemes || []).some((sc) => sc.name.toLowerCase() === String(nome || "").trim().toLowerCase())) return { ok: false, motivo: "nome-repetido", mensagem: "Já existe um esquema com esse nome." };
      const r = saveTacticalScheme(nome);
      if (!r.ok) return { ok: false, motivo: "invalido", mensagem: r.reason };
      return ambiente.gravar();
    },
    async aplicarEsquema(id) {
      const CAREER = carreiraAtual();
      if (!CAREER || !applyTacticalScheme(id)) return { ok: false, motivo: "esquema-invalido" };
      return ambiente.gravar();
    },
    async renomearEsquema(id, nome) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const r = renameTacticalScheme(id, nome);
      if (!r.ok) return { ok: false, motivo: "invalido", mensagem: r.error };
      return ambiente.gravar();
    },
    async excluirEsquema(id) {
      const CAREER = carreiraAtual();
      if (!CAREER || !(CAREER.tacticalSchemes || []).some((sc) => sc.id === id)) return { ok: false, motivo: "esquema-invalido" };
      deleteTacticalScheme(id);
      return ambiente.gravar();
    },
    // "Completar automaticamente" (bloqueio do início do jogo, 12/11/2026):
    // corrige só as vagas com problema (motor/escalacao.js). Se a gravação
    // falhar, a escalação de antes volta inteira.
    async completarEscalacao() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (partidaAtual() && !partidaAtual().finished) return { ok: false, motivo: "partida" };
      const l = CAREER.lineup;
      // POSICOES-002: com as posições, a vaga inteira (posição da vaga).
      const grupos = (FORMATIONS[l.formation] || []).map((s) => (estado.LACUNAS.foraDePosicao ? s : s[0]));
      const subiram = promoverGoleirosDeEmergencia(CAREER);
      const r = escalacao.completarEscalacao(l, CAREER.squad, CAREER.currentRound, grupos, estado.LACUNAS.foraDePosicao ? posicoes : null);
      if (r.mudou || subiram.length) {
        const antes = { starters: [...l.starters], bench: [...(l.bench || [])] };
        l.starters = r.lineup.starters; l.bench = r.lineup.bench;
        markLineupDirty();
        const g = await ambiente.gravar();
        if (!g.ok) { Object.assign(l, antes); desfazerGoleirosDeEmergencia(CAREER, subiram); return g; }
        avisarGoleirosDeEmergencia(subiram);
      }
      return { ok: true, mudou: r.mudou || subiram.length > 0, valida: r.valida, pendencias: r.pendencias, goleirosDaBase: subiram.map((p) => ({ id: p.id, nome: p.name })) };
    },
    // ESCALACAO-AUTO (06/12, pedido do Murilo: "Sempre mostrar o botão Escalar
    // automaticamente ao preparar o time e escolher sempre os melhores de cada
    // posição pelo overall"): titulares e banco com os melhores de cada
    // posição (autoLineup). Sem a base e com a escalação inválida (ex.: sem
    // goleiro no principal), refaz com a base, que só entra onde falta gente.
    // Devolve se a escalação ficou válida. Se a gravação falhar, a de antes volta.
    async escalarComOsMelhores(incluirBase) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (partidaAtual() && !partidaAtual().finished) return { ok: false, motivo: "partida" };
      const l = CAREER.lineup;
      const antes = { starters: [...l.starters], bench: [...(l.bench || [])] };
      const montar = (base) => { const r = autoLineup(CAREER.squad, l.formation, base); l.starters = r.starters; l.bench = r.bench; return escalacao.validarEscalacao(l, CAREER.squad, CAREER.currentRound); };
      let subiram = incluirBase ? promoverGoleirosDeEmergencia(CAREER) : [];
      let v = montar(!!incluirBase);
      if (!v.valida && !incluirBase) { subiram = promoverGoleirosDeEmergencia(CAREER); v = montar(true); }
      markLineupDirty();
      const g = await ambiente.gravar();
      if (!g || !g.ok) { Object.assign(l, antes); desfazerGoleirosDeEmergencia(CAREER, subiram); return g || { ok: false, motivo: "falha" }; }
      avisarGoleirosDeEmergencia(subiram);
      return { ok: true, valida: v.valida, pendencias: v.pendencias, goleirosDaBase: subiram.map((p) => ({ id: p.id, nome: p.name })) };
    },
    async escalarAutomaticamente(incluirBase) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      // O2: com a base incluída, falta de goleiro disponível sobe goleiros da base.
      const subiram = incluirBase ? promoverGoleirosDeEmergencia(CAREER) : [];
      const r = autoLineup(CAREER.squad, CAREER.lineup.formation, !!incluirBase);
      CAREER.lineup.starters = r.starters;
      CAREER.lineup.bench = r.bench;
      markLineupDirty();
      const g = await ambiente.gravar();
      if (g && g.ok) avisarGoleirosDeEmergencia(subiram);
      else desfazerGoleirosDeEmergencia(CAREER, subiram);
      return g;
    },
    marcacao() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const opp = nextOpponentId();
      if (!opp) return { ok: true, adversario: null };
      const t = teamById(opp) || {};
      const mm = CAREER.manMarking && String(CAREER.manMarking.opponentId) === String(opp) ? CAREER.manMarking : null;
      const meus = CAREER.lineup.starters.map((id) => id && CAREER.squad.find((p) => p.id === id)).filter((p) => p && p.status === "ok" && p.group !== "G")
        .map((p) => ({ id: p.id, nome: p.name, posicao: SUBPOS_LABEL[subPositionOf(p)] || null }));
      const rivais = leagueSquadFor(opp).filter((p) => p.group !== "G").sort((a, b) => b.overall - a.overall).slice(0, 5)
        .map((p) => ({ id: p.id, nome: p.name, posicao: SUBPOS_LABEL[subPositionOf(p)] || null, overall: p.overall }));
      return { ok: true, adversario: { id: String(opp), nome: t.name || "?", sigla: t.short || null }, meus, rivais, atual: mm ? { meu: mm.myPlayerId, rival: mm.rivalPlayerId } : null };
    },
    async salvarMarcacao(meuId, rivalId) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const opp = nextOpponentId();
      if (!opp) return { ok: false, motivo: "sem-jogo" };
      if (meuId == null && rivalId == null) { CAREER.manMarking = null; return ambiente.gravar(); }
      const m = this.marcacao();
      if (!m.meus.some((p) => p.id === meuId) || !m.rivais.some((p) => p.id === rivalId)) return { ok: false, motivo: "jogador-invalido" };
      CAREER.manMarking = { opponentId: opp, myPlayerId: meuId, rivalPlayerId: rivalId };
      return ambiente.gravar();
    },
    // SEMANA-001 (R07): preparação do próximo jogo.
    preparacao() {
      if (!carreiraAtual()) return { ok: false, motivo: "sem-carreira" };
      const r = prepararJogo();
      return r ? { ok: true, ...r } : { ok: false, motivo: "sem-jogo" };
    },
    treino() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const relevant = CAREER.squad.filter((p) => p.origin === "principal" || p.origin === "loan");
      const cond = (p) => (p.condition == null ? 100 : p.condition);
      const projected = projectWeekPeakFatigue();
      const folgas = [treino.TRAINING_PRE_GAME_DAY, treino.TRAINING_POST_GAME_DAY].filter((d) => { const e = CAREER.trainingPlan[d]; return !e || !e.foco || e.foco === "descanso"; }).length;
      return {
        ok: true,
        dias: CAREER.trainingPlan.map((e, i) => ({
          dia: i, nome: treino.TRAINING_DAY_NAMES[i], jogo: i === treino.TRAINING_GAME_DAY, protegido: isProtectedTrainingDay(i),
          foco: e && e.foco ? e.foco : "descanso", intensidade: e && e.intensidade ? e.intensidade : null, grupo: e && e.grupo ? e.grupo : null,
          duracao: e && e.duracao ? e.duracao : null, jogador: e && e.individualPlayerId ? e.individualPlayerId : null,
        })),
        modelo: CAREER.trainingSchemeId || null,
        modelos: treino.TRAINING_SCHEMES.map((m) => ({ id: m.id, nome: m.name, descricao: m.desc })),
        aplicado: String(CAREER.trainingAppliedForRound) === calendarTurnKey(),
        duracao: { min: TRAINING_DURATION_MIN, max: TRAINING_DURATION_MAX, passo: TRAINING_DURATION_STEP, padrao: treino.TRAINING_DURATION_DEFAULT },
        resumo: {
          fadigaMedia: relevant.length ? Math.round(relevant.reduce((t, p) => t + (100 - cond(p)), 0) / relevant.length) : 0,
          moral: relevant.length ? Math.round(relevant.reduce((t, p) => t + (p.morale == null ? 70 : p.morale), 0) / relevant.length) : 0,
          folgas,
        },
        elenco: relevant.map((p) => ({ id: p.id, nome: p.name, posicao: (estado.LACUNAS.foraDePosicao && posicoes.rotulo(posicoes.posicoesDe(p).natural)) || SUBPOS_LABEL[subPositionOf(p)] || null, condicao: Math.round(cond(p)), fadigaProjetada: Math.round(100 - (projected.get(p.id) ?? cond(p))) })),
        // SEMANA-001 (R05): treino delegado, sugestão da comissão e planos individuais.
        delegado: !!CAREER.treinoDelegado,
        comissao: (() => { const wk = calendarOn() ? calendarWeek() || {} : {}; const e = treinoInd.planoDaComissao({ squad: CAREER.squad, preseason: wk.p === "pre" }); return { ...e, nome: (treino.TRAINING_SCHEMES.find((x) => x.id === e.id) || {}).name || e.id }; })(),
        atencao: treinoInd.atencaoDaComissao({ squad: CAREER.squad, titulares: CAREER.lineup && CAREER.lineup.starters }),
        planos: { ...(CAREER.planosIndividuais || {}) },
      };
    },
    // SEMANA-001 (R05): a comissão monta a semana (vale da próxima semana aplicada).
    async delegarTreino(sim) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      if (sim) CAREER.treinoDelegado = true; else { delete CAREER.treinoDelegado; delete CAREER.treinoDaComissao; }
      return ambiente.gravar();
    },
    // plano: { tipo: "atributo", atributo } | { tipo: "recuperacao" } | { tipo: "posicao", posicao } | null (tira).
    // POSICOES-001: a posição específica (LD, VOL…); { grupo } antigo vale a típica.
    async salvarPlanoIndividual(id, plano) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const p = CAREER.squad.find((x) => String(x.id) === String(id));
      if (!p) return { ok: false, motivo: "jogador-invalido" };
      const planos = { ...(CAREER.planosIndividuais || {}) };
      if (!plano) delete planos[String(p.id)];
      else {
        const novo = plano.tipo === "atributo" ? { tipo: "atributo", atributo: String(plano.atributo) } : plano.tipo === "posicao" ? { tipo: "posicao", posicao: String(treinoInd.posicaoDoPlano(plano)), semanas: 0 } : { tipo: plano.tipo };
        if (!treinoInd.validarPlano(p, novo)) return { ok: false, motivo: "plano-invalido", mensagem: "Esse plano não serve para esse atleta." };
        const atual = planos[String(p.id)];
        // Continuar aprendendo a mesma posição não zera as semanas.
        if (atual && atual.tipo === "posicao" && novo.tipo === "posicao" && treinoInd.posicaoDoPlano(atual) === novo.posicao) novo.semanas = atual.semanas || 0;
        planos[String(p.id)] = novo;
      }
      if (Object.keys(planos).length) CAREER.planosIndividuais = planos; else delete CAREER.planosIndividuais;
      return ambiente.gravar();
    },
    // SEMANA-001 (R06): desenhos com bola / sem bola (null = igual à formação).
    async salvarFases(fases) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const f = fases || {};
      const comBola = f.comBola == null ? null : String(f.comBola), semBola = f.semBola == null ? null : String(f.semBola);
      if ((comBola && !taticafases.DESENHOS_COM_BOLA.includes(comBola)) || (semBola && !taticafases.DESENHOS_SEM_BOLA.includes(semBola))) return { ok: false, motivo: "desenho-invalido" };
      if (comBola || semBola) CAREER.taticaFases = { ...(comBola ? { comBola } : {}), ...(semBola ? { semBola } : {}) }; else delete CAREER.taticaFases;
      return ambiente.gravar();
    },
    async salvarInstrucaoIndividual(id, tipo) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const p = CAREER.squad.find((x) => String(x.id) === String(id));
      if (!p) return { ok: false, motivo: "jogador-invalido" };
      const ins = { ...(CAREER.instrucoesIndividuais || {}) };
      if (!tipo) delete ins[String(p.id)];
      else {
        const i = taticafases.INSTRUCOES[tipo];
        if (!i || !i.grupos.includes(p.group)) return { ok: false, motivo: "instrucao-invalida", mensagem: "Essa instrução não serve para a posição dele." };
        ins[String(p.id)] = tipo;
      }
      if (Object.keys(ins).length) CAREER.instrucoesIndividuais = ins; else delete CAREER.instrucoesIndividuais;
      return ambiente.gravar();
    },
    async salvarDiaTreino(dia, entrada) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const i = Number(dia);
      if (!(i >= 0 && i < 7) || i === treino.TRAINING_GAME_DAY) return { ok: false, motivo: "dia-invalido" };
      const e = entrada || {};
      if (!["tecnico", "fisico", "tatico", "descanso"].includes(e.foco)) return { ok: false, motivo: "foco-invalido" };
      if (e.foco === "descanso") CAREER.trainingPlan[i] = { foco: "descanso" };
      else {
        const intensidade = treino.TRAINING_INTENSITY_MULT[e.intensidade] ? e.intensidade : "moderada";
        const grupo = TRAINING_GROUP_LABEL[e.grupo] ? e.grupo : "principal";
        const duracao = clamp(Math.round((Number(e.duracao) || treino.TRAINING_DURATION_DEFAULT[intensidade]) / TRAINING_DURATION_STEP) * TRAINING_DURATION_STEP, TRAINING_DURATION_MIN, TRAINING_DURATION_MAX);
        const entry = { foco: e.foco, intensidade, grupo, duracao };
        if (grupo === "individual") {
          if (!CAREER.squad.some((p) => p.id === e.jogador)) return { ok: false, motivo: "jogador-invalido" };
          entry.individualPlayerId = e.jogador;
        }
        CAREER.trainingPlan[i] = entry;
      }
      CAREER.trainingSchemeId = null;
      return ambiente.gravar();
    },
    async aplicarTreino() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const gains = applyWeeklyTraining();
      if (!gains) return { ok: false, motivo: "ja-aplicado" };
      const r = await ambiente.gravar();
      return r.ok ? { ok: true, evoluiram: gains.size } : r;
    },
    historicoTreinador() {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "sem-carreira" };
      const rep = CAREER.reputation == null ? 50 : CAREER.reputation;
      const hist = CAREER.seasonHistory || [];
      const titulos = [];
      (CAREER.seasonAwards || []).forEach((a) => {
        if (a.brasileirao && a.brasileirao.campeao != null && String(a.brasileirao.campeao) === String(CAREER.clubId)) titulos.push({ ano: a.seasonYear, competicao: "brasileirao" });
        if (a.copaDoBrasil && a.copaDoBrasil.disputou && String(a.copaDoBrasil.campeao) === String(CAREER.clubId)) titulos.push({ ano: a.seasonYear, competicao: "copa" });
      });
      const conquistas = (CAREER.achievements || []).filter((a) => a.unlockedAt).map((a) => {
        const tpl = registro.ACHIEVEMENT_CATALOG.find((t) => t.achievementId === a.achievementId);
        return tpl ? { id: a.achievementId, titulo: tpl.title, data: a.unlockedAt } : null;
      }).filter(Boolean).sort((x, y) => y.data - x.data);
      return {
        ok: true, nome: ambiente.nomeTecnico() || null, reputacao: rep, status: reputationLabel(rep), conquistasTotal: registro.ACHIEVEMENT_CATALOG.length,
        atual: { nome: CAREER.clubName, temporadas: hist.length, melhorPosicao: hist.length ? Math.min(...hist.map((h) => h.position)) : null, titulos: titulos.length },
        anteriores: (CAREER.clubHistory || []).map((h) => ({ nome: h.clubName, temporadas: h.seasons, titulos: h.titles, posicaoMedia: h.avgPosition, saida: h.reason })),
        titulos, conquistas,
      };
    },
};
