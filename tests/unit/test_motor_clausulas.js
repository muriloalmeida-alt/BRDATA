// SEMANA-001 (R04, 16/12/2026): cláusulas da proposta de compra.
//   1) Bônus fora da regra (mais da metade do valor, ou fora de 5–30 jogos)
//      é recusado sem deixar proposta.
//   2) Bônus válido e sigilo ficam na proposta.
//   3) A proposta sigilosa nunca ganha concorrente da CPU.
//   4) O bônus passa ao atleta comprado e é pago uma vez ao atingir os jogos.
//   5) Virada de temporada sem atingir: o bônus cai sem pagar.
// Uso: node tests/unit/test_motor_clausulas.js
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
  const indice = JSON.parse(fs.readFileSync(path.join(ROOT, "server/frozen-catalog/mundo/mundo.json"), "utf8"));
  const elencosDaLiga = async (liga) => JSON.parse(fs.readFileSync(path.join(ROOT, `server/frozen-catalog/snapshot-${liga}.json`), "utf8")).playersByTeamId;
  const nova = async () => {
    estado.definirCarreira(null);
    semana.definirAmbiente({ ...v2.ambienteSemPagina(), buscarJogadores: async () => [], armazem: { pedir: async () => ({ ok: true }) } });
    const liga = "premier_league";
    const C = await CMu.criarCarreiraNoMundo({ indice, liga, clubId: indice.clubes.find((c) => c.liga === liga && /^Arsenal/.test(c.nome)).id, elencosDaLiga });
    C.finances.cash = 900_000_000;
    C.finances.wageCap = 1e12;
    return C;
  };
  const aberta = (C, k) => { const s = C.calendar.idx; C.calendar.idx = k; const o = semana.transferWindowStatus(C.currentRound).open; C.calendar.idx = s; return o; };
  const abrir = (C) => { C.calendar.idx = C.calendar.weeks.findIndex((w, k) => aberta(C, k)); };
  const alvo = (C) => {
    const [id, sq] = Object.entries(C.leagueSquads).find(([cid]) => cid !== String(C.clubId));
    return { clubId: id, p: sq.slice().sort((a, b) => a.overall - b.overall)[0] };
  };
  // Termos do atleta (papel, anos, salário) que a proposta sempre leva.
  const atleta = (p, extra) => ({ papel: "titular", anos: 3, salario: Math.max(10_000, Math.round((p.wage || 50_000) * 1.5)), ...extra });

  await check("bônus fora da regra é recusado e não deixa proposta", async () => {
    const C = await nova(); const P = v2.criarPonte(); abrir(C);
    const a = alvo(C);
    const antes = (C.pendingOffersOut || []).length;
    const r1 = await P.fazerProposta(a.clubId, a.p.id, a.p.value, 1, atleta(a.p, { bonus: { valor: a.p.value, jogos: 10 } }), "cl-1");
    assert.strictEqual(r1.ok, false); assert.strictEqual(r1.motivo, "bonus-invalido");
    const r2 = await P.fazerProposta(a.clubId, a.p.id, a.p.value, 1, atleta(a.p, { bonus: { valor: 1000, jogos: 40 } }), "cl-2");
    assert.strictEqual(r2.motivo, "bonus-invalido");
    assert.strictEqual((C.pendingOffersOut || []).length, antes);
  });

  await check("bônus válido e sigilo ficam na proposta; a sigilosa não ganha concorrente", async () => {
    const C = await nova(); const P = v2.criarPonte(); abrir(C);
    const a = alvo(C);
    const bonus = Math.floor(a.p.value / 4 / 1000) * 1000;
    const r = await P.fazerProposta(a.clubId, a.p.id, a.p.value, 1, atleta(a.p, { bonus: { valor: bonus, jogos: 20 }, sigilosa: true }), "cl-3");
    assert.ok(r.ok, JSON.stringify(r));
    const o = C.pendingOffersOut.find((x) => x.id === r.id);
    assert.deepStrictEqual(o.bonusJogos, { valor: bonus, jogos: 20 });
    assert.strictEqual(o.sigilosa, true);
    const rnd = Math.random; Math.random = () => 0;
    try { for (let i = 0; i < 5; i++) semana.maybeSpawnRivalOffer(o); } finally { Math.random = rnd; }
    assert.ok(!o.rivalOffer);
  });

  await check("o bônus passa ao atleta comprado e é pago uma vez ao atingir os jogos", async () => {
    const C = await nova(); abrir(C);
    const a = alvo(C);
    const o = { id: "cl-o", clubId: a.clubId, clubName: "Vendedor", playerId: a.p.id, playerName: a.p.name, offerValue: a.p.value, installments: 1, status: "pending", bonusJogos: { valor: 2_000_000, jogos: 10 } };
    semana.finalizeIncomingPurchase(o);
    const p = C.squad.find((x) => String(x.id) === String(a.p.id));
    assert.ok(p && p.bonusJogos, "bônus no atleta");
    assert.strictEqual(p.bonusJogos.temporada, C.seasonYear);
    p.appsSeason = 9;
    assert.strictEqual(semana.pagarBonusDeJogos(), 0);
    const caixa = C.finances.cash;
    p.appsSeason = 10;
    assert.strictEqual(semana.pagarBonusDeJogos(), 2_000_000);
    assert.strictEqual(C.finances.cash, caixa - 2_000_000);
    assert.ok(C.financeLedger[0].label.includes("Bônus por jogos"));
    assert.strictEqual(semana.pagarBonusDeJogos(), 0, "paga uma vez só");
    assert.ok(!p.bonusJogos);
  });

  await check("virada de temporada sem atingir: o bônus cai sem pagar", async () => {
    const C = await nova();
    const p = C.squad[0];
    p.bonusJogos = { clubId: "x", clubName: "X", valor: 1_000_000, jogos: 10, temporada: C.seasonYear - 1 };
    p.appsSeason = 30;
    const caixa = C.finances.cash;
    assert.strictEqual(semana.pagarBonusDeJogos(), 0);
    assert.strictEqual(C.finances.cash, caixa);
    assert.ok(!p.bonusJogos);
  });

  console.log(`${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
