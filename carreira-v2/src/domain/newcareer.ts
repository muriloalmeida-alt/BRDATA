// ONBOARDING-001 (07/12/2026): o rascunho da nova carreira em 5 etapas
// (Países → Ligas → Competições → Clube e treinador → Revisão). Funções
// puras: o motor decide (opcoesDoNovoSave, contagemDoMercado, previaDoClube,
// criarCarreira). Regras O1–O13 em docs/HANDOFF_CLAUDE.md; decisão 5: os
// países e as ligas escolhidos mudam só o Mercado.

export interface NewLeague { id: string; nome: string; divisao: number; clubes: number }
export interface NewCountry { codigo: string; nome: string; regiao: string; ligas: NewLeague[] }
// `so`: "BR" (só com clube brasileiro) ou a região do clube que disputa.
export interface NewCup { id: string; nome: string; criterio: string; so: string }
export interface NewOptions { paises: NewCountry[]; copas: NewCup[] }

export interface Draft {
  paises: string[];
  ligas: string[];
  copas: Record<string, boolean>;
  clube: { id: string; liga: string; nome: string; sigla: string | null; escudo: string | null } | null;
  nome: string;
}
export const EMPTY_DRAFT: Draft = { paises: [], ligas: [], copas: {}, clube: null, nome: "" };

export const STEPS = [
  { n: 1, path: "", title: "Países" },
  { n: 2, path: "/ligas", title: "Ligas" },
  { n: 3, path: "/competicoes", title: "Competições" },
  { n: 4, path: "/clube", title: "Clube e treinador" },
  { n: 5, path: "/revisao", title: "Revisão" },
] as const;

export const REGION: Record<string, string> = { america_sul: "América do Sul", europa: "Europa" };
export const regionName = (r: string) => REGION[r] || r;

// Países agrupados por região (ordem do catálogo; o Brasil primeiro).
export function byRegion(op: NewOptions): { regiao: string; nome: string; paises: NewCountry[] }[] {
  const out: { regiao: string; nome: string; paises: NewCountry[] }[] = [];
  for (const p of op.paises) {
    let g = out.find((x) => x.regiao === p.regiao);
    if (!g) out.push((g = { regiao: p.regiao, nome: regionName(p.regiao), paises: [] }));
    g.paises.push(p);
  }
  return out;
}

export const countryOf = (op: NewOptions, liga: string) => op.paises.find((p) => p.ligas.some((l) => l.id === liga)) || null;
export const leagueOf = (op: NewOptions, liga: string) => op.paises.flatMap((p) => p.ligas).find((l) => l.id === liga) || null;

// Liga/desliga um país. Ao entrar, a 1ª divisão vem marcada; ao sair, as
// ligas dele saem (e o clube, se era de lá).
export function toggleCountry(op: NewOptions, d: Draft, codigo: string): Draft {
  const p = op.paises.find((x) => x.codigo === codigo);
  if (!p) return d;
  if (d.paises.includes(codigo)) {
    const fora = new Set(p.ligas.map((l) => l.id));
    return { ...d, paises: d.paises.filter((x) => x !== codigo), ligas: d.ligas.filter((l) => !fora.has(l)), clube: d.clube && fora.has(d.clube.liga) ? null : d.clube };
  }
  const primeira = p.ligas.slice().sort((a, b) => a.divisao - b.divisao)[0];
  return { ...d, paises: [...d.paises, codigo], ligas: primeira && !d.ligas.includes(primeira.id) ? [...d.ligas, primeira.id] : d.ligas };
}

// Liga/desliga uma liga (o clube sai se era dela).
export function toggleLeague(d: Draft, liga: string): Draft {
  if (d.ligas.includes(liga)) return { ...d, ligas: d.ligas.filter((x) => x !== liga), clube: d.clube && d.clube.liga === liga ? null : d.clube };
  return { ...d, ligas: [...d.ligas, liga] };
}

// Ligas escolhidas na ordem do catálogo (país, divisão).
export function orderedLeagues(op: NewOptions, d: Draft): string[] {
  return op.paises.flatMap((p) => p.ligas.map((l) => l.id)).filter((id) => d.ligas.includes(id));
}

