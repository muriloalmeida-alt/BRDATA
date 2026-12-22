/* ===================================================================
   MOTOR — Clubes parceiros e empréstimo a 0% (PARCEIROS-001 e
   EMPRESTIMO-003, 06/12/2026)
   -------------------------------------------------------------------
   Pedidos do Murilo (06/12): "Empréstimo sem pagar nenhum salário" e
   "Clubes parceiros". Regras E1–E5 e P1–P6 aprovadas em 06/12
   ("Pode seguir", docs/HANDOFF_CLAUDE.md).

   Parcerias (P1–P6):
   - P1 Clubes com o mesmo dono de SAF são parceiros (grupo multiclube,
     sem nada no save: vem de CAREER.saf). O técnico firma até
     PARCEIROS_CFG.maxAvulsas parcerias com clubes de divisão abaixo da sua;
     o clube aceita pela reputação do técnico e pela distância de divisão.
   - P2 Benefícios: empréstimo a 0% aceito e sem taxa de empréstimo;
     prioridade (o parceiro não recebe proposta concorrente da CPU pelo
     jogador que você quer, nem vende para a CPU enquanto a sua estiver
     aberta); à vista pelo valor de mercado, ele aceita sem contraproposta.
   - P3 A parceria avulsa dura 2 temporadas; renova na última; o técnico
     pode encerrar (vale na virada).
   - P5 CPU: só as de grupo SAF (empréstimo de jovens a 0% entre elas).
   - P6 Save: CAREER.parceiros = { avulsas: [{ clubId, desde, ate, encerrar }] }
     (opcional; sem ele, só as de grupo).

   Empréstimo a 0% (E1–E5): o clube de origem paga todo o salário.
   - E2 Entre parceiros, sempre aceito. Fora disso, só jovem de até 21 anos,
     reserva no clube de origem, que seria titular no seu time; o clube
     ainda pode recusar ou pedir uma porcentagem (contraproposta).
   - E3 Sem taxa (modalidade desenvolvimento); cláusula de compra continua.
   - E4 CPU: clubes do mesmo grupo SAF emprestam jovens entre si a 0% (na
     janela; voltam na virada).
   - E5 No máximo ZERO_MAX emprestados a 0% no seu elenco (com os acordos).

   Etapa do loop (CLAUDE.md §11): Market / Management (mercado da semana e
   comandos do técnico) e Board (virada: fim das parcerias e volta dos
   empréstimos da CPU).
=================================================================== */
import { carreiraAtual, divisoesDoPais, ganchosMundo, timePorId } from "./estado.js";
import { ganchos, leagueSquadFor, pendingOfferOutFor, pushTransferLog, temVagaCpu } from "./semana.js";
import { pushNotification } from "./registro.js";
import * as mercado from "./mercado.js";
import * as economia from "./economia.js";

export const PARCEIROS_CFG = {
  maxAvulsas: 2, temporadas: 2,
  // Reputação mínima do técnico para o clube aceitar: 1 divisão abaixo / 2 ou mais.
  reputacao: { 1: 50, 2: 30 },
  zeroMax: 3, zeroIdade: 21, zeroIdadeV7: 23,
  // E4: empréstimos de jovens entre clubes do grupo (por par, por temporada; chance por semana de janela).
  cpuPorPar: 1, cpuChance: 0.35,
};
const ABERTAS = new Set(["pending", "countered", "pede-salario"]);
const S = (x) => String(x);

