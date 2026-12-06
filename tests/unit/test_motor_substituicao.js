// SUBST-001 (06/12/2026): substituição obrigatória na lesão e no goleiro
// expulso; goleiro improvisado; a comissão (pular para o fim) e a CPU pela
// mesma regra (public/js/motor/substituicao.js).
// Uso: node tests/unit/test_motor_substituicao.js   (sai com 1 se algo falhar)
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

let failed = 0, n = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); }
}
const J = (id, group, extra = {}) => ({ id, name: `J ${id}`, group, status: "ok", overall: 70, def: 60, atk: 60, ...extra });
// Seu time: goleiro g1, 10 de linha (l1..l10), banco: g2 (goleiro), b1 (D), b2 (M).
function time() {
  const squad = [J("g1", "G"), ...Array.from({ length: 10 }, (_, i) => J(`l${i + 1}`, i < 4 ? "D" : i < 8 ? "M" : "F", { overall: 60 + i, def: 50 + i })), J("g2", "G"), J("b1", "D", { overall: 65 }), J("b2", "M", { overall: 66 })];
  const lineup = { starters: ["g1", ...Array.from({ length: 10 }, (_, i) => `l${i + 1}`)], bench: ["g2", "b1", "b2"] };
  return { squad, lineup, lm: { subsUsed: 0, subsBonus: 0, expulsos: [], events: [] } };
}
const MAX = 5;

