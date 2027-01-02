// VISUAL-001 (etapa 5) — Mercado: cartão do alvo voltado à ação, pelas
// telas da v2:
//  1) Alvo mais forte que o titular mais fraco do setor: overall grande
//     (OVR), nome, posição/idade/clube, "Vira titular · No lugar de X (O-n)"
//     e as barras de ataque, defesa e físico com os valores do motor.
//  2) Alvo mais fraco: "Chega como reserva · Abaixo de X (O-n)".
//  3) A estrela do cartão favorita; "Fazer proposta" abre a proposta.
//  4) 320/360/390 px: sem rolagem horizontal e alvos ≥ 44 px no cartão.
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
  await newCareer(p, `v2vis5${Date.now()}@teste.com`);

  // Dois alvos de meio-campo de outro clube: um acima e um abaixo do titular
  // de meio mais fraco (o overall é ajustado no save para o caso ser fixo).
  const fx = await noMotor(p, async (M) => {
    const C = M.CAREER; const by = new Map(C.squad.map((x) => [String(x.id), x]));
    const meus = C.lineup.starters.map((id) => id && by.get(String(id))).filter((x) => x && x.group === "M").sort((a, b) => a.overall - b.overall);
    const fraco = meus[0];
    const [clube, sq] = Object.entries(C.leagueSquads || {}).find(([id, s]) => String(id) !== String(C.clubId) && (s || []).filter((x) => x.group === "M").length >= 2);
    const [a, b] = sq.filter((x) => x.group === "M");
    a.overall = Math.min(99, fraco.overall + 4); a.atk = 77; a.def = 64; a.phys = 81;
    b.overall = Math.max(40, fraco.overall - 5);
    await M.persistir();
    return { clube, a: String(a.id), b: String(b.id), fraco: fraco.name, fracoOvr: fraco.overall, aOvr: a.overall };
  });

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
  const cartao = () => p.evaluate(() => ({ ovr: document.querySelector(".tg-ovr b")?.textContent, name: document.querySelector(".tg-name")?.textContent || "", meta: document.querySelector(".tg-meta")?.textContent || "",
    vk: document.querySelector(".tg-verdict")?.className || "", v: document.querySelector(".tg-verdict b")?.textContent || "", vs: document.querySelector(".tg-verdict span")?.textContent || "",
    bars: [...document.querySelectorAll(".tg-bars li")].map((li) => [li.querySelector(".tg-bar-l").textContent, li.querySelector(".tg-bar-v").textContent, li.querySelector(".tg-bar i").style.width]),
    facts: [...document.querySelectorAll(".wk-item dt")].map((d) => d.textContent), font: getComputedStyle(document.querySelector(".tg-ovr b")).fontFamily }));
  const abrir = async (id) => { await p.goto(`${base}/mercado/alvo?clube=${encodeURIComponent(fx.clube)}&id=${encodeURIComponent(id)}`, { waitUntil: "domcontentloaded" }); await p.waitForSelector(".tg-card", { timeout: 30000 }); };

  // 1) Alvo acima do titular mais fraco.
  await abrir(fx.a);
  const c1 = await cartao();
  await varrer("mercado_alvo", ".tg-card");
  const sobrenome = fx.fraco.split(" ").slice(-1)[0];
  check("1) Cartão: overall grande em Saira, nome, meta; 'Vira titular · No lugar de X (O-n)'; barras 77/64/81; detalhes sem repetir idade e overall:",
    c1.ovr === String(fx.aOvr) && c1.name.length > 0 && /anos/.test(c1.meta) && /tg-verdict--titular/.test(c1.vk) && c1.v === "Vira titular"
      && c1.vs.includes(sobrenome) && c1.vs.endsWith(`(O-${fx.fracoOvr})`) && JSON.stringify(c1.bars) === JSON.stringify([["Ataque", "77", "77%"], ["Defesa", "64", "64%"], ["Físico", "81", "81%"]])
      && !c1.facts.includes("Idade") && !c1.facts.includes("Overall") && c1.facts.includes("Valor de mercado") && /Saira Condensed/.test(c1.font), JSON.stringify({ c1, fx }));

  // 2) Alvo abaixo.
  await abrir(fx.b);
  const c2 = await cartao();
  check("2) Alvo mais fraco: 'Chega como reserva · Abaixo de X (O-n)':", /tg-verdict--reserva/.test(c2.vk) && c2.v === "Chega como reserva" && c2.vs.startsWith("Abaixo de") && c2.vs.includes(sobrenome), JSON.stringify(c2));

  // 3) Favoritar e Fazer proposta.
  await abrir(fx.a);
  await p.click(".tg-card .fav-btn");
  await p.waitForFunction(() => document.querySelector(".tg-card .fav-btn").getAttribute("aria-pressed") === "true", null, { timeout: 10000 });
  const fav = await noMotor(p, ({ CAREER }) => CAREER.favoritos || []);
  await p.click(".pr .cal-foot .cta");
  await p.waitForFunction(() => location.pathname === "/mercado/proposta", null, { timeout: 15000 });
  check("3) A estrela do cartão favorita o alvo (save) e 'Fazer proposta' abre a proposta:", fav.includes(fx.a), JSON.stringify({ fav }));

  check("4) 320/360/390 px: sem rolagem horizontal e alvos ≥ 44 px no cartão:", ruins.length === 0, JSON.stringify(ruins));
  check("5) Sem erro de página:", erros.length === 0, JSON.stringify(erros));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
