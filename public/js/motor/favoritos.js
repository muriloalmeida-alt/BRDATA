/* ===================================================================
   MOTOR — Favoritos (FAVORITOS-001, 06/12/2026)
   -------------------------------------------------------------------
   Pedido do Murilo: "Permitir colocar jogadores como Favoritos para
   permitir filtro". Regras F1–F7 aprovadas em 06/12
   (docs/HANDOFF_CLAUDE.md). Só organização do técnico: nenhuma regra do
   jogo muda e a CPU não usa.

   - F4 O favorito segue o jogador (pelo id): mudou de clube, inclusive
     para o seu, continua. Quem não está mais no mundo do jogo (nenhum
     elenco) sai da lista quando o técnico marca outro.
   - F5 Até FAVORITOS_MAX.
   Save: CAREER.favoritos (lista de ids, opcional; sem ela, nenhum).
=================================================================== */

export const FAVORITOS_MAX = 50;

function idsNoMundo(CAREER) {
  const ids = new Set((CAREER.squad || []).map((p) => String(p.id)));
  for (const sq of Object.values(CAREER.leagueSquads || {})) for (const p of sq || []) ids.add(String(p.id));
  return ids;
}

export function lista(CAREER) { return Array.isArray(CAREER && CAREER.favoritos) ? CAREER.favoritos : []; }
export function ehFavorito(CAREER, id) { return lista(CAREER).includes(String(id)); }

// Liga/desliga. Devolve { ok, favorito, total } ou { ok: false, motivo }.
export function alternar(CAREER, id, ligar) {
  const s = String(id == null ? "" : id);
  const mundo = idsNoMundo(CAREER);
  if (!s || !mundo.has(s)) return { ok: false, motivo: "jogador-invalido" };
  let atual = lista(CAREER).filter((x) => mundo.has(x));
  const on = ligar == null ? !atual.includes(s) : !!ligar;
  if (on && !atual.includes(s)) {
    if (atual.length >= FAVORITOS_MAX) { CAREER.favoritos = atual; return { ok: false, motivo: "limite", total: atual.length }; }
    atual = [...atual, s];
  } else if (!on) atual = atual.filter((x) => x !== s);
  CAREER.favoritos = atual;
  return { ok: true, favorito: on, total: atual.length };
}
