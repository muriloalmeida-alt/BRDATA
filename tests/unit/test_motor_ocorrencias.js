// LACUNAS-001 (G2, 17/12/2026): registro único de ocorrências
// (public/js/motor/ocorrencias.js). Decisão nasce, é adiada, sai quando
// respondida; avisos entram uma vez; limite guarda as abertas.
// Uso: node tests/unit/test_motor_ocorrencias.js
const assert = require("assert");
let n = 0, failed = 0;
function check(name, fn) { n++; try { fn(); console.log(`${n}) ${name}: true`); } catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message}`); } }

(async () => {
  const oc = await import("../../public/js/motor/ocorrencias.js");
  const dec = (chave, extra = {}) => ({ chave, tipo: "proposta-recebida", titulo: `Proposta ${chave}`, sub: "x", rota: "/mercado/oferta", ...extra });
  const rel = (data, per = 0) => ({ data, per });

  check("Decisão nasce aberta com id estável, nível e data; repetir não duplica", () => {
    const C = {};
    oc.sincronizar(C, [dec("a", { prazo: "2026-01-12T12" })], rel("2026-01-05"));
    oc.sincronizar(C, [dec("a", { prazo: "2026-01-12T12" })], rel("2026-01-06", 1));
    assert.strictEqual(C.ocorrencias.length, 1);
    assert.deepStrictEqual([C.ocorrencias[0].id, C.ocorrencias[0].estado, C.ocorrencias[0].nivel, C.ocorrencias[0].dt], ["dec:a:2026-01-05:0", "aberta", "decisao", "2026-01-05"]);
  });
  check("Adiada conta adiamentos e troca o prazo; respondida vira decidida com a data", () => {
    const C = {};
    oc.sincronizar(C, [dec("a")], rel("2026-01-05"));
    oc.adiar(C, "a", "2026-01-19T12"); oc.marcarVencida(C, "a");
    oc.sincronizar(C, [], rel("2026-01-08", 2));
    assert.deepStrictEqual([C.ocorrencias[0].estado, C.ocorrencias[0].adiamentos, C.ocorrencias[0].venceu, C.ocorrencias[0].fim, C.ocorrencias[0].prazo], ["decidida", 1, true, "2026-01-08", "2026-01-19T12"]);
    // A mesma chave de novo é outra decisão.
    oc.sincronizar(C, [dec("a")], rel("2026-02-02"));
    assert.strictEqual(oc.decisoes(C).length, 2);
  });
  check("Avisos entram uma vez, com nível (lesão = atenção)", () => {
    const C = { notifications: [{ id: "ntf_2", text: "Pedro sofreu lesão", type: "lesao", dt: "2026-01-05", pe: 1 }, { id: "ntf_1", text: "Patrocínio renovado", type: "patrocinio" }] };
    oc.sincronizar(C, [], rel("2026-01-05"));
    oc.sincronizar(C, [], rel("2026-01-06"));
    assert.strictEqual(C.ocorrencias.length, 2);
    assert.deepStrictEqual(C.ocorrencias.map((o) => o.nivel), ["atencao", "info"]);
    C.notifications.unshift({ id: "ntf_3", text: "Novo aviso" });
    oc.sincronizar(C, [], rel("2026-01-07"));
    assert.strictEqual(C.ocorrencias.length, 3); assert.strictEqual(C.ocorrencias[0].id, "av:ntf_3");
  });
  check("Limite: no máximo MAX, as decisões abertas nunca saem", () => {
    const C = { notifications: Array.from({ length: 300 }, (_, i) => ({ id: `n${300 - i}`, text: `aviso ${i}` })) };
    oc.sincronizar(C, [dec("antiga")], rel("2026-01-01"));
    oc.sincronizar(C, [dec("antiga")], rel("2026-01-02"));
    assert.strictEqual(C.ocorrencias.length, oc.MAX_OCORRENCIAS);
    assert.ok(C.ocorrencias.some((o) => o.chave === "antiga" && o.estado === "aberta"));
  });
  check("Save antigo sem registro e carreira vazia não quebram", () => {
    assert.deepStrictEqual(oc.sincronizar(null, [], rel("2026-01-01")), { novas: 0, decididas: 0 });
    assert.deepStrictEqual(oc.decisoes({}), []);
    assert.strictEqual(oc.adiar({}, "x", "2026-01-01T12"), null);
  });
  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
