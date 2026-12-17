// LACUNAS-001 (G7, 17/12/2026), numa carreira de verdade (sem navegador):
//   a) troca: o atleta seu vai para o vendedor e só o resto sai do caixa;
//   b) rescisão: metade dos salários que faltam, no extrato; sem caixa, não sai;
//   c) empréstimo com compra obrigatória: no retorno, compra (já existia);
//   d) estrangeiros: marcados na chegada; mais de 9 relacionados trava o jogo;
//   e/f/g) técnico da CPU, rivalidade (uma vez) e jogo grande.
// Uso: node tests/unit/test_motor_lacunas_carreira.js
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
function semear(seed) {
  let a = seed >>> 0;
  Math.random = () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

(async () => {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, "public/js/data.js"), "utf8"));
  const v2 = await imp("v2.js");
  const estado = await imp("estado.js");
  const semana = await imp("semana.js");
  const carga = await imp("carga.js");
  const fech = await imp("fechamento.js");
  const esc = await imp("escalacao.js");
  const bast = await imp("bastidores.js");
  const CMu = await imp("carreiramundo.js");
  const indice = JSON.parse(fs.readFileSync(path.join(ROOT, "server/frozen-catalog/mundo/mundo.json"), "utf8"));
  const elencosDaLiga = async (liga) => JSON.parse(fs.readFileSync(path.join(ROOT, `server/frozen-catalog/snapshot-${liga}.json`), "utf8")).playersByTeamId;
  const nova = async (seed = 7) => {
    semear(seed);
    estado.definirCarreira(null);
    semana.definirAmbiente({ ...v2.ambienteSemPagina(), buscarJogadores: async () => [], armazem: { pedir: async () => ({ ok: true }) } });
    const liga = "premier_league";
    const C = await CMu.criarCarreiraNoMundo({ indice, liga, clubId: indice.clubes.find((c) => c.liga === liga && /^Arsenal/.test(c.nome)).id, elencosDaLiga });
    C.finances.cash = 900_000_000;
    v2.criarPonte();
    return C;
  };
  const outroClube = (C) => Object.keys(C.leagueSquads).find((id) => id !== String(C.clubId) && C.leagueSquads[id].length > 15);

  await check("a) troca: o seu atleta vai para o vendedor e o caixa paga só a diferença", async () => {
    const C = await nova();
    const cpu = outroClube(C), alvo = C.leagueSquads[cpu][0];
    const meu = C.squad.filter((p) => p.origin === "principal").sort((a, b) => a.overall - b.overall)[0];
    const credito = Math.round(meu.value * 0.8 / 1000) * 1000;
    const valor = credito + 5_000_000;
    const caixa0 = C.finances.cash;
    const o = { id: "o1", playerId: alvo.id, playerName: alvo.name, clubId: cpu, clubName: "CPU", marketValue: alvo.value, offerValue: valor, installments: 1, troca: { playerId: meu.id, nome: meu.name, credito } };
    const r = semana.finalizeIncomingPurchase(o);
    assert.ok(r.ok, JSON.stringify(r));
    assert.strictEqual(caixa0 - C.finances.cash, 5_000_000);
    assert.ok(!C.squad.includes(meu) && C.leagueSquads[cpu].some((p) => p.id === meu.id), "foi para o vendedor");
    assert.ok(C.squad.some((p) => p.id === alvo.id));
    assert.match(C.transferLog[0].text, /na troca/);
  });
  await check("a) troca sem o atleta no elenco: a negociação cai e nada muda", async () => {
    const C = await nova();
    const cpu = outroClube(C), alvo = C.leagueSquads[cpu][0];
    const caixa0 = C.finances.cash;
    const r = semana.finalizeIncomingPurchase({ id: "o2", playerId: alvo.id, playerName: alvo.name, clubId: cpu, clubName: "CPU", offerValue: 9_000_000, installments: 1, troca: { playerId: "nao-existe", nome: "Fulano", credito: 1_000_000 } });
    assert.ok(!r.ok); assert.strictEqual(C.finances.cash, caixa0);
  });
  await check("b) rescisão: metade dos salários que faltam sai do caixa e entra no extrato; sem caixa, não rescinde", async () => {
    const C = await nova();
    const P = v2.criarPonte();
    const p = C.squad.find((x) => x.origin === "principal" && x.wage > 0);
    const multa = (await imp("financas.js")).multaDeRescisao(p, C.seasonYear, semana.mesesNaTemporada(C));
    assert.ok(multa.valor > 0);
    const caixa0 = C.finances.cash;
    C.finances.cash = multa.valor - 1;
    const r0 = await P.acaoJogador(p.id, "release");
    assert.strictEqual(r0.ok, false); assert.strictEqual(r0.motivo, "caixa");
    assert.ok(C.squad.includes(p));
    C.finances.cash = caixa0;
    await carga.handlePlayerAction(p.id, "release");
    assert.ok(!C.squad.includes(p));
    assert.strictEqual(caixa0 - C.finances.cash, multa.valor);
    assert.ok(C.financeLedger.some((l) => /^Rescisão — /.test(l.label) && l.amount === -multa.valor));
  });
  await check("c) empréstimo com compra obrigatória: no retorno, o atleta fica e a cláusula é paga", async () => {
    const C = await nova();
    const p = C.squad.find((x) => x.origin === "principal");
    Object.assign(p, { origin: "loan", loanFromClubId: outroClube(C), loanOriginalWage: p.wage * 2, loanReturnRound: C.currentRound, loanBuyOption: { mandatory: true, value: 7_000_000 } });
    const caixa0 = C.finances.cash;
    fech.checkMidSeasonLoanReturns(C.currentRound);
    assert.ok(C.squad.includes(p)); assert.strictEqual(p.origin, "principal");
    assert.strictEqual(caixa0 - C.finances.cash, 7_000_000);
  });
  await check("d) estrangeiros: só quem vem de clube de outro país; mais de 9 relacionados trava o início", async () => {
    assert.strictEqual(esc.marcarOrigem({}, { exterior: true, pais: "AR" }).estrangeiro, "AR");
    assert.strictEqual(esc.marcarOrigem({}, { id: "x" }).estrangeiro, undefined);
    const C = await nova();
    const rel = [...C.lineup.starters, ...C.lineup.bench].filter(Boolean);
    const antes = esc.validarEscalacao(C.lineup, C.squad, C.currentRound);
    rel.slice(0, 9).forEach((id) => { C.squad.find((p) => p.id === id).estrangeiro = "ES"; });
    assert.ok(!esc.validarEscalacao(C.lineup, C.squad, C.currentRound).pendencias.some((x) => x.tipo === "estrangeiros"), "9 pode");
    C.squad.find((p) => p.id === rel[9]).estrangeiro = "ES";
    const v = esc.validarEscalacao(C.lineup, C.squad, C.currentRound);
    assert.ok(v.pendencias.some((x) => x.tipo === "estrangeiros" && /No máximo 9/.test(x.mensagem)), JSON.stringify(v.pendencias));
    assert.ok(antes.valida === false || !v.valida);
  });
  await check("e/f/g) técnico da CPU, rivalidade (uma vez por clube) e jogo grande", async () => {
    const C = await nova();
    const cpu = outroClube(C);
    const t = bast.treinadorDaCpu(C, cpu);
    assert.strictEqual(t.nome, bast.treinadorDaCpu(C, cpu).nome);
    assert.strictEqual(t.retrospecto.jogos, 0);
    C.matchLog = [1, 2, 3].map((r) => ({ seasonYear: C.seasonYear, round: r, opponentId: cpu, home: true, gh: 2, ga: 0 }));
    const n1 = bast.noticiasDoConfronto(C, { id: cpu, nome: "Rival" }, { grande: true, pro: 2, contra: 0 });
    assert.deepStrictEqual(n1.map((x) => x.type), ["jogo_grande", "rivalidade"]);
    assert.strictEqual(C.rivalidades[cpu].lado, "voce");
    const n2 = bast.noticiasDoConfronto(C, { id: cpu, nome: "Rival" }, { grande: false, pro: 1, contra: 1 });
    assert.strictEqual(n2.length, 0, "a rivalidade só vira notícia uma vez");
    C.matchLog = C.matchLog.slice(0, 2);
    assert.strictEqual(bast.rivalidade(C.matchLog, cpu), null, "2 jogos ainda não");
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
