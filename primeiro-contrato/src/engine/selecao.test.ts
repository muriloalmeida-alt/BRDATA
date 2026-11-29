// PC-004: convocação só para estrelas; janela, lesão e vaga; perfil (pé e
// país) nas ofertas e diálogos; determinismo entre assistir e pular.
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoDeTeste } from "./teste-catalogo.ts";
import { abrirJanela, assinarPrimeiroContrato, avancar, decidir, edicaoDaTemporada, marcarExibidos, novaCarreira, sugestoesIniciais } from "./carreira.ts";
import { avaliarEstrela, decidirJanela, janelasDaTemporada } from "./selecao.ts";
import { encaixeNoClube, perfilTatico } from "./perfil.ts";
import { motivosDoInteresse, projetarPapel } from "./mercado.ts";
import { migrarSave } from "./save.ts";
import type { Carreira, Partida } from "./estado.ts";
import { jogarAutomatico } from "./simular-lote.test.ts";

const cat = catalogoDeTeste();

function jogar(c: Carreira, cond: (c: Carreira) => boolean, pol = (x: Carreira) => x.pendente!.opcoes[0].id) {
  for (let i = 0; i < 900 && !cond(c); i++) {
    if (c.pendente) c = decidir(cat, c, pol(c));
    else if (c.fase === "temporada") c = avancar(cat, c);
    else if (c.fase === "balanco") c = abrirJanela(cat, c);
    else break;
  }
  return c;
}

/** Carreira na 3ª temporada com as duas anteriores trocadas por um
 *  histórico controlado (nota, gols, minutos, liga e reputação). */
function cenario(o: { nota: number; gols: number; ligaId: string; reputacao: number; semente?: string }): Carreira {
  let c = novaCarreira(cat, { semente: o.semente ?? "sel", nacionalidade: "BR", numero: 9, posicao: "CA" });
  c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("serie_b")[0].id);
  c = jogar(c, (x) => x.historico.length >= 2 && x.fase === "temporada");
  c = JSON.parse(JSON.stringify(c));
  for (const h of c.historico) {
    h.ligaId = o.ligaId; h.funcao = "CA";
    h.partidas = Array.from({ length: 38 }, (_, i): Partida => ({
      chave: `${h.ano}:${i + 1}`, rodada: i + 1, adversarioId: "", adversarioNome: "", mandante: true, golsPro: 2, golsContra: 1,
      situacao: "titular", minutos: 90, nota: o.nota, gols: o.gols, assistencias: 0, desarmes: 0, defesas: 0, semSofrer: false, marcos: [],
    }));
  }
  c.temporada!.partidas = [];
  c.atleta.reputacao = o.reputacao;
  return c;
}

test("boa fase abaixo do patamar de estrela: nunca convoca", () => {
  const c = cenario({ nota: 7.1, gols: 0, ligaId: "serie_b", reputacao: 40 });
  const av = avaliarEstrela(cat, c);
  assert.equal(av.nivel, "nenhuma");
  for (let idx = 1; idx < 38; idx++) assert.equal(decidirJanela(cat, c, c.temporada!, idx).convocado, false);
  // Overall alto sozinho não convoca.
  c.atleta.nivel = 95;
  assert.equal(avaliarEstrela(cat, c).nivel, "nenhuma");
});

test("estrela nacional e mundial: classificação verificável com razão esportiva", () => {
  const n = avaliarEstrela(cat, cenario({ nota: 7.5, gols: 1, ligaId: "brasileirao", reputacao: 60 }));
  assert.equal(n.nivel, "nacional");
  assert.match(n.motivo, /^Estrela nacional: média .* ajustada à força da liga/);
  const m = avaliarEstrela(cat, cenario({ nota: 8.0, gols: 1, ligaId: "premier_league", reputacao: 80 }));
  assert.equal(m.nivel, "mundial");
  // Mesma produção numa liga mais fraca não chega a mundial.
  assert.notEqual(avaliarEstrela(cat, cenario({ nota: 8.0, gols: 1, ligaId: "serie_c", reputacao: 80 })).nivel, "mundial");
  // Amostra pequena não classifica.
  const pouco = cenario({ nota: 8.5, gols: 2, ligaId: "premier_league", reputacao: 90 });
  pouco.historico[0].partidas = []; pouco.historico[1].partidas = pouco.historico[1].partidas!.slice(0, 10);
  assert.equal(avaliarEstrela(cat, pouco).nivel, "nenhuma");
});

