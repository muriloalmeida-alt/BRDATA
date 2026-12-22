import { test } from "node:test";
import assert from "node:assert/strict";
import { verbaOptions, verbaWhy, type VerbaInfo } from "./verba.ts";

const info = (o: Partial<VerbaInfo> = {}): VerbaInfo => ({
  livres: 120_000, caixa: 2_000_000, reserva: 900_000, teto: 300_000, folha: 280_000, espacoFolha: 20_000, orcamento: 400_000,
  autorizado: { compras: 0, folhaMensal: 0 }, horizonte: 12, partes: [0, 50, 100],
  previas: [{ livres: 120_000, pctFolha: 0, compras: 120_000, folhaMensal: 0 }, { livres: 120_000, pctFolha: 50, compras: 60_000, folhaMensal: 5_000 }, { livres: 120_000, pctFolha: 100, compras: 0, folhaMensal: 10_000 }],
  ...o,
});

test("opções: rótulos das divisões e valores", () => {
  const o = verbaOptions(info());
  assert.equal(o[0].label, "Tudo para contratações");
  assert.equal(o[1].label, "50% contratações · 50% folha");
  assert.equal(o[2].label, "Tudo para a folha");
  assert.match(o[2].folha, /\/mês$/);
  assert.equal(o.some((x) => x.empty), false);
});

test("sem recursos: explica pela reserva ou pela projeção", () => {
  assert.equal(verbaWhy(info()), null);
  assert.match(verbaWhy(info({ livres: 0, caixa: 500_000 }))!, /abaixo da reserva/);
  assert.match(verbaWhy(info({ livres: 0 }))!, /próximos 12 meses/);
});
