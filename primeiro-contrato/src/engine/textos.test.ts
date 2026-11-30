// Nenhuma decisão mostra "undefined", "NaN" ou "null" no texto (achado do
// Murilo, 30/11/2026: "O clube contratou um reforço (nível undefined)").
import test from "node:test";
import assert from "node:assert/strict";
import { catalogoDeTeste } from "./teste-catalogo.ts";
import { abrirJanela, assinarPrimeiroContrato, avancar, decidir, novaCarreira, sugestoesIniciais } from "./carreira.ts";
import { migrarSave } from "./save.ts";
import type { Carreira } from "./estado.ts";

const cat = catalogoDeTeste();
const RUIM = /\bundefined\b|\bNaN\b|\bnull\b/;
/** Só os textos (valores string), não os campos vazios do dado. */
const textos = (x: unknown): string[] => typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(textos) : [];

test("carreiras inteiras: textos de decisão sem undefined/NaN/null", () => {
  let decisoes = 0, reforcos = 0;
  for (let s = 0; s < 30; s++) {
    let c = novaCarreira(cat, { semente: "txt" + s, nacionalidade: ["BR", "AR", "ES"][s % 3], numero: 9, posicao: (["CA", "PE", "MEI", "VOLE", "ZAGD", "LE"] as const)[s % 6], pe: s % 2 ? "E" : "D" });
    c = assinarPrimeiroContrato(cat, c, sugestoesIniciais(cat, c)[s % 3]);
    for (let i = 0; i < 1200 && c.fase !== "encerrada"; i++) {
      const p = c.pendente;
      if (p) {
        decisoes++;
        if (p.tipo === "reforco") reforcos++;
        const txt = textos([p.contexto, p.opcoes]).join(" | ");
        assert.ok(!RUIM.test(txt), `${p.tipo} ${p.chave}: ${txt.slice(0, 200)}`);
        // Varia as respostas para passar por adaptação, segunda função etc.
        const op = p.tipo === "aposentadoria" ? ((c.ano - c.atleta.anoNascimento) >= 34 ? "encerrar" : p.opcoes[0].id) : p.opcoes[(s + i) % p.opcoes.length].id;
        c = decidir(cat, c, op);
      } else if (c.fase === "temporada") c = avancar(cat, c);
      else if (c.fase === "balanco") c = abrirJanela(cat, c);
      else break;
    }
    if (c.ultimaConsequencia) assert.ok(!RUIM.test(c.ultimaConsequencia), c.ultimaConsequencia);
  }
  assert.ok(decisoes > 500 && reforcos > 0, `decisões ${decisoes}, reforços ${reforcos}`);
});

test("save com o texto quebrado do reforço é corrigido ao carregar", () => {
  let c: Carreira = novaCarreira(cat, { semente: "txt-save", nacionalidade: "BR", numero: 9, posicao: "CA", pe: "D" });
  c = assinarPrimeiroContrato(cat, c, cat.clubesDaLiga("serie_b")[0].id);
  const v = JSON.parse(JSON.stringify(c));
  v.pendente = { tipo: "reforco", chave: "reforco:2027:x", ano: 2027, opcoes: [{ id: "disputar", rotulo: "Disputar espaço" }], contexto: { reforco: "um reforço", nivel: 0, pergunta: "O clube contratou um reforço (nível undefined) para a sua posição." } };
  const m = migrarSave(v)!;
  assert.equal(m.pendente!.contexto.pergunta, "O clube contratou um reforço para a sua posição.");
});
