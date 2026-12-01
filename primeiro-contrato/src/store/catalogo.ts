// Carregamento do catálogo publicado (PC-001). O ponteiro `ativo.json` indica a
// versão vigente; versões antigas continuam publicadas para saves antigos.
import { indexarCatalogo, type Catalogo, type DadosElencos, type Snapshot } from "../engine/catalogo.ts";
import type { DadosCompeticoes } from "../engine/competicoes.ts";

const BASE = `${import.meta.env.BASE_URL}catalogo/`;
const BASE_COMP = `${import.meta.env.BASE_URL}competicoes/`;
const BASE_EL = `${import.meta.env.BASE_URL}elencos/`;
const cache = new Map<string, Promise<Catalogo>>();
let competicoes: Promise<DadosCompeticoes | null> | null = null;
let elencos: Promise<DadosElencos | null> | null = null;

/** Regulamentos confirmados (PC-004). Sem o arquivo, as temporadas seguem
 *  simplificadas: a carreira nunca trava por isso. */
function competicoesAtivas(): Promise<DadosCompeticoes | null> {
  if (!competicoes) {
    competicoes = (async () => {
      try {
        const p = await fetch(BASE_COMP + "ativo.json", { cache: "no-cache" });
        if (!p.ok) return null;
        const { arquivo } = (await p.json()) as { arquivo: string };
        const r = await fetch(BASE_COMP + arquivo, { cache: "force-cache" });
        return r.ok ? ((await r.json()) as DadosCompeticoes) : null;
      } catch {
        return null;
      }
    })();
    competicoes.then((x) => { if (!x) competicoes = null; });
  }
  return competicoes;
}

/** Elencos reais (PC-009). Sem o arquivo, os concorrentes seguem gerados. */
function elencosAtivos(): Promise<DadosElencos | null> {
  if (!elencos) {
    elencos = (async () => {
      try {
        const p = await fetch(BASE_EL + "ativo.json", { cache: "no-cache" });
        if (!p.ok) return null;
        const { arquivo } = (await p.json()) as { arquivo: string };
        const r = await fetch(BASE_EL + arquivo, { cache: "force-cache" });
        return r.ok ? ((await r.json()) as DadosElencos) : null;
      } catch {
        return null;
      }
    })();
    elencos.then((x) => { if (!x) elencos = null; });
  }
  return elencos;
}

async function baixar(arquivo: string): Promise<Catalogo> {
  const [r, comps, els] = await Promise.all([fetch(BASE + arquivo, { cache: "force-cache" }), competicoesAtivas(), elencosAtivos()]);
  if (!r.ok) throw new Error(`catálogo ${arquivo}: HTTP ${r.status}`);
  return indexarCatalogo((await r.json()) as Snapshot, comps, els);
}

export async function catalogoAtivo(): Promise<Catalogo> {
  const r = await fetch(BASE + "ativo.json", { cache: "no-cache" });
  if (!r.ok) throw new Error(`ponteiro do catálogo: HTTP ${r.status}`);
  const { arquivo } = (await r.json()) as { versao: string; arquivo: string };
  if (!cache.has(arquivo)) cache.set(arquivo, baixar(arquivo).catch((e) => { cache.delete(arquivo); throw e; }));
  return cache.get(arquivo)!;
}

/** Catálogo da versão do save; se não existir mais, o ativo (o save guarda
 *  cópias dos nomes e continua legível). */
export async function catalogoDoSave(versao: string): Promise<Catalogo> {
  const arquivo = `${versao}.json`;
  if (!cache.has(arquivo)) cache.set(arquivo, baixar(arquivo).catch((e) => { cache.delete(arquivo); throw e; }));
  try { return await cache.get(arquivo)!; } catch { return catalogoAtivo(); }
}
