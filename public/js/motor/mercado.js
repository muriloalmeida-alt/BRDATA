/* ===================================================================
   MOTOR — MERCADO (Fase 12, etapa 5 do plano de independência, 05/11)
   -------------------------------------------------------------------
   Núcleo de regras do mercado, extraído de carreira.js sem mudar
   nenhuma: janela de transferências, interesse do clube (TransferScore:
   necessidade, adequação, financeiro e contexto), avaliação do valor,
   reserva do vendedor, contraproposta, decisões de quem vende e de quem
   compra, a negociação completa, a chance de nascer proposta e o valor
   efetivo de uma proposta parcelada.

   Forma (decisão de 05/11): tudo chega por parâmetro. Um clube é um
   objeto de dados que o carreira.js monta (ver marketClub):
     { id, squad, minSize, maxSize, avgOverall, ambition, starters, roster }
   - squad: elenco do clube como o mercado sempre usou (elencos CPU);
   - avgOverall / ambition: força média e ambição (tabela ou força);
   - starters: titulares, só no clube do técnico (null nos CPU);
   - roster: elenco considerado na reserva do vendedor.
   Nada aqui lê CAREER, DOM ou save.

   Sorteio: recebe o gerador `rng`, na mesma ordem de antes; o jogo passa
   Math.random (equivalência em tests/unit/test_motor_mercado.js).
=================================================================== */

import { wageBill } from "./financas.js";

export function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

// ---------- Janela de transferências ----------
export const TRANSFER_WINDOWS = [[1, 3], [20, 22]];
// Sem calendário: janela por rodada.
export function windowByRound(round) {
  for (const [open, close] of TRANSFER_WINDOWS) {
    if (round >= open && round <= close) return { open: true, closesAtRound: close };
  }
  const next = TRANSFER_WINDOWS.find(([open]) => open > round);
  return { open: false, opensAtRound: next ? next[0] : null };
}
// VENDA-DISPONIVEL (17/11, decisão do Murilo contra o giro "compra barato e
// revende"): quem chega ao seu clube só pode ser anunciado a partir da
// próxima janela de transferências. compra: { temporada, idx (semana do
// calendário) ou rodada }. agora: { temporada, idx ou rodada, weeks,
// fases }. Liberado se já houve um trecho fora de janela depois da compra
// e, depois dele, uma janela; temporada nova sempre libera.
export function revendaLiberada(compra, agora) {
  if (!compra || compra.temporada == null) return true;
  if ((agora.temporada || 0) > compra.temporada) return true;
  const calendario = compra.idx != null && agora.idx != null && Array.isArray(agora.weeks);
  const ini = calendario ? compra.idx : compra.rodada, fim = calendario ? agora.idx : agora.rodada;
  if (ini == null || fim == null) return true;
  let saiu = false;
  for (let k = ini + 1; k <= fim; k++) {
    const aberta = calendario ? windowByCalendar(agora.weeks, k, agora.fases).open : windowByRound(k).open;
    if (!aberta) saiu = true;
    else if (saiu) return true;
  }
  return false;
}
// Com calendário: a janela é a fase do ano (férias, pré-temporada, pausa).
// Devolve a última semana da janela aberta, ou a 1ª semana da próxima.
// MUNDO-001 (M6b-2): no save do mundo, cada semana traz `j` (1 = janela do
// país aberta, 0 = fechada, pelas datas da FIFA). Sem `j` (save brasileiro),
// vale a fase do ano, como sempre.
const janelaAberta = (w, windowPhases) => (w.j != null ? w.j === 1 : windowPhases.has(w.p));
export function windowByCalendar(weeks, idx, windowPhases) {
  if (janelaAberta(weeks[idx], windowPhases)) {
    let j = idx;
    while (j + 1 < weeks.length && janelaAberta(weeks[j + 1], windowPhases)) j++;
    return { open: true, lastIdx: j };
  }
  const k = weeks.findIndex((w, i) => i > idx && janelaAberta(w, windowPhases));
  return { open: false, nextIdx: k };
}
// Urgência no fim da janela: só quem tem necessidade real sente.
export function urgencyMultiplier(necessidade, round) {
  const win = TRANSFER_WINDOWS.find(([open, close]) => round >= open && round <= close);
  if (!win) return 1;
  const [open, close] = win;
  const progress = clamp((round - open) / Math.max(close - open, 1), 0, 1);
  const needGate = clamp((necessidade - 0.15) / 0.35, 0, 1);
  return 1 + progress * needGate * 0.30;
}

