/* ===================================================================
   MOTOR — SEMANA (plano "sem página escondida", etapa C2, 09/11)
   -------------------------------------------------------------------
   A semana sem jogo e tudo o que ela resolve, extraído de carreira.js
   sem mudar regra nem texto (os comentários de cada regra continuam
   junto dos atalhos em carreira.js):
   - calendário (semana atual, fase, janela, virada de mês com folha,
     comissão, olheiros, patrocínio e cota de TV);
   - treino semanal, recuperação, volta de lesão;
   - obras do estádio e missões de olheiro (base e Mercado);
   - mercado da CPU, propostas recebidas, suas propostas (com
     concorrência e contraproposta), anúncios e parcelas;
   - extrato e histórico de transferências.

   Lê e grava a carreira atual do módulo de estado (motor/estado.js).
   Não chama a tela (decisões de 09/11): avisos viram o evento "aviso"
   e a coletiva depois de uma contratação grande vira o evento
   "coletiva" (motor/eventos.js); a página antiga mostra os dois como
   sempre. Nomes de jogador, sorteio por chave e o ano da temporada real
   vêm do ambiente (dados do mundo real, definirAmbiente).
=================================================================== */
import { marcarOrigem } from "./escalacao.js";
import * as treinoInd from "./treinoindividual.js";
import * as posicoes from "./posicoes.js";
import { LACUNAS, carreiraAtual, ligaAtual, todosTimes, timePorId, forcaMediaDoElenco, PARIDADE_CPU, rodadasDaTemporada, ganchosMundo } from "./estado.js";
import { emitir } from "./eventos.js";
import { pushNotification, ensureObjectivesFresh, bumpObjective } from "./registro.js";
import { fmtBRL, abbreviateName } from "./texto.js";
import { sortRows } from "./tabela.js";
import * as financas from "./financas.js";
import * as mercado from "./mercado.js";
import * as treino from "./treino.js";
import * as temporada from "./temporada.js";
import * as economia from "./economia.js";
import * as banco from "./banco.js";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

// ---------- Ambiente: dados do mundo real (data.js e a API) ----------
// Também lido pelo fechamento da rodada (motor/fechamento.js, etapa C3).
export const ambiente = { primeirosNomes: [], sobrenomes: [], rngDaChave: null, temporadaReal: () => new Date().getFullYear(), contaCriadaEm: () => null };
let ambientePronto = false;
export function definirAmbiente(a) { Object.assign(ambiente, a); ambientePronto = true; }
export function temAmbiente() { return ambientePronto; }

// Avisos de tela viram o evento "aviso" (texto solto ou título e detalhe).
export function avisar(input, opts) {
  const tipo = opts && opts.type ? opts.type : null;
  // Duração própria do aviso (ex.: recusa de empréstimo, 5 s); sem ela, a da tela.
  const extra = opts && opts.durationMs ? { duracaoMs: opts.durationMs } : {};
  if (typeof input === "string") emitir("aviso", { texto: input, tipo, ...extra });
  else emitir("aviso", { titulo: input.title, detalhe: input.detail, tipo, ...extra });
}

// Mesmos atalhos de carreira.js para regras de outros módulos.
const teamById = (id) => timePorId(id);
const squadAvgOverallOf = (clubId) => forcaMediaDoElenco(clubId);
const sortedStandings = () => sortRows(carreiraAtual().standings);
const wageBillOf = (squad) => financas.wageBill(squad);
// ECON-001b: o prospecto do olheiro nasce na escala do seu clube (economia v2).
const computeContractFields = (overall, age, potential, rng, grupo = null) => temporada.computeContractFields(overall, age, potential, rng, ambiente.temporadaReal(), economia.escalaDe(carreiraAtual(), carreiraAtual() && carreiraAtual().clubId), grupo);
const youthPotentialRoll = (rng, bonus) => temporada.youthPotentialRoll(rng, bonus);

export const SUBPOS_LABEL = { GOL: "Goleiro", DEF: "Defensor", MEI: "Meio-campo", ATA: "Atacante" };

export function subPositionOf(p) {
  return { G: "GOL", D: "DEF", M: "MEI", F: "ATA" }[p.group] || "DEF";
}

// PARIDADE-CPU · E3 (D2, decisão do Murilo 20/11 "Guardado por clube"): o
// caixa de cada clube da CPU fica no save (CAREER.caixaCpu, por id). Nasce no
// "normal" do porte (mercado.caixaNormal: 6 tetos de folha) na primeira vez
// que o dinheiro do clube se mexe; a folha continua derivada do elenco. Transferências
// mexem nos dois lados (inclusive com você); na virada, as receitas da
// temporada menos a folha levam o caixa metade do caminho até o normal.
// Ler não grava: sem caixa guardado, devolve o normal de hoje; o caixa só
// entra no save na primeira movimentação (moverCaixaCpu).
export function caixaDaCpu(clubId) {
  const CAREER = carreiraAtual();
  const id = String(clubId);
  if (!PARIDADE_CPU.financas || id === String(CAREER.clubId)) return null;
  const guardado = CAREER.caixaCpu && CAREER.caixaCpu[id];
  return guardado != null ? guardado : mercado.clubBudget({ squad: leagueSquadFor(id) }).cash;
}
export function moverCaixaCpu(clubId, valor) {
  const atual = caixaDaCpu(clubId);
  if (atual == null || !valor) return;
  const CAREER = carreiraAtual();
  CAREER.caixaCpu = CAREER.caixaCpu || {};
  CAREER.caixaCpu[String(clubId)] = Math.round(atual + valor);
}
export const CAIXA_CPU_REVERSAO = 0.5;
export function viradaDoCaixaCpu() {
  const CAREER = carreiraAtual();
  if (!PARIDADE_CPU.financas || !CAREER.caixaCpu) return;
  Object.keys(CAREER.caixaCpu).forEach((id) => {
    const sq = leagueSquadFor(id);
    if (!sq.length) { delete CAREER.caixaCpu[id]; return; } // saiu das divisões com elenco (caiu para a D)
    // ECON-001b: na economia v2, o normal é o caixa da base financeira do clube.
    const eco = economia.economiaV2(CAREER) && CAREER.economia.escalas[id];
    // SAF-001: o clube da CPU que virou SAF tem, enquanto durar o aporte, o
    // normal acrescido da parcela anual do dono (sem isso a volta ao normal
    // comeria metade do aporte na mesma virada).
    const s = CAREER.saf && CAREER.saf[id];
    const aporte = s && (s.pagas || 0) + (s.retidas || 0) < (s.total || 10) ? s.parcela || 0 : 0;
    const normal = (eco && eco[2] ? eco[2] : mercado.clubBudget({ squad: sq }).cash) + aporte;
    CAREER.caixaCpu[id] = Math.round(CAREER.caixaCpu[id] + CAIXA_CPU_REVERSAO * (normal - CAREER.caixaCpu[id]));
  });
}

// PARIDADE-CPU · E3, PR2 (decisão do Murilo 20/11, "Libera excedente antes"):
// os elencos da CPU nascem cheios (26), e a regra de vaga travava o mercado
// CPU × CPU e as propostas da CPU pelos seus jogadores. Agora o clube cheio
// pode comprar se tiver um excedente: um reserva com a posição coberta sem
// ele (o pior, e o mais velho no empate). Quando o reforço chega, o
// excedente é dispensado para a lista de agentes livres (decisão "Lista de
// agentes livres": CAREER.agentesLivres, até 40, os mais antigos saem).
export function excedenteDoElenco(clubId) {
  const sq = leagueSquadFor(clubId);
  const cob = mercado.MER_PARAMETROS.coberturaMinima;
  const cands = sq.filter((p) => p.onLoanFromClubId == null && mercado.papelNoElenco(p, sq) === "reserva"
    && sq.filter((x) => x.group === p.group && x !== p).length >= (cob[p.group] || 1));
  return cands.sort((a, b) => ((a.overall || 0) - (b.overall || 0)) || ((b.age || 0) - (a.age || 0)) || String(a.id).localeCompare(String(b.id)))[0] || null;
}
export function temVagaCpu(clubId) {
  if (leagueSquadFor(clubId).length < maxSquadSizeFor(clubId)) return true;
  return !!PARIDADE_CPU.mercado && !!excedenteDoElenco(clubId);
}
export const AGENTES_LIVRES_MAX = 40;
// ECON-002 (v7): a lista já nasce com 16; o teto menor segura o tamanho do
// save (limite de 768 KB), que numa carreira longa já anda perto do limite.
export const AGENTES_LIVRES_MAX_V7 = 32;
export function limiteDeAgentesLivres(CAREER) { return CAREER && CAREER.economia && CAREER.economia.versao >= 7 ? AGENTES_LIVRES_MAX_V7 : AGENTES_LIVRES_MAX; }
// ECON-002 (v7, C5): a lista de agentes livres nasce com o excedente dos
// elencos cheios da CPU (o reserva com a posição coberta sem ele), um por
// clube, até AGENTES_LIVRES_INICIAIS, na ordem dos ids (determinístico). Sem
// isso a lista começava vazia e o clube pequeno não tinha a alternativa
// "agente livre" na primeira janela.
export const AGENTES_LIVRES_INICIAIS = 16;
export function semearAgentesLivres(CAREER, ids) {
  const antes = (CAREER.agentesLivres || []).length;
  for (const id of [...ids].map(String).sort()) {
    if ((CAREER.agentesLivres || []).length - antes >= AGENTES_LIVRES_INICIAIS) break;
    if (id === String(CAREER.clubId) || !CAREER.leagueSquads || !CAREER.leagueSquads[id]) continue;
    if (leagueSquadFor(id).length < maxSquadSizeFor(id)) continue;
    const p = excedenteDoElenco(id);
    if (p) dispensarParaAgentesLivres(id, p, { silencioso: true });
  }
  return (CAREER.agentesLivres || []).length - antes;
}
export function dispensarParaAgentesLivres(clubId, p, { silencioso = false } = {}) {
  const CAREER = carreiraAtual();
  const sq = leagueSquadFor(clubId);
  const i = sq.indexOf(p);
  if (i < 0) return false;
  sq.splice(i, 1);
  CAREER.agentesLivres = CAREER.agentesLivres || [];
  CAREER.agentesLivres.push({ ...p, status: p.status === "suspenso" ? "ok" : p.status, livreDesde: { temporada: CAREER.seasonYear, rodada: CAREER.currentRound }, ultimoClube: String(clubId) });
  while (CAREER.agentesLivres.length > limiteDeAgentesLivres(CAREER)) CAREER.agentesLivres.shift();
  if (!silencioso) pushTransferLog(`${teamById(clubId).name} dispensou ${p.name}, que está livre no mercado.`, CAREER.currentRound);
  return true;
}
// Todo jogador que chega a um elenco da CPU passa por aqui.
export function entrarNoElencoCpu(clubId, p) {
  const CAREER = carreiraAtual();
  const id = String(clubId);
  if (PARIDADE_CPU.mercado && leagueSquadFor(id).length >= maxSquadSizeFor(id)) {
    const ex = excedenteDoElenco(id);
    if (ex) dispensarParaAgentesLivres(id, ex);
  }
  (CAREER.leagueSquads[id] = CAREER.leagueSquads[id] || []).push(p);
}

export function marketClub(clubId) {
  const CAREER = carreiraAtual();
  let avg, amb, roster;
  return {
    id: String(clubId),
    get caixa() { return caixaDaCpu(clubId); },
    squad: leagueSquadFor(clubId),
    minSize: minSquadSizeFor(clubId),
    maxSize: maxSquadSizeFor(clubId),
    // Titulares só no seu clube (CPU não tem titular fixo, ver pickCpuXI).
    starters: String(clubId) === String(CAREER.clubId) ? (CAREER.lineup.starters || []) : null,
    // Calculados só quando a regra precisa (mesmo custo de antes).
    get avgOverall() { if (avg === undefined) avg = squadAvgOverallOf(clubId); return avg; },
    get ambition() { if (amb === undefined) amb = clubAmbitionFactor(clubId); return amb; },
    get roster() { if (roster === undefined) roster = squadForClub(clubId); return roster; },
  };
}

