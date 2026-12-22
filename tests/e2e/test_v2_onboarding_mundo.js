// ONBOARDING-001 (07/12/2026): a nova carreira em 5 etapas e o Mercado das
// ligas escolhidas, pelas telas da v2 (regras O1–O13 em docs/HANDOFF_CLAUDE.md).
//  1) Etapas 1 e 2: Argentina e Brasil; a 1ª divisão de cada um vem marcada;
//     o rascunho sobrevive a recarregar a página no meio do fluxo.
//  2) Etapa 3: desligar a Sul-Americana; etapa 4: filtro de país, clube da
//     Argentina com prévia (elenco, orçamento, objetivo).
//  3) Revisão: "Editar" volta à etapa com as escolhas mantidas; a contagem
//     de atletas aparece; "Iniciar carreira" grava ligas e copas no save.
//  4) Mercado: a lista inicial tem a mesma quantidade de atletas da revisão;
//     filtro de país (Brasil) mostra só a Série A; um atleta brasileiro (da
//     vitrine) abre a ficha e o clube dele entra no save.
//  5) 360 px sem rolagem horizontal e alvos ≥ 44 px em cada etapa; capturas
//     390/360 em docs/carreira-v2/onboarding-mundo/evidencias/; sem erro.
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { base, contaNova, ateOInicio, saveNoServidor, etapasDaNovaCarreira } = require("./_v2_carreira");

