// CAMPO-001, etapa 3 — o campinho na partida ao vivo da v2, pela UI real:
// 22 peças com as camisas da escalação dos dois times (QA-01); as peças se
// movem com o bloco correndo e congelam na pausa, sem voltar ao retomar;
// substituição troca só a peça da vaga (QA-03) e a troca de formação muda o
// desenho com as mesmas camisas (QA-02); sem rolagem lateral em 390 e 320 px;
// "Pular para o fim" chega ao resultado oficial.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, motorNaPagina, retomarParadasAutomaticas, base } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await retomarParadasAutomaticas(ctx);
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  page.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await newCareer(page, `v2campo${Date.now()}@teste.com`);
  await page.goto("about:blank");

  const v2 = await ctx.newPage();
  v2.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await v2.goto(base + "/partida?iniciar=1", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".lp-field", { timeout: 40000 });
  await motorNaPagina(v2);

  const estado = () => v2.evaluate(() => {
    const s = __motor.ponte.estado();
    const pecas = [...document.querySelectorAll(".lp-piece")].map((el) => ({ key: el.dataset.key, n: el.textContent, t: el.style.transform }));
    return { s: { formacao: s.escalacao.formacao, mine: s.escalacao.titulares.map((p) => p && !p.expulso ? `mine:${p.id}=${p.camisa}` : null).filter(Boolean), opp: s.adversario.titulares.map((p) => p ? `opp:${p.id}=${p.camisa}` : null).filter(Boolean), fase: s.fase }, pecas };
  });

  // 1) 22 peças: as do seu time e as do adversário, cada uma com a camisa do atleta.
  const e1 = await estado();
  const naTela = new Set(e1.pecas.map((p) => `${p.key}=${p.n}`));
  const esperado = [...e1.s.mine, ...e1.s.opp];
  check("1) O campo mostra as peças dos dois times, uma por atleta em campo, com a camisa de cada um:",
    e1.pecas.length === esperado.length && esperado.length >= 20 && esperado.every((k) => naTela.has(k)) && new Set(e1.pecas.map((p) => p.key)).size === e1.pecas.length,
    JSON.stringify({ n: e1.pecas.length, faltam: esperado.filter((k) => !naTela.has(k)) }));

  // 2) Com o bloco correndo, as peças andam.
  await v2.waitForFunction(() => __motor.ponte.estado().bloco && __motor.ponte.estado().bloco.desde != null, null, { timeout: 20000 });
  const a = await estado();
  await v2.waitForTimeout(700);
  const b = await estado();
  const mudou = a.pecas.filter((p) => { const q = b.pecas.find((x) => x.key === p.key); return q && q.t !== p.t; }).length;
  check("2) Bloco correndo: as peças se movem (transform muda) e a bola junto:", mudou >= 10, `${mudou} peças mudaram`);

  // 3) Pausa: a cena congela; ao retomar, continua de onde parou (não volta).
  await v2.evaluate(() => __motor.ponte.pausar());
  await v2.waitForTimeout(150);
  const p1 = await estado();
  const min1 = await v2.locator(".mt-min").textContent();
  await v2.waitForTimeout(900);
  const p2 = await estado();
  const min2 = await v2.locator(".mt-min").textContent();
  const parado = p1.pecas.every((p) => p2.pecas.find((x) => x.key === p.key)?.t === p.t);
  const bl = await v2.evaluate(() => __motor.ponte.estado().bloco);
  check("3) Pausado: nenhuma peça se move, o minuto para e o bloco guarda o quanto já correu:", parado && min1 === min2 && bl.desde === null && bl.decorrido > 0, JSON.stringify({ min1, min2, bl }));

  // 4) Substituição (com o jogo parado): só a peça da vaga muda; a camisa nova aparece uma vez.
  const troca = await v2.evaluate(() => {
    const C = __motor.estado.carreiraAtual(), lm = __motor.estado.partidaAtual();
    const sai = C.lineup.starters.slice(1).reverse().find((id) => id && !(lm.expulsos || []).includes(id));
    const entra = C.lineup.bench.map((id) => C.squad.find((p) => p.id === id)).find((p) => p && p.status === "ok");
    const r = __motor.ponte.substituir(sai, entra.id);
    return { r, sai, entra: entra.id, camisa: entra.camisa };
  });
  await v2.waitForTimeout(200);
  const e4 = await estado();
  const keys4 = e4.pecas.map((p) => p.key);
  check("4) Substituição: sai a peça de quem saiu, entra a de quem entrou (com a camisa dele, uma vez); as demais seguem:",
    troca.r.ok && !keys4.includes(`mine:${troca.sai}`) && e4.pecas.filter((p) => p.key === `mine:${troca.entra}` && p.n === String(troca.camisa)).length === 1
      && e4.pecas.length === p2.pecas.length && p2.pecas.filter((p) => p.key !== `mine:${troca.sai}`).every((p) => keys4.includes(p.key)), JSON.stringify(troca));

  // 5) Troca de formação: o desenho muda, as camisas continuam com os mesmos atletas.
  const antesF = Object.fromEntries(e4.pecas.filter((p) => p.key.startsWith("mine:")).map((p) => [p.key, [p.t, p.n]]));
  const nova = e4.s.formacao === "3-5-2" ? "4-4-2" : "3-5-2";
  const rt = await v2.evaluate((f) => {
    const t = __motor.ponte.estado().tatica;
    return __motor.ponte.aplicarTatica({ formacao: f, eixos: Object.fromEntries(t.eixos.map((e) => [e.id, e.nivel])) });
  }, nova);
  await v2.waitForTimeout(200);
  const e5 = await estado();
  const depoisF = Object.fromEntries(e5.pecas.filter((p) => p.key.startsWith("mine:")).map((p) => [p.key, [p.t, p.n]]));
  const moveram = Object.keys(antesF).filter((k) => depoisF[k] && depoisF[k][0] !== antesF[k][0]).length;
  check(`5) Formação trocada para ${nova}: as peças do seu time vão para o novo desenho e cada uma mantém a camisa:`,
    rt.ok && e5.s.formacao === nova && moveram >= 4 && Object.keys(antesF).every((k) => depoisF[k] && depoisF[k][1] === antesF[k][1]), JSON.stringify({ rt, moveram }));

  // 6) Retomar: a cena continua do mesmo ponto do bloco (sem recomeçar).
  const decorrido = bl.decorrido;
  await v2.evaluate(() => __motor.ponte.retomar());
  await v2.waitForTimeout(100);
  const r6 = await v2.evaluate(() => { const b = __motor.ponte.estado().bloco; return { passou: Date.now() - b.desde, ms: b.ms }; });
  check("6) Retomar: o bloco segue da fração já jogada (não recomeça do zero):", r6.passou >= decorrido && r6.passou < decorrido + 1500, JSON.stringify({ decorrido, r6 }));

  // 7) Sem rolagem lateral em 390 e em 320 px; o campo ocupa a primeira dobra.
  const medir = () => v2.evaluate(() => {
    const f = document.querySelector(".lp-field").getBoundingClientRect();
    return { lateral: document.documentElement.scrollWidth > innerWidth, h: Math.round(f.height), top: Math.round(f.top), w: Math.round(f.width), vw: innerWidth };
  });
  const m390 = await medir();
  await v2.setViewportSize({ width: 320, height: 640 });
  await v2.waitForTimeout(200);
  const m320 = await medir();
  check("7) Sem rolagem lateral (390 e 320 px); em 390 × 844 o campo é a maior área da tela:",
    !m390.lateral && !m320.lateral && m390.h >= 420 && m320.w <= 320, JSON.stringify({ m390, m320 }));
  await v2.setViewportSize({ width: 390, height: 844 });

  // 8) Pular para o fim: resultado oficial.
  // 9) CAMPO-004: as peças com as cores dos clubes (a do seu time = cor
  // principal do clube no save, já que você é o mandante na 1ª rodada ou
  // não se confunde); as duas cores se distinguem.
  const cores = await v2.evaluate(() => {
    const s = __motor.ponte.estado();
    const meuId = s.souMandante ? s.mandante.id : s.visitante.id;
    const meu = (__motor.estado.todosTimes() || []).find((t) => t.id === meuId) || (__motor.estado.ligaAtual() || []).find((t) => t.id === meuId) || null;
    const bg = (sel) => getComputedStyle(document.querySelector(sel)).backgroundColor;
    const hex = (c) => { const m = c.match(/\d+/g); return m ? "#" + m.slice(0, 3).map((x) => Number(x).toString(16).padStart(2, "0")).join("") : c; };
    return { meu: hex(bg(".lp-piece--mine .lp-disc")), adv: hex(bg(".lp-piece--opp .lp-disc")), c1: meu && meu.c1 ? meu.c1.toLowerCase() : null, mandante: s.souMandante };
  });
  check("9) Peças com as cores dos clubes: as do seu time na cor principal do seu clube (você é mandante) e as do adversário em outra cor:",
    cores.adv !== cores.meu && !!cores.c1 && (!cores.mandante || cores.meu === cores.c1), JSON.stringify(cores));

  // 10) CAMPO-008: na volta da Copa, com a linha do agregado, o campinho
  // continua inteiro na primeira dobra (390 × 844). Contexto de Copa posto
  // na partida pelo motor só para a tela (pausada; o jogo não termina assim).
  await v2.evaluate(() => { __motor.ponte.pausar(); const lm = __motor.estado.partidaAtual(); const C = __motor.estado.carreiraAtual();
    const opp = String(lm.home.id) === String(C.clubId) ? lm.away.id : lm.home.id;
    lm.__semCopa = lm.cupContext; lm.cupContext = { tie: { home: C.clubId, away: opp, leg1: { gh: 1, ga: 2 } }, phase: "fase3", leg: 2 };
    __motor.ponte.retomar(); __motor.ponte.pausar(); });
  await v2.setViewportSize({ width: 390, height: 844 });
  await v2.waitForSelector(".mt-cupline", { timeout: 5000 }).catch(() => {});
  await v2.waitForTimeout(300);
  const agg = await v2.evaluate(() => {
    const f = document.querySelector(".lp-field").getBoundingClientRect(), foot = document.querySelector(".mt-foot").getBoundingClientRect();
    return { linha: (document.querySelector(".mt-cupline") || {}).textContent || null, campo: Math.round(f.bottom), botoes: Math.round(foot.top), scrollY };
  });
  await v2.evaluate(() => { const lm = __motor.estado.partidaAtual(); lm.cupContext = lm.__semCopa; delete lm.__semCopa; __motor.ponte.retomar(); });
  check("10) Volta da Copa com o agregado: o campinho continua inteiro acima dos controles (390 × 844, sem rolar):",
    /^Agregado:/.test(agg.linha || "") && agg.campo <= agg.botoes && agg.scrollY === 0, JSON.stringify(agg));

  await v2.click(".mt-skip");
  await v2.waitForSelector(".rs-title", { timeout: 30000 });
  const fim = await v2.evaluate(() => { const s = __motor.ponte.estado(); return { fase: s.fase, gh: s.gh, ga: s.ga, placar: document.querySelector(".mt-goals").textContent }; });
  check("11) Pular para o fim: vai ao Resultado com o placar oficial:", fim.fase === "encerrada" && fim.placar.replace(/\s/g, "") === `${fim.gh}-${fim.ga}`, JSON.stringify(fim));

  await browser.close();
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error(e); process.exit(1); });