export function applyFinanceEntries(entries, round) {
  const CAREER = carreiraAtual();
  entries.forEach((e) => {
    CAREER.finances.cash += e.amount;
    pushLedger(e.type, e.label, e.amount, round);
  });
}

export const MAX_PRINCIPAL = 60;

export function tickStadiumUpgrade() {
  const CAREER = carreiraAtual();
  const st = CAREER.stadium;
  if (!st || !st.pendingUpgrade) return;
  st.pendingUpgrade.roundsLeft -= 1;
  if (st.pendingUpgrade.roundsLeft <= 0) {
    const done = st.pendingUpgrade;
    st.capacityBonus += done.capacityGain;
    st.completed.push(done.id);
    st.pendingUpgrade = null;
    pushTransferLog(`Obra concluída no estádio: ${done.name}.`, CAREER.currentRound);
  }
}

export const MAX_LEAGUE_SQUAD = 26;

export const MIN_LEAGUE_SQUAD = 16;

export const MAX_LEAGUE_SQUAD_OTHER_DIVISION = 16;

export const MIN_LEAGUE_SQUAD_OTHER_DIVISION = 12;

export function leagueSquadFor(clubId) {
  const CAREER = carreiraAtual();
  return (CAREER.leagueSquads && CAREER.leagueSquads[String(clubId)])
    // SERIED-001: elenco de clube da Série D, materializado quando ele cruza
    // com o técnico na Copa (CAREER.elencosSerieD).
    || (CAREER.elencosSerieD && CAREER.elencosSerieD[String(clubId)]) || [];
}

export const TRANSFER_LOG_MAX = 60;

// LACUNAS-001 (G5): cada registro guarda a janela ("2026:1" = início da
// temporada, "2026:2" = meio da temporada); a do meio começa na metade das
// rodadas. Negócio fora da janela fica na última que abriu.
export function janelaDoMercado(CAREER = carreiraAtual(), round = CAREER.currentRound) {
  const metade = Math.floor((rodadasDaTemporada(CAREER) || 38) / 2);
  return `${CAREER.seasonYear}:${(round || 0) > metade ? 2 : 1}`;
}
export function pushTransferLog(text, round) {
  const CAREER = carreiraAtual();
  CAREER.transferLog = CAREER.transferLog || [];
  CAREER.transferLog.unshift(LACUNAS.janela ? { round, text, jan: janelaDoMercado(CAREER, round) } : { round, text });
  if (CAREER.transferLog.length > TRANSFER_LOG_MAX) CAREER.transferLog.length = TRANSFER_LOG_MAX;
}

export function pushLedger(type, label, amount, round) {
  const CAREER = carreiraAtual();
  // Mais recente primeiro, até 60 lançamentos (motor/financas.js, LEDGER_MAX).
  CAREER.financeLedger = financas.addLedgerEntry(CAREER.financeLedger, { round, type, label, amount });
  // ECON-002 (v7): o razão da temporada (reconciliável).
  if (CAREER.razao) financas.lancarNoRazao(CAREER.razao, type, amount);
}
// ECON-002 (v7): migração v6 → v7 (idempotente: só roda com versao 6).
// - abre o razão com o caixa de hoje (sem reescrever saldo nem contratos);
// - TETO-CAIXA cobrava duas vezes: tirava 12× o aumento do caixa ("reserva")
//   e os salários também saíam do caixa todo mês. O reservado da temporada
//   em curso volta ao caixa num ajuste único, rastreável no extrato, e o
//   aumento do teto vira verba de folha autorizada até a virada (das
//   temporadas anteriores não há registro para reconstruir: fica como está).
export function migrarEconomiaV7(CAREER = carreiraAtual()) {
  if (!LACUNAS.economiaV7 || !CAREER || !CAREER.economia || CAREER.economia.versao !== 6) return null;
  CAREER.economia.versao = 7;
  abrirRazao(CAREER);
  const reservado = Math.max(0, (CAREER.finances && CAREER.finances.wageCapBought) || 0);
  let ajuste = 0;
  if (reservado > 0) {
    ajuste = reservado * financas.WAGE_CAP_CASH_MULT;
    CAREER.finances.cash += ajuste;
    pushLedger("ajuste", "Ajuste da economia nova: devolução da reserva para salários (era cobrada em dobro)", ajuste, CAREER.currentRound);
    CAREER.economia.autorizacao = { temporada: CAREER.seasonYear, compras: 0, folhaMensal: reservado, origem: "migracao" };
    CAREER.finances.wageCapBought = 0;
  }
  CAREER.economia.migracoes = [...(CAREER.economia.migracoes || []), { de: 6, para: 7, ajuste, temporada: CAREER.seasonYear, rodada: CAREER.currentRound }];
  return { ajuste };
}
// ECON-002 (v7): abre o razão da temporada (criação, migração e virada).
export function abrirRazao(CAREER = carreiraAtual()) {
  const anterior = CAREER.razao && CAREER.razao.temporada !== CAREER.seasonYear
    ? { temporada: CAREER.razao.temporada, saldoInicial: CAREER.razao.saldoInicial, saldoFinal: financas.saldoDoRazao(CAREER.razao), caixaNoFechamento: CAREER.finances.cash }
    : (CAREER.razao && CAREER.razao.anterior) || null; // só os totais (o save tem limite de tamanho)
  CAREER.razao = { ...financas.novoRazao(CAREER.seasonYear, CAREER.finances.cash), anterior };
  // A folha de abertura de cada clube da CPU (em R$ mil): a base do teto dela
  // na temporada (estadoFinanceiroDaCpu), sem subir a cada contratação.
  if (CAREER.economia) {
    const folhas = {};
    Object.keys(CAREER.leagueSquads || {}).sort().forEach((id) => { if (id !== String(CAREER.clubId)) folhas[id] = Math.round(financas.wageBill(CAREER.leagueSquads[id]) / 1000); });
    CAREER.economia.folhaAbertura = { temporada: CAREER.seasonYear, folhas };
  }
  return CAREER.razao;
}

export const CALENDAR_PHASE_BY_MONTH = ["ferias", "pre", "temporada", "temporada", "temporada", "temporada", "pausa", "temporada", "temporada", "temporada", "temporada", "temporada"];

export const CALENDAR_PHASE_LABEL = { ferias: "Férias", pre: "Pré-temporada", temporada: "Temporada", pausa: "Pausa de julho" };

export const CALENDAR_WINDOW_PHASES = new Set(["ferias", "pre", "pausa"]);

export const MONTH_LONG = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function calendarOn() { const CAREER = carreiraAtual(); return !!(CAREER && CAREER.calendar && Array.isArray(CAREER.calendar.weeks)); }

export function calendarWeek(i) { const CAREER = carreiraAtual(); return calendarOn() ? CAREER.calendar.weeks[i == null ? CAREER.calendar.idx : i] || null : null; }

export function calendarWeekMonth(w) { return Number(w.d.slice(0, 2)) - 1; }

export function calendarTurnKey() { const CAREER = carreiraAtual(); return calendarOn() ? `${CAREER.calendar.year}w${CAREER.calendar.idx}` : String(CAREER.currentRound); }

export function calendarWeekIndexOfRound(round) {
  const CAREER = carreiraAtual();
  return calendarOn() ? CAREER.calendar.weeks.findIndex((w) => w.r === round) : -1;
}

export function syncCalendarToRound() {
  const CAREER = carreiraAtual();
  if (!calendarOn() || CAREER.currentRound > rodadasDaTemporada(CAREER)) return;
  const wi = calendarWeekIndexOfRound(CAREER.currentRound);
  if (wi >= 0 && CAREER.calendar.idx > wi) CAREER.calendar.idx = wi;
}

export function applyCalendarMonthlyFinances(monthIdx) {
  const CAREER = carreiraAtual();
  const m = financas.monthEntries({
    squad: CAREER.squad, staffHired: !!(CAREER.technicalStaff && CAREER.technicalStaff.hired), scouts: CAREER.scouts,
    sponsorship: CAREER.sponsorship, month: MONTH_LONG[monthIdx],
    // ECON-001b: na economia v2, a TV e as despesas vêm da base do clube.
    tvMonthly: economia.economiaV2(CAREER) ? CAREER.economia.clube.tvMensal : CAREER.calendar.tvMonthly,
    despesasMensais: economia.economiaV2(CAREER) ? CAREER.economia.clube.despesasMensais : 0,
  });
  applyFinanceEntries(m.entries, CAREER.currentRound);
  pagarParcelasMensais(CAREER, MONTH_LONG[monthIdx]);
  return { wagePaid: m.wagePaid, sponsorIncome: m.income };
}
// Mercado, etapa 2 (v5): as parcelas mensais das compras (uma por mês, no
// fechamento do mês; o vendedor da CPU recebe a dele) e as a receber.
export function pagarParcelasMensais(CAREER, mes) {
  const restam = [];
  for (const p of CAREER.parcelasMensais || []) {
    CAREER.finances.cash -= p.valor;
    if (p.clubId) moverCaixaCpu(p.clubId, p.valor);
    // BANCO-001 (B5): a parcela do banco sai mesmo sem caixa; numera e,
    // na última, avisa a quitação.
    if (p.banco) {
      const r = banco.registrarParcela(CAREER);
      pushLedger("banco", `${p.label} — parcela ${r ? `${r.numero} de ${r.total}` : ""} (${mes})`, -p.valor, CAREER.currentRound);
      if (r && r.quitado) {
        pushNotification("banco", `Empréstimo bancário quitado: a última das ${r.total} parcelas foi paga.`);
        noticiaDoBanco(CAREER, `${(timePorId(CAREER.clubId) || {}).name || "O clube"} quita o empréstimo bancário depois de ${r.total} meses.`);
      }
      if (p.meses - 1 > 0) restam.push({ ...p, meses: p.meses - 1 });
      continue;
    }
    pushLedger("transferencia", `${p.label} (${mes})`, -p.valor, CAREER.currentRound);
    if (p.meses - 1 > 0) restam.push({ ...p, meses: p.meses - 1 });
  }
  if (CAREER.parcelasMensais) CAREER.parcelasMensais = restam;
  const aReceber = [];
  for (const r of CAREER.recebiveisMensais || []) {
    CAREER.finances.cash += r.valor;
    if (r.clubId) moverCaixaCpu(r.clubId, -r.valor);
    pushLedger("transferencia", `${r.label} (${mes})`, r.valor, CAREER.currentRound);
    if (r.meses - 1 > 0) aReceber.push({ ...r, meses: r.meses - 1 });
  }
  if (CAREER.recebiveisMensais) CAREER.recebiveisMensais = aReceber;
}
// BANCO-001 (B8): notícia do seu clube no feed (como a da SAF).
export function noticiaDoBanco(CAREER, texto) {
  CAREER.newsFeed = [{ type: "banco", mine: true, texto, round: CAREER.currentRound, seasonYear: CAREER.seasonYear }, ...(CAREER.newsFeed || [])];
  if (CAREER.newsFeed.length > 60) CAREER.newsFeed.length = 60; // registro.NEWS_FEED_MAX
}
// O orçamento de transferências usado na temporada (v5); `campo` "vendas":
// o que entrou de vendas na temporada repõe o orçamento.
export function registrarGastoNaTemporada(CAREER, valor, campo = "gasto") {
  if (!economia.economiaV5(CAREER)) return;
  const o = CAREER.economia.orcamento && CAREER.economia.orcamento.temporada === CAREER.seasonYear ? CAREER.economia.orcamento : { temporada: CAREER.seasonYear, gasto: 0 };
  o[campo] = Math.round((o[campo] || 0) + valor);
  CAREER.economia.orcamento = o;
}

