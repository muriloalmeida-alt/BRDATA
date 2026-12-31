/* ===================================================================
   MOTOR — PONTE: PARTIDA, PÓS-JOGO, SEMANA E TEMPORADA (plano "sem
   página escondida", etapa G1b, 10/11)
   -------------------------------------------------------------------
   Os comandos da ponte que conduzem o jogo (window.BRDATA_PONTE):
   iniciar a rodada, a partida ao vivo (blocos, pausa, intervalo,
   velocidade, pular para o fim, substituição e tática), o pós-jogo
   (etapas, coletiva, perna da Copa, proposta), a semana (avançar,
   amistoso, resumo) e a temporada nova — e as funções de condução da
   página que eles usam (o relógio da partida, os destaques de gol, o fim
   da partida, da perna da Copa e do amistoso), sem mudar o texto.

   O que era da página entra assim:
   - relógio: ambiente.agendar / ambiente.cancelar (setTimeout e
     clearTimeout de quem hospeda o motor: a página antiga ou a v2);
   - gravar: ambiente.persistir (a persistCareer da página, até a G1c);
   - desenho, sons, telas e modais da página antiga: o evento "tela";
   - as 3 funções de tela que tinham lógica no modo ponte (renderAll,
     renderLiveMatch e commitLineupTactics) têm aqui um espelho que faz a
     mesma lógica no modo ponte e, fora dele, pede o desenho.
=================================================================== */
import * as promessas from "./promessas.js";
import * as ocorrencias from "./ocorrencias.js";
import * as diario from "./diario.js";
import { nextOpponentId, comissaoProximoJogo, comissaoEscalacao, comissaoFormacao, aplicarItemDaComissao } from "./ponte.js";
import { CAMPO, carreiraAtual, ligaAtual, todosTimes, competicaoAtual, partidaAtual, definirPartida, coletivaPendente, definirColetivaPendente } from "./estado.js";
import { emitir } from "./eventos.js";
import { LIVE_MATCH_CHUNK_MINUTES, MAX_SUBS_PER_MATCH, applyLiveSub, applyLiveTactics, opponentMotivationMod } from "./aovivo.js";
import { acceptOffer, declineOffer } from "./clube.js";
import { FORMATIONS, TACTIC_AXES } from "./fechamento.js";
import { ponte } from "./ponte.js";
import { applyPressEffects, firePressConference } from "./posjogo.js";
import { CALENDAR_PHASE_LABEL, SUBPOS_LABEL, ambiente, applyWeeklyTraining, avisar, calendarOn, calendarWeek, runCalendarOffWeek, subPositionOf, transferWindowStatus } from "./semana.js";
import { advanceSeason, promoverAtleta } from "./virada.js";
import * as financas from "./financas.js";
import * as mercado from "./mercado.js";
import * as treino from "./treino.js";
import * as treinoInd from "./treinoindividual.js";
import * as temporada from "./temporada.js";
import * as partida from "./partida.js";
import * as tabela from "./tabela.js";
import * as registro from "./registro.js";
import * as estado from "./estado.js";
import * as posicoes from "./posicoes.js";
import * as calendario from "./calendario.js";
import * as rodada from "./rodada.js";
import * as semana from "./semana.js";
import * as fechamento from "./fechamento.js";
import * as aovivo from "./aovivo.js";
import * as destaques from "./destaques.js";
import * as posjogo from "./posjogo.js";
import * as clube from "./clube.js";
import * as virada from "./virada.js";
import * as texto from "./texto.js";
import * as escalacao from "./escalacao.js";
import * as conselho from "./conselho.js";
import * as subst from "./substituicao.js";
import * as dia from "./dia.js";
import * as atributos from "./atributos.js";

// Desenho, sons, telas e modais da página antiga: o evento "tela", na mesma ordem.
function tela(nome, ...args) { emitir("tela", { nome, args }); }

// Espelhos das 3 funções de tela que tinham lógica no modo ponte.
// renderAll: no modo ponte, só a lógica do desenho (objetivos do dia e da
// semana, conquistas que faltam).
export function desenharTudo() {
  if (ambiente.modoPonte()) {
    const CAREER = carreiraAtual();
    if (!CAREER) return;
    registro.ensureObjectivesFresh();
    if (!CAREER.achievements) CAREER.achievements = registro.freshAchievementsState();
    return;
  }
  tela("renderAll");
}
// renderLiveMatch: no modo ponte, guarda a partida para a v2 e a avisa.
export function desenharPartida() {
  if (ambiente.modoPonte()) {
    const lm = partidaAtual();
    if (!lm) return;
    ponte.ultimo = lm;
    ponteAvisar();
    return;
  }
  tela("renderLiveMatch");
}
// commitLineupTactics: no modo ponte, a tática vem só do save.
export function lerTaticaDaTela() {
  if (ambiente.modoPonte()) return;
  tela("commitLineupTactics");
}

function countTitlesThisSeason(award) {
  return temporada.countTitlesThisSeason(award, carreiraAtual().clubId);
}
function teamById(id) {
  return estado.timePorId(id);
}

export const CUP_PHASE_LABEL = { prelim: "Fase preliminar", fase1: "1ª fase", r32: "2ª fase", r16: "Oitavas de final", qf: "Quartas de final", sf: "Semifinal", final: "Final" };

export const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function calendarDateLabel(w, plusDays = 0) {
  const CAREER = carreiraAtual();
  const [m, d] = w.d.split("-").map(Number);
  const dt = new Date(Date.UTC(w.a || CAREER.calendar.year, m - 1, d + plusDays)); // `a`: ano da semana no save do mundo
  return `${String(dt.getUTCDate()).padStart(2, "0")}/${MONTH_SHORT[dt.getUTCMonth()]}`;
}

export function simulateRound() {
  // Etapa D1: motor/aovivo.js; com jogo seu, ele abre a partida ao vivo aqui.
  return aovivo.simulateRound(startLiveMatch);
}

export function startLiveMatch(round, fixtures, humanFx, standingsBefore) {
  const CAREER = carreiraAtual();
  // Adversário, XI dele, os outros jogos da rodada e o partidaAtual(): motor/aovivo.js.
  aovivo.iniciarPartida(round, fixtures, humanFx, standingsBefore);
  desenharPartida();
  tela("abrirOverlay", "liveMatchOverlay");
  tela("playWhistle", 1);
  tela("startCrowdAmbience");
  // GE-BALANCE-001 (issue #26) — princípio de explicabilidade (CLAUDE.md
  // §45): o bônus de motivação do adversário (ver opponentMotivationMod)
  // não deve ser um efeito silencioso — avisa ANTES da partida começar,
  // só quando ele está de fato ativo pra essa sequência.
  // O Pré-jogo da v2 mostra o mesmo aviso (AVISO-MOTIVADO, partida.js).
  const motivado = opponentMotivationMod() > 1 ? partida.avisoAdversarioMotivado(CAREER.currentUnbeatenStreak) : null;
  if (motivado) {
    avisar({ title: motivado.titulo, detail: motivado.detalhe }, { durationMs: 5000, type: "warn" });
  }
  scheduleNextChunk();
}

export function scheduleNextChunk() {
  const lm = partidaAtual();
  if (!lm || lm.finished || lm.paused) return;
  // AJUSTE (Play-by-Play v1) — "1x/2x" controla a velocidade de
  // REVELAÇÃO dos tempos (ver .mt-live-speed), não o motor por trás —
  // o cálculo de cada tempo continua sendo o mesmo de sempre, só o
  // atraso real entre um tempo e o próximo muda.
  if (!CAMPO.ativo) {
    const delay = lm.speed === 2 ? 450 : 900;
    lm.timerId = ambiente.agendar(resolveLiveChunk, delay);
    return;
  }
  // CAMPO-001 (etapa 3): com o campo, cada bloco de 15' fica na tela o
  // bastante para a movimentação ser lida (CAMPO.msPorBloco). Só o ritmo de
  // exibição: o bloco é resolvido do mesmo jeito. A pausa guarda o quanto do
  // bloco já passou, e a retomada segue dali (a cena não volta).
  // CAMPO-001 (etapa 4): checkpoint tirado depois do bloco dos 90' (com o
  // lance final ainda na tela) volta com os seis blocos já jogados: ao
  // retomar, só falta encerrar.
  if (lm.chunkIndex >= LIVE_MATCH_CHUNK_MINUTES.length) { finishLiveMatch(); return; }
  const ms = CAMPO.msPorBloco[lm.speed === 2 ? 2 : 1];
  const passou = Math.min(ms, Math.max(0, lm.blocoDecorrido || 0) * (ms / (lm.msBloco || ms)));
  delete lm.blocoDecorrido;
  lm.msBloco = ms;
  lm.blocoIniciadoEm = Date.now() - passou;
  lm.timerId = ambiente.agendar(resolveLiveChunk, ms - passou);
  // A tela do campo anda pelo início do bloco: avisa que ele começou.
  ponteAvisar();
}

// CAMPO-001 (etapa 3): troca de velocidade no meio do bloco reprograma o
// resto dele na nova velocidade, da mesma fração em diante.
export function ajustarRitmoDoBloco() {
  const lm = partidaAtual();
  // Lance na tela: o resto dele segue na nova velocidade.
  if (CAMPO.ativo && lm && !lm.paused && lm.apresentacao && lm.apresentacao.desde != null) {
    lm.apresentacao.decorrido = Date.now() - lm.apresentacao.desde;
    seguirApresentacao();
    return;
  }
  if (!CAMPO.ativo || !lm || lm.finished || lm.paused || lm.skipping || lm.blocoIniciadoEm == null || lm.timerId == null) return;
  ambiente.cancelar(lm.timerId);
  lm.blocoDecorrido = Date.now() - lm.blocoIniciadoEm;
  scheduleNextChunk();
}

export function pauseLiveMatch() {
  if (!partidaAtual()) return;
  const lm = partidaAtual();
  if (CAMPO.ativo && !lm.paused && lm.blocoIniciadoEm != null && lm.timerId != null) lm.blocoDecorrido = Date.now() - lm.blocoIniciadoEm;
  lm.paused = true;
  ambiente.cancelar(lm.timerId);
  if (CAMPO.ativo) {
    lm.timerId = null;
    // Lance na tela: congela no ponto em que está (EVT-03).
    const a = lm.apresentacao;
    if (a && a.desde != null) {
      a.decorrido = Date.now() - a.desde;
      a.desde = null;
      ambiente.cancelar(lm.goalHighlightTimer);
      lm.goalHighlightTimer = null;
    }
    // O campo congela no ponto do bloco; o checkpoint guarda esse ponto.
    ponteAvisar();
  }
}

export function resumeLiveMatch() {
  if (!partidaAtual() || partidaAtual().finished) return;
  // AJUSTE — se ainda está no intervalo (ver resolveLiveChunk), fechar
  // substituição/tática NÃO deve destravar o 2º tempo sozinho — só o
  // botão "Prosseguir" faz isso (ver continueFromHalftime). Sem essa
  // trava, abrir e fechar o sub-modal de substituição durante o
  // intervalo já reiniciava o jogo por baixo, sem o técnico ter clicado
  // em nada.
  if (partidaAtual().halftime) return;
  partidaAtual().paused = false;
  delete partidaAtual().pausaMotivo;
  // CAMPO-001 (etapa 4): pausa no meio de um lance retoma o lance.
  if (CAMPO.ativo && partidaAtual().apresentacao) { seguirApresentacao(); return; }
  scheduleNextChunk();
}

export function continueFromHalftime() {
  if (!partidaAtual()) return;
  partidaAtual().halftime = false;
  partidaAtual().paused = false;
  delete partidaAtual().pausaMotivo;
  subst.fecharParada(partidaAtual()); // SUBST-FIFA-001
  scheduleNextChunk();
  desenharPartida();
}

