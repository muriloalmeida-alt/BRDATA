// CAMPO-001, etapa 3 — geometria das formações e movimentação do campinho.
import test from "node:test";
import assert from "node:assert/strict";
import { BEATS_PER_BLOCK, blockBeats, blockProgress, formationGeometry, sceneAt, sceneOfBeat, type PiecePlayer, type SceneInput, type TeamInput } from "./pitchscene.ts";
import { FORMATIONS } from "./lineup.ts";

function team(prefix: string, formation: string): TeamInput {
  return { formation, slots: FORMATIONS[formation].map(([g], i): PiecePlayer => ({ id: `${prefix}${i}`, name: `Jogador ${prefix}${i}`, camisa: i + 1, group: g })) };
}
const input = (m = "4-2-3-1", o = "4-3-3"): SceneInput => ({ seed: "fla|pal|7|liga", mine: team("m", m), opp: team("o", o) });
const byLabel = (scene: ReturnType<typeof sceneOfBeat>, team: "mine" | "opp", label: string) => scene.pieces.filter((p) => p.team === team && p.label === label);

test("QA-01: 4-2-3-1 × 4-3-3 — 22 peças únicas, volantes atrás dos três meias, pontas da CPU abertos, cada time no seu campo", () => {
  const s = sceneOfBeat(input(), { poss: "mine", bd: 0.5, bx: 0.5, kickoff: true });
  assert.equal(s.pieces.length, 22);
  assert.equal(new Set(s.pieces.map((p) => p.key)).size, 22);
  // Seu time ataca para cima: maior y = mais atrás.
  const vol = byLabel(s, "mine", "VOL"), meias = s.pieces.filter((p) => p.team === "mine" && p.label.startsWith("MEIA"));
  assert.equal(vol.length, 2); assert.equal(meias.length, 3);
  assert.ok(Math.min(...vol.map((p) => p.y)) > Math.max(...meias.map((p) => p.y)), "volantes atrás dos meias");
  const pontas = s.pieces.filter((p) => p.team === "opp" && p.label.startsWith("PONTA"));
  assert.ok(pontas.every((p) => Math.abs(p.x - 0.5) > 0.3), "pontas abertos");
  const ca = byLabel(s, "opp", "CENTROAV.")[0];
  assert.ok(Math.abs(ca.x - 0.5) < 0.08, "centroavante no corredor central");
  // Saída de bola: cada time no seu campo.
  assert.ok(s.pieces.filter((p) => p.team === "mine").every((p) => p.y >= 0.5));
  assert.ok(s.pieces.filter((p) => p.team === "opp").every((p) => p.y <= 0.5));
  // Goleiros nas metas certas.
  assert.ok(byLabel(s, "mine", "GOL")[0].y > 0.9 && byLabel(s, "opp", "GOL")[0].y < 0.1);
});

test("CAM-04: lateralidade espelhada — o lateral direito do adversário fica à esquerda da tela", () => {
  const s = sceneOfBeat(input("4-4-2", "4-4-2"), { poss: "mine", bd: 0.5, bx: 0.5, kickoff: true });
  assert.ok(byLabel(s, "mine", "LAT D")[0].x > 0.75);
  assert.ok(byLabel(s, "opp", "LAT D")[0].x < 0.25);
});

test("QA-02: 3-5-2 e depois 4-3-3 — geometrias diferentes, as mesmas camisas nos mesmos atletas", () => {
  const ids = (t: TeamInput) => t.slots.map((p) => p!.id);
  const a = team("m", "3-5-2"), b: TeamInput = { formation: "4-3-3", slots: a.slots };
  const sa = sceneOfBeat({ ...input(), mine: a }, { poss: "mine", bd: 0.5, bx: 0.5, kickoff: true });
  const sb = sceneOfBeat({ ...input(), mine: b }, { poss: "mine", bd: 0.5, bx: 0.5, kickoff: true });
  assert.deepEqual(ids(a), ids(b));
  const pos = (s: typeof sa) => Object.fromEntries(s.pieces.filter((p) => p.team === "mine").map((p) => [p.id, [p.x.toFixed(3), p.y.toFixed(3), p.camisa]]));
  const pa = pos(sa), pb = pos(sb);
  assert.ok(Object.keys(pa).some((id) => pa[id][0] !== pb[id][0] || pa[id][1] !== pb[id][1]), "o desenho muda");
  assert.ok(Object.keys(pa).every((id) => pa[id][2] === pb[id][2]), "a camisa fica com o atleta");
  // 3-5-2: três zagueiros cobrindo o centro, alas abertos.
  const g = formationGeometry("3-5-2");
  assert.deepEqual(g.filter((x) => x.role === "CB").map((x) => Math.sign(x.w)), [1, 0, -1]);
  assert.ok(g.filter((x) => x.role === "WBM").every((x) => Math.abs(x.w) > 0.8));
});

test("QA-04: expulsão — 10 peças de um lado, 11 do outro; ninguém repetido", () => {
  const i = input();
  i.opp.slots[3] = null;
  const s = sceneAt(i, 2, 0.4);
  assert.equal(s.pieces.filter((p) => p.team === "opp").length, 10);
  assert.equal(s.pieces.filter((p) => p.team === "mine").length, 11);
  assert.equal(new Set(s.pieces.map((p) => p.key)).size, 21);
});

