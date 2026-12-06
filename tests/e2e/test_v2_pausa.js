// Carreira 2.0 — Entrega A2 (Pausa e intervalo na Partida da v2). Pela UI
// real, partida jogada pela ponte: Pausar abre a Pausa (?tela=pausa) e
// segura o minuto; Revisar time mostra a escalação ao vivo (igual à do
// save antes do jogo); voltar do sistema retorna sem perder a partida;
// Retomar volta a jogar; no 2º tempo os times trocam de lado (CAMPO-006);
// no intervalo a Pausa abre sozinha com "Começar 2º
// tempo"; Ajustes também abre a Pausa; a partida termina e grava; 360 px.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { retomarParadasAutomaticas, newCareer, noMotor } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await retomarParadasAutomaticas(ctx); // PAUSA-EVENTO: lesão/expulsão sua para o jogo
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  page.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  const base = "http://localhost:8787";

  const email = `v2pz${Date.now()}@teste.com`;
  // Conta e carreira pelo motor da v2 (sem a tela antiga), já na rodada 1.
  await newCareer(page, email);
  const saved = await noMotor(page, ({ CAREER }) => ({ round: CAREER.currentRound, formation: CAREER.lineup.formation, gk: ((c) => (c > 0 ? String(c) : "–"))(CAREER.squad.find((p) => p.id === CAREER.lineup.starters[0]).camisa), bench: CAREER.lineup.bench.length }));
  await page.goto("about:blank");

  const v2 = await ctx.newPage();
  await v2.goto(base + "/partida?iniciar=1", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".mt-score", { timeout: 40000 });
  // Este teste é da pausa MANUAL: sem paradas automáticas (lesão/expulsão sua,
  // PAUSA-EVENTO, coberta por test_v2_pausa_evento). Uma parada que chegasse
  // depois do Pausar (bloco com gol termina após o destaque) trocaria o título
  // para "Jogo parado" e o gancho de retomar desfaria a pausa do teste.
  await v2.evaluate(async () => { const lm = (await import("/js/motor/estado.js")).partidaAtual(); if (lm) lm.pararEmEvento = false; });
  await v2.waitForFunction(() => /^(15|30)/.test(document.querySelector(".mt-min")?.textContent || ""), null, { timeout: 20000 });

  // 1) Pausar → Pausa; minuto parado; linhas da prancha.
  await v2.click(".mt-actions .mt-primary");
  await v2.waitForSelector(".pz-title", { timeout: 10000 });
  const p1 = await v2.evaluate(() => ({ search: location.search, title: document.querySelector(".pz-title").textContent, min: document.querySelector(".pz-min").textContent,
    rows: [...document.querySelectorAll(".pz-row .row-title")].map((r) => r.textContent), soon: document.querySelectorAll(".pz-row[aria-disabled='true']").length, cta: document.querySelector(".pz-foot .mt-primary").textContent }));
  await v2.waitForTimeout(2500);
  const min2 = await v2.locator(".pz-min").textContent();
  check("1) Pausar abre a Pausa (?tela=pausa) com Revisar time / Substituir / Ajustar tática / Lances (A3) / Rodada ao vivo (AOVIVO-TABELA) e 'Retomar partida'; minuto parado:",
    p1.search === "?tela=pausa" && p1.title === "Partida pausada" && JSON.stringify(p1.rows) === JSON.stringify(["Revisar time", "Substituir jogador", "Ajustar tática", "Lances da partida", "Rodada ao vivo"]) && p1.soon === 0 && /Retomar partida/.test(p1.cta) && min2 === p1.min, JSON.stringify({ p1, min2 }));

  // 2) Revisar time: a escalação ao vivo. A formação e o banco são os do save
  // antes do jogo; o goleiro é o que está em campo agora (SUBST-001: uma
  // lesão sorteada antes da pausa pode ter trocado o goleiro pela comissão).
  const gkAoVivo = await v2.evaluate(async () => { const E = await import("/js/motor/estado.js"); const C = E.carreiraAtual(); const c = (C.squad.find((p) => p.id === C.lineup.starters[0]) || {}).camisa; return c > 0 ? String(c) : "–"; });
  await v2.click(".pz-row[href$='tela=time']");
  await v2.waitForSelector(".pm-pitch", { timeout: 10000 });
  const t = await v2.evaluate(() => ({ search: location.search, slots: document.querySelectorAll(".pm-pitch .lu-slot").length, links: document.querySelectorAll(".pm-pitch a").length,
    formation: document.querySelector(".pm-formation").getAttribute("aria-label"), gk: [...document.querySelectorAll(".pm-pitch .lu-slot")].pop().querySelector("text").textContent, bench: document.querySelectorAll(".pz-bench-row").length }));
  check("2) Revisar time: 11 titulares só leitura, formação, goleiro e banco iguais aos da escalação em campo:",
    t.search === "?tela=time" && t.slots === 11 && t.links === 0 && t.formation === `Formação ${saved.formation}` && t.gk === gkAoVivo && t.bench === saved.bench, JSON.stringify({ t, saved, gkAoVivo }));

  // 3) Voltar do sistema → Pausa → Partida (ainda pausada, mesma partida); Retomar.
  await v2.goBack(); await v2.waitForSelector(".pz-title", { timeout: 10000 });
  await v2.goBack(); await v2.waitForSelector(".mt-score", { timeout: 10000 });
  const back = await v2.evaluate(() => ({ search: location.search, btn: document.querySelector(".mt-actions .mt-primary").textContent, min: document.querySelector(".mt-min").textContent }));
  await v2.click(".mt-actions .mt-secondary"); // Ajustes → Pausa
  await v2.waitForSelector(".pz-title", { timeout: 10000 });
  await v2.click(".pz-foot .mt-primary"); // Retomar partida
  await v2.waitForSelector(".mt-score", { timeout: 10000 });
  const resumed = await v2.evaluate(() => ({ search: location.search, btn: document.querySelector(".mt-actions .mt-primary").textContent }));
  check("3) Voltar do sistema retorna à Partida sem perder o jogo (ainda pausada); Ajustes abre a Pausa; 'Retomar partida' volta a jogar:",
    back.search === "" && /Retomar/.test(back.btn) && back.min === p1.min && resumed.search === "" && /Pausar/.test(resumed.btn), JSON.stringify({ back, resumed }));

  // CAMPO-006: altura (0 = topo, 1 = base) do seu goleiro no campinho.
  const meuGoleiroY = () => v2.evaluate(() => {
    const f = document.querySelector(".lp-field"), g = document.querySelector(".lp-piece--mine.is-gk");
    if (!f || !g) return null;
    const a = f.getBoundingClientRect(), b = g.getBoundingClientRect();
    return Math.round(((b.top + b.height / 2 - a.top) / a.height) * 100) / 100;
  });
  const goleiro1 = await meuGoleiroY();

  // 4) Intervalo: a Pausa abre sozinha; Começar 2º tempo.
  // Espera o título do intervalo (uma parada automática antes dele é retomada pelo gancho).
  await v2.waitForFunction(() => document.querySelector(".pz-title")?.textContent === "Intervalo", null, { timeout: 60000 });
  const ht = await v2.evaluate(() => ({ title: document.querySelector(".pz-title").textContent, min: document.querySelector(".pz-min").textContent, cta: document.querySelector(".pz-foot .mt-primary").textContent }));
  await v2.click(".pz-foot .mt-primary");
  await v2.waitForFunction(() => document.querySelector(".mt-period")?.textContent === "2º tempo", null, { timeout: 20000 });
  await v2.waitForTimeout(600);
  const goleiro2 = await meuGoleiroY();
  check("4b) No 2º tempo os times trocam de lado: o seu goleiro, embaixo no 1º tempo, fica em cima:",
    goleiro1 != null && goleiro2 != null && goleiro1 > 0.75 && goleiro2 < 0.25, JSON.stringify({ goleiro1, goleiro2 }));
  check("4) No intervalo a Pausa abre sozinha ('Intervalo', 'Começar 2º tempo') e o 2º tempo começa ao tocar:", ht.title === "Intervalo" && ht.min === "Intervalo" && /Começar 2º tempo/.test(ht.cta), JSON.stringify(ht));

  // 5) 360 px na Pausa; fim e gravação.
  await v2.setViewportSize({ width: 360, height: 780 });
  await v2.click(".mt-actions .mt-primary");
  await v2.waitForSelector(".pz-title", { timeout: 10000 });
  const a = await v2.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className),
  }));
  await v2.click(".pz-foot .mt-primary");
  await v2.waitForSelector(".mt-score", { timeout: 10000 });
  await v2.click(".mt-skip");
  await v2.waitForSelector(".rs-title", { timeout: 30000 }); // Resultado (A4)
  await v2.waitForTimeout(1500);
  const after = await v2.evaluate(async () => (await (await fetch("/api/career", { cache: "no-store" })).json()).career.currentRound);
  check("5) Pausa em 360 px sem rolagem horizontal e alvos ≥ 44 px; partida termina e a rodada é gravada:", a.overflow <= 0 && a.small.length === 0 && after === saved.round + 1, JSON.stringify({ a, after }));

  await browser.close();
})();
