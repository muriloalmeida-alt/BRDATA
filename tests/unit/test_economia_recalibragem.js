// ECON-005 (01/01/2027, recalibração da ECON-004). Regras puras:
//  1) Bilheteria (R2): até a ocupação de referência × 1,2 (72%), a renda é a
//     de sempre; acima, o ingresso médio cai e a renda fica em +20% da renda
//     com a ocupação de referência (60%), o teto, mesmo com o estádio lotado.
//  2) A chave da recalibração existe e nasce ligada (os testes de
//     equivalência com cópias congeladas a desligam).
//  3) Os tamanhos de elenco da CPU por divisão (R3): alvo 22 na divisão do
//     técnico; nas outras, entre 14 e 15 (uma vaga abaixo do teto de 16).
// A virada com os elencos (completar e cortar) e a bilheteria no jogo têm
// teste pela ponte: tests/e2e/test_economia_temporadas_ponte.js.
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
  const F = await imp("financas.js");
  const estado = await imp("estado.js");
  const semana = await imp("semana.js");
  const virada = await imp("virada.js");

  check("Bilheteria: igual até 72% de ocupação; acima, no teto de +20% da ocupação de referência", () => {
    assert.deepStrictEqual(F.BILHETERIA, { ocupacaoDaBase: 0.6, teto: 1.2 });
    // A renda cresce com a ocupação (capacidade × ocupação × preço).
    const renda = (pct) => F.rendaComTeto(1e6 * pct, pct);
    assert.strictEqual(renda(0.25), 250000);
    assert.strictEqual(renda(0.6), 600000);
    assert.strictEqual(renda(0.72), 720000);
    assert.strictEqual(renda(0.85), 720000);
    assert.strictEqual(renda(0.98), 720000);
    assert.ok(renda(0.98) <= renda(0.6) * 1.2 + 1);
  });

  check("A chave da recalibração existe e nasce ligada", () => {
    assert.deepStrictEqual(estado.RECALIBRAGEM, { bilheteria: true, elencosCpu: true });
  });

  check("Elencos da CPU: 22 na divisão do técnico; 14 a 15 nas outras (teto 16); composição de 22", () => {
    const E = virada.ELENCOS_CPU;
    assert.strictEqual(E.alvoPropria, 22);
    assert.strictEqual(E.minOutras, 14);
    assert.strictEqual(E.alvoOutras, semana.MAX_LEAGUE_SQUAD_OTHER_DIVISION - 1);
    assert.ok(E.alvoPropria <= semana.MAX_LEAGUE_SQUAD && E.alvoPropria >= semana.MIN_LEAGUE_SQUAD);
    assert.ok(E.minOutras >= semana.MIN_LEAGUE_SQUAD_OTHER_DIVISION);
    assert.strictEqual(Object.values(E.composicao).reduce((s, x) => s + x, 0), E.alvoPropria);
  });

  console.log(failed ? `\n${failed} verificação(ões) falharam.` : `\n${n}/${n} ok`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
