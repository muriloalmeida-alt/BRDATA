// DIARIO-TREINO-005 (20/12/2026, decisão do Murilo "Segunda, dentro da
// cota"): o treino da semana é a decisão do dia uma vez por semana, na
// segunda; se uma decisão real ocupar a segunda, vai ao próximo dia de
// decisão da semana. Conta na cota e é delegável (a comissão aplica a
// sugestão). "Ajustar no Treino" abre a tela; aplicar lá responde o dia.
//
//  1) Segunda: "Treino da semana", "Pendente", com "Aplicar <sugestão>",
//     "Manter <plano atual>" (plano atual diferente) e "Ajustar no Treino".
//  2) Um toque em "Aplicar": resolvida; o save tem o treino desta semana
//     aplicado com o esquema sugerido.
//  3) A semana inteira (rotinas com a comissão): uma única decisão de treino.
//  4) Proposta na segunda: a segunda é a proposta; o treino vem no próximo
//     dia de decisão da semana.
//  5) "Ajustar no Treino" abre o Treino; aplicar lá fecha o dia no Início
//     ("Aplicado no Treino").
//  6) Delegada: avançar aplica a sugestão pela comissão.
//  7) 360 px sem rolagem horizontal; sem erros de página.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, carreiraV2, ensureDailyClaimed, noMotor, serverCareer, base } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const aux = await ctx.newPage();
  aux.on("dialog", (d) => d.dismiss());
  await carreiraV2(aux, `v2treinosem${Date.now()}@teste.com`, { clube: "fla", preTemporada: true, criarConta: signup, delegar: false });
  await ensureDailyClaimed(aux);

  // Segunda de manhã numa semana sem jogo nem amistoso; o plano atual é a
  // Integração Sub-20 (a sugestão da comissão é outra).
  const montar = async ({ proposta = false, delegar = false } = {}) => {
    await aux.goto(base + "/", { waitUntil: "domcontentloaded" });
    return noMotor(aux, async (M, { proposta, delegar }) => {
      const C = M.CAREER;
      const cal = C.calendar;
      const wi = cal.weeks.findIndex((w, i) => i > 0 && !w.r && w.p !== "ferias" && !(cal.friendlies || []).some((f) => f.wi === i));
      cal.idx = wi;
      cal.weeks.forEach((w) => { w.j = 0; });
      delete C.relogioDia; delete C.prazos;
      C.diario = { desde: null, temas: {}, dias: [], delegar };
      C.trainingAppliedForRound = null; C.treinoDelegado = false;
      C.trainingSchemeId = "base_sub20"; C.trainingPlan = M.treino.defaultTrainingPlan("base_sub20");
      C.squad.forEach((p) => { p.condition = 95; });
      const hoje = (await import("/js/motor/dia.js")).relogio(C).data;
      C.ocorrencias = (C.ocorrencias || []).filter((o) => o.nivel !== "decisao");
      C.pendingOffer = null;
      if (proposta) {
        const p = C.squad.filter((x) => x.origin === "principal").sort((a, b) => (a.overall || 0) - (b.overall || 0))[0];
        const chave = `oferta:${p.id}:999`;
        C.pendingOffer = { playerId: p.id, playerName: p.name, clubId: "999", clubName: "Clube Teste", fee: 152000, round: C.currentRound };
        C.ocorrencias.unshift({ id: `dec:${chave}:${hoje}:0`, chave, nivel: "decisao", tipo: "proposta-recebida", texto: `Proposta por ${p.name}`, sub: "Clube Teste oferece R$ 152 mil", rota: "/mercado/oferta", dt: hoje, pe: 0, estado: "aberta", prazo: null });
      }
      await M.persistir();
      return { hoje, chave: M.semana.calendarTurnKey(), semana: `${cal.year || C.seasonYear}:${wi}` };
    }, { proposta, delegar });
  };

  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (err) => erros.push(err.message));
  const home = async () => { await v2.goto(base + "/", { waitUntil: "domcontentloaded" }); await v2.waitForSelector('.home[data-dia="pronto"] .nh-hl', { timeout: 30000 }); await v2.waitForTimeout(400); };
  const estado = () => v2.evaluate(() => {
    const hl = document.querySelector(".nh-hl") || {};
    return { status: (document.querySelector(".nh-status") || {}).textContent || "", q: (document.querySelector(".nh-q") || {}).textContent || "",
      texto: hl.innerText || "", opts: [...document.querySelectorAll(".nh-hl .nh-opt")].map((o) => o.textContent),
      adj: (document.querySelector(".nh-hl .nh-adj") || {}).textContent || "", adjHref: (document.querySelector(".nh-hl .nh-adj") || { getAttribute: () => "" }).getAttribute("href"),
      done: (document.querySelector(".nh-done-l") || {}).textContent || "", cta: ((document.querySelector(".home-main .cta") || {}).textContent || "").trim(),
      sub: (document.querySelector(".home-sub") || {}).textContent || "", overflow: document.documentElement.scrollWidth - innerWidth };
  });
  const diasDaSemana = (s, sem) => ((s.diario && s.diario.dias) || []).filter((e) => e.semana === sem);

  // 1)
  const m1 = await montar();
  await home();
  const e1 = await estado();
  check("1) Segunda: 'Treino da semana', 'Pendente', 'Aplicar <sugestão>', 'Manter Integração Sub-20' e 'Ajustar no Treino':",
    /^Segunda,/.test(e1.sub) && e1.status === "Pendente" && /Treino da semana/.test(e1.texto) && /comissão sugere/.test(e1.texto)
      && e1.opts.length === 2 && /^Aplicar /.test(e1.opts[0]) && e1.opts[1] === "Manter Integração Sub-20" && e1.adj === "Ajustar no Treino" && /\/treino$/.test(e1.adjHref || "") && /^Decida/.test(e1.cta),
    JSON.stringify(e1));
  await v2.setViewportSize({ width: 360, height: 780 });
  const larg = (await estado()).overflow;
  await v2.setViewportSize({ width: 390, height: 844 });

  // 2)
  const sugerido = e1.opts[0].replace(/^Aplicar /, "");
  await v2.locator(".nh-hl .nh-opt").first().click();
  await v2.waitForSelector(".nh-done", { timeout: 20000 });
  const e2 = await estado();
  const s2 = await serverCareer(v2);
  const d2 = diasDaSemana(s2, m1.semana).find((e) => e.data === m1.hoje);
  check("2) 'Aplicar': resolvida; o save tem o treino desta semana aplicado com o esquema sugerido:",
    e2.status === "Resolvida" && e2.done === e1.opts[0] && String(s2.trainingAppliedForRound) === m1.chave && s2.trainingSchemeId !== "base_sub20"
      && d2 && d2.decisao.resposta && d2.decisao.resposta.opcao === "sugestao" && d2.decisao.resposta.por === "tecnico" && /Treino da semana aplicado/.test(d2.decisao.resposta.efeito),
    JSON.stringify({ e2: { status: e2.status, done: e2.done }, tar: s2.trainingAppliedForRound, esquema: s2.trainingSchemeId, sugerido, resp: d2 && d2.decisao.resposta }));

  // 3) O resto da semana com as rotinas delegadas (o relógio anda até domingo).
  const r3 = await noMotor(aux, async (M) => {
    const C = M.CAREER; C.diario.delegar = true; await M.persistir();
    const dia = await import("/js/motor/dia.js");
    for (let k = 0; k < 8 && dia.relogio(C).dia < 6; k++) { const r = await M.ponte.avancarAte("dia"); if (!r || !r.ok) return { erro: r }; }
    return { dia: dia.relogio(C).dia };
  });
  const s3 = await serverCareer(v2);
  const sem3 = diasDaSemana(s3, m1.semana);
  check("3) A semana inteira: uma única decisão de treino (a da segunda); o treino não foi reaplicado:",
    r3.dia === 6 && sem3.filter((e) => e.decisao && e.decisao.tema === "treino").length === 1 && sem3.some((e) => e.data === m1.hoje && e.decisao.tema === "treino") && String(s3.trainingAppliedForRound) === m1.chave,
    JSON.stringify({ r3, dias: sem3.map((e) => [e.data, e.livre ? "livre" : e.decisao && e.decisao.tema]) }));

  // 4)
  const m4 = await montar({ proposta: true });
  await home();
  const e4a = await estado();
  // A proposta respondida (recusada pelo motor) e o relógio até o próximo dia de decisão.
  const r4 = await noMotor(aux, async (M) => {
    const C = M.CAREER; C.pendingOffer = null; await M.persistir();
    await M.ponte.garantirDia();
    const r = await M.ponte.avancarAte("dia");
    return { ok: r && r.ok, pausa: r && r.pausa && r.pausa.titulo, dia: (await import("/js/motor/dia.js")).relogio(C).dia };
  });
  await home();
  const e4b = await estado();
  const s4 = await serverCareer(v2);
  const sem4 = diasDaSemana(s4, m4.semana);
  check("4) Proposta na segunda: a segunda é a proposta; o treino vem no próximo dia de decisão da semana:",
    /Proposta por/.test(e4a.texto) && e4a.status === "Pendente" && r4.ok && r4.dia > 0 && r4.pausa === "Treino da semana"
      && e4b.status === "Pendente" && /Treino da semana/.test(e4b.texto) && sem4.filter((e) => e.decisao && e.decisao.tema === "treino").length === 1 && !s4.trainingAppliedForRound,
    JSON.stringify({ e4a: { status: e4a.status, q: e4a.q }, r4, e4b: { status: e4b.status, q: e4b.q, sub: e4b.sub }, dias: sem4.map((e) => [e.data, e.livre ? "livre" : e.decisao && e.decisao.tema]) }));

  // 5)
  await v2.click(".nh-hl .nh-adj");
  await v2.waitForFunction(() => /\/treino$/.test(location.pathname), null, { timeout: 20000 });
  await v2.waitForSelector(".cta", { timeout: 20000 });
  await v2.locator(".cta", { hasText: "Aplicar treino da semana" }).click();
  await v2.waitForFunction(() => /Treino da semana já aplicado/.test(document.body.textContent), null, { timeout: 20000 });
  await home();
  const e5 = await estado();
  const s5 = await serverCareer(v2);
  const d5 = sem4.length ? diasDaSemana(s5, m4.semana).find((e) => e.decisao && e.decisao.tema === "treino") : null;
  check("5) 'Ajustar no Treino' abre o Treino; aplicar lá fecha o dia ('Aplicado no Treino') e grava:",
    e5.status === "Resolvida" && e5.done === "Aplicado no Treino" && String(s5.trainingAppliedForRound) === m4.chave && s5.trainingSchemeId === "base_sub20"
      && d5 && d5.decisao.resposta && d5.decisao.resposta.opcao === "treino" && !/^Decida/.test(e5.cta),
    JSON.stringify({ e5: { status: e5.status, done: e5.done, cta: e5.cta }, tar: s5.trainingAppliedForRound, resp: d5 && d5.decisao.resposta }));

  // 6)
  const m6 = await montar({ delegar: true });
  await home();
  const e6 = await estado();
  const r6 = await noMotor(aux, async (M) => { const r = await M.ponte.avancarAte("dia"); return { ok: r && r.ok }; });
  const s6 = await serverCareer(v2);
  const d6 = diasDaSemana(s6, m6.semana).find((e) => e.data === m6.hoje);
  check("6) Delegada: o cartão mostra 'Com a comissão'; avançar aplica a sugestão pela comissão:",
    /Com a comissão/.test(e6.texto) && r6.ok && d6 && d6.decisao.tema === "treino" && d6.decisao.resposta && d6.decisao.resposta.por === "comissao" && d6.decisao.resposta.opcao === "sugestao"
      && String(s6.trainingAppliedForRound) === m6.chave,
    JSON.stringify({ e6: { status: e6.status, texto: e6.texto.slice(0, 120) }, r6, resp: d6 && d6.decisao.resposta, tar: s6.trainingAppliedForRound }));

  check("7) 360 px sem rolagem horizontal; sem erros de página:", larg <= 0 && erros.length === 0, JSON.stringify({ larg, erros }));
  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
