/* ===================================================================
   MOTOR — Empréstimo bancário (BANCO-001, 06/12/2026)
   -------------------------------------------------------------------
   Pedido do Murilo: "Se o clube estiver falido deve-se haver uma
   oportunidade de empréstimo junto aos bancos com juros e pagamentos
   mensais." Regras B1–B10 aprovadas em 06/12 (docs/HANDOFF_CLAUDE.md).

   Etapa do loop (CLAUDE.md §11): Finances — contratação na tela Finanças;
   a parcela sai no fechamento de cada mês (semana.pagarParcelasMensais),
   na lista de parcelas mensais que já existe (CAREER.parcelasMensais).

   - B1 Só o seu clube, com caixa abaixo de BANCO_CFG.limiteCaixa (o mesmo
     da SAF) ou negativo, e com calendário (as parcelas são mensais).
   - B3 Valor: até `fracaoReceita` da receita anual; mínimo = o negativo.
   - B4 Tabela Price, prazos em `prazos`; taxa ao mês `taxaPositivo` ou
     `taxaNegativo` (caixa negativo na contratação).
   - B5 A parcela sai mesmo sem caixa.
   - B6 Um por vez; quitação antecipada paga o saldo devedor (valor
     presente das parcelas que faltam, sem os juros futuros).
   - B7 O valor recebido não conta para comprar jogador
     (caixaParaCompras), enquanto o empréstimo existir.
   Save: CAREER.emprestimoBancario (opcional) e a parcela em
   CAREER.parcelasMensais com `banco: true`. Sem eles, nenhum empréstimo.

   Funções puras sobre o CAREER recebido (sem ledger nem gravação): a ponte
   e semana.js fazem os lançamentos, as notícias e a gravação.
=================================================================== */

export const BANCO_CFG = {
  limiteCaixa: 3_000_000, fracaoReceita: 0.2, prazos: [12, 24, 36],
  taxaPositivo: 0.02, taxaNegativo: 0.03, passo: 100_000,
};
const LABEL = "Empréstimo bancário";

const arred = (v, p = 100) => Math.round(v / p) * p;

// Parcela fixa da tabela Price.
export function parcelaPrice(valor, taxa, meses) {
  if (!(valor > 0) || !(meses > 0)) return 0;
  if (!taxa) return arred(valor / meses);
  return arred((valor * taxa) / (1 - (1 + taxa) ** -meses));
}
export function simular(valor, taxa, meses) {
  const parcela = parcelaPrice(valor, taxa, meses);
  const total = parcela * meses;
  return { meses, parcela, total, juros: total - valor };
}
// Valor presente das parcelas que faltam (quitação antecipada, B6).
export function saldoDevedor(e) {
  if (!e) return 0;
  const n = Math.max(0, e.meses - (e.pagas || 0));
  if (!n) return 0;
  return e.taxa ? arred((e.parcela * (1 - (1 + e.taxa) ** -n)) / e.taxa) : e.parcela * n;
}

// Receita anual do clube: a da economia v2 do save; sem ela, 12 meses de
// folha + 5% (a mesma aproximação de economia.capacidadeNoJogo).
export function receitaAnualDoClube(CAREER, folhaMensal) {
  const r = CAREER && CAREER.economia && CAREER.economia.clube && CAREER.economia.clube.receitaAnual;
  return r > 0 ? r : Math.round((folhaMensal || 0) * 12 * 1.05);
}

export function ativo(CAREER) {
  const e = CAREER && CAREER.emprestimoBancario;
  return e && e.meses - (e.pagas || 0) > 0 ? e : null;
}

// O que o banco oferece agora (B1–B4) ou por que não oferece.
export function oferta(CAREER, folhaMensal, { calendario = true } = {}) {
  const cash = (CAREER && CAREER.finances && CAREER.finances.cash) || 0;
  const cfg = BANCO_CFG;
  const e = ativo(CAREER);
  const base = { caixa: cash, limiteCaixa: cfg.limiteCaixa, prazos: cfg.prazos };
  if (e) return { ...base, pode: false, motivo: "ja-tem", ativo: e, saldo: saldoDevedor(e) };
  if (!calendario) return { ...base, pode: false, motivo: "sem-calendario" };
  if (cash >= cfg.limiteCaixa) return { ...base, pode: false, motivo: "caixa-saudavel" };
  const taxa = cash < 0 ? cfg.taxaNegativo : cfg.taxaPositivo;
  const minimo = cash < 0 ? Math.ceil(-cash / cfg.passo) * cfg.passo : cfg.passo;
  const maximo = Math.floor((receitaAnualDoClube(CAREER, folhaMensal) * cfg.fracaoReceita) / cfg.passo) * cfg.passo;
  if (maximo < minimo) return { ...base, pode: false, motivo: "sem-limite", minimo, maximo, taxa };
  return { ...base, pode: true, motivo: null, taxa, minimo, maximo, passo: cfg.passo, simulacoes: cfg.prazos.map((m) => simular(maximo, taxa, m)) };
}

// Contrata (B2–B6). Muda o CAREER: caixa, emprestimoBancario e a parcela
// mensal. Devolve o empréstimo ou o motivo.
export function contratar(CAREER, folhaMensal, valor, meses, { calendario = true } = {}) {
  const o = oferta(CAREER, folhaMensal, { calendario });
  if (!o.pode) return { ok: false, motivo: o.motivo };
  const v = Number(valor), n = Number(meses);
  if (!BANCO_CFG.prazos.includes(n)) return { ok: false, motivo: "prazo-invalido" };
  if (!Number.isFinite(v) || v % BANCO_CFG.passo !== 0 || v < o.minimo || v > o.maximo) return { ok: false, motivo: "valor-invalido", minimo: o.minimo, maximo: o.maximo };
  const s = simular(v, o.taxa, n);
  const e = { valor: v, taxa: o.taxa, meses: n, parcela: s.parcela, pagas: 0, temporada: CAREER.seasonYear, rodada: CAREER.currentRound };
  CAREER.emprestimoBancario = e;
  CAREER.finances.cash += v;
  CAREER.parcelasMensais = [...(CAREER.parcelasMensais || []).filter((p) => !p.banco), { valor: s.parcela, meses: n, label: LABEL, banco: true }];
  return { ok: true, emprestimo: e, total: s.total, juros: s.juros };
}

// Chamada por semana.pagarParcelasMensais ao pagar a parcela do banco:
// conta a parcela e diz o número e se quitou.
export function registrarParcela(CAREER) {
  const e = CAREER.emprestimoBancario;
  if (!e) return null;
  e.pagas = (e.pagas || 0) + 1;
  const quitado = e.pagas >= e.meses;
  if (quitado) CAREER.emprestimoBancario = null;
  return { numero: e.pagas, total: e.meses, quitado };
}

// Quitação antecipada (B6): paga o saldo devedor e tira a parcela.
export function quitar(CAREER) {
  const e = ativo(CAREER);
  if (!e) return { ok: false, motivo: "sem-emprestimo" };
  const saldo = saldoDevedor(e);
  CAREER.finances.cash -= saldo;
  CAREER.parcelasMensais = (CAREER.parcelasMensais || []).filter((p) => !p.banco);
  CAREER.emprestimoBancario = null;
  return { ok: true, valor: saldo, economia: e.parcela * (e.meses - (e.pagas || 0)) - saldo };
}

// B7: o caixa que conta para comprar jogador não inclui o dinheiro do banco.
export function caixaParaCompras(CAREER) {
  const cash = (CAREER && CAREER.finances && CAREER.finances.cash) || 0;
  const e = ativo(CAREER);
  return e ? cash - e.valor : cash;
}
