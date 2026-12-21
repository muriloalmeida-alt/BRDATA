/* ===================================================================
   MOTOR — TÁTICA EM TRÊS DESENHOS E INSTRUÇÕES INDIVIDUAIS
   (SEMANA-001, R06, 16/12/2026)
   -------------------------------------------------------------------
   Puro. Os mesmos 11 titulares em três desenhos: a formação (a de
   sempre, `lineup.formation`), o desenho com bola e o desenho sem bola.
   Cada desenho de fase é só a contagem das linhas (defesa-meio-ataque).

   Efeito na força (multiplicadores do lado humano, maior = melhor nos
   dois eixos, como o tacticMod de forcaDoLado):
   - com bola: +2% de ataque por atacante a mais que a formação (−2% por
     atacante a menos) e +0,5% por meia a mais;
   - sem bola: +2% de defesa por defensor a mais que a formação e +0,5%
     por meia a mais;
   - transição: −1% nos dois eixos por jogador que troca de linha entre
     o desenho com bola e o sem bola (o custo de reorganizar);
   - instruções individuais (só titulares, só no grupo permitido): cada
     uma troca ataque por defesa (soma zero ou negativa).
   O total fica entre 0,92 e 1,08 por eixo. Sem desenhos nem instruções
   no save, o multiplicador é 1 (nada muda para saves antigos).
=================================================================== */
import * as posicoes from "./posicoes.js";

export const DESENHOS_COM_BOLA = ["2-3-5", "3-2-5", "3-4-3", "4-3-3", "4-4-2", "4-2-4"];
export const DESENHOS_SEM_BOLA = ["4-4-2", "4-5-1", "5-4-1", "5-3-2", "4-1-4-1", "3-5-2"];

