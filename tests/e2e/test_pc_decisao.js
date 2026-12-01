// PC-005 — TL Player (Primeiro Contrato): decisão de carreira na janela.
// Joga pela tela do próprio app até a primeira janela e confere:
//  1) A comparação abre direto, com um ou dois clubes, sem seleção e sem
//     clube repetido; o header continua só com o símbolo T.
//  2) Com três ou mais opções, o seletor da coluna abre em painel inferior,
//     marca o clube da coluna, bloqueia o da outra ("Já na comparação") e a
//     troca atualiza só aquela coluna.
//  3) Selecionar uma coluna mostra a ação primária certa ("Aceitar proposta
//     do …" ou "Continuar no …") e, quando elegível, "Negociar com o …".
//  4) PC-008: sem confirmação; o contrato do clube atual é escolhido na
//     coluna, a consequência aparece na tela e selecionar não grava.
//  5) O botão principal grava a decisão uma vez e a carreira avança.
const { chromium } = require("playwright-core");
const { check } = require("./_check");

const base = "http://localhost:8787";

const lerSave = (page) => page.evaluate(() => new Promise((ok) => {
  const r = indexedDB.open("touchline-primeiro-contrato");
  r.onsuccess = () => {
    try {
      const g = r.result.transaction("carreiras").objectStore("carreiras").get("atual");
      g.onsuccess = () => ok(g.result ? { fase: g.result.fase, janelas: g.result.decisoes.filter((d) => d.tipo === "janela").length } : null);
      g.onerror = () => ok(null);
    } catch { ok(null); }
  };
  r.onerror = () => ok(null);
}));

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true });
  const page = await browser.newPage({ viewport: { width: 360, height: 780 } });
  const erros = [];
  page.on("pageerror", (err) => erros.push(err.message));
  const btn = (nome) => page.getByRole("button", { name: nome, exact: true }).first();

  await page.goto(`${base}/primeiro-contrato`);
  await page.waitForSelector("h1");
  await btn("Nova carreira").click();
  await btn("Escolher posição").click();
  await page.getByRole("radio", { name: "Centroavante", exact: true }).click();
  await btn("Escolher clube").click();
  await page.fill("input[type=search]", "crb");
  await page.getByRole("radio", { name: /CRB/ }).first().click();
  await btn("Ver proposta").click();
  await btn("Assinar contrato").click();
  await page.waitForSelector("text=Sua temporada");

  // Joga até a primeira janela (decisões da temporada: primeira resposta).
  let chegou = false;
  for (let i = 0; i < 300 && !chegou; i++) {
    if (await page.locator(".cmp").count()) { chegou = true; break; }
    if (await btn("Abrir janela").count()) await btn("Abrir janela").click();
    else if (await btn("Ir à próxima decisão").count()) await btn("Ir à próxima decisão").click();
    else if (await page.getByRole("button", { name: /^(Iniciar|Continuar) temporada$/ }).count()) await page.getByRole("button", { name: /^(Iniciar|Continuar) temporada$/ }).click();
    else if (await page.locator(".opcoes .opcao").count()) { await page.locator(".opcoes .opcao").first().click(); await page.getByRole("button", { name: /^Confirmar/ }).first().click(); }
    else if (await btn("Ver convocação").count()) await btn("Ver convocação").click();
    else if (await btn("Continuar").count()) await btn("Continuar").click();
    await page.waitForTimeout(80);
  }
  check("0) chegou à janela pela tela:", chegou);

  const nomes = () => page.locator(".cmp-nome").allTextContents();
  const cols = await nomes();
  const header = await page.evaluate(() => { const h = document.querySelector("header"); return h.children.length === 1 && /simbolo-t\.webp$/.test(h.querySelector("img").getAttribute("src")); });
  check("1) comparação direta, 1 ou 2 clubes distintos, sem seleção; header oficial:",
    cols.length >= 1 && cols.length <= 2 && new Set(cols).size === cols.length && (await page.locator(".cmp-col--sel").count()) === 0 && (await page.locator(".cmp-dica").count()) === 1 && header, cols.join(" × "));

  const trocar = page.locator(".cmp-trocar");
  if (await trocar.count()) {
    await trocar.nth(1).click();
    await page.waitForSelector(".painel");
    const itens = await page.locator(".seletor-item").evaluateAll((xs) => xs.map((x) => ({ marcado: x.getAttribute("aria-checked") === "true", bloqueado: x.disabled, estado: x.querySelector(".seletor-estado")?.textContent ?? "" })));
    check("2) seletor: clube da coluna marcado, o da outra bloqueado:",
      itens.length >= 3 && itens.filter((x) => x.marcado).length === 1 && itens.filter((x) => x.bloqueado).length === 1 && itens.some((x) => x.estado === "Já na comparação"), JSON.stringify(itens));
    await page.locator(".seletor-item:not([disabled])[aria-checked=false]").first().click();
    const depois = await nomes();
    check("2) troca só a coluna escolhida:", (await page.locator(".painel").count()) === 0 && depois[0] === cols[0] && depois[1] !== cols[1] && depois[0] !== depois[1], depois.join(" × "));
  } else {
    check("2) duas opções ou menos: sem seletor:", true);
  }

  await page.locator(".cmp-col").first().click();
  const acoes = await page.locator(".acoes .cta").allTextContents();
  const clube = (await nomes())[0];
  check("3) ação primária e negociação da coluna selecionada:",
    (await page.locator(".cmp-col--sel").count()) === 1 && (acoes[0] === `Aceitar proposta do ${clube}` || acoes[0] === `Continuar no ${clube}`) && (acoes.length === 1 || acoes[1] === `Negociar com o ${clube}`), acoes.join(" | "));

  // 4) PC-008: sem tela de confirmação. Selecionar não grava; a escolha do
  // contrato (quando o clube atual tem mais de uma) fica na própria coluna.
  const antes = await lerSave(page);
  const chips = page.locator(".cmp-chip");
  if (await chips.count()) {
    const n = await chips.count();
    await chips.nth(n - 1).click();
    const marcado = await chips.nth(n - 1).getAttribute("aria-checked");
    check("4) contrato escolhido na coluna:", marcado === "true" && (await page.locator(".cmp-col--sel").count()) === 1);
  }
  const consequencia = (await page.locator(".cmp-consequencia").textContent() || "").trim();
  const meio = await lerSave(page);
  check("4) sem painel de confirmação; a consequência aparece na tela e selecionar não grava:",
    (await page.locator(".painel").count()) === 0 && /^Você /.test(consequencia) && meio.fase === "janela" && meio.janelas === antes.janelas, JSON.stringify({ consequencia, meio }));

  await page.locator(".acoes .cta").first().click();
  await page.waitForFunction(() => !document.querySelector(".cmp"), null, { timeout: 10000 }).catch(() => {});
  const fim = await lerSave(page);
  check("5) o botão principal grava uma vez e a carreira avança:", (await page.locator(".cmp").count()) === 0 && fim.fase === "temporada" && fim.janelas === antes.janelas + 1, JSON.stringify(fim));
  check("sem erro de página:", erros.length === 0, erros.join(" | "));
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
