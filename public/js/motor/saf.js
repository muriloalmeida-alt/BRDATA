/* ===================================================================
   MOTOR — SAF (SAF-001, 05/12/2026)
   -------------------------------------------------------------------
   Pedido do Murilo: "Clubes sem dinheiro podem ser comprados e virar
   SAF; com isso o clube passa a ter um novo dono e aporte financeiro
   para crescer de maneira saudável." Decisões (04/12): vale para o seu
   clube e para os da CPU; no seu clube a diretoria decide sozinha; o
   aporte vem em parcelas durante 10 anos. Gatilho (05/12, depois da
   medição: com "caixa negativo" ninguém virava SAF): "se o time tem menos
   de 3 MM em caixa ele deve estar disponível para aquisição" — fechar a
   temporada com caixa abaixo de R$ 3 mi. Regras em docs/HANDOFF_CLAUDE.md.

   Etapa do loop (CLAUDE.md §11): Board / Objectives, na virada da
   temporada (virada.js, advanceSeason), antes do caixa da CPU voltar ao
   normal do porte (viradaDoCaixaCpu).

   - Compra (R1–R3): na virada, o clube com caixa abaixo de
     SAF_CFG.limiteCaixa que nunca foi SAF ganha um dono; o dono quita o
     negativo, se houver (o caixa volta a 0), e paga a 1ª parcela.
   - Parcelas (R4–R5): uma por virada, 15% da receita anual da compra; da
     2ª em diante só entra se o clube fechou a temporada saudável (caixa
     sem negativo e folha dentro do teto). Senão, fica retida (não volta).
   - Meta (R6): no seu clube, o novo dono sobe a meta da temporada
     seguinte um degrau.
   Uma SAF por clube na carreira. Save: CAREER.saf[id] (opcional; sem ele,
   nenhum clube é SAF — saves antigos seguem como antes).

   SAF-002 (06/12/2026): "não deve ser uma regra e sim uma opção. Perto de
   acontecer devem surgir notícias e comentários. Perguntas ao técnico
   também podem influenciar." A venda vira uma história em três atos, que
   pode não acontecer (regras R10–R16 em docs/HANDOFF_CLAUDE.md):
   - Radar/rumor (8 rodadas antes do fim): clube abaixo do limite pode
     atrair um investidor (70%); com interesse, notícia (e notificação no
     seu clube). Uma vez por clube por temporada.
   - Coletiva (seu clube): a pergunta "22" (aovivo.js) no jogo seguinte;
     a resposta muda a chance, o aporte e a meta (RESPOSTAS_SAF).
   - Andamento (2 rodadas antes do fim): a negociação avança ou esfria
     (sorteio pela seed); caixa de volta acima do limite: o dono desiste.
   - Desfecho na virada: só vende o que avançou e segue abaixo do limite.
   Parcela do seu clube com teto (SAF_CFG.tetoParcelaMeu).
   Save: CAREER.safRadar[id] (opcional; zera na virada).
=================================================================== */
import { carreiraAtual, ganchosMundo, timePorId, rodadasDaTemporada } from "./estado.js";
import { caixaDaCpu, estadoFinanceiroDaCpu, leagueSquadFor, moverCaixaCpu, pushLedger, avisar } from "./semana.js";
import { pushNotification } from "./registro.js";
import { wageBill } from "./financas.js";
import { ALVO_FOLHA } from "./economia.js";
import { clubBudget } from "./mercado.js";
import { fmtBRL } from "./texto.js";
import { rngDaChave } from "./desempate.js";

// limiteCaixa: na moeda do save (R$ no Brasil).
// SAF-002: radar `rodadasAntesRadar` rodadas antes do fim, andamento
// `rodadasAntesAndamento` antes do fim; chances; teto da parcela do seu clube.
export const SAF_CFG = {
  parcelas: 10, fracaoReceita: 0.15, limiteCaixa: 3_000_000,
  rodadasAntesRadar: 8, rodadasAntesAndamento: 2,
  chanceInteresse: 0.7, chanceBase: 0.6, bonusNegativo: 0.1,
  tetoParcelaMeu: 30_000_000,
};

