// NEGOCIAR-001 (06/12/2026) — Perfil do jogador: "Negociar com o jogador"
// no lugar de "Ver escalação", com a folha de três opções (Renovar contrato
// quando elegível, Colocar à venda, Disponível para empréstimo), e as
// marcações "À venda" / "Empréstimo" na linha do Elenco. Pela UI da v2.
//  1) Reserva fora do último ano: Renovar desligado com o motivo; ligar
//     "Disponível para empréstimo" grava e a linha do Elenco ganha "Empréstimo".
//  2) "Colocar à venda" → Anunciar: anúncio gravado; a folha mostra "À venda"
//     e a linha do Elenco ganha "À venda".
//  3) Último ano de contrato: "Renovar contrato" abre a proposta de renovação.
//  4) Jogador da base: venda e empréstimo desligados (só elenco principal).
//  5) 360 px sem rolagem horizontal; sem erro na página.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, noMotor, saveNoServidor } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  const base = "http://localhost:8787";
  await newCareer(page, `v2ng${Date.now()}@teste.com`);

  const fx = await noMotor(page, (M) => {
    const C = M.CAREER;
    const principal = C.squad.filter((p) => p.origin === "principal" && p.group !== "G");
    // O de menor overall: os melhores podem recusar o empréstimo (isLoanOutRefused).
    const reserva = [...principal].sort((x, y) => x.overall - y.overall)[0];
    reserva.contractUntil = C.seasonYear + 2; reserva.loanListed = false;
    const fim = principal.find((p) => p.id !== reserva.id);
    fim.contractUntil = C.seasonYear;
    const jovem = C.squad.find((p) => p.origin === "base");
    return M.persistir().then(() => ({ reserva: reserva.id, fim: fim.id, jovem: jovem && jovem.id }));
  });

  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (e) => erros.push(e.message));
  const perfil = async (id) => {
    await v2.goto(`${base}/elenco/jogador?id=${encodeURIComponent(id)}`, { waitUntil: "domcontentloaded" });
    await v2.waitForSelector(".pf-hero", { timeout: 20000 });
  };
  const abrir = async () => {
    await v2.click(".pf-foot button.cta");
    await v2.waitForSelector("#ng-t", { timeout: 10000 });
  };
  const linhas = () => v2.evaluate(() => [...document.querySelectorAll(".ng-row")].map((r) => ({
    t: r.querySelector(".row-title").textContent, s: r.querySelector(".row-sub").textContent,
    off: r.getAttribute("aria-disabled") === "true", on: r.getAttribute("aria-checked"),
  })));
  const tagsNoElenco = async (id) => {
    await v2.goto(`${base}/elenco`, { waitUntil: "domcontentloaded" });
    await v2.waitForSelector(".sq-row", { timeout: 20000 });
    return v2.evaluate((id) => [...document.querySelectorAll(`.sq-row[href$="id=${encodeURIComponent(id)}"] .sq-tag`)].map((t) => t.textContent), id);
  };

  // 1) Reserva: Renovar desligado; empréstimo liga.
  await perfil(fx.reserva);
  const cta = await v2.textContent(".pf-foot .cta");
  await abrir();
  const l1 = await linhas();
  await v2.click(".ng-loan");
  await v2.waitForFunction(() => document.querySelector(".ng-loan")?.getAttribute("aria-checked") === "true", null, { timeout: 15000 });
  const s1 = await saveNoServidor(page);
  const t1 = await tagsNoElenco(fx.reserva);
  check("1) 'Negociar com o jogador' no lugar de 'Ver escalação'; Renovar desligado fora do último ano; 'Disponível para empréstimo' grava e o Elenco marca 'Empréstimo':",
    cta === "Negociar com o jogador" && l1.length === 3 && l1[0].t === "Renovar contrato" && l1[0].off && /último ano/.test(l1[0].s)
      && l1[1].t === "Colocar à venda" && !l1[1].off && l1[2].t === "Disponível para empréstimo" && l1[2].on === "false"
      && s1.squad.find((p) => p.id === fx.reserva).loanListed === true && JSON.stringify(t1) === JSON.stringify(["Empréstimo"]),
    JSON.stringify({ cta, l1, t1 }));

  // 2) Colocar à venda → Anunciar.
  await perfil(fx.reserva);
  await abrir();
  await v2.click('.ng-row:has-text("Colocar à venda")');
  await v2.waitForSelector("#ls-t", { timeout: 10000 });
  await v2.click('[role="dialog"] .cta');
  await v2.waitForFunction(() => !document.querySelector("#ls-t"), null, { timeout: 15000 });
  const ok2 = await v2.textContent(".pf-camisa-ok").catch(() => "");
  await abrir();
  const l2 = await linhas();
  const s2 = await saveNoServidor(page);
  const t2 = await tagsNoElenco(fx.reserva);
  check("2) 'Colocar à venda' → Anunciar: anúncio gravado, a folha mostra 'À venda' e o Elenco marca 'À venda' e 'Empréstimo':",
    (s2.pendingListings || []).some((x) => String(x.playerId) === String(fx.reserva)) && /à venda/.test(ok2) && l2[1].t === "À venda"
      && JSON.stringify(t2) === JSON.stringify(["À venda", "Empréstimo"]), JSON.stringify({ ok2, l2, t2 }));

  // 3) Último ano: Renovar abre a proposta.
  await perfil(fx.fim);
  await abrir();
  const l3 = await linhas();
  await v2.click('.ng-row:has-text("Renovar contrato")');
  await v2.waitForSelector("#rn-t", { timeout: 10000 });
  check("3) Último ano de contrato: 'Renovar contrato' ligado abre a proposta de renovação:", !l3[0].off, JSON.stringify(l3));

  // 4) Base: venda e empréstimo desligados.
  if (fx.jovem) {
    await perfil(fx.jovem);
    await abrir();
    const l4 = await linhas();
    check("4) Jogador da base: venda e empréstimo desligados ('Só jogadores do elenco principal.'):",
      l4[1].off && l4[2].off && /elenco principal/.test(l4[1].s), JSON.stringify(l4));
  } else check("4) (sem jogador da base nesta carreira)", true, "");

  // 5) 360 px.
  await v2.setViewportSize({ width: 360, height: 780 });
  const a = await v2.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - innerWidth,
    small: [...document.querySelectorAll(".sheet a, .sheet button")].filter((el) => { const r = el.getBoundingClientRect(); return r.height && r.height < 44; }).map((el) => el.className),
  }));
  check("5) 360 px sem rolagem horizontal, alvos da folha ≥ 44 px e sem erro na página:", a.overflow <= 0 && a.small.length === 0 && erros.length === 0, JSON.stringify({ a, erros }));

  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
