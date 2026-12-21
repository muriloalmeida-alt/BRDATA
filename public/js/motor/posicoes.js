/* ===================================================================
   MOTOR — POSIÇÕES DO ATLETA (POSICOES-001, decisão do Murilo 20/12/2026,
   "Natural + secundárias")
   -------------------------------------------------------------------
   Puro (não lê CAREER, DOM nem save; a v2 importa direto).

   - 11 posições: GOL, ZAG, LD, LE, VOL, MC, MD, ME, PD, PE, CA, cada uma
     num setor (G/D/M/F, o grupo de sempre).
   - Cada atleta tem 1 posição natural e 0–2 secundárias, derivadas do grupo
     e dos 32 atributos, com o sorteio fixo pela id (o mesmo atleta, as
     mesmas posições; a CPU também). No setor, a natural segue proporções de
     elenco real (defesa: 50% zagueiros, 25% de cada lateral; meio: 30%
     volantes, 30% meias centrais, 20% de cada lado; ataque: 50%
     centroavantes, 25% de cada ponta); os atributos puxam para a posição
     que combina (ex.: velocidade e cruzamento → lateral).
   - O seu elenco guarda a natural e as secundárias no atleta (`posicao`,
     `posicoesSec`), para não mudarem quando os atributos evoluírem
     (garantir/garantirElenco); a CPU deriva na hora (o save não cresce).
   - Posição aprendida no treino individual entra nas secundárias (máximo
     3 secundárias). O `posicoesExtras` antigo (por grupo, LACUNAS G3) vira
     a posição típica do grupo (D: ZAG, M: MC, F: CA).
   - Rendimento na vaga da formação (fatorNaVaga): natural 100%;
     secundária 95%; mesmo setor da vaga sem a posição 88%; outro setor
     75%; goleiro na linha ou atleta de linha no gol, 40% (como antes).
=================================================================== */
import * as atributos from "./atributos.js";

export const POSICOES = ["GOL", "ZAG", "LD", "LE", "VOL", "MC", "MD", "ME", "PD", "PE", "CA"];
export const NOMES = {
  GOL: "Goleiro", ZAG: "Zagueiro", LD: "Lateral direito", LE: "Lateral esquerdo", VOL: "Volante", MC: "Meia central",
  MD: "Meia direita", ME: "Meia esquerda", PD: "Ponta direita", PE: "Ponta esquerda", CA: "Centroavante",
};
export const SETOR = { GOL: "G", ZAG: "D", LD: "D", LE: "D", VOL: "M", MC: "M", MD: "M", ME: "M", PD: "F", PE: "F", CA: "F" };
export const POSICOES_DO_SETOR = { G: ["GOL"], D: ["ZAG", "LD", "LE"], M: ["VOL", "MC", "MD", "ME"], F: ["CA", "PD", "PE"] };
// Posição típica do grupo (o posicoesExtras antigo, por grupo).
export const TIPICA = { G: "GOL", D: "ZAG", M: "MC", F: "CA" };
export const FATOR = { natural: 1, secundaria: 0.95, setor: 0.88, fora: 0.75, gol: 0.4 };
export const MAX_SECUNDARIAS = 3;
// Semanas para aprender uma posição no treino individual (até 23 anos: mais rápido).
export const SEMANAS_APRENDER = { jovem: 6, outro: 10 };
export const semanasParaAprender = (idade) => ((idade || 25) <= 23 ? SEMANAS_APRENDER.jovem : SEMANAS_APRENDER.outro);

