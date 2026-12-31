// HOME-NOTICIAS-002 (R03, R04): manchetes com chave estável, turno, rótulo,
// desfecho real e atalho; destaques automáticos e limite de duas abertas.
// node --test --experimental-strip-types
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildNewsDay, groupLabel, newsLabel, newsLink, pickHighlights, toggleOpen } from "./day.ts";
import type { Career } from "./types.ts";

// Semanas a partir de segunda, 5 de janeiro de 2026; rodada 1 na semana 0
// (jogo no domingo, 11 jan). Relógio: segunda, 12 jan (semana 1), manhã.
function base(): Career {
  const weeks = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 0, 5 + i * 7));
    return { d: `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`, p: "temporada" as const, r: i < 4 ? i + 1 : null };
  });
  return {
    clubId: "fla", clubName: "Flamengo", seasonYear: 2026, currentRound: 2, standings: {},
    calendar: { year: 2026, idx: 1, weeks },
    relogioDia: { ano: 2026, wi: 1, feitos: 0, dia: 0, per: 0 },
    newsFeed: [],
  } as unknown as Career;
}
const items = (c: Career, f: Parameters<typeof buildNewsDay>[1] = "todas") => buildNewsDay(c, f).groups.flatMap((g) => g.items);

test("chave estável: a mesma notícia mantém a chave quando outra entra no topo", () => {
  const c = base();
  c.newsFeed = [{ texto: "Treino aberto", mine: true, type: "comissao", dt: "2026-01-12", pe: 0 }];
  const k1 = items(c)[0].key;
  c.newsFeed.unshift({ texto: "Reforço chega", mine: true, type: "mercado", dt: "2026-01-12", pe: 1 });
  const k2 = items(c).find((i) => i.title === "Treino aberto")!.key;
  assert.equal(k1, k2);
  // Duas notícias iguais no mesmo dia não colidem.
  c.newsFeed.push({ texto: "Treino aberto", mine: true, type: "comissao", dt: "2026-01-12", pe: 0 });
  const ks = items(c).map((i) => i.key);
  assert.equal(new Set(ks).size, ks.length);
});

test("grupos: Hoje · dd mmm, Ontem · dd mmm; turno mais recente primeiro; notícia da rodada ganha a data do jogo", () => {
  const c = base();
  c.newsFeed = [
    { texto: "Manhã de hoje", mine: true, type: "comissao", dt: "2026-01-12", pe: 0 },
    { texto: "Tarde de hoje", mine: true, type: "comissao", dt: "2026-01-12", pe: 1 },
    { texto: "Flamengo vence", mine: true, type: "seu_jogo", round: 1, seasonYear: 2026 },
    { texto: "Rodada de outra temporada", mine: true, type: "seu_jogo", round: 1, seasonYear: 2025 },
  ];
  const n = buildNewsDay(c, "todas");
  assert.deepEqual(n.groups.map((g) => g.label), ["Hoje · 12 jan", "Ontem · 11 jan", "Rodada 1"]);
  assert.deepEqual(n.groups[0].items.map((i) => [i.title, i.turn]), [["Tarde de hoje", "Tarde"], ["Manhã de hoje", "Manhã"]]);
  assert.equal(groupLabel("2026-01-11", "2026-01-12"), "Ontem · 11 jan");
});

test("rótulo editorial e atalho real (sem inventar destino)", () => {
  assert.equal(newsLabel("lesao", "clube"), "Médico");
  assert.equal(newsLabel("comissao", "clube"), "Comissão");
  assert.equal(newsLabel("saf", "clube"), "SAF");
  assert.equal(newsLabel("diretoria", "clube"), "Diretoria");
  assert.equal(newsLabel("zebra", "competicoes"), "Competições");
  assert.deepEqual(newsLink("lesao", "clube", "atencao", true), { to: "/elenco", label: "Ver elenco" });
  assert.deepEqual(newsLink("mercado", "mercado", "info", true), { to: "/mercado", label: "Ver mercado" });
  assert.deepEqual(newsLink("seu_jogo", "competicoes", "info", true), { to: "/tabela", label: "Ver tabela" });
  assert.equal(newsLink("comissao", "clube", "info", true), null);
});

