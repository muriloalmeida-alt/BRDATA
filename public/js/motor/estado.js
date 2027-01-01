/* ===================================================================
   MOTOR — ESTADO E SAVE (plano "sem página escondida", etapa B, 08/11)
   -------------------------------------------------------------------
   O save da carreira mora aqui: o objeto da carreira atual, a versão
   do save (schemaVersion) com as migrações numeradas, a carga e a
   gravação na API.

   - O carreira.js continua usando o nome de sempre, `CAREER`, que é só
     um atalho para carreiraAtual()/definirCarreira() (decisão de 08/11:
     o objeto mora no módulo já nesta etapa).
   - Versão do save (decisão de 08/11, CLAUDE.md §10): o save ganha
     `schemaVersion`. Save sem o campo é a versão 0. Cada migração
     numerada roda uma vez, em ordem, e só sobe a versão.
     A normalização de carga de sempre (migrateCareerDefaults, no
     carreira.js) continua rodando a cada carga, antes destas migrações,
     porque mistura migração antiga com ajustes de carga (objetivos do
     dia, calendário, conquistas). Mudanças novas de estrutura entram
     aqui como migração numerada.
   - Gravação (decisão de 08/11): o módulo grava e devolve o motivo da
     falha ("sessao", "grande", "falha"); os avisos na tela continuam
     no carreira.js.
   Não lê DOM. A rede chega por parâmetro (`pedir`, como o fetchJSON do
   jogo: devolve o JSON ou lança um erro com `status`).
=================================================================== */

import { forcaComNivel } from "./partida.js";
import { garantirCamisas } from "./camisas.js";

// ---------- A carreira atual ----------
let carreira = null;
export function carreiraAtual() { return carreira; }
export function definirCarreira(c) { carreira = c == null ? null : c; return carreira; }

// MUNDO-001 (M6b-1): as divisões jogáveis do país do save, da mais alta
// para a mais baixa. Save do mundo: `divisoes` gravado na criação (ex.:
// ["premier_league", "efl_championship"]). Sem o campo (todo save de hoje):
// as 3 do Brasil, como sempre.
export const DIVISOES_BRASIL = Object.freeze(["brasileirao", "serie_b", "serie_c"]);
export function divisoesDoPais(c = carreira) {
  return c && Array.isArray(c.divisoes) && c.divisoes.length ? c.divisoes : DIVISOES_BRASIL;
}
// MUNDO-001 (M6b-2): rodadas da fase de liga do técnico na temporada. Save do
// mundo: `rodadasLiga` gravado com o calendário (ex.: 46 na Championship).
// Sem o campo (todo save de hoje): as 38 do Brasileirão.
export function rodadasDaTemporada(c = carreira) {
  return c && c.rodadasLiga > 0 ? c.rodadasLiga : 38;
}

// ---------- Versão do save e migrações numeradas ----------
// Versão atual do save que este jogo escreve.
export const SCHEMA_VERSION = 3;
// MIGRACOES[n] leva o save da versão n-1 para a n (altera no lugar).
export const MIGRACOES = {
  // 1 (08/11): marco inicial. A estrutura da versão 1 é a de hoje, que a
  // normalização de carga (migrateCareerDefaults) já garante; esta
  // migração só registra a versão.
  1: () => {},
  // 2 (17/11, GOLS-REAIS): nível de gols de cada campeonato com dados reais
  // (CAREER.nivelGols), para a força de jogo. Vale da próxima partida em
  // diante; nada já jogado muda.
  2: (save) => { completarNivelGols(save); },
  // 3 (03/12, CAMPO-001): camisa fixa de cada atleta no vínculo com o clube
  // (o seu elenco, a base e os elencos da CPU), atribuída de forma
  // determinística pelo ID (motor/camisas.js).
  3: (save) => { garantirCamisas(save); },
};
export function versaoDoSave(save) {
  const v = Number(save && save.schemaVersion);
  return Number.isInteger(v) && v >= 0 ? v : 0;
}
// Aplica, em ordem, as migrações que faltam. Save de uma versão mais nova
// que este jogo (gravado por uma versão futura) não é tocado.
// Devolve as versões aplicadas (vazio = nada a fazer).
export function migrarSave(save) {
  if (!save || typeof save !== "object") return [];
  let v = versaoDoSave(save);
  const aplicadas = [];
  while (v < SCHEMA_VERSION) {
    v++;
    MIGRACOES[v](save);
    aplicadas.push(v);
  }
  if (aplicadas.length) save.schemaVersion = v;
  return aplicadas;
}

