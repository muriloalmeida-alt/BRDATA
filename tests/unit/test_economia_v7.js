// ECON-002 (21/12/2026): economia v7 — os fixtures A–E do briefing do Murilo
// (docs/economia/06_Briefing_ECON002_Motor_Economico.md, seção 11) contra a
// avaliação única do técnico e da CPU (economia.avaliarOperacao), mais o
// razão reconciliável e a verba da diretoria. Sem rede e sem navegador.
//   A) clube médio: à vista e parcelada aprovadas, com caixa e orçamento certos;
//   B) clube pequeno sem orçamento de taxas: empréstimo sem taxa e agente
//      livre aprovados (luvas não gastam o orçamento); acima do teto e taxa
//      com orçamento zero recusados;
//   C) caixa alto com dívida no mês: recusada pelo fluxo;
//   D) abaixo da reserva: neutra passa; a que aumenta a folha não (v7);
//   E) verba da diretoria: R$ 3 mi livres, 40/60 = R$ 1,2 mi + R$ 150 mil/mês;
//      o caixa não muda;
//   F) razão: saldo inicial + entradas − saídas = caixa;
//   G) cenário adverso: risco sinalizado sem barrar; v6 sem as regras novas.
// Uso: node tests/unit/test_economia_v7.js
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");
const ROOT = path.resolve(__dirname, "../..");
globalThis.window = globalThis;

