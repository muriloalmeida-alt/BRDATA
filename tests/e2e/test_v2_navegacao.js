// Carreira 2.0 — P7 (mapa de navegação): telas de entrada Jogos, Clube e
// Mais, pela UI real.
//  1) As 4 abas da barra são telas da v2 (nenhuma abre /carreira-old).
//  2) Jogos: Calendário, Tabela, Copa do Brasil, Ligas do mundo (M10d) e Estatísticas, todas na
//     v2 (fase 10).
//  3) Clube: aberta pela linha "Clube" e pelo escudo do Início; seções
//     Gestão / Elenco e mercado / Estrutura; "Voltar ao clube" da Diretoria
//     volta para a tela Clube.
//  4) Mais: os 9 itens da prancha (CAP07-T01) e o "Histórico de atualizações"
//     (HISTORICO-LINK, decisão do Murilo de 14/11), na ordem; "Sair" encerra a
//     sessão e mostra o login da v2.
//  5) (Saiu no lote L1 do plano "testes sem a tela antiga": conferia que a
//     tela antiga não abria telas por links vindos da v2; a tela antiga não
//     é mais aberta por nada.)
//  6) Jogos, Clube e Mais em 360 px: sem rolagem horizontal, alvos ≥ 44 px.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const base = "http://localhost:8787";
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  await newCareer(page, `v2nav${Date.now()}@teste.com`);

  await page.close();

  const v2 = await ctx.newPage();
  v2.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  const small = () => v2.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }));
  const sizes = {};
  await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home", { timeout: 15000 });

  // 1) Abas.
  const tabs = await v2.evaluate(() => [...document.querySelectorAll(".tabbar .tab")].map((a) => [a.textContent.trim(), a.getAttribute("href")]));
  check("1) As 4 abas são telas da v2:", JSON.stringify(tabs) === JSON.stringify([["Início", "/"], ["Elenco", "/elenco"], ["Jogos", "/jogos"], ["Mais", "/mais"]]), JSON.stringify(tabs));

  // 2) Jogos.
  await v2.locator(".tabbar .tab", { hasText: "Jogos" }).click();
  await v2.waitForURL(/\/jogos$/);
  const jogos = await v2.evaluate(() => ({ h1: document.querySelector("h1").textContent, rows: [...document.querySelectorAll(".hb-row")].map((r) => [r.querySelector(".row-title").textContent, r.getAttribute("href")]),
    current: document.querySelector('.tabbar [aria-current="page"]')?.textContent.trim() }));
  await v2.setViewportSize({ width: 360, height: 780 }); sizes.jogos = await small(); await v2.setViewportSize({ width: 390, height: 844 });
  await v2.locator(".hb-row", { hasText: "Calendário" }).click();
  await v2.waitForURL(/\/calendario$/);
  check("2) Jogos: Calendário, Tabela, Copa do Brasil e Estatísticas na v2 (fase 10); aba Jogos ativa; Calendário abre:",
    // MUNDO-001 (M10d): com o mundo ligado, o save novo do Brasil também tem
    // "Ligas do mundo" e, quando já há edição, "Copas continentais".
    jogos.h1 === "Jogos" && jogos.current === "Jogos" && JSON.stringify(jogos.rows.filter((r) => r[0] !== "Copas continentais")) === JSON.stringify([["Calendário", "/calendario"], ["Tabela", "/tabela"], ["Copa do Brasil", "/copa"], ["Ligas do mundo", "/mundo"], ["Estatísticas", "/estatisticas"]]),
    JSON.stringify(jogos));

  // 3) Clube.
  await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home");
  await v2.click(".home-head .home-club");
  await v2.waitForURL(/\/clube$/);
  const clube = await v2.evaluate(() => ({ h1: document.querySelector("h1").textContent, secs: [...document.querySelectorAll(".hb-k")].map((k) => k.textContent),
    rows: [...document.querySelectorAll(".hb-row .row-title")].map((t) => t.textContent) }));
  await v2.setViewportSize({ width: 360, height: 780 }); sizes.clube = await small(); await v2.setViewportSize({ width: 390, height: 844 });
  await v2.locator(".hb-row", { hasText: "Diretoria" }).click();
  await v2.waitForURL(/\/diretoria$/);
  await v2.click(".cal-foot .link-back");
  await v2.waitForURL(/\/clube$/);
  await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home");
  await v2.click(".home-head .home-club");
  await v2.waitForURL(/\/clube$/);
  check("3) Clube: aberta pela linha e pelo escudo do Início; Gestão / Elenco e mercado / Estrutura; Diretoria → 'Voltar ao clube' volta para a tela Clube:",
    clube.h1 === "Clube" && clube.secs.join("|") === "Gestão|Elenco e mercado|Estrutura" && clube.rows.includes("Diretoria") && clube.rows.includes("Finanças") && clube.rows.includes("Mercado") && clube.rows.includes("Estádio"),
    JSON.stringify(clube));

  // 4) Mais.
  await v2.locator(".tabbar .tab", { hasText: "Mais" }).click();
  await v2.waitForURL(/\/mais$/);
  const mais = await v2.evaluate(() => [...document.querySelectorAll(".hb-row .row-title")].map((t) => t.textContent));
  await v2.setViewportSize({ width: 360, height: 780 }); sizes.mais = await small(); await v2.setViewportSize({ width: 390, height: 844 });
  await v2.locator(".hb-row", { hasText: "Sair" }).click();
  // AJUSTES-007 (e): "Sair" pede confirmação.
  await v2.waitForSelector("#hb-out-t", { timeout: 5000 });
  await v2.click(".hb-sheet-cta");
  await v2.waitForSelector(".ac-form", { timeout: 15000 });
  const me = await v2.evaluate(async () => (await (await fetch("/api/auth/me")).json()).authenticated);
  check("4) Mais: os itens agrupados (Gestão, Carreira, Conta, Configurações, Suporte) na ordem, Sair no fim; 'Sair' encerra a sessão e mostra o login da v2:",
    mais.join("|") === "Mercado|Treino|Finanças|Contratos|Base e olheiros|Clube|Explorar|Perfil do treinador|Conquistas|Premiações|Ranking|Saves|Loja|Preferências|Configurações|Central de ajuda|Histórico de atualizações|Sair" && me === false && !new URL(v2.url()).pathname.startsWith("/carreira") && !new URL(v2.url()).pathname.startsWith("/brasileirao"),
    JSON.stringify({ mais, me, url: v2.url() }));

  // 6) 360 px.
  check("6) Jogos, Clube e Mais em 360 px sem rolagem horizontal e alvos ≥ 44 px:", Object.values(sizes).every((s) => s.overflow <= 0 && s.small.length === 0), JSON.stringify(sizes));

  await browser.close();
})();
