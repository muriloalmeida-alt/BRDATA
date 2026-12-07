// Finanças (CAP02-T06) — "Cuide do seu clube.": saldo disponível, folha
// salarial × teto em texto (sem barra nem gráfico) e últimas movimentações
// do extrato (decisões de 01/11). Mesmas fontes e regras do legado
// (renderCentral: wageBillOf, finances.wageCap; renderExtratoScreen:
// financeLedger, mais recente primeiro; fmtBRLShort). Só leitura.
import type { Career } from "./types.ts";
import { BANK_CASH_LIMIT } from "./bank.ts";
import { moneyShort } from "./home.ts";
import { wageBill } from "../../../public/js/motor/financas.js";

export const RECENT_LEDGER = 5;

export interface LedgerRow { round: number; label: string; amount: number; text: string }
export interface FinanceModel {
  cash: number;
  cashText: string;
  negative: boolean;
  wage: { bill: string; cap: string | null; over: boolean };
  ledger: LedgerRow[]; // completo, mais recente primeiro (como o extrato atual)
  // MERCADO-001 (economia v5): espaço de folha, orçamento da temporada e as
  // parcelas mensais das compras (null nas carreiras de antes).
  budget: { wageRoom: string; wageRoomNeg: boolean; transfer: string | null; installments: { label: string; text: string }[]; monthly: string | null } | null;
  // SAF-001: o seu clube virou SAF (null = não).
  saf: SafModel | null;
  // SAF-002: negociação de venda do clube em andamento (null = nenhuma).
  safTalk: SafTalkModel | null;
  // BANCO-001: linha "Empréstimo bancário" (null = caixa saudável e sem empréstimo).
  bank: { sub: string; active: boolean } | null;
  // SAF-003 (S4): o subtítulo do Centro de treinamento no Clube (Estrutura).
  ct: string;
}
export interface SafTalkModel { owner: string; status: string; stance: string | null }
export interface SafModel { owner: string; since: number; perSeason: string; received: string; paid: number; held: number; total: number; left: number; rule: string; upfront: string | null; formerName: string | null }

// SAF-001: dono, aporte por temporada, parcelas recebidas/retidas e a regra
// da próxima (a mesma do motor, saf.js: caixa sem negativo e folha no teto).
export function buildSaf(career: Career): SafModel | null {
  const s = career.saf?.[String(career.clubId)];
  if (!s) return null;
  const total = s.total || 10, paid = s.pagas || 0, held = s.retidas || 0, left = Math.max(0, total - paid - held);
  // SAF-003 (S2): na compra só entra o aporte; a 1ª parcela vem na virada
  // seguinte sem exigência (SAFs de antes já receberam a 1ª na compra).
  const rule = left <= 0 ? "O aporte do dono terminou."
    : paid + held === 0 ? "A 1ª parcela entra na próxima virada. Da 2ª em diante, só se o clube fechar a temporada sem caixa negativo e com a folha dentro do teto."
    : "A próxima parcela entra na virada se o clube fechar a temporada sem caixa negativo e com a folha dentro do teto.";
  const nome = s.nome || s.nomePendente;
  return {
    owner: s.dono, since: s.desde, perSeason: moneyShort(s.parcela), received: moneyShort(s.recebido || 0), paid, held, total, left, rule,
    upfront: s.aporte ? moneyShort(s.aporte) : null, formerName: nome && nome.antigo ? nome.antigo : null,
  };
}

// SAF-003 (S4): o nível do CT (o mesmo do motor, saf.nivelDoCt).
export function ctSub(career: Career): string {
  const s = career.saf?.[String(career.clubId)];
  if (!s?.ct) return "Nível 1";
  return (career.seasonYear || 0) >= s.ct.desde ? "Nível 2 · CT novo do dono" : `Nível 1 · CT novo em ${s.ct.desde}`;
}

