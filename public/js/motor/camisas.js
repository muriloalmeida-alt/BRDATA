/* ===================================================================
   MOTOR — CAMISAS FIXAS (CAMPO-001, etapa 1, 03/12/2026)
   -------------------------------------------------------------------
   Cada atleta tem um número fixo no vínculo com o clube (NUM-01..05):
   inteiro positivo, único no elenco ativo do clube (titulares, reservas
   e base disponível), sem derivar de vaga, posição, ordem ou overall.

   Campos no jogador (todos opcionais; save antigo não tem):
     camisa            — o número no clube atual
     camisasAnteriores — { clubId: número } de vínculos passados (só em
                         quem já trocou de clube), para o retorno de
                         empréstimo recuperar a camisa antiga
     camisaOrigem      — número de origem (dado externo), quando houver

   Quem trocou de clube é percebido em memória: a última numeração guarda
   em que clube cada atleta estava (por carreira). As trocas acontecem na
   sessão e são gravadas em seguida; na carga, a numeração parte do save.
   Assim o save ganha só o número por atleta (medido: o clube por atleta
   passaria o teto de tamanho do save na carreira longa).

   `garantirCamisas(CAREER)` é idempotente: roda na carga, na migração do
   save, a cada gravação e antes de montar a partida. Quem já tem número
   válido no clube nunca é renumerado; quem chega recebe, nesta ordem: a
   camisa que já teve neste clube, a camisa que trouxe (ou a de origem), e
   o menor número livre (1 a 99; acima disso, segue de 100 em diante),
   sempre na ordem estável do ID persistente. Não lê DOM nem sorteia.
=================================================================== */

export const FAIXA_PREFERIDA = 99;

const valido = (n) => Number.isInteger(n) && n > 0;
const porId = (a, b) => { const x = String(a.id), y = String(b.id); return x < y ? -1 : x > y ? 1 : 0; };

/** Memória de "em que clube cada atleta foi numerado", por carreira. */
const memorias = new WeakMap();
export function memoriaDaCarreira(C) {
  let m = memorias.get(C);
  if (!m) { m = new Map(); memorias.set(C, m); }
  return m;
}

/** Atribui as camisas de um elenco (jogadores do mesmo clube). Altera os
 *  jogadores no lugar e devolve a lista. `memoria` (id → clube) percebe
 *  quem chegou de outro clube desde a última numeração. */
export function atribuirCamisas(lista, clubId, memoria = new Map()) {
  if (!Array.isArray(lista) || !lista.length) return lista;
  const clube = String(clubId);
  const ordem = [...lista].sort(porId);
  const usados = new Set();
  const definida = new Set();
  const definir = (p, n) => { p.camisa = n; usados.add(n); definida.add(p); };

  // Quem chegou de outro clube guarda a camisa de lá (retorno de empréstimo)
  // e leva o número como candidato (pode manter se estiver livre aqui).
  const trazida = new Map();
  for (const p of ordem) {
    const antes = memoria.get(String(p.id));
    if (antes !== undefined && antes !== clube) {
      if (valido(p.camisa)) {
        p.camisasAnteriores = { ...(p.camisasAnteriores || {}), [antes]: p.camisa };
        trazida.set(p, p.camisa);
      }
      delete p.camisa;
    }
  }
  // 1) Atribuição válida já persistida neste clube (repetida: fica com o
  //    menor ID; o outro é renumerado).
  for (const p of ordem) if (valido(p.camisa) && !usados.has(p.camisa)) definir(p, p.camisa);
  // 2) Volta a um clube onde já jogou: a camisa de antes, se livre.
  for (const p of ordem) {
    if (definida.has(p)) continue;
    const antes = p.camisasAnteriores && p.camisasAnteriores[clube];
    if (valido(antes) && !usados.has(antes)) definir(p, antes);
  }
  // 3) Número de origem ou trazido do clube anterior, se livre.
  for (const p of ordem) {
    if (definida.has(p)) continue;
    const cand = valido(p.camisaOrigem) ? p.camisaOrigem : trazida.get(p);
    if (valido(cand) && !usados.has(cand)) definir(p, cand);
  }
  // 4) Lacunas: o menor número livre, na ordem do ID.
  let prox = 1;
  for (const p of ordem) {
    if (definida.has(p)) continue;
    while (usados.has(prox)) prox++;
    definir(p, prox);
  }
  for (const p of ordem) {
    memoria.set(String(p.id), clube);
    // A camisa deste clube já está no jogador; não precisa ficar no histórico.
    if (p.camisasAnteriores && p.camisasAnteriores[clube] != null) {
      delete p.camisasAnteriores[clube];
      if (!Object.keys(p.camisasAnteriores).length) delete p.camisasAnteriores;
    }
  }
  return lista;
}

/** Numera todos os elencos da carreira: o seu (CAREER.squad, com a base) e
 *  os da CPU (leagueSquads + a base guardada em basesCpu). Idempotente. */
export function garantirCamisas(C) {
  if (!C || typeof C !== "object") return C;
  const mem = memoriaDaCarreira(C);
  const humano = C.clubId != null ? String(C.clubId) : null;
  if (Array.isArray(C.squad) && humano) atribuirCamisas(C.squad, humano, mem);
  const ls = C.leagueSquads || {};
  const bases = C.basesCpu || {};
  const ids = new Set([...Object.keys(ls), ...Object.keys(bases)]);
  for (const id of ids) {
    if (id === humano) continue;
    const pool = [...(Array.isArray(ls[id]) ? ls[id] : []), ...(Array.isArray(bases[id]) ? bases[id] : [])];
    atribuirCamisas(pool, id, mem);
  }
  return C;
}

/** Número escolhido pelo treinador (CAMPO-001, adendo de 03/12/2026): só
 *  no próprio elenco, de 1 a 99. Se outro atleta do elenco já usa o número,
 *  os dois trocam (ninguém fica sem camisa nem com número repetido). O
 *  número escolhido vale como qualquer camisa persistida: a numeração
 *  automática nunca o muda. */
export function trocarCamisa(lista, id, numero) {
  const n = Number(numero);
  if (!Number.isInteger(n) || n < 1 || n > FAIXA_PREFERIDA) return { ok: false, motivo: "numero-invalido" };
  const elenco = Array.isArray(lista) ? lista : [];
  const p = elenco.find((x) => String(x.id) === String(id));
  if (!p) return { ok: false, motivo: "jogador-invalido" };
  if (p.camisa === n) return { ok: true, camisa: n, trocadoCom: null };
  const dono = elenco.find((x) => x !== p && x.camisa === n) || null;
  const anterior = valido(p.camisa) ? p.camisa : null;
  p.camisa = n;
  if (dono) {
    if (anterior != null) dono.camisa = anterior;
    else delete dono.camisa; // sem número para dar: a numeração automática dá o menor livre
  }
  return { ok: true, camisa: n, trocadoCom: dono ? { id: dono.id, camisa: dono.camisa ?? null } : null };
}

/** Texto da camisa para a tela: o número, ou um marcador neutro quando o
 *  dado não permite atribuição confiável (nunca inventa por posição). */
export function rotuloCamisa(p) {
  return p && valido(p.camisa) ? String(p.camisa) : "–";
}
