// VISUAL-001 (etapa 3) — Ao vivo voltado à ação e plano de jogo, pelas telas
// da v2:
//  1) Escalação: "Plano de jogo" (Segurar / Equilíbrio / Atacar). "Atacar"
//     grava ritmo, pressão e linha defensiva em 4 e mantém o estilo de passe.
//  2) Partida ao vivo: a postura vem do plano (Atacar marcado); "Segurar"
//     aplica os 3 eixos em 2 no jogo e o jogo segue rolando (não pausa).
//  3) Troca sugerida: com um titular cansado, "cansado · N%" e "Trocar"
//     fazem a substituição sem sair da tela (1 substituição usada).
//  4) Pressão por trecho: barras dos dois lados, contadas dos lances.
//  5) 320/360/390 px: sem rolagem horizontal e alvos ≥ 44 px.
// CAP_OUT=<pasta>: grava as capturas (390 e 320).
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { retomarParadasAutomaticas, newCareer, noMotor } = require("./_v2_carreira");
const OUT = process.env.CAP_OUT || null;
const base = "http://localhost:8787";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: OUT ? 2 : 1 });
  await retomarParadasAutomaticas(ctx);
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.dismiss());
  const erros = []; p.on("pageerror", (e) => erros.push(e.message));
  await newCareer(p, `v2vis3${Date.now()}@teste.com`);

  const ruins = [];
  const medir = (sel) => p.evaluate((sel) => ({ w: innerWidth, over: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll(`${sel} a, ${sel} button`)].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }), sel);
  const varrer = async (nome, sel) => {
    for (const w of [320, 360, 390]) {
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 780 }); await p.waitForTimeout(150);
      const m = await medir(sel); if (m.over > 0 || m.small.length) ruins.push([nome, w, m]);
      if (OUT && w !== 360) await p.screenshot({ path: `${OUT}/${nome}_${w}.png` });
    }
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(100);
  };

  // Tática personalizada e um titular de linha cansado (condição 50).
  const alvo = await noMotor(p, async (M) => {
    const C = M.CAREER;
    C.lineup.tactics = { ritmo: 2, pressao: 4, linhaDefensiva: 3, estiloPasse: 5 };
    const sq = (id) => C.squad.find((x) => x.id === id);
    const i = C.lineup.starters.findIndex((id) => id && sq(id) && sq(id).group !== "G");
    const pl = sq(C.lineup.starters[i]); pl.condition = 50; pl.status = "ok";
    await M.persistir(); return { nome: pl.name, group: pl.group };
  });

  // 1) Escalação → Plano de jogo.
  await p.goto(base + "/escalacao", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".lu-plan", { timeout: 20000 });
  const e1 = await p.evaluate(() => ({ btns: [...document.querySelectorAll(".lu-plan-btn")].map((b) => [b.textContent, b.getAttribute("aria-checked")]), note: !!document.querySelector(".lu-plan-note") }));
  await p.locator(".lu-plan-btn", { hasText: "Atacar" }).click();
  await p.waitForFunction(() => document.querySelector(".lu-plan-btn--atacar")?.getAttribute("aria-checked") === "true", null, { timeout: 15000 });
  const tat1 = await noMotor(p, ({ CAREER }) => ({ ...CAREER.lineup.tactics }));
  const e2 = await p.evaluate(() => ({ note: !!document.querySelector(".lu-plan-note") }));
  await varrer("plano", ".lu-plan");
  check("1) Escalação: Plano de jogo com 3 opções (nenhuma marcada na tática personalizada); 'Atacar' grava ritmo/pressão/linha em 4 e mantém o passe:",
    JSON.stringify(e1.btns.map((b) => b[0])) === JSON.stringify(["Segurar", "Equilíbrio", "Atacar"]) && e1.btns.every((b) => b[1] === "false") && e1.note
      && tat1.ritmo === 4 && tat1.pressao === 4 && tat1.linhaDefensiva === 4 && tat1.estiloPasse === 5 && !e2.note, JSON.stringify({ e1, tat1, e2 }));

  // 2) Partida ao vivo: a postura vem do plano; "Segurar" segue rolando.
  await p.goto(base + "/partida?iniciar=1", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".mt-post", { timeout: 40000 });
  await p.evaluate(async () => { const lm = (await import("/js/motor/estado.js")).partidaAtual(); if (lm) lm.pararEmEvento = false; });
  const a1 = await p.evaluate(() => [...document.querySelectorAll(".mt-post-btn")].map((b) => [b.textContent, b.getAttribute("aria-pressed")]));
  await p.locator(".mt-post-btn", { hasText: "Segurar" }).click();
  await p.waitForFunction(() => document.querySelector(".mt-post-btn--segurar")?.getAttribute("aria-pressed") === "true", null, { timeout: 15000 });
  await p.waitForTimeout(300);
  const a2 = await p.evaluate(async () => {
    const lm = (await import("/js/motor/estado.js")).partidaAtual();
    return { note: document.querySelector(".mt-act-note")?.textContent || "", primary: document.querySelector(".mt-actions .mt-primary")?.textContent || "", pausa: /tela=pausa/.test(location.search),
      lmTat: lm && (lm.tactics || lm.liveTactics || null) };
  });
  const tat2 = await noMotor(p, ({ CAREER }) => ({ ...CAREER.lineup.tactics }));
  check("2) Ao vivo: postura 'Atacar' marcada pelo plano; 'Segurar' aplica os 3 eixos em 2, avisa 'vale a partir do próximo trecho' e o jogo segue (botão 'Pausar'):",
    a1.find((b) => b[0] === "Atacar")?.[1] === "true" && a1.filter((b) => b[1] === "true").length === 1
      && tat2.ritmo === 2 && tat2.pressao === 2 && tat2.linhaDefensiva === 2 && tat2.estiloPasse === 5
      && /Segurar: vale a partir do próximo trecho/.test(a2.note) && /Pausar/.test(a2.primary) && !a2.pausa, JSON.stringify({ a1, a2, tat2 }));

  // 3) Troca sugerida: o titular cansado sai sem sair da tela.
  await p.waitForSelector(".mt-sug", { timeout: 20000 });
  const s1 = await p.evaluate(() => ({ t: document.querySelector(".mt-sug-t")?.textContent || "" }));
  await varrer("aovivo", ".mt-act");
  const usadas0 = await p.evaluate(async () => (await import("/js/motor/estado.js")).partidaAtual()?.subsUsed ?? null);
  await p.click(".mt-sug-go");
  await p.waitForFunction(() => /Entrou /.test(document.querySelector(".mt-act-note")?.textContent || ""), null, { timeout: 15000 });
  const s2 = await p.evaluate(() => ({ note: document.querySelector(".mt-act-note")?.textContent || "", pausa: /tela=pausa/.test(location.search), primary: document.querySelector(".mt-actions .mt-primary")?.textContent || "" }));
  const lances = await p.evaluate(() => [...document.querySelectorAll(".mt-tl-item")].map((x) => x.textContent).filter((t) => /Substituição/.test(t)));
  check("3) Troca sugerida: 'cansado · N%' com quem entra; 'Trocar' faz a substituição na tela (lance 'Substituição', jogo segue):",
    / cansado · \d+%Entra .+ \(.+ · O-\d+\)$/.test(s1.t) && s1.t.toUpperCase().includes(alvo.nome.split(" ").slice(-1)[0].toUpperCase())
      && /^Entrou .+, saiu .+\.$/.test(s2.note) && !s2.pausa && /Pausar/.test(s2.primary) && lances.length >= 1, JSON.stringify({ s1, s2, lances, alvo, usadas0 }));

  // 4) Pressão: aparece com os primeiros lances de ataque (2×).
  await p.click(".mt-speed-btn:nth-child(2)").catch(() => {});
  await p.waitForSelector(".mt-press", { timeout: 120000 });
  const pr = await p.evaluate(() => ({ bars: document.querySelectorAll(".mt-press-bar").length, sum: document.querySelector(".mt-press-sum")?.textContent || "",
    label: document.querySelector(".mt-press-bars")?.getAttribute("aria-label") || "", font: getComputedStyle(document.querySelector(".mt-goals")).fontFamily }));
  if (OUT) { await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => document.querySelector(".mt-act").scrollIntoView({ block: "center" })); await p.screenshot({ path: `${OUT}/aovivo_pressao_390.png` }); }
  check("4) Pressão: 6 barras por trecho, total dos dois lados e descrição acessível; placar em Saira:",
    pr.bars === 6 && /\d+ · \d+ /.test(pr.sum) && /^Pressão por trecho: 0–15': \d+ a \d+/.test(pr.label) && /Saira Condensed/.test(pr.font), JSON.stringify(pr));

  check("5) 320/360/390 px: sem rolagem horizontal e alvos ≥ 44 px no plano e no comando do jogo:", ruins.length === 0, JSON.stringify(ruins));
  check("6) Sem erro de página:", erros.length === 0, JSON.stringify(erros));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