test("estrela: convocação depende de vaga e disponibilidade; mundial quase sempre tem vaga", () => {
  const c = cenario({ nota: 7.5, gols: 1, ligaId: "brasileirao", reputacao: 60 });
  const t = c.temporada!;
  const res = Array.from({ length: 30 }, (_, i) => decidirJanela(cat, c, t, i + 1));
  assert.ok(res.some((r) => r.convocado), "estrela nacional é chamada em alguma janela");
  const semVaga = res.find((r) => !r.convocado);
  assert.ok(semVaga && /Sem vaga de centroavante/.test(semVaga.motivo), "falta de vaga explicada");
  // Lesão na janela: não convoca e explica.
  t.lesao = { inicio: 4, retorno: 9, liberacao: null } as typeof t.lesao;
  const lesionado = decidirJanela(cat, c, t, 5);
  assert.equal(lesionado.convocado, false);
  assert.match(lesionado.motivo, /lesão/);
  const m = cenario({ nota: 8.0, gols: 1, ligaId: "premier_league", reputacao: 80 });
  const rm = Array.from({ length: 30 }, (_, i) => decidirJanela(cat, m, m.temporada!, i + 1));
  assert.ok(rm.filter((r) => r.convocado).length >= 24);
});

test("janela fechada: convocações só acontecem nos jogos de janela da seleção", () => {
  let vistas = 0;
  for (let s = 0; s < 24; s++) {
    const pol = (c: Carreira) => { const p = c.pendente!; if (p.tipo === "aposentadoria") return (c.ano - c.atleta.anoNascimento) >= 34 ? "encerrar" : p.opcoes[0].id; return p.opcoes[(s + c.ano) % p.opcoes.length].id; };
    const c = jogarAutomatico("cal" + s, ["CA", "PE", "MEI", "ZAGD"][s % 4], s % 3, pol);
    for (const cv of c.selecao.convocacoes) {
      assert.notEqual(cv.nivel, "nenhuma");
      const h = c.historico.find((x) => x.ano === cv.ano)!;
      const t = { ...h, clubeId: h.clubeId, ano: h.ano, jogosTotal: h.jogosTotal, edicao: h.edicao } as never;
      const ed = h.edicao ? edicaoDaTemporada(cat, c.semente, t) : null;
      assert.ok(janelasDaTemporada(t, ed).includes(cv.janela), "só em janela");
      vistas++;
    }
  }
  assert.ok(vistas > 0, "a amostra tem convocações");
});

test("convocação legada pendente passa pelo critério novo (sai da fila na migração)", () => {
  let c = novaCarreira(cat, { semente: "legconv", nacionalidade: "BR", numero: 9, posicao: "CA" });
  c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("serie_b")[0].id);
  c = jogar(c, (x) => x.fase === "balanco");
  const v3 = JSON.parse(JSON.stringify(c));
  v3.schema = 3;
  delete v3.selecao; delete v3.titulos;
  v3.pendente = { tipo: "convocacao", chave: "convocacao", ano: c.ano, opcoes: [{ id: "ok", rotulo: "Continuar" }], contexto: { selecao: "Seleção Brasileira" } };
  v3.marcos.push({ tipo: "convocacao", ano: 2026, texto: "Primeira convocação · Seleção Brasileira" });
  const m = migrarSave(v3)!;
  assert.equal(m.pendente, null);
  assert.equal(m.selecao.legado, 1, "convocação histórica preservada");
  assert.equal(m.selecao.convocacoes.length, 0);
});

