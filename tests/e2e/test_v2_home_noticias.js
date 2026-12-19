// HOME-NOTICIAS-002 — refinamento do Início (Notícias), pela UI da v2
// (critérios em docs/carreira-v2/home-noticias/02_Criterios_de_Aceite.md):
//  1) 320/360/375/390/414/430 px: sem rolagem horizontal e alvos ≥ 44 px.
//  2) Decisão do dia fora da foto: título, status Pendente, pergunta e opções
//     (curtas lado a lado; longas/3+ em linhas); escolher mostra o efeito e
//     NÃO grava; "Confirmar decisão" grava uma vez; resolvida vira uma linha
//     (opção + "Decidido por você") que abre o efeito.
//  3) Dia de jogo: confronto com foto só no cartão, escudos, rodada, data,
//     mando e "Escalação"; a manchete de jogo não repete o cartão.
//  4) Depois do jogo: até duas manchetes do clube abrem sozinhas (o jogo de
//     ontem); abrir uma terceira fecha a mais antiga; fechar fica fechado ao
//     recarregar; nada disso vai ao save.
//  5) Filtro único (lista com as seis opções): mudar mostra só o filtro, a
//     mensagem de vazio e não mexe nas pendências nem no avanço.
//  6) Botão principal fixo acima da barra inferior, sem sobrepor; a última
//     manchete continua alcançável.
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

  // 2) Segunda: decisão pendente.
  await home();
  const d1 = await p.evaluate(() => {
    const sec = document.querySelector(".nh-hl");
    const card = sec.querySelector(".nh-dec-open");
    return { titulo: sec.querySelector(".nh-sec-t")?.textContent, status: sec.querySelector(".nh-status")?.textContent, q: sec.querySelector(".nh-q--card")?.textContent || "",
      foto: !!sec.querySelector(".home-match-photo, .nh-match-photo"), naTela: sec.querySelectorAll(".nh-opt").length, cardH: card ? Math.round(card.getBoundingClientRect().height) : 0, go: card?.querySelector(".nh-dec-go")?.textContent || "" };
  });
  await varrer("01_pendente");
  // INICIO-DECISAO-003: tocar no cartão abre a folha com as opções.
  await p.click(".nh-dec-open");
  await p.waitForSelector(".nh-dec-sheet .nh-opt");
  Object.assign(d1, await p.evaluate(() => {
    const sh = document.querySelector(".nh-dec-sheet");
    const acts = sh.querySelector(".nh-acts");
    return { sq: sh.querySelector("#nh-dec-sq")?.textContent || "", opts: [...sh.querySelectorAll(".nh-opt")].map((o) => o.textContent),
      cols: acts ? getComputedStyle(acts).gridTemplateColumns.split(" ").length : 0, layout: acts ? acts.className : "" };
  }));
  const antes = (await serverCareer(p)).diario.dias[0].decisao.resposta;
  await p.locator(".nh-opt").first().click();
  await p.waitForSelector(".nh-confirm .nh-effect");
  const efeito = await p.textContent(".nh-effect");
  const botao = (await p.textContent(".nh-confirm .nh-act--main")).trim();
  await p.waitForTimeout(500);
  const semGravar = (await serverCareer(p)).diario.dias[0].decisao.resposta;
  await varrer("02_escolhida");
  check("2a) Decisão do dia fora da foto: cartão compacto (título, 'Pendente', pergunta, 'Decidir', sem opções na tela); a folha traz a pergunta e as opções no layout certo:",
    d1.titulo === "Decisão do dia" && d1.status === "Pendente" && d1.q.length > 0 && !d1.foto && d1.naTela === 0 && d1.cardH <= 80 && /Decidir/.test(d1.go) && d1.sq === d1.q && d1.opts.length >= 2
      && (d1.opts.length > 2 || d1.opts.some((o) => o.length > 15) ? /nh-acts--col/.test(d1.layout) && d1.cols === 1 : /nh-acts--2/.test(d1.layout)),
    JSON.stringify(d1));
  check("2b) Escolher mostra o efeito real e 'Confirmar decisão' sem gravar no save:", efeito.length > 0 && botao === "Confirmar decisão" && antes === null && semGravar === null, JSON.stringify({ efeito, botao, antes, semGravar }));
  await p.locator(".nh-confirm .nh-act--main").dblclick();
  await p.waitForSelector(".nh-done", { timeout: 20000 });
  const linha = await p.evaluate(() => ({ status: document.querySelector(".nh-hl .nh-status")?.textContent, l: document.querySelector(".nh-done-l")?.textContent, by: document.querySelector(".nh-done-by")?.textContent,
    aberto: !!document.querySelector(".nh-done-e"), btn: document.querySelector("button.nh-done-row")?.getAttribute("aria-expanded") }));
  if (linha.btn) await p.click("button.nh-done-row");
  const abriu = await p.evaluate(() => ({ e: document.querySelector(".nh-done-e")?.textContent || "", exp: document.querySelector("button.nh-done-row")?.getAttribute("aria-expanded") }));
  const resp = (await serverCareer(p)).diario.dias[0].decisao.resposta;
  await varrer("03_resolvida");
  check("2c) Resolvida: 'Resolvida', uma linha com a opção e 'Decidido por você'; tocar abre o efeito registrado (aria-expanded); uma resposta só:",
    linha.status === "Resolvida" && linha.l === d1.opts[0] && linha.by === "Decidido por você" && !linha.aberto && abriu.exp === "true" && resp && abriu.e === resp.efeito && resp.por === "tecnico",
    JSON.stringify({ linha, abriu, resp }));

  // 3) Domingo de manhã: o confronto.
  await noMotor(p, async (M) => { const C = M.CAREER; C.relogioDia = { ano: C.calendar.year, wi: C.calendar.idx, feitos: 0, dia: 6, per: 0 }; await M.persistir(); });
  await home();
  await p.waitForSelector(".nh-match", { timeout: 10000 }).catch(() => {});
  const j = await p.evaluate(() => {
    const c = document.querySelector(".nh-match");
    return !c ? { sem: true, sub: document.querySelector(".home-sub")?.textContent, hl: document.querySelector(".nh-hl")?.textContent, club: document.querySelector(".nh-club")?.textContent } : { k: c.querySelector(".nh-match-k")?.textContent, r: c.querySelector(".nh-match-r")?.textContent || "", times: [...c.querySelectorAll(".nh-mt b")].map((b) => b.textContent),
      escudos: c.querySelectorAll(".nh-mt img").length, foot: c.querySelector(".nh-match-line")?.textContent || "", link: c.querySelector(".nh-match-link")?.getAttribute("href"),
      fotos: document.querySelectorAll(".nh-match-photo, .home-match-photo").length, foraDoCartao: !!document.querySelector(".nh-hl .nh-match-photo"), clube: !!document.querySelector(".nh-club"),
      cta: document.querySelector(".nh-ctabar .cta")?.textContent.trim(), decisao: !!document.querySelector(".nh-hl, .nh-dec-open") };
  });
  await varrer("04_dia_de_jogo");
  check("3) Dia de jogo: cartão com 'Dia de jogo', rodada, dois escudos e nomes, data e mando, 'Escalação'; foto só no cartão; CTA 'Preparar partida'; sem decisão do diário (DIARIO-RITMO-004):",
    !j.sem && j.k === "Dia de jogo" && /^Rodada \d+$/.test(j.r) && j.times.length === 2 && j.escudos === 2 && /(Em casa|Fora de casa)$/.test(j.foot) && /\/escalacao$/.test(j.link) && j.fotos === 1 && !j.foraDoCartao && !j.clube && j.cta === "Preparar partida" && !j.decisao,
    JSON.stringify(j));

  // 4) Depois do jogo: destaques automáticos (o jogo de ontem).
  await playV2MatchToEnd(p); await continueToHome(p); await inicioPronto(p); await p.waitForTimeout(600);
  const abertas = () => p.evaluate(() => [...document.querySelectorAll(".nh-item.is-open")].map((li) => li.dataset.key));
  const destaque = await p.evaluate(() => ({
    abertas: [...document.querySelectorAll(".nh-item.is-open")].map((li) => ({ key: li.dataset.key, mine: li.classList.contains("is-mine"), t: li.querySelector(".nh-t").textContent,
      corpo: !!li.querySelector(".nh-item-more p, .nh-item-link"), exp: li.querySelector("button.nh-item-head")?.getAttribute("aria-expanded") })),
    fechaveis: [...document.querySelectorAll(".nh-item:not(.is-open) button.nh-item-head")].length,
    semSeta: [...document.querySelectorAll(".nh-item")].filter((li) => !li.querySelector("button.nh-item-head")).map((li) => !!li.querySelector(".nh-chev")) }));
  await varrer("05_depois_do_jogo");
  const save1 = JSON.stringify((await serverCareer(p)).newsFeed);
  check("4a) Depois do jogo: 1–2 manchetes do seu clube abertas, com conteúdo real e aria-expanded; sem seta onde não há o que abrir:",
    destaque.abertas.length >= 1 && destaque.abertas.length <= 2 && destaque.abertas.every((a) => a.mine && a.corpo && a.exp === "true") && destaque.semSeta.every((x) => !x),
    JSON.stringify(destaque));
  // Abre duas outras: fica com duas, fechando a mais antiga.
  const ordem0 = await abertas();
  const outras = await p.evaluate(() => [...document.querySelectorAll(".nh-item:not(.is-open) button.nh-item-head")].slice(0, 2).map((b) => b.closest(".nh-item").dataset.key));
  for (const k of outras) await p.click(`.nh-item[data-key="${k}"] button.nh-item-head`);
  const ordem1 = await abertas();
  // Fecha uma e recarrega: continua fechada (não reabre sozinha).
  const fechar = ordem1[0];
  await p.click(`.nh-item[data-key="${fechar}"] button.nh-item-head`);
  const ordem2 = await abertas();
  await home();
  const ordem3 = await abertas();
  const save2 = JSON.stringify((await serverCareer(p)).newsFeed);
  const ss = await p.evaluate(() => Object.keys(sessionStorage).filter((k) => /noticias:abertas/.test(k)).length);
  check("4b) Máximo de duas: a terceira fecha a mais antiga; fechar mantém as outras; recarregar não reabre; nada vai ao save:",
    outras.length === 2 && ordem1.length === 2 && ordem1.every((k) => outras.includes(k) || ordem0.includes(k)) && !ordem1.includes(ordem0[0] && outras.length === 2 && ordem0.length === 2 ? ordem0[0] : "__")
      && ordem2.length === 1 && !ordem2.includes(fechar) && JSON.stringify(ordem3) === JSON.stringify(ordem2) && save1 === save2 && ss === 1,
    JSON.stringify({ ordem0, outras, ordem1, fechar, ordem2, ordem3, ss }));

  // 5) Filtro único.
  const pend0 = await p.evaluate(() => document.querySelectorAll("#nh-pend .row").length);
  const opts = await p.evaluate(() => [...document.querySelectorAll(".nh-filter option")].map((o) => o.value));
  await p.selectOption(".nh-filter select", "mundo");
  await p.waitForFunction(() => location.search === "?filtro=mundo", null, { timeout: 10000 });
  const f1 = await p.evaluate(() => ({ cats: [...document.querySelectorAll(".nh-item .nh-k")].map((k) => k.textContent.split(" · ")[0]), vazio: document.querySelector(".nh-news .wk-note")?.textContent || "",
    pend: document.querySelectorAll("#nh-pend .row").length, cta: document.querySelector(".nh-ctabar .cta")?.textContent.trim() }));
  await p.selectOption(".nh-filter select", "decisoes");
  await p.waitForFunction(() => location.search === "?filtro=decisoes", null, { timeout: 10000 });
  const f2 = await p.evaluate(() => [...document.querySelectorAll(".nh-item")].map((li) => li.textContent));
  await varrer("06_filtro_decisoes");
  check("5) Filtro único com Todas/Clube/Mercado/Competições/Mundo/Decisões; Mundo mostra só Mundo (ou o vazio); Decisões lista as respostas; pendências e botão iguais:",
    opts.join("|") === "todas|clube|mercado|competicoes|mundo|decisoes" && (f1.cats.length ? f1.cats.every((c) => c === "Mundo") : /Nenhuma notícia neste filtro/.test(f1.vazio)) && f1.pend === pend0 && !!f1.cta
      && f2.some((t) => /Decidido por você/.test(t)),
    JSON.stringify({ opts, f1, f2: f2.slice(0, 3) }));

  // 6) Botão fixo acima da barra inferior; o fim da lista alcançável.
  await home();
  const fixo = await p.evaluate(async () => {
    const bar = document.querySelector(".nh-ctabar").getBoundingClientRect();
    const tab = document.querySelector(".tabbar").getBoundingClientRect();
    window.scrollTo(0, document.documentElement.scrollHeight);
    await new Promise((r) => setTimeout(r, 150));
    const bar2 = document.querySelector(".nh-ctabar").getBoundingClientRect();
    const itens = [...document.querySelectorAll(".nh-item")];
    const ult = itens[itens.length - 1].getBoundingClientRect();
    return { barBottom: Math.round(bar.bottom), tabTop: Math.round(tab.top), fixo: Math.round(bar2.top) === Math.round(bar.top), ultBottom: Math.round(ult.bottom), barTop: Math.round(bar2.top) };
  });
  check("6) Botão principal fixo logo acima da barra inferior (sem sobrepor) e a última manchete termina acima dele:",
    fixo.barBottom <= fixo.tabTop + 1 && fixo.fixo && fixo.ultBottom <= fixo.barTop, JSON.stringify(fixo));

  check("1) 320/360/375/390/414/430 px: sem rolagem horizontal e sem alvo < 44 px (pendente, escolhida, resolvida, jogo, depois, filtro):",
    Object.values(larguras).every((x) => !x.length), JSON.stringify(larguras));
  check("7) Sem erro de página:", erros.length === 0, JSON.stringify(erros));
  if (OUT) fs.writeFileSync(`${OUT}/medidas.json`, JSON.stringify({ larguras, d1, j, destaque, fixo }, null, 1));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