export function advanceCalendarWeek() {
  const CAREER = carreiraAtual();
  const cal = CAREER.calendar;
  const prev = calendarWeek();
  if (cal.idx >= cal.weeks.length - 1) return { wagePaid: 0, sponsorIncome: 0 };
  cal.idx += 1;
  const cur = calendarWeek();
  if (CAREER.mundoLeve && ganchosMundo.semanaDoMundo) ganchosMundo.semanaDoMundo(CAREER);
  let money = { wagePaid: 0, sponsorIncome: 0 };
  if (calendarWeekMonth(cur) !== calendarWeekMonth(prev)) money = applyCalendarMonthlyFinances(calendarWeekMonth(cur));
  if (cur.p !== prev.p) {
    const win = CALENDAR_WINDOW_PHASES.has(cur.p);
    // Mercado, etapa 1 (economia v4): na abertura da janela, o valor corrente
    // de cada atleta segue a evolução e a idade (uma vez por janela).
    if (win) economia.atualizarValoresDaJanela(CAREER, `${cal.year}-${cur.d}`);
    pushNotification("calendario", `${CALENDAR_PHASE_LABEL[cur.p]} — ${win ? "janela de transferências aberta" : "janela de transferências fechada (vender continua liberado)"}.`);
  }
  return money;
}

// SEMANA-001 (R01, D1 — relógio diário, decisão do Murilo 16/12/2026): a
// semana sem jogo em etapas com dia e período. A ordem das operações é a
// mesma de antes (o sorteio sai na mesma sequência): rodar todas as etapas
// de uma vez dá exatamente a semana antiga. O que já rodou fica em
// CAREER.relogioDia (motor/dia.js), válido só para a semana atual.
// dia: 0 = segunda … 6 = domingo; per: 0 manhã, 1 tarde, 2 noite.
export const ETAPAS_DA_SEMANA = [
  { id: "treino", dia: 0, per: 0, rotulo: "Treino e recuperação" },
  { id: "obras", dia: 1, per: 1, rotulo: "Obras e olheiros" },
  { id: "mercado", dia: 2, per: 0, rotulo: "Mercado" },
  { id: "respostas", dia: 3, per: 2, rotulo: "Respostas às suas propostas" },
  { id: "vendas", dia: 4, per: 1, rotulo: "Vendas e empréstimos" },
  { id: "virada", dia: 6, per: 2, rotulo: "Fechamento da semana" },
];
function etapaDaSemana(i, week) {
  const CAREER = carreiraAtual();
  const round = CAREER.currentRound;
  if (i === 0) {
    // PARIDADE-CPU · E1a, PR2 (19/11): a semana sem jogo recupera a CPU como
    // recupera o seu elenco (férias: condição cheia; senão, +15).
    const elencosCpu = PARIDADE_CPU.forca ? Object.values(CAREER.leagueSquads || {}) : [];
    if (week.p === "ferias") {
      CAREER.squad.forEach((p) => { p.condition = 100; });
      elencosCpu.forEach((sq) => sq.forEach((p) => { p.condition = 100; }));
    } else {
      // DIARIO-TREINO-005: com o diário, o treino da semana é a decisão do
      // dia (a resposta aplica); o fechamento da semana garante o treino se
      // a decisão não aconteceu. Sem diário (ponte antiga), como sempre.
      if (!CAREER.diario) applyWeeklyTraining();
      CAREER.squad.forEach((p) => { p.condition = clamp((p.condition == null ? 100 : p.condition) + 15, 0, 100); });
      elencosCpu.forEach((sq) => sq.forEach((p) => { p.condition = clamp((p.condition == null ? 100 : p.condition) + 15, 0, 100); }));
    }
    const healOneWeek = (p) => { if (p.status === "contundido" && p.outUntilRound != null && p.outUntilRound >= round) p.outUntilRound -= 1; };
    CAREER.squad.forEach(healOneWeek);
    Object.values(CAREER.leagueSquads || {}).forEach((sq) => sq.forEach(healOneWeek));
    refreshAvailability(round);
  } else if (i === 1) {
    tickStadiumUpgrade();
    tickScoutMissions(round);
  } else if (i === 2) {
    // JANELA-001 (J4): na janela aberta, os acordos chegam antes do mercado da CPU.
    if (ganchos.efetivarAcordos) ganchos.efetivarAcordos(round);
    if (transferWindowStatus(round).open && CAREER.calendar.idx % 2 === 0) {
      simulateAiTransfers(round);
      maybeGenerateOffer(round);
    }
  } else if (i === 3) {
    resolvePendingOffersOutRound(round);
  } else if (i === 4) {
    resolvePendingListingsRound();
    resolveLoanListingsRound(); // EMPRESTIMO-DISPONIVEL
  } else {
    if (week.p !== "ferias") applyWeeklyTraining();
    const installmentsPaid = processPendingInstallments();
    if (installmentsPaid) pushLedger("parcela", "Parcela de contratação", -installmentsPaid, round);
    const installmentsReceived = processPendingReceivables();
    if (installmentsReceived) pushLedger("transferencia", "Parcela de venda", installmentsReceived, round);
    const money = advanceCalendarWeek();
    return { phase: week.p, ...money, installmentsPaid, installmentsReceived };
  }
  return null;
}
// Quantas etapas da semana atual já rodaram (0 sem relógio ou de outra semana).
export function etapasFeitas() {
  const CAREER = carreiraAtual();
  const r = CAREER && CAREER.relogioDia;
  return r && r.wi === CAREER.calendar.idx && r.ano === CAREER.calendar.year ? Math.max(0, Math.min(ETAPAS_DA_SEMANA.length, r.feitos | 0)) : 0;
}
// Roda a próxima etapa da semana sem jogo. Devolve { etapa, fim } — fim é o
// resultado da semana (como runCalendarOffWeek) quando a etapa a fechou.
export function rodarProximaEtapa() {
  const CAREER = carreiraAtual();
  const week = calendarWeek();
  if (!week || week.r) return null;
  const i = etapasFeitas();
  if (i >= ETAPAS_DA_SEMANA.length) return null;
  const { idx, year } = CAREER.calendar;
  const e = ETAPAS_DA_SEMANA[i];
  // O relógio não volta: se já passou da hora da etapa (avanço por dia), fica.
  const r0 = CAREER.relogioDia && CAREER.relogioDia.wi === idx && CAREER.relogioDia.ano === year ? CAREER.relogioDia : null;
  const depois = r0 && r0.dia * 3 + r0.per > e.dia * 3 + e.per;
  CAREER.relogioDia = { ano: year, wi: idx, feitos: i + 1, dia: depois ? r0.dia : e.dia, per: depois ? r0.per : e.per };
  if (r0 && r0.pausas) CAREER.relogioDia.pausas = r0.pausas;
  const fim = etapaDaSemana(i, week);
  // Semana fechada: o relógio volta à segunda de manhã da nova semana (sem o
  // campo — o save da semana inteira fica como era antes do relógio).
  if (fim) delete CAREER.relogioDia;
  return { etapa: e, fim };
}

// SEMANA-001 (R04): paga o bônus por jogos que o atleta atingiu na
// temporada (uma vez); vira a temporada sem atingir, o bônus cai.
export function pagarBonusDeJogos() {
  const CAREER = carreiraAtual();
  let pago = 0;
  for (const p of CAREER.squad || []) {
    const b = p.bonusJogos;
    if (!b) continue;
    if (b.temporada !== CAREER.seasonYear) { delete p.bonusJogos; continue; }
    if ((p.appsSeason ?? p.apps ?? 0) < b.jogos) continue;
    CAREER.finances.cash -= b.valor;
    pushLedger("transferencia", `Bônus por jogos — ${p.name} (${b.clubName || "clube vendedor"})`, -b.valor, CAREER.currentRound);
    pushNotification("proposta", `${abbreviateName(p.name)} chegou a ${b.jogos} jogos: bônus de ${fmtBRL(b.valor)} pago ao ${b.clubName || "clube vendedor"}.`);
    pago += b.valor;
    delete p.bonusJogos;
  }
  return pago;
}

export function runCalendarOffWeek() {
  const week = calendarWeek();
  if (!week || week.r) return null;
  let r;
  do { r = rodarProximaEtapa(); } while (r && !r.fim);
  return r ? r.fim : null;
}

export function transferWindowStatus(round) {
  const CAREER = carreiraAtual();
  // GE-CALENDAR-001 — com calendário, a janela é a FASE do ano (férias,
  // pré-temporada e pausa de julho), não mais um intervalo de rodadas.
  if (calendarOn()) {
    const weeks = CAREER.calendar.weeks;
    const w = mercado.windowByCalendar(weeks, CAREER.calendar.idx, CALENDAR_WINDOW_PHASES);
    if (w.open) return { open: true, closesLabel: `até o fim de ${MONTH_LONG[calendarWeekMonth(weeks[w.lastIdx])]}` };
    return { open: false, opensLabel: w.nextIdx >= 0 ? `reabre em ${MONTH_LONG[calendarWeekMonth(weeks[w.nextIdx])]}` : "reabre em janeiro" };
  }
  return mercado.windowByRound(round);
}

// VENDA-DISPONIVEL: o jogador já pode ser anunciado (ver mercado.revendaLiberada).
export function revendaLiberadaDe(p) {
  const CAREER = carreiraAtual();
  if (!mercado.A_VENDA.ativa || !p || !p.compradoEm) return true;
  return mercado.revendaLiberada(p.compradoEm, calendarOn()
    ? { temporada: CAREER.seasonYear, idx: CAREER.calendar.idx, weeks: CAREER.calendar.weeks, fases: CALENDAR_WINDOW_PHASES }
    : { temporada: CAREER.seasonYear, rodada: CAREER.currentRound });
}

export function marketTeamsPool() {
  const CAREER = carreiraAtual();
  const pool = CAREER.marketScope === "multi" ? todosTimes() : ligaAtual();
  // MUNDO-001 (M8): clubes de outros países trazidos ao save pelo mercado.
  const exterior = CAREER.exterior && CAREER.exterior.clubes ? Object.values(CAREER.exterior.clubes) : [];
  return pool.filter((t) => t.competitionId !== "serie_d").concat(exterior);
}