test("Determinismo: mesma partida, bloco e instante dão a mesma cena; outra partida dá outra", () => {
  assert.deepEqual(sceneAt(input(), 4, 0.37), sceneAt(input(), 4, 0.37));
  assert.notDeepEqual(blockBeats("a", 1), blockBeats("b", 1));
});

test("MOV-01/03: a bola está sempre com um atleta do time da posse; o bloco com a bola sobe", () => {
  for (let block = 0; block < 6; block++) {
    const beats = blockBeats("fla|pal|7|liga", block);
    assert.equal(beats.length, BEATS_PER_BLOCK + 1);
    for (const b of beats) {
      const s = sceneOfBeat(input(), b);
      const near = s.pieces.reduce((best, p) => (Math.hypot(p.x - s.ball.x, p.y - s.ball.y) < Math.hypot(best.x - s.ball.x, best.y - s.ball.y) ? p : best));
      assert.equal(near.team, b.poss, `bloco ${block}: a bola com o time da posse`);
      assert.ok(s.pieces.every((p) => p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1), "dentro do campo");
    }
  }
  const ataca = sceneOfBeat(input(), { poss: "mine", bd: 0.8, bx: 0.5, kickoff: false });
  const defende = sceneOfBeat(input(), { poss: "opp", bd: 0.2, bx: 0.5, kickoff: false });
  const media = (s: typeof ataca) => s.pieces.filter((p) => p.team === "mine" && !p.gk).reduce((a, p) => a + p.y, 0) / 10;
  assert.ok(media(ataca) < media(defende) - 0.2, "com a bola no ataque, o seu bloco está bem mais alto");
});

test("QA-05: bola num corredor e depois no outro — os dois blocos deslizam para o lado da bola", () => {
  const dir = sceneOfBeat(input(), { poss: "mine", bd: 0.55, bx: 0.85, kickoff: false });
  const esq = sceneOfBeat(input(), { poss: "mine", bd: 0.55, bx: 0.15, kickoff: false });
  const mx = (s: typeof dir, t: "mine" | "opp") => s.pieces.filter((p) => p.team === t && !p.gk).reduce((a, p) => a + p.x, 0) / 10;
  assert.ok(mx(dir, "mine") > mx(esq, "mine") + 0.05);
  assert.ok(mx(dir, "opp") > mx(esq, "opp") + 0.05);
  // Goleiros acompanham pouco, sem sair da meta.
  const gk = (s: typeof dir) => s.pieces.find((p) => p.team === "opp" && p.gk)!;
  assert.ok(Math.abs(gk(dir).x - 0.5) < 0.12 && gk(dir).y < 0.13);
});

test("Saída de bola no começo de cada tempo, com quem tem a vez (mandante no 1º, visitante no 2º)", () => {
  const b0 = blockBeats("x", 0, true)[0], b3 = blockBeats("x", 3, true)[0];
  assert.ok(b0.kickoff && b3.kickoff);
  assert.equal(b0.poss, "mine"); assert.equal(b3.poss, "opp");
  assert.equal(blockBeats("x", 0, false)[0].poss, "opp");
  // Os blocos se encadeiam: o 2º começa onde o 1º terminou.
  const a = blockBeats("x", 0), b = blockBeats("x", 1);
  assert.deepEqual({ ...b[0], kickoff: false }, { ...a[BEATS_PER_BLOCK], kickoff: false });
});

test("Distância mínima entre as peças (sem amontoado) em vários instantes", () => {
  let pior = Infinity;
  for (let block = 0; block < 6; block++) for (const t of [0, 0.25, 0.5, 0.75, 1]) {
    const s = sceneAt(input("3-5-2", "5-4-1"), block, t);
    for (let i = 0; i < s.pieces.length; i++) for (let j = i + 1; j < s.pieces.length; j++) {
      pior = Math.min(pior, Math.hypot((s.pieces[i].x - s.pieces[j].x) * 68, (s.pieces[i].y - s.pieces[j].y) * 105));
    }
  }
  assert.ok(pior > 2.5, `menor distância ${pior.toFixed(2)} m`);
});

test("Ciclo: bloco correndo anda pelo relógio; pausado fica na fração jogada; sem bloco, no fim do anterior", () => {
  assert.deepEqual(blockProgress({ indice: 2, desde: 1000, decorrido: null, ms: 4000 }, 3000), { block: 2, t: 0.5 });
  assert.deepEqual(blockProgress({ indice: 2, desde: null, decorrido: 1000, ms: 4000 }, 99999), { block: 2, t: 0.25 });
  assert.deepEqual(blockProgress({ indice: 3, desde: null, decorrido: null, ms: 4000 }, 99999), { block: 2, t: 1 });
  assert.deepEqual(blockProgress({ indice: 0, desde: null, decorrido: null, ms: null }, 5), { block: 0, t: 0 });
  assert.deepEqual(blockProgress({ indice: 6, desde: null, decorrido: null, ms: 4000 }, 5), { block: 5, t: 1 });
});

test("Formação desconhecida (dado antigo): monta pelas posições amplas, sem quebrar", () => {
  const g = formationGeometry(null, ["G", "D", "D", "D", "D", "M", "M", "M", "F", "F", "F"]);
  assert.equal(g.length, 11);
  assert.equal(g[0].role, "GK");
});
