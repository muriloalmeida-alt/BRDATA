// CAMPO-004 — as cores dos times no campinho.
import test from "node:test";
import assert from "node:assert/strict";
import { CLASH, FALLBACK_MINE, FALLBACK_OPP, colorDistance, matchKits, textOn } from "./kits.ts";

const FLA = { c1: "#E30613", c2: "#1A1A1A" }, INT = { c1: "#C8102E", c2: "#FFFFFF" };
const COR = { c1: "#1A1A1A", c2: "#FFFFFF" }, BOT = { c1: "#1A1A1A", c2: "#FFFFFF" };
const PAL = { c1: "#0B6E33", c2: "#F5F5F5" }, SAO = { c1: "#C8102E", c2: "#FFFFFF", c3: "#1A1A1A" };

test("Cores diferentes: cada time com a sua cor principal", () => {
  const k = matchKits(FLA, PAL, true);
  assert.deepEqual([k.home.fill, k.away.fill], [FLA.c1, PAL.c1]);
});

test("Cores parecidas: o visitante troca (Flamengo × Inter, Corinthians × Botafogo), o mandante nunca", () => {
  const a = matchKits(FLA, INT, true);
  assert.equal(a.home.fill, FLA.c1);
  assert.equal(a.away.fill, INT.c2);
  const b = matchKits(COR, BOT, false);
  assert.equal(b.home.fill, COR.c1);
  assert.equal(b.away.fill, BOT.c2);
  assert.ok(colorDistance(b.home.fill, b.away.fill) >= CLASH);
});

test("Todas as cores do visitante se confundem: branco ou grafite, o que mais se afasta", () => {
  const k = matchKits({ c1: "#FFFFFF", c2: "#F5F5F5" }, { c1: "#FAFAFA", c2: "#EEEEEE" }, true);
  assert.ok(colorDistance(k.home.fill, k.away.fill) >= CLASH);
});

test("Aro distinto do preenchimento; time verde ganha aro que não some na grama", () => {
  for (const t of [FLA, INT, COR, PAL, SAO]) {
    const k = matchKits(t, { c1: "#003399", c2: "#FFFFFF" }, true).home;
    assert.ok(colorDistance(k.ring, k.fill) >= 30, JSON.stringify(k));
  }
  const verde = matchKits({ c1: "#1E7A3D", c2: "#237440" }, PAL, true).home;
  assert.ok(colorDistance(verde.ring, "#1f6a36") >= 30, JSON.stringify(verde));
});

test("Número legível: preto no claro, branco no escuro", () => {
  assert.equal(textOn("#FFFFFF"), "#0b0f14");
  assert.equal(textOn("#FFC72C"), "#0b0f14");
  assert.equal(textOn("#1A1A1A"), "#ffffff");
  assert.equal(textOn("#003399"), "#ffffff");
});

test("Sem cor cadastrada ou cor inválida: as do DS (verde-limão para o seu time, azul para o adversário)", () => {
  assert.deepEqual(matchKits(null, null, true), { home: FALLBACK_MINE, away: FALLBACK_OPP });
  assert.deepEqual(matchKits({ c1: "vermelho" }, {}, false), { home: FALLBACK_OPP, away: FALLBACK_MINE });
  // Só o visitante sem cor, e a do DS se confundiria com o mandante: outra.
  const k = matchKits({ c1: "#8fd0f7", c2: "#08182a" }, null, false);
  assert.ok(colorDistance(k.home.fill, k.away.fill) >= CLASH);
});

test("Determinismo: a mesma partida, as mesmas cores", () => {
  assert.deepEqual(matchKits(SAO, INT, true), matchKits(SAO, INT, true));
});
