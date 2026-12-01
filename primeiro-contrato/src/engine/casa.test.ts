// PC-007: perto do fim da carreira, quem joga fora do país de origem recebe
// propostas de clubes de casa para encerrar a carreira lá.
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoDeTeste } from "./teste-catalogo.ts";
import { abrirJanela, assinarPrimeiroContrato, avancar, decidir, novaCarreira } from "./carreira.ts";
import { gerarOfertas, IDADE_CASA, idadeEm } from "./mercado.ts";
import { paisDoClube } from "./perfil.ts";
import type { Carreira } from "./estado.ts";

const cat = catalogoDeTeste();

/** Carreira no balanço da 1ª temporada, num clube da liga dada, com a idade
 *  da temporada seguinte ajustada. */
function noBalanco(nacionalidade: string, ligaId: string, idadeSeguinte: number, semente = "casa"): Carreira {
  let c = novaCarreira(cat, { semente, nacionalidade, numero: 9, posicao: "CA", pe: "D" });
  c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga(ligaId)[2].id);
  for (let i = 0; i < 300 && c.fase !== "balanco"; i++) c = c.pendente ? decidir(cat, c, c.pendente.opcoes[0].id) : avancar(cat, c);
  c = JSON.parse(JSON.stringify(c));
  c.atleta.anoNascimento = c.ano + 1 - idadeSeguinte;
  return c;
}

test("fora do país, com 31+: toda janela traz proposta de casa, com papel em campo e contrato curto", () => {
  for (const [nac, pais, liga] of [["BR", "Brasil", "ligue_2"], ["AR", "Argentina", "la_liga"], ["UY", "Uruguai", "serie_a_italia"]] as const) {
    for (const idade of [31, 33, 36]) {
      const c = noBalanco(nac, liga, idade, `casa-${nac}-${idade}`);
      const casa = gerarOfertas(cat, c).filter((o) => o.casa);
      assert.ok(casa.length >= 1 && casa.length <= 2, `${nac} ${idade}: ${casa.length}`);
      for (const o of casa) {
        assert.equal(paisDoClube(cat, o.clubeId), pais);
        assert.notEqual(o.papel, "Promessa");
        assert.equal(o.tipo, "transferencia");
        assert.equal(o.duracao, idade >= 33 ? 1 : 2);
        assert.match(o.motivo, new RegExp(`encerrar a carreira (no|na|em) ${pais}`));
      }
    }
  }
});

test("antes dos 31, ou já jogando em casa: nenhuma proposta de casa", () => {
  assert.equal(gerarOfertas(cat, noBalanco("BR", "ligue_2", IDADE_CASA - 1)).filter((o) => o.casa).length, 0);
  assert.equal(gerarOfertas(cat, noBalanco("BR", "serie_b", 34)).filter((o) => o.casa).length, 0);
});

test("ex-clube de casa tem prioridade, com o motivo da torcida; determinístico", () => {
  const c = noBalanco("BR", "ligue_2", 32, "casa-ex");
  const ex = cat.clubesDaLiga("serie_d")[5];
  const h = JSON.parse(JSON.stringify(c.historico[0]));
  Object.assign(h, { ano: c.ano - 3, clubeId: ex.id, clubeNome: ex.nome, ligaId: "serie_d", pais: "Brasil" });
  c.historico.unshift(h);
  c.torcida = { ...c.torcida, [ex.id]: { ...(Object.values(c.torcida)[0] ?? {}), identificacao: 82 } as never };
  const casa = gerarOfertas(cat, c).filter((o) => o.casa);
  assert.equal(casa[0].clubeId, ex.id);
  assert.match(casa[0].motivo, /A torcida ainda lembra de você: identificação 82 de 100\./);
  assert.deepEqual(gerarOfertas(cat, JSON.parse(JSON.stringify(c))), gerarOfertas(cat, c));
});

test("carreiras inteiras fora: a volta para casa aparece e pode ser aceita até o fim", () => {
  let vistas = 0, aceitas = 0;
  for (let s = 0; s < 6; s++) {
    let c = novaCarreira(cat, { semente: "volta" + s, nacionalidade: "BR", numero: 9, posicao: "CA", pe: "D" });
    c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("ligue_2")[s].id);
    for (let i = 0; i < 900 && c.fase !== "encerrada"; i++) {
      const p = c.pendente;
      if (p?.tipo === "janela") {
        const casa = (p.ofertas ?? []).find((o) => o.casa);
        const fora = c.vinculo && paisDoClube(cat, c.vinculo.clubeId) !== "Brasil" && !c.emprestimo;
        if (fora && idadeEm(c.atleta, c.ano + 1) >= IDADE_CASA && idadeEm(c.atleta, c.ano + 1) < 40) assert.ok(casa, `janela ${c.ano} sem proposta de casa`);
        if (casa) { vistas++; if (idadeEm(c.atleta, c.ano + 1) >= 34) { c = decidir(cat, c, casa.id); aceitas++; continue; } }
        // Até lá, fica fora (renova ou segue).
        const fica = p.opcoes.find((o) => o.id === "ficar" || o.id.startsWith("renovacao")) ?? p.opcoes.find((o) => !(p.ofertas ?? []).find((x) => x.id === o.id)?.casa) ?? p.opcoes[0];
        c = decidir(cat, c, fica.id);
      } else if (p) c = decidir(cat, c, p.tipo === "aposentadoria" ? (idadeEm(c.atleta, c.ano) >= 36 ? "encerrar" : p.opcoes[0].id) : p.opcoes[0].id);
      else if (c.fase === "temporada") c = avancar(cat, c);
      else if (c.fase === "balanco") c = abrirJanela(cat, c);
    }
    assert.equal(c.fase, "encerrada");
  }
  assert.ok(vistas > 0 && aceitas > 0, `vistas ${vistas}, aceitas ${aceitas}`);
});
