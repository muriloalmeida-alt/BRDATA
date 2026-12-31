// SUBST-001 (06/12/2026, pedido do Murilo: "Quando jogador lesiona precisa ser
// substituído obrigatoriamente. O mesmo vale para quando o goleiro é expulso
// que um jogador da linha deve sair pra entrar um novo goleiro. Se as
// substituições já tiverem sido feitas um jogador da linha deve ir para o
// gol"). Regras R1–R8 em docs/HANDOFF_CLAUDE.md.
//
// O que fica na partida em andamento (`lm`, só campos opcionais):
//   lm.foraSemTroca   ids dos seus lesionados que saíram sem troca (vaga vazia)
//   lm.goleiroImprovisado   id do seu jogador de linha que foi para o gol
//   lm.cpuForaSemTroca      quantos lesionados da CPU saíram sem troca
//   lm.cpuGoleiroImprovisado  id do jogador de linha da CPU no gol
// Funções puras: recebem a partida, a escalação e o elenco; a ponte (jogo.js)
// e o bloco (aovivo.resolverBloco) as chamam. Desligada (SUBST.ativa=false),
// nada muda: só os testes de equivalência.
import * as partida from "./partida.js";

const st = (p) => (p && p.status) || "ok";
const porId = (squad) => { const m = new Map(); (squad || []).forEach((p) => m.set(p.id, p)); return m; };

// Quem está em campo do seu lado: titulares, sem expulsos e sem quem saiu sem troca.
export function emCampo(lm, lineup, squad) {
  const m = porId(squad), fora = new Set([...(lm.expulsos || []), ...(lm.foraSemTroca || [])]);
  return (lineup.starters || []).filter((id) => id != null && !fora.has(id)).map((id) => m.get(id)).filter(Boolean);
}
// O goleiro improvisado conta enquanto estiver em campo e sem goleiro de verdade.
export function goleiroImprovisadoAtivo(lm, lineup, squad) {
  if (!partida.SUBST.ativa || !lm || lm.goleiroImprovisado == null) return false;
  const campo = emCampo(lm, lineup, squad);
  if (campo.some((p) => p.group === "G" && st(p) === "ok")) return false;
  return campo.some((p) => p.id === lm.goleiroImprovisado && st(p) === "ok");
}

export function subsRestantes(lm, max) { return Math.max(0, max + (lm.subsBonus || 0) - (lm.subsUsed || 0)); }

// SUBST-FIFA-001 (Regra 3 da IFAB): até 5 trocas em no máximo 3 paradas
// durante o jogo; as do intervalo não gastam parada; quem saiu não volta. Campos opcionais da partida em andamento:
//   lm.paradasUsadas   paradas já gastas por você
//   lm.paradaAberta    a parada atual já foi contada (fecha quando a bola volta a rolar)
//   lm.substituidos    ids de quem você tirou (não volta)
//   lm.cpuParadas, lm.cpuParadaMin   o mesmo da CPU (a parada da CPU é o minuto)
export const PARADAS_MAX = 3;
const fifa = () => partida.SUBST.ativa;
const MINUTO_INTERVALO = 45;
// Intervalo: não gasta parada. (A partida abre com a bola rolando; antes do
// apito, quem muda o time é a escalação.) `lm.trocaNoIntervalo` marca as
// trocas da comissão na volta do intervalo, quando o jogo foi pulado.
export function paradaLivre(lm) {
  return !!(lm && (lm.halftime || lm.trocaNoIntervalo));
}
export function paradasRestantes(lm) { return Math.max(0, PARADAS_MAX - ((lm && lm.paradasUsadas) || 0)); }
// Dá para trocar agora sem passar das 3 paradas?
export function podeTrocarAgora(lm) {
  if (!fifa() || !lm) return true;
  return paradaLivre(lm) || !!lm.paradaAberta || paradasRestantes(lm) > 0;
}
export function gastarParada(lm) {
  if (!fifa() || !lm || paradaLivre(lm) || lm.paradaAberta) return;
  lm.paradasUsadas = (lm.paradasUsadas || 0) + 1;
  lm.paradaAberta = true;
}
// O jogo voltou a rolar: a próxima troca abre outra parada.
export function fecharParada(lm) { if (lm) delete lm.paradaAberta; }
export function foiSubstituido(lm, id) { return !!(lm && fifa() && (lm.substituidos || []).includes(id)); }
export function marcarSubstituido(lm, id) { if (lm && fifa()) lm.substituidos = [...(lm.substituidos || []), id]; }
// CPU: cada minuto de troca é uma parada; o intervalo (45') não conta.
export function cpuPodeTrocarAgora(lm, minuto) {
  if (!fifa() || !lm) return true;
  return minuto === MINUTO_INTERVALO || lm.cpuParadaMin === minuto || (lm.cpuParadas || 0) < PARADAS_MAX;
}
export function cpuGastarParada(lm, minuto) {
  if (!fifa() || !lm || minuto === MINUTO_INTERVALO || lm.cpuParadaMin === minuto) return;
  lm.cpuParadas = (lm.cpuParadas || 0) + 1;
  lm.cpuParadaMin = minuto;
}

