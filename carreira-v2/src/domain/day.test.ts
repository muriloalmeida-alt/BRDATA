// SEMANA-001 (R01, R02): o dia do treinador — node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { dueText, buildDay, buildNewsDay, nextMatchDate, pauseText } from "./day.ts";
import type { Career } from "./types.ts";

// Semanas a partir de segunda, 5 de janeiro de 2026; rodada 1 na semana 2.
function base(): Career {
  const weeks = Array.from({ length: 10 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 0, 5 + i * 7));
    return { d: `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`, p: "pre" as const, r: i === 2 ? 1 : null };
  });
  return {
    clubId: "fla", clubName: "Flamengo", seasonYear: 2026, currentRound: 1, standings: {},
    calendar: { year: 2026, idx: 0, weeks },
    newsFeed: [{ texto: "Reforço chega", mine: true, type: "mercado", dt: "2026-01-07", pe: 1 }, { texto: "Liga começa", mine: false, round: 1 }],
  } as Career;
}

test("sem relógio no save: segunda de manhã, faixa da semana e dias até o jogo", () => {
  const d = buildDay(base())!;
  assert.equal(d.title, "Segunda, 5 de janeiro");
  assert.equal(d.sub, "Manhã · 20 dias para o jogo");
  assert.equal(d.strip.length, 7);
  assert.ok(d.strip[0].hoje);
  assert.equal(d.strip[6].numero, 11);
  assert.equal(nextMatchDate(base()), "2026-01-25");
});

test("relógio da semana atual: quarta à tarde; relógio de outra semana é ignorado", () => {
  const c = base();
  c.relogioDia = { ano: 2026, wi: 0, feitos: 3, dia: 2, per: 1 };
  assert.equal(buildDay(c)!.title, "Quarta, 7 de janeiro");
  assert.match(buildDay(c)!.sub, /^Tarde · 18 dias/);
  c.relogioDia = { ano: 2026, wi: 4, feitos: 3, dia: 2, per: 1 };
  assert.equal(buildDay(c)!.title, "Segunda, 5 de janeiro");
});

test("decisões derivadas do estado, com prazo; até 3 no Início, a mais urgente primeiro", () => {
  const c = base();
  c.pendingOffer = { playerId: "p1", playerName: "Gabriel", clubId: "x", clubName: "Clube X", fee: 9_500_000 };
  c.loanOffersIn = [{ id: "l1", playerId: "p2", playerName: "Pedro", clubId: "y", clubName: "Clube Y", papel: "titular", fee: 0, round: 1 }];
  c.prazos = { "emprestimo:l1": "2026-01-06" };
  const d = buildDay(c)!;
  assert.equal(d.decisions.length, 2);
  assert.equal(d.decisions[0].key, "emprestimo:l1");
  assert.equal(d.decisions[0].dueLabel, "vence amanhã, 22h", "prazo antigo, só com a data: 22h");
  assert.equal(d.decisions[1].title, "Proposta por Gabriel");
  assert.equal(d.decisions[1].sub, "Clube X oferece R$ 9,5 mi");
});

test("LACUNAS-001 (G1): prazo com hora do fim do período", () => {
  assert.equal(dueText("2026-01-08T18", "2026-01-05"), "vence quinta, 8 jan, 18h");
  assert.equal(dueText("2026-01-05T12", "2026-01-05"), "vence hoje, 12h");
  assert.equal(dueText("2026-01-04T18", "2026-01-05"), "prazo vencido");
});

test("notícias por dia: hoje / dia / rodada; filtros por assunto", () => {
  const c = base();
  c.relogioDia = { ano: 2026, wi: 0, feitos: 3, dia: 2, per: 1 };
  const n = buildNewsDay(c, "todas");
  assert.deepEqual(n.groups.map((g) => g.label), ["Hoje · 07 jan", "Rodada 1"]);
  assert.equal(n.counts.mercado, 1);
  assert.deepEqual(buildNewsDay(c, "mercado").groups.map((g) => g.items.map((i) => i.title)), [["Reforço chega"]]);
  assert.equal(buildNewsDay(c, "mundo").groups.length, 1);
});