export function resolveLiveChunk() {
  const lm = partidaAtual();
  if (!lm || lm.finished) return;
  // Força, gols, chances, cartões, lesões, desgaste e estatísticas do bloco:
  // motor/aovivo.js (resolverBloco), com o texto e os comentários de antes.
  const { minute, chunkEvents } = aovivo.resolverBloco();
  if (CAMPO.ativo) { lm.timerId = null; lm.blocoIniciadoEm = null; delete lm.blocoDecorrido; }
  // PAUSA-EVENTO (15/11): lesão ou expulsão de um jogador SEU para o jogo
  // como a pausa manual (com o motivo), para o técnico mexer no time.
  // `lm.pararEmEvento === false` desliga (só o teste de equivalência com a
  // cópia congelada, que não tem a regra: tests/unit/test_motor_jogo.js).
  // SUBST-001 (R6): sem parada por evento, ninguém é perguntado — a comissão
  // resolve a substituição obrigatória na hora.
  if (lm.pararEmEvento === false && partida.SUBST.ativa) {
    const C = carreiraAtual();
    if (lm.chunkIndex === 3) lm.trocaNoIntervalo = true; // fim do 1º tempo: intervalo
    subst.resolverPelaComissao(lm, C.lineup, C.squad, MAX_SUBS_PER_MATCH, (s, e) => applyLiveSub(lm, s, e));
    delete lm.trocaNoIntervalo;
    subst.fecharParada(lm);
  }
  const paradas = chunkEvents.filter((e) => e.mine && (e.type === "lesao" || e.type === "vermelho"))
    .map((e) => ({ tipo: e.type, jogador: e.player || null, minuto: minute }));
  desenharPartida();
  const advanceAfterChunk = () => {
    if (lm.chunkIndex >= LIVE_MATCH_CHUNK_MINUTES.length) {
      // "⏩ Pular pro fim" (ver skipLiveMatch) não espera o delay de
      // sempre — quem não quer acompanhar minuto a minuto não devia ficar
      // preso a ele.
      if (lm.skipping) finishLiveMatch(); else ambiente.agendar(finishLiveMatch, 500);
    } else if (minute === 45 && !lm.skipping) {
      // AJUSTE (pedido do usuário: "o jogo deve pausar no intervalo e
      // aguardar que o técnico clique em prosseguir") — pausa automática
      // igual uma pausa manual (ver pauseLiveMatch), só que sem
      // depender do usuário ter aberto substituição/tática — os dois
      // continuam disponíveis normalmente durante o intervalo (é
      // exatamente quando um técnico de verdade mexeria no time), quem
      // libera o 2º tempo é o botão "Prosseguir" (ver
      // continueFromHalftime/renderLiveMatch).
      lm.paused = true;
      lm.halftime = true;
      if (paradas.length && lm.pararEmEvento !== false) lm.pausaMotivo = paradas;
      desenharPartida();
    } else if (!lm.skipping && paradas.length && lm.pararEmEvento !== false) {
      // Como a pausa manual (pauseLiveMatch): aqui não há bloco agendado.
      lm.paused = true;
      lm.pausaMotivo = paradas;
      desenharPartida();
    } else if (!lm.skipping) {
      scheduleNextChunk();
    }
  };
  // AJUSTE (Play-by-Play v1, documento seção 6 e Tela hifi-02) — gol
  // pausa a narrativa por um destaque em tela cheia antes de seguir
  // pro próximo tempo (nunca durante "Pular pro fim" — ninguém quer
  // ver o overlay de gol travando um avanço que o próprio técnico
  // pediu pra pular).
  // CAMPO-001 (etapa 4): com o campo, no lugar do destaque em tela cheia,
  // os lances do bloco passam no campinho, um depois do outro, e só depois
  // vêm o próximo bloco, o intervalo ou o fim (EVT-02). O placar da tela
  // acompanha a cena (a v2 esconde o gol até a bola entrar).
  if (CAMPO.ativo) {
    const lances = destaques.montarLances(chunkEvents, {
      bloco: lm.chunkIndex - 1,
      semente: `${lm.home.id}|${lm.away.id}|${lm.round ?? ""}|${lm.cupContext ? "copa" : lm.friendlyContext ? "amistoso" : lm.continentalContext ? "continental" : "liga"}`,
      primeiroIndice: lm.events.length - chunkEvents.length,
    });
    lm.lances = [...(lm.lances || []), ...lances];
    // Bloco resolvido com o jogo parado (não acontece pela tela: a pausa
    // cancela o bloco) segue sem fila, como o destaque de antes.
    if (lances.length && !lm.skipping && !lm.paused) apresentarLances(lances, advanceAfterChunk);
    else advanceAfterChunk();
    return;
  }
  const goalsThisChunk = chunkEvents.filter((e) => e.type === "gol");
  if (goalsThisChunk.length && !lm.skipping) queueGoalHighlights(goalsThisChunk, advanceAfterChunk);
  else advanceAfterChunk();
}

// CAMPO-001 (etapa 4): a fila de lances do bloco no campinho. Usa o mesmo
// temporizador do destaque de gol (goalHighlightTimer), então "Pular para o
// fim" e o checkpoint já o tratam. `lm.apresentacao`: qual lance está na
// tela, desde quando (relógio do aparelho) e quanto dura; pausado, quanto
// dele já passou.
function apresentarLances(lances, onDone) {
  const lm = partidaAtual();
  // CAMPO-003: `fimEventos` = onde terminam os eventos do bloco em
  // `lm.events`; a tela solta cada um deles só depois dos lances que vêm
  // antes dele (nada aparece antes de acontecer no campo).
  lm.apresentacao = { bloco: lances[0].bloco, ids: lances.map((l) => l.id), atual: 0, desde: null, decorrido: 0, ms: null, fimEventos: lm.events.length };
  lm.goalHighlightOnDone = onDone;
  seguirApresentacao();
}

function seguirApresentacao() {
  const lm = partidaAtual();
  const a = lm && lm.apresentacao;
  if (!a || lm.paused || lm.finished) return;
  const lance = (lm.lances || []).find((l) => l.id === a.ids[a.atual]);
  if (!lance) { proximoLance(); return; }
  const ms = lance.ms[lm.speed === 2 ? 2 : 1];
  const passou = Math.min(ms, Math.max(0, a.decorrido || 0) * (ms / (a.ms || ms)));
  a.ms = ms;
  a.decorrido = null;
  a.desde = Date.now() - passou;
  ambiente.cancelar(lm.goalHighlightTimer);
  lm.goalHighlightTimer = ambiente.agendar(proximoLance, ms - passou);
  ponteAvisar();
}

function proximoLance() {
  const lm = partidaAtual();
  const a = lm && lm.apresentacao;
  if (!a) return;
  lm.goalHighlightTimer = null;
  a.atual++;
  a.desde = null; a.decorrido = 0; a.ms = null;
  if (a.atual < a.ids.length) { seguirApresentacao(); return; }
  lm.apresentacao = null;
  const onDone = lm.goalHighlightOnDone;
  lm.goalHighlightOnDone = null;
  ponteAvisar();
  if (onDone) onDone();
}

// OFFLINE-001 (13/11/2026): checkpoint da partida DA LIGA em andamento, a
// cada desenho da partida (bloco, intervalo, substituição, tática), no aparelho (ambiente.checkpoint, dado pelo
// hospedeiro motor/v2.js -> repositorio.guardarPartida). Fechar o app no
// meio do jogo não perde o que já foi jogado nem permite começar de novo
// para sortear outro placar: ao reabrir, a partida volta pausada no mesmo
// minuto (retomarPartidaSalva). Perna da Copa e amistoso ficam de fora (já
// voltam pelo caminho de sempre: pendingLiveLeg / semana do amistoso).
// O clone é feito aqui, na hora (o próximo bloco não pode mudar a cópia).
export function checkpointPartida() {
  const lm = partidaAtual();
  if (!lm || lm.finished || lm.skipping || lm.cupContext || lm.friendlyContext || lm.continentalContext || typeof ambiente.checkpoint !== "function") return;
  try {
    // eslint-disable-next-line no-unused-vars
    const { timerId, goalHighlightOnDone, goalHighlightTimer, goalHighlightQueue, ...resto } = lm;
    const dados = structuredClone({ career: carreiraAtual(), lm: resto });
    ambiente.checkpoint(dados);
  } catch (_) { /* sem checkpoint: segue o jogo */ }
}
// Volta a partida guardada por checkpointPartida(): a carreira daquele
// momento (com as mudanças feitas no jogo) e a partida, pausada.
export function retomarPartidaSalva(dados) {
  if (!dados || !dados.career || !dados.lm) return false;
  estado.definirCarreira(dados.career);
  // O checkpoint é tirado logo depois do bloco: se foi o dos 45', a
  // partida volta no intervalo (o 2º tempo espera "Prosseguir").
  const ultimoMinuto = dados.lm.chunkIndex > 0 ? LIVE_MATCH_CHUNK_MINUTES[dados.lm.chunkIndex - 1] : 0;
  // CAMPO-001 (etapa 3): checkpoint de uma pausa no meio do 2º tempo já
  // jogado (com o ponto do bloco) não volta ao intervalo.
  if (ultimoMinuto === 45 && !(dados.lm.blocoDecorrido > 0)) dados.lm.halftime = true;
  // CAMPO-001 (etapa 4): um lance que estava na tela não volta: a retomada
  // mostra o placar oficial (EVT-03).
  definirPartida({ ...dados.lm, paused: true, timerId: null, goalHighlightQueue: [], goalHighlightOnDone: null, goalHighlightTimer: null, apresentacao: null, skipping: false, retomada: true });
  ponte.fim = null;
  ponteAvisar();
  return true;
}

export function queueGoalHighlights(goals, onDone) {
  const lm = partidaAtual();
  lm.goalHighlightQueue = goals.slice();
  lm.goalHighlightOnDone = onDone;
  showNextGoalHighlight();
}

export function showNextGoalHighlight() {
  const lm = partidaAtual();
  if (!lm) return;
  if (!lm.goalHighlightQueue.length) {
    const onDone = lm.goalHighlightOnDone;
    lm.goalHighlightOnDone = null;
    if (onDone) onDone();
    return;
  }
  const e = lm.goalHighlightQueue.shift();
  tela("renderGoalHighlight", e);
  tela("playGoal", e.mine);
  tela("abrirOverlay", "goalHighlightOverlay");
  ambiente.cancelar(lm.goalHighlightTimer);
  lm.goalHighlightTimer = ambiente.agendar(dismissGoalHighlight, 2600);
}

export function dismissGoalHighlight() {
  const lm = partidaAtual();
  if (lm) ambiente.cancelar(lm.goalHighlightTimer);
  tela("fecharOverlay", "goalHighlightOverlay");
  if (!lm) return;
  showNextGoalHighlight();
}

export function skipLiveMatch() {
  const lm = partidaAtual();
  if (!lm || lm.finished) return;
  ambiente.cancelar(lm.timerId);
  lm.paused = false;
  lm.skipping = true;
  // AJUSTE (Play-by-Play v1) — se um destaque de gol estiver na tela
  // no instante em que o técnico clica "Pular pro fim" (ou no X),
  // descarta a fila e o "onDone" pendente na hora — o while abaixo já
  // resolve o resto da partida de uma vez, sem precisar esperar o
  // destaque ser dispensado primeiro.
  ambiente.cancelar(lm.goalHighlightTimer);
  lm.goalHighlightQueue = [];
  lm.goalHighlightOnDone = null;
  if (CAMPO.ativo) lm.apresentacao = null;
  tela("fecharOverlay", "goalHighlightOverlay");
  while (lm.chunkIndex < LIVE_MATCH_CHUNK_MINUTES.length && !lm.finished) resolveLiveChunk();
}

export async function finishLiveMatch() {
  const lm = partidaAtual();
  // GE-COPA-001 — mesmo motor de partida ao vivo (resolveLiveChunk/
  // pause/resume/skip/substituição/tática — tudo genérico, sem
  // depender de rodada de Brasileirão nenhuma) reaproveitado tal e
  // qual pras pernas da Copa; só o que acontece QUANDO a partida
  // termina é diferente (agregado/chaveamento em vez de tabela de
  // pontos corridos) — ver finishCupLegLive.
  if (lm.cupContext) return finishCupLegLive();
  if (lm.friendlyContext) return finishFriendlyLive(); // GE-CALENDAR-001 (B2)
  if (lm.continentalContext) return finishContinentalLive(); // MUNDO-001 (M9c)
  tela("playWhistle", 3);
  tela("stopCrowdAmbience");
  // Placar na tabela, estatísticas, renda, histórico, forma, moral,
  // objetivos, evolução, fechamento da rodada e a coletiva que o jogo pede:
  // motor/aovivo.js (encerrarPartida).
  const { summary, trigger } = aovivo.encerrarPartida();
  if (trigger) firePressConference(trigger.id, lm.round, true);
  tela("fecharOverlay", "liveMatchOverlay");
  definirPartida(null);
  // Modo ponte: o resumo fica guardado ANTES da gravação, mesmo que ela
  // falhe — "Tentar salvar novamente" na v2 (BRDATA_PONTE.salvarDeNovo)
  // só repete o PUT deste mesmo save, sem simular nem aplicar nada de novo.
  if (ambiente.modoPonte()) ponte.resumo = summary;
  const saved = await ambiente.persistir();
  ponteFim(saved);
  const btn = ambiente.botaoSimular();
  if (!saved) { if (btn) btn.disabled = false; return; }
  desenharTudo();
  // Modo ponte: a v2 mostra o Resultado; o detalhe e a sequência de
  // sempre (coletiva, notícias, rodada, Copa, proposta, tabela) só seguem
  // quando ela pedir (BRDATA_PONTE.continuarPosJogo).
  if (ambiente.modoPonte()) { ponteAvisar(); return; }
  tela("showMatchDetailModal", summary);
}

