// Disputa por minutos (PC-001, PROJETO.md regra 2). PC-009: com elenco real
// do clube (Touchline, temporada de referência), os concorrentes são os
// jogadores reais do setor; sem elenco real, ou quando faltam jogadores, o
// motor gera concorrentes fictícios, identificados como simulados. Em ambos
// os casos o nível segue a força do clube (o equilíbrio não muda) e o
// resultado é persistido no save.
import { forcaClube, type Catalogo, type JogadorReal } from "./catalogo.ts";
import { POS, type Posicao, type Setor } from "./posicoes.ts";
import { clamp, rngFrom } from "./rng.ts";

export type Concorrente = {
  id: string;
  nome: string;
  idade: number;
  nivel: number;
  simulado: boolean; // true: nome gerado; false: jogador real do elenco
  realId?: number; // PC-009: id do jogador real
  origem?: string; // PC-009: clube de onde veio o reforço real
};

/** Texto do nível para as frases ("nível 72" ou "concorrente simulado, nível 72"). */
export function rotuloNivel(c: Concorrente): string {
  return c.simulado ? `concorrente simulado, nível ${c.nivel}` : `nível ${c.nivel}`;
}

const SETOR_REAL: Record<Setor, JogadorReal[2]> = { GOL: "G", DEF: "D", MEI: "M", ATA: "A" };
/** Funções de cada setor, na ordem em que os titulares reais são distribuídos. */
const FUNCOES_DO_SETOR: Record<Setor, Posicao[]> = { ATA: ["CA", "PE", "PD"], MEI: ["MEI", "VOLE", "VOLD"], DEF: ["ZAGD", "ZAGE", "LD", "LE"], GOL: ["GOL"] };
/** Jogador real deixa o elenco depois desta idade (envelhece a cada temporada). */
export const IDADE_LIMITE_REAL = 35;

const relevancia = (j: JogadorReal) => j[4] * 10 + j[5] * 4 + j[6] * 3;

/** Jogadores reais do clube no setor, na temporada `ano` (idade atualizada,
 *  aposentados fora), do mais ao menos relevante na temporada de referência. */
export function reaisDoSetor(cat: Catalogo, clubeId: string, setor: Setor, ano: number): Array<{ j: JogadorReal; idade: number }> | null {
  const el = cat.elencos;
  const lista = el?.clubes[clubeId];
  if (!el || !lista) return null;
  const desloc = ano - el.anoReferencia;
  return lista.filter((j) => j[2] === SETOR_REAL[setor])
    .map((j) => ({ j, idade: (j[3] || 25) + desloc }))
    .filter((x) => x.idade >= 16 && x.idade <= IDADE_LIMITE_REAL)
    .sort((a, b) => relevancia(b.j) - relevancia(a.j) || a.j[0] - b.j[0]);
}

/** Ajuste de nível pela idade (jovem ainda cresce; veterano cai), centrado
 *  para que, na média, os concorrentes reais tenham o nível dos gerados
 *  (medido em 120 carreiras: participação, titularidade e convocações). */
export function ajusteIdade(idade: number): number {
  return idade < 21 ? -2 : idade < 24 ? 0 : idade <= 30 ? 1 : idade <= 32 ? 0 : idade === 33 ? -1 : -3;
}

export type Papel = "Titular" | "Rotação" | "Reserva" | "Promessa";

const PRENOMES = ["A.", "B.", "C.", "D.", "E.", "F.", "G.", "H.", "J.", "L.", "M.", "N.", "P.", "R.", "S.", "T.", "V."];
const SOBRENOMES = ["Moraes", "Vidal", "Quintero", "Navarro", "Becker", "Rocha", "Duarte", "Ortiz", "Mendes", "Paredes", "Keller", "Bianco", "Lopes", "Ramos", "Fontaine", "Barros", "Cabral", "Medina"];

