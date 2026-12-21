// SEMANA-001 (R05, R06, 16/12/2026): treino delegado, plano individual,
// desenhos com bola / sem bola e instruções individuais.
//   1) Comissão: elenco cansado → recuperação; pré-temporada → física; senão equilíbrio.
//   2) Plano de atributo sobe o atributo escolhido sem passar o potencial.
//   3) Recuperação: +15 de condição; posição aprendida após 10 semanas.
//   4) Pela ponte: delegar, planos e desenhos gravam e validam; a semana
//      delegada usa o esquema da comissão; os planos rodam na semana.
//   5) Força: sem desenhos nem instruções nada muda; desenho mais ofensivo
//      com bola sobe o ataque; trocar muitas linhas custa; instrução fora da
//      posição não conta.
// Uso: node tests/unit/test_motor_treino_tatica.js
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
  const TI = await imp("treinoindividual.js");
  const TF = await imp("taticafases.js");
  const at = await imp("atributos.js");

  await check("comissão escolhe pelo estado do elenco e pela fase", async () => {
    const sq = (c) => Array.from({ length: 20 }, (_, i) => ({ id: "p" + i, origin: "principal", condition: c }));
    assert.strictEqual(TI.planoDaComissao({ squad: sq(60) }).id, "recuperacao");
    assert.strictEqual(TI.planoDaComissao({ squad: sq(95), preseason: true }).id, "pretemporada");
    assert.strictEqual(TI.planoDaComissao({ squad: sq(95) }).id, "equilibrio");
    const a = TI.atencaoDaComissao({ squad: [{ id: "a", condition: 50, status: "ok" }, { id: "b", condition: 90 }, { id: "c", condition: 40 }], titulares: ["a", "b"] });
    assert.deepStrictEqual(a.map((x) => x.id), ["a"]);
  });

  await check("plano de atributo sobe o escolhido e respeita o potencial", async () => {
    const p = { id: "x", group: "F", age: 20, overall: 60, atk: 62, def: 40, phys: 60, potential: 80 };
    at.sincronizar(p);
    const i = at.ATRIBUTOS.findIndex((a) => a.id === "finalizacao");
    const antes = p.at[i];
    for (let k = 0; k < 10; k++) TI.semanaIndividual({ squad: [p], planos: { x: { tipo: "atributo", atributo: "finalizacao" } } }, () => 0);
    assert.strictEqual(p.at[i], antes + 10);
    assert.ok(p.atk >= 62 && p.atk <= 80);
    const teto = { id: "y", group: "F", age: 20, overall: 70, atk: 70, def: 40, phys: 60, potential: 70 };
    at.sincronizar(teto);
    for (let k = 0; k < 60; k++) TI.semanaIndividual({ squad: [teto], planos: { y: { tipo: "atributo", atributo: "finalizacao" } } }, () => 0);
    assert.ok(teto.atk <= 70, `atk ${teto.atk}`);
  });

  await check("recuperação dá condição; posição aprendida em 10 semanas (6 até 23 anos)", async () => {
    const p = { id: "r", group: "D", condition: 60 };
    TI.semanaIndividual({ squad: [p], planos: { r: { tipo: "recuperacao" } } }, Math.random);
    assert.strictEqual(p.condition, 75);
    // POSICOES-001: posição específica; o plano antigo por grupo vale a típica (M → MC).
    const q = { id: "q", group: "D", age: 27, posicao: "ZAG", posicoesSec: [] };
    const planos = { q: { tipo: "posicao", grupo: "M", semanas: 0 } };
    let r;
    for (let k = 0; k < 9; k++) r = TI.semanaIndividual({ squad: [q], planos }, Math.random);
    assert.ok(!r[0].aprendeu && r[0].total === 10, JSON.stringify(r));
    r = TI.semanaIndividual({ squad: [q], planos }, Math.random);
    assert.strictEqual(r[0].aprendeu, "MC");
    assert.deepStrictEqual(q.posicoesSec, ["MC"]);
    const jovem = { id: "j", group: "D", age: 21, posicao: "LD", posicoesSec: [] };
    const pj = { j: { tipo: "posicao", posicao: "MD", semanas: 0 } };
    for (let k = 0; k < 6; k++) r = TI.semanaIndividual({ squad: [jovem], planos: pj }, Math.random);
    assert.strictEqual(r[0].aprendeu, "MD");
    assert.deepStrictEqual(jovem.posicoesSec, ["MD"]);
    // Já joga nela, no gol, ou com 3 secundárias: não serve.
    assert.strictEqual(TI.validarPlano(jovem, { tipo: "posicao", posicao: "MD" }), false);
    assert.strictEqual(TI.validarPlano(jovem, { tipo: "posicao", posicao: "GOL" }), false);
    assert.strictEqual(TI.validarPlano({ id: "c", group: "D", posicao: "ZAG", posicoesSec: ["VOL", "LD", "LE"] }, { tipo: "posicao", posicao: "MC" }), false);
    assert.strictEqual(TI.validarPlano({ group: "G" }, { tipo: "posicao", grupo: "D" }), false);
    assert.strictEqual(TI.validarPlano({ group: "D" }, { tipo: "atributo", atributo: "inexistente" }), false);
  });

  // Carreira pela ponte (como test_motor_janela).
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, "public/js/data.js"), "utf8"));
  const v2 = await imp("v2.js");
  const estado = await imp("estado.js");
  const semana = await imp("semana.js");
  const fech = await imp("fechamento.js");
  const CMu = await imp("carreiramundo.js");
  const indice = JSON.parse(fs.readFileSync(path.join(ROOT, "server/frozen-catalog/mundo/mundo.json"), "utf8"));
  const elencosDaLiga = async (liga) => JSON.parse(fs.readFileSync(path.join(ROOT, `server/frozen-catalog/snapshot-${liga}.json`), "utf8")).playersByTeamId;
  const nova = async () => {
    estado.definirCarreira(null);
    semana.definirAmbiente({ ...v2.ambienteSemPagina(), buscarJogadores: async () => [], armazem: { pedir: async () => ({ ok: true }) } });
    const liga = "premier_league";
    return CMu.criarCarreiraNoMundo({ indice, liga, clubId: indice.clubes.find((c) => c.liga === liga && /^Arsenal/.test(c.nome)).id, elencosDaLiga });
  };

  await check("ponte: delegar, planos e desenhos gravam e validam; a semana usa a comissão", async () => {
    const C = await nova(); const P = v2.criarPonte();
    const def = C.squad.find((p) => p.group === "D");
    assert.ok((await P.delegarTreino(true)).ok);
    assert.strictEqual(C.treinoDelegado, true);
    const t = P.treino();
    assert.strictEqual(t.delegado, true); assert.ok(t.comissao.id && t.comissao.nome);
    assert.strictEqual((await P.salvarPlanoIndividual(def.id, { tipo: "posicao", grupo: "G" })).motivo, "plano-invalido");
    assert.ok((await P.salvarPlanoIndividual(def.id, { tipo: "recuperacao" })).ok);
    assert.deepStrictEqual(P.treino().planos[String(def.id)], { tipo: "recuperacao" });
    assert.strictEqual((await P.salvarFases({ comBola: "9-9-9" })).motivo, "desenho-invalido");
    assert.ok((await P.salvarFases({ comBola: "3-2-5", semBola: "4-4-2" })).ok);
    assert.deepStrictEqual(C.taticaFases, { comBola: "3-2-5", semBola: "4-4-2" });
    assert.ok((await P.salvarFases({})).ok); assert.ok(!("taticaFases" in C));
    assert.strictEqual((await P.salvarInstrucaoIndividual(def.id, "cortar")).motivo, "instrucao-invalida");
    assert.ok((await P.salvarInstrucaoIndividual(def.id, "ultrapassar")).ok);
    // Semana: elenco cansado → a comissão aplica recuperação; o plano individual roda.
    C.squad.forEach((p) => { p.condition = 55; });
    C.trainingAppliedForRound = null;
    semana.applyWeeklyTraining();
    assert.strictEqual(C.treinoDaComissao.id, "recuperacao");
    const d2 = C.squad.find((p) => p.id === def.id);
    assert.ok(d2.condition > C.squad.find((p) => p.id !== def.id && p.group === "D").condition, "recuperação individual a mais");
    assert.ok((await P.delegarTreino(false)).ok); assert.ok(!("treinoDelegado" in C) && !("treinoDaComissao" in C));
  });

  await check("força: neutra sem nada; com bola ofensiva sobe ataque; transição custa; instrução fora da posição não conta", async () => {
    const vagas = fech.FORMATIONS["4-3-3"];
    const tit = [{ id: "d1", group: "D" }, { id: "f1", group: "F" }];
    assert.deepStrictEqual(TF.modificador({ vagas, titulares: tit }), { atk: 1, def: 1, trocas: 0, instrucoes: 0 });
    const of = TF.modificador({ vagas, fases: { comBola: "2-3-5" }, titulares: tit });
    assert.ok(of.atk > 1, JSON.stringify(of));
    const extremo = TF.modificador({ vagas, fases: { comBola: "2-3-5", semBola: "5-4-1" }, titulares: tit });
    assert.ok(extremo.trocas >= 4 && extremo.atk < of.atk, JSON.stringify(extremo));
    const ins = TF.modificador({ vagas, instrucoes: { d1: "ultrapassar", f1: "ultrapassar" }, titulares: tit });
    assert.strictEqual(ins.instrucoes, 1);
    assert.ok(ins.atk > 1 && ins.def < 1);
    const C = await nova();
    assert.strictEqual(fech.comFases(C, { atk: 1, def: 1 }).atk, 1);
    C.taticaFases = { comBola: "2-3-5" };
    assert.ok(fech.comFases(C, { atk: 1, def: 1 }).atk > 1);
    const rows = TF.distribuir(vagas, "3-2-5");
    assert.deepStrictEqual(rows.map((r) => r.length), [5, 2, 3, 1]);
  });

  await check("preparação: adversário, regras e sugestão válida (desenho conhecido); sem efeito no save", async () => {
    const C = await nova(); const P = v2.criarPonte();
    const antes = JSON.stringify({ f: C.taticaFases, l: C.lineup });
    const r = P.preparacao();
    assert.ok(r.ok, JSON.stringify(r));
    assert.ok(r.adversario.nome && /^\d-\d-\d$/.test(r.adversario.formacao));
    assert.deepStrictEqual(r.regras.banco, 11);
    const [k, v] = Object.entries(r.sugestao.fases)[0];
    assert.ok((k === "comBola" ? TF.DESENHOS_COM_BOLA : TF.DESENHOS_SEM_BOLA).includes(v), `${k}=${v}`);
    assert.strictEqual(JSON.stringify({ f: C.taticaFases, l: C.lineup }), antes);
    for (const [nivel, campo] of [[0, "comBola"], [3, "semBola"]]) assert.ok(campo in TF.sugestaoDaComissao({ postura: { nivel } }).fases);
  });

  console.log(`${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
