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
=================================================================== */
import { carreiraAtual, ganchosMundo, timePorId } from "./estado.js";
import { caixaDaCpu, estadoFinanceiroDaCpu, leagueSquadFor, moverCaixaCpu, pushLedger, avisar } from "./semana.js";
import { pushNotification } from "./registro.js";
import { wageBill } from "./financas.js";
import { ALVO_FOLHA } from "./economia.js";
import { clubBudget } from "./mercado.js";
import { fmtBRL } from "./texto.js";

// limiteCaixa: na moeda do save (R$ no Brasil).
export const SAF_CFG = { parcelas: 10, fracaoReceita: 0.15, limiteCaixa: 3_000_000 };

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

export const parcelaDa = (receitaAnual, cfg = SAF_CFG) => Math.max(0, Math.round((receitaAnual || 0) * cfg.fracaoReceita / 1000) * 1000);
export const safAtiva = (s, cfg = SAF_CFG) => !!s && (s.pagas || 0) + (s.retidas || 0) < (s.total || cfg.parcelas);
export const saudavel = (c) => c.caixa >= 0 && (c.teto == null || c.folha <= c.teto);

// Núcleo puro da virada. `clubes`: [{ id, caixa, receitaAnual, folha, teto }]
// (o estado no fim da temporada); `saf`: o CAREER.saf atual.
// Devolve as compras e as parcelas, sem mexer em nada.
export function planoDaVirada(clubes, saf = {}, ano, cfg = SAF_CFG) {
  const compras = [], parcelas = [];
  for (const c of clubes) {
    const s = saf[String(c.id)];
    if (s) {
      if (!safAtiva(s, cfg)) continue;
      const paga = saudavel(c);
      parcelas.push({ id: String(c.id), valor: s.parcela, paga, numero: (s.pagas || 0) + (s.retidas || 0) + 1, motivo: paga ? null : c.caixa < 0 ? "caixa" : "folha" });
    } else if (c.caixa < cfg.limiteCaixa) {
      compras.push({ id: String(c.id), dono: donoPara(c.id, ano), divida: Math.max(0, -c.caixa), parcela: parcelaDa(c.receitaAnual, cfg) });
    }
  }
  return { compras, parcelas };
}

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
  const plano = planoDaVirada(clubesNaVirada(CAREER), CAREER.saf || {}, ano);
  if (!plano.compras.length && !plano.parcelas.length) return plano;
  CAREER.saf = CAREER.saf || {};
  const meu = String(CAREER.clubId), rodada = CAREER.currentRound;
  const daDivisao = (id) => !!(CAREER.standings && Object.prototype.hasOwnProperty.call(CAREER.standings, id));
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
      CAREER.saf[c.id].metaPendente = true;
      const quitou = c.divida > 0 ? `, quitou ${fmtBRL(c.divida)} de caixa negativo` : "";
      const texto = `${CAREER.clubName || nomeDo(c.id)} virou SAF: com o caixa abaixo de ${fmtBRL(SAF_CFG.limiteCaixa)}, ${c.dono} comprou o clube${quitou} e vai aportar ${fmtBRL(c.parcela)} por temporada durante ${SAF_CFG.parcelas} anos, se o clube fechar cada temporada no azul e com a folha dentro do teto.`;
      pushNotification("saf", texto);
      avisar({ title: "Seu clube virou SAF", detail: texto }, { type: "info" });
    } else {
      moverCaixaCpu(c.id, c.divida + c.parcela);
      if (daDivisao(c.id)) pushNotification("saf", `${nomeDo(c.id)} virou SAF: ${c.dono} comprou o clube e vai aportar ${fmtBRL(c.parcela)} por temporada.`);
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
export function metaDoDono(goal) {
  if (!goal || goal.type !== "posicao_tabela") return goal;
  const prox = META_DEGRAUS.find((d) => d.target < goal.target);
  return prox ? { ...goal, target: prox.target, label: prox.label, dono: true } : { ...goal, dono: true };
}
export function aplicarMetaDoDono(CAREER = carreiraAtual()) {
  const s = CAREER.saf && CAREER.saf[String(CAREER.clubId)];
  if (!s || !s.metaPendente) return CAREER.boardGoal;
  delete s.metaPendente;
  CAREER.boardGoal = metaDoDono(CAREER.boardGoal);
  return CAREER.boardGoal;
}

ganchosMundo.saf = { virada: viradaDaSaf, meta: aplicarMetaDoDono };