export function startCupLegLive(tie, phase, leg, round) {
  // Adversário, XI dele e o partidaAtual() da perna: motor/posjogo.js.
  const { isHome, home, away } = posjogo.iniciarPernaCopa(tie, phase, leg, round);
  desenharPartida();
  tela("abrirOverlay", "liveMatchOverlay");
  tela("playWhistle", 1);
  tela("startCrowdAmbience");
  // Nenhum aviso de "adversário motivado" aqui — GE-BALANCE-001 é
  // deliberadamente só Brasileirão (ver opponentMotivationMod), a
  // sequência de invencibilidade não é lida nem afetada pela Copa.
  avisar({ title: `Copa do Brasil — ${phase === "prelim" ? "Jogo único" : leg === 1 ? "Ida" : "Volta"}`, detail: `${CUP_PHASE_LABEL[phase]} contra ${isHome ? away.name : home.name}.` }, { type: "info" });
  scheduleNextChunk();
}

export async function finishCupLegLive() {
  const CAREER = carreiraAtual();
  const lm = partidaAtual();
  const { tie, phase, leg } = lm.cupContext;
  tela("playWhistle", 3);
  tela("stopCrowdAmbience");
  // Placar no confronto, recuperação, renda, evolução e a decisão da fase:
  // motor/posjogo.js (encerrarPernaCopa).
  const { legScore, summaryEvents, finalResult } = posjogo.encerrarPernaCopa();
  tela("fecharOverlay", "liveMatchOverlay");
  definirPartida(null);
  ponteFim(await ambiente.persistir());
  desenharTudo();
  // Explicabilidade (CLAUDE.md §45) — resumo por toast em vez de um
  // modal dedicado (fora de escopo — "não misturar engine com redesign
  // visual", ver checkpoint aprovado): placar da perna + o que
  // significa pro chaveamento.
  const isHomeTieNow = String(tie.home) === String(CAREER.clubId);
  const myLegGoals = isHomeTieNow ? legScore.gh : legScore.ga, oppLegGoals = isHomeTieNow ? legScore.ga : legScore.gh;
  let detail = `${myLegGoals} x ${oppLegGoals}${summaryEvents.some((e) => e.type !== "gol") ? " — ver Copa do Brasil pra detalhes de cartão" : ""}.`;
  if (phase === "prelim") {
    const won = String(tie.winner) === String(CAREER.clubId);
    detail = `${myLegGoals} x ${oppLegGoals}${tie.penalties ? " (pênaltis)" : ""} — ${won ? "classificado para a 1ª fase" : "eliminado na fase preliminar"}.`;
  } else if (leg === 2) {
    const won = String(tie.winner) === String(CAREER.clubId);
    const aggMine = isHomeTieNow ? tie.leg1.gh + tie.leg2.gh : tie.leg1.ga + tie.leg2.ga;
    const aggOpp = isHomeTieNow ? tie.leg1.ga + tie.leg2.ga : tie.leg1.gh + tie.leg2.gh;
    detail = `Agregado ${aggMine} x ${aggOpp}${tie.penalties ? " (pênaltis)" : ""} — ${won ? (phase === "final" ? "campeão da Copa do Brasil! 🏆" : "classificado") : "eliminado"}.`;
  }
  avisar({ title: `Copa do Brasil — ${leg === 1 ? "Ida" : "Volta"} decidida`, detail }, { type: leg === 2 && String(tie.winner) !== String(CAREER.clubId) ? "warn" : "pos" });
  // Continua a mesma cadeia de sempre depois de "Resultados da rodada"
  // (ver btnRoundResultsContinue) — a perna ao vivo intercala ANTES
  // dela, não substitui o resto do fluxo. Carreira 2.0 (fase 4): no
  // pós-jogo da v2 a cadeia é da v2 (ponte posJogo), não destes modais.
  if (ambiente.modoPonte() && ponte.seq) return;
  if (CAREER.pendingOffer) tela("openPlayerOfferModal");
  else tela("openTabelaModal");
}

// MUNDO-001 (M9c): o jogo do técnico na Libertadores ou na Sul-Americana, ao
// vivo, com o mesmo motor da Copa do Brasil. O placar vai para o plano da
// copa (copasmundo.registrarJogoDoHumano, pelo gancho do mundo).
const NOME_COPA_CONTINENTAL = { LIB: "Libertadores", SUD: "Sul-Americana", UCL: "Champions League", UEL: "Europa League", UECL: "Conference League" };
// O jogo pendente do técnico nas copas da CONMEBOL ou da UEFA (M10b).
export function pendenteContinental(CAREER) {
  const c = CAREER && CAREER.copas;
  return (c && ((c.conmebol && c.conmebol.pendente) || (c.uefa && c.uefa.pendente))) || null;
}
export function startContinentalLive(jogo) {
  const CAREER = carreiraAtual();
  const lm = posjogo.iniciarJogoContinental(jogo, CAREER.currentRound);
  desenharPartida();
  tela("abrirOverlay", "liveMatchOverlay");
  tela("playWhistle", 1);
  tela("startCrowdAmbience");
  avisar({ title: `${NOME_COPA_CONTINENTAL[jogo.copa]} — ${jogo.nomeFase || jogo.fase}`, detail: `${lm.home.name} x ${lm.away.name}.` }, { type: "info" });
  scheduleNextChunk();
}

export async function finishContinentalLive() {
  const CAREER = carreiraAtual();
  const lm = partidaAtual();
  const ctx = lm.continentalContext;
  tela("playWhistle", 3);
  tela("stopCrowdAmbience");
  const { placar } = posjogo.encerrarJogoContinental();
  const r = estado.ganchosMundo.continental.registrar(CAREER, ctx.jogoId, placar);
  lm.continentalResultado = { confronto: r.confronto, situacao: r.situacao };
  tela("fecharOverlay", "liveMatchOverlay");
  definirPartida(null);
  ponteFim(await ambiente.persistir());
  desenharTudo();
  const meus = lm.isHome ? placar.gh : placar.ga, deles = lm.isHome ? placar.ga : placar.gh;
  const c = r.confronto;
  let detail = `${meus} x ${deles}.`;
  if (c && c.vencedor != null) {
    const passou = String(c.vencedor) === String(CAREER.clubId);
    const extra = c.como === "penaltis" ? " (pênaltis)" : c.como === "prorrogacao" ? " (prorrogação)" : "";
    detail = `${meus} x ${deles}${extra} — ${passou ? (ctx.fase === "final" ? `campeão da ${NOME_COPA_CONTINENTAL[ctx.copa]}! 🏆` : "classificado") : "eliminado"}.`;
  }
  avisar({ title: `${NOME_COPA_CONTINENTAL[ctx.copa]} — fim de jogo`, detail }, { type: c && c.vencedor != null && String(c.vencedor) !== String(CAREER.clubId) ? "warn" : "pos" });
  if (ambiente.modoPonte()) ponteAvisar();
}

export function maybeStartPendingCupLegLive() {
  const CAREER = carreiraAtual();
  const cup = CAREER.cup;
  if (!cup || !cup.pendingLiveLeg) return false;
  const { phase, leg, round } = cup.pendingLiveLeg;
  const tie = (cup.ties[phase] || []).find((t) => String(t.home) === String(CAREER.clubId) || String(t.away) === String(CAREER.clubId));
  cup.pendingLiveLeg = null; // limpa já — startCupLegLive é quem decide o resto
  if (!tie) return false; // defensivo, não deveria acontecer
  startCupLegLive(tie, phase, leg, round);
  return true;
}

export function friendlySlotThisWeek() {
  const CAREER = carreiraAtual();
  if (!calendarOn() || !CAREER.calendar.friendlies) return null;
  return CAREER.calendar.friendlies.find((f) => f.wi === CAREER.calendar.idx && !f.played) || null;
}

export function startFriendlyLive(slot) {
  lerTaticaDaTela();
  // Adversário (o 1º convite se nenhum foi escolhido), o que o amistoso não
  // pode mudar e o partidaAtual(): motor/posjogo.js.
  const { home, away } = posjogo.iniciarAmistoso(slot);
  desenharPartida();
  tela("abrirOverlay", "liveMatchOverlay");
  tela("playWhistle", 1);
  tela("startCrowdAmbience");
  avisar({ title: "Amistoso", detail: `${home.name} x ${away.name} — não vale pontos.` }, { type: "info" });
  scheduleNextChunk();
}

export async function finishFriendlyLive() {
  const lm = partidaAtual();
  tela("playWhistle", 3);
  tela("stopCrowdAmbience");
  // Recuperação, evolução, lesões (só metade vale), cartões e números que
  // voltam, bilheteria, resultado e a notificação: motor/posjogo.js.
  const { injuriesKept, ticket, opp } = posjogo.encerrarAmistoso();
  tela("fecharOverlay", "liveMatchOverlay");
  definirPartida(null);
  // O amistoso é o jogo da semana — fecha a semana (treino, prazos, mês).
  const weekTurn = runCalendarOffWeek();
  // Carreira 2.0 (fase 3): resumo da semana para a tela "Semana concluída".
  if (ambiente.modoPonte() && ponte.antesSemana) {
    ponte.semana = ponteResumoSemana(ponte.antesSemana, [weekTurn], { amistososPerdidos: 0, amistoso: { adversario: opp.name, gh: lm.gh, ga: lm.ga, lesoes: injuriesKept, bilheteria: ticket } });
    ponte.antesSemana = null;
  }
  ponteFim(await ambiente.persistir());
  desenharTudo();
  avisar({ title: `Amistoso: ${lm.gh} x ${lm.ga}`, detail: `Contra o ${opp.name} — não vale pontos${injuriesKept ? `; ${injuriesKept} lesão confirmada` : ""}. Semana concluída.` }, { type: lm.gh >= lm.ga ? "pos" : "info" });
}

export async function goToMatch() {
  tela("closePreMatchConfirm");
  tela("closeAdjustLineupModal");
  lerTaticaDaTela();
  // AJUSTE (pedido do usuário: "vamos evoluir o método de treinos") —
  // rede de segurança: se o treinador nunca abriu a tela de Treinos
  // (ou abriu mas não clicou "Aplicar") pra essa rodada, a semana
  // configurada é aplicada aqui sozinha — idempotente (applyWeeklyTraining
  // não faz nada se já tiver sido aplicada), mesmo espírito de
  // commitLineupTactics logo acima (tática mudada sem salvar não pode
  // se perder em silêncio).
  applyWeeklyTraining();
  const btn = ambiente.botaoSimular();
  btn.disabled = true;
  const summary = simulateRound();
  // FASE 3 (itens 1 e 2) — existindo jogo seu na rodada, simulateRound()
  // já abriu a tela Ao Vivo e devolve o sentinela "live" — o resto do
  // fluxo (persistir/renderizar/mostrar os modais de sempre) roda
  // sozinho quando a partida termina, ver finishLiveMatch. Só reabilita
  // o botão se o fluxo antigo (sem jogo seu, ver resolveRoundInstant)
  // rodou de verdade.
  if (summary === "live") return;
  const saved = await ambiente.persistir();
  // Se não deu pra salvar (ex.: sessão expirada — ver persistCareer),
  // não mostra o modal do jogo por cima da tela de login: ela já foi
  // trocada lá dentro, e ao logar de novo o save do servidor (sem essa
  // rodada) é recarregado mesmo.
  if (!saved) { btn.disabled = false; return; }
  desenharTudo();
  if (summary) tela("showMatchDetailModal", summary);
}

