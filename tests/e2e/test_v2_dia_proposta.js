// BUG-DIA-PROPOSTA (20/12/2026, relatado pelo Murilo com captura): a
// proposta por um jogador seu vira a decisão do dia; o técnico toca em
// "Responder", aceita no Mercado e volta ao Início. Antes, o dia continuava
// "Pendente" (o registro só sincronizava ao avançar o relógio) e o Início
// não deixava avançar: o jogo travava. Agora a gravação fecha a decisão do
// dia já resolvida, e abrir o Início destrava um save que ficou preso.
//
//  1) A proposta é a decisão do dia, "Pendente", com "Responder".
//  2) Responder → Aceitar: venda concluída, a proposta sai do save.
//  3) De volta ao Início: a decisão aparece "Resolvida" e o botão principal
//     não pede mais "Decida o dia".
//  4) O botão principal avança o dia.
//  5) Save que já estava preso (proposta resolvida, dia em aberto): abrir o
//     Início fecha o dia.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, carreiraV2, ensureDailyClaimed, noMotor, serverCareer, base } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const aux = await ctx.newPage();
  aux.on("dialog", (d) => d.dismiss());
  await carreiraV2(aux, `v2diaprop${Date.now()}@teste.com`, { clube: "fla", preTemporada: true, criarConta: signup, delegar: false });
  await ensureDailyClaimed(aux);

  // A proposta chega hoje e o dia de hoje nasce com ela como decisão.
  const montar = (resolvida) => noMotor(aux, async (M, resolvidaArg) => {
    const C = M.CAREER;
    (C.calendar.friendlies || []).forEach((f) => { f.played = true; f.result = { gh: 0, ga: 0 }; });
    const hoje = (await import("/js/motor/dia.js")).relogio(C).data;
    const p = C.squad.filter((x) => x.origin === "principal").sort((a, b) => (a.overall || 0) - (b.overall || 0))[0];
    const chave = `oferta:${p.id}:999`;
    C.pendingOffer = resolvidaArg ? null : { playerId: p.id, playerName: p.name, clubId: "999", clubName: "Clube Teste", fee: 152000, round: C.currentRound };
    if (C.diario) C.diario.dias = (C.diario.dias || []).filter((e) => e.data !== hoje);
    C.ocorrencias = (C.ocorrencias || []).filter((o) => o.chave !== chave);
    C.ocorrencias.unshift({ id: `dec:${chave}:${hoje}:0`, chave, nivel: "decisao", tipo: "proposta-recebida", texto: `Proposta por ${p.name}`, sub: "Clube Teste oferece R$ 152 mil", rota: "/mercado/oferta", dt: hoje, pe: 0, estado: "aberta", prazo: null });
    if (resolvidaArg) {
      // O save preso: o dia nasceu com a proposta e ela já foi respondida.
      C.diario.dias.unshift({ data: hoje, clube: String(C.clubId), noticia: { titulo: `Proposta por ${p.name}`, origem: "evento", tema: "evento" },
        decisao: { id: `dia:${hoje}`, tema: "evento", origem: "evento", chave, rota: "/mercado/oferta", adiamentos0: 0, titulo: null, pergunta: "Clube Teste oferece R$ 152 mil", opcoes: [], padrao: null, delegavel: false, prazo: `${hoje}T22`, resposta: null } });
    }
    await M.persistir();
    return { hoje, nome: p.name };
  }, resolvida);
  const m1 = await montar(false);
  await aux.close();

  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (err) => erros.push(err.message));
  const home = async () => { await v2.goto(base + "/", { waitUntil: "domcontentloaded" }); await v2.waitForSelector('.home[data-dia="pronto"] .nh-hl', { timeout: 30000 }); await v2.waitForTimeout(400); };
  const estado = () => v2.evaluate(() => ({ status: (document.querySelector(".nh-status") || {}).textContent || "", texto: (document.querySelector(".nh-hl") || {}).innerText || "",
    responder: !!document.querySelector("a.nh-act--main"), cta: ((document.querySelector(".home-main .cta") || {}).textContent || "").trim(), sub: (document.querySelector(".home-sub") || {}).textContent || "" }));

  // 1)
  await home();
  const e1 = await estado();
  check("1) A proposta é a decisão do dia, 'Pendente', com 'Responder':", e1.status === "Pendente" && /Proposta por/.test(e1.texto) && e1.responder && /^Decida/.test(e1.cta), JSON.stringify(e1));

  // 2)
  await v2.click("a.nh-act--main");
  await v2.waitForFunction(() => (document.querySelector("h1") || {}).textContent === "Oferta recebida", null, { timeout: 20000 });
  await v2.click(".cal-foot .cta");
  await v2.waitForFunction(() => /Venda concluída/.test((document.querySelector("h1") || {}).textContent || ""), null, { timeout: 20000 });
  const s2 = await serverCareer(v2);
  const dia2 = ((s2.diario && s2.diario.dias) || []).find((e) => e.data === m1.hoje);
  check("2) Responder → Aceitar: venda concluída, a proposta sai do save e o dia fica fechado no save:",
    !s2.pendingOffer && !(s2.squad || []).some((x) => x.name === m1.nome) && !!(dia2 && dia2.decisao && dia2.decisao.resposta), JSON.stringify({ po: s2.pendingOffer, resp: dia2 && dia2.decisao && dia2.decisao.resposta }));

  // 3)
  await home();
  const e3 = await estado();
  check("3) De volta ao Início: decisão 'Resolvida' e o botão principal não pede mais 'Decida o dia':", e3.status === "Resolvida" && !/^Decida/.test(e3.cta), JSON.stringify(e3));

  // 4)
  await v2.click(".home-main .cta");
  await v2.waitForTimeout(600);
  if (await v2.locator("#nh-modo-t").count()) await v2.locator(".nh-sheet .dy-opt", { hasText: "Um dia" }).click();
  await v2.waitForFunction((antes) => { const s = (document.querySelector(".home-sub") || {}).textContent || ""; return s && s !== antes; }, e3.sub, { timeout: 40000 }).catch(() => {});
  const e4 = await estado();
  check("4) O botão principal avança o dia:", e4.sub !== e3.sub, JSON.stringify({ antes: e3.sub, depois: e4.sub }));

  // 5)
  const aux2 = await ctx.newPage();
  const m5 = await (async () => {
    return noMotor(aux2, async (M) => {
      const C = M.CAREER; const hoje = (await import("/js/motor/dia.js")).relogio(C).data;
      const p = C.squad.filter((x) => x.origin === "principal").sort((a, b) => (a.overall || 0) - (b.overall || 0))[0];
      const chave = `oferta:${p.id}:998`;
      C.pendingOffer = null;
      C.diario.dias = (C.diario.dias || []).filter((e) => e.data !== hoje);
      C.ocorrencias = [{ id: `dec:${chave}:${hoje}:0`, chave, nivel: "decisao", tipo: "proposta-recebida", texto: `Proposta por ${p.name}`, sub: "x", rota: "/mercado/oferta", dt: hoje, pe: 0, estado: "aberta", prazo: null }, ...(C.ocorrencias || [])];
      C.diario.dias.unshift({ data: hoje, clube: String(C.clubId), noticia: { titulo: `Proposta por ${p.name}`, origem: "evento", tema: "evento" },
        decisao: { id: `dia:${hoje}`, tema: "evento", origem: "evento", chave, rota: "/mercado/oferta", adiamentos0: 0, titulo: null, pergunta: "x", opcoes: [], padrao: null, delegavel: false, prazo: `${hoje}T22`, resposta: null } });
      await M.persistir();
      return { hoje };
    });
  })();
  await aux2.close();
  await home();
  const e5 = await estado();
  const s5 = await serverCareer(v2);
  const dia5 = ((s5.diario && s5.diario.dias) || []).find((e) => e.data === m5.hoje);
  check("5) Save que já estava preso: abrir o Início fecha o dia (e grava):", e5.status === "Resolvida" && !/^Decida/.test(e5.cta) && !!(dia5 && dia5.decisao.resposta), JSON.stringify({ e5, resp: dia5 && dia5.decisao.resposta }));

  check("Sem erros de página:", erros.length === 0, JSON.stringify(erros));
  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