// A posição de cada vaga das formações (rótulo da vaga + grupo dela; a ala
// é lateral numa linha de defesa e meia de lado numa linha de meio).
const DA_VAGA = {
  GOL: "GOL", ZAG: "ZAG", "LAT D": "LD", "LAT E": "LE", VOL: "VOL", MEI: "MC", "MEIA C": "MC", ENGANCHE: "MC",
  "MEI D": "MD", "MEIA D": "MD", "MEI E": "ME", "MEIA E": "ME", "PONTA D": "PD", "PONTA E": "PE", "CENTROAV.": "CA", ATA: "CA", "SEGUNDO ATA": "CA",
};
export function posicaoDaVaga(vaga) {
  if (!vaga) return null;
  const [grupo, rotulo] = vaga;
  if (rotulo === "ALA D") return grupo === "D" ? "LD" : "MD";
  if (rotulo === "ALA E") return grupo === "D" ? "LE" : "ME";
  const x = DA_VAGA[rotulo];
  if (x && (!grupo || grupo === "G" || SETOR[x] === grupo)) return x;
  // Rótulo de meio numa linha de ataque (3-4-2-1: "MEIA D/E") é ponta.
  if (grupo === "F" && /\sD$/.test(rotulo || "")) return "PD";
  if (grupo === "F" && /\sE$/.test(rotulo || "")) return "PE";
  return TIPICA[grupo] || x || null;
}

