// Testes do domínio do Pré-jogo: node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildPreMatch } from "./prematch.ts";
import type { Career, Player, Team } from "./types.ts";

const P = (id: string, group: Player["group"], extra: Partial<Player> = {}): Player => ({ id, name: `Jogador ${id.toUpperCase()}`, group, overall: 70, status: "ok", ...extra });
const byId = (id: string | number): Team => ({ id, name: { fla: "Flamengo", pal: "Palmeiras" }[String(id)] || "?" });

function career(): Career {
  const ids = ["g1", "d1", "d2", "d3", "d4", "m1", "m2", "m3", "f1", "f2", "f3"];
  return {
    clubId: "fla", clubName: "Flamengo", competitionId: "brasileirao", seasonYear: 2026, currentRound: 12,
    schedule: { 12: [{ home: "pal", away: "fla" }] }, standings: {},
    squad: ids.map((id) => P(id, id[0] === "g" ? "G" : id[0] === "d" ? "D" : id[0] === "m" ? "M" : "F")),
    lineup: { formation: "4-3-3", starters: [...ids], bench: [] },
    calendar: { year: 2026, idx: 30, weeks: Array.from({ length: 52 }, (_, i) => ({ d: "08-12", p: "temporada" as const, r: i === 30 ? 12 : null })) },
  };
}

test("semana de jogo: confronto, data sem horário, competição + rodada, formação e campo", () => {
  const m = buildPreMatch(career(), byId);
  assert.equal(m.available, true);
  assert.equal(m.subtitle, "Brasileirão Série A · Rodada 12");
  assert.equal(m.next?.home.name, "Palmeiras");
  assert.equal(m.next?.date, "18 AGO");
  assert.equal(m.formation, "4-3-3");
  assert.equal(m.rows.flat().length, 11);
  assert.deepEqual(m.alerts, []);
});

test("AUDITORIA-TELAS-006: pendências no aviso curto e nos contadores; a semana de 2 jogos fica nas linhas", () => {
  const c = career();
  c.lineup!.starters[10] = null;
  c.squad!.find((p) => p.id === "d1")!.status = "suspenso";
  c.squad!.find((p) => p.id === "d1")!.outUntilRound = 13;
  c.squad!.find((p) => p.id === "m1")!.condition = 60.4;
  c.calendar!.weeks[30].c = 1;
  const m = buildPreMatch(c, byId);
  assert.deepEqual(m.alerts.map((x) => x.id), ["rodizio"]);
  assert.match(m.alerts[0].sub, /J\. M1 \(60%\)/);
  assert.equal(m.issue?.title, "Escalação incompleta");
  assert.ok(m.issue!.lines.includes("Falta 1 titular."));
  assert.ok(m.issue!.lines.includes("Titular fora: J. D1 (suspenso)."));
  assert.deepEqual([m.starters.count, m.starters.ok], [10, false]);
  assert.equal(m.action, "completar-escalacao");
});

const reservas = (c: Career, ids: string[]) => {
  c.squad!.push(...ids.map((id) => P(id, id[0] === "g" ? "G" : id[0] === "d" ? "D" : id[0] === "m" ? "M" : "F")));
  c.lineup!.bench = ids;
};
test("PRE-02/03/06: banco com 9 sem goleiro → 'Faltam 2 reservas, sendo 1 goleiro', Completar banco", () => {
  const c = career();
  reservas(c, ["d5", "d6", "d7", "d8", "m4", "m5", "m6", "f4", "f5"]);
  const m = buildPreMatch(c, byId);
  assert.deepEqual(m.issue?.lines, ["Faltam 2 reservas, sendo 1 goleiro."]);
  assert.deepEqual([m.starters.ok, m.bench.count, m.bench.ok, m.bench.goalkeeper, m.bench.why], [true, 9, false, false, "sem goleiro reserva"]);
  assert.equal(m.action, "completar-banco");
});
test("PRE-02 (T02): 11 reservas sem goleiro → substituir 1 reserva por goleiro, sem dizer que faltam vagas", () => {
  const c = career();
  reservas(c, ["d5", "d6", "d7", "d8", "m4", "m5", "m6", "f4", "f5", "f6", "f7"]);
  const m = buildPreMatch(c, byId);
  assert.deepEqual(m.issue?.lines, ["Substitua 1 reserva por um goleiro disponível."]);
  assert.equal(m.action, "completar-banco");
});
test("PRE-06 (T07): 11 + 11 válidos → sem aviso e 'Iniciar partida'", () => {
  const c = career();
  reservas(c, ["g2", "d5", "d6", "d7", "d8", "m4", "m5", "m6", "f4", "f5", "f6"]);
  const m = buildPreMatch(c, byId);
  assert.equal(m.issue, null);
  assert.deepEqual([m.starters.ok, m.bench.ok, m.action], [true, true, "iniciar"]);
});

