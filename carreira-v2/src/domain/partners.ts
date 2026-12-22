// PARCEIROS-001 (06/12/2026): os clubes parceiros do seu clube, lidos do save
// com a mesma regra do motor (public/js/motor/parceiros.js): mesmo dono de SAF
// (grupo) ou parceria avulsa ainda valendo (temporada até `ate`).
import type { Career } from "./types.ts";

export function partnerIds(career: Career): Set<string> {
  const ids = new Set<string>();
  const mine = String(career.clubId);
  const owner = career.saf?.[mine]?.dono;
  if (owner) for (const [id, s] of Object.entries(career.saf || {})) if (id !== mine && s.dono === owner) ids.add(id);
  for (const a of career.parceiros?.avulsas || []) if ((career.seasonYear || 0) <= a.ate) ids.add(String(a.clubId));
  return ids;
}
export const isPartner = (career: Career, clubId: string | number) => partnerIds(career).has(String(clubId));

// E5: o mesmo limite do motor (PARCEIROS_CFG.zeroMax).
export const ZERO_LOAN_MAX = 3;
export const ZERO_LOAN_AGE = 21;
// ECON-002 (economia v7): o mesmo do motor (PARCEIROS_CFG.zeroIdadeV7) — até
// 23 anos, titular ou rotação no seu time.
export const ZERO_LOAN_AGE_V7 = 23;
export function zeroLoanRule(career: Career): string {
  return (career.economia?.versao || 0) >= 7
    ? `A 0% o clube só empresta jovem de até ${ZERO_LOAN_AGE_V7} anos que é reserva lá e seria titular ou rotação no seu time; ele ainda pode pedir uma porcentagem.`
    : `A 0% o clube só empresta jovem de até ${ZERO_LOAN_AGE} anos que é reserva lá e seria titular no seu time; ele ainda pode pedir uma porcentagem.`;
}
export function zeroLoansUsed(career: Career): number {
  const squad = (career.squad || []).filter((p) => p.origin === "loan" && p.loanWagePct === 0).length;
  const deals = (career.pendingOffersOut || []).filter((o) => o.tipo === "emprestimo" && o.status === "acordada" && o.emprestimo?.percentual === 0).length;
  return squad + deals;
}
