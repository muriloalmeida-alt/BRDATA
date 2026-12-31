// AJUSTES-007 (a), TL-117: resumo da semana no domingo, lido do save.
// node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildWeekReview, isSunday } from "./weekreview.ts";
import type { Career, Team } from "./types.ts";

// Semana 1 = segunda 12 jan 2026 a domingo 18 jan, rodada 2.
function base(dia: number, per = 2): Career {
  const weeks = Array.from({ length: 4 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 0, 5 + i * 7));
    return { d: `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`, p: "temporada" as const, r: i + 1 };
  });
  return {
    clubId: "fla", clubName: "Flamengo", seasonYear: 2026, currentRound: 3, standings: {},
    calendar: { year: 2026, idx: 1, weeks },
    relogioDia: { ano: 2026, wi: 1, feitos: 0, dia, per },
    squad: [{ id: "a", name: "Atleta A", morale: 80 }, { id: "b", name: "Atleta B", morale: 20 }],
    matchLog: [{ seasonYear: 2026, round: 2, opponentId: "pal", home: true, gh: 2, ga: 1 }, { seasonYear: 2026, round: 1, opponentId: "cor", home: false, gh: 0, ga: 0 }],
    resultsByRound: { 2: [{ home: "san", away: "gre", gh: 0, ga: 0 }, { home: "fla", away: "pal", gh: 2, ga: 1 }] },
    financeLedger: [{ round: 2, type: "bilheteria", label: "Bilheteria", amount: 500000 }, { round: 2, type: "salarios", label: "Salários", amount: -300000 }, { round: 1, type: "salarios", label: "Salários", amount: -999 }],
    finances: { cash: 10_000_000 },
    newsFeed: [
      { texto: "Notícia de outro", mine: false, dt: "2026-01-14" },
      { texto: "Flamengo vence Palmeiras", mine: true, dt: "2026-01-18" },
      { texto: "Semana passada", mine: true, dt: "2026-01-09" },
    ],
    diario: { dias: [{ data: "2026-01-13", semana: "x", decisao: { tema: "treino", resposta: { rotulo: "Aplicar Equilíbrio Semanal" } } }] },
  } as unknown as Career;
}
const NAMES: Record<string, string> = { fla: "Flamengo", pal: "Palmeiras", san: "Santos", gre: "Grêmio", cor: "Corinthians" };
const teamById = (id: string | number) => ({ id: String(id), name: NAMES[String(id)] || "?" }) as unknown as Team;

test("só no domingo", () => {
  assert.equal(isSunday(base(6)), true);
  assert.equal(isSunday(base(3)), false);
  assert.equal(buildWeekReview(base(3), teamById), null);
});

test("domingo depois do jogo: jogo, resultados (o seu primeiro), treino, moral, finanças da rodada e notícias da semana", () => {
  const m = buildWeekReview(base(6), teamById)!;
  assert.equal(m.sub, "12 de janeiro a 18 de janeiro · rodada 2");
  assert.deepEqual(m.match, { score: "Flamengo 2 x 1 Palmeiras", outcome: "v", note: "Vitória em casa pela rodada 2." });
  assert.equal(m.matchToday, null);
  assert.deepEqual(m.results.map((r) => r.text), ["Flamengo 2 x 1 Palmeiras", "Santos 0 x 0 Grêmio"]);
  assert.equal(m.training.choice, "Aplicar Equilíbrio Semanal");
  assert.ok(m.training.scheme.length > 0);
  assert.deepEqual(m.morale, { average: "50", low: ["Atleta B"] });
  assert.deepEqual(m.finance.map((f) => f.label), ["Entradas", "Saídas", "Caixa"]);
  assert.match(m.finance[0].value, /^\+R\$/);
  assert.match(m.finance[1].value, /^−R\$/);
  assert.deepEqual(m.news.map((n) => n.text), ["Flamengo vence Palmeiras", "Notícia de outro"]);
});

test("domingo antes do jogo: o jogo é hoje, sem resultados; save antigo sem diário nem razão não quebra", () => {
  const c = base(6, 0);
  c.matchLog = []; delete (c as { diario?: unknown }).diario; delete (c as { financeLedger?: unknown }).financeLedger;
  const m = buildWeekReview(c, teamById)!;
  assert.equal(m.match, null);
  assert.equal(m.matchToday, "O jogo da rodada 2 é hoje.");
  assert.deepEqual(m.results, []);
  assert.equal(m.training.choice, null);
  assert.equal(m.finance[0].value, "+R$ 0");
});
