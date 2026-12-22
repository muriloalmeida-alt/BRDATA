// PARCEIROS-001 e EMPRESTIMO-003 (06/12/2026): clubes parceiros e
// empréstimo a 0% (public/js/motor/parceiros.js). Regras P1–P6 e E1–E5 em
// docs/HANDOFF_CLAUDE.md. Sem navegador, pela ponte da v2.
// Uso: node tests/unit/test_motor_parceiros.js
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
  const PA = await imp("parceiros.js");
  const mercado = await imp("mercado.js");
  const indice = JSON.parse(fs.readFileSync(path.join(ROOT, "server/frozen-catalog/mundo/mundo.json"), "utf8"));
  const elencosDaLiga = async (liga) => JSON.parse(fs.readFileSync(path.join(ROOT, `server/frozen-catalog/snapshot-${liga}.json`), "utf8")).playersByTeamId;
  const nova = async () => {
    estado.definirCarreira(null);
    semana.definirAmbiente({ ...v2.ambienteSemPagina(), buscarJogadores: async () => [], armazem: { pedir: async () => ({ ok: true }) } });
    const liga = "premier_league";
    const C = await CMu.criarCarreiraNoMundo({ indice, liga, clubId: indice.clubes.find((c) => c.liga === liga && /^Arsenal/.test(c.nome)).id, elencosDaLiga });
    C.finances.cash = 900_000_000;
    C.finances.wageCap = 1e12;
    // Janela aberta (empréstimo chega na hora).
    const aberta = (k) => { const s = C.calendar.idx; C.calendar.idx = k; const o = semana.transferWindowStatus(C.currentRound).open; C.calendar.idx = s; return o; };
    C.calendar.idx = C.calendar.weeks.findIndex((w, k) => aberta(k));
    return C;
  };
  const mesmaDivisao = (C) => C.divisionTeams[C.competitionId].map((t) => String(t.id)).filter((id) => id !== String(C.clubId) && C.leagueSquads[id]);
  const abaixo = (C) => Object.keys(C.leagueSquads).filter((id) => PA.divisaoDe(C, id) > PA.divisaoDe(C, C.clubId));
  const reservaDe = (C, id) => { const sq = C.leagueSquads[id]; return sq.filter((p) => mercado.papelNoElenco(p, sq) === "reserva").sort((a, b) => a.overall - b.overall)[0]; };
  const grupo = (C, ids, dono = "Horizonte Sports Holding") => { C.saf = C.saf || {}; for (const id of ids) C.saf[String(id)] = { dono, desde: C.seasonYear, parcela: 1, total: 10, pagas: 1, retidas: 0 }; };

  await check("P1b: parceria só com divisão abaixo; o clube aceita pela reputação; até 2; o save guarda (P6)", async () => {
    const C = await nova(); const P = v2.criarPonte();
    const [b1, b2, b3] = abaixo(C);
    assert.ok(b3, "há clubes da 2ª divisão no save");
    assert.strictEqual((await P.firmarParceria(mesmaDivisao(C)[0])).motivo, "divisao");
    C.reputation = 20;
    const r0 = await P.firmarParceria(b1);
    assert.ok(!r0.ok && r0.motivo === "recusa" && /reputação 50/.test(r0.mensagem), JSON.stringify(r0));
    C.reputation = 60;
    const r1 = await P.firmarParceria(b1);
    assert.ok(r1.ok && r1.ate === C.seasonYear + 1, JSON.stringify(r1));
    assert.ok((await P.firmarParceria(b2)).ok);
    assert.strictEqual((await P.firmarParceria(b3)).motivo, "limite");
    assert.strictEqual((await P.firmarParceria(b1)).motivo, "ja-parceiro");
    assert.deepStrictEqual(C.parceiros.avulsas.map((a) => a.clubId), [b1, b2]);
    const l = P.parceiros();
    assert.ok(l.ok && l.vagas === 0 && l.lista.length === 2 && l.lista.every((x) => x.tipo === "avulsa"));
    assert.ok(PA.ehParceiro(b1, C) && !PA.ehParceiro(b3, C));
  });

  await check("P1a: mesmo dono de SAF = parceiros automáticos (seu clube e CPU × CPU); dono diferente recusa a avulsa", async () => {
    const C = await nova(); const P = v2.criarPonte();
    const [a, b] = mesmaDivisao(C);
    grupo(C, [C.clubId, a]);
    grupo(C, [b], "Meridiano Capital");
    assert.ok(PA.ehParceiro(a, C) && !PA.ehParceiro(b, C));
    const [x, y] = abaixo(C);
    grupo(C, [x, y], "Meridiano Capital");
    assert.ok(PA.saoParceiros(x, y, C) && PA.saoParceiros(b, x, C) && !PA.saoParceiros(a, x, C));
    assert.deepStrictEqual(P.parceiros().lista.map((l) => [l.clubId, l.tipo]), [[a, "grupo"]]);
    C.reputation = 90;
    const r = await P.firmarParceria(x);
    assert.ok(!r.ok && /grupo de Meridiano Capital/.test(r.mensagem), JSON.stringify(r));
  });

  await check("E1–E3: a 0% com parceiro — aceito, sem salário e sem taxa; o caixa não muda", async () => {
    const C = await nova(); const P = v2.criarPonte();
    const [a] = mesmaDivisao(C);
    grupo(C, [C.clubId, a]);
    const p = reservaDe(C, a);
    const caixa = C.finances.cash;
    const r = await P.pegarEmprestado(a, p.id, "temporada", 0, "nenhuma", 0, "z-1");
    assert.ok(r.ok && r.salario === 0, JSON.stringify(r));
    const q = C.squad.find((x) => x.id === p.id);
    assert.ok(q && q.origin === "loan" && q.wage === 0 && q.loanWagePct === 0 && q.loanOriginalWage > 0);
    assert.strictEqual(C.finances.cash, caixa, "sem taxa");
    assert.strictEqual(PA.emprestadosAZero(C), 1);
  });

  await check("E2: a 0% fora de parceria — mais de 21 anos (23 na economia v7) ou titular lá recusa; jovem reserva lá e titular aqui é aceito (ou pede %)", async () => {
    const C = await nova(); const P = v2.criarPonte();
    const [a] = mesmaDivisao(C);
    const sq = C.leagueSquads[a];
    const velho = reservaDe(C, a); velho.age = 27;
    const r1 = await P.pegarEmprestado(a, velho.id, "temporada", 0, "nenhuma", 0, "z-2");
    assert.ok(!r1.ok && r1.motivo === "recusa" && /2[13] anos/.test(r1.mensagem), JSON.stringify(r1));
    // Jovem reserva lá; o seu elenco fraco no grupo dele (ele seria titular).
    const jovem = reservaDe(C, a); jovem.age = 19;
    C.squad.filter((x) => x.group === jovem.group).forEach((x) => { x.overall = 30; });
    const av = PA.avaliarEmprestimoZero(C, a, jovem, "temporada");
    assert.ok(["aceita", "contra"].includes(av.decisao), JSON.stringify(av));
    if (av.decisao === "contra") assert.ok([20, 30, 40, 50].includes(av.pctPedido));
    const r2 = await P.pegarEmprestado(a, jovem.id, "temporada", 0, "nenhuma", 0, "z-3");
    assert.ok(r2.ok || r2.motivo === "contra", JSON.stringify(r2));
    // Titular lá: recusa.
    const tit = sq.filter((x) => mercado.papelNoElenco(x, sq) === "titular")[0]; tit.age = 19;
    assert.strictEqual(PA.avaliarEmprestimoZero(C, a, tit, "temporada").decisao, "recusa");
  });

  await check("E5: no máximo 3 emprestados a 0% no seu elenco; o 4º é recusado com aviso", async () => {
    const C = await nova(); const P = v2.criarPonte();
    const [a] = mesmaDivisao(C);
    grupo(C, [C.clubId, a]);
    const sq = C.leagueSquads[a];
    const res = sq.filter((p) => mercado.papelNoElenco(p, sq) === "reserva").slice(0, 4);
    assert.strictEqual(res.length, 4);
    for (let i = 0; i < 3; i++) assert.ok((await P.pegarEmprestado(a, res[i].id, "temporada", 0, "nenhuma", 0, `z-l${i}`)).ok);
    const r = await P.pegarEmprestado(a, res[3].id, "temporada", 0, "nenhuma", 0, "z-l3");
    assert.ok(!r.ok && r.motivo === "limite-zero" && /3 jogadores emprestados a 0%/.test(r.mensagem), JSON.stringify(r));
    assert.ok((await P.pegarEmprestado(a, res[3].id, "temporada", 50, "nenhuma", 0, "z-l4")).ok, "com porcentagem, segue normal");
  });

  await check("P2: prioridade — o parceiro não recebe concorrente da CPU nem vende o jogador; à vista pelo valor de mercado, aceita", async () => {
    const C = await nova(); const P = v2.criarPonte();
    const [a, b] = mesmaDivisao(C);
    grupo(C, [C.clubId, a]);
    const pa = C.leagueSquads[a][0], pb = C.leagueSquads[b][0];
    const ra = await P.fazerProposta(a, pa.id, pa.value, 1, null, "pp-1");
    const rb = await P.fazerProposta(b, pb.id, pb.value, 1, null, "pp-2");
    assert.ok(ra.ok && rb.ok, JSON.stringify({ ra, rb }));
    const oa = C.pendingOffersOut.find((o) => o.id === ra.id), ob = C.pendingOffersOut.find((o) => o.id === rb.id);
    assert.ok(PA.protegidoPeloParceiro(pa, a, C) && !PA.protegidoPeloParceiro(pb, b, C));
    const rnd = Math.random; Math.random = () => 0;
    try { for (let i = 0; i < 5; i++) { semana.maybeSpawnRivalOffer(oa); } } finally { Math.random = rnd; }
    assert.ok(!oa.rivalOffer, "parceiro: sem proposta concorrente");
    assert.ok(PA.parceiroAceitaAVista(oa, C) && !PA.parceiroAceitaAVista(ob, C));
    oa.roundsLeft = 1;
    semana.ganchos.resolverProposta(oa, C.currentRound);
    assert.ok(oa.clubeAceitou === true && oa.status !== "countered" && oa.recusadoPor !== "clube", JSON.stringify({ st: oa.status, m: oa.motivo }));
  });

  await check("P3: a parceria dura 2 temporadas; renova na última; encerrar vale na virada", async () => {
    const C = await nova(); const P = v2.criarPonte();
    C.reputation = 90;
    const [b1, b2] = abaixo(C);
    await P.firmarParceria(b1); await P.firmarParceria(b2);
    assert.strictEqual((await P.renovarParceria(b1)).motivo, "cedo");
    assert.ok((await P.encerrarParceria(b2, true)).ok);
    C.seasonYear += 1;
    assert.deepStrictEqual(PA.viradaDasParcerias(C), [b2], "encerrada sai na virada");
    assert.ok(P.parceiros().lista[0].renova, "última temporada: pode renovar");
    const rr = await P.renovarParceria(b1);
    assert.ok(rr.ok && rr.ate === C.seasonYear + 2);
    C.seasonYear += 3;
    assert.deepStrictEqual(PA.viradaDasParcerias(C), [b1], "vencida sai na virada");
    assert.ok(C.notifications.some((x) => /terminou/.test(x.text)));
  });

  await check("E4/P5: na CPU, o grupo SAF empresta jovem reserva a 0% para o parceiro (titular lá); volta na virada", async () => {
    const C = await nova();
    const [a, b] = mesmaDivisao(C);
    grupo(C, [a, b]);
    const sa = C.leagueSquads[a], sb = C.leagueSquads[b];
    const j = reservaDe(C, a); j.age = 19; j.status = "ok";
    sb.filter((x) => x.group === j.group).forEach((x) => { x.overall = 20; });
    const feitos = PA.emprestimosDoGrupo(C.currentRound, () => 0);
    const f = feitos.find((x) => x.id === j.id);
    assert.ok(f && f.de === a && f.para === b, JSON.stringify(feitos));
    assert.ok(sb.includes(j) && !sa.includes(j) && j.onLoanFromClubId === a);
    assert.ok(!semana.allMarketPlayers().some((x) => x.p === j), "emprestado não está no mercado");
    assert.strictEqual(PA.emprestimosDoGrupo(C.currentRound, () => 0).filter((x) => x.de === a && x.para === b).length, 0, "um por par na temporada");
    assert.ok(PA.devolverEmprestimosDoGrupo(C) >= 1);
    assert.ok(sa.includes(j) && !sb.includes(j) && j.onLoanFromClubId == null && !j.emprestimoGrupo);
  });

  await check("P6/E5: save antigo (sem parceiros, sem SAF) segue igual: ninguém é parceiro e nada muda", async () => {
    const C = await nova(); const P = v2.criarPonte();
    delete C.parceiros; delete C.saf;
    const l = P.parceiros();
    assert.ok(l.ok && !l.lista.length && l.vagas === 2 && l.zero.usados === 0);
    assert.strictEqual(PA.ehParceiro(mesmaDivisao(C)[0], C), false);
    assert.deepStrictEqual([PA.emprestimosDoGrupo(1), PA.devolverEmprestimosDoGrupo(C), PA.viradaDasParcerias(C)], [[], 0, []]);
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
