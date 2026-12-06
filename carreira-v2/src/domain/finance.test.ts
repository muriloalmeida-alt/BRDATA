// Testes do domínio de Finanças: node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildFinance } from "./finance.ts";
import type { Career, Player } from "./types.ts";

const P = (id: string, origin: string, wage: number): Player => ({ id, name: id, group: "M", overall: 60, origin, wage });
function career(): Career {
  return {
    clubId: "me", clubName: "Eu", seasonYear: 2026, currentRound: 5, schedule: {}, standings: {},
    finances: { cash: 12_400_000, wageCap: 5_000_000 },
    squad: [P("a", "principal", 2_000_000), P("b", "loan", 1_100_000), P("c", "base", 900_000)],
    financeLedger: [{ round: 4, type: "salario", label: "Salários", amount: -310_000 }, { round: 4, type: "bilheteria", label: "Bilheteria", amount: 1_250_000 }, { round: 3, type: "tv", label: "Cota de TV", amount: 800 }],
  };
}

test("saldo curto como no legado; folha = principal + emprestados (base fora) × teto", () => {
  const f = buildFinance(career());
  assert.equal(f.cashText, "R$ 12,4 mi");
  assert.equal(f.negative, false);
  assert.deepEqual(f.wage, { bill: "R$ 3,1 mi", cap: "R$ 5 mi", over: false });
});

test("saldo negativo e folha acima do teto", () => {
  const c = career(); c.finances = { cash: -450_000, wageCap: 3_000_000 };
  const f = buildFinance(c);
  assert.equal(f.cashText, "-R$ 450 mil");
  assert.equal(f.negative, true);
  assert.equal(f.wage.over, true);
});

test("extrato na ordem gravada (mais recente primeiro) com sinal", () => {
  const f = buildFinance(career());
  assert.deepEqual(f.ledger.map((l) => [l.round, l.label, l.text]), [[4, "Salários", "−R$ 310 mil"], [4, "Bilheteria", "+R$ 1,3 mi"], [3, "Cota de TV", "+R$ 800"]]);
  const c = career(); delete c.financeLedger; delete c.finances;
  assert.deepEqual(buildFinance(c).ledger, []);
  assert.equal(buildFinance(c).wage.cap, null);
});

// MERCADO-001, etapa 4: orçamento (economia v5).
test("orçamento: espaço de folha, orçamento da temporada (base − gasto + vendas) e parcelas próximas primeiro", () => {
  const c = career();
  c.economia = { versao: 5, clube: { orcamentoTransferencias: 10_000_000 }, orcamento: { temporada: 2026, gasto: 4_000_000, vendas: 1_500_000 } };
  c.parcelasMensais = [{ valor: 62_500, meses: 20, label: "Parcela de Fulano" }, { valor: 30_000, meses: 3, label: "Parcela de Ciclano" }];
  const b = buildFinance(c).budget!;
  assert.equal(b.wageRoom, "R$ 1,9 mi"); // 5 mi − 3,1 mi
  assert.equal(b.transfer, "R$ 7,5 mi");
  assert.equal(b.monthly, "R$ 93 mil/mês");
  assert.deepEqual(b.installments.map((i) => i.label), ["Parcela de Ciclano", "Parcela de Fulano"]);
  // Orçamento de outra temporada não conta; sem economia v5, sem a seção.
  c.economia.orcamento = { temporada: 2025, gasto: 9_000_000 };
  assert.equal(buildFinance(c).budget!.transfer, "R$ 10 mi");
  assert.equal(buildFinance(career()).budget, null);
});

// SAF-001: o seu clube virou SAF.
test("SAF: dono, aporte por temporada, parcelas recebidas/retidas e a regra da próxima; sem SAF, sem a seção", () => {
  assert.equal(buildFinance(career()).saf, null);
  const c = career();
  c.saf = { me: { dono: "Grupo Atlântida Capital", desde: 2027, parcela: 18_000_000, total: 10, pagas: 3, retidas: 1, recebido: 54_000_000 }, outro: { dono: "X", desde: 2027, parcela: 1 } };
  const s = buildFinance(c).saf!;
  assert.deepEqual([s.owner, s.since, s.perSeason, s.received, s.paid, s.held, s.left], ["Grupo Atlântida Capital", 2027, "R$ 18 mi", "R$ 54 mi", 3, 1, 6]);
  assert.match(s.rule, /sem caixa negativo e com a folha dentro do teto/);
  c.saf.me.pagas = 9;
  assert.equal(buildFinance(c).saf!.rule, "O aporte do dono terminou.");
});

test("SAF-002: negociação em andamento nas Finanças (some com a venda feita ou encerrada)", () => {
  const c = career();
  assert.equal(buildFinance(c).safTalk, null);
  c.safRadar = { me: { interesse: true, dono: "Meridiano Capital", avancou: null, coletiva: "pendente" } };
  let t = buildFinance(c).safTalk!;
  assert.equal(t.owner, "Meridiano Capital");
  assert.match(t.status, /Em conversas/);
  assert.equal(t.stance, null);
  c.safRadar.me.coletiva = "C"; c.safRadar.me.avancou = true;
  t = buildFinance(c).safTalk!;
  assert.match(t.status, /avançada/);
  assert.equal(t.stance, "contra a venda");
  c.safRadar.me.encerrado = "desistiu";
  assert.equal(buildFinance(c).safTalk, null);
  c.safRadar = { me: { interesse: false } };
  assert.equal(buildFinance(c).safTalk, null);
});

test("BANCO-001: linha do empréstimo bancário — some com caixa saudável; convite abaixo de R$ 3 mi ou no vermelho; parcelas com empréstimo", () => {
  const c = career();
  assert.equal(buildFinance(c).bank, null);
  c.finances!.cash = 2_000_000;
  assert.match(buildFinance(c).bank!.sub, /^Caixa baixo/);
  c.finances!.cash = -500_000;
  assert.match(buildFinance(c).bank!.sub, /^Caixa no vermelho/);
  c.finances!.cash = 9_000_000;
  c.emprestimoBancario = { valor: 5_000_000, taxa: 0.02, meses: 24, parcela: 264_400, pagas: 3 };
  const b = buildFinance(c).bank!;
  assert.equal(b.active, true);
  assert.match(b.sub, /^3 de 24 parcelas pagas/);
});