// SAF-002: o rumor/negociação do seu clube na temporada (safRadar).
const STANCE: Record<string, string> = { A: "a favor da venda", B: "neutra (assunto da diretoria)", C: "contra a venda" };
export function buildSafTalk(career: Career): SafTalkModel | null {
  const r = career.safRadar?.[String(career.clubId)];
  if (!r || !r.interesse || !r.dono || r.encerrado || career.saf?.[String(career.clubId)]) return null;
  const status = r.avancou === true ? "Negociação avançada: a venda pode sair na virada da temporada, se o caixa seguir abaixo de R$ 3 mi."
    : r.avancou === false ? "A negociação esfriou: a venda não deve sair nesta temporada."
    : "Em conversas com a diretoria. A negociação se define nas últimas rodadas; se o caixa passar de R$ 3 mi, o investidor desiste.";
  return { owner: r.dono, status, stance: r.coletiva && STANCE[r.coletiva] ? STANCE[r.coletiva] : null };
}

export function buildFinance(career: Career): FinanceModel {
  const cash = career.finances?.cash || 0;
  // Folha: a mesma regra do motor (public/js/motor/financas.js, wageBill) —
  // principal + emprestados (você paga o salário de quem pega emprestado).
  const bill = wageBill(career.squad || []);
  const cap = career.finances?.wageCap;
  return {
    cash,
    cashText: moneyShort(cash),
    negative: cash < 0,
    wage: { bill: moneyShort(bill), cap: cap ? moneyShort(cap) : null, over: !!cap && bill >= cap },
    budget: buildBudget(career, bill, cap),
    saf: buildSaf(career),
    safTalk: buildSafTalk(career),
    bank: buildBankRow(career, cash),
    ct: ctSub(career),
    ledger: (career.financeLedger || []).map((t) => ({
      round: t.round, label: t.label, amount: t.amount,
      text: `${t.amount >= 0 ? "+" : "−"}${moneyShort(Math.abs(t.amount))}`,
    })),
  };
}

// Orçamento (economia v5): espaço de folha = teto − folha; orçamento de
// transferências da temporada = o da base − o gasto + as vendas; parcelas
// mensais das compras, as mais próximas primeiro (por meses restantes).
export function buildBudget(career: Career, bill: number, cap: number | undefined): FinanceModel["budget"] {
  const e = career.economia;
  if (!e || e.versao < 5) return null;
  const room = (cap || 0) - bill;
  const base = e.clube && e.clube.orcamentoTransferencias;
  const o = e.orcamento && e.orcamento.temporada === career.seasonYear ? e.orcamento : null;
  const transfer = base != null ? base - (o ? (o.gasto || 0) - (o.vendas || 0) : 0) : null;
  const parcelas = (career.parcelasMensais || []).filter((p) => p.meses > 0).slice().sort((a, b) => a.meses - b.meses);
  const monthly = parcelas.reduce((t, p) => t + p.valor, 0);
  return {
    wageRoom: moneyShort(room), wageRoomNeg: room < 0,
    transfer: transfer != null ? moneyShort(Math.max(0, transfer)) : null,
    installments: parcelas.map((p) => ({ label: p.label, text: `${moneyShort(p.valor)}/mês · ${p.meses} ${p.meses === 1 ? "parcela" : "parcelas"}` })),
    monthly: parcelas.length ? `${moneyShort(monthly)}/mês` : null,
  };
}

// BANCO-001: com empréstimo, as parcelas; sem ele e com o caixa abaixo do
// limite do banco, o convite.
export function buildBankRow(career: Career, cash: number): FinanceModel["bank"] {
  const e = career.emprestimoBancario;
  if (e && e.meses - (e.pagas || 0) > 0) return { active: true, sub: `${e.pagas || 0} de ${e.meses} parcelas pagas · ${moneyShort(e.parcela)}/mês` };
  if (cash < BANK_CASH_LIMIT) return { active: false, sub: cash < 0 ? "Caixa no vermelho: o banco empresta com juros e parcelas mensais" : "Caixa baixo: o banco empresta com juros e parcelas mensais" };
  return null;
}