// ---------- Quem é parceiro ----------
export function donoDoGrupo(CAREER, id) {
  const s = CAREER && CAREER.saf && CAREER.saf[S(id)];
  return s && s.dono ? s.dono : null;
}
export function avulsas(CAREER = carreiraAtual()) {
  const l = CAREER && CAREER.parceiros && Array.isArray(CAREER.parceiros.avulsas) ? CAREER.parceiros.avulsas : [];
  return l.filter((a) => (CAREER.seasonYear || 0) <= a.ate);
}
// a e b são parceiros: mesmo dono de SAF, ou parceria avulsa do seu clube.
export function saoParceiros(a, b, CAREER = carreiraAtual()) {
  if (!CAREER || a == null || b == null || S(a) === S(b)) return false;
  const da = donoDoGrupo(CAREER, a);
  if (da && da === donoDoGrupo(CAREER, b)) return true;
  const meu = S(CAREER.clubId);
  const outro = S(a) === meu ? S(b) : S(b) === meu ? S(a) : null;
  return outro != null && avulsas(CAREER).some((x) => S(x.clubId) === outro);
}
export function ehParceiro(clubId, CAREER = carreiraAtual()) {
  return !!CAREER && saoParceiros(CAREER.clubId, clubId, CAREER);
}
// Os parceiros do seu clube: { clubId, nome, tipo: "grupo" | "avulsa", dono?, ate?, encerrar? }.
export function parceirosDoMeuClube(CAREER = carreiraAtual()) {
  const meu = S(CAREER.clubId), lista = [];
  const dono = donoDoGrupo(CAREER, meu);
  if (dono) for (const [id, s] of Object.entries(CAREER.saf || {})) {
    if (id !== meu && s.dono === dono && existe(CAREER, id)) lista.push({ clubId: id, nome: nomeDo(id), tipo: "grupo", dono });
  }
  for (const a of avulsas(CAREER)) if (!lista.some((x) => x.clubId === S(a.clubId))) lista.push({ clubId: S(a.clubId), nome: nomeDo(a.clubId), tipo: "avulsa", desde: a.desde, ate: a.ate, encerrar: !!a.encerrar });
  return lista;
}
const nomeDo = (id) => { const t = timePorId(id); return (t && t.name) || "Clube"; };
const existe = (CAREER, id) => S(id) === S(CAREER.clubId) || !!(CAREER.leagueSquads && CAREER.leagueSquads[S(id)]);

// ---------- Divisão (P1) ----------
// Índice da divisão do clube no país (0 = 1ª); Série D (repositório) depois
// da última; null = fora do país.
export function divisaoDe(CAREER, id) {
  const ordem = divisoesDoPais(CAREER);
  const dt = CAREER.divisionTeams || {};
  for (let i = 0; i < ordem.length; i++) if ((dt[ordem[i]] || []).some((t) => S(t.id) === S(id))) return i;
  if ((CAREER.serieDPool || []).some((t) => S(t.id) === S(id))) return ordem.length;
  return null;
}

export function competicaoDe(CAREER, id) {
  for (const [comp, l] of Object.entries(CAREER.divisionTeams || {})) if ((l || []).some((t) => S(t.id) === S(id))) return comp;
  return null;
}
// Clubes de divisão abaixo da sua que têm elenco no save (candidatos a parceria).
export function candidatosAParceria(CAREER = carreiraAtual()) {
  const dm = divisaoDe(CAREER, CAREER.clubId);
  if (dm == null) return [];
  return Object.keys(CAREER.leagueSquads || {}).filter((id) => { const d = divisaoDe(CAREER, id); return d != null && d > dm && !ehParceiro(id, CAREER); })
    .map((id) => ({ clubId: id, nome: nomeDo(id), divisao: competicaoDe(CAREER, id), avaliacao: avaliarParceria(CAREER, id) }))
    .sort((a, b) => (divisaoDe(CAREER, a.clubId) - divisaoDe(CAREER, b.clubId)) || a.nome.localeCompare(b.nome));
}

