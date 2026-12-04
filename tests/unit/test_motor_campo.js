// CAMPO-001, etapa 2 (03/12/2026): os dois times na partida ao vivo — XI por
// vaga da formação, banco e camisas do adversário; substituição troca só a
// vaga; expulsão deixa a vaga vazia; base convocada pela CPU com número
// distinto; retomada de checkpoint com as mesmas vagas (CAM-01..03,
// QA-01/03/04/10).
// Uso: node tests/unit/test_motor_campo.js   (sai com 1 se algo falhar)
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

const ROOT = path.join(__dirname, "..", "..");
let failed = 0, n = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); }
}
const jog = (id, group, extra = {}) => ({ id, name: `Jogador ${id}`, group, overall: 70, status: "ok", condition: 100, ...extra });

(async () => {
  const motor = (m) => import(pathToFileURL(path.join(ROOT, "public", "js", "motor", `${m}.js`)).href);
  const A = await motor("aovivo");
  const F = await motor("fechamento");
  const G = await motor("carga");
  const E = await motor("estado");

  // 4-3-3 da CPU: GOL, LD, ZAG, ZAG, LE, VOL, MEI, MEI, PD, CA, PE.
  const grupos = ["G", "D", "D", "D", "D", "M", "M", "M", "F", "F", "F"];
  const xi = () => grupos.map((g, i) => jog(`c${i + 1}`, g, { camisa: [1, 22, 3, 15, 16, 8, 17, 20, 7, 19, 21][i] }));
  const partida = () => { const cpuXI = xi(); return { cpuXI, cpuBench: [jog("b23", "F", { camisa: 23 }), jog("b2", "D", { camisa: 2 })], cpuFormacao: "4-3-3", cpuVagas: cpuXI.map((p) => p.id), cpuSubs: 0 }; };

  await check("QA-01: o adversário sai na ponte com a formação, 11 por vaga, banco e camisas", () => {
    const lm = partida();
    const adv = G.ponteAdversario(lm);
    assert.strictEqual(adv.formacao, "4-3-3");
    assert.strictEqual(adv.titulares.length, 11);
    assert.strictEqual(new Set(adv.titulares.map((p) => p.id)).size, 11);
    assert.deepStrictEqual(adv.titulares.map((p) => p.camisa), [1, 22, 3, 15, 16, 8, 17, 20, 7, 19, 21]);
    assert.deepStrictEqual(adv.banco.map((p) => p.camisa), [23, 2]);
  });

  await check("QA-03 (CPU): substituição troca o ID e a camisa só na vaga de quem saiu", () => {
    const lm = partida();
    lm.cpuXI[9].status = "contundido"; // o centroavante (vaga 10) se machuca
    E.PARIDADE_CPU.tecnico = true;
    const lances = F.substituicoesDaCpu(lm, 30, false, 5);
    assert.strictEqual(lances.length, 1);
    const adv = G.ponteAdversario(lm);
    assert.strictEqual(adv.titulares[9].id, "b23");
    assert.strictEqual(adv.titulares[9].camisa, 23);
    assert.strictEqual(adv.titulares.filter((p) => p.camisa === 23).length, 1, "a 23 aparece uma vez");
    assert.deepStrictEqual(adv.titulares.filter((_, i) => i !== 9).map((p) => p.id), partida().cpuVagas.filter((_, i) => i !== 9), "as demais vagas não mudam");
  });

  await check("QA-04: expulsão no meio da linha — 10 peças, a vaga fica vazia e os vizinhos não andam; o motor segue com o XI sem o expulso", () => {
    const lm = partida();
    A.registrarExpulsoes(lm, [], ["c3"]); // um zagueiro
    assert.strictEqual(lm.cpuXI.length, 10, "o motor usa o XI sem o expulso (como antes)");
    const adv = G.ponteAdversario(lm);
    assert.strictEqual(adv.titulares.length, 11);
    assert.strictEqual(adv.titulares[2], null, "vaga do expulso vazia");
    assert.strictEqual(adv.titulares.filter(Boolean).length, 10);
    assert.deepStrictEqual([adv.titulares[1].id, adv.titulares[3].id], ["c2", "c4"], "vizinhos no lugar");
    // Retomada de checkpoint: o mesmo estado clonado dá as mesmas vagas.
    const retomada = structuredClone(lm);
    assert.deepStrictEqual(G.ponteAdversario(retomada), adv);
    // Substituição depois da expulsão continua acertando a vaga certa.
    E.PARIDADE_CPU.tecnico = true;
    lm.cpuXI.find((p) => p.id === "c10").status = "contundido";
    F.substituicoesDaCpu(lm, 60, false, 5);
    const depois = G.ponteAdversario(lm);
    assert.strictEqual(depois.titulares[2], null);
    assert.strictEqual(depois.titulares[9].id, "b23");
  });

  await check("QA-10: base convocada pela CPU para o jogo recebe número livre no clube dela, distinto de todos", () => {
    const C = {
      clubId: "meu", squad: [jog("m1", "G")],
      leagueSquads: { cpu: grupos.map((g, i) => jog(`e${i + 1}`, g)) },
      basesCpu: { cpu: [jog("eb1", "M")] },
    };
    const convocado = jog("cpubase_x", "D");
    const cpuXI = [...C.leagueSquads.cpu.slice(0, 10), convocado];
    A.camisasDoJogo(C, "cpu", cpuXI, []);
    const todos = [...C.leagueSquads.cpu, ...C.basesCpu.cpu, convocado];
    assert.ok(todos.every((p) => Number.isInteger(p.camisa) && p.camisa > 0));
    assert.strictEqual(new Set(todos.map((p) => p.camisa)).size, todos.length);
    // Incumbentes não mudam se a convocação for outra no próximo jogo.
    const antes = C.leagueSquads.cpu.map((p) => p.camisa);
    A.camisasDoJogo(C, "cpu", C.leagueSquads.cpu.slice(0, 11), []);
    assert.deepStrictEqual(C.leagueSquads.cpu.map((p) => p.camisa), antes);
    assert.strictEqual(C.squad[0].camisa, 1, "o seu elenco também é numerado");
  });

  await check("Partida sem as vagas (criada antes desta versão): o adversário sai pelo XI na ordem dele, sem quebrar", () => {
    const lm = partida();
    delete lm.cpuVagas; delete lm.cpuFormacao;
    const adv = G.ponteAdversario(lm);
    assert.strictEqual(adv.formacao, null);
    assert.strictEqual(adv.titulares.length, 11);
    A.registrarExpulsoes(lm, [], ["c5"]);
    assert.strictEqual(G.ponteAdversario(lm).titulares.length, 10);
  });

  await check("Etapa 3 — ritmo do bloco: 4 s em 1×, 2 s em 2×; pausa e retomada seguem da fração jogada; trocar a velocidade reprograma o resto", async () => {
    const J = await motor("jogo");
    const S = await motor("semana");
    const timers = [];
    S.definirAmbiente({ agendar: (fn, ms) => { timers.push(ms); return timers.length; }, cancelar: () => {}, modoPonte: () => false });
    const realNow = Date.now;
    let agora = 1_000_000;
    Date.now = () => agora;
    try {
      const lm = { ...partida(), chunkIndex: 1, speed: 1, events: [], paused: false, finished: false };
      E.definirPartida(lm);
      J.scheduleNextChunk();
      assert.strictEqual(timers.at(-1), 4000);
      assert.strictEqual(lm.blocoIniciadoEm, agora);
      agora += 1000;
      J.pauseLiveMatch();
      assert.strictEqual(lm.blocoDecorrido, 1000, "a pausa guarda o quanto do bloco já passou");
      agora += 50_000; // fica pausado um tempão
      J.resumeLiveMatch();
      assert.strictEqual(timers.at(-1), 3000, "retoma com o resto do bloco");
      assert.strictEqual(lm.blocoIniciadoEm, agora - 1000, "a cena continua da mesma fração");
      agora += 1000; // metade do bloco
      lm.speed = 2;
      J.ajustarRitmoDoBloco();
      assert.strictEqual(timers.at(-1), 1000, "em 2×, a metade que falta dura 1 s");
      assert.strictEqual(lm.msBloco, 2000);
      assert.strictEqual(agora - lm.blocoIniciadoEm, 1000, "na mesma fração (metade)");
      // Desligado (cópias congeladas): o ritmo de antes.
      E.CAMPO.ativo = false;
      lm.timerId = null;
      J.scheduleNextChunk();
      assert.strictEqual(timers.at(-1), 450);
    } finally {
      E.CAMPO.ativo = true;
      Date.now = realNow;
      E.definirPartida(null);
    }
  });

  await check("Etapa 4 — fila de lances: retoma do ponto, 2× encurta o resto, um lance depois do outro e só então o bloco seguinte; pular limpa tudo", async () => {
    const J = await motor("jogo");
    const S = await motor("semana");
    const timers = [];
    S.definirAmbiente({ agendar: (fn, ms) => { timers.push({ fn, ms }); return timers.length; }, cancelar: () => {}, modoPonte: () => false });
    const realNow = Date.now;
    let agora = 2_000_000;
    Date.now = () => agora;
    let seguiu = 0;
    try {
      const lances = [
        { id: "2:10", bloco: 2, tipo: "gol", meu: true, convertido: true, eventos: [10], ms: { 1: 3000, 2: 1800 } },
        { id: "2:11", bloco: 2, tipo: "ataque", meu: false, convertido: false, eventos: [11], ms: { 1: 1800, 2: 900 } },
      ];
      const lm = { ...partida(), chunkIndex: 3, speed: 1, events: [], paused: true, finished: false, lances,
        apresentacao: { bloco: 2, ids: ["2:10", "2:11"], atual: 0, desde: null, decorrido: 1000, ms: 3000 }, goalHighlightOnDone: () => { seguiu++; } };
      E.definirPartida(lm);
      J.resumeLiveMatch();
      assert.strictEqual(timers.at(-1).ms, 2000, "retoma o lance com o que falta (não agenda bloco)");
      assert.strictEqual(lm.apresentacao.desde, agora - 1000);
      agora += 500;
      lm.speed = 2;
      J.ajustarRitmoDoBloco();
      assert.strictEqual(lm.apresentacao.ms, 1800);
      assert.strictEqual(timers.at(-1).ms, 900, "metade do gol em 2× = 0,9 s");
      J.pauseLiveMatch();
      assert.deepStrictEqual([lm.apresentacao.desde, lm.apresentacao.decorrido, lm.goalHighlightTimer], [null, 900, null], "pausa congela, sem temporizador");
      J.resumeLiveMatch();
      timers.at(-1).fn();
      assert.deepStrictEqual([lm.apresentacao.atual, timers.at(-1).ms, seguiu], [1, 900, 0], "o próximo lance, na velocidade atual");
      timers.at(-1).fn();
      assert.deepStrictEqual([lm.apresentacao, seguiu], [null, 1], "fim da fila: só então segue o jogo");
      // Pular no meio de uma fila: nada pendente.
      lm.apresentacao = { bloco: 5, ids: ["2:10"], atual: 0, desde: agora, decorrido: null, ms: 1800 };
      lm.goalHighlightOnDone = () => { seguiu++; };
      lm.chunkIndex = 6;
      J.skipLiveMatch();
      assert.deepStrictEqual([lm.apresentacao, lm.goalHighlightOnDone, seguiu], [null, null, 1]);
    } finally {
      Date.now = realNow;
      E.definirPartida(null);
    }
  });

  await check("QA-13: montar os lances não consome o sorteio do jogo (o resultado com e sem apresentação é o mesmo)", async () => {
    const D = await motor("destaques");
    const real = Math.random;
    let chamadas = 0;
    Math.random = () => { chamadas++; return real(); };
    try {
      D.montarLances([{ type: "gol", mine: true }, { type: "defesa", mine: false }, { type: "amarelo", mine: true }, { type: "penalty_awarded", mine: false }, { type: "penalty_missed", mine: false }], { bloco: 1, semente: "a|b|1|liga", primeiroIndice: 0 });
    } finally { Math.random = real; }
    assert.strictEqual(chamadas, 0);
  });

  console.log(`\n${n - failed}/${n} ok`);
  if (failed) process.exit(1);
})();
