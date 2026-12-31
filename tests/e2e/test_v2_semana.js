// Carreira 2.0 — fase 3 do plano de independência (a semana), pela UI real.
// INICIO-NOTICIAS-001: o avanço de semana inteira saiu (pulava dias do
// diário); a semana anda dia a dia pelo botão das Notícias.
//  1) Semana sem jogo: o Início tem "Avançar" (botão no lugar); a 1ª vez
//     pede a forma ("Um dia"); avançando dia a dia até virar a semana,
//     "Ver resumo da semana" abre a Semana concluída da v2 (treino,
//     condição, prazos e caixa); o save avança 1 semana e o caixa da tela é
//     o do save.
//  2) "Continuar" volta ao Início; /semana?avancar=… (links antigos) também,
//     sem avançar outra semana.
//  3) Amistoso da pré-temporada: na semana, o botão segue "Avançar" e
//     "Jogar o amistoso agora" abre o Pré-jogo de
//     amistoso com os 3 convites (1º marcado); escolher outro grava; o
//     amistoso roda na Partida da v2 (sem "Ver tabela") e "Continuar"
//     mostra a semana com o placar; o save marca o amistoso jogado, avança
//     a semana e não mexe na rodada.
//  4) Amistoso de julho (opcional): linha nas pendências do Início; Pré-jogo
//     sem adversário ("Escolha um convite") e "Avançar sem amistoso".
//  5) Forma "Próxima partida" (Mais → Preferências): para no sábado do
//     amistoso obrigatório do caminho.
//  6) Notícias (o Início): elenco que pede atenção e manchetes.
//  7) Sino: número de não lidos; a folha "Avisos" lista e marca como lidos.
//  8) 360 px sem rolagem horizontal e alvos ≥ 44 px (semana, amistoso,
//     notícias); nenhuma navegação passou por /carreira-old.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, serverCareer, ensureDailyClaimed, carreiraV2, noMotor, esperarAssincrono, resolverDecisoes } = require("./_v2_carreira");

