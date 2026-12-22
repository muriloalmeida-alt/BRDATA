// ECON-002 (economia v7) — Verba da diretoria. A regra é do motor
// (economia.recursosLivres/redistribuicao, ponte verbaDaDiretoria): os
// recursos livres dos próximos 12 meses são autorizados entre contratações
// e folha, sem tirar dinheiro do caixa. Aqui só se monta a prévia de cada
// divisão (0/25/50/75/100% para a folha).
import { moneyShort } from "./home.ts";

export interface VerbaSplit { livres: number; pctFolha: number; compras: number; folhaMensal: number }
export interface VerbaInfo {
  livres: number; caixa: number; reserva: number; teto: number; folha: number; espacoFolha: number;
  orcamento: number | null; autorizado: { compras: number; folhaMensal: number };
  partes: number[]; horizonte: number; previas: VerbaSplit[];
}
export interface VerbaOption { pct: number; label: string; compras: string; folha: string; empty: boolean }

export function verbaOptions(i: VerbaInfo): VerbaOption[] {
  return i.previas.map((p) => ({
    pct: p.pctFolha,
    label: p.pctFolha === 0 ? "Tudo para contratações" : p.pctFolha === 100 ? "Tudo para a folha" : `${100 - p.pctFolha}% contratações · ${p.pctFolha}% folha`,
    compras: moneyShort(p.compras), folha: `${moneyShort(p.folhaMensal)}/mês`,
    empty: p.compras <= 0 && p.folhaMensal <= 0,
  }));
}

// Por que não há verba (null = há).
export function verbaWhy(i: VerbaInfo): string | null {
  if (i.livres > 0) return null;
  return i.caixa < i.reserva
    ? `O caixa (${moneyShort(i.caixa)}) está abaixo da reserva de ${moneyShort(i.reserva)}: a diretoria não autoriza gastos novos agora.`
    : `Sem recursos livres: nos próximos ${i.horizonte} meses, com a folha no teto e o orçamento todo gasto, o caixa não passaria da reserva de ${moneyShort(i.reserva)}.`;
}