// P1b: a proposta de parceria. Devolve { ok } ou { ok: false, motivo, mensagem }.
export function avaliarParceria(CAREER, clubId) {
  const id = S(clubId), meu = S(CAREER.clubId);
  if (id === meu || !existe(CAREER, id)) return { ok: false, motivo: "clube-invalido", mensagem: "Esse clube não pode ser parceiro." };
  if (ehParceiro(id, CAREER)) return { ok: false, motivo: "ja-parceiro", mensagem: "Esse clube já é seu parceiro." };
  if (avulsas(CAREER).length >= PARCEIROS_CFG.maxAvulsas) return { ok: false, motivo: "limite", mensagem: `Você já tem ${PARCEIROS_CFG.maxAvulsas} parcerias. Encerre uma para firmar outra.` };
  const dm = divisaoDe(CAREER, meu), dc = divisaoDe(CAREER, id);
  if (dm == null || dc == null || dc <= dm) return { ok: false, motivo: "divisao", mensagem: "A parceria é com clube de divisão abaixo da sua." };
  const dono = donoDoGrupo(CAREER, id);
  if (dono && dono !== donoDoGrupo(CAREER, meu)) return { ok: false, motivo: "recusa", mensagem: `${nomeDo(id)} recusou: o clube faz parte do grupo de ${dono}.` };
  const rep = CAREER.reputation == null ? 50 : CAREER.reputation;
  const precisa = PARCEIROS_CFG.reputacao[Math.min(2, dc - dm)];
  if (rep < precisa) return { ok: false, motivo: "recusa", mensagem: `${nomeDo(id)} recusou: quer um técnico de reputação ${precisa} ou mais (a sua é ${Math.round(rep)}).` };
  return { ok: true };
}
export function firmar(CAREER, clubId) {
  const av = avaliarParceria(CAREER, clubId);
  if (!av.ok) return av;
  CAREER.parceiros = CAREER.parceiros || {};
  CAREER.parceiros.avulsas = (CAREER.parceiros.avulsas || []).filter((a) => (CAREER.seasonYear || 0) <= a.ate);
  const a = { clubId: S(clubId), desde: CAREER.seasonYear, ate: CAREER.seasonYear + PARCEIROS_CFG.temporadas - 1 };
  CAREER.parceiros.avulsas.push(a);
  const texto = `Parceria firmada com o ${nomeDo(clubId)} até o fim de ${a.ate}: empréstimo a 0% sem taxa, prioridade na compra e venda à vista pelo valor de mercado.`;
  pushNotification("proposta", texto);
  pushTransferLog(texto, CAREER.currentRound);
  return { ok: true, ate: a.ate, texto };
}
// P3: encerrar (vale na virada) ou desfazer o encerramento.
export function encerrar(CAREER, clubId, ligar = true) {
  const a = avulsas(CAREER).find((x) => S(x.clubId) === S(clubId));
  if (!a) return { ok: false, motivo: "sem-parceria", mensagem: "Não há parceria avulsa com esse clube." };
  if (ligar) a.encerrar = true; else delete a.encerrar;
  return { ok: true, encerrar: !!a.encerrar };
}
// P3: renovar por mais 2 temporadas, na última temporada da parceria.
export function renovar(CAREER, clubId) {
  const a = avulsas(CAREER).find((x) => S(x.clubId) === S(clubId));
  if (!a) return { ok: false, motivo: "sem-parceria", mensagem: "Não há parceria avulsa com esse clube." };
  if (a.ate > CAREER.seasonYear) return { ok: false, motivo: "cedo", mensagem: `A renovação abre na última temporada da parceria (${a.ate}).` };
  a.ate += PARCEIROS_CFG.temporadas;
  delete a.encerrar;
  pushNotification("proposta", `Parceria com o ${nomeDo(a.clubId)} renovada até o fim de ${a.ate}.`);
  return { ok: true, ate: a.ate };
}
// Virada (virada.js, depois do nome novo das SAFs): termina as vencidas e as encerradas.
export function viradaDasParcerias(CAREER = carreiraAtual()) {
  const l = CAREER.parceiros && CAREER.parceiros.avulsas;
  if (!Array.isArray(l) || !l.length) return [];
  const fim = l.filter((a) => a.encerrar || a.ate < CAREER.seasonYear);
  CAREER.parceiros.avulsas = l.filter((a) => !fim.includes(a));
  for (const a of fim) pushNotification("proposta", `A parceria com o ${nomeDo(a.clubId)} terminou${a.encerrar ? " (você encerrou)" : ""}.`);
  return fim.map((a) => S(a.clubId));
}

