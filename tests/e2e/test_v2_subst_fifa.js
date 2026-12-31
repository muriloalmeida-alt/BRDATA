// SUBST-FIFA-001 (31/12/2026): substituições pela Regra 3 da IFAB/FIFA, pela
// tela da v2 (Pausa → Substituir jogador).
//  1) Duas trocas na mesma pausa gastam uma parada só; a Pausa mostra
//     "X de 5 trocas · 1 de 3 paradas".
//  2) Quem saiu não volta: não aparece entre os que podem entrar e fica em
//     "Já saíram e não voltam".
//  3) Com as 3 paradas usadas, "Substituir jogador" fica inativo com o motivo
//     e a ponte recusa a troca ("sem-paradas").
//  4) Lesão sem parada sobrando: a pendência explica e oferece só "Sair sem
//     substituição" (regra estrita).
//  5) No intervalo a troca volta a valer e não gasta parada.
//  6) 360 px sem rolagem lateral na tela de troca.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, base } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  await newCareer(page, `v2fifa${Date.now()}@teste.com`);
  await page.goto("about:blank");
  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (err) => erros.push(err.message));
  await v2.goto(base + "/partida?iniciar=1", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".mt-score", { timeout: 40000 });
  await v2.evaluate(async () => { const lm = (await import("/js/motor/estado.js")).partidaAtual(); if (lm) lm.pararEmEvento = false; });
  await v2.waitForFunction(() => /^(15|30)/.test(document.querySelector(".mt-min")?.textContent || ""), null, { timeout: 20000 });
  await v2.click(".mt-actions .mt-primary");
  await v2.waitForSelector(".pz-title", { timeout: 10000 });

  const motor = (fn, arg) => v2.evaluate(async ({ src, arg }) => {
    const J = await import("/js/motor/jogo.js"), E = await import("/js/motor/estado.js"), S = await import("/js/motor/substituicao.js");
    return new Function("J", "E", "S", "arg", `return (${src})(J, E, S, arg);`)(J, E, S, arg);
  }, { src: fn.toString(), arg });
  const naPausa = async () => {
    if (!(await v2.locator(".pz-title").count())) await v2.goto(base + "/partida?tela=pausa", { waitUntil: "domcontentloaded" });
    await v2.waitForSelector(".pz-title", { timeout: 10000 });
  };
  const linhaSubs = () => v2.evaluate(() => { const el = document.querySelector("#pz-subs"); const row = el && el.closest(".pz-row"); return { texto: el ? el.textContent : null, inativo: !!(row && row.getAttribute("aria-disabled") === "true") }; });
  // Uma troca pela tela: sai o primeiro de linha em campo, entra o primeiro de linha do banco.
  const trocarPelaTela = async () => {
    await v2.click(".pz-row[href$='tela=sai']");
    await v2.waitForSelector(".sb-list .sb-opt", { timeout: 10000 });
    const sai = await v2.locator(".sb-list .sb-opt").filter({ hasNotText: "GOL ·" }).first().getAttribute("aria-label");
    await v2.locator(".sb-list .sb-opt").filter({ hasNotText: "GOL ·" }).first().click();
    await v2.waitForSelector(".sb-bench .sb-opt", { timeout: 10000 });
    await v2.locator(".sb-bench .sb-opt").filter({ hasNotText: "GOL ·" }).first().click();
    await v2.click(".sb-foot .cta");
    await v2.waitForSelector(".pz-title", { timeout: 10000 });
    return sai.replace(/^Tirar /, "").split(",")[0];
  };

  // Começo limpo: o que o sorteio já tiver feito (lesão, expulsão, troca da comissão) não conta.
  await motor((J, E) => { const lm = E.partidaAtual(), C = E.carreiraAtual(); lm.expulsos = []; lm.paradasUsadas = 0; delete lm.paradaAberta; lm.substituidos = []; C.squad.forEach((p) => { if (C.lineup.starters.includes(p.id) || C.lineup.bench.includes(p.id)) p.status = "ok"; }); J.ponteAvisar(); });
  const subs0 = await motor((J, E) => E.partidaAtual().subsUsed || 0);

  // 1) Duas trocas na mesma pausa.
  const saiu1 = await trocarPelaTela();
  await trocarPelaTela();
  await naPausa();
  const l1 = await linhaSubs();
  const s1 = await motor((J, E) => { const lm = E.partidaAtual(); return { subs: lm.subsUsed, paradas: lm.paradasUsadas, substituidos: lm.substituidos.length }; });
  check("1) Duas trocas na mesma pausa gastam uma parada só; a Pausa mostra trocas e paradas:",
    s1.subs === subs0 + 2 && s1.paradas === 1 && s1.substituidos === 2 && l1.texto.includes(`${subs0 + 2} de 5 trocas · 1 de 3 paradas`) && !l1.inativo,
    JSON.stringify({ subs0, s1, l1 }));

  // 2) Quem saiu não volta.
  await v2.click(".pz-row[href$='tela=sai']");
  await v2.waitForSelector(".sb-list .sb-opt", { timeout: 10000 });
  await v2.locator(".sb-list .sb-opt").filter({ hasNotText: "GOL ·" }).first().click();
  await v2.waitForSelector(".sb-bench", { timeout: 10000 });
  const t2 = await v2.evaluate(() => ({ entram: [...document.querySelectorAll(".sb-bench .sb-opt")].map((b) => b.getAttribute("aria-label")), gone: (document.querySelector(".sb-gone") || {}).textContent || null, pos: [...document.querySelectorAll(".sb-bench .sb-opt .qs-pos")].map((x) => x.textContent.split(" · ")[0]) }));
  await v2.setViewportSize({ width: 360, height: 780 });
  await v2.waitForTimeout(200);
  const w360 = await v2.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await v2.setViewportSize({ width: 390, height: 844 });
  const r2 = await motor((J, E, S, nome) => { const C = E.carreiraAtual(), lm = E.partidaAtual(); const volta = C.squad.find((p) => p.name === nome); const sai = C.lineup.starters.find((id) => { const p = C.squad.find((x) => x.id === id); return p && p.group !== "G" && !(lm.expulsos || []).includes(id); }); return J.comandosJogo.substituir(sai, volta.id); }, saiu1);
  check("2) Quem saiu não volta: fora da lista de quem entra, em 'Já saíram e não voltam', e a ponte recusa:",
    !t2.entram.some((a) => a.startsWith(saiu1 + ",")) && t2.gone && t2.gone.includes("Já saíram e não voltam") && r2.ok === false && r2.motivo === "ja-substituido",
    JSON.stringify({ saiu1, t2, r2 }));
  await v2.click(".sb-foot .btn-secondary");
  await naPausa();

  // 3) As 3 paradas usadas (a bola voltou a rolar entre elas).
  await motor((J, E, S) => { const lm = E.partidaAtual(); S.fecharParada(lm); lm.paradasUsadas = 3; J.ponteAvisar(); });
  await v2.waitForFunction(() => /As 3 paradas/.test((document.querySelector("#pz-subs") || {}).textContent || ""), null, { timeout: 10000 });
  const l3 = await linhaSubs();
  const r3 = await motor((J, E) => { const C = E.carreiraAtual(), lm = E.partidaAtual(); const sai = C.lineup.starters.find((id) => { const p = C.squad.find((x) => x.id === id); return p && p.group !== "G"; }); const entra = C.lineup.bench.find((id) => { const p = C.squad.find((x) => x.id === id); return p && p.group !== "G" && p.status === "ok" && !(lm.substituidos || []).includes(id); }); return J.comandosJogo.substituir(sai, entra); });
  check("3) Com as 3 paradas usadas: 'Substituir jogador' inativo com o motivo; a ponte recusa ('sem-paradas'):",
    l3.inativo && /As 3 paradas para substituição já foram usadas/.test(l3.texto) && l3.texto.includes("3 de 3 paradas") && r3.ok === false && r3.motivo === "sem-paradas",
    JSON.stringify({ l3, r3 }));

  // 4) Lesão sem parada sobrando.
  const l4 = await motor((J, E) => { const lm = E.partidaAtual(), C = E.carreiraAtual(); const fora = new Set(lm.expulsos || []); const alvo = C.lineup.starters.map((id) => C.squad.find((p) => p.id === id)).find((p) => p && !fora.has(p.id) && p.group !== "G" && p.status === "ok"); alvo.status = "contundido"; lm.events.push({ type: "lesao", player: alvo.name, minute: 30, mine: true }); lm.paused = true; lm.pausaMotivo = [{ tipo: "lesao", jogador: alvo.name, minuto: 30 }]; J.ponteAvisar(); return { id: alvo.id }; });
  await naPausa();
  await v2.waitForSelector(".pz-must", { timeout: 10000 });
  const t4 = await v2.evaluate(() => ({ must: document.querySelector(".pz-must").textContent, escolher: !!document.querySelector(".pz-must [class*='pz-must-btn']") && /Escolher quem entra/.test(document.querySelector(".pz-must").textContent) }));
  await v2.click(".pz-must .pz-must-btn");
  await v2.waitForFunction(() => !document.querySelector(".pz-must"), null, { timeout: 10000 });
  const s4 = await motor((J, E) => ({ fora: E.partidaAtual().foraSemTroca || [] }));
  check("4) Lesão sem parada sobrando: a pendência explica as 3 paradas e só oferece 'Sair sem substituição':",
    /As 3 paradas para substituição já foram usadas/.test(t4.must) && /Sair sem substituição/.test(t4.must) && !t4.escolher && s4.fora.includes(l4.id),
    JSON.stringify({ t4, s4 }));

  // 5) No intervalo a troca volta a valer e não gasta parada.
  await motor((J, E) => { const lm = E.partidaAtual(); lm.halftime = true; lm.paused = true; J.ponteAvisar(); });
  await v2.waitForFunction(() => /no intervalo não gasta parada/.test((document.querySelector("#pz-subs") || {}).textContent || ""), null, { timeout: 10000 });
  const l5 = await linhaSubs();
  const antes5 = await motor((J, E) => E.partidaAtual().subsUsed);
  await trocarPelaTela();
  const s5 = await motor((J, E) => { const lm = E.partidaAtual(); return { subs: lm.subsUsed, paradas: lm.paradasUsadas }; });
  check("5) No intervalo: 'Substituir jogador' volta a valer, a troca é feita e as paradas ficam em 3:",
    !l5.inativo && s5.subs === antes5 + 1 && s5.paradas === 3, JSON.stringify({ l5, antes5, s5 }));

  check("6) 360 px sem rolagem lateral na tela de troca:", w360 <= 0, JSON.stringify({ w360 }));
  // AJUSTES-007 (c): a posição específica (LD, VOL, CA…) no lugar do setor.
  check("6b) A troca mostra a posição específica de cada atleta (siglas), e não o setor:",
    t2.pos.length > 0 && t2.pos.every((x) => ["GOL", "ZAG", "LD", "LE", "VOL", "MC", "MD", "ME", "PD", "PE", "CA"].includes(x)), JSON.stringify(t2.pos));
  check("7) Sem erro na página:", erros.length === 0, JSON.stringify(erros.slice(0, 3)));
  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
