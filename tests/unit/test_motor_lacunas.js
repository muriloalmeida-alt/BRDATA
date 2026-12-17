// LACUNAS-001 (17/12/2026): G3 fora de posição, G4 teto da temporada no
// treino individual (e os itens puros das outras lacunas, adicionados
// abaixo). Sem navegador.
// Uso: node tests/unit/test_motor_lacunas.js
const assert = require("assert");
let n = 0, failed = 0;
async function check(name, fn) { n++; try { await fn(); console.log(`${n}) ${name}: true`); } catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); } }

(async () => {
  const tf = await import("../../public/js/motor/taticafases.js");
  const ti = await import("../../public/js/motor/treinoindividual.js");
  const treino = await import("../../public/js/motor/treino.js");

  await check("G3: fator de posição (natural 1; linha 0,9; gol 0,4; aprendida conta como natural)", () => {
    assert.strictEqual(tf.fatorDePosicao({ group: "D" }, "D"), 1);
    assert.strictEqual(tf.fatorDePosicao({ group: "D" }, "M"), 0.9);
    assert.strictEqual(tf.fatorDePosicao({ group: "G" }, "F"), 0.4);
    assert.strictEqual(tf.fatorDePosicao({ group: "F" }, "G"), 0.4);
    assert.strictEqual(tf.fatorDePosicao({ group: "D", posicoesExtras: ["M"] }, "M"), 1);
    const vagas = [["G", "GOL"], ["D", "ZAG"], ["M", "MEI"]];
    const xi = [{ id: 1, group: "G", atk: 10, def: 80 }, { id: 2, group: "M", atk: 70, def: 60 }, { id: 3, group: "M", atk: 70, def: 60 }];
    const adj = tf.titularesNaVaga(xi, vagas);
    assert.strictEqual(adj[0], xi[0]); assert.strictEqual(adj[2], xi[2]);
    assert.deepStrictEqual([adj[1].atk, adj[1].def], [63, 54]);
    assert.strictEqual(xi[1].atk, 70, "o save não muda");
  });

  const atleta = () => ({ id: "a", group: "F", age: 20, overall: 60, atk: 62, def: 40, phys: 60, potential: 90, appsSeason: 10 });
  const plano = { a: { tipo: "atributo", atributo: "finalizacao" } };
  await check("G4: com folga no teto, o ganho entra no seasonGain do eixo", () => {
    const p = atleta(); const atk0 = p.atk;
    for (let k = 0; k < 10; k++) ti.semanaIndividual({ squad: [p], planos: plano, rodadas: 10 }, () => 0);
    assert.ok(p.atk > atk0, "o ataque subiu em 10 semanas");
    assert.strictEqual(p.seasonGain.atk, p.atk - atk0, JSON.stringify(p.seasonGain));
  });
  await check("G4: teto da temporada batido, nada muda e vem bloqueado", () => {
    const p = atleta();
    p.seasonGain = { atk: treino.seasonGainCap(p, 10), def: 99, phys: 99 };
    const antes = JSON.stringify({ atk: p.atk, overall: p.overall });
    let bloq = 0;
    for (let k = 0; k < 10; k++) bloq += ti.semanaIndividual({ squad: [p], planos: plano, rodadas: 10 }, () => 0).filter((x) => x.bloqueado).length;
    assert.ok(bloq > 0, "bloqueou");
    assert.strictEqual(JSON.stringify({ atk: p.atk, overall: p.overall }), antes);
  });
  await check("G4: sem rodadas (chamada antiga), regra de antes (só potencial)", () => {
    const p = atleta(); p.seasonGain = { atk: 99 };
    const r = ti.semanaIndividual({ squad: [p], planos: plano }, () => 0);
    assert.strictEqual(r[0].ganho, 1);
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
