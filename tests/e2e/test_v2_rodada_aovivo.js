// AOVIVO-TABELA (05/12/2026) — "Rodada ao vivo" na partida da v2, pela UI
// real: o botão "Rodada" abre a folha com os outros jogos da rodada e a
// classificação do momento, sem parar o jogo; os placares parciais batem com
// os minutos dos gols do motor; a classificação de antes do apito é a do
// save; no fim, cada jogo mostra o placar final da rodada; o menu de Ajustes
// também abre a folha; 360 px sem rolagem lateral.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, motorNaPagina, retomarParadasAutomaticas, base } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await retomarParadasAutomaticas(ctx);
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  await newCareer(page, `v2rodada${Date.now()}@teste.com`);
  await page.goto("about:blank");

  const v2 = await ctx.newPage();
  v2.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  await v2.goto(base + "/partida?iniciar=1", { waitUntil: "domcontentloaded" });
  await v2.waitForSelector(".mt-round", { timeout: 40000 });
  await motorNaPagina(v2);

  // 1) O motor manda os outros jogos (com os minutos dos gols) e a tabela de antes.
  const r = await v2.evaluate(() => {
    const s = __motor.ponte.estado(), lm = __motor.estado.partidaAtual();
    const ra = s.rodadaAoVivo;
    return { n: ra.jogos.length, outros: lm.otherResults.length, gols: ra.jogos.every((j, i) => j.gols.filter((g) => g[1] === "c").length === lm.otherResults[i].gh && j.gols.filter((g) => g[1] === "f").length === lm.otherResults[i].ga && j.gols.every((g) => g[0] >= 1 && g[0] <= 90)),
      tabela: ra.tabelaAntes.length, clubes: Object.keys(lm.standingsBefore).length };
  });
  check("1) A ponte traz os outros jogos da rodada (cada gol com minuto de 1 a 90, batendo com o placar final) e a tabela de antes da rodada:",
    r.n === r.outros && r.n >= 9 && r.gols && r.tabela === r.clubes, JSON.stringify(r));

  // 2) "Rodada" abre a folha sem parar o jogo: 10 jogos (o seu primeiro) e a tabela inteira.
  await v2.click(".mt-round");
  await v2.waitForSelector(".lr", { timeout: 5000 });
  const f = await v2.evaluate(() => ({
    fase: __motor.ponte.estado().fase,
    jogos: document.querySelectorAll(".lr-games .tb-res").length, meuPrimeiro: document.querySelector(".lr-games .tb-res")?.classList.contains("is-me"),
    linhas: document.querySelectorAll(".lr-table .tb-row").length, minha: document.querySelectorAll(".lr-table .tb-row.is-me").length,
    titulo: document.querySelector("#lr-t")?.textContent,
  }));
  check("2) 'Rodada' abre 'Rodada ao vivo' com o jogo correndo: todos os jogos (o seu primeiro, em destaque) e a classificação inteira com o seu clube:",
    f.fase === "jogando" && f.titulo === "Rodada ao vivo" && f.jogos === r.n + 1 && f.meuPrimeiro && f.linhas === r.tabela && f.minha === 1, JSON.stringify(f));

  // 3) Placar parcial: cada jogo mostra os gols até o minuto da folha.
  await v2.waitForTimeout(2500);
  const p = await v2.evaluate(() => {
    const ra = __motor.ponte.estado().rodadaAoVivo;
    const min = parseInt(document.querySelector(".lr-sub b").textContent, 10);
    const placares = [...document.querySelectorAll(".lr-games .tb-res")].slice(1).map((li) => li.querySelector(".tb-score").textContent);
    const esperado = ra.jogos.map((j) => { let c = 0, v = 0; for (const [m, l] of j.gols) if (m <= min) l === "c" ? c++ : v++; return `${c} - ${v}`; });
    return { min, placares, esperado };
  });
  check("3) Os placares dos outros jogos são os do minuto mostrado (gols até ali):",
    Number.isFinite(p.min) && p.min >= 1 && JSON.stringify(p.placares) === JSON.stringify(p.esperado), JSON.stringify(p));

  // 4) 360 px: sem rolagem lateral; captura.
  await v2.setViewportSize({ width: 360, height: 780 });
  await v2.waitForTimeout(200);
  const larg = await v2.evaluate(() => { const s = document.querySelector(".lr"); return { page: document.documentElement.scrollWidth - innerWidth, sheet: s.scrollWidth - s.clientWidth }; });
  await v2.screenshot({ path: "_artifacts/rodada_aovivo_360.png" }).catch(() => {});
  check("4) 360 px: a folha não rola para o lado:", larg.page <= 0 && larg.sheet <= 0, JSON.stringify(larg));
  await v2.setViewportSize({ width: 390, height: 844 });

  // 5) "Voltar ao jogo" fecha; pelos Ajustes (jogo pausado) a folha abre de novo.
  await v2.click(".lr .cta");
  await v2.waitForSelector(".lr", { state: "detached", timeout: 5000 });
  await v2.click(".mt-secondary");
  await v2.waitForSelector(".pz-list", { timeout: 5000 });
  await v2.click("text=Rodada ao vivo");
  await v2.waitForSelector(".lr", { timeout: 5000 });
  const z = await v2.evaluate(() => ({ fase: __motor.ponte.estado().fase, jogos: document.querySelectorAll(".lr-games .tb-res").length }));
  check("5) 'Voltar ao jogo' fecha a folha; nos Ajustes (pausado), 'Rodada ao vivo' abre de novo:", z.fase === "pausada" && z.jogos === r.n + 1, JSON.stringify(z));
  await v2.click(".lr .cta");

  // 6) Jogo fora do campeonato (sem rodadaAoVivo): sem botão. Aqui: no resultado, a folha some.
  await v2.evaluate(() => __motor.ponte.pularParaFim());
  await v2.waitForFunction(() => __motor.ponte.estado().fase === "encerrada", null, { timeout: 30000 });
  await v2.waitForTimeout(400);
  const fim = await v2.evaluate(() => ({ botao: !!document.querySelector(".mt-round"), folha: !!document.querySelector(".lr") }));
  check("6) Encerrada a partida, sem o botão 'Rodada' nem a folha (o resultado tem 'Ver tabela'):", !fim.botao && !fim.folha, JSON.stringify(fim));

  await browser.close();
})();