// R12: a resposta do técnico na coletiva (pergunta "22", aovivo.js).
export const RESPOSTAS_SAF = {
  A: { chance: 0.2, fracao: 0.18, degraus: 2 },
  B: { chance: 0, fracao: 0.15, degraus: 1 },
  C: { chance: -0.3, fracao: 0.12, degraus: 1 },
};

// Investidores fictícios (sem marcas ou pessoas reais).
export const SAF_DONOS = [
  "Grupo Atlântida Capital", "Horizonte Sports Holding", "Fundo Aurora Esportes", "Serra Azul Investimentos",
  "Vale Verde Participações", "Meridiano Capital", "Ponte Alta Partners", "Brisa Sul Holding",
  "Cordilheira Investimentos", "Farol Norte Capital", "Pedra Branca Participações", "Rio Claro Partners",
];

// Escolha determinística do dono pelo clube e pelo ano (mesma carreira, mesmo dono).
export function donoPara(clubId, ano) {
  const k = `${clubId}:${ano}`;
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); }
  return SAF_DONOS[(h >>> 0) % SAF_DONOS.length];
}

export const parcelaDa = (receitaAnual, cfg = SAF_CFG, fracao = cfg.fracaoReceita, teto = Infinity) => Math.min(teto, Math.max(0, Math.round((receitaAnual || 0) * fracao / 1000) * 1000));
export const safAtiva = (s, cfg = SAF_CFG) => !!s && (s.pagas || 0) + (s.retidas || 0) < (s.total || cfg.parcelas);
export const saudavel = (c) => c.caixa >= 0 && (c.teto == null || c.folha <= c.teto);

// Núcleo puro da virada. `clubes`: [{ id, caixa, receitaAnual, folha, teto }]
// (o estado no fim da temporada); `saf`: o CAREER.saf atual.
// Devolve as compras e as parcelas, sem mexer em nada.
// SAF-002: `radar` é o CAREER.safRadar — só compra quem teve interesse, cuja
// negociação avançou (`avancou`) e segue abaixo do limite; `meu` recebe o teto.
// Devolve também as negociações que terminam sem acordo (`semAcordo`).
export function planoDaVirada(clubes, saf = {}, ano, cfg = SAF_CFG, radar = {}, meu = null) {
  const compras = [], parcelas = [], semAcordo = [];
  for (const c of clubes) {
    const id = String(c.id);
    const s = saf[id];
    if (s) {
      if (!safAtiva(s, cfg)) continue;
      const paga = saudavel(c);
      parcelas.push({ id, valor: s.parcela, paga, numero: (s.pagas || 0) + (s.retidas || 0) + 1, motivo: paga ? null : c.caixa < 0 ? "caixa" : "folha" });
      continue;
    }
    const r = radar[id];
    if (!r || !r.interesse || r.encerrado) continue;
    if (r.avancou && c.caixa < cfg.limiteCaixa) {
      const fracao = r.fracao ?? cfg.fracaoReceita;
      compras.push({ id, dono: r.dono || donoPara(id, ano), divida: Math.max(0, -c.caixa), parcela: parcelaDa(c.receitaAnual, cfg, fracao, id === meu ? cfg.tetoParcelaMeu : Infinity), degraus: r.degraus ?? 1 });
    } else semAcordo.push({ id, dono: r.dono });
  }
  return { compras, parcelas, semAcordo };
}

// O sorteio da negociação (determinístico): avança se o número da chave do
// clube/temporada ficar abaixo da chance.
export const sorteioDa = (chave) => rngDaChave(chave)();

// Receita anual do clube (economia v2+); sem ela, a folha no alvo da liga.
function receitaAnualDe(CAREER, id, folha) {
  const meu = String(id) === String(CAREER.clubId);
  const eco = CAREER.economia;
  const r = meu ? eco && eco.clube && eco.clube.receitaAnual : eco && eco.receitas && eco.receitas[String(id)] && eco.receitas[String(id)][0];
  return r || Math.round((folha * 12) / ALVO_FOLHA.padrao);
}