// ---------- P2: prioridade e preço ----------
// O jogador que você quer no parceiro (proposta aberta) não vai para a CPU.
export function protegidoPeloParceiro(p, clubId, CAREER = carreiraAtual()) {
  if (!CAREER || !ehParceiro(clubId, CAREER)) return false;
  const o = pendingOfferOutFor(p.id);
  return !!(o && S(o.clubId) === S(clubId) && ABERTAS.has(o.status));
}
// À vista, pelo valor de mercado ou mais: o parceiro aceita sem contraproposta.
export function parceiroAceitaAVista(o, CAREER = carreiraAtual()) {
  return !!o && o.tipo !== "emprestimo" && ehParceiro(o.clubId, CAREER) && (o.installments || 1) === 1 && (o.offerValue || 0) >= (o.marketValue || 0);
}
// Taxa de empréstimo: entre parceiros, nenhuma (P2).
export function taxaDoEmprestimo(CAREER, clubId, p, pct) {
  return ehParceiro(clubId, CAREER) ? 0 : economia.taxaDeEmprestimo(p, pct);
}

// ---------- EMPRESTIMO-003: 0% ----------
// E5: quantos emprestados a 0% você já tem (elenco + acordos de empréstimo).
export function emprestadosAZero(CAREER = carreiraAtual()) {
  const noElenco = (CAREER.squad || []).filter((p) => p.origin === "loan" && p.loanWagePct === 0).length;
  const acordos = (CAREER.pendingOffersOut || []).filter((o) => o.tipo === "emprestimo" && o.status === "acordada" && o.emprestimo && o.emprestimo.percentual === 0).length;
  return noElenco + acordos;
}
export const limiteZeroTexto = () => `Você já tem ${PARCEIROS_CFG.zeroMax} jogadores emprestados a 0%. Devolva um ou espere a virada para pedir outro.`;

// E2: a resposta do clube ao pedido a 0%: { decisao: aceita | contra | recusa, pctPedido?, motivo, lado }.
export function avaliarEmprestimoZero(CAREER, clubId, p, duracao) {
  if (ehParceiro(clubId, CAREER)) return { decisao: "aceita", motivo: null, lado: "clube", parceiro: true };
  const origem = leagueSquadFor(clubId);
  const papelLa = mercado.papelNoElenco(p, origem);
  const principal = (CAREER.squad || []).filter((x) => x.origin !== "base");
  const papelAqui = mercado.papelNoElenco(p, [...principal, p]);
  // ECON-002 (v7): 0% para jovem de até 23 anos que seria titular OU rotação
  // no seu time (antes: até 21 e só titular) — taxa zero acessível ao clube
  // pequeno, com benefício esportivo plausível para quem cede (minutos).
  const v7 = economia.economiaV7(CAREER);
  const idadeMax = v7 ? PARCEIROS_CFG.zeroIdadeV7 : PARCEIROS_CFG.zeroIdade;
  if ((p.age || 30) > idadeMax) return { decisao: "recusa", motivo: `a 0% o clube só empresta jovem de até ${idadeMax} anos (ou a um parceiro).`, lado: "clube" };
  if (papelLa !== "reserva") return { decisao: "recusa", motivo: "a 0% o clube só empresta quem é reserva lá.", lado: "clube" };
  if (papelAqui !== "titular" && !(v7 && papelAqui === "rotacao")) return { decisao: "recusa", motivo: v7 ? "a 0% o clube quer vê-lo jogando: ele seria reserva no seu time." : "a 0% o clube quer vê-lo jogando: ele não seria titular no seu time.", lado: "clube" };
  // A mesma avaliação de sempre, com 0% do salário; sem acordo, uma porcentagem.
  const av = mercado.avaliacaoEmprestimo(p, { duracao, pct: 0 }, { papelNaOrigem: papelLa, rosterOrigem: origem, papelNoDestino: papelAqui });
  if (av.decisao === "aceita") return av;
  if (av.lado === "jogador") return av;
  const E = mercado.MER_PARAMETROS.emprestimo;
  for (const pct of [20, 30, 40, 50]) {
    if (av.utilidade + E.salario * (pct / 50) >= 0) return { decisao: "contra", pctPedido: pct, motivo: `O clube aceita se você pagar ${pct}% do salário.`, lado: "clube" };
  }
  return { ...av, decisao: "recusa" };
}