// Reservas que podem entrar agora (no banco, disponíveis e que não saíram
// deste jogo).
export function reservasDisponiveis(lineup, squad, lm = null) {
  const m = porId(squad);
  return (lineup.bench || []).map((id) => m.get(id)).filter((p) => p && st(p) === "ok" && !foiSubstituido(lm, p.id));
}

// O que precisa ser resolvido antes do jogo seguir (R1, R3, R4):
//  { tipo: "lesao", id }   lesionado em campo
//  { tipo: "goleiro" }     ninguém no gol (goleiro expulso, ou o lesionado que saiu sem troca)
// Com um goleiro lesionado ainda em campo, só a lesão aparece (resolvida, ela
// pode virar a do goleiro).
export function pendencias(lm, lineup, squad) {
  if (!partida.SUBST.ativa || !lm || lm.finished) return [];
  const campo = emCampo(lm, lineup, squad);
  const lesoes = campo.filter((p) => st(p) === "contundido").map((p) => ({ tipo: "lesao", id: p.id, goleiro: p.group === "G" }));
  if (lesoes.some((l) => l.goleiro)) return lesoes;
  const temGoleiro = campo.some((p) => st(p) === "ok" && (p.group === "G" || p.id === lm.goleiroImprovisado));
  const temLinha = campo.some((p) => st(p) === "ok" && p.group !== "G");
  return temGoleiro || !temLinha ? lesoes : [...lesoes, { tipo: "goleiro" }];
}

// O que o técnico pode fazer em cada pendência (para a tela e para validar).
export function opcoes(lm, lineup, squad, max) {
  const restam = subsRestantes(lm, max);
  const reservas = reservasDisponiveis(lineup, squad, lm);
  const goleiros = reservas.filter((p) => p.group === "G");
  const parada = podeTrocarAgora(lm);
  return {
    restam,
    paradasRestantes: paradasRestantes(lm),
    semParada: restam > 0 && !parada,
    podeTrocar: restam > 0 && parada && reservas.length > 0,
    podeTrocarGoleiro: restam > 0 && parada && goleiros.length > 0,
  };
}

// R2: o lesionado sai sem troca (só sem substituição ou sem reserva; o
// goleiro, também sem goleiro no banco — R4).
export function sairSemTroca(lm, lineup, squad, id, max) {
  const pend = pendencias(lm, lineup, squad).find((p) => p.tipo === "lesao" && p.id === id);
  if (!pend) return "sem-pendencia";
  const op = opcoes(lm, lineup, squad, max);
  if (pend.goleiro ? op.podeTrocarGoleiro : op.podeTrocar) return "ainda-pode-trocar";
  lm.foraSemTroca = [...(lm.foraSemTroca || []), id];
  return null;
}
// R4: um jogador de linha em campo vai para o gol (só sem substituição ou sem goleiro no banco).
export function irParaOGol(lm, lineup, squad, id, max) {
  if (!pendencias(lm, lineup, squad).some((p) => p.tipo === "goleiro")) return "sem-pendencia";
  if (opcoes(lm, lineup, squad, max).podeTrocarGoleiro) return "ainda-pode-trocar";
  const p = emCampo(lm, lineup, squad).find((x) => x.id === id);
  if (!p || p.group === "G" || st(p) !== "ok") return "jogador-invalido";
  lm.goleiroImprovisado = id;
  return null;
}

// Escolhas da comissão (R6) e da CPU (R7), pela mesma regra.
const melhor = (lista, campo = "overall") => [...lista].sort((a, b) => (b[campo] || 0) - (a[campo] || 0))[0] || null;
const pior = (lista) => [...lista].sort((a, b) => (a.overall || 0) - (b.overall || 0))[0] || null;
// Reserva para o lesionado: da mesma posição; se não houver, o melhor de linha
// (goleiro só entra no lugar de goleiro).
export function reservaPara(sai, reservas) {
  if (sai.group === "G") return melhor(reservas.filter((p) => p.group === "G"));
  return melhor(reservas.filter((p) => p.group === sai.group)) || melhor(reservas.filter((p) => p.group !== "G"));
}
// Quem sai para o goleiro reserva entrar: o de linha de menor overall.
export function linhaQueSai(jogadores) { return pior(jogadores.filter((p) => p.group !== "G" && st(p) === "ok")); }
// Quem vai para o gol: o de linha de maior defesa.
export function linhaParaOGol(jogadores) { return melhor(jogadores.filter((p) => p.group !== "G" && st(p) === "ok"), "def"); }