const base = "http://localhost:8787";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const old = await ctx.newPage();
  old.on("dialog", (d) => d.dismiss());
  // Conta e carreira pelo motor da v2 (sem a tela antiga), na pré-temporada.
  await carreiraV2(old, `v2sem${Date.now()}@teste.com`, { clube: "fla", preTemporada: true, criarConta: signup });
  await ensureDailyClaimed(old);

  // Coloca a carreira numa semana pelo motor (página auxiliar da v2,
  // recarregada para ler o save atual do servidor) e grava.
  const setWeek = async (pick) => {
    await old.goto(base + "/", { waitUntil: "domcontentloaded" });
    return noMotor(old, async (M, pick) => {
      const CAREER = M.CAREER;
      const cal = CAREER.calendar;
      const fr = cal.friendlies;
      const pre = fr.filter((f) => !f.optional), opt = fr.filter((f) => f.optional);
      const plain = cal.weeks.findIndex((w, i) => !w.r && w.p !== "ferias" && !fr.some((f) => f.wi === i));
      const wi = pick === "plain" ? plain : pick === "pre" ? pre[0].wi : pick === "opt" ? opt[0].wi : pick === "before-pre" ? pre[0].wi - 1 : plain;
      cal.idx = wi;
      fr.forEach((f) => { f.played = false; f.opp = null; f.result = null; });
      CAREER.trainingAppliedForRound = null;
      delete CAREER.relogioDia; delete CAREER.prazos;
      CAREER.diario = { desde: null, temas: {}, dias: [], delegar: true };
      await M.persistir();
      return { wi, phase: cal.weeks[wi].p, round: CAREER.currentRound, friendly: fr.find((f) => f.wi === wi) || null };
    }, pick);
  };

  const v2 = await ctx.newPage();
  v2.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  const visited = [];
  v2.on("framenavigated", (f) => { if (f === v2.mainFrame()) visited.push(new URL(f.url()).pathname); });
  const small = () => v2.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }));
  const sizes = {};
  const at360 = async (k) => { await v2.setViewportSize({ width: 360, height: 780 }); sizes[k] = await small(); await v2.setViewportSize({ width: 390, height: 844 }); };
  const home = async () => { await v2.goto(base + "/", { waitUntil: "domcontentloaded" }); await v2.waitForSelector(".home", { timeout: 20000 }); };

  // 1) Semana sem jogo: dia a dia até virar a semana.
  const w1 = await setWeek("plain");
  await home();
  const cta = await v2.evaluate(() => { const a = document.querySelector(".home-main .cta"); return [a.textContent.trim(), a.getAttribute("href")]; });
  await v2.click(".home-main .cta");
  await v2.waitForSelector("#nh-modo-t", { timeout: 10000 });
  await v2.locator(".nh-sheet .dy-opt", { hasText: "Um dia" }).click();
  let virou = false;
  const parou = () => v2.waitForFunction(() => { const b = document.querySelector(".home-main .cta"); return b && !b.getAttribute("aria-busy") && !/Avançando/.test(b.textContent); }, null, { timeout: 40000 });
  await v2.waitForTimeout(300); await parou();
  const dias1 = [await v2.textContent(".home-sub")];
  for (let k = 0; k < 10 && !(virou = (await v2.locator(".dy-summary:not([href*='domingo'])").count()) > 0); k++) {
    await v2.click(".home-main .cta");
    await v2.waitForTimeout(300); await parou();
    dias1.push(await v2.textContent(".home-sub"));
  }
  await v2.click(".dy-summary:not([href*='domingo'])"); // AJUSTES-007: no domingo há também o resumo do domingo
  await v2.waitForSelector(".wk h1", { timeout: 30000 });
  const wk = await v2.evaluate(() => ({ url: location.pathname + location.search, h1: document.querySelector("h1").textContent,
    secs: [...document.querySelectorAll(".wk-sec .kicker-caps")].map((k) => k.textContent),
    rows: [...document.querySelectorAll(".wk-item")].map((r) => [r.querySelector("dt").textContent, r.querySelector("dd").textContent]) }));
  const s1 = await serverCareer(v2);
  await at360("semana");
  const cashRow = (wk.rows.find((r) => r[0] === "Caixa") || [])[1];
  const fmtCash = (v) => `R$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  check("1) Avançar dia a dia até virar a semana: 'Ver resumo da semana' → Semana concluída (treino, condição, prazos, caixa = save), save +1 semana:",
    cta[0] === "Avançar" && cta[1] === null && virou && wk.url === "/semana" && wk.h1 === "A semana avançou."
      && wk.secs.join("|") === "Treino aplicado|Condição do elenco|Prazos e finanças" && s1.calendar.idx === w1.wi + 1 && cashRow === fmtCash(s1.finances.cash),
    JSON.stringify({ cta, virou, dias1, wk, idx: [w1.wi, s1.calendar.idx], cash: [cashRow, s1.finances.cash] }));

  // 2) Continuar → Início; link antigo de avanço de semana → Início, sem avançar.
  await v2.click(".cal-foot .cta");
  await v2.waitForSelector(".home", { timeout: 15000 });
  const voltou = new URL(v2.url()).pathname;
  await v2.goto(base + "/semana?avancar=semana", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home", { timeout: 15000 });
  const s2 = await serverCareer(v2);
  check("2) 'Continuar' volta ao Início; /semana?avancar=semana (link antigo) cai nas Notícias sem avançar outra semana:",
    voltou === "/" && new URL(v2.url()).pathname === "/" && s2.calendar.idx === s1.calendar.idx, JSON.stringify({ voltou, url: v2.url(), idx: [s1.calendar.idx, s2.calendar.idx] }));

  // 3) Amistoso da pré-temporada.
  const w3 = await setWeek("pre");
  await home();
  // A semana do amistoso: o botão avança os dias até o sábado; o amistoso
  // pode ser jogado antes pelo link abaixo do botão.
  const cta3 = await v2.evaluate(() => { const b = document.querySelector(".home-main .cta"), a = document.querySelector(".home-main .nh-alt"); return [b.tagName + ":" + b.textContent.trim(), a && a.textContent.trim(), a && a.getAttribute("href")]; });
  await v2.click(".home-main .nh-alt");
  await v2.waitForSelector(".am h1", { timeout: 15000 });
  const am = await v2.evaluate(() => ({ h1: document.querySelector("h1").textContent, opts: [...document.querySelectorAll(".am-opt")].map((o) => [o.querySelector(".row-title").textContent, o.getAttribute("aria-checked")]),
    start: document.querySelector(".am .cal-foot .cta").textContent }));
  await at360("amistoso");
  await v2.click(".am-opt:nth-child(2)");
  await v2.waitForFunction(() => document.querySelector(".am-opt:nth-child(2)").getAttribute("aria-checked") === "true" && !document.querySelector(".am-saving"), null, { timeout: 20000 });
  const s3a = await serverCareer(v2);
  const chosen = s3a.calendar.friendlies.find((f) => f.wi === w3.wi).opp;
  await v2.click(".am .cal-foot .cta");
  await v2.waitForSelector(".mt-skip", { timeout: 40000 });
  const kicker = await v2.textContent(".mt-kicker");
  await v2.click(".mt-skip");
  await v2.waitForSelector(".rs-title", { timeout: 30000 });
  const rs = await v2.evaluate(() => ({ links: [...document.querySelectorAll(".rs-links .row-title")].map((t) => t.textContent) }));
  await v2.waitForSelector('.pz-foot .cta[data-save="saved"]:not([aria-disabled])', { timeout: 30000 });
  await v2.click(".pz-foot .cta");
  await v2.waitForSelector(".wk h1", { timeout: 20000 });
  const wk3 = await v2.evaluate(() => ({ url: location.pathname, secs: [...document.querySelectorAll(".wk-sec .kicker-caps")].map((k) => k.textContent), score: document.querySelector(".wk-item--stack dt")?.textContent }));
  const s3 = await serverCareer(v2);
  const slot = s3.calendar.friendlies.find((f) => f.wi === w3.wi);
  check("3) Amistoso: 'Avançar' e 'Jogar o amistoso agora'; 3 convites (1º marcado), escolha gravada, partida 'Amistoso' sem 'Ver tabela', Continuar → semana com placar; save: jogado, +1 semana, rodada igual:",
    /^BUTTON:Avançar/.test(cta3[0]) && cta3[1] === "Jogar o amistoso agora" && cta3[2] === "/amistoso" && am.h1 === "Amistoso" && am.opts.length === 3 && am.opts[0][1] === "true"
      && chosen === w3.friendly.invites[1] && kicker === "Amistoso" && !rs.links.includes("Ver tabela") && wk3.url === "/semana" && wk3.secs[0] === "Amistoso"
      && slot.played === true && slot.result && wk3.score === `Flamengo ${slot.result.gh} × ${slot.result.ga} ${am.opts[1][0]}` && s3.calendar.idx === w3.wi + 1 && s3.currentRound === w3.round,
    JSON.stringify({ cta3, am, chosen, invites: w3.friendly.invites, kicker, rs, wk3, slot, idx: s3.calendar.idx }));

  // 4) Amistoso opcional (julho).
  await setWeek("opt");
  await home();
  const h4 = await v2.evaluate(() => ({ cta: document.querySelector(".home-main .cta").textContent.trim(), row: [...document.querySelectorAll("#nh-pend .row-title")].some((t) => t.textContent === "Amistoso desta semana") }));
  await v2.click('#nh-pend a[href$="/amistoso"]');
  await v2.waitForSelector(".am h1", { timeout: 15000 });
  const am4 = await v2.evaluate(() => ({ checked: [...document.querySelectorAll('.am-opt[aria-checked="true"]')].length, start: document.querySelector(".am .cal-foot .cta").textContent, startDisabled: document.querySelector(".am .cal-foot .cta").getAttribute("aria-disabled"),
    second: document.querySelector(".am .cal-foot .link-back").textContent, empty: !!document.querySelector(".am-empty") }));
  check("4) Amistoso de julho: linha nas pendências do Início, botão de avançar; Pré-jogo sem adversário, 'Escolha um convite' e 'Avançar sem amistoso':",
    /^Avançar/.test(h4.cta) && h4.row && am4.checked === 0 && am4.startDisabled === "true" && am4.start === "Escolha um convite" && am4.second === "Avançar sem amistoso" && am4.empty,
    JSON.stringify({ h4, am4 }));

  // 5) Forma "Próxima partida" (Mais → Preferências). Com amistoso
  // obrigatório no caminho, o avanço para no sábado do amistoso.
  await setWeek("before-pre");
  await v2.goto(base + "/mais/preferencias", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".nh-prefs h1", { timeout: 15000 });
  const opts5 = await v2.evaluate(() => [...document.querySelectorAll('.nh-prefs [role="radiogroup"] .row-title')].map((t) => t.textContent));
  await at360("preferencias");
  await v2.locator('.nh-prefs [role="radio"]', { hasText: "Próxima partida" }).click();
  await v2.waitForFunction(() => document.querySelector('.nh-prefs [role="radio"][aria-checked="true"]')?.textContent.includes("Próxima partida"), null, { timeout: 10000 });
  await home();
  // Uma proposta recebida no caminho (janela aberta) também para o avanço:
  // segue de novo até chegar ao amistoso.
  let h5 = null; const passos5 = [];
  for (let k = 0; k < 16; k++) {
    if (!(await v2.locator(".home-main button.cta").count())) break;
    // Proposta real nascida no dia: não é rotina; o técnico a deixa para depois.
    // Pode haver mais de uma decisão no dia: resolve uma por vez e reavalia.
    if (/^Decida/.test(await v2.textContent(".home-main button.cta"))) { const t1 = Date.now(); const f = await resolverDecisoes(v2); console.log(`   passo 5.${k}: decisões (${f}, ${Date.now() - t1} ms)`); continue; }
    await v2.click(".home-main button.cta");
    await v2.waitForTimeout(300);
    await v2.waitForFunction(() => { const b = document.querySelector(".home-main .cta"); return b && !b.getAttribute("aria-busy") && !/Avançando/.test(b.textContent); }, null, { timeout: 40000 });
    h5 = await v2.evaluate(() => ({ pause: document.querySelector(".dy-pause")?.textContent || "", cta: document.querySelector(".home-main .cta").textContent.trim(), sub: document.querySelector(".home-sub").textContent }));
    passos5.push(`${h5.sub.split(" · ")[0]} | ${h5.pause}`);
    console.log(`   passo 5.${k}: ${passos5[passos5.length - 1]} | ${h5.cta}`);
    if ((/amistoso/i.test(h5.pause) || h5.cta === "Ir para o amistoso") && /^Sábado, /.test(h5.sub)) break;
  }
  // A gravação no servidor pode chegar um pouco depois da tela (sob carga).
  let s5 = await serverCareer(v2);
  for (let t = 0; t < 20 && !(s5.relogioDia && s5.relogioDia.dia === 5); t++) { await v2.waitForTimeout(500); s5 = await serverCareer(v2); }
  const fr5 = (s5.calendar.friendlies || []).find((f) => f.wi === s5.calendar.idx);
  check("5) Forma 'Próxima partida' (Preferências): para no sábado do amistoso obrigatório (sem pular), Início com 'Ir para o amistoso':",
    opts5.join("|") === "Um dia|Próxima decisão|Próxima partida|Até uma data" && (/amistoso/i.test(h5.pause) || !h5.pause) && h5.cta === "Ir para o amistoso" && /^Sábado, /.test(h5.sub)
      && fr5 && !fr5.played && s5.relogioDia && s5.relogioDia.dia === 5,
    JSON.stringify({ opts5, h5, passos5, idx: s5.calendar.idx, rel: s5.relogioDia, fr5 }));

  // 6) Notícias (o amistoso do passo 3 pode ter deixado outro lesionado: a
  // verificação procura o lesionado injetado aqui, sem exigir que seja o único).
  await old.goto(base + "/", { waitUntil: "domcontentloaded" });
  await noMotor(old, async ({ CAREER, persistir: persistCareer, registro }) => {
    const pushNotification = registro.pushNotification;
    CAREER.newsFeed = [{ type: "lider", texto: "Flamengo assume a ponta", round: 4, seasonYear: CAREER.seasonYear, mine: true }];
    const p = CAREER.squad[0]; p.status = "contundido"; p.outUntilRound = 6;
    CAREER.notifications = [];
    pushNotification("lesao", "Lesão no treino."); pushNotification("proposta", "Proposta recebida.");
    await persistCareer();
  });
  await home();
  await v2.waitForSelector(".nw h1", { timeout: 15000 });
  const nw = await v2.evaluate(() => ({ h1: document.querySelector("h1").textContent, squad: [...document.querySelectorAll(".nw-item--sq .row-title")].map((i) => i.textContent), heads: [...document.querySelectorAll(".nw-title")].map((i) => i.textContent) }));
  await at360("noticias");
  check("6) Notícias = Início (INICIO-NOTICIAS-001): título, elenco que pede atenção (lesionado com volta) e manchetes:",
    nw.h1 === "Notícias" && nw.squad.some((t) => /lesionado · volta na rodada 6$/.test(t)) && nw.squad.every((t) => /· (lesionado|suspenso)/.test(t)) && nw.heads.includes("Flamengo assume a ponta") && new URL(v2.url()).pathname === "/",
    JSON.stringify(nw));

  // 7) Sino.
  const badge = await v2.evaluate(() => ({ label: document.querySelector(".home-bell").getAttribute("aria-label"), n: document.querySelector(".home-bell-badge")?.textContent }));
  await v2.click(".home-bell");
  await v2.waitForSelector("#nt-t", { timeout: 5000 });
  const items = await v2.evaluate(() => [...document.querySelectorAll(".nt-item:not(.nt-item--dec) .nt-text")].map((t) => t.textContent));
  const lidos = await esperarAssincrono(v2, async () => { const c = (await (await fetch("/api/career", { cache: "no-store" })).json()).career; return c.notifications.every((n) => n.read); }, null, { timeout: 15000 });
  await v2.click(".sheet .text-btn");
  await v2.waitForFunction(() => !document.querySelector(".home-bell-badge"), null, { timeout: 15000 });
  check("7) Sino: '2 novos', folha 'Avisos' com os avisos (mais novo primeiro), lidos no save e sem número depois:",
    badge.n === "2" && badge.label === "Avisos, 2 novos" && items.length === 2 && /Proposta recebida/.test(items[0]) && lidos,
    JSON.stringify({ badge, items, lidos }));

  // 8) 360 px e sem /carreira-old.
  check("8) 360 px sem rolagem horizontal e alvos ≥ 44 px; nenhuma navegação da v2 passou por /carreira-old:",
    Object.values(sizes).every((s) => s.overflow <= 0 && s.small.length === 0) && !visited.some((p) => p.startsWith("/carreira-old")),
    JSON.stringify({ sizes, old: visited.filter((p) => p.startsWith("/carreira-old")) }));

  await browser.close();
})();