export function humanDivisionMove(pr) {
  const CAREER = carreiraAtual();
  const mine = (list) => list.some((t) => String(t.id) === String(CAREER.clubId));
  if (pr.mundo) return pr.texto ? { text: pr.texto, positive: /^Acesso/.test(pr.texto) } : null; // save do mundo (MUNDO-001)
  if (mine(pr.relegatedA)) return { text: "Rebaixado(a): Série A → Série B.", positive: false };
  if (mine(pr.promotedB)) return { text: "Acesso! Série B → Série A.", positive: true };
  if (mine(pr.relegatedB)) return { text: "Rebaixado(a): Série B → Série C.", positive: false };
  if (mine(pr.promotedC)) return { text: "Acesso! Série C → Série B.", positive: true };
  return null;
}

export function ponteAvisar() {
  if (!ambiente.modoPonte()) return;
  ponte.ouvintes.forEach((cb) => { try { cb(); } catch (err) { console.error("[ponte]", err); } });
}

export function ponteFim(salvo) {
  if (!ambiente.modoPonte()) return;
  ponte.fim = { salvo: !!salvo, erro: salvo ? null : (ponte.erroGravacao || "falha") };
  ponteAvisar();
}

export function ponteEtapaPosJogo() {
  const CAREER = carreiraAtual();
  const seq = ponte.seq;
  if (!seq) return { etapa: "nenhuma" };
  const sm = seq.resumo;
  if (coletivaPendente() && !seq.feitas.has("coletiva")) {
    const { entry } = coletivaPendente();
    return { etapa: "coletiva", pergunta: entry.pergunta, respostas: entry.respostas.map((r) => ({ letra: r.letra, texto: r.texto })) };
  }
  if (!seq.feitas.has("noticias")) {
    const feed = CAREER.newsFeed || [];
    const manchetes = feed.filter((n) => n.round === sm.round).slice(0, 3).map((n) => ({ texto: n.texto, tipo: n.type || "generico", meu: !!n.mine }));
    return {
      etapa: "noticias", rodada: sm.round, manchetes,
      financas: { salarios: sm.wagePaid || 0, patrocinio: sm.sponsorIncome || 0, parcelasPagas: sm.installmentsPaid || 0, parcelasRecebidas: sm.installmentsReceived || 0, caixa: CAREER.finances.cash },
    };
  }
  if (!seq.feitas.has("resultados")) {
    const nome = (id) => { const t = teamById(id) || {}; return { id: String(id), nome: t.name || "?" }; };
    const cup = sm.cup;
    return {
      etapa: "resultados", rodada: sm.round,
      jogos: (sm.allResults || []).map((r) => ({ mandante: nome(r.home), visitante: nome(r.away), gh: r.gh, ga: r.ga })),
      mudancas: sm.lineupChanges || [],
      copa: cup ? {
        fase: cup.phase, perna: CAREER.cup && CAREER.cup.expanded ? cup.leg : null, adiado: !!cup.deferred,
        jogos: (cup.results || []).filter((t) => !(cup.deferred && (String(t.home) === String(CAREER.clubId) || String(t.away) === String(CAREER.clubId)))).map((t) => {
          const sc = CAREER.cup && CAREER.cup.expanded ? (cup.leg === 1 ? t.leg1 : t.leg2) : t;
          return { mandante: nome(t.home), visitante: nome(t.away), gh: sc.gh, ga: sc.ga, penaltis: (!(CAREER.cup && CAREER.cup.expanded) || cup.leg === 2 || cup.phase === "prelim") && !!t.penalties };
        }),
      } : null,
    };
  }
  const leg = CAREER.cup && CAREER.cup.pendingLiveLeg;
  if (leg && !seq.feitas.has("copa")) {
    const tie = (CAREER.cup.ties[leg.phase] || []).find((t) => String(t.home) === String(CAREER.clubId) || String(t.away) === String(CAREER.clubId));
    const opp = tie ? teamById(String(tie.home) === String(CAREER.clubId) ? tie.away : tie.home) : null;
    return { etapa: "copa", fase: leg.phase, perna: leg.leg, adversario: opp ? opp.name : null };
  }
  const offer = CAREER.pendingOffer;
  if (offer && !seq.feitas.has("proposta")) {
    const p = CAREER.squad.find((x) => x.id === offer.playerId);
    const club = teamById(offer.clubId) || {};
    if (p) {
      return {
        etapa: "proposta",
        jogador: { id: p.id, nome: p.name, posicao: SUBPOS_LABEL[subPositionOf(p)] || null, idade: p.age != null ? p.age : null, valorMercado: p.value != null ? p.value : null },
        clube: { id: String(offer.clubId), nome: offer.clubName, sigla: club.short || null },
        valor: offer.fee, parcelas: 1,
      };
    }
  }
  return { etapa: "fim" };
}

// SEMANA-001 (R01): o avanço do relógio diário (comando avancarAte).
function marcarPausa(CAREER, chave) {
  const r = CAREER.relogioDia;
  r.pausas = (r.pausas || []).concat(chave).slice(-20);
}
function pausou(CAREER, chave) { const r = CAREER.relogioDia; return !!(r && r.pausas && r.pausas.includes(chave)); }
// Garante o relogioDia da semana atual (para mover o relógio sem etapa).
function moverRelogio(CAREER, d, per) {
  const cal = CAREER.calendar;
  const r = CAREER.relogioDia && CAREER.relogioDia.wi === cal.idx && CAREER.relogioDia.ano === cal.year ? CAREER.relogioDia : { ano: cal.year, wi: cal.idx, feitos: 0, dia: 0, per: 0 };
  if (dia.posicao(d, per) > dia.posicao(r.dia | 0, r.per | 0)) { r.dia = d; r.per = per; }
  CAREER.relogioDia = r;
}
function pausaDecisao(d, tipo) { return { tipo, chave: d.chave, titulo: d.titulo, sub: d.sub, rota: d.rota }; }
// SEMANA-001 (R09): desfecho das promessas de minutos, com notificação.
function avaliarPromessas() {
  const CAREER = carreiraAtual();
  for (const h of promessas.avaliar(CAREER)) {
    registro.pushNotification("conversa", h.resultado === "cumprida"
      ? `${texto.abbreviateName(h.nome)}: promessa de minutos cumprida. A moral subiu.`
      : `${texto.abbreviateName(h.nome)}: promessa de minutos quebrada. A moral caiu.`);
  }
}


