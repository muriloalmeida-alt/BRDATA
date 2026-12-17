// SEMANA-001 (R03, D2 — atributos detalhados como origem, 16/12/2026):
// public/js/motor/atributos.js. Sem navegador.
//   1) Calibragem: em todos os elencos de uma carreira real, os 32
//      atributos gerados dão exatamente atk/def/phys/overall de hoje.
//   2) Determinístico: o mesmo atleta, os mesmos atributos; valores 1..99.
//   3) Perfil por posição: atacante finaliza melhor que zagueiro de mesmo
//      ataque; goleiro tem atributos de goleiro altos e os de linha baixos.
//   4) Sincronizar: quando a regra de sempre muda atk/def/phys/overall,
//      os atributos guardados acompanham e o derivado volta a bater.
//   5) Ganho num atributo (treino individual) sobe o agregado do eixo.
//   6) Save sem atributos: gerados na leitura sem gravar (outros clubes);
//      sincronizar grava p.at no elenco próprio (32 inteiros).
// Uso: node tests/unit/test_motor_atributos.js
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const vm = require("vm");
const { pathToFileURL } = require("url");
const ROOT = path.resolve(__dirname, "../..");
globalThis.window = globalThis;

let n = 0, failed = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 8).join("\n   ")}`); }
}
const imp = (m) => import(pathToFileURL(path.join(ROOT, "public/js/motor", m)).href);

(async () => {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, "public/js/data.js"), "utf8"));
  const v2 = await imp("v2.js");
  const estado = await imp("estado.js");
  const semana = await imp("semana.js");
  const CMu = await imp("carreiramundo.js");
  const A = await imp("atributos.js");
  const indice = JSON.parse(fs.readFileSync(path.join(ROOT, "server/frozen-catalog/mundo/mundo.json"), "utf8"));
  const elencosDaLiga = async (liga) => JSON.parse(fs.readFileSync(path.join(ROOT, `server/frozen-catalog/snapshot-${liga}.json`), "utf8")).playersByTeamId;
  estado.definirCarreira(null);
  semana.definirAmbiente({ ...v2.ambienteSemPagina(), buscarJogadores: async () => [], armazem: { pedir: async () => ({ ok: true }) } });
  const liga = "premier_league";
  const C = await CMu.criarCarreiraNoMundo({ indice, liga, clubId: indice.clubes.find((c) => c.liga === liga && /^Arsenal/.test(c.nome)).id, elencosDaLiga });
  const todos = [...C.squad, ...Object.values(C.leagueSquads || {}).flat()].filter((p) => p.atk != null);

  await check(`Calibragem: os 32 atributos dão atk/def/phys/overall de hoje em ${todos.length} atletas`, async () => {
    assert.ok(todos.length > 300);
    let erros = 0;
    for (const p of todos) {
      const at = A.gerar(p);
      assert.strictEqual(at.length, 32);
      const d = A.derivar(at, p.group);
      for (const k of ["atk", "def", "phys", "overall"]) if (d[k] !== Math.round(p[k])) erros++;
    }
    assert.strictEqual(erros, 0);
  });

  await check("Determinístico e dentro de 1..99", async () => {
    for (const p of todos.slice(0, 50)) {
      assert.deepStrictEqual(A.gerar(p), A.gerar({ ...p }));
      assert.ok(A.gerar(p).every((v) => Number.isInteger(v) && v >= 1 && v <= 99));
    }
  });

  await check("Perfil por posição: atacante finaliza mais que zagueiro; goleiro com reflexos acima dos de linha", async () => {
    const media = (g, id) => { const xs = todos.filter((p) => p.group === g); const i = A.ATRIBUTOS.findIndex((a) => a.id === id); return xs.reduce((t, p) => t + A.gerar(p)[i] - p.atk, 0) / xs.length; };
    assert.ok(media("F", "finalizacao") > media("D", "finalizacao") + 8);
    assert.ok(media("D", "cabeceio") > media("M", "cabeceio"));
    const gk = todos.find((p) => p.group === "G");
    const f = A.ficha(gk);
    assert.strictEqual(f[0].grupo, "goleiro");
    const out = todos.find((p) => p.group === "F");
    const gOut = A.ficha(out).find((g) => g.grupo === "goleiro").itens;
    assert.ok(gOut.every((x) => !x.pesa && x.valor <= 60));
  });

  await check("Sincronizar: regra muda o agregado, os atributos acompanham e o derivado bate", async () => {
    const p = JSON.parse(JSON.stringify(C.squad[5]));
    assert.strictEqual(A.sincronizar(p), true, "grava na primeira vez");
    assert.strictEqual(A.sincronizar(p), false, "nada a fazer");
    p.atk += 3; p.phys -= 2; p.overall += 1;
    assert.strictEqual(A.sincronizar(p), true);
    const d = A.derivar(p.at, p.group);
    assert.deepStrictEqual([d.atk, d.def, d.phys, d.overall], [p.atk, p.def, p.phys, p.overall]);
  });

  await check("Ganho num atributo sobe o agregado do eixo dele (atributo como origem)", async () => {
    const p = JSON.parse(JSON.stringify(C.squad.find((x) => x.group === "F")));
    const atk0 = p.atk, def0 = p.def;
    let r;
    for (let k = 0; k < 7; k++) r = A.aplicarGanho(p, "finalizacao", 1);
    assert.ok(r && r.depois > r.antes);
    assert.strictEqual(p.atk, atk0 + 1, "7 pontos num dos 7 atributos do ataque = +1 no ataque");
    assert.strictEqual(p.def, def0);
    assert.strictEqual(A.aplicarGanho(p, "inexistente", 1), null);
  });

  await check("Save sem atributos: leitura gera sem gravar; elenco próprio grava p.at", async () => {
    const p = JSON.parse(JSON.stringify(C.squad[0]));
    delete p.at;
    A.atributosDe(p);
    assert.strictEqual(p.at, undefined);
    const copia = { squad: [p] };
    assert.strictEqual(A.sincronizarElenco(copia), 1);
    assert.ok(Array.isArray(p.at) && p.at.length === 32);
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
