// DIARIO-PESSOAS-001 (18/12/2026) — rotinas de pessoas no diário, pela UI da v2:
//  1) Atleta com 4 jogos no banco: a decisão do dia no Início é a conversa
//     (pergunta com o nome e a moral; opções apoiar, prometer, deixar).
//  2) "Conversar e apoiar" (um toque decide): a moral sobe no save, a
//     conversa da rodada fica gasta e a decisão vira "Resolvida" com a opção.
//  3) Renovação: com contrato vencendo, a decisão oferece 2/3 anos pelo
//     salário sugerido; confirmar grava o contrato novo no save.
//  4) 360 px sem rolagem lateral com as opções da conversa.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, carreiraV2, ensureDailyClaimed, noMotor, base, inicioPronto, serverCareer } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.dismiss());
  const erros = []; p.on("pageerror", (e) => erros.push(e.message));
  await carreiraV2(p, `v2pessoas${Date.now()}@teste.com`, { clube: "fla", criarConta: signup, delegar: false });
  await ensureDailyClaimed(p);
  const home = async () => { await p.goto(base + "/", { waitUntil: "domcontentloaded" }); await inicioPronto(p); await p.waitForSelector(".nh-hl"); await p.waitForTimeout(300); };

  // Refaz a decisão de hoje com o tema pedido como o mais antigo.
  const forcar = (tema, preparo) => noMotor(p, async (M, { tema, preparo }) => {
    const C = M.CAREER;
    const hoje = M.jogo.contextoDoDia(C).data;
    const { TEMAS_DE_ROTINA } = await import("/js/motor/diario.js");
    C.diario = C.diario || { desde: hoje, temas: {}, dias: [] };
    C.diario.dias = C.diario.dias.filter((e) => e.data !== hoje);
    C.diario.temas = Object.fromEntries(TEMAS_DE_ROTINA.filter((t) => t !== tema).map((t) => [t, "2000-01-01"]));
    // DIARIO-TREINO-005: o treino da semana já aplicado (senão a decisão de
    // segunda é o treino).
    C.trainingAppliedForRound = M.semana.calendarTurnKey();
    const principal = C.squad.filter((x) => x.origin === "principal");
    let alvo = null;
    if (preparo === "conversa") {
      for (const x of C.squad) { x.benchStreak = 0; if ((x.morale == null ? 70 : x.morale) <= 30) x.morale = 60; }
      alvo = principal[6]; alvo.benchStreak = 4; alvo.morale = 45; delete alvo.lastTalkRound; delete alvo.promessaMinutos;
    } else {
      for (const x of C.squad) if (x.contractUntil === C.seasonYear) x.contractUntil = C.seasonYear + 2;
      alvo = principal.slice().sort((a, b) => b.overall - a.overall)[0]; alvo.contractUntil = C.seasonYear; alvo.morale = 70;
    }
    await M.persistir();
    return { id: String(alvo.id), nome: alvo.name, moral: alvo.morale, salario: alvo.wage, ate: C.seasonYear };
  }, { tema, preparo });

  // 1) Conversa.
  const a = await forcar("conversa", "conversa");
  await home();
  await p.waitForSelector(".nh-hl .nh-opt");
  const d1 = await p.evaluate(() => {
    const sec = document.querySelector(".nh-hl");
    return { q: [...sec.querySelectorAll(".nh-q, .nh-ctx")].map((x) => x.textContent).join(" "), opts: [...sec.querySelectorAll(".nh-opt")].map((o) => o.textContent.trim()), status: sec.querySelector(".nh-status")?.textContent };
  });
  const primeiro = a.nome.split(" ").slice(-1)[0];
  check("1) Atleta com 4 jogos no banco: a decisão do dia é a conversa (nome, moral, apoiar / prometer / liberar / deixar):",
    d1.status === "Pendente" && d1.q.includes(primeiro) && d1.q.includes("4 jogos no banco") && d1.q.includes("moral 45")
      && JSON.stringify(d1.opts) === JSON.stringify(["Conversar e apoiar", "Prometer minutos", "Liberar para procurar outro clube", "Deixar para depois"]), JSON.stringify({ a, d1 }));

  // 4) 360 px.
  await p.setViewportSize({ width: 360, height: 800 }); await p.waitForTimeout(150);
  const w360 = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(100);

  // 2) Confirmar "Conversar e apoiar".
  await p.locator(".nh-opt", { hasText: "Conversar e apoiar" }).click();
  await p.waitForSelector(".nh-done");
  await p.click("button.nh-done-row");
  const efeito = ((await p.textContent(".nh-done-e")) || "").trim();
  const feito = (await p.textContent(".nh-hl")).trim();
  const s2 = await serverCareer(p);
  const at = s2.squad.find((x) => String(x.id) === a.id);
  const resp = s2.diario.dias.find((e) => e.decisao.tema === "conversa").decisao.resposta;
  check("2) Um toque em 'Conversar e apoiar': moral sobe no save (+12) e o detalhe mostra a moral nova, conversa da rodada gasta, resposta do técnico:",
    new RegExp(`Moral: ${a.moral + 12}\\.`).test(efeito) && at.morale === a.moral + 12 && at.lastTalkRound === s2.currentRound && resp && resp.por === "tecnico" && resp.opcao === "apoiar" && /Resolvida/.test(feito) && feito.includes("Conversar e apoiar") && !/Decidido por/.test(feito),
    JSON.stringify({ efeito, feito, moral: at.morale, antes: a.moral, last: at.lastTalkRound, resp }));

  // 3) Renovação.
  const r = await forcar("renovacao", "renovacao");
  await home();
  await p.waitForSelector(".nh-hl .nh-opt");
  const d3 = await p.evaluate(() => [...document.querySelectorAll(".nh-hl .nh-opt")].map((o) => o.textContent.trim()));
  const op = d3.find((t) => /^Renovar por \d anos$/.test(t));
  if (op) {
    await p.locator(".nh-opt", { hasText: op }).click();
    await p.waitForSelector(".nh-done");
  }
  const s3 = await serverCareer(p);
  const ren = s3.squad.find((x) => String(x.id) === r.id);
  const anos = op ? Number(op.match(/\d/)[0]) : 0;
  check("3) Renovação: opções de 2/3 anos e deixar; confirmar grava o contrato até temporada + anos, sem salário menor:",
    !!op && d3.includes("Deixar para depois") && ren.contractUntil === r.ate + anos && ren.wage >= r.salario,
    JSON.stringify({ d3, ate: ren.contractUntil, esperado: r.ate + anos, w: ren.wage, w0: r.salario }));

  check("4) 360 px sem rolagem lateral com a conversa; sem erro de página:", w360 <= 0 && !erros.length, JSON.stringify({ w360, erros }));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
