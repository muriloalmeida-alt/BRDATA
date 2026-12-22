// ONBOARDING-001 (07/12/2026): o novo save em 5 etapas e o Mercado das ligas
// escolhidas, pela ponte da v2, sem rede e sem navegador. Regras O1–O13 em
// docs/HANDOFF_CLAUDE.md (decisão 5: a escolha de países muda só o Mercado).
//   1) opções: 11 países (Brasil primeiro, sem o Paraguai) e as 6 copas;
//   2) carreira na Argentina com Brasil (A e B) e as 2 divisões argentinas:
//      prévia do clube = orçamento, elenco e objetivo da carreira criada; a
//      contagem da revisão = a população inicial da busca (atletas únicos);
//      o Mercado só com as ligas escolhidas (sem Espanha nem Série C);
//   3) proposta a um clube de liga fora do Mercado: bloqueada com o motivo;
//      a ficha de um atleta da vitrine traz o clube ao save com o mesmo elenco;
//   4) carreira no Brasil só com a Série A e a Copa do Brasil desligada: sem
//      a copa, Mercado só com a Série A, contagem = população;
//   5) copa continental desligada: o clube do técnico sai da edição e a vaga
//      passa ao próximo; ligada, ele disputa;
//   6) Champions desligada com o técnico titular: a edição segue completa;
//   7) save sem a configuração (anterior): Mercado como antes, sem vitrine;
//      configuração inválida não cria a carreira.
// Uso: node tests/unit/test_motor_onboarding.js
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
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${String(e && e.stack || e).split("\n").slice(0, 8).join("\n   ")}`); }
}
const imp = (m) => import(pathToFileURL(path.join(ROOT, "public/js/motor", m)).href);
const base = (id) => String(id).replace(/~\d+$/, "");

(async () => {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, "public/js/data.js"), "utf8"));
  const estado = await imp("estado.js");
  const v2 = await imp("v2.js");
  const semana = await imp("semana.js");
  const CMu = await imp("carreiramundo.js");
  const Copas = await imp("copasmundo.js");
  const ponteMod = await imp("ponte.js");
  const indice = JSON.parse(fs.readFileSync(path.join(ROOT, "server/frozen-catalog/mundo/mundo.json"), "utf8"));
  const lerSnap = (liga) => JSON.parse(fs.readFileSync(path.join(ROOT, `server/frozen-catalog/snapshot-${liga}.json`), "utf8"));
  globalThis.fetch = async () => { throw new Error("sem rede"); };
  const ambiente = (comMundo = true) => {
    estado.definirCarreira(null);
    CMu.definirIndiceDoMundo(null);
    semana.definirAmbiente({
      ...v2.ambienteSemPagina(),
      indiceDoMundo: comMundo ? async () => indice : null, elencosDoMundo: comMundo ? async (l) => lerSnap(l) : null,
      armazem: { pedir: async (u, o) => (o && o.body ? { ok: true } : {}) },
    });
    const P = v2.criarPonte();
    ponteMod.ponte.pronta = true;
    return P;
  };
  // A população da busca: os clubes do Mercado (no save) e a vitrine, sem o
  // seu elenco e sem quem você emprestou, cada atleta uma vez.
  async function populacao(P) {
    const C = estado.carreiraAtual();
    const info = P.mercado();
    const ids = new Set();
    for (const c of info.clubes) {
      if (c.id === String(C.clubId)) continue;
      for (const p of C.leagueSquads[c.id] || []) if (p.onLoanFromClubId == null) ids.add(base(p.id));
    }
    // ECON-002: os agentes livres semeados na criação saíram dos clubes, mas seguem no Mercado.
    for (const p of C.agentesLivres || []) ids.add(base(p.id));
    const vit = await P.vitrineDoMercado();
    if (vit) for (const c of vit.clubes) for (const p of vit.elencos[c.id] || []) ids.add(base(p.id));
    return { total: ids.size, info, vit };
  }

  try {
    await check("Opções: 11 países (Brasil primeiro, sem Paraguai), divisões e as 6 copas", async () => {
      const P = ambiente();
      const op = await P.opcoesDoNovoSave();
      assert.strictEqual(op.paises.length, 11);
      assert.strictEqual(op.paises[0].codigo, "BR");
      assert.deepStrictEqual(op.paises[0].ligas.map((l) => l.id), ["brasileirao", "serie_b", "serie_c"]);
      assert.ok(!op.paises.some((p) => /Paraguai/.test(p.nome)));
      assert.ok(op.paises.every((p) => p.regiao && p.ligas.length >= 2));
      assert.deepStrictEqual(op.copas.map((c) => c.id), ["copa_brasil", "LIB", "SUD", "UCL", "UEL", "UECL"]);
    });

    let ar = null;
    await check("Argentina + Brasil A e B: prévia = carreira criada; contagem = população; Mercado só com as ligas escolhidas", async () => {
      const P = ambiente();
      const cfg = { ligas: ["arg_liga_profesional", "arg_primera_nacional", "brasileirao", "serie_b"], copas: {} };
      const r = await P.escolherCompeticao("arg_liga_profesional");
      const boca = r.clubes.find((c) => /Boca/.test(c.nome)) || r.clubes[0];
      const pv = await P.previaDoClube(boca.id);
      assert.ok(pv.ok && pv.elenco > 0 && pv.objetivo, JSON.stringify(pv));
      const ct = await P.contagemDoMercado(cfg, boca.id, "arg_liga_profesional");
      assert.ok(ct.ok && ct.atletas > 1000, JSON.stringify(ct));
      await P.escolherCompeticao("arg_liga_profesional");
      const c = await P.criarCarreira(boca.id, cfg);
      assert.ok(c.ok, `criar: ${c.motivo}`);
      const C = estado.carreiraAtual();
      assert.deepStrictEqual(C.mundoConfig.ligas, cfg.ligas);
      assert.strictEqual(C.finances.cash, pv.orcamento, "orçamento da prévia");
      assert.strictEqual(C.boardGoal.label, pv.objetivo, "objetivo da prévia");
      assert.strictEqual(C.squad.filter((p) => p.origin === "principal").length, pv.elenco, "elenco da prévia");
      const pop = await populacao(P);
      assert.strictEqual(pop.total, ct.atletas, `contagem ${ct.atletas} x população ${pop.total}`);
      assert.ok(pop.info.clubes.every((x) => cfg.ligas.includes(x.divisao)), "Mercado com liga fora da escolha");
      const ligasVit = new Set(pop.vit.clubes.map((x) => x.divisao));
      assert.deepStrictEqual([...ligasVit].sort(), ["brasileirao", "serie_b"]);
      assert.strictEqual(pop.vit.clubes.length, 40);
      ar = { P, C, pop };
    });

    await check("Liga fora do Mercado: proposta bloqueada com motivo; atleta da vitrine: clube entra no save com o mesmo elenco", async () => {
      const { P, C, pop } = ar;
      // Um clube da Espanha (fora da escolha) trazido ao save: proposta barrada.
      const esp = indice.clubes.find((x) => x.liga === "la_liga");
      const ab = await P.abrirClubeDoMundo(String(esp.id));
      assert.ok(ab.ok, JSON.stringify(ab));
      const alvo = C.leagueSquads[String(esp.id)][0];
      const r = await P.fazerProposta(String(esp.id), alvo.id, alvo.value, 1);
      assert.strictEqual(r.motivo, "fora-do-mercado");
      assert.ok(r.mensagem);
      assert.strictEqual((await P.pegarEmprestado(String(esp.id), alvo.id, "temporada", 100, "nenhuma", 0)).motivo, "fora-do-mercado");
      assert.ok(!P.mercado().clubes.some((x) => x.id === String(esp.id)), "Espanha no Mercado");
      // Um clube brasileiro da vitrine: abrir traz o mesmo elenco ao save.
      const br = pop.vit.clubes[0];
      const antes = pop.vit.elencos[br.id].map((p) => [p.id, p.overall, p.value, p.wage]);
      const ab2 = await P.abrirClubeDoMundo(br.id);
      assert.ok(ab2.ok, JSON.stringify(ab2));
      const depois = C.leagueSquads[br.id].map((p) => [p.id, p.overall, p.value, p.wage]);
      assert.deepStrictEqual(depois, antes);
      assert.ok(P.mercado().clubes.some((x) => x.id === br.id && x.divisao === br.divisao), "clube aberto no Mercado");
      const vit = await P.vitrineDoMercado();
      assert.ok(!vit.clubes.some((x) => x.id === br.id), "clube aberto continua na vitrine");
    });

    await check("Brasil só com a Série A e sem Copa do Brasil: sem copa; Mercado só da Série A; contagem = população", async () => {
      const P = ambiente();
      const cfg = { ligas: ["brasileirao"], copas: { copa_brasil: false } };
      const r = await P.escolherCompeticao("brasileirao");
      const clube = r.clubes[0];
      const pv = await P.previaDoClube(clube.id);
      assert.ok(pv.ok && pv.objetivo, JSON.stringify(pv));
      const ct = await P.contagemDoMercado(cfg, clube.id, "brasileirao");
      assert.ok(ct.ok, JSON.stringify(ct));
      const c = await P.criarCarreira(clube.id, cfg);
      assert.ok(c.ok, `criar: ${c.motivo}`);
      const C = estado.carreiraAtual();
      assert.strictEqual(C.cup, null);
      assert.ok(!C.calendar.weeks.some((w) => w.c), "semana de copa no calendário");
      assert.strictEqual(C.boardGoal.label, pv.objetivo);
      const pop = await populacao(P);
      assert.ok(pop.info.clubes.length === 20 && pop.info.clubes.every((x) => x.divisao === "brasileirao"), JSON.stringify(pop.info.clubes.map((x) => x.divisao)));
      assert.strictEqual(pop.vit ? pop.vit.clubes.length : 0, 0);
      assert.strictEqual(pop.total, ct.atletas, `contagem ${ct.atletas} x população ${pop.total}`);
      const serieB = Object.keys(C.leagueSquads).find((id) => (estado.todosTimes().find((t) => String(t.id) === id) || {}).competitionId === "serie_b");
      const alvo = C.leagueSquads[serieB][0];
      assert.strictEqual((await P.fazerProposta(serieB, alvo.id, alvo.value, 1)).motivo, "fora-do-mercado");
    });

    await check("Copa continental desligada: o técnico fica fora e a vaga passa ao próximo; ligada, ele disputa", async () => {
      const P = ambiente();
      const r = await P.escolherCompeticao("arg_liga_profesional");
      const cfg = { ligas: ["arg_liga_profesional", "arg_primera_nacional"], copas: { LIB: false } };
      const c = await P.criarCarreira(r.clubes[0].id, cfg);
      assert.ok(c.ok, c.motivo);
      const C = estado.carreiraAtual();
      const eu = String(C.clubId);
      // O técnico campeão argentino da temporada anterior (vaga direta na Libertadores).
      const AR = C.mundoLeve.paises.AR;
      const l1 = AR.ligas.arg_liga_profesional.clubes;
      AR.classificacao = { ano: C.seasonYear - 1, campeoes: [Number(eu)], ordem: [Number(eu), ...l1.filter((x) => String(x) !== eu)] };
      C.copas = C.copas || {};
      C.copas.conmebol = { titulares: [null, null] };
      const ids = (ed) => JSON.stringify(ed.participantes).match(/\d+/g);
      const fora = Copas.montarEdicaoDoSave(C, indice, C.seasonYear);
      assert.ok(!ids(fora).includes(eu), "técnico na edição com a Libertadores desligada");
      assert.ok(ids(fora).includes(String(l1.find((x) => String(x) !== eu))), "a vaga não passou ao próximo");
      C.mundoConfig.copas.LIB = true;
      const dentro = Copas.montarEdicaoDoSave(C, indice, C.seasonYear);
      assert.ok(dentro.participantes.LIB.grupos.map(String).includes(eu), "técnico fora dos grupos com a Libertadores ligada");
    });

    await check("Champions desligada com o técnico titular: a vaga de titular vai ao próximo mais forte; a edição segue completa", async () => {
      const P = ambiente();
      const r = await P.escolherCompeticao("premier_league");
      const c = await P.criarCarreira(r.clubes[0].id, { ligas: ["premier_league", "efl_championship"], copas: { UCL: false } });
      assert.ok(c.ok, c.motivo);
      const C = estado.carreiraAtual();
      const eu = String(C.clubId);
      const ING = C.mundoLeve.paises["GB-ENG"];
      const l1 = ING.ligas.premier_league.clubes;
      ING.classificacao = { ano: C.seasonYear - 1, campeoes: [Number(eu)], ordem: [Number(eu), ...l1.filter((x) => String(x) !== eu)] };
      C.copas = C.copas || {};
      C.copas.uefa = { titulares: [Number(eu), null], eps: [], historico: [] };
      const CU = await imp("copasuefa.js");
      const ids = (ed) => JSON.stringify(ed.participantes).match(/\d+/g);
      const fora = CU.montarEdicaoUefa(C, indice, C.seasonYear);
      assert.ok(!ids(fora).includes(eu), "técnico na edição com a Champions desligada");
      C.mundoConfig.copas.UCL = true;
      const dentro = CU.montarEdicaoUefa(C, indice, C.seasonYear);
      assert.ok(dentro.participantes.UCL.liga.map(String).includes(eu));
      for (const k of ["UCL", "UEL", "UECL"]) for (const f of Object.keys(dentro.participantes[k])) assert.strictEqual(fora.participantes[k][f].length, dentro.participantes[k][f].length, `${k}:${f}`);
    });

    await check("Save anterior (sem configuração): Mercado como antes e sem vitrine; configuração inválida não cria", async () => {
      const P = ambiente();
      const r = await P.escolherCompeticao("arg_liga_profesional");
      assert.strictEqual((await P.criarCarreira(r.clubes[0].id, { ligas: ["la_liga"] })).motivo, "config-invalida", "clube fora das ligas");
      assert.strictEqual((await P.criarCarreira(r.clubes[0].id, { ligas: ["arg_liga_profesional", "xx"] })).motivo, "config-invalida", "liga desconhecida");
      assert.strictEqual(estado.carreiraAtual(), null);
      const c = await P.criarCarreira(r.clubes[0].id);
      assert.ok(c.ok);
      const C = estado.carreiraAtual();
      assert.strictEqual(C.mundoConfig, undefined);
      assert.strictEqual(await P.vitrineDoMercado(), null);
      assert.ok(P.mercado().clubes.length >= 60, "Mercado do save anterior");
    });
  } finally {
    console.log(`\n${n - failed}/${n} ok`);
    if (failed) process.exitCode = 1;
  }
})();
