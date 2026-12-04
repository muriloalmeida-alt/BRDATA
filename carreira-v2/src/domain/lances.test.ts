// CAMPO-001, etapa 4 — lances no campinho: placar e feed "da tela" em
// sincronia com a cena (EVT-03), coreografias (QA-06) e encadeamento com os
// blocos.
import test from "node:test";
import assert from "node:assert/strict";
import { LANCE_CLIMAX, lanceBanner, lanceEnd, lanceSceneAt, lanceStart, restartOf, visualSnapshot } from "./lances.ts";
import { blockBeats, type PiecePlayer, type SceneInput, type TeamInput } from "./pitchscene.ts";
import { FORMATIONS } from "./lineup.ts";
import type { Lance, MatchEvent, MatchSnapshot } from "../adapters/match.ts";

function team(prefix: string, formation: string): TeamInput {
  return { formation, slots: FORMATIONS[formation].map(([g], i): PiecePlayer => ({ id: `${prefix}${i}`, name: `Jogador ${prefix}${i}`, camisa: i + 1, group: g })) };
}
const input = (): SceneInput => ({ seed: "fla|pal|7|liga", mine: team("m", "4-2-3-1"), opp: team("o", "4-3-3") });

const lance = (o: Partial<Lance>): Lance => ({
  id: "2:10", bloco: 2, tipo: "gol", meu: true, convertido: true, projecao: false, var: false, cartao: null, faltoso: null, faltosoId: null,
  jogador: "Jogador m10", jogadorId: "m10", assistencia: null, assistenciaId: null, eventos: [10], ...o,
});
const ev = (tipo: string, meu: boolean, extra: Partial<MatchEvent> = {}): MatchEvent => ({ minuto: 45, tipo, meu, jogador: null, assistencia: null, entra: null, sai: null, penalti: false, ...extra });

function snapWith(lances: Lance[], atual: number, desde: number | null, decorrido: number | null, eventos: MatchEvent[], gh: number, ga: number): MatchSnapshot {
  return {
    fase: desde != null ? "jogando" : "pausada", souMandante: true, gh, ga, eventos,
    mandante: { id: "fla", nome: "Flamengo" }, visitante: { id: "pal", nome: "Palmeiras" },
    lances, apresentacao: { bloco: 2, ids: lances.map((l) => l.id), atual, desde, decorrido, ms: desde != null || decorrido != null ? 3000 : null },
  } as unknown as MatchSnapshot;
}
const older = Array.from({ length: 10 }, (_, i) => ev("chance_perdida", i % 2 === 0, { minuto: 15 }));

test("EVT-03: o gol entra no placar e no feed quando a bola entra; antes disso, não", () => {
  const l = lance({});
  const evs = [...older, ev("gol", true, { jogador: "Jogador m10" })];
  const antes = visualSnapshot(snapWith([l], 0, 1000, null, evs, 1, 0), 1000 + 3000 * 0.3);
  assert.equal(antes.snap.gh, 0);
  assert.equal(antes.snap.eventos!.length, 10);
  assert.equal(antes.next, 1000 + 3000 * LANCE_CLIMAX.gol + 5, "relê no instante do gol");
  const depois = visualSnapshot(snapWith([l], 0, 1000, null, evs, 1, 0), 1000 + 3000 * 0.6);
  assert.equal(depois.snap.gh, 1);
  assert.equal(depois.snap.eventos!.length, 11);
  // Fora da fila: o oficial, intacto.
  const s = { ...snapWith([l], 0, 1000, null, evs, 1, 0), apresentacao: null } as MatchSnapshot;
  assert.equal(visualSnapshot(s, 0).snap, s);
});

test("QA-07: dois gols no mesmo bloco — um de cada vez, na ordem; o placar converge ao oficial no fim", () => {
  const a = lance({ id: "2:10", eventos: [10] }), b = lance({ id: "2:11", meu: false, jogadorId: "o9", jogador: "Jogador o9", eventos: [11] });
  const evs = [...older, ev("gol", true), ev("gol", false)];
  const s1 = visualSnapshot(snapWith([a, b], 0, 1000, null, evs, 1, 1), 1000 + 2000);
  assert.deepEqual([s1.snap.gh, s1.snap.ga], [1, 0]);
  const s2 = visualSnapshot(snapWith([a, b], 1, 1000, null, evs, 1, 1), 1000 + 100);
  assert.deepEqual([s2.snap.gh, s2.snap.ga], [1, 0]);
  const s3 = visualSnapshot(snapWith([a, b], 1, 1000, null, evs, 1, 1), 1000 + 2000);
  assert.deepEqual([s3.snap.gh, s3.snap.ga], [1, 1]);
});

test("Pausa no meio do lance: a tela fica no ponto (sem releitura agendada); pênalti perdido não mexe no placar", () => {
  const l = lance({ tipo: "penalti", convertido: false, eventos: [10, 11] });
  const evs = [...older, ev("penalty_awarded", true), ev("penalty_missed", true)];
  const p = visualSnapshot(snapWith([l], 0, null, 600, evs, 0, 0), 99999);
  assert.equal(p.next, null);
  assert.deepEqual([p.snap.gh, p.snap.ga, p.snap.eventos!.length], [0, 0, 10]);
  const d = visualSnapshot(snapWith([l], 0, null, 2400, evs, 0, 0), 99999);
  assert.deepEqual([d.snap.gh, d.snap.eventos!.length], [0, 12]);
});

