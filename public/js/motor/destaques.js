// CAMPO-001, etapa 4 — os lances que o campinho mostra depois de cada bloco
// de 15'. Função pura e determinística: lê os eventos que o motor JÁ
// calculou no bloco (aovivo.resolverBloco) e escolhe o que apresentar; não
// muda placar, eventos, estatísticas nem nada do jogo (MOV-02).
//
// Tipos de lance:
// - "gol"      : um evento `gol` (sem pênalti). Com VAR do mesmo lado, o
//                lance leva o VAR junto (EVT-01: nada contado duas vezes).
// - "penalti"  : `penalty_awarded` + `gol` (convertido) ou
//                `penalty_awarded` + `penalty_missed` (perdido), na ordem
//                do motor (EVT-02).
// - "ataque"   : uma `chance_perdida` (finalização para fora).
// - "defesa"   : uma `defesa` do goleiro.
// - "escanteio": PROJEÇÃO de uma `defesa` (o goleiro espalma para a linha de
//                fundo e sai o escanteio). O motor não tem escanteio
//                individual; o lance é a mesma defesa, contada uma vez.
// - "falta"    : PROJEÇÃO de um cartão (`amarelo`/`vermelho`): a falta que
//                gerou o cartão e a cobrança do time que sofreu.
//
// Gols e pênaltis entram sempre; dos demais, no máximo UM por bloco (e
// nenhum se o bloco já tem dois gols/pênaltis), para o ritmo não pesar. O
// que não vira lance continua no feed como sempre.

/** Duração de cada lance na tela (ms), por velocidade. Gol e pênalti têm
 *  janela legível também no 2× (EVT-03). */
export const LANCE_MS = {
  1: { gol: 3000, penalti: 3200, ataque: 1800, defesa: 1800, escanteio: 2600, falta: 2400 },
  2: { gol: 1800, penalti: 2000, ataque: 900, defesa: 900, escanteio: 1300, falta: 1200 },
};

/** Ponto do lance (0 a 1) em que o desfecho acontece no campo: a bola entra
 *  (gol), a cobrança sai (pênalti), o chute sai pela linha (ataque), o
 *  goleiro defende (defesa), a bola vai à bandeirinha (escanteio) ou sai a
 *  falta (falta). É ali que o placar, o feed e o destaque mudam na tela
 *  (EVT-03, CAMPO-003). Espelho de `LANCE_CLIMAX` em carreira-v2. */
export const LANCE_CLIMAX = { gol: 0.5, penalti: 0.55, ataque: 0.76, defesa: 0.74, escanteio: 0.5, falta: 0.5 };

function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
// Sorteio estável (0 a 1) por partida, bloco e evento.
const sorteio = (semente, chave) => hash(`${semente}|${chave}`) / 4294967296;

const autor = (e) => ({ jogador: e.player || null, jogadorId: e.playerId || null, assistencia: e.assistPlayer || null, assistenciaId: e.assistPlayerId || null });

/**
 * Os lances de um bloco.
 * @param {Array} eventos eventos do bloco, na ordem do motor (chunkEvents)
 * @param {{ bloco: number, semente: string, primeiroIndice: number }} ctx
 *   `primeiroIndice`: índice do 1º evento do bloco em `lm.events` (os lances
 *   apontam para os eventos pelo índice, para a tela saber o que já mostrou).
 */
export function montarLances(eventos, { bloco, semente, primeiroIndice }) {
  const principais = [];
  const candidatos = [];
  const usados = new Set();
  const lista = Array.isArray(eventos) ? eventos : [];
  for (let i = 0; i < lista.length; i++) {
    if (usados.has(i)) continue;
    const e = lista[i];
    if (!e) continue;
    const idx = primeiroIndice + i;
    const base = { bloco, ordem: i, meu: e.mine === true, projecao: false };
    if (e.type === "penalty_awarded") {
      const j = lista.findIndex((x, k) => k > i && !usados.has(k) && x && x.mine === e.mine && (x.type === "penalty_missed" || (x.type === "gol" && x.penalty)));
      if (j < 0) continue;
      usados.add(i); usados.add(j);
      const convertido = lista[j].type === "gol";
      principais.push({ ...base, tipo: "penalti", convertido, ...autor(lista[j]), eventos: [idx, primeiroIndice + j] });
    } else if (e.type === "gol") {
      usados.add(i);
      principais.push({ ...base, tipo: "gol", convertido: true, ...autor(e), eventos: [idx] });
    } else if (e.type === "chance_perdida") {
      candidatos.push({ ...base, tipo: "ataque", ...autor(e), eventos: [idx] });
    } else if (e.type === "defesa") {
      // Parte das defesas sai pela linha de fundo: escanteio (projeção).
      const esc = sorteio(semente, `esc|${bloco}|${i}`) < 0.45;
      candidatos.push({ ...base, tipo: esc ? "escanteio" : "defesa", projecao: esc, ...autor(e), eventos: [idx] });
    } else if (e.type === "amarelo" || e.type === "vermelho") {
      // A falta do cartão: quem cobra é o OUTRO time.
      candidatos.push({ ...base, meu: e.mine !== true, tipo: "falta", projecao: true, cartao: e.type, faltoso: e.player || null, faltosoId: e.playerId || null, jogador: null, jogadorId: null, assistencia: null, assistenciaId: null, eventos: [idx] });
    }
  }
  // VAR: acompanha o 1º gol (ou pênalti convertido) do mesmo lado.
  lista.forEach((e, i) => {
    if (!e || e.type !== "var_check") return;
    const alvo = principais.find((l) => l.convertido && l.meu === (e.mine === true) && !l.var);
    if (alvo) { alvo.var = true; alvo.eventos = [...alvo.eventos, primeiroIndice + i]; }
  });
  const escolhidos = [...principais];
  if (principais.length < 2 && candidatos.length) {
    const k = Math.floor(sorteio(semente, `extra|${bloco}`) * candidatos.length);
    escolhidos.push(candidatos[Math.min(k, candidatos.length - 1)]);
  }
  // Ordem do motor (EVT-02); identidade estável por bloco e evento.
  return escolhidos
    .sort((a, b) => a.ordem - b.ordem)
    .map(({ ordem, ...l }) => ({ id: `${bloco}:${l.eventos[0]}`, ...l, ms: { 1: LANCE_MS[1][l.tipo], 2: LANCE_MS[2][l.tipo] } }));
}
