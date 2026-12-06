// SAF-001 (05/12/2026) e SAF-002 (06/12/2026) — a SAF pela UI real da v2.
// A venda é uma opção, com rumor, coletiva e andamento antes do desfecho:
//  1) Rumor (motor, 8 rodadas antes do fim, com o caixa abaixo de R$ 3 mi):
//     notícia "… avalia comprar o …" com a marca "SAF" em Notícias, e a
//     negociação "Em conversas" em Finanças.
//  2) Coletiva do jogo seguinte: a pergunta traz o nome do investidor; a
//     resposta A ("a favor") muda a negociação (aporte 18%, meta +2) e entra
//     no registro de coletivas; Finanças mostram a sua posição.
//  3) Virada com a negociação avançada: o clube vira SAF; aporte de 18% da
//     receita com o teto de R$ 30 mi do seu clube; extrato, aviso, notícia;
//     meta do dono; a negociação some de Finanças e entra a seção SAF
//     (1 de 10), 360 px sem rolagem lateral.
//  4) Virada seguinte com o caixa negativo: a 2ª parcela fica retida (não
//     entra no extrato), com aviso; o clube não é comprado de novo.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, serverCareer, skipAutoOpen, noMotor, playV2MatchToEnd } = require("./_v2_carreira");

const base = "http://localhost:8787";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  await newCareer(page, `v2saf${Date.now()}@teste.com`);
  await page.close();

  const v2 = await ctx.newPage();
  v2.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home", { timeout: 20000 });
  const patch = (fn, arg) => v2.evaluate(async ({ src, arg }) => {
    const c = (await (await fetch("/api/career", { cache: "no-store" })).json()).career;
    new Function("c", "arg", src)(c, arg);
    await fetch("/api/career", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) });
  }, { src: `(${fn})(c, arg)`, arg });
  const fimDeTemporada = (caixa) => patch((c, caixa) => {
    Object.keys(c.standings).forEach((id, i) => {
      const s = c.standings[id];
      if (String(id) === String(c.clubId)) { s.pts = 999; s.v = 38; s.j = 38; s.sg = 100; s.gp = 100; } else { s.pts = i; s.j = 38; }
    });
    c.currentRound = 39;
    c.finances.cash = caixa;
    const r = c.safRadar && c.safRadar[String(c.clubId)];
    if (r) r.avancou = true; // o andamento (rodada 36) é sorteado; aqui, a negociação avançou
  }, caixa);
  // O Início pode abrir o assistente/recompensa (skipAutoOpen); as outras telas, não.
  const abrir = async (rota, sel) => {
    await v2.goto(base + rota, { waitUntil: "domcontentloaded" });
    if (rota === "/") await skipAutoOpen(v2);
    await v2.waitForSelector(sel, { timeout: 40000 });
  };
  const virar = async () => {
    await abrir("/", ".home");
    const r = await noMotor(v2, (M) => M.ponte.proximaTemporada());
    await abrir("/", ".home");
    return r;
  };

  // 1) Rumor: a rodada 30 (8 antes do fim) com o caixa em R$ 1 mi e um
  // investidor interessado (chance forçada em 100%).
  const r1 = await noMotor(v2, async (M) => {
    const S = await import("/js/motor/saf.js");
    M.CAREER.finances.cash = 1_000_000;
    const f = S.rodadaDaSaf(M.CAREER, 30, { ...S.SAF_CFG, chanceInteresse: 1 });
    return { f, ok: await M.persistir() };
  });
  const s1 = await serverCareer(v2);
  const meuId = String(s1.clubId);
  const radar1 = s1.safRadar && s1.safRadar[meuId];
  await abrir("/noticias", ".nw-title, .nw-list, h1");
  const noticias = await v2.evaluate(() => [...document.querySelectorAll("li")].map((l) => l.textContent));
  await abrir("/financas", ".fn-saf-talk");
  const f1 = await v2.evaluate(() => document.querySelector(".fn-saf-talk").textContent);
  check("1) Rumor: notícia 'avalia comprar' com a marca SAF em Notícias; Finanças mostram a negociação 'Em conversas':",
    r1.ok && r1.f.rumores.includes(meuId) && radar1 && radar1.coletiva === "pendente"
      && noticias.some((t) => t.includes(`${radar1.dono} avalia comprar`) && t.includes("SAF")) && f1.includes(radar1.dono) && f1.includes("Em conversas"),
    JSON.stringify({ r1, radar1, noticias: noticias.filter((t) => /SAF|avalia/.test(t)).slice(0, 3), f1 }));

  // 2) Coletiva do jogo seguinte: a pergunta da SAF, resposta A.
  await playV2MatchToEnd(v2);
  await v2.waitForSelector('.pz-foot .cta[data-save="saved"]:not([aria-disabled])', { timeout: 30000 });
  await v2.click(".pz-foot .cta");
  await v2.waitForFunction(() => (document.querySelector("h1") || {}).textContent === "Sua vez de falar.", null, { timeout: 20000 });
  const q = await v2.evaluate(() => ({ q: document.querySelector(".pj-question").textContent, a: [...document.querySelectorAll(".pj-answer")].map((b) => b.textContent) }));
  await v2.click(".pj-answer");
  await v2.waitForSelector(".pj-effect", { timeout: 15000 });
  // O resto do pós-jogo (notícias, resultados; proposta: recusar) até o Início.
  for (let k = 0; k < 40 && !(await v2.locator(".home").count()); k++) {
    const ver = await v2.evaluate(() => (document.querySelector("h1") || {}).textContent || "").catch(() => "");
    if (ver === "Uma oferta chegou.") await v2.click(".pj .cal-foot .link-back", { timeout: 3000 }).catch(() => {});
    else await v2.click(".pj .cal-foot .cta", { timeout: 3000 }).catch(() => {});
    await v2.waitForTimeout(300);
  }
  const s2 = await serverCareer(v2);
  const radar2 = s2.safRadar && s2.safRadar[meuId];
  await abrir("/financas", ".fn-saf-talk");
  const f2 = await v2.evaluate(() => document.querySelector(".fn-saf-talk").textContent);
  check("2) Coletiva: pergunta com o nome do investidor; a resposta A muda a negociação (18%, meta +2), entra no registro e aparece em Finanças:",
    q.q.includes(radar1.dono) && q.a.length === 3 && /investidor sério/.test(q.a[0]) && radar2 && radar2.coletiva === "A" && radar2.fracao === 0.18 && radar2.degraus === 2
      && (s2.pressLog || [])[0] && /SAF/.test(s2.pressLog[0].gatilho) && f2.includes("a favor da venda"),
    JSON.stringify({ q, radar2, log: (s2.pressLog || [])[0], f2 }));

  // 3) Virada com a negociação avançada e o caixa em −R$ 1 mi.
  await fimDeTemporada(-1_000_000);
  const s3a = await serverCareer(v2);
  const receita = s3a.economia && s3a.economia.clube && s3a.economia.clube.receitaAnual;
  const esperada = Math.min(30_000_000, Math.round(receita * 0.18 / 1000) * 1000);
  const r3 = await virar();
  const s3 = await serverCareer(v2);
  const me = s3.saf && s3.saf[meuId];
  const ledger = (s3.financeLedger || []).filter((l) => l.type === "saf");
  const notif = (s3.notifications || []).filter((n) => n.type === "saf" && n.text.includes("virou SAF"));
  check("3a) Negociação avançada: o clube vira SAF (quita o negativo; aporte de 18% com o teto de R$ 30 mi), com extrato, aviso, notícia e a meta do dono:",
    r3.ok && !r3.demitido && !!me && me.dono === radar1.dono && me.pagas === 1 && me.divida === 1_000_000 && me.parcela === esperada && ledger.length === 2 && notif.length === 1
      && (s3.newsFeed || []).some((n) => n.type === "saf" && /vira SAF/.test(n.texto)) && s3.boardGoal.dono === true && !s3.safRadar,
    JSON.stringify({ r3: r3.ok, me, esperada, receita, ledger, notif: notif.map((n) => n.text), meta: s3.boardGoal }));
  await abrir("/financas", ".fn-saf");
  const f3 = await v2.evaluate(() => ({ talk: !!document.querySelector(".fn-saf-talk"), lead: document.querySelector(".fn-saf-lead").textContent, itens: [...document.querySelectorAll(".fn-saf .bd-item")].map((d) => [d.querySelector("dt").textContent, d.querySelector("dd").textContent]), regra: document.querySelector(".fn-saf-rule").textContent }));
  await v2.setViewportSize({ width: 360, height: 780 });
  await v2.evaluate(() => document.querySelector(".fn-saf").scrollIntoView());
  const over = await v2.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await v2.screenshot({ path: "_artifacts/saf_financas_360.png" }).catch(() => {});
  await v2.setViewportSize({ width: 390, height: 844 });
  check("3b) Finanças: a negociação sai e entra a seção SAF (dono, aporte, '1 de 10 recebidas', regra); 360 px sem rolagem lateral:",
    !f3.talk && f3.lead.includes(me.dono) && f3.itens.some(([k, v]) => k === "Parcelas" && v.startsWith("1 de 10")) && f3.itens.some(([k]) => k === "Aporte do dono") && /folha dentro do teto/.test(f3.regra) && over <= 0,
    JSON.stringify({ f3, over }));

  // 4) Virada seguinte com o caixa negativo: parcela retida, sem nova compra.
  await fimDeTemporada(-500_000);
  const r4 = await virar();
  const s4 = await serverCareer(v2);
  const me4 = s4.saf[meuId];
  const ledger4 = (s4.financeLedger || []).filter((l) => l.type === "saf");
  check("4) Temporada fechada no negativo: a 2ª parcela fica retida (não entra no extrato), com aviso; o clube não é comprado de novo:",
    r4.ok && me4.pagas === 1 && me4.retidas === 1 && me4.dono === me.dono && ledger4.length === ledger.length && (s4.notifications || []).some((n) => n.type === "saf" && n.text.includes("reteve a parcela 2/10")),
    JSON.stringify({ me4, ledger4 }));

  await browser.close();
})();
