// CAMPO-001 (adendo de 03/12/2026): o treinador escolhe o número da camisa
// na ficha do jogador (v2). Pela UI real: todo atleta do elenco já tem
// número antes do primeiro jogo; número livre entra; número ocupado troca
// os dois atletas; a escolha fica no save e sobrevive à recarga; com a
// partida em andamento o motor recusa; 360 px sem rolagem lateral.
const { chromium } = require("playwright-core");
const { check } = require("./_check");
const { newCareer, noMotor, saveNoAparelho } = require("./_v2_carreira");

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH || undefined, headless: true, args: ["--host-resolver-rules=MAP fonts.googleapis.com 127.0.0.1,MAP fonts.gstatic.com 127.0.0.1"] });
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 } });
  const page = await ctx.newPage();
  page.on("dialog", (d) => d.dismiss());
  page.on("pageerror", (err) => console.log("PAGE ERROR:", err.message));
  const base = "http://localhost:8787";

  await newCareer(page, `v2cam${Date.now()}@teste.com`);
  const fx = await noMotor(page, (M) => {
    const sq = M.CAREER.squad;
    const ok = sq.every((p) => Number.isInteger(p.camisa) && p.camisa > 0) && new Set(sq.map((p) => p.camisa)).size === sq.length;
    const usados = new Set(sq.map((p) => p.camisa));
    let livre = 1; while (usados.has(livre)) livre++;
    const [a, b] = sq;
    return { ok, total: sq.length, livre, a: { id: a.id, camisa: a.camisa }, b: { id: b.id, camisa: b.camisa, nome: b.name } };
  });
  check("1) Antes do primeiro jogo, todo o elenco (com a base) já tem número único:", fx.ok, JSON.stringify(fx));

  // 2) Ficha do jogador A → Trocar número → número livre.
  await page.goto(`${base}/elenco/jogador?id=${encodeURIComponent(fx.a.id)}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".pf-camisa-btn", { timeout: 15000 });
  const antes = await page.textContent(".pf-camisa");
  await page.click(".pf-camisa-btn");
  await page.waitForSelector(".sh-grid");
  const grade = await page.evaluate(() => ({
    n: document.querySelectorAll(".sh-num").length,
    ocupados: document.querySelectorAll(".sh-num.is-taken").length,
    lateral: document.documentElement.scrollWidth > window.innerWidth,
  }));
  check("2) A folha mostra 1–99, os números com dono marcados, sem rolagem lateral em 360 px:",
    grade.n === 99 && grade.ocupados === Math.min(fx.total - 1, 98) && !grade.lateral && antes.includes(`Camisa ${fx.a.camisa}`), JSON.stringify({ grade, antes }));

  await page.click(`.sh-num[aria-label^="${fx.livre},"]`);
  const nota = await page.textContent(".sh-note");
  await page.click(".sh-grid ~ .cta");
  await page.waitForSelector(".pf-camisa-ok", { timeout: 10000 });
  await page.waitForFunction((n) => document.querySelector(".pf-camisa").textContent.includes(`Camisa ${n}`), fx.livre, { timeout: 10000 });
  check("3) Número livre: a nota diz 'livre', a ficha passa a mostrar a nova camisa:", /livre/.test(nota), nota);

  // 4) Número ocupado (o do jogador B): os dois trocam.
  await page.click(".pf-camisa-btn");
  await page.waitForSelector(".sh-grid");
  await page.click(`.sh-num[aria-label^="${fx.b.camisa},"]`);
  const nota2 = await page.textContent(".sh-note");
  const botao = await page.textContent(".sh-grid ~ .cta");
  await page.click(".sh-grid ~ .cta");
  await page.waitForFunction((n) => document.querySelector(".pf-camisa").textContent.includes(`Camisa ${n}`), fx.b.camisa, { timeout: 10000 });
  const depois = await noMotor(page, (M, ids) => M.CAREER.squad.filter((p) => ids.includes(p.id)).map((p) => [p.id, p.camisa]), [fx.a.id, fx.b.id]);
  const m = Object.fromEntries(depois);
  check("4) Número ocupado: a folha avisa a troca ('Trocar os números') e os dois atletas trocam:",
    /Os dois trocam/.test(nota2) && botao === "Trocar os números" && m[fx.a.id] === fx.b.camisa && m[fx.b.id] === fx.livre, JSON.stringify({ nota2, botao, m }));

  // 5) A escolha está no save e sobrevive à recarga (a numeração automática não desfaz).
  await page.waitForTimeout(1500);
  const reg = await saveNoAparelho(page);
  const salvo = reg && reg.save ? Object.fromEntries(reg.save.squad.filter((p) => [fx.a.id, fx.b.id].includes(p.id)).map((p) => [p.id, p.camisa])) : null;
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".pf-camisa", { timeout: 15000 });
  const recarga = await page.textContent(".pf-camisa");
  check("5) A escolha fica no save e aparece igual depois de recarregar:",
    salvo && salvo[fx.a.id] === fx.b.camisa && salvo[fx.b.id] === fx.livre && recarga.includes(`Camisa ${fx.b.camisa}`), JSON.stringify({ salvo, recarga }));

  // 6) Com a partida em andamento, o motor recusa a troca.
  const r = await noMotor(page, async (M, id) => {
    const antes = M.estado.partidaAtual();
    M.estado.definirPartida({ finished: false });
    const res = await M.ponte.executar("definirCamisa", id, 77);
    M.estado.definirPartida(antes);
    return res;
  }, fx.a.id);
  check("6) Partida em andamento: 'partida-em-andamento', nada muda:", r && r.ok === false && r.motivo === "partida-em-andamento", JSON.stringify(r));

  await browser.close();
  process.exit(process.exitCode || 0);
})().catch((e) => { console.error(e); process.exit(1); });
