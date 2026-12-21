// INICIO-NOTICIAS-001 (R1, R3 — 17/12/2026): o diário do clube e o avanço
// dia a dia (motor/diario.js + motor/jogo.js avancarRelogio). Sem navegador.
//   1) 30 dias sem delegação (folgas, semana de jogo e partida): toda data
//      tem notícia própria do clube e decisão válida, sem lacuna; nenhuma
//      data fecha sem resposta do técnico; o avanço para em cada dia novo.
//   2) Idempotência: garantir duas vezes, trocar de período, responder
//      duas vezes (toque duplo): sem notícia duplicada nem efeito repetido.
//   3) Delegação: a comissão responde as rotinas e o diário registra quem
//      decidiu; a decisão real (proposta recebida hoje) continua parando.
//   4) "Até uma data": o destino fica no save, sobrevive a 2 pausas e,
//      na chegada, o motor diz "data-chegou" (sem perder o destino).
//   5) Efeitos: cada opção muda o estado prometido (tática, treino,
//      recuperação individual, tarefa da comissão → relatório no dia
//      seguinte) e só uma vez.
//   6) Save antigo: o diário começa na data atual, sem história inventada.
// DIARIO-RITMO-004 (19/12/2026): 3 ou 4 dias de decisão por semana
// (escalação, formação, moral, contratos + propostas reais); os outros
// dias nascem livres (fechados) e "Um dia" passa direto por eles.
// Uso: node tests/unit/test_motor_diario.js
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const vm = require("vm");
const { pathToFileURL } = require("url");
const ROOT = path.resolve(__dirname, "../..");
globalThis.window = globalThis;
Date.now = () => 1794000000000;