// INICIO-NOTICIAS-001 (R3): o contexto do dia para o diário do clube
// (dados atuais do save; nada inventado).
const GRUPOS_DO_ELENCO = ["G", "D", "M", "F"];
const moralDe = (p) => (p.morale == null ? 70 : p.morale);
// As pessoas do elenco que pedem decisão hoje (cada uma ou null).
// DIARIO-RITMO-004: conversa (moral) e renovação (contrato encerrando).
function pessoasDoDia(CAREER, principal) {
  const rodadas = estado.rodadasDaTemporada(CAREER);
  const titulares = new Set(((CAREER.lineup && CAREER.lineup.starters) || []).filter(Boolean));
  const conv = principal.filter((p) => conversavelNoDiario(CAREER, p, titulares)).sort((a, b) => moralDe(a) - moralDe(b) || (b.benchStreak || 0) - (a.benchStreak || 0))[0];
  let renovacao = null;
  for (const p of principal.filter((x) => x.origin === "principal" && clube.isContractExpiring(x) && moralDe(x) >= 30).sort((a, b) => (b.overall || 0) - (a.overall || 0))) {
    const sugerido = clube.suggestedRenewalWage(p);
    const anos = [2, 3].filter((a) => !clube.renewalVerdict(p, sugerido, a));
    if (anos.length) { renovacao = { id: String(p.id), nome: p.name, overall: p.overall, idade: p.age, salario: p.wage, sugerido, anos, ate: CAREER.seasonYear }; break; }
  }
  return {
    conversa: conv ? { id: String(conv.id), nome: conv.name, moral: Math.round(moralDe(conv)), banco: conv.benchStreak || 0, prometer: !conv.promessaMinutos && CAREER.currentRound + promessas.PROMESSA.jogos - 1 <= rodadas, liberar: clube.podeLiberar(conv) } : null,
    renovacao,
  };
}
// As ações do motor que a decisão do diário executa (mesmas regras das telas).
function execDoDiario(CAREER) {
  const achar = (id) => (CAREER.squad || []).find((x) => String(x.id) === String(id));
  const nao = { ok: false, motivo: "indisponivel" };
  return {
    conversa({ id, opcao }) {
      const p = achar(id);
      const titulares = new Set(((CAREER.lineup && CAREER.lineup.starters) || []).filter(Boolean));
      if (!p || !conversavelNoDiario(CAREER, p, titulares) || (opcao === "prometer" && p.promessaMinutos) || (opcao === "liberar" && !clube.podeLiberar(p))) return nao;
      const fx = clube.applyTalkEffect(p, opcao);
      if (opcao === "prometer") promessas.prometerMinutos(p, { rodada: CAREER.currentRound, temporada: CAREER.seasonYear });
      return { ok: true, efeito: `${fx.resultText} Moral: ${p.morale}.` };
    },
    promover({ id }) {
      const p = achar(id);
      if (!p || p.origin !== "base" || !promoverAtleta(p).ok) return nao;
      clube.markLineupDirty();
      return { ok: true, efeito: `${texto.abbreviateName(p.name)} sobe para o elenco principal.` };
    },
    // DIARIO-RITMO-004: a sugestão da comissão só vale se ainda for a mesma.
    comissao({ categoria, chave }) {
      const item = sugestaoDaComissao(categoria);
      if (!item || item.chave !== chave || !aplicarItemDaComissao(item)) return nao;
      return { ok: true, efeito: categoria === "escalacao" ? `Escalação: ${item.resumo}.` : `Formação: ${item.detalhe.para} para o próximo jogo.` };
    },
    // DIARIO-TREINO-005: o treino da semana pelo diário. esquema = o da
    // sugestão (troca o plano) ou null (mantém o atual). A escolha vale
    // nesta semana mesmo com o treino delegado à comissão.
    treinoSemana({ esquema }) {
      if (String(CAREER.trainingAppliedForRound) === semana.calendarTurnKey()) return nao;
      if (esquema) {
        if (!treino.TRAINING_SCHEMES.some((x) => x.id === esquema)) return nao;
        CAREER.trainingSchemeId = esquema;
        CAREER.trainingPlan = treino.defaultTrainingPlan(esquema);
      }
      const delegado = CAREER.treinoDelegado;
      CAREER.treinoDelegado = false;
      let gains = null;
      try { gains = applyWeeklyTraining(); } finally { CAREER.treinoDelegado = delegado; }
      if (!gains) return nao;
      const nome = nomeDoEsquema(CAREER.trainingSchemeId) || "plano atual";
      return { ok: true, efeito: `Treino da semana aplicado: ${nome}.${gains.size ? ` ${gains.size} atleta${gains.size === 1 ? " evoluiu" : "s evoluíram"}.` : ""}` };
    },
    renovar({ id, salario, anos }) {
      const p = achar(id);
      if (!p || !clube.isContractExpiring(p) || clube.renewalVerdict(p, salario, anos)) return nao;
      clube.aplicarRenovacao(p, salario, anos);
      return { ok: true, efeito: `${texto.abbreviateName(p.name)} renovou até ${p.contractUntil}, com salário de ${texto.fmtBRL(p.wage)}/mês.` };
    },
  };
}
// O diário mostra a melhor formação alternativa mesmo até 3% abaixo da
// atual nos gols esperados (troca de perfil; o padrão é manter).
const DIARIO_FORMACAO_GANHO_MIN = 0.97;
// Conversa no diário (DIARIO-RITMO-004): além de quem já pede conversa
// (clube.canTalkTo), o reserva que vem do banco ou o atleta com moral
// baixa; uma conversa por atleta por rodada, como na tela.
const DIARIO_MORAL_BAIXA = 55;
function conversavelNoDiario(CAREER, p, titulares) {
  if (p.lastTalkRound === CAREER.currentRound || p.status === "contundido") return false;
  return clube.canTalkTo(p) || moralDe(p) <= DIARIO_MORAL_BAIXA || ((p.benchStreak || 0) >= 1 && !titulares.has(p.id));
}
// A sugestão de escalação ou formação da comissão para o próximo jogo, se
// for uma mudança (a mesma conta da tela da comissão). Com a chave atual.
function sugestaoDaComissao(categoria) {
  const jogo = comissaoProximoJogo();
  if (!jogo) return null;
  const item = categoria === "escalacao" ? comissaoEscalacao() : comissaoFormacao(jogo, { ganhoMin: DIARIO_FORMACAO_GANHO_MIN });
  if (!item || item.estado !== "mudanca") return null;
  // A chave é o que a sugestão propõe (quem sai/entra; a formação de/para),
  // não o estado inteiro da escalação: o treino do dia muda condição e a
  // escalação automática, e a mesma troca continua valendo.
  const d = item.detalhe || {};
  const chave = categoria === "escalacao" ? `esc:${d.slot}:${d.sai ? d.sai.id : "-"}:${d.entra && d.entra.id}` : `form:${d.de}:${d.para}`;
  return { categoria, ...item, chave };
}
export function contextoDoDia(CAREER) {
  const rel = dia.relogio(CAREER);
  if (!rel) return null;
  const cal = CAREER.calendar;
  const w = cal.weeks[cal.idx] || {};
  const clubId = String(CAREER.clubId);
  // Próximo jogo da liga (domingo da semana da rodada atual).
  const wi = cal.weeks.findIndex((x, i) => i >= cal.idx && x.r === CAREER.currentRound);
  const seg = wi >= 0 ? dia.segundaDaSemana(CAREER, wi) : null;
  const dataJogo = seg ? dia.somarDias(seg, dia.DIA_DO_JOGO.dia) : null;
  const diasParaJogo = dataJogo ? dia.diasEntre(rel.data, dataJogo) : null;
  const oppId = CAREER.currentRound <= estado.rodadasDaTemporada(CAREER) ? nextOpponentId() : null;
  const opp = oppId ? teamById(oppId) : null;
  const fx = oppId ? (CAREER.schedule[CAREER.currentRound] || []).find((m) => String(m.home) === clubId || String(m.away) === clubId) : null;
  const partidaTxt = fx ? `${(teamById(fx.home) || {}).name || "?"} × ${(teamById(fx.away) || {}).name || "?"}` : null;
  const principal = (CAREER.squad || []).filter((p) => p.origin === "principal" || p.origin === "loan");
  const setores = GRUPOS_DO_ELENCO.map((g) => {
    const xs = principal.filter((p) => p.group === g).sort((a, b) => (b.overall || 0) - (a.overall || 0));
    return { grupo: g, qtd: xs.length, media: xs.length ? Math.round(xs.reduce((t, p) => t + (p.overall || 0), 0) / xs.length) : 0, melhor: xs[0] ? xs[0].name : null };
  });
  const abertasHoje = (CAREER.ocorrencias || []).filter((o) => o.nivel === "decisao" && o.estado === "aberta" && o.dt === rel.data && o.chave && o.chave !== "coletiva");
  const real = abertasHoje.length ? dia.decisoesAbertas(CAREER).find((d) => d.chave === abertasHoje[0].chave) : null;
  return {
    data: rel.data, per: rel.per, fase: w.p || null,
    clube: { id: clubId, nome: CAREER.clubName },
    jogoHoje: !!w.r && diasParaJogo === 0, diasParaJogo,
    adversario: opp ? { id: String(oppId), nome: opp.name } : null, partida: partidaTxt,
    noticiasReais: (CAREER.newsFeed || []).filter((n) => n && n.mine && n.dt === rel.data && !n.diario).map((n) => n.texto),
    decisaoReal: real ? { chave: real.chave, titulo: real.titulo, sub: real.sub, rota: real.rota } : null,
    setores,
    contratos: principal.filter((p) => p.contractUntil != null && Number(p.contractUntil) <= Number(CAREER.seasonYear)).map((p) => ({ nome: p.name, ate: p.contractUntil })),
    ...pessoasDoDia(CAREER, principal),
    // DIARIO-RITMO-004: a semana (cota de dias com decisão) e as sugestões
    // de escalação e formação da comissão para o próximo jogo.
    semana: { chave: `${cal.year || CAREER.seasonYear}:${cal.idx}`, dia: rel.dia, jogo: !!w.r },
    ...comissaoDoDia(),
    treinoSemana: treinoDaSemana(CAREER, w),
  };
}
const nomeDoEsquema = (id) => (treino.TRAINING_SCHEMES.find((x) => x.id === id) || {}).name || null;
// DIARIO-TREINO-005: a sugestão da comissão para o treino da semana e o
// plano atual, enquanto o treino desta semana não foi aplicado.
function treinoDaSemana(CAREER, w) {
  if ((w || {}).p === "ferias" || String(CAREER.trainingAppliedForRound) === semana.calendarTurnKey()) return null;
  const s = treinoInd.planoDaComissao({ squad: CAREER.squad, preseason: (w || {}).p === "pre" });
  const id = CAREER.trainingSchemeId || null;
  return {
    sugestao: { id: s.id, nome: nomeDoEsquema(s.id) || s.id, motivo: s.motivo },
    atual: { id, nome: id ? nomeDoEsquema(id) || id : "plano atual" },
  };
}
function comissaoDoDia() {
  const esc = sugestaoDaComissao("escalacao"), form = sugestaoDaComissao("formacao");
  return {
    escalacao: esc ? { resumo: esc.resumo, motivo: esc.motivo, nota: esc.nota, chave: esc.chave } : null,
    formacao: form ? { resumo: form.resumo, motivo: form.motivo, nota: form.nota, chave: form.chave, de: form.detalhe.de, para: form.detalhe.para } : null,
  };
}
// Garante a entrada do diário de hoje (uma vez por data). Devolve
// { entrada, criada }.
export function garantirHoje(CAREER) {
  const rel = dia.relogio(CAREER);
  if (rel && diario.entradaDe(CAREER, rel.data)) return { entrada: diario.atualizar(CAREER, rel.data, rel.per) || diario.entradaDe(CAREER, rel.data), criada: false };
  const ctx = contextoDoDia(CAREER);
  if (!ctx) return { entrada: null, criada: false };
  const r = diario.garantir(CAREER, ctx);
  if (r.noticia) {
    CAREER.newsFeed = [r.noticia, ...(CAREER.newsFeed || [])];
    if (CAREER.newsFeed.length > registro.NEWS_FEED_MAX) CAREER.newsFeed.length = registro.NEWS_FEED_MAX;
  }
  diario.atualizar(CAREER, ctx.data, ctx.per);
  return { entrada: r.entrada, criada: r.criada };
}
// BUG-DIA-PROPOSTA (20/12/2026): uma decisão real do dia (proposta,
// contraproposta, pedido de empréstimo...) respondida na tela dela fecha o
// dia já na gravação. Antes só o avanço do relógio sincronizava o registro,
// e a tela do Início, vendo o dia "Pendente", não deixava avançar: o jogo
// travava. Idempotente; sem relógio ou sem entrada de hoje, não faz nada.
// Devolve true quando mudou algo no save (registro ou diário).
export function fecharDecisoesResolvidas(CAREER) {
  const rel = CAREER && dia.relogio(CAREER);
  if (!rel || !diario.entradaDe(CAREER, rel.data)) return false;
  const antes = diario.fechado(CAREER, rel.data);
  const n = ocorrencias.marcarResolvidas(CAREER, dia.decisoesAbertas(CAREER, { coletiva: !!coletivaPendente() }), rel);
  // DIARIO-TREINO-005: o treino da semana aplicado na tela do Treino
  // responde a decisão de treino que estiver aberta hoje.
  const e = diario.entradaDe(CAREER, rel.data);
  if (e && e.decisao && e.decisao.tema === "treino" && !e.decisao.resposta && String(CAREER.trainingAppliedForRound) === semana.calendarTurnKey()) {
    e.decisao.resposta = { opcao: "treino", rotulo: "Aplicado no Treino", por: "tecnico", efeito: `Treino da semana aplicado: ${nomeDoEsquema(CAREER.trainingSchemeId) || "plano próprio"}.`, dt: rel.data, pe: rel.per | 0 };
  }
  diario.atualizar(CAREER, rel.data, rel.per);
  return n > 0 || antes !== diario.fechado(CAREER, rel.data);
}
function pausaDoDia(CAREER) {
  const rel = dia.relogio(CAREER);
  const e = rel && diario.entradaDe(CAREER, rel.data);
  return { tipo: "diario", titulo: e ? e.decisao.titulo || e.noticia.titulo : "Decisão do dia", sub: e ? e.decisao.pergunta : "", rota: "/" };
}