/** Dois concorrentes por função: o dono da vaga e o reserva imediato. */
export function gerarConcorrentes(cat: Catalogo, semente: string, clubeId: string, funcao: Posicao, ano: number): Concorrente[] {
  const r = rngFrom(semente, "concorrentes", clubeId, funcao, ano);
  const f = forcaClube(cat, clubeId);
  const setor = POS[funcao].setor;
  const goleiro = setor === "GOL";
  const mk = (i: number, base: number): Concorrente => ({
    id: `${clubeId}-${funcao}-${ano}-${i}`,
    nome: `${r.pick(PRENOMES)} ${r.pick(SOBRENOMES)}`,
    idade: r.int(goleiro ? 21 : 19, goleiro ? 35 : 32),
    nivel: Math.round(clamp(r.normal(base, 2.5), 35, 95)),
    simulado: true,
  });
  // PC-009: os titulares reais do setor se distribuem entre as funções (cada
  // função tem o seu); os seguintes, na mesma ordem, são os reservas.
  const reais = reaisDoSetor(cat, clubeId, setor, ano);
  const funcs = FUNCOES_DO_SETOR[setor];
  const k = Math.max(0, funcs.indexOf(funcao));
  const real = (i: number, base: number): Concorrente | null => {
    const x = reais?.[k + i * funcs.length];
    if (!x) return null;
    return {
      id: `${clubeId}-${funcao}-${ano}-${i}`, nome: x.j[1], idade: x.idade, realId: x.j[0],
      nivel: Math.round(clamp(r.normal(base + ajusteIdade(x.idade), 2), 35, 95)), simulado: false,
    };
  };
  const titular = real(0, f), reserva = real(1, f - 7);
  // O sorteio dos gerados vem depois, para os reais não mudarem a sequência.
  return [titular ?? mk(0, f), reserva ?? mk(1, f - 7)];
}

/** PC-009: reforço real para a função, de outro clube do mesmo país, no auge
 *  (22 a 29 anos na temporada), escolhido de forma determinística. */
export function reforcoReal(cat: Catalogo, semente: string, clubeId: string, funcao: Posicao, ano: number): { nome: string; idade: number; realId: number; clubeNome: string } | null {
  const el = cat.elencos;
  const pais = cat.liga(cat.clube(clubeId)?.ligaId ?? "")?.pais;
  if (!el || !pais) return null;
  const setor = SETOR_REAL[POS[funcao].setor];
  const desloc = ano - el.anoReferencia;
  const cands: Array<{ j: JogadorReal; idade: number; clubeNome: string }> = [];
  for (const [id, lista] of Object.entries(el.clubes)) {
    if (id === clubeId || cat.liga(cat.clube(id)?.ligaId ?? "")?.pais !== pais) continue;
    for (const j of lista) {
      const idade = (j[3] || 25) + desloc;
      if (j[2] === setor && idade >= 22 && idade <= 29 && j[4] >= 10) cands.push({ j, idade, clubeNome: cat.clube(id)!.nome });
    }
  }
  if (!cands.length) return null;
  cands.sort((a, b) => a.j[0] - b.j[0]);
  const x = cands[rngFrom(semente, "reforco-real", clubeId, funcao, ano).int(0, cands.length - 1)];
  return { nome: x.j[1], idade: x.idade, realId: x.j[0], clubeNome: x.clubeNome };
}

const sig = (x: number) => 1 / (1 + Math.exp(-x));

/** Chance de ser titular num jogo, dado o nível efetivo e os concorrentes. */
export function chanceTitular(efetivo: number, conc: readonly Concorrente[]): number {
  const [c1, c2] = [...conc].sort((a, b) => b.nivel - a.nivel);
  let p = 0.04 + 0.9 * sig((efetivo - (c1?.nivel ?? 0)) / 4.5);
  if (c2 && efetivo < c2.nivel) p *= 0.6;
  return clamp(p, 0.02, 0.96);
}

/** Chance de entrar no segundo tempo quando não é titular. */
export function chanceEntrar(efetivo: number, conc: readonly Concorrente[]): number {
  const c2 = [...conc].sort((a, b) => b.nivel - a.nivel)[1];
  return c2 && efetivo < c2.nivel ? 0.18 : 0.45;
}

/** Fração esperada dos minutos disputados (mesmo modelo da simulação). */
export function participacaoEsperada(efetivo: number, conc: readonly Concorrente[]): number {
  const t = chanceTitular(efetivo, conc);
  return t * 0.93 + (1 - t) * chanceEntrar(efetivo, conc) * 0.24;
}

/** Previsão em intervalo, arredondada a 5 pontos percentuais. */
export function intervaloMinutos(part: number): [number, number] {
  const arred = (x: number) => Math.round(clamp(x, 0, 1) * 20) * 5;
  const lo = arred(part - 0.1), hi = arred(part + 0.1);
  return [Math.min(lo, 90), Math.max(hi, lo + 10)];
}

export function papelPorParticipacao(part: number): Papel {
  if (part >= 0.62) return "Titular";
  if (part >= 0.38) return "Rotação";
  if (part >= 0.16) return "Reserva";
  return "Promessa";
}

/** Concorrente que mais disputa a vaga (para o motivo da conversa). */
export function principalConcorrente(conc: readonly Concorrente[]): Concorrente | undefined {
  return [...conc].sort((a, b) => b.nivel - a.nivel)[0];
}