export function pickRandomOtherClub(excludeId) {
  const pool = marketTeamsPool().filter((t) => String(t.id) !== String(excludeId));
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function isOwnDivisionTeam(teamId) {
  const CAREER = carreiraAtual();
  return Object.prototype.hasOwnProperty.call(CAREER.standings, teamId);
}

export function maxSquadSizeFor(teamId) {
  return isOwnDivisionTeam(teamId) ? MAX_LEAGUE_SQUAD : MAX_LEAGUE_SQUAD_OTHER_DIVISION;
}

export function minSquadSizeFor(teamId) {
  return isOwnDivisionTeam(teamId) ? MIN_LEAGUE_SQUAD : MIN_LEAGUE_SQUAD_OTHER_DIVISION;
}

export function necessidadeScore(candidate, squad, buyingClubId) {
  return mercado.necessidadeScore(candidate, squad, buyingClubId == null ? null : marketClub(buyingClubId));
}

export function financeiroScore(candidate, squad, buyingClubId) {
  return mercado.financeiroScore(candidate, squad, marketClub(buyingClubId));
}

export function clubPositionFactor(clubId) {
  if (!isOwnDivisionTeam(clubId)) return null; // sem tabela — clube de outra divisão
  const ranked = sortedStandings(); // já existe — mesmo critério de desempate de sempre
  return mercado.tablePositionFactor(ranked.findIndex((r) => String(r.id) === String(clubId)), ranked.length);
}

export function clubAmbitionFactor(clubId) {
  const posFactor = clubPositionFactor(clubId);
  if (posFactor != null) return posFactor;
  // Fora da própria divisão: sem tabela — força relativa contra os pares
  // da própria competição (motor/mercado.js, strengthAmbition).
  const team = teamById(clubId);
  const peers = todosTimes().filter((t) => t.competitionId === team.competitionId);
  return mercado.strengthAmbition(squadAvgOverallOf(clubId), peers.map((t) => squadAvgOverallOf(t.id)));
}

export function transferScore(candidate, buyingClubId) {
  return mercado.transferScore(candidate, marketClub(buyingClubId));
}

export function pickWeightedByScore(scoredList) {
  return mercado.pickWeightedByScore(scoredList, Math.random);
}

export function offerProbabilityFromScore(score) {
  return mercado.offerProbabilityFromScore(score);
}

export function squadForClub(clubId) {
  const CAREER = carreiraAtual();
  return String(clubId) === String(CAREER.clubId) ? CAREER.squad.filter((p) => p.origin === "principal") : leagueSquadFor(clubId);
}

export function calculateSellerReservationValue(player, sellingClubId, context = {}) {
  return mercado.calculateSellerReservationValue(player, marketClub(sellingClubId), context);
}

export function sellerNegotiationDecision(offerValue, reservationValue, rng = Math.random) {
  return mercado.sellerNegotiationDecision(offerValue, reservationValue, rng);
}

export function negotiateOffer(player, buyingClubId, sellingClubId, context = {}) {
  const CAREER = carreiraAtual();
  return mercado.negotiateOffer(player, marketClub(buyingClubId), marketClub(sellingClubId), { ...context, seasonYear: CAREER.seasonYear }, Math.random);
}

export function simulateAiTransfers(round) {
  const CAREER = carreiraAtual();
  // EMPRESTIMO-003 (E4) / PARCEIROS-001 (P5): jovens emprestados a 0% dentro dos grupos SAF da CPU.
  if (ganchos.emprestimosDoGrupo) ganchos.emprestimosDoGrupo(round);
  // PARIDADE-CPU · E3, PR2: com os avaliadores do seu mercado (negociacao.js).
  if (PARIDADE_CPU.mercado && ganchos.mercadoCpu) return ganchos.mercadoCpu(round);
  let count = 0;
  if (Math.random() < 0.35) count = 1;
  if (Math.random() < 0.08) count = 2;
  for (let i = 0; i < count; i++) {
    const fromClub = pickRandomOtherClub(CAREER.clubId);
    if (!fromClub) continue;
    const fromSquad = leagueSquadFor(fromClub.id);
    // AJUSTE (pedido do usuário: "o mercado deve trazer jogadores das
    // 3 ligas") — teto/piso certo por time (ver maxSquadSizeFor/
    // minSquadSizeFor) — um time de outra divisão tem elenco menor de
    // propósito (MAX/MIN_LEAGUE_SQUAD_OTHER_DIVISION), então usar o
    // piso/teto do time da própria divisão pra ele deixaria o elenco
    // dele encolher demais ou crescer sem limite de verdade.
    if (fromSquad.length <= minSquadSizeFor(fromClub.id)) continue; // não esvazia um elenco CPU
    const toClub = pickRandomOtherClub(fromClub.id);
    if (!toClub || String(toClub.id) === String(CAREER.clubId)) continue; // negociação CPU x CPU só, não mexe no SEU elenco sem sua ação
    const toSquad = leagueSquadFor(toClub.id);
    if (toSquad.length >= maxSquadSizeFor(toClub.id)) continue; // elenco de destino já cheio
    // Fase 1.1 — Transfer AI: em vez de sortear um jogador qualquer do
    // elenco vendedor, ranqueia por transferScore (necessidade do
    // comprador + adequação ao seu nível + orçamento + contexto
    // esportivo, ver definições acima) e sorteia PONDERADO entre os
    // melhores (pickWeightedByScore) — quem vende/compra (fromClub/
    // toClub) continua escolhido do mesmo jeito de sempre, só QUAL
    // jogador muda de sorteio uniforme pra contextual.
    const candidatos = fromSquad
      .filter((p) => financeiroScore(p, toSquad, toClub.id) > 0)
      .map((p) => ({ item: p, score: transferScore(p, toClub.id) }));
    if (!candidatos.length) continue; // nenhum jogador daquele elenco cabe no orçamento do comprador agora
    const player = pickWeightedByScore(candidatos);
    fromSquad.splice(fromSquad.indexOf(player), 1);
    entrarNoElencoCpu(toClub.id, player);
    // PARIDADE-CPU · E3 (D2): o dinheiro sai de um caixa e entra no outro.
    moverCaixaCpu(toClub.id, -player.value); moverCaixaCpu(fromClub.id, player.value);
    pushTransferLog(`${toClub.name} contratou ${player.name} (${SUBPOS_LABEL[subPositionOf(player)]}) do ${fromClub.name} por ${fmtBRL(player.value)}.`, round);
  }
}

export const DECLINE_COOLDOWN_ROUNDS = 3; // cobre o resto da janela atual (janelas têm 3 rounds, ver TRANSFER_WINDOWS)

export function pruneRecentDeclines(round) {
  const CAREER = carreiraAtual();
  // "d.round <= round" também descarta entradas de uma temporada
  // ANTERIOR (currentRound volta pra 1 em advanceSeason — sem essa
  // checagem, round-d.round ficaria negativo e a entrada nunca seria
  // podada, crescendo pra sempre no save).
  CAREER.recentDeclines = (CAREER.recentDeclines || []).filter((d) => d.round <= round && round - d.round < DECLINE_COOLDOWN_ROUNDS);
  return CAREER.recentDeclines;
}

export function wasRecentlyDeclined(playerId, clubId, round) {
  return pruneRecentDeclines(round).some((d) => String(d.playerId) === String(playerId) && String(d.clubId) === String(clubId));
}

export function urgencyMultiplier(necessidade, round) {
  return mercado.urgencyMultiplier(necessidade, round);
}

export const OFFER_CHANCE_PER_ROUND = 0.18;
// PARIDADE-CPU · E3, PR2 (decisão do Murilo 21/11, "Aumentar para ~35%").
export const OFFER_CHANCE_PER_ROUND_E3 = 0.35;

// ECON-001b: a CPU só faz proposta que consegue pagar, pela mesma
// capacidade de compra do técnico (economia v2; sem ela, true: a regra de antes).
export function cpuPodePagar(clubId, valor, parcelas = 1, salario = 0) {
  const CAREER = carreiraAtual();
  if (!economia.economiaV2(CAREER)) return true;
  const sq = leagueSquadFor(clubId);
  const b = mercado.clubBudget(marketClub(clubId));
  const estado = economia.economiaV5(CAREER) ? estadoFinanceiroDaCpu(clubId, CAREER) : null;
  const cap = economia.capacidadeNoJogo(CAREER, { caixa: b.cash, folha: financas.wageBill(sq), teto: b.wageCap, estado }, { taxa: valor, parcelas, salarioMensal: salario });
  return !cap || cap.ok;
}

export function maybeGenerateOffer(round) {
  const CAREER = carreiraAtual();
  if (CAREER.pendingOffer) return; // só 1 proposta pendente por vez
  if (Math.random() >= (PARIDADE_CPU.mercado ? OFFER_CHANCE_PER_ROUND_E3 : OFFER_CHANCE_PER_ROUND)) return;
  const principal = CAREER.squad.filter((p) => p.origin === "principal");
  if (principal.length <= 14) return;
  const player = principal[Math.floor(Math.random() * principal.length)];
  const eligible = marketTeamsPool().filter((t) =>
    String(t.id) !== String(CAREER.clubId) && temVagaCpu(t.id)
  );
  if (!eligible.length) return;
  const scored = eligible
    .filter((t) => financeiroScore(player, leagueSquadFor(t.id), t.id) > 0 && cpuPodePagar(t.id, player.value, 1, player.wage)) // elimina quem claramente não pode pagar ANTES do RNG (ECON-001b: com a capacidade de compra)
    .filter((t) => !wasRecentlyDeclined(player.id, t.id, round)) // Fase 1.5 — não reoferece o mesmo par jogador/clube logo depois de recusado
    .map((t) => ({ item: t, score: transferScore(player, t.id) }));
  if (!scored.length) return; // nenhum clube consegue bancar esse jogador agora (ou só sobrou quem já foi recusado)
  const club = pickWeightedByScore(scored);
  const score = scored.find((s) => s.item === club).score;
  // Fase 1.5 — urgência de fim de janela (necessidade REAL do clube por
  // este jogador específico, não um estado de clube inventado).
  const urgency = urgencyMultiplier(necessidadeScore(player, leagueSquadFor(club.id), club.id), round);
  // PARIDADE-CPU · E3, PR2: com a regra nova, a chance da semana é a de cima
  // (35%, decisão do Murilo 21/11); a nota já escolheu o clube.
  if (!PARIDADE_CPU.mercado && Math.random() >= offerProbabilityFromScore(score) * urgency) return; // score baixo -> raríssimo; score alto -> frequente
  // Fase 1.4 — a proposta única (transferValuation) vira o PONTO DE
  // PARTIDA de uma negociação interna (reserva do vendedor = você vs.
  // tolerância do comprador = o clube), resolvida antes de qualquer
  // coisa aparecer na tela (ver negotiateOffer) — você continua vendo
  // só Aceitar/Recusar um valor final, sem UI nova. Sem acordo
  // (vendedor rejeitou de vez, ou comprador não teve fôlego pra
  // fechar): nenhuma proposta nasce nesta rodada, igual a qualquer
  // outro "return" acima.
  const deal = negotiateOffer(player, club.id, CAREER.clubId);
  if (deal.outcome !== "accepted") return;
  const fee = Math.max(1000, deal.finalValue);
  if (!cpuPodePagar(club.id, fee, 1, player.wage)) return;
  CAREER.pendingOffer = { playerId: player.id, playerName: player.name, clubId: String(club.id), clubName: club.name, fee, round };
}

// A suspensão pendente (3º amarelo na partida) vale depois do jogo. Quem se
// lesionou no mesmo jogo cumpre a suspensão durante a lesão: a lesão não é
// apagada (antes, virava "suspenso" e a lesão sumia) e nada muda até ele
// voltar; na volta, a suspensão só vale se ia além da lesão. Assim a
// mesma regra dá o mesmo resultado em qualquer momento em que for chamada.
export function aplicarSuspensaoPendente(p, r) {
  if (p.suspensaoPendente == null) return;
  if (p.status === "contundido") {
    if (p.outUntilRound != null && r > p.outUntilRound) {
      const pend = p.suspensaoPendente;
      delete p.suspensaoPendente;
      if (pend > p.outUntilRound) { p.status = "suspenso"; p.outUntilRound = pend; p.injurySeverity = null; }
    }
    return;
  }
  p.status = "suspenso"; p.outUntilRound = p.suspensaoPendente;
  delete p.suspensaoPendente;
}

export function refreshAvailability(uptoRound) {
  const CAREER = carreiraAtual();
  const r = uptoRound != null ? uptoRound : CAREER.currentRound;
  CAREER.squad.forEach((p) => {
    // EXPULSAO (17/11): 3º amarelo acumulado na partida — a suspensão vale
    // agora, depois do jogo (ele terminou a partida em campo).
    aplicarSuspensaoPendente(p, r);
    if (p.status !== "ok" && p.outUntilRound != null && r > p.outUntilRound) {
      // Pedido do usuário: retorno de lesão baixa a condição (o
      // jogador não está com ritmo de jogo, mesmo tendo passado a
      // lesão toda descansando — ver INJURY_RETURN_CONDITION). Só
      // lesão, não suspensão — suspenso treinava normal, só não podia
      // entrar em campo.
      if (p.status === "contundido") {
        const cap = INJURY_RETURN_CONDITION[p.injurySeverity] ?? 60;
        p.condition = Math.min(p.condition == null ? 100 : p.condition, cap);
      }
      p.status = "ok"; p.outUntilRound = null; p.injurySeverity = null;
    }
  });
  // PARIDADE-CPU · E1a (18/11): os jogadores da CPU voltam de lesão e
  // suspensão pela mesma regra (antes, só na virada da temporada).
  if (PARIDADE_CPU.convocacao) {
    [...Object.values(CAREER.leagueSquads || {}), ...Object.values(CAREER.elencosSerieD || {})].forEach((sq) => (sq || []).forEach((p) => {
      // E1a, PR2: 3º amarelo acumulado na partida (como o seu).
      aplicarSuspensaoPendente(p, r);
      if (p.status !== "ok" && p.outUntilRound != null && r > p.outUntilRound) {
        if (p.status === "contundido") {
          const cap = INJURY_RETURN_CONDITION[p.injurySeverity] ?? 60;
          p.condition = Math.min(p.condition == null ? 100 : p.condition, cap);
        }
        p.status = "ok"; p.outUntilRound = null; p.injurySeverity = null;
      }
    }));
  }
}

// SAF-003 (S4): nível do CT do clube (saf.js registra o gancho; sem ele, 1).
export function nivelDoCtDe(clubId) {
  const g = ganchosMundo.saf;
  return g && g.nivelDoCt ? g.nivelDoCt(clubId) : 1;
}

// SEMANA-001 (R05): a semana dos planos individuais; quem saiu do elenco perde
// o plano; posição aprendida encerra o plano e avisa.
export function aplicarPlanosIndividuais(CAREER = carreiraAtual()) {
  const ids = new Set(CAREER.squad.map((p) => String(p.id)));
  for (const id of Object.keys(CAREER.planosIndividuais)) {
    if (!ids.has(id)) delete CAREER.planosIndividuais[id];
    else if (CAREER.planosIndividuais[id].teto != null && CAREER.planosIndividuais[id].teto !== CAREER.seasonYear) delete CAREER.planosIndividuais[id].teto; // temporada nova
  }
  const r = treinoInd.semanaIndividual({ squad: CAREER.squad, planos: CAREER.planosIndividuais, rodadas: CAREER.currentRound - 1 }, Math.random);
  for (const x of r) {
    // LACUNAS-001 (G4): teto da temporada batido — avisa uma vez por temporada.
    const pl = CAREER.planosIndividuais[x.id];
    if (x.bloqueado && pl && pl.teto !== CAREER.seasonYear) {
      pl.teto = CAREER.seasonYear;
      const q = CAREER.squad.find((y) => String(y.id) === x.id);
      pushNotification("treino", `${abbreviateName(q.name)} chegou ao limite de evolução da temporada: o treino específico não rende mais até a próxima.`);
    }
    if (!x.aprendeu) continue;
    const p = CAREER.squad.find((q) => String(q.id) === x.id);
    delete CAREER.planosIndividuais[x.id];
    pushNotification("treino", `${abbreviateName(p.name)} aprendeu a jogar como ${posicoes.rotulo(x.aprendeu).toLowerCase()}.`);
  }
  if (!Object.keys(CAREER.planosIndividuais).length) delete CAREER.planosIndividuais;
  return r;
}

export function applyWeeklyTraining() {
  const CAREER = carreiraAtual();
  // GE-CALENDAR-001 — 1x por TURNO (semana no calendário; rodada no
  // modelo antigo), ver calendarTurnKey.
  if (String(CAREER.trainingAppliedForRound) === calendarTurnKey()) return null;
  // SEMANA-001 (R05): treino delegado — a comissão escolhe o esquema da semana.
  if (CAREER.treinoDelegado) {
    const wk = calendarOn() ? calendarWeek() || {} : {};
    const escolha = treinoInd.planoDaComissao({ squad: CAREER.squad, preseason: wk.p === "pre" });
    CAREER.trainingPlan = treino.defaultTrainingPlan(escolha.id);
    CAREER.treinoDaComissao = { ...escolha, nome: (treino.TRAINING_SCHEMES.find((x) => x.id === escolha.id) || {}).name || escolha.id };
  }
  const { patches, gains } = treino.trainingWeek({
    plan: CAREER.trainingPlan,
    squad: CAREER.squad,
    roundsSoFar: CAREER.currentRound - 1,
    // GE-CALENDAR-001 — pré-temporada: treino físico rende 1 ponto a mais.
    preseason: !!(calendarOn() && (calendarWeek() || {}).p === "pre"),
    round: CAREER.currentRound,
    // SAF-003 (S4): o CT novo do dono.
    ct: nivelDoCtDe(CAREER.clubId),
  }, Math.random);
  CAREER.squad.forEach((p) => Object.assign(p, patches.get(p.id)));
  // SEMANA-001 (R05): planos individuais (atributo, recuperação, posição).
  if (CAREER.planosIndividuais && Object.keys(CAREER.planosIndividuais).length) aplicarPlanosIndividuais(CAREER);
  // PARIDADE-CPU · E1a, PR2 (decisão do Murilo 19/11, "Semana da CPU só na
  // condição"): a CPU passa pela mesma semana de treino padrão, só no efeito
  // na condição (descanso e desgaste do treino, treino.condicaoDaSemana); a
  // evolução por treino da CPU fica para o E4.
  if (PARIDADE_CPU.evolucao) {
    // PARIDADE-CPU · E4 (decisão do Murilo 22/11, "Treino semanal igual ao
    // seu"): a CPU treina com o plano padrão pela mesma regra (condição e
    // evolução, com o potencial e o teto da temporada); sem guardar o
    // histórico de fadiga e a tendência (só as telas do seu elenco usam).
    const plano = treino.defaultTrainingPlan();
    const preseason = !!(calendarOn() && (calendarWeek() || {}).p === "pre");
    Object.entries(CAREER.leagueSquads || {}).forEach(([cid, sq]) => {
      if (!sq || !sq.length) return;
      const { patches } = treino.trainingWeek({ plan: plano, squad: sq, roundsSoFar: CAREER.currentRound - 1, preseason, round: CAREER.currentRound, ct: nivelDoCtDe(cid) }, Math.random);
      sq.forEach((p) => { Object.assign(p, patches.get(p.id)); delete p.fatigueHistory; delete p.attrTrend; });
    });
  } else if (PARIDADE_CPU.forca) {
    const plano = treino.defaultTrainingPlan();
    Object.values(CAREER.leagueSquads || {}).forEach((sq) => { if (sq && sq.length) treino.condicaoDaSemana(plano, sq); });
  }
  CAREER.trainingAppliedForRound = calendarTurnKey();
  // Retenção/Engajamento — "Treine 1 jogador" (objetivo diário) conta
  // a SEMANA aplicada como 1 evento (não 1 por jogador afetado, senão
  // uma semana de "misto" já bateria a meta sozinha de propósito).
  if (gains.size) { ensureObjectivesFresh(); bumpObjective("daily", "obj_train_1_player", 1); }
  return gains;
}

export const INJURY_RETURN_CONDITION = { leve: 75, media: 60, grave: 45 };

export function allMarketPlayers() {
  const CAREER = carreiraAtual();
  const mine = CAREER.squad.filter((p) => p.origin === "principal")
    .map((p) => ({ p, club: teamById(CAREER.clubId), mine: true }));
  // Empréstimo: um jogador que VOCÊ deu emprestado (onLoanFromClubId)
  // fica temporariamente no elenco de outro clube, mas não é oferta de
  // mercado de verdade — filtra fora pra não aparecer como se fosse
  // "à venda" um jogador que já é seu (ver resolveLoanReturns).
  const others = Object.entries(CAREER.leagueSquads || {}).flatMap(([clubId, squad]) =>
    squad.filter((p) => !p.onLoanFromClubId).map((p) => ({ p, club: teamById(clubId), mine: false }))
  );
  return [...mine, ...others];
}

export function pendingOfferOutFor(playerId) {
  const CAREER = carreiraAtual();
  return (CAREER.pendingOffersOut || []).find((o) => String(o.playerId) === String(playerId));
}

// ECON-001b: a capacidade de compra do técnico pela regra da CPU (economia
// v2): pagamento inicial com 1 mês de folha de reserva, espaço de folha e as
// parcelas (as já assumidas e as novas) sem deixar o caixa negativo. Sem
// economia v2: null (vale a regra de antes).
export const MOTIVO_CAPACIDADE = {
  orcamento: "O valor passa do orçamento de transferências.",
  caixa: "O caixa não cobre o pagamento inicial e ainda guardar 1 mês de folha.",
  folha: "O salário estouraria o teto salarial.",
  parcelas: "Com as parcelas, o caixa ficaria negativo nas próximas semanas.",
  fluxo: "O caixa ficaria negativo ao longo do compromisso.",
};
// v5 (Mercado, etapa 2): as mensagens com o espaço que falta.
const MOTIVO_V5 = {
  orcamento: (f) => `Passa do orçamento de transferências da temporada em ${fmtBRL(f)}.`,
  caixa: (f) => `O pagamento inicial passa do caixa livre (guardando 1 mês de despesas) em ${fmtBRL(f)}.`,
  parcelas: (f) => `A parcela mensal passa do espaço para parcelas em ${fmtBRL(f)}.`,
  folha: (f) => `O salário passa do espaço na folha em ${fmtBRL(f)} por mês. Libere espaço (venda ou empréstimo) para contratar.`,
  fluxo: (f) => `O caixa ficaria negativo em ${fmtBRL(f)} ao longo do compromisso.`,
  // ECON-002 (v7): abaixo do piso de caixa, só operação que não aumenta a folha nem tira caixa.
  reserva: (f) => `O caixa está ${fmtBRL(f)} abaixo da reserva de 1 mês de despesas: só dá para fechar o que não aumenta a folha nem tira dinheiro agora (por exemplo, empréstimo a 0% ou uma venda).`,
};
// Meses que faltam na temporada (pelo calendário).
export function mesesNaTemporada(CAREER) {
  const cal = CAREER.calendar;
  if (!cal || !cal.weeks) return 12;
  const meses = new Set();
  for (let i = cal.idx; i < cal.weeks.length; i++) meses.add(cal.weeks[i].d.slice(0, 2));
  return Math.max(1, meses.size);
}
// O estado financeiro do técnico para a avaliação da etapa 2 (economia v5).
export function estadoFinanceiroDoTecnico(CAREER = carreiraAtual()) {
  const clube = CAREER.economia.clube || {};
  const mes = (rodadas) => Math.max(1, Math.ceil(rodadas / 4));
  const parcelasMensais = (CAREER.parcelasMensais || []).map((p) => ({ valor: p.valor, meses: p.meses }));
  // Parcelas por rodada de antes (2 a 4): vencem no mês seguinte.
  for (const i of CAREER.pendingInstallments || []) parcelasMensais.push({ valor: i.perRoundAmount * i.roundsLeft, meses: 1 });
  const recebiveis = [];
  for (const r of CAREER.pendingReceivables || []) recebiveis.push({ mes: mes(r.roundsLeft || 1), valor: (r.perRoundAmount || 0) * (r.roundsLeft || 0) });
  for (const r of CAREER.recebiveisMensais || []) for (let m = 1; m <= r.meses; m++) recebiveis.push({ mes: m, valor: r.valor });
  // JANELA-001 (J6): o acordo fechado fora da janela conta desde já.
  const pendentes = (CAREER.pendingOffersOut || []).filter((o) => o.status === "pending" || o.status === "countered" || o.status === "pede-salario" || o.status === "acordada");
  const orc = CAREER.economia.orcamento || {};
  return {
    // BANCO-001 (B7): o dinheiro do banco não conta para comprar jogador.
    caixa: banco.caixaParaCompras(CAREER), folha: financas.wageBill(CAREER.squad), teto: CAREER.finances.wageCap,
    receitaMensal: (clube.receitaAnual || 0) / 12, despesasMensais: clube.despesasMensais || 0, margem: clube.margem || 0,
    parcelasMensais, recebiveis,
    // v6: compromissos futuros (obrigação de compra de empréstimo).
    compromissos: (CAREER.compromissos || []).map((c) => ({ mes: c.mes, valor: c.valor })),
    entradasPrometidas: pendentes.reduce((t, o) => t + (o.meses ? o.entrada || 0 : o.counterValue || o.offerValue || 0), 0),
    folhaPrometida: pendentes.reduce((t, o) => t + (o.salarioPedido || o.salario || 0), 0),
    // O orçamento da temporada: o da base − o gasto + as vendas recebidas na temporada.
    // ECON-002 (v7): só parte da venda volta (POLITICA.retornoVenda) e soma a verba autorizada pela diretoria.
    orcamentoRestante: clube.orcamentoTransferencias != null ? clube.orcamentoTransferencias + autorizadoCompras(CAREER) - (orc.temporada === CAREER.seasonYear ? (orc.gasto || 0) - (orc.vendas || 0) * (economia.economiaV7(CAREER) ? economia.POLITICA.retornoVenda : 1) : 0) : null,
    mesesNaTemporada: mesesNaTemporada(CAREER),
    v7: economia.economiaV7(CAREER),
  };
}
// ECON-002 (v7): verba de compras autorizada pela diretoria nesta temporada.
export function autorizadoCompras(CAREER = carreiraAtual()) {
  const a = CAREER.economia && CAREER.economia.autorizacao;
  return a && a.temporada === CAREER.seasonYear ? a.compras || 0 : 0;
}
// O estado da CPU (economia v5): caixa guardado, folha, teto pela faixa e a
// receita/resultado do clube no save.
export function estadoFinanceiroDaCpu(clubId, CAREER = carreiraAtual()) {
  const id = String(clubId), sq = leagueSquadFor(id);
  const x = CAREER.economia.escalas[id], r = CAREER.economia.receitas && CAREER.economia.receitas[id];
  const folha = financas.wageBill(sq);
  const b = mercado.clubBudget(marketClub(id));
  const v7 = economia.economiaV7(CAREER);
  if (!x || !r) return { caixa: b.cash, folha, teto: b.wageCap, receitaMensal: 0, despesasMensais: 0, v7 };
  if (!v7) {
    const teto = economia.tetoDaFolha(x[1], r[0], folha);
    return { caixa: b.cash, folha, teto, receitaMensal: r[0] / 12, despesasMensais: Math.max(r[0] * economia.REGRAS.despesasMinimas, r[0] - r[1] - teto * 12) / 12 };
  }
  // ECON-002 (v7): sem atalho para a CPU. O teto parte da folha de ABERTURA da
  // temporada (antes subia junto com cada contratação: folha × 1,1 sempre) e
  // ganha a mesma verba da diretoria que o técnico pode pedir (metade dos
  // recursos livres para a folha), com o mesmo cálculo e o mesmo lastro.
  // A folha de abertura é gravada na abertura da temporada (abrirRazao), para
  // todo clube; sem ela (clube que entrou depois), a folha de agora, sem gravar.
  const ab = CAREER.economia.folhaAbertura && CAREER.economia.folhaAbertura.temporada === CAREER.seasonYear ? CAREER.economia.folhaAbertura.folhas : null;
  const abertura = ab && ab[id] != null ? ab[id] * 1000 : folha;
  const tetoBase = economia.tetoDaFolha(x[1], r[0], abertura);
  const despesasMensais = Math.max(r[0] * economia.REGRAS.despesasMinimas, r[0] - r[1] - tetoBase * 12) / 12;
  const e = { caixa: b.cash, folha, teto: tetoBase, receitaMensal: r[0] / 12, despesasMensais, v7, orcamentoRestante: null };
  return { ...e, teto: tetoBase + economia.redistribuicao(e, 50).folhaMensal };
}
// termos (v5): { entrada, meses } da oferta parcelada; sem eles, a regra de antes.
// custos (v7): luvas e comissão — saem do caixa, não do orçamento de transferências.
export function capacidadeDoTecnico(taxa, parcelas, salario, termos = null, custos = 0) {
  const CAREER = carreiraAtual();
  if (economia.economiaV5(CAREER)) {
    const estado = estadoFinanceiroDoTecnico(CAREER);
    const meses = termos && termos.meses ? termos.meses : 0;
    const cap = economia.capacidadeNoJogo(CAREER, { estado }, { taxa, entrada: termos && termos.entrada, meses, salarioMensal: salario, custos });
    return cap && { ...cap, mensagem: cap.motivo ? MOTIVO_V5[cap.motivo](cap.faltam) : null };
  }
  const parcelasPorRodada = [];
  for (const i of CAREER.pendingInstallments || []) for (let r = 1; r <= i.roundsLeft; r++) parcelasPorRodada.push({ mes: r, valor: i.perRoundAmount });
  const cap = economia.capacidadeNoJogo(CAREER, { caixa: banco.caixaParaCompras(CAREER), folha: financas.wageBill(CAREER.squad), teto: CAREER.finances.wageCap, parcelasPorRodada, fluxos: CAREER.economia && CAREER.economia.clube }, { taxa, parcelas, salarioMensal: salario });
  return cap && { ...cap, mensagem: cap.motivo ? MOTIVO_CAPACIDADE[cap.motivo] : null };
}

export function finalizeIncomingPurchase(o) {
  const CAREER = carreiraAtual();
  const squad = leagueSquadFor(o.clubId);
  const idx = squad.findIndex((x) => String(x.id) === String(o.playerId));
  if (idx < 0) {
    avisar(`${abbreviateName(o.playerName)} não está mais disponível — negociação cancelada.`, { type: "warn" });
    return { ok: false, texto: `${abbreviateName(o.playerName)} não está mais disponível — negociação cancelada.` };
  }
  const p = squad[idx];
  // FASE1-MER: salário combinado com o atleta (propostas de antes: o atual).
  const salario = o.salario ? Math.round(o.salario) : p.wage;
  // JANELA-001 (J6): o acordo fechado fora da janela entra mesmo que o caixa
  // ou a folha tenham piorado (compromisso assinado).
  const acordo = !!o.acordo;
  if (!acordo && wageBillOf(CAREER.squad) + salario > CAREER.finances.wageCap) {
    avisar(`${o.clubName} aceitou, mas contratar ${abbreviateName(p.name)} agora estouraria seu teto salarial — negociação cancelada.`, { type: "warn" });
    return { ok: false, texto: `Contratar ${abbreviateName(p.name)} agora estouraria seu teto salarial — negociação cancelada.` };
  }
  if (!acordo && CAREER.squad.length >= MAX_PRINCIPAL + 20) {
    avisar(`${o.clubName} aceitou, mas seu elenco está grande demais agora — negociação cancelada.`, { type: "warn" });
    return { ok: false, texto: "Seu elenco está grande demais agora — negociação cancelada." };
  }
  // LACUNAS-001 (G7a): na troca, o atleta seu entra pelo crédito combinado
  // (valor de mercado −20%) e só o resto sai do caixa.
  const meuNaTroca = o.troca ? CAREER.squad.find((x) => String(x.id) === String(o.troca.playerId)) : null;
  if (o.troca && !meuNaTroca) {
    avisar(`${o.clubName} aceitou, mas ${abbreviateName(o.troca.nome)} (da troca) não está mais no seu elenco — negociação cancelada.`, { type: "warn" });
    return { ok: false, texto: `${abbreviateName(o.troca.nome)} não está mais no seu elenco — negociação cancelada.` };
  }
  const total = o.troca ? Math.max(0, o.offerValue - Math.min(o.offerValue, o.troca.credito || 0)) : o.offerValue;
  const perInstallment = Math.round(total / o.installments / 1000) * 1000;
  // v5: a oferta parcelada por mês (entrada + saldo em até 24 meses).
  const mensal = o.meses > 0 && economia.economiaV5(CAREER);
  const firstPayment = mensal ? Math.min(total, o.entrada || 0) : o.installments === 1 ? total : perInstallment;
  const cap = capacidadeDoTecnico(total, o.installments, salario, mensal ? { entrada: o.entrada, meses: o.meses } : null);
  if (!acordo && cap && !cap.ok && cap.motivo !== "folha") {
    avisar(`${o.clubName} aceitou, mas ${cap.mensagem.charAt(0).toLowerCase()}${cap.mensagem.slice(1, -1)} — negociação cancelada.`, { type: "warn" });
    return { ok: false, texto: `${cap.mensagem.slice(0, -1)} — negociação cancelada.`, motivo: cap.motivo };
  }
  if (!acordo && CAREER.finances.cash < firstPayment) {
    avisar(`${o.clubName} aceitou, mas seu caixa não cobre nem a 1ª parcela agora — negociação cancelada.`, { type: "warn" });
    return { ok: false, texto: "Seu caixa não cobre nem a 1ª parcela agora — negociação cancelada." };
  }
  squad.splice(idx, 1);
  CAREER.finances.cash -= firstPayment;
  if (mensal) {
    // O vendedor recebe a entrada agora e cada parcela no mês em que você paga.
    moverCaixaCpu(o.clubId, firstPayment);
    const porMes = Math.round((total - firstPayment) / o.meses);
    if (porMes > 0) (CAREER.parcelasMensais = CAREER.parcelasMensais || []).push({ valor: porMes, meses: o.meses, label: `Parcela de ${p.name}`, clubId: String(o.clubId), op: o.id });
    registrarGastoNaTemporada(CAREER, firstPayment + porMes * Math.min(o.meses, mesesNaTemporada(CAREER)));
  } else {
    // PARIDADE-CPU · E3 (D2): o clube vendedor recebe o valor da venda.
    moverCaixaCpu(o.clubId, total);
    if (economia.economiaV5(CAREER)) registrarGastoNaTemporada(CAREER, total);
  }
  if (!mensal && o.installments > 1) {
    CAREER.pendingInstallments = CAREER.pendingInstallments || [];
    CAREER.pendingInstallments.push({ roundsLeft: o.installments - 1, perRoundAmount: perInstallment, label: `Parcela de ${p.name}` });
  }
  p.origin = "principal";
  marcarOrigem(p, marketTeamsPool().find((t) => String(t.id) === String(o.clubId))); // LACUNAS-001 (G7d)
  // VENDA-DISPONIVEL: quando ele chegou (a revenda só a partir da próxima janela).
  if (mercado.A_VENDA.ativa) p.compradoEm = { temporada: CAREER.seasonYear, ...(calendarOn() ? { idx: CAREER.calendar.idx } : { rodada: CAREER.currentRound }) };
  // FASE1-MER: contrato e promessa da proposta (propostas de antes: como eram).
  if (o.salario) p.wage = salario;
  if (o.anos) p.contractUntil = CAREER.seasonYear + Math.max(1, Number(o.anos)) - 1;
  if (o.papel) p.promessa = { papel: o.papel, temporada: CAREER.seasonYear };
  // v6: o percentual de revenda acordado fica com o atleta até a próxima venda.
  if (o.revendaPct) p.revenda = { clubId: String(o.clubId), pct: o.revendaPct };
  // SEMANA-001 (R04): bônus por jogos na temporada (dinheiro condicionado).
  if (o.bonusJogos) p.bonusJogos = { clubId: String(o.clubId), clubName: o.clubName, valor: o.bonusJogos.valor, jogos: o.bonusJogos.jogos, temporada: carreiraAtual().seasonYear };
  CAREER.squad.push(p);
  if (meuNaTroca) {
    CAREER.squad = CAREER.squad.filter((x) => x !== meuNaTroca);
    CAREER.lineup.starters = CAREER.lineup.starters.map((x) => (x === meuNaTroca.id ? null : x));
    CAREER.lineup.bench = CAREER.lineup.bench.filter((x) => x !== meuNaTroca.id);
    entrarNoElencoCpu(o.clubId, meuNaTroca);
  }
  const naTroca = meuNaTroca ? ` + ${meuNaTroca.name} na troca` : "";
  pushTransferLog(`Você contratou ${p.name} do ${o.clubName} por ${fmtBRL(o.offerValue)}${o.installments > 1 ? ` (${o.installments}x)` : ""}${naTroca}.`, CAREER.currentRound);
  pushLedger("transferencia", `Contratação — ${p.name} (${o.clubName})${naTroca}${mensal ? ` — entrada (saldo em ${o.meses} meses)` : o.installments > 1 ? ` — 1ª de ${o.installments} parcelas` : ""}`, -firstPayment, CAREER.currentRound);
  avisar(`${abbreviateName(p.name)} contratado! O ${o.clubName} aceitou sua proposta.`, { type: "pos" });
  ensureObjectivesFresh(); bumpObjective("daily", "obj_market_1_move", 1);
  if (p.overall >= 82) emitir("coletiva", { id: "15", rodada: CAREER.currentRound });
  return { ok: true, player: p };
}

export const RIVAL_OFFER_CHANCE_PER_ROUND = 0.35;

export function maybeSpawnRivalOffer(o) {
  const CAREER = carreiraAtual();
  if (o.rivalOffer || o.status !== "pending") return;
  // SEMANA-001 (R04): a proposta sigilosa não chega aos concorrentes.
  if (o.sigilosa) return;
  // JANELA-001 (J9): a proposta enviada fora da janela não ganha concorrente
  // enquanto ela estiver fechada (a CPU só negocia na janela).
  if (o.foraDaJanela && !transferWindowStatus(CAREER.currentRound).open) return;
  // PARCEIROS-001 (P2): o parceiro não recebe proposta concorrente da CPU.
  if (ganchos.ehParceiro && ganchos.ehParceiro(o.clubId)) return;
  if (Math.random() >= RIVAL_OFFER_CHANCE_PER_ROUND) return;
  const player = leagueSquadFor(o.clubId).find((x) => String(x.id) === String(o.playerId));
  if (!player) return; // jogador já não está mais lá — nada a disputar
  const pool = marketTeamsPool().filter((t) =>
    String(t.id) !== String(o.clubId) && String(t.id) !== String(CAREER.clubId) && temVagaCpu(t.id)
  );
  if (!pool.length) return;
  const scored = pool
    .filter((t) => financeiroScore(player, leagueSquadFor(t.id), t.id) > 0 && cpuPodePagar(t.id, player.value, 1, player.wage))
    .map((t) => ({ item: t, score: transferScore(player, t.id) }));
  if (!scored.length) return; // nenhum clube consegue bancar esse jogador agora
  const rivalClub = pickWeightedByScore(scored);
  const score = scored.find((s) => s.item === rivalClub).score;
  // Fase 1.5 — mesma urgência de fim de janela dos outros 2 caminhos.
  const urgency = urgencyMultiplier(necessidadeScore(player, leagueSquadFor(rivalClub.id), rivalClub.id), CAREER.currentRound);
  if (Math.random() >= offerProbabilityFromScore(score) * urgency) return;
  // Fase 1.4 — mesma negociação interna (vendedor = o clube dono do
  // jogador, o.clubId; comprador = o clube rival) — se o vendedor e o
  // rival não chegam a acordo internamente, simplesmente não nasce
  // oferta rival nesta rodada (igual a qualquer outro "return" acima).
  const rivalDeal = negotiateOffer(player, rivalClub.id, o.clubId, { baseValue: o.marketValue, competitorCount: 1 });
  if (rivalDeal.outcome !== "accepted") return;
  const rivalValue = Math.max(1000, rivalDeal.finalValue);
  const rivalInstallments = Math.random() < 0.7 ? 1 : 2; // clube CPU quase sempre paga à vista
  if (!cpuPodePagar(rivalClub.id, rivalValue, rivalInstallments, player.wage)) return;
  o.rivalOffer = { clubId: String(rivalClub.id), clubName: rivalClub.name, offerValue: rivalValue, installments: rivalInstallments };
  avisar({ title: "Concorrência pelo alvo", detail: `${rivalClub.name} também quer ${abbreviateName(o.playerName)} — compare as propostas.` }, { type: "warn" });
}

export function offerEffectiveValue(offerValue, installments) {
  return mercado.offerEffectiveValue(offerValue, installments);
}

export function resolvePendingOffersOutRound(round) {
  const CAREER = carreiraAtual();
  const list = CAREER.pendingOffersOut || [];
  // FASE1-MER (13/11/2026): cada proposta do técnico passa pelo clube
  // vendedor (reserva com importância, cobertura e reposição) e pelo atleta,
  // com sorteio com chave (motor/negociacao.js). Contraproposta, pedido de
  // salário e recusa ficam na lista, com o motivo, para a tela.
  CAREER.pendingOffersOut = list.filter((o) => ganchos.resolverProposta(o, round));
}

// Ganchos preenchidos por módulos que vêm depois deste (a negociação do
// técnico, motor/negociacao.js), sem import circular.
// JANELA-001: efetivarAcordos (motor/acordos.js).
// PARCEIROS-001: ehParceiro e emprestimosDoGrupo (motor/parceiros.js).
export const ganchos = { resolverProposta: null, mercadoCpu: null, efetivarAcordos: null, ehParceiro: null, emprestimosDoGrupo: null };

export function processPendingInstallments() {
  const CAREER = carreiraAtual();
  const { total, remaining } = financas.settleInstallments(CAREER.pendingInstallments);
  CAREER.finances.cash -= total;
  CAREER.pendingInstallments = remaining;
  return total;
}

export const LISTING_OFFER_CHANCE_PER_ROUND = 0.4;

export const LISTING_MAX_OFFERS = 3;

export const LISTING_BUYER_ANCHOR_CAP = 1.3; // âncora do comprador num anúncio: no máximo 1,3x o valor de mercado (ver maybeSpawnListingOffer)

export function maybeSpawnListingOffer(listing) {
  const CAREER = carreiraAtual();
  if (listing.offers.length >= LISTING_MAX_OFFERS) return;
  if (Math.random() >= LISTING_OFFER_CHANCE_PER_ROUND) return;
  const p = CAREER.squad.find((x) => x.id === listing.playerId);
  if (!p) return;
  const alreadyOffered = new Set(listing.offers.map((o) => String(o.clubId)));
  const eligible = marketTeamsPool().filter((t) =>
    String(t.id) !== String(CAREER.clubId) && !alreadyOffered.has(String(t.id)) && temVagaCpu(t.id)
  );
  if (!eligible.length) return;
  const scored = eligible
    .filter((t) => financeiroScore(p, leagueSquadFor(t.id), t.id) > 0 && cpuPodePagar(t.id, p.value, 1, p.wage)) // elimina quem claramente não pode pagar ANTES do RNG (ECON-001b: com a capacidade de compra)
    .map((t) => ({ item: t, score: transferScore(p, t.id) }));
  if (!scored.length) return; // nenhum clube elegível consegue bancar esse jogador agora
  const club = pickWeightedByScore(scored);
  const score = scored.find((s) => s.item === club).score;
  // Fase 1.5 — mesma urgência de fim de janela de maybeGenerateOffer
  // (fora da janela, urgencyMultiplier devolve 1x — anúncio de venda
  // continua liberado o ano inteiro, sem mudança de ritmo fora dela).
  const urgency = urgencyMultiplier(necessidadeScore(p, leagueSquadFor(club.id), club.id), CAREER.currentRound);
  if (Math.random() >= offerProbabilityFromScore(score) * urgency) return; // score baixo -> raríssimo; score alto -> frequente
  // Fase 1.4 — mesma negociação interna de maybeGenerateOffer, com
  // askingValue como âncora (item 19 — nunca substituído): passa por
  // context.baseValue tanto pra transferValuation (valor inicial, já
  // era assim) quanto pra calculateSellerReservationValue (reserva
  // também ancorada no anúncio, não em player.value).
  // P2 (motor de testes, Fase B) — a reserva continua sendo o pedido
  // (sellerAsking), mas a âncora do COMPRADOR tem teto de
  // LISTING_BUYER_ANCHOR_CAP x o valor de mercado: sem ele, anunciar um
  // jogador por 10x o valor gerava proposta de ~10x (medido: 30% das
  // negociações fechavam assim). Pedido muito acima do mercado agora
  // simplesmente não atrai comprador.
  const buyerAnchor = Math.min(listing.askingValue, Math.round(p.value * LISTING_BUYER_ANCHOR_CAP));
  const dealCtx = { baseValue: buyerAnchor, sellerAsking: listing.askingValue, competitorCount: listing.offers.length };
  const deal = negotiateOffer(p, club.id, CAREER.clubId, dealCtx);
  // P2 — num anúncio quem decide é o técnico (Minhas vendas): se a
  // negociação interna parou sem acordo, o último lance do comprador
  // ainda vira proposta quando não está "muito abaixo" do pedido (mesmo
  // corte de 75% de sellerNegotiationDecision). Sem isso, jogador com
  // contrato acabando (transferValuation desconta até 15%) anunciado pelo
  // valor de mercado nunca recebia proposta nenhuma.
  let dealValue = deal.outcome === "accepted" ? deal.finalValue : null;
  if (deal.outcome === "walked" && deal.lastOffer >= listing.askingValue * 0.75) dealValue = deal.lastOffer;
  if (dealValue == null) return;
  const value = Math.max(1000, dealValue);
  const installments = Math.random() < 0.6 ? 1 : Math.random() < 0.7 ? 2 : 3; // clube CPU às vezes parcela também
  if (!cpuPodePagar(club.id, value, installments, p.wage)) return;
  listing.offers.unshift({
    id: `listingoffer_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    clubId: String(club.id), clubName: club.name, value, installments, round: CAREER.currentRound,
  });
  avisar({ title: "Proposta recebida", detail: `${club.name} ofereceu ${fmtBRL(value)} por ${abbreviateName(p.name)} — veja em Minhas vendas.` }, { type: "info" });
}

export function resolvePendingListingsRound() {
  const CAREER = carreiraAtual();
  (CAREER.pendingListings || []).forEach(maybeSpawnListingOffer);
}

// EMPRESTIMO-DISPONIVEL (15/11): jogador seu marcado como "Disponível para
// empréstimo" recebe, na janela, propostas de clubes da CPU em que ele seria
// titular ou rotação (até LOAN_OFFERS_MAX por jogador, sorteio com chave da
// semana). Fora da janela as propostas abertas caem. Propostas de jogador
// que saiu do elenco principal, ou sem a marca, são descartadas.
export const LOAN_OFFERS_MAX = 2;
export const LOAN_OFFER_CHANCE = 0.35;
export const loanFee = (p, meia = false) => Math.round(((p.value || 0) * 0.10 * (meia ? 0.5 : 1)) / 1000) * 1000;
export function pruneLoanOffersIn() {
  const CAREER = carreiraAtual();
  (CAREER.squad || []).forEach((p) => { if (p.loanListed && p.origin !== "principal") delete p.loanListed; });
  if (!CAREER.loanOffersIn) return;
  const ok = new Set((CAREER.squad || []).filter((p) => p.loanListed).map((p) => String(p.id)));
  CAREER.loanOffersIn = CAREER.loanOffersIn.filter((o) => ok.has(String(o.playerId)));
}
export function resolveLoanListingsRound() {
  const CAREER = carreiraAtual();
  pruneLoanOffersIn();
  if (!transferWindowStatus(CAREER.currentRound).open) {
    if (CAREER.loanOffersIn && CAREER.loanOffersIn.length) CAREER.loanOffersIn = [];
    return;
  }
  (CAREER.squad || []).filter((p) => p.loanListed && p.origin === "principal").forEach((p) => {
    const abertas = (CAREER.loanOffersIn || []).filter((o) => String(o.playerId) === String(p.id));
    if (abertas.length >= LOAN_OFFERS_MAX) return;
    const rng = ambiente.rngDaChave(`emprestimo-oferta:${p.id}:${calendarTurnKey()}`);
    if (rng() >= LOAN_OFFER_CHANCE) return;
    const ja = new Set(abertas.map((o) => String(o.clubId)));
    const aqui = mercado.papelNoElenco(p, CAREER.squad.filter((x) => x.origin !== "base"));
    const elig = marketTeamsPool()
      .filter((t) => String(t.id) !== String(CAREER.clubId) && !ja.has(String(t.id)) && temVagaCpu(t.id))
      .map((t) => ({ t, papel: mercado.papelNoElenco(p, [...leagueSquadFor(t.id), p]) }))
      .filter((x) => (x.papel === "titular" || x.papel === "rotacao") && !(aqui === "titular" && x.papel !== "titular"))
      .sort((a, b) => String(a.t.id).localeCompare(String(b.t.id)));
    if (!elig.length) return;
    const titulares = elig.filter((x) => x.papel === "titular");
    const pool = titulares.length ? titulares : elig;
    const pick = pool[Math.floor(rng() * pool.length)];
    CAREER.loanOffersIn = CAREER.loanOffersIn || [];
    CAREER.loanOffersIn.push({
      id: `loanoffer_${p.id}_${pick.t.id}_${CAREER.currentRound}`, playerId: p.id, playerName: p.name,
      clubId: String(pick.t.id), clubName: pick.t.name, papel: pick.papel, fee: loanFee(p), round: CAREER.currentRound,
    });
    avisar({ title: "Proposta de empréstimo", detail: `${pick.t.name} quer ${abbreviateName(p.name)} emprestado — veja no Mercado.` }, { type: "info" });
  });
}

export function processPendingReceivables() {
  const CAREER = carreiraAtual();
  const { total, remaining } = financas.settleInstallments(CAREER.pendingReceivables);
  CAREER.finances.cash += total;
  if (total && economia.economiaV7(CAREER)) registrarGastoNaTemporada(CAREER, total, "vendas"); // ECON-002: parcela recebida repõe o orçamento
  // MERCADO-001 (v6): o percentual de revenda sai de cada recebimento.
  for (const r of CAREER.pendingReceivables || []) if (r.revenda) pagarRevenda(CAREER, r.revenda, r.perRoundAmount, r.label);
  CAREER.pendingReceivables = remaining;
  return total;
}
// O percentual de revenda devido ao clube anterior, sobre o que entrou agora.
export function pagarRevenda(CAREER, revenda, recebido, label) {
  const parte = economia.parteDaRevenda(revenda, recebido);
  if (!parte) return 0;
  CAREER.finances.cash -= parte;
  moverCaixaCpu(revenda.clubId, parte);
  pushLedger("transferencia", `Percentual de revenda (${revenda.pct}%) — ${label || "venda"}`, -parte, CAREER.currentRound);
  return parte;
}

export const UF_TO_REGION = {
  AC: "norte", AP: "norte", AM: "norte", PA: "norte", RO: "norte", RR: "norte", TO: "norte",
  AL: "nordeste", BA: "nordeste", CE: "nordeste", MA: "nordeste", PB: "nordeste", PE: "nordeste", PI: "nordeste", RN: "nordeste", SE: "nordeste",
  DF: "centro-oeste", GO: "centro-oeste", MT: "centro-oeste", MS: "centro-oeste",
  ES: "sudeste", MG: "sudeste", RJ: "sudeste", SP: "sudeste",
  PR: "sul", RS: "sul", SC: "sul",
};

export const REGION_LABEL = { norte: "Norte", nordeste: "Nordeste", "centro-oeste": "Centro-Oeste", sudeste: "Sudeste", sul: "Sul" };

export const SCOUT_MISSION_TYPES = {
  sub17: { label: "Sub-17", ages: [15, 17] },
  sub20: { label: "Sub-20", ages: [18, 20] },
  pro: { label: "Profissional (Mercado)" },
};

export const SCOUT_MISSION_DURATIONS = {
  curta: { label: "Curta", rounds: 2, rolls: 1 },
  media: { label: "Média", rounds: 4, rolls: 2 },
  longa: { label: "Longa", rounds: 6, rolls: 3 },
};

export function scoutPotentialRange(potential, overall, evaluation, rng) {
  const fuzz = 1 + (5 - clamp(evaluation || 3, 1, 5)) * 2 + Math.floor(rng() * 2);
  const lo = clamp(potential - fuzz, overall, 99);
  return { lo, hi: clamp(potential + fuzz, lo, 99) };
}

export function scoutReport(p, range, mode, weakestStarterOverall) {
  const attrs = [["ataque", p.atk], ["defesa", p.def], ["físico", p.phys]].sort((a, b) => b[1] - a[1]);
  let recommendation;
  if (mode === "pro") {
    recommendation = weakestStarterOverall != null && p.overall > weakestStarterOverall ? "Reforço imediato"
      : (range.hi - p.overall >= 8 && p.age <= 23) ? "Aposta de futuro" : "Observar";
  } else {
    recommendation = range.hi >= 78 ? "Promover já" : range.hi >= 70 ? "Acompanhar" : "Baixa projeção";
  }
  return { strength: attrs[0][0], weakness: attrs[2][0], recommendation };
}

export const SCOUT_PROSPECTS_MAX = 12;

export const SCOUT_NOTE_POOL = [
  "Jogador com leitura de jogo acima da idade. Recomendo acompanhar de perto.",
  "Fisicamente ainda precisa desenvolver, mas a técnica já chama atenção.",
  "Categoria diferenciada — pode virar referência do elenco principal em poucas temporadas.",
  "Ainda irregular, mas o potencial de crescimento é real.",
  "Discreto em campo, mas decisivo nos momentos certos.",
];

export function generateScoutProspect(scout, region, round, idx, { ages = [15, 20], group: focusGroup = null } = {}) {
  const rng = ambiente.rngDaChave(`scoutprospect:${scout.id}:${round}:${idx}`);
  const rolledGroup = temporada.BASE_COMPOSITION[Math.floor(rng() * temporada.BASE_COMPOSITION.length)];
  const group = focusGroup || rolledGroup;
  const age = ages[0] + Math.floor(rng() * (ages[1] - ages[0] + 1));
  const starBoost = (scout.stars - 3) * 3;
  // GE-BALANCE-005 (issue #38) — mesma distribuição enviesada da base
  // (ver youthPotentialRoll); olheiro melhor puxa a curva pra cima.
  const potential = youthPotentialRoll(rng, starBoost);
  const overall = Math.round(clamp(potential * (0.35 + rng() * 0.25), 22, 55));
  const atk = clamp(overall + (group === "F" ? 5 : group === "M" ? 2 : -8) + Math.round(rng() * 6 - 3), 15, 78);
  const def = clamp(overall + (group === "D" || group === "G" ? 5 : -8) + Math.round(rng() * 6 - 3), 15, 78);
  const phys = clamp(Math.round(50 + rng() * 32), 30, 88);
  const first = ambiente.primeirosNomes[Math.floor(rng() * ambiente.primeirosNomes.length)];
  const last = ambiente.sobrenomes[Math.floor(rng() * ambiente.sobrenomes.length)];
  const note = SCOUT_NOTE_POOL[Math.floor(rng() * SCOUT_NOTE_POOL.length)];
  const potRange = scoutPotentialRange(potential, overall, scout.evaluation, rng);
  const prospect = {
    id: `prospect_${scout.id}_${round}_${idx}`, name: `${first} ${last}`,
    group, age, overall, atk, def, phys, potential,
    ...computeContractFields(overall, age, potential, rng, group),
    foundRegion: region, scoutName: scout.name, scoutNote: note, potRange,
  };
  prospect.report = scoutReport(prospect, potRange, "base");
  return prospect;
}

export function pushScoutProspects(list) {
  const CAREER = carreiraAtual();
  CAREER.scoutMissionProspects = list.concat(CAREER.scoutMissionProspects || []);
  if (CAREER.scoutMissionProspects.length > SCOUT_PROSPECTS_MAX) CAREER.scoutMissionProspects.length = SCOUT_PROSPECTS_MAX;
}

export function tickScoutMissions(round) {
  const CAREER = carreiraAtual();
  (CAREER.scouts || []).forEach((scout) => {
    if (!scout.mission) return;
    scout.mission.roundsLeft -= 1;
    if (scout.mission.roundsLeft > 0) return;
    const { regionUf: region, type, group, duration } = scout.mission;
    scout.mission = null;
    const rng = ambiente.rngDaChave(`scoutfind:${scout.id}:${calendarTurnKey()}`);
    const specialtyMatch = scout.regionScope !== "any" && scout.regionScope.includes(region);
    // GE-SCOUT-001 — Rede (não mais as estrelas) decide a chance de
    // achar; duração decide quantas tentativas. Missão de save antigo
    // (sem type) continua do jeito de sempre: 2 tentativas, base 15-20.
    const network = scout.network != null ? scout.network : scout.stars;
    const chance = clamp(0.35 + network * 0.08 + (specialtyMatch ? 0.15 : 0), 0.2, 0.9);
    const rolls = type ? (SCOUT_MISSION_DURATIONS[duration] || SCOUT_MISSION_DURATIONS.media).rolls : 2;
    let hits = 0;
    for (let i = 0; i < rolls; i++) if (rng() < chance) hits++;
    if (type === "pro") {
      const added = scoutMarketFinds(scout, region, group, hits, rng);
      pushTransferLog(added
        ? `${scout.name} voltou da missão em ${REGION_LABEL[region]} com ${added} indicação${added > 1 ? "ões" : ""} pro Mercado.`
        : `${scout.name} voltou da missão em ${REGION_LABEL[region]} sem nenhuma indicação dessa vez.`, round);
      return;
    }
    const ages = type ? SCOUT_MISSION_TYPES[type].ages : [15, 20];
    const found = Array.from({ length: hits }, (_, i) => generateScoutProspect(scout, region, calendarTurnKey(), i, { ages, group }));
    if (found.length) {
      pushScoutProspects(found);
      pushTransferLog(`${scout.name} voltou da missão em ${REGION_LABEL[region]} com ${found.length} promissor${found.length > 1 ? "es" : ""}.`, round);
    } else {
      pushTransferLog(`${scout.name} voltou da missão em ${REGION_LABEL[region]} sem achar ninguém dessa vez.`, round);
    }
  });
}

export function scoutMarketFinds(scout, region, group, hits, rng) {
  const CAREER = carreiraAtual();
  if (!hits) return 0;
  const listed = new Set((CAREER.scoutSuggestions || []).map((sg) => `${sg.clubId}|${sg.playerId}`));
  const evaluation = scout.evaluation != null ? scout.evaluation : scout.stars;
  const regionOf = (club) => UF_TO_REGION[club.uf];
  let pool = allMarketPlayers().filter(({ p, club, mine }) => !mine && !listed.has(`${club.id}|${p.id}`) && !pendingOfferOutFor(p.id)
    && (!group || p.group === group));
  const inRegion = pool.filter(({ club }) => regionOf(club) === region);
  if (inRegion.length) pool = inRegion; // sem UF no dado do fornecedor, olha o país todo
  const weakestBySubpos = {};
  CAREER.lineup.starters.map((id) => CAREER.squad.find((p) => p.id === id)).filter(Boolean).forEach((p) => {
    const sp = subPositionOf(p);
    weakestBySubpos[sp] = Math.min(weakestBySubpos[sp] ?? 99, p.overall);
  });
  const noise = (6 - evaluation) * 3;
  const scored = pool.map((e) => {
    const sp = subPositionOf(e.p);
    const upgrade = weakestBySubpos[sp] != null ? e.p.overall - weakestBySubpos[sp] : 0;
    const growth = (e.p.potential != null ? e.p.potential : e.p.overall) - e.p.overall;
    return { ...e, read: upgrade * 1.2 + growth + (rng() * 2 - 1) * noise };
  }).sort((a, b) => b.read - a.read).slice(0, hits);
  CAREER.scoutSuggestions = CAREER.scoutSuggestions || [];
  scored.forEach(({ p, club }) => {
    const range = scoutPotentialRange(p.potential != null ? p.potential : p.overall, p.overall, evaluation, rng);
    const report = scoutReport(p, range, "pro", weakestBySubpos[subPositionOf(p)]);
    CAREER.scoutSuggestions.unshift({
      id: `scout_${scout.id}_${CAREER.currentRound}_${p.id}`,
      playerId: p.id, playerName: p.name, clubId: String(club.id), clubName: club.name,
      subpos: subPositionOf(p), overall: p.overall, age: p.age, value: p.value,
      potLo: range.lo, potHi: range.hi, report, scoutName: scout.name, foundRegion: region,
    });
    pushNotification("olheiro", `${scout.name} indicou ${abbreviateName(p.name)} (${club.name}) — ${report.recommendation.toLowerCase()}.`);
  });
  if (CAREER.scoutSuggestions.length > SCOUT_MAX_SUGGESTIONS) CAREER.scoutSuggestions.length = SCOUT_MAX_SUGGESTIONS;
  return scored.length;
}

export const SCOUT_MAX_SUGGESTIONS = 8; // teto da lista (mais novas primeiro), pra não virar bagunça
