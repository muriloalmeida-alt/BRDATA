/* ===================================================================
   MOTOR — ATRIBUTOS DETALHADOS (SEMANA-001, etapa 2; decisão D2 do
   Murilo, 16/12/2026: "detalhados como origem")
   -------------------------------------------------------------------
   32 atributos (12 técnicos, 10 mentais, 6 físicos, 4 de goleiro), de
   1 a 99. Ataque, defesa, físico e overall saem deles (derivar) e são
   CALIBRADOS para os valores de hoje: gerar(p) cria os 32 de forma
   determinística (pela id do atleta) com a média de cada eixo igual ao
   valor atual — o jogo não muda de força por causa da troca.

   Elenco próprio: guardado no save (p.at, 32 inteiros, na ordem de
   ATRIBUTOS). Quando as regras de sempre (treino, evolução, idade)
   mexem em atk/def/phys/overall, sincronizar(p) leva a diferença aos
   atributos do eixo, e o derivado volta a bater. O treino individual
   (etapa 3) mexe nos atributos e grava o derivado (aplicarGanho).
   Outros clubes: gerados na hora, sem gravar.
=================================================================== */

export const ATRIBUTOS = [
  // Técnicos (12)
  { id: "finalizacao", nome: "Finalização", grupo: "tecnico" },
  { id: "drible", nome: "Drible", grupo: "tecnico" },
  { id: "primeiroToque", nome: "Primeiro toque", grupo: "tecnico" },
  { id: "cruzamento", nome: "Cruzamento", grupo: "tecnico" },
  { id: "chuteDeLonge", nome: "Chute de longe", grupo: "tecnico" },
  { id: "cabeceio", nome: "Cabeceio", grupo: "tecnico" },
  { id: "passe", nome: "Passe", grupo: "tecnico" },
  { id: "tecnica", nome: "Técnica", grupo: "tecnico" },
  { id: "bolaParada", nome: "Bola parada", grupo: "tecnico" },
  { id: "penalti", nome: "Pênalti", grupo: "tecnico" },
  { id: "marcacao", nome: "Marcação", grupo: "tecnico" },
  { id: "desarme", nome: "Desarme", grupo: "tecnico" },
  // Mentais (10)
  { id: "antecipacao", nome: "Antecipação", grupo: "mental" },
  { id: "compostura", nome: "Compostura", grupo: "mental" },
  { id: "concentracao", nome: "Concentração", grupo: "mental" },
  { id: "decisao", nome: "Decisão", grupo: "mental" },
  { id: "determinacao", nome: "Determinação", grupo: "mental" },
  { id: "lideranca", nome: "Liderança", grupo: "mental" },
  { id: "posicionamento", nome: "Posicionamento", grupo: "mental" },
  { id: "trabalhoEmEquipe", nome: "Trabalho em equipe", grupo: "mental" },
  { id: "visao", nome: "Visão de jogo", grupo: "mental" },
  { id: "desmarque", nome: "Desmarque", grupo: "mental" },
  // Físicos (6)
  { id: "aceleracao", nome: "Aceleração", grupo: "fisico" },
  { id: "agilidade", nome: "Agilidade", grupo: "fisico" },
  { id: "equilibrio", nome: "Equilíbrio", grupo: "fisico" },
  { id: "resistencia", nome: "Resistência", grupo: "fisico" },
  { id: "forca", nome: "Força", grupo: "fisico" },
  { id: "velocidade", nome: "Velocidade", grupo: "fisico" },
  // Goleiro (4)
  { id: "reflexos", nome: "Reflexos", grupo: "goleiro" },
  { id: "umContraUm", nome: "Um contra um", grupo: "goleiro" },
  { id: "jogoAereo", nome: "Jogo aéreo", grupo: "goleiro" },
  { id: "reposicao", nome: "Reposição", grupo: "goleiro" },
];
export const GRUPOS = { tecnico: "Técnicos", mental: "Mentais", fisico: "Físicos", goleiro: "Goleiro" };
const IDX = Object.fromEntries(ATRIBUTOS.map((a, i) => [a.id, i]));
const I = (...ids) => ids.map((id) => IDX[id]);

