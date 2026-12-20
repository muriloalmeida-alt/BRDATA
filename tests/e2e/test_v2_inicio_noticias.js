// INICIO-NOTICIAS-001 — Notícias como Início e avanço persistente, pela UI
// da v2 (checklist de aceite da demanda, docs/carreira-v2/inicio-noticias/):
//  1) O Início é "Notícias": data e período, faixa da semana, a manchete do
//     clube e a decisão do dia acima da dobra (390×844).
//  2) Sem resposta, o dia não fecha: o botão pede a decisão e a data não muda.
//  3) A 1ª vez, o botão pede a forma de avançar; fechar sem escolher mantém
//     o dia; escolher "Um dia" grava na conta e já avança.
//  4) 10 avanços seguidos sem perguntar de novo (cada dia com a sua decisão,
//     respondida pelo técnico), sem buraco de datas.
//  5) Recarregar e entrar em outro aparelho (contexto novo, sem cópia local)
//     não perguntam de novo.
//  6) Início a partir de outra aba mostra as Notícias.
//  7) Toque duplo: no "Confirmar" grava uma resposta só; no "Avançar", anda um dia só.
//  8) Mais → Preferências: trocar para "Até uma data" grava na conta; a data
//     é pedida no botão, fica no save, sobrevive às pausas e a um recarregar;
//     na chegada o botão vira "Definir nova data".
//  9) Sem rede para a preferência: a troca vale no aparelho e sobe sozinha
//     quando a conexão volta.
// 10) Delegação de rotinas (Preferências): o dia fecha sem a resposta do
//     técnico e o histórico mostra "Decidido pela comissão".
// 11) 360 px sem rolagem horizontal e alvos ≥ 44 px (Início, Preferências).
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, carreiraV2, ensureDailyClaimed, noMotor, serverCareer, base, resolverDecisoes, playV2MatchToEnd, continueToHome, inicioPronto } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const aux = await ctx.newPage();
  aux.on("dialog", (d) => d.dismiss());
  const email = `v2noticias${Date.now()}@teste.com`;
  await carreiraV2(aux, email, { clube: "fla", preTemporada: true, criarConta: signup, delegar: false });
  await ensureDailyClaimed(aux);
  // Pré-temporada sem amistosos no caminho e sem proposta pendente: os dias
  // só param pela decisão do dia (o que este teste mede).
  await noMotor(aux, async (M) => {
    const C = M.CAREER;
    (C.calendar.friendlies || []).forEach((f) => { f.played = true; f.result = { gh: 0, ga: 0 }; });
    C.pendingOffer = null;
    await M.persistir();
  });
  await aux.close();

  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (err) => erros.push(err.message));
  const small = () => v2.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }));
  const sizes = {};
  const at360 = async (k) => { await v2.setViewportSize({ width: 360, height: 780 }); await v2.waitForTimeout(150); sizes[k] = await small(); await v2.setViewportSize({ width: 390, height: 844 }); };
  const home = async () => { await v2.goto(base + "/", { waitUntil: "domcontentloaded" }); await v2.waitForSelector(".home .nh-hl", { timeout: 30000 }); };
  const sub = () => v2.textContent(".home-sub");
  const ctaText = () => v2.evaluate(() => (document.querySelector(".home-main .cta")?.textContent || "").trim());
  const parou = () => v2.waitForFunction(() => { const b = document.querySelector(".home-main .cta"); return b && !b.getAttribute("aria-busy") && !/Avançando/.test(b.textContent); }, null, { timeout: 40000 });
  const me = () => v2.evaluate(async () => (await (await fetch("/api/auth/me", { cache: "no-store" })).json()));
  const prefDaConta = async () => { const r = await me(); const u = r.user || r; return (u.preferences || {}).formaDeAvancar || null; };
  // Responde a decisão do dia pela UI (1ª opção); decisão real sem opções
  // (proposta) fica para depois. Devolve o que fez.
  // Pode haver mais de uma decisão real no dia: trata uma por vez.
  const responder = () => resolverDecisoes(v2);

  // 1) Início = Notícias, com a decisão do dia acima da dobra.
  await home();
  const h1 = await v2.evaluate(() => {
    const hl = document.querySelector(".nh-hl").getBoundingClientRect();
    const dec = document.querySelector(".nh-acts");
    return { title: document.querySelector(".home-title").textContent, sub: document.querySelector(".home-sub").textContent,
      days: document.querySelectorAll(".dy-day").length, headline: document.querySelector(".nh-hl .nh-ctx")?.textContent || "",
      q: document.querySelector(".nh-hl .nh-q")?.textContent || "", card: document.querySelectorAll(".nh-hl .nh-opt").length,
      fold: hl.top < innerHeight && !!dec && dec.getBoundingClientRect().bottom <= document.querySelector(".nh-ctabar").getBoundingClientRect().top, cta: document.querySelector(".home-main .cta").textContent.trim(),
      tabs: [...document.querySelectorAll(".tab")].map((t) => t.textContent), todas: !!document.querySelector(".nh-all") };
  });
  await at360("inicio");
  check("1) Início = 'Notícias' (data · período), faixa da semana, a pergunta e a manchete do dia com as opções acima da dobra; 'Ver todas' e abas:",
    h1.title === "Notícias" && /^\S+, \d{1,2} de [a-zç]+ de \d{4} · Manhã$/.test(h1.sub) && h1.days === 7 && h1.headline.length > 0 && h1.q.length > 0 && h1.card >= 2 && h1.fold
      && h1.todas && JSON.stringify(h1.tabs) === JSON.stringify(["Início", "Elenco", "Jogos", "Mais"]),
    JSON.stringify(h1));

  // 2) Sem resposta, o dia não fecha.
  const d0 = await sub();
  await v2.click(".home-main .cta", { force: true }); // aria-disabled: o toque ainda explica o porquê
  await v2.waitForTimeout(400);
  const h2 = { cta: await ctaText(), dec: await v2.locator(".nh-hl .nh-opt").count(), sheet: await v2.locator("#nh-modo-t").count(), sub: await sub(), msg: await v2.locator(".dy-pause--err").textContent().catch(() => "") };
  const s2 = await serverCareer(v2);
  const rel0 = JSON.stringify(s2.relogioDia || null);
  const ultimo2 = s2.diario.dias[0];
  check("2) Sem resposta: 'Decida o dia para avançar' leva ao cartão da decisão e explica; a data não muda (nem no save):",
    h2.cta === "Decida o dia para avançar" && h2.dec >= 2 && /Responda à decisão do dia/.test(h2.msg) && !h2.sheet && h2.sub === d0 && !ultimo2.decisao.resposta && rel0 === JSON.stringify((await serverCareer(v2)).relogioDia || null),
    JSON.stringify({ h2, rel0, ultimo: ultimo2.data }));

  // 3) Responde; a 1ª vez o botão pede a forma; "Agora não" mantém o dia; "Um dia" grava e avança.
  const rotulo = (await v2.locator(".nh-dec .nh-opt").first().textContent()).trim();
  // 7a) Toque duplo na opção (AUDITORIA-TELAS-006: um toque decide).
  await v2.locator(".nh-dec .nh-opt").first().dblclick();
  await v2.waitForSelector(".nh-done", { timeout: 20000 });
  const feito = (await v2.textContent(".nh-done-row")).trim();
  await v2.click("button.nh-done-row");
  const efeito = (await v2.textContent(".nh-done-e")) || "";
  await v2.click("button.nh-done-row");
  const s3a = await serverCareer(v2);
  const hoje3 = s3a.diario.dias[0];
  await v2.click(".home-main .cta");
  await v2.waitForSelector("#nh-modo-t", { timeout: 10000 });
  const modos = await v2.evaluate(() => [...document.querySelectorAll(".nh-sheet .dy-opt .row-title")].map((t) => t.textContent));
  await at360("forma");
  await v2.click(".nh-sheet .text-btn");
  await v2.waitForTimeout(300);
  const fechou = { sheet: await v2.locator("#nh-modo-t").count(), sub: await sub(), conta: await prefDaConta() };
  await v2.click(".home-main .cta");
  await v2.waitForSelector("#nh-modo-t", { timeout: 10000 });
  await v2.locator(".nh-sheet .dy-opt", { hasText: "Um dia" }).click();
  await v2.waitForFunction((a) => document.querySelector(".home-sub")?.textContent !== a, d0, { timeout: 40000 });
  await parou();
  const conta3 = await prefDaConta();
  const h3 = { sub: await sub(), mode: await v2.textContent(".nh-mode").catch(() => "") };
  check("3) Decisão: um toque decide e o efeito fica no detalhe, a linha resolvida com a opção (uma resposta só no toque duplo); 1º Avançar pede a forma, 'Agora não' mantém o dia; 'Um dia' grava na conta e avança:",
    efeito.length > 0 && feito === rotulo && hoje3.decisao.resposta && hoje3.decisao.resposta.por === "tecnico"
      && modos.join("|") === "Um dia|Próxima decisão|Próxima partida|Até uma data" && fechou.sheet === 0 && fechou.sub === d0 && fechou.conta === null
      && conta3 === "dia" && h3.sub !== d0 && /Forma de avançar: Um dia/.test(h3.mode),
    JSON.stringify({ rotulo, efeito, feito, resposta: hoje3.decisao.resposta, modos, fechou, conta3, h3 }));

  // 4) 10 avanços sem perguntar de novo, sem buraco de datas.
  const datas = [];
  let perguntou = 0;
  for (let k = 0; k < 10; k++) {
    await responder();
    const antes = await sub();
    await v2.click(".home-main .cta");
    await v2.waitForTimeout(200);
    if (await v2.locator("#nh-modo-t").count()) { perguntou++; break; }
    await v2.waitForFunction((a) => document.querySelector(".home-sub")?.textContent !== a, antes, { timeout: 40000 });
    await parou();
    datas.push((await sub()).split(" · ")[0]);
  }
  const s4 = await serverCareer(v2);
  // O diário guarda o dia mais novo primeiro.
  const ordem = [...s4.diario.dias].sort((a, b) => (a.data < b.data ? -1 : 1));
  const dias4 = ordem.map((e) => e.data);
  const seguidas = dias4.every((d, i) => i === 0 || (new Date(d + "T12:00:00Z") - new Date(dias4[i - 1] + "T12:00:00Z")) === 86400000);
  const umPorDia = new Set(dias4).size === dias4.length;
  // DIARIO-RITMO-004: dia livre (sem decisão) fecha sozinho e é pulado.
  const todosRespondidos = ordem.slice(0, -1).every((e) => e.livre || (e.decisao.resposta && e.decisao.resposta.por === "tecnico"));
  const livres4 = ordem.filter((e) => e.livre && !e.jogo).length;
  check("4) 10 avanços seguidos sem perguntar a forma; uma entrada por data, sem buraco; decisões respondidas pelo técnico e dias livres pulados:",
    perguntou === 0 && datas.length === 10 && new Set(datas).size === 10 && seguidas && umPorDia && dias4.length >= 12 && todosRespondidos && livres4 >= 2,
    JSON.stringify({ perguntou, datas, dias: dias4.length, seguidas, umPorDia, todosRespondidos, livres4, diario: s4.diario.dias.map((e) => [e.data, e.decisao.tema, e.decisao.resposta && e.decisao.resposta.por, e.decisao.outra ? "outra" : ""]) }));

  // 5) Recarregar e outro aparelho não perguntam de novo.
  await v2.reload({ waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".home .dy-strip", { timeout: 30000 });
  await responder();
  const r5 = await sub();
  await v2.click(".home-main .cta");
  await v2.waitForTimeout(200);
  const pediuReload = await v2.locator("#nh-modo-t").count();
  await v2.waitForFunction((a) => document.querySelector(".home-sub")?.textContent !== a, r5, { timeout: 40000 }).catch(() => {});
  await parou();
  const outro = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: await ctx.storageState() });
  const p2 = await outro.newPage();
  await p2.addInitScript(() => { try { localStorage.clear(); } catch { /* */ } });
  await p2.goto(base + "/", { waitUntil: "domcontentloaded" });
  await p2.waitForSelector(".home .dy-strip", { timeout: 30000 });
  const local2 = await p2.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("brdata:forma-avancar")).length);
  const label2 = await p2.evaluate(() => (document.querySelector(".home-main .cta")?.textContent || "").trim());
  const mode2 = await p2.textContent(".nh-mode").catch(() => "");
  await outro.close();
  check("5) Recarregar não pergunta; outro aparelho (sem cópia local) usa a forma da conta, sem perguntar:",
    pediuReload === 0 && /Um dia/.test(mode2) && /^(Avançar um dia|Decida o dia para avançar)$/.test(label2),
    JSON.stringify({ pediuReload, local2, label2, mode2 }));

  // 6) Início a partir de outra aba (Jogos e Mais).
  const vindoDe = {};
  for (const aba of ["Jogos", "Mais"]) {
    await v2.locator(".tab", { hasText: aba }).click();
    await v2.waitForURL(new RegExp(`/${aba.toLowerCase()}$`));
    await v2.locator(".tab", { hasText: "Início" }).click();
    await v2.waitForSelector(".home .dy-strip", { timeout: 15000 });
    vindoDe[aba] = [await v2.textContent(".home-title"), new URL(v2.url()).pathname];
  }
  check("6) Início a partir das abas Jogos e Mais mostra as Notícias:", Object.values(vindoDe).every(([t, p]) => t === "Notícias" && p === "/"), JSON.stringify(vindoDe));

  // 7b) Toque duplo no Avançar: um dia só.
  await responder();
  const rel7 = (await serverCareer(v2)).relogioDia;
  await v2.locator(".home-main .cta").dblclick();
  await v2.waitForTimeout(300); await parou();
  await v2.waitForTimeout(500);
  const rel7b = (await serverCareer(v2)).relogioDia;
  const passo7 = (rel7b.wi - rel7.wi) * 7 + (rel7b.dia - rel7.dia);
  // Um avanço só: os dias do meio são livres (pulados), o de chegada não.
  const s7 = await serverCareer(v2);
  const meio7 = s7.diario.dias.slice(1, passo7);
  check("7) Toque duplo no 'Avançar' faz um avanço só (os dias do meio, se houver, são livres):", passo7 >= 1 && meio7.every((e) => e.livre) && !(s7.diario.dias[0].livre && !s7.diario.dias[0].jogo && rel7b.dia < 6), JSON.stringify({ rel7, rel7b, meio: meio7.map((e) => [e.data, e.livre]) }));

  // 8) Preferências → "Até uma data": grava na conta; data no botão, no save; pausas; chegada.
  await v2.click('.tab[href="/mais"]');
  await v2.locator('a[href="/mais/preferencias"]').click();
  await v2.waitForSelector(".nh-prefs h1", { timeout: 15000 });
  const prefs = await v2.evaluate(() => ({ h1: document.querySelector("h1").textContent, on: document.querySelector('.nh-prefs [role="radio"][aria-checked="true"] .row-title')?.textContent,
    sw: document.querySelector('.nh-prefs [role="switch"]')?.getAttribute("aria-checked") }));
  await at360("preferencias");
  await v2.locator('.nh-prefs [role="radio"]', { hasText: "Até uma data" }).click();
  await v2.waitForSelector('.nh-prefs .dy-pause[role="status"]', { timeout: 10000 });
  const conta8 = await prefDaConta();
  await home();
  await responder();
  await v2.click(".home-main .cta");
  await v2.waitForSelector("#nh-data-t", { timeout: 10000 });
  const min = await v2.getAttribute("#nh-data-t ~ .dy-date input, .sheet .dy-date input", "min");
  const alvo = ((d) => { const x = new Date(d + "T12:00:00Z"); x.setUTCDate(x.getUTCDate() + 3); return x.toISOString().slice(0, 10); })(min);
  await v2.fill(".sheet .dy-date input", alvo);
  await v2.click(".sheet .cta");
  await v2.waitForTimeout(300); await parou();
  const s8a = await serverCareer(v2);
  const pausas = [];
  let recarregou = false, pediuData = 0, label8 = "";
  for (let k = 0; k < 8; k++) {
    pausas.push((await sub()).split(" · ")[0]);
    if (!recarregou) { recarregou = true; await v2.reload({ waitUntil: "domcontentloaded" }); await v2.waitForSelector(".home .dy-strip", { timeout: 30000 }); }
    await responder();
    label8 = await ctaText();
    if (label8 === "Definir nova data") break;
    const antes = await sub();
    await v2.click(".home-main .cta");
    await v2.waitForTimeout(200);
    if (await v2.locator("#nh-data-t").count()) { pediuData++; break; }
    await v2.waitForFunction((a) => document.querySelector(".home-sub")?.textContent !== a, antes, { timeout: 40000 }).catch(() => {});
    await parou();
  }
  const s8 = await serverCareer(v2);
  const rel8 = s8.relogioDia;
  check("8) 'Até uma data' grava na conta; a data vai ao save, sobrevive às pausas e ao recarregar; na chegada, 'Definir nova data':",
    prefs.h1 === "Preferências" && prefs.on === "Um dia" && prefs.sw === "false" && conta8 === "data"
      && s8a.avanco && s8a.avanco.destino === alvo && pausas.length >= 1 && pediuData === 0 && label8 === "Definir nova data"
      && s8.diario.dias[0].data === alvo && rel8 && rel8.per === 0,
    JSON.stringify({ prefs, conta8, alvo, destino: s8a.avanco, pausas, pediuData, label8, ultimo: s8.diario.dias[0].data, rel8 }));

  // 9) Sem rede para a preferência: vale no aparelho e sobe quando a conexão volta.
  await v2.route("**/api/account/preferences", (r) => r.abort());
  await v2.goto(base + "/mais/preferencias", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".nh-prefs h1", { timeout: 15000 });
  await v2.locator('.nh-prefs [role="radio"]', { hasText: "Próxima decisão" }).click();
  await v2.waitForTimeout(500);
  const offConta = await prefDaConta();
  const offLocal = await v2.evaluate(() => Object.entries(localStorage).filter(([k]) => k.startsWith("brdata:forma-avancar")).map(([k, v]) => [k.split(":")[1], v]));
  await home();
  const offMode = await v2.textContent(".nh-mode").catch(() => "");
  await v2.unroute("**/api/account/preferences");
  await v2.evaluate(() => window.dispatchEvent(new Event("online")));
  let onConta = null;
  for (let k = 0; k < 30 && onConta !== "decisao"; k++) { await v2.waitForTimeout(300); onConta = await prefDaConta(); }
  const onLocal = await v2.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("brdata:forma-avancar-pendente")).length);
  check("9) Sem rede: a troca vale no aparelho (pendente) e a conta fica como estava; com a conexão de volta, sobe sozinha:",
    offConta === "data" && offLocal.some(([k, v]) => k === "forma-avancar" && v === "decisao") && offLocal.some(([k]) => k === "forma-avancar-pendente") && /Próxima decisão/.test(offMode)
      && onConta === "decisao" && onLocal === 0,
    JSON.stringify({ offConta, offLocal, offMode, onConta, onLocal }));

  // 10) Delegação de rotinas.
  await v2.goto(base + "/mais/preferencias", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".nh-prefs h1", { timeout: 15000 });
  await v2.locator('.nh-prefs [role="radio"]', { hasText: "Um dia" }).click();
  await v2.click('.nh-prefs [role="switch"]');
  await v2.waitForSelector('.nh-prefs [role="switch"][aria-checked="true"]', { timeout: 15000 });
  await home();
  // DIARIO-RITMO-004: vai até um dia com decisão de rotina pendente (os
  // livres são pulados; se cair no dia de jogo, joga e volta ao Início).
  await responder();
  const andou = (a) => v2.waitForFunction((x) => location.pathname !== "/" || document.querySelector(".home-sub")?.textContent !== x, a, { timeout: 40000 });
  const noJogo = async () => /pre-jogo/.test(v2.url()) || /Preparar partida/.test(await ctaText());
  for (let k = 0; k < 6; k++) {
    if (await noJogo()) { await playV2MatchToEnd(v2); await continueToHome(v2); await inicioPronto(v2); await v2.waitForTimeout(400); }
    const e = (await serverCareer(v2)).diario.dias[0];
    if (e && !e.livre && !e.decisao.resposta && !e.decisao.outra && e.decisao.delegavel) break;
    if (e && !e.livre && !e.decisao.resposta && !e.decisao.outra) await responder();
    const a = await sub();
    await v2.click(".home-main .cta");
    await andou(a);
    if (!(await noJogo())) await parou();
  }
  const d10 = await sub();
  const dia10 = (await serverCareer(v2)).diario.dias[0].data;
  const c10 = await ctaText();
  // Semana de jogo com delegação: "Preparar partida" (a comissão leva o
  // relógio até o jogo, decidindo as rotinas no caminho).
  if (/Preparar partida/.test(c10)) { await playV2MatchToEnd(v2); await continueToHome(v2); await inicioPronto(v2); }
  else { await v2.click(".home-main .cta"); await andou(d10); if (!/pre-jogo/.test(v2.url())) await parou(); }
  let s10 = await serverCareer(v2);
  // A rotina decidida pela comissão: a de dia10 ou outra do caminho até o
  // jogo (com delegação, a comissão decide as rotinas ao levar o relógio).
  const daComissao = (sv) => sv.diario.dias.find((e) => e.data >= dia10 && e.decisao.resposta && e.decisao.resposta.por === "comissao");
  for (let k = 0; k < 20 && !daComissao(s10); k++) { await v2.waitForTimeout(300); s10 = await serverCareer(v2); }
  const ontem = daComissao(s10) || s10.diario.dias.find((e) => e.data === dia10);
  await v2.goto(base + "/?filtro=decisoes", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".nh--hist .nh-filter", { timeout: 30000 }); await v2.waitForTimeout(400);
  const hist = await v2.evaluate(() => [...document.querySelectorAll(".nw-meta")].map((m) => m.textContent));
  check("10) Delegação ligada: o botão avança sem a resposta do técnico; a comissão decide a rotina e o histórico mostra 'Decidido pela comissão':",
    s10.diario.delegar === true && /^(Avançar um dia|Preparar partida)$/.test(c10) && ontem && ontem.decisao.resposta && ontem.decisao.resposta.por === "comissao" && hist.some((m) => /Decidido pela comissão/.test(m)),
    JSON.stringify({ c10, resposta: ontem && ontem.decisao.resposta, hist: hist.slice(0, 4) }));

  check("11) 360 px sem rolagem horizontal e alvos ≥ 44 px (Início, forma de avançar, Preferências); sem erro na página:",
    Object.values(sizes).every((s) => s.overflow <= 0 && s.small.length === 0) && erros.length === 0, JSON.stringify({ sizes, erros }));

  await browser.close();
})();