// O estado financeiro de fim de temporada: o seu clube e os da CPU com
// elenco no save (caixa guardado ou o normal do porte) e as SAFs.
export function clubesNaVirada(CAREER = carreiraAtual()) {
  const meu = String(CAREER.clubId);
  const folhaMinha = wageBill(CAREER.squad || []);
  const lista = [{ id: meu, caixa: CAREER.finances.cash, folha: folhaMinha, teto: CAREER.finances.wageCap || null, receitaAnual: receitaAnualDe(CAREER, meu, folhaMinha) }];
  const ids = new Set([...Object.keys(CAREER.leagueSquads || {}), ...Object.keys(CAREER.caixaCpu || {}), ...Object.keys(CAREER.saf || {})]);
  ids.delete(meu);
  for (const id of ids) {
    const caixa = caixaDaCpu(id);
    if (caixa == null || !leagueSquadFor(id).length) continue;
    // Sem economia no save (carreiras antigas): folha e teto pelo elenco.
    const e = CAREER.economia && CAREER.economia.escalas ? estadoFinanceiroDaCpu(id, CAREER)
      : { folha: wageBill(leagueSquadFor(id)), teto: clubBudget({ squad: leagueSquadFor(id) }).wageCap };
    lista.push({ id, caixa, folha: e.folha, teto: e.teto || null, receitaAnual: receitaAnualDe(CAREER, id, e.folha) });
  }
  return lista;
}

const nomeDo = (id) => { const t = timePorId(id); return (t && t.name) || "Clube"; };

// Aplica a virada (chamada por virada.js, advanceSeason, via gancho).
// `ano`: a temporada que começa. Devolve o plano aplicado (para o resumo).
export function viradaDaSaf(CAREER = carreiraAtual(), ano = (CAREER.seasonYear || 0) + 1) {
  const meu = String(CAREER.clubId), rodada = CAREER.currentRound;
  const radar = CAREER.safRadar || {};
  // Negociação ainda sem andamento (rumor tardio): decide agora.
  for (const [id, r] of Object.entries(radar)) if (r.interesse && !r.encerrado && r.avancou == null) r.avancou = sorteioDa(`saf:${CAREER.seasonYear}:${id}:andamento`) < r.chance;
  const plano = planoDaVirada(clubesNaVirada(CAREER), CAREER.saf || {}, ano, SAF_CFG, radar, meu);
  delete CAREER.safRadar;
  const daDivisao = (id) => !!(CAREER.standings && Object.prototype.hasOwnProperty.call(CAREER.standings, id));
  for (const n of plano.semAcordo) {
    if (n.id === meu) {
      noticiaSaf(CAREER, `Sem acordo: a venda do ${CAREER.clubName || nomeDo(n.id)} à ${n.dono} não sai.`, true);
      pushNotification("saf", `A negociação com ${n.dono} terminou sem acordo: o clube segue como está.`);
    } else if (daDivisao(n.id)) noticiaSaf(CAREER, `Sem acordo: a venda do ${nomeDo(n.id)} à ${n.dono} não sai.`, false);
  }
  if (!plano.compras.length && !plano.parcelas.length) return plano;
  CAREER.saf = CAREER.saf || {};
  for (const p of plano.parcelas) {
    const s = CAREER.saf[p.id];
    const total = s.total || SAF_CFG.parcelas;
    if (p.paga) {
      s.pagas = (s.pagas || 0) + 1;
      s.recebido = (s.recebido || 0) + p.valor;
      if (p.id === meu) {
        CAREER.finances.cash += p.valor;
        pushLedger("saf", `SAF — aporte ${p.numero}/${total} (${s.dono})`, p.valor, rodada);
      } else moverCaixaCpu(p.id, p.valor);
    } else {
      s.retidas = (s.retidas || 0) + 1;
      if (p.id === meu) {
        const porque = p.motivo === "caixa" ? "o caixa fechou a temporada no negativo" : "a folha passou do teto";
        pushNotification("saf", `${s.dono} reteve a parcela ${p.numero}/${total} do aporte (${fmtBRL(p.valor)}): ${porque}.`);
      }
    }
  }
  for (const c of plano.compras) {
    CAREER.saf[c.id] = { dono: c.dono, desde: ano, divida: c.divida, parcela: c.parcela, total: SAF_CFG.parcelas, pagas: 1, retidas: 0, recebido: c.parcela };
    if (c.id === meu) {
      CAREER.finances.cash += c.divida + c.parcela;
      if (c.divida > 0) pushLedger("saf", `SAF — ${c.dono} quita o caixa negativo`, c.divida, rodada);
      pushLedger("saf", `SAF — aporte 1/${SAF_CFG.parcelas} (${c.dono})`, c.parcela, rodada);
      CAREER.saf[c.id].metaPendente = c.degraus || 1;
      const quitou = c.divida > 0 ? `, quitou ${fmtBRL(c.divida)} de caixa negativo` : "";
      const texto = `${CAREER.clubName || nomeDo(c.id)} virou SAF: com o caixa abaixo de ${fmtBRL(SAF_CFG.limiteCaixa)}, ${c.dono} comprou o clube${quitou} e vai aportar ${fmtBRL(c.parcela)} por temporada durante ${SAF_CFG.parcelas} anos, se o clube fechar cada temporada no azul e com a folha dentro do teto.`;
      pushNotification("saf", texto);
      noticiaSaf(CAREER, `${CAREER.clubName || nomeDo(c.id)} vira SAF: ${c.dono} assume o clube`, true);
      avisar({ title: "Seu clube virou SAF", detail: texto }, { type: "info" });
    } else {
      moverCaixaCpu(c.id, c.divida + c.parcela);
      if (daDivisao(c.id)) {
        pushNotification("saf", `${nomeDo(c.id)} virou SAF: ${c.dono} comprou o clube e vai aportar ${fmtBRL(c.parcela)} por temporada.`);
        noticiaSaf(CAREER, `${nomeDo(c.id)} vira SAF: ${c.dono} assume o clube`, false);
      }
    }
  }
  return plano;
}

