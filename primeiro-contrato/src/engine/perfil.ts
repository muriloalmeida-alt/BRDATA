// Perfil do atleta (PC-004): pé dominante, encaixe por clube e mercado de
// origem. O pé não dá bônus geral de nível: ele pesa só na disputa de vagas
// de lado (lateral, zagueiro pela esquerda, ponta aberto ou invertido), no
// que o clube procura e nas conversas de adaptação.
import type { Catalogo } from "./catalogo.ts";
import { NAC } from "./atleta.ts";
import type { Posicao } from "./posicoes.ts";
import { rngFrom } from "./rng.ts";

export type Pe = "D" | "E";
export type EstiloPonta = "aberto" | "invertido";

/** Estilo tático do clube, estável por ID (não depende da carreira). */
export type PerfilTatico = { pontaEsq: EstiloPonta; pontaDir: EstiloPonta; zagEsqCanhoto: boolean; latEsqCanhoto: boolean };

export function perfilTatico(clubeId: string): PerfilTatico {
  const r = rngFrom("perfil-tatico", clubeId);
  return {
    pontaEsq: r.chance(0.5) ? "aberto" : "invertido",
    pontaDir: r.chance(0.5) ? "aberto" : "invertido",
    zagEsqCanhoto: r.chance(0.6),
    latEsqCanhoto: r.chance(0.75),
  };
}

/** Peso do encaixe no nível efetivo da disputa daquela vaga. */
export const PESO_ENCAIXE = 1.5;

export type Encaixe = { valor: -1 | 0 | 1; motivo: string | null };

/** Encaixe do pé com a função no estilo do clube. Pé indefinido = neutro. */
export function encaixe(pe: Pe | null | undefined, funcao: Posicao, perfil: PerfilTatico): Encaixe {
  if (!pe) return { valor: 0, motivo: null };
  const canhoto = pe === "E";
  if (funcao === "LE") {
    if (!perfil.latEsqCanhoto) return { valor: 0, motivo: null };
    return canhoto ? { valor: 1, motivo: "O técnico quer um lateral canhoto pela esquerda." } : { valor: -1, motivo: null };
  }
  if (funcao === "LD") return canhoto ? { valor: -1, motivo: null } : { valor: 0, motivo: null };
  if (funcao === "ZAGE") {
    if (!perfil.zagEsqCanhoto) return { valor: 0, motivo: null };
    return canhoto ? { valor: 1, motivo: "O clube precisa de um zagueiro canhoto para sair jogando pela esquerda." } : { valor: 0, motivo: null };
  }
  if (funcao === "PE" || funcao === "PD") {
    const lado = funcao === "PE" ? "esquerda" : "direita";
    const estilo = funcao === "PE" ? perfil.pontaEsq : perfil.pontaDir;
    // Aberto: pé do mesmo lado (cruza). Invertido: pé contrário (corta para dentro).
    const ideal = estilo === "aberto" ? (funcao === "PE" ? canhoto : !canhoto) : (funcao === "PE" ? !canhoto : canhoto);
    if (ideal) {
      return { valor: 1, motivo: estilo === "aberto"
        ? `O técnico quer um ${canhoto ? "canhoto" : "destro"} para jogar aberto na ${lado}.`
        : `O técnico quer um ponta invertido pela ${lado}, e você é ${canhoto ? "canhoto" : "destro"}.` };
    }
    return { valor: -1, motivo: null };
  }
  return { valor: 0, motivo: null };
}

export function encaixeNoClube(pe: Pe | null | undefined, funcao: Posicao, clubeId: string): Encaixe {
  return encaixe(pe, funcao, perfilTatico(clubeId));
}

/** País do clube (pela inscrição no catálogo). */
export function paisDoClube(cat: Catalogo, clubeId: string): string | null {
  const c = cat.clube(clubeId);
  return (c && cat.liga(c.ligaId)?.pais) ?? null;
}

/** O clube é do país de origem do atleta? */
export function domestico(cat: Catalogo, nacionalidade: string, clubeId: string): boolean {
  return paisDoClube(cat, clubeId) === NAC[nacionalidade]?.nome;
}

/**
 * Peso do mercado no interesse de um clube: o doméstico pesa mais no
 * início; o internacional cresce com reputação, minutos e observação (ter
 * jogado fora conta). Sem regra de estrangeiro (não há dado verificado).
 */
export function pesoMercado(dom: boolean, reputacao: number, minutosCarreira: number, jaJogouFora: boolean): number {
  if (dom) return 1.5;
  return Math.max(0.3, Math.min(1.4, 0.3 + reputacao / 60 + minutosCarreira / 15000 + (jaJogouFora ? 0.3 : 0)));
}
