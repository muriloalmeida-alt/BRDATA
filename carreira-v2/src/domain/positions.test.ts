// POSICOES-001: o que as telas mostram da posição (natural + secundárias),
// filtro por posição no Elenco e o plano "Aprender posição".
// node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { matchesPosition, positionCode, positionName, secondaryNames } from "./positions.ts";
import { NO_FILTERS, filterSquad } from "./squadplus.ts";
import { learnWeeks, planLabel, planPosition } from "./athlete.ts";
import type { Career, Player } from "./types.ts";

const P = (id: string, group: Player["group"], extra: Partial<Player> = {}): Player => ({ id, name: `Nome ${id}`, group, overall: 70, status: "ok", origin: "principal", ...extra });

test("Nome, sigla e secundárias: gravado, derivado (sem dado) e posicoesExtras antigo", () => {
  const ld = P("a", "D", { posicao: "LD", posicoesSec: ["MD", "ZAG"] });
  assert.equal(positionName(ld), "Lateral direito");
  assert.equal(positionCode(ld), "LD");
  assert.equal(secondaryNames(ld), "Meia direita, Zagueiro");
  const derivado = P("cpu-9", "F");
  assert.ok(["CA", "PD", "PE"].includes(positionCode(derivado)));
  assert.equal(positionName(P("g", "G")), "Goleiro");
  const antigo = P("b", "D", { posicao: "ZAG", posicoesSec: [], posicoesExtras: ["M"] });
  assert.equal(secondaryNames(antigo), "Meia central");
  assert.equal(positionName(null), "");
});

test("Filtro do Elenco: setor ou posição (natural ou secundária)", () => {
  const c = { squad: [P("1", "D", { posicao: "LD", posicoesSec: [] }), P("2", "M", { posicao: "MD", posicoesSec: ["LD"] }), P("3", "D", { posicao: "ZAG", posicoesSec: [] })], lineup: { starters: [], bench: [] }, currentRound: 1 } as unknown as Career;
  const ids = (pos: string) => filterSquad(c, { ...NO_FILTERS, pos: pos as typeof NO_FILTERS.pos }).map((r) => r.player.id).sort();
  assert.deepEqual(ids("LD"), ["1", "2"]);
  assert.deepEqual(ids("D"), ["1", "3"]);
  assert.deepEqual(ids("ZAG"), ["3"]);
  assert.equal(matchesPosition(P("x", "M", { posicao: "VOL", posicoesSec: [] }), "todas"), true);
});

test("Plano Aprender posição: posição específica, plano antigo por setor, semanas pela idade", () => {
  assert.equal(planPosition({ posicao: "PE" }), "PE");
  assert.equal(planPosition({ grupo: "M" }), "MC");
  assert.equal(learnWeeks(21), 6);
  assert.equal(learnWeeks(30), 10);
  assert.equal(planLabel({ tipo: "posicao", posicao: "LE", semanas: 2 }, 20), "Aprender posição · Lateral esquerdo (2/6)");
  assert.equal(planLabel({ tipo: "posicao", grupo: "F", semanas: 3 }, 28), "Aprender posição · Centroavante (3/10)");
});
