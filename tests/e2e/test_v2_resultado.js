// Carreira 2.0 — Entrega A4 (Resultado, pós-jogo e ligação do Pré-jogo).
// Pela UI real: Pré-jogo → Iniciar partida abre a Partida da v2; o voltar do
// sistema no meio do jogo pergunta (Continuar jogando / Sair e simular o
// resto = "Pular para o fim"); Resultado com título pelo placar e gols; Ver
// lances e Ver tabela voltam ao Resultado; Continuar segue o pós-jogo nas
// telas da v2 (fase 4) e, ao terminar, volta ao Início já na rodada
// seguinte; 360 px.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { retomarParadasAutomaticas, newCareer, noMotor, iniciarPeloPreJogo } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await retomarParadasAutomaticas(ctx); // PAUSA-EVENTO: lesão/expulsão sua para o jogo
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  page.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  const base = "http://localhost:8787";

  const email = `v2rs${Date.now()}@teste.com`;
  // Conta e carreira pelo motor da v2 (sem a tela antiga), já na rodada 1.
  await newCareer(page, email);
  const before = await noMotor(page, ({ CAREER }) => ({ round: CAREER.currentRound, me: CAREER.clubName }));
  await page.goto("about:blank");

  const v2 = await ctx.newPage();
  // 1) Pré-jogo → Iniciar partida (v2); voltar no meio do jogo pergunta.
  await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home", { timeout: 15000 });
  await v2.click(".home-main .cta"); // Preparar partida
  await iniciarPeloPreJogo(v2);
  await v2.waitForSelector(".mt-score", { timeout: 40000 });
  // Sem paradas automáticas (lesão, gol, substituição obrigatória), que
  // deixavam o jogo parado além da espera (falha intermitente na CI desde
  // SUBST-001): a comissão resolve, como nos outros testes de partida.
  await v2.evaluate(async () => { const lm = (await import("/js/motor/estado.js")).partidaAtual(); if (lm) lm.pararEmEvento = false; });
  // Só volta com o jogo rodando (fora de uma parada automática, PAUSA-EVENTO).
  await v2.waitForFunction(() => /^(15|30)/.test(document.querySelector(".mt-min")?.textContent || "") && !/tela=pausa/.test(location.search) && /Pausar/.test(document.querySelector(".mt-actions .mt-primary")?.textContent || ""), null, { timeout: 30000 });
  await v2.goBack();
  await v2.waitForSelector('[role="alertdialog"]', { timeout: 5000 });
  const ask = await v2.evaluate(() => ({ path: location.pathname, title: document.querySelector("#lv-t").textContent }));
  await v2.click('[role="alertdialog"] .cta'); // Continuar jogando (AUDITORIA-TELAS-006: ficar é a ação principal)
  const m1 = await v2.locator(".mt-min").textContent();
  await v2.waitForFunction((m) => document.querySelector(".mt-min")?.textContent !== m, m1, { timeout: 15000 });
  check("1) Pré-jogo abre a Partida da v2; o voltar do sistema no meio do jogo pergunta 'Sair da partida?' e 'Continuar jogando' segue o jogo:",
    ask.path === "/partida" && ask.title === "Sair da partida?" && !(await v2.locator('[role="alertdialog"]').count()), JSON.stringify({ ask, m1 }));

  // 2) Voltar de novo → 'Sair e simular o resto' → Resultado gravado.
  // De novo só com o jogo rodando (uma parada automática pode ter aberto a Pausa).
  await v2.waitForFunction(() => !/tela=pausa/.test(location.search) && /Pausar/.test(document.querySelector(".mt-actions .mt-primary")?.textContent || ""), null, { timeout: 30000 });
  await v2.goBack();
  await v2.waitForSelector('[role="alertdialog"]', { timeout: 5000 });
  await v2.click('[role="alertdialog"] .lv-leave'); // Sair e simular o resto
  await v2.waitForSelector(".rs-title", { timeout: 30000 });
  await v2.waitForSelector('.pz-foot .cta[data-save="saved"]:not([aria-disabled])', { timeout: 20000 });
  const r = await v2.evaluate(() => ({ title: document.querySelector(".rs-title").textContent, line: document.querySelector(".rs-line").textContent, score: document.querySelector(".mt-goals").textContent.split(" - ").map(Number),
    goals: document.querySelectorAll(".rs-goal").length, tag: document.querySelector(".rs-tag").textContent, home: document.querySelector(".mt-team b").textContent }));
  const saved = await v2.evaluate(async () => (await (await fetch("/api/career", { cache: "no-store" })).json()).career);
  const log = saved.matchLog[0];
  const my = log.home ? log.gh : log.ga, their = log.home ? log.ga : log.gh;
  const expTitle = my > their ? `Vitória do ${before.me}.` : my < their ? `Derrota do ${before.me}.` : "Empate.";
  check("2) 'Sair e simular o resto' = Pular para o fim: Resultado com título pelo placar gravado, gols listados e 'Encerrado'; rodada gravada:",
    saved.currentRound === before.round + 1 && r.title === expTitle && r.score[0] === log.gh && r.score[1] === log.ga && r.goals === log.gh + log.ga && /Encerrado/i.test(r.tag), JSON.stringify({ r, log }));

  // 3) Ver lances e Ver tabela voltam ao Resultado (sem sair da partida).
  await v2.click(".rs-links a[href$='tela=lances']");
  await v2.waitForSelector(".ev-list", { timeout: 10000 });
  const evBtn = await v2.locator(".pz-foot .link-back").textContent();
  await v2.click(".pz-foot .link-back"); await v2.waitForSelector(".rs-title", { timeout: 10000 });
  await v2.click(".rs-links a[href$='tela=tabela']");
  await v2.waitForSelector(".tb-table", { timeout: 10000 });
  const tb = await v2.evaluate(() => ({ cta: document.querySelector(".tb-foot .link-back").textContent, me: document.querySelector(".tb-row.is-me .tb-num").textContent, round: document.querySelector(".tb-round").textContent }));
  await v2.click(".tb-foot .link-back"); await v2.waitForSelector(".rs-title", { timeout: 10000 });
  check("3) Ver lances ('Voltar ao resultado') e Ver tabela (já com a rodada jogada, 'Voltar ao resultado') voltam ao Resultado:",
    /Voltar ao resultado/.test(evBtn) && /Voltar ao resultado/.test(tb.cta) && tb.round === `Rodada ${before.round}`, JSON.stringify({ evBtn, tb }));

  // 4) 360 px no Resultado.
  await v2.setViewportSize({ width: 360, height: 780 });
  const a = await v2.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className),
  }));
  check("4) Resultado em 360 px sem rolagem horizontal e alvos ≥ 44 px:", a.overflow <= 0 && a.small.length === 0, JSON.stringify(a));
  await v2.setViewportSize({ width: 390, height: 844 });

  // 5) Continuar: pós-jogo da v2 (fase 4), etapa por etapa, com o motor
  // sempre escondido, até o Início na rodada seguinte.
  const seen = [];
  const hidden = () => v2.evaluate(() => [...document.querySelectorAll("iframe")].every((f) => f.getBoundingClientRect().width <= 1 && f.getAttribute("aria-hidden") === "true"));
  let allHidden = true;
  await v2.click(".pz-foot .cta");
  // Clique com prazo curto: a tela pode trocar entre a leitura e o clique
  // (o botão sai do DOM) e o prazo padrão de 30 s estourava o teste (CI do
  // #139); o laço lê a tela de novo e segue.
  const toque = (sel) => v2.click(sel, { timeout: 5000 }).catch(() => {});
  for (let k = 0; k < 80; k++) {
    if (await v2.locator(".home").count()) break;
    const st = await v2.evaluate(() => ({ path: location.pathname, h1: (document.querySelector("h1") || {}).textContent || "", answer: !!document.querySelector(".pj-answer"), answerOn: !!document.querySelector(".pj-answer:not([disabled])"), effect: !!document.querySelector(".pj-effect"), live: !!document.querySelector(".mt-skip"), ready: !!document.querySelector('.pz-foot .cta[data-save="saved"]:not([aria-disabled])') }));
    allHidden = allHidden && await hidden();
    if (st.live) { await toque(".mt-skip"); seen.push("copa"); }
    else if (st.ready) await toque(".pz-foot .cta");
    // Coletiva: as respostas ficam desativadas enquanto a escolhida grava;
    // toca só numa ativa e espera o efeito (antes, sob carga, o laço tocava
    // de novo numa resposta desativada e o clique estourava o prazo, CI #117).
    else if (st.answer) {
      if (st.effect) await toque(".pj .cal-foot .cta");
      else if (st.answerOn) {
        seen.push("coletiva");
        await toque(".pj-answer:not([disabled])");
        await v2.waitForSelector(".pj-effect", { timeout: 30000 }).catch(() => {});
      }
    }
    else if (st.path === "/pos-jogo" && st.h1) { if (seen[seen.length - 1] !== st.h1) seen.push(st.h1); await toque(st.h1 === "Proposta recebida" ? ".pj .cal-foot .link-back" : ".pj .cal-foot .cta"); }
    await v2.waitForTimeout(400);
  }
  await v2.waitForSelector(".home", { timeout: 20000 });
  const home = await v2.evaluate(() => ({ path: location.pathname, line: document.querySelector(".nh-sec-r")?.textContent || "", frames: document.querySelectorAll("iframe").length, shown: [...document.querySelectorAll("iframe")].filter((f) => f.getBoundingClientRect().width > 1 || f.getAttribute("aria-hidden") !== "true").length }));
  check("5) Continuar: pós-jogo nas telas da v2 (notícias da rodada e resultados, mais coletiva/Copa/proposta quando houver), motor sempre escondido; termina no Início na rodada seguinte:",
    allHidden && seen.includes("Notícias da rodada") && seen.includes("Resultados da rodada") && seen.indexOf("Notícias da rodada") < seen.indexOf("Resultados da rodada") && home.path === "/" && home.line.endsWith(`Rodada ${before.round + 1}`) && home.frames <= 1 && home.shown === 0,
    JSON.stringify({ seen, home, allHidden }));

  await browser.close();
})();
