/* ===================================================================
   MOTOR — PROMESSA DE MINUTOS COM PRAZO (SEMANA-001, R09, 16/12/2026)
   -------------------------------------------------------------------
   A conversa "Prometer mais chances" (clube.applyTalkEffect) passa a
   deixar um compromisso com prazo: o atleta entra em campo em pelo menos
   3 dos próximos 5 jogos da liga (rodadas). Cumprida: moral +6. Quebrada
   (prazo passou ou a temporada virou sem cumprir): moral −15 e a
   insatisfação volta a contar. Cada desfecho fica no histórico da
   carreira (até 20) e vira notificação.
   Puro: recebe a carreira e devolve o que aconteceu.
=================================================================== */
export const PROMESSA = { jogos: 3, prazo: 5, moralCumprida: 6, moralQuebrada: -15, historicoMax: 20 };

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function prometerMinutos(p, { rodada, temporada }) {
  p.promessaMinutos = { jogos: PROMESSA.jogos, desde: rodada, ate: rodada + PROMESSA.prazo, apps0: p.appsSeason || 0, temporada };
  return p.promessaMinutos;
}

export function progresso(p) {
  const pm = p && p.promessaMinutos;
  if (!pm) return null;
  return { feitos: Math.max(0, (p.appsSeason || 0) - pm.apps0), jogos: pm.jogos, ate: pm.ate };
}

// Devolve [{ id, nome, resultado: "cumprida" | "quebrada" }].
export function avaliar(CAREER) {
  const out = [];
  for (const p of CAREER.squad || []) {
    const pm = p.promessaMinutos;
    if (!pm) continue;
    const mesma = pm.temporada === CAREER.seasonYear;
    const feitos = mesma ? (p.appsSeason || 0) - pm.apps0 : 0;
    let resultado = null;
    if (mesma && feitos >= pm.jogos) resultado = "cumprida";
    else if (!mesma || CAREER.currentRound > pm.ate) resultado = "quebrada";
    if (!resultado) continue;
    const m = p.morale == null ? 70 : p.morale;
    p.morale = clamp(m + (resultado === "cumprida" ? PROMESSA.moralCumprida : PROMESSA.moralQuebrada), 0, 100);
    p.moraleTrend = resultado === "cumprida" ? "subindo" : "caindo";
    p.moraleReason = resultado === "cumprida" ? "Promessa de minutos cumprida" : "Promessa de minutos quebrada";
    delete p.promessaMinutos;
    const h = { id: String(p.id), nome: p.name, resultado, rodada: CAREER.currentRound, temporada: CAREER.seasonYear };
    CAREER.promessasHistorico = [h, ...(CAREER.promessasHistorico || [])].slice(0, PROMESSA.historicoMax);
    out.push(h);
  }
  return out;
}
