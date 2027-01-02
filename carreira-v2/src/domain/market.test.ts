// Testes do mercado (fase 8): node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { nextTarget, NO_MARKET_FILTERS, buildHistory, buildNegotiation, buildSales, buildTarget, classifyLog, initialOffer, loanWage, marketFiltersActive, marketList, offerStatus, saleOf, type MarketInfo } from "./market.ts";
import { DEFAULT_TERMS, engineTerms, offerCost, type Capacity } from "./market.ts";
import type { Career, OfferOut, Player } from "./types.ts";

const P = (id: string, name: string, group: Player["group"], overall: number, over: Partial<Player> = {}): Player => ({ id, name, group, overall, origin: "principal", age: 25, value: 5_000_000, wage: 100_000, ...over });
const info = (over: Partial<MarketInfo> = {}): MarketInfo => ({
  janela: { aberta: true, texto: "Janela aberta até a rodada 3" }, multi: true, desconto: 0, parcelas: [1, 2, 3, 4], esperaRodadas: 2, recusaEmprestimo: ["p1"],
  clubes: [{ id: "fla", nome: "Flamengo", sigla: "FLA", divisao: "brasileirao" }, { id: "pal", nome: "Palmeiras", sigla: "PAL", divisao: "brasileirao" }, { id: "cri", nome: "Criciúma", sigla: "CRI", divisao: "serie_b" }],
  ...over,
});
const offer = (over: Partial<OfferOut> = {}): OfferOut => ({ id: "o1", playerId: "p2", playerName: "Sol Pal", clubId: "pal", clubName: "Palmeiras", marketValue: 6_000_000, offerValue: 5_000_000, installments: 2, roundsLeft: 2, status: "pending", counterValue: null, ...over });
function career(): Career {
  return {
    clubId: "fla", clubName: "Flamengo", seasonYear: 2026, currentRound: 2, schedule: {}, standings: {},
    squad: [P("m1", "Meu Jogador", "F", 80)],
    leagueSquads: {
      fla: [P("x", "Não Aparece", "F", 90)],
      pal: [P("p1", "Raul Pal", "F", 84, { value: 20_000_000, age: 30 }), P("p2", "Sol Pal", "G", 77, { value: 6_000_000, age: 22 }), P("p3", "Emprestado Meu", "M", 70, { onLoanFromClubId: "fla" })],
      cri: [P("c1", "João Criciúma", "D", 68, { value: 1_000_000, age: 19 })],
    },
    pendingOffersOut: [offer()],
    pendingListings: [{ id: "l1", playerId: "m1", playerName: "Meu Jogador", askingValue: 9_000_000, marketValue: 8_000_000, offers: [{ id: "lo1", clubId: "pal", clubName: "Palmeiras", value: 8_500_000, installments: 2 }] }],
    transferLog: [
      { round: 3, text: "Você contratou Ana do Santos por R$ 5.000.000." }, { round: 3, text: "Você vendeu Bia pro Grêmio por R$ 2.000.000." },
      { round: 2, text: "Você emprestou Caio pro Vasco até o fim da temporada por R$ 100.000." }, { round: 2, text: "Santos recusou sua proposta de R$ 1.000.000 por Dudu." },
      { round: 1, text: "Bahia contratou Zé do Sport." },
    ],
  };
}

test("Lista: só reforços (sem os seus, sem quem você emprestou), ordem por valor, busca sem acento por jogador ou clube", () => {
  const c = career();
  const ids = (f = {}) => marketList(c, info(), { ...NO_MARKET_FILTERS, ...f }).map((r) => r.player.id);
  assert.deepEqual(ids(), ["p1", "p2", "c1"]);
  assert.deepEqual(ids({ q: "criciuma" }), ["c1"]);
  assert.deepEqual(ids({ q: "sol" }), ["p2"]);
  assert.equal(marketList(c, info(), NO_MARKET_FILTERS)[1].pendingOfferId, "o1");
});