// R6: o novo dono sobe a meta da temporada seguinte à compra um degrau.
export const META_DEGRAUS = [
  { target: 16, label: "Não cair (terminar fora do Z4)" },
  { target: 10, label: "Terminar na primeira metade da tabela" },
  { target: 6, label: "Terminar entre os 6 primeiros" },
  { target: 4, label: "Terminar entre os 4 primeiros" },
  { target: 1, label: "Ser campeão" },
];
export function metaDoDono(goal, degraus = 1) {
  if (!goal || goal.type !== "posicao_tabela") return goal;
  let g = { ...goal, dono: true };
  for (let i = 0; i < degraus; i++) {
    const prox = META_DEGRAUS.find((d) => d.target < g.target);
    if (prox) g = { ...g, target: prox.target, label: prox.label };
  }
  return g;
}
export function aplicarMetaDoDono(CAREER = carreiraAtual()) {
  const s = CAREER.saf && CAREER.saf[String(CAREER.clubId)];
  if (!s || !s.metaPendente) return CAREER.boardGoal;
  const degraus = s.metaPendente === true ? 1 : s.metaPendente; // SAF-001 guardava true
  delete s.metaPendente;
  CAREER.boardGoal = metaDoDono(CAREER.boardGoal, degraus);
  return CAREER.boardGoal;
}

// ---------- SAF-002: rumor, coletiva e andamento, rodada a rodada ----------
function noticiaSaf(CAREER, texto, mine) {
  CAREER.newsFeed = [{ type: "saf", mine: !!mine, texto, round: CAREER.currentRound, seasonYear: CAREER.seasonYear }, ...(CAREER.newsFeed || [])];
  if (CAREER.newsFeed.length > 60) CAREER.newsFeed.length = 60; // registro.NEWS_FEED_MAX
}

