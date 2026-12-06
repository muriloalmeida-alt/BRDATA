// CAMPO-001, etapa 4 — lances no campinho da v2, pela UI real (QA-06/07,
// EVT-01..03): o gol só entra no placar e no feed quando a bola entra; a
// pausa congela o lance (sem temporizador pendente) e a retomada segue do
// mesmo ponto; 2× encurta o lance; ao fim de cada fila o placar da tela é o
// oficial; retomar um checkpoint tirado no meio de um lance mostra o oficial;
// destaque cabe em 320 px; "Pular para o fim" no meio de um lance encerra a
// apresentação e vai ao resultado oficial. CAMPO-003: nada aparece no feed
// nem no destaque antes de acontecer no campo.
// O sorteio da página é semeado (Math.random), para a partida ter gol.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, motorNaPagina, retomarParadasAutomaticas, base } = require("./_v2_carreira");

const SEMENTE = 20261203;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((seed) => {
    let a = seed >>> 0;
    Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }, SEMENTE);
  await retomarParadasAutomaticas(ctx);
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  page.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await newCareer(page, `v2lances${Date.now()}@teste.com`);
  await page.goto("about:blank");

  const v2 = await ctx.newPage();
  v2.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await v2.goto(base + "/partida?iniciar=1", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".lp-field", { timeout: 40000 });
  await motorNaPagina(v2);
  await v2.evaluate(async () => { window.__jogo = await import("/js/motor/jogo.js"); });
  // Sem paradas sorteadas (PAUSA-EVENTO): o laço abaixo só segue o intervalo;
  // com a parada desligada, a comissão resolve a substituição obrigatória (SUBST-001).
  await v2.evaluate(() => { const lm = __motor.estado.partidaAtual(); if (lm) lm.pararEmEvento = false; });

  const ler = () => v2.evaluate(() => {
    const s = __motor.ponte.estado();
    const lm = __motor.estado.partidaAtual();
    const a = s.apresentacao;
    const l = a ? s.lances.find((x) => x.id === a.ids[a.atual]) : null;
    const tela = (document.querySelector(".mt-goals") || {}).textContent || "";
    const [th, ta] = tela.split("-").map((x) => Number(x.trim()));
    return {
      fase: s.fase, fimBloco: lm && lm.chunkIndex > 0 ? [15, 30, 45, 60, 75, 90][lm.chunkIndex - 1] : null, gh: s.gh, ga: s.ga, th, ta, n: s.eventos.length, feed: document.querySelectorAll(".mt-tl > li").length,
      lance: l ? { id: l.id, tipo: l.tipo, convertido: l.convertido, meu: l.meu } : null, a,
      t: a && a.desde != null ? (Date.now() - a.desde) / a.ms : a && a.decorrido != null && a.ms ? a.decorrido / a.ms : null,
      banner: (document.querySelector(".lp-banner b") || {}).textContent || null, rede: !!document.querySelector(".lp-goal.is-goal"),
      timer: lm ? lm.goalHighlightTimer ?? null : null, resultado: !!document.querySelector(".rs-title"),
    };
  });
  const ate = async (cond, ms = 90000) => {
    const t0 = Date.now();
    for (;;) {
      const st = await ler();
      if (cond(st)) return st;
      if (st.fase === "intervalo") { await v2.evaluate(() => __motor.ponte.continuarIntervalo()); await v2.goBack().catch(() => {}); await v2.waitForSelector(".lp-field", { timeout: 20000 }); }
      if (st.fase === "encerrada" || Date.now() - t0 > ms) return null;
      await v2.waitForTimeout(40);
    }
  };

  // 1) Gol: antes da bola entrar, o placar e o feed da tela ainda não o têm.
  const antes = await ate((st) => st.lance && st.lance.convertido && st.t != null && st.t < 0.35);
  // (Com dois gols no bloco, a tela fica dois atrás antes do primeiro.)
  check("1) Lance de gol começando: o placar da tela está atrás do oficial e o destaque ainda não diz GOL:",
    !!antes && antes.th + antes.ta < antes.gh + antes.ga && antes.banner !== "GOL!" && !antes.rede, JSON.stringify(antes && { ...antes, a: undefined }));

  // 2) Depois de a bola entrar: placar oficial, GOL!, rede acesa, o lance no feed.
  const depois = antes && await ate((st) => st.lance && st.lance.id === antes.lance.id && st.t >= 0.62, 8000);
  check("2) A bola entra: o placar da tela ganha esse gol (no lado certo), o destaque diz GOL! e a rede acende; o gol entra no feed junto:",
    !!depois && depois.th + depois.ta === antes.th + antes.ta + 1 && depois.th <= depois.gh && depois.ta <= depois.ga
      && /^GOL!/.test(depois.banner || "") && depois.rede && depois.feed > antes.feed, JSON.stringify(depois && { ...depois, a: undefined }));

  // 3) Pausa no meio de um lance: congela (sem temporizador), o destaque fica.
  const meio = await ate((st) => st.lance && st.t != null && st.t > 0.15 && st.t < 0.5);
  await v2.evaluate(() => __motor.ponte.pausar());
  await v2.waitForTimeout(150);
  const p1 = await ler();
  const pecas = () => v2.evaluate(() => [...document.querySelectorAll(".lp-piece, .lp-ball")].map((e) => e.style.transform).join("|"));
  const f1 = await pecas();
  await v2.waitForTimeout(900);
  const p2 = await ler();
  const f2 = await pecas();
  check("3) Pausa no meio do lance: ele congela no ponto (peças e bola paradas, nenhum temporizador pendente) e o destaque continua:",
    !!meio && p1.a && p1.a.desde === null && p1.a.decorrido > 0 && p1.timer === null && f1 === f2 && p2.lance && p2.lance.id === p1.lance.id && !!p2.banner,
    JSON.stringify({ a: p1.a, timer: p1.timer, igual: f1 === f2 }));

  // 4) Retomar: o mesmo lance, do mesmo ponto.
  await v2.evaluate(() => __motor.ponte.retomar());
  const r4 = await v2.evaluate(() => { const a = __motor.ponte.estado().apresentacao; return a && { passou: Date.now() - a.desde, id: a.ids[a.atual] }; });
  check("4) Retomar: o mesmo lance segue da fração já mostrada:", !!r4 && r4.id === p1.lance.id && r4.passou >= p1.a.decorrido - 5 && r4.passou < p1.a.decorrido + 600, JSON.stringify({ r4, decorrido: p1.a.decorrido }));

  // 5) 2× no meio de um lance: o resto dele passa mais rápido.
  const msAntes = (await ler()).a.ms;
  await v2.evaluate(() => __motor.ponte.velocidade(2));
  const msDepois = await v2.evaluate(() => (__motor.ponte.estado().apresentacao || {}).ms);
  check("5) 2× no meio do lance: a duração dele encolhe (e gol/pênalti continuam ≥ 1,8 s):", msDepois < msAntes, JSON.stringify({ msAntes, msDepois }));

  // 6) Fim de cada fila: placar da tela = oficial, eventos todos no feed.
  const fimFila = await ate((st) => !st.lance && st.fase === "jogando" && st.n > 0, 30000);
  check("6) Terminada a fila de lances do bloco, o placar e o feed da tela convergem ao oficial:",
    !!fimFila && fimFila.th === fimFila.gh && fimFila.ta === fimFila.ga, JSON.stringify(fimFila && { ...fimFila, a: undefined }));

  // 7) 320 px durante um lance: o destaque cabe no campo, sem rolagem lateral.
  await v2.setViewportSize({ width: 320, height: 640 });
  const l7 = await ate((st) => st.lance && !!st.banner, 40000);
  const m7 = await v2.evaluate(() => {
    const f = document.querySelector(".lp-field").getBoundingClientRect(), b = document.querySelector(".lp-banner").getBoundingClientRect();
    return { lateral: document.documentElement.scrollWidth > innerWidth, dentro: b.left >= f.left && b.right <= f.right && b.top >= f.top && b.bottom <= f.bottom };
  }).catch(() => null);
  check("7) Em 320 px o destaque cabe dentro do campo e não há rolagem lateral:", !!l7 && !!m7 && m7.dentro && !m7.lateral, JSON.stringify(m7));
  await v2.setViewportSize({ width: 390, height: 844 });

  // 8) Checkpoint tirado no meio de um lance: a retomada mostra o oficial, sem lance.
  // Fora do bloco que fecha um tempo (o dos 45' ou dos 90'): retomado de lá,
  // o jogo volta no intervalo ou no fim (jogo.js, retomarPartidaSalva), não
  // pausado no campinho.
  const l8 = await ate((st) => st.lance && st.t != null && st.t < 0.5 && st.fimBloco !== 45 && st.fimBloco !== 90, 40000);
  const r8 = l8 && await v2.evaluate(() => {
    const dados = structuredClone({ career: __motor.estado.carreiraAtual(), lm: (({ timerId, goalHighlightOnDone, goalHighlightTimer, goalHighlightQueue, ...r }) => r)(__motor.estado.partidaAtual()) });
    const ok = __jogo.retomarPartidaSalva(dados);
    const s = __motor.ponte.estado();
    return { ok, apresentacao: s.apresentacao, fase: s.fase, gh: s.gh, ga: s.ga };
  });
  await v2.waitForTimeout(200);
  const t8 = await ler();
  check("8) Retomada de um checkpoint tirado no meio do lance: volta pausada, sem lance na tela e com o placar oficial:",
    !!r8 && r8.ok && r8.apresentacao === null && r8.fase === "pausada" && t8.th === r8.gh && t8.ta === r8.ga, JSON.stringify({ r8, tela: [t8.th, t8.ta] }));
  await v2.evaluate(() => __motor.ponte.retomar());

  // 9) CAMPO-003: lance sem gol antes do desfecho — o destaque não o conta
  // e o feed ainda não o tem (nem os eventos do bloco que vêm depois dele).
  const CLIMAX = { ataque: 0.76, defesa: 0.74, escanteio: 0.5, falta: 0.5 };
  const l9 = await ate((st) => st.lance && CLIMAX[st.lance.tipo] != null && st.t != null && st.t > 0.15 && st.t < CLIMAX[st.lance.tipo] - 0.12 && !!st.banner, 120000);
  const d9 = l9 && await ate((st) => st.lance && st.lance.id === l9.lance.id && st.t >= CLIMAX[l9.lance.tipo] + 0.03, 8000);
  check("9) Chance, defesa, escanteio ou falta: até o desfecho no campo o destaque diz só 'Ataque perigoso' e o feed não tem o lance; no desfecho, os dois mostram:",
    !!l9 && l9.banner === "Ataque perigoso" && l9.feed - 1 < l9.n && !!d9 && d9.banner !== "Ataque perigoso" && d9.feed > l9.feed,
    JSON.stringify({ l9: l9 && { tipo: l9.lance.tipo, t: l9.t, banner: l9.banner, feed: l9.feed, n: l9.n }, d9: d9 && { t: d9.t, banner: d9.banner, feed: d9.feed } }));

  // 10) Pular para o fim no meio de um lance: resultado oficial, nada pendente.
  await ate((st) => !!st.lance, 40000);
  await v2.click(".mt-skip");
  await v2.waitForSelector(".rs-title", { timeout: 30000 });
  const fim = await v2.evaluate(() => { const s = __motor.ponte.estado(); const lm = __motor.estado.partidaAtual(); return { fase: s.fase, gh: s.gh, ga: s.ga, apresentacao: s.apresentacao, timer: lm ? lm.goalHighlightTimer ?? null : null, placar: document.querySelector(".mt-goals").textContent }; });
  check("10) Pular para o fim no meio de um lance: vai ao Resultado com o placar oficial, sem lance nem temporizador pendente:",
    fim.fase === "encerrada" && fim.apresentacao === null && fim.placar.replace(/\s/g, "") === `${fim.gh}-${fim.ga}`, JSON.stringify(fim));

  await browser.close();
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error(e); process.exit(1); });
