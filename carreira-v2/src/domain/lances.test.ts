// CAMPO-001, etapa 4 — lances no campinho: placar e feed "da tela" em
// sincronia com a cena (EVT-03), coreografias (QA-06) e encadeamento com os
// blocos.
import test from "node:test";
import assert from "node:assert/strict";
import { LANCE_CLIMAX, PENALTI_MARCADO, flipScene, matchScene, secondHalf, lanceBanner, lanceEnd, lanceSceneAt, lanceStart, restartOf, visualSnapshot } from "./lances.ts";
import { blockBeats, sceneAt, type PiecePlayer, type SceneInput, type TeamInput } from "./pitchscene.ts";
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
  const b = lanceBanner(snap, l, 0.8, "Flamengo", "Palmeiras");
  assert.equal(b.title, "Chance perdida");
  assert.equal(b.sub, "Flamengo");
});

test("Texto do destaque: gol muda na hora do gol; sem aviso de projeção; reduzido = estados parados", () => {
  const l = lance({});
  const snap = snapWith([l], 0, 1000, null, older, 1, 0);
  assert.equal(lanceBanner(snap, l, 0.3, "Flamengo", "Palmeiras").title, "Ataque perigoso");
  const g = lanceBanner(snap, l, 0.6, "Flamengo", "Palmeiras");
  assert.deepEqual([g.title, g.tone, g.goal], ["GOL!", "gol-meu", "top"]);
  // CAMPO-005: sem o aviso "lance ilustrativo" (pedido do Murilo).
  assert.ok(!JSON.stringify(lanceBanner(snap, lance({ tipo: "escanteio", projecao: true, convertido: false }), 0.5, "Flamengo", "Palmeiras")).includes("ilustrativo"));
  const i = input();
  const st = lanceStart(i, [l], l, true);
  assert.deepEqual(lanceSceneAt(i, l, 0.25, st, true), lanceSceneAt(i, l, 0.3, st, true), "movimento reduzido não desliza entre chaves");
});

// CAMPO-003: nada aparece antes de acontecer no campo.
test("CAMPO-003: chance, defesa e falta só entram no feed e no destaque no desfecho", () => {
  for (const [tipo, evTipo] of [["ataque", "chance_perdida"], ["defesa", "defesa"], ["falta", "amarelo"]] as const) {
    const l = lance({ tipo, convertido: false, projecao: tipo === "falta", cartao: tipo === "falta" ? "amarelo" : null });
    const evs = [...older, ev(evTipo, true)];
    const c = LANCE_CLIMAX[tipo];
    const antes = visualSnapshot(snapWith([l], 0, 1000, null, evs, 0, 0), 1000 + 3000 * (c - 0.1));
    assert.equal(antes.snap.eventos!.length, 10, tipo);
    assert.equal(antes.next, 1000 + 3000 * c + 5, tipo);
    const b = lanceBanner(snapWith([l], 0, 1000, null, evs, 0, 0), l, c - 0.1, "Flamengo", "Palmeiras");
    assert.equal(b.title, "Ataque perigoso", tipo);
    assert.equal(visualSnapshot(snapWith([l], 0, 1000, null, evs, 0, 0), 1000 + 3000 * (c + 0.05)).snap.eventos!.length, 11, tipo);
    assert.notEqual(lanceBanner(snapWith([l], 0, 1000, null, evs, 0, 0), l, c + 0.05, "Flamengo", "Palmeiras").title, "Ataque perigoso", tipo);
  }
});

test("CAMPO-003: pênalti — a marcação entra quando o juiz marca; a cobrança, quando a bola sai", () => {
  const l = lance({ tipo: "penalti", convertido: true, eventos: [10, 11] });
  const evs = [...older, ev("penalty_awarded", true), ev("gol", true)];
  const at = (t: number) => visualSnapshot(snapWith([l], 0, 1000, null, evs, 1, 0), 1000 + 3000 * t);
  assert.deepEqual([at(0.2).snap.eventos!.length, at(0.2).snap.gh, at(0.2).next], [10, 0, 1000 + 3000 * PENALTI_MARCADO + 5]);
  assert.deepEqual([at(0.4).snap.eventos!.length, at(0.4).snap.gh], [11, 0]);
  assert.deepEqual([at(0.6).snap.eventos!.length, at(0.6).snap.gh], [12, 1]);
  assert.equal(lanceBanner(snapWith([l], 0, 1000, null, evs, 1, 0), l, 0.2, "Flamengo", "Palmeiras").title, "Ataque perigoso");
  assert.equal(lanceBanner(snapWith([l], 0, 1000, null, evs, 1, 0), l, 0.4, "Flamengo", "Palmeiras").title, "Pênalti para o Flamengo");
});

