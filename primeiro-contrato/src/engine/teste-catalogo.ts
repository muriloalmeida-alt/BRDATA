// Catálogo de teste: o snapshot publicado (lido do disco, só nos testes).
import { readFileSync } from "node:fs";
import type { DadosCompeticoes } from "./competicoes.ts";
import { indexarCatalogo, type Catalogo, type DadosElencos, type Snapshot } from "./catalogo.ts";

let cache: Catalogo | null = null;
export function catalogoDeTeste(): Catalogo {
  if (cache) return cache;
  const ativo = JSON.parse(readFileSync(new URL("../../public/catalogo/ativo.json", import.meta.url), "utf8"));
  const snap = JSON.parse(readFileSync(new URL(`../../public/catalogo/${ativo.arquivo}`, import.meta.url), "utf8")) as Snapshot;
  const ativoComp = JSON.parse(readFileSync(new URL("../../public/competicoes/ativo.json", import.meta.url), "utf8"));
  const comps = JSON.parse(readFileSync(new URL(`../../public/competicoes/${ativoComp.arquivo}`, import.meta.url), "utf8")) as DadosCompeticoes;
  const ativoEl = JSON.parse(readFileSync(new URL("../../public/elencos/ativo.json", import.meta.url), "utf8"));
  const elencos = JSON.parse(readFileSync(new URL(`../../public/elencos/${ativoEl.arquivo}`, import.meta.url), "utf8")) as DadosElencos;
  cache = indexarCatalogo(snap, comps, elencos);
  return cache;
}