export function avancarRelogio(destino, opcoes = {}) {
  const CAREER = carreiraAtual();
  const antes = ponteFotoSemana();
  const giros = [];
  let etapas = 0;
  let pausa = null;
  const coletiva = () => !!coletivaPendente();
  let rel = dia.relogio(CAREER);
  dia.atualizarPrazos(CAREER, dia.decisoesAbertas(CAREER, { coletiva: coletiva() }), rel.data, rel.per);
  // LACUNAS-001 (G2): o registro único acompanha as decisões e os avisos.
  ocorrencias.sincronizar(CAREER, dia.decisoesAbertas(CAREER, { coletiva: coletiva() }), rel);
  // INICIO-NOTICIAS-001 (R3): a entrada do diário de hoje existe antes de tudo.
  garantirHoje(CAREER);
  // INICIO-NOTICIAS-001 (R1): o destino de "Até uma data" fica no save e
  // sobrevive às pausas (sem data nova, retoma o destino guardado).
  let dataAlvo = null;
  if (destino === "data") {
    dataAlvo = opcoes.data || (CAREER.avanco && CAREER.avanco.destino) || null;
    if (!dataAlvo) return { parado: "data-invalida" };
    CAREER.avanco = { destino: dataAlvo };
  }
  // Limite do destino: a data/posição até onde o relógio pode ir.
  const alvoData = destino === "dia" ? dia.somarDias(rel.data, 1) : destino === "data" ? dataAlvo : null;
  if (alvoData && alvoData <= rel.data) return { parado: destino === "data" ? "data-chegou" : "data-invalida" };
  const limiteNaSemana = () => {
    if (!alvoData) return Infinity;
    const r = dia.relogio(CAREER);
    const d = dia.diasEntre(r.segunda, alvoData);
    return d > 6 ? Infinity : dia.posicao(d, 0);
  };
  // INICIO-NOTICIAS-001 (R3): o relógio anda um dia de cada vez. Antes de
  // virar a data, o dia precisa estar fechado (resposta do técnico, ou da
  // comissão com a delegação ligada e decisão de rotina). Ao chegar num dia
  // novo, a entrada dele nasce e, sem delegação, o avanço para nele.
  const podeVirar = () => {
    const r = dia.relogio(CAREER);
    diario.atualizar(CAREER, r.data, r.per);
    return diario.fechado(CAREER, r.data) || diario.delegarSePuder(CAREER, r.data, r.per, execDoDiario(CAREER));
  };
  const chegada = (dataAntes) => {
    const r = dia.relogio(CAREER);
    if (!r || r.data === dataAntes) return null;
    const { entrada } = garantirHoje(CAREER);
    if (entrada && !entrada.jogo && !diario.fechado(CAREER, r.data) && !diario.delegando(CAREER)) return pausaDoDia(CAREER);
    return null;
  };
  // dAlvo: o dia da semana a que a iteração quer ir (7 = a semana seguinte).
  // "pausa": o dia não fecha; "andou": foi ao dia seguinte (re-avaliar).
  const passoDeDia = (dAlvo) => {
    const r = dia.relogio(CAREER);
    if (dAlvo <= r.dia) return null;
    if (!podeVirar()) return "pausa";
    if (dAlvo > r.dia + 1 && r.dia < 6) {
      const d0 = r.data;
      moverRelogio(CAREER, r.dia + 1, 0);
      dia.carimbar(CAREER);
      const p = chegada(d0);
      if (p) { pausa = p; return "parou"; }
      return "andou";
    }
    return null;
  };
  for (let guarda = 0; guarda < 1200 && !pausa; guarda++) {
    const w = calendarWeek();
    rel = dia.relogio(CAREER);
    if (!w || CAREER.currentRound > estado.rodadasDaTemporada(CAREER)) { pausa = { tipo: "fim-temporada" }; break; }
    const lim = limiteNaSemana();
    const posAgora = dia.posicao(rel.dia, rel.per);
    if (lim !== Infinity && posAgora >= lim) break; // chegou à data pedida
    const dataAntes = rel.data;
    // Um passo de dia rumo a dAlvo; devolve true quando a iteração acabou.
    const passo = (dAlvo) => {
      const g = passoDeDia(dAlvo);
      if (g === "pausa") { pausa = pausaDoDia(CAREER); return true; }
      return g === "andou" || g === "parou";
    };
    // Jogo da copa continental desta semana (ou atrasado): uma pausa por jogo.
    const cont = dia.continentalPendente(CAREER);
    const chaveCont = cont ? `copa:${cont.data}:${cont.adversario && cont.adversario.nome}` : null;
    const diaCont = cont ? Math.max(rel.dia, Math.min(6, dia.diasEntre(rel.segunda, cont.data))) : null;
    if (w.r) {
      // Semana de jogo: o relógio corre até o dia do jogo (sem etapas).
      const posJogo = dia.posicao(dia.DIA_DO_JOGO.dia, dia.DIA_DO_JOGO.per);
      if (cont && !pausou(CAREER, chaveCont) && diaCont < dia.DIA_DO_JOGO.dia && dia.posicao(diaCont, 1) <= Math.min(lim, posJogo)) {
        if (passo(diaCont)) continue;
        moverRelogio(CAREER, diaCont, 1); marcarPausa(CAREER, chaveCont);
        pausa = chegada(dataAntes) || { tipo: "continental", titulo: `Jogo da ${cont.nomeCopa || "copa"}`, sub: cont.adversario ? cont.adversario.nome : "", rota: "/" };
        break;
      }
      if (lim < posJogo) {
        if (passo(Math.floor(lim / 3))) continue;
        moverRelogio(CAREER, Math.floor(lim / 3), lim % 3); pausa = chegada(dataAntes); break;
      }
      if (posAgora >= posJogo && guarda === 0) return { parado: "partida", pausa: { tipo: "partida" } };
      if (passo(dia.DIA_DO_JOGO.dia)) continue;
      moverRelogio(CAREER, dia.DIA_DO_JOGO.dia, dia.DIA_DO_JOGO.per);
      chegada(dataAntes);
      pausa = { tipo: "partida", titulo: "Dia de jogo", rota: "/pre-jogo" };
      break;
    }
    const i = semana.etapasFeitas();
    const e = semana.ETAPAS_DA_SEMANA[i];
    const posE = dia.posicao(e.dia, e.per);
    const dataE = dia.somarDias(rel.segunda, e.dia);
    // Copa continental antes da etapa.
    if (cont && !pausou(CAREER, chaveCont) && dia.posicao(diaCont, 1) <= posE && dia.posicao(diaCont, 1) <= lim) {
      if (passo(diaCont)) continue;
      moverRelogio(CAREER, diaCont, 1); marcarPausa(CAREER, chaveCont);
      pausa = chegada(dataAntes) || { tipo: "continental", titulo: `Jogo da ${cont.nomeCopa || "copa"}`, sub: cont.adversario ? cont.adversario.nome : "", rota: "/" };
      break;
    }
    // Amistoso obrigatório (sábado): trava até ser jogado, como antes.
    const fr = friendlySlotThisWeek();
    const posAmistoso = dia.posicao(dia.DIA_DO_AMISTOSO.dia, dia.DIA_DO_AMISTOSO.per);
    if (fr && (!fr.optional || fr.opp) && posE > posAmistoso && posAmistoso <= lim) {
      if (guarda === 0 && posAgora >= posAmistoso) return { parado: "amistoso", pausa: { tipo: "amistoso", rota: "/amistoso" } };
      if (passo(dia.DIA_DO_AMISTOSO.dia)) continue;
      moverRelogio(CAREER, dia.DIA_DO_AMISTOSO.dia, dia.DIA_DO_AMISTOSO.per);
      chegada(dataAntes);
      pausa = { tipo: "amistoso", titulo: "Amistoso", rota: "/amistoso" };
      break;
    }
    // Prazo de uma decisão aberta (uma pausa por prazo).
    // LACUNAS-001 (G1): o prazo tem hora (fim do período); o relógio para
    // no período do prazo, nunca antes de agora.
    const vencida = dia.decisoesAbertas(CAREER, { coletiva: coletiva() }).find((d) => d.prazo && dia.prazoChegou(d.prazo, dataE, e.per) && !pausou(CAREER, `prazo:${d.chave}:${d.prazo}`));
    if (vencida) {
      const q = dia.lerPrazo(vencida.prazo);
      let dPrazo = Math.min(6, dia.diasEntre(rel.segunda, q.data)), pPrazo = q.per;
      if (dia.posicao(dPrazo, pPrazo) < posAgora) { dPrazo = rel.dia; pPrazo = rel.per; }
      if (dia.posicao(dPrazo, pPrazo) <= lim) {
        if (passo(dPrazo)) continue;
        moverRelogio(CAREER, dPrazo, pPrazo);
        marcarPausa(CAREER, `prazo:${vencida.chave}:${vencida.prazo}`);
        ocorrencias.marcarVencida(CAREER, vencida.chave);
        chegada(dataAntes);
        pausa = pausaDecisao(vencida, "prazo");
        break;
      }
    }
    if (posE > lim) {
      if (passo(Math.floor(lim / 3))) continue;
      moverRelogio(CAREER, Math.floor(lim / 3), lim % 3); pausa = chegada(dataAntes); break;
    }
    // A etapa que fecha a semana vira a data (vai à segunda seguinte).
    const ultima = i === semana.ETAPAS_DA_SEMANA.length - 1;
    if (passo(ultima ? 7 : e.dia)) continue;
    // O amistoso opcional que ninguém escolheu passa (como antes).
    if (ultima && fr && fr.optional && !fr.opp) fr.played = true;
    const decAntes = dia.decisoesAbertas(CAREER, { coletiva: coletiva() });
    const noticia0 = (CAREER.newsFeed || [])[0], aviso0 = (CAREER.notifications || [])[0];
    const idxAntes = CAREER.calendar.idx;
    const passoE = semana.rodarProximaEtapa();
    if (!passoE) break;
    etapas++;
    if (passoE.fim) giros.push(passoE.fim);
    dia.carimbar(CAREER);
    rel = dia.relogio(CAREER);
    const decDepois = dia.decisoesAbertas(CAREER, { coletiva: coletiva() });
    dia.atualizarPrazos(CAREER, decDepois, rel.data, rel.per);
    ocorrencias.sincronizar(CAREER, dia.decisoesAbertas(CAREER, { coletiva: coletiva() }), rel);
    const novas = dia.decisoesNovas(decAntes, decDepois);
    if (passoE.fim && CAREER.calendar.idx === idxAntes) { pausa = { tipo: "fim-calendario" }; break; }
    const noDia = chegada(dataAntes);
    if (novas.length) { pausa = pausaDecisao(novas[0], "decisao"); break; }
    if (noDia) { pausa = noDia; break; }
    if (destino === "evento") {
      const n0 = (CAREER.newsFeed || [])[0], a0 = (CAREER.notifications || [])[0];
      if (n0 && n0 !== noticia0 && n0.mine && !n0.diario) { pausa = { tipo: "evento", titulo: n0.texto }; break; }
      if (a0 && a0 !== aviso0) { pausa = { tipo: "evento", titulo: a0.text }; break; }
      if (passoE.fim) { pausa = { tipo: "semana", titulo: "Nova semana" }; break; }
    }
  }
  dia.carimbar(CAREER);
  garantirHoje(CAREER);
  semana.pagarBonusDeJogos();
  avaliarPromessas(); // SEMANA-001 (R09)
  // SEMANA-001 (D2): os atributos do elenco acompanham o treino e a evolução.
  atributos.sincronizarElenco(CAREER);
  if (estado.LACUNAS.foraDePosicao) posicoes.garantirElenco(CAREER.squad); // POSICOES-001
  const resumo = giros.length ? ponteResumoSemana(antes, giros, { amistososPerdidos: 0, amistoso: null }) : null;
  return { pausa, resumo, etapas };
}

export function ponteFotoSemana() {
  const CAREER = carreiraAtual();
  return {
    condicao: new Map(CAREER.squad.map((p) => [p.id, p.condition == null ? 100 : p.condition])),
    janela: transferWindowStatus(CAREER.currentRound).open,
    caixa: CAREER.finances.cash,
  };
}

export function ponteResumoSemana(antes, giros, extra) {
  const CAREER = carreiraAtual();
  const ok = giros.filter(Boolean);
  const soma = (k) => ok.reduce((t, r) => t + (r[k] || 0), 0);
  const treinadas = ok.filter((r) => r.phase !== "ferias").length;
  const sessoes = CAREER.trainingPlan
    .map((e, i) => (i !== treino.TRAINING_GAME_DAY && e && e.foco ? { foco: e.foco, intensidade: e.foco === "descanso" ? null : (e.intensidade || "moderada") } : null))
    .filter(Boolean);
  const jogadores = CAREER.squad.map((p) => {
    const a = antes.condicao.has(p.id) ? antes.condicao.get(p.id) : null;
    const d = p.condition == null ? 100 : p.condition;
    return a == null ? null : { id: p.id, nome: p.name, antes: a, depois: d };
  }).filter(Boolean);
  const media = (k) => (jogadores.length ? Math.round(jogadores.reduce((t, j) => t + j[k], 0) / jogadores.length) : null);
  const win = transferWindowStatus(CAREER.currentRound);
  const week = calendarWeek();
  return {
    semanas: ok.length,
    agora: week ? { fase: CALENDAR_PHASE_LABEL[week.p], semanaDe: calendarDateLabel(week), temJogo: !!week.r } : null,
    treino: treinadas ? { semanas: treinadas, sessoes } : null,
    condicao: { mediaAntes: media("antes"), mediaDepois: media("depois"), jogadores },
    janela: win.open !== antes.janela ? { aberta: win.open, texto: win.open ? `Aberta ${win.closesLabel}` : `Fechada (${win.opensLabel})` } : null,
    salarios: soma("wagePaid"), patrocinio: soma("sponsorIncome"),
    parcelasPagas: soma("installmentsPaid"), parcelasRecebidas: soma("installmentsReceived"),
    caixa: CAREER.finances.cash,
    ...extra,
  };
}

// Início do jogo (decisão do Murilo, 12/11/2026): liga, perna da Copa e
// amistoso só começam com a escalação válida (motor/escalacao.js). O
// pré-jogo oferece "Completar automaticamente" (ponte.completarEscalacao).
// SUBST-001: o que falta resolver antes do jogo seguir (lesão, sem goleiro).
function obrigatoriaPendente() {
  const lm = partidaAtual(), CAREER = carreiraAtual();
  return !!(lm && !lm.finished && subst.pendencias(lm, CAREER.lineup, CAREER.squad).length);
}
const minutoAtual = (lm) => (lm.chunkIndex === 0 ? 0 : LIVE_MATCH_CHUNK_MINUTES[lm.chunkIndex - 1]);
function bloqueioEscalacao() {
  const CAREER = carreiraAtual();
  const b = escalacao.bloqueioInicio(CAREER.lineup, CAREER.squad, CAREER.currentRound);
  return b ? { ok: false, motivo: "escalacao", pendencias: b.pendencias } : null;
}

