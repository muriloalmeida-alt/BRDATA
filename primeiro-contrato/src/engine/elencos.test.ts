// PC-009: elencos reais do Touchline nos concorrentes, no reforço e nos
// textos; envelhecem e saem depois dos 35; clube sem elenco real segue com
// concorrentes gerados.
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoDeTeste } from "./teste-catalogo.ts";
import { gerarConcorrentes, IDADE_LIMITE_REAL, reaisDoSetor, reforcoReal } from "./elenco.ts";
import { abrirJanela, assinarPrimeiroContrato, avancar, decidir, novaCarreira } from "./carreira.ts";
import type { Posicao } from "./posicoes.ts";

const cat = catalogoDeTeste();
const el = cat.elencos!;
const nomesReais = (clubeId: string) => new Set((el.clubes[clubeId] ?? []).map((j) => j[1]));

test("arquivo de elencos: clubes do catálogo, setores válidos, sem jogador repetido no clube", () => {
  assert.ok(Object.keys(el.clubes).length >= 400);
  for (const [id, lista] of Object.entries(el.clubes)) {
    assert.ok(cat.clube(id), `clube ${id} no catálogo`);
    assert.ok(lista.every((j) => ["G", "D", "M", "A"].includes(j[2]) && j[1].length > 0));
    assert.equal(new Set(lista.map((j) => j[0])).size, lista.length);
  }
});

test("clube com elenco real: concorrentes reais do setor, um titular diferente por função", () => {
  const clube = cat.clubesDaLiga("brasileirao")[0].id;
  const reais = nomesReais(clube);
  const def: Posicao[] = ["ZAGD", "ZAGE", "LD", "LE"];
  const titulares = def.map((f) => gerarConcorrentes(cat, "el1", clube, f, 2027)[0]);
  for (const t of titulares) { assert.equal(t.simulado, false); assert.ok(reais.has(t.nome), t.nome); }
  assert.equal(new Set(titulares.map((t) => t.nome)).size, 4, "cada função da defesa com um titular real");
  const ca = gerarConcorrentes(cat, "el1", clube, "CA", 2027);
  const atacantes = new Set(reaisDoSetor(cat, clube, "ATA", 2027)!.map((x) => x.j[1]));
  assert.ok(ca.every((x) => !x.simulado && atacantes.has(x.nome)), "centroavante disputa com atacantes reais");
  assert.ok(ca[0].nivel > ca[1].nivel - 8, "titular acima do reserva, como antes");
  assert.deepEqual(gerarConcorrentes(cat, "el1", clube, "CA", 2027), ca, "determinístico");
});

test("clube sem elenco real (Série D): concorrentes gerados, marcados como simulados", () => {
  const d = cat.clubesDaLiga("serie_d").find((c) => !el.clubes[c.id])!;
  const conc = gerarConcorrentes(cat, "el2", d.id, "CA", 2027);
  assert.ok(conc.every((x) => x.simulado));
});

test("o tempo passa: idade sobe a cada ano e quem passa dos 35 sai do elenco", () => {
  const clube = cat.clubesDaLiga("brasileirao")[3].id;
  const agora = reaisDoSetor(cat, clube, "DEF", el.anoReferencia)!;
  const depois = reaisDoSetor(cat, clube, "DEF", el.anoReferencia + 6)!;
  assert.ok(depois.every((x) => x.idade <= IDADE_LIMITE_REAL));
  const mesmo = depois.find((x) => agora.some((y) => y.j[0] === x.j[0]))!;
  assert.equal(mesmo.idade, agora.find((y) => y.j[0] === mesmo.j[0])!.idade + 6);
  assert.ok(depois.length < agora.length, "veteranos se aposentaram");
  // Muito tempo depois, o clube fica sem reais no setor e volta aos gerados.
  const longe = gerarConcorrentes(cat, "el3", clube, "ZAGD", el.anoReferencia + 25);
  assert.ok(longe.every((x) => x.simulado));
});

test("reforço real: de outro clube do mesmo país, no auge, determinístico", () => {
  const clube = cat.clubesDaLiga("serie_b")[4];
  const r = reforcoReal(cat, "el4", clube.id, "CA", 2028)!;
  assert.ok(r);
  const origem = cat.clubes.find((c) => c.nome === r.clubeNome)!;
  assert.notEqual(origem.id, clube.id);
  assert.equal(cat.liga(origem.ligaId)!.pais, cat.liga(clube.ligaId)!.pais);
  assert.ok(r.idade >= 22 && r.idade <= 29);
  assert.ok(nomesReais(origem.id).has(r.nome));
  assert.deepEqual(reforcoReal(cat, "el4", clube.id, "CA", 2028), r);
});

test("carreira num clube real: textos citam jogadores reais, sem 'simulado'", () => {
  let vistos = 0;
  for (let s = 0; s < 8; s++) {
    let c = novaCarreira(cat, { semente: "eltxt" + s, nacionalidade: "BR", numero: 9, posicao: "CA", pe: "D" });
    const clube = cat.clubesDaLiga("serie_b")[s];
    c = assinarPrimeiroContrato(cat, c, clube.id);
    const reais = nomesReais(clube.id);
    for (let i = 0; i < 300 && c.historico.length < 2; i++) {
      const p = c.pendente;
      if (p) {
        const txt = JSON.stringify(p.contexto);
        if (/simulado/.test(txt) && c.vinculo?.clubeId === clube.id) assert.fail(`texto com 'simulado' em clube real: ${txt.slice(0, 160)}`);
        if ([...reais].some((n) => txt.includes(n))) vistos++;
        c = decidir(cat, c, p.opcoes[0].id);
      } else if (c.fase === "temporada") c = avancar(cat, c);
      else if (c.fase === "balanco") c = abrirJanela(cat, c);
    }
    for (const h of c.historico) if (h.clubeId === clube.id && /simulado/.test(h.fato)) assert.fail(`balanço com 'simulado': ${h.fato}`);
  }
  assert.ok(vistos > 0, "algum evento citou um jogador real do clube");
});
