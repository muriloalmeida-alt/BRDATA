// SEMANA-001 (R07, R08 — etapa 4), pela UI da v2.
//  1) Pré-jogo → "Preparação": adversário (formação provável, ponto forte,
//     desfalques), regras do jogo e a sugestão da comissão.
//  2) "Aplicar sugestão" grava o desenho de fase; "Desfazer sugestão" volta.
//  3) Mais → Explorar: destaques, clubes e tabela; a busca acha jogador e
//     clube; o jogador abre o perfil.
//  4) Página do clube (adversário): números e atalhos, com histórico de confrontos.
//  5) 360 px sem rolagem horizontal e alvos ≥ 44 px.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, serverCareer, ensureDailyClaimed, carreiraV2, noMotor } = require("./_v2_carreira");

const base = "http://localhost:8787";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const aux = await ctx.newPage();
  aux.on("dialog", (d) => d.dismiss());
  await carreiraV2(aux, `v2exp${Date.now()}@teste.com`, { clube: "fla", criarConta: signup });
  await ensureDailyClaimed(aux);
  await aux.goto(base + "/", { waitUntil: "domcontentloaded" });
  const info = await noMotor(aux, async (M) => {
    const C = M.CAREER;
    delete C.taticaFases;
    await M.persistir();
    const me = String(C.clubId);
    const fx = (C.schedule[C.currentRound] || []).find((m) => String(m.home) === me || String(m.away) === me);
    const opp = String(String(fx.home) === me ? fx.away : fx.home);
    const sq = (C.leagueSquads || {})[opp] || [];
    return { opp, player: sq[0] ? { id: String(sq[0].id), name: sq[0].name } : null };
  });

  const v2 = await ctx.newPage();
  const small = () => v2.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }));
  const sizes = {};
  const at360 = async (k) => { await v2.setViewportSize({ width: 360, height: 780 }); sizes[k] = await small(); await v2.setViewportSize({ width: 390, height: 844 }); };

  // 1) Preparação pelo Pré-jogo.
  await v2.goto(base + "/pre-jogo", { waitUntil: "domcontentloaded" });
  await v2.locator("a.row", { hasText: "Preparação" }).click({ timeout: 30000 });
  await v2.waitForSelector(".pp-hl-title", { timeout: 15000 });
  const p1 = await v2.evaluate(() => ({ h1: document.querySelector("h1")?.textContent, title: document.querySelector(".pp-hl-title")?.textContent,
    kv: Object.fromEntries([...document.querySelectorAll(".at-kv")].map((r) => [r.querySelector("span")?.textContent, r.querySelector("b")?.textContent])), cta: document.querySelector(".dy-foot .cta")?.textContent }));
  await at360("preparacao");
  check("1) Preparação: sugestão da comissão, formação provável, ponto forte, desfalques e regras:",
    p1.h1 === "Preparação" && !!p1.title && /^\d-\d-\d/.test(p1.kv["Formação provável"] || "") && /^(Ataque|Defesa)$/.test(p1.kv["Ponto forte"] || "") && !!p1.kv["Desfalques"]
      && p1.kv["Banco permitido"] === "Até 11 atletas" && p1.kv["Substituições"] === "5 trocas" && /^Aplicar sugestão/.test(p1.cta || ""),
    JSON.stringify(p1));

  // 2) Aplicar e desfazer.
  await v2.click(".dy-foot .cta");
  await v2.waitForFunction(() => /^Desfazer/.test(document.querySelector(".dy-foot .cta")?.textContent || ""), null, { timeout: 15000 });
  const s2a = await serverCareer(v2);
  await v2.click(".dy-foot .cta");
  await v2.waitForFunction(() => /^Aplicar sugestão/.test(document.querySelector(".dy-foot .cta")?.textContent || ""), null, { timeout: 15000 });
  const s2b = await serverCareer(v2);
  check("2) 'Aplicar sugestão' grava o desenho e 'Desfazer sugestão' volta ao anterior:",
    !!s2a.taticaFases && Object.keys(s2a.taticaFases).length === 1 && !s2b.taticaFases, JSON.stringify({ a: s2a.taticaFases, b: s2b.taticaFases || null }));

  // 3) Explorar.
  await v2.goto(base + "/mais", { waitUntil: "domcontentloaded" });
  await v2.locator("a", { hasText: "Explorar" }).first().click({ timeout: 15000 });
  await v2.waitForSelector("#ex-q", { timeout: 15000 });
  const e0 = await v2.evaluate(() => [...document.querySelectorAll(".dy-kicker")].map((h) => h.textContent));
  await at360("explorar");
  let found = { players: [], clubs: [] };
  if (info.player) {
    const q = info.player.name.split(" ").slice(-1)[0];
    await v2.fill("#ex-q", q);
    await v2.waitForFunction(() => [...document.querySelectorAll(".dy-kicker")].some((h) => h.textContent === "Jogadores"), null, { timeout: 10000 });
    found = await v2.evaluate(() => ({ players: [...document.querySelectorAll(".ex-row .row-title")].map((t) => t.textContent) }));
    await v2.locator(".ex-row").first().click();
    await v2.waitForSelector(".at-tabs", { timeout: 15000 });
  }
  const onProfile = info.player ? /^\/atleta/.test(new URL(v2.url()).pathname) : true;
  check("3) Explorar: destaques, clubes, tabela e competições; a busca acha o jogador e abre o perfil:",
    e0.includes("Clubes") && e0.includes("Competições") && (!info.player || found.players.length > 0) && onProfile, JSON.stringify({ e0, found, url: v2.url() }));

  // 4) Página do clube adversário.
  await v2.goto(base + `/clube-ver?id=${encodeURIComponent(info.opp)}`, { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".at-stats", { timeout: 15000 });
  const c4 = await v2.evaluate(() => ({ name: document.querySelector(".at-name")?.textContent, stats: [...document.querySelectorAll(".at-stats dt")].map((d) => d.textContent), rows: [...document.querySelectorAll('nav[aria-label="Clube"] .row-title')].map((t) => t.textContent) }));
  await at360("clube");
  check("4) Página do clube: nome, números e atalhos (elenco, transferências, classificação, confrontos):",
    !!c4.name && c4.stats.length === 3 && c4.rows.join("|") === "Elenco|Transferências|Classificação|Histórico de confrontos", JSON.stringify(c4));

  check("5) 360 px sem rolagem horizontal e alvos ≥ 44 px (Preparação, Explorar, Clube):",
    Object.values(sizes).every((s) => s.overflow <= 0 && s.small.length === 0), JSON.stringify(sizes));

  await browser.close();
})();
