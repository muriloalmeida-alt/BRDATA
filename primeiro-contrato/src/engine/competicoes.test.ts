// PC-004: competições (liga, grupo, zona e mata-mata), títulos e pirâmide
// brasileira. Recalcula pontos e campeões pela lista de placares.
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoDeTeste } from "./teste-catalogo.ts";
import { chaveDaEdicao, edicaoDa, jogosDoClube, ligaDoClubeNoAno, piramideBrasil, SERIES_BR, tabelasDaEdicao, type Edicao } from "./competicoes.ts";
import { abrirJanela, assinarPrimeiroContrato, avancar, decidir, novaCarreira, totais } from "./carreira.ts";
import { migrarSave } from "./save.ts";
import type { Carreira } from "./estado.ts";

const cat = catalogoDeTeste();

function pontosPelaLista(ed: Edicao, jogos = ed.jogos) {
  const t = new Map<string, { pts: number; j: number; gp: number; gc: number }>();
  for (const j of jogos) {
    for (const [id, a, b] of [[j.casa, j.gh, j.ga], [j.fora, j.ga, j.gh]] as const) {
      const x = t.get(id) ?? { pts: 0, j: 0, gp: 0, gc: 0 };
      x.j++; x.gp += a; x.gc += b; x.pts += a > b ? 3 : a === b ? 1 : 0;
      t.set(id, x);
    }
  }
  return t;
}

test("pontos corridos (Europa e Brasil): tabela recalculada da lista de placares; campeão = 1º; todos jogam turno e returno", () => {
  for (const liga of ["premier_league", "bundesliga", "la_liga", "brasileirao", "serie_d"]) {
    const ed = edicaoDa(cat, "pc4", liga, 2028)!;
    const n = ed.participantes.length;
    assert.equal(ed.jogos.length, n * (n - 1), `${liga}: turno e returno`);
    for (const id of ed.participantes) assert.equal(jogosDoClube(ed, id).length, 2 * (n - 1));
    const [tab] = tabelasDaEdicao(cat, ed, null);
    const ref = pontosPelaLista(ed);
    for (const l of tab.linhas) {
      const r = ref.get(l.clubeId)!;
      assert.equal(l.pts, r.pts); assert.equal(l.j, r.j); assert.equal(l.gp, r.gp); assert.equal(l.gc, r.gc);
      assert.equal(l.pts, 3 * l.v + l.e);
    }
    for (let i = 1; i < tab.linhas.length; i++) assert.ok(tab.linhas[i - 1].pts >= tab.linhas[i].pts, "ordem por pontos");
    assert.equal(ed.titulos.length, 1);
    assert.equal(ed.titulos[0].campeao, tab.linhas[0].clubeId);
    // Classificação parcial: só jogos até a data.
    const meio = ed.jogos[Math.floor(ed.jogos.length / 2)].data;
    const parcial = tabelasDaEdicao(cat, ed, meio)[0];
    assert.equal(parcial.linhas.reduce((s, l) => s + l.j, 0), 2 * ed.jogos.filter((j) => j.data <= meio).length);
  }
});

test("desempate do Brasil: empate em pontos decide por vitórias, depois saldo e gols pró", () => {
  let checados = 0;
  for (let ano = 2027; ano < 2033; ano++) {
    for (const liga of SERIES_BR) {
      const [tab] = tabelasDaEdicao(cat, edicaoDa(cat, "desemp", liga, ano)!, null);
      for (let i = 1; i < tab.linhas.length; i++) {
        const a = tab.linhas[i - 1], b = tab.linhas[i];
        if (a.pts !== b.pts) continue;
        checados++;
        const ch = [a.v - b.v, (a.gp - a.gc) - (b.gp - b.gc), a.gp - b.gp].find((x) => x !== 0);
        if (ch !== undefined) assert.ok(ch > 0, `${liga} ${ano}: ${a.clubeId} antes de ${b.clubeId}`);
      }
    }
  }
  assert.ok(checados > 10, "amostra com empates em pontos");
});