// ---------- TransferScore ----------
// 1) Necessidade (35%): déficit de grupo, déficit de qualidade e tamanho do elenco.
export const SQUAD_GROUP_PROPORTION = { G: 0.12, D: 0.32, M: 0.32, F: 0.24 };
export function idealCountForGroup(squad, grp) {
  return Math.max(1, Math.round(squad.length * SQUAD_GROUP_PROPORTION[grp]));
}
export function groupDeficitScore(candidate, squad) {
  const ideal = idealCountForGroup(squad, candidate.group);
  const atual = squad.filter((p) => p.group === candidate.group).length;
  return clamp((ideal - atual) / ideal, 0, 1);
}
export function qualityDeficitScore(candidate, squad) {
  if (candidate.overall == null) return 0;
  const peers = squad.filter((p) => p.group === candidate.group && p.overall != null);
  if (!peers.length) return 1;
  const avgOverall = peers.reduce((s, p) => s + p.overall, 0) / peers.length;
  return clamp((candidate.overall - avgOverall) / 20, 0, 1);
}
// club null = sem clube informado (neutro).
export function squadSizeNeedFactor(squad, club) {
  if (club == null) return 1;
  const min = club.minSize, max = club.maxSize;
  if (max <= min) return 1;
  const frac = clamp((squad.length - min) / (max - min), 0, 1);
  return 1.25 - frac * 0.55;
}
export function necessidadeScore(candidate, squad, club) {
  const groupDeficit = groupDeficitScore(candidate, squad);
  const qualDeficit = qualityDeficitScore(candidate, squad);
  const combined = clamp(groupDeficit * 0.75 + qualDeficit * 0.25, 0, 1);
  return clamp(combined * squadSizeNeedFactor(squad, club), 0, 1);
}

// 2) Adequação (30%): nível, espaço para crescer e idade.
export function overallFitCurve(diff) {
  if (diff <= -15) return 0.15;
  if (diff <= 0) return 0.15 + (diff + 15) / 15 * 0.35;
  if (diff <= 8) return 0.50 + diff / 8 * 0.35;
  if (diff <= 20) return 0.85 + (diff - 8) / 12 * 0.15;
  return clamp(1.00 - (diff - 20) * 0.02, 0.55, 1.00);
}
export function adequacaoScore(candidate, squad, club) {
  const squadAvg = club.avgOverall;
  const overallFit = overallFitCurve(candidate.overall - squadAvg);
  const roomToGrow = candidate.potential != null
    ? clamp((candidate.potential - candidate.overall) / 20, 0, 1) : 0;
  const ageFit = candidate.age <= 23 ? 0.8 + roomToGrow * 0.2
    : candidate.age <= 30 ? 1.0
    : clamp(1 - (candidate.age - 30) * 0.08, 0.2, 1);
  return clamp(overallFit * 0.6 + roomToGrow * 0.2 + ageFit * 0.2, 0, 1);
}

// 3) Financeiro (20%): orçamento do clube derivado do próprio elenco.
export function clubBudget(club) {
  const wageCap = Math.round(wageBill(club.squad) * 1.35 / 1000) * 1000;
  // PARIDADE-CPU · E3 (D2 "Guardado por clube"): o caixa guardado do clube,
  // quando há; sem ele, o derivado da folha de sempre (o "normal" do porte).
  const cash = club.caixa != null ? Math.max(0, club.caixa) : caixaNormal(wageCap);
  return { cash, wageCap };
}
// O caixa "normal" do porte do clube: 6 tetos de folha.
export function caixaNormal(wageCap) { return Math.round(wageCap * 6 / 1000) * 1000; }
export function affordabilityRatio(ratio) {
  if (ratio <= 1) return 1;
  if (ratio >= 2.5) return 0;
  return clamp(1 - (ratio - 1) / 1.5, 0, 1);
}
export function financeiroScore(candidate, squad, club) {
  const budget = clubBudget(club);
  const wageRatio = (wageBill(squad) + candidate.wage) / Math.max(1, budget.wageCap);
  const valueRatio = candidate.value / Math.max(1, budget.cash);
  return Math.min(affordabilityRatio(wageRatio), affordabilityRatio(valueRatio));
}

// 4) Contexto (15%): ambição do clube × quanto o jogador eleva o time.
// Ambição pela tabela (1º = 1, lanterna = 0) ou, fora da divisão, pela força.
export function tablePositionFactor(idx, size) {
  if (idx < 0 || size <= 1) return 0.5;
  return 1 - idx / (size - 1);
}
export function strengthAmbition(avgOverall, peersAvg) {
  const maxAvg = Math.max(...peersAvg, 1);
  return clamp(avgOverall / maxAvg, 0, 1);
}
export function contextoScore(candidate, squad, club) {
  const squadAvg = club.avgOverall;
  const ambicao = club.ambition;
  const upgrade = clamp((candidate.overall - squadAvg) / 15, -1, 1);
  return clamp(0.5 + ambicao * upgrade * 0.5, 0, 1);
}

// Pesos: necessidade 35% + adequação 30% + financeiro 20% + contexto 15%.
export function transferScore(candidate, club) {
  const squad = club.squad;
  const necessidade = necessidadeScore(candidate, squad, club);
  const adequacao = adequacaoScore(candidate, squad, club);
  const financeiro = financeiroScore(candidate, squad, club);
  const contexto = contextoScore(candidate, squad, club);
  return necessidade * 0.35 + adequacao * 0.30 + financeiro * 0.20 + contexto * 0.15;
}

