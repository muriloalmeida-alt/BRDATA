// SEMANA-001 (R01, D1 — relógio diário, 16/12/2026): a semana sem jogo em
// etapas com dia e período (motor/semana.js ETAPAS_DA_SEMANA) e o comando
// avancarAte da ponte (motor/jogo.js + motor/dia.js). Sem navegador.
//   1) Equivalência: a semana inteira de uma vez (runCalendarOffWeek) e a
//      mesma semana etapa por etapa dão o MESMO save (mesmo sorteio).
//   2) Avançar um dia: roda só as etapas até amanhã de manhã; o relógio
//      anda e não volta.
//   3) Prazo: a decisão aberta ganha prazo de 7 dias; o avanço para no
//      prazo (uma vez), "deixar para depois" empurra 7 dias; nada expira.
//   4) Amistoso obrigatório: o avanço para no sábado e trava até o jogo.
//   5) Semana de jogo: o relógio corre até o domingo e para no jogo; daí
//      não avança.
//   6) Decisão nova (proposta recebida) para o avanço na etapa do mercado.
//   7) Save antigo / relógio de outra semana: segunda de manhã.
//   8) Carimbo: notícias e avisos novos ganham a data do relógio.
// Uso: node tests/unit/test_motor_dia.js
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const vm = require("vm");
const { pathToFileURL } = require("url");
const ROOT = path.resolve(__dirname, "../..");
globalThis.window = globalThis;
Date.now = () => 1794000000000; // hora fixa: o save é comparado inteiro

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
const aleatorio = Math.random;

