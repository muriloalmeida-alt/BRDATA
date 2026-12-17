// SEMANA-001 (R05, R06 — etapa 3), pela UI da v2.
//  1) Treino: a comissão sugere poupar titulares cansados; "Aplicar
//     recuperação" grava o plano individual de recuperação.
//  2) "Delegar à comissão" liga e grava; a linha mostra o esquema da semana.
//  3) Plano individual: "Treino específico" → atributo → "Salvar plano" grava.
//  4) Escalação: abas Formação / Com bola / Sem bola; escolher o desenho com
//     bola grava e o campo mostra as linhas do desenho.
//  5) Instruções individuais: escolher uma instrução para um defensor grava.
//  6) 360 px sem rolagem horizontal e alvos ≥ 44 px.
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
  await carreiraV2(aux, `v2tt${Date.now()}@teste.com`, { clube: "fla", preTemporada: true, criarConta: signup });
  await ensureDailyClaimed(aux);
  await aux.goto(base + "/", { waitUntil: "domcontentloaded" });
  const ids = await noMotor(aux, async (M) => {
    const C = M.CAREER;
    const xi = C.lineup.starters.filter(Boolean);
    const tired = xi.filter((id) => (C.squad.find((p) => p.id === id) || {}).group !== "G").slice(0, 2);
    C.squad.forEach((p) => { p.condition = tired.includes(p.id) ? 55 : 95; });
    delete C.planosIndividuais; delete C.treinoDelegado; delete C.taticaFases; delete C.instrucoesIndividuais;
    await M.persistir();
    const def = C.squad.find((p) => xi.includes(p.id) && p.group === "D");
    const young = C.squad.find((p) => xi.includes(p.id) && p.group !== "G" && !tired.includes(p.id));
    return { tired, def: def.id, other: young.id };
  });

  const v2 = await ctx.newPage();
  const small = () => v2.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll("a, button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && (r.height < 44 || r.width < 44); }).map((el) => el.className) }));
  const sizes = {};
  const at360 = async (k) => { await v2.setViewportSize({ width: 360, height: 780 }); sizes[k] = await small(); await v2.setViewportSize({ width: 390, height: 844 }); };

  // 1) Poupar.
  await v2.goto(base + "/treino", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".tr-spare", { timeout: 30000 });
  const spare = await v2.textContent(".tr-spare-title");
  await at360("treino");
  await v2.click(".tr-spare-btn");
  await v2.waitForFunction(() => !document.querySelector(".tr-spare"), null, { timeout: 15000 });
  const s1 = await serverCareer(v2);
  check("1) Comissão sugere poupar os cansados e 'Aplicar recuperação' grava os planos:",
    /^Poupar /.test(spare) && ids.tired.every((id) => s1.planosIndividuais && s1.planosIndividuais[id] && s1.planosIndividuais[id].tipo === "recuperacao"),
    JSON.stringify({ spare, planos: s1.planosIndividuais }));

  // 2) Delegar.
  await v2.click(".tr-delegate");
  await v2.waitForFunction(() => document.querySelector(".tr-delegate")?.getAttribute("aria-checked") === "true", null, { timeout: 15000 });
  const sub2 = await v2.textContent(".tr-delegate .row-sub");
  const s2 = await serverCareer(v2);
  check("2) 'Delegar à comissão' liga, grava e mostra o esquema da semana:", s2.treinoDelegado === true && /^Esta semana: /.test(sub2), JSON.stringify({ sub2, d: s2.treinoDelegado }));

  // 3) Plano individual de atributo.
  await v2.goto(base + `/treino/individual?id=${encodeURIComponent(ids.other)}`, { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".ti-opt", { timeout: 15000 });
  await at360("individual");
  await v2.click(".ti-opt:nth-child(2)");
  await v2.waitForSelector(".sheet-opt", { timeout: 10000 });
  const attr = await v2.textContent(".sheet-opt span");
  await v2.click(".sheet-opt");
  await v2.click(".cal-foot .cta");
  await v2.waitForSelector(".pr-ok", { timeout: 15000 });
  const s3 = await serverCareer(v2);
  const p3 = s3.planosIndividuais && s3.planosIndividuais[ids.other];
  check("3) Plano individual: treino específico de um atributo gravado:", !!p3 && p3.tipo === "atributo" && !!p3.atributo, JSON.stringify({ attr, p3 }));

  // 4) Desenhos.
  await v2.goto(base + "/escalacao?fase=com", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".lu-phases", { timeout: 15000 });
  const tabs = await v2.$$eval(".lu-phase", (a) => a.map((x) => x.textContent));
  await v2.click(".lu-form-btn");
  await v2.waitForSelector(".sheet-opt", { timeout: 10000 });
  await v2.click('.sheet-opt:has-text("3-2-5")');
  await v2.waitForFunction(() => /3-2-5/.test(document.querySelector("#lu-form-val")?.textContent || ""), null, { timeout: 15000 });
  const rows = await v2.evaluate(() => { const ys = {}; document.querySelectorAll(".lu-pitch .lu-slot").forEach((s) => { ys[s.style.top] = (ys[s.style.top] || 0) + 1; }); return Object.entries(ys).sort((a, b) => parseFloat(a[0]) - parseFloat(b[0])).map(([, n]) => n); });
  const effect = await v2.textContent(".lu-effect");
  await at360("com-bola");
  const s4 = await serverCareer(v2);
  check("4) Escalação em três desenhos: 'Com bola' 3-2-5 gravado e campo com linhas 5-2-3-1:",
    tabs.join("|") === "Formação|Com bola|Sem bola" && s4.taticaFases && s4.taticaFases.comBola === "3-2-5" && rows.join("-") === "5-2-3-1" && /^Ataque /.test(effect),
    JSON.stringify({ tabs, fases: s4.taticaFases, rows, effect }));

  // 5) Instruções individuais.
  await v2.goto(base + "/tatica/individual", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".wk-sec .pr-row", { timeout: 15000 });
  await at360("instrucoes");
  const rowIdx = await v2.$$eval(".wk-sec .pr-row", (b) => b.findIndex((x) => /Defensor/.test(x.textContent)));
  await v2.click(`.wk-sec .pr-row >> nth=${rowIdx}`);
  await v2.waitForSelector('.sheet-opt:has-text("Ultrapassar pelo lado")', { timeout: 10000 });
  await v2.click('.sheet-opt:has-text("Ultrapassar pelo lado")');
  await v2.waitForSelector(".pr-ok", { timeout: 15000 });
  const s5 = await serverCareer(v2);
  check("5) Instrução individual gravada para um defensor:", Object.values(s5.instrucoesIndividuais || {}).includes("ultrapassar"), JSON.stringify(s5.instrucoesIndividuais));

  check("6) 360 px sem rolagem horizontal e alvos ≥ 44 px (Treino, Plano individual, Com bola, Instruções):",
    Object.values(sizes).every((s) => s.overflow <= 0 && s.small.length === 0), JSON.stringify(sizes));

  await browser.close();
})();