// Escolha ponderada entre os 5 melhores (peso = score²).
export function pickWeightedByScore(scoredList, rng) {
  const top = scoredList.slice().sort((a, b) => b.score - a.score).slice(0, 5);
  const weights = top.map((x) => x.score * x.score);
  const total = weights.reduce((s, w) => s + w, 0);
  if (total <= 0) return top.length ? top[0].item : null;
  let roll = rng() * total;
  for (let i = 0; i < top.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return top[i].item;
  }
  return top[top.length - 1].item;
}

// Chance de a proposta nascer, pelo TransferScore.
export function offerProbabilityFromScore(score) {
  if (score < 0.25) return 0.02;
  if (score < 0.40) return 0.05;
  if (score < 0.55) return 0.10;
  if (score < 0.70) return 0.18;
  if (score < 0.80) return 0.28;
  if (score < 0.90) return 0.40;
  return 0.55;
}

// ---------- Avaliação e negociação ----------
// context: { seasonYear, baseValue?, competitorCount?, sellerAsking? }
export function transferValuation(player, buyer, seller, context = {}) {
  const base = context.baseValue != null ? context.baseValue : player.value;
  const squad = buyer.squad;
  const yearsLeft = clamp((player.contractUntil || context.seasonYear) - context.seasonYear, 0, 4);
  const contractFactor = 0.85 + yearsLeft * 0.05;
  const necessidade = necessidadeScore(player, squad, buyer);
  const needFactor = 0.95 + necessidade * 0.10;
  const interesse = transferScore(player, buyer);
  const scoreFactor = 0.90 + interesse * 0.20;
  const financeiro = financeiroScore(player, squad, buyer);
  const finFactor = 0.97 + financeiro * 0.05;
  const contexto = contextoScore(player, squad, buyer);
  const ctxFactor = 0.95 + contexto * 0.10;
  const competitorCount = clamp(context.competitorCount || 0, 0, 10);
  const concFactor = 1 + Math.min(0.10, competitorCount * 0.03);
  // Só quando quem vende é o técnico (titulares conhecidos).
  let sellerFactor = 1;
  if (seller.starters != null) {
    const isStarter = seller.starters.includes(player.id);
    sellerFactor = isStarter ? 1.05 : 0.97;
  }
  const raw = base * contractFactor * needFactor * scoreFactor * finFactor * ctxFactor * concFactor * sellerFactor;
  return Math.round(clamp(raw, base * 0.70, base * 1.50) / 1000) * 1000;
}

// Preço de reserva: "quanto me custa perder esse jogador".
export function calculateSellerReservationValue(player, seller, context = {}) {
  if (context.sellerAsking != null) return Math.round(context.sellerAsking / 1000) * 1000;
  const base = context.baseValue != null ? context.baseValue : player.value;
  let titularityFactor = 1;
  if (seller.starters != null) {
    const isStarter = seller.starters.includes(player.id);
    titularityFactor = isStarter ? 1.15 : 1.0;
  }
  const sellerNeed = necessidadeScore(player, seller.roster, seller);
  const needFactor = 1 + sellerNeed * 0.15;
  return Math.round(clamp(base * titularityFactor * needFactor, base * 0.95, base * 1.30) / 1000) * 1000;
}

export const MAX_NEGOTIATION_ROUNDS = 3;

// Contraproposta: sobe pelo menos 3% ou 60% da distância até a reserva.
export function calculateCounterOffer(offerValue, reservationValue) {
  const gap = Math.max(reservationValue - offerValue, 0);
  const raw = offerValue + Math.max(gap * 0.6, offerValue * 0.03);
  const capped = Math.min(raw, reservationValue * 1.05);
  return Math.round(Math.max(capped, offerValue + 1000) / 1000) * 1000;
}

// Decisão do vendedor: faixas pela razão oferta/reserva (sorteio só perto dela).
export function sellerNegotiationDecision(offerValue, reservationValue, rng) {
  const ratio = reservationValue > 0 ? offerValue / reservationValue : 1;
  if (ratio < 0.75) return { action: "reject", value: null };
  if (ratio < 0.95) return { action: "counter", value: calculateCounterOffer(offerValue, reservationValue) };
  if (ratio < 1.05) {
    if (rng() < 0.85) return { action: "accept", value: offerValue };
    return { action: "counter", value: calculateCounterOffer(offerValue, reservationValue) };
  }
  return { action: "accept", value: offerValue };
}

// Teto do comprador: caixa e 150% do valor base.
export function buyerHardCap(player, buyer, context = {}) {
  const budget = clubBudget(buyer);
  const base = context.baseValue != null ? context.baseValue : player.value;
  return Math.min(budget.cash, base * 1.50);
}
export function buyerNegotiationDecision(counterValue, initialOfferValue, player, buyer, context = {}) {
  const score = transferScore(player, buyer);
  const hardCap = buyerHardCap(player, buyer, context);
  const toleranceFromScore = score < 0.40 ? 0.03 : score < 0.60 ? 0.08 : 0.15;
  const maxWillingToPay = Math.min(initialOfferValue * (1 + toleranceFromScore), hardCap);
  if (counterValue > hardCap) return { action: "walk", value: null };
  if (counterValue <= maxWillingToPay) return { action: "accept", value: counterValue };
  const raised = Math.min(maxWillingToPay, hardCap);
  if (raised > initialOfferValue) return { action: "raise", value: Math.round(raised / 1000) * 1000 };
  return { action: "walk", value: null };
}

