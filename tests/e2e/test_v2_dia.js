// SEMANA-001 (R01, R02) e INICIO-NOTICIAS-001 (R1, R2), pela UI da v2.
//  1) Início = Notícias com o dia do treinador: data, período e dias até o
//     jogo, faixa da semana (hoje marcado) e "Avançar" no lugar, ainda sem
//     forma de avançar escolhida.
//  2) O 1º "Avançar" pede a forma uma vez; "Um dia" salva e já avança (o
//     relógio vai à manhã seguinte, no lugar, e o save grava).
//  3) Decisão aberta (proposta recebida): no destaque ou nas pendências com
//     prazo e no sino, em "Aguardam você".
//  4) Notícias (/noticias é o Início): filtros por assunto e "Deixar para
//     depois" empurra o prazo 7 dias (gravado).
//  5) A forma escolhida fica: recarregar não pergunta de novo e o próximo
//     "Avançar" vai direto ao dia seguinte.
//  6) 360 px sem rolagem horizontal e alvos ≥ 44 px (Início, escolha da
//     forma, Notícias).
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
  // DIARIO-RITMO-004: "Um dia" passa direto pelos dias sem decisão; chega
  // de manhã ao próximo dia da semana com decisão (os do meio: livres).
  const pulouSoLivres = (s) => {
    const r = s.relogioDia || {};
    if (!(r.dia >= 1 && r.per === 0)) return false;
    const ds = ((s.diario && s.diario.dias) || []).slice().sort((a, b) => (a.data < b.data ? -1 : 1));
    const i = ds.findIndex((e) => e.data === ds[ds.length - 1].data);
    return ds.slice(1, i).every((e) => e.livre) && r.dia === ds.length - 1;
  };
  const preparar = async (comProposta) => {
    await aux.goto(base + "/", { waitUntil: "domcontentloaded" });
    return noMotor(aux, async (M, comProposta) => {
      const C = M.CAREER;
      const cal = C.calendar;
      const wi = cal.weeks.findIndex((w, i) => i > 0 && !w.r && w.p !== "ferias" && !(cal.friendlies || []).some((f) => f.wi === i));
      cal.idx = wi;
      cal.weeks.forEach((w) => { w.j = 0; });
      delete C.relogioDia; delete C.prazos;
      C.diario = { desde: null, temas: {}, dias: [], delegar: true };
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
    cta: document.querySelector(".home-main .cta").tagName + ":" + document.querySelector(".home-main .cta").textContent.trim(), mode: !!document.querySelector(".nh-mode") }));
  await at360("inicio");
  check("1) Início = 'Notícias', 'Segunda, D de mês de AAAA · Manhã', faixa de 7 dias com hoje marcado, 'Avançar' (botão), sem forma escolhida:",
    h1.title === "Notícias" && /^Segunda, \d{1,2} de [a-zç]+ de \d{4} · Manhã$/.test(h1.sub) && h1.days === 7 && /^SEG \d+, hoje/.test(h1.today || "") && h1.cta === "BUTTON:Avançar" && !h1.mode,
    JSON.stringify(h1));

  // 2) O 1º Avançar pede a forma; "Um dia" salva e avança no mesmo gesto.
  await v2.click(".home-main .cta");
  await v2.waitForSelector("#nh-modo-t", { timeout: 10000 });
  const modos = await v2.evaluate(() => [...document.querySelectorAll(".nh-sheet .dy-opt .row-title")].map((t) => t.textContent));
  await at360("forma");
  await v2.locator(".nh-sheet .dy-opt", { hasText: "Um dia" }).click();
  await v2.waitForFunction(() => /^(Terça|Quarta|Quinta|Sexta|Sábado), /.test(document.querySelector(".home-sub")?.textContent || ""), null, { timeout: 40000 });
  const h2 = await v2.evaluate(() => ({ path: location.pathname, sub: document.querySelector(".home-sub").textContent, mode: document.querySelector(".nh-mode")?.textContent || "", sheet: !!document.querySelector("#nh-modo-t") }));
  const s2 = await serverCareer(v2);
  check("2) 1º 'Avançar' pede a forma (4 opções); 'Um dia' salva e já avança no lugar: manhã do próximo dia com decisão (os livres do meio pulados), gravado; forma visível junto ao botão:",
    modos.join("|") === "Um dia|Próxima decisão|Próxima partida|Até uma data" && h2.path === "/" && !h2.sheet && /Um dia/.test(h2.mode)
      && s2.relogioDia && s2.relogioDia.wi === w1.wi && pulouSoLivres(s2),
    JSON.stringify({ modos, h2, rel: s2.relogioDia }));

  // 3) Decisão aberta.
  await preparar(true);
  await home();
  // O prazo nasce no primeiro avanço: amanhã de manhã (a forma já está escolhida).
  await v2.click(".home-main .cta");
  await v2.waitForFunction(() => /^(Terça|Quarta|Quinta|Sexta|Sábado), /.test(document.querySelector(".home-sub")?.textContent || ""), null, { timeout: 40000 });
  await v2.waitForTimeout(300);
  const h3 = await v2.evaluate(() => ({ sub: document.querySelector(".home-sub").textContent, hl: document.querySelector(".nh-hl")?.textContent || "",
    rows: [...document.querySelectorAll("#nh-pend .row-sub")].map((r) => r.textContent), cta: document.querySelector(".home-main .cta")?.textContent.trim() }));
  const s3 = await serverCareer(v2);
  const chave = Object.keys(s3.prazos || {})[0];
  await v2.click(".home-bell");
  await v2.waitForSelector("#nt-t", { timeout: 5000 });
  const bell = await v2.evaluate(() => [...document.querySelectorAll(".nt-item--dec .nt-text")].map((t) => t.textContent));
  await v2.keyboard.press("Escape");
  const vis = h3.hl + " " + h3.rows.join(" ");
  check("3) Decisão: após avançar um dia (terça ou o próximo dia com decisão); a proposta aparece com prazo (destaque ou 'Aguardam você') e no sino, em 'Aguardam você':",
    /Clube Teste/.test(vis) && /vence /.test(vis) && s3.relogioDia && s3.relogioDia.dia >= 1 && chave && /^oferta:/.test(chave) && bell.length === 1,
    JSON.stringify({ h3, prazos: s3.prazos, rel: s3.relogioDia, bell }));

  // 4) Notícias: filtros e "Deixar para depois".
  await v2.goto(base + "/noticias", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".nw h1", { timeout: 20000 });
  const n4 = await v2.evaluate(() => ({ path: location.pathname, h1: document.querySelector("h1").textContent, later: !!document.querySelector(".dy-later") }));
  await at360("noticias");
  const antes = s3.prazos[chave];
  let depois = null;
  if (n4.later) {
    await v2.click(".dy-later");
    depois = await (async () => { for (let k = 0; k < 40; k++) { const s = await serverCareer(v2); if (s.prazos && s.prazos[chave] !== antes) return s.prazos[chave]; await v2.waitForTimeout(300); } return null; })();
  }
  // HOME-REDESIGN-005: o filtro fica no histórico ("Ver todas").
  await v2.click(".nh-all");
  await v2.waitForSelector(".nh--hist .nh-filter select", { timeout: 10000 });
  n4.chips = await v2.evaluate(() => [...document.querySelectorAll(".nh-filter option")].map((c) => c.textContent.replace(/ \(\d+\)$/, "")));
  await v2.selectOption(".nh-filter select", "mercado");
  await v2.waitForFunction(() => location.search === "?filtro=mercado", null, { timeout: 10000 });
  const on = await v2.evaluate(() => { const s = document.querySelector(".nh-filter select"); return s.options[s.selectedIndex].textContent.replace(/ \(\d+\)$/, ""); });
  // LACUNAS-001 (G1): o prazo tem hora ("AAAA-MM-DDTHH"); adiar mantém a hora.
  const mais7 = (iso) => { const [dt, hh] = iso.split("T"); const d = new Date(`${dt}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + 7); return d.toISOString().slice(0, 10) + (hh ? `T${hh}` : ""); };
  check("4) /noticias é o Início: título; 'Ver todas' com os filtros Todas/Clube/Mercado/Competições/Mundo/Decisões; 'Deixar para depois' grava +7 dias:",
    n4.path === "/" && n4.h1 === "Notícias" && n4.chips.join("|") === "Todas|Clube|Mercado|Competições|Mundo|Decisões" && depois === mais7(antes) && on === "Mercado",
    JSON.stringify({ n4, antes, depois, on }));

  // 5) A forma fica: recarregar não pergunta; o próximo Avançar vai direto.
  await preparar(false);
  await home();
  await v2.click(".home-main .cta");
  await v2.waitForFunction(() => /^(Terça|Quarta|Quinta|Sexta|Sábado), /.test(document.querySelector(".home-sub")?.textContent || ""), null, { timeout: 40000 });
  const pediu = await v2.evaluate(() => !!document.querySelector("#nh-modo-t"));
  const s5 = await serverCareer(v2);
  check("5) Depois de recarregar, 'Avançar' não pede a forma de novo e vai à manhã do próximo dia com decisão (gravado):",
    !pediu && pulouSoLivres(s5), JSON.stringify({ pediu, rel: s5.relogioDia }));

  check("6) 360 px sem rolagem horizontal e alvos ≥ 44 px (Início, escolha da forma, Notícias):",
    Object.values(sizes).every((s) => s.overflow <= 0 && s.small.length === 0), JSON.stringify(sizes));

  await browser.close();
})();