test("Filtros: posição, divisão, clube, faixas de overall/idade/valor e ordenação; contagem dos ativos", () => {
  const c = career();
  const ids = (f = {}) => marketList(c, info(), { ...NO_MARKET_FILTERS, ...f }).map((r) => r.player.id);
  assert.deepEqual(ids({ pos: "G" }), ["p2"]);
  assert.deepEqual(ids({ div: "serie_b" }), ["c1"]);
  assert.deepEqual(ids({ club: "pal" }), ["p1", "p2"]);
  assert.deepEqual(ids({ ovr: { min: 70, max: 80 } }), ["p2"]);
  assert.deepEqual(ids({ age: { min: null, max: 22 } }), ["p2", "c1"]);
  assert.deepEqual(ids({ val: { min: 2_000_000, max: null } }), ["p1", "p2"]);
  assert.deepEqual(ids({ sort: "idade" }), ["c1", "p2", "p1"]);
  assert.equal(marketFiltersActive({ ...NO_MARKET_FILTERS, pos: "G", ovr: { min: 70, max: null }, sort: "overall" }), 3);
});

test("Perfil do alvo: fatos, proposta já enviada, fora da janela (acordo) e empréstimo recusado", () => {
  const c = career();
  const t1 = buildTarget(c, info(), "pal", c.leagueSquads!.pal[0]);
  assert.deepEqual(t1.facts.map((f) => f.label), ["Idade", "Overall", "Potencial", "Contrato", "Salário mensal", "Valor de mercado"]);
  assert.equal(t1.propose.ok, true);
  assert.equal(t1.loan.ok, false, "destaque não é emprestado");
  const t2 = buildTarget(c, info(), "pal", c.leagueSquads!.pal[1]);
  assert.equal(t2.pendingOfferId, "o1");
  assert.match(t2.propose.why!, /já tem uma proposta/);
  // JANELA-001: fora da janela dá para propor e pedir empréstimo (o jogador
  // chega na abertura); sem vaga de acordo (J7), não.
  const t3 = buildTarget(c, info({ janela: { aberta: false, texto: "Janela fechada", chegaEm: "em julho", vagasAcordo: 2 } }), "cri", c.leagueSquads!.cri[0]);
  assert.equal(t3.propose.ok, true);
  assert.equal(t3.loan.ok, true);
  assert.equal(t3.aviso, "Fora da janela: se fechar, o jogador chega em julho.");
  const t4 = buildTarget(c, info({ janela: { aberta: false, texto: "Janela fechada", chegaEm: "em julho", vagasAcordo: 0 } }), "cri", c.leagueSquads!.cri[0]);
  assert.match(t4.propose.why!, /3 negociações fora da janela/);
  assert.equal(t4.loan.ok, false);
  assert.equal(t1.aviso, null);
  assert.equal(initialOffer(c.leagueSquads!.pal[1], 10), 5_400_000);
});

test("Negociação: estados, contraproposta, concorrência com a análise do jogo e o aumento sugerido", () => {
  assert.deepEqual(offerStatus(offer()), { text: "Aguardando", tone: null });
  const counter = buildNegotiation(offer({ status: "countered", counterValue: 5_800_000 }));
  assert.equal(counter.status.text, "Contraproposta");
  assert.equal(counter.counter, "R$ 5,8 mi");
  assert.equal(counter.wait, null);
  assert.equal(counter.suggestedRaise, 5_800_000);
  const rival = buildNegotiation(offer({ rivalOffer: { clubId: "cri", clubName: "Criciúma", offerValue: 6_000_000, installments: 1 } }));
  assert.equal(rival.status.text, "Concorrência");
  assert.match(rival.analysis!, /Criciúma paga mais rápido/);
  assert.equal(rival.suggestedRaise, 6_000_000);
  assert.equal(buildNegotiation(offer()).wait, "O Palmeiras responde em 2 rodadas.");
});

test("Vendas e histórico: anúncio com propostas; abas pela regra do jogo, sem os negócios entre outros clubes", () => {
  const c = career();
  const s = buildSales(c);
  assert.equal(s[0].asking, "R$ 9 mi");
  assert.deepEqual(s[0].offers[0], { id: "lo1", club: "Palmeiras", value: "R$ 8,5 mi", installments: "2x", now: "R$ 4,3 mi", tags: [] });
  assert.equal(classifyLog("Bahia contratou Zé do Sport."), null);
  assert.equal(buildHistory(c, "compras").items.length, 2, "contratação + proposta recusada");
  assert.equal(buildHistory(c, "vendas").items.length, 1);
  assert.equal(buildHistory(c, "emprestimos").items[0].round, "Rodada 2");
  assert.equal(buildHistory(c, "compras").total, 4);
  assert.equal(loanWage(123_456, 75), 92_600);
});