// Negociação completa (até MAX_NEGOTIATION_ROUNDS rodadas).
export function negotiateOffer(player, buyer, seller, context, rng) {
  const initialOffer = transferValuation(player, buyer, seller, context);
  const reservation = calculateSellerReservationValue(player, seller, context);
  let currentOffer = initialOffer;
  let rounds = 0;
  while (rounds < MAX_NEGOTIATION_ROUNDS) {
    rounds++;
    const sellerDecision = sellerNegotiationDecision(currentOffer, reservation, rng);
    if (sellerDecision.action === "accept") return { outcome: "accepted", finalValue: currentOffer, initialOffer, reservation, rounds };
    if (sellerDecision.action === "reject") return { outcome: "rejected", finalValue: null, initialOffer, reservation, rounds };
    const buyerDecision = buyerNegotiationDecision(sellerDecision.value, initialOffer, player, buyer, context);
    if (buyerDecision.action === "accept") return { outcome: "accepted", finalValue: sellerDecision.value, initialOffer, reservation, rounds };
    if (buyerDecision.action === "walk" || buyerDecision.value <= currentOffer) return { outcome: "walked", finalValue: null, lastOffer: currentOffer, initialOffer, reservation, rounds };
    currentOffer = buyerDecision.value;
  }
  return { outcome: "walked", finalValue: null, lastOffer: currentOffer, initialOffer, reservation, rounds };
}

// Peso de uma proposta parcelada para quem vende (-3% por parcela extra).
export function offerEffectiveValue(offerValue, installments) {
  return offerValue * (1 - 0.03 * (installments - 1));
}

/* ===================================================================
   FASE1-MER (13/11/2026) — negociação do técnico com o clube e com o
   atleta, e empréstimos avaliados dos dois lados
   (docs/carreira-v2/fase1/02_Requisitos_Mercado.md e PLANO_MER.md).
   Funções puras e determinísticas: a mesma entrada dá a mesma resposta.
   O jeito de cada atleta vem do id dele (nada de Math.random aqui).
   Limiares e pesos em MER_PARAMETROS (MER-06); a calibração está em
   docs/carreira-v2/fase1/CALIBRACAO_MER.md. A IA CPU x CPU segue com as
   funções acima, sem mudança.
=================================================================== */

export const MER_PARAMETROS = {
  // Papel no elenco: quantos de cada grupo são titulares e rotação.
  vagasTitular: { G: 1, D: 4, M: 4, F: 2 },
  vagasRotacao: { G: 1, D: 3, M: 3, F: 2 },
  // Clube vendedor (multiplicam a reserva de sempre).
  importancia: { titular: 1.20, rotacao: 1.08, reserva: 1.00 },
  coberturaMinima: { G: 2, D: 5, M: 5, F: 3 },
  fatorPorFalta: 0.12,       // +12% por jogador que faltaria no grupo
  reposicaoMargem: 4,        // um substituto até 4 de overall abaixo repõe
  fatorSemReposicao: 1.10,
  fatorFimDeJanela: 1.05,
  reservaTeto: 1.60,         // limite sobre o valor de mercado
  // Atleta: utilidade = soma dos termos; >= 0 aceita.
  atleta: {
    salario: 2.5,            // × ln(salário oferecido / atual)
    papel: 0.35,             // por degrau (reserva 0, rotação 1, titular 2)
    divisao: 0.30,           // por divisão de diferença (subir é bom)
    forca: 0.20,             // força do comprador vs. a do clube atual (por 10 de overall)
    reputacao: 0.10,         // reputação do técnico (por 50 pontos acima de 50)
    duracaoVeterano: 0.04,   // a partir de 29 anos, por ano de contrato além de 2
    jeito: 0.10,             // amplitude do jeito de cada atleta (pelo id)
    faixaConversa: 0.40,     // de -0.40 a 0: pede mais salário
    salarioPedidoTeto: 2.5,  // pedido acima de 2.5× o atual vira recusa
  },
  // Empréstimo: utilidade do clube de origem; >= 0 aceita.
  emprestimo: {
    papel: { titular: -0.60, rotacao: -0.20, reserva: 0.10 },
    semCobertura: -0.40,
    desenvolvimento: 0.30,   // jovem (até 21) pouco usado que vai jogar
    meiaTemporada: 0.10,
    salario: 0.30,           // (pct - 50) / 50 × isto
    faixaConversa: 0.30,
  },
};

const RANK_PAPEL = { reserva: 0, rotacao: 1, titular: 2 };
const NOME_PAPEL = { titular: "titular", rotacao: "rotação", reserva: "reserva" };