// Sorteio fixo pela id (FNV-1a + mulberry), por "sal".
function sorteio(id, sal) {
  let h = 2166136261;
  for (const c of `${sal}:${id}`) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const IDX = Object.fromEntries(atributos.ATRIBUTOS.map((a, i) => [a.id, i]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// Viés de -0,25 a +0,25 pela diferença de média entre dois conjuntos de atributos.
function vies(at, mais, menos) {
  const m = (ids) => ids.reduce((t, id) => t + (at[IDX[id]] || 0), 0) / ids.length;
  return clamp((m(mais) - m(menos)) / 60, -0.25, 0.25);
}
const lado = (id, d, e) => (sorteio(id, "lado") < 0.5 ? d : e);

// Secundárias candidatas de cada natural (em ordem de afinidade).
const VIZINHAS = {
  GOL: [], ZAG: ["VOL", "LD", "LE"], LD: ["MD", "ZAG", "LE"], LE: ["ME", "ZAG", "LD"], VOL: ["MC", "ZAG"], MC: ["VOL", "MD", "ME"],
  MD: ["ME", "PD", "LD", "MC"], ME: ["MD", "PE", "LE", "MC"], PD: ["PE", "MD", "CA"], PE: ["PD", "ME", "CA"], CA: ["PD", "PE"],
};

// A natural e as secundárias derivadas (sem olhar o que está guardado).
// Memória por atleta na sessão (a escalação da CPU pergunta muitas vezes).
const memoria = new WeakMap();
export function derivar(p) {
  if (!p) return { natural: null, secundarias: [] };
  const m = memoria.get(p);
  if (m && m.id === String(p.id) && m.g === p.group) return m.x;
  const x = derivarSemMemoria(p);
  memoria.set(p, { id: String(p.id), g: p.group, x });
  return x;
}
function derivarSemMemoria(p) {
  const g = p.group;
  const id = String(p.id);
  if (g === "G") return { natural: "GOL", secundarias: [] };
  const at = atributos.atributosDe(p);
  const u = sorteio(id, "natural");
  let natural;
  if (g === "D") {
    const v = clamp(u + vies(at, ["velocidade", "cruzamento", "resistencia"], ["cabeceio", "forca", "marcacao"]), 0, 0.9999);
    natural = v < 0.5 ? "ZAG" : lado(id, "LD", "LE");
  } else if (g === "F") {
    const v = clamp(u + vies(at, ["drible", "velocidade", "cruzamento"], ["finalizacao", "cabeceio", "forca"]), 0, 0.9999);
    natural = v < 0.5 ? "CA" : lado(id, "PD", "PE");
  } else {
    const v = clamp(u + vies(at, ["drible", "cruzamento", "velocidade"], ["desarme", "marcacao", "posicionamento"]), 0, 0.9999);
    natural = v < 0.3 ? "VOL" : v < 0.6 ? "MC" : lado(id, "MD", "ME");
  }
  // 0 a 2 secundárias: 35% nenhuma, 45% uma, 20% duas; a primeira é a
  // mais próxima, a segunda sai das outras vizinhas.
  const q = sorteio(id, "quantas");
  const n = q < 0.35 ? 0 : q < 0.8 ? 1 : 2;
  const viz = VIZINHAS[natural] || [];
  const secundarias = [];
  if (n >= 1 && viz.length) secundarias.push(viz[0]);
  if (n >= 2 && viz.length > 1) secundarias.push(viz[1 + Math.floor(sorteio(id, "segunda") * (viz.length - 1))]);
  return { natural, secundarias };
}

// O que vale para o atleta: o guardado (seu elenco) ou o derivado (CPU).
// Normaliza o posicoesExtras antigo (por grupo).
export function posicoesDe(p) {
  if (!p) return { natural: null, secundarias: [] };
  const base = p.posicao && POSICOES.includes(p.posicao) ? { natural: p.posicao, secundarias: (p.posicoesSec || []).filter((x) => POSICOES.includes(x)) } : derivar(p);
  const extras = (p.posicoesExtras || []).map((g) => TIPICA[g]).filter(Boolean);
  const sec = [...new Set([...base.secundarias, ...extras])].filter((x) => x !== base.natural && x !== "GOL");
  return { natural: base.natural, secundarias: sec };
}
export const todasDe = (p) => { const x = posicoesDe(p); return x.natural ? [x.natural, ...x.secundarias] : []; };
export const rotulo = (pos) => NOMES[pos] || pos || "";

// Grava no atleta (seu elenco): natural e secundárias, uma vez; o
// posicoesExtras antigo entra nas secundárias e sai. Devolve true se mexeu.
export function garantir(p) {
  if (!p) return false;
  const temGuardado = p.posicao && POSICOES.includes(p.posicao) && Array.isArray(p.posicoesSec);
  if (temGuardado && !(p.posicoesExtras && p.posicoesExtras.length)) return false;
  const x = posicoesDe(p);
  p.posicao = x.natural;
  p.posicoesSec = x.secundarias.slice();
  delete p.posicoesExtras;
  return true;
}
export function garantirElenco(squad) {
  let n = 0;
  for (const p of squad || []) if (garantir(p)) n++;
  return n;
}

// Rendimento do atleta na vaga (grupo + rótulo da formação).
export function fatorNaVaga(p, vaga) {
  if (!p || !vaga) return 1;
  const alvo = posicaoDaVaga(vaga);
  const x = posicoesDe(p);
  if (!alvo || !x.natural) return 1;
  if (x.natural === alvo) return FATOR.natural;
  if (x.secundarias.includes(alvo)) return FATOR.secundaria;
  if (x.natural === "GOL" || alvo === "GOL") return FATOR.gol;
  const setorDaVaga = vaga[0] && vaga[0] !== "G" ? vaga[0] : SETOR[alvo];
  if ([x.natural, ...x.secundarias].some((q) => SETOR[q] === setorDaVaga)) return FATOR.setor;
  return FATOR.fora;
}
// Nota do atleta na vaga (escalação automática, completar e comissão):
// overall x rendimento, com +2 para a natural e +1 para a secundária — o
// titular da posição só perde a vaga para quem rende claramente mais.
export const BONUS = { natural: 2, secundaria: 1 };
export function notaNaVaga(p, vaga) {
  const f = fatorNaVaga(p, vaga);
  return (p.overall || 0) * f + (f >= FATOR.natural ? BONUS.natural : f >= FATOR.secundaria ? BONUS.secundaria : 0);
}
// Como a tela descreve o encaixe: "natural" | "secundaria" | "improvisado" | "fora".
export function encaixe(p, vaga) {
  const f = fatorNaVaga(p, vaga);
  return f >= FATOR.natural ? "natural" : f >= FATOR.secundaria ? "secundaria" : f >= FATOR.setor ? "improvisado" : "fora";
}

// Aprender posição (treino individual): pode quem ainda não joga nela,
// fora do gol, com menos de MAX_SECUNDARIAS secundárias.
export function podeAprender(p, pos) {
  if (!p || !POSICOES.includes(pos) || pos === "GOL" || p.group === "G") return false;
  const x = posicoesDe(p);
  return x.natural !== pos && !x.secundarias.includes(pos) && x.secundarias.length < MAX_SECUNDARIAS;
}
export function aprender(p, pos) {
  if (!podeAprender(p, pos)) return false;
  garantir(p);
  p.posicoesSec = [...(p.posicoesSec || []), pos];
  return true;
}
