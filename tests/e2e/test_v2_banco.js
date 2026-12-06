// BANCO-001 (06/12/2026) — empréstimo bancário pela UI da v2 (Finanças →
// Empréstimo bancário, /financas/banco). Regras B1–B10 (motor/banco.js).
//  1) Caixa saudável: Finanças sem a linha; /financas/banco sem oferta.
//  2) Caixa negativo: a linha aparece; oferta com juros de 3% e o mínimo
//     cobrindo o negativo; a prévia mostra parcela, juros e total.
//  3) Confirmar: valor no caixa, empréstimo e parcela mensal no save,
//     lançamento "Banco" no extrato, notícia e notificação.
//  4) B7: o caixa para contratar não inclui o dinheiro do banco.
//  5) B5: no fechamento do mês a parcela sai e é numerada ("parcela 1 de 12").
//  6) B6: "Quitar agora" paga o saldo devedor, acaba com as parcelas e o
//     banco volta a oferecer. 360 px e sem erro na página.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, noMotor, saveNoServidor } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  const base = "http://localhost:8787";
  await newCareer(page, `v2bk${Date.now()}@teste.com`);
  const caixa = (v) => noMotor(page, (M, v) => { M.CAREER.finances.cash = v; return M.persistir().then(() => ({ cal: !!(M.CAREER.calendar && M.CAREER.calendar.weeks) })); }, v);

  const v2 = await ctx.newPage();
  const erros = [];
  v2.on("pageerror", (e) => erros.push(e.message));
  const abrir = async (path, sel) => { await v2.goto(base + path, { waitUntil: "domcontentloaded" }); await v2.waitForSelector(sel, { timeout: 20000 }); };

  // 1) Caixa saudável.
  await caixa(50_000_000);
  await abrir("/financas", ".fn-cash");
  const linha1 = await v2.locator(".fn-bank").count();
  await abrir("/financas/banco", ".wk-sec");
  const sem1 = await v2.textContent("#bk-n").catch(() => null);
  check("1) Caixa saudável: Finanças sem 'Empréstimo bancário' e o banco sem oferta:", linha1 === 0 && sem1 === "Sem oferta agora", JSON.stringify({ linha1, sem1 }));

  // 2) Caixa negativo: oferta e prévia.
  const cal = await caixa(-1_250_000);
  await abrir("/financas", ".fn-cash");
  const sub2 = await v2.textContent(".fn-bank .row-sub").catch(() => null);
  await v2.click(".fn-bank");
  await v2.waitForSelector("#bk-o", { timeout: 20000 });
  const oferta = await v2.evaluate(() => Object.fromEntries([...document.querySelectorAll(".wk-item")].map((i) => [i.querySelector("dt").textContent, i.querySelector("dd").textContent])));
  await v2.fill("#bk-mil", "1300");
  await v2.click('[role="radio"]:has-text("12 meses")');
  await v2.waitForSelector("#bk-p", { timeout: 5000 });
  const previa = await v2.evaluate(() => Object.fromEntries([...document.querySelectorAll("#bk-p ~ dl .wk-item, section:has(#bk-p) .wk-item")].map((i) => [i.querySelector("dt").textContent, i.querySelector("dd").textContent])));
  check("2) Caixa negativo: linha 'Caixa no vermelho…', juros de 3% ao mês, mínimo cobre o negativo; prévia com parcela, juros e total:",
    cal.cal && /^Caixa no vermelho/.test(sub2 || "") && oferta["Juros"] === "3% ao mês" && /^R\$ 1[,.]3/.test(oferta["Valor"] || "")
      && previa["Parcela mensal"] && previa["Juros no total"] && previa["Total a pagar"], JSON.stringify({ sub2, oferta, previa }));

  // 3) Confirmar.
  await v2.click(".cal-foot .cta");
  await v2.waitForSelector("#bk-c", { timeout: 5000 });
  await v2.click('[role="alertdialog"] .cta');
  await v2.waitForSelector("#bk-a", { timeout: 20000 });
  const s3 = await saveNoServidor(page);
  const e3 = s3.emprestimoBancario || {};
  const p3 = (s3.parcelasMensais || []).find((p) => p.banco) || {};
  check("3) Confirmar: R$ 1,3 mi no caixa (fica em +50 mil), empréstimo de 12 meses a 3%, parcela mensal, extrato 'Banco', notícia e notificação:",
    s3.finances.cash === 50_000 && e3.valor === 1_300_000 && e3.meses === 12 && e3.taxa === 0.03 && p3.meses === 12 && p3.valor === e3.parcela
      && (s3.financeLedger || [])[0].type === "banco" && (s3.newsFeed || []).some((n) => n.type === "banco") && (s3.notifications || []).some((n) => n.type === "banco"),
    JSON.stringify({ cash: s3.finances.cash, e3, p3, ledger: (s3.financeLedger || [])[0] }));

  // 4) B7: caixa para contratar.
  const cap = await noMotor(page, async (M) => { const banco = await import("/js/motor/banco.js"); return { caixa: M.CAREER.finances.cash, compras: banco.caixaParaCompras(M.CAREER), tecnico: M.semana.estadoFinanceiroDoTecnico ? (M.CAREER.economia ? M.semana.estadoFinanceiroDoTecnico(M.CAREER).caixa : null) : null }; });
  check("4) B7: o caixa para contratar desconta o dinheiro do banco:", cap.compras === cap.caixa - 1_300_000 && (cap.tecnico == null || cap.tecnico === cap.compras), JSON.stringify(cap));

  // 5) B5: fechamento do mês.
  const m5 = await noMotor(page, (M) => { const antes = M.CAREER.finances.cash; M.semana.pagarParcelasMensais(M.CAREER, "março"); return M.persistir().then(() => ({ antes, depois: M.CAREER.finances.cash, pagas: M.CAREER.emprestimoBancario.pagas, meses: M.CAREER.parcelasMensais.find((p) => p.banco).meses, label: M.CAREER.financeLedger[0].label })); });
  check("5) Fechamento do mês: a parcela sai do caixa (mesmo baixo), conta 1 de 12 e o extrato diz 'parcela 1 de 12':",
    m5.antes - m5.depois === e3.parcela && m5.pagas === 1 && m5.meses === 11 && /parcela 1 de 12/.test(m5.label), JSON.stringify(m5));

  // 6) Quitar.
  await caixa(5_000_000);
  await abrir("/financas/banco", "#bk-a");
  const saldo = await v2.evaluate(() => [...document.querySelectorAll(".wk-item")].find((i) => /Saldo/.test(i.querySelector("dt").textContent)).querySelector("dd").textContent);
  await v2.click(".cal-foot .cta");
  await v2.waitForSelector("#bk-q", { timeout: 5000 });
  await v2.click('[role="alertdialog"] .cta');
  await v2.waitForSelector("#bk-n, #bk-o", { timeout: 20000 });
  const s6 = await saveNoServidor(page);
  const quitado = 5_000_000 - s6.finances.cash;
  await v2.setViewportSize({ width: 360, height: 780 });
  const a = await v2.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth }));
  check("6) Quitar agora: paga o saldo devedor (menos que as 11 parcelas), as parcelas acabam e o banco volta a oferecer; 360 px; sem erro:",
    !s6.emprestimoBancario && !(s6.parcelasMensais || []).some((p) => p.banco) && quitado > 0 && quitado < e3.parcela * 11
      && (s6.financeLedger || [])[0].type === "banco" && a.overflow <= 0 && erros.length === 0, JSON.stringify({ saldo, quitado, a, erros }));

  await browser.close();
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
