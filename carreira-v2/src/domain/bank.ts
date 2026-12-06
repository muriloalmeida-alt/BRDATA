// BANCO-001 (06/12/2026): empréstimo bancário — o que a ponte devolve
// (comando emprestimoBancario, motor/banco.js) e as contas da tela.
// A parcela é a mesma do motor (tabela Price, arredondada a R$ 100).
export interface BankLoan { valor: number; taxa: number; meses: number; parcela: number; pagas: number; temporada?: number }
export interface BankInfo {
  pode: boolean; motivo: string | null; caixa: number; limiteCaixa: number; prazos: number[];
  taxa?: number; minimo?: number; maximo?: number; passo?: number;
  ativo: BankLoan | null; saldo: number;
}

export function parcelaPrice(valor: number, taxa: number, meses: number): number {
  if (!(valor > 0) || !(meses > 0)) return 0;
  const p = taxa ? (valor * taxa) / (1 - (1 + taxa) ** -meses) : valor / meses;
  return Math.round(p / 100) * 100;
}

export function bankPreview(info: BankInfo, valor: number, meses: number) {
  const taxa = info.taxa || 0;
  const parcela = parcelaPrice(valor, taxa, meses);
  const total = parcela * meses;
  return { parcela, total, juros: total - valor, caixaDepois: info.caixa + valor };
}

// Por que o banco não empresta agora (motivo da ponte).
export function bankWhy(info: BankInfo, money: (v: number) => string): string {
  switch (info.motivo) {
    case "caixa-saudavel": return `O banco só empresta com o caixa abaixo de ${money(info.limiteCaixa)}. Hoje o caixa tem ${money(info.caixa)}.`;
    case "sem-limite": return "O negativo do caixa passa do limite do banco (20% da receita anual).";
    case "sem-calendario": return "O empréstimo bancário abre na próxima temporada desta carreira.";
    default: return "O banco não oferece empréstimo agora.";
  }
}

export const pct = (taxa: number) => `${(taxa * 100).toLocaleString("pt-BR")}%`;

// O mesmo limite do motor (BANCO_CFG.limiteCaixa): a linha "Empréstimo
// bancário" aparece em Finanças com o caixa abaixo dele ou com empréstimo.
export const BANK_CASH_LIMIT = 3_000_000;
