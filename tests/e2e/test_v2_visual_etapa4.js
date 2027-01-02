// VISUAL-001 (etapa 4) — Treino voltado à ação, pelas telas da v2:
//  1) Faixa da semana: 7 dias (Seg…Dom), sábado é o jogo (não editável),
//     foco em sigla (TÉC/FÍS/TÁT/OFF) e intensidade em 3 pontos.
//  2) Tocar num dia abre a folha do dia com os focos em 4 blocos; salvar
//     "Físico · Intensa" muda o bloco do dia (FÍS, 3 pontos) e a contagem
//     de dias intensos no risco.
//  3) Risco de lesão em 3 níveis pela fadiga projetada do motor: com o
//     elenco descansado é Baixo; com vários titulares esgotados vira Alto e
//     nomeia quem chega a 80%. "Ver elenco" abre a Condição do elenco.
//  4) 320/360/390 px: sem rolagem horizontal da página e alvos ≥ 44 px.
// CAP_OUT=<pasta>: grava as capturas (390 e 320).
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, noMotor } = require("./_v2_carreira");
const OUT = process.env.CAP_OUT || null;
const base = "http://localhost:8787";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: OUT ? 2 : 1 });
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.dismiss());
  const erros = []; p.on("pageerror", (e) => erros.push(e.message));
  await newCareer(p, `v2vis4${Date.now()}@teste.com`);
  // Elenco descansado e treino manual (não delegado) para começar.
  await noMotor(p, async (M) => { const C = M.CAREER; C.squad.forEach((x) => { x.condition = 100; }); C.treinoDelegado = false; await M.persistir(); });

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
  const faixa = () => p.evaluate(() => [...document.querySelectorAll(".tw-day")].map((d) => ({ abbr: d.querySelector(".tw-abbr").textContent, g: d.querySelector(".tw-g").textContent,
    on: d.querySelectorAll(".tw-int i.is-on").length, tag: d.tagName, warn: d.classList.contains("is-warn") })));
  const risco = () => p.evaluate(() => ({ v: document.querySelector(".tw-risk-v")?.textContent || "", why: document.querySelector(".tw-risk-why")?.textContent || "",
    cls: document.querySelector(".tw-risk")?.className || "", title: getComputedStyle(document.querySelector(".tr-week .screen-title")).fontFamily }));

  // 1) Faixa da semana.
  await p.goto(base + "/treino", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".tw-day", { timeout: 20000 });
  const f1 = await faixa(); const r1 = await risco();
  await varrer("treino", ".tr-week");
  check("1) Faixa da semana: 7 dias Seg…Dom; sábado é JOGO e não é botão; siglas de foco e intensidade 0–3; título em Saira:",
    JSON.stringify(f1.map((d) => d.abbr)) === JSON.stringify(["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"]) && f1[5].g === "JOGO" && f1[5].tag === "SPAN"
      && f1.filter((d) => d.tag === "BUTTON").length === 6 && f1.every((d) => ["TÉC", "FÍS", "TÁT", "OFF", "JOGO"].includes(d.g) && d.on >= 0 && d.on <= 3)
      && /Saira Condensed/.test(r1.title), JSON.stringify({ f1, r1 }));

  // 2) Segunda → folha do dia → Físico · Intensa.
  await p.click(".tw-days li:nth-child(1) .tw-day");
  await p.waitForSelector("#dy-t", { timeout: 10000 });
  const tiles = await p.evaluate(() => [...document.querySelectorAll(".pr-tile")].map((t) => t.textContent));
  await varrer("treino_dia", "[role=dialog]");
  await p.locator(".pr-tile", { hasText: "Físico" }).click();
  await p.locator(".pr-seg-btn", { hasText: "Intensa" }).click();
  await p.click('[role="dialog"] .cta');
  await p.waitForFunction(() => /Treino de segunda salvo/.test(document.querySelector(".pr-ok")?.textContent || ""), null, { timeout: 15000 });
  await p.waitForFunction(() => document.querySelector(".tw-days li:nth-child(1) .tw-g")?.textContent === "FÍS", null, { timeout: 15000 });
  const f2 = await faixa(); const r2 = await risco();
  const plano = await noMotor(p, ({ CAREER }) => CAREER.trainingPlan[0]);
  check("2) Folha do dia com 4 focos em blocos; 'Físico · Intensa' grava e o bloco de segunda vira FÍS com 3 pontos; risco conta o dia intenso:",
    JSON.stringify(tiles) === JSON.stringify(["TÉCTécnico", "FÍSFísico", "TÁTTático", "OFFDescanso"]) && f2[0].g === "FÍS" && f2[0].on === 3
      && plano.foco === "fisico" && plano.intensidade === "intensa" && /\b[1-9] dias? intensos?\b/.test(r2.why), JSON.stringify({ tiles, f2: f2[0], r2, plano }));

  // 3) Risco: descansado = Baixo; titulares esgotados = Alto, com nomes.
  const baixo = r1;
  await noMotor(p, async (M) => { const C = M.CAREER; C.lineup.starters.filter(Boolean).slice(0, 5).forEach((id) => { const x = C.squad.find((y) => y.id === id); if (x) x.condition = 15; }); await M.persistir(); });
  await p.goto(base + "/treino", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".tw-risk", { timeout: 20000 });
  const r3 = await risco();
  await varrer("treino_risco", ".tr-week");
  await p.click(".tw-risk-go");
  await p.waitForFunction(() => location.pathname === "/treino/condicao" && !!document.querySelector(".pr-plist"), null, { timeout: 15000 });
  const cond = await p.evaluate(() => document.querySelectorAll(".pr-risk").length);
  check("3) Risco de lesão: Baixo com o elenco descansado; Alto com 5 titulares esgotados (nomeia quem chega a 80% de fadiga); 'Ver elenco' abre a Condição com os mesmos alertas:",
    baixo.v === "Baixo" && /tw-risk--baixo/.test(baixo.cls) && /^Ninguém chega a 80% de fadiga/.test(baixo.why)
      && r3.v === "Alto" && /tw-risk--alto/.test(r3.cls) && /e mais \d+ chegam a 80% de fadiga/.test(r3.why) && cond >= 3, JSON.stringify({ baixo, r3, cond }));

  check("4) 320/360/390 px: sem rolagem horizontal da página e alvos ≥ 44 px no treino e na folha do dia:", ruins.length === 0, JSON.stringify(ruins));
  check("5) Sem erro de página:", erros.length === 0, JSON.stringify(erros));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