// ---------- Nível de gols (GOLS-REAIS, 17/11) ----------
// `k` de cada campeonato com dados reais (partida.nivelDeGols da tabela
// real), gravado no save em CAREER.nivelGols na criação e fixo depois.
// niveisDaCarga: o k calculado nas tabelas carregadas nesta abertura (nunca
// gravado). Sem tabela (sem rede e sem catálogo), o valor fixo do catálogo
// congelado de 2026.
export const NIVEL_GOLS_CATALOGO = { brasileirao: 1.115, serie_b: 1.036, serie_c: 1.034 };
const niveisDaCarga = {};
export function niveisDeGolsDaCarga() { return niveisDaCarga; }
// Completa CAREER.nivelGols com os campeonatos em modo real nesta abertura
// que ainda não têm nível (idempotente: o que já está gravado não muda).
// `modos`: { competição: true/false } (padrão: os modos desta abertura).
export function completarNivelGols(save, modos) {
  if (!save || typeof save !== "object") return save;
  const m = modos || pagina.modoRealPorCompeticao || {};
  const atual = save.nivelGols && typeof save.nivelGols === "object" ? save.nivelGols : {};
  Object.keys(m).forEach((c) => {
    if (m[c] !== true || atual[c] > 0) return;
    const k = niveisDaCarga[c] > 0 ? niveisDaCarga[c] : NIVEL_GOLS_CATALOGO[c];
    if (k > 0) atual[c] = k;
  });
  // Sem campeonato real (Modo Exemplo), o save não ganha o campo.
  if (Object.keys(atual).length || save.nivelGols) save.nivelGols = atual;
  return save;
}
// Força de jogo de um clube (só para os gols): a gravada, suavizada e no
// nível do campeonato dele; sem nível, a de sempre.
export function forcaDeJogo(team) {
  if (!team) return { atk: undefined, def: undefined };
  const comp = team.competitionId || mundo.competicaoAtual;
  const k = carreira && carreira.nivelGols ? carreira.nivelGols[comp] : null;
  return forcaComNivel(team, k);
}

// ---------- Carga e gravação ----------
// Lê o save da conta. Sem save, ou se a leitura falhar, devolve null (como
// o jogo sempre fez: cai na escolha de competição).
export async function carregarSave(pedir) {
  try {
    const r = await pedir("/api/career");
    return (r && r.career) || null;
  } catch (_) {
    return null;
  }
}
// Grava o save (marca updatedAt antes, como sempre). Devolve { ok: true } ou
// { ok: false, motivo, status, mensagem }:
//   "sessao" (401) — só resolve entrando de novo;
//   "grande" (413) — o servidor não conseguiu reduzir o save;
//   "falha"        — rede ou outro erro (tentar de novo pode resolver).
export async function gravarSave(save, pedir, agora = Date.now) {
  if (!save) return { ok: false, motivo: "sem-carreira" };
  // CAMPO-001: quem entrou no elenco desde a última gravação ganha camisa
  // (idempotente; quem já tem número não muda).
  garantirCamisas(save);
  save.updatedAt = agora();
  try {
    await pedir("/api/career", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(save) });
    return { ok: true };
  } catch (err) {
    const status = err && err.status;
    return {
      ok: false,
      motivo: status === 401 ? "sessao" : status === 413 ? "grande" : "falha",
      status: status || null,
      mensagem: (err && err.message) || null,
    };
  }
}