// Eixos: de que atributos sai cada valor agregado (média simples).
const EIXOS_LINHA = {
  atk: I("finalizacao", "drible", "primeiroToque", "cruzamento", "chuteDeLonge", "cabeceio", "desmarque"),
  def: I("marcacao", "desarme", "posicionamento", "antecipacao", "concentracao"),
  phys: I("aceleracao", "agilidade", "equilibrio", "resistencia", "forca", "velocidade"),
  overall: I("passe", "tecnica", "bolaParada", "penalti", "compostura", "decisao", "determinacao", "lideranca", "trabalhoEmEquipe", "visao"),
};
const EIXOS_GOLEIRO = {
  ...EIXOS_LINHA,
  def: I("reflexos", "umContraUm", "jogoAereo", "reposicao", "posicionamento", "concentracao"),
  overall: I("passe", "tecnica", "compostura", "decisao", "determinacao", "lideranca", "trabalhoEmEquipe", "visao", "bolaParada", "penalti"),
};
export const eixosDe = (group) => (group === "G" ? EIXOS_GOLEIRO : EIXOS_LINHA);
// Os atributos fora dos eixos (goleiro para quem é de linha; marcação e
// desarme para o goleiro) acompanham um valor de referência mais baixo.
function foraDosEixos(group) {
  const usados = new Set(Object.values(eixosDe(group)).flat());
  return ATRIBUTOS.map((_, i) => i).filter((i) => !usados.has(i));
}

// Perfil por posição: viés de cada atributo dentro do eixo (soma zero no eixo).
const VIES = {
  G: { cabeceio: -4, drible: -4, finalizacao: -6, cruzamento: -2, chuteDeLonge: 2, primeiroToque: 6, desmarque: 8, reflexos: 4, umContraUm: 2, jogoAereo: 0, reposicao: -2, posicionamento: 0, concentracao: -4 },
  D: { cabeceio: 9, finalizacao: -6, drible: -5, chuteDeLonge: -2, cruzamento: 2, primeiroToque: 0, desmarque: 2, marcacao: 4, desarme: 3, posicionamento: 2, antecipacao: -3, concentracao: -6, forca: 5, velocidade: -2, aceleracao: -3, agilidade: -2, equilibrio: 2, lideranca: 3, penalti: -4, bolaParada: -2, visao: -2, passe: 0, tecnica: 0, compostura: 3, decisao: 2, determinacao: 2, trabalhoEmEquipe: -2 },
  M: { passe: 6, visao: 5, tecnica: 3, decisao: 2, bolaParada: 2, penalti: -4, lideranca: -6, determinacao: -2, compostura: -2, trabalhoEmEquipe: -4, primeiroToque: 4, drible: 2, chuteDeLonge: 4, cruzamento: 2, finalizacao: -3, cabeceio: -6, desmarque: -3, resistencia: 6, forca: -3, velocidade: -1, aceleracao: -1, agilidade: 1, equilibrio: -2, antecipacao: 3, posicionamento: 1, marcacao: -2, desarme: 1, concentracao: -3 },
  F: { finalizacao: 8, desmarque: 5, drible: 3, cabeceio: 2, primeiroToque: 0, chuteDeLonge: -4, cruzamento: -14, velocidade: 4, aceleracao: 4, forca: 0, agilidade: 1, equilibrio: -3, resistencia: -6, compostura: 4, penalti: 4, visao: -2, passe: -4, tecnica: 1, bolaParada: -1, decisao: 0, determinacao: 0, lideranca: -2, trabalhoEmEquipe: 0, marcacao: -3, desarme: -2, posicionamento: 2, antecipacao: 4, concentracao: -1 },
};