test("QA-06 gol: a bola sai do pé do autor e termina na rede de cima (seu ataque); depois, saída de bola do adversário", () => {
  const i = input(), l = lance({});
  const start = lanceStart(i, [l], l, true);
  const shot = lanceSceneAt(i, l, 0.4, start);
  const autor = shot.pieces.find((p) => p.key === "mine:m10")!;
  assert.ok(Math.hypot(autor.x - shot.ball.x, autor.y - shot.ball.y) < 0.05, "a bola com o autor do gol");
  const gol = lanceSceneAt(i, l, 0.6, start);
  assert.ok(gol.ball.y < 0.02 && Math.abs(gol.ball.x - 0.5) < 0.08, "a bola na rede de cima");
  assert.deepEqual(lanceEnd(i.seed, l), { poss: "opp", bd: 0.5, bx: 0.5, kickoff: true });
  // O bloco seguinte recomeça dali (sem salto).
  assert.deepEqual(blockBeats(i.seed, 3 + 1, true, restartOf(i.seed, [{ ...l, bloco: 3 }]))[0], lanceEnd(i.seed, l));
});

test("QA-06 pênalti: só o cobrador e o goleiro na área; convertido na rede, perdido com o goleiro", () => {
  const i = input();
  for (const convertido of [true, false]) {
    const l = lance({ tipo: "penalti", convertido, meu: false, jogadorId: "o9", jogador: "Jogador o9" });
    const start = lanceStart(i, [l], l, true);
    const s = lanceSceneAt(i, l, 0.42, start);
    // Pênalti do adversário: a área de baixo (a sua meta).
    const inBox = s.pieces.filter((p) => p.y > 1 - 0.157 && Math.abs(p.x - 0.5) < 0.3);
    assert.deepEqual(inBox.map((p) => p.key).sort(), ["mine:m0", "opp:o9"], `na área: ${inBox.map((p) => p.key)}`);
    const fim = lanceSceneAt(i, l, 0.7, start);
    if (convertido) assert.ok(fim.ball.y > 0.98); else assert.ok(fim.ball.y < 0.98 && fim.ball.y > 0.95);
  }
});

test("QA-06 escanteio e falta: bola na bandeirinha e área cheia; barreira a ~9 m da bola", () => {
  const i = input();
  const esc = lance({ tipo: "escanteio", convertido: false, projecao: true });
  const st = lanceStart(i, [esc], esc, true);
  const flag = lanceSceneAt(i, esc, 0.55, st);
  assert.ok((flag.ball.x < 0.03 || flag.ball.x > 0.97) && flag.ball.y < 0.02, "bola no canto");
  const box = lanceSceneAt(i, esc, 0.75, st);
  assert.ok(box.pieces.filter((p) => p.team === "mine" && p.y < 0.157 && Math.abs(p.x - 0.5) < 0.3).length >= 4, "atacantes na área");
  const fal = lance({ tipo: "falta", convertido: false, projecao: true, cartao: "amarelo", jogador: null, jogadorId: null });
  const sf = lanceSceneAt(i, fal, 0.6, lanceStart(i, [fal], fal, true));
  const ball = sf.ball;
  const wall = sf.pieces.filter((p) => p.team === "opp" && !p.gk).map((p) => Math.hypot((p.x - ball.x) * 68, (p.y - ball.y) * 105)).filter((d) => d > 7 && d < 11.5);
  assert.ok(wall.length >= 3, `barreira: ${wall.length}`);
});

test("Fallback: lance sem ID nem nome conhecido monta a cena (peça plausível) e o texto não inventa autor", () => {
  const i = input();
  const l = lance({ tipo: "ataque", convertido: false, jogador: null, jogadorId: null });
  const s = lanceSceneAt(i, l, 0.6, lanceStart(i, [l], l, true));
  assert.equal(s.pieces.length, 22);
  assert.ok(Number.isFinite(s.ball.x) && Number.isFinite(s.ball.y));
  const snap = snapWith([l], 0, 1000, null, older, 0, 0);
  const b = lanceBanner(snap, l, 0.6, "Flamengo", "Palmeiras");
  assert.equal(b.title, "Chance perdida");
  assert.equal(b.sub, "Flamengo");
});

test("Texto do destaque: gol muda na hora do gol; projeção identificada; reduzido = estados parados", () => {
  const l = lance({});
  const snap = snapWith([l], 0, 1000, null, older, 1, 0);
  assert.equal(lanceBanner(snap, l, 0.3, "Flamengo", "Palmeiras").title, "Ataque perigoso");
  const g = lanceBanner(snap, l, 0.6, "Flamengo", "Palmeiras");
  assert.deepEqual([g.title, g.tone, g.goal], ["GOL!", "gol-meu", "top"]);
  assert.equal(lanceBanner(snap, lance({ tipo: "escanteio", projecao: true, convertido: false }), 0.5, "Flamengo", "Palmeiras").tag, "lance ilustrativo");
  const i = input();
  const st = lanceStart(i, [l], l, true);
  assert.deepEqual(lanceSceneAt(i, l, 0.25, st, true), lanceSceneAt(i, l, 0.3, st, true), "movimento reduzido não desliza entre chaves");
});