test("corpo só do que é real: o desfecho da decisão do diário de um dia passado", () => {
  const c = base();
  c.newsFeed = [
    { texto: "Comissão revisa a semana", mine: true, type: "comissao", dt: "2026-01-11", pe: 0, diario: true } as never,
    { texto: "Comissão revisa hoje", mine: true, type: "comissao", dt: "2026-01-12", pe: 0, diario: true } as never,
  ];
  c.diario = { desde: "2026-01-11", temas: {}, dias: [
    { data: "2026-01-12", noticia: { titulo: "Comissão revisa hoje", origem: "boletim", tema: "semana" }, decisao: { id: "dia:2026-01-12", pergunta: "?", opcoes: [], resposta: null } },
    { data: "2026-01-11", noticia: { titulo: "Comissão revisa a semana", origem: "boletim", tema: "semana" }, decisao: { id: "dia:2026-01-11", pergunta: "", opcoes: [], resposta: { opcao: "manter", rotulo: "Manter o plano", por: "comissao", efeito: "Nada muda.", dt: "2026-01-11", pe: 0 } } },
  ] } as never;
  const all = items(c);
  assert.equal(all.find((i) => i.title === "Comissão revisa a semana")!.body, "Decidido pela comissão: Manter o plano. Nada muda.");
  // Hoje: a decisão já está na "Decisão do dia"; a notícia não repete.
  assert.equal(all.find((i) => i.title === "Comissão revisa hoje")!.body, null);
});

test("destaques: zero, um, dois; prioridade atenção → mercado → competições; hoje antes de ontem; sem a manchete do topo", () => {
  const c = base();
  c.newsFeed = [{ texto: "Comissão revisa hoje", mine: true, type: "comissao", dt: "2026-01-12", pe: 0 }];
  assert.deepEqual(pickHighlights(buildNewsDay(c, "todas")), [], "nada com o que abrir");
  c.newsFeed.push({ texto: "Flamengo vence", mine: true, type: "seu_jogo", round: 1, seasonYear: 2026 });
  let n = buildNewsDay(c, "todas");
  assert.deepEqual(pickHighlights(n).map((k) => items(c).find((i) => i.key === k)!.title), ["Flamengo vence"], "um: o jogo de ontem");
  c.newsFeed.unshift({ texto: "Proposta pelo meia", mine: true, type: "mercado", dt: "2026-01-12", pe: 0 });
  (c as unknown as { notifications: unknown[] }).notifications = [{ id: "ntf1", type: "lesao", text: "Lateral sente lesão", dt: "2026-01-12", pe: 0, ts: 1 }];
  c.newsFeed.push({ texto: "Rival tropeça", mine: false, type: "zebra", dt: "2026-01-12", pe: 0 });
  n = buildNewsDay(c, "todas");
  const t = (ks: string[]) => ks.map((k) => items(c).find((i) => i.key === k)!.title);
  assert.deepEqual(t(pickHighlights(n)), ["Lateral sente lesão", "Proposta pelo meia"], "dois: atenção e mercado de hoje; outro clube nunca");
  assert.deepEqual(t(pickHighlights(n, ["Lateral sente lesão"])), ["Proposta pelo meia", "Flamengo vence"], "a manchete do topo não abre de novo");
  assert.deepEqual(pickHighlights(n), pickHighlights(buildNewsDay(c, "todas")), "determinístico");
});

test("no máximo duas abertas: abrir a terceira fecha a mais antiga; fechar uma mantém a outra", () => {
  let o: string[] = [];
  o = toggleOpen(o, "a"); o = toggleOpen(o, "b");
  assert.deepEqual(o, ["a", "b"]);
  o = toggleOpen(o, "c");
  assert.deepEqual(o, ["b", "c"]);
  o = toggleOpen(o, "b");
  assert.deepEqual(o, ["c"]);
});

test("filtro Decisões e filtro sem resultado", () => {
  const c = base();
  c.newsFeed = [{ texto: "Reforço chega", mine: true, type: "mercado", dt: "2026-01-12", pe: 0 }];
  assert.equal(buildNewsDay(c, "mundo").groups.length, 0);
  assert.deepEqual(items(c, "mercado").map((i) => [i.label, i.turn]), [["Mercado", "Manhã"]]);
});

test("AJUSTES-007 (d): a notícia aberta mostra o resumo do motor; antiga sem resumo segue como antes", () => {
  const c = base();
  c.newsFeed = [
    { texto: "Flamengo vence Palmeiras por 2 x 1 em casa", resumo: "Flamengo 2 x 1 Palmeiras. Gols do seu time: Atacante A.", mine: true, type: "seu_jogo", dt: "2026-01-11", pe: 1 },
    { texto: "Santos é o novo líder", resumo: "Chega a 7 pontos depois da rodada 3.", mine: false, type: "lider", dt: "2026-01-11", pe: 1 },
    { texto: "Notícia antiga", mine: false, type: "goleada", dt: "2026-01-11", pe: 1 },
  ];
  const it = items(c);
  assert.equal(it.find((i) => i.title.startsWith("Flamengo vence"))!.body, "Flamengo 2 x 1 Palmeiras. Gols do seu time: Atacante A.");
  assert.equal(it.find((i) => i.title === "Santos é o novo líder")!.body, "Chega a 7 pontos depois da rodada 3.");
  assert.equal(it.find((i) => i.title === "Notícia antiga")!.body, null);
});