test("texto da parada do avanço", () => {
  assert.equal(pauseText({ tipo: "partida" }), "Dia de jogo. Prepare a partida.");
  assert.equal(pauseText({ tipo: "decisao", titulo: "Proposta por Gabriel" }), "Nova decisão: Proposta por Gabriel");
  assert.equal(pauseText(null), null);
});

import { marketSeasonSummary, marketWindows, saleOffers } from "./market.ts";
test("SEMANA-001 R04: propostas de venda marcam valor garantido e dinheiro agora", () => {
  const r = saleOffers([
    { id: "a", clubName: "A", value: 10_000_000, installments: 5 },
    { id: "b", clubName: "B", value: 8_000_000, installments: 1 },
  ]);
  assert.deepEqual(r[0].tags, ["Maior valor garantido"]);
  assert.deepEqual(r[1].tags, ["Mais dinheiro agora"]);
  assert.equal(saleOffers([{ id: "x", clubName: "X", value: 1, installments: 1 }])[0].tags.length, 0);
});
test("SEMANA-001 R04: resumo do mercado para na virada da temporada", () => {
  const c = {
    currentRound: 4,
    transferLog: [
      { round: 3, text: "Você vendeu Fulano ao X por R$ 2 mi." },
      { round: 2, text: "Você contratou Beltrano do Y por R$ 1 mi." },
      { round: 30, text: "Você contratou Antigo do Z por R$ 9 mi." },
    ],
    financeLedger: [
      { round: 3, type: "transferencia", label: "Venda", amount: 2_000_000 },
      { round: 2, type: "transferencia", label: "Compra", amount: -1_000_000 },
      { round: 31, type: "transferencia", label: "Compra", amount: -9_000_000 },
    ],
    pendingOffersOut: [{ status: "pending" }],
  } as unknown as Parameters<typeof marketSeasonSummary>[0];
  const s = marketSeasonSummary(c);
  assert.equal(s.entradas, 1); assert.equal(s.saidas, 1); assert.equal(s.saldo, 1_000_000);
  assert.equal(s.andamento, 1); assert.equal(s.encerradas, 2);
});

test("LACUNAS-001 (G5): resumo por janela (carimbo do motor ou rodada)", () => {
  const c = {
    seasonYear: 2026, currentRound: 22, rodadasLiga: 38,
    transferLog: [
      { round: 21, text: "Você contratou Novo do W por R$ 3 mi.", jan: "2026:2" },
      { round: 3, text: "Você vendeu Fulano ao X por R$ 2 mi." },
      { round: 2, text: "Você contratou Beltrano do Y por R$ 1 mi.", jan: "2026:1" },
    ],
    financeLedger: [
      { round: 21, type: "transferencia", label: "Compra", amount: -3_000_000 },
      { round: 3, type: "transferencia", label: "Venda", amount: 2_000_000 },
      { round: 2, type: "transferencia", label: "Compra", amount: -1_000_000 },
    ],
  } as unknown as Parameters<typeof marketWindows>[0];
  const w = marketWindows(c);
  assert.equal(w.atual, 2); assert.equal(w.label, "Janela do meio da temporada");
  assert.equal(w.resumo.entradas, 1); assert.equal(w.resumo.saldo, -3_000_000);
  assert.ok(w.anterior); assert.equal(w.anterior!.entradas, 1); assert.equal(w.anterior!.saidas, 1); assert.equal(w.anterior!.saldo, 1_000_000);
});