test("CAMPO-003: os outros eventos do bloco esperam os lances que vêm antes deles", () => {
  // Bloco: [10] chance (não virou lance), [11] gol (lance), [12] cartão (não virou lance), [13] gol (lance).
  const a = lance({ id: "2:11", eventos: [11] }), b = lance({ id: "2:13", meu: false, jogadorId: "o9", jogador: "Jogador o9", eventos: [13] });
  const evs = [...older, ev("chance_perdida", true), ev("gol", true), ev("amarelo", false), ev("gol", false)];
  const snap = (atual: number, t: number) => {
    const s = snapWith([a, b], atual, 1000, null, evs, 1, 1);
    s.apresentacao!.fimEventos = 14;
    return visualSnapshot(s, 1000 + 3000 * t).snap;
  };
  const tipos = (s: MatchSnapshot) => s.eventos!.slice(10).map((e) => e.tipo);
  assert.deepEqual(tipos(snap(0, 0.2)), ["chance_perdida"], "antes do 1º gol: só o que veio antes dele");
  assert.deepEqual(tipos(snap(0, 0.6)), ["chance_perdida", "gol", "amarelo"], "o 1º gol entrou: o cartão, que veio depois dele, também");
  assert.deepEqual(tipos(snap(1, 0.2)), ["chance_perdida", "gol", "amarelo"], "o 2º gol ainda não");
  assert.deepEqual(tipos(snap(1, 0.6)), ["chance_perdida", "gol", "amarelo", "gol"]);
  // Dados antigos (sem fimEventos): como antes, só os eventos dos lances esperam.
  const old = visualSnapshot(snapWith([a, b], 0, 1000, null, evs, 1, 1), 1000 + 600).snap;
  assert.deepEqual(tipos(old), ["chance_perdida", "amarelo"]);
});

// CAMPO-006: no 2º tempo os times trocam de lado.
test("CAMPO-006: 1º tempo o seu time ataca para cima; no 2º, para baixo (campo girado), e o intervalo ainda é 1º tempo", () => {
  const i = input();
  const bloco = (indice: number, desde: number | null) => ({ indice, desde, decorrido: null, ms: 10000 });
  const snapB = (b: ReturnType<typeof bloco>) => ({ fase: "jogando", souMandante: true, gh: 0, ga: 0, eventos: [], lances: [], apresentacao: null, bloco: b } as unknown as MatchSnapshot);
  assert.equal(secondHalf(snapB(bloco(1, 0)), 5000), false);
  assert.equal(secondHalf(snapB(bloco(3, null)), 5000), false, "intervalo: fim do bloco 2");
  assert.equal(secondHalf(snapB(bloco(3, 0)), 5000), true);
  // A cena do 2º tempo é a mesma batida, girada 180°.
  const s = snapB(bloco(4, 0));
  const plain = sceneAt(i, 4, 0.5, true, restartOf(i.seed, []));
  const shown = matchScene(i, s, 5000);
  const gk = (sc: typeof plain) => sc.pieces.find((p) => p.key === "mine:m0")!;
  assert.ok(gk(plain).y > 0.85, "no referencial, o seu goleiro embaixo");
  assert.ok(gk(shown).y < 0.15, "no 2º tempo, na tela, em cima");
  assert.deepEqual(shown, flipScene(plain));
  // Lance do 2º tempo: girado também; do 1º, não.
  const l = lance({ bloco: 4 });
  const sl = snapWith([l], 0, 1000, null, [...older, ev("gol", true)], 1, 0);
  assert.equal(secondHalf(sl, 1000 + 600), true);
  assert.equal(secondHalf(snapWith([lance({ bloco: 1 })], 0, 1000, null, [...older, ev("gol", true)], 1, 0), 1600), false);
});