let n = 0, failed = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${String(e.stack || e.message).split("\n").slice(0, 8).join("\n   ")}`); }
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
  const dia = await imp("dia.js");
  const diario = await imp("diario.js");
  const jogo = await imp("jogo.js");
  const CMu = await imp("carreiramundo.js");
  const ponteMod = await imp("ponte.js");
  const indice = JSON.parse(fs.readFileSync(path.join(ROOT, "server/frozen-catalog/mundo/mundo.json"), "utf8"));
  const elencosDaLiga = async (liga) => JSON.parse(fs.readFileSync(path.join(ROOT, `server/frozen-catalog/snapshot-${liga}.json`), "utf8")).playersByTeamId;
  const nova = async (seed = 7) => {
    semear(seed);
    estado.definirCarreira(null);
    semana.definirAmbiente({ ...v2.ambienteSemPagina(), buscarJogadores: async () => [], armazem: { pedir: async () => ({ ok: true }) } });
    const liga = "premier_league";
    const C = await CMu.criarCarreiraNoMundo({ indice, liga, clubId: indice.clubes.find((c) => c.liga === liga && /^Arsenal/.test(c.nome)).id, elencosDaLiga });
    C.finances.cash = 900_000_000;
    const P = v2.criarPonte(); ponteMod.ponte.pronta = true;
    return { C, P };
  };
  // Joga a partida da semana (pular para o fim) e fecha o pós-jogo.
  const jogar = async (C, P) => {
    const ini = P.iniciar({ diario: true });
    if (!ini.ok && ini.motivo === "escalacao") { await P.escalarAutomaticamente?.(); }
    jogo.skipLiveMatch();
    for (let k = 0; k < 50 && estado.partidaAtual(); k++) await new Promise((ok) => setImmediate(ok));
    estado.definirColetivaPendente(null);
    P.encerrarPosJogo();
  };
  // Avança com um modo até cobrir `dias` datas; responde como o técnico.
  // resolver(r): o que fazer em cada parada. Devolve o log das paradas.
  const rodar = async (C, P, modo, dias, { responder = true } = {}) => {
    const log = [];
    for (let k = 0; k < 400; k++) {
      const datas = new Set(((C.diario && C.diario.dias) || []).map((e) => e.data));
      if (datas.size >= dias) break;
      const hoje = dia.relogio(C).data;
      const e = diario.entradaDe(C, hoje);
      if (responder && e && !diario.fechado(C, hoje) && e.decisao.opcoes.length) {
        const op = e.decisao.opcoes[k % e.decisao.opcoes.length];
        const r1 = await P.responderDia(op.id);
        assert.ok(r1.ok, JSON.stringify(r1));
      } else if (e && !diario.fechado(C, hoje) && e.decisao.chave) {
        // Decisão real do dia: o técnico responde no módulo dela (aqui: some).
        C.pendingOffer = null; C.clubProposals = []; C.pendingListings = []; C.loanOffersIn = []; C.pendingOffersOut = [];
      }
      const r = await P.avancarAte(modo);
      const p = r.pausa || {};
      log.push(r.ok ? p.tipo || "-" : r.motivo);
      if (!r.ok && r.motivo === "partida") { await jogar(C, P); continue; }
      if (!r.ok && r.motivo === "amistoso") { (C.calendar.friendlies || []).forEach((f) => { if (f.wi === C.calendar.idx) f.played = true; }); continue; }
      if (!r.ok) throw new Error(`parou: ${JSON.stringify(r)}`);
      if (p.tipo === "partida") await jogar(C, P);
      if (p.tipo === "decisao" || p.tipo === "prazo") { C.pendingOffer = null; C.clubProposals = []; C.pendingListings = []; C.loanOffersIn = []; C.pendingOffersOut = []; }
      if (p.tipo === "amistoso") (C.calendar.friendlies || []).forEach((f) => { if (f.wi === C.calendar.idx) f.played = true; });
    }
    return log;
  };

  await check("4 semanas sem delegação: 3 ou 4 dias de decisão por semana, dias livres pulados, sem lacuna", async () => {
    const { C, P } = await nova(11);
    // Começa duas semanas antes da 1ª rodada: pré-temporada, folgas e jogo.
    C.calendar.idx = Math.max(0, C.calendar.weeks.findIndex((w) => w.r) - 2); delete C.relogioDia;
    const log = await rodar(C, P, "dia", 28);
    const d = C.diario;
    const datas = d.dias.map((e) => e.data).sort();
    assert.ok(datas.length >= 28, `${datas.length} dias; ${log.slice(-12).join(",")}`);
    for (let i = 1; i < datas.length; i++) assert.strictEqual(dia.diasEntre(datas[i - 1], datas[i]), 1, `lacuna entre ${datas[i - 1]} e ${datas[i]}`);
    assert.strictEqual(datas[0], d.desde);
    const hoje = dia.relogio(C).data;
    const temas = new Set();
    const porSemana = {};
    let jogos = 0;
    for (const e of d.dias) {
      assert.ok(e.noticia && e.noticia.titulo, `sem notícia em ${e.data}`);
      assert.strictEqual(e.clube, String(C.clubId));
      assert.ok(e.semana, `sem semana em ${e.data}`);
      if (e.jogo) { jogos++; assert.ok(e.livre, `dia de jogo ${e.data} com decisão do diário`); }
      if (e.livre) { assert.ok(diario.fechado(C, e.data) && e.decisao.resposta.por === "auto"); continue; }
      porSemana[e.semana] = (porSemana[e.semana] || 0) + (e.decisao.origem === "boletim" ? 1 : 0);
      temas.add(e.decisao.tema);
      assert.ok(diario.TEMAS_DE_ROTINA.includes(e.decisao.tema) || e.decisao.tema === "evento" || e.decisao.tema === "treino", e.decisao.tema);
      if (e.data < hoje) {
        assert.ok(e.decisao.resposta || e.decisao.outra, `dia ${e.data} fechou sem resposta`);
        if (e.decisao.resposta) assert.strictEqual(e.decisao.resposta.por, "tecnico");
        if (e.decisao.resposta) assert.strictEqual(e.decisao.pergunta, "", `dia ${e.data} não foi enxugado`);
      }
    }
    assert.ok(jogos >= 1, "nenhum dia de jogo");
    assert.ok(temas.size >= 2, `temas: ${[...temas]}`);
    // Semanas completas: no máximo 4 rotinas, e ao menos 1 (a segunda).
    const completas = Object.keys(porSemana).filter((k) => d.dias.filter((e) => e.semana === k).length === 7);
    assert.ok(completas.length >= 2, JSON.stringify(porSemana));
    for (const k of completas) assert.ok(porSemana[k] >= 1 && porSemana[k] <= diario.COTA_SEMANAL.max, `${k}: ${porSemana[k]}`);
    // DIARIO-TREINO-005: no máximo uma decisão de treino por semana; nas
    // semanas completas com treino (não férias), exatamente uma.
    const treinos = (k) => d.dias.filter((e) => e.semana === k && e.decisao && e.decisao.tema === "treino").length;
    for (const k of Object.keys(porSemana)) assert.ok(treinos(k) <= 1, `${k}: ${treinos(k)} decisões de treino`);
    assert.ok(completas.some((k) => treinos(k) === 1), "nenhuma semana com a decisão de treino");
    // "Um dia" nunca para num dia livre (exceto jogo/amistoso/pausa).
    const paradasDiario = log.filter((x) => x === "diario").length;
    const decididos = d.dias.filter((e) => !e.livre && e.decisao.origem === "boletim").length;
    assert.ok(paradasDiario <= decididos + 2 && paradasDiario >= decididos - 2, `${paradasDiario} paradas × ${decididos} decisões`);
    const livres = d.dias.filter((e) => e.livre && !e.jogo).length;
    assert.ok(livres >= 8, `${livres} dias livres`);
    // Um boletim por data, no máximo, no feed; dia livre não vai ao feed.
    const porData = {};
    for (const nw of C.newsFeed) if (nw.diario) porData[nw.dt] = (porData[nw.dt] || 0) + 1;
    assert.ok(Object.values(porData).every((x) => x === 1), JSON.stringify(porData));
    assert.ok(!C.newsFeed.some((nw) => nw.diario && /Dia sem decisões/.test(nw.texto)));
    console.log(`   ${datas.length} datas, rotinas/semana ${JSON.stringify(porSemana)}, temas ${[...temas].join("/")}, ${livres} livres, ${jogos} jogo(s)`);
  });

  await check("Cota determinística: 3 ou 4 dias, segunda sempre, sem o domingo de jogo", async () => {
    const vistos = new Set();
    for (let k = 0; k < 60; k++) {
      const a = diario.diasDeDecisao(`2026:${k}`, true), b = diario.diasDeDecisao(`2026:${k}`, true);
      assert.deepStrictEqual(a, b);
      assert.ok(a.length >= 3 && a.length <= 4 && a[0] === 0 && !a.includes(6) && new Set(a).size === a.length, JSON.stringify(a));
      vistos.add(a.length);
      const c = diario.diasDeDecisao(`2026:${k}`, false);
      assert.ok(c.length >= 3 && c.length <= 4 && c[0] === 0 && c.every((x) => x <= 6));
    }
    assert.deepStrictEqual([...vistos].sort(), [3, 4]);
  });

  await check("Sem resposta, o dia não vira: o avanço para sem mexer na data", async () => {
    const { C, P } = await nova(5);
    await P.garantirDia();
    const hoje = dia.relogio(C).data;
    for (const modo of ["dia", "evento", "partida"]) {
      const r = await P.avancarAte(modo);
      assert.ok(r.ok, JSON.stringify(r));
      assert.strictEqual(r.pausa && r.pausa.tipo, "diario", JSON.stringify(r.pausa));
      assert.strictEqual(dia.relogio(C).data, hoje);
    }
  });

  await check("Idempotência: garantir de novo, trocar de período e toque duplo não duplicam notícia nem efeito", async () => {
    const { C, P } = await nova(3);
    const a = await P.garantirDia(); const b = await P.garantirDia();
    assert.ok(a.criada && !b.criada);
    const hoje = dia.relogio(C).data;
    C.relogioDia = { ...(C.relogioDia || { ano: C.calendar.year, wi: C.calendar.idx, feitos: 0, dia: 0 }), per: 2 };
    const c = await P.garantirDia(); assert.ok(!c.criada);
    assert.strictEqual(C.diario.dias.filter((e) => e.data === hoje).length, 1);
    assert.strictEqual(C.newsFeed.filter((x) => x.diario && x.dt === hoje).length, a.entrada.noticia.origem === "boletim" ? 1 : 0);
    const op = a.entrada.decisao.opcoes[0];
    const [r1, r2] = await Promise.all([P.responderDia(op.id), P.responderDia(op.id)]);
    assert.ok(r1.ok); assert.ok(!r2.ok && r2.motivo === "ja-respondida", JSON.stringify(r2));
    const r3 = await P.responderDia(a.entrada.decisao.opcoes[1].id);
    assert.ok(!r3.ok && r3.motivo === "ja-respondida");
    assert.strictEqual(diario.entradaDe(C, hoje).decisao.resposta.opcao, op.id);
  });

  await check("Delegação: a comissão responde as rotinas e fica registrada; proposta recebida hoje (não delegável) para", async () => {
    const { C, P } = await nova(17);
    assert.ok((await P.definirDelegacao(true)).ok);
    let r;
    for (let k = 0; k < 10; k++) {
      r = await P.avancarAte("partida");
      if (!(r.ok && r.pausa && (r.pausa.tipo === "decisao" || r.pausa.tipo === "prazo" || r.pausa.tipo === "diario"))) break;
      C.pendingOffer = null; C.pendingListings = []; C.loanOffersIn = [];
      const e = diario.entradaDe(C, dia.relogio(C).data);
      if (e && !diario.fechado(C, e.data) && e.decisao.opcoes.length) await P.responderDia(e.decisao.opcoes[0].id);
    }
    assert.ok(r.ok || r.motivo === "partida", JSON.stringify(r));
    const passados = C.diario.dias.filter((e) => e.data < dia.relogio(C).data);
    assert.ok(passados.length >= 3, `${passados.length} ${JSON.stringify(r)}`);
    assert.ok(passados.filter((e) => e.decisao.origem === "boletim" && e.decisao.resposta && e.decisao.resposta.por === "comissao").length >= 1, JSON.stringify(passados.map((e) => e.decisao.resposta)));
    assert.ok(passados.every((e) => e.decisao.resposta && ["comissao", "auto", "tecnico"].includes(e.decisao.resposta.por)));
    // Os ajustes manuais ficam: a comissão escolhe a opção conservadora.
    assert.ok(passados.filter((e) => e.decisao.resposta && e.decisao.resposta.por === "comissao").every((e) => ["manter", "apoiar", "depois", "sugestao"].includes(e.decisao.resposta.opcao)));
    // Proposta nascida hoje: decisão real, não delegável.
    const { C: C2, P: P2 } = await nova(19);
    await P2.definirDelegacao(true);
    const p = C2.squad[2];
    C2.pendingOffer = { playerId: p.id, playerName: p.name, clubId: "x", clubName: "Clube X", fee: 2_000_000, round: C2.currentRound };
    // A proposta chega antes de o diário do dia nascer (a gravação da
    // carreira nova já criou o de hoje: refeito com a proposta).
    C2.diario.dias = [];
    const r2 = await P2.avancarAte("dia");
    assert.strictEqual(r2.pausa && r2.pausa.tipo, "diario", JSON.stringify(r2));
    const e = diario.entradaDe(C2, dia.relogio(C2).data);
    assert.strictEqual(e.decisao.origem, "evento"); assert.strictEqual(e.decisao.delegavel, false);
    assert.ok(/Proposta por/.test(e.noticia.titulo), e.noticia.titulo);
    // Deixar para depois é resposta do técnico.
    await P2.adiarDecisao(e.decisao.chave);
    // O dia fecha na hora (o Início libera o avanço sem reabrir).
    assert.ok(diario.fechado(C2, e.data), "adiar fecha o dia");
    const r3 = await P2.avancarAte("dia");
    assert.ok(r3.ok && dia.relogio(C2).data > e.data, JSON.stringify(r3));
    assert.strictEqual(diario.entradaDe(C2, e.data).decisao.resposta.opcao, "adiada");
  });

  await check("Até uma data: o destino fica no save, sobrevive a 2 pausas e a chegada não apaga o destino", async () => {
    const { C, P } = await nova(23);
    const hoje = dia.relogio(C).data;
    const alvo = dia.somarDias(hoje, 5);
    let pausas = 0;
    let r = await P.avancarAte("data", { data: alvo });
    for (let k = 0; k < 20 && dia.relogio(C).data < alvo; k++) {
      assert.strictEqual(C.avanco.destino, alvo);
      if (r.pausa) pausas++;
      const e = diario.entradaDe(C, dia.relogio(C).data);
      if (e && !diario.fechado(C, e.data) && e.decisao.opcoes.length) await P.responderDia(e.decisao.opcoes[0].id);
      // Decisão real (proposta): o técnico responde no módulo dela (aqui: some).
      else if (e && !diario.fechado(C, e.data) && e.decisao.chave) { C.pendingOffer = null; C.clubProposals = []; C.pendingListings = []; C.loanOffersIn = []; C.pendingOffersOut = []; }
      if (r.pausa && r.pausa.tipo === "partida" || r.motivo === "partida") break;
      r = await P.avancarAte("data"); // retoma sem informar a data de novo
    }
    assert.ok(pausas >= 1, `${pausas} pausas`);
    assert.strictEqual(dia.relogio(C).data, alvo);
    assert.strictEqual(C.avanco.destino, alvo);
    const r2 = await P.avancarAte("data");
    assert.ok(!r2.ok && r2.motivo === "data-chegou", JSON.stringify(r2));
    assert.strictEqual(C.avanco.destino, alvo);
  });

  await check("Efeitos: escalação e formação pela comissão (só a sugestão atual); ações de entradas antigas continuam valendo", async () => {
    const { C } = await nova(29);
    const data = "2030-01-07";
    const base = { data, per: 0, clube: { id: String(C.clubId), nome: "X" }, fase: "temporada", setores: [{ grupo: "D", qtd: 7, media: 70, melhor: "Zé" }], contratos: [{ nome: "Ana Bo", ate: 2030 }], noticiasReais: [] };
    const sem = (dia2) => ({ chave: "2030:1", dia: dia2, jogo: true });
    C.diario = { desde: null, temas: {}, dias: [] };
    const escalacao = { resumo: "Lu no lugar de Zé", motivo: "Zé está lesionado.", nota: "Melhor reserva disponível na posição", chave: "k-esc" };
    const formacao = { resumo: "4-3-3 para este jogo", motivo: "Com os jogadores disponíveis, o 4-3-3 rende mais.", nota: "Gols esperados: 5% melhor", chave: "k-form", de: "4-4-2", para: "4-3-3" };
    let g = diario.garantir(C, { ...base, semana: sem(0), escalacao, formacao });
    const t1 = g.entrada.decisao.tema;
    assert.ok(["escalacao", "formacao"].includes(t1), t1);
    assert.deepStrictEqual(g.entrada.decisao.opcoes.map((o) => o.id), ["aplicar", "manter"]);
    assert.strictEqual(g.entrada.decisao.padrao, "manter");
    const visto = [];
    const exec = { comissao: (a) => { visto.push(a); return { ok: true, efeito: "feito" }; } };
    assert.ok(diario.responder(C, data, "aplicar", "tecnico", { exec }).ok);
    assert.deepStrictEqual(visto[0], { tipo: "comissao", categoria: t1, chave: t1 === "escalacao" ? "k-esc" : "k-form" });
    // A outra entra no próximo dia planejado; sem dia devido, o dia é livre.
    const plan = diario.diasDeDecisao("2030:1", true);
    const livreDia = [1, 2, 3, 4, 5].find((x) => !plan.includes(x) && x < plan[1]);
    if (livreDia != null) {
      g = diario.garantir(C, { ...base, data: dia.somarDias(data, livreDia), semana: sem(livreDia), escalacao, formacao });
      assert.ok(g.entrada.livre && !g.noticia, JSON.stringify(g.entrada));
    }
    g = diario.garantir(C, { ...base, data: dia.somarDias(data, plan[1]), semana: sem(plan[1]), escalacao, formacao });
    assert.strictEqual(g.entrada.decisao.tema, t1 === "escalacao" ? "formacao" : "escalacao");
    assert.ok(/4-3-3|Lu no lugar/.test(JSON.stringify(g.entrada.decisao.opcoes)));
    // Dia de jogo: livre, mesmo devendo decisão.
    g = diario.garantir(C, { ...base, data: dia.somarDias(data, 6), semana: sem(6), jogoHoje: true, partida: "A × B", escalacao, formacao });
    assert.ok(g.entrada.livre && g.entrada.jogo && /Dia de jogo: A × B/.test(g.entrada.noticia.titulo));
    // Entradas antigas (save anterior) pendentes com tática/recuperação/tarefa.
    const velha = (d, acao) => ({ data: d, clube: String(C.clubId), noticia: { titulo: "x", origem: "boletim", tema: "vespera" }, decisao: { id: `dia:${d}`, tema: "vespera", origem: "boletim", pergunta: "?", opcoes: [{ id: "a", rotulo: "A", efeito: "", acao }, { id: "manter", rotulo: "M", efeito: "", acao: { tipo: "nenhum" } }], padrao: "manter", delegavel: true, resposta: null } });
    C.diario.dias.unshift(velha("2029-12-01", { tipo: "tatica", nivel: 2 }));
    assert.ok(diario.responder(C, "2029-12-01", "a", "tecnico").ok);
    assert.deepStrictEqual([C.lineup.tactics.ritmo, C.lineup.tactics.pressao, C.lineup.tactics.linhaDefensiva], [2, 2, 2]);
    const ids = C.squad.slice(0, 2).map((p) => String(p.id));
    C.diario.dias.unshift(velha("2029-12-02", { tipo: "poupar", ids }));
    assert.ok(diario.responder(C, "2029-12-02", "a", "tecnico").ok);
    assert.deepStrictEqual(ids.map((id) => C.planosIndividuais[id].tipo), ["recuperacao", "recuperacao"]);
    C.diario.dias.unshift(velha("2029-12-03", { tipo: "tarefa", tarefa: { tipo: "contratos" } }));
    assert.ok(diario.responder(C, "2029-12-03", "a", "tecnico").ok);
    g = diario.garantir(C, { ...base, data: "2030-02-04", semana: { chave: "2030:5", dia: 3, jogo: true } });
    assert.ok(/Relatório da comissão: Um contrato vence/.test(g.entrada.noticia.titulo), g.entrada.noticia.titulo);
    assert.ok(!C.diario.tarefa);
  });

  await check("Partida só no dia do jogo: sem delegação recusa antes; com delegação a comissão leva o relógio até o jogo", async () => {
    const { C, P } = await nova(37);
    C.calendar.idx = C.calendar.weeks.findIndex((w) => w.r); delete C.relogioDia;
    const r1 = P.iniciar({ diario: true });
    assert.ok(!r1.ok && r1.motivo === "antes-do-jogo", JSON.stringify(r1));
    assert.ok(!estado.partidaAtual());
    await P.definirDelegacao(true);
    const r2 = P.iniciar({ diario: true });
    assert.ok(r2.ok, JSON.stringify(r2));
    const r = dia.relogio(C);
    assert.deepStrictEqual([r.dia, r.per], [dia.DIA_DO_JOGO.dia, dia.DIA_DO_JOGO.per]);
    // Os dias até o jogo estão no diário, decididos pela comissão.
    const ds = C.diario.dias.filter((e) => e.data < r.data);
    assert.strictEqual(ds.length, 6, JSON.stringify(C.diario.dias.map((e) => e.data)));
    assert.ok(ds.every((e) => e.decisao.resposta && ["comissao", "auto"].includes(e.decisao.resposta.por)));
    assert.ok(ds.some((e) => e.livre) && ds.some((e) => !e.livre), JSON.stringify(ds.map((e) => e.decisao.tema)));
    jogo.skipLiveMatch();
    for (let k = 0; k < 50 && estado.partidaAtual(); k++) await new Promise((ok) => setImmediate(ok));
  });

  await check("Partida na manhã do dia do jogo (\"Um dia\" chega de manhã): começa sem delegação e o relógio vai ao período do jogo", async () => {
    const { C: C3, P: P3 } = await nova(41);
    C3.calendar.idx = C3.calendar.weeks.findIndex((w) => w.r);
    C3.relogioDia = { ano: C3.calendar.year, wi: C3.calendar.idx, feitos: 0, dia: dia.DIA_DO_JOGO.dia, per: 0 };
    const r3 = P3.iniciar({ diario: true });
    assert.ok(r3.ok, JSON.stringify(r3));
    assert.deepStrictEqual([dia.relogio(C3).dia, dia.relogio(C3).per], [dia.DIA_DO_JOGO.dia, dia.DIA_DO_JOGO.per]);
    jogo.skipLiveMatch();
    for (let k = 0; k < 50 && estado.partidaAtual(); k++) await new Promise((ok) => setImmediate(ok));
  });

  await check("Save antigo: sem diário, começa na data atual, sem história retroativa", async () => {
    const { C, P } = await nova(31);
    delete C.diario;
    const hoje = dia.relogio(C).data;
    await P.garantirDia();
    assert.strictEqual(C.diario.desde, hoje);
    assert.deepStrictEqual(C.diario.dias.map((e) => e.data), [hoje]);
  });

  await check("Concordância: relatório de setor com 1 atleta fica no singular (entrada antiga)", async () => {
    const setores = [{ grupo: "G", qtd: 1, media: 58 }, { grupo: "D", qtd: 6, media: 66 }];
    const C = { diario: { desde: "2026-03-01", temas: {}, dias: [], tarefa: { tipo: "setor", grupo: "G", qtd: 1, desde: "2026-03-02" } } };
    const g = diario.garantir(C, { data: "2026-03-03", per: 0, setores, contratos: [], semana: { chave: "2026:9", dia: 1, jogo: true } });
    assert.ok(/^Relatório da comissão: 1 goleiro, média 58/.test(g.entrada.noticia.titulo), g.entrada.noticia.titulo);
    assert.strictEqual(g.noticia && g.noticia.texto, g.entrada.noticia.titulo);
  });

  // DIARIO-PESSOAS-001 / DIARIO-RITMO-004: rotinas do diário.
  await check("Rotinas (motor puro): cada uma só com a condição, alternam pelo uso, padrão seguro e opção que deixou de valer", async () => {
    const setores = [{ grupo: "D", qtd: 6, media: 66 }];
    const pessoas = {
      conversa: { id: "c1", nome: "Rafael Souza", moral: 28, banco: 4, prometer: true },
      renovacao: { id: "r1", nome: "Caio Torres", overall: 74, idade: 27, salario: 90000, sugerido: 95000, anos: [2, 3], ate: 2026 },
      escalacao: { resumo: "Lu no lugar de Zé", motivo: "Zé está desgastado.", nota: "Mais energia", chave: "e" },
      formacao: { resumo: "4-3-3 para este jogo", motivo: "O 4-3-3 rende mais.", nota: "", chave: "f", de: "4-4-2", para: "4-3-3" },
    };
    // Sem nada viável: dia livre (mesmo sem semana no contexto).
    const C0 = { diario: null };
    const e0 = diario.garantir(C0, { data: "2026-03-02", per: 0, setores, contratos: [] }).entrada;
    assert.ok(e0.livre && e0.noticia.titulo === "Dia sem decisões" && diario.fechado(C0, "2026-03-02"));
    // Com todas: 4 dias seguidos passam pelos 4 temas, sem repetir.
    const C = { diario: null };
    const temas = [];
    for (let d = 2; d <= 5; d++) {
      const e = diario.garantir(C, { data: `2026-03-0${d}`, per: 0, setores, contratos: [], ...pessoas }).entrada;
      temas.push(e.decisao.tema);
      diario.responder(C, e.data, e.decisao.opcoes[e.decisao.opcoes.length - 1].id, "tecnico");
    }
    assert.deepStrictEqual(temas.slice().sort(), ["conversa", "escalacao", "formacao", "renovacao"], JSON.stringify(temas));
    const padrao = (tema) => { const Cx = { diario: { temas: Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== tema).map((t) => [t, "2026-01-01"])), dias: [] } }; return diario.garantir(Cx, { data: "2026-03-02", per: 0, setores, contratos: [], ...pessoas }).entrada.decisao; };
    const dc = padrao("conversa"), dr = padrao("renovacao"), de = padrao("escalacao"), df = padrao("formacao");
    assert.deepStrictEqual([dc.padrao, dr.padrao, de.padrao, df.padrao], ["apoiar", "depois", "manter", "manter"]);
    assert.deepStrictEqual(dc.opcoes.map((o) => o.id), ["apoiar", "prometer", "depois"]);
    assert.deepStrictEqual(dr.opcoes.map((o) => o.id), ["renovar:2", "renovar:3", "depois"]);
    assert.deepStrictEqual(df.opcoes.map((o) => o.rotulo), ["Mudar para o 4-3-3", "Manter o plano"]);
    assert.ok(/Contrato até 2028, salário de R\$ 95 mil\/mês \(\+R\$ 5 mil na folha\)/.test(dr.opcoes[0].efeito), dr.opcoes[0].efeito);
    const semProm = diario.garantir({ diario: { temas: Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== "conversa").map((t) => [t, "2026-01-01"])), dias: [] } }, { data: "2026-03-02", per: 0, setores, contratos: [], conversa: { ...pessoas.conversa, prometer: false } }).entrada.decisao;
    assert.deepStrictEqual(semProm.opcoes.map((o) => o.id), ["apoiar", "depois"]);
    // CONVERSA-SAIDA-001: com o atleta liberável, a opção de procurar outro clube.
    const comSaida = diario.garantir({ diario: { temas: Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== "conversa").map((t) => [t, "2026-01-01"])), dias: [] } }, { data: "2026-03-02", per: 0, setores, contratos: [], conversa: { ...pessoas.conversa, liberar: true } }).entrada.decisao;
    assert.deepStrictEqual(comSaida.opcoes.map((o) => o.id), ["apoiar", "prometer", "liberar", "depois"]);
    assert.strictEqual(comSaida.opcoes[2].rotulo, "Liberar para procurar outro clube");
    assert.deepStrictEqual(comSaida.opcoes[2].acao, { tipo: "conversa", id: "c1", opcao: "liberar" });
    // Ação do motor chega por exec; sem exec, a opção fica indisponível.
    const Ce = { diario: { temas: Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== "conversa").map((t) => [t, "2026-01-01"])), dias: [] } };
    diario.garantir(Ce, { data: "2026-03-02", per: 0, setores, contratos: [], ...pessoas });
    assert.strictEqual(diario.responder(Ce, "2026-03-02", "apoiar", "tecnico", {}).motivo, "indisponivel");
    const visto = [];
    const r = diario.responder(Ce, "2026-03-02", "apoiar", "tecnico", { exec: { conversa: (a) => { visto.push(a); return { ok: true, efeito: "ok" }; } } });
    assert.ok(r.ok && r.resposta.efeito === "ok" && visto[0].id === "c1" && visto[0].opcao === "apoiar");
    // Delegação com a ação que deixou de valer: cai na opção segura (deixar).
    const Cd = { diario: { delegar: true, temas: Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== "conversa").map((t) => [t, "2026-01-01"])), dias: [] } };
    diario.garantir(Cd, { data: "2026-03-02", per: 0, setores, contratos: [], ...pessoas });
    assert.ok(diario.delegarSePuder(Cd, "2026-03-02", 0, { conversa: () => ({ ok: false, motivo: "indisponivel" }) }));
    assert.strictEqual(diario.entradaDe(Cd, "2026-03-02").decisao.resposta.opcao, "depois");
    // Cota: semana já com 1 decisão e só 1 dia devido → dia livre; proposta
    // real aparece mesmo fora da cota e conta nela.
    const Cq = { diario: null };
    const plan = diario.diasDeDecisao("2026:3", true);
    const chave = { chave: "2026:3", jogo: true };
    diario.garantir(Cq, { data: "2026-03-02", per: 0, setores, contratos: [], ...pessoas, semana: { ...chave, dia: 0 } });
    const fora = [1, 2, 3, 4, 5].find((x) => !plan.includes(x));
    const eq = diario.garantir(Cq, { data: dia.somarDias("2026-03-02", fora), per: 0, setores, contratos: [], ...pessoas, semana: { ...chave, dia: fora } }).entrada;
    const devidas = plan.filter((x) => x <= fora).length;
    assert.strictEqual(!!eq.livre, devidas <= 1, JSON.stringify({ plan, fora }));
    const real = diario.garantir({ diario: null }, { data: "2026-03-04", per: 0, setores, contratos: [], semana: { ...chave, dia: 6 }, decisaoReal: { chave: "oferta:1", titulo: "Proposta por Zé", sub: "R$ 2 mi", rota: "/mercado" } }).entrada;
    assert.ok(!real.livre && real.decisao.origem === "evento" && real.semana === "2026:3");
  });

  await check("Rotinas (carreira real): conversa, escalação, formação e renovação mudam o save com as regras de sempre", async () => {
    const { C, P } = await nova(43);
    const hoje = dia.relogio(C).data;
    // DIARIO-TREINO-005: o treino da semana já aplicado (senão a segunda é o treino).
    const forcar = (tema) => { C.trainingAppliedForRound = semana.calendarTurnKey(); C.diario = C.diario || { desde: hoje, temas: {}, dias: [] }; C.diario.dias = C.diario.dias.filter((e) => e.data !== hoje); C.diario.temas = Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== tema).map((t) => [t, "2000-01-01"])); };
    const principal = C.squad.filter((p) => p.origin === "principal");
    // Conversa: 4 jogos no banco, moral 40.
    const banco = principal[5]; banco.benchStreak = 4; banco.morale = 40; delete banco.lastTalkRound; delete banco.promessaMinutos;
    forcar("conversa"); await P.garantirDia();
    let d = diario.entradaDe(C, hoje).decisao;
    assert.strictEqual(d.tema, "conversa", JSON.stringify(d));
    const alvo = C.squad.find((p) => String(p.id) === String(d.opcoes[0].acao.id));
    const m0 = alvo.morale;
    let r = await P.responderDia("prometer");
    assert.ok(r.ok, JSON.stringify(r));
    assert.ok(alvo.morale > m0 && alvo.promessaMinutos && alvo.lastTalkRound === C.currentRound, JSON.stringify({ m0, m: alvo.morale, pm: alvo.promessaMinutos }));
    assert.ok(!(await P.responderDia("apoiar")).ok, "segunda resposta");
    for (const p of C.squad) { p.benchStreak = 0; if ((p.morale || 70) <= 30) p.morale = 60; }
    // Escalação: titular lesionado → a comissão sugere a troca.
    const tit = C.squad.find((p) => String(p.id) === String(C.lineup.starters[3]));
    tit.status = "contundido";
    forcar("escalacao"); await P.garantirDia();
    d = diario.entradaDe(C, hoje).decisao;
    assert.strictEqual(d.tema, "escalacao", JSON.stringify(d));
    assert.ok(/lesionado/.test(d.pergunta), d.pergunta);
    r = await P.responderDia("aplicar");
    assert.ok(r.ok && !C.lineup.starters.includes(tit.id), JSON.stringify(r));
    // Sugestão que mudou (o reserva sugerido se machucou): indisponível, sem efeito.
    tit.status = "ok";
    const C3 = C.lineup.starters[3];
    C.squad.find((p) => String(p.id) === String(C3)).status = "suspenso";
    forcar("escalacao"); await P.garantirDia();
    d = diario.entradaDe(C, hoje).decisao;
    assert.strictEqual(d.tema, "escalacao");
    const s0 = [...C.lineup.starters];
    const entraId = d.opcoes[0].acao.chave.split(":")[3];
    const entra = C.squad.find((p) => String(p.id) === entraId);
    entra.status = "contundido"; // o reserva sugerido se machucou depois
    r = await P.responderDia("aplicar");
    assert.ok(!r.ok && r.motivo === "indisponivel", JSON.stringify(r));
    assert.deepStrictEqual(C.lineup.starters, s0);
    entra.status = "ok";
    C.squad.find((p) => String(p.id) === String(C3)).status = "ok";
    // Formação: escalação montada num esquema ruim para o elenco.
    const autoF = (await imp("escalacao.js"));
    void autoF;
    const fechamento = await imp("fechamento.js");
    const forms = Object.keys(fechamento.FORMATIONS);
    let formOk = false;
    for (const f of forms) {
      C.lineup.formation = f;
      forcar("formacao"); await P.garantirDia();
      d = diario.entradaDe(C, hoje).decisao;
      if (d.tema !== "formacao") continue;
      const para = d.opcoes[0].acao && d.opcoes[0].rotulo.replace("Mudar para o ", "");
      r = await P.responderDia("aplicar");
      assert.ok(r.ok && C.lineup.formation === para && C.lineup.starters.filter(Boolean).length === 11, JSON.stringify({ r, f, para, form: C.lineup.formation }));
      formOk = true; break;
    }
    assert.ok(formOk, "nenhuma formação gerou sugestão");
    // Renovação: contrato vence nesta temporada.
    for (const p of C.squad) if (p.contractUntil === C.seasonYear) p.contractUntil = C.seasonYear + 2;
    const ren = principal.slice().sort((a, b) => b.overall - a.overall)[0];
    ren.contractUntil = C.seasonYear; ren.morale = 70;
    forcar("renovacao"); await P.garantirDia();
    d = diario.entradaDe(C, hoje).decisao;
    assert.strictEqual(d.tema, "renovacao", JSON.stringify(d));
    const op = d.opcoes.find((o) => o.acao.tipo === "renovar");
    const w0 = ren.wage;
    r = await P.responderDia(op.id);
    assert.ok(r.ok && ren.contractUntil === C.seasonYear + op.acao.anos && ren.wage === Math.max(w0, op.acao.salario), JSON.stringify({ r, ate: ren.contractUntil, w: ren.wage }));
  });

  await check("Treino da semana (DIARIO-TREINO-005): na segunda; com proposta na segunda, no próximo dia de decisão; uma vez por semana; delegável", async () => {
    const setores = [{ grupo: "D", qtd: 7, media: 70, melhor: "Zé" }];
    const treinoSemana = { sugestao: { id: "recuperacao", nome: "Recuperação", motivo: "5 atletas abaixo de 60% de condição" }, atual: { id: "equilibrio", nome: "Equilíbrio Semanal" } };
    const plan = diario.diasDeDecisao("2026:9", false);
    const base = (d, extra = {}) => ({ data: dia.somarDias("2026-03-02", d), per: 0, setores, contratos: [], treinoSemana, semana: { chave: "2026:9", dia: d, jogo: false }, ...extra });
    // Segunda: o treino, com aplicar / manter, padrão = sugestão, tela do Treino.
    const C = { diario: null };
    const e0 = diario.garantir(C, base(0)).entrada;
    assert.strictEqual(e0.decisao.tema, "treino");
    assert.deepStrictEqual(e0.decisao.opcoes.map((o) => [o.id, o.rotulo]), [["sugestao", "Aplicar Recuperação"], ["atual", "Manter Equilíbrio Semanal"]]);
    assert.ok(e0.decisao.padrao === "sugestao" && e0.decisao.delegavel && e0.decisao.rota === "/treino");
    assert.strictEqual(e0.decisao.pergunta, "A comissão sugere Recuperação. 5 atletas abaixo de 60% de condição.");
    // A ação vai ao motor por exec (esquema da sugestão; manter = null).
    const visto = [];
    assert.ok(diario.responder(C, e0.data, "atual", "tecnico", { exec: { treinoSemana: (a) => { visto.push(a); return { ok: true, efeito: "ok" }; } } }).ok);
    assert.deepStrictEqual(visto, [{ tipo: "treinoSemana", esquema: null }]);
    // O resto da semana não repete o treino, mesmo com o treino pendente.
    for (const d of plan.slice(1)) { const e = diario.garantir(C, base(d)).entrada; assert.notStrictEqual(e.decisao.tema, "treino", `dia ${d}`); }
    // Sem plano igual ao sugerido: só "Aplicar".
    const igual = diario.garantir({ diario: null }, base(0, { treinoSemana: { ...treinoSemana, atual: { id: "recuperacao", nome: "Recuperação" } } })).entrada;
    assert.deepStrictEqual(igual.decisao.opcoes.map((o) => o.id), ["sugestao"]);
    // Proposta na segunda: o treino vai ao próximo dia de decisão.
    const C2 = { diario: null };
    const r0 = diario.garantir(C2, base(0, { decisaoReal: { chave: "oferta:1", titulo: "Proposta por Zé", sub: "R$ 2 mi", rota: "/mercado" } })).entrada;
    assert.strictEqual(r0.decisao.tema, "evento");
    const e1 = diario.garantir(C2, base(plan[1])).entrada;
    assert.strictEqual(e1.decisao.tema, "treino", JSON.stringify(e1.decisao));
    // Treino já aplicado na semana (sem treinoSemana): a rotina de sempre.
    const sem = diario.garantir({ diario: null }, base(0, { treinoSemana: null })).entrada;
    assert.notStrictEqual(sem.decisao && sem.decisao.tema, "treino");
    // Delegada: a comissão aplica a sugestão.
    const Cd = { diario: { delegar: true, temas: {}, dias: [] } };
    diario.garantir(Cd, base(0));
    const vd = [];
    assert.ok(diario.delegarSePuder(Cd, "2026-03-02", 0, { treinoSemana: (a) => { vd.push(a); return { ok: true, efeito: "ok" }; } }));
    assert.deepStrictEqual([vd[0].esquema, diario.entradaDe(Cd, "2026-03-02").decisao.resposta.por], ["recuperacao", "comissao"]);
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