// Comandos de partida, pós-jogo, semana e temporada da ponte (mesmo texto de window.BRDATA_PONTE).
export const comandosJogo = {
    // opcoes.diario (a v2): a partida só começa no dia do jogo (INICIO-NOTICIAS-001).
    iniciar(opcoes = {}) {
      const CAREER = carreiraAtual();
      if (!ponte.pronta) return { ok: false, motivo: "carregando" };
      if (partidaAtual()) return { ok: false, motivo: "em-andamento" };
      const w = calendarWeek();
      if ((w && !w.r) || CAREER.currentRound > estado.rodadasDaTemporada(CAREER)) return { ok: false, motivo: "sem-jogo" };
      const bloq = bloqueioEscalacao();
      if (bloq) return bloq;
      // INICIO-NOTICIAS-001 (R3): a partida é no dia do jogo. Antes dele, os
      // dias da semana passam um a um pelo diário: com a delegação ligada, a
      // comissão leva o relógio até o jogo; sem ela, o técnico avança antes.
      const relJ = opcoes && opcoes.diario ? dia.relogio(CAREER) : null;
      // No dia do jogo (qualquer período: "Um dia" chega pela manhã), a
      // partida começa e o relógio vai ao período do jogo.
      if (relJ && relJ.dia === dia.DIA_DO_JOGO.dia && relJ.per < dia.DIA_DO_JOGO.per) moverRelogio(CAREER, dia.DIA_DO_JOGO.dia, dia.DIA_DO_JOGO.per);
      else if (relJ && dia.posicao(relJ.dia, relJ.per) < dia.posicao(dia.DIA_DO_JOGO.dia, dia.DIA_DO_JOGO.per)) {
        if (!diario.delegando(CAREER)) return { ok: false, motivo: "antes-do-jogo" };
        const ida = avancarRelogio("partida");
        const chegou = ida.parado === "partida" || (ida.pausa && ida.pausa.tipo === "partida");
        if (!chegou) return { ok: false, motivo: "antes-do-jogo", pausa: ida.pausa || null };
      }
      ponte.ultimo = null; ponte.fim = null; ponte.resumo = null; ponte.posJogo = false; ponte.erroGravacao = null;
      semana.pagarBonusDeJogos(); // SEMANA-001 (R04): bônus atingido na rodada anterior
      avaliarPromessas(); // SEMANA-001 (R09): promessa cumprida ou vencida
      goToMatch();
      return { ok: true, aoVivo: !!partidaAtual() };
    },
    pausar() { if (partidaAtual() && !partidaAtual().finished) { pauseLiveMatch(); delete partidaAtual().pausaMotivo; ponteAvisar(); } }, // pausa manual: sem motivo
    // SUBST-001 (R1, R3): com substituição obrigatória pendente, o jogo não
    // volta (a tela mostra o que falta resolver). Sem pendência, como antes
    // (sem retorno).
    retomar() {
      if (!(partidaAtual() && !partidaAtual().finished && !partidaAtual().halftime)) return;
      if (obrigatoriaPendente()) return { ok: false, motivo: "substituicao-obrigatoria" };
      subst.fecharParada(partidaAtual()); // SUBST-FIFA-001: a bola volta a rolar
      resumeLiveMatch(); ponteAvisar();
    },
    continuarIntervalo() {
      if (!(partidaAtual() && partidaAtual().halftime)) return;
      if (obrigatoriaPendente()) return { ok: false, motivo: "substituicao-obrigatoria" };
      continueFromHalftime();
    },
    // SUBST-001 (R2): sem substituição ou sem reserva, o lesionado sai e o time segue com 10.
    sairSemTroca(id) {
      const CAREER = carreiraAtual();
      const lm = partidaAtual();
      if (!lm || lm.finished) return { ok: false, motivo: "sem-partida" };
      const erro = subst.sairSemTroca(lm, CAREER.lineup, CAREER.squad, id, MAX_SUBS_PER_MATCH);
      if (erro) return { ok: false, motivo: erro };
      const p = CAREER.squad.find((x) => x.id === id);
      lm.events.push({ type: "desfalque", player: p ? p.name : "", minute: minutoAtual(lm), mine: true });
      desenharPartida(); ponteAvisar();
      return { ok: true };
    },
    // SUBST-001 (R4): sem substituição ou sem goleiro no banco, um jogador de linha vai para o gol.
    irParaOGol(id) {
      const CAREER = carreiraAtual();
      const lm = partidaAtual();
      if (!lm || lm.finished) return { ok: false, motivo: "sem-partida" };
      const erro = subst.irParaOGol(lm, CAREER.lineup, CAREER.squad, id, MAX_SUBS_PER_MATCH);
      if (erro) return { ok: false, motivo: erro };
      const p = CAREER.squad.find((x) => x.id === id);
      lm.events.push({ type: "goleiro_improvisado", player: p ? p.name : "", minute: minutoAtual(lm), mine: true });
      desenharPartida(); ponteAvisar();
      return { ok: true };
    },
    velocidade(v) { if (partidaAtual()) { partidaAtual().speed = v === 2 ? 2 : 1; ajustarRitmoDoBloco(); ponteAvisar(); } },
    pularParaFim() { if (partidaAtual() && !partidaAtual().finished) skipLiveMatch(); },
    substituir(saiId, entraId) {
      const CAREER = carreiraAtual();
      const lm = partidaAtual();
      if (!lm || lm.finished) return { ok: false, motivo: "sem-partida" };
      if (lm.subsUsed >= MAX_SUBS_PER_MATCH + lm.subsBonus) return { ok: false, motivo: "sem-substituicoes" };
      if (!CAREER.lineup.starters.includes(saiId)) return { ok: false, motivo: "nao-esta-em-campo" };
      // EXPULSAO (17/11): expulso não pode ser substituído — a vaga fica vazia.
      if (partida.EXPULSAO.ativa && (lm.expulsos || []).includes(saiId)) return { ok: false, motivo: "expulso" };
      if ((lm.foraSemTroca || []).includes(saiId)) return { ok: false, motivo: "fora-de-campo" }; // SUBST-001
      const entra = CAREER.squad.find((p) => p.id === entraId);
      if (!entra || !CAREER.lineup.bench.includes(entraId) || entra.status !== "ok") return { ok: false, motivo: "reserva-indisponivel" };
      // SUBST-FIFA-001 (Regra 3): quem saiu não volta; no máximo 3 paradas.
      if (subst.foiSubstituido(lm, entraId)) return { ok: false, motivo: "ja-substituido", mensagem: `${entra.name} já saiu deste jogo e não pode voltar.` };
      if (!subst.podeTrocarAgora(lm)) return { ok: false, motivo: "sem-paradas", mensagem: "As 3 paradas para substituição já foram usadas. Só dá para trocar no intervalo, se ele ainda não passou." };
      // SUBST-001: o único goleiro em campo só sai para outro goleiro.
      if (partida.SUBST.ativa && entra.group !== "G") {
        const sai = CAREER.squad.find((p) => p.id === saiId);
        const goleiros = subst.emCampo(lm, CAREER.lineup, CAREER.squad).filter((p) => p.group === "G" && (p.status || "ok") === "ok");
        if (sai && sai.group === "G" && (sai.status || "ok") === "ok" && goleiros.length === 1 && goleiros[0].id === saiId) return { ok: false, motivo: "sem-goleiro" };
      }
      const wasHalftime = !!lm.halftime;
      pauseLiveMatch(); // o que abrir o modal fazia
      const erroTroca = applyLiveSub(lm, saiId, entraId);
      if (erroTroca) { ponteAvisar(); return { ok: false, motivo: erroTroca }; }
      desenharPartida();
      resumeLiveMatch();
      if (!wasHalftime) pauseLiveMatch();
      ponteAvisar();
      return { ok: true };
    },
    aplicarTatica({ formacao, eixos }) {
      const CAREER = carreiraAtual();
      const lm = partidaAtual();
      if (!lm || lm.finished) return { ok: false, motivo: "sem-partida" };
      if (!FORMATIONS[formacao]) return { ok: false, motivo: "formacao-invalida" };
      const wasHalftime = !!lm.halftime;
      pauseLiveMatch(); // o que abrir o modal fazia
      // Os 4 eixos como o modal os montava: o valor pedido (1 a 5) ou o atual
      // (3 se faltar).
      const axes = {};
      TACTIC_AXES.forEach((ax) => {
        const v = eixos && eixos[ax.id];
        axes[ax.id] = v >= 1 && v <= 5 ? Math.round(v) : (CAREER.lineup.tactics[ax.id] || 3);
      });
      applyLiveTactics(lm, formacao, axes);
      resumeLiveMatch();
      if (!wasHalftime) pauseLiveMatch();
      ponteAvisar();
      return { ok: true };
    },
    // CONSELHO-INTERVALO (16/11): a comissão opina no intervalo; aplicar
    // usa as mesmas operações da partida ao vivo e segue no intervalo.
    conselhoIntervalo() {
      const lm = partidaAtual();
      if (!lm || lm.finished) return { ok: false, motivo: "sem-partida" };
      return conselho.conselhosDoIntervalo(lm);
    },
    aplicarConselho(categoria, chave) {
      const lm = partidaAtual();
      if (!lm || lm.finished) return { ok: false, motivo: "sem-partida" };
      const r = conselho.aplicarConselho(lm, categoria, chave);
      if (r.ok) { desenharPartida(); ponteAvisar(); }
      return r;
    },
    descartar() {
      if (partidaAtual()) return { ok: false, motivo: "em-andamento" };
      ponte.ultimo = null; ponte.fim = null; ponte.resumo = null; ponte.posJogo = false; ponte.erroGravacao = null;
      ponteAvisar();
      return { ok: true };
    },
    iniciarPosJogo() {
      if (!ponte.resumo || ponte.posJogo) return { ok: false, motivo: "sem-resumo" };
      if (!ponte.fim || !ponte.fim.salvo) return { ok: false, motivo: "nao-salvo" };
      ponte.seq = { resumo: ponte.resumo, feitas: new Set() };
      return { ok: true, ...ponteEtapaPosJogo() };
    },
    posJogo() { return ponteEtapaPosJogo(); },
    concluirEtapa(nome) {
      if (!ponte.seq || !["noticias", "resultados"].includes(nome)) return { ok: false, motivo: "etapa-invalida" };
      ponte.seq.feitas.add(nome);
      return { ok: true, ...ponteEtapaPosJogo() };
    },
    async responderColetiva(letra) {
      // Fase 7: também a coletiva avulsa (renovação recusada), sem
      // sequência de pós-jogo.
      if (!coletivaPendente()) return { ok: false, motivo: "sem-coletiva" };
      const { entry, roundPlayed } = coletivaPendente();
      let efeito = null;
      if (letra != null) {
        efeito = applyPressEffects(entry, roundPlayed, letra);
        if (!efeito) return { ok: false, motivo: "resposta-invalida" };
      }
      definirColetivaPendente(null);
      if (ponte.seq) ponte.seq.feitas.add("coletiva");
      const salvo = efeito ? await ambiente.persistir() : true;
      if (!salvo) return { ok: false, motivo: ponte.erroGravacao || "falha" };
      return { ok: true, reputacao: efeito ? efeito.repDelta : null, moral: efeito ? efeito.moralDelta : null, ...ponteEtapaPosJogo() };
    },
    iniciarPernaCopa() {
      if (!ponte.seq) return { ok: false, motivo: "sem-pos-jogo" };
      if (partidaAtual()) return { ok: false, motivo: "em-andamento" };
      const bloq = bloqueioEscalacao();
      if (bloq) return bloq;
      ponte.ultimo = null; ponte.fim = null; ponte.resumo = null; ponte.erroGravacao = null;
      ponte.seq.feitas.add("copa");
      if (!maybeStartPendingCupLegLive()) return { ok: false, motivo: "sem-copa" };
      return { ok: true, aoVivo: !!partidaAtual() };
    },
    async responderProposta(decisao) {
      const CAREER = carreiraAtual();
      if (!ponte.seq) return { ok: false, motivo: "sem-pos-jogo" };
      if (!CAREER.pendingOffer) { ponte.seq.feitas.add("proposta"); return { ok: true, ...ponteEtapaPosJogo() }; }
      if (decisao === "aceitar") acceptOffer();
      else if (decisao === "recusar") declineOffer();
      else if (decisao !== "depois") return { ok: false, motivo: "decisao-invalida" };
      ponte.seq.feitas.add("proposta");
      const salvo = decisao === "depois" ? true : await ambiente.persistir();
      if (!salvo) return { ok: false, motivo: ponte.erroGravacao || "falha" };
      return { ok: true, ...ponteEtapaPosJogo() };
    },
    encerrarPosJogo() {
      if (partidaAtual()) return { ok: false, motivo: "em-andamento" };
      ponte.seq = null; ponte.ultimo = null; ponte.fim = null; ponte.resumo = null; ponte.posJogo = false; ponte.erroGravacao = null;
      definirColetivaPendente(null); estado.definirResumoDaRodada(null);
      ponteAvisar();
      return { ok: true };
    },
    async avancarSemana(ateJogo, opcoes) {
      const CAREER = carreiraAtual();
      if (!ponte.pronta || !CAREER) return { ok: false, motivo: "carregando" };
      if (partidaAtual()) return { ok: false, motivo: "em-andamento" };
      const w = calendarWeek();
      if (!w || w.r || CAREER.currentRound > estado.rodadasDaTemporada(CAREER)) return { ok: false, motivo: "sem-semana" };
      const fr = friendlySlotThisWeek();
      if (!ateJogo && fr && (!fr.optional || fr.opp)) return { ok: false, motivo: "amistoso" };
      // MUNDO-001 (M9c/M10d): o jogo da copa continental da semana não trava a
      // semana: a v2 o oferece antes (CTA do Início); avançando sem jogar, ele
      // é simulado como os da CPU. Com opcoes.copas (a v2), "até o jogo" para
      // também na semana do jogo continental.
      const continental = () => !!(opcoes && opcoes.copas) && !!pendenteContinental(CAREER);
      if (ponte.avancando) return { ok: false, motivo: "em-andamento" };
      ponte.avancando = true;
      try {
        const antes = ponteFotoSemana();
        const giros = [];
        let perdidos = 0;
        do {
          const skipped = friendlySlotThisWeek();
          if (skipped) { if (!skipped.optional || skipped.opp) perdidos++; skipped.played = true; }
          const r = runCalendarOffWeek();
          if (!r) break;
          giros.push(r);
        } while (ateJogo && !(calendarWeek() || {}).r && !continental() && giros.length < 60);
        const resumo = ponteResumoSemana(antes, giros, { amistososPerdidos: perdidos, amistoso: null });
        const salvo = await ambiente.persistir();
        if (salvo) desenharTudo();
        return salvo ? { ok: true, resumo } : { ok: false, motivo: ponte.erroGravacao || "falha" };
      } finally {
        ponte.avancando = false;
      }
    },
    // SEMANA-001 (R01, D1): o relógio diário. destino: "evento" (até a
    // próxima novidade relevante), "dia" (amanhã de manhã), "partida" (até o
    // dia do jogo) ou "data" (opcoes.data, AAAA-MM-DD). Para antes: de
    // decisão nova, no prazo de uma decisão aberta, no amistoso obrigatório,
    // no jogo da copa continental e no dia do jogo da liga. Nada expira
    // sozinho; a semana roda nas mesmas etapas e na mesma ordem de sempre.
    async avancarAte(destino = "evento", opcoes = {}) {
      const CAREER = carreiraAtual();
      if (!ponte.pronta || !CAREER) return { ok: false, motivo: "carregando" };
      if (partidaAtual()) return { ok: false, motivo: "em-andamento" };
      if (!calendarWeek() || CAREER.currentRound > estado.rodadasDaTemporada(CAREER)) return { ok: false, motivo: "sem-semana" };
      if (!["evento", "dia", "partida", "data"].includes(destino)) return { ok: false, motivo: "destino-invalido" };
      if (destino === "data" && opcoes.data != null && !/^\d{4}-\d{2}-\d{2}$/.test(String(opcoes.data))) return { ok: false, motivo: "data-invalida" };
      if (ponte.avancando) return { ok: false, motivo: "em-andamento" };
      ponte.avancando = true;
      try {
        let r = avancarRelogio(destino, opcoes);
        // DIARIO-RITMO-004 (R3): "Um dia" passa direto pelos dias sem
        // decisão (entrada livre), até um dia com decisão, jogo ou pausa.
        for (let k = 0; destino === "dia" && !r.parado && !r.pausa && k < 14; k++) {
          const e = diario.entradaDe(CAREER, dia.relogio(CAREER).data);
          if (!e || !e.livre || e.jogo) break;
          const n = avancarRelogio("dia");
          if (n.parado) break;
          r = { ...n, resumo: n.resumo || r.resumo, etapas: (r.etapas || 0) + (n.etapas || 0) };
        }
        if (r.parado) {
          // O destino guardado de "Até uma data" (R1) é gravado mesmo parado.
          if (r.parado === "data-chegou") await ambiente.persistir();
          return { ok: false, motivo: r.parado, pausa: r.pausa || null, relogio: dia.relogio(CAREER) };
        }
        const salvo = await ambiente.persistir();
        if (salvo) desenharTudo();
        return salvo ? { ok: true, pausa: r.pausa, relogio: dia.relogio(CAREER), resumo: r.resumo, etapas: r.etapas } : { ok: false, motivo: ponte.erroGravacao || "falha" };
      } finally {
        ponte.avancando = false;
      }
    },
    // "Deixar para depois": o prazo da decisão vai 7 dias adiante.
    async adiarDecisao(chave) {
      const CAREER = carreiraAtual();
      const rel = CAREER && dia.relogio(CAREER);
      if (!rel) return { ok: false, motivo: "sem-semana" };
      const prazo = dia.adiarPrazo(CAREER, String(chave || ""), rel.data);
      if (!prazo) return { ok: false, motivo: "sem-decisao" };
      ocorrencias.adiar(CAREER, String(chave || ""), prazo);
      // INICIO-NOTICIAS-001: adiar a decisão real do dia fecha o dia (sem
      // isso, o Início seguia pedindo a decisão até a próxima abertura).
      diario.atualizar(CAREER, rel.data, rel.per);
      const salvo = await ambiente.persistir();
      return salvo ? { ok: true, prazo } : { ok: false, motivo: ponte.erroGravacao || "falha" };
    },
    // INICIO-NOTICIAS-001 (R3): o diário do clube. garantirDia cria a
    // entrada de hoje (uma vez por data) e grava só quando criou algo.
    async garantirDia() {
      const CAREER = carreiraAtual();
      if (!ponte.pronta || !CAREER) return { ok: false, motivo: "carregando" };
      if (!dia.relogio(CAREER)) return { ok: false, motivo: "sem-semana" };
      const rel = dia.relogio(CAREER);
      const antes = diario.fechado(CAREER, rel.data) && !!diario.entradaDe(CAREER, rel.data);
      const sincronizou = fecharDecisoesResolvidas(CAREER); // BUG-DIA-PROPOSTA: destrava o save que ficou preso
      const { entrada, criada } = garantirHoje(CAREER);
      const mudou = criada || sincronizou || (!antes && diario.fechado(CAREER, rel.data));
      if (mudou) { const salvo = await ambiente.persistir(); if (!salvo) return { ok: false, motivo: ponte.erroGravacao || "falha" }; }
      return { ok: true, criada, mudou, entrada };
    },
    // Responde a decisão do dia (uma vez só; toque duplo não repete o efeito).
    async responderDia(opcao) {
      const CAREER = carreiraAtual();
      const rel = CAREER && dia.relogio(CAREER);
      if (!rel) return { ok: false, motivo: "sem-semana" };
      if (ponte.avancando) return { ok: false, motivo: "em-andamento" };
      const r = diario.responder(CAREER, rel.data, String(opcao || ""), "tecnico", { per: rel.per, exec: execDoDiario(CAREER) });
      if (!r.ok) return r;
      const salvo = await ambiente.persistir();
      return salvo ? { ok: true, resposta: r.resposta } : { ok: false, motivo: ponte.erroGravacao || "falha" };
    },
    // Delegação de rotinas à comissão (Mais → Preferências). Fica no save.
    async definirDelegacao(sim) {
      const CAREER = carreiraAtual();
      if (!CAREER) return { ok: false, motivo: "carregando" };
      diario.definirDelegacao(CAREER, !!sim);
      const salvo = await ambiente.persistir();
      return salvo ? { ok: true, delegar: !!sim } : { ok: false, motivo: ponte.erroGravacao || "falha" };
    },
    // MUNDO-001 (M9c): o jogo do técnico nas copas continentais na semana.
    jogoContinental() {
      const CAREER = carreiraAtual();
      const g = estado.ganchosMundo.continental;
      return CAREER && g ? pendenteContinental(CAREER) : null;
    },
    async iniciarJogoContinental() {
      const CAREER = carreiraAtual();
      const g = estado.ganchosMundo.continental;
      if (!ponte.pronta || !CAREER) return { ok: false, motivo: "carregando" };
      if (partidaAtual()) return { ok: false, motivo: "em-andamento" };
      if (!g || !pendenteContinental(CAREER)) return { ok: false, motivo: "sem-jogo" };
      const bloq = bloqueioEscalacao();
      if (bloq) return bloq;
      // Elencos do adversário de fora: ambiente.elencosDoMundo (testes) ou a rota do servidor.
      const buscar = async (url) => { const r = await fetch(url, { credentials: "same-origin" }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
      const prep = await g.preparar(CAREER, buscar);
      if (!prep.ok) return { ok: false, motivo: prep.motivo || "sem-jogo" };
      ponte.ultimo = null; ponte.fim = null; ponte.resumo = null; ponte.posJogo = false; ponte.erroGravacao = null;
      startContinentalLive({ ...prep.jogo, nomeFase: pendenteContinental(CAREER).nomeFase });
      return { ok: true, aoVivo: !!partidaAtual() };
    },
    async escolherAmistoso(clubId) {
      const slot = friendlySlotThisWeek();
      if (!slot) return { ok: false, motivo: "sem-amistoso" };
      if (!slot.invites.includes(String(clubId))) return { ok: false, motivo: "convite-invalido" };
      slot.opp = String(clubId);
      const salvo = await ambiente.persistir();
      return salvo ? { ok: true } : { ok: false, motivo: ponte.erroGravacao || "falha" };
    },
    iniciarAmistoso() {
      const CAREER = carreiraAtual();
      if (!ponte.pronta || !CAREER) return { ok: false, motivo: "carregando" };
      if (partidaAtual()) return { ok: false, motivo: "em-andamento" };
      const slot = friendlySlotThisWeek();
      if (!slot || (slot.optional && !slot.opp)) return { ok: false, motivo: "sem-amistoso" };
      const bloq = bloqueioEscalacao();
      if (bloq) return bloq;
      ponte.ultimo = null; ponte.fim = null; ponte.resumo = null; ponte.posJogo = false; ponte.erroGravacao = null;
      ponte.semana = null;
      ponte.antesSemana = ponteFotoSemana();
      startFriendlyLive(slot);
      return { ok: true, aoVivo: !!partidaAtual() };
    },
    resumoSemana() { return ponte.semana || null; },
    async proximaTemporada() {
      const CAREER = carreiraAtual();
      if (!CAREER || CAREER.currentRound <= estado.rodadasDaTemporada(CAREER)) return { ok: false, motivo: "temporada-em-andamento" };
      if (ponte.avancando) return { ok: false, motivo: "em-andamento" };
      ponte.avancando = true;
      try {
        const r = await advanceSeason();
        if (!r) return { ok: false, motivo: "temporada-em-andamento" };
        const salvo = await ambiente.persistir();
        if (!salvo) return { ok: false, motivo: ponte.erroGravacao || "falha" };
        desenharTudo();
        if (r.dismissed) {
          const t = CAREER.careerTotals || {};
          const titulos = (CAREER.seasonAwards || []).reduce((n, a) => n + countTitlesThisSeason(a), 0);
          return { ok: true, demitido: true, clube: CAREER.clubName, ano: r.finishedYear, posicao: r.finishedPos, meta: r.finishedGoal ? r.finishedGoal.label : null, seguidas: r.streak,
            passagem: { jogos: t.j || 0, vitorias: t.v || 0, titulos } };
        }
        const mine = r.promotionRelegation ? humanDivisionMove(r.promotionRelegation) : null;
        return {
          ok: true, demitido: false, ano: r.newYear, anoAnterior: r.finishedYear, posicao: r.finishedPos,
          metaAnterior: r.finishedGoal ? r.finishedGoal.label : null, metaBatida: !!r.goalWasMet,
          envelhecidos: CAREER.squad.length, saidas: r.humanRenewal.leavingNames.slice(),
          novosBase: r.humanRenewal.newBaseCount, contratacoes: r.humanRenewal.newPrincipalCount,
          divisao: mine ? { texto: mine.text, subiu: !!mine.positive } : null,
          meta: r.newGoal ? r.newGoal.label : null, teto: CAREER.finances.wageCap, caixa: CAREER.finances.cash,
          propostas: (CAREER.clubProposals || []).length,
        };
      } finally {
        ponte.avancando = false;
      }
    },
    async recusarPropostaClube() {
      const CAREER = carreiraAtual();
      if (!CAREER || !(CAREER.clubProposals || []).length) return { ok: false, motivo: "sem-proposta" };
      CAREER.clubProposals = CAREER.clubProposals.slice(1);
      const salvo = await ambiente.persistir();
      return salvo ? { ok: true } : { ok: false, motivo: ponte.erroGravacao || "falha" };
    },
};
