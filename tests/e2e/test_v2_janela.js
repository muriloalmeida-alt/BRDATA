// JANELA-001 (06/12/2026) — negociar contratação fora da janela pela v2
// (regras J1–J11, motor/acordos.js).
//  1) Janela fechada: o Mercado avisa que as negociações fechadas agora
//     chegam na abertura; a ficha do alvo deixa propor e avisa quando ele chega.
//  2) Fazer proposta fora da janela: a tela avisa antes de enviar, a proposta
//     sai marcada e a tela final diz quando ele chega.
//  3) Acordo fechado: Minhas propostas mostra "Acordo fechado · chega em …";
//     a negociação explica e não tem Desistir; nada foi pago.
//  4) Janela aberta: o acordo se efetiva (elenco, caixa, notificação, notícia)
//     e sai de Minhas propostas.
//  5) 360 px sem rolagem lateral e sem erro na página.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, noMotor, saveNoServidor } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  const base = "http://localhost:8787";
  await newCareer(page, `v2jn${Date.now()}@teste.com`);

  // Janela fechada, caixa e teto folgados; o alvo: o mais barato de um clube da CPU.
  const fx = await noMotor(page, (M) => {
    const C = M.CAREER, S = M.semana;
    const aberta = (k) => { const s = C.calendar.idx; C.calendar.idx = k; const o = S.transferWindowStatus(C.currentRound).open; C.calendar.idx = s; return o; };
    C.calendar.idx = C.calendar.weeks.findIndex((w, k) => k >= C.calendar.idx && !aberta(k));
    C.finances.cash = 900_000_000; C.finances.wageCap = 1e12;
    const [clubId, sq] = Object.entries(C.leagueSquads).find(([id, s]) => id !== String(C.clubId) && s.length > 18);
    const p = sq.slice().sort((a, b) => a.overall - b.overall)[0];
    return M.persistir().then(() => ({ clubId, id: String(p.id), nome: p.name, aberta: S.transferWindowStatus(C.currentRound).open }));
  });

  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (e) => erros.push(e.message));
  const abrir = async (path, sel) => { await v2.goto(base + path, { waitUntil: "domcontentloaded" }); await v2.waitForSelector(sel, { timeout: 30000 }); };
  const ALVO = `/mercado/alvo?clube=${encodeURIComponent(fx.clubId)}&id=${encodeURIComponent(fx.id)}`;

  // 1) Mercado e ficha do alvo.
  await abrir("/mercado", ".mk-window");
  const banner = await v2.textContent(".mk-window");
  await abrir(ALVO, ".cal-foot .cta");
  const t1 = await v2.evaluate(() => ({ aviso: document.querySelector(".mk-fora")?.textContent || null, cta: document.querySelector(".cal-foot .cta").textContent, off: document.querySelector(".cal-foot .cta").getAttribute("aria-disabled") }));
  const chega = (/chega (em \S+?)\.$/.exec(t1.aviso || "") || [])[1];
  check("1) Janela fechada: o Mercado avisa que os acordos chegam na abertura; a ficha deixa propor e diz quando ele chega:",
    !fx.aberta && /negociações fechadas agora chegam em /.test(banner) && !!chega && t1.cta === "Fazer proposta" && t1.off == null, JSON.stringify({ banner, t1 }));

  // 2) Fazer proposta fora da janela.
  await v2.click(".cal-foot .cta");
  await v2.waitForSelector(".mk-fora", { timeout: 20000 });
  const aviso2 = await v2.textContent(".mk-fora");
  await v2.waitForFunction(() => document.querySelector(".cal-foot .cta")?.getAttribute("aria-disabled") == null, null, { timeout: 15000 });
  await v2.click(".cal-foot .cta");
  await v2.waitForSelector('h1:has-text("Proposta enviada.")', { timeout: 20000 });
  const sub2 = await v2.textContent(".screen-sub");
  const s2 = await saveNoServidor(page);
  const o2 = (s2.pendingOffersOut || []).find((o) => String(o.playerId) === fx.id) || {};
  check("2) Proposta fora da janela: aviso antes de enviar, a proposta sai marcada e a tela final diz quando ele chega:",
    aviso2 === `Fora da janela: se fechar, o jogador chega ${chega}.` && o2.foraDaJanela === true && sub2 === `Fora da janela: se fechar, ele chega ${chega}.`, JSON.stringify({ aviso2, sub2, o2: { st: o2.status, f: o2.foraDaJanela } }));

  // 3) O clube e o jogador aceitam (com a janela fechada): acordo.
  const a3 = await noMotor(page, async (M, id) => {
    const A = await import("/js/motor/acordos.js");
    const o = M.CAREER.pendingOffersOut.find((x) => String(x.playerId) === id);
    const caixa = M.CAREER.finances.cash;
    A.acordar(o, { salario: o.salario, papel: o.papel, anos: o.anos });
    return M.persistir().then(() => ({ caixaIgual: M.CAREER.finances.cash === caixa, id: o.id }));
  }, fx.id);
  await abrir("/mercado/propostas", ".wk-sec");
  const st3 = await v2.evaluate((nome) => [...document.querySelectorAll(".pr-row")].map((r) => r.textContent).find((t) => t.includes(nome.split(" ").pop())) || null, fx.nome);
  await abrir(`/mercado/negociacao?id=${encodeURIComponent(a3.id)}`, ".mk-acordo");
  const n3 = await v2.evaluate(() => ({ txt: document.querySelector(".mk-acordo").textContent, desistir: [...document.querySelectorAll(".cal-foot button")].some((b) => /Desistir|Dispensar/.test(b.textContent)) }));
  check("3) Acordo: 'Acordo fechado · chega em …' em Minhas propostas; a negociação explica, não tem Desistir e nada foi pago:",
    a3.caixaIgual && st3 && st3.includes(`Acordo fechado · chega ${chega}`) && n3.txt.includes(`chega ${chega}`) && /não pode ser desfeito/.test(n3.txt) && !n3.desistir, JSON.stringify({ st3, n3 }));

  // 4) A janela abre: o acordo se efetiva.
  const e4 = await noMotor(page, (M, id) => {
    const C = M.CAREER, S = M.semana;
    const aberta = (k) => { const s = C.calendar.idx; C.calendar.idx = k; const o = S.transferWindowStatus(C.currentRound).open; C.calendar.idx = s; return o; };
    C.calendar.idx = C.calendar.weeks.findIndex((w, k) => k > C.calendar.idx && aberta(k));
    const caixa = C.finances.cash;
    const n = S.ganchos.efetivarAcordos(C.currentRound);
    return M.persistir().then(() => ({ n, pagou: caixa - C.finances.cash, noElenco: C.squad.some((p) => String(p.id) === id) }));
  }, fx.id);
  const s4 = await saveNoServidor(page);
  await abrir("/mercado/propostas", ".wk-sec");
  const vazio = await v2.evaluate((nome) => ![...document.querySelectorAll(".pr-row")].some((r) => r.textContent.includes(nome.split(" ").pop())), fx.nome);
  check("4) Janela aberta: o acordo se efetiva (elenco, pagamento, notificação e notícia) e sai de Minhas propostas:",
    e4.n === 1 && e4.noElenco && e4.pagou > 0 && vazio && (s4.newsFeed || []).some((x) => x.type === "mercado") && (s4.notifications || []).some((x) => /chegou do/.test(x.text || x.texto || "")),
    JSON.stringify({ e4, vazio }));

  // 5) 360 px.
  await v2.setViewportSize({ width: 360, height: 780 });
  await abrir("/mercado", ".mk-window");
  const lat = await v2.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  check("5) 360 px sem rolagem lateral; sem erro na página:", lat <= 0 && erros.length === 0, JSON.stringify({ lat, erros }));

  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
