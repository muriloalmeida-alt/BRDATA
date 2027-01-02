// VISUAL-001 (etapa 2) — Decisão do dia em tela cheia e Escalação voltada à
// ação, pelas telas da v2:
//  1) "Ver efeitos" no cartão do Início abre /decisao: título, as opções com
//     o chip de moral ("Moral +12" / "Moral −8"), a sugestão da comissão
//     marcada, o efeito completo da opção escolhida e "Seguir a comissão".
//  2) Escolher não grava; "Confirmar" grava uma vez e volta ao Início com a
//     decisão resolvida; /decisao depois mostra a resposta.
//  3) Escalação: barra de condição nos titulares e o alerta do mais cansado
//     ("cansado · 55%") com "Trocar" levando à troca daquela vaga.
//  4) 320/360/390 px: sem rolagem horizontal e alvos ≥ 44 px nas duas telas.
// CAP_OUT=<pasta>: grava as capturas (390 e 320).
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, carreiraV2, ensureDailyClaimed, noMotor, base, inicioPronto, serverCareer } = require("./_v2_carreira");
const OUT = process.env.CAP_OUT || null;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: OUT ? 2 : 1 });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const p = await ctx.newPage();
  p.on("dialog", (d) => d.dismiss());
  const erros = []; p.on("pageerror", (e) => erros.push(e.message));
  await carreiraV2(p, `v2vis2${Date.now()}@teste.com`, { clube: "fla", criarConta: signup, delegar: false });
  await ensureDailyClaimed(p);
  await p.goto(base + "/", { waitUntil: "domcontentloaded" }); await inicioPronto(p);

  // A decisão de hoje vira uma conversa com três opções (efeitos do motor).
  await noMotor(p, async (M) => {
    const C = M.CAREER; const e = C.diario.dias[C.diario.dias.length - 1]; const d = e.decisao;
    d.titulo = "Lucas quer jogar mais"; d.pergunta = "Três jogos no banco. Como você responde?"; d.rota = null; d.chave = null;
    d.opcoes = [
      { id: "apoiar", rotulo: "Conversar e apoiar", efeito: "Conversa de apoio: a moral de Lucas sobe (+12).", acao: { tipo: "nenhum" } },
      { id: "cobrar", rotulo: "Cobrar mais empenho", efeito: "Cobrança em público: a moral de Lucas cai (−8).", acao: { tipo: "nenhum" } },
      { id: "depois", rotulo: "Deixar para depois", efeito: "Lucas segue sem conversa por enquanto.", acao: { tipo: "nenhum" } },
    ];
    d.padrao = "apoiar"; d.delegavel = true; d.resposta = null; d.outra = null;
    await M.persistir();
  });
  const medir = (sel) => p.evaluate((sel) => ({ w: innerWidth, over: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll(`${sel} a, ${sel} button`)].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }), sel);
  const ruins = [];
  const varrer = async (nome, sel) => {
    for (const w of [320, 360, 390]) {
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 780 }); await p.waitForTimeout(150);
      const m = await medir(sel); if (m.over > 0 || m.small.length) ruins.push([nome, m]);
      if (OUT && w !== 360) await p.screenshot({ path: `${OUT}/${nome}_${w}.png` });
    }
    await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(100);
  };

  // 1) Início → "Ver efeitos" → /decisao.
  await p.goto(base + "/", { waitUntil: "domcontentloaded" }); await inicioPronto(p);
  await p.waitForSelector(".nh-hl .nh-full", { timeout: 15000 });
  await p.click(".nh-hl .nh-full");
  await p.waitForSelector(".dc-opts", { timeout: 15000 });
  const t1 = await p.evaluate(() => ({ path: location.pathname, title: document.querySelector(".dc-title")?.textContent, q: document.querySelector(".dc-q")?.textContent,
    opts: [...document.querySelectorAll(".dc-opt")].map((o) => ({ l: o.querySelector(".dc-opt-l").textContent, chip: o.querySelector(".dc-chip")?.textContent || "", on: o.getAttribute("aria-checked"), sug: !!o.querySelector(".dc-sug") })),
    effect: document.querySelector(".dc-effect")?.textContent || "", auto: !!document.querySelector(".dc-auto"), font: getComputedStyle(document.querySelector(".dc-title")).fontFamily }));
  await varrer("decisao", ".dc");
  check("1) /decisao: título em Saira, 3 opções, chips Moral +12 / Moral −8, sugestão da comissão marcada com o efeito à vista, sem 'Seguir a comissão' (já é a marcada):",
    t1.path === "/decisao" && t1.title === "Lucas quer jogar mais" && /Três jogos/.test(t1.q || "") && t1.opts.length === 3
      && t1.opts[0].chip === "Moral +12" && t1.opts[1].chip === "Moral −8" && t1.opts[2].chip === "" && t1.opts[0].on === "true" && t1.opts[0].sug
      && /sobe \(\+12\)/.test(t1.effect) && !t1.auto && /Saira Condensed/.test(t1.font), JSON.stringify(t1));

  // 2) Escolher "Cobrar" não grava; Confirmar grava uma vez e volta ao Início.
  await p.click(".dc-opt:nth-child(2)");
  const t2 = await p.evaluate(() => ({ effect: document.querySelector(".dc-effect")?.textContent || "", auto: document.querySelector(".dc-auto")?.textContent || "" }));
  const antes = (await serverCareer(p)).diario.dias.slice(-1)[0].decisao.resposta;
  await p.click(".dc-cta");
  await p.waitForFunction(() => location.pathname === "/" && !!document.querySelector(".nh-done"), null, { timeout: 20000 });
  const done = await p.evaluate(() => document.querySelector(".nh-done-l")?.textContent || "");
  const depois = (await serverCareer(p)).diario.dias.slice(-1)[0].decisao.resposta;
  await p.goto(base + "/decisao", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".dc-main--done", { timeout: 15000 });
  const t3 = await p.evaluate(() => ({ title: document.querySelector(".dc-title")?.textContent, opts: document.querySelectorAll(".dc-opt").length }));
  check("2) Escolher mostra o efeito e 'Seguir a comissão' sem gravar; Confirmar grava 'cobrar' uma vez e volta ao Início resolvido; /decisao mostra a resposta:",
    /cai \(−8\)/.test(t2.effect) && t2.auto === "Seguir a comissão" && antes === null && depois && depois.opcao === "cobrar" && depois.por === "tecnico"
      && done === "Cobrar mais empenho" && t3.title === "Cobrar mais empenho" && t3.opts === 0, JSON.stringify({ t2, antes, depois, done, t3 }));

  // 3) Escalação: condição e o titular mais cansado.
  const alvo = await noMotor(p, async (M) => {
    const C = M.CAREER; const i = C.lineup.starters.findIndex((id, k) => id && k > 0);
    const pl = C.squad.find((x) => x.id === C.lineup.starters[i]); pl.condition = 55; pl.status = "ok";
    await M.persistir(); return { i, nome: pl.name };
  });
  await p.goto(base + "/escalacao", { waitUntil: "domcontentloaded" });
  await p.waitForSelector(".lu-tired", { timeout: 15000 });
  const t4 = await p.evaluate(() => ({ txt: document.querySelector(".lu-tired-t")?.textContent || "", href: document.querySelector(".lu-tired-go")?.getAttribute("href"),
    bars: document.querySelectorAll(".lu-pitch .lu-cbar").length, low: document.querySelectorAll(".lu-pitch .lu-cbar--low").length, legend: !!document.querySelector(".lu-legend"),
    title: getComputedStyle(document.querySelector(".lu .screen-title")).fontFamily }));
  await varrer("escalacao", ".lu");
  await p.click(".lu-tired-go");
  await p.waitForFunction(() => location.pathname === "/escalacao/trocar", null, { timeout: 15000 });
  const t5 = await p.evaluate(() => location.search);
  check("3) Escalação: barra de condição nos titulares (uma em vermelho), alerta 'cansado · 55%' e 'Trocar' abre a troca da vaga:",
    t4.bars >= 10 && t4.low === 1 && / cansado · 55%$/.test(t4.txt) && t4.href === `/escalacao/trocar?vaga=${alvo.i}` && t5 === `?vaga=${alvo.i}` && t4.legend && /Saira Condensed/.test(t4.title),
    JSON.stringify({ t4, t5, alvo }));

  check("4) 320/360/390 px: sem rolagem horizontal e alvos ≥ 44 px na decisão e na escalação:", ruins.length === 0, JSON.stringify(ruins));
  check("5) Sem erro de página:", erros.length === 0, JSON.stringify(erros));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
