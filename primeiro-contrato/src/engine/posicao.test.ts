// PC-010: depois de mudar de função por sugestão do treinador, o atleta pode
// voltar à posição de origem.
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoDeTeste } from "./teste-catalogo.ts";
import { abrirJanela, assinarPrimeiroContrato, avancar, decidir, novaCarreira, previaVoltaPosicao, voltarPosicaoOriginal } from "./carreira.ts";
import type { Carreira } from "./estado.ts";

const cat = catalogoDeTeste();

/** Carreira logo depois de aceitar uma adaptação de função do treinador. */
function adaptado(): Carreira {
  for (let s = 0; s < 300; s++) {
    let c = novaCarreira(cat, { semente: "pos" + s, nacionalidade: "BR", numero: 9, posicao: (["CA", "MEI", "ZAGD", "LE"] as const)[s % 4], pe: "D" });
    c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("serie_b")[s % 20].id);
    for (let i = 0; i < 400 && c.fase !== "encerrada"; i++) {
      const p = c.pendente;
      if (p && (p.tipo === "adaptacao" || p.tipo === "planoTreinador") && p.opcoes.some((o) => o.id === "aceitar")) return decidir(cat, c, "aceitar");
      if (p) c = decidir(cat, c, p.opcoes.find((o) => o.id === "manter")?.id ?? p.opcoes[0].id);
      else if (c.fase === "temporada") c = avancar(cat, c);
      else if (c.fase === "balanco") c = abrirJanela(cat, c);
    }
  }
  throw new Error("sem adaptação na amostra");
}

test("depois de aceitar a adaptação, dá para voltar à posição de origem", () => {
  const c = adaptado();
  const t = c.temporada!;
  assert.notEqual(t.funcao, c.atleta.posicao, "está jogando em outra função");
  const fam = { ...c.atleta.familiaridade };
  const pv = previaVoltaPosicao(cat, c)!;
  assert.ok(pv && pv.funcao === c.atleta.posicao && pv.atual === t.funcao);
  const v = voltarPosicaoOriginal(cat, c);
  const tv = v.temporada!;
  assert.equal(tv.funcao, c.atleta.posicao);
  assert.deepEqual(tv.previsao, pv.previsao);
  assert.ok(tv.concorrentes.every((x) => !x.id.includes(`-${t.funcao}-`)), "concorrentes da posição de origem");
  assert.deepEqual(v.atleta.familiaridade, fam, "familiaridade ganha fica");
  if (pv.planoAtivo) {
    assert.ok(v.planos.some((x) => x.estado === "encerrado" && /voltar à posição de origem/.test(x.resultado?.texto ?? "")));
    assert.ok(Math.abs((c.atleta.confianca - v.atleta.confianca) - 0.03) < 1e-9);
    assert.match(v.ultimaConsequencia!, /encerrou o plano de adaptação/);
  }
  assert.match(v.ultimaConsequencia!, /^Você volta a jogar como /);
  assert.ok(v.decisoes.some((d) => d.opcao === "voltar"));
  // Já na posição de origem: nada a fazer, e repetir não muda o save.
  assert.equal(previaVoltaPosicao(cat, v), null);
  assert.equal(voltarPosicaoOriginal(cat, v), v);
  assert.deepEqual(voltarPosicaoOriginal(cat, JSON.parse(JSON.stringify(c))), v, "determinístico");
  // A carreira segue normalmente.
  const depois = avancar(cat, v);
  assert.ok(depois.temporada!.partidas.length > t.partidas.length || depois.pendente || depois.fase !== "temporada");
});

test("na posição de origem, ou com decisão pendente, a opção não aparece", () => {
  let c = novaCarreira(cat, { semente: "pos-nada", nacionalidade: "BR", numero: 9, posicao: "CA", pe: "D" });
  c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("serie_b")[0].id);
  assert.equal(previaVoltaPosicao(cat, c), null);
  const a = adaptado();
  const comPendente = { ...a, pendente: { tipo: "rumor", chave: "x", ano: a.ano, opcoes: [{ id: "ok", rotulo: "ok" }], contexto: {} } } as Carreira;
  assert.equal(previaVoltaPosicao(cat, comPendente), null);
});