// ---------- E4/P5: empréstimos de jovens entre clubes do mesmo grupo (CPU) ----------
// Na janela (simulateAiTransfers): jovem de até 21 anos, reserva no clube,
// que seria titular no parceiro, vai emprestado a 0% até a virada.
export function emprestimosDoGrupo(round, rng = Math.random) {
  const CAREER = carreiraAtual();
  if (!CAREER || !CAREER.saf) return [];
  const meu = S(CAREER.clubId);
  const grupos = new Map();
  for (const [id, s] of Object.entries(CAREER.saf)) {
    if (id === meu || !s.dono || !CAREER.leagueSquads || !CAREER.leagueSquads[id]) continue;
    grupos.set(s.dono, [...(grupos.get(s.dono) || []), id]);
  }
  const feitos = [];
  for (const ids of grupos.values()) {
    if (ids.length < 2) continue;
    for (const de of ids) for (const para of ids) {
      if (de === para || !temVagaCpu(para)) continue;
      const ja = leagueSquadFor(para).filter((p) => p.emprestimoGrupo && S(p.emprestimoGrupo.de) === de && p.emprestimoGrupo.temporada === CAREER.seasonYear).length;
      if (ja >= PARCEIROS_CFG.cpuPorPar || rng() >= PARCEIROS_CFG.cpuChance) continue;
      const origem = leagueSquadFor(de), destino = leagueSquadFor(para);
      const cands = origem.filter((p) => p.onLoanFromClubId == null && (p.age || 30) <= PARCEIROS_CFG.zeroIdade && p.status !== "contundido"
        && mercado.papelNoElenco(p, origem) === "reserva" && mercado.papelNoElenco(p, [...destino, p]) === "titular")
        .sort((a, b) => (b.overall || 0) - (a.overall || 0));
      const p = cands[0];
      if (!p) continue;
      origem.splice(origem.indexOf(p), 1);
      p.onLoanFromClubId = de;
      p.emprestimoGrupo = { de, temporada: CAREER.seasonYear };
      destino.push(p);
      feitos.push({ id: p.id, de, para });
      if (CAREER.standings && (Object.prototype.hasOwnProperty.call(CAREER.standings, de) || Object.prototype.hasOwnProperty.call(CAREER.standings, para))) {
        pushTransferLog(`${p.name} foi emprestado do ${nomeDo(de)} ao ${nomeDo(para)} (mesmo grupo, a 0%).`, round);
      }
    }
  }
  return feitos;
}
// Na virada (antes da renovação dos elencos): os emprestados do grupo voltam.
export function devolverEmprestimosDoGrupo(CAREER = carreiraAtual()) {
  let n = 0;
  for (const [id, sq] of Object.entries(CAREER.leagueSquads || {})) {
    for (const p of (sq || []).filter((x) => x.emprestimoGrupo)) {
      const de = S(p.emprestimoGrupo.de);
      delete p.emprestimoGrupo;
      delete p.onLoanFromClubId;
      if (de === id || !CAREER.leagueSquads[de]) continue; // a origem saiu do save: ele fica
      sq.splice(sq.indexOf(p), 1);
      CAREER.leagueSquads[de].push(p);
      n++;
    }
  }
  return n;
}

ganchos.ehParceiro = (clubId) => ehParceiro(clubId);
ganchos.emprestimosDoGrupo = emprestimosDoGrupo;
ganchosMundo.parceiros = { devolver: devolverEmprestimosDoGrupo, virada: viradaDasParcerias };
