// POSICOES-001 (21/12/2026): posição natural + secundárias.
//   1) Derivação: determinística pelo id, natural dentro do setor do grupo,
//      0 a 2 secundárias válidas (sem repetir a natural, nunca GOL).
//   2) Distribuição: todas as posições aparecem com peso razoável.
//   3) Rendimento na vaga: natural 100%, secundária 95%, mesmo setor 88%,
//      outro setor 75%, gol 40%; ALA D é lateral numa vaga de defesa e meia
//      numa de meio; o fatorDePosicao da tática aceita vaga e grupo antigo.
//   4) Migração: posicoesExtras (por grupo) vira secundária e some; o
//      gravado não muda quando os atributos mudam; idempotente.
//   5) Aprender posição: no máximo 3 secundárias, nunca GOL, nem goleiro.
//   6) Escalação automática: põe lateral direito na vaga de lateral direito
//      e não escala um zagueiro de ponta quando há ponta no elenco.
// Uso: node tests/unit/test_motor_posicoes.js
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");
const ROOT = path.resolve(__dirname, "../..");
globalThis.window = globalThis;

let n = 0, failed = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 8).join("\n   ")}`); }
}
const imp = (m) => import(pathToFileURL(path.join(ROOT, "public/js/motor", m)).href);

(async () => {
  const P = await imp("posicoes.js");
  const TF = await imp("taticafases.js");
  const V = await imp("virada.js");
  const E = await imp("estado.js");
  const { FORMATIONS } = await imp("fechamento.js");
  const atleta = (id, group, extra = {}) => ({ id, name: "J" + id, group, overall: 70, age: 25, status: "ok", origin: "principal", ...extra });
  const universo = [];
  for (const g of ["G", "D", "M", "F"]) for (let i = 0; i < 600; i++) universo.push(atleta(`${g}${i}x`, g));

  await check("Derivação determinística, natural no setor do grupo, 0–2 secundárias válidas", () => {
    for (const p of universo) {
      const a = P.derivar(p);
      const b = P.derivar({ ...p });
      assert.deepStrictEqual(a, b, p.id);
      assert.strictEqual(P.SETOR[a.natural], p.group, p.id);
      assert.ok(a.secundarias.length <= 2, p.id);
      assert.ok(!a.secundarias.includes(a.natural) && !a.secundarias.includes("GOL"), p.id);
      assert.strictEqual(new Set(a.secundarias).size, a.secundarias.length, p.id);
      if (p.group === "G") assert.deepStrictEqual(a, { natural: "GOL", secundarias: [] });
    }
  });

  await check("Distribuição: cada posição de linha tem pelo menos 10% do seu setor; há atletas com 0, 1 e 2 secundárias", () => {
    const conta = {}, sec = [0, 0, 0];
    for (const p of universo) { const x = P.derivar(p); conta[x.natural] = (conta[x.natural] || 0) + 1; if (p.group !== "G") sec[x.secundarias.length]++; }
    for (const [setor, lista] of Object.entries(P.POSICOES_DO_SETOR)) {
      if (setor === "G") continue;
      for (const pos of lista) assert.ok((conta[pos] || 0) >= 60, `${pos}: ${conta[pos]}`);
    }
    assert.ok(sec.every((k) => k > 100), JSON.stringify(sec));
  });

  await check("Rendimento na vaga: 100 / 95 / 88 / 75 / 40, ALA conforme a linha, tática com vaga e grupo", () => {
    const ld = atleta("a", "D", { posicao: "LD", posicoesSec: ["MD"] });
    assert.strictEqual(P.fatorNaVaga(ld, ["D", "LAT D"]), 1);
    assert.strictEqual(P.fatorNaVaga(ld, ["M", "MEIA D"]), 0.95);
    assert.strictEqual(P.fatorNaVaga(ld, ["D", "LAT E"]), 0.88);
    assert.strictEqual(P.fatorNaVaga(ld, ["D", "ZAG"]), 0.88);
    assert.strictEqual(P.fatorNaVaga(ld, ["F", "CENTROAV."]), 0.75);
    assert.strictEqual(P.fatorNaVaga(ld, ["G", "GOL"]), 0.4);
    assert.strictEqual(P.posicaoDaVaga(["D", "ALA D"]), "LD");
    assert.strictEqual(P.posicaoDaVaga(["M", "ALA D"]), "MD");
    assert.strictEqual(P.posicaoDaVaga(["M", "ALA E"]), "ME");
    assert.deepStrictEqual(["natural", "secundaria", "improvisado", "fora"], [["D", "LAT D"], ["M", "MEIA D"], ["D", "ZAG"], ["F", "ATA"]].map((v) => P.encaixe(ld, v)));
    // Toda vaga de toda formação vira uma posição do setor certo.
    for (const [f, vagas] of Object.entries(FORMATIONS)) for (const v of vagas) assert.strictEqual(P.SETOR[P.posicaoDaVaga(v)], v[0], `${f} ${v}`);
    assert.strictEqual(TF.fatorDePosicao(ld, ["D", "LAT D"]), 1);
    assert.strictEqual(TF.fatorDePosicao(ld, "F"), 0.75);
  });

  await check("Migração: posicoesExtras vira secundária, o gravado não muda com os atributos, idempotente", () => {
    const p = atleta("m1", "D", { posicoesExtras: ["M"] });
    assert.strictEqual(P.garantir(p), true);
    assert.ok(P.POSICOES_DO_SETOR.D.includes(p.posicao));
    assert.ok(p.posicoesSec.includes("MC"));
    assert.ok(!("posicoesExtras" in p));
    const antes = JSON.stringify([p.posicao, p.posicoesSec]);
    assert.strictEqual(P.garantir(p), false);
    p.at = new Array(32).fill(99);
    assert.strictEqual(JSON.stringify([P.posicoesDe(p).natural, P.posicoesDe(p).secundarias]), antes);
    const elenco = [atleta("m2", "F"), atleta("m3", "G"), { ...p }];
    assert.strictEqual(P.garantirElenco(elenco), 2);
    assert.strictEqual(elenco[1].posicao, "GOL");
    assert.strictEqual(P.garantirElenco(elenco), 0);
    assert.strictEqual(P.garantir(null), false);
  });

  await check("Aprender posição: até 3 secundárias, nunca GOL nem goleiro, nem a que já joga; 6 semanas até 23 anos, 10 depois", () => {
    const p = atleta("l1", "M", { posicao: "MC", posicoesSec: [] });
    assert.strictEqual(P.podeAprender(p, "MC"), false);
    assert.strictEqual(P.podeAprender(p, "GOL"), false);
    assert.strictEqual(P.podeAprender(atleta("g", "G"), "ZAG"), false);
    for (const pos of ["VOL", "MD", "PD"]) assert.strictEqual(P.aprender(p, pos), true, pos);
    assert.deepStrictEqual(p.posicoesSec, ["VOL", "MD", "PD"]);
    assert.strictEqual(P.podeAprender(p, "ME"), false);
    assert.strictEqual(P.aprender(p, "ME"), false);
    assert.strictEqual(P.semanasParaAprender(21), 6);
    assert.strictEqual(P.semanasParaAprender(24), 10);
  });

  await check("Escalação automática respeita a posição (4-3-3 com laterais e pontas no elenco)", () => {
    const pos = ["GOL", "GOL", "LD", "LE", "ZAG", "ZAG", "ZAG", "VOL", "MC", "MC", "MD", "PD", "PE", "CA", "CA"];
    const sq = pos.map((x, i) => atleta("e" + i, P.SETOR[x], { posicao: x, posicoesSec: [], overall: x === "ZAG" ? 80 : 70 }));
    const antes = E.LACUNAS.foraDePosicao;
    E.LACUNAS.foraDePosicao = true;
    try {
      const vagas = FORMATIONS["4-3-3"];
      const { starters } = V.autoLineup(sq, "4-3-3");
      const porId = Object.fromEntries(sq.map((p) => [p.id, p]));
      vagas.forEach((v, i) => assert.strictEqual(P.encaixe(porId[starters[i]] || starters[i], v), "natural", `${v[1]} → ${JSON.stringify(starters[i])}`));
    } finally { E.LACUNAS.foraDePosicao = antes; }
  });

  await check("POSICOES-002: 1 PE (67) e 2 CA (70): o PE joga na ponta e um CA vai para o banco (escalação, completar e comissão usam a mesma nota)", async () => {
    const Esc = await imp("escalacao.js");
    const base = ["GOL", "GOL", "LD", "LE", "ZAG", "ZAG", "ZAG", "VOL", "MC", "MC", "MD", "ME", "PD"];
    const mk = (sec) => [...base.map((x, i) => atleta("b" + i, P.SETOR[x], { posicao: x, posicoesSec: [], overall: 68 })),
      atleta("pe", "F", { posicao: "PE", posicoesSec: [], overall: 67 }),
      atleta("ca1", "F", { posicao: "CA", posicoesSec: [], overall: 70 }),
      atleta("ca2", "F", { posicao: "CA", posicoesSec: sec, overall: 70 })];
    const vagas = FORMATIONS["4-3-3"];
    const iPE = vagas.findIndex((v) => v[1] === "PONTA E");
    const antes = E.LACUNAS.foraDePosicao;
    E.LACUNAS.foraDePosicao = true;
    try {
      for (const sec of [[], ["PE"]]) {
        const { starters, bench } = V.autoLineup(mk(sec), "4-3-3");
        assert.strictEqual(starters[iPE], "pe", `secundárias do CA: ${sec}`);
        assert.strictEqual(starters.filter((x) => x === "ca1" || x === "ca2").length, 1);
        assert.ok(bench.includes("ca1") || bench.includes("ca2"));
      }
      // Completar: a vaga da ponta esquerda vazia vai para o ponta, não para o CA de overall maior.
      const sq = mk(["PE"]);
      const l = V.autoLineup(sq, "4-3-3");
      const lineup = { formation: "4-3-3", starters: l.starters.map((x, i) => (i === iPE ? null : x)), bench: l.bench.filter((x) => x !== "pe") };
      const r = Esc.completarEscalacao(lineup, sq, 1, vagas, P);
      assert.strictEqual(r.lineup.starters[iPE], "pe");
      // Nota: natural 67 + 2 > CA com PE secundária 70 x 0,95 + 1.
      assert.ok(P.notaNaVaga(sq.find((p) => p.id === "pe"), vagas[iPE]) > P.notaNaVaga(sq.find((p) => p.id === "ca2"), vagas[iPE]));
    } finally { E.LACUNAS.foraDePosicao = antes; }
  });

  console.log(`${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
