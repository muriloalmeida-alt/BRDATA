// SAF-003 (06/12/2026): a SAF vem com aporte maior, estádio novo, CT novo e
// nome novo (regras S1–S8 em docs/HANDOFF_CLAUDE.md).
// Uso: node tests/unit/test_motor_saf003.js   (sai com 1 se algo falhar)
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
const jogadores = (n, wage, pre = "j") => Array.from({ length: n }, (_, i) => ({ id: `${pre}${i}`, name: `Jog ${pre}${i}`, origin: "principal", wage, overall: 60, potential: 80, atk: 60, def: 60, phys: 60, age: 20, group: "M", condition: 100 }));

(async () => {
  const S = await mod("saf.js");
  const E = await mod("estado.js");
  const T = await mod("treino.js");
  const F = await mod("fechamento.js");

  // Carreira mínima: o seu clube (1, sem dinheiro) e dois da CPU (2 negativo, 3 rico); 38 rodadas.
  const carreira = (cash) => {
    const times = [{ id: 1, name: "Meu FC" }, { id: 2, name: "Quebrado EC" }, { id: 3, name: "Rico AC" }];
    const C = E.definirCarreira({
      clubId: 1, clubName: "Meu FC", seasonYear: 2026, currentRound: 30,
      squad: jogadores(20, 50_000), finances: { cash, wageCap: 1_500_000 },
      leagueSquads: { 2: jogadores(20, 40_000, "c"), 3: jogadores(20, 40_000, "r") },
      caixaCpu: { 2: -3_000_000, 3: 5_000_000 },
      standings: { 1: {}, 2: {}, 3: {} },
      schedule: Object.fromEntries(Array.from({ length: 38 }, (_, i) => [i + 1, []])),
      economia: { versao: 6, clube: { receitaAnual: 20_000_000 }, escalas: {}, receitas: {} },
      boardGoal: { type: "posicao_tabela", target: 10, label: "x" },
      stadium: { capacityBonus: 0, pendingUpgrade: { id: "iluminacao", name: "LED", capacityGain: 0, roundsLeft: 2 }, completed: [] },
      divisionTeams: { serie_c: times.map((t) => ({ ...t })) },
      leagueChampions: [{ year: 2026, championId: 1, championName: "Meu FC" }],
    });
    E.definirTodosTimes(C.divisionTeams.serie_c);
    E.definirLigaAtual(C.divisionTeams.serie_c);
    return C;
  };
  const SEMPRE = { ...S.SAF_CFG, chanceInteresse: 1, chanceBase: 1 };
  const vender = (C) => { S.rodadaDaSaf(C, 30, SEMPRE); S.respostaColetiva("B", C); S.rodadaDaSaf(C, 36, SEMPRE); S.viradaDaSaf(C, 2027); C.seasonYear = 2027; C.currentRound = 1; };

  await check("S1/S2: Série C de R$ 20 mi recebe R$ 15 mi na hora (mínimo), além de quitar o negativo; parcela de 30% (R$ 6 mi)", () => {
    const C = carreira(-2_000_000);
    vender(C);
    const s = C.saf["1"];
    assert.deepStrictEqual([s.aporte, s.divida, s.parcela, s.pagas, C.finances.cash], [15_000_000, 2_000_000, 6_000_000, 0, 15_000_000]);
    assert.ok(C.financeLedger.some((l) => /aporte da compra/.test(l.label) && l.amount === 15_000_000));
    assert.ok(C.notifications.some((x) => /aportou R\$\s15\.000\.000/.test(x.text)), "a notificação diz o aporte");
  });

  await check("S5: nome novo nos dois formatos (sigla do dono ou 'SA'), sorteio fixo; só siglas fictícias (nunca 'RB')", () => {
    const formatos = new Set();
    for (let i = 0; i < 40; i++) {
      const a = S.nomeDaSaf("Maringá", "Horizonte Sports Holding", String(i), 2027);
      assert.deepStrictEqual(a, S.nomeDaSaf("Maringá", "Horizonte Sports Holding", String(i), 2027));
      assert.ok(a.novo === "HS Maringá" || a.novo === "Maringá SA", a.novo);
      formatos.add(a.formato);
    }
    assert.strictEqual(formatos.size, 2, "os dois formatos aparecem");
    const siglas = S.SAF_DONOS.map(S.siglaDoDono);
    assert.ok(siglas.every((x) => /^[A-Z]{2}$/.test(x)) && !siglas.includes("RB") && new Set(siglas).size === siglas.length);
  });

  await check("S5/S8: o nome novo vale depois do registro da temporada; títulos antigos ficam com o nome antigo", () => {
    const C = carreira(-2_000_000);
    vender(C);
    const novo = C.saf["1"].nomePendente.novo;
    assert.strictEqual(C.clubName, "Meu FC", "antes do registro da temporada, o nome é o antigo");
    const ncpu = C.saf["2"].nomePendente.novo;
    S.posViradaDaSaf(C);
    assert.strictEqual(C.clubName, novo);
    assert.strictEqual(C.saf["1"].nome.antigo, "Meu FC");
    assert.strictEqual(E.timePorId(1).name, novo);
    assert.strictEqual(C.divisionTeams.serie_c.find((t) => t.id === 2).name, ncpu, "CPU também (S7)");
    assert.strictEqual(C.leagueChampions[0].championName, "Meu FC", "o título antigo não muda");
    assert.ok(C.newsFeed.some((x) => x.texto.includes(`passa a se chamar ${novo}`)));
    // Divisões remontadas na virada seguinte (lista nova, nome do catálogo): o nome volta a valer.
    C.divisionTeams = { serie_c: [{ id: 1, name: "Meu FC" }, { id: 2, name: "Quebrado EC" }] };
    S.posViradaDaSaf(C);
    assert.deepStrictEqual(C.divisionTeams.serie_c.map((t) => t.name), [novo, ncpu]);
  });

  await check("S3: estádio novo pago pelo dono (sem sair do caixa), pronto na metade da temporada: +50% (mín. 5.000) e as 3 melhorias", () => {
    const C = carreira(-2_000_000);
    vender(C);
    const e = C.saf["1"].estadio, caixa = C.finances.cash;
    assert.ok(/^Arena [A-Z]{2}$/.test(e.nome) && e.lugares >= 5000 && e.rodada === 19 && !e.pronto, JSON.stringify(e));
    assert.deepStrictEqual(S.concluirEstadios(C, 18), [], "antes da rodada 19, nada");
    assert.deepStrictEqual(S.concluirEstadios(C, 19).sort(), ["1", "2"]);
    assert.ok(e.pronto && C.stadium.capacityBonus === e.lugares + 3000, "lugares + Setor Norte");
    assert.deepStrictEqual(C.stadium.completed.sort(), ["camarotes", "iluminacao", "setor_norte"]);
    assert.strictEqual(C.stadium.pendingUpgrade, null);
    assert.strictEqual(C.finances.cash, caixa, "a obra não sai do caixa");
    assert.ok(C.notifications.some((x) => x.text.includes(`${e.nome} pronta`)));
    assert.strictEqual(S.lugaresDoEstadioNovo(4000), 5000);
    assert.strictEqual(S.lugaresDoEstadioNovo(30000), 15000);
  });

  await check("S4: CT novo na temporada seguinte à compra (nível 2); antes e sem SAF, nível 1", () => {
    const C = carreira(-2_000_000);
    vender(C);
    assert.deepStrictEqual([S.nivelDoCt(1, C), S.nivelDoCt(2, C), S.nivelDoCt(3, C)], [1, 1, 1], "em 2027 ainda não");
    C.seasonYear = 2028;
    assert.deepStrictEqual([S.nivelDoCt(1, C), S.nivelDoCt(2, C), S.nivelDoCt(3, C)], [2, 2, 1]);
    assert.strictEqual(E.ganchosMundo.saf.nivelDoCt, S.nivelDoCt);
  });

  await check("S4: com o CT novo o treino rende ~10% mais (mesmo sorteio, mesmo teto e potencial)", () => {
    const plano = T.defaultTrainingPlan();
    const soma = (ct) => {
      let total = 0;
      for (let k = 0; k < 60; k++) {
        let x = 12345 + k; const rng = () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
        const { gains } = T.trainingWeek({ plan: plano, squad: jogadores(22, 1), roundsSoFar: 5, preseason: false, round: 5, ct }, rng);
        for (const g of gains.values()) total += g;
      }
      return total;
    };
    const base = soma(1), ct = soma(2);
    assert.ok(base > 0 && ct / base > 1.04 && ct / base < 1.2, `${base} → ${ct}`);
  });

  await check("S4/S7: o CT novo corta o risco de lesão em 15% (seu elenco e CPU); sem CT, igual", () => {
    const C = carreira(-2_000_000);
    vender(C);
    C.seasonYear = 2028;
    assert.strictEqual(F.multLesaoDoCt(C, C.squad.slice(0, 11)), 0.85);
    assert.strictEqual(F.multLesaoDoCt(C, C.leagueSquads[2].slice(0, 11)), 0.85);
    assert.strictEqual(F.multLesaoDoCt(C, C.leagueSquads[3].slice(0, 11)), 1);
    C.seasonYear = 2027;
    assert.strictEqual(F.multLesaoDoCt(C, C.squad.slice(0, 11)), 1);
  });

  await check("S7: CPU que vira SAF recebe o aporte maior no caixa e o estádio vale na bilheteria", async () => {
    const A = await mod("aovivo.js");
    const C = carreira(5_000_000);
    const antes = C.caixaCpu["2"];
    S.rodadaDaSaf(C, 30, SEMPRE); S.rodadaDaSaf(C, 36, SEMPRE); S.viradaDaSaf(C, 2027);
    const s = C.saf["2"];
    assert.ok(s.aporte >= 15_000_000 && C.caixaCpu["2"] === antes + s.divida + s.aporte);
    assert.strictEqual(A.stadiumUpgradeBonusFor({ id: 2 }), 0);
    C.seasonYear = 2027;
    S.concluirEstadios(C, 19);
    assert.strictEqual(A.stadiumUpgradeBonusFor({ id: 2 }), s.estadio.lugares);
  });

  await check("S8: SAF antiga (sem nome, estádio, CT) segue como está; save sem SAF não muda nada", () => {
    const C = carreira(1_000);
    C.saf = { 1: { dono: "X", desde: 2025, parcela: 1_000, total: 10, pagas: 1, retidas: 0 } };
    assert.deepStrictEqual([S.posViradaDaSaf(C), C.clubName, S.nivelDoCt(1, C), S.concluirEstadios(C, 30).length], [0, "Meu FC", 1, 0]);
    delete C.saf;
    assert.deepStrictEqual([S.posViradaDaSaf(C), S.nivelDoCt(1, C)], [0, 1]);
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