// FASE1-MER (13/11/2026): termos, recusa e pedido do atleta.
test("Negociação com termos: recusa e pedido de salário mostram o motivo e a próxima ação", async () => {
  const { wageHint, ROLE } = await import("./market.ts");
  const t = buildNegotiation(offer({ salario: 120_000, papel: "titular", anos: 4 }));
  assert.deepEqual(t.terms!.map((r) => r.value), [`${t.terms![0].value}`, ROLE.titular, "4 temporadas"]);
  assert.equal(t.open, true);
  const rec = buildNegotiation(offer({ status: "recusada", recusadoPor: "atleta", motivo: "Ele quer garantia de jogar." }));
  assert.deepEqual(offerStatus(offer({ status: "recusada", recusadoPor: "atleta" })), { text: "Recusada pelo jogador", tone: "neg" });
  assert.equal(rec.refused, true); assert.equal(rec.open, false); assert.equal(rec.wait, null); assert.equal(rec.reason, "Ele quer garantia de jogar.");
  const pede = buildNegotiation(offer({ status: "pede-salario", salarioPedido: 150_000, motivo: "Pede mais." }));
  assert.equal(offerStatus(offer({ status: "pede-salario" })).text, "Pede mais salário");
  assert.ok(pede.askedWage); assert.equal(pede.open, false);
  assert.equal(wageHint(100_000, 120_000, 90_000)!.tone, "neg");
  assert.equal(wageHint(130_000, 120_000, 90_000)!.tone, "pos");
  assert.equal(wageHint(100_000, undefined, 90_000), null);
});
test("Proposta recusada não bloqueia uma nova e aparece na lista como recusada", () => {
  const c = career();
  c.pendingOffersOut = [offer({ status: "recusada", motivo: "Valor baixo." })];
  const t = buildTarget(c, info(), "pal", c.leagueSquads!.pal[1]);
  assert.equal(t.propose.ok, true); assert.equal(t.pendingOfferId, null); assert.deepEqual(t.refused, { id: "o1", motivo: "Valor baixo." });
  const row = marketList(c, info(), NO_MARKET_FILTERS).find((r) => r.player.id === "p2")!;
  assert.equal(row.pendingRefused, true);
});

// EMPRESTIMO-DISPONIVEL (15/11)
test("Filtro 'Disponível para empréstimo': só os da lista do motor, jovens até 23 primeiro; a marca vai na linha; conta como filtro ativo", () => {
  const c = career();
  const i = info({ disponiveisEmprestimo: ["p1", "p2", "c1", "p3"] });
  const rows = marketList(c, i, { ...NO_MARKET_FILTERS, loan: true });
  // p3 está emprestado (não entra); c1 (19) e p2 (22) antes de p1 (30), mesmo com p1 valendo mais.
  assert.deepEqual(rows.map((r) => r.player.id), ["p2", "c1", "p1"]);
  assert.ok(rows.every((r) => r.loanAvailable));
  const all = marketList(c, i, NO_MARKET_FILTERS);
  assert.equal(all.find((r) => r.player.id === "p1")!.loanAvailable, true);
  assert.equal(marketList(c, info(), NO_MARKET_FILTERS).some((r) => r.loanAvailable), false);
  assert.equal(marketFiltersActive({ ...NO_MARKET_FILTERS, loan: true }), 1);
});