test("assistir, acelerar ou pular: mesma tabela, mesmos títulos e mesmas convocações", () => {
  const base = (exibir: boolean) => {
    let c = novaCarreira(cat, { semente: "det4", nacionalidade: "AR", numero: 9, posicao: "PE", pe: "E" });
    c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("arg_liga_profesional")[3].id);
    for (let i = 0; i < 900 && c.historico.length < 4; i++) {
      if (c.pendente) c = decidir(cat, c, c.pendente.opcoes[0].id);
      else if (c.fase === "temporada") { c = avancar(cat, c); if (exibir && c.temporada) c = marcarExibidos(c, c.temporada.partidas.length); }
      else if (c.fase === "balanco") c = abrirJanela(cat, c);
    }
    return { h: c.historico.map((h) => [h.colocacao, h.campanha, h.titulos]), t: c.titulos, s: c.selecao.convocacoes };
  };
  assert.deepEqual(base(true), base(false));
});

// ───────────── perfil: pé e país ─────────────

test("pé dominante: mesma semente e nível, encaixe e motivos diferentes; neutro sem pé", () => {
  const clube = cat.clubes.find((cl) => perfilTatico(cl.id).latEsqCanhoto && cat.liga(cl.ligaId)?.pais === "Brasil")!;
  const mk = (pe: "D" | "E" | null) => assinarPrimeiroContrato(cat, novaCarreira(cat, { semente: "pe1", nacionalidade: "BR", numero: 6, posicao: "LE", pe }), clube.id);
  const e = mk("E"), d = mk("D"), n = mk(null);
  assert.equal(e.atleta.nivel, d.atleta.nivel, "o pé não muda o nível");
  assert.equal(projetarPapel(cat, e, clube.id, e.ano).encaixe.valor, 1);
  assert.equal(projetarPapel(cat, d, clube.id, d.ano).encaixe.valor, -1);
  assert.equal(projetarPapel(cat, n, clube.id, n.ano).encaixe.valor, 0, "save antigo sem pé: neutro");
  assert.ok(projetarPapel(cat, e, clube.id, e.ano).minutosPrevistos >= projetarPapel(cat, d, clube.id, d.ano).minutosPrevistos);
  assert.ok(motivosDoInteresse(cat, e, clube.id, e.ano + 1).some((m) => /canhoto/.test(m)));
  assert.ok(!motivosDoInteresse(cat, d, clube.id, d.ano + 1).some((m) => /canhoto/.test(m)));
  assert.ok(motivosDoInteresse(cat, e, clube.id, e.ano + 1).length <= 2, "no máximo dois motivos");
  // Ponta: aberto x invertido com o mesmo pé.
  const aberto = cat.clubes.find((cl) => perfilTatico(cl.id).pontaDir === "aberto")!;
  const invertido = cat.clubes.find((cl) => perfilTatico(cl.id).pontaDir === "invertido")!;
  assert.equal(encaixeNoClube("D", "PD", aberto.id).valor, 1);
  assert.equal(encaixeNoClube("D", "PD", invertido.id).valor, -1);
  assert.equal(encaixeNoClube("E", "PD", invertido.id).valor, 1);
});

test("país de origem: sugestões domésticas no início; contrato internacional continua possível", () => {
  const pais = (id: string) => cat.liga(cat.clube(id)!.ligaId)!.pais;
  for (const [nac, nome] of [["BR", "Brasil"], ["AR", "Argentina"], ["ES", "Espanha"]] as const) {
    const c = novaCarreira(cat, { semente: "pais1", nacionalidade: nac, numero: 9, posicao: "CA", pe: "D" });
    const sug = sugestoesIniciais(cat, c);
    assert.ok(sug.slice(1).every((id) => pais(id) === nome), `${nac}: rotação e titular no país`);
  }
  // A escolha livre do catálogo continua: assinar fora do país funciona.
  const c = novaCarreira(cat, { semente: "pais1", nacionalidade: "BR", numero: 9, posicao: "CA", pe: "D" });
  const fora = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("ligue_2")[0].id);
  assert.equal(fora.vinculo!.clubeId, cat.clubesDaLiga("ligue_2")[0].id);
});