// Papel do jogador num elenco: pela ordem de overall dentro do grupo.
export function papelNoElenco(player, roster, P = MER_PARAMETROS) {
  const grupo = (roster || []).filter((p) => p.group === player.group && String(p.id) !== String(player.id));
  const acima = grupo.filter((p) => (p.overall || 0) > (player.overall || 0)).length;
  const t = P.vagasTitular[player.group] || 1, r = P.vagasRotacao[player.group] || 1;
  return acima < t ? "titular" : acima < t + r ? "rotacao" : "reserva";
}

// EMPRESTIMO-002 (06/12): relevante para o clube = está entre os 16
// melhores overalls do elenco (os 11 e as 5 trocas), OU tem overall acima da
// média do elenco, OU é promessa (até 21 anos, potencial acima da média de
// overall do elenco). Quem é relevante não fica disponível para empréstimo.
export const RELEVANCIA = { topo: 16, idadePromessa: 21 };
export function relevanteNoElenco(player, roster, P = MER_PARAMETROS) {
  const R = (P && P.relevancia) || RELEVANCIA;
  const todos = (roster || []).some((p) => String(p.id) === String(player.id)) ? roster : [...(roster || []), player];
  if (!todos.length) return false;
  const ovr = (p) => Number(p.overall) || 0;
  const acima = todos.filter((p) => String(p.id) !== String(player.id) && ovr(p) > ovr(player)).length;
  if (acima < R.topo) return true;
  const media = todos.reduce((s, p) => s + ovr(p), 0) / todos.length;
  if (ovr(player) > media) return true;
  return (Number(player.age) || 99) <= R.idadePromessa && (Number(player.potential) || 0) > media;
}

// EMPRESTIMO-DISPONIVEL (15/11): o clube põe para empréstimo quem precisa de
// minutos: reserva no próprio elenco, com a posição coberta sem ele, e que
// não está emprestado. Calculado na hora (o jogo não guarda minutos).
// EMPRESTIMO-002 (06/12): e não é relevante para o clube (relevanteNoElenco).
export function precisaDeMinutos(player, roster, P = MER_PARAMETROS) {
  if (!player || player.onLoanFromClubId != null) return false;
  if (papelNoElenco(player, roster, P) !== "reserva") return false;
  if (relevanteNoElenco(player, roster, P)) return false;
  const grupo = (roster || []).filter((p) => p.group === player.group && String(p.id) !== String(player.id));
  return grupo.length >= (P.coberturaMinima[player.group] || 1);
}
// Salário mínimo (%) que o clube aceita para quem está disponível.
export const EMPRESTIMO_DISPONIVEL_PCT_MIN = 50;

// VENDA-DISPONIVEL (17/11): a CPU põe à venda, pelos sinais do jogador
// (decisão do Murilo: "a CPU deve definir os critérios"), quem não é
// titular, tem a posição coberta sem ele, não está emprestado e tem pelo
// menos um motivo. Calculado na hora (nada no save). ctx: { rodadas (jogos
// da liga já disputados), contaJogos (a divisão do clube conta os jogos de
// cada jogador), temporada, salarioJusto }. Devolve os códigos dos motivos
// (vazio = não está à venda).
// `ativa = false` desliga a regra inteira (motivos, efeito e trava): só os
// testes de equivalência com as cópias congeladas do motor.
export const A_VENDA = { ativa: true, rodadasMin: 5, poucosJogos: 0.30, margemInsatisfeito: 3, idadeExcedente: 24, salarioAlto: 1.4, pctMinimo: 0.90 };
export const MOTIVO_A_VENDA = {
  insatisfeito: "Insatisfeito", "poucos-jogos": "Poucos jogos", "fim-de-contrato": "Fim de contrato",
  excedente: "Excedente", "salario-alto": "Salário alto",
};
export function motivosAVenda(player, roster, ctx = {}, P = MER_PARAMETROS) {
  if (!A_VENDA.ativa || !player || player.onLoanFromClubId != null) return [];
  const papel = papelNoElenco(player, roster, P);
  if (papel === "titular") return [];
  const grupo = (roster || []).filter((p) => p.group === player.group && String(p.id) !== String(player.id));
  if (grupo.length < (P.coberturaMinima[player.group] || 1)) return [];
  const m = [];
  const r = ctx.rodadas || 0;
  const poucos = !!ctx.contaJogos && r >= A_VENDA.rodadasMin && (player.appsSeason || 0) / r < A_VENDA.poucosJogos;
  if (poucos) {
    const titulares = grupo.slice().sort((a, b) => (b.overall || 0) - (a.overall || 0)).slice(0, P.vagasTitular[player.group] || 1);
    const pior = Math.min(...titulares.map((p) => p.overall || 0));
    if ((player.overall || 0) >= pior - A_VENDA.margemInsatisfeito) m.push("insatisfeito");
    m.push("poucos-jogos");
  }
  if (ctx.temporada != null && player.contractUntil != null && player.contractUntil <= ctx.temporada) m.push("fim-de-contrato");
  if (papel === "reserva" && (player.age || 0) >= A_VENDA.idadeExcedente) m.push("excedente");
  if (ctx.salarioJusto > 0 && (player.wage || 0) > ctx.salarioJusto * A_VENDA.salarioAlto) m.push("salario-alto");
  // PARIDADE-CPU · E4: quem pede para sair (moral baixa e banco seguido, a
  // regra do seu elenco) também está à venda por insatisfação.
  if (player.wantsTransfer && !m.includes("insatisfeito")) m.unshift("insatisfeito");
  return m;
}

