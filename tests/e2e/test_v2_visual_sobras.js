// VISUAL-001 (sobras) — três ajustes pelas telas da v2:
//  1) Treino: a sugestão da comissão nomeia os titulares cansados pelo nome
//     curto ("Poupar F. Almeida e I. Santos e mais 1"), não só a inicial.
//  2) Mercado: "Passar · próximo alvo" abre o próximo da lista (mesma ordem
//     e filtros); aberto fora da lista, o botão não aparece.
//  3) Escalação: "Simular partida" joga direto até o Resultado, gravado no
//     save, sem passar pelo Ao vivo.
//  4) 320/360/390 px: sem rolagem horizontal e alvos ≥ 44 px nos botões novos.
// CAP_OUT=<pasta>: grava as capturas (390 e 320).
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, noMotor, retomarParadasAutomaticas } = require("./_v2_carreira");
const OUT = process.env.CAP_OUT || null;
const base = "http://localhost:8787";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: OUT ? 2 : 1 });
  await retomarParadasAutomaticas(ctx);
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.dismiss());
  const erros = []; p.on("pageerror", (e) => erros.push(e.message));
  await newCareer(p, `v2sobras${Date.now()}@teste.com`);

  const ruins = [];
  const medir = (sel) => p.evaluate((sel) => ({ over: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll(sel)].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }), sel);
  const varrer = async (nome, sel, shot) => {
    for (const w of [320, 360, 390]) {
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 780 }); await p.waitForTimeout(150);
      const m = await medir(sel); if (m.over > 0 || m.small.length) ruins.push([nome, w, m]);
      if (OUT && w !== 360) { if (shot) await p.locator(shot).scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/${nome}_${w}.png` }); }
    }
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(100);
  };

  // 1) Treino: três titulares de linha abaixo de 70%.
  const tired = await noMotor(p, async (M) => {
    const C = M.CAREER; const by = new Map(C.squad.map((x) => [x.id, x]));
    const xi = C.lineup.starters.filter((id) => id && by.get(id) && by.get(id).group !== "G").slice(0, 3);
    C.squad.forEach((x) => { x.condition = xi.includes(x.id) ? 55 : 95; });
    await M.persistir();
    return xi.map((id) => by.get(id).name);
  });
  await p.goto(base + "/treino", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".tr-spare-title", { timeout: 20000 });
  const spare = await p.textContent(".tr-spare-title");
  const last = (n) => n.trim().split(/\s+/).slice(-1)[0];
  const ok1 = /^Poupar \S+ .+ e \S+ .+ e mais 1$/.test(spare) && spare.includes(last(tired[0])) && spare.includes(last(tired[1]));
  check("1) Treino: 'Poupar <nome curto> e <nome curto> e mais 1' (com o sobrenome, não só a inicial):", ok1, JSON.stringify({ spare, tired }));
  if (OUT) { await p.locator(".tr-spare").scrollIntoViewIfNeeded(); await p.screenshot({ path: `${OUT}/treino_poupar_390.png` }); }

  // 2) Mercado: abre o 1º da lista e passa para o 2º.
  await p.goto(base + "/mercado", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".mk-list li .sp-player", { timeout: 30000 });
  const hrefs = await p.evaluate(() => [...document.querySelectorAll(".mk-list li .sp-player")].slice(0, 3).map((a) => new URL(a.href).searchParams.get("id")));
  await p.click(".mk-list li .sp-player");
  await p.waitForSelector(".tg-pass", { timeout: 20000 });
  const id0 = await p.evaluate(() => new URLSearchParams(location.search).get("id"));
  await varrer("mercado_passar", ".tg-pass", ".tg-pass");
  await p.click(".tg-pass");
  await p.waitForFunction((id) => new URLSearchParams(location.search).get("id") === id, hrefs[1], { timeout: 15000 });
  await p.waitForSelector(".tg-card", { timeout: 15000 });
  const name2 = await p.textContent(".tg-name");
  await p.click(".tg-pass");
  await p.waitForFunction((id) => new URLSearchParams(location.search).get("id") === id, hrefs[2], { timeout: 15000 });
  // "Voltar ao mercado" depois de passar: volta à lista (o passar troca a entrada, não empilha).
  await p.click(".tg-page .link-back");
  await p.waitForSelector(".mk-list", { timeout: 15000 });
  const back = await p.evaluate(() => location.pathname);
  // Aberto fora da lista (recarregando a página do alvo): sem "Passar".
  await p.goto(`${base}/mercado/alvo?${new URL(await p.evaluate(() => document.querySelector(".mk-list li .sp-player").href)).searchParams}`, { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".tg-card", { timeout: 20000 });
  const semPass = await p.locator(".tg-pass").count();
  check("2) Mercado: 'Passar' abre o 2º e o 3º da lista; 'Voltar ao mercado' volta à lista; fora da lista, sem 'Passar':",
    id0 === hrefs[0] && !!name2 && back === "/mercado" && semPass === 0, JSON.stringify({ hrefs, id0, name2, back, semPass }));

  // 3) Escalação → Simular partida.
  const antes = await noMotor(p, ({ CAREER }) => ({ r: CAREER.currentRound, j: (CAREER.standings[String(CAREER.clubId)] || {}).j || 0 }));
  await p.goto(base + "/escalacao", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".lu-sim", { timeout: 20000 });
  await varrer("escalacao_simular", ".lu-sim", ".lu-sim");
  let viuAoVivo = false;
  const poll = setInterval(async () => { try { if (await p.locator(".mt-act, .mt-skip").count()) viuAoVivo = true; } catch (e) { /* navegação */ } }, 100);
  await p.click(".lu-sim");
  await p.waitForSelector(".rs-title", { timeout: 60000 });
  clearInterval(poll);
  let depois = null;
  for (let t = 0; t < 50; t++) { depois = await noMotor(p, ({ CAREER }) => ({ j: (CAREER.standings[String(CAREER.clubId)] || {}).j || 0 })); if (depois.j > antes.j) break; await p.waitForTimeout(200); }
  if (OUT) await p.screenshot({ path: `${OUT}/simular_resultado_390.png` });
  check("3) Escalação: 'Simular partida' vai direto ao Resultado, sem o Ao vivo, e o jogo entra na tabela:",
    !viuAoVivo && depois.j === antes.j + 1, JSON.stringify({ antes, depois, viuAoVivo }));

  check("4) 320/360/390 px: sem rolagem horizontal e botões novos ≥ 44 px:", ruins.length === 0, JSON.stringify(ruins));
  check("5) Sem erro de página:", erros.length === 0, JSON.stringify(erros));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
