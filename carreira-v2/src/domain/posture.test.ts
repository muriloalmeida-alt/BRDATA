// VISUAL-001 (etapa 3): node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { postureAxes, postureOf, pressureOf, suggestedSub } from "./posture.ts";
import type { MatchEvent, MatchSnapshot } from "../adapters/match.ts";
import type { SubModel, SubPlayer } from "./match.ts";

test("postureOf: os 3 eixos no mesmo nível viram postura; ausente vale 3", () => {
  assert.equal(postureOf({ ritmo: 4, pressao: 4, linhaDefensiva: 4, estiloPasse: 1 }), "atacar");
  assert.equal(postureOf({ ritmo: 2, pressao: 2, linhaDefensiva: 2 }), "segurar");
  assert.equal(postureOf({}), "equilibrio");
  assert.equal(postureOf(null), "equilibrio");
  assert.equal(postureOf([{ id: "ritmo", nivel: 3 }, { id: "pressao", nivel: 3 }, { id: "linhaDefensiva", nivel: 3 }]), "equilibrio");
  assert.equal(postureOf({ ritmo: 4, pressao: 3, linhaDefensiva: 4 }), null);
  assert.equal(postureOf({ ritmo: 5, pressao: 5, linhaDefensiva: 5 }), null);
});

test("postureAxes: muda só os 3 eixos e mantém o estilo de passe", () => {
  assert.deepEqual(postureAxes("atacar", { ritmo: 1, pressao: 2, linhaDefensiva: 3, estiloPasse: 5 }), { ritmo: 4, pressao: 4, linhaDefensiva: 4, estiloPasse: 5 });
  assert.deepEqual(postureAxes("segurar", [{ id: "estiloPasse", nivel: 2 }]), { estiloPasse: 2, ritmo: 2, pressao: 2, linhaDefensiva: 2 });
});

const ev = (minuto: number, tipo: string, meu: boolean): MatchEvent => ({ minuto, tipo, meu, jogador: null, assistencia: null, entra: null, sai: null, penalti: false });
const snap = (eventos: MatchEvent[], minuto = 40, fase: MatchSnapshot["fase"] = "jogando"): MatchSnapshot => ({ fase, minuto, eventos } as MatchSnapshot);

test("pressureOf: soma por trecho de 15', gol pesa 3; ignora cartões", () => {
  const p = pressureOf(snap([ev(3, "chance_perdida", true), ev(15, "gol", true), ev(16, "defesa", false), ev(20, "amarelo", false), ev(31, "penalty_awarded", false)]))!;
  assert.deepEqual(p.blocks.map((b) => [b.mine, b.opp]), [[4, 0], [0, 1], [0, 2], [0, 0], [0, 0], [0, 0]]);
  assert.equal(p.mine, 4); assert.equal(p.opp, 3);
  assert.deepEqual(p.blocks.map((b) => b.played), [true, true, true, false, false, false]);
});

test("pressureOf: sem lance de ataque é null; encerrada marca todos os trechos", () => {
  assert.equal(pressureOf(snap([ev(10, "amarelo", true)])), null);
  assert.equal(pressureOf(snap([])), null);
  const p = pressureOf(snap([ev(90, "gol", false)], 90, "encerrada"))!;
  assert.ok(p.blocks.every((b) => b.played));
  assert.equal(p.blocks[5].opp, 3);
});

const pl = (id: string, group: SubPlayer["group"], overall: number, condition: number | null): SubPlayer => ({ id, name: id, short: id, group, pos: group, posName: group, overall, condition, status: "ok" });
const subs = (starters: SubPlayer[], bench: SubPlayer[], left = 3): SubModel => ({ used: 5 - left, total: 5, left, stops: null, starters, bench, gone: [] });

test("suggestedSub: titular de linha mais cansado pelo melhor reserva do setor", () => {
  const s = subs([pl("g", "G", 80, 40), pl("a", "M", 80, 65), pl("b", "F", 82, 55), pl("c", "D", 75, 90)],
    [pl("r1", "F", 70, 100), pl("r2", "F", 74, 100), pl("r3", "M", 90, 100)]);
  const r = suggestedSub(s, null)!;
  assert.equal(r.out.id, "b"); assert.equal(r.in.id, "r2");
});

test("suggestedSub: sem reserva do setor, tenta o próximo cansado; nada quando bloqueado", () => {
  const s = subs([pl("a", "M", 80, 65), pl("b", "F", 82, 55)], [pl("r3", "M", 70, 100)]);
  assert.equal(suggestedSub(s, null)!.out.id, "a");
  assert.equal(suggestedSub(s, "Sem substituições disponíveis"), null);
  assert.equal(suggestedSub(subs(s.starters, s.bench, 0), null), null);
  assert.equal(suggestedSub(subs([pl("a", "M", 80, 75)], [pl("r3", "M", 70, 100)]), null), null);
  assert.equal(suggestedSub(null, null), null);
  // Reserva também cansado (não melhora) não é sugerido.
  assert.equal(suggestedSub(subs([pl("a", "M", 80, 60)], [pl("r", "M", 70, 55)]), null), null);
});
