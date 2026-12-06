/* ===================================================================
   MOTOR — Acordos fora da janela (JANELA-001, 06/12/2026)
   -------------------------------------------------------------------
   Pedido do Murilo: "Liberar contratações fora da janela mas elas só se
   efetivam quando a janela abre. Isso permite maior prazo pra negociar".
   Regras J1–J11 aprovadas em 06/12 (docs/HANDOFF_CLAUDE.md).

   - J2 Fora da janela a proposta de compra e o pedido de empréstimo
     correm igual; a proposta enviada fora da janela leva `foraDaJanela`.
   - J3 Fechou fora da janela: vira acordo (status "acordada") na própria
     proposta. Nada é pago, ninguém muda de clube, o salário não começa.
   - J4 Na primeira semana da janela (antes do mercado da CPU) o acordo se
     efetiva: pagamento como foi fechado, jogador no elenco, salário.
   - J5 Proposta enviada dentro da janela segue como antes (chega na hora).
   - J6 O acordo conta desde já para caixa, folha e elenco; na efetivação
     entra mesmo que o caixa tenha piorado.
   - J7 Até ACORDOS_MAX entre acordos e propostas abertas fora da janela;
     acordo não se cancela.
   - J8 Jogador que saiu do clube ou com contrato vencido na virada: o
     acordo cai com aviso. Lesão não cancela.
   - J9 A CPU segue negociando só na janela.
   Empréstimo de entrada: o acordo guarda o pedido (`emprestimo`); a
   duração de meia temporada conta a partir da chegada.
=================================================================== */

import { carreiraAtual, rodadasDaTemporada } from "./estado.js";
import { pushNotification } from "./registro.js";
import { abbreviateName, fmtBRL } from "./texto.js";
import { avisar, finalizeIncomingPurchase, ganchos, leagueSquadFor, pushTransferLog, transferWindowStatus } from "./semana.js";
import { finalizeLoanInAgora } from "./clube.js";

export const ACORDOS_MAX = 3;
const ABERTAS = new Set(["pending", "countered", "pede-salario"]);

export function acordos(CAREER = carreiraAtual()) {
  return (CAREER.pendingOffersOut || []).filter((o) => o.status === "acordada");
}
export function janelaFechada(CAREER = carreiraAtual()) {
  return !transferWindowStatus(CAREER.currentRound).open;
}
// "em julho" (com calendário) ou "na abertura da janela".
export function quandoChega(CAREER = carreiraAtual()) {
  const w = transferWindowStatus(CAREER.currentRound);
  if (w.open) return null;
  const m = /reabre em (\S+)/.exec(w.opensLabel || "");
  return m ? `em ${m[1]}` : "na abertura da janela";
}
// J7: quantos acordos ainda cabem (acordos + propostas abertas fora da janela).
export function vagasDeAcordo(CAREER = carreiraAtual()) {
  const abertas = (CAREER.pendingOffersOut || []).filter((o) => o.foraDaJanela && ABERTAS.has(o.status)).length;
  return Math.max(0, ACORDOS_MAX - acordos(CAREER).length - abertas);
}
// J6: o salário e as vagas no elenco que os acordos já ocupam.
export function folhaDosAcordos(CAREER = carreiraAtual()) {
  return acordos(CAREER).reduce((t, o) => t + (o.salario || 0), 0);
}
export function limiteTexto() {
  return `Você já tem ${ACORDOS_MAX} negociações fora da janela (acordos e propostas). Espere a janela abrir para fazer outra.`;
}

// J3/J5: a proposta enviada fora da janela que fecha com a janela fechada.
export function deveAcordar(o) {
  return !!(o && o.foraDaJanela) && janelaFechada();
}
export function acordar(o, termos) {
  const CAREER = carreiraAtual();
  Object.assign(o, termos || {});
  o.status = "acordada";
  o.counterValue = null; o.salarioPedido = null; o.motivo = null; o.rivalOffer = null;
  o.chegaEm = quandoChega(CAREER) || "na abertura da janela";
  o.acordadaEm = { temporada: CAREER.seasonYear, rodada: CAREER.currentRound };
  const quem = abbreviateName(o.playerName);
  const texto = o.tipo === "emprestimo"
    ? `Acordo fechado: ${quem} chega emprestado do ${o.clubName} ${o.chegaEm}, quando a janela abrir.`
    : `Acordo fechado: ${quem} chega do ${o.clubName} ${o.chegaEm}, quando a janela abrir. Nada é pago até lá.`;
  avisar({ title: "Acordo fechado", detail: texto }, { type: "pos" });
  pushNotification("proposta", texto);
  pushTransferLog(o.tipo === "emprestimo"
    ? `Acordo de empréstimo com o ${o.clubName} por ${o.playerName}: chega ${o.chegaEm}.`
    : `Acordo com o ${o.clubName} por ${o.playerName} (${fmtBRL(o.offerValue)}): chega ${o.chegaEm}.`, CAREER.currentRound);
  return o;
}