test("zonas e mata-mata (Argentina): vencedor de cada confronto avança; campeões do Apertura e do Clausura vêm da final", () => {
  const ed = edicaoDa(cat, "pc4", "arg_liga_profesional", 2027)!;
  const zonas = tabelasDaEdicao(cat, ed, null).filter((t) => t.fase === "Apertura");
  assert.equal(zonas.length, 2);
  // Pontos da zona = todos os jogos do clube no Apertura (inclui interzonais).
  const ref = pontosPelaLista(ed, ed.jogos.filter((j) => j.fase === "Apertura"));
  for (const z of zonas) for (const l of z.linhas) assert.equal(l.pts, ref.get(l.clubeId)!.pts);
  // Oitavas: os 8 melhores de cada zona.
  const oitavas = ed.confrontos.filter((c) => c.etapa === "Apertura-oitavas");
  const classificados = new Set(zonas.flatMap((z) => z.linhas.slice(0, 8).map((l) => l.clubeId)));
  assert.equal(oitavas.length, 8);
  for (const c of oitavas) { assert.ok(classificados.has(c.a) && classificados.has(c.b)); }
  for (const etapa of ["Apertura-quartas", "Apertura-semis", "Apertura-final"]) {
    const ant = ed.confrontos.filter((c) => c.etapa === ({ "Apertura-quartas": "Apertura-oitavas", "Apertura-semis": "Apertura-quartas", "Apertura-final": "Apertura-semis" } as Record<string, string>)[etapa]);
    const venc = new Set(ant.map((c) => c.vencedor));
    for (const c of ed.confrontos.filter((x) => x.etapa === etapa)) assert.ok(venc.has(c.a) && venc.has(c.b), `${etapa}: só vencedores`);
  }
  // Jogo único empatado: decidido na prorrogação ou nos pênaltis.
  for (const c of ed.confrontos) {
    const p = c.placares[0];
    if (c.pernas === 1 && p.gh === p.ga) assert.ok(c.como && c.como !== "agregado", `${c.id} sem decisão`);
  }
  const final = ed.confrontos.find((c) => c.etapa === "Apertura-final")!;
  assert.equal(ed.titulos.find((t) => t.torneio === "Apertura")!.campeao, final.vencedor);
  assert.ok(chaveDaEdicao(ed, null).some((e) => e.etapa === "Apertura-final"));
  // Nenhum resultado à frente da data na chave parcial.
  const data = ed.jogos.find((j) => j.fase === "Apertura-quartas")!.data;
  for (const e of chaveDaEdicao(ed, data)) for (const c of e.confrontos) for (const j of c.jogos) assert.ok(j.data <= data);
});

test("grupos (Colômbia, quadrangulares): tabela por grupo só com os jogos entre eles", () => {
  const ed = edicaoDa(cat, "pc4", "col_primera_a", 2027)!;
  const grupos = tabelasDaEdicao(cat, ed, null).filter((t) => t.fase === "Clausura-quadrangular");
  assert.equal(grupos.length, 2);
  for (const g of grupos) {
    assert.equal(g.linhas.length, 4);
    for (const l of g.linhas) assert.equal(l.j, 6, "turno e returno no grupo");
  }
});

test("edições determinísticas pela semente e diferentes entre sementes", () => {
  const a = edicaoDa(cat, "x1", "uru_primera", 2029)!, b = edicaoDa(cat, "x1", "uru_primera", 2029)!;
  assert.deepEqual(a.titulos, b.titulos);
  const outra = edicaoDa(cat, "x2", "uru_primera", 2029)!;
  assert.notDeepEqual(a.jogos.map((j) => j.gh), outra.jogos.map((j) => j.gh));
});

test("pirâmide brasileira: 20 clubes por série, 4 sobem e 4 descem por fronteira; D troca 4 com o catálogo", () => {
  for (let ano = 2027; ano <= 2034; ano++) {
    const p = piramideBrasil(cat, "pir", ano);
    const todos = SERIES_BR.flatMap((l) => p.series[l]);
    for (const l of SERIES_BR) assert.equal(p.series[l].length, 20, `${l} ${ano}`);
    assert.equal(new Set(todos).size, 80, "nenhum clube em duas séries");
    assert.equal(p.fora.length + 80, cat.clubesDaLiga("serie_d").length + 60);
    if (ano === 2027) continue;
    const ant = piramideBrasil(cat, "pir", ano - 1);
    const a = edicaoDa(cat, "pir", "brasileirao", ano - 1)!, b = edicaoDa(cat, "pir", "serie_b", ano - 1)!;
    for (const id of b.sobem) assert.ok(p.series.brasileirao.includes(id) && ant.series.serie_b.includes(id));
    for (const id of a.descem) assert.ok(p.series.serie_b.includes(id));
    assert.equal(a.descem.length, 4); assert.equal(b.sobem.length, 4);
    const d = edicaoDa(cat, "pir", "serie_d", ano - 1)!;
    for (const id of d.descem) assert.ok(p.fora.includes(id), "últimos da D saem da pirâmide");
    for (const id of b.sobem) assert.equal(ligaDoClubeNoAno(cat, "pir", id, ano), "brasileirao");
  }
});