// Clubes de quantas ligas (para "N divisões · M clubes" na etapa 1).
export function countrySummary(p: NewCountry): string {
  const clubes = p.ligas.reduce((s, l) => s + (l.clubes || 0), 0);
  return `${p.ligas.length} ${p.ligas.length === 1 ? "divisão" : "divisões"} · ${clubes} clubes`;
}
export function selectionSummary(op: NewOptions, d: Draft): string {
  const ligas = orderedLeagues(op, d).map((id) => leagueOf(op, id)).filter(Boolean) as NewLeague[];
  const clubes = ligas.reduce((s, l) => s + (l.clubes || 0), 0);
  return `${d.paises.length} ${d.paises.length === 1 ? "país" : "países"} · ${ligas.length} ${ligas.length === 1 ? "divisão" : "divisões"} · ${clubes} clubes`;
}

// Validação por etapa: null = pode seguir; texto = o que falta.
export function stepProblem(op: NewOptions, d: Draft, n: number): string | null {
  if (n >= 1 && !d.paises.length) return "Escolha ao menos um país.";
  if (n >= 2) {
    const sem = d.paises.map((c) => op.paises.find((p) => p.codigo === c)).filter((p) => p && !p.ligas.some((l) => d.ligas.includes(l.id)));
    if (sem.length) return `Escolha ao menos uma divisão de ${sem.map((p) => p!.nome).join(", ")}.`;
  }
  if (n >= 4) {
    if (!d.clube || !d.ligas.includes(d.clube.liga)) return "Escolha o seu clube.";
    if (!d.nome.trim()) return "Informe o nome do treinador.";
  }
  return null;
}
// A primeira etapa que ainda falta (para não abrir uma etapa adiante sem as anteriores).
export function firstOpenStep(op: NewOptions, d: Draft, upTo: number): number {
  for (let n = 1; n < upTo; n++) if (stepProblem(op, d, n)) return n;
  return upTo;
}

// As copas: ligadas por padrão. Uma copa que não se aplica ao clube
// escolhido (Copa do Brasil sem clube brasileiro; continental de outra
// região) aparece como "não se aplica".
export const cupOn = (d: Draft, id: string) => d.copas[id] !== false;
export function cupApplies(op: NewOptions, d: Draft, cup: NewCup): boolean | null {
  if (!d.clube) return null;
  const p = countryOf(op, d.clube.liga);
  if (!p) return null;
  return cup.so === "BR" ? p.codigo === "BR" : cup.so === p.regiao;
}

// A configuração gravada (só ligas e copas: O8).
export function configOf(op: NewOptions, d: Draft) {
  return { ligas: orderedLeagues(op, d), copas: Object.fromEntries(op.copas.map((c) => [c.id, cupOn(d, c.id)])) };
}

// Rascunho lido de fora (armazenamento): só o que ainda existe no catálogo.
export function cleanDraft(op: NewOptions, raw: unknown): Draft {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Draft>;
  const paises = Array.isArray(r.paises) ? r.paises.filter((c) => op.paises.some((p) => p.codigo === c)) : [];
  const validas = new Set(op.paises.filter((p) => paises.includes(p.codigo)).flatMap((p) => p.ligas.map((l) => l.id)));
  const ligas = Array.isArray(r.ligas) ? [...new Set(r.ligas.filter((l) => validas.has(l)))] : [];
  const copas = r.copas && typeof r.copas === "object" ? Object.fromEntries(Object.entries(r.copas).filter(([k, v]) => op.copas.some((c) => c.id === k) && typeof v === "boolean")) : {};
  const c = r.clube;
  const clube = c && typeof c === "object" && typeof c.id === "string" && typeof c.liga === "string" && ligas.includes(c.liga) ? { id: c.id, liga: c.liga, nome: String(c.nome || ""), sigla: c.sigla ?? null, escudo: c.escudo ?? null } : null;
  return { paises, ligas, copas, clube, nome: typeof r.nome === "string" ? r.nome : "" };
}

// Número no formato da revisão ("12.345").
export const countLabel = (n: number) => n.toLocaleString("pt-BR");