(async () => {
  vm.runInThisContext(fs.readFileSync(path.join(ROOT, "public/js/data.js"), "utf8"));
  const v2 = await imp("v2.js");
  const estado = await imp("estado.js");
  const semana = await imp("semana.js");
  const dia = await imp("dia.js");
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
    // INICIO-NOTICIAS-001: estes casos testam as paradas do relógio; a
    // comissão responde as rotinas do diário (testado em test_motor_diario).
    C.diario = { desde: null, temas: {}, dias: [], delegar: true };
    return C;
  };
  const semanaSemJogo = (C, desde = C.calendar.idx) => C.calendar.weeks.findIndex((w, i) => i >= desde && !w.r && !(C.calendar.friendlies || []).some((f) => f.wi === i && !f.played));
  // Tira datas de hora real e ids sorteados da comparação.
  const limpar = (C) => JSON.parse(JSON.stringify(C, (k, v) => (k === "ts" || k === "id" && typeof v === "string" && /^ntf_/.test(v) ? undefined : v)));

  await check("Equivalência: semana inteira e etapa por etapa dão o mesmo save (6 semanas, 3 sementes)", async () => {
    for (const seed of [3, 11, 29]) {
      const A = limpar(await (async () => {
        const C = await nova(seed);
        let feitas = 0;
        for (let k = C.calendar.idx; feitas < 6 && k < C.calendar.weeks.length; ) {
          const w = C.calendar.weeks[C.calendar.idx];
          if (w.r) break;
          (C.calendar.friendlies || []).forEach((f) => { if (f.wi === C.calendar.idx) f.played = true; });
          semear(seed * 1000 + feitas);
          semana.runCalendarOffWeek(); feitas++;
          k = C.calendar.idx;
        }
        return C;
      })());
      const B = limpar(await (async () => {
        const C = await nova(seed);
        let feitas = 0;
        while (feitas < 6) {
          const w = C.calendar.weeks[C.calendar.idx];
          if (w.r) break;
          (C.calendar.friendlies || []).forEach((f) => { if (f.wi === C.calendar.idx) f.played = true; });
          semear(seed * 1000 + feitas);
          let r;
          do { r = semana.rodarProximaEtapa(); assert.ok(r); if (!r.fim) assert.strictEqual(C.relogioDia.feitos, semana.ETAPAS_DA_SEMANA.indexOf(r.etapa) + 1); } while (!r.fim);
          feitas++;
        }
        return C;
      })());
      assert.ok(A.calendar.idx > 0);
      const dif = (a, b, p = "") => { if (JSON.stringify(a) === JSON.stringify(b)) return null; if (a && b && typeof a === "object") { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { const d = dif(a[k], b[k], p + "." + k); if (d) return d; } } return `${p}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`.slice(0, 300); };
      assert.ok(!dif(B, A), `semente ${seed}: ${dif(B, A)}`);
      assert.strictEqual(B.relogioDia, undefined, "semana fechada não deixa relógio no save");
    }
  });

  await check("Avançar um dia: só as etapas até amanhã de manhã; o relógio anda e não volta", async () => {
    const C = await nova(); const P = v2.criarPonte(); ponteMod.ponte.pronta = true;
    C.calendar.idx = semanaSemJogo(C, 2);
    const r0 = dia.relogio(C);
    assert.deepStrictEqual([r0.dia, r0.per, r0.feitos], [0, 0, 0]);
    const r1 = await P.avancarAte("dia");
    assert.ok(r1.ok, JSON.stringify(r1));
    // Segunda de manhã (treino) rodou; terça de manhã: ainda não as obras (terça à tarde).
    // DIARIO-RITMO-004: "Um dia" passa direto pelos dias sem decisão
    // (entrada livre) e chega de manhã ao próximo dia com decisão.
    if (!r1.pausa) {
      assert.ok(r1.relogio.dia >= 1 && r1.relogio.per === 0, JSON.stringify(r1.relogio));
      const diario = await imp("diario.js");
      const chegou = diario.entradaDe(C, r1.relogio.data);
      assert.ok(chegou && (!chegou.livre || chegou.jogo || r1.relogio.dia === 6), JSON.stringify(chegou && chegou.decisao));
      for (let k = 1; k < r1.relogio.dia; k++) assert.ok(diario.entradaDe(C, dia.somarDias(r0.data, k)).livre, `dia ${k} não era livre`);
      assert.ok(semana.etapasFeitas() >= 1);
    }
    const r2 = await P.avancarAte("dia");
    assert.ok(r2.ok);
    assert.ok(dia.posicao(r2.relogio.dia, r2.relogio.per) > dia.posicao(r1.relogio.dia, r1.relogio.per) || r2.pausa);
    assert.strictEqual(r2.relogio.data > r1.relogio.data || r2.relogio.data === r1.relogio.data, true);
  });

  await check("Prazo: decisão aberta tem 7 dias; o avanço para no prazo uma vez; adiar empurra 7 dias; nada expira", async () => {
    const C = await nova(); const P = v2.criarPonte(); ponteMod.ponte.pronta = true;
    C.calendar.idx = semanaSemJogo(C, 2);
    // Janela fechada (nenhuma proposta nova no caminho).
    C.calendar.weeks.forEach((w) => { w.j = 0; });
    await P.garantirDia(); // o diário de hoje já existe (rotina, delegável)
    const p = C.squad[3];
    C.pendingOffer = { playerId: p.id, playerName: p.name, clubId: "x", clubName: "Clube X", fee: 1_000_000, round: C.currentRound };
    const hoje = dia.relogio(C).data;
    const r1 = await P.avancarAte("data", { data: dia.somarDias(hoje, 13) });
    assert.ok(r1.ok, JSON.stringify(r1));
    const chave = `oferta:${p.id}:x`;
    assert.strictEqual(r1.pausa && r1.pausa.tipo, "prazo", JSON.stringify(r1.pausa));
    assert.strictEqual(r1.pausa.chave, chave);
    assert.strictEqual(r1.relogio.data, dia.somarDias(hoje, 7));
    assert.ok(C.pendingOffer, "a proposta não expira");
    // LACUNAS-001 (G1): o prazo tem hora (fim do período em que a decisão
    // apareceu: segunda de manhã = 12h) e o relógio para nesse período.
    assert.strictEqual(C.prazos[chave], `${dia.somarDias(hoje, 7)}T12`);
    assert.deepStrictEqual([r1.relogio.dia, r1.relogio.per], [0, 0]);
    const a = await P.adiarDecisao(chave);
    assert.ok(a.ok); assert.strictEqual(a.prazo, `${dia.somarDias(hoje, 14)}T12`);
    const r2 = await P.avancarAte("data", { data: dia.somarDias(hoje, 13) });
    assert.ok(r2.ok);
    assert.ok(!r2.pausa || r2.pausa.tipo !== "prazo", JSON.stringify(r2.pausa));
    assert.ok(C.pendingOffer);
    // LACUNAS-001 (G2): o registro único acompanha a decisão.
    const oc = () => (C.ocorrencias || []).filter((o) => o.chave === chave);
    assert.strictEqual(oc().length, 1, JSON.stringify(C.ocorrencias));
    assert.deepStrictEqual([oc()[0].estado, oc()[0].venceu, oc()[0].adiamentos, oc()[0].nivel], ["aberta", true, 1, "decisao"]);
    // Respondida, o prazo sai.
    C.pendingOffer = null;
    await P.avancarAte("dia");
    assert.ok(!C.prazos || !C.prazos[chave]);
    assert.strictEqual(oc()[0].estado, "decidida");
  });

  await check("G1: prazo com hora (lerPrazo, montarPrazo, prazoChegou; prazo antigo vale 22h)", async () => {
    assert.deepStrictEqual(dia.lerPrazo("2026-07-27T18"), { data: "2026-07-27", per: 1, hora: 18 });
    assert.deepStrictEqual(dia.lerPrazo("2026-07-27"), { data: "2026-07-27", per: 2, hora: 22 });
    assert.strictEqual(dia.montarPrazo("2026-07-27", 2), "2026-07-27T22");
    assert.ok(dia.prazoChegou("2026-07-27T18", "2026-07-27", 1));
    assert.ok(!dia.prazoChegou("2026-07-27T18", "2026-07-27", 0));
    assert.ok(dia.prazoChegou("2026-07-26T22", "2026-07-27", 0));
    const C = { prazos: { a: "2026-07-27" } };
    assert.strictEqual(dia.adiarPrazo(C, "a", "2026-07-20"), "2026-08-03T22");
  });

  await check("G6: a promessa de minutos fecha no apito final do jogo da liga (cumprida e quebrada)", async () => {
    const C = await nova(); v2.criarPonte(); ponteMod.ponte.pronta = true;
    const fech = await imp("fechamento.js");
    const r = C.currentRound;
    const [a, b] = C.squad;
    a.appsSeason = 5; a.promessaMinutos = { jogos: 3, desde: r - 2, ate: r + 3, apps0: 2, temporada: C.seasonYear };
    b.appsSeason = 1; b.promessaMinutos = { jogos: 3, desde: r - 5, ate: r, apps0: 0, temporada: C.seasonYear };
    const ma = a.morale == null ? 70 : a.morale, mb = b.morale == null ? 70 : b.morale;
    fech.finishRoundTail(r, [], null, JSON.parse(JSON.stringify(C.standings || {})));
    assert.strictEqual(C.currentRound, r + 1);
    assert.ok(!a.promessaMinutos && !b.promessaMinutos, "as duas fecharam sem o relógio andar");
    assert.ok(a.morale > ma && b.morale < mb, `moral ${ma}->${a.morale} e ${mb}->${b.morale}`);
    const h = C.promessasHistorico.map((x) => x.resultado).sort();
    assert.deepStrictEqual(h, ["cumprida", "quebrada"]);
    assert.ok((C.notifications || []).some((n) => /promessa de minutos cumprida/.test(n.text)));
  });

  await check("Amistoso obrigatório: para no sábado e trava até ser jogado", async () => {
    const C = await nova(); const P = v2.criarPonte(); ponteMod.ponte.pronta = true;
    C.calendar.weeks.forEach((w) => { w.j = 0; });
    const wi = C.calendar.weeks.findIndex((w, i) => !w.r && i > 1);
    C.calendar.idx = wi;
    C.calendar.friendlies = [{ wi, optional: false, opp: null, invites: [], played: false }];
    let r;
    for (let k = 0; k < 10; k++) { r = await P.avancarAte("evento"); if (r.pausa && r.pausa.tipo === "amistoso") break; }
    assert.strictEqual(r.pausa.tipo, "amistoso", JSON.stringify(r));
    assert.deepStrictEqual([r.relogio.dia, r.relogio.per], [5, 1]);
    assert.strictEqual(C.calendar.idx, wi);
    const r2 = await P.avancarAte("evento");
    assert.strictEqual(r2.ok, false); assert.strictEqual(r2.motivo, "amistoso");
    assert.strictEqual(semana.etapasFeitas(), 5, "o fechamento da semana espera o amistoso");
  });

  await check("Semana de jogo: o relógio corre até domingo e para no jogo; dali não avança", async () => {
    const C = await nova(); const P = v2.criarPonte(); ponteMod.ponte.pronta = true;
    C.calendar.idx = C.calendar.weeks.findIndex((w) => w.r === C.currentRound);
    const r1 = await P.avancarAte("dia");
    assert.ok(r1.ok); assert.deepStrictEqual([r1.relogio.dia, r1.relogio.per], [1, 0]);
    const r2 = await P.avancarAte("partida");
    assert.ok(r2.ok); assert.strictEqual(r2.pausa.tipo, "partida");
    assert.deepStrictEqual([r2.relogio.dia, r2.relogio.per], [6, 1]);
    const r3 = await P.avancarAte("evento");
    assert.strictEqual(r3.ok, false); assert.strictEqual(r3.motivo, "partida");
  });

  await check("Decisão nova (proposta recebida no mercado de quarta) para o avanço", async () => {
    const C = await nova(5); const P = v2.criarPonte(); ponteMod.ponte.pronta = true;
    C.calendar.idx = semanaSemJogo(C, 2);
    C.calendar.friendlies = [];
    // A etapa do mercado (quarta de manhã) chama os acordos: o gancho do
    // teste deixa uma proposta recebida nessa hora.
    const orig = semana.ganchos.efetivarAcordos;
    const p = C.squad[2];
    semana.ganchos.efetivarAcordos = () => { C.pendingOffer = { playerId: p.id, playerName: p.name, clubId: "y", clubName: "Clube Y", fee: 2_000_000, round: C.currentRound }; };
    try {
      const r = await P.avancarAte("partida");
      assert.ok(r.ok, JSON.stringify(r));
      assert.strictEqual(r.pausa.tipo, "decisao", JSON.stringify(r.pausa));
      assert.strictEqual(r.pausa.rota, "/mercado/oferta");
      assert.deepStrictEqual([r.relogio.dia, r.relogio.per], [2, 0]);
      assert.strictEqual(C.prazos[r.pausa.chave], dia.montarPrazo(dia.somarDias(r.relogio.data, 7), r.relogio.per));
    } finally { semana.ganchos.efetivarAcordos = orig; }
  });

  await check("Save antigo e relógio de outra semana: segunda de manhã", async () => {
    const C = await nova();
    delete C.relogioDia;
    assert.deepStrictEqual([dia.relogio(C).dia, dia.relogio(C).per], [0, 0]);
    C.relogioDia = { ano: C.calendar.year, wi: C.calendar.idx + 3, feitos: 4, dia: 4, per: 1 };
    assert.deepStrictEqual([dia.relogio(C).dia, dia.relogio(C).feitos], [0, 0]);
    assert.strictEqual(semana.etapasFeitas(), 0);
    const seg = dia.relogio(C).segunda;
    assert.match(seg, /^\d{4}-\d{2}-\d{2}$/);
    assert.strictEqual(dia.diaDaSemana(seg), 0, "a semana do calendário começa na segunda");
    assert.match(dia.rotuloData(seg), /^Segunda, \d+ de /);
  });

  await check("Carimbo: notícias e avisos novos ganham a data e o período do relógio", async () => {
    const C = await nova();
    C.newsFeed = [{ texto: "velha", dt: "2020-01-01", pe: 0 }];
    C.newsFeed.unshift({ texto: "nova", mine: true });
    C.notifications = [{ text: "aviso", type: "lesao" }];
    C.relogioDia = { ano: C.calendar.year, wi: C.calendar.idx, feitos: 0, dia: 2, per: 1 };
    assert.strictEqual(dia.carimbar(C), 2);
    assert.strictEqual(C.newsFeed[0].dt, dia.somarDias(dia.relogio(C).segunda, 2));
    assert.strictEqual(C.newsFeed[0].pe, 1);
    assert.strictEqual(C.newsFeed[1].dt, "2020-01-01");
    assert.strictEqual(dia.nivelDoAviso(C.notifications[0]), "atencao");
  });

  Math.random = aleatorio;
  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