// ---------- O mundo da carreira (etapa C1, 09/11) ----------
// Fora do save, mas parte do jogo: os times da liga atual, todos os times
// das divisões e a competição atual. O carreira.js usa os nomes de sempre
// (LEAGUE_TEAMS, ALL_TEAMS_FLAT, CURRENT_COMPETITION_ID) como atalho.
const mundo = { ligaAtual: [], todosTimes: [], competicaoAtual: "brasileirao" };
export function ligaAtual() { return mundo.ligaAtual; }
export function definirLigaAtual(lista) { mundo.ligaAtual = lista; return lista; }
export function todosTimes() { return mundo.todosTimes; }
export function definirTodosTimes(lista) { mundo.todosTimes = lista; return lista; }
export function competicaoAtual() { return mundo.competicaoAtual; }
// Etapa D1 (09/11): a partida ao vivo em andamento (LIVE_MATCH), nunca
// gravada no save. null fora de partida.
let partida = null;
export function partidaAtual() { return partida; }
export function definirPartida(p) { partida = p == null ? null : p; return partida; }
// Etapa D2 (09/11): a coletiva de imprensa aguardando resposta
// ({ entry, roundPlayed }) e se ela faz parte do fluxo pós-jogo. Nunca gravadas.
let coletiva = null, coletivaNoPosJogo = false;
export function coletivaPendente() { return coletiva; }
export function definirColetivaPendente(c) { coletiva = c == null ? null : c; return coletiva; }
export function coletivaEncadeada() { return coletivaNoPosJogo; }
export function definirColetivaEncadeada(v) { coletivaNoPosJogo = !!v; return coletivaNoPosJogo; }
// Etapa G1b (10/11): o resumo da rodada jogada, entre o detalhe do jogo e os
// resultados da rodada (PENDING_ROUND_SUMMARY). Nunca gravado.
let resumo = null;
export function resumoDaRodada() { return resumo; }
export function definirResumoDaRodada(r) { resumo = r == null ? null : r; return resumo; }
// Etapa G1c1 (10/11): o que a página guardava em variáveis e o jogo usa — a conta
// logada (ME, de /api/auth/me), a fonte de dados (LIVE_MODE, real ou exemplo, e
// por competição), a temporada real dos dados (LIVE_SEASON) e a herança do
// técnico que trocou de clube (TECHNICIAN_CARRY). Nunca gravados no save.
const pagina = { conta: null, modoReal: false, modoRealPorCompeticao: {}, temporadaReal: new Date().getFullYear(), herancaDoTecnico: null };
export function conta() { return pagina.conta; }
export function definirConta(v) { pagina.conta = v; return v; }
export function modoReal() { return pagina.modoReal; }
export function definirModoReal(v) { pagina.modoReal = v; return v; }
export function modoRealPorCompeticao() { return pagina.modoRealPorCompeticao; }
export function definirModoRealPorCompeticao(v) { pagina.modoRealPorCompeticao = v; return v; }
export function temporadaReal() { return pagina.temporadaReal; }
export function definirTemporadaReal(v) { pagina.temporadaReal = v; return v; }
export function herancaDoTecnico() { return pagina.herancaDoTecnico; }
export function definirHerancaDoTecnico(v) { pagina.herancaDoTecnico = v; return v; }
export function definirCompeticaoAtual(id) { mundo.competicaoAtual = id; return id; }