// ───────────── títulos na carreira ─────────────

function jogar(c: Carreira, cond: (c: Carreira) => boolean, pol = (x: Carreira) => x.pendente!.opcoes[0].id) {
  for (let i = 0; i < 900 && !cond(c); i++) {
    if (c.pendente) c = decidir(cat, c, pol(c));
    else if (c.fase === "temporada") c = avancar(cat, c);
    else if (c.fase === "balanco") c = abrirJanela(cat, c);
    else break;
  }
  return c;
}

test("título elegível: gravado uma vez, com participação; recarregar e reabrir não duplicam", () => {
  // Clube campeão da LaLiga 2027-28 nesta semente; atleta modesto para ter minutos? Basta ter jogado.
  let achou: Carreira | null = null;
  for (let s = 0; s < 12 && !achou; s++) {
    const semente = "tit" + s;
    const campeao = edicaoDa(cat, semente, "la_liga", 2027)!.titulos[0].campeao;
    let c = novaCarreira(cat, { semente, nacionalidade: "ES", numero: 9, posicao: "CA", pe: "D" });
    c = assinarPrimeiroContrato(cat, c, campeao);
    c = jogar(c, (x) => x.historico.length >= 1);
    if (c.historico[0].jogos > 0) achou = c;
  }
  assert.ok(achou, "carreira no clube campeão com minutos");
  const c = achou!;
  const h = c.historico[0];
  assert.equal(c.titulos.length, 1);
  const t = c.titulos[0];
  assert.equal(t.edicaoId, h.edicao);
  assert.equal(t.clubeId, h.clubeId);
  assert.ok(t.minutos > 0 && t.jogos > 0 && t.fases.length > 0);
  assert.deepEqual(h.titulos, [t.id]);
  assert.equal(h.titulo, true);
  assert.equal(c.marcos.filter((m) => m.tipo === "titulo").length, 1);
  // Recarregar: o título aparece uma vez.
  const r = migrarSave(JSON.parse(JSON.stringify(c)))!;
  assert.equal(r.titulos.length, 1);
  assert.equal(totais(r).titulos, 1);
  // Seguir a carreira não duplica o título daquela edição.
  const depois = jogar(r, (x) => x.historico.length >= 2);
  assert.equal(depois.titulos.filter((x) => x.id === t.id).length, 1);
});

test("sem minutos pelo campeão, sem título; formato simplificado nunca gera título", () => {
  for (let s = 0; s < 6; s++) {
    let c = novaCarreira(cat, { semente: "simp" + s, nacionalidade: "BR", numero: 9, posicao: "CA" });
    // Clube da Série D fora dos 20 da pirâmide: temporada simplificada.
    const fora = piramideBrasil(cat, c.semente, 2027).fora[0];
    c = assinarPrimeiroContrato(cat, c, fora);
    c = jogar(c, (x) => x.historico.length >= 1);
    const h = c.historico[0];
    assert.equal(h.simplificada, true);
    assert.equal(h.titulo, false);
    assert.equal(c.titulos.length, 0);
  }
});

test("saves antigos: títulos legados preservados e contados uma vez; temporada legada segue no calendário antigo", () => {
  let c = novaCarreira(cat, { semente: "leg", nacionalidade: "BR", numero: 9, posicao: "CA" });
  c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("premier_league")[0].id);
  c = jogar(c, (x) => x.historico.length >= 1 && x.fase === "temporada" && x.temporada!.jogoAtual > 3);
  const v3 = JSON.parse(JSON.stringify(c));
  v3.schema = 3;
  delete v3.titulos; delete v3.selecao; delete v3.atleta.pe; delete v3.temporada.edicao;
  for (const h of v3.historico) { delete h.titulos; delete h.edicao; h.titulo = true; }
  const m = migrarSave(v3)!;
  assert.equal(m.schema, 4);
  assert.equal(m.atleta.pe, null);
  assert.equal(m.titulos.length, 0);
  assert.equal(totais(m).titulos, m.historico.length, "feito antigo preservado sem recálculo");
  assert.equal(m.temporada!.edicao, null);
  const fim = jogar(m, (x) => x.historico.length > c.historico.length);
  const h = fim.historico[c.historico.length];
  assert.equal(h.simplificada, false, "liga verificada continua com formato verificado");
  assert.equal(h.edicao, null, "a temporada em andamento termina no calendário em que começou");
  assert.equal(h.titulo, false);
});
