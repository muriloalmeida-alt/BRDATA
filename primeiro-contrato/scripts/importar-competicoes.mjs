// Gera o arquivo versionado das competições (PC-004): regulamento, perfil de
// desempate, grupos e a agenda da temporada de referência de cada liga com
// formato confirmado no catálogo Touchline (server/frozen-catalog/mundo).
// Uso: node scripts/importar-competicoes.mjs [versao]
// Grava public/competicoes/<versao>.json e ativo.json. Versões são imutáveis.
//
// Ligas fora deste arquivo (Brasil, terceiras divisões) ficam como temporada
// simplificada: sem regulamento confirmado, sem título oficial.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const versao = process.argv[2] || "2026.11-1";
const mundo = JSON.parse(fs.readFileSync(path.join(raiz, "..", "server/frozen-catalog/mundo/mundo.json"), "utf8"));
const ativoCat = JSON.parse(fs.readFileSync(path.join(raiz, "public/catalogo/ativo.json"), "utf8"));
const catalogo = JSON.parse(fs.readFileSync(path.join(raiz, "public/catalogo", ativoCat.arquivo), "utf8"));

const erros = [];
const S = (x) => String(x);
const lista = (v) => (Array.isArray(v) ? v : v ? [v] : []);
const competicoes = {};
for (const [id, comp] of Object.entries(mundo.competicoes)) {
  const liga = catalogo.ligas.find((l) => l.id === id);
  if (!liga) { erros.push(`${id}: liga fora do catálogo do Primeiro Contrato`); continue; }
  const doCatalogo = new Set(catalogo.clubes.filter((c) => c.ligaId === id).map((c) => c.id));
  const partidas = (mundo.partidas[id] || []).map(([fase, rodada, data, casa, fora]) => [fase, rodada, data, S(casa), S(fora)]);
  const nasPartidas = new Set(partidas.flatMap((p) => [p[3], p[4]]));
  for (const x of nasPartidas) if (!doCatalogo.has(x)) erros.push(`${id}: clube ${x} da agenda fora do catálogo`);
  for (const x of doCatalogo) if (!nasPartidas.has(x)) erros.push(`${id}: clube ${x} do catálogo sem jogo na agenda`);
  if (!partidas.length) erros.push(`${id}: sem agenda`);
  const grupos = mundo.grupos[id] ? Object.fromEntries(Object.entries(mundo.grupos[id]).map(([g, ids]) => [g, ids.map(S)])) : null;
  const r = comp.regras || {};
  competicoes[id] = {
    id, nome: liga.nome, pais: liga.pais, regiao: comp.regiao, divisao: comp.divisao, clubes: comp.clubes,
    formato: comp.formato ?? null, temporada: comp.temporada, pontos: comp.pontos, regras: comp.regras,
    mediaGolsPorTime: comp.mediaGolsPorTime,
    fontes: {
      regulamento: [...lista(comp.fonteRegulamento), ...lista(r.sourceUrls)],
      calendario: [...lista(comp.calendario?.fonte), ...lista(comp.calendario?.sourceUrls)],
    },
    grupos, partidas,
  };
  if (!competicoes[id].fontes.regulamento.length) erros.push(`${id}: sem fonte de regulamento`);
}
// Brasil (decisão do PM, 29/11/2026): Séries A, B, C e D com 20 clubes em
// pontos corridos (turno e returno, 38 rodadas); os 4 primeiros sobem e os 4
// últimos descem (os 4 últimos da Série D saem da pirâmide e dão lugar a 4
// clubes do catálogo da Série D). Desempate pelo Regulamento Específico
// (REC) da Série A citado pela imprensa: vitórias, saldo, gols pró, confronto
// direto só entre 2 clubes, cartões e sorteio. O jogo não registra cartões:
// depois do confronto direto, sorteio determinístico. Agenda gerada (o
// pacote não traz tabela de jogos do Brasil).
const FONTES_BR = {
  regulamento: [
    "https://www.cbf.com.br/a-cbf/noticias/aplicacao-regra-diretrizes-fifa/a/livro-de-regras-2025-2026",
    "https://trivela.com.br/brasil/campeonato-brasileiro/brasileirao-criterios-desempate/",
    "https://www.netvasco.com.br/n/391834/cbf-tira-a-tabela-de-classificacao-do-brasileiro-do-ar-e-retorna-com-o-vasco-no-z4",
  ],
  calendario: [],
};
const SERIES_BR = ["brasileirao", "serie_b", "serie_c", "serie_d"];
SERIES_BR.forEach((id, i) => {
  const liga = catalogo.ligas.find((l) => l.id === id);
  if (!liga) { erros.push(`${id}: liga fora do catálogo`); return; }
  const n = catalogo.clubes.filter((c) => c.ligaId === id).length;
  if (n < 20) erros.push(`${id}: ${n} clubes no catálogo (precisa de 20)`);
  competicoes[id] = {
    id, nome: liga.nome, pais: liga.pais, regiao: "brasil", divisao: i + 1, clubes: 20,
    formato: "double_round_robin", temporada: { chave: "2027", anoInicial: 2027, anoFinal: 2027, anoCivil: true },
    pontos: { win: 3, draw: 1, loss: 0 },
    regras: { table: "brasil", multiClubTable: "brasilMulti", up: i === 0 ? [] : [1, 2, 3, 4], down: [17, 18, 19, 20], decisao: "PM 29/11/2026" },
    mediaGolsPorTime: 1.25, fontes: FONTES_BR, grupos: null, partidas: [],
  };
});
const perfisDesempate = {
  ...mundo.perfisDesempate,
  brasil: ["wins", "goalDifference", "goalsFor", "headToHeadPoints", "drawLots"],
  brasilMulti: ["wins", "goalDifference", "goalsFor", "drawLots"],
};
if (erros.length) {
  console.error("Competições inválidas:\n" + erros.join("\n"));
  process.exit(1);
}
const dados = {
  versao, geradoEm: "2026-11-26",
  fonte: "Touchline (BRDATA: server/frozen-catalog/mundo/mundo.json), regulamentos e agendas das temporadas 2026 e 2026-27",
  perfisDesempate,
  competicoes,
};
const destino = path.join(raiz, "public/competicoes");
fs.mkdirSync(destino, { recursive: true });
const arquivo = path.join(destino, `${versao}.json`);
const txt = JSON.stringify(dados);
if (fs.existsSync(arquivo) && fs.readFileSync(arquivo, "utf8") !== txt) {
  console.error(`A versão ${versao} já foi publicada com outro conteúdo. Versões são imutáveis: use uma versão nova.`);
  process.exit(1);
}
fs.writeFileSync(arquivo, txt);
fs.writeFileSync(path.join(destino, "ativo.json"), JSON.stringify({ versao, arquivo: `${versao}.json` }));
console.log(JSON.stringify({ versao, competicoes: Object.keys(competicoes).length, bytes: txt.length }));