// Chamada no fim de cada rodada do campeonato (fechamento.finishRoundTail),
// com a rodada que acabou de ser jogada. Devolve o que aconteceu (testes).
export function rodadaDaSaf(CAREER = carreiraAtual(), round = CAREER.currentRound, cfg = SAF_CFG) {
  const total = rodadasDaTemporada(CAREER);
  const feito = { rumores: [], andamentos: [], desistencias: [] };
  if (!total || round < total - cfg.rodadasAntesRadar) return feito;
  const meu = String(CAREER.clubId);
  const daDivisao = (id) => !!(CAREER.standings && Object.prototype.hasOwnProperty.call(CAREER.standings, id));
  const nome = (id) => (id === meu ? CAREER.clubName || nomeDo(id) : nomeDo(id));
  const ano = CAREER.seasonYear;
  const radar = CAREER.safRadar || {};
  for (const c of clubesNaVirada(CAREER)) {
    const id = String(c.id);
    if (CAREER.saf && CAREER.saf[id]) continue; // uma SAF por clube na carreira
    const r = radar[id];
    if (!r) {
      if (c.caixa >= cfg.limiteCaixa) continue;
      // R10: uma chance por temporada de aparecer um investidor.
      const interesse = sorteioDa(`saf:${ano}:${id}:interesse`) < cfg.chanceInteresse;
      if (!interesse) { radar[id] = { interesse: false, rodada: round }; continue; }
      const dono = donoPara(id, ano + 1);
      radar[id] = { interesse: true, dono, rodada: round, chance: cfg.chanceBase + (c.caixa < 0 ? cfg.bonusNegativo : 0), fracao: cfg.fracaoReceita, degraus: 1, coletiva: id === meu ? "pendente" : null };
      feito.rumores.push(id);
      // R11: o rumor.
      if (id === meu) {
        noticiaSaf(CAREER, `${dono} avalia comprar o ${nome(id)}`, true);
        pushNotification("saf", `Bastidores: ${dono} avalia comprar o ${nome(id)}, que está com menos de ${fmtBRL(cfg.limiteCaixa)} em caixa. A diretoria ouve a proposta.`);
      } else if (daDivisao(id)) noticiaSaf(CAREER, `${dono} avalia comprar o ${nome(id)}`, false);
      continue;
    }
    if (!r.interesse || r.encerrado) continue;
    // R13: caixa de volta ao azul acima do limite — o dono desiste.
    if (c.caixa >= cfg.limiteCaixa) {
      r.encerrado = "desistiu";
      feito.desistencias.push(id);
      if (id === meu || daDivisao(id)) noticiaSaf(CAREER, `${r.dono} desiste de comprar o ${nome(id)}`, id === meu);
      if (id === meu) pushNotification("saf", `${r.dono} desistiu da compra: o caixa do clube se recuperou.`);
      continue;
    }
    // R13: o andamento, depois da coletiva (no seu clube).
    if (r.avancou == null && round >= total - cfg.rodadasAntesAndamento && r.coletiva !== "pendente") {
      r.avancou = sorteioDa(`saf:${ano}:${id}:andamento`) < r.chance;
      feito.andamentos.push(id);
      if (id === meu || daDivisao(id)) noticiaSaf(CAREER, r.avancou ? `Negociação avança: ${r.dono} se aproxima do ${nome(id)}` : `Negociação esfria entre ${r.dono} e o ${nome(id)}`, id === meu);
      if (id === meu) pushNotification("saf", r.avancou ? `A negociação com ${r.dono} avançou: a venda pode sair na virada da temporada.` : `A negociação com ${r.dono} esfriou.`);
    }
  }
  if (Object.keys(radar).length) CAREER.safRadar = radar;
  return feito;
}

// R12: a coletiva da SAF. `querColetiva`: há pergunta pendente para o seu
// clube; `entradaColetiva`: a pergunta (com o nome do investidor);
// `respostaColetiva`: aplica a resposta (chance, aporte, meta).
export function querColetiva(CAREER = carreiraAtual()) {
  const r = CAREER.safRadar && CAREER.safRadar[String(CAREER.clubId)];
  return !!(r && r.interesse && !r.encerrado && r.coletiva === "pendente");
}
export function entradaColetiva(base, CAREER = carreiraAtual()) {
  const r = CAREER.safRadar && CAREER.safRadar[String(CAREER.clubId)];
  if (!r || !r.dono) return base;
  return { ...base, pergunta: `Há conversas para a venda do clube à ${r.dono}. Qual a sua posição?` };
}
export function respostaColetiva(letra, CAREER = carreiraAtual()) {
  const r = CAREER.safRadar && CAREER.safRadar[String(CAREER.clubId)];
  const e = RESPOSTAS_SAF[letra];
  if (!r || !e || r.coletiva !== "pendente") return null;
  r.coletiva = letra;
  r.chance = Math.max(0, Math.min(1, r.chance + e.chance));
  r.fracao = e.fracao;
  r.degraus = e.degraus;
  return r;
}

ganchosMundo.saf = { virada: viradaDaSaf, meta: aplicarMetaDoDono, rodada: rodadaDaSaf, querColetiva, entradaColetiva, respostaColetiva };
