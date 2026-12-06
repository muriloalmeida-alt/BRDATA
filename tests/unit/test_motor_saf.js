// SAF-001 (05/12/2026): clube que fecha a temporada com caixa abaixo de
// R$ 3 mi vira SAF; novo dono quita o negativo e aporta em 10 parcelas, cada uma só se o
// clube fechou a temporada saudável (regras R1–R9 em docs/HANDOFF_CLAUDE.md).
// Uso: node tests/unit/test_motor_saf.js   (sai com 1 se algo falhar)
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

globalThis.window = globalThis;
let failed = 0, n = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); }
}
const mod = (f) => import(pathToFileURL(path.resolve(__dirname, "../../public/js/motor", f)).href);
const jogadores = (n, wage) => Array.from({ length: n }, (_, i) => ({ id: `j${i}`, origin: "principal", wage, overall: 60, age: 25, group: "M" }));

(async () => {
  const S = await mod("saf.js");
  const E = await mod("estado.js");

  await check("R1: só quem fecha abaixo de R$ 3 mi e nunca foi SAF é comprado; o dono quita o negativo; a parcela sai da receita", () => {
    const p = S.planoDaVirada([
      { id: "a", caixa: -5_000_000, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "b", caixa: 3_000_000, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "c", caixa: -1, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "d", caixa: 2_999_000, receitaAnual: 20_000_000, folha: 1, teto: 2 },
    ], { c: { dono: "X", parcela: 1000, total: 10, pagas: 10, retidas: 0 } }, 2027);
    assert.strictEqual(S.SAF_CFG.limiteCaixa, 3_000_000);
    assert.deepStrictEqual(p.compras.map((c) => [c.id, c.divida, c.parcela]), [["a", 5_000_000, 15_000_000], ["d", 0, 3_000_000]]);
    assert.strictEqual(p.parcelas.length, 0, "SAF com as 10 parcelas encerradas não recebe nem é comprada de novo");
  });

  await check("R5: parcela paga se saudável; retida com caixa negativo ou folha acima do teto", () => {
    const saf = { a: { parcela: 9000, total: 10, pagas: 1, retidas: 0 }, b: { parcela: 9000, total: 10, pagas: 3, retidas: 1 }, c: { parcela: 9000, total: 10, pagas: 2, retidas: 0 } };
    const p = S.planoDaVirada([
      { id: "a", caixa: 10, folha: 100, teto: 100 },
      { id: "b", caixa: -10, folha: 100, teto: 200 },
      { id: "c", caixa: 10, folha: 201, teto: 200 },
    ], saf, 2028);
    assert.deepStrictEqual(p.parcelas.map((x) => [x.id, x.paga, x.numero, x.motivo]), [["a", true, 2, null], ["b", false, 5, "caixa"], ["c", false, 3, "folha"]]);
    assert.strictEqual(p.compras.length, 0, "SAF negativa não é comprada de novo");
  });

  await check("Dono determinístico e fictício; meta sobe um degrau (e para no topo)", () => {
    assert.strictEqual(S.donoPara("12", 2027), S.donoPara("12", 2027));
    assert.ok(S.SAF_DONOS.includes(S.donoPara("12", 2027)));
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 16 }).target, 10);
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 10 }).target, 6);
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 6 }).target, 4);
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 1 }).target, 1);
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 6 }).dono, true);
  });

  // Carreira mínima: o seu clube (1) e dois da CPU (2 negativo, 3 positivo).
  const carreira = (cash) => E.definirCarreira({
    clubId: 1, clubName: "Meu FC", seasonYear: 2026, currentRound: 39,
    squad: jogadores(20, 50_000), finances: { cash, wageCap: 1_500_000 },
    leagueSquads: { 2: jogadores(20, 40_000), 3: jogadores(20, 40_000) },
    caixaCpu: { 2: -3_000_000, 3: 5_000_000 },
    standings: { 1: {}, 2: {}, 3: {} },
    economia: { versao: 6, clube: { receitaAnual: 120_000_000 }, escalas: {}, receitas: {} },
    boardGoal: { type: "posicao_tabela", target: 10, label: "x" },
  });
  E.definirTodosTimes([{ id: 1, name: "Meu FC" }, { id: 2, name: "Quebrado EC" }, { id: 3, name: "Rico AC" }]);

  await check("Seu clube negativo vira SAF: caixa volta a 0 + 1ª parcela, extrato explica, meta sobe", () => {
    const C = carreira(-2_000_000);
    const p = S.viradaDaSaf(C, 2027);
    const s = C.saf["1"];
    assert.strictEqual(s.parcela, 18_000_000);
    assert.strictEqual(C.finances.cash, 18_000_000, "dívida quitada + 1ª parcela");
    assert.deepStrictEqual([s.pagas, s.retidas, s.desde, s.divida], [1, 0, 2027, 2_000_000]);
    assert.ok(C.financeLedger.some((l) => l.type === "saf" && l.amount === 2_000_000));
    assert.ok(C.notifications.some((x) => x.type === "saf" && x.text.includes("virou SAF")));
    assert.ok(p.compras.some((c) => c.id === "2"), "a CPU negativa também vira SAF");
    assert.strictEqual(C.caixaCpu["2"] > 0, true, "caixa da CPU quitado e com aporte");
    assert.ok(!C.saf["3"], "quem está no azul segue como estava");
    S.aplicarMetaDoDono(C);
    assert.strictEqual(C.boardGoal.target, 6);
    S.aplicarMetaDoDono(C);
    assert.strictEqual(C.boardGoal.target, 6, "só na 1ª temporada");
  });

  await check("Virada seguinte: saudável recebe a 2ª; no negativo, retida (aviso) e sem nova compra", () => {
    const C = carreira(-2_000_000);
    S.viradaDaSaf(C, 2027);
    C.finances.cash = 1_000;
    S.viradaDaSaf(C, 2028);
    assert.deepStrictEqual([C.saf["1"].pagas, C.finances.cash], [2, 18_001_000]);
    C.finances.cash = -500;
    S.viradaDaSaf(C, 2029);
    assert.deepStrictEqual([C.saf["1"].pagas, C.saf["1"].retidas, C.finances.cash], [2, 1, -500]);
    assert.ok(C.notifications.some((x) => x.text.includes("reteve a parcela 3/10")));
  });

  await check("10 parcelas no total e depois nada; todos com R$ 3 mi ou mais: nada muda", () => {
    const C = carreira(-1);
    S.viradaDaSaf(C, 2027);
    for (let a = 2028; a < 2040; a++) { C.finances.cash = 0; S.viradaDaSaf(C, a); }
    assert.deepStrictEqual([C.saf["1"].pagas, C.saf["1"].retidas], [10, 0]);
    const D = carreira(5_000_000);
    D.caixaCpu = { 2: 4_000_000, 3: 5_000_000 };
    const p = S.viradaDaSaf(D, 2027);
    assert.deepStrictEqual([p.compras.length, p.parcelas.length, D.saf, D.finances.cash], [0, 0, undefined, 5_000_000]);
  });

  await check("CPU SAF: a volta do caixa ao normal na virada mira o normal + a parcela do dono (o aporte não some)", async () => {
    const Sem = await mod("semana.js"), Me = await mod("mercado.js");
    const C = carreira(5_000_000);
    S.viradaDaSaf(C, 2027);
    const s2 = C.saf["2"], normal = Me.clubBudget({ squad: C.leagueSquads[2] }).cash;
    const antes = C.caixaCpu["2"];
    Sem.viradaDoCaixaCpu();
    assert.strictEqual(C.caixaCpu["2"], Math.round(antes + 0.5 * (normal + s2.parcela - antes)));
    const antes3 = C.caixaCpu["3"];
    Sem.viradaDoCaixaCpu();
    assert.ok(Math.abs(C.caixaCpu["3"] - Math.round(antes3 + 0.5 * (normal - antes3))) <= 1, "quem não é SAF segue a regra de sempre");
  });

  await check("O gancho está registrado para a virada (virada.js)", () => {
    assert.strictEqual(typeof E.ganchosMundo.saf.virada, "function");
    assert.strictEqual(typeof E.ganchosMundo.saf.meta, "function");
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
