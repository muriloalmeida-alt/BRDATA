// Testes da rodada ao vivo (AOVIVO-TABELA): node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildLiveRound, liveMinuteOf, scoreAt } from "./liveround.ts";
import type { LiveRound, MatchSnapshot } from "../adapters/match.ts";
import type { Team } from "./types.ts";

const byId = (id: string | number): Team => ({ id, name: `Clube ${id}` });
const linha = (id: string, pts: number) => ({ id, j: 10, v: 0, e: 0, d: 0, gp: 10, gc: 10, sg: 0, pts });
const rodada: LiveRound = {
  // a (20 pts) x b (19 pts): 2 x 0 com gols aos 10' e 70'; c x d: 0 x 1 aos 50'.
  jogos: [{ casa: "a", fora: "b", gols: [[10, "c"], [70, "c"]] }, { casa: "c", fora: "d", gols: [[50, "f"]] }],
  tabelaAntes: [linha("a", 20), linha("b", 19), linha("me", 18), linha("x", 17), linha("c", 10), linha("d", 9)],
};
const meuJogo = (gh: number, ga: number) => ({ home: "me", away: "x", gh, ga });

test("scoreAt: só os gols até o minuto", () => {
  assert.deepEqual(scoreAt([[10, "c"], [70, "c"], [71, "f"]], 0), { gh: 0, ga: 0 });
  assert.deepEqual(scoreAt([[10, "c"], [70, "c"], [71, "f"]], 70), { gh: 2, ga: 0 });
  assert.deepEqual(scoreAt([[10, "c"], [70, "c"], [71, "f"]], 90), { gh: 2, ga: 1 });
});

test("antes do apito: classificação de antes, jogos 0 x 0, sem setas", () => {
  const m = buildLiveRound(rodada, 0, meuJogo(0, 0), "me", byId, "brasileirao");
  assert.equal(m.started, false);
  assert.deepEqual(m.rows.map((r) => [r.team.id, r.pts, r.j, r.move]), [["a", 20, 10, 0], ["b", 19, 10, 0], ["me", 18, 10, 0], ["x", 17, 10, 0], ["c", 10, 10, 0], ["d", 9, 10, 0]]);
  assert.deepEqual(m.games.map((g) => [g.home.id, g.gh, g.ga, g.mine]), [["me", 0, 0, true], ["a", 0, 0, false], ["c", 0, 0, false]]);
});

test("durante o jogo: placares do momento entram na tabela (empate conta 1 ponto) e as setas mostram quem subiu", () => {
  // 55': a 1 x 0 b, c 0 x 1 d e o meu 2 x 0: a 23, me 21 (sobe de 3º para 2º).
  const m = buildLiveRound(rodada, 55, meuJogo(2, 0), "me", byId, "brasileirao");
  assert.deepEqual(m.games.map((g) => [g.home.id, g.gh, g.ga]), [["me", 2, 0], ["a", 1, 0], ["c", 0, 1]]);
  assert.deepEqual(m.rows.map((r) => [r.team.id, r.pts, r.j]), [["a", 23, 11], ["me", 21, 11], ["b", 19, 11], ["x", 17, 11], ["d", 12, 11], ["c", 10, 11]]);
  const me = m.rows.find((r) => r.mine)!;
  assert.deepEqual([me.pos, me.move], [2, 1]);
  assert.equal(m.rows.find((r) => r.team.id === "d")!.move, 1);
  assert.equal(m.rows.find((r) => r.team.id === "c")!.move, -1);
  // 0 x 0 em andamento também conta (1 ponto para cada).
  const z = buildLiveRound(rodada, 5, meuJogo(0, 0), "me", byId, "brasileirao");
  assert.deepEqual(z.rows.find((r) => r.mine)!.pts, 19);
});

test("liveMinuteOf: o minuto do relógio do campinho; parado, o oficial", () => {
  const base = { fase: "jogando", minuto: 30 } as MatchSnapshot;
  assert.equal(liveMinuteOf({ ...base, bloco: { indice: 2, desde: 1000, decorrido: null, ms: 10000 } }, 6000), 37);
  assert.equal(liveMinuteOf({ ...base, fase: "intervalo", bloco: { indice: 3, desde: null, decorrido: null, ms: 10000 }, minuto: 45 }, 6000), 45);
  assert.equal(liveMinuteOf({ ...base, fase: "pausada", bloco: { indice: 4, desde: null, decorrido: 5000, ms: 10000 } }, 0), 67);
});