// Jeito do atleta, fixo por id, em [-1, 1].
export function jeitoDoAtleta(id) {
  let h = 2166136261;
  for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 2001) / 1000 - 1;
}

// Clube vendedor: quanto custa perder o jogador, com importância,
// cobertura da posição, reposição e janela (MER-04). ctx: { baseValue,
// fimDeJanela }. Devolve { reserva, papel, faltam, semReposicao }.
// Mercado, etapa 2 (economia v5): a pedida pelas faixas do handoff (seção 3).
export const PEDIDA_V5 = {
  jovem: { reserva: 0.8, rotacao: 1.05, titular: 1.3 }, jovemIdade: 23, jovemMargem: 4,
  titularLongo: 1.3, semReposicao: 0.25, semCobertura: 0.25, teto: 1.8,
  titularCurto: 1.0, titularCurtoSemReposicao: 0.15,
  rotacao: 1.0, rotacaoSemCobertura: 0.1, reserva: 0.9, reservaFimDeContrato: 0.8,
  fimDeJanela: 1.05, caixaApertado: 0.9,
};
export function pedidaV5(player, roster, ctx = {}, P = MER_PARAMETROS, V = PEDIDA_V5) {
  const base = ctx.baseValue != null ? ctx.baseValue : player.value;
  const papel = papelNoElenco(player, roster, P);
  const grupo = roster.filter((p) => p.group === player.group && String(p.id) !== String(player.id));
  const faltam = Math.max(0, (P.coberturaMinima[player.group] || 1) - grupo.length);
  const semReposicao = papel !== "reserva" && !grupo.some((p) => (p.overall || 0) >= (player.overall || 0) - P.reposicaoMargem);
  const anos = player.contractUntil != null && ctx.seasonYear != null ? player.contractUntil - ctx.seasonYear : 2;
  const jovem = (player.age || 30) <= V.jovemIdade && (player.potential || 0) - (player.overall || 0) >= V.jovemMargem;
  let fator, recusa = false;
  if (jovem) fator = V.jovem[papel];
  else if (papel === "titular" && anos >= 2) {
    fator = Math.min(V.teto, V.titularLongo + (semReposicao ? V.semReposicao : 0) + (faltam > 0 ? V.semCobertura : 0));
    recusa = semReposicao && faltam > 0;
  } else if (papel === "titular") fator = V.titularCurto + (semReposicao ? V.titularCurtoSemReposicao : 0);
  else if (papel === "rotacao") fator = V.rotacao + (faltam > 0 ? V.rotacaoSemCobertura : 0);
  else fator = anos < 1 ? V.reservaFimDeContrato : V.reserva;
  if (ctx.fimDeJanela) fator *= V.fimDeJanela;
  if (ctx.caixaApertado) fator *= V.caixaApertado;
  return { reserva: Math.round((base * fator) / 1000) * 1000, papel, faltam, semReposicao, recusa, fator: Math.round(fator * 1000) / 1000, jovem, anos };
}

export function reservaParaProposta(player, seller, ctx = {}, P = MER_PARAMETROS) {
  const base = ctx.baseValue != null ? ctx.baseValue : player.value;
  if (ctx.pedidaV5 && !ctx.aVenda) return pedidaV5(player, seller.roster || seller.squad || [], ctx, P);
  const roster = seller.roster || seller.squad || [];
  const papel = papelNoElenco(player, roster, P);
  // VENDA-DISPONIVEL: à venda, o clube aceita a partir de 90% do valor, sem
  // prêmio de importância nem de janela.
  if (ctx.aVenda) return { reserva: Math.round(base * A_VENDA.pctMinimo / 1000) * 1000, papel, faltam: 0, semReposicao: false, aVenda: true };
  const grupo = roster.filter((p) => p.group === player.group && String(p.id) !== String(player.id));
  const faltam = Math.max(0, (P.coberturaMinima[player.group] || 1) - grupo.length);
  const semReposicao = papel !== "reserva" && !grupo.some((p) => (p.overall || 0) >= (player.overall || 0) - P.reposicaoMargem);
  const de_sempre = calculateSellerReservationValue(player, seller, ctx);
  const fator = P.importancia[papel] * (1 + faltam * P.fatorPorFalta) * (semReposicao ? P.fatorSemReposicao : 1) * (ctx.fimDeJanela ? P.fatorFimDeJanela : 1);
  const reserva = Math.round(clamp(de_sempre * fator, de_sempre, base * P.reservaTeto) / 1000) * 1000;
  return { reserva, papel, faltam, semReposicao };
}

