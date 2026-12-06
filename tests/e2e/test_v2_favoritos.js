// FAVORITOS-001 (06/12/2026) — favoritos na v2 (regras F1–F7,
// motor/favoritos.js, comando favoritar da ponte).
//  1) Mercado: a estrela da linha marca o jogador (save e atalho "Favoritos (1)").
//  2) Atalho "Favoritos": só os favoritos na lista e conta como filtro ativo.
//  3) Ficha do alvo: estrela marcada; desmarcar tira do save e a lista
//     filtrada mostra o aviso de vazio.
//  4) Elenco: estrela no Perfil; a linha do elenco ganha a estrela e o
//     filtro "Favoritos" mostra só ele.
//  5) F5: com 50 favoritos a estrela avisa o limite e não marca.
//  6) 360 px sem rolagem lateral e sem erro na página.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, noMotor, saveNoServidor } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  const base = "http://localhost:8787";
  await newCareer(page, `v2fav${Date.now()}@teste.com`);

  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (e) => erros.push(e.message));
  const abrir = async (path, sel) => { await v2.goto(base + path, { waitUntil: "domcontentloaded" }); await v2.waitForSelector(sel, { timeout: 30000 }); };
  const pressed = (sel) => v2.getAttribute(sel, "aria-pressed");

  // 1) Mercado: estrela da primeira linha.
  await abrir("/mercado", ".mk-list li .fav-btn");
  const nome1 = await v2.textContent(".mk-list li .row-title");
  await v2.click(".mk-list li .fav-btn");
  await v2.waitForSelector('.mk-favchip:has-text("Favoritos (1)")', { timeout: 10000 });
  const s1 = await saveNoServidor(page);
  const favId = (s1.favoritos || [])[0];
  check("1) Mercado: a estrela marca o jogador (save com 1 favorito, estrela ligada, atalho 'Favoritos (1)'):",
    (s1.favoritos || []).length === 1 && (await pressed(".mk-list li .fav-btn")) === "true", JSON.stringify({ nome1, fav: s1.favoritos }));

  // 2) Atalho "Favoritos".
  await v2.click(".mk-favchip");
  await v2.waitForFunction(() => document.querySelectorAll(".mk-list li").length === 1, null, { timeout: 10000 });
  const f2 = await v2.evaluate(() => ({ n: document.querySelectorAll(".mk-list li").length, nome: document.querySelector(".mk-list li .row-title").textContent, btn: document.querySelector(".sq-filter").textContent, chip: document.querySelector(".mk-favchip").getAttribute("aria-pressed") }));
  check("2) Atalho 'Favoritos': só o favorito na lista e 'Filtros (1)':", f2.n === 1 && f2.nome === nome1 && f2.btn === "Filtros (1)" && f2.chip === "true", JSON.stringify(f2));

  // 3) Ficha do alvo.
  const clube = await noMotor(page, (M, id) => Object.entries(M.CAREER.leagueSquads || {}).find(([, sq]) => (sq || []).some((p) => String(p.id) === id))?.[0], favId);
  await abrir(`/mercado/alvo?clube=${encodeURIComponent(clube)}&id=${encodeURIComponent(favId)}`, ".fav-btn");
  const on3 = await pressed(".fav-btn");
  await v2.click(".fav-btn");
  await v2.waitForFunction(() => document.querySelector(".fav-btn").getAttribute("aria-pressed") === "false" && /Removido/.test(document.querySelector(".fav-msg").textContent), null, { timeout: 10000 });
  const s3 = await saveNoServidor(page);
  await abrir("/mercado", ".mk-favchip");
  await v2.click(".mk-favchip");
  await v2.waitForSelector('.sq-count:has-text("Nenhum favorito ainda")', { timeout: 10000 });
  check("3) Ficha do alvo: estrela marcada; desmarcar tira do save; o filtro sem favoritos explica o vazio:",
    on3 === "true" && (s3.favoritos || []).length === 0, JSON.stringify({ on3, fav: s3.favoritos }));

  // 4) Elenco: Perfil → linha → filtro.
  const meu = await noMotor(page, (M) => { const p = M.CAREER.squad.find((x) => x.origin !== "base"); return { id: String(p.id), total: M.CAREER.squad.length }; });
  await abrir(`/elenco/jogador?id=${encodeURIComponent(meu.id)}`, ".pf-name-row .fav-btn");
  await v2.click(".pf-name-row .fav-btn");
  await v2.waitForFunction(() => document.querySelector(".pf-name-row .fav-btn").getAttribute("aria-pressed") === "true" && /Adicionado/.test(document.querySelector(".fav-msg").textContent), null, { timeout: 10000 });
  const s4 = await saveNoServidor(page);
  await abrir("/elenco", ".sq-tools");
  const marcadas = await v2.locator(".sq-row .sq-fav").count();
  await v2.click(".sq-filter");
  await v2.waitForSelector("#ft-t");
  await v2.locator('[aria-labelledby="ft-sit"] .pr-seg-btn', { hasText: "Favoritos" }).click();
  await v2.click('[role="dialog"] .cta');
  await v2.waitForSelector(".sq-count");
  const f4 = await v2.evaluate(() => ({ n: document.querySelectorAll(".sq-row").length, aria: document.querySelector(".sq-row").getAttribute("aria-label") }));
  check("4) Elenco: estrela no Perfil salva; a linha mostra a estrela e o filtro 'Favoritos' mostra só ele:",
    (s4.favoritos || []).includes(meu.id) && marcadas === 1 && f4.n === 1 && /favorito\. Ver perfil$/.test(f4.aria), JSON.stringify({ fav: s4.favoritos, marcadas, f4 }));

  // 5) Limite de 50.
  const lim = await noMotor(page, (M) => {
    const ids = Object.values(M.CAREER.leagueSquads || {}).flat().map((p) => String(p.id));
    M.CAREER.favoritos = ids.slice(0, 50);
    return M.persistir().then(() => ({ prox: ids[50] }));
  });
  const clube5 = await noMotor(page, (M, id) => Object.entries(M.CAREER.leagueSquads || {}).find(([, sq]) => (sq || []).some((p) => String(p.id) === id))?.[0], lim.prox);
  await abrir(`/mercado/alvo?clube=${encodeURIComponent(clube5)}&id=${encodeURIComponent(lim.prox)}`, ".fav-btn");
  await v2.click(".fav-btn");
  await v2.waitForFunction(() => /Limite de 50/.test(document.querySelector(".fav-msg").textContent), null, { timeout: 10000 });
  const s5 = await saveNoServidor(page);
  check("5) F5: com 50 favoritos a estrela avisa o limite, fica desligada e o save não muda:",
    (await pressed(".fav-btn")) === "false" && (s5.favoritos || []).length === 50 && !(s5.favoritos || []).includes(lim.prox), JSON.stringify({ n: (s5.favoritos || []).length }));

  // 6) 360 px.
  await v2.setViewportSize({ width: 360, height: 780 });
  const larguras = [];
  for (const [p, sel] of [["/mercado", ".mk-list li .fav-btn"], [`/elenco/jogador?id=${encodeURIComponent(meu.id)}`, ".pf-name-row"]]) {
    await abrir(p, sel);
    larguras.push(await v2.evaluate(() => document.documentElement.scrollWidth - innerWidth));
  }
  check("6) 360 px sem rolagem lateral no Mercado e no Perfil; sem erro na página:", larguras.every((x) => x <= 0) && erros.length === 0, JSON.stringify({ larguras, erros }));

  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
