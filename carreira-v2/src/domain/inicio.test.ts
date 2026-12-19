// INICIO-NOTICIAS-001 (R1, R3): forma de avançar e diário do clube na v2 —
// node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceLabel, buildDaily, buildNewsDay, isAdvanceMode, MODE_DEST, savedTarget } from "./day.ts";
import * as diario from "../../../public/js/motor/diario.js";
import type { Career } from "./types.ts";

function base(): Career {
  const weeks = Array.from({ length: 10 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 0, 5 + i * 7));
    return { d: `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`, p: "pre" as const, r: i === 2 ? 1 : null };
  });
  return { clubId: "fla", clubName: "Flamengo", seasonYear: 2026, currentRound: 1, standings: {}, calendar: { year: 2026, idx: 0, weeks }, newsFeed: [], squad: [] } as unknown as Career;
}
const ctx = { data: "2026-01-05", per: 0, clube: { id: "fla", nome: "Flamengo" }, fase: "pre", setores: [{ grupo: "D", qtd: 7, media: 70, melhor: "Zé" }], contratos: [], noticiasReais: [], conversa: { id: "c1", nome: "Rafael Souza", moral: 40, banco: 2, prometer: true } };

test("modos e destinos do motor", () => {
  assert.deepEqual(MODE_DEST, { dia: "dia", decisao: "evento", partida: "partida", data: "data" });
  assert.ok(isAdvanceMode("partida")); assert.ok(!isAdvanceMode("semana")); assert.ok(!isAdvanceMode(null));
});

test("rótulo do botão: sem modo 'Avançar'; data com destino e na chegada 'Definir nova data'", () => {
  const c = base();
  assert.equal(advanceLabel(null, c), "Avançar");
  assert.equal(advanceLabel("dia", c), "Avançar um dia");
  assert.equal(advanceLabel("data", c), "Definir nova data");
  c.avanco = { destino: "2026-01-09" };
  assert.equal(advanceLabel("data", c), "Avançar até 9 jan");
  assert.deepEqual(savedTarget(c), { date: "2026-01-09", reached: false });
  c.relogioDia = { ano: 2026, wi: 0, feitos: 0, dia: 4, per: 0 };
  assert.equal(advanceLabel("data", c), "Definir nova data");
  assert.equal(savedTarget(c)!.reached, true);
});

test("diário: manchete e decisão de hoje; resposta aparece no item e o dia fecha", () => {
  const c = base();
  assert.equal(buildDaily(c), null); // save antigo, antes do 1º diário
  diario.garantir(c, ctx);
  const d = buildDaily(c)!;
  assert.equal(d.date, "2026-01-05");
  assert.ok(d.headline.length > 0);
  assert.ok(d.options.length >= 2 && d.options.every((o) => o.effect.length > 0));
  assert.equal(d.closed, false); assert.equal(d.answer, null);
  const op = d.options.find((o) => o.id === "contratos") || d.options[d.options.length - 1];
  assert.ok(diario.responder(c, "2026-01-05", op.id, "tecnico").ok);
  const d2 = buildDaily(c)!;
  assert.equal(d2.closed, true); assert.equal(d2.answer!.by, "tecnico"); assert.equal(d2.answer!.label, op.label);
  // O histórico "Decisões" mostra quem decidiu.
  const nd = buildNewsDay(c, "decisoes");
  assert.equal(nd.counts.decisoes, 1);
  assert.match(nd.groups[0].items[0].meta, /^Decidido por você/);
});

test("DIARIO-RITMO-004: dia livre fica fechado, sem decisão nem boletim, e fora do histórico", () => {
  const c = base();
  diario.garantir(c, { ...ctx, conversa: null });
  const d = buildDaily(c)!;
  assert.equal(d.free, true); assert.equal(d.closed, true); assert.equal(d.origin, "livre");
  assert.equal(d.options.length, 0);
  assert.equal(buildNewsDay(c, "decisoes").counts.decisoes, 0);
});