(async () => {
  const dir = path.join(__dirname, "..", "..", "public", "js", "motor");
  const S = await import(pathToFileURL(path.join(dir, "substituicao.js")).href);
  const P = await import(pathToFileURL(path.join(dir, "partida.js")).href);
  // A troca de sempre (aovivo.applyLiveSub), sem a carreira.
  const trocar = (t) => (sai, entra) => {
    const i = t.lineup.starters.indexOf(sai);
    if (i < 0) return "fora";
    t.lineup.starters[i] = entra; t.lineup.bench = t.lineup.bench.filter((x) => x !== entra).concat(sai); t.lm.subsUsed++;
    return null;
  };

  await check("Regra ligada; +25% de chance de gol do adversário com goleiro improvisado", () => {
    assert.strictEqual(P.SUBST.ativa, true);
    assert.strictEqual(P.SUBST.goleiroImprovisado, 1.25);
  });
  await check("R1: lesionado em campo é pendência; trocado por um reserva, some", () => {
    const t = time(); t.squad.find((p) => p.id === "l5").status = "contundido";
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), [{ tipo: "lesao", id: "l5", goleiro: false }]);
    trocar(t)("l5", "b2");
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), []);
  });
  await check("R2: sair sem troca só sem substituição (ou sem reserva); depois, a vaga fica vazia", () => {
    const t = time(); t.squad.find((p) => p.id === "l5").status = "contundido";
    assert.strictEqual(S.sairSemTroca(t.lm, t.lineup, t.squad, "l5", MAX), "ainda-pode-trocar");
    t.lm.subsUsed = 5;
    assert.strictEqual(S.sairSemTroca(t.lm, t.lineup, t.squad, "l5", MAX), null);
    assert.deepStrictEqual(t.lm.foraSemTroca, ["l5"]);
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), []);
    assert.strictEqual(S.emCampo(t.lm, t.lineup, t.squad).length, 10);
    // Sem nenhum reserva disponível também vale.
    const u = time(); u.squad.find((p) => p.id === "l6").status = "contundido"; ["g2", "b1", "b2"].forEach((id) => (u.squad.find((p) => p.id === id).status = "contundido"));
    assert.strictEqual(S.sairSemTroca(u.lm, u.lineup, u.squad, "l6", MAX), null);
  });
  await check("R3: goleiro expulso → pendência 'goleiro'; trocar um de linha pelo goleiro reserva resolve", () => {
    const t = time(); t.lm.expulsos = ["g1"];
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), [{ tipo: "goleiro" }]);
    assert.strictEqual(S.opcoes(t.lm, t.lineup, t.squad, MAX).podeTrocarGoleiro, true);
    assert.strictEqual(S.irParaOGol(t.lm, t.lineup, t.squad, "l1", MAX), "ainda-pode-trocar");
    trocar(t)("l2", "g2");
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), []);
    assert.strictEqual(S.goleiroImprovisadoAtivo(t.lm, t.lineup, t.squad), false);
  });
  await check("R4/R5: sem substituição, um de linha vai para o gol (improvisado ativo); goleiro não pode ser escolhido", () => {
    const t = time(); t.lm.expulsos = ["g1"]; t.lm.subsUsed = 5;
    assert.strictEqual(S.irParaOGol(t.lm, t.lineup, t.squad, "g1", MAX), "jogador-invalido");
    assert.strictEqual(S.irParaOGol(t.lm, t.lineup, t.squad, "l3", MAX), null);
    assert.strictEqual(t.lm.goleiroImprovisado, "l3");
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), []);
    assert.strictEqual(S.goleiroImprovisadoAtivo(t.lm, t.lineup, t.squad), true);
  });
  await check("R4: goleiro lesionado sem goleiro no banco: primeiro a lesão; saindo sem troca, vira 'goleiro'", () => {
    const t = time(); t.squad.find((p) => p.id === "g1").status = "contundido"; t.squad.find((p) => p.id === "g2").status = "contundido";
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), [{ tipo: "lesao", id: "g1", goleiro: true }]);
    // Sem goleiro no banco, o goleiro lesionado pode sair sem troca mesmo com substituições sobrando.
    assert.strictEqual(S.sairSemTroca(t.lm, t.lineup, t.squad, "g1", MAX), null);
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), [{ tipo: "goleiro" }]);
    assert.strictEqual(S.irParaOGol(t.lm, t.lineup, t.squad, "l1", MAX), null);
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), []);
  });
  await check("R6: a comissão troca o lesionado pelo reserva da mesma posição", () => {
    const t = time(); t.squad.find((p) => p.id === "l2").status = "contundido"; // D
    const f = S.resolverPelaComissao(t.lm, t.lineup, t.squad, MAX, trocar(t));
    assert.deepStrictEqual(f, [{ tipo: "troca", sai: "l2", entra: "b1" }]);
  });
  await check("R6: goleiro expulso — a comissão tira o de linha de menor overall e põe o goleiro reserva", () => {
    const t = time(); t.lm.expulsos = ["g1"];
    const f = S.resolverPelaComissao(t.lm, t.lineup, t.squad, MAX, trocar(t));
    assert.deepStrictEqual(f, [{ tipo: "goleiro", sai: "l1", entra: "g2" }]);
  });
  await check("R6: sem substituição — o lesionado sai sem troca e, no gol, vai o de linha de maior defesa", () => {
    const t = time(); t.lm.expulsos = ["g1"]; t.lm.subsUsed = 5; t.squad.find((p) => p.id === "l4").status = "contundido";
    const f = S.resolverPelaComissao(t.lm, t.lineup, t.squad, MAX, trocar(t));
    assert.deepStrictEqual(f, [{ tipo: "fora", sai: "l4" }, { tipo: "improvisado", id: "l10" }]);
    assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), []);
  });
  await check("R7: CPU — goleiro expulso: sai o de linha de menor overall e entra o goleiro reserva", () => {
    const xi = [J("c2", "D", { overall: 55 }), J("c3", "M", { overall: 75 }), J("c4", "F", { overall: 80 })];
    const lm = { cpuXI: xi.slice(), cpuVagas: [null, "c2", "c3", "c4"], cpuBench: [J("cg", "G")], cpuSubs: 0 };
    const lances = S.obrigatoriasDaCpu(lm, 30, MAX);
    assert.strictEqual(lances.length, 1);
    assert.deepStrictEqual(lm.cpuXI.map((p) => p.id), ["cg", "c3", "c4"]);
    assert.deepStrictEqual(lm.cpuVagas, [null, "cg", "c3", "c4"]);
    assert.strictEqual(lm.cpuSubs, 1);
  });
  await check("R7: CPU — sem goleiro no banco, o de linha de maior defesa vai para o gol (+25% para você); lesionado sem troca sai", () => {
    const xi = [J("c2", "D", { def: 80 }), J("c3", "M", { def: 50 }), J("c4", "F", { status: "contundido" })];
    const lm = { cpuXI: xi.slice(), cpuVagas: ["c2", "c3", "c4"], cpuBench: [], cpuSubs: 0, expulsosCpu: 1 };
    assert.deepStrictEqual(S.obrigatoriasDaCpu(lm, 30, MAX), []);
    assert.strictEqual(lm.cpuGoleiroImprovisado, "c2");
    assert.strictEqual(S.goleiroImprovisadoCpuAtivo(lm), true);
    assert.deepStrictEqual(lm.cpuXI.map((p) => p.id), ["c2", "c3"]);
    assert.deepStrictEqual(lm.cpuVagas, ["c2", "c3", null]);
    assert.strictEqual(S.desfalquesCpu(lm), 2);
  });
  await check("Regra desligada: nenhuma pendência, nenhuma troca da CPU", () => {
    P.SUBST.ativa = false;
    try {
      const t = time(); t.lm.expulsos = ["g1"];
      assert.deepStrictEqual(S.pendencias(t.lm, t.lineup, t.squad), []);
      const lm = { cpuXI: [J("c2", "D")], cpuBench: [J("cg", "G")], cpuSubs: 0 };
      assert.deepStrictEqual(S.obrigatoriasDaCpu(lm, 30, MAX), []);
    } finally { P.SUBST.ativa = true; }
  });

  console.log(failed ? `\n${failed} de ${n} falharam` : `\n${n}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
