// ECON-002 (economia v7, 21/12/2026): Verba da diretoria e Finanças na v2.
//  1) Finanças (carreira nova, v7): "Verba da diretoria" no lugar de
//     "Ajustar teto com o caixa"; "Contas da temporada" fecham com o caixa.
//  2) Sem recursos livres (clube grande da Série A: caixa − orçamento já
//     comprometido < reserva), a tela explica e não oferece divisão.
//     Com caixa a mais (fixture), a tela mostra caixa, reserva e recursos livres da ponte; a
//     divisão escolhida é autorizada sem mexer no caixa, o teto sobe a parte
//     da folha e Finanças passa a mostrar a verba autorizada.
//  3) /financas/teto na v7 explica a mudança e leva à verba.
//  4) 360 px sem rolagem horizontal e alvos ≥ 44 px.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { carreiraV2, noMotor, saveNoServidor, base } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.on("dialog", (d) => d.dismiss());
  page.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await carreiraV2(page, `verba${Date.now()}@teste.com`);
  const fmt = (v) => page.evaluate((v) => {
    const abs = Math.abs(v); if (abs >= 1e6) return `R$ ${(abs / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
    if (abs >= 1e3) return `R$ ${(abs / 1e3).toLocaleString("pt-BR", { maximumFractionDigits: 0 })} mil`; return `R$ ${abs}`;
  }, v);

  // 1) Finanças.
  await page.goto(base + "/financas", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".fn", { timeout: 30000 });
  const f1 = await page.evaluate(() => ({ verba: !!document.querySelector("a.fn-verba"), teto: [...document.querySelectorAll("a.row")].some((a) => /Ajustar teto com o caixa/.test(a.textContent)),
    contas: document.querySelector(".fn-books")?.textContent || "" }));
  check("1) Finanças v7: 'Verba da diretoria' no lugar do teto com caixa; contas da temporada fecham:",
    f1.verba && !f1.teto && /Contas da temporada/.test(f1.contas) && /As contas fecham com o caixa/.test(f1.contas), JSON.stringify(f1));

  // 2) Verba.
  await page.click("a.fn-verba");
  await page.waitForSelector(".vb .wk-item", { timeout: 30000 });
  const sem = await noMotor(page, (M) => M.ponte.verbaDaDiretoria());
  const w2 = await page.evaluate(() => ({ why: document.querySelector(".cal-foot .sp-why")?.textContent || "", opts: document.querySelectorAll(".vb-opt").length, cta: !!document.querySelector(".cal-foot .cta") }));
  check("2a) Sem recursos livres: a tela explica e não oferece divisão:", sem.livres === 0 && /reserva/.test(w2.why) && w2.opts === 0 && !w2.cta, JSON.stringify({ livres: sem.livres, w2 }));
  await noMotor(page, (M) => { M.CAREER.finances.cash += 60e6; return M.persistir(); });
  await page.goto(base + "/financas/verba", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".vb-opt", { timeout: 30000 });
  const info = await noMotor(page, (M) => M.ponte.verbaDaDiretoria());
  const c0 = await saveNoServidor(page);
  const t2 = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".wk-item")].map((i) => [i.querySelector("dt").textContent, i.querySelector("dd").textContent])));
  const op = info.previas.find((p) => p.pctFolha === 50);
  await page.locator(".vb-opt", { hasText: "50% contratações" }).click();
  await page.click(".cal-foot .cta");
  await page.waitForSelector(".pr-ok", { timeout: 15000 });
  const msg = await page.evaluate(() => document.querySelector(".pr-ok").textContent);
  const c2 = await saveNoServidor(page);
  await page.goto(base + "/financas", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".fn", { timeout: 30000 });
  const auth = await page.evaluate(() => document.querySelector(".fn-auth")?.textContent || "");
  check("2b) Verba (com caixa a mais): números da ponte; a divisão é autorizada sem mexer no caixa, o teto sobe a folha e Finanças mostra a verba:",
    t2["Caixa"] === await fmt(info.caixa) && t2["Recursos livres"] === await fmt(info.livres) && info.livres > 0
      && c2.finances.cash === c0.finances.cash && c2.finances.wageCap === c0.finances.wageCap + op.folhaMensal
      && c2.economia.autorizacao.compras === op.compras && /O caixa não mudou/.test(msg) && /Verba da diretoria/.test(auth),
    JSON.stringify({ t2, info: { livres: info.livres, caixa: info.caixa }, op, msg, auth, antes: c0.finances, depois: c2.finances }));

  // 3) Teto com o caixa na v7.
  await page.goto(base + "/financas/teto", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#tc-v7", { timeout: 30000 });
  const t3 = await page.evaluate(() => ({ txt: document.querySelector(".wk-sec").textContent, link: !!document.querySelector(`a[href$="/financas/verba"]`), input: !!document.querySelector("#tc-v") }));
  check("3) /financas/teto na v7 explica a mudança e leva à verba:", /cobrava os salários duas vezes/.test(t3.txt) && t3.link && !t3.input, JSON.stringify(t3));

  // 4) 360 px.
  await page.goto(base + "/financas/verba", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".vb .wk-item", { timeout: 30000 });
  await page.setViewportSize({ width: 360, height: 780 });
  await page.waitForTimeout(200);
  const s4 = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button, input")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && r.height < 44; }).map((el) => el.className || el.tagName) }));
  check("4) 360 px sem rolagem horizontal e alvos ≥ 44 px:", s4.overflow <= 0 && s4.small.length === 0, JSON.stringify(s4));

  await browser.close();
  console.log("OK");
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
