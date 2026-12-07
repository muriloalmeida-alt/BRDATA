/* ===================================================================
   MOTOR — CONFIGURAÇÃO DO MUNDO DA CARREIRA (ONBOARDING-001, 07/12/2026)
   -------------------------------------------------------------------
   O técnico escolhe, ao criar a carreira, os países e as ligas que ficam
   no Mercado e as copas que o clube dele disputa. Regras em
   docs/HANDOFF_CLAUDE.md (O1–O13; decisão 5: a escolha de países muda só o
   Mercado, o resto do jogo segue igual).

   Save: CAREER.mundoConfig = { formato, ligas: [ids], copas: { id: bool } }.
   Saves sem o campo (anteriores) seguem como antes: todo o mundo no Mercado
   e todas as copas.
=================================================================== */

export const FORMATO_MUNDO_CONFIG = 1;
// Copas que o técnico pode deixar de disputar (ids estáveis).
export const COPAS = ["copa_brasil", "LIB", "SUD", "UCL", "UEL", "UECL"];

const S = (x) => String(x);

export function configDoMundo(CAREER) {
  const c = CAREER && CAREER.mundoConfig;
  return c && Array.isArray(c.ligas) ? c : null;
}

// A liga está no Mercado (sem configuração: todas).
export function ligaNoMercado(CAREER, liga) {
  const c = configDoMundo(CAREER);
  return !c || c.ligas.includes(S(liga));
}

// O clube do técnico disputa a copa (sem configuração: todas).
export function copaLigada(CAREER, copa) {
  const c = configDoMundo(CAREER);
  return !c || !c.copas || c.copas[copa] !== false;
}

// Configuração limpa (ids conhecidos, sem repetição) ou null se inválida.
// conhecidas = Set dos ids de liga do catálogo.
export function normalizarConfig(entrada, conhecidas) {
  if (!entrada || !Array.isArray(entrada.ligas)) return null;
  const ligas = [...new Set(entrada.ligas.map(S))].filter((l) => conhecidas.has(l));
  if (!ligas.length || ligas.length !== new Set(entrada.ligas.map(S)).size) return null;
  const copas = {};
  for (const id of COPAS) copas[id] = !(entrada.copas && entrada.copas[id] === false);
  return { formato: FORMATO_MUNDO_CONFIG, ligas, copas };
}

// Contagem da população do Mercado a partir dos elencos crus (a mesma regra
// do construtor: os primeiros `max` atletas do clube e, faltando, gerados até
// `min`). clubes = [{ id, liga }]; elencos(liga) -> { [clubId]: raw[] };
// limites(liga) -> [min, max]. Cada atleta real conta uma vez.
export async function contarPopulacao({ clubes, elencos, limites, excluir }) {
  const reais = new Set();
  let gerados = 0;
  const porLiga = new Map();
  for (const c of clubes) {
    if (excluir != null && S(c.id) === S(excluir)) continue;
    if (!porLiga.has(c.liga)) porLiga.set(c.liga, await elencos(c.liga));
    const raw = (porLiga.get(c.liga) || {})[S(c.id)] || [];
    const [min, max] = limites(c.liga);
    const usados = raw.slice(0, max);
    usados.forEach((p) => reais.add(S(p.id)));
    gerados += Math.max(0, min - usados.length);
  }
  return reais.size + gerados;
}