// Sorteio determinístico pela id (o mesmo atleta, os mesmos atributos).
function semente(id) {
  let h = 2166136261;
  for (const c of String(id)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h |= 0; h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const alvoDe = (p, eixo) => Math.round(Number(eixo === "overall" ? p.overall : p[eixo]) || Number(p.overall) || 50);

// Ajusta os atributos do eixo para a média (soma) bater com o alvo, dentro de 1..99.
function calibrarEixo(at, idxs, alvo) {
  const n = idxs.length;
  let falta = clamp(alvo, 1, 99) * n - idxs.reduce((t, i) => t + at[i], 0);
  for (let volta = 0; falta !== 0 && volta < 200; volta++) {
    const passo = Math.sign(falta);
    let mexeu = false;
    // Primeiro nos que estão mais longe do limite na direção do ajuste.
    const ordem = idxs.slice().sort((a, b) => (passo > 0 ? at[a] - at[b] : at[b] - at[a]));
    for (const i of ordem) {
      if (falta === 0) break;
      const novo = at[i] + passo;
      if (novo < 1 || novo > 99) continue;
      at[i] = novo; falta -= passo; mexeu = true;
    }
    if (!mexeu) break;
  }
  return at;
}

// Gera os 32 atributos calibrados com atk/def/phys/overall atuais.
export function gerar(p) {
  const r = semente(p.id);
  const vies = VIES[p.group] || VIES.M;
  const at = new Array(ATRIBUTOS.length).fill(0);
  const eixos = eixosDe(p.group);
  for (const [eixo, idxs] of Object.entries(eixos)) {
    const alvo = alvoDe(p, eixo);
    for (const i of idxs) {
      const ruido = Math.round((r() + r() + r() - 1.5) * 8);
      at[i] = clamp(alvo + (vies[ATRIBUTOS[i].id] || 0) + ruido, 1, 99);
    }
  }
  // Atributos que não pesam na posição: mais baixos (goleiro na linha e vice-versa).
  const base = p.group === "G" ? Math.round((alvoDe(p, "def") + alvoDe(p, "atk")) / 2) - 25 : Math.round(alvoDe(p, "overall") * 0.25);
  for (const i of foraDosEixos(p.group)) at[i] = clamp(base + Math.round((r() - 0.5) * 10), 1, 60);
  // Atributos que pertencem a dois eixos (ex.: posicionamento no goleiro)
  // não existem: cada índice está em um eixo só. Calibra cada eixo.
  for (const [eixo, idxs] of Object.entries(eixos)) calibrarEixo(at, idxs, alvoDe(p, eixo));
  return at;
}

// Ataque, defesa, físico e overall a partir dos atributos.
export function derivar(at, group) {
  const out = {};
  for (const [eixo, idxs] of Object.entries(eixosDe(group))) out[eixo] = Math.round(idxs.reduce((t, i) => t + at[i], 0) / idxs.length);
  return out;
}

// Atributos de quem já os tem no save; senão, gerados na hora (sem gravar).
export function atributosDe(p) {
  return Array.isArray(p.at) && p.at.length === ATRIBUTOS.length ? p.at : gerar(p);
}

// Mantém os atributos guardados de acordo com os valores agregados (que as
// regras de sempre mudam). Devolve true se mexeu no atleta.
export function sincronizar(p) {
  if (!p) return false;
  if (!Array.isArray(p.at) || p.at.length !== ATRIBUTOS.length) { p.at = gerar(p); return true; }
  const d = derivar(p.at, p.group);
  let mexeu = false;
  for (const [eixo, idxs] of Object.entries(eixosDe(p.group))) {
    const alvo = alvoDe(p, eixo);
    if (d[eixo] !== alvo) {
      // Mudança do eixo vai a todos os atributos do eixo, por igual.
      const delta = alvo - d[eixo];
      for (const i of idxs) p.at[i] = clamp(p.at[i] + delta, 1, 99);
      calibrarEixo(p.at, idxs, alvo);
      mexeu = true;
    }
  }
  return mexeu;
}
export function sincronizarElenco(CAREER) {
  let n = 0;
  for (const p of (CAREER && CAREER.squad) || []) if (sincronizar(p)) n++;
  return n;
}

// Ganho num atributo (treino individual): sobe o atributo e grava o
// agregado do eixo que ele compõe (o atributo é a origem).
export function aplicarGanho(p, atributoId, ganho) {
  sincronizar(p);
  const i = IDX[atributoId];
  if (i == null) return null;
  const antes = p.at[i];
  p.at[i] = clamp(p.at[i] + ganho, 1, 99);
  const d = derivar(p.at, p.group);
  for (const eixo of Object.keys(d)) {
    if (eixosDe(p.group)[eixo].includes(i)) { if (eixo === "overall") p.overall = d.overall; else p[eixo] = d[eixo]; }
  }
  return { atributo: atributoId, antes, depois: p.at[i] };
}

// Leitura para a tela: grupos com nome e valor.
export function ficha(p) {
  const at = atributosDe(p);
  const grupos = p.group === "G" ? ["goleiro", "mental", "fisico", "tecnico"] : ["tecnico", "mental", "fisico", "goleiro"];
  const usados = new Set(Object.values(eixosDe(p.group)).flat());
  return grupos.map((g) => ({
    grupo: g, nome: GRUPOS[g],
    itens: ATRIBUTOS.map((a, i) => ({ id: a.id, nome: a.nome, valor: at[i], pesa: usados.has(i) })).filter((_, i) => ATRIBUTOS[i].grupo === g),
  }));
}
