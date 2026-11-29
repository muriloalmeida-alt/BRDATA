// Catálogo de teste: o snapshot publicado (lido do disco, só nos testes).
import { readFileSync } from "node:fs";
import type { DadosCompeticoes } from "./competicoes.ts";
import { indexarCatalogo, type Catalogo, type Snapshot } from "./catalogo.ts";

let cache: Catalogo | null = null;
export function catalogoDeTeste(): Catalogo {
  if (cache) return cache;
  const ativo = JSON.parse(readFileSync(new URL("../../public/catalogo/ativo.json", import.meta.url), "utf8"));
  const snap = JSON.parse(readFileSync(new URL(`../../public/catalogo/${ativo.arquivo}`, import.meta.url), "utf8")) as Snapshot;
  const ativoComp = JSON.parse(readFileSync(new URL("../../public/competicoes/ativo.json", import.meta.url), "utf8"));
  const comps = JSON.parse(readFileSync(new URL(`../../public/competicoes/${ativoComp.arquivo}`, import.meta.url), "utf8")) as DadosCompeticoes;
  cache = indexarCatalogo(snap, comps);
  return cache;
}
