// PC-005: estado da comparação da janela (opções por clube, colunas, troca,
// seleção, ações, negociação e termos efetivos), sem navegador.
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoDeTeste } from "../engine/teste-catalogo.ts";
import { abrirJanela, assinarPrimeiroContrato, avancar, decidir, negociar, novaCarreira } from "../engine/carreira.ts";
import type { Carreira } from "../engine/estado.ts";
import { pedidosDisponiveis, termosDoCaminho } from "../engine/negociacao.ts";
import { acoesDa, camposAlterados, caminhoEfetivo, colunasIniciais, consequenciaDe, opcoesDaDecisao, reconciliar, termosDe, termosOriginais, trocarColuna } from "./decisao.ts";

const cat = catalogoDeTeste();

/** Primeira janela de uma carreira que atende `cond` (sempre fica no clube). */
function janela(cond: (c: Carreira) => boolean, posicao: "CA" | "MEI" = "CA"): Carreira {
  for (let s = 0; s < 300; s++) {
    let c = novaCarreira(cat, { semente: "dec" + s, nacionalidade: "BR", numero: 9, posicao, pe: "D" });
    c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("serie_b")[s % 20].id);
    for (let i = 0; i < 400; i++) {
      if (c.pendente?.tipo === "janela") {
        if (cond(c)) return c;
        const ids = c.pendente.opcoes.map((o) => o.id);
        c = decidir(cat, c, ids.includes("ficar") ? "ficar" : ids[0]);
      } else if (c.pendente) c = decidir(cat, c, c.pendente.opcoes[0].id);
      else if (c.fase === "temporada") c = avancar(cat, c);
      else if (c.fase === "balanco") c = abrirJanela(cat, c);
      else break;
    }
  }
  throw new Error("cenário não encontrado");
}
const ids = (c: Carreira) => c.pendente!.opcoes.map((o) => o.id);
const temRenov = (c: Carreira) => ids(c).some((x) => x.startsWith("renovacao"));
const externas = (c: Carreira) => ids(c).filter((x) => x !== "ficar" && !x.startsWith("renovacao"));

test("renovação + contrato atual viram uma opção só do clube atual; abre com a 1ª externa e o atual", () => {
  const c = janela((x) => temRenov(x) && ids(x).includes("ficar") && externas(x).length >= 1);
  const ops = opcoesDaDecisao(c, c.pendente!);
  const atual = ops.find((o) => o.atual)!;
  assert.equal(ops.filter((o) => o.clubeId === c.vinculo!.clubeId).length, 1, "um clube, uma opção");
  assert.deepEqual(atual.variantes, [ids(c).find((x) => x.startsWith("renovacao")), "ficar"]);
  assert.equal(ops[ops.length - 1].chave, "atual");
  assert.deepEqual(colunasIniciais(ops), [externas(c)[0], "atual"]);
  const a = acoesDa(cat, c, c.pendente!, atual);
  assert.equal(a.primaria, `Continuar no ${c.vinculo!.clubeNome}`);
  assert.equal(a.confirmar, "Confirmar permanência");
  assert.equal(a.negociar, `Negociar com o ${c.vinculo!.clubeNome}`);
  const ext = ops.find((o) => !o.atual)!;
  assert.equal(acoesDa(cat, c, c.pendente!, ext).primaria, `Aceitar proposta do ${ext.clubeNome}`);
  assert.equal(acoesDa(cat, c, c.pendente!, ext).confirmar, "Confirmar transferência");
  // Termos do contrato vigente e consequência explicada.
  const t = termosDe(cat, c, c.pendente!, "ficar")!;
  assert.equal(t.prazo, `Até ${c.vinculo!.fim}`);
  assert.match(consequenciaDe(c, atual, t), /sem renovar/);
});

