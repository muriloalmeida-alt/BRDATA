// PC-006: resumo do fim da carreira (títulos, convocações e notícia),
// derivado do save, sem fato inventado e determinístico.
import test from "node:test";
import assert from "node:assert/strict";
import { totais } from "./carreira.ts";
import type { Carreira } from "./estado.ts";
import { resumoDaCarreira } from "./resumo.ts";
import { jogarAutomatico } from "./simular-lote.test.ts";

const pol = (s: number) => (c: Carreira) => {
  const p = c.pendente!;
  if (p.tipo === "aposentadoria") return (c.ano - c.atleta.anoNascimento) >= 33 ? "encerrar" : p.opcoes[0].id;
  return p.opcoes[(s + c.ano) % p.opcoes.length].id;
};

test("carreiras encerradas: títulos e convocações batem com o save; a notícia cita só fatos guardados", () => {
  let comTitulo = 0, comConvocacao = 0;
  for (let s = 0; s < 16; s++) {
    const c = jogarAutomatico("resumo" + s, ["CA", "MEI", "ZAGD", "GOL"][s % 4], s % 3, pol(s));
    assert.equal(c.fase, "encerrada");
    const r = resumoDaCarreira(c);
    const tot = totais(c);
    assert.equal(r.titulos.length, tot.titulos);
    assert.equal(r.convocacoes.total, tot.convocacoes);
    assert.equal(r.convocacoes.porAno.reduce((n, a) => n + a.vezes, 0) + r.convocacoes.legado, tot.convocacoes);
    const texto = [r.noticia.manchete, r.noticia.linhaFina, ...r.noticia.paragrafos].join(" ");
    const ini = c.historico[0], fim = c.historico[c.historico.length - 1];
    assert.ok(texto.includes(ini.clubeNome) && texto.includes(String(ini.ano)), "começo da carreira");
    assert.ok(texto.includes(fim.clubeNome) && texto.includes(String(fim.ano)), "despedida");
    assert.ok(texto.includes(tot.jogos.toLocaleString("pt-BR")), "total de jogos");
    for (const t of r.titulos) assert.ok(texto.includes(t.clubeNome), `clube do título ${t.nome} na notícia`);
    if (tot.convocacoes) assert.ok(texto.includes(r.convocacoes.selecao) && texto.includes(String(tot.convocacoes)));
    else assert.ok(!/convoca/i.test(texto), "sem convocação, a notícia não fala em seleção");
    if (!tot.titulos) assert.ok(!/campeão|título|taça|prateleira/i.test(texto), "sem título, a notícia não fala em título");
    assert.ok(!/undefined|NaN|null/.test(texto));
    assert.deepEqual(resumoDaCarreira(JSON.parse(JSON.stringify(c))), r, "determinístico");
    comTitulo += tot.titulos ? 1 : 0; comConvocacao += tot.convocacoes ? 1 : 0;
  }
  assert.ok(comTitulo > 0, "a amostra tem carreira com título");
});

test("save antigo: título e convocações legadas entram no resumo sem detalhe inventado", () => {
  const c = jogarAutomatico("resumo-legado", "CA", 1, pol(1));
  const v = JSON.parse(JSON.stringify(c)) as Carreira;
  v.titulos = [];
  v.historico[2].titulo = true; delete v.historico[2].titulos;
  v.selecao = { ...v.selecao, convocacoes: [], legado: 2 };
  v.marcos = v.marcos.filter((m) => m.tipo !== "convocacao");
  const r = resumoDaCarreira(v);
  assert.equal(r.titulos.length, 1);
  assert.equal(r.titulos[0].legado, true);
  assert.equal(r.convocacoes.total, 2);
  assert.deepEqual(r.convocacoes.porAno, []);
  assert.equal(r.convocacoes.primeira, null);
  assert.match(r.noticia.paragrafos.join(" "), /somou 2 convocações\./);
});

test("plural e goleiro: 1 título, jogos sem sofrer gol", () => {
  const c = jogarAutomatico("resumo-gol", "GOL", 1, pol(2));
  const v = JSON.parse(JSON.stringify(c)) as Carreira;
  v.titulos = v.titulos.slice(0, 1);
  v.historico.forEach((h) => { if (h.titulo && !h.titulos) h.titulo = false; });
  v.selecao = { ...v.selecao, convocacoes: [], legado: 0 };
  const r = resumoDaCarreira(v);
  if (r.titulos.length === 1) assert.match(r.noticia.manchete, /se aposenta campeão$/);
  assert.match(r.noticia.linhaFina, /jogos sem sofrer gol\.$/);
});