let n = 0, failed = 0;
function check(name, fn) {
  n++;
  try { fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 8).join("\n   ")}`); }
}
const imp = (m) => import(pathToFileURL(path.join(ROOT, "public/js/motor", m)).href);

(async () => {
  const E = await imp("economia.js");
  const F = await imp("financas.js");

  // Fixture A — clube médio: receita 2,4 mi/mês; despesas 1,9 mi (folha 1,3 +
  // operação 0,6); teto 1,5 mi; orçamento de transferências 1,5 mi.
  const A = { v7: true, caixa: 5e6, folha: 1.3e6, teto: 1.5e6, receitaMensal: 2.4e6, despesasMensais: 0.6e6, orcamentoRestante: 1.5e6, mesesNaTemporada: 12 };
  check("A1) Compra à vista de R$ 1 mi com salário de R$ 50 mil: aprovada; caixa R$ 4 mi, margem R$ 150 mil, orçamento R$ 500 mil", () => {
    const r = E.avaliarOperacao(A, { taxa: 1e6, salario: 50e3 });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.paga.agora, 1e6);
    assert.strictEqual(A.caixa - r.paga.agora, 4e6);
    assert.strictEqual(r.depois.folha, 150e3);
    assert.strictEqual(r.depois.orcamento, 500e3);
    // Caixa no fim de 12 meses: 4 mi + 12 × (2,4 − 0,6 − 1,3 − 0,05) = 9,4 mi.
    assert.strictEqual(4e6 + 12 * (2.4e6 - 0.6e6 - 1.3e6 - 50e3), 9.4e6);
  });
  check("A2) Parcelada de R$ 1,2 mi (R$ 300 mil + 9 × R$ 100 mil), salário de R$ 30 mil: aprovada; caixa R$ 4,7 mi; orçamento R$ 300 mil", () => {
    const r = E.avaliarOperacao(A, { taxa: 1.2e6, entrada: 300e3, meses: 9, salario: 30e3 });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(A.caixa - r.paga.agora, 4.7e6);
    assert.strictEqual(r.paga.porMes, 100e3);
    assert.strictEqual(r.depois.orcamento, 300e3);
  });

  // Fixture B — pequeno: caixa 300 mil; receita 160 mil; despesas 130 mil
  // (folha 90 + 40); teto 110 mil; orçamento de taxas zero.
  const B = { v7: true, caixa: 300e3, folha: 90e3, teto: 110e3, receitaMensal: 160e3, despesasMensais: 40e3, orcamentoRestante: 0, mesesNaTemporada: 12 };
  check("B1) Empréstimo sem taxa pagando 20% (R$ 8 mil): aprovado, caixa inalterado, margem R$ 12 mil", () => {
    const r = E.avaliarOperacao(B, { taxa: 0, salario: 8e3 });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.paga.agora, 0);
    assert.strictEqual(r.depois.folha, 12e3);
  });
  check("B2) Agente livre de R$ 10 mil com luvas e comissão (R$ 30 mil): aprovado — luvas saem do caixa, não do orçamento de taxas", () => {
    const r = E.avaliarOperacao(B, { taxa: 0, salario: 10e3, custos: 30e3 });
    assert.strictEqual(r.ok, true, JSON.stringify(r));
    assert.strictEqual(r.paga.agora, 30e3);
    assert.strictEqual(r.depois.orcamento, 0);
    // Na v6 (sem e.v7), as mesmas luvas como taxa eram recusadas pelo orçamento.
    assert.strictEqual(E.avaliarOperacao({ ...B, v7: false }, { taxa: 30e3, salario: 10e3 }).motivo, "orcamento");
  });
  check("B3) Agente livre de R$ 25 mil: recusado pelo teto (folha), faltam R$ 5 mil", () => {
    const r = E.avaliarOperacao(B, { taxa: 0, salario: 25e3 });
    assert.strictEqual(r.motivo, "folha");
    assert.strictEqual(r.faltam, 5e3);
  });
  check("B4) Empréstimo com taxa de R$ 50 mil e orçamento de taxas zero: recusado pelo orçamento, mesmo com caixa", () => {
    assert.strictEqual(E.avaliarOperacao(B, { taxa: 50e3, salario: 0 }).motivo, "orcamento");
  });

  // Fixture C — caixa alto, dívida de R$ 1,9 mi no mês 1.
  const C = { v7: true, caixa: 2e6, folha: 100e3, teto: 200e3, receitaMensal: 100e3, despesasMensais: 0, orcamentoRestante: 5e6, compromissos: [{ mes: 1, valor: 1.9e6 }], mesesNaTemporada: 12 };
  check("C1) Compra à vista de R$ 300 mil que inviabiliza a dívida do mês: recusada pelo fluxo", () => {
    const r = E.avaliarOperacao(C, { taxa: 300e3, salario: 0 });
    assert.strictEqual(r.motivo, "fluxo");
    assert.ok(r.piorCaixa < 0);
    assert.strictEqual(E.avaliarOperacao(C, { taxa: 0, salario: 0 }).ok, true);
  });

  // Fixture D — abaixo da reserva (piso = folha + despesas = 120 mil; caixa 60 mil).
  const D = { v7: true, caixa: 60e3, folha: 100e3, teto: 120e3, receitaMensal: 130e3, despesasMensais: 20e3, orcamentoRestante: 0, mesesNaTemporada: 12 };
  check("D1) Abaixo da reserva: operação neutra (sem taxa e sem salário) passa", () => {
    assert.strictEqual(E.avaliarOperacao(D, { taxa: 0, salario: 0 }).ok, true);
  });
  check("D2) Abaixo da reserva: aumentar a folha (R$ 5 mil) é recusado pela reserva, com quanto falta para o piso", () => {
    const r = E.avaliarOperacao(D, { taxa: 0, salario: 5e3 });
    assert.strictEqual(r.motivo, "reserva");
    assert.strictEqual(r.faltam, 60e3);
    // v6: a trava não existia.
    assert.strictEqual(E.avaliarOperacao({ ...D, v7: false }, { taxa: 0, salario: 5e3 }).ok, true);
  });

  // Fixture E — R$ 3 mi livres nos próximos 12 meses: caixa 4,22 mi, resultado
  // zero com a folha no teto, reserva 1,22 mi (folha 1 mi + despesas 0,22 mi).
  const Ee = { v7: true, caixa: 4.22e6, folha: 1e6, teto: 1e6, receitaMensal: 1.22e6, despesasMensais: 0.22e6, orcamentoRestante: 0, mesesNaTemporada: 12 };
  check("E1) Verba da diretoria: R$ 3 mi livres; 60% para a folha = R$ 1,2 mi para compras e R$ 150 mil/mês; o caixa não muda", () => {
    assert.strictEqual(E.recursosLivres(Ee), 3e6);
    const r = E.redistribuicao(Ee, 60);
    assert.deepStrictEqual({ livres: r.livres, compras: r.compras, folhaMensal: r.folhaMensal }, { livres: 3e6, compras: 1.2e6, folhaMensal: 150e3 });
    assert.strictEqual(Ee.caixa, 4.22e6);
  });
  check("E2) A verba considera o teto todo usado e o orçamento todo gasto (não autoriza duas vezes)", () => {
    // Com o teto já 150 mil acima da folha e 1,2 mi de orçamento: 3 mi − 1,8 mi − 1,2 mi = 0.
    assert.strictEqual(E.recursosLivres({ ...Ee, teto: 1.15e6, orcamentoRestante: 1.2e6 }), 0);
    // Caixa abaixo da reserva: nada a autorizar.
    assert.strictEqual(E.recursosLivres({ ...Ee, caixa: 1e6 }), 0);
  });

  check("F) Razão: saldo inicial + entradas − saídas = caixa; diferença mostra o que não foi lançado", () => {
    const r = F.novoRazao(2026, 1e6);
    F.lancarNoRazao(r, "tv", 300e3); F.lancarNoRazao(r, "salario", -500e3); F.lancarNoRazao(r, "bilheteria", 80e3); F.lancarNoRazao(r, "tv", 300e3);
    assert.strictEqual(F.saldoDoRazao(r), 1.18e6);
    assert.strictEqual(F.conciliar(r, 1.18e6), 0);
    assert.strictEqual(F.conciliar(r, 1.2e6), 20e3);
    assert.deepStrictEqual(r.entradas, { tv: 600e3, bilheteria: 80e3 });
    assert.deepStrictEqual(r.saidas, { salario: 500e3 });
    assert.strictEqual(F.lancarNoRazao(r, "x", 0).n, 4);
  });

  check("G) Cenário adverso (receita −10%): risco sinalizado sem barrar; sem v7 nada muda", () => {
    const G = { v7: true, caixa: 100e3, folha: 100e3, teto: 200e3, receitaMensal: 150e3, despesasMensais: 0, orcamentoRestante: 1e6, mesesNaTemporada: 12 };
    const r = E.avaliarOperacao(G, { taxa: 0, salario: 45e3 });
    assert.strictEqual(r.ok, true);
    assert.strictEqual(r.risco, true);
    assert.ok(r.piorAdverso < 0);
    const v6 = E.avaliarOperacao({ ...G, v7: false }, { taxa: 0, salario: 45e3 });
    assert.strictEqual(v6.risco, undefined);
  });

  console.log(failed ? `\n${failed} verificação(ões) falharam.` : `\n${n}/${n} ok`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
