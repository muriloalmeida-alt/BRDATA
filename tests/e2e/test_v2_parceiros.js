// PARCEIROS-001 e EMPRESTIMO-003 (06/12/2026) — clubes parceiros e
// empréstimo a 0% pela v2 (regras P1–P6 e E1–E5, motor/parceiros.js).
//  1) Clube: "Clubes parceiros" e "Centro de treinamento" em Clube; a tela de
//     parceiros mostra os benefícios, os candidatos (divisão abaixo) e firma
//     uma parceria com confirmação (fica no save, na lista e com "Encerrar").
//  2) Grupo SAF: o clube do mesmo dono aparece como parceiro; o Mercado marca
//     "Parceiro" na linha do jogador e na ficha do alvo explica os benefícios.
//  3) Empréstimo a 0% do parceiro: a tela explica, o empréstimo sai sem
//     salário e sem taxa, e o elenco mostra 1 de 3 a 0%.
//  4) Encerrar na virada (com confirmação); 360 px sem rolagem lateral; sem erro.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, noMotor, saveNoServidor } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  const base = "http://localhost:8787";
  await newCareer(page, `v2pc${Date.now()}@teste.com`);
  const fx = await noMotor(page, (M) => {
    const C = M.CAREER;
    C.finances.cash = 900_000_000; C.finances.wageCap = 1e12; C.reputation = 60;
    return M.persistir().then(() => ({ clubId: String(C.clubId) }));
  });

  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (e) => erros.push(e.message));
  const abrir = async (path, sel) => { await v2.goto(base + path, { waitUntil: "domcontentloaded" }); await v2.waitForSelector(sel, { timeout: 30000 }); };

  // 1) Clube e a tela de parceiros.
  await abrir("/clube", ".screen-sub");
  const hub = await v2.evaluate(() => document.body.textContent);
  await abrir("/parceiros", ".pc-ben");
  const t1 = await v2.evaluate(() => ({ ben: document.querySelector(".pc-ben").textContent, cands: [...document.querySelectorAll("#pc-c ~ .pc-row, .pc-row")].map((r) => r.textContent) }));
  const alvo = await v2.evaluate(() => {
    const rows = [...document.querySelectorAll(".pc-row")].filter((r) => r.querySelector("button") && r.querySelector("button").textContent === "Propor" && !r.querySelector("button").getAttribute("aria-disabled"));
    return rows.length ? rows[0].querySelector(".row-title").textContent : null;
  });
  if (alvo) {
    await v2.evaluate((nome) => { const r = [...document.querySelectorAll(".pc-row")].find((x) => x.querySelector(".row-title").textContent === nome); r.querySelector("button").click(); }, alvo);
    await v2.waitForSelector('[role="alertdialog"] .cta', { timeout: 10000 });
    await v2.click('[role="alertdialog"] .cta');
    await v2.waitForFunction((nome) => [...document.querySelectorAll(".pc-row")].some((r) => r.textContent.includes(nome) && /Encerrar/.test(r.textContent)), alvo, { timeout: 15000 });
  }
  const s1 = await saveNoServidor(page);
  check("1) Clube: 'Clubes parceiros' e 'Centro de treinamento'; benefícios e candidatos; firmar com confirmação (save, lista e Encerrar):",
    /Clubes parceiros/.test(hub) && /Centro de treinamento/.test(hub) && /Empréstimo a 0%/.test(t1.ben) && /0 de 3/.test(t1.ben) && !!alvo
      && ((s1.parceiros || {}).avulsas || []).length === 1,
    JSON.stringify({ alvo, ben: t1.ben, n: t1.cands.length, parceiros: s1.parceiros }));

  // 2) Grupo SAF: um clube da sua divisão com o mesmo dono do seu.
  const g = await noMotor(page, async (M) => {
    const C = M.CAREER;
    const mercado = await import("/js/motor/mercado.js");
    const ids = C.divisionTeams[C.competitionId].map((t) => String(t.id)).filter((id) => id !== String(C.clubId) && (C.leagueSquads[id] || []).length > 18);
    const a = ids[0];
    C.saf = { [String(C.clubId)]: { dono: "Horizonte Sports Holding", desde: C.seasonYear, parcela: 1, total: 10, pagas: 1, retidas: 0 }, [a]: { dono: "Horizonte Sports Holding", desde: C.seasonYear, parcela: 1, total: 10, pagas: 1, retidas: 0 } };
    const sq = C.leagueSquads[a];
    const p = sq.filter((x) => mercado.papelNoElenco(x, sq) === "reserva").sort((x, y) => x.overall - y.overall)[0];
    await M.persistir();
    const clube = C.divisionTeams[C.competitionId].find((t) => String(t.id) === a).name;
    return { a, id: String(p.id), nome: p.name, clube };
  });
  await abrir("/mercado", "#mk-q");
  await v2.fill("#mk-q", g.clube);
  await v2.waitForFunction(() => document.querySelectorAll(".mk-list li").length > 0, null, { timeout: 15000 });
  const chip = await v2.evaluate(() => [...document.querySelectorAll(".mk-list li")].filter((li) => li.querySelector(".mk-partner")).length);
  await abrir(`/mercado/alvo?clube=${encodeURIComponent(g.a)}&id=${encodeURIComponent(g.id)}`, ".cal-foot");
  const nota = await v2.evaluate(() => document.querySelector(".mk-partner-note")?.textContent || null);
  await abrir("/parceiros", ".pc-ben");
  const lista2 = await v2.evaluate(() => [...document.querySelectorAll(".pc-row")].map((r) => r.textContent).filter((t) => /Mesmo dono/.test(t)));
  check("2) Grupo SAF: parceiro automático (Mesmo dono); o Mercado marca 'Parceiro' e a ficha explica os benefícios:",
    chip > 0 && !!nota && /0%/.test(nota) && lista2.length === 1 && lista2[0].includes("Horizonte Sports Holding"),
    JSON.stringify({ chip, nota, lista2 }));

  // 3) Empréstimo a 0% do parceiro.
  await abrir(`/mercado/emprestimo?clube=${encodeURIComponent(g.a)}&id=${encodeURIComponent(g.id)}`, "#ln-p");
  await v2.evaluate(() => { [...document.querySelectorAll('[aria-labelledby="ln-p"] button')].find((b) => b.textContent === "0%").click(); });
  await v2.waitForSelector(".mk-zero", { timeout: 5000 });
  const z = await v2.evaluate(() => ({ zero: document.querySelector(".mk-zero").textContent, hint: [...document.querySelectorAll(".mk-hint")].map((x) => x.textContent).join(" | ") }));
  const caixa = (await saveNoServidor(page)).finances.cash;
  await v2.click(".cal-foot .cta");
  await v2.waitForSelector('h1:has-text("Empréstimo fechado.")', { timeout: 20000 });
  const sub3 = await v2.textContent(".screen-sub");
  const s3 = await saveNoServidor(page);
  const q = (s3.squad || []).find((p) => String(p.id) === g.id) || null;
  const acordo = (s3.pendingOffersOut || []).find((o) => String(o.playerId) === g.id && o.status === "acordada");
  check("3) Empréstimo a 0% do parceiro: a tela explica; sai sem salário e sem taxa (ou vira acordo fora da janela):",
    /Clube parceiro/.test(z.zero) && /0 de 3/.test(z.zero) && /não paga salário/.test(z.hint) && /sem salário/.test(sub3)
      && ((q && q.wage === 0 && q.loanWagePct === 0) || (acordo && acordo.emprestimo.percentual === 0)) && s3.finances.cash === caixa,
    JSON.stringify({ z, sub3, q: q && { w: q.wage, pct: q.loanWagePct }, acordo: !!acordo, caixa, depois: s3.finances.cash }));

  // 4) Encerrar a parceria avulsa (vale na virada).
  await abrir("/parceiros", ".pc-ben");
  await v2.evaluate(() => { const r = [...document.querySelectorAll(".pc-row")].find((x) => /Encerrar/.test(x.textContent)); [...r.querySelectorAll("button")].find((b) => b.textContent === "Encerrar").click(); });
  await v2.waitForSelector('[role="alertdialog"]', { timeout: 10000 });
  await v2.evaluate(() => [...document.querySelectorAll('[role="alertdialog"] button')].find((b) => b.textContent === "Encerrar na virada").click());
  await v2.waitForFunction(() => [...document.querySelectorAll(".pc-row")].some((r) => /Termina na virada/.test(r.textContent)), null, { timeout: 15000 });
  const s4 = await saveNoServidor(page);
  await v2.setViewportSize({ width: 360, height: 780 });
  const lat = [];
  for (const [rota, sel] of [["/parceiros", ".pc-ben"], ["/ct", ".ct-sec"], [`/mercado/emprestimo?clube=${encodeURIComponent(g.a)}&id=${encodeURIComponent((s4.leagueSquads[g.a] || [])[0].id)}`, "#ln-p"]]) {
    await abrir(rota, sel);
    lat.push(await v2.evaluate(() => document.documentElement.scrollWidth - innerWidth));
    await v2.screenshot({ path: `_artifacts/parceiros_360_${lat.length}.png`, fullPage: true }).catch(() => {});
  }
  check("4) Encerrar com confirmação (termina na virada); 360 px sem rolagem lateral; sem erro na página:",
    s4.parceiros.avulsas[0].encerrar === true && lat.every((x) => x <= 0) && erros.length === 0, JSON.stringify({ lat, erros, av: s4.parceiros.avulsas }));

  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