export const INSTRUCOES = {
  apoiar: { nome: "Apoiar o ataque", grupos: ["D", "M"], atk: 0.006, def: -0.006 },
  ultrapassar: { nome: "Ultrapassar pelo lado", grupos: ["D"], atk: 0.008, def: -0.010 },
  cortar: { nome: "Cortar para dentro", grupos: ["M", "F"], atk: 0.004, def: -0.004 },
  segurar: { nome: "Segurar posição", grupos: ["D", "M", "F"], atk: -0.006, def: 0.006 },
  recompor: { nome: "Voltar para marcar", grupos: ["M", "F"], atk: -0.006, def: 0.005 },
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// "4-2-3-1" → { D: 4, M: 5, F: 1 } (o último número é o ataque; o resto
// entre o primeiro e o último é meio).
export function linhasDoDesenho(desenho) {
  const n = String(desenho || "").split("-").map(Number).filter((x) => x >= 0);
  if (n.length < 3) return null;
  return { D: n[0], M: n.slice(1, -1).reduce((t, x) => t + x, 0), F: n[n.length - 1] };
}
// Linhas da formação pelos grupos das vagas (FORMATIONS de fechamento.js).
export function linhasDaFormacao(vagas) {
  const c = { D: 0, M: 0, F: 0 };
  for (const [g] of vagas || []) if (c[g] != null) c[g]++;
  return c;
}
const valido = (lista, d) => !!d && lista.includes(d);

export function trocasDeLinha(a, b) {
  if (!a || !b) return 0;
  return (Math.abs(a.D - b.D) + Math.abs(a.M - b.M) + Math.abs(a.F - b.F)) / 2;
}

// fases: { comBola?, semBola? }; instrucoes: { [id]: tipo };
// titulares: [{ id, group }] (só os em campo contam).
export function modificador({ vagas, fases, instrucoes, titulares }) {
  const base = linhasDaFormacao(vagas);
  const cb = fases && valido(DESENHOS_COM_BOLA, fases.comBola) ? linhasDoDesenho(fases.comBola) : null;
  const sb = fases && valido(DESENHOS_SEM_BOLA, fases.semBola) ? linhasDoDesenho(fases.semBola) : null;
  let atk = 1, def = 1;
  if (cb) atk += 0.02 * (cb.F - base.F) + 0.005 * (cb.M - base.M);
  if (sb) def += 0.02 * (sb.D - base.D) + 0.005 * (sb.M - base.M);
  const trocas = trocasDeLinha(cb || base, sb || base);
  atk -= 0.01 * trocas; def -= 0.01 * trocas;
  let n = 0;
  for (const p of titulares || []) {
    const tipo = p && instrucoes && instrucoes[String(p.id)];
    const i = tipo && INSTRUCOES[tipo];
    if (!i || !i.grupos.includes(p.group)) continue;
    atk += i.atk; def += i.def; n++;
  }
  return { atk: clamp(atk, 0.92, 1.08), def: clamp(def, 0.92, 1.08), trocas, instrucoes: n };
}

// Os 11 no desenho de uma fase: os de linha na ordem da formação (defesa →
// meio → ataque) preenchem as linhas do desenho de trás para frente.
// Devolve as linhas (ataque em cima, goleiro embaixo) com os índices das vagas.
export function distribuir(vagas, desenho) {
  const l = linhasDoDesenho(desenho) || linhasDaFormacao(vagas);
  const ordem = { G: 0, D: 1, M: 2, F: 3 };
  const idx = (vagas || []).map((v, i) => ({ i, g: v[0] })).sort((a, b) => ordem[a.g] - ordem[b.g] || a.i - b.i);
  const gk = idx.filter((x) => x.g === "G").map((x) => x.i);
  const linha = idx.filter((x) => x.g !== "G").map((x) => x.i);
  const d = linha.slice(0, l.D), m = linha.slice(l.D, l.D + l.M), f = linha.slice(l.D + l.M);
  return [f, m, d, gk].filter((r) => r.length);
}

// ---------- Preparação (SEMANA-001, R07): sugestão da comissão ----------
// Pela postura provável do adversário e pela diferença de força (razão > 1:
// você é mais forte). A sugestão é um desenho de fase, aplicável e desfeito
// na tela da preparação.
export function sugestaoDaComissao({ postura, razao = 1, adversario = "O adversário" }) {
  const nivel = postura && postura.nivel != null ? postura.nivel : 2;
  if (nivel <= 1) return { titulo: "Ataque com amplitude", texto: `${adversario} deve se fechar atrás. Abra o campo com cinco na frente quando tiver a bola.`, fases: { comBola: "3-2-5" } };
  if (nivel === 3) return { titulo: "Feche o meio e saia no contra-ataque", texto: `${adversario} deve propor o jogo. Uma linha de cinco no meio sem a bola deixa pouco espaço.`, fases: { semBola: "4-5-1" } };
  if (razao >= 1.05) return { titulo: "Tome a iniciativa", texto: `Você é mais forte no papel. Três atacantes com a bola pressionam a saída de ${adversario}.`, fases: { comBola: "4-3-3" } };
  return { titulo: "Compacte o time", texto: `Jogo parelho. Sem a bola, um volante entre as linhas protege a defesa.`, fases: { semBola: "4-1-4-1" } };
}

// LACUNAS-001 (G3, 17/12/2026): atleta fora da posição rende menos.
// POSICOES-001 (21/12/2026): pela posição da vaga (motor/posicoes.js):
// natural 100%, secundária 95%, mesmo setor 88%, outro setor 75%; goleiro
// na linha ou atleta de linha no gol, 40%. `vaga`: [grupo, rótulo] da
// formação (ou só o grupo: a posição típica dele). Puro.
export const FORA_DE_POSICAO = { linha: posicoes.FATOR.setor, gol: posicoes.FATOR.gol };
export function fatorDePosicao(p, vaga) {
  if (!p || !vaga) return 1;
  return posicoes.fatorNaVaga(p, Array.isArray(vaga) ? vaga : [vaga, null]);
}
// Os titulares com ataque e defesa ajustados pela vaga (cópias; o save não muda).
export function titularesNaVaga(titulares, vagas) {
  return titulares.map((p, i) => {
    const f = fatorDePosicao(p, vagas && vagas[i]);
    return p && f !== 1 ? { ...p, atk: (p.atk || 0) * f, def: (p.def || 0) * f } : p;
  });
}
