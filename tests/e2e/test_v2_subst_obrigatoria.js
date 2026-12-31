// SUBST-001 (06/12/2026): substituição obrigatória pela UI real da v2.
// Os lances (lesão, vermelho) entram na partida como no bloco (status do
// jogador, aovivo.registrarExpulsoes e a parada do PAUSA-EVENTO); o resto é
// pela tela.
//  1) Lesão: a Pausa abre com "Substituição obrigatória"; "Retomar" fica
//     bloqueado (e o comando da ponte é recusado).
//  2) "Escolher quem entra" → a troca resolve; o jogo pode seguir.
//  3) Goleiro expulso (com goleiro no banco): "Novo goleiro" → escolher quem
//     sai → só goleiros para entrar → o goleiro reserva entra no gol.
//  4) Goleiro expulso sem substituições: escolher quem vai para o gol; o
//     campinho mostra esse jogador na vaga do goleiro, com a camisa de
//     goleiro; no motor, o adversário tem +25% de chance de gol.
//  5) Lesão sem substituições: "Sair sem substituição"; um a menos em campo.
//  6) Pendência e "Pular para o fim": a comissão resolve e o jogo termina.
//  7) 360 px sem rolagem lateral na Pausa com a lista do goleiro.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, base } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  await newCareer(page, `v2subst${Date.now()}@teste.com`);
  await page.goto("about:blank");
  const v2 = await ctx.newPage();
  globalThis.__v2 = v2;
  v2.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await v2.goto(base + "/partida?iniciar=1", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".mt-score", { timeout: 40000 });
  // Sem paradas sorteadas: as deste teste são feitas à mão. Lesões e
  // expulsões de verdade que vierem antes são limpas no início (`limpar`).
  await v2.evaluate(async () => { const lm = (await import("/js/motor/estado.js")).partidaAtual(); if (lm) lm.pararEmEvento = false; });
  await v2.waitForFunction(() => /^(15|30)/.test(document.querySelector(".mt-min")?.textContent || ""), null, { timeout: 20000 });
  await v2.click(".mt-actions .mt-primary");
  await v2.waitForSelector(".pz-title", { timeout: 10000 });

  // Um lance seu no bloco: lesão ou vermelho, com a parada do PAUSA-EVENTO.
  const lance = (tipo, quem, extra = {}) => v2.evaluate(async ({ tipo, quem, extra }) => {
    const J = await import("/js/motor/jogo.js");
    const E = await import("/js/motor/estado.js");
    const A = await import("/js/motor/aovivo.js");
    const lm = E.partidaAtual(), C = E.carreiraAtual();
    Object.assign(lm, extra);
    const fora = new Set([...(lm.expulsos || []), ...(lm.foraSemTroca || [])]);
    const campo = C.lineup.starters.filter((id) => id && !fora.has(id)).map((id) => C.squad.find((p) => p.id === id));
    const alvo = quem === "goleiro" ? campo.find((p) => p.group === "G" || p.id === lm.goleiroImprovisado) : campo.find((p) => p.group !== "G" && p.status === "ok" && p.id !== lm.goleiroImprovisado);
    if (tipo === "lesao") { alvo.status = "contundido"; lm.events.push({ type: "lesao", player: alvo.name, minute: 30, mine: true }); }
    else { alvo.status = "suspenso"; A.registrarExpulsoes(lm, [alvo.id], []); lm.events.push({ type: "vermelho", player: alvo.name, minute: 30, mine: true }); }
    lm.paused = true; lm.pausaMotivo = [{ tipo: tipo === "lesao" ? "lesao" : "vermelho", jogador: alvo.name, minuto: 30 }];
    J.ponteAvisar();
    return { id: alvo.id, nome: alvo.name, grupo: alvo.group };
  }, { tipo, quem, extra });
  const motor = (fn) => v2.evaluate(async (src) => {
    const J = await import("/js/motor/jogo.js"), E = await import("/js/motor/estado.js"), S = await import("/js/motor/substituicao.js");
    return new Function("J", "E", "S", `return (${src})(J, E, S);`)(J, E, S);
  }, fn.toString());
  const naPausa = async () => {
    if (!(await v2.locator(".pz-title").count())) await v2.goto(base + "/partida?tela=pausa", { waitUntil: "domcontentloaded" });
    await v2.waitForSelector(".pz-title", { timeout: 10000 });
  };
  const pausa = () => v2.evaluate(() => ({
    must: (document.querySelector(".pz-must") || {}).textContent || null,
    titulo: (document.querySelector("#pz-must-t") || {}).textContent || null,
    primario: document.querySelector(".pz-foot .mt-primary").textContent,
    bloqueado: document.querySelector(".pz-foot .mt-primary").getAttribute("aria-disabled") === "true",
  }));

  // Limpa o que o sorteio já tiver feito (lesão/expulsão de verdade antes do teste).
  await motor((J, E) => { const lm = E.partidaAtual(), C = E.carreiraAtual(); lm.expulsos = []; C.squad.forEach((p) => { if (C.lineup.starters.includes(p.id) || C.lineup.bench.includes(p.id)) p.status = "ok"; }); J.ponteAvisar(); });
  // Uma lesão de verdade antes dos 15' já pode ter gasto uma troca: as
  // contagens abaixo partem do que o jogo já tinha usado.
  const subs0 = await motor((J, E) => E.partidaAtual().subsUsed || 0);

  // 1) Lesão: Pausa com a pendência; retomar bloqueado.
  const l1 = await lance("lesao", "linha");
  await naPausa();
  await v2.waitForSelector(".pz-must", { timeout: 10000 });
  const p1 = await pausa();
  const r1 = await motor((J, E) => ({ r: J.comandosJogo.retomar(), pausada: E.partidaAtual().paused }));
  check("1) Lesão: a Pausa mostra 'Substituição obrigatória' com o nome; 'Retomar' bloqueado (a ponte recusa):",
    p1.titulo === "Substituição obrigatória" && p1.must.includes("se lesionou") && p1.bloqueado && r1.r && r1.r.motivo === "substituicao-obrigatoria" && r1.pausada,
    JSON.stringify({ l1, p1, r1 }));

  // 2) Escolher quem entra.
  await v2.click(".pz-must .pz-must-btn");
  await v2.waitForSelector(".sb-bench .sb-opt", { timeout: 10000 });
  // Um reserva de linha (o goleiro reserva fica para o item 3).
  await v2.locator(".sb-bench .sb-opt").filter({ hasNotText: "Goleiro" }).first().click();
  await v2.click(".sb-foot .cta");
  await v2.waitForSelector(".pz-title", { timeout: 10000 });
  await v2.waitForFunction(() => !document.querySelector(".pz-must"), null, { timeout: 10000 });
  const p2 = await pausa();
  const s2 = await motor((J, E) => { const C = E.carreiraAtual(), lm = E.partidaAtual(); return { subs: lm.subsUsed }; });
  check("2) 'Escolher quem entra': a troca resolve a pendência (1 de 5) e o botão volta a 'Retomar partida':",
    !p2.bloqueado && /Retomar partida|Começar 2º tempo/.test(p2.primario) && s2.subs === subs0 + 1, JSON.stringify({ p2, s2, subs0 }));

  // 3) Goleiro expulso, com goleiro no banco.
  const g3 = await lance("vermelho", "goleiro");
  await naPausa();
  await v2.waitForSelector(".pz-must", { timeout: 10000 });
  const p3 = await pausa();
  await v2.click(".pz-must .pz-must-btn");
  await v2.waitForSelector(".sb-list .sb-opt", { timeout: 10000 });
  // Sai o último da lista (um de linha).
  await v2.locator(".sb-list .sb-opt").last().click();
  await v2.waitForSelector(".sb-bench", { timeout: 10000 });
  const entram = await v2.evaluate(() => [...document.querySelectorAll(".sb-bench .sb-opt")].map((b) => b.getAttribute("aria-label")));
  await v2.click(".sb-bench .sb-opt");
  await v2.click(".sb-foot .cta");
  await v2.waitForSelector(".pz-title", { timeout: 10000 });
  await v2.waitForFunction(() => !document.querySelector(".pz-must"), null, { timeout: 10000 });
  const s3 = await motor((J, E) => { const C = E.carreiraAtual(), lm = E.partidaAtual(); const fora = new Set(lm.expulsos); return { goleiros: C.lineup.starters.filter((id) => !fora.has(id)).map((id) => C.squad.find((p) => p.id === id)).filter((p) => p.group === "G").length, subs: lm.subsUsed }; });
  check("3) Goleiro expulso: 'Novo goleiro' → escolher quem sai → só goleiros para entrar → o reserva entra no gol (2 de 5):",
    g3.grupo === "G" && p3.titulo === "Novo goleiro" && p3.bloqueado && entram.length >= 1 && entram.every((a) => /Goleiro/.test(a)) && s3.goleiros === 1 && s3.subs === subs0 + 2,
    JSON.stringify({ g3, p3, entram, s3, subs0 }));

  // 4) Goleiro expulso sem substituições: um de linha vai para o gol.
  const g4 = await lance("vermelho", "goleiro", { subsUsed: 5 });
  await naPausa();
  await v2.waitForSelector(".pz-must-opt", { timeout: 10000 });
  const p4 = await pausa();
  const opt = await v2.evaluate(() => document.querySelector(".pz-must-opt .pz-must-name").textContent);
  await v2.setViewportSize({ width: 360, height: 780 });
  await v2.waitForTimeout(200);
  const w360 = await v2.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await v2.setViewportSize({ width: 390, height: 844 });
  await v2.click(".pz-must-opt");
  await v2.waitForFunction(() => !document.querySelector(".pz-must"), null, { timeout: 10000 });
  const s4 = await motor((J, E, S) => { const C = E.carreiraAtual(), lm = E.partidaAtual(); return { gi: lm.goleiroImprovisado, ativo: S.goleiroImprovisadoAtivo(lm, C.lineup, C.squad) }; });
  await v2.click(".pz-row[href$='tela=time']");
  await v2.waitForSelector(".pm-pitch", { timeout: 10000 });
  const t4 = await v2.evaluate(() => { const s = [...document.querySelectorAll(".pm-pitch .lu-slot")]; const gol = s.find((x) => /^GOL/.test(x.getAttribute("aria-label") || "")); return { gol: gol && gol.getAttribute("aria-label"), gk: !!(gol && gol.querySelector(".jersey--gk")), nome: gol && gol.querySelector(".lu-name").textContent }; });
  check("4) Sem substituições: o de linha escolhido vai para o gol (na vaga GOL, camisa de goleiro); improvisado ativo no motor:",
    p4.titulo === "Novo goleiro" && /vai para o gol/.test(p4.must) && s4.ativo && t4.gk && t4.nome === opt.split(" · ")[0].trim(),
    JSON.stringify({ g4, p4, opt, s4, t4 }));
  await v2.goBack();
  await v2.waitForSelector(".pz-title", { timeout: 10000 });

  // 5) Lesão sem substituições: sai sem troca.
  const l5 = await lance("lesao", "linha");
  await naPausa();
  await v2.waitForSelector(".pz-must", { timeout: 10000 });
  const p5 = await pausa();
  await v2.click(".pz-must .pz-must-btn");
  await v2.waitForFunction(() => !document.querySelector(".pz-must"), null, { timeout: 10000 });
  const s5 = await motor((J, E, S) => { const C = E.carreiraAtual(), lm = E.partidaAtual(); return { fora: lm.foraSemTroca, expulsos: lm.expulsos.length, campo: S.emCampo(lm, C.lineup, C.squad).length }; });
  check("5) Lesão sem substituições: 'Sair sem substituição' — a vaga fica vazia e o time segue com um a menos (11 − expulsos − 1):",
    /Sem substituições/.test(p5.must) && /Sair sem substituição/.test(p5.must) && s5.fora.includes(l5.id) && s5.campo === 11 - s5.expulsos - 1,
    JSON.stringify({ l5, p5, s5 }));

  // 6) Pendência e "Pular para o fim": a comissão resolve e o jogo termina.
  const l6 = await lance("lesao", "linha");
  const s6 = await motor((J, E) => { J.comandosJogo.pularParaFim(); const lm = E.partidaAtual() || null; return { fim: !lm || !!lm.finished }; });
  await v2.waitForFunction(() => /Encerrado/.test(document.body.textContent), null, { timeout: 20000 }).catch(() => {});
  const s6b = await v2.evaluate(async () => { const P = await import("/js/motor/ponte.js"); const lm = P.ponte.ultimo; return lm ? { fora: lm.foraSemTroca, fim: lm.finished } : null; });
  check("6) Pular para o fim com a pendência: a comissão resolve (sem substituições: sai sem troca) e o jogo termina:",
    s6.fim && s6b && s6b.fim && s6b.fora.includes(l6.id), JSON.stringify({ l6, s6, s6b }));

  check("7) 360 px sem rolagem lateral na Pausa com a lista do goleiro:", w360 <= 0, JSON.stringify({ w360 }));
  await browser.close();
  console.log("OK");
})().catch(async (e) => { try { console.log("DBG", globalThis.__v2.url(), (await globalThis.__v2.evaluate(() => document.body.innerText)).slice(0, 700).replace(/\n/g, " | ")); } catch (_) {} console.error("FATAL:", e); process.exit(1); });
