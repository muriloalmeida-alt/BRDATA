// BANCO-001 (06/12/2026): empréstimo bancário (public/js/motor/banco.js).
// Regras B1–B10 em docs/HANDOFF_CLAUDE.md.
// Uso: node tests/unit/test_motor_banco.js   (sai com 1 se algo falhar)
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

let failed = 0, n = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); }
}
const FOLHA = 5_000_000;
// Receita anual 100 mi → limite de 20 mi.
const carreira = (cash, extra = {}) => ({ seasonYear: 2027, currentRound: 5, finances: { cash }, economia: { clube: { receitaAnual: 100_000_000 } }, parcelasMensais: [], ...extra });

(async () => {
  const dir = path.join(__dirname, "..", "..", "public", "js", "motor");
  const B = await import(pathToFileURL(path.join(dir, "banco.js")).href);

  await check("B1: caixa a partir de R$ 3 mi não pode; abaixo pode; negativo pode com taxa maior; sem calendário não", () => {
    assert.equal(B.oferta(carreira(3_000_000), FOLHA).motivo, "caixa-saudavel");
    const o = B.oferta(carreira(2_999_999), FOLHA);
    assert.ok(o.pode); assert.equal(o.taxa, 0.02);
    const neg = B.oferta(carreira(-1_250_000), FOLHA);
    assert.ok(neg.pode); assert.equal(neg.taxa, 0.03);
    assert.equal(B.oferta(carreira(0), FOLHA, { calendario: false }).motivo, "sem-calendario");
  });

  await check("B3: máximo 20% da receita anual; mínimo zera o negativo (passo de R$ 100 mil); sem receita usa 12 folhas + 5%", () => {
    const neg = B.oferta(carreira(-1_250_000), FOLHA);
    assert.equal(neg.maximo, 20_000_000); assert.equal(neg.minimo, 1_300_000);
    const semEco = B.oferta(carreira(0, { economia: undefined }), FOLHA);
    assert.equal(semEco.maximo, Math.floor((FOLHA * 12 * 1.05 * 0.2) / 100_000) * 100_000);
    // Negativo maior que o limite: o banco não cobre.
    assert.equal(B.oferta(carreira(-25_000_000), FOLHA).motivo, "sem-limite");
  });

  await check("B4: tabela Price (10 mi, 2% a.m., 12 meses ≈ 945,6 mil/mês); simulações para 12/24/36 meses", () => {
    assert.equal(B.parcelaPrice(10_000_000, 0.02, 12), 945_600);
    const o = B.oferta(carreira(1_000_000), FOLHA);
    assert.deepEqual(o.simulacoes.map((s) => s.meses), [12, 24, 36]);
    assert.ok(o.simulacoes.every((s) => s.total === s.parcela * s.meses && s.juros > 0));
    assert.ok(o.simulacoes[2].juros > o.simulacoes[0].juros);
  });

  await check("B2/B5: contratar põe o valor no caixa, cria a parcela mensal do banco e o registro; valores e prazos inválidos recusam", () => {
    const c = carreira(-1_000_000, { parcelasMensais: [{ valor: 50_000, meses: 3, label: "Parcela de Fulano" }] });
    assert.equal(B.contratar(c, FOLHA, 500_000, 12).motivo, "valor-invalido"); // abaixo do negativo
    assert.equal(B.contratar(c, FOLHA, 2_050_000, 12).motivo, "valor-invalido"); // fora do passo
    assert.equal(B.contratar(c, FOLHA, 20_100_000, 12).motivo, "valor-invalido"); // acima do limite
    assert.equal(B.contratar(c, FOLHA, 5_000_000, 18).motivo, "prazo-invalido");
    const r = B.contratar(c, FOLHA, 5_000_000, 24);
    assert.ok(r.ok);
    assert.equal(c.finances.cash, 4_000_000);
    assert.equal(c.emprestimoBancario.taxa, 0.03);
    assert.equal(c.parcelasMensais.length, 2);
    const p = c.parcelasMensais.find((x) => x.banco);
    assert.equal(p.meses, 24); assert.equal(p.valor, B.parcelaPrice(5_000_000, 0.03, 24)); assert.equal(p.label, "Empréstimo bancário");
  });

  await check("B6: um por vez; parcelas contadas até quitar; quitação antecipada paga o saldo (menos que as parcelas que faltam)", () => {
    const c = carreira(0);
    assert.ok(B.contratar(c, FOLHA, 6_000_000, 12).ok);
    assert.equal(B.oferta(c, FOLHA).motivo, "ja-tem");
    assert.equal(B.contratar(c, FOLHA, 1_000_000, 12).motivo, "ja-tem");
    for (let i = 0; i < 3; i++) assert.equal(B.registrarParcela(c).numero, i + 1);
    const e = c.emprestimoBancario, restantes = e.parcela * 9;
    const saldo = B.saldoDevedor(e);
    assert.ok(saldo < restantes && saldo > e.parcela * 8, `saldo ${saldo} × ${restantes}`);
    const caixa = c.finances.cash;
    const q = B.quitar(c);
    assert.ok(q.ok); assert.equal(q.valor, saldo); assert.equal(c.finances.cash, caixa - saldo);
    assert.equal(c.emprestimoBancario, null); assert.equal(c.parcelasMensais.some((p) => p.banco), false);
    assert.equal(B.quitar(c).motivo, "sem-emprestimo");
  });

  await check("B6: a última parcela quita e libera um novo empréstimo", () => {
    const c = carreira(0);
    B.contratar(c, FOLHA, 1_000_000, 12);
    let r;
    for (let i = 0; i < 12; i++) r = B.registrarParcela(c);
    assert.ok(r.quitado); assert.equal(r.total, 12); assert.equal(c.emprestimoBancario, null);
    c.finances.cash = 0;
    assert.ok(B.oferta(c, FOLHA).pode);
  });

  await check("B7: o caixa para comprar jogador não inclui o dinheiro do banco enquanto o empréstimo existe", () => {
    const c = carreira(1_000_000);
    assert.equal(B.caixaParaCompras(c), 1_000_000);
    B.contratar(c, FOLHA, 10_000_000, 36);
    assert.equal(c.finances.cash, 11_000_000);
    assert.equal(B.caixaParaCompras(c), 1_000_000);
    B.quitar(c);
    assert.equal(B.caixaParaCompras(c), c.finances.cash);
  });

  await check("B10: save antigo (sem os campos) não tem empréstimo e o banco oferece normalmente", () => {
    const c = { seasonYear: 2027, currentRound: 1, finances: { cash: 100_000 } };
    assert.equal(B.ativo(c), null);
    assert.equal(B.caixaParaCompras(c), 100_000);
    assert.ok(B.oferta(c, FOLHA).pode);
    assert.ok(B.contratar(c, FOLHA, 1_000_000, 12).ok);
    assert.equal(c.parcelasMensais.length, 1);
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
