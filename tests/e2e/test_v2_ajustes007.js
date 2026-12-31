// AJUSTES-007 (31/12/2026), pela tela da v2:
//  (a) no domingo, a Início leva ao resumo da semana que fecha (/semana),
//      lido do save; em dia de semana o atalho não aparece;
//  (d) a notícia aberta mostra o resumo guardado pelo motor; a antiga, sem
//      resumo, segue como antes;
//  (e) "Sair" abre a folha "Sair da conta?": Cancelar fica; Sair sai.
// (b) coletiva em 1 toque: test_v2_posjogo.js. (c) posição na troca:
// test_v2_subst_fifa.js.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, base, noMotor, inicioPronto } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  await newCareer(page, `v2aj7${Date.now()}@teste.com`);
  await page.goto("about:blank");
  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (err) => erros.push(err.message));
  const inicio = async () => {
    await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
    await v2.waitForSelector(".home", { timeout: 40000 });
    await inicioPronto(v2);
  };
  await inicio();

  // Põe o relógio num dia da semana (0 = segunda … 6 = domingo), com uma
  // notícia de hoje com resumo e outra sem, e grava.
  const noDia = (d) => noMotor(v2, async (M, d) => {
    const C = M.CAREER, rel = M.estado.carreiraAtual().relogioDia || {};
    C.relogioDia = { ...rel, ano: C.calendar.year, wi: C.calendar.idx, dia: d, per: 2 };
    const seg = (() => { const w = C.calendar.weeks[C.calendar.idx]; const [mm, dd] = w.d.split("-").map(Number); return new Date(Date.UTC(w.a || C.calendar.year, mm - 1, dd)); })();
    const hoje = new Date(seg.getTime() + d * 86400000).toISOString().slice(0, 10);
    C.newsFeed = [
      { type: "lider", mine: false, texto: "Clube Teste é o novo líder", resumo: "Chega a 9 pontos depois da rodada 3; antes estava em 2º.", dt: hoje, pe: 1 },
      { type: "goleada", mine: false, texto: "Notícia antiga sem resumo", dt: hoje, pe: 1 },
      ...(C.newsFeed || []).filter((n) => !/^(Clube Teste é o novo líder|Notícia antiga sem resumo)$/.test(n.texto)),
    ];
    await M.persistir();
    return hoje;
  }, d);

  // (a) Dia de semana: sem atalho.
  await noDia(3);
  await inicio();
  const semAtalho = await v2.locator(".dy-summary[href*='domingo']").count();

  // (a) Domingo: atalho → resumo da semana.
  const hoje = await noDia(6);
  await inicio();
  const atalho = await v2.locator(".dy-summary[href*='domingo']").count();
  await v2.click(".dy-summary[href*='domingo']");
  await v2.waitForFunction(() => (document.querySelector("h1") || {}).textContent === "Resumo da semana", null, { timeout: 15000 });
  const r = await v2.evaluate(() => ({ path: location.pathname, sub: document.querySelector(".screen-sub").textContent, secs: [...document.querySelectorAll(".wk-sec .kicker-caps")].map((h) => h.textContent), news: [...document.querySelectorAll(".wr .nw-title")].map((t) => t.textContent) }));
  await v2.setViewportSize({ width: 360, height: 780 });
  await v2.waitForTimeout(200);
  const w360 = await v2.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await v2.setViewportSize({ width: 390, height: 844 });
  check("1) Domingo: 'Ver resumo da semana' na Início abre /semana com jogos, treino, moral, finanças e notícias da semana (lido do save); em dia de semana o atalho não aparece:",
    semAtalho === 0 && atalho === 1 && r.path === "/semana" && r.secs.join("|") === "Jogos e resultados|Treino|Moral|Finanças|Notícias da semana" && r.news.includes("Clube Teste é o novo líder") && / a /.test(r.sub),
    JSON.stringify({ semAtalho, atalho, r, hoje }));
  check("2) 360 px sem rolagem lateral no resumo da semana:", w360 <= 0, JSON.stringify({ w360 }));
  await v2.click(".wr .cal-foot .cta");
  await v2.waitForSelector(".home", { timeout: 15000 });

  // (d) Notícia aberta: o resumo do motor; a antiga não abre (sem resumo).
  await inicioPronto(v2);
  const item = v2.locator(".nh-item", { hasText: "Clube Teste é o novo líder" }).first();
  await item.waitFor({ timeout: 15000 });
  // Abre as duas (o destaque do dia pode já ter aberto uma delas).
  for (const t of ["Clube Teste é o novo líder", "Notícia antiga sem resumo"]) {
    const h = v2.locator(".nh-item", { hasText: t }).first().locator("button.nh-item-head");
    if ((await h.count()) && (await h.getAttribute("aria-expanded")) !== "true") await h.click();
  }
  await v2.waitForTimeout(200);
  const d = await v2.evaluate(() => {
    const it = [...document.querySelectorAll(".nh-item")];
    const com = it.find((x) => /Clube Teste é o novo líder/.test(x.textContent));
    const sem = it.find((x) => /Notícia antiga sem resumo/.test(x.textContent));
    return { aberto: com && (com.querySelector(".nh-item-more p") || {}).textContent, semResumo: !!sem && !sem.querySelector(".nh-item-more p") };
  });
  check("3) A notícia aberta mostra o resumo do motor; a antiga, sem resumo, segue como antes (sem texto):",
    d.aberto && d.aberto === "Chega a 9 pontos depois da rodada 3; antes estava em 2º." && d.semResumo, JSON.stringify(d));

  // (e) Sair: pede confirmação.
  await v2.goto(base + "/mais", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".hb-logout", { timeout: 15000 });
  await v2.click(".hb-logout");
  await v2.waitForSelector("#hb-out-t", { timeout: 5000 });
  const folha = await v2.evaluate(() => ({ t: document.querySelector("#hb-out-t").textContent, btns: [...document.querySelectorAll('[role="alertdialog"] button, [role="dialog"] button')].map((b) => b.textContent) }));
  await v2.click('button:has-text("Cancelar")');
  await v2.waitForFunction(() => !document.querySelector("#hb-out-t"), null, { timeout: 5000 });
  const ficou = await v2.evaluate(() => location.pathname);
  await v2.click(".hb-logout");
  await v2.waitForSelector("#hb-out-t", { timeout: 5000 });
  await v2.click(".hb-sheet-cta");
  await v2.waitForFunction(() => !document.querySelector(".hb-logout"), null, { timeout: 15000 });
  const sessao = await v2.evaluate(async () => (await (await fetch("/api/auth/me", { credentials: "same-origin" })).json()).authenticated);
  check("4) 'Sair' abre 'Sair da conta?' com Sair e Cancelar; Cancelar fica no Mais; Sair encerra a sessão:",
    folha.t === "Sair da conta?" && folha.btns.join("|") === "Sair|Cancelar" && ficou === "/mais" && sessao === false, JSON.stringify({ folha, ficou, sessao }));

  check("5) Sem erro na página:", erros.length === 0, JSON.stringify(erros.slice(0, 3)));
  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
