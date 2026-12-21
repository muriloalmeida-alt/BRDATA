/* ===================================================================
   MOTOR — TREINO DELEGADO E PLANO INDIVIDUAL (SEMANA-001, R05, 16/12/2026)
   -------------------------------------------------------------------
   Puro (não lê CAREER, DOM nem save):
   - planoDaComissao: com o treino delegado, a comissão escolhe o esquema
     da semana pelo estado do elenco (cansaço) e pela fase do ano.
   - atencaoDaComissao: quem a comissão sugere poupar (condição baixa).
   - semanaIndividual: aplica os planos individuais da semana ao elenco
     (atributo escolhido, recuperação ou aprender posição).

   Regras (balanceamento):
   - Atributo: uma tentativa por semana de +1 no atributo escolhido, com
     chance pela idade (≤ 23: 60%, ≤ 29: 45%, depois 25%). O overall/eixo
     derivado não passa do potencial (o ganho volta atrás se passar).
   - Recuperação: +15 de condição na semana (até 100); o atleta não
     ganha atributo pelo plano individual.
   - Aprender posição (POSICOES-001): uma posição específica (LD, VOL,
     PE…); 6 semanas até 23 anos, 10 depois; aí ela entra nas secundárias
     do atleta (motor/posicoes.js, até 3) e o plano sai sozinho. Plano
     antigo, por grupo, vale a posição típica do grupo.
=================================================================== */
import * as atributos from "./atributos.js";
import { seasonGainRoom } from "./treino.js";
import * as posicoes from "./posicoes.js";

export const PLANOS = ["atributo", "recuperacao", "posicao"];
export const SEMANAS_PARA_POSICAO = 10;
export const RECUPERACAO_SEMANA = 15;
export const GRUPOS_POSICAO = { G: "Goleiro", D: "Defensor", M: "Meio-campista", F: "Atacante" };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const media = (xs) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : 100);
const cond = (p) => (p.condition == null ? 100 : p.condition);

// Esquema da semana delegada: elenco cansado → recuperação; pré-temporada
// → física; senão equilíbrio.
export function planoDaComissao({ squad, preseason = false }) {
  const principal = (squad || []).filter((p) => p.origin === "principal" || p.origin === "loan");
  const m = media(principal.map(cond));
  const cansados = principal.filter((p) => cond(p) < 60).length;
  if (m < 72 || cansados >= 4) return { id: "recuperacao", motivo: cansados ? `${cansados} atleta${cansados === 1 ? "" : "s"} abaixo de 60% de condição` : `Condição média de ${Math.round(m)}%` };
  if (preseason) return { id: "pretemporada", motivo: "Pré-temporada: base física" };
  return { id: "equilibrio", motivo: "Elenco em boa condição" };
}

// Quem poupar antes do próximo jogo: titulares abaixo de 70% de condição.
export function atencaoDaComissao({ squad, titulares = [] }) {
  const xi = new Set((titulares || []).filter(Boolean).map(String));
  return (squad || [])
    .filter((p) => xi.has(String(p.id)) && p.status !== "contundido" && cond(p) < 70)
    .sort((a, b) => cond(a) - cond(b))
    .map((p) => ({ id: String(p.id), name: p.name, condicao: Math.round(cond(p)) }));
}

const chanceDaIdade = (age) => (age <= 23 ? 0.6 : age <= 29 ? 0.45 : 0.25);

// A posição que o plano ensina (o plano antigo tinha só o grupo).
export const posicaoDoPlano = (plano) => (plano && (plano.posicao || posicoes.TIPICA[plano.grupo])) || null;
export function validarPlano(p, plano) {
  if (!plano) return true;
  if (!PLANOS.includes(plano.tipo)) return false;
  if (plano.tipo === "atributo") return atributos.ATRIBUTOS.some((a) => a.id === plano.atributo);
  if (plano.tipo === "posicao") return posicoes.podeAprender(p, posicaoDoPlano(plano));
  return true;
}

// Aplica os planos ao elenco (muda os atletas). Devolve o que aconteceu,
// por atleta: { id, tipo, ganho?, atributo?, semanas?, aprendeu? }.
// LACUNAS-001 (G4): o ganho entra no mesmo teto da temporada do treino
// coletivo (treino.seasonGainRoom / p.seasonGain, por eixo derivado);
// batido o teto em algum eixo que subiria, não há ganho (bloqueado: true).
export function semanaIndividual({ squad, planos, rodadas = null }, rng) {
  const out = [];
  if (!planos) return out;
  for (const p of squad || []) {
    const plano = planos[String(p.id)];
    if (!plano || !validarPlano(p, plano)) continue;
    if (plano.tipo === "recuperacao") {
      p.condition = clamp(cond(p) + RECUPERACAO_SEMANA, 0, 100);
      out.push({ id: String(p.id), tipo: "recuperacao" });
    } else if (plano.tipo === "atributo") {
      const teto = p.potential != null ? p.potential : 99;
      const antes = { overall: p.overall, atk: p.atk, def: p.def, phys: p.phys, at: p.at ? p.at.slice() : null };
      let ganho = 0, bloqueado = false;
      if (rng() < chanceDaIdade(p.age || 25)) {
        const r = atributos.aplicarGanho(p, plano.atributo, 1);
        if (r && r.depois > r.antes) ganho = 1;
        const desfazer = () => { Object.assign(p, { overall: antes.overall, atk: antes.atk, def: antes.def, phys: antes.phys }); if (antes.at) p.at = antes.at; ganho = 0; };
        const eixos = ["atk", "def", "phys"].filter((k) => (p[k] || 0) > (antes[k] || 0));
        // O derivado não passa do potencial.
        if (["overall", "atk", "def", "phys"].some((k) => p[k] > Math.max(teto, antes[k]))) desfazer();
        else if (rodadas != null && eixos.some((k) => seasonGainRoom(p, k, rodadas) < (p[k] - antes[k]))) { desfazer(); bloqueado = true; }
        else if (rodadas != null) for (const k of eixos) { p.seasonGain = p.seasonGain || {}; p.seasonGain[k] = (p.seasonGain[k] || 0) + (p[k] - antes[k]); }
      }
      out.push({ id: String(p.id), tipo: "atributo", atributo: plano.atributo, ganho, ...(bloqueado ? { bloqueado: true } : {}) });
    } else if (plano.tipo === "posicao") {
      const pos = posicaoDoPlano(plano);
      plano.semanas = (plano.semanas || 0) + 1;
      if (plano.semanas >= posicoes.semanasParaAprender(p.age)) {
        posicoes.aprender(p, pos);
        out.push({ id: String(p.id), tipo: "posicao", aprendeu: pos, semanas: plano.semanas });
      } else out.push({ id: String(p.id), tipo: "posicao", semanas: plano.semanas, total: posicoes.semanasParaAprender(p.age) });
    }
  }
  return out;
}
