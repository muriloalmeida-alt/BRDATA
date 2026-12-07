// SAF-001 (05/12/2026) e SAF-002 (06/12/2026): clube abaixo de R$ 3 mi pode
// atrair um investidor (rumor, coletiva, andamento); se a negociação avança,
// vira SAF na virada: o dono quita o negativo e aporta em 10 parcelas, cada
// uma só se o clube fechou a temporada saudável (R1–R16 em docs/HANDOFF_CLAUDE.md).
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

  await check("R1/R14: só compra quem teve interesse, avançou e segue abaixo de R$ 3 mi; o resto termina sem acordo; aporte e teto (SAF-003)", () => {
    const radar = {
      a: { interesse: true, dono: "X", avancou: true, fracao: 0.15, degraus: 1 },
      b: { interesse: true, dono: "Y", avancou: true },
      c: { interesse: true, dono: "Z", avancou: false },
      d: { interesse: false },
      e: { interesse: true, dono: "W", avancou: true, encerrado: "desistiu" },
      m: { interesse: true, dono: "K", avancou: true, fracao: 0.36, degraus: 2 },
    };
    const p = S.planoDaVirada([
      { id: "a", caixa: -5_000_000, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "b", caixa: 3_000_000, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "c", caixa: 100, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "d", caixa: -1, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "e", caixa: -1, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "f", caixa: -1, receitaAnual: 100_000_000, folha: 1, teto: 2 },
      { id: "m", caixa: 1_000, receitaAnual: 300_000_000, folha: 1, teto: 2 },
    ], {}, 2027, S.SAF_CFG, radar, "m");
    // SAF-003: aporte na hora de 60% da receita (mín. R$ 15 mi); parcela com teto de R$ 80 mi para todos.
    assert.deepStrictEqual(p.compras.map((c) => [c.id, c.dono, c.divida, c.aporte, c.parcela, c.degraus]), [["a", "X", 5_000_000, 60_000_000, 15_000_000, 1], ["m", "K", 0, 160_000_000, 80_000_000, 2]]);
    assert.deepStrictEqual(p.semAcordo.map((c) => c.id), ["b", "c"]);
    assert.deepStrictEqual([S.SAF_CFG.tetoParcela, S.SAF_CFG.fracaoReceita, S.aporteDaCompra(20_000_000), S.aporteDaCompra(40_000_000), S.aporteDaCompra(2_000_000_000)], [80_000_000, 0.3, 15_000_000, 24_000_000, 160_000_000]);
  });

  await check("R5: parcela paga se saudável; retida com caixa negativo ou folha acima do teto", () => {
    const saf = { a: { parcela: 9000, total: 10, pagas: 1, retidas: 0 }, b: { parcela: 9000, total: 10, pagas: 3, retidas: 1 }, c: { parcela: 9000, total: 10, pagas: 2, retidas: 0 } };
    const p = S.planoDaVirada([
      { id: "a", caixa: 10, folha: 100, teto: 100 },
      { id: "b", caixa: -10, folha: 100, teto: 200 },
      { id: "c", caixa: 10, folha: 201, teto: 200 },
    ], saf, 2028, S.SAF_CFG, { b: { interesse: true, avancou: true } });
    assert.deepStrictEqual(p.parcelas.map((x) => [x.id, x.paga, x.numero, x.motivo]), [["a", true, 2, null], ["b", false, 5, "caixa"], ["c", false, 3, "folha"]]);
    assert.strictEqual(p.compras.length, 0, "SAF não é comprada de novo");
  });

  await check("Dono determinístico e fictício; meta sobe 1 ou 2 degraus (e para no topo)", () => {
    assert.strictEqual(S.donoPara("12", 2027), S.donoPara("12", 2027));
    assert.ok(S.SAF_DONOS.includes(S.donoPara("12", 2027)));
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 16 }).target, 10);
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 16 }, 2).target, 6);
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 4 }, 2).target, 1);
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 1 }).target, 1);
    assert.strictEqual(S.metaDoDono({ type: "posicao_tabela", target: 6 }).dono, true);
  });

  // Carreira mínima: o seu clube (1) e dois da CPU (2 negativo, 3 positivo); 38 rodadas.
  const carreira = (cash) => E.definirCarreira({
    clubId: 1, clubName: "Meu FC", seasonYear: 2026, currentRound: 30,
    squad: jogadores(20, 50_000), finances: { cash, wageCap: 1_500_000 },
    leagueSquads: { 2: jogadores(20, 40_000), 3: jogadores(20, 40_000) },
    caixaCpu: { 2: -3_000_000, 3: 5_000_000 },
    standings: { 1: {}, 2: {}, 3: {} },
    schedule: Object.fromEntries(Array.from({ length: 38 }, (_, i) => [i + 1, []])),
    economia: { versao: 6, clube: { receitaAnual: 120_000_000 }, escalas: {}, receitas: {} },
    boardGoal: { type: "posicao_tabela", target: 10, label: "x" },
  });
  E.definirTodosTimes([{ id: 1, name: "Meu FC" }, { id: 2, name: "Quebrado EC" }, { id: 3, name: "Rico AC" }]);
  const SEMPRE = { ...S.SAF_CFG, chanceInteresse: 1 };
  // Leva a negociação até a virada: rumor na 30, resposta, andamento na 36.
  const negociar = (C, letra, cfg = SEMPRE) => {
    S.rodadaDaSaf(C, 30, cfg);
    if (letra) S.respostaColetiva(letra, C);
    S.rodadaDaSaf(C, 36, cfg);
  };

  await check("R10/R11: antes de 8 rodadas do fim, nada; depois, o investidor aparece (uma vez por temporada) e vira notícia", () => {
    const C = carreira(-2_000_000);
    assert.deepStrictEqual(S.rodadaDaSaf(C, 29, SEMPRE).rumores, []);
    assert.strictEqual(C.safRadar, undefined);
    const f = S.rodadaDaSaf(C, 30, SEMPRE);
    assert.deepStrictEqual(f.rumores.sort(), ["1", "2"], "abaixo de R$ 3 mi: o seu e o 2; o 3 (R$ 5 mi) não");
    assert.strictEqual(C.safRadar["1"].chance, 0.7, "60% + 10 pontos com caixa negativo");
    assert.ok(C.newsFeed.some((n) => n.type === "saf" && n.mine && /avalia comprar o Meu FC/.test(n.texto)));
    assert.ok(C.newsFeed.some((n) => n.type === "saf" && !n.mine && /Quebrado EC/.test(n.texto)));
    assert.ok(C.notifications.some((n) => n.type === "saf" && /Bastidores/.test(n.text)));
    assert.deepStrictEqual(S.rodadaDaSaf(C, 31, SEMPRE).rumores, [], "não repete o rumor");
    const D = carreira(-2_000_000);
    S.rodadaDaSaf(D, 30, { ...S.SAF_CFG, chanceInteresse: 0 });
    assert.ok(!S.querColetiva(D) && D.safRadar["1"].interesse === false, "sem interesse, sem negociação");
  });

  await check("R12: a coletiva traz o nome do investidor; a resposta muda chance, aporte e meta", async () => {
    const A = await mod("aovivo.js");
    const C = carreira(1_000_000);
    S.rodadaDaSaf(C, 30, SEMPRE);
    assert.ok(S.querColetiva(C));
    const e = A.pressLibraryEntry("22");
    assert.ok(e.pergunta.includes(C.safRadar["1"].dono) && e.respostas.length === 3);
    S.respostaColetiva("C", C);
    assert.deepStrictEqual([C.safRadar["1"].chance, C.safRadar["1"].fracao, C.safRadar["1"].degraus, S.querColetiva(C)], [0.3, 0.24, 1, false]);
    const D = carreira(1_000_000);
    S.rodadaDaSaf(D, 30, SEMPRE);
    S.respostaColetiva("A", D);
    assert.deepStrictEqual([Math.round(D.safRadar["1"].chance * 100), D.safRadar["1"].fracao, D.safRadar["1"].degraus], [80, 0.36, 2]);
  });

  await check("R13/R14: andamento 2 rodadas antes do fim; com avanço, a venda sai na virada (aporte 60% na hora, parcela 36%, meta +2)", () => {
    const C = carreira(-2_000_000);
    negociar(C, "A", { ...SEMPRE, chanceBase: 1 });
    assert.strictEqual(C.safRadar["1"].avancou, true);
    assert.ok(C.newsFeed.some((n) => /Negociação avança/.test(n.texto)));
    S.viradaDaSaf(C, 2027);
    const s = C.saf["1"];
    assert.deepStrictEqual([s.aporte, s.parcela, s.divida, s.pagas, C.finances.cash], [72_000_000, 43_200_000, 2_000_000, 0, 72_000_000]);
    assert.strictEqual(C.safRadar, undefined, "o radar zera na virada");
    S.aplicarMetaDoDono(C);
    assert.strictEqual(C.boardGoal.target, 4, "10 → 6 → 4");
  });

  await check("Sem avanço: notícia de que esfriou e, na virada, 'sem acordo' — o clube segue como está", () => {
    const C = carreira(-2_000_000);
    negociar(C, "C", { ...SEMPRE, chanceBase: 0, bonusNegativo: 0 });
    assert.strictEqual(C.safRadar["1"].avancou, false);
    assert.ok(C.newsFeed.some((n) => /Negociação esfria/.test(n.texto)));
    S.viradaDaSaf(C, 2027);
    assert.ok(!C.saf || !C.saf["1"]);
    assert.strictEqual(C.finances.cash, -2_000_000);
    assert.ok(C.notifications.some((n) => /terminou sem acordo/.test(n.text)));
  });

  await check("R13: caixa de volta a R$ 3 mi ou mais — o investidor desiste e não há venda", () => {
    const C = carreira(-2_000_000);
    S.rodadaDaSaf(C, 30, SEMPRE);
    C.finances.cash = 4_000_000;
    const f = S.rodadaDaSaf(C, 31, SEMPRE);
    assert.deepStrictEqual(f.desistencias, ["1"]);
    assert.ok(C.newsFeed.some((n) => /desiste de comprar o Meu FC/.test(n.texto)));
    C.finances.cash = 1_000;
    S.viradaDaSaf(C, 2027);
    assert.ok(!C.saf || !C.saf["1"]);
  });

  await check("Save antigo / sem radar: a virada não vende ninguém", () => {
    const C = carreira(-2_000_000);
    const p = S.viradaDaSaf(C, 2027);
    assert.deepStrictEqual([p.compras.length, C.saf, C.finances.cash], [0, undefined, -2_000_000]);
  });

  await check("Viradas seguintes: a 1ª parcela entra sem exigência; da 2ª em diante, no negativo, retida (aviso); 10 parcelas no total", () => {
    const C = carreira(-2_000_000);
    negociar(C, "B", { ...SEMPRE, chanceBase: 1 });
    S.viradaDaSaf(C, 2027);
    const p1 = C.saf["1"].parcela;
    C.finances.cash = 1_000;
    assert.strictEqual(C.saf["1"].pagas, 0, "na compra, só o aporte");
    C.finances.cash = -1_000;
    S.viradaDaSaf(C, 2028);
    assert.deepStrictEqual([C.saf["1"].pagas, C.finances.cash], [1, -1_000 + p1], "a 1ª parcela entra mesmo no negativo");
    C.finances.cash = -500;
    S.viradaDaSaf(C, 2029);
    assert.deepStrictEqual([C.saf["1"].pagas, C.saf["1"].retidas, C.finances.cash], [1, 1, -500]);
    assert.ok(C.notifications.some((x) => x.text.includes("reteve a parcela 2/10")));
    for (let a = 2030; a < 2040; a++) { C.finances.cash = 0; C.currentRound = 30; S.rodadaDaSaf(C, 30, SEMPRE); S.viradaDaSaf(C, a); }
    assert.deepStrictEqual([C.saf["1"].pagas, C.saf["1"].retidas], [9, 1], "10 no total, e o clube não entra no radar de novo");
  });

  await check("CPU SAF: a volta do caixa ao normal na virada mira o normal + a parcela do dono (o aporte não some)", async () => {
    const Sem = await mod("semana.js"), Me = await mod("mercado.js");
    const C = carreira(5_000_000);
    negociar(C, null, { ...SEMPRE, chanceBase: 1 });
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
    assert.strictEqual(typeof E.ganchosMundo.saf.rodada, "function");
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
