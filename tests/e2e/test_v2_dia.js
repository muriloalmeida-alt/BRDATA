// SEMANA-001 (R01, R02 — "A semana do treinador", etapa 1), pela UI da v2.
//  1) Início com o dia do treinador: data, período e dias até o jogo, faixa
//     da semana (hoje marcado) e "Avançar" no lugar.
//  2) "Avançar" anda o relógio no lugar (sem trocar de tela); o save grava o
//     relógio e a parada aparece no Início.
//  3) Decisão aberta (proposta recebida): destaque no Início, linha com
//     prazo, seção "Aguardam você" no sino e em Notícias.
//  4) Notícias: filtros por assunto e "Deixar para depois" empurra o prazo
//     7 dias (gravado).
//  5) "Avançar até…" → "Amanhã de manhã": o relógio vai ao dia seguinte.
//  6) 360 px sem rolagem horizontal e alvos ≥ 44 px (Início, Avançar até…,
//     Notícias).
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, serverCareer, ensureDailyClaimed, carreiraV2, noMotor } = require("./_v2_carreira");

const base = "http://localhost:8787";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const aux = await ctx.newPage();
  aux.on("dialog", (d) => d.dismiss());
  await carreiraV2(aux, `v2dia${Date.now()}@teste.com`, { clube: "fla", preTemporada: true, criarConta: signup });
  await ensureDailyClaimed(aux);

  // Semana sem jogo nem amistoso, janela fechada (nenhuma proposta nova no caminho).
  const preparar = async (comProposta) => {
    await aux.goto(base + "/", { waitUntil: "domcontentloaded" });
    return noMotor(aux, async (M, comProposta) => {
      const C = M.CAREER;
      const cal = C.calendar;
      const wi = cal.weeks.findIndex((w, i) => i > 0 && !w.r && w.p !== "ferias" && !(cal.friendlies || []).some((f) => f.wi === i));
      cal.idx = wi;
      cal.weeks.forEach((w) => { w.j = 0; });
      delete C.relogioDia; delete C.prazos;
      C.pendingOffer = comProposta ? { playerId: C.squad[4].id, playerName: C.squad[4].name, clubId: "x1", clubName: "Clube Teste", fee: 9_500_000, round: C.currentRound } : null;
      await M.persistir();
      return { wi };
    }, comProposta);
  };

  const v2 = await ctx.newPage();
  const small = () => v2.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }));
  const sizes = {};
  const at360 = async (k) => { await v2.setViewportSize({ width: 360, height: 780 }); sizes[k] = await small(); await v2.setViewportSize({ width: 390, height: 844 }); };
  const home = async () => { await v2.goto(base + "/", { waitUntil: "domcontentloaded" }); await v2.waitForSelector(".home .dy-strip", { timeout: 30000 }); };

  // 1) Início do dia.
  const w1 = await preparar(false);
  await home();
  const h1 = await v2.evaluate(() => ({ title: document.querySelector(".home-title").textContent, sub: document.querySelector(".home-sub").textContent,
    days: [...document.querySelectorAll(".dy-day")].length, today: document.querySelector('.dy-day[aria-current="date"]')?.getAttribute("aria-label"),
    cta: document.querySelector(".home-main .cta").tagName + ":" + document.querySelector(".home-main .cta").textContent.trim(), more: document.querySelector(".home-skip")?.textContent }));
  await at360("inicio");
  check("1) Início: 'Segunda, D de mês', 'Competição · Manhã · …', faixa de 7 dias com hoje marcado, 'Avançar' (botão) e 'Avançar até…':",
    /^Segunda, \d{1,2} de [a-zç]+$/.test(h1.title) && /(^| · )Manhã( · |$)/.test(h1.sub) && h1.days === 7 && /^SEG \d+, hoje/.test(h1.today || "") && h1.cta === "BUTTON:Avançar" && h1.more === "Avançar até…",
    JSON.stringify(h1));

  // 2) Avançar no lugar.
  await v2.click(".home-main .cta");
  await v2.waitForSelector(".home .dy-pause", { timeout: 40000 });
  const h2 = await v2.evaluate(() => ({ path: location.pathname, title: document.querySelector(".home-title").textContent, pause: document.querySelector(".dy-pause").textContent }));
  const s2 = await serverCareer(v2);
  const andou = (s2.relogioDia && s2.relogioDia.wi === w1.wi && s2.relogioDia.feitos > 0) || s2.calendar.idx > w1.wi;
  check("2) 'Avançar' anda o relógio no Início (mesma tela), grava o relógio e mostra por que parou:",
    h2.path === "/" && andou && h2.pause.length > 0 && h2.title !== h1.title || (h2.path === "/" && andou && h2.pause.length > 0),
    JSON.stringify({ h2, rel: s2.relogioDia, idx: [w1.wi, s2.calendar.idx] }));

  // 3) Decisão aberta.
  await preparar(true);
  await home();
  // O prazo nasce no primeiro avanço: amanhã de manhã.
  await v2.click(".home-skip");
  await v2.waitForSelector(".dy h1", { timeout: 15000 });
  const rec = await v2.evaluate(() => document.querySelector(".dy-opt .row-title").textContent);
  await at360("avancar");
  await v2.click(".dy-opt:nth-child(2)");
  await v2.click(".dy-foot .cta");
  await v2.waitForSelector(".home .dy-hl", { timeout: 40000 });
  const h3 = await v2.evaluate(() => ({ title: document.querySelector(".home-title").textContent, hl: document.querySelector(".dy-hl-title")?.textContent, kicker: document.querySelector(".dy-hl-kicker")?.textContent,
    row: [...document.querySelectorAll(".home-list .dy-dec .row-sub")].map((r) => r.textContent) }));
  const s3 = await serverCareer(v2);
  const chave = Object.keys(s3.prazos || {})[0];
  await v2.click(".home-bell");
  await v2.waitForSelector("#nt-t", { timeout: 5000 });
  const bell = await v2.evaluate(() => [...document.querySelectorAll(".nt-item--dec .nt-text")].map((t) => t.textContent));
  await v2.keyboard.press("Escape");
  check("3) Decisão: 'Próxima decisão' recomendada; após 'Amanhã de manhã' é terça; destaque e linha com prazo de 7 dias; no sino em 'Aguardam você':",
    rec === "Próxima decisão" && /^Terça, /.test(h3.title) && /^Proposta por /.test(h3.hl || "") && /^Decisão · vence /.test(h3.kicker || "") && h3.row.some((r) => /Clube Teste oferece R\$ 9,5 mi · vence /.test(r))
      && s3.relogioDia && s3.relogioDia.dia === 1 && chave && /^oferta:/.test(chave) && bell.length === 1,
    JSON.stringify({ rec, h3, prazos: s3.prazos, rel: s3.relogioDia, bell }));

  // 4) Notícias: filtros e "Deixar para depois".
  await v2.goto(base + "/noticias", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".nw h1", { timeout: 20000 });
  const n4 = await v2.evaluate(() => ({ h1: document.querySelector("h1").textContent, chips: [...document.querySelectorAll(".dy-chip")].map((c) => c.textContent.replace(/ \d+$/, "")), wait: [...document.querySelectorAll(".dy-wait .row-title")].map((t) => t.textContent) }));
  await at360("noticias");
  const antes = s3.prazos[chave];
  await v2.click(".dy-later");
  const depois = await (async () => { for (let k = 0; k < 40; k++) { const s = await serverCareer(v2); if (s.prazos && s.prazos[chave] !== antes) return s.prazos[chave]; await v2.waitForTimeout(300); } return null; })();
  await v2.click('.dy-chip[href$="filtro=mercado"]');
  await v2.waitForFunction(() => location.search === "?filtro=mercado", null, { timeout: 10000 });
  const on = await v2.evaluate(() => document.querySelector(".dy-chip.is-on").textContent.replace(/ \d+$/, ""));
  // LACUNAS-001 (G1): o prazo tem hora ("AAAA-MM-DDTHH"); adiar mantém a hora.
  const mais7 = (iso) => { const [dt, hh] = iso.split("T"); const d = new Date(`${dt}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10) + (hh ? `T${hh}` : ""); };
  check("4) Notícias: título, filtros Todas/Clube/Mercado/Competições/Mundo/Decisões, 'Aguardam você' com a proposta; 'Deixar para depois' grava +7 dias:",
    n4.h1 === "Notícias" && n4.chips.join("|") === "Todas|Clube|Mercado|Competições|Mundo|Decisões" && n4.wait.some((t) => /^Proposta por /.test(t)) && depois === mais7(antes) && on === "Mercado",
    JSON.stringify({ n4, antes, depois, on }));

  // 5) Avançar até… amanhã de manhã.
  await v2.goto(base + "/avancar", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".dy h1", { timeout: 15000 });
  await v2.click(".dy-opt:nth-child(2)");
  const label = await v2.textContent(".dy-foot .cta");
  await v2.click(".dy-foot .cta");
  await v2.waitForFunction(() => location.pathname === "/" && /^Quarta, /.test(document.querySelector(".home-title")?.textContent || ""), null, { timeout: 40000 });
  const s5 = await serverCareer(v2);
  check("5) 'Avançar até…' → 'Amanhã de manhã': quarta de manhã no Início e no save:",
    /^Avançar até amanhã/.test(label) && s5.relogioDia && s5.relogioDia.dia === 2 && s5.relogioDia.per === 0,
    JSON.stringify({ label, rel: s5.relogioDia }));

  check("6) 360 px sem rolagem horizontal e alvos ≥ 44 px (Início, Avançar até…, Notícias):",
    Object.values(sizes).every((s) => s.overflow <= 0 && s.small.length === 0), JSON.stringify(sizes));

  await browser.close();
})();
