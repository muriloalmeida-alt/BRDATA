// BANCO-001: contas da tela do empréstimo bancário (as mesmas do motor).
import { test } from "node:test";
import assert from "node:assert/strict";
import { bankPreview, bankWhy, parcelaPrice, type BankInfo } from "./bank.ts";

const info = (x: Partial<BankInfo> = {}): BankInfo => ({ pode: true, motivo: null, caixa: -1_000_000, limiteCaixa: 3_000_000, prazos: [12, 24, 36], taxa: 0.03, minimo: 1_000_000, maximo: 20_000_000, passo: 100_000, ativo: null, saldo: 0, ...x });

test("parcela Price igual à do motor (10 mi, 2% a.m., 12 meses = 945,6 mil)", () => {
  assert.equal(parcelaPrice(10_000_000, 0.02, 12), 945_600);
  assert.equal(parcelaPrice(0, 0.02, 12), 0);
});

test("prévia: parcela, total, juros e caixa depois", () => {
  const p = bankPreview(info(), 5_000_000, 24);
  assert.equal(p.total, p.parcela * 24);
  assert.equal(p.juros, p.total - 5_000_000);
  assert.equal(p.caixaDepois, 4_000_000);
});

test("motivos sem oferta", () => {
  const m = (v: number) => `R$ ${v}`;
  assert.match(bankWhy(info({ pode: false, motivo: "caixa-saudavel", caixa: 8_000_000 }), m), /abaixo de R\$ 3000000/);
  assert.match(bankWhy(info({ pode: false, motivo: "sem-limite" }), m), /20% da receita/);
});