// VENDA-DISPONIVEL (17/11)
test("Filtro 'Disponível para venda': só os da lista do motor, mais chance primeiro; motivo na linha; proposta abre com o valor aceito", () => {
  const c = career();
  const s = (id: string, clubeId: string, chance: number, valorMinimo: number) => ({ id, clubeId, motivos: ["excedente"], motivo: "Excedente", papelNoSeuTime: "rotacao" as const, chance, valorMinimo });
  const i = info({ aVenda: [s("p1", "pal", 3, 18_000_000), s("c1", "cri", 5, 900_000), s("p2", "pal", 3, 5_400_000)] });
  const rows = marketList(c, i, { ...NO_MARKET_FILTERS, sale: true });
  // c1 tem mais chance; entre p1 e p2 (mesma chance), o maior overall.
  assert.deepEqual(rows.map((r) => r.player.id), ["c1", "p1", "p2"]);
  assert.ok(rows.every((r) => r.sale && r.sale.motivo === "Excedente"));
  assert.equal(marketList(c, i, NO_MARKET_FILTERS).find((r) => r.player.id === "p1")!.sale!.chance, 3);
  assert.equal(marketList(c, info(), NO_MARKET_FILTERS).some((r) => r.sale), false);
  assert.equal(marketFiltersActive({ ...NO_MARKET_FILTERS, sale: true }), 1);
  const p1 = c.leagueSquads!.pal[0];
  assert.equal(initialOffer(p1, 0, saleOf(i, "pal", "p1")), 18_000_000);
  assert.equal(initialOffer(p1, 15, saleOf(i, "pal", "p1")), 17_000_000, "o desconto de contratação vale se for menor");
  assert.equal(initialOffer(p1, 0, saleOf(info(), "pal", "p1")), 20_000_000, "sem a marca: o valor cheio");
  assert.equal(saleOf("erro", "pal", "p1"), null);
});

// MERCADO-001, etapa 4: custo da oferta (economia v5).
const cap = (over: Partial<Capacity> = {}): Capacity => ({
  ok: true, motivo: null, faltam: 0, mensagem: null,
  paga: { agora: 900_000, porMes: 62_500, meses: 24, total: 2_400_000, salario: 75_000 },
  antes: { reserva: 800_000, entrada: 1_200_000, parcelas: 70_000, folha: 130_000, orcamento: 5_000_000 },
  depois: { reserva: 800_000, entrada: 300_000, parcelas: 7_500, folha: 55_000, orcamento: 2_600_000 },
  ...over,
});
test("custo da oferta: Paga agora, Custo mensal total (salário + parcela) e Compromisso total (taxa + salário pelo contrato)", () => {
  const c = offerCost(cap(), 3)!;
  assert.deepEqual(c.rows, [
    { label: "Paga agora", value: "R$ 900 mil" },
    { label: "Custo mensal total", value: "R$ 138 mil/mês" },
    { label: "Compromisso total", value: "R$ 5,1 mi" },
  ]);
  assert.match(c.detalheMensal, /por 24 meses .*depois R\$ 75 mil\/mês/);
  assert.match(c.detalheTotal, /R\$ 900 mil agora \+ 24× R\$ 63 mil/);
  assert.equal(c.bloqueio, null);
  assert.deepEqual(c.espacos.map((e) => [e.antes, e.depois]), [[1_200_000, 300_000], [70_000, 7_500], [130_000, 55_000]]);
});
test("custo da oferta: à vista, só o salário no mês; bloqueio com o motivo do motor", () => {
  const c = offerCost(cap({ paga: { agora: 2_400_000, porMes: 0, meses: 0, total: 2_400_000, salario: 75_000 }, ok: false, motivo: "caixa", faltam: 1_200_000, mensagem: "O pagamento inicial passa do caixa livre (guardando 1 mês de despesas) em R$ 1,2 mi." }), 2)!;
  assert.equal(c.rows[1].value, "R$ 75 mil/mês");
  assert.match(c.detalheMensal, /Só o salário/);
  assert.deepEqual(c.bloqueio, { motivo: "caixa", texto: "O pagamento inicial passa do caixa livre (guardando 1 mês de despesas) em R$ 1,2 mi.", faltam: 1_200_000 });
  // Sem economia v5 (sem `paga`), nada muda na tela.
  assert.equal(offerCost(null, 3), null);
  assert.equal(offerCost({ ok: true, motivo: null, mensagem: null }, 3), null);
});
test("condições: à vista sem termos; parcelado com a entrada em % e os meses (até 24)", () => {
  assert.equal(engineTerms(DEFAULT_TERMS, 2_400_000), null);
  assert.deepEqual(engineTerms({ parcelado: true, entradaPct: 30, meses: 12 }, 2_400_000), { entrada: 720_000, meses: 12 });
  assert.deepEqual(engineTerms({ parcelado: true, entradaPct: 20, meses: 40 }, 1_000_000), { entrada: 200_000, meses: 24 });
});

