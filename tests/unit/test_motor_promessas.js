// SEMANA-001 (R09, 16/12/2026): promessa de minutos com prazo
// (public/js/motor/promessas.js). Cumprida, quebrada por prazo, quebrada
// pela virada da temporada, histórico limitado e o progresso.
// Uso: node tests/unit/test_motor_promessas.js
const assert = require("assert");
let n = 0, failed = 0;
function check(name, fn) { n++; try { fn(); console.log(`${n}) ${name}: true`); } catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message}`); } }

(async () => {
  const pr = await import("../../public/js/motor/promessas.js");
  const carreira = (extra = {}) => ({ seasonYear: 2026, currentRound: 4, squad: [{ id: 7, name: "Fulano", appsSeason: 2, morale: 40 }], ...extra });

  check("Prometer grava prazo de 5 rodadas e 3 jogos a partir dos jogos de agora", () => {
    const c = carreira(); const p = c.squad[0];
    pr.prometerMinutos(p, { rodada: 4, temporada: 2026 });
    assert.deepStrictEqual(p.promessaMinutos, { jogos: 3, desde: 4, ate: 9, apps0: 2, temporada: 2026 });
    assert.deepStrictEqual(pr.progresso(p), { feitos: 0, jogos: 3, ate: 9 });
    assert.strictEqual(pr.progresso({}), null);
  });
  check("Em andamento: nada muda enquanto há prazo", () => {
    const c = carreira(); const p = c.squad[0];
    pr.prometerMinutos(p, { rodada: 4, temporada: 2026 }); p.appsSeason = 4; c.currentRound = 9;
    assert.deepStrictEqual(pr.avaliar(c), []);
    assert.strictEqual(p.morale, 40); assert.ok(p.promessaMinutos);
  });
  check("Cumprida: moral +6, promessa sai e entra no histórico", () => {
    const c = carreira(); const p = c.squad[0];
    pr.prometerMinutos(p, { rodada: 4, temporada: 2026 }); p.appsSeason = 5; c.currentRound = 7;
    const r = pr.avaliar(c);
    assert.strictEqual(r.length, 1); assert.strictEqual(r[0].resultado, "cumprida");
    assert.strictEqual(p.morale, 46); assert.strictEqual(p.promessaMinutos, undefined);
    assert.strictEqual(c.promessasHistorico[0].id, "7");
  });
  check("Quebrada pelo prazo (rodada passou de 'ate'): moral −15", () => {
    const c = carreira(); const p = c.squad[0];
    pr.prometerMinutos(p, { rodada: 4, temporada: 2026 }); p.appsSeason = 3; c.currentRound = 10;
    assert.strictEqual(pr.avaliar(c)[0].resultado, "quebrada");
    assert.strictEqual(p.morale, 25); assert.strictEqual(p.moraleReason, "Promessa de minutos quebrada");
  });
  check("Quebrada pela virada da temporada, mesmo com jogos (zerados)", () => {
    const c = carreira(); const p = c.squad[0];
    pr.prometerMinutos(p, { rodada: 36, temporada: 2026 }); c.seasonYear = 2027; c.currentRound = 1; p.appsSeason = 0;
    assert.strictEqual(pr.avaliar(c)[0].resultado, "quebrada");
  });
  check("Histórico guarda no máximo 20, mais recente primeiro; moral fica entre 0 e 100", () => {
    const c = carreira(); const p = c.squad[0]; p.morale = 5;
    for (let k = 0; k < 25; k++) { pr.prometerMinutos(p, { rodada: k, temporada: 2026 }); c.currentRound = k + 6; pr.avaliar(c); }
    assert.strictEqual(c.promessasHistorico.length, 20);
    assert.strictEqual(c.promessasHistorico[0].rodada, 30);
    assert.strictEqual(p.morale, 0);
  });
  check("Save antigo sem promessa: avaliar não mexe em nada", () => {
    const c = carreira(); const antes = JSON.stringify(c);
    assert.deepStrictEqual(pr.avaliar(c), []); assert.strictEqual(JSON.stringify(c), antes);
    assert.deepStrictEqual(pr.avaliar({}), []);
  });
  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
