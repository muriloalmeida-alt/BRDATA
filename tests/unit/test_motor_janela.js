// JANELA-001 (06/12/2026): negociar contratações fora da janela; o acordo
// se efetiva na abertura (public/js/motor/acordos.js). Regras J1–J11 em
// docs/HANDOFF_CLAUDE.md. Sem navegador, pela ponte da v2.
//   1) J2: fora da janela a proposta é aceita e marcada; a leitura do mercado
//      diz quando chega e quantas vagas restam.
//   2) J3/J6/J7: o acordo não paga nem move ninguém, conta para o caixa e a
//      folha prometidos e não se retira nem se aumenta.
//   3) J5: proposta enviada dentro da janela não vira acordo.
//   4) J7: no máximo 3 negociações fora da janela (compra e empréstimo).
//   5) J4: na semana da janela o acordo se efetiva (pagamento, elenco,
//      salário, notificação e notícia), pela semana sem jogo.
//   6) J8: jogador que saiu do clube ou com contrato vencido: o acordo cai.
//   7) J1: empréstimo fora da janela vira acordo e chega emprestado.
//   8) J11: save antigo (sem os campos) segue igual.
// Uso: node tests/unit/test_motor_janela.js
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
  const A = await imp("acordos.js");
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
  // Semana com a janela fechada e a primeira semana de janela depois dela.
  const fechar = (C) => { C.calendar.idx = C.calendar.weeks.findIndex((w, k) => !aberta(C, k)); return C.calendar.idx; };
  const abrir = (C) => { const i = C.calendar.weeks.findIndex((w, k) => k > C.calendar.idx && aberta(C, k)); C.calendar.idx = i; return i; };
  // Alvos baratos de clubes da CPU (overall baixo), um por clube.
  const alvos = (C, n) => Object.entries(C.leagueSquads).filter(([id]) => id !== String(C.clubId)).slice(0, n)
    .map(([id, sq]) => ({ clubId: id, p: sq.slice().sort((a, b) => a.overall - b.overall)[0] }));
  const propor = (P, a, op) => P.fazerProposta(a.clubId, a.p.id, a.p.value, 1, null, op);

  await check("J2: fora da janela a proposta entra marcada; o mercado diz quando chega e quantas vagas restam", async () => {
    const C = await nova(); const P = v2.criarPonte();
    fechar(C);
    const m0 = P.mercado();
    assert.strictEqual(m0.janela.aberta, false);
    assert.match(m0.janela.chegaEm, /^em \S+$/);
    assert.strictEqual(m0.janela.vagasAcordo, 3);
    const [a] = alvos(C, 1);
    const r = await propor(P, a, "jn-1");
    assert.ok(r.ok, JSON.stringify(r));
    assert.strictEqual(r.foraDaJanela, true); assert.strictEqual(r.chegaEm, m0.janela.chegaEm);
    assert.strictEqual(C.pendingOffersOut.find((o) => o.id === r.id).foraDaJanela, true);
    assert.strictEqual(P.mercado().janela.vagasAcordo, 2);
  });

  await check("J3/J6/J7: o acordo não paga nem move ninguém, conta no prometido e não se retira nem se aumenta", async () => {
    const C = await nova(); const P = v2.criarPonte();
    fechar(C);
    const [a] = alvos(C, 1);
    const r = await propor(P, a, "jn-2");
    const o = C.pendingOffersOut.find((x) => x.id === r.id);
    const caixa = C.finances.cash, elenco = C.squad.length;
    const antes = semana.estadoFinanceiroDoTecnico(C);
    assert.ok(A.deveAcordar(o));
    A.acordar(o, { salario: a.p.wage, papel: "rotacao", anos: 3 });
    assert.strictEqual(o.status, "acordada");
    assert.match(o.chegaEm, /^em /);
    assert.strictEqual(C.finances.cash, caixa);
    assert.strictEqual(C.squad.length, elenco);
    assert.ok(C.leagueSquads[a.clubId].some((x) => x.id === a.p.id), "segue no clube dele");
    const depois = semana.estadoFinanceiroDoTecnico(C);
    assert.strictEqual(depois.entradasPrometidas, antes.entradasPrometidas, "já contava como proposta aberta");
    assert.strictEqual(depois.folhaPrometida, antes.folhaPrometida, "o salário já contava e segue contando");
    assert.ok(depois.folhaPrometida >= a.p.wage);
    assert.strictEqual(A.folhaDosAcordos(C), a.p.wage);
    assert.strictEqual((await P.retirarProposta(o.id)).motivo, "acordo");
    assert.strictEqual((await P.aumentarProposta(o.id, o.offerValue * 2)).motivo, "acordo");
    assert.ok((C.notifications || []).some((x) => /Acordo fechado/.test(x.text || x.texto || "")), "notificação");
    // Vê o acordo na leitura de proposta: a mesma pessoa não ganha 2ª proposta.
    assert.strictEqual((await propor(P, a, "jn-2b")).motivo, "ja-proposta");
  });

  await check("J5: proposta enviada dentro da janela não vira acordo, mesmo respondida com a janela fechada", async () => {
    const C = await nova(); const P = v2.criarPonte();
    fechar(C); abrir(C);
    const [a] = alvos(C, 1);
    const r = await propor(P, a, "jn-3");
    assert.ok(r.ok && !r.foraDaJanela, JSON.stringify(r));
    const o = C.pendingOffersOut.find((x) => x.id === r.id);
    C.calendar.idx = C.calendar.weeks.findIndex((w, k) => k > C.calendar.idx && !aberta(C, k));
    assert.strictEqual(A.deveAcordar(o), false);
  });

  await check("J7: no máximo 3 negociações fora da janela (acordos e propostas), compra ou empréstimo", async () => {
    const C = await nova(); const P = v2.criarPonte();
    fechar(C);
    const lista = alvos(C, 5);
    for (let i = 0; i < 3; i++) assert.ok((await propor(P, lista[i], `jn-4-${i}`)).ok);
    const r4 = await propor(P, lista[3], "jn-4-3");
    assert.strictEqual(r4.motivo, "limite-acordos"); assert.match(r4.mensagem, /3 negociações/);
    const rl = await P.pegarEmprestado(lista[4].clubId, lista[4].p.id, "temporada", 100, "nenhuma", 0, "jn-4-l");
    assert.strictEqual(rl.motivo, "limite-acordos");
    assert.strictEqual(P.mercado().janela.vagasAcordo, 0);
  });

  await check("J4: na semana da janela o acordo se efetiva antes do mercado da CPU (pagamento, elenco, salário, aviso e notícia)", async () => {
    const C = await nova(); const P = v2.criarPonte();
    fechar(C);
    const [a] = alvos(C, 1);
    const r = await propor(P, a, "jn-5");
    const o = C.pendingOffersOut.find((x) => x.id === r.id);
    const novoSalario = a.p.wage + 1000;
    A.acordar(o, { salario: novoSalario, papel: "titular", anos: 2 });
    // Uma semana de janela sem jogo: a semana sem jogo chama a efetivação
    // (a semana com jogo chama a mesma no fechamento da rodada).
    // (no save do mundo a janela do meio do ano só tem semanas com jogo: a
    // primeira semana sem jogo depois do acordo passa a ser de janela.)
    const k = C.calendar.weeks.findIndex((w, i) => i > C.calendar.idx && !w.r);
    C.calendar.weeks[k].j = 1;
    assert.ok(aberta(C, k));
    C.calendar.idx = k;
    const caixa = C.finances.cash;
    semana.runCalendarOffWeek();
    const p = C.squad.find((x) => x.id === a.p.id);
    assert.ok(p, "chegou ao elenco");
    assert.strictEqual(p.wage, novoSalario);
    assert.strictEqual(p.contractUntil, C.seasonYear + 1);
    assert.ok(C.finances.cash <= caixa - o.offerValue + 1, `pagou ${caixa - C.finances.cash} de ${o.offerValue}`);
    assert.ok(!C.leagueSquads[a.clubId].some((x) => x.id === a.p.id));
    assert.ok(!(C.pendingOffersOut || []).some((x) => x.id === o.id));
    assert.ok((C.newsFeed || []).some((x) => x.type === "mercado" && /acordo fechado fora da janela/.test(x.texto)));
  });

  await check("J8: o acordo cai se o jogador saiu do clube ou se o contrato dele venceu; o caixa não muda", async () => {
    const C = await nova(); const P = v2.criarPonte();
    fechar(C);
    const [a, b] = alvos(C, 2);
    for (const [x, op] of [[a, "jn-6a"], [b, "jn-6b"]]) {
      const r = await propor(P, x, op);
      A.acordar(C.pendingOffersOut.find((o) => o.id === r.id), { salario: x.p.wage });
    }
    C.leagueSquads[a.clubId] = C.leagueSquads[a.clubId].filter((x) => x.id !== a.p.id);
    b.p.contractUntil = C.seasonYear - 1;
    abrir(C);
    const caixa = C.finances.cash;
    assert.strictEqual(A.efetivarAcordos(C.currentRound), 0);
    assert.strictEqual(C.finances.cash, caixa);
    assert.strictEqual(A.acordos(C).length, 0);
    const avisos = (C.notifications || []).map((x) => x.text || x.texto || "").filter((t) => /acordo por .* caiu/.test(t));
    assert.strictEqual(avisos.length, 2, JSON.stringify(avisos));
  });

  await check("J1: empréstimo fora da janela vira acordo e na abertura chega emprestado", async () => {
    const C = await nova(); const P = v2.criarPonte();
    fechar(C);
    let r = null, alvo = null;
    for (const x of alvos(C, 19)) {
      const q = await P.pegarEmprestado(x.clubId, x.p.id, "temporada", 100, "nenhuma", 0, `jn-7-${x.p.id}`);
      if (q.ok) { r = q; alvo = x; break; }
    }
    assert.ok(r, "algum clube emprestou");
    assert.strictEqual(r.acordo, true); assert.match(r.chegaEm, /^em /);
    const o = A.acordos(C)[0];
    assert.strictEqual(o.tipo, "emprestimo");
    assert.ok(!C.squad.some((x) => x.id === alvo.p.id));
    abrir(C);
    A.efetivarAcordos(C.currentRound);
    const p = C.squad.find((x) => x.id === alvo.p.id);
    assert.ok(p && p.origin === "loan" && p.loanFromClubId === alvo.clubId, JSON.stringify(p && { origin: p.origin }));
  });

  await check("J11: save antigo sem os campos: sem acordos, nada a efetivar e 3 vagas", async () => {
    const C = await nova();
    delete C.pendingOffersOut;
    assert.deepStrictEqual(A.acordos(C), []);
    assert.strictEqual(A.vagasDeAcordo(C), 3);
    assert.strictEqual(A.folhaDosAcordos(C), 0);
    abrir(C);
    assert.strictEqual(A.efetivarAcordos(C.currentRound), 0);
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
