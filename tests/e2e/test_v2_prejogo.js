// Carreira 2.0 — Entrega 03 (Pré-jogo, /pre-jogo). Pela UI real:
// Início → Preparar partida → Pré-jogo com confronto, rodada e titulares do
// save; pendências explícitas e CTA contextual (Completar escalação/banco); "Editar" (e o campinho) abre a Escalação e volta;
// fora da semana de jogo volta ao Início; nada gravado ao abrir; "Iniciar
// partida" abre a Partida da v2 (A4; antes, #iniciar na versão atual).
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, carreiraV2, ensureDailyClaimed, pularPreTemporada, noMotor, iniciarPeloPreJogo, inicioPronto } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  page.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  const base = "http://localhost:8787";

  const email = `v2pre${Date.now()}@teste.com`;
  // Conta e carreira pelo motor da v2 (sem a tela antiga), ainda na pré-temporada.
  await carreiraV2(page, email, { clube: "fla", preTemporada: true, criarConta: signup });
  await ensureDailyClaimed(page);

  // 1) Fora da semana de jogo (pré-temporada): /pre-jogo volta ao Início.
  const v2 = await ctx.newPage();
  const writes = [];
  v2.on("request", (r) => { if (r.url().includes("/api/career") && r.method() !== "GET") writes.push(r.method()); });
  await v2.goto(base + "/pre-jogo", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home", { timeout: 15000 });
  await inicioPronto(v2);
  check("1) Pré-temporada: /pre-jogo volta ao Início:", new URL(v2.url()).pathname === "/", v2.url());

  await pularPreTemporada(page);
  const legacy = await noMotor(page, ({ CAREER, estado }) => {
    const teamById = (id) => estado.timePorId(id);
    const fx = CAREER.schedule[CAREER.currentRound].find((m) => String(m.home) === String(CAREER.clubId) || String(m.away) === String(CAREER.clubId));
    return { round: CAREER.currentRound, home: teamById(fx.home).name, away: teamById(fx.away).name, formation: CAREER.lineup.formation, gk: ((c) => (c > 0 ? String(c) : "–"))(CAREER.squad.find((p) => p.id === CAREER.lineup.starters[0]).camisa) };
  });

  // 2) Início → Preparar partida → Pré-jogo com dados reais.
  await v2.reload({ waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home", { timeout: 15000 });
  await inicioPronto(v2);
  await v2.click(".home-main .cta");
  await v2.waitForSelector(".pm-pitch", { timeout: 10000 });
  const pm = await v2.evaluate(() => ({
    path: location.pathname,
    title: document.querySelector("h1").textContent,
    back: !!document.querySelector(".pm-back"),
    teams: [...document.querySelectorAll(".pm-match .home-team b")].map((b) => b.textContent),
    date: document.querySelector(".pm-match .home-date").textContent,
    formation: document.querySelector(".pm-formation").getAttribute("aria-label"),
    slots: document.querySelectorAll(".pm-pitch .lu-slot").length,
    links: document.querySelectorAll(".pm-pitch a").length,
    gk: [...document.querySelectorAll(".pm-pitch .lu-slot")].pop().querySelector("text").textContent,
    edit: [(document.querySelector(".pm-edit") || {}).getAttribute?.("href"), (document.querySelector(".pm-pitch-link") || {}).getAttribute?.("href")],
    counts: [...document.querySelectorAll(".pm-count")].map((c) => [c.querySelector(".pm-count-l").textContent, c.querySelector(".pm-count-v").textContent, c.classList.contains("is-ok"), c.getAttribute("href")]),
    rows: [...document.querySelectorAll(".pm-rows .row .row-title")].map((t) => t.textContent),
    h2h: !!document.querySelector('.pm-rows a.row[href^="/retrospecto?id="]'),
    auto: (document.querySelector(".pm-foot button.pm-auto") || {}).textContent,
    issue: !!document.querySelector(".pm-issue"),
    cta: document.querySelector(".pm-cta").getAttribute("href"),
  }));
  check("2) Início → Pré-jogo: título 'Pré-jogo' com voltar, confronto, competição + rodada e data, contagem titulares/reservas, 11 titulares só leitura com a camisa; linhas Banco/Preparação/Histórico do duelo; 'Escalar automaticamente' como ação secundária:",
    pm.path === "/pre-jogo" && pm.title === "Pré-jogo" && pm.back && pm.teams[0] === legacy.home && pm.teams[1] === legacy.away
      && pm.date.startsWith(`Brasileirão Série A · Rodada ${legacy.round} · `) && /· \d{2} [A-Z]{3}$/.test(pm.date)
      && pm.formation === `Formação ${legacy.formation}` && pm.slots === 11 && pm.links === 0 && pm.gk === legacy.gk
      && JSON.stringify(pm.counts) === JSON.stringify([["Titulares", "11/11", true, "/escalacao"], ["Reservas", "11/11", true, "/escalacao#banco"]])
      && pm.rows[0] === "Banco de reservas" && pm.rows.slice(-2).join("|") === "Preparação|Histórico do duelo" && pm.h2h
      && pm.auto === "Escalar automaticamente" && !pm.issue && pm.edit[0] === "/escalacao" && pm.edit[1] === "/escalacao" && pm.cta === "/partida?iniciar=1", JSON.stringify({ pm, legacy }));

  // 3) "Editar" → Escalação v2; voltar retorna ao Pré-jogo (ESCALACAO-ORG:
  // a linha "Revisar escalação" saiu).
  await v2.click(".pm-edit");
  await v2.waitForSelector(".lu-bench", { timeout: 10000 });
  await v2.click(".back-btn");
  await v2.waitForSelector(".pm-pitch", { timeout: 10000 });
  check("3) 'Editar' abre a Escalação da v2 e o voltar retorna ao Pré-jogo:", new URL(v2.url()).pathname === "/pre-jogo", v2.url());

  // 4) Avisos da confirmação atual: titular lesionado e escalação incompleta.
  const c = await page.evaluate(async () => (await (await fetch("/api/career", { cache: "no-store" })).json()).career);
  const hurt = c.squad.find((p) => p.id === c.lineup.starters[1]);
  hurt.status = "contundido"; hurt.outUntilRound = c.currentRound + 2;
  c.lineup.starters[10] = null;
  await page.evaluate(async (c) => fetch("/api/career", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) }), c);
  writes.length = 0;
  await v2.reload({ waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".pm-pitch", { timeout: 15000 });
  // Desde 12/11 essa escalação não começa o jogo. No padrão TL (AUDITORIA-
  // TELAS-006 ciclo 2) o Pré-jogo diz exatamente o que falta e o CTA vira
  // "Completar escalação" (motor: completarEscalacao, só as vagas com problema).
  const bl = await v2.evaluate(() => ({
    titulo: (document.querySelector(".pm-issue-t") || {}).textContent,
    itens: [...document.querySelectorAll(".pm-blocked li")].map((li) => li.textContent),
    tit: [...document.querySelectorAll(".pm-count")][0].className, titV: document.querySelector(".pm-count .pm-count-v").textContent,
    cta: document.querySelector(".pm-cta").textContent, link: !!document.querySelector('a[href$="partida?iniciar=1"]'),
    lock: !!document.querySelector(".pm-lock"),
  }));
  check("4) Pendência explícita (falta 1 titular, titular lesionado), contador em alerta e o início bloqueado com \"Completar escalação\":",
    bl.titulo === "Escalação incompleta" && bl.itens.includes("Falta 1 titular.") && bl.itens.some((t) => t.startsWith("Titular fora: ") && t.includes("(lesionado)"))
      && /is-warn/.test(bl.tit) && bl.titV === "10/11" && bl.cta === "Completar escalação" && !bl.link && bl.lock, JSON.stringify(bl));
  check("5) Abrir o Pré-jogo não grava nada no save:", writes.length === 0, JSON.stringify(writes));

  // 5b) "Completar escalação" troca só o lesionado e preenche a vaga vazia;
  // os outros titulares ficam onde estavam.
  const antes5 = c.lineup.starters.filter((id) => id && id !== hurt.id);
  await v2.click("button.pm-cta");
  await v2.waitForSelector("a.pm-cta", { timeout: 20000 });
  const c5 = await page.evaluate(async () => (await (await fetch("/api/career", { cache: "no-store" })).json()).career);
  const auto5 = await v2.evaluate(() => !!document.querySelector(".pm-foot button.pm-auto") && !document.querySelector(".pm-issue"));
  check("5b) 'Completar escalação' tira o lesionado, completa os 11, mantém os outros 9 titulares e libera o início:",
    c5.lineup.starters.filter(Boolean).length === 11 && !c5.lineup.starters.includes(hurt.id) && antes5.every((id) => c5.lineup.starters.includes(id)) && auto5,
    JSON.stringify({ st: c5.lineup.starters, antes5, auto5 }));

  // 5c) Banco incompleto e sem goleiro: a pendência fala do banco e o CTA
  // "Completar banco" não mexe nos titulares (PRE-07).
  const c6 = await page.evaluate(async () => (await (await fetch("/api/career", { cache: "no-store" })).json()).career);
  const gkIds = new Set(c6.squad.filter((p) => p.group === "G").map((p) => p.id));
  c6.lineup.bench = c6.lineup.bench.filter((id) => !gkIds.has(id)).slice(0, 8);
  await page.evaluate(async (c) => fetch("/api/career", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(c) }), c6);
  await v2.reload({ waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".pm-pitch", { timeout: 15000 });
  const bn = await v2.evaluate(() => ({ itens: [...document.querySelectorAll(".pm-blocked li")].map((li) => li.textContent), cta: document.querySelector(".pm-cta").textContent, res: [...document.querySelectorAll(".pm-count")][1].textContent }));
  await v2.click("button.pm-cta");
  await v2.waitForSelector("a.pm-cta", { timeout: 20000 });
  const c7 = await page.evaluate(async () => (await (await fetch("/api/career", { cache: "no-store" })).json()).career);
  check("5c) Banco com 8 e sem goleiro: 'Faltam 3 reservas, sendo 1 goleiro.', CTA 'Completar banco', que fecha os 11 reservas com goleiro sem mexer nos titulares:",
    bn.itens.includes("Faltam 3 reservas, sendo 1 goleiro.") && bn.cta === "Completar banco" && /8\/11/.test(bn.res) && /sem goleiro reserva/.test(bn.res)
      && c7.lineup.bench.length === 11 && c7.lineup.bench.some((id) => gkIds.has(id)) && JSON.stringify(c7.lineup.starters) === JSON.stringify(c6.lineup.starters),
    JSON.stringify({ bn, bench: c7.lineup.bench, st: [c6.lineup.starters, c7.lineup.starters] }));

  // 6) 360 px: sem rolagem horizontal, alvos ≥ 44 px.
  await v2.setViewportSize({ width: 360, height: 780 });
  const a = await v2.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className),
  }));
  check("6) 360 px sem rolagem horizontal e alvos ≥ 44 px:", a.overflow <= 0 && a.small.length === 0, JSON.stringify(a));

  // 7) Completar e Iniciar partida (A4): abre a Partida da v2 e o jogo começa pela ponte.
  await page.goto("about:blank");
  await iniciarPeloPreJogo(v2);
  await v2.waitForSelector(".mt-score", { timeout: 40000 });
  const live = await v2.evaluate(() => ({ path: location.pathname, search: location.search, kicker: document.querySelector(".mt-kicker").textContent }));
  check("7) Iniciar partida abre a Partida da v2 (endereço limpo) com a rodada atual:", live.path === "/partida" && live.search === "" && /Rodada/.test(live.kicker), JSON.stringify(live));

  await browser.close();
})();
