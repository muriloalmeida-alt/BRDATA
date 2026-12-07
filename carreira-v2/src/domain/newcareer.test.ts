// ONBOARDING-001: o rascunho da nova carreira (etapas, dependências, configuração).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EMPTY_DRAFT, byRegion, cleanDraft, configOf, cupApplies, firstOpenStep, selectionSummary, stepProblem, toggleCountry, toggleLeague, type NewOptions } from "./newcareer.ts";
import { leagueNames, marketLeagues, marketList, NO_MARKET_FILTERS, type MarketInfo } from "./market.ts";
import type { Career, Player } from "./types.ts";

const op: NewOptions = {
  paises: [
    { codigo: "BR", nome: "Brasil", regiao: "america_sul", ligas: [{ id: "brasileirao", nome: "Brasileirão Série A", divisao: 1, clubes: 20 }, { id: "serie_b", nome: "Brasileirão Série B", divisao: 2, clubes: 20 }] },
    { codigo: "ES", nome: "Espanha", regiao: "europa", ligas: [{ id: "la_liga", nome: "La Liga", divisao: 1, clubes: 20 }, { id: "la_liga2", nome: "Segunda", divisao: 2, clubes: 22 }] },
    { codigo: "AR", nome: "Argentina", regiao: "america_sul", ligas: [{ id: "arg1", nome: "Liga Profesional", divisao: 1, clubes: 28 }] },
  ],
  copas: [{ id: "copa_brasil", nome: "Copa do Brasil", criterio: "x", so: "BR" }, { id: "LIB", nome: "Libertadores", criterio: "x", so: "america_sul" }, { id: "UCL", nome: "Champions", criterio: "x", so: "europa" }],
};

test("países por região, na ordem do catálogo", () => {
  assert.deepEqual(byRegion(op).map((g) => [g.nome, g.paises.map((p) => p.codigo)]), [["América do Sul", ["BR", "AR"]], ["Europa", ["ES"]]]);
});

test("país entra com a 1ª divisão marcada; sai com as ligas e o clube dele", () => {
  let d = toggleCountry(op, EMPTY_DRAFT, "ES");
  assert.deepEqual(d.ligas, ["la_liga"]);
  d = toggleLeague(d, "la_liga2");
  d = { ...d, clube: { id: "1", liga: "la_liga2", nome: "X", sigla: null, escudo: null } };
  d = toggleCountry(op, toggleCountry(op, d, "BR"), "ES");
  assert.deepEqual(d.paises, ["BR"]);
  assert.deepEqual(d.ligas, ["brasileirao"]);
  assert.equal(d.clube, null);
});

test("validação por etapa e a 1ª etapa em aberto", () => {
  assert.equal(stepProblem(op, EMPTY_DRAFT, 1), "Escolha ao menos um país.");
  let d = toggleCountry(op, toggleCountry(op, EMPTY_DRAFT, "BR"), "AR");
  assert.equal(stepProblem(op, d, 2), null);
  d = toggleLeague(d, "arg1");
  assert.match(stepProblem(op, d, 2)!, /Argentina/);
  assert.equal(firstOpenStep(op, d, 5), 2);
  d = toggleLeague(d, "arg1");
  assert.equal(firstOpenStep(op, d, 5), 4);
  d = { ...d, clube: { id: "9", liga: "arg1", nome: "Y", sigla: null, escudo: null }, nome: "  " };
  assert.equal(stepProblem(op, d, 4), "Informe o nome do treinador.");
  d = { ...d, nome: "Técnico" };
  assert.equal(firstOpenStep(op, d, 5), 5);
  assert.equal(selectionSummary(op, d), "2 países · 2 divisões · 48 clubes");
});

test("copas: ligadas por padrão, aplicáveis pela região do clube; configuração na ordem do catálogo", () => {
  let d = toggleCountry(op, toggleCountry(op, EMPTY_DRAFT, "ES"), "BR");
  d = { ...d, copas: { LIB: false }, clube: { id: "1", liga: "la_liga", nome: "X", sigla: null, escudo: null } };
  assert.equal(cupApplies(op, d, op.copas[0]), false);
  assert.equal(cupApplies(op, d, op.copas[2]), true);
  assert.deepEqual(configOf(op, d), { ligas: ["brasileirao", "la_liga"], copas: { copa_brasil: true, LIB: false, UCL: true } });
});

test("rascunho guardado: só o que existe no catálogo", () => {
  const d = cleanDraft(op, { paises: ["BR", "XX"], ligas: ["brasileirao", "la_liga", "zz"], copas: { LIB: false, NADA: false }, clube: { id: "1", liga: "la_liga", nome: "X" }, nome: "A" });
  assert.deepEqual(d, { paises: ["BR"], ligas: ["brasileirao"], copas: { LIB: false }, clube: null, nome: "A" });
  assert.deepEqual(cleanDraft(op, "lixo"), EMPTY_DRAFT);
});

const pl = (id: string, overall: number, value: number): Player => ({ id, name: `J ${id}`, group: "M", overall, value, age: 25 } as unknown as Player);
test("Mercado com vitrine: cada atleta uma vez, filtro de país e liga", () => {
  const career = { clubId: 1, leagueSquads: { "2": [pl("real_a", 70, 5), pl("b", 60, 3)] }, pendingOffersOut: [], favoritos: [] } as unknown as Career;
  const info = { clubes: [{ id: "2", nome: "Dois", sigla: null, divisao: "brasileirao" }], multi: false } as unknown as MarketInfo;
  const showcase = { clubes: [{ id: "3", nome: "Três", sigla: null, escudo: null, divisao: "la_liga", pais: "ES", ligaNome: "La Liga" }], elencos: { "3": [pl("c", 80, 9), pl("real_a~2", 70, 5), pl("b", 50, 1)] } };
  const leagues = leagueNames(op);
  const all = marketList(career, info, NO_MARKET_FILTERS, { showcase, leagues });
  assert.deepEqual(all.map((r) => [r.player.id, r.showcase, r.division]), [["c", true, "La Liga"], ["real_a", false, "Série A"], ["b", false, "Série A"]]);
  assert.deepEqual(marketList(career, info, { ...NO_MARKET_FILTERS, country: "ES" }, { showcase, leagues }).map((r) => r.player.id), ["c"]);
  assert.deepEqual(marketList(career, info, { ...NO_MARKET_FILTERS, div: "brasileirao" }, { showcase, leagues }).map((r) => r.player.id), ["real_a", "b"]);
  const m = marketLeagues(info, { showcase, leagues });
  assert.deepEqual(m.paises.map((p) => p.codigo), ["BR", "ES"]);
});