test("sem clube atual: abre com as duas primeiras propostas; uma opção: uma coluna; nenhuma: vazio", () => {
  const c = janela((x) => externas(x).length >= 2);
  const p = { ...c.pendente!, opcoes: c.pendente!.opcoes.filter((o) => o.id !== "ficar" && !o.id.startsWith("renovacao")) };
  const ops = opcoesDaDecisao(c, p);
  assert.ok(ops.every((o) => !o.atual));
  assert.deepEqual(colunasIniciais(ops), externas(c).slice(0, 2));
  const uma = { ...p, opcoes: p.opcoes.slice(0, 1) };
  assert.deepEqual(colunasIniciais(opcoesDaDecisao(c, uma)), [p.opcoes[0].id]);
  assert.deepEqual(colunasIniciais(opcoesDaDecisao(c, { ...p, opcoes: [] })), []);
});

test("troca de coluna: nunca o mesmo clube dos dois lados; seleção só cai se o clube sair", () => {
  const cols = ["a", "atual"];
  assert.deepEqual(trocarColuna(cols, 0, "atual", "a"), { cols, sel: "a" }, "já na comparação: ignora");
  assert.deepEqual(trocarColuna(cols, 0, "b", "atual"), { cols: ["b", "atual"], sel: "atual" }, "troca a outra coluna, mantém seleção");
  assert.deepEqual(trocarColuna(cols, 0, "b", "a"), { cols: ["b", "atual"], sel: null }, "selecionado saiu: limpa");
  assert.deepEqual(trocarColuna(cols, 1, "b", null), { cols: ["a", "b"], sel: null }, "duas propostas externas");
});

test("negociação: termos negociados viram o caminho efetivo, campos alterados destacados, sem segunda negociação", () => {
  const c0 = janela((x) => externas(x).length >= 1 && ids(x).includes("ficar"));
  const ext0 = opcoesDaDecisao(c0, c0.pendente!).find((o) => !o.atual)!;
  const disp = pedidosDisponiveis(c0, termosDoCaminho(cat, c0, c0.pendente!, ext0.baseNegociacao)!);
  assert.ok(disp.length > 0);
  for (const pedido of disp) {
    const c = negociar(cat, c0, ext0.baseNegociacao, pedido);
    const neg = c.pendente!.negociacoes![ext0.baseNegociacao];
    const ops = opcoesDaDecisao(c, c.pendente!);
    const ext = ops.find((o) => o.chave === ext0.chave);
    if (neg.resposta === "retirada") {
      assert.equal(ext, undefined, "proposta retirada sai da comparação");
      const r = reconciliar([ext0.chave, "atual"], ops, ext0.chave);
      assert.ok(!r.cols.includes(ext0.chave) && r.sel === null);
      continue;
    }
    assert.ok(ext);
    assert.equal(acoesDa(cat, c, c.pendente!, ext!).negociar, null, "uma negociação por proposta");
    if (neg.termos) {
      const ef = caminhoEfetivo(ext!, {});
      assert.equal(ef, `${ext0.baseNegociacao}#neg`);
      const novo = termosDe(cat, c, c.pendente!, ef)!;
      assert.ok(novo.negociado);
      const mud = camposAlterados(termosOriginais(cat, c, c.pendente!, ef), novo);
      assert.ok(mud.size > 0, "algum campo mudou");
      // Recusar a contraproposta: volta aos termos originais, que continuam válidos.
      assert.equal(caminhoEfetivo(ext!, { [ext!.chave]: ext0.baseNegociacao }), ext0.baseNegociacao);
      // A decisão usa o id do motor e grava uma vez.
      const d = decidir(cat, c, ef);
      assert.equal(d.pendente?.tipo === "janela", false);
      assert.equal(decidir(cat, d, ef), d, "repetir não muda o save");
    } else {
      assert.deepEqual(ext!.variantes, [ext0.baseNegociacao]);
    }
  }
});

test("reconciliar: mantém colunas válidas e completa com a próxima opção", () => {
  const ops = [{ chave: "x" }, { chave: "y" }, { chave: "atual" }].map((o) => ({ ...o, clubeId: o.chave, clubeNome: o.chave, atual: o.chave === "atual", variantes: [o.chave], baseNegociacao: o.chave }));
  assert.deepEqual(reconciliar(["z", "atual"], ops, "atual"), { cols: ["atual", "x"], sel: "atual" });
  assert.deepEqual(reconciliar(["x", "atual"], ops, "x"), { cols: ["x", "atual"], sel: "x" });
});