import { buildClubPage, exploreHome, search } from "./explore.ts";
test("SEMANA-001 R08: busca global acha jogador, clube e competição; página do clube", () => {
  const teams: Record<string, { id: string; name: string }> = { "1": { id: "1", name: "Meu Clube" }, "2": { id: "2", name: "Rival Atlético" } };
  const tb = (id: string | number) => teams[String(id)] || { id: String(id), name: `Clube ${id}` };
  const c = {
    clubId: "1", clubName: "Meu Clube", currentRound: 3, competitionId: "brasileirao",
    squad: [{ id: "a", name: "João Pereira", group: "M", overall: 70, age: 22, goalsSeason: 2 }],
    leagueSquads: { "2": [{ id: "b", name: "José Átila", group: "F", overall: 75, age: 28, goalsSeason: 4 }] },
    standings: { "1": { id: "1", j: 2, v: 2, e: 0, d: 0, gp: 4, gc: 1, sg: 3, pts: 6 }, "2": { id: "2", j: 2, v: 1, e: 0, d: 1, gp: 2, gc: 2, sg: 0, pts: 3 } },
    schedule: { "3": [{ home: "2", away: "1" }] },
    transferLog: [{ round: 1, text: "Você contratou João Pereira do X por R$ 1 mi." }],
    finances: { cash: 5_000_000 },
  } as unknown as Parameters<typeof search>[0];
  const r = search(c, tb, "atila")!;
  assert.equal(r.players[0].id, "b");
  assert.equal(search(c, tb, "rival")!.clubs[0].id, "2");
  assert.equal(search(c, tb, "a"), null);
  assert.ok(search(c, tb, "zzz")!.empty);
  const h = exploreHome(c, tb);
  assert.equal(h.highlights[0].id, "b");
  assert.deepEqual(h.clubs.map((x) => x.sub), ["Seu clube", "Próximo adversário"]);
  assert.equal(h.table[0].id, "1");
  const p = buildClubPage(c, tb, "1");
  assert.equal(p.stats[1].value, "1º");
  assert.match(p.rows[1].sub, /^1 entrada/);
  const o = buildClubPage(c, tb, "2");
  assert.equal(o.rows.at(-1)!.id, "confrontos");
});

test("LACUNAS-001 (G2): filtro Decisões lê o registro único com o desfecho", () => {
  const c = base();
  (c as { ocorrencias?: unknown[] }).ocorrencias = [
    { id: "dec:b", chave: "b", nivel: "decisao", tipo: "emprestimo", texto: "Pedido de empréstimo", dt: "2026-01-05", pe: 0, estado: "aberta", prazo: "2026-01-06T18", adiamentos: 1 },
    { id: "av:1", nivel: "info", tipo: "x", texto: "Aviso", dt: "2026-01-05", pe: 0, estado: "info" },
    { id: "dec:a", chave: "a", nivel: "decisao", tipo: "proposta-recebida", texto: "Proposta por Gabriel", dt: "2026-01-02", pe: 0, estado: "decidida", fim: "2026-01-04" },
  ];
  const m = buildNewsDay(c, "decisoes");
  assert.equal(m.counts.decisoes, 2);
  const items = m.groups.flatMap((g) => g.items);
  assert.deepEqual(items.map((i) => i.title), ["Pedido de empréstimo", "Proposta por Gabriel"]);
  assert.equal(items[0].meta, "Aberta · adiada 1× · vence amanhã, 18h");
  assert.match(items[1].meta, /^Decidida · Domingo, 4 de janeiro$/);
});

// VISUAL-001: chip de efeito da opção da decisão.
import { effectChip } from "./day.ts";
test("effectChip: moral com número, sem número, sem moral", () => {
  assert.deepEqual(effectChip("Conversa de apoio: a moral de Lucas sobe (+12)."), { label: "Moral +12", tone: "up" });
  assert.deepEqual(effectChip("A moral cai (−8) com a cobrança."), { label: "Moral −8", tone: "down" });
  assert.deepEqual(effectChip("A moral de Lucas sobe (+10), com a expectativa de jogar 3 dos próximos 5 jogos da liga. Cumprida, mais moral; quebrada, a moral cai."), { label: "Moral +10", tone: "up" });
  assert.equal(effectChip("Treino da semana: Equilíbrio Semanal, sugerido pela comissão."), null);
  assert.equal(effectChip(null), null);
});
