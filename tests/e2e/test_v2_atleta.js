// SEMANA-001 (R03 — perfil único do atleta, etapa 2), pela UI da v2.
//  1) Perfil do próprio elenco: nome, abas Geral/Atributos/Comparar e
//     "Ações do atleta" no pé.
//  2) Atributos: 32 atributos em 4 grupos (técnicos, mentais, físicos,
//     goleiro) com barras e valores de 1 a 99.
//  3) Comparar: lista de atributos lado a lado com outro atleta do elenco.
//  4) Ações do atleta (próprio): linhas de ação e ação principal no pé.
//  5) Atleta de outro clube: perfil abre com atributos gerados na hora e o
//     save não guarda atributos dele.
//  6) 360 px sem rolagem horizontal e alvos ≥ 44 px.
//  7) R09: "Prometer mais chances" deixa a promessa com prazo, que aparece
//     na conversa, no perfil e no save; o histórico aparece na conversa.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { signup, serverCareer, ensureDailyClaimed, carreiraV2, noMotor } = require("./_v2_carreira");

const base = "http://localhost:8787";

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript(() => { window.__BRDATA_CONCILIACAO_MS__ = 0; });
  const aux = await ctx.newPage();
  aux.on("dialog", (d) => d.dismiss());
  await carreiraV2(aux, `v2atl${Date.now()}@teste.com`, { clube: "fla", preTemporada: true, criarConta: signup });
  await ensureDailyClaimed(aux);
  await aux.goto(base + "/", { waitUntil: "domcontentloaded" });
  const ids = await noMotor(aux, async (M) => {
    const C = M.CAREER;
    const own = C.squad.find((p) => p.group !== "GOL") || C.squad[0];
    const [cid, sq] = Object.entries(C.leagueSquads || {}).find(([id, s]) => id !== String(C.clubId) && s && s.length);
    return { own: String(own.id), name: own.name, ext: String(sq[0].id), extClub: cid };
  });

  const v2 = await ctx.newPage();
  const small = () => v2.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }));
  const sizes = {};
  const at360 = async (k) => { await v2.setViewportSize({ width: 360, height: 780 }); sizes[k] = await small(); await v2.setViewportSize({ width: 390, height: 844 }); };
  const open = async (q) => { await v2.goto(base + "/atleta?" + q, { waitUntil: "domcontentloaded" }); await v2.waitForSelector(".at .at-tabs", { timeout: 30000 }); };

  // 1) Geral.
  await open(`id=${encodeURIComponent(ids.own)}`);
  const g = await v2.evaluate(() => ({ name: document.querySelector(".at-name")?.textContent, tabs: [...document.querySelectorAll(".at-tab")].map((t) => t.textContent),
    on: document.querySelector('.at-tab[aria-current="page"]')?.textContent, cta: document.querySelector(".dy-foot .cta")?.textContent.trim() }));
  await at360("geral");
  check("1) Perfil: nome, abas Geral/Atributos/Comparar e 'Ações do atleta':",
    !!g.name && g.tabs.join("|") === "Geral|Atributos|Comparar" && g.on === "Geral" && /^Ações do atleta/.test(g.cta || ""), JSON.stringify(g));

  // 2) Atributos.
  await v2.click('.at-tab:nth-child(2)');
  await v2.waitForSelector(".at-bars", { timeout: 15000 });
  const a = await v2.evaluate(() => ({ groups: [...document.querySelectorAll(".at .dy-kicker")].map((h) => h.textContent),
    vals: [...document.querySelectorAll(".at-bar-val")].map((b) => Number(b.textContent)) }));
  await at360("atributos");
  check("2) Atributos: 32 valores (1–99) em 4 grupos:",
    a.groups.length === 4 && a.vals.length === 32 && a.vals.every((v) => v >= 1 && v <= 99), JSON.stringify({ groups: a.groups, n: a.vals.length }));

  // 3) Comparar.
  await v2.click(".dy-foot .cta");
  await v2.waitForSelector(".at-cmp li", { timeout: 15000 });
  const c = await v2.evaluate(() => ({ head: [...document.querySelectorAll(".at-cmp-head b")].map((b) => b.textContent), rows: document.querySelectorAll(".at-cmp li").length }));
  await at360("comparar");
  check("3) Comparar: dois atletas lado a lado com linhas de atributos:", c.head.length === 2 && c.head[0] !== c.head[1] && c.rows >= 5, JSON.stringify(c));

  // 4) Ações.
  await v2.goto(base + `/atleta/acoes?id=${encodeURIComponent(ids.own)}`, { waitUntil: "domcontentloaded" });
  await v2.waitForSelector('.at nav[aria-label="Ações"] .row', { timeout: 15000 });
  const ac = await v2.evaluate(() => ({ rows: [...document.querySelectorAll('.at nav[aria-label="Ações"] .row-title')].map((t) => t.textContent), cta: document.querySelector(".dy-foot .cta")?.textContent.trim() }));
  await at360("acoes");
  check("4) Ações do atleta: linhas de ação e ação principal no pé:", ac.rows.length >= 3 && !!ac.cta, JSON.stringify(ac));

  // 5) Atleta de outro clube.
  await open(`id=${encodeURIComponent(ids.ext)}&clube=${encodeURIComponent(ids.extClub)}&aba=atributos`);
  await v2.waitForSelector(".at-bars", { timeout: 15000 });
  const n5 = await v2.evaluate(() => document.querySelectorAll(".at-bar-val").length);
  const s5 = await serverCareer(v2);
  const extSaved = Object.values(s5.leagueSquads || {}).flat().find((p) => String(p.id) === ids.ext);
  check("5) Atleta de outro clube: 32 atributos na tela e nenhum guardado no save:", n5 === 32 && !!extSaved && !extSaved.at, JSON.stringify({ n5, at: extSaved && !!extSaved.at }));

  check("6) 360 px sem rolagem horizontal e alvos ≥ 44 px (Geral, Atributos, Comparar, Ações):",
    Object.values(sizes).every((s) => s.overflow <= 0 && s.small.length === 0), JSON.stringify(sizes));

  // 7) Promessa de minutos com prazo (só conversa quem está na reserva ou com moral baixa).
  await noMotor(aux, async (M, id) => { const p = M.CAREER.squad.find((x) => String(x.id) === id); p.morale = 25; p.benchStreak = 6; M.persistir(); }, ids.own);
  await v2.goto(base + `/elenco/conversa?id=${encodeURIComponent(ids.own)}`, { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".pj-answer", { timeout: 15000 });
  await v2.click('.pj-answer:has-text("Prometer mais chances")');
  await v2.waitForSelector("#cv-r", { timeout: 15000 });
  await v2.waitForFunction(() => /Promessa/.test(document.body.textContent || ""), null, { timeout: 15000 }).catch(() => {});
  const t7 = await v2.evaluate(() => [...document.querySelectorAll(".wk-item")].map((i) => i.textContent).find((x) => /^Promessa/.test(x)) || null);
  const s7 = await serverCareer(v2);
  const pm = ((s7.squad || []).find((p) => String(p.id) === ids.own) || {}).promessaMinutos;
  await noMotor(aux, async (M, id) => { M.CAREER.promessasHistorico = [{ id, nome: "X", resultado: "quebrada", rodada: 2, temporada: M.CAREER.seasonYear }]; M.persistir(); }, ids.own);
  await v2.goto(base + `/elenco/conversa?id=${encodeURIComponent(ids.own)}`, { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".pj-answer", { timeout: 15000 });
  const h7 = await v2.evaluate(() => document.querySelector("#cv-h")?.closest("section")?.textContent || null);
  await open(`id=${encodeURIComponent(ids.own)}`);
  const g7 = await v2.evaluate(() => [...document.querySelectorAll(".at .at-kv")].map((i) => i.textContent).find((x) => /^Promessa/.test(x)) || null);
  check("7) Promessa de minutos: prazo no save, na conversa, no perfil e o histórico:",
    !!pm && pm.jogos === 3 && pm.ate === pm.desde + 5 && /0 de 3 jogos · até a rodada \d+/.test(t7 || "") && /Quebrada/.test(h7 || "") && /0 de 3 jogos/.test(g7 || ""), JSON.stringify({ pm, t7, h7, g7 }));

  // 8) CONVERSA-SAIDA-001: a conversa oferece "Liberar para procurar outro
  //    clube"; o atleta vai ao mercado pelo valor dele e a opção some.
  const outro = await noMotor(aux, async (M, id) => { const p = M.CAREER.squad.find((x) => String(x.id) !== id && x.origin === "principal" && x.group !== "GOL"); p.morale = 25; p.benchStreak = 6; p.lastTalkRound = null; M.persistir(); return String(p.id); }, ids.own);
  await v2.goto(base + `/elenco/conversa?id=${encodeURIComponent(outro)}`, { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".pj-answer", { timeout: 15000 });
  const o8 = await v2.$$eval(".pj-answer", (b) => b.map((x) => x.textContent.trim()));
  await v2.click('.pj-answer:has-text("Liberar para procurar outro clube")');
  await v2.waitForSelector("#cv-r", { timeout: 15000 });
  await v2.waitForFunction(() => /procurar outro clube/.test(document.body.textContent || ""), null, { timeout: 15000 }).catch(() => {});
  const s8 = await serverCareer(v2);
  const l8 = (s8.squad || []).find((p) => String(p.id) === outro) || {};
  const an8 = (s8.pendingListings || []).find((l) => String(l.playerId) === outro);
  await noMotor(aux, async (M, id) => { const p = M.CAREER.squad.find((x) => String(x.id) === id); p.lastTalkRound = null; M.persistir(); }, outro);
  await v2.goto(base + `/elenco/conversa?id=${encodeURIComponent(outro)}`, { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".pj-answer", { timeout: 15000 });
  const d8 = await v2.evaluate(() => ({ ops: [...document.querySelectorAll(".pj-answer")].map((x) => x.textContent.trim()), nota: /anunciado no mercado/.test(document.body.textContent || "") }));
  check("8) Liberar para procurar outro clube: opção na conversa, anúncio no save e a opção some depois:",
    o8.includes("Liberar para procurar outro clube") && !!an8 && l8.wantsTransfer === true && !d8.ops.some((x) => /Liberar/.test(x)) && d8.nota, JSON.stringify({ o8, an8: !!an8, quer: l8.wantsTransfer, d8 }));

  await browser.close();
})();