// Motivo do clube vendedor ao recusar ou contrapor (para a tela).
export function motivoDoVendedor(r, nomeClube) {
  if (r.recusa) return `O ${nomeClube} não negocia: é titular, sem reposição no elenco e sem peças suficientes na posição.`;
  if (r.semReposicao && r.papel === "titular") return `O ${nomeClube} não quer perder um titular sem ter quem o substitua.`;
  if (r.faltam > 0) return `O ${nomeClube} ficaria sem peças suficientes nessa posição.`;
  if (r.papel === "titular") return `É titular do ${nomeClube}: o clube só libera por um valor mais alto.`;
  return `O ${nomeClube} considera a proposta abaixo do valor do jogador.`;
}

// Atleta (MER-04): avalia salário, papel, divisão, força do clube e
// reputação do técnico. oferta: { salario, papel, anos }. ctx: { papelAtual,
// divisaoAtual, divisaoComprador (0 = Série A), forcaAtual, forcaComprador,
// reputacao }. Devolve { decisao: "aceita" | "pede" | "recusa",
// salarioPedido?, motivo, utilidade, termos }.
export function avaliacaoAtleta(player, oferta, ctx = {}, P = MER_PARAMETROS) {
  const A = P.atleta;
  const atual = Math.max(1, player.wage || 1);
  const salario = Math.max(1, oferta.salario || atual);
  // VENDA-DISPONIVEL: à venda, ele aceita o salário atual se for titular ou
  // rotação no seu time.
  if (ctx.aVenda && (oferta.papel === "titular" || oferta.papel === "rotacao") && salario >= atual) {
    return { decisao: "aceita", motivo: null, utilidade: 0, termos: {}, aVenda: true };
  }
  const termos = {
    salario: A.salario * Math.log(salario / atual),
    papel: A.papel * ((RANK_PAPEL[oferta.papel] ?? 1) - (RANK_PAPEL[ctx.papelAtual] ?? 1)),
    divisao: A.divisao * ((ctx.divisaoAtual ?? 0) - (ctx.divisaoComprador ?? 0)),
    forca: A.forca * clamp(((ctx.forcaComprador ?? 70) - (ctx.forcaAtual ?? 70)) / 10, -2, 2),
    reputacao: A.reputacao * clamp(((ctx.reputacao ?? 50) - 50) / 50, -1, 1),
    duracao: (player.age || 0) >= 29 ? A.duracaoVeterano * ((oferta.anos || 3) - 2) : 0,
    jeito: A.jeito * jeitoDoAtleta(player.id),
  };
  const utilidade = Object.values(termos).reduce((s, x) => s + x, 0);
  if (utilidade >= 0) return { decisao: "aceita", motivo: null, utilidade, termos };
  const semSalario = utilidade - termos.salario;
  // Arredonda para cima (R$ 100) e fica sempre acima do oferecido: pedir o
  // mesmo salário, ou menos, não faria sentido na tela.
  const salarioPedido = Math.max(Math.ceil((atual * Math.exp((0.02 - semSalario) / A.salario)) / 100) * 100, Math.ceil((salario + 1) / 100) * 100);
  if (utilidade >= -A.faixaConversa && salarioPedido <= atual * A.salarioPedidoTeto) {
    return { decisao: "pede", salarioPedido, motivo: "Ele aceita com um salário maior.", utilidade, termos };
  }
  return { decisao: "recusa", motivo: motivoDoAtleta(termos, ctx, oferta), utilidade, termos };
}
function motivoDoAtleta(t, ctx, oferta) {
  const pior = Object.entries(t).filter(([k]) => k !== "jeito").sort((a, b) => a[1] - b[1])[0];
  switch (pior && pior[0]) {
    case "divisao": return "Ele não quer jogar numa divisão abaixo da atual.";
    case "papel": return `Ele quer garantia de jogar: não aceita ser ${NOME_PAPEL[oferta.papel] || "reserva"}${ctx.papelAtual === "titular" ? " sendo titular hoje" : ""}.`;
    case "forca": return "Ele prefere um clube mais forte que o atual.";
    case "reputacao": return "Ele não se convenceu do projeto do técnico.";
    case "salario": return "O salário oferecido está abaixo do que ele ganha.";
    default: return "Ele não se interessou pela proposta.";
  }
}

// Salário sugerido para a tela: o que o atleta aceitaria com o papel
// dado (arredondado; nunca abaixo do atual).
// MERCADO-001 (v6): com `ctx.salarioReferencia` (a faixa do destino para o
// papel, economia.salarioDeReferencia), a sugestão não fica abaixo dela: a
// oferta já sai no nível do destino. A decisão do atleta segue contra o
// salário atual (a faixa entra no que se oferece, não numa recusa).
export function salarioSugerido(player, papel, ctx = {}, P = MER_PARAMETROS) {
  const r = avaliacaoAtleta(player, { salario: player.wage, papel, anos: 3 }, ctx, P);
  const s = r.decisao === "aceita" ? player.wage : r.salarioPedido || Math.round(player.wage * 1.5 / 100) * 100;
  return ctx.salarioReferencia ? Math.max(s, Math.round(ctx.salarioReferencia / 100) * 100) : s;
}

