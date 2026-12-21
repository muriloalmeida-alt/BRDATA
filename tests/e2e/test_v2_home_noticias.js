// HOME-REDESIGN-005 — o Início (Notícias) no redesign, pela UI da v2
// (docs/carreira-v2/home-redesign/TL_Manager_Home_Redesign.md):
//  1) 320/360/375/390/414/430 px: sem rolagem horizontal e alvos ≥ 44 px.
//  2) Cabeçalho só com marca, sino e escudo; "Notícias" 21 px com a contagem
//     do jogo; data completa com ano e período; calendário de 7 colunas.
//     Decisão do dia com as opções no próprio cartão (curtas lado a lado;
//     longas/3+ em linhas); escolher mostra o efeito e NÃO grava; "Confirmar
//     decisão" grava uma vez; resolvida vira uma linha (check + opção), sem
//     "Decidido por você" em nenhum estado.
//  3) Dia de jogo: um cartão "Próximo jogo" com "Hoje", dois escudos,
//     competição · rodada à direita e "Preparar partida"; sem foto.
//  4) Depois do jogo: "Últimas notícias" em linhas, uma aberta por padrão,
//     sem divisão por dia; fechar fica fechado ao recarregar; nada no save.
//  5) "Ver todas (N)" abre o histórico com o filtro único e os dias.
//  6) Rodapé: CTA de 44 px, 8 px acima do menu; a última notícia alcançável.
// CAP_OUT=<pasta>: grava as capturas (390 e 320) para o relatório.
const { chromium } = require("playwright-core");
const fs = require("fs");
const { check } = require("./_check");
const { signup, carreiraV2, ensureDailyClaimed, noMotor, base, inicioPronto, serverCareer, playV2MatchToEnd, continueToHome } = require("./_v2_carreira");
const OUT = process.env.CAP_OUT || null;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.dismiss());
  const erros = []; p.on("pageerror", (e) => erros.push(e.message));
  await carreiraV2(p, `v2homenot${Date.now()}@teste.com`, { clube: "fla", criarConta: signup, delegar: false });
  await ensureDailyClaimed(p);
  const home = async (q = "") => { await p.goto(base + "/" + q, { waitUntil: "domcontentloaded" }); await inicioPronto(p); await p.waitForTimeout(400); };
  const medir = () => p.evaluate(() => ({ w: innerWidth, overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll(".home a, .home button, .home select")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }));
  const larguras = {};
  const varrer = async (nome) => {
    const res = [];
    for (const w of [320, 360, 375, 390, 414, 430]) {
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 800 }); await p.waitForTimeout(120);
      const m = await medir(); res.push(m);
      if (OUT && (w === 390 || w === 320)) await p.screenshot({ path: `${OUT}/${nome}_${w}.png` });
    }
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(100);
    if (OUT) await p.screenshot({ path: `${OUT}/${nome}_390_inteira.png`, fullPage: true });
    larguras[nome] = res.filter((r) => r.overflow > 0 || r.small.length);
  };

  // 2) Segunda: cabeçalho e decisão pendente.
  await home();
  const topo = await p.evaluate(() => {
    const h = document.querySelector(".nh-head");
    return { txt: h.textContent.trim(), bell: !!h.querySelector(".home-bell"), crest: !!h.querySelector(".home-club img, .home-club .crest"), headH: Math.round(h.getBoundingClientRect().height),
      t: document.querySelector(".nh-title")?.textContent, tSize: getComputedStyle(document.querySelector(".nh-title")).fontSize, count: document.querySelector(".nh-count")?.textContent || "",
      sub: document.querySelector(".nh-sub")?.textContent || "", dias: [...document.querySelectorAll(".dy-day")].map((d) => Math.round(d.getBoundingClientRect().width)),
      hoje: document.querySelector(".dy-day.is-today span")?.textContent || "", font: getComputedStyle(document.querySelector(".nh-q") || document.body).fontFamily };
  });
  check("2) Cabeçalho só com marca, sino e escudo (sem nome/ano); 'Notícias' 21 px com a contagem; data completa com ano · período; calendário de 7 colunas iguais:",
    topo.txt.replace(/\d+|9\+/g, "") === "" && topo.bell && topo.crest && topo.headH <= 72 && topo.t === "Notícias" && topo.tSize === "21px" && /^Jogo (hoje|amanhã|em \d+ dias)$/.test(topo.count)
      && /^(Segunda|Terça|Quarta|Quinta|Sexta|Sábado|Domingo), \d{1,2} de [a-zç]+ de \d{4} · (Manhã|Tarde|Noite)$/.test(topo.sub) && topo.dias.length === 7 && new Set(topo.dias).size === 1 && /^[A-ZÁ][a-zá]{2}$/.test(topo.hoje) && !/Condensed/.test(topo.font),
    JSON.stringify(topo));
  const d1 = await p.evaluate(() => {
    const sec = document.querySelector(".nh-hl");
    const acts = sec.querySelector(".nh-acts");
    return { titulo: sec.querySelector(".nh-sec-t")?.textContent, status: sec.querySelector(".nh-status")?.textContent, q: sec.querySelector(".nh-q")?.textContent || "",
      foto: !!sec.querySelector(".home-match-photo, .nh-match-photo"), folha: !!document.querySelector(".nh-dec-sheet, .nh-dec-open"), opts: [...sec.querySelectorAll(".nh-opt")].map((o) => o.textContent), adj: sec.querySelector(".nh-adj")?.textContent || "",
      cols: acts ? getComputedStyle(acts).gridTemplateColumns.split(" ").length : 0, layout: acts ? acts.className : "", optH: Math.round(sec.querySelector(".nh-opt")?.getBoundingClientRect().height || 0),
      dobra: Math.round(sec.querySelector(".nh-opt")?.getBoundingClientRect().bottom || 9999) <= Math.round(document.querySelector(".nh-ctabar").getBoundingClientRect().top) };
  });
  await varrer("01_pendente");
  const antes = (await serverCareer(p)).diario.dias[0].decisao.resposta;
  // AUDITORIA-TELAS-006 (TL-120): um toque decide; o toque duplo não grava duas vezes.
  await p.locator(".nh-hl .nh-opt").first().dblclick();
  await p.waitForSelector(".nh-done", { timeout: 20000 });
  const umToque = { confirmar: await p.locator(".nh-confirm, .nh-effect").count(), erro: await p.locator(".nh-hl [role=alert]").count() };
  await varrer("02_escolhida");
  // DIARIO-TREINO-005: a segunda é o treino da semana (a sugestão da
  // comissão; "Manter" só quando o plano atual é outro) e "Ajustar no Treino".
  check("2a) Decisão do dia: título, 'Pendente', pergunta e as opções no próprio cartão (sem folha), no layout certo, visíveis na primeira dobra:",
    d1.titulo === "Decisão do dia" && d1.status === "Pendente" && d1.q.length > 0 && !d1.foto && !d1.folha && (d1.opts.length >= 2 || (d1.opts.length === 1 && d1.adj === "Ajustar no Treino")) && d1.optH >= 44 && d1.dobra
      && (d1.opts.length > 2 || d1.opts.some((o) => o.length > 18) ? /nh-acts--col/.test(d1.layout) && d1.cols === 1 : /nh-acts--2/.test(d1.layout) && d1.cols === 2),
    JSON.stringify(d1));
  check("2b) Um toque na opção decide, sem etapa 'Confirmar' (toque duplo, sem erro):", antes === null && umToque.confirmar === 0 && umToque.erro === 0, JSON.stringify({ antes, umToque }));
  const linha = await p.evaluate(() => ({ status: document.querySelector(".nh-hl .nh-status")?.textContent, l: document.querySelector(".nh-done-l")?.textContent,
    h: Math.round(document.querySelector(".nh-done").getBoundingClientRect().height), check: !!document.querySelector(".nh-done-ic svg"),
    aberto: !!document.querySelector(".nh-done-e"), btn: document.querySelector("button.nh-done-row")?.getAttribute("aria-expanded") }));
  if (linha.btn) await p.click("button.nh-done-row");
  const abriu = await p.evaluate(() => ({ e: document.querySelector(".nh-done-e")?.textContent || "", exp: document.querySelector("button.nh-done-row")?.getAttribute("aria-expanded"), txt: document.querySelector(".home").textContent }));
  if (OUT) await p.screenshot({ path: `${OUT}/03_resolvida_detalhe_390.png` });
  const resp = (await serverCareer(p)).diario.dias[0].decisao.resposta;
  await varrer("03_resolvida");
  if (linha.btn) { await p.click("button.nh-done-row"); await p.waitForTimeout(300); }
  if (OUT) await p.screenshot({ path: `${OUT}/03_resolvida_dobra_390.png` });
  check("2c) Resolvida: 'Resolvida', uma linha (check + opção), sem 'Decidido por você' (nem aberta); tocar abre o efeito registrado; uma resposta só:",
    linha.status === "Resolvida" && linha.l === d1.opts[0] && linha.h <= 60 && linha.check && !linha.aberto && abriu.exp === "true" && resp && abriu.e === resp.efeito && resp.por === "tecnico" && !/Decidido por/.test(abriu.txt),
    JSON.stringify({ linha, abriu: { e: abriu.e, exp: abriu.exp }, resp }));

  // 3) Domingo de manhã: o próximo jogo é hoje.
  await noMotor(p, async (M) => { const C = M.CAREER; C.relogioDia = { ano: C.calendar.year, wi: C.calendar.idx, feitos: 0, dia: 6, per: 0 }; await M.persistir(); });
  await home();
  const j = await p.evaluate(() => {
    const g = document.querySelector(".nh-game");
    return !g ? { sem: true, txt: document.querySelector(".nh-main")?.textContent.slice(0, 300) } : { when: g.querySelector(".nh-game-when")?.textContent || "", r: document.querySelector(".nh-sec-r")?.textContent || "",
      times: [...g.querySelectorAll(".nh-gt b")].map((b) => b.textContent), escudos: g.querySelectorAll(".nh-gt img").length, link: g.querySelector(".nh-game-main")?.getAttribute("href"),
      chips: g.querySelectorAll(".nh-chip").length, fotos: document.querySelectorAll(".nh-match-photo, .home-match-photo, .nh-match").length, count: document.querySelector(".nh-count")?.textContent,
      cta: document.querySelector(".nh-ctabar .cta")?.textContent.trim(), decisao: !!document.querySelector(".nh-hl") };
  });
  await varrer("04_dia_de_jogo");
  const semOrigem = await p.evaluate(() => { const t = document.querySelector(".home").textContent; const i = t.indexOf("Decidido por"); return i < 0 ? true : t.slice(Math.max(0, i - 120), i + 60); });
  check("3) Dia de jogo: um cartão 'Próximo jogo' com 'Hoje', dois escudos e nomes, competição · rodada; sem foto; 'Jogo hoje'; CTA 'Preparar partida'; sem decisão do diário:",
    !j.sem && /^Hoje/.test(j.when) && /· Rodada \d+$/.test(j.r) && j.times.length === 2 && j.escudos === 2 && /\/pre-jogo$/.test(j.link) && j.fotos === 0 && j.count === "Jogo hoje" && j.cta === "Preparar partida" && !j.decisao && semOrigem === true,
    JSON.stringify({ ...j, semOrigem }));

  // 4) Depois do jogo: as últimas notícias.
  await playV2MatchToEnd(p); await continueToHome(p); await inicioPronto(p); await p.waitForTimeout(600);
  const abertas = () => p.evaluate(() => [...document.querySelectorAll(".nh-item.is-open")].map((li) => li.dataset.key));
  const destaque = await p.evaluate(() => ({
    n: document.querySelectorAll(".nh-news .nh-item").length, dias: document.querySelectorAll(".nh-news .nh-day").length, todas: document.querySelector(".nh-all")?.textContent || "",
    abertas: [...document.querySelectorAll(".nh-item.is-open")].map((li) => ({ key: li.dataset.key, t: li.querySelector(".nh-t").textContent, k: li.querySelector(".nh-k").textContent,
      corpo: !!li.querySelector(".nh-item-more p, .nh-item-link"), exp: li.querySelector("button.nh-item-head")?.getAttribute("aria-expanded") })),
    titulos: [...document.querySelectorAll(".nh-news .nh-t")].map((t) => t.textContent),
    semSeta: [...document.querySelectorAll(".nh-item")].filter((li) => !li.querySelector("button.nh-item-head")).map((li) => !!li.querySelector(".nh-chev")) }));
  await varrer("05_depois_do_jogo");
  const save1 = JSON.stringify((await serverCareer(p)).newsFeed);
  check("4a) Depois do jogo: 'Últimas notícias' em linhas (3+), uma aberta com conteúdo e aria-expanded, metadado 'categoria · data', sem dias, sem títulos repetidos, 'Ver todas (N)':",
    destaque.n >= 3 && destaque.dias === 0 && destaque.abertas.length === 1 && destaque.abertas.every((a) => a.corpo && a.exp === "true" && / · (Hoje|Ontem|\d)/.test(a.k))
      && new Set(destaque.titulos).size === destaque.titulos.length && /^Ver todas \(\d+\)$/.test(destaque.todas) && destaque.semSeta.every((x) => !x),
    JSON.stringify(destaque));
  // Fecha a aberta e recarrega: continua fechada (não reabre sozinha).
  const ordem0 = await abertas();
  await p.click(`.nh-item[data-key="${ordem0[0]}"] button.nh-item-head`);
  const ordem1 = await abertas();
  if (OUT) await p.screenshot({ path: `${OUT}/05_noticias_fechadas_390.png`, fullPage: true });
  await home();
  const ordem2 = await abertas();
  const save2 = JSON.stringify((await serverCareer(p)).newsFeed);
  const ss = await p.evaluate(() => Object.keys(sessionStorage).filter((k) => /noticias:abertas/.test(k)).length);
  check("4b) Fechar a notícia aberta fica fechado ao recarregar; nada vai ao save:",
    ordem0.length === 1 && ordem1.length === 0 && ordem2.length === 0 && save1 === save2 && ss === 1, JSON.stringify({ ordem0, ordem1, ordem2, ss }));

  // 5) "Ver todas": o histórico com o filtro único.
  const total = Number((destaque.todas.match(/\d+/) || [0])[0]);
  await p.click(".nh-all");
  await p.waitForFunction(() => location.search === "?filtro=todas", null, { timeout: 10000 });
  await p.waitForSelector(".nh--hist .nh-filter select");
  const h0 = await p.evaluate(() => ({ n: document.querySelectorAll(".nh-item").length, dias: document.querySelectorAll(".nh-day").length, opts: [...document.querySelectorAll(".nh-filter option")].map((o) => o.value),
    cta: !!document.querySelector(".nh-ctabar"), voltar: !!document.querySelector(".nh-head .back-btn") }));
  await p.selectOption(".nh-filter select", "mundo");
  await p.waitForFunction(() => location.search === "?filtro=mundo", null, { timeout: 10000 });
  const f1 = await p.evaluate(() => ({ cats: [...document.querySelectorAll(".nh-item .nh-k")].map((k) => k.textContent.split(" · ")[0]), vazio: document.querySelector(".wk-note")?.textContent || "" }));
  await p.selectOption(".nh-filter select", "decisoes");
  await p.waitForFunction(() => location.search === "?filtro=decisoes", null, { timeout: 10000 });
  const f2 = await p.evaluate(() => [...document.querySelectorAll(".nh-item")].map((li) => li.textContent));
  await varrer("06_ver_todas_decisoes");
  await p.click(".nh-head .back-btn");
  await p.waitForSelector(".nh-ctabar", { timeout: 10000 });
  check("5) 'Ver todas (N)' abre o histórico completo (N itens, por dia, voltar) com o filtro Todas/Clube/Mercado/Competições/Mundo/Decisões; Mundo só Mundo (ou vazio); Decisões lista as respostas; voltar retorna ao Início:",
    h0.n === total && h0.dias >= 1 && !h0.cta && h0.voltar && h0.opts.join("|") === "todas|clube|mercado|competicoes|mundo|decisoes"
      && (f1.cats.length ? f1.cats.every((c) => c === "Mundo") : /Nenhuma notícia neste filtro/.test(f1.vazio)) && f2.length >= 1,
    JSON.stringify({ total, h0, f1, f2: f2.slice(0, 3) }));

  // 6) Rodapé: CTA de 44 px, 8 px acima do menu; o fim da lista alcançável.
  await home();
  const fixo = await p.evaluate(async () => {
    const cta = document.querySelector(".nh-ctabar .cta").getBoundingClientRect();
    const tab = document.querySelector(".tabbar").getBoundingClientRect();
    const tabs = [...document.querySelectorAll(".tabbar .tab")].map((t) => Math.round(t.getBoundingClientRect().height));
    const ativas = [...document.querySelectorAll(".tabbar .tab")].filter((t) => getComputedStyle(t).color === "rgb(180, 230, 75)").length;
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 150));
    const bar2 = document.querySelector(".nh-ctabar").getBoundingClientRect();
    const cta2 = document.querySelector(".nh-ctabar .cta").getBoundingClientRect();
    const itens = [...document.querySelectorAll(".nh-item")];
    const ult = itens[itens.length - 1].getBoundingClientRect();
    return { ctaH: Math.round(cta.height), gap: Math.round(tab.top - cta.bottom), ctaL: Math.round(cta.left), tabs, ativas, fixo: Math.round(cta2.top) === Math.round(cta.top), ultBottom: Math.round(ult.bottom), barTop: Math.round(bar2.top) };
  });
  if (OUT) await p.screenshot({ path: `${OUT}/07_fim_da_rolagem_390.png` });
  check("6) Rodapé: CTA de 44 px a 16 px das bordas, 8 px acima do menu; abas ≥ 44 px e só a ativa verde; a última notícia termina acima da faixa do CTA:",
    fixo.ctaH === 44 && fixo.gap === 8 && fixo.ctaL === 16 && fixo.tabs.every((h) => h >= 44) && fixo.ativas === 1 && fixo.fixo && fixo.ultBottom <= fixo.barTop, JSON.stringify(fixo));
  // Altura curta: a decisão e o CTA continuam usáveis.
  await p.setViewportSize({ width: 375, height: 600 }); await p.waitForTimeout(150);
  const curto = await medir();
  if (OUT) await p.screenshot({ path: `${OUT}/08_tela_curta_375x600.png` });
  larguras.curta = [curto].filter((r) => r.overflow > 0 || r.small.length);
  await p.setViewportSize({ width: 390, height: 844 });

  check("1) 320/360/375/390/414/430 px: sem rolagem horizontal e sem alvo < 44 px (pendente, escolhida, resolvida, jogo, depois, ver todas, tela curta):",
    Object.values(larguras).every((x) => !x.length), JSON.stringify(larguras));
  check("7) Sem erro de página:", erros.length === 0, JSON.stringify(erros));
  if (OUT) fs.writeFileSync(`${OUT}/medidas.json`, JSON.stringify({ larguras, topo, d1, j, destaque, fixo }, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