test("FAVORITOS-001: filtro 'Só favoritos', marca fav na linha e conta como filtro ativo; save sem favoritos não filtra nada", () => {
  const c = { ...career(), favoritos: ["c1", "p2"] };
  const ids = (f = {}) => marketList(c, info(), { ...NO_MARKET_FILTERS, ...f }).map((r) => r.player.id);
  assert.deepEqual(ids({ fav: true }), ["p2", "c1"]);
  assert.deepEqual(marketList(c, info(), NO_MARKET_FILTERS).map((r) => r.fav), [false, true, true]);
  assert.equal(marketFiltersActive({ ...NO_MARKET_FILTERS, fav: true }), 1);
  assert.deepEqual(marketList(career(), info(), { ...NO_MARKET_FILTERS, fav: true }), []);
});

test("JANELA-001: acordo fechado — situação, texto da negociação (sem desistir) e marca na lista do mercado", () => {
  const o = { ...offer(), status: "acordada", chegaEm: "em julho", foraDaJanela: true };
  assert.deepEqual(offerStatus(o), { text: "Acordo fechado · chega em julho", tone: "gold" });
  const n = buildNegotiation(o);
  assert.equal(n.open, false);
  assert.equal(n.wait, null);
  assert.match(n.agreed!, /chega em julho/);
  assert.match(n.agreed!, /não pode ser desfeito/);
  assert.equal(buildNegotiation({ ...o, tipo: "emprestimo" }).agreed!.startsWith("Acordo de empréstimo fechado."), true);
  assert.equal(buildNegotiation(offer()).agreed, null);
  const c = career();
  c.pendingOffersOut = [{ ...c.pendingOffersOut![0], status: "acordada", chegaEm: "em julho" }];
  const row = marketList(c, info(), NO_MARKET_FILTERS).find((r) => r.pendingOfferId);
  assert.equal(row!.pendingAgreed, true);
});

// VISUAL-001 (etapa 5).
import { attrBars, starterVerdict } from "./market.ts";
test("starterVerdict: compara com o titular mais fraco do setor", () => {
  const pl = (id: string, group: Player["group"], overall: number): Player => ({ id, name: `Nome ${id}`, group, overall } as Player);
  const career = { squad: [pl("a", "M", 70), pl("b", "M", 75), pl("g", "G", 80), pl("r", "M", 60)], lineup: { starters: ["g", "a", "b", null], bench: ["r"] } } as unknown as Career;
  assert.equal(starterVerdict(career, pl("x", "M", 72)).kind, "titular");
  assert.match(starterVerdict(career, pl("x", "M", 72)).sub, /No lugar de .*a \(O-70\)/);
  assert.equal(starterVerdict(career, pl("x", "M", 70)).kind, "briga");
  assert.equal(starterVerdict(career, pl("x", "M", 65)).label, "Chega como reserva");
  assert.equal(starterVerdict(career, pl("x", "F", 50)).kind, "titular"); // sem titular no setor
  assert.equal(starterVerdict(career, pl("x", "G", 79)).kind, "reserva");
});
test("attrBars: valores limitados a 0–100 e null quando falta", () => {
  assert.deepEqual(attrBars({ atk: 81.6, def: 120, phys: undefined } as Player).map((b) => b.value), [82, 100, null]);
});

test("nextTarget: próximo da lista, pula o que sumiu; null fora da lista e no último", () => {
  const o = [{ clubId: "1", id: "a" }, { clubId: "1", id: "b" }, { clubId: "2", id: "c" }];
  const all = () => true;
  assert.deepEqual(nextTarget(o, "1", "a", all), { clubId: "1", id: "b" });
  assert.deepEqual(nextTarget(o, "1", "a", (r) => r.id !== "b"), { clubId: "2", id: "c" });
  assert.equal(nextTarget(o, "2", "c", all), null);
  assert.equal(nextTarget(o, "9", "z", all), null);
  assert.equal(nextTarget([], "1", "a", all), null);
});
