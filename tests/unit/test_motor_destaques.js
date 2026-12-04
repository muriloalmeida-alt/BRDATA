// CAMPO-001, etapa 4 (03/12/2026): os lances do campinho a partir dos
// eventos que o motor já calculou no bloco (motor/destaques.js) — EVT-01/02.
// Uso: node tests/unit/test_motor_destaques.js   (sai com 1 se algo falhar)
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "..", "..");
let failed = 0, n = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); }
}

(async () => {
  const D = await import(pathToFileURL(path.join(ROOT, "public", "js", "motor", "destaques.js")).href);
  const ctx = (bloco = 2, primeiroIndice = 10) => ({ bloco, semente: "fla|pal|7|liga", primeiroIndice });
  const gol = (mine, extra = {}) => ({ type: "gol", mine, player: mine ? "Pedro" : "Flaco", playerId: mine ? "m9" : "o19", assistPlayer: null, assistPlayerId: null, penalty: false, ...extra });

  await check("Pênalti convertido: a marcação e o gol viram UM lance, na ordem do motor, apontando para os dois eventos", () => {
    const ev = [{ type: "penalty_awarded", mine: true, player: "Pedro" }, gol(true, { penalty: true })];
    const l = D.montarLances(ev, ctx());
    assert.strictEqual(l.length, 1);
    assert.deepStrictEqual([l[0].tipo, l[0].convertido, l[0].meu, l[0].jogadorId], ["penalti", true, true, "m9"]);
    assert.deepStrictEqual(l[0].eventos, [10, 11]);
  });

  await check("Pênalti perdido: um lance, não convertido (o placar não muda)", () => {
    const ev = [{ type: "penalty_awarded", mine: false, player: "Flaco" }, { type: "penalty_missed", mine: false, player: "Flaco" }];
    const l = D.montarLances(ev, ctx());
    assert.deepStrictEqual(l.map((x) => [x.tipo, x.convertido, x.meu]), [["penalti", false, false]]);
  });

  await check("Dois gols no bloco: os dois entram, na ordem, com ids distintos; nenhum lance extra", () => {
    const ev = [gol(true), gol(false), { type: "chance_perdida", mine: true, player: "Arrascaeta" }, { type: "defesa", mine: false, player: "Flaco" }];
    const l = D.montarLances(ev, ctx());
    assert.deepStrictEqual(l.map((x) => [x.tipo, x.meu]), [["gol", true], ["gol", false]]);
    assert.strictEqual(new Set(l.map((x) => x.id)).size, 2);
    assert.deepStrictEqual(l.map((x) => x.eventos[0]), [10, 11]);
  });

  await check("Um gol + chances: o gol e um lance extra (a chance), o VAR vai junto do gol do mesmo lado", () => {
    const ev = [gol(true), { type: "var_check", mine: true }, { type: "chance_perdida", mine: false, player: "Flaco" }];
    const l = D.montarLances(ev, ctx());
    assert.deepStrictEqual(l.map((x) => x.tipo), ["gol", "ataque"]);
    assert.strictEqual(l[0].var, true);
    assert.deepStrictEqual(l[0].eventos, [10, 11]);
    assert.strictEqual(l[1].meu, false);
  });

  await check("Escanteio e falta são projeções identificadas, presas a UM evento cada (nada contado duas vezes)", () => {
    // Defesa: parte vira escanteio, de forma estável por partida/bloco/evento.
    const tipos = new Set();
    for (let b = 0; b < 40; b++) {
      const l = D.montarLances([{ type: "defesa", mine: true, player: "Pedro" }], ctx(b));
      assert.strictEqual(l.length, 1);
      assert.strictEqual(l[0].eventos.length, 1);
      if (l[0].tipo === "escanteio") assert.strictEqual(l[0].projecao, true); else assert.strictEqual(l[0].projecao, false);
      tipos.add(l[0].tipo);
    }
    assert.deepStrictEqual([...tipos].sort(), ["defesa", "escanteio"]);
    // Cartão do SEU jogador: a falta é cobrada pelo adversário.
    const f = D.montarLances([{ type: "amarelo", mine: true, player: "Léo Ortiz", playerId: "m4" }], ctx());
    assert.deepStrictEqual([f[0].tipo, f[0].meu, f[0].projecao, f[0].cartao, f[0].faltosoId], ["falta", false, true, "amarelo", "m4"]);
  });

  await check("Determinismo: mesmos eventos e semente, mesmos lances; lesão e substituição ficam só no feed", () => {
    const ev = [{ type: "defesa", mine: true }, { type: "chance_perdida", mine: false }, { type: "amarelo", mine: false }, { type: "lesao", mine: true }];
    assert.deepStrictEqual(D.montarLances(ev, ctx()), D.montarLances(ev, ctx()));
    assert.deepStrictEqual(D.montarLances([{ type: "lesao", mine: true }], ctx()), []);
    assert.deepStrictEqual(D.montarLances([], ctx()), []);
    assert.deepStrictEqual(D.montarLances(null, ctx()), []);
  });

  await check("Ritmo: 2× é mais rápido, mas gol e pênalti mantêm janela legível (≥ 1,8 s)", () => {
    for (const t of Object.keys(D.LANCE_MS[1])) assert.ok(D.LANCE_MS[2][t] < D.LANCE_MS[1][t], t);
    assert.ok(D.LANCE_MS[2].gol >= 1800 && D.LANCE_MS[2].penalti >= 1800);
    const [l] = D.montarLances([gol(true)], ctx());
    assert.deepStrictEqual(l.ms, { 1: D.LANCE_MS[1].gol, 2: D.LANCE_MS[2].gol });
  });

  console.log(failed ? `\n${failed} de ${n} falharam` : `\nOK (${n})`);
  process.exit(failed ? 1 : 0);
})();