test("fora da semana de jogo não está disponível", () => {
  const c = career(); c.calendar!.idx = 29;
  assert.equal(buildPreMatch(c, byId).available, false);
});

test("bloqueio do início (12/11): pendência da escalação bloqueia; 11 + 11 com goleiros libera", () => {
  const c = career();
  // Banco vazio (fixture): bloqueado, com os textos das pendências.
  const b = buildPreMatch(c, byId).blocked;
  assert.ok(b.some((t) => /11 reservas/.test(t)));
  assert.ok(b.some((t) => /goleiro/.test(t)));
  // 11 reservas com goleiro: libera.
  const bench = ["g2", "d5", "d6", "d7", "d8", "m4", "m5", "m6", "f4", "f5", "f6"];
  c.squad!.push(...bench.map((id) => P(id, id[0] === "g" ? "G" : id[0] === "d" ? "D" : id[0] === "m" ? "M" : "F")));
  c.lineup!.bench = bench;
  assert.deepEqual(buildPreMatch(c, byId).blocked, []);
  // Sem goleiro titular: bloqueia.
  c.lineup!.starters[0] = "d8"; c.lineup!.bench[4] = "g1";
  assert.deepEqual(buildPreMatch(c, byId).blocked, ["Os titulares precisam de um goleiro disponível."]);
});

// SERIED-001: na semana da preliminar da Copa, o aviso de 2 jogos só vale
// para quem está nela (quem entra direto na 1ª fase joga uma vez só).
test("Semana da preliminar: aviso de 2 jogos só para quem joga a preliminar", () => {
  const c = career();
  c.currentRound = 1;
  c.schedule = { 1: [{ home: "pal", away: "fla" }] };
  c.calendar!.weeks[30] = { d: "08-12", p: "temporada", r: 1, c: 1 };
  c.cup = { active: true, expanded: true, phase: "prelim", humanAlive: true, prelim: { direct: ["fla"], round: 1 }, ties: { prelim: [{ home: "x", away: "y", leg1: { gh: null, ga: null } }] } };
  assert.ok(!buildPreMatch(c, byId).alerts.some((a) => a.id === "rodizio"));
  c.cup.ties!.prelim = [{ home: "fla", away: "y", leg1: { gh: null, ga: null } }];
  assert.ok(buildPreMatch(c, byId).alerts.some((a) => a.id === "rodizio"));
});

test("AVISO-MOTIVADO: com 5+ jogos sem perder, o aviso 'Adversário motivado' (texto do motor); com 4, não", () => {
  const c = career();
  c.currentUnbeatenStreak = 4;
  assert.ok(!buildPreMatch(c, byId).alerts.some((a) => a.id === "motivado"));
  c.currentUnbeatenStreak = 14;
  const a = buildPreMatch(c, byId).alerts.find((x) => x.id === "motivado");
  assert.equal(a?.title, "Adversário motivado");
  assert.equal(a?.sub, "Você chega com 14 jogos de invencibilidade — o rival hoje entra mais ligado para tentar frear a sequência.");
  c.calendar!.weeks[30].c = 1; // junto da semana de 2 jogos: os dois avisos, rodízio antes
  assert.deepEqual(buildPreMatch(c, byId).alerts.map((x) => x.id), ["rodizio", "motivado"]);
});
