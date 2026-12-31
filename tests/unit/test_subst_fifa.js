// SUBST-FIFA-001 (31/12/2026): substituições pela Regra 3 da IFAB/FIFA —
// até 5 trocas em no máximo 3 paradas durante o jogo (o intervalo não
// gasta), quem saiu não volta, e a CPU pelas mesmas regras
// (public/js/motor/substituicao.js).
// Uso: node tests/unit/test_subst_fifa.js   (sai com 1 se algo falhar)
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
function time() {
  const squad = [J("g1", "G"), ...Array.from({ length: 10 }, (_, i) => J(`l${i + 1}`, i < 4 ? "D" : i < 8 ? "M" : "F")), J("g2", "G"), J("b1", "D"), J("b2", "M"), J("b3", "F"), J("b4", "M"), J("b5", "D")];
  const lineup = { starters: ["g1", ...Array.from({ length: 10 }, (_, i) => `l${i + 1}`)], bench: ["g2", "b1", "b2", "b3", "b4", "b5"] };
  return { squad, lineup, lm: { subsUsed: 0, subsBonus: 0, expulsos: [], events: [], chunkIndex: 1 } };
}
const MAX = 5;

(async () => {
  const dir = path.join(__dirname, "..", "..", "public", "js", "motor");
  const S = await import(pathToFileURL(path.join(dir, "substituicao.js")).href);
  const P = await import(pathToFileURL(path.join(dir, "partida.js")).href);
  // A troca como aovivo.applyLiveSub faz (sem a carreira), com as regras novas.
  const trocar = (t, sai, entra) => {
    if (S.foiSubstituido(t.lm, entra)) return "ja-substituido";
    if (!S.podeTrocarAgora(t.lm)) return "sem-paradas";
    const i = t.lineup.starters.indexOf(sai);
    t.lineup.starters[i] = entra; t.lineup.bench = t.lineup.bench.filter((x) => x !== entra).concat(sai); t.lm.subsUsed++;
    S.gastarParada(t.lm); S.marcarSubstituido(t.lm, sai);
    return null;
  };

  await check("Duas trocas na mesma parada contam uma parada só; voltar a jogar fecha a parada", () => {
    const t = time();
    assert.strictEqual(trocar(t, "l1", "b1"), null);
    assert.strictEqual(trocar(t, "l2", "b2"), null);
    assert.strictEqual(t.lm.paradasUsadas, 1);
    S.fecharParada(t.lm);
    assert.strictEqual(trocar(t, "l3", "b3"), null);
    assert.strictEqual(t.lm.paradasUsadas, 2);
    assert.strictEqual(t.lm.subsUsed, 3);
  });
  await check("A 4ª parada é recusada, mesmo com trocas sobrando (regra estrita)", () => {
    const t = time();
    for (const [sai, entra] of [["l1", "b1"], ["l2", "b2"], ["l3", "b3"]]) { assert.strictEqual(trocar(t, sai, entra), null); S.fecharParada(t.lm); }
    assert.strictEqual(t.lm.paradasUsadas, 3);
    assert.strictEqual(S.podeTrocarAgora(t.lm), false);
    assert.strictEqual(trocar(t, "l4", "b4"), "sem-paradas");
    assert.strictEqual(t.lm.subsUsed, 3);
  });
  await check("No intervalo a troca não gasta parada (mesmo com as 3 usadas)", () => {
    const t = time();
    for (const [sai, entra] of [["l1", "b1"], ["l2", "b2"], ["l3", "b3"]]) { trocar(t, sai, entra); S.fecharParada(t.lm); }
    t.lm.halftime = true;
    assert.strictEqual(S.paradaLivre(t.lm), true);
    assert.strictEqual(trocar(t, "l4", "b4"), null);
    assert.strictEqual(t.lm.paradasUsadas, 3);
    assert.strictEqual(t.lm.subsUsed, 4);
    // A comissão na volta do intervalo (jogo pulado) também não gasta.
    const u = time(); u.lm.trocaNoIntervalo = true;
    trocar(u, "l1", "b1");
    assert.strictEqual(u.lm.paradasUsadas || 0, 0);
  });
  await check("Quem saiu não volta: some das reservas disponíveis e a troca é recusada", () => {
    const t = time();
    trocar(t, "l1", "b1");
    assert.ok(t.lineup.bench.includes("l1"), "fica no banco da escalação (o save volta ao normal depois do jogo)");
    assert.ok(!S.reservasDisponiveis(t.lineup, t.squad, t.lm).some((p) => p.id === "l1"));
    assert.strictEqual(trocar(t, "b1", "l1"), "ja-substituido");
  });
  await check("Lesão sem parada sobrando: não dá para trocar; o lesionado sai e o time fica com um a menos", () => {
    const t = time();
    for (const [sai, entra] of [["l1", "b1"], ["l2", "b2"], ["l3", "b3"]]) { trocar(t, sai, entra); S.fecharParada(t.lm); }
    t.squad.find((p) => p.id === "l5").status = "contundido";
    const op = S.opcoes(t.lm, t.lineup, t.squad, MAX);
    assert.strictEqual(op.podeTrocar, false);
    assert.strictEqual(op.semParada, true);
    assert.strictEqual(op.restam, 2);
    assert.strictEqual(S.sairSemTroca(t.lm, t.lineup, t.squad, "l5", MAX), null);
    assert.strictEqual(S.emCampo(t.lm, t.lineup, t.squad).length, 10);
  });
  await check("Goleiro expulso sem parada sobrando: um de linha vai para o gol", () => {
    const t = time();
    for (const [sai, entra] of [["l1", "b1"], ["l2", "b2"], ["l3", "b3"]]) { trocar(t, sai, entra); S.fecharParada(t.lm); }
    t.lm.expulsos = ["g1"];
    assert.strictEqual(S.opcoes(t.lm, t.lineup, t.squad, MAX).podeTrocarGoleiro, false);
    assert.strictEqual(S.irParaOGol(t.lm, t.lineup, t.squad, "l6", MAX), null);
    assert.strictEqual(t.lm.goleiroImprovisado, "l6");
  });
  await check("A comissão (pular para o fim) respeita as paradas", () => {
    const t = time();
    for (const [sai, entra] of [["l1", "b1"], ["l2", "b2"], ["l3", "b3"]]) { trocar(t, sai, entra); S.fecharParada(t.lm); }
    t.squad.find((p) => p.id === "l7").status = "contundido";
    const feitas = S.resolverPelaComissao(t.lm, t.lineup, t.squad, MAX, (sai, entra) => trocar(t, sai, entra));
    assert.deepStrictEqual(feitas, [{ tipo: "fora", sai: "l7" }]);
  });
  await check("CPU: cada minuto de troca é uma parada; o intervalo (45') não conta; a 4ª é recusada", () => {
    const lm = {};
    for (const min of [15, 30, 60]) { assert.ok(S.cpuPodeTrocarAgora(lm, min)); S.cpuGastarParada(lm, min); }
    S.cpuGastarParada(lm, 60); // segunda troca no mesmo minuto: mesma parada
    assert.strictEqual(lm.cpuParadas, 3);
    assert.strictEqual(S.cpuPodeTrocarAgora(lm, 45), true);
    assert.strictEqual(S.cpuPodeTrocarAgora(lm, 60), true);
    assert.strictEqual(S.cpuPodeTrocarAgora(lm, 75), false);
    // Goleiro da CPU expulso aos 75' sem parada: um de linha vai para o gol.
    const xi = [J("c2", "D", { def: 80 }), J("c3", "M", { def: 50 })];
    const cpu = { cpuXI: xi.slice(), cpuVagas: [null, "c2", "c3"], cpuBench: [J("cg", "G")], cpuSubs: 2, cpuParadas: 3, cpuParadaMin: 60 };
    assert.deepStrictEqual(S.obrigatoriasDaCpu(cpu, 75, MAX), []);
    assert.strictEqual(cpu.cpuGoleiroImprovisado, "c2");
  });
  await check("Regra desligada (testes de equivalência): sem limite de paradas e sem trava de volta", () => {
    P.SUBST.ativa = false;
    try {
      const t = time(); t.lm.paradasUsadas = 3;
      assert.strictEqual(S.podeTrocarAgora(t.lm), true);
      t.lm.substituidos = ["l1"];
      assert.strictEqual(S.foiSubstituido(t.lm, "l1"), false);
      assert.strictEqual(S.cpuPodeTrocarAgora({ cpuParadas: 3 }, 75), true);
    } finally { P.SUBST.ativa = true; }
  });

  console.log(failed ? `\n${failed} de ${n} falharam` : `\n${n}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
