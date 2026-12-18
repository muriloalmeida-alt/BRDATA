// Plano "sem página escondida", etapas G2b–G2d: a v2 com o motor como módulo,
// sem o quadro escondido em /carreira/motor (desde a G2d, o único caminho).
// Pela UI real da v2, sem a tela antiga:
//   conta e carreira novas pela v2, semanas até o jogo, partida ao vivo até o
//   fim, o pós-jogo até o Início e a rodada gravada no servidor; nenhum quadro
//   /carreira/motor aberto e nenhuma requisição para ele; sem erro na página.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { novaCarreiraV2, saveNoServidor, base, passoNoInicio } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  const erros = [];
  page.on("pageerror", (err) => erros.push(err.message));
  const urls = [];
  page.on("request", (r) => urls.push(r.url()));
  const quadros = [];
  page.on("frameattached", (f) => quadros.push(f.url()));

  const save0 = await novaCarreiraV2(page, `v2modulo${Date.now()}@teste.com`);
  check("1) Conta e carreira criadas pela v2 com o motor como módulo, até o Início:", !!(save0 && save0.clubId) && (await page.locator(".home").count()) > 0, JSON.stringify({ clube: save0 && save0.clubId, rodada: save0 && save0.currentRound }));

  // INICIO-NOTICIAS-001: pela UI, Mais → Preferências: as rotinas do dia com
  // a comissão e a forma "Próxima partida" (sem isso, o técnico responde a
  // decisão de cada dia da pré-temporada, o que este teste não mede).
  await page.goto(base + "/mais/preferencias", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".nh-prefs h1", { timeout: 15000 });
  await page.locator('.nh-prefs [role="radio"]', { hasText: "Próxima partida" }).click();
  await page.click('.nh-prefs [role="switch"]');
  await page.waitForSelector('.nh-prefs [role="switch"][aria-checked="true"]', { timeout: 15000 });
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".home", { timeout: 15000 });

  // Semanas até o jogo, a partida inteira e o pós-jogo, só pela UI.
  const clicar = (sel) => page.click(sel, { timeout: 2000 }).then(() => true, () => false);
  const passos = [];
  const T0 = Date.now();
  let jogou = false, gravada = false;
  for (let k = 0; k < 300; k++) {
    const tela = await page.evaluate(() => {
      const h1 = (document.querySelector("h1") || {}).textContent || "";
      if (document.querySelector(".mt-skip")) return "partida";
      // FASE1-ESC: lesão/suspensão (ex.: num amistoso) bloqueia o início até completar.
      if (document.getElementById("mt-blocked-t")) return "bloqueada";
      if (document.querySelector('.pz-foot .cta[data-save="saved"]:not([aria-disabled])')) return "resultado";
      if (document.querySelector(".pj-answer")) return document.querySelector(".pj-effect") ? "coletiva-ok" : "coletiva";
      if (document.querySelector(".pm-cta")) return "prejogo";
      if (document.querySelector(".home")) return "inicio";
      if (h1) return "outra:" + h1;
      return "carregando";
    }).catch(() => "carregando");
    // Cada tela nova vai ao log na hora: se o teste esgotar o tempo, o log
    // mostra onde ele parou (o resumo do item 2 só sai no fim).
    if (passos[passos.length - 1] !== tela) { passos.push(tela); console.log(`   passo ${k}: ${tela} (${Math.round((Date.now() - T0) / 1000)} s)`); }
    // Para quando a rodada avançou no servidor (amistoso não conta).
    // A cópia ao servidor é assíncrona: no Início (ou no pré-jogo seguinte)
    // depois da partida, espera até 15 s a rodada chegar lá antes de seguir
    // (antes, o teste jogava uma 2ª rodada; CI do #149).
    // Em qualquer tela depois de jogar (a proposta pelo seu jogador, desde o
    // E3, leva direto ao pré-jogo seguinte, sem passar pelo Início), para
    // assim que a rodada estiver no servidor.
    if (jogou && !gravada && tela !== "partida") {
      const parada = tela === "inicio" || tela === "prejogo";
      for (const t0 = Date.now(); !gravada && Date.now() - t0 < (parada ? 15000 : 0) + 1; await page.waitForTimeout(500)) {
        gravada = ((await saveNoServidor(page)) || {}).currentRound > save0.currentRound;
      }
    }
    // Gravada: segue pelo pós-jogo sem jogar de novo, até o Início ou o pré-jogo.
    if (gravada && (tela === "inicio" || tela === "prejogo")) break;
    if (tela === "partida") {
      // Amistoso não mexe na rodada: só a partida da liga conta como "jogou".
      const amistoso = await page.evaluate(() => /Amistoso/i.test(document.querySelector(".mt-kicker")?.textContent || "")).catch(() => false);
      await clicar(".mt-skip"); if (!amistoso) jogou = true;
    }
    else if (tela === "bloqueada") await page.getByRole("button", { name: "Escalar automaticamente" }).click({ timeout: 2000 }).catch(() => {});
    else if (tela === "resultado") await clicar('.pz-foot .cta[data-save="saved"]');
    else if (tela === "coletiva") await clicar(".pj-answer");
    else if (tela === "coletiva-ok") await clicar(".pj .cal-foot .cta");
    else if (tela === "prejogo") await clicar(".pm-cta");
    else if (tela === "inicio") await passoNoInicio(page);
    else if (tela.startsWith("outra:")) {
      // Semana concluída, notícias, resultados, proposta, amistoso: o botão principal.
      if (!(await clicar(".cal-foot .cta")) && !(await clicar(".pz-foot .cta"))) await clicar("main .cta");
    }
    await page.waitForTimeout(300);
  }
  const save1 = await saveNoServidor(page);
  const jogos = (s) => (s && s.matchLog ? s.matchLog.length : 0);
  // (Depois de uma proposta pelo seu jogador, o fluxo segue direto para o
  // pré-jogo seguinte, sem passar pelo Início.)
  check("2) Partida jogada ao vivo e pós-jogo até o Início (ou o pré-jogo seguinte), pela UI da v2:", jogou && ((await page.locator(".home").count()) > 0 || (await page.locator(".pm-cta").count()) > 0), passos.join(" → "));
  check("3) A rodada foi gravada no servidor (a partida está no histórico e a rodada avançou):",
    jogos(save1) === jogos(save0) + 1 && save1.currentRound === save0.currentRound + 1, JSON.stringify({ antes: [save0.currentRound, jogos(save0)], depois: [save1.currentRound, jogos(save1)] }));
  check("4) Sem quadro escondido: nenhum /carreira/motor aberto nem pedido:",
    !quadros.some((u) => u.includes("/carreira/motor")) && !urls.some((u) => u.includes("/carreira/motor")) && !(await page.locator('iframe[src*="/carreira/motor"]').count()),
    JSON.stringify({ quadros: quadros.filter((u) => u && u !== "about:blank").slice(0, 3) }));
  check("5) O motor veio como módulo (data.js e motor/v2.js carregados pela v2):",
    urls.some((u) => u.endsWith("/js/data.js")) && urls.some((u) => u.endsWith("/js/motor/v2.js")));
  check("6) Sem erro na página:", erros.length === 0, erros.slice(0, 3).join(" | "));

  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
