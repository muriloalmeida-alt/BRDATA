// SAF-001 (05/12/2026) — clube com menos de R$ 3 mi em caixa no fim da
// temporada vira SAF, pela UI real da v2. O fim de temporada é preparado no
// save pelo servidor (como test_v2_temporada.js): rodada 39, seu clube 1º e
// o caixa em R$ 1 mi negativo.
//  1) Na virada, o seu clube vira SAF: o dono quita o negativo e paga a 1ª
//     parcela (15% da receita); extrato com as entradas "SAF"; notificação;
//     a meta da nova temporada sobe um degrau.
//  2) Finanças mostram a SAF (dono, aporte por temporada, 1 de 10 parcelas,
//     a regra da próxima); 360 px sem rolagem lateral.
//  3) Clubes da CPU abaixo de R$ 3 mi também viram SAF e o Outro clube mostra
//     o dono.
//  4) Virada seguinte com o caixa negativo: a parcela fica retida (não entra),
//     com aviso; nenhuma compra nova.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, serverCareer, skipAutoOpen, noMotor } = require("./_v2_carreira");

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
  }, caixa);
  const virar = async () => {
    await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
    await v2.waitForSelector(".home", { timeout: 30000 });
    const r = await noMotor(v2, (M) => M.ponte.proximaTemporada());
    await v2.goto(base + "/", { waitUntil: "domcontentloaded" });
    await skipAutoOpen(v2);
    await v2.waitForSelector(".home", { timeout: 40000 });
    return r;
  };

  // 1) Virada com o caixa em −R$ 1 mi.
  await fimDeTemporada(-1_000_000);
  const s0 = await serverCareer(v2);
  const meta0 = s0.boardGoal;
  const r1 = await virar();
  const s1 = await serverCareer(v2);
  const me = s1.saf && s1.saf[String(s1.clubId)];
  const receita = s0.economia && s0.economia.clube && s0.economia.clube.receitaAnual;
  const parcela = Math.round(receita * 0.15 / 1000) * 1000;
  const ledger = (s1.financeLedger || []).filter((l) => l.type === "saf");
  const notif = (s1.notifications || []).filter((n) => n.type === "saf" && n.text.includes("virou SAF"));
  check("1) Caixa abaixo de R$ 3 mi na virada: o seu clube vira SAF (dono, quita o negativo e paga a 1ª parcela de 15% da receita), com extrato, aviso e meta um degrau acima:",
    r1.ok && !r1.demitido && !!me && me.pagas === 1 && me.divida === 1_000_000 && me.parcela === parcela && ledger.length === 2 && notif.length === 1
      && s1.boardGoal.dono === true,
    JSON.stringify({ r1: r1.ok, me, parcela, ledger, notif: notif.map((n) => n.text), meta: [meta0 && meta0.target, s1.boardGoal] }));

  // 2) Finanças mostram a SAF.
  await v2.goto(base + "/financas", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".fn-saf", { timeout: 20000 });
  const f = await v2.evaluate(() => ({ lead: document.querySelector(".fn-saf-lead").textContent, itens: [...document.querySelectorAll(".fn-saf .bd-item")].map((d) => [d.querySelector("dt").textContent, d.querySelector("dd").textContent]), regra: document.querySelector(".fn-saf-rule").textContent }));
  await v2.setViewportSize({ width: 360, height: 780 });
  await v2.evaluate(() => document.querySelector(".fn-saf").scrollIntoView());
  const over = await v2.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await v2.screenshot({ path: "_artifacts/saf_financas_360.png" }).catch(() => {});
  await v2.setViewportSize({ width: 390, height: 844 });
  check("2) Finanças: seção SAF com o dono, o aporte por temporada, '1 de 10 recebidas' e a regra da próxima parcela; 360 px sem rolagem lateral:",
    f.lead.includes(me.dono) && f.itens.some(([k, v]) => k === "Parcelas" && v.startsWith("1 de 10")) && f.itens.some(([k]) => k === "Aporte do dono") && /folha dentro do teto/.test(f.regra) && over <= 0,
    JSON.stringify({ f, over }));

  // 3) CPU: os clubes com menos de R$ 3 mi também viraram SAF; o Outro clube mostra o dono.
  const cpu = Object.entries(s1.saf).filter(([id]) => id !== String(s1.clubId));
  let outro = null;
  if (cpu.length) {
    const [id, s] = cpu[0];
    await v2.goto(base + `/clube-elenco?id=${encodeURIComponent(id)}`, { waitUntil: "domcontentloaded" });
    await v2.waitForSelector(".wk-sec", { timeout: 20000 });
    outro = await v2.evaluate((dono) => [...document.querySelectorAll(".wk-item")].some((r) => r.textContent.includes("SAF") && r.textContent.includes(dono)), s.dono);
  }
  check("3) Clubes da CPU abaixo de R$ 3 mi também viram SAF e o Outro clube mostra 'SAF' com o dono:", cpu.length > 0 && outro === true, JSON.stringify({ n: cpu.length, outro }));

  // 4) Virada seguinte com o caixa negativo: parcela retida, sem nova compra.
  await fimDeTemporada(-500_000);
  const r2 = await virar();
  const s2 = await serverCareer(v2);
  const me2 = s2.saf[String(s2.clubId)];
  // A parcela retida não entra no extrato (o caixa pode voltar ao azul na virada por outras receitas).
  const ledger2 = (s2.financeLedger || []).filter((l) => l.type === "saf");
  check("4) Temporada fechada no negativo: a 2ª parcela fica retida (não entra no extrato), com aviso; o clube não é comprado de novo:",
    r2.ok && me2.pagas === 1 && me2.retidas === 1 && me2.dono === me.dono && ledger2.length === ledger.length && (s2.notifications || []).some((n) => n.type === "saf" && n.text.includes("reteve a parcela 2/10")),
    JSON.stringify({ me2, ledger2 }));

  await browser.close();
})();
