// Carreira 2.0 — Entrega 01 (Início, /). Pela UI real:
// redirecionamentos sem sessão/carreira, dados do save (pré-temporada e
// semana de jogo), escudo oficial, NENHUMA escrita no save pela v2,
// acessibilidade/360 px e estado de erro com "Tentar novamente". (O item
// 7, "a versão anterior não trata links vindos da v2", saiu no lote L1 do
// plano "testes sem a tela antiga": a tela antiga não é mais aberta.)
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { ensureDailyClaimed, noMotor, ateOInicio, pularPreTemporada } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  page.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  const base = "http://localhost:8787";

  // 1) Sem sessão: login da própria v2 (fase 2), sem sair de /carreira.
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".ac-form", { timeout: 10000 }).catch(() => {});
  const l1 = await page.evaluate(() => ({ path: location.pathname, title: document.querySelector("h1")?.textContent || "" }));
  check("1) Sem sessão, / mostra o login da v2 (sem ir para /carreira-old):", l1.path === "/" && l1.title === "Entrar na sua conta", JSON.stringify(l1));

  const email = `v2inicio${Date.now()}@teste.com`;
  await page.evaluate(async ({ email }) => {
    await fetch("/api/auth/signup", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: "Murilo Almeida", email, password: "senha123", phone: "11999999999", plan: "freemium" }) });
    await fetch("/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email, password: "senha123" }) });
  }, { email });

  // 2) Com sessão e sem carreira: criação de carreira da própria v2 (fase 2).
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await page.waitForURL(/\/nova$/, { timeout: 10000 }).catch(() => {});
  check("2) Sem carreira, / abre a criação de carreira da v2 (/nova):", /\/nova$/.test(page.url()), page.url());
  // A carreira é criada pelo motor da v2 (os mesmos comandos da tela de
  // criação), ainda na pré-temporada; a primeira entrada, pelas telas da v2.
  const criada = await noMotor(page, async (M) => { const c = await M.ponte.escolherCompeticao("brasileirao"); return c.ok ? M.ponte.criarCarreira("fla") : c; }, null, { comCarreira: false });
  if (!criada || !criada.ok) throw new Error("criar: " + JSON.stringify(criada));
  await page.goto(base + "/", { waitUntil: "domcontentloaded" });
  await ateOInicio(page);
  await ensureDailyClaimed(page);
  const legacy = await noMotor(page, ({ CAREER, clube }) => ({ cash: clube.fmtBRLShort(CAREER.finances.cash), goal: CAREER.boardGoal.label }));
  await page.goto("about:blank");

  // 3) Pré-temporada: composição da referência com dados reais.
  const v2 = await ctx.newPage();
  const writes = [];
  v2.on("request", (r) => { if (r.url().includes("/api/career") && r.method() !== "GET") writes.push(`${r.method()} ${r.url()}`); });
  await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home", { timeout: 15000 });
  const pre = await v2.evaluate(() => ({
    title: document.querySelector(".home-title").textContent,
    comp: document.querySelector(".home-sub").textContent,
    count: document.querySelector(".nh-count")?.textContent || "",
    club: document.querySelector(".home-club")?.getAttribute("aria-label") || "",
    crest: document.querySelector(".nh-gt img")?.getAttribute("src"),
    teams: [...document.querySelectorAll(".nh-gt b")].map((b) => b.textContent),
    line: document.querySelector(".nh-sec-r")?.textContent || "",
    phase: document.querySelector(".nh-game-when")?.textContent || "",
    cta: document.querySelector(".cta").textContent.trim(), ctaHref: document.querySelector(".cta").getAttribute("href"),
    stats: !!document.querySelector(".nh-game-foot"),
    rows: [...document.querySelectorAll(".home-list .row-title")].map((x) => x.textContent),
    value: document.querySelector(".row-value")?.textContent,
    tabs: [...document.querySelectorAll(".tab")].map((t) => t.textContent),
    acts: document.querySelectorAll(".nh-dec .nh-act").length, // HOME-REDESIGN-005: opções no cartão
  }));
  // SEMANA-001 (R01): o título é a data do relógio diário; abaixo, o período e os dias até o jogo.
  // INICIO-NOTICIAS-001 (R2) + HOME-REDESIGN-005: o Início é Notícias; abaixo, a data completa e o período; a contagem do jogo ao lado do título.
  check("3a) Topo 'Notícias', data do relógio (segunda de manhã, com ano), dias até o jogo e clube reais:", pre.title === "Notícias" && /^Segunda, \d{1,2} de [a-zç]+ de \d{4} · Manhã$/.test(pre.comp) && /^Jogo em \d+ dias$/.test(pre.count) && /^Flamengo, temporada/.test(pre.club), JSON.stringify(pre));
  check("3b) Confronto real com escudo oficial, competição · rodada e fase da pré-temporada:",
    pre.teams.includes("Flamengo") && pre.crest && pre.crest.startsWith("/img/teams/") && /· Rodada 1$/.test(pre.line) && /Pré-temporada · semana \d+ de \d+$/.test(pre.phase), JSON.stringify(pre));
  // INICIO-NOTICIAS-001 (R3): o dia só avança com a decisão do dia respondida.
  check("3c) CTA real (botão no lugar, 'Decida o dia para avançar' com a decisão do dia aberta) e sem posição/forma inventadas:",
    pre.cta === "Decida o dia para avançar" && pre.ctaHref === null && pre.acts >= 2 && !pre.stats, JSON.stringify(pre));
  check("3d) Navegação Início/Elenco/Jogos/Mais (objetivo e finanças ficam no Clube):",
    JSON.stringify(pre.tabs) === JSON.stringify(["Início", "Elenco", "Jogos", "Mais"]), JSON.stringify({ pre, legacy }));

  // 4) Semana de jogo: o técnico avança dia a dia até o dia do jogo
  // (INICIO-NOTICIAS-001); o próximo jogo aparece compacto.
  await pularPreTemporada(page);
  await v2.reload({ waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home", { timeout: 15000 });
  const match = await v2.evaluate(() => ({ cta: document.querySelector(".cta").textContent.trim(), href: document.querySelector(".cta").getAttribute("href"), line: document.querySelector(".nh-sec-r")?.textContent || "", when: document.querySelector(".nh-game-when")?.textContent || "" }));
  check("4) Semana de jogo: botão de avançar (dia a dia até o jogo), data do jogo + Rodada 1, sem linha de fase:",
    /^(Avançar|Decida o dia para avançar)$/.test(match.cta) && match.href === null && /· Rodada 1$/.test(match.line) && /^(Hoje|Amanhã|[A-ZÁ][a-zá]{2}, \d{2} [a-zç]{3})$/.test(match.when), JSON.stringify(match));
  check("5) A v2 não gravou nada no save (só leitura):", writes.length === 0, JSON.stringify(writes));

  // 6) Acessibilidade e 360 px: zoom bloqueado (ZOOM-V2, decisão do Murilo), sem rolagem horizontal, alvos ≥ 44 px.
  await v2.setViewportSize({ width: 360, height: 780 });
  await v2.waitForTimeout(200);
  const a11y = await v2.evaluate(() => ({
    viewport: document.querySelector('meta[name="viewport"]').content,
    overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && r.height < 44; }).map((el) => el.className),
    lang: document.documentElement.lang,
  }));
  check("6) Zoom bloqueado (ZOOM-V2), sem rolagem horizontal em 360 px, alvos ≥ 44 px, lang pt-BR:",
    /user-scalable\s*=\s*no/.test(a11y.viewport) && /maximum-scale\s*=\s*1/.test(a11y.viewport) && a11y.overflow <= 0 && a11y.small.length === 0 && a11y.lang === "pt-BR", JSON.stringify(a11y));

  // 8) Erro de rede ao carregar a carreira: estado de erro com retry
  // funcional. Contexto sem service worker (o SW da raiz, registrado pela
  // versão atual, responde /api/career do cache quando a rede falha —
  // comportamento offline legítimo, mas impede simular a falha aqui).
  const errCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", storageState: await ctx.storageState() });
  const ep = await errCtx.newPage();
  let failNext = true;
  await ep.route((u) => new URL(u).pathname === "/api/career", (r) => (failNext ? r.abort() : r.continue()));
  await ep.goto(base + "/", { waitUntil: "domcontentloaded" });
  await ep.waitForSelector('[role="alert"] .state-btn', { timeout: 15000 }).catch(() => {});
  const err = await ep.evaluate(() => document.querySelector('[role="alert"]')?.textContent || "");
  failNext = false;
  await ep.click(".state-btn").catch(() => {});
  const recovered = await ep.waitForSelector(".home", { timeout: 15000 }).then(() => true, () => false);
  check("8) Falha ao carregar mostra erro com 'Tentar novamente', e tentar de novo recupera:", err.includes("Não foi possível carregar.") && recovered, err);
  await errCtx.close();

  // 9) Rotas (fase 11): a v2 é a raiz; /carreira/… e /carreira-v2/… levam
  // ao mesmo caminho na raiz; desde a G2d, /carreira/motor também (a página
  // escondida saiu).
  const r9 = await page.evaluate(async () => {
    const v2 = await (await fetch("/")).text();
    const red = await fetch("/carreira/tabela?divisao=b", { redirect: "manual" });
    const fol = await fetch("/carreira/tabela?divisao=b");
    const fol2 = await fetch("/carreira-v2/tabela?divisao=b");
    const motor = await (await fetch("/carreira/motor")).text();
    // Bundle (AUD-01): tipos certos e, para arquivo inexistente, 404 — nunca
    // o HTML do portal no lugar de um JS.
    const js = v2.match(/\/carreira\/assets\/[^"]+\.js/)[0], css = v2.match(/\/carreira\/assets\/[^"]+\.css/)[0];
    const type = async (u) => { const r = await fetch(u, { cache: "no-store" }); return `${r.status} ${(r.headers.get("content-type") || "").split(";")[0]}`; };
    const types = { js: await type(js), css: await type(css), webp: await type("/carreira/assets-scene/cen-02-estadio-header.webp"), missing: await type("/carreira/assets/nao-existe-123.js") };
    const path = (r) => new URL(r.url).pathname + new URL(r.url).search;
    return { v2: v2.includes('id="root"') && v2.includes("/carreira/assets/") && v2.includes("noindex"), motor: !motor.includes("btnConfirmClub") && motor.includes('id="root"'), red: red.type === "opaqueredirect" || red.status === 301, fol: path(fol), fol2: path(fol2), types };
  });
  check("9) / serve a v2; /carreira/… e /carreira-v2/… redirecionam para a raiz (inclusive /carreira/motor, sem a página escondida); JS/CSS/webp com o tipo certo e arquivo inexistente do bundle = 404:",
    r9.v2 && r9.motor && r9.red && r9.fol === "/tabela?divisao=b" && r9.fol2 === "/tabela?divisao=b" && r9.types.js === "200 application/javascript" && r9.types.css === "200 text/css"
      && r9.types.webp === "200 image/webp" && r9.types.missing === "404 text/plain", JSON.stringify(r9));

  await browser.close();
})();