// Empréstimo (MER-05): o clube de origem (dono) e o jogador avaliam.
// ped: { duracao: "temporada" | "meia", pct: 50 | 75 | 100 }. ctx: {
// papelNaOrigem, rosterOrigem, papelNoDestino }. Devolve { decisao:
// "aceita" | "contra" | "recusa", pctPedido?, motivo, utilidade }.
export function avaliacaoEmprestimo(player, ped, ctx = {}, P = MER_PARAMETROS) {
  const E = P.emprestimo;
  const papel = ctx.papelNaOrigem || "reserva";
  // EMPRESTIMO-DISPONIVEL: quem o clube pôs para empréstimo sai se for jogar
  // no destino (titular ou rotação) e com pelo menos 50% do salário.
  if (ctx.disponivel) {
    const vaiJogarLa = ctx.papelNoDestino === "titular" || ctx.papelNoDestino === "rotacao";
    if (!vaiJogarLa) return { decisao: "recusa", motivo: "Ele precisa de minutos: o clube só empresta se ele for jogar no seu time.", utilidade: -1, lado: "clube", disponivel: true };
    if ((ped.pct || 50) >= EMPRESTIMO_DISPONIVEL_PCT_MIN) return { decisao: "aceita", motivo: null, utilidade: 0, lado: "clube", disponivel: true };
  }
  // Jogador: titular na origem que viraria reserva no destino recusa.
  if (ctx.papelNoDestino && RANK_PAPEL[ctx.papelNoDestino] < RANK_PAPEL[papel] && papel === "titular") {
    return { decisao: "recusa", motivo: "Ele é titular e não aceita ir para ser reserva.", utilidade: -1, lado: "jogador" };
  }
  const grupo = (ctx.rosterOrigem || []).filter((p) => p.group === player.group && String(p.id) !== String(player.id));
  const semCobertura = grupo.length < (P.coberturaMinima[player.group] || 1);
  const vaiJogar = ctx.papelNoDestino === "titular" || ctx.papelNoDestino === "rotacao";
  const termos = {
    papel: E.papel[papel],
    cobertura: semCobertura ? E.semCobertura : 0,
    desenvolvimento: (player.age || 30) <= 21 && papel === "reserva" && vaiJogar ? E.desenvolvimento : 0,
    duracao: ped.duracao === "meia" ? E.meiaTemporada : 0,
    salario: E.salario * (((ped.pct || 50) - 50) / 50),
  };
  const utilidade = Object.values(termos).reduce((s, x) => s + x, 0);
  if (utilidade >= 0) return { decisao: "aceita", motivo: null, utilidade, termos, lado: "clube" };
  if (utilidade >= -E.faixaConversa) {
    for (const pct of [75, 100]) {
      if (pct <= (ped.pct || 50)) continue;
      const u = utilidade + E.salario * ((pct - (ped.pct || 50)) / 50);
      if (u >= 0) return { decisao: "contra", pctPedido: pct, motivo: `O clube aceita se você pagar ${pct}% do salário.`, utilidade, termos, lado: "clube" };
    }
  }
  const motivo = papel === "titular" ? (semCobertura ? "É titular e o clube não tem quem o substitua." : "É titular: o clube não abre mão dele agora.")
    : semCobertura ? "O clube ficaria sem peças nessa posição." : "O clube não viu vantagem no empréstimo nessas condições.";
  return { decisao: "recusa", motivo, utilidade, termos, lado: "clube" };
}

// LACUNAS-001 (G7a, 17/12/2026): troca. Um atleta seu entra como parte do
// pagamento de uma contratação, avaliado pelo valor de mercado com 20% de
// desconto (o clube que recebe assume o risco). O crédito nunca passa do
// valor da proposta; o resto sai do caixa como sempre.
export const TROCA = { desconto: 0.2, minPrincipal: 14 };
export function creditoDaTroca(p, valorProposta) {
  const c = Math.round(((p && p.value) || 0) * (1 - TROCA.desconto) / 1000) * 1000;
  return Math.max(0, Math.min(Math.round(Number(valorProposta) || 0), c));
}
// Motivo para o atleta não poder entrar na troca (null: pode).
export function motivoSemTroca(CAREER, p) {
  if (!p) return "Esse atleta não está no seu elenco.";
  if (p.origin !== "principal") return "Só atletas do elenco principal (nem base nem emprestados) entram em troca.";
  if (CAREER.squad.filter((x) => x.origin === "principal").length <= TROCA.minPrincipal) return `O elenco principal não pode ficar com menos de ${TROCA.minPrincipal} jogadores.`;
  if ((CAREER.pendingListings || []).some((l) => String(l.playerId) === String(p.id))) return "Esse atleta está anunciado à venda.";
  if ((CAREER.pendingOffersOut || []).some((o) => o.troca && String(o.troca.playerId) === String(p.id) && o.status !== "recusada")) return "Esse atleta já está em outra proposta de troca.";
  return null;
}