// J1: o pedido de empréstimo aceito fora da janela vira acordo na lista de
// propostas (tipo "emprestimo"; offerValue = a taxa, salario = a parte paga).
export function acordoDeEmprestimo(CAREER, clubId, clubName, p, { duracao, percentual, buyOption, salario, taxa }) {
  CAREER.pendingOffersOut = CAREER.pendingOffersOut || [];
  let id = `acordo_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
  for (let k = 2; CAREER.pendingOffersOut.some((o) => o.id === id); k++) id = `${id.replace(/~\d+$/, "")}~${k}`;
  const o = {
    id, tipo: "emprestimo", playerId: p.id, playerName: p.name, clubId: String(clubId), clubName,
    marketValue: p.value, offerValue: taxa || 0, installments: 1, roundsLeft: 0, status: "pending", counterValue: null,
    submittedRound: CAREER.currentRound, foraDaJanela: true,
    emprestimo: { duracao, percentual, buyOption: buyOption || null },
  };
  CAREER.pendingOffersOut.push(o);
  return acordar(o, { salario });
}

function noticia(CAREER, texto) {
  CAREER.newsFeed = [{ type: "mercado", mine: true, texto, round: CAREER.currentRound, seasonYear: CAREER.seasonYear }, ...(CAREER.newsFeed || [])];
  if (CAREER.newsFeed.length > 60) CAREER.newsFeed.length = 60; // registro.NEWS_FEED_MAX
}
function cair(CAREER, o, motivo) {
  const texto = `O acordo por ${abbreviateName(o.playerName)} caiu: ${motivo}`;
  avisar(texto, { type: "warn" });
  pushNotification("proposta", texto);
  pushTransferLog(`O acordo com o ${o.clubName} por ${o.playerName} caiu: ${motivo}`, CAREER.currentRound);
}

// J4: na janela aberta, cada acordo se efetiva (chamado antes do mercado da
// CPU, na semana com e sem jogo). Devolve quantos jogadores chegaram.
export function efetivarAcordos(round) {
  const CAREER = carreiraAtual();
  const lista = acordos(CAREER);
  if (!lista.length || janelaFechada(CAREER)) return 0;
  let chegaram = 0;
  for (const o of lista) {
    CAREER.pendingOffersOut = (CAREER.pendingOffersOut || []).filter((x) => x !== o);
    const p = leagueSquadFor(o.clubId).find((x) => String(x.id) === String(o.playerId));
    // J8: saiu do clube (ou do mundo do jogo) ou o contrato venceu na virada.
    if (!p) { cair(CAREER, o, `ele não está mais no ${o.clubName}.`); continue; }
    if (p.contractUntil != null && p.contractUntil < CAREER.seasonYear) { cair(CAREER, o, `o contrato dele com o ${o.clubName} terminou.`); continue; }
    let ok;
    if (o.tipo === "emprestimo") {
      const e = o.emprestimo || {};
      const rodadas = rodadasDaTemporada(CAREER);
      const returnRound = e.duracao === "meia" ? Math.min((CAREER.currentRound || 1) + Math.round(rodadas / 2), rodadas) : null;
      ok = finalizeLoanInAgora(String(o.clubId), p.id, { returnRound, buyOption: e.buyOption || null, wagePct: e.percentual, avaliado: true, acordo: true });
    } else {
      ok = finalizeIncomingPurchase({ ...o, acordo: true }).ok;
    }
    if (!ok) { cair(CAREER, o, "a transferência não pôde ser concluída."); continue; }
    chegaram++;
    const texto = o.tipo === "emprestimo"
      ? `${abbreviateName(o.playerName)} chegou emprestado do ${o.clubName}: o acordo fechado fora da janela foi concluído.`
      : `${abbreviateName(o.playerName)} chegou do ${o.clubName}: o acordo fechado fora da janela foi concluído (${fmtBRL(o.offerValue)}).`;
    pushNotification("proposta", texto);
    noticia(CAREER, texto);
  }
  return chegaram;
}

ganchos.efetivarAcordos = efetivarAcordos;
