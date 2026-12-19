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

  await check("30 dias sem delegação: toda data com notícia do clube e decisão válida, sem lacuna, e respondida pelo técnico", async () => {
    const { C, P } = await nova(11);
    // Começa duas semanas antes da 1ª rodada: pré-temporada, folgas e jogo.
    C.calendar.idx = Math.max(0, C.calendar.weeks.findIndex((w) => w.r) - 2); delete C.relogioDia;
    const log = await rodar(C, P, "partida", 30);
    const d = C.diario;
    const datas = d.dias.map((e) => e.data).sort();
    assert.ok(datas.length >= 30, `${datas.length} dias; ${log.slice(-12).join(",")} ${dia.relogio(C).data} r${C.currentRound} idx${C.calendar.idx}`);
    for (let i = 1; i < datas.length; i++) assert.strictEqual(dia.diasEntre(datas[i - 1], datas[i]), 1, `lacuna entre ${datas[i - 1]} e ${datas[i]}`);
    assert.strictEqual(datas[0], d.desde);
    const hoje = dia.relogio(C).data;
    const temas = new Set();
    let jogos = 0;
    for (const e of d.dias) {
      assert.ok(e.noticia && e.noticia.titulo, `sem notícia em ${e.data}`);
      assert.strictEqual(e.clube, String(C.clubId));
      // O dia passado e resolvido fica enxuto no save (só a resposta).
      assert.ok(e.decisao.opcoes.length || e.decisao.chave || e.jogo || (e.data < hoje && e.decisao.resposta && e.decisao.resposta.opcao), `decisão sem opção em ${e.data}`);
      if (e.data < hoje && e.decisao.resposta) assert.strictEqual(e.decisao.pergunta, "", `dia ${e.data} não foi enxugado`);
      temas.add(e.decisao.tema);
      if (e.jogo) jogos++;
      if (e.data < hoje) {
        assert.ok(e.decisao.resposta || e.decisao.outra, `dia ${e.data} fechou sem resposta`);
        if (e.decisao.resposta) assert.strictEqual(e.decisao.resposta.por, "tecnico");
      }
    }
    assert.ok(jogos >= 1, "nenhum dia de jogo nos 30 dias");
    assert.ok(temas.size >= 3, `temas: ${[...temas]}`);
    // Sem delegação, o avanço para no dia novo (decisão do dia).
    assert.ok(log.filter((x) => x === "diario").length >= 15, log.join(","));
    // Um boletim por data, no máximo, no feed.
    const porData = {};
    for (const nw of C.newsFeed) if (nw.diario) porData[nw.dt] = (porData[nw.dt] || 0) + 1;
    assert.ok(Object.values(porData).every((x) => x === 1), JSON.stringify(porData));
    console.log(`   ${datas.length} datas, ${datas[0]} → ${datas[datas.length - 1]}, temas ${[...temas].join("/")}, ${jogos} jogo(s); paradas: ${log.slice(0, 20).join(",")}…`);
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
    assert.ok(passados.filter((e) => e.decisao.origem === "boletim" && e.decisao.resposta && e.decisao.resposta.por === "comissao").length >= 3, JSON.stringify(passados.map((e) => e.decisao.resposta)));
    // Os ajustes manuais ficam: a comissão escolhe a opção conservadora.
    assert.ok(passados.filter((e) => e.decisao.resposta && e.decisao.resposta.por === "comissao").every((e) => ["manter", "contratos", "apoiar", "grupo", "depois"].includes(e.decisao.resposta.opcao)));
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
    const alvo = dia.somarDias(hoje, 4);
    let pausas = 0;
    let r = await P.avancarAte("data", { data: alvo });
    for (let k = 0; k < 20 && dia.relogio(C).data < alvo; k++) {
      assert.strictEqual(C.avanco.destino, alvo);
      if (r.pausa) pausas++;
      const e = diario.entradaDe(C, dia.relogio(C).data);
      if (e && !diario.fechado(C, e.data) && e.decisao.opcoes.length) await P.responderDia(e.decisao.opcoes[0].id);
      if (r.pausa && r.pausa.tipo === "partida" || r.motivo === "partida") break;
      r = await P.avancarAte("data"); // retoma sem informar a data de novo
    }
    assert.ok(pausas >= 2, `${pausas} pausas`);
    assert.strictEqual(dia.relogio(C).data, alvo);
    assert.strictEqual(C.avanco.destino, alvo);
    const r2 = await P.avancarAte("data");
    assert.ok(!r2.ok && r2.motivo === "data-chegou", JSON.stringify(r2));
    assert.strictEqual(C.avanco.destino, alvo);
  });

  await check("Efeitos: tática, treino, recuperação e tarefa (relatório no dia seguinte), uma vez só", async () => {
    const { C } = await nova(29);
    const data = "2030-01-07";
    const base = { data, per: 0, clube: { id: String(C.clubId), nome: "X" }, fase: "temporada", setores: [{ grupo: "D", qtd: 7, media: 70, melhor: "Zé" }, { grupo: "F", qtd: 4, media: 66, melhor: "Lu" }], contratos: [{ nome: "Ana Bo", ate: 2030 }], noticiasReais: [] };
    // Véspera: tática.
    C.diario = { desde: null, temas: {}, dias: [] };
    let g = diario.garantir(C, { ...base, diasParaJogo: 1, adversario: { id: "9", nome: "Rival" }, taticaSugerida: { nivel: 2, rotulo: "postura mais cautelosa" } });
    assert.strictEqual(g.entrada.decisao.tema, "vespera");
    assert.ok(diario.responder(C, data, "aplicar", "tecnico").ok);
    assert.deepStrictEqual([C.lineup.tactics.ritmo, C.lineup.tactics.pressao, C.lineup.tactics.linhaDefensiva], [2, 2, 2]);
    // Pós-jogo com cansados: recuperação individual.
    const d2 = "2030-01-08";
    const ids = C.squad.slice(0, 2).map((p) => String(p.id));
    g = diario.garantir(C, { ...base, data: d2, posJogo: true, cansados: ids.map((id, i) => ({ id, name: `Atleta ${i}`, condicao: 60 })) });
    assert.strictEqual(g.entrada.decisao.tema, "carga");
    assert.ok(/Dois titulares terminaram/.test(g.entrada.noticia.titulo), g.entrada.noticia.titulo);
    assert.ok(diario.responder(C, d2, "poupar", "tecnico").ok);
    assert.deepStrictEqual(ids.map((id) => C.planosIndividuais[id].tipo), ["recuperacao", "recuperacao"]);
    // Rotina: alterna semana/elenco pelo último uso.
    const d3 = "2030-01-09", d4 = "2030-01-10", d5 = "2030-01-11";
    C.trainingSchemeId = "equilibrio";
    g = diario.garantir(C, { ...base, data: d3, treino: { atual: "equilibrio", recomendado: "equilibrio" } });
    const t3 = g.entrada.decisao.tema;
    g = diario.garantir(C, { ...base, data: d4, treino: { atual: "equilibrio", recomendado: "equilibrio" } });
    assert.notStrictEqual(g.entrada.decisao.tema, t3, "não alternou o tema");
    const semanaDia = t3 === "semana" ? d3 : d4, elencoDia = t3 === "semana" ? d4 : d3;
    const opT = diario.entradaDe(C, semanaDia).decisao.opcoes.find((o) => o.acao.tipo === "treino");
    assert.ok(diario.responder(C, semanaDia, opT.id, "tecnico").ok);
    assert.strictEqual(C.trainingSchemeId, opT.acao.esquema);
    assert.ok(diario.responder(C, elencoDia, "contratos", "tecnico").ok);
    assert.strictEqual(C.diario.tarefa.tipo, "contratos");
    g = diario.garantir(C, { ...base, data: d5, treino: { atual: C.trainingSchemeId } });
    assert.ok(/Relatório da comissão: Um contrato vence/.test(g.entrada.noticia.titulo), g.entrada.noticia.titulo);
    assert.ok(!C.diario.tarefa);
    // Sem fato real nem opção inventada: as notícias nunca falam de lesão/crise/proposta.
    assert.ok(C.diario.dias.every((e) => !/lesão|crise|proposta/i.test(e.noticia.titulo)));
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
    assert.ok(ds.every((e) => e.decisao.resposta && e.decisao.resposta.por === "comissao"));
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

  await check("Concordância: setor com 1 atleta fica no singular (pergunta, opção, efeito e relatório)", async () => {
    const C = { diario: null };
    const setores = [{ grupo: "G", qtd: 1, media: 58 }, { grupo: "D", qtd: 6, media: 66 }, { grupo: "M", qtd: 6, media: 67 }, { grupo: "F", qtd: 8, media: 70 }];
    const g = diario.garantir(C, { data: "2026-03-02", per: 0, setores, contratos: [] });
    const dec = g.entrada.decisao;
    assert.strictEqual(dec.pergunta, "Elenco: 1 goleiro, 6 defensores, 6 meio-campistas, 8 atacantes. Qual é a próxima tarefa da comissão?");
    const op = dec.opcoes.find((o) => o.id === "setor");
    assert.strictEqual(op.rotulo, "Observar o goleiro");
    assert.strictEqual(op.efeito, "Amanhã a comissão entrega um relatório do goleiro (média 58).");
    const r = diario.responder(C, "2026-03-02", "setor", "tecnico");
    assert.ok(r.ok, JSON.stringify(r));
    const g2 = diario.garantir(C, { data: "2026-03-03", per: 0, setores, contratos: [] });
    assert.ok(/^Relatório da comissão: 1 goleiro, média 58/.test(g2.entrada.noticia.titulo), g2.entrada.noticia.titulo);
    // Plural continua igual.
    const C2 = { diario: null };
    const g3 = diario.garantir(C2, { data: "2026-03-02", per: 0, setores: [{ grupo: "G", qtd: 3, media: 58 }], contratos: [] });
    assert.strictEqual(g3.entrada.decisao.opcoes.find((o) => o.id === "setor").rotulo, "Observar os goleiros");
  });

  // DIARIO-PESSOAS-001 (18/12/2026): rotinas de pessoas do elenco.
  await check("Pessoas (motor puro): cada rotina só aparece com a condição, alterna pelo uso, padrão seguro e opção que deixou de valer", async () => {
    const setores = [{ grupo: "D", qtd: 6, media: 66 }];
    const pessoas = {
      conversa: { id: "c1", nome: "Rafael Souza", moral: 28, banco: 4, prometer: true },
      jovem: { id: "j1", nome: "Lucas Prado", idade: 19, overall: 61, potencial: 78, focos: [{ id: "passe", nome: "Passe", valor: 55 }, { id: "visao", nome: "Visão de jogo", valor: 58 }] },
      base: { id: "b1", nome: "Davi Lima", idade: 17, overall: 63, potencial: 80, grupo: "F", salario: 12000, alvo: "o nível do atacante mais fraco do elenco (62)" },
      renovacao: { id: "r1", nome: "Caio Torres", overall: 74, idade: 27, salario: 90000, sugerido: 95000, anos: [2, 3], ate: 2026 },
    };
    // Sem pessoas no contexto: só as rotinas de antes (semana sem treino → elenco).
    const C0 = { diario: null };
    assert.strictEqual(diario.garantir(C0, { data: "2026-03-02", per: 0, setores, contratos: [] }).entrada.decisao.tema, "elenco");
    // Com todas: 6 dias seguidos passam por todos os temas viáveis, sem repetir.
    const C = { diario: null };
    const treinoCtx = { atual: "equilibrio", recomendado: "recuperacao", motivo: "" };
    const temas = [];
    for (let d = 2; d <= 7; d++) {
      const e = diario.garantir(C, { data: `2026-03-0${d}`, per: 0, setores, contratos: [], treino: treinoCtx, ...pessoas }).entrada;
      temas.push(e.decisao.tema);
      diario.responder(C, e.data, e.decisao.opcoes[e.decisao.opcoes.length - 1].id, "tecnico");
    }
    assert.deepStrictEqual(temas.slice().sort(), ["base", "conversa", "elenco", "individual", "renovacao", "semana"], JSON.stringify(temas));
    // Padrões da delegação: apoiar, seguir com o grupo, manter na base, deixar a renovação.
    const padrao = (tema) => { const Cx = { diario: { temas: Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== tema).map((t) => [t, "2026-01-01"])), dias: [] } }; return diario.garantir(Cx, { data: "2026-03-02", per: 0, setores, contratos: [], ...pessoas }).entrada.decisao; };
    const dc = padrao("conversa"), di = padrao("individual"), db = padrao("base"), dr = padrao("renovacao");
    assert.deepStrictEqual([dc.padrao, di.padrao, db.padrao, dr.padrao], ["apoiar", "grupo", "manter", "depois"]);
    assert.deepStrictEqual(dc.opcoes.map((o) => o.id), ["apoiar", "prometer", "depois"]);
    assert.deepStrictEqual(di.opcoes.map((o) => o.rotulo), ["Foco em passe", "Foco em visão de jogo", "Seguir com o grupo"]);
    assert.deepStrictEqual(dr.opcoes.map((o) => o.id), ["renovar:2", "renovar:3", "depois"]);
    assert.ok(/Contrato até 2028, salário de R\$ 95 mil\/mês \(\+R\$ 5 mil na folha\)/.test(dr.opcoes[0].efeito), dr.opcoes[0].efeito);
    // Sem promessa possível: só apoiar e deixar.
    const semProm = diario.garantir({ diario: { temas: Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== "conversa").map((t) => [t, "2026-01-01"])), dias: [] } }, { data: "2026-03-02", per: 0, setores, contratos: [], conversa: { ...pessoas.conversa, prometer: false } }).entrada.decisao;
    assert.deepStrictEqual(semProm.opcoes.map((o) => o.id), ["apoiar", "depois"]);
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
  });

  await check("Pessoas (carreira real): conversa, foco individual, subir da base e renovação mudam o save com as regras de sempre", async () => {
    const { C, P } = await nova(43);
    const hoje = dia.relogio(C).data;
    const forcar = (tema) => { C.diario = C.diario || { desde: hoje, temas: {}, dias: [] }; C.diario.dias = C.diario.dias.filter((e) => e.data !== hoje); C.diario.temas = Object.fromEntries(diario.TEMAS_DE_ROTINA.filter((t) => t !== tema).map((t) => [t, "2000-01-01"])); };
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
    // Foco individual: jovem com espaço até o potencial.
    for (const p of C.squad) { p.benchStreak = 0; if ((p.morale || 70) <= 30) p.morale = 60; }
    const jov = principal.find((p) => p.group !== "G" && p.status !== "contundido" && p !== alvo);
    jov.age = 19; jov.potential = Math.min(99, jov.overall + 12); delete (C.planosIndividuais || {})[String(jov.id)];
    for (const p of principal) if (p !== jov && p.age <= 21) p.age = 22;
    forcar("individual"); await P.garantirDia();
    d = diario.entradaDe(C, hoje).decisao;
    assert.strictEqual(d.tema, "individual", JSON.stringify(d));
    r = await P.responderDia(d.opcoes[0].id);
    assert.ok(r.ok && C.planosIndividuais[String(jov.id)].tipo === "atributo" && C.planosIndividuais[String(jov.id)].atributo === d.opcoes[0].acao.atributo, JSON.stringify(C.planosIndividuais));
    // Subir da base: atleta da base no nível do mais fraco do setor.
    let jb = C.squad.find((p) => p.origin === "base");
    if (!jb) { jb = { ...principal[8], id: "base_teste", origin: "base", age: 17 }; C.squad.push(jb); }
    const pior = Math.min(...C.squad.filter((p) => p.origin === "principal" && p.group === jb.group).map((p) => p.overall));
    jb.overall = pior + 1; jb.wage = 1000; jb.status = "ok";
    C.finances.wageCap = Math.max(C.finances.wageCap, 10_000_000_000);
    for (const p of C.squad) if (p.origin === "base" && p !== jb) p.overall = 1;
    forcar("base"); await P.garantirDia();
    d = diario.entradaDe(C, hoje).decisao;
    assert.strictEqual(d.tema, "base", JSON.stringify(d));
    const rev0 = C.baseRevealedCount || 0;
    r = await P.responderDia("promover");
    assert.ok(r.ok && jb.origin === "principal" && C.baseRevealedCount === rev0 + 1, JSON.stringify(r));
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

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