// Time pelo id: primeiro a liga atual (com a competição atual), depois os
// outros; sem achar, um time genérico (como sempre foi).
// PARIDADE-CPU · E2: busca por id nas listas de times por índice (a rodada
// das 3 divisões com os jogadores chama timePorId milhares de vezes). As
// listas só são trocadas inteiras (definirLigaAtual/definirTodosTimes); mesmo
// assim, o índice é conferido a cada acerto e refeito se o tamanho mudou.
const indices = new WeakMap();
function acharPorId(lista, k) {
  let idx = indices.get(lista);
  if (!idx || idx.n !== lista.length) {
    idx = { n: lista.length, pos: new Map() };
    lista.forEach((t, j) => { if (t && !idx.pos.has(String(t.id))) idx.pos.set(String(t.id), j); });
    indices.set(lista, idx);
  }
  const i = idx.pos.get(k);
  if (i == null) return undefined;
  if (lista[i] && String(lista[i].id) === k) return lista[i];
  indices.delete(lista);
  return lista.find((t) => t && String(t.id) === k);
}
export function timePorId(id) {
  const own = acharPorId(mundo.ligaAtual, String(id));
  if (own) return { ...own, competitionId: mundo.competicaoAtual };
  const other = acharPorId(mundo.todosTimes, String(id));
  if (other) return other;
  // SERIED-001: clubes da Série D (jogam a Copa do Brasil, fora das ligas).
  const d = carreira && (carreira.serieDPool || []).find((t) => String(t.id) === String(id));
  if (d) return d;
  // MUNDO-001 (M8): clube de outro país trazido ao save pelo mercado.
  const ex = carreira && carreira.exterior && carreira.exterior.clubes && carreira.exterior.clubes[String(id)];
  if (ex) return ex;
  return { id, name: `Time #${id}`, short: String(id).slice(0, 3).toUpperCase(), c1: "#8892A0", c2: "#333" };
}
export function mediaOverall(lista) {
  if (!lista.length) return 0;
  return lista.reduce((s, p) => s + p.overall, 0) / lista.length;
}
// Força média do elenco de um clube (o seu: só o principal).
export function forcaMediaDoElenco(clubId) {
  if (String(clubId) === String(carreira.clubId)) return mediaOverall(carreira.squad.filter((p) => p.origin === "principal"));
  const sq = carreira.leagueSquads[String(clubId)] || (carreira.elencosSerieD || {})[String(clubId)];
  if (sq && sq.length) return mediaOverall(sq);
  // SERIED-001: clube da Série D sem elenco no save — a força vem do elenco
  // gerado para ele (o mesmo que ganharia ao subir), sem gravar.
  const d = (carreira.serieDPool || []).find((t) => String(t.id) === String(clubId));
  return d && ganchosMundo.elencoGerado ? mediaOverall(ganchosMundo.elencoGerado(d)) : 0;
}
// Ganchos preenchidos por módulos carregados depois (motor/virada.js).
// semanaDoMundo (MUNDO-001, M6b-3): anda o mundo leve (os outros países) até a
// semana do calendário da carreira; só no save do mundo (motor/carreiramundo.js).
// viradaDoPais / novaTemporada (M6b-4): a virada do país e o calendário da
// temporada nova no save do mundo.
// abrirSave (M6b-4): reabre um save do mundo (índice e divisões do save).
export const ganchosMundo = { elencoGerado: null, convocacaoCpu: null, moralCpu: null, semanaDoMundo: null, viradaDoPais: null, novaTemporada: null, abrirSave: null, resultadoDoMundo: null, anexarMundo: null, abrirIndice: null, moeda: null, podarExterior: null, propostaDeFora: null, trocarDePais: null, fimDaTemporada: null, continental: null, novoSave: null, vistaCopas: null, vistaLigas: null, mercadoMundo: null, economiaDaTemporada: null, economiaNova: null, saf: null, parceiros: null };

// PARIDADE-CPU · E1a (18/11): a CPU convoca 11 titulares e 11 reservas pela
// mesma escalação automática do seu time (virada.convocacaoDaCpu), recupera
// condição e volta de lesão e suspensão como o seu elenco. `convocacao:
// false` só nos testes de equivalência com as cópias congeladas.
// E1a, PR2 (19/11): `forca` — a força de jogo dos dois lados sai da mesma
// regra (fechamento.forcaDoLado: XI em campo, formação, tática, condição e
// completude sobre a força do clube); o 3º amarelo da CPU também só suspende
// depois do jogo, como o seu.
// E1b (20/11): `tecnico` — o técnico da CPU (perfil, postura no pré-jogo e
// mudança no intervalo, fechamento.posturaDaCpu).
// CAMPO-001 (etapa 2): vagas e formação da CPU e camisas na partida ao vivo
// (só apresentação). Desligado apenas nos testes que comparam com cópias
// congeladas do motor de antes.
export const CAMPO = { ativo: true, msPorBloco: { 1: 4000, 2: 2000 } };
// LACUNAS-001 (17/12/2026): as regras novas, cada uma com chave (só os testes
// de equivalência com a cópia congelada desligam).
// AJUSTES-007 (d): resumo curto e real em cada notícia nova (os testes de
// equivalência desligam: a cópia congelada não tem o campo).
export const NOTICIA = { resumo: true };
// ECON-005 (01/01/2027, recalibração da ECON-004): bilheteria presa à base do
// clube e elencos da CPU no tamanho da divisão na virada. Chaves para os
// testes de equivalência com cópias congeladas.
export const RECALIBRAGEM = { bilheteria: true, elencosCpu: true };
export const LACUNAS = { foraDePosicao: true, rescisao: true, confronto: true, janela: true, economiaV7: true }; // economiaV7: ECON-002 (carreira nova na v7 e migração v6→v7)
export const PARIDADE_CPU = { convocacao: true, forca: true, tecnico: true, divisoes: true, financas: true, mercado: true, contratos: true, evolucao: true, troca: true };
