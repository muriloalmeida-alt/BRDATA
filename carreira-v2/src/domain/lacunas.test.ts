// LACUNAS-001 (G7, 17/12/2026): troca, rescisão, estrangeiros, técnico da CPU,
// rivalidade e empresário na v2. node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { tradeOptions } from "./market.ts";
import { buildFicha, releaseCost } from "./squadplus.ts";
import { buildClubPage } from "./explore.ts";
import type { Career, Player, Team } from "./types.ts";

const P = (id: string, over: Partial<Player> = {}): Player => ({ id, name: `Atleta ${id}`, group: "M", overall: 70, origin: "principal", status: "ok", age: 25, contractUntil: 2027, wage: 100_000, value: 10_000_000, ...over });
function career(n = 16): Career {
  return {
    clubId: "me", clubName: "Meu Clube", competitionId: "liga", seasonYear: 2026, currentRound: 10, schedule: {}, standings: {},
    squad: Array.from({ length: n }, (_, i) => P(`p${i}`, { value: (i + 1) * 1_000_000 })),
    lineup: { formation: "4-4-2", starters: [], bench: [] },
    leagueSquads: { cpu: [] },
  } as Career;
}
const team = (id: string | number): Team => ({ id: String(id), name: id === "cpu" ? "Rival FC" : "Meu Clube" } as Team);

test("G7a: troca lista quem pode entrar, com crédito de −20% e teto no valor da proposta", () => {
  const c = career();
  c.squad![0].origin = "base";
  c.pendingListings = [{ playerId: "p1" }] as Career["pendingListings"];
  const t = tradeOptions(c, 5_000_000);
  assert.ok(!t.some((x) => x.id === "p0"), "base não entra");
  assert.ok(!t.some((x) => x.id === "p1"), "anunciado não entra");
  assert.equal(t.find((x) => x.id === "p2")!.credit, 2_400_000); // 3 mi −20%
  assert.equal(t.find((x) => x.id === "p15")!.credit, 5_000_000); // 16 mi −20%, limitado à proposta
  assert.equal(tradeOptions(career(14), 5_000_000).length, 0, "elenco no mínimo: ninguém sai");
});

test("G7b: rescisão custa metade dos salários que faltam (mínimo 1 mês) e aparece na confirmação", () => {
  const c = career();
  const p = c.squad![3];
  assert.deepEqual(releaseCost(c, p), { meses: 24, valor: 1_200_000 }); // 12 meses desta temporada (sem calendário) + 1 ano
  const ultimo = { ...p, contractUntil: 2026 };
  c.calendar = { year: 2026, idx: 0, weeks: [{ d: "11-02", p: "temporada", r: 30 }, { d: "12-07", p: "temporada", r: 34 }] };
  assert.deepEqual(releaseCost(c, ultimo), { meses: 2, valor: 100_000 });
  const f = buildFicha(c, "p3")!;
  assert.match(f.actions.find((a) => a.id === "release")!.confirm!, /rescisão custa/);
});

test("G7d: estrangeiro aparece na ficha (origem)", () => {
  const c = career();
  c.squad![2].estrangeiro = "AR";
  const f = buildFicha(c, "p2")!;
  assert.equal(f.facts.find((x) => x.label === "Origem")!.value, "Estrangeiro (AR)");
  assert.ok(!buildFicha(c, "p3")!.facts.some((x) => x.label === "Origem"));
});

test("G7e/f: página do clube da CPU com técnico (nome fixo pelo id), estilo, retrospecto e rivalidade", () => {
  const c = career();
  (c as Career & { perfisCpu: Record<string, number> }).perfisCpu = { cpu: -0.2 };
  c.matchLog = [
    { seasonYear: 2026, round: 9, opponentId: "cpu", home: true, gh: 2, ga: 0 },
    { seasonYear: 2026, round: 5, opponentId: "cpu", home: false, gh: 1, ga: 1 },
  ];
  const m = buildClubPage(c, team, "cpu");
  assert.ok(m.coach && m.coach.name.split(" ").length === 2);
  assert.equal(buildClubPage(c, team, "cpu").coach!.name, m.coach.name, "mesmo nome sempre");
  assert.match(m.coach.style, /^Defensivo/);
  assert.match(m.coach.record, /1V 1E 0D/);
  assert.equal(m.coach.rivalry, null);
  (c as Career & { rivalidades: Record<string, unknown> }).rivalidades = { cpu: { desde: 2026, lado: "voce" } };
  assert.equal(buildClubPage(c, team, "cpu").coach!.rivalry, "Rival desde 2026");
  assert.equal(buildClubPage(c, team, "me").coach, null, "seu clube não tem essa seção");
  assert.ok(buildFicha(c, "p1")!.facts.find((x) => x.label === "Empresário")!.value.length > 3);
});