const EVID = path.resolve(__dirname, "../../docs/carreira-v2/onboarding-mundo/evidencias");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  const erros = [];
  page.on("pageerror", (err) => erros.push(err.message));
  fs.mkdirSync(EVID, { recursive: true });
  const medidas = {};
  // Captura 390 (tela inteira) e 360 (medida: rolagem horizontal e alvos).
  const at = async (nome, full = true) => {
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(EVID, `${nome}-390.png`), fullPage: full });
    await page.setViewportSize({ width: 360, height: 780 });
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(EVID, `${nome}-360.png`), fullPage: full });
    medidas[nome] = await page.evaluate(() => {
      const over = document.documentElement.scrollWidth - document.documentElement.clientWidth;
      const pequenos = [...document.querySelectorAll("button, a, input, select, [role=checkbox], [role=switch], [role=radio]")]
        .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && (r.height < 44 || r.width < 44) && !el.classList.contains("sr-only"); })
        .map((el) => `${el.className || el.tagName}:${Math.round(el.getBoundingClientRect().width)}x${Math.round(el.getBoundingClientRect().height)}`);
      return { over, pequenos };
    });
    await page.setViewportSize({ width: 390, height: 844 });
  };
  const marcado = (nome) => page.locator(".nc-opt", { has: page.locator("b", { hasText: new RegExp(`^${nome}$`) }) }).getAttribute("aria-checked");

  await contaNova(page, `v2onbmundo${Date.now()}@teste.com`);
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });

  // 1) Países e ligas.
  await page.waitForSelector('.nc-opt[role="checkbox"]', { timeout: 60000 });
  await at("1-paises-vazio");
  for (const p of ["Argentina", "Brasil"]) await page.locator(".nc-opt", { has: page.locator("b", { hasText: new RegExp(`^${p}$`) }) }).click();
  const resumo1 = await page.locator(".nc-summary").textContent();
  await at("1-paises");
  await page.click(".ac-foot .cta");
  await page.waitForURL(/\/nova\/ligas$/, { timeout: 15000 });
  await page.waitForSelector('.nc-opt[role="checkbox"]');
  const ligas = await page.evaluate(() => [...document.querySelectorAll(".nc-group")].map((g) => [g.querySelector(".nc-group-title").textContent, [...g.querySelectorAll(".nc-opt")].map((o) => `${o.querySelector("b").textContent}=${o.getAttribute("aria-checked")}`)]));
  await at("2-ligas");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('.nc-opt[role="checkbox"]', { timeout: 30000 });
  const depoisDeRecarregar = { url: new URL(page.url()).pathname, ar: await marcado("Liga Profesional"), br: await marcado("Brasileirão Série A") };
  check("1) Etapas 1 e 2: Argentina e Brasil marcados; a 1ª divisão de cada vem marcada; recarregar mantém a etapa e as escolhas:",
    /2 países · 2 divisões · 50 clubes/.test(resumo1) && ligas.length === 2 && ligas.every(([, l]) => /=true$/.test(l[0]) && l.slice(1).every((x) => /=false$/.test(x)))
      && depoisDeRecarregar.url === "/nova/ligas" && depoisDeRecarregar.ar === "true" && depoisDeRecarregar.br === "true",
    JSON.stringify({ resumo1, ligas, depoisDeRecarregar }));

  // 2) Competições e clube.
  await page.click(".ac-foot .cta");
  await page.waitForURL(/\/nova\/competicoes$/, { timeout: 15000 });
  await page.locator(".nc-cup", { hasText: "Sul-Americana" }).click();
  const copas = await page.evaluate(() => [...document.querySelectorAll(".nc-cup")].map((c) => `${c.querySelector("b").textContent}=${c.getAttribute("aria-checked")}`));
  await at("3-competicoes");
  await page.click(".ac-foot .cta");
  await page.waitForURL(/\/nova\/clube$/, { timeout: 15000 });
  await page.waitForSelector(".ac-club", { timeout: 60000 });
  const chips = await page.locator(".ac-countries .ac-chip").allTextContents();
  await page.locator(".ac-countries .ac-chip", { hasText: "Argentina" }).click();
  await page.waitForFunction(() => /Liga Profesional/.test(document.querySelector(".ac-list[role=radiogroup]")?.getAttribute("aria-label") || ""), null, { timeout: 60000 });
  await page.locator(".ac-club").first().click();
  await page.waitForFunction(() => /atletas/.test(document.querySelector(".nc-preview")?.textContent || ""), null, { timeout: 60000 });
  const preview = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".nc-preview div")].map((d) => [d.querySelector("dt").textContent, d.querySelector("dd").textContent])));
  const clube = await page.locator('.ac-club[aria-checked="true"] b').textContent();
  await at("4-clube");
  check("2) Copas ligadas por padrão (Sul-Americana desligada); filtro de país com Argentina e Brasil; prévia do clube argentino:",
    copas.includes("Sul-Americana=false") && copas.filter((c) => /=true$/.test(c)).length === copas.length - 1 && chips.join("|") === "Brasil|Argentina"
      && /^\d+ atletas$/.test(preview.Elenco) && /R\$/.test(preview["Orçamento"]) && (preview.Objetivo || "").length > 3,
    JSON.stringify({ copas, chips, preview, clube }));

  // 3) Revisão.
  await page.click(".ac-foot .cta");
  await page.waitForURL(/\/nova\/revisao$/, { timeout: 15000 });
  await page.waitForSelector(".nc-rev-count b", { timeout: 120000 });
  const contagem = Number((await page.locator(".nc-rev-count b").textContent()).replace(/\D/g, ""));
  const rev = await page.evaluate(() => [...document.querySelectorAll(".nc-rev")].map((s) => s.textContent));
  await at("5-revisao");
  await page.locator(".nc-edit", { hasText: "Editar" }).nth(1).click(); // Países
  await page.waitForURL(/\/nova$/, { timeout: 15000 });
  const editar = { ar: await marcado("Argentina"), br: await marcado("Brasil") };
  await page.goBack();
  await page.waitForURL(/\/nova\/revisao$/, { timeout: 15000 });
  await page.waitForSelector(".nc-rev-count b", { timeout: 120000 });
  await page.click(".ac-foot .cta");
  await page.waitForURL(/\/nova\/pronto$/, { timeout: 120000 });
  await ateOInicio(page);
  const save = await saveNoServidor(page);
  const cfg = save && save.mundoConfig;
  check("3) Revisão com clube, países, divisões, copas e atletas; 'Editar' volta com as escolhas; a carreira grava ligas e copas:",
    contagem > 1000 && rev.some((t) => t.includes(clube)) && rev.some((t) => /Sul-Americana/.test(t) && /Fora/.test(t)) && editar.ar === "true" && editar.br === "true"
      && cfg && cfg.ligas.join("|") === "brasileirao|arg_liga_profesional" && cfg.copas.SUD === false && cfg.copas.LIB === true && save.clubName === clube,
    JSON.stringify({ contagem, editar, cfg, clube: save && save.clubName }));

  // 4) Mercado.
  await page.goto(base + "/mercado", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".sq-count", { timeout: 120000 });
  await page.waitForFunction(() => /de \d/.test(document.querySelector(".sq-count").textContent), null, { timeout: 60000 });
  const total = Number((await page.locator(".sq-count").textContent()).match(/de ([\d.]+)/)[1].replace(/\D/g, ""));
  await at("6-mercado", false);
  await page.click(".sq-filter");
  await page.waitForSelector("#mf-country");
  const paisesFiltro = await page.locator("#mf-country option").allTextContents();
  await page.selectOption("#mf-country", "BR");
  const ligasFiltro = await page.locator("#mf-league option").allTextContents();
  await at("6-mercado-filtros", false);
  await page.click(".sheet .cta, [role=dialog] .cta");
  await page.waitForFunction(() => /de \d/.test(document.querySelector(".sq-count").textContent), null, { timeout: 30000 });
  const linhasBR = await page.evaluate(() => [...document.querySelectorAll(".mk-list li dt")].slice(0, 20).map((d) => d.textContent));
  const alvo = page.locator(".mk-list li .sp-player").first();
  const href = new URL(await alvo.getAttribute("href"), base);
  const clubeAlvo = href.searchParams.get("clube");
  const antes = await saveNoServidor(page);
  const estavaNoSave = !!(antes.leagueSquads || {})[clubeAlvo];
  await alvo.click();
  await page.waitForURL(/\/mercado\/alvo\?/, { timeout: 60000 });
  await page.waitForSelector(".screen-title", { timeout: 30000 });
  const titulo = await page.locator(".screen-title").textContent();
  let depois = null;
  for (let i = 0; i < 20 && !(depois && (depois.leagueSquads || {})[clubeAlvo]); i++) { depois = await saveNoServidor(page); if (!(depois.leagueSquads || {})[clubeAlvo]) await page.waitForTimeout(300); }
  check("4) Mercado: a busca inicial tem os atletas da revisão; filtro de país (Argentina, Brasil) e Brasil só com a Série A; atleta da vitrine abre a ficha e o clube entra no save:",
    // ECON-002 (v7): os agentes livres semeados na criação saem dos elencos (vão para "Agentes livres").
    contagem - total >= 0 && contagem - total <= ((depois && depois.agentesLivres) || []).length && paisesFiltro.join("|") === "Todos os países|Brasil|Argentina" && ligasFiltro.join("|") === "Todas as ligas|Série A (Brasil)"
      && linhasBR.length > 0 && linhasBR.every((t) => /Série A/.test(t)) && !estavaNoSave && titulo === "Alvo de mercado" && !!(depois.leagueSquads || {})[clubeAlvo],
    JSON.stringify({ total, contagem, livres: ((depois && depois.agentesLivres) || []).length, paisesFiltro, ligasFiltro, linhasBR: linhasBR.slice(0, 3), estavaNoSave, titulo }));

  const ruins = Object.entries(medidas).filter(([, m]) => m.over > 0 || m.pequenos.length);
  check("5) 360 px sem rolagem horizontal e alvos ≥ 44 px em cada etapa e no Mercado; sem erro na página:",
    ruins.length === 0 && erros.length === 0, JSON.stringify({ ruins, erros: erros.slice(0, 3) }));
  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