// R6: a comissão resolve o que estiver pendente (pular para o fim, jogo sem
// resposta). `trocar(saiId, entraId)` faz a substituição de sempre
// (aovivo.applyLiveSub). Devolve o que foi feito, para o registro.
export function resolverPelaComissao(lm, lineup, squad, max, trocar) {
  const feitas = [];
  for (let guarda = 0; guarda < 6; guarda++) {
    const pend = pendencias(lm, lineup, squad)[0];
    if (!pend) break;
    const op = opcoes(lm, lineup, squad, max);
    const reservas = reservasDisponiveis(lineup, squad, lm);
    if (pend.tipo === "lesao") {
      const sai = squad.find((p) => p.id === pend.id);
      const entra = op.podeTrocar ? reservaPara(sai, reservas) : null;
      if (entra && trocar(sai.id, entra.id) == null) feitas.push({ tipo: "troca", sai: sai.id, entra: entra.id });
      else { lm.foraSemTroca = [...(lm.foraSemTroca || []), sai.id]; feitas.push({ tipo: "fora", sai: sai.id }); }
    } else {
      const campo = emCampo(lm, lineup, squad);
      const g = op.podeTrocarGoleiro ? melhor(reservas.filter((p) => p.group === "G")) : null;
      const sai = g ? linhaQueSai(campo) : null;
      if (g && sai && trocar(sai.id, g.id) == null) feitas.push({ tipo: "goleiro", sai: sai.id, entra: g.id });
      else {
        const vai = linhaParaOGol(campo);
        if (!vai) break;
        lm.goleiroImprovisado = vai.id;
        feitas.push({ tipo: "improvisado", id: vai.id });
      }
    }
  }
  return feitas;
}

// R7: a CPU no início do bloco, depois das trocas por lesão de sempre
// (fechamento.substituicoesDaCpu): lesionado que ficou (sem troca) sai; sem
// goleiro em campo, entra o reserva no lugar do de linha de menor overall, ou
// o de linha de maior defesa vai para o gol. Devolve os lances de troca.
export function obrigatoriasDaCpu(lm, minuto, limite) {
  if (!partida.SUBST.ativa || !lm || !Array.isArray(lm.cpuXI) || !lm.cpuBench) return [];
  const lances = [];
  const banco = () => (lm.cpuBench || []).filter((p) => st(p) === "ok");
  const podeTrocar = () => (lm.cpuSubs || 0) < limite && cpuPodeTrocarAgora(lm, minuto);
  // Lesionado que não foi trocado: sai, a vaga fica vazia.
  lm.cpuXI.filter((p) => st(p) === "contundido").forEach((p) => {
    lm.cpuXI = lm.cpuXI.filter((x) => x !== p);
    if (Array.isArray(lm.cpuVagas)) lm.cpuVagas = lm.cpuVagas.map((id) => (id === p.id ? null : id));
    lm.cpuForaSemTroca = (lm.cpuForaSemTroca || 0) + 1;
  });
  const temGoleiro = lm.cpuXI.some((p) => p.group === "G" && st(p) === "ok") || lm.cpuXI.some((p) => p.id === lm.cpuGoleiroImprovisado && st(p) === "ok");
  if (temGoleiro || !lm.cpuXI.length) return lances;
  const g = podeTrocar() ? melhor(banco().filter((p) => p.group === "G")) : null;
  const sai = g ? linhaQueSai(lm.cpuXI) : null;
  if (g && sai) {
    lm.cpuXI = lm.cpuXI.map((p) => (p === sai ? g : p));
    if (Array.isArray(lm.cpuVagas)) lm.cpuVagas = lm.cpuVagas.map((id) => (id === sai.id ? g.id : id));
    lm.cpuBench = lm.cpuBench.filter((p) => p !== g);
    lm.cpuSubs = (lm.cpuSubs || 0) + 1;
    cpuGastarParada(lm, minuto);
    lances.push({ type: "substituicao", minute: minuto, mine: false, entra: g.name, saiu: sai.name });
  } else {
    const vai = linhaParaOGol(lm.cpuXI);
    if (vai) lm.cpuGoleiroImprovisado = vai.id;
  }
  return lances;
}
// Quantos a CPU perdeu em campo (expulsos e lesionados sem troca).
export function desfalquesCpu(lm) { return (lm && ((lm.expulsosCpu || 0) + (lm.cpuForaSemTroca || 0))) || 0; }
export function goleiroImprovisadoCpuAtivo(lm) {
  if (!partida.SUBST.ativa || !lm || lm.cpuGoleiroImprovisado == null || !Array.isArray(lm.cpuXI)) return false;
  if (lm.cpuXI.some((p) => p.group === "G" && st(p) === "ok")) return false;
  return lm.cpuXI.some((p) => p.id === lm.cpuGoleiroImprovisado && st(p) === "ok");
}
