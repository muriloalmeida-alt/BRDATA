// Competições com regulamento confirmado (PC-004). Cada edição (liga + ano)
// tem calendário, participantes e regulamento próprios e é inteira
// determinística pela semente: os jogos de todos os clubes são simulados de
// uma vez, e a tela, a tabela, a chave e os títulos leem o mesmo registro.
//
// Regras reaproveitadas do Touchline (módulos puros de public/js/motor):
// - relogio.js: agenda da temporada de referência (pacote) e das seguintes;
// - formatos.js: roteiros sul-americanos (zonas, grupos, mata-mata, finais,
//   prorrogação e pênaltis);
// - desempate.js: critérios oficiais de desempate das ligas europeias.
// Ligas sem regulamento confirmado no arquivo de competições (Brasil,
// terceiras divisões) seguem com a temporada simplificada, sem título.
import type { Catalogo } from "./catalogo.ts";
import { lambdas, placar } from "./calendario.ts";
import { rngFrom, type Rng } from "./rng.ts";
import * as Fo from "../../../public/js/motor/formatos.js";
import * as Rel from "../../../public/js/motor/relogio.js";
import { classificar, opcoesDaLiga } from "../../../public/js/motor/desempate.js";
import { generateAllRounds } from "../../../public/js/motor/calendario.js";
import { forcaClube } from "./catalogo.ts";

export type Competicao = {
  id: string;
  nome: string;
  pais: string;
  regiao: "europa" | "america_sul" | "brasil";
  divisao: number;
  clubes: number;
  formato: string | null;
  temporada: { chave: string; anoInicial: number; anoFinal: number; anoCivil: boolean };
  pontos: { win: number; draw: number; loss: number };
  regras: Record<string, unknown>;
  mediaGolsPorTime: number;
  fontes: { regulamento: string[]; calendario: string[] };
  grupos: Record<string, string[]> | null;
  partidas: Array<[string, number, string, string, string]>;
};

export type DadosCompeticoes = {
  versao: string;
  geradoEm: string;
  fonte: string;
  perfisDesempate: Record<string, string[]>;
  competicoes: Record<string, Competicao>;
};

export type JogoEdicao = {
  id: string; fase: string; rodada: number; data: string; casa: string; fora: string;
  gh: number; ga: number; grupo?: string | null; conf?: string; perna?: number; neutro?: boolean;
  extra?: { prorrogacao?: { gh: number; ga: number }; penaltis?: string } | null;
};

export type Confronto = {
  id: string; etapa: string; a: string; b: string; pernas: number;
  placares: Array<{ casa: string; fora: string; gh: number; ga: number }>;
  vencedor: string | null; como: string | null;
};

export type Titulo = { torneio: string; nome: string; campeao: string; fases: string[] };

export type Edicao = {
  id: string; // `${ligaId}:${rotulo}`
  ligaId: string;
  ano: number;
  rotulo: string; // "2027" ou "2027-28"
  nome: string;
  regiao: Competicao["regiao"];
  participantes: string[];
  jogos: JogoEdicao[];
  confrontos: Confronto[];
  grupos: Record<string, string[]> | null;
  titulos: Titulo[];
  fontes: Competicao["fontes"];
  sobem: string[]; // acesso pela tabela (Brasil)
  descem: string[];
};

export function competicaoDa(cat: Catalogo, ligaId: string): Competicao | null {
  return cat.competicoes?.competicoes[ligaId] ?? null;
}

export function rotuloTemporada(comp: Competicao, ano: number): string {
  return comp.temporada.anoCivil ? String(ano) : `${ano}-${String(ano + 1).slice(2)}`;
}

/** Fases de zonas (tabela por zona com todos os jogos do clube na fase,
 *  inclusive interzonais), como em formatos.js. */
const ZONAIS: Record<string, string[]> = {
  arg_liga_profesional: ["Apertura", "Clausura"],
  arg_primera_nacional: ["Fase Regular"],
  uru_segunda: ["Competencia"],
};

/** Títulos oficiais por chave de campeão do roteiro (formatos.js). A tabela
 *  anual e o líder anual não são títulos. */
const TITULOS: Record<string, (nomeLiga: string) => string> = {
  campeonato: (n) => n,
  Apertura: () => "Torneo Apertura",
  Clausura: () => "Torneo Clausura",
  Intermedio: () => "Torneo Intermedio",
  Competencia: () => "Torneo Competencia",
  uruguaio: () => "Campeonato Uruguaio",
};

function embaralhar<T>(xs: readonly T[], r: Rng): T[] {
  return xs.map((x) => ({ x, s: r.next() })).sort((a, b) => a.s - b.s).map((y) => y.x);
}

type Sim = {
  jogar: (j: { id: string; casa: string; fora: string }) => { gh: number; ga: number };
  prorrogacao: (p: { casa: string; fora: string }) => { gh: number; ga: number };
  penaltis: (p: { casa: string; fora: string }) => string;
};

function simulador(cat: Catalogo, semente: string, ligaId: string, ano: number): Sim {
  const dec = rngFrom(semente, "edicao-decisao", ligaId, ano);
  return {
    jogar: (j) => {
      const x = placar(cat, { mandante: j.casa, visitante: j.fora }, rngFrom(semente, "edicao", ligaId, ano, j.id));
      return { gh: x.golsMandante, ga: x.golsVisitante };
    },
    prorrogacao: (p) => {
      const x = placar(cat, { mandante: p.casa, visitante: p.fora }, dec, 1 / 3);
      return { gh: x.golsMandante, ga: x.golsVisitante };
    },
    penaltis: (p) => {
      const [lc, lf] = lambdas(cat, { mandante: p.casa, visitante: p.fora });
      return dec.next() < 0.5 + Math.max(-0.1, Math.min(0.1, (lc - lf) / 10)) ? p.casa : p.fora;
    },
  };
}

const cache = new Map<string, Edicao>();

/** Edição da liga no ano da carreira (null = sem regulamento confirmado). */
export function edicaoDa(cat: Catalogo, semente: string, ligaId: string, ano: number): Edicao | null {
  const comp = competicaoDa(cat, ligaId);
  if (!comp) return null;
  const chave = `${cat.competicoes!.versao}|${semente}|${ligaId}|${ano}`;
  const pronta = cache.get(chave);
  if (pronta) return pronta;
  const ed = montarEdicao(cat, comp, semente, ano);
  if (cache.size > 64) cache.clear();
  cache.set(chave, ed);
  return ed;
}

// ─────────────────────────────── Brasil ───────────────────────────────

export const SERIES_BR = ["brasileirao", "serie_b", "serie_c", "serie_d"] as const;
type Piramide = { series: Record<string, string[]>; fora: string[] };
const piramides = new Map<string, Piramide>();
const porForca = (cat: Catalogo, ids: string[]) => ids.slice().sort((a, b) => forcaClube(cat, b) - forcaClube(cat, a) || a.localeCompare(b));

/**
 * Participantes das Séries A–D no ano. Primeira temporada: a inscrição do
 * catálogo (Série D: os 20 clubes mais fortes dos 40 do catálogo). Depois,
 * 4 sobem e 4 descem pela tabela final do ano anterior; os 4 últimos da D
 * saem e entram os 4 mais fortes de fora. Determinístico pela semente.
 */
export function piramideBrasil(cat: Catalogo, semente: string, ano: number): Piramide {
  const base = competicaoDa(cat, "brasileirao")!.temporada.anoInicial;
  const chave = `${cat.competicoes!.versao}|${semente}|${Math.max(ano, base)}`;
  const pronta = piramides.get(chave);
  if (pronta) return pronta;
  let p: Piramide;
  if (ano <= base) {
    const d = porForca(cat, cat.clubesDaLiga("serie_d").map((c) => c.id));
    p = {
      series: { brasileirao: cat.clubesDaLiga("brasileirao").map((c) => c.id), serie_b: cat.clubesDaLiga("serie_b").map((c) => c.id), serie_c: cat.clubesDaLiga("serie_c").map((c) => c.id), serie_d: d.slice(0, 20) },
      fora: d.slice(20),
    };
  } else {
    const ant = piramideBrasil(cat, semente, ano - 1);
    const eds = SERIES_BR.map((l) => edicaoDa(cat, semente, l, ano - 1)!);
    const [a, b, cc, d] = eds;
    const tira = (ids: string[], ...grupos: string[][]) => ids.filter((x) => !grupos.some((g) => g.includes(x)));
    const entram = porForca(cat, ant.fora).slice(0, d.descem.length);
    p = {
      series: {
        brasileirao: [...tira(ant.series.brasileirao, a.descem), ...b.sobem],
        serie_b: [...tira(ant.series.serie_b, b.sobem, b.descem), ...a.descem, ...cc.sobem],
        serie_c: [...tira(ant.series.serie_c, cc.sobem, cc.descem), ...b.descem, ...d.sobem],
        serie_d: [...tira(ant.series.serie_d, d.sobem, d.descem), ...cc.descem, ...entram],
      },
      fora: [...tira(ant.fora, entram), ...d.descem],
    };
  }
  if (piramides.size > 64) piramides.clear();
  piramides.set(chave, p);
  return p;
}

/** Liga do clube no ano (Brasil: pela pirâmide; demais: inscrição do catálogo). */
export function ligaDoClubeNoAno(cat: Catalogo, semente: string, clubeId: string, ano: number): string {
  const c = cat.clube(clubeId);
  if (!c) return "";
  if (!(SERIES_BR as readonly string[]).includes(c.ligaId) || !competicaoDa(cat, "brasileirao")) return c.ligaId;
  const p = piramideBrasil(cat, semente, ano);
  return SERIES_BR.find((l) => p.series[l].includes(clubeId)) ?? "serie_d";
}

/** Domingos a partir do primeiro de abril: uma rodada por semana. */
function datasBrasil(ano: number, n: number): string[] {
  const abr = Date.UTC(ano, 3, 1);
  const dom = abr + ((7 - new Date(abr).getUTCDay()) % 7) * 86400000;
  return Array.from({ length: n }, (_, i) => new Date(dom + i * 7 * 86400000).toISOString().slice(0, 10));
}

function montarEdicao(cat: Catalogo, comp: Competicao, semente: string, ano: number): Edicao {
  const ligaId = comp.id;
  const clubes = comp.regiao === "brasil" ? piramideBrasil(cat, semente, ano).series[ligaId].slice() : cat.clubesDaLiga(ligaId).map((c) => c.id);
  if (comp.regiao === "brasil") return edicaoPontosCorridos(cat, comp, semente, ano, clubes);
  const k = ano - comp.temporada.anoInicial;
  const pacote = Rel.agendaDoPacote(comp.partidas);
  let grupos = comp.grupos;
  let agenda = pacote;
  if (k >= 1) {
    // Temporadas seguintes: as semanas da temporada de referência, com os
    // confrontos gerados (ordem dos clubes sorteada pela semente da carreira).
    const r = rngFrom(semente, "edicao-ordem", ligaId, ano);
    if (grupos) grupos = Object.fromEntries(Object.entries(grupos).map(([g, ids]) => [g, embaralhar(ids, r)]));
    const fases = [...new Set(comp.partidas.map((p) => p[0]))];
    const confrontos = comp.regiao === "europa" ? undefined : Fo.geradorDeConfrontos(ligaId, grupos);
    agenda = Rel.agendaGerada({ agendaModelo: pacote, anos: k, clubes: embaralhar(clubes, r), fases, confrontos });
  }
  const fixos = ([...agenda.values()] as Array<Array<{ fase: string; rodada: number; data: string; casa: string; fora: string }>>).flat();
  const sim = simulador(cat, semente, ligaId, ano);
  const rotulo = rotuloTemporada(comp, ano);
  const base = { id: `${ligaId}:${rotulo}`, ligaId, ano, rotulo, nome: comp.nome, regiao: comp.regiao, participantes: clubes, fontes: comp.fontes, sobem: [], descem: [] };
  if (comp.regiao === "europa") {
    const jogos: JogoEdicao[] = fixos.map((j, i) => {
      const id = `${ligaId}:${i + 1}`;
      return { id, fase: j.fase, rodada: j.rodada, data: j.data, casa: String(j.casa), fora: String(j.fora), ...sim.jogar({ id, casa: String(j.casa), fora: String(j.fora) }) };
    });
    const ed: Edicao = { ...base, jogos, confrontos: [], grupos: null, titulos: [] };
    const final = tabelaLiga(cat, ed, null);
    ed.titulos = [{ torneio: "campeonato", nome: comp.nome, campeao: final[0].clubeId, fases: [...new Set(jogos.map((j) => j.fase))] }];
    return ed;
  }
  const plano = Fo.montarTemporada({
    comp, ano, clubes, grupos, jogosFixos: fixos, historico: {}, reservas: [], chave: `${semente}:${ligaId}:${ano}`,
  });
  jogarTudo(plano, sim);
  const jogos = (plano.jogos as JogoEdicao[]).map((j) => ({ ...j, casa: String(j.casa), fora: String(j.fora) }));
  const fasesTodas = [...new Set(jogos.map((j) => j.fase))];
  const titulos: Titulo[] = [];
  for (const [chaveTitulo, campeao] of Object.entries(plano.resultado!.campeoes as Record<string, string | null>)) {
    const nome = TITULOS[chaveTitulo];
    if (!nome || campeao == null) continue;
    const prefixo = chaveTitulo === "campeonato" || chaveTitulo === "uruguaio" ? null : chaveTitulo;
    titulos.push({ torneio: chaveTitulo, nome: nome(comp.nome), campeao: String(campeao), fases: prefixo ? fasesTodas.filter((f) => f === prefixo || f.startsWith(prefixo + "-")) : fasesTodas });
  }
  return {
    ...base, jogos, grupos, sobem: [], descem: [],
    confrontos: (plano.confrontos as Confronto[]).map((c) => ({ id: c.id, etapa: c.etapa, a: String(c.a), b: String(c.b), pernas: c.pernas, placares: c.placares, vencedor: c.vencedor == null ? null : String(c.vencedor), como: c.como })),
    titulos,
  };
}

/** Joga a edição inteira na mesma ordem de formatos.jogarTudo (data, depois
 *  número do jogo), com uma busca linear em vez de ordenar a lista a cada
 *  jogo (o custo no celular cai de ~0,8 s para dezenas de ms). */
type Plano = ReturnType<typeof Fo.montarTemporada>;

function jogarTudo(plano: Plano, sim: Sim) {
  const num = (id: string) => Number(id.slice(id.lastIndexOf(":") + 1));
  for (let guarda = 0; guarda < 5000 && !Fo.concluida(plano); guarda++) {
    let melhor: Plano["jogos"][number] | null = null;
    for (const j of plano.jogos) {
      if (j.gh != null) continue;
      if (!melhor || j.data < melhor.data || (j.data === melhor.data && num(j.id) < num(melhor.id))) melhor = j;
    }
    if (!melhor) throw new Error(`competições: ${plano.liga} parou sem resultado`);
    Fo.registrarJogo(plano, melhor.id, sim.jogar(melhor as unknown as { id: string; casa: string; fora: string }), sim as unknown as Parameters<typeof Fo.registrarJogo>[3]);
  }
  if (!Fo.concluida(plano)) throw new Error(`competições: ${plano.liga} não termina`);
}

/** Jogos do clube na edição, na ordem do calendário. */
export function jogosDoClube(ed: Edicao, clubeId: string): JogoEdicao[] {
  return ed.jogos.filter((j) => j.casa === clubeId || j.fora === clubeId)
    .sort((a, b) => (a.data < b.data ? -1 : a.data > b.data ? 1 : 0) || a.id.localeCompare(b.id, "en", { numeric: true }));
}

// ─────────────────────────────── tabelas e chave ───────────────────────────────

export type LinhaEdicao = { clubeId: string; j: number; v: number; e: number; d: number; gp: number; gc: number; pts: number };
export type TabelaEdicao = { titulo: string; fase: string; linhas: LinhaEdicao[] };

const PERFIL_SUL = ["goalDifference", "goalsFor", "fairPlay", "drawLots"];

function somar(ids: string[], jogos: JogoEdicao[], soEntre: boolean) {
  const set = new Set(ids);
  const t = new Map(ids.map((id) => [id, { id, j: 0, v: 0, e: 0, d: 0, gp: 0, gc: 0, pts: 0 }]));
  const resultados: Array<{ home: string; away: string; gh: number; ga: number }> = [];
  for (const j of jogos) {
    if (soEntre ? !(set.has(j.casa) && set.has(j.fora)) : !(set.has(j.casa) || set.has(j.fora))) continue;
    resultados.push({ home: j.casa, away: j.fora, gh: j.gh, ga: j.ga });
    for (const [id, gp, gc] of [[j.casa, j.gh, j.ga], [j.fora, j.ga, j.gh]] as const) {
      const L = t.get(id);
      if (!L) continue;
      L.j++; L.gp += gp; L.gc += gc;
      if (gp > gc) { L.v++; L.pts += 3; } else if (gp === gc) { L.e++; L.pts++; } else L.d++;
    }
  }
  return { linhas: [...t.values()], resultados };
}

const paraLinha = (x: { id: string; j: number; v: number; e: number; d: number; gp: number; gc: number; pts: number }): LinhaEdicao =>
  ({ clubeId: String(x.id), j: x.j, v: x.v, e: x.e, d: x.d, gp: x.gp, gc: x.gc, pts: x.pts });

function edicaoPontosCorridos(cat: Catalogo, comp: Competicao, semente: string, ano: number, clubes: string[]): Edicao {
  const ligaId = comp.id;
  const rodadas = generateAllRounds(embaralhar(clubes, rngFrom(semente, "edicao-ordem", ligaId, ano))) as Record<string, Array<{ home: string; away: string }>>;
  const nums = Object.keys(rodadas).map(Number).sort((a, b) => a - b);
  const datas = datasBrasil(ano, nums.length);
  const sim = simulador(cat, semente, ligaId, ano);
  const jogos: JogoEdicao[] = [];
  nums.forEach((r, i) => {
    for (const m of rodadas[r]) {
      const id = `${ligaId}:${jogos.length + 1}`;
      jogos.push({ id, fase: "Fase Regular", rodada: r, data: datas[i], casa: String(m.home), fora: String(m.away), ...sim.jogar({ id, casa: String(m.home), fora: String(m.away) }) });
    }
  });
  const rotulo = rotuloTemporada(comp, ano);
  const ed: Edicao = { id: `${ligaId}:${rotulo}`, ligaId, ano, rotulo, nome: comp.nome, regiao: comp.regiao, participantes: clubes, fontes: comp.fontes, jogos, confrontos: [], grupos: null, titulos: [], sobem: [], descem: [] };
  const final = tabelaLiga(cat, ed, null).map((l) => l.clubeId);
  const r = comp.regras as { up?: number[]; down?: number[] };
  ed.sobem = (r.up ?? []).map((p) => final[p - 1]).filter(Boolean);
  ed.descem = (r.down ?? []).map((p) => final[p - 1]).filter(Boolean);
  ed.titulos = [{ torneio: "campeonato", nome: comp.nome, campeao: final[0], fases: ["Fase Regular"] }];
  return ed;
}

function tabelaLiga(cat: Catalogo, ed: Edicao, ate: string | null): LinhaEdicao[] {
  const comp = competicaoDa(cat, ed.ligaId)!;
  const jogos = ed.jogos.filter((j) => ate == null || j.data <= ate);
  const { linhas, resultados } = somar(ed.participantes, jogos, true);
  const r = classificar(linhas, opcoesDaLiga(comp, cat.competicoes!.perfisDesempate, resultados, `${ed.id}:tabela`));
  return (r.ordem as typeof linhas).map(paraLinha);
}

/**
 * Tabelas da edição com os jogos até a data `ate` (inclusive; null = todos).
 * Pontos corridos: uma tabela pelo desempate oficial. Fases de zonas ou
 * grupos: uma tabela por zona/grupo. Só fases já iniciadas.
 */
export function tabelasDaEdicao(cat: Catalogo, ed: Edicao, ate: string | null): TabelaEdicao[] {
  if (ed.regiao !== "america_sul") return [{ titulo: ed.nome, fase: "Fase Regular", linhas: tabelaLiga(cat, ed, ate) }];
  const out: TabelaEdicao[] = [];
  const jogados = ed.jogos.filter((j) => !j.conf && (ate == null || j.data <= ate));
  const fases = [...new Set(ed.jogos.filter((j) => !j.conf).map((j) => j.fase))];
  for (const fase of fases) {
    const js = jogados.filter((j) => j.fase === fase);
    if (!js.length) continue;
    const todosDaFase = ed.jogos.filter((j) => j.fase === fase && !j.conf);
    const chave = (sub: string) => `${ed.id}:${fase}:${sub}`;
    if (ed.grupos && (ZONAIS[ed.ligaId] ?? []).includes(fase)) {
      for (const [g, ids] of Object.entries(ed.grupos)) {
        const { linhas, resultados } = somar(ids, js, false);
        const r = classificar(linhas, { perfil: PERFIL_SUL, resultados, chaveSorteio: chave(g) });
        out.push({ titulo: `${rotuloFase(fase)} · Zona ${g}`, fase, linhas: (r.ordem as typeof linhas).map(paraLinha) });
      }
      continue;
    }
    const porGrupo = new Map<string, string[]>();
    for (const j of todosDaFase) {
      const g = j.grupo ?? "";
      const ids = porGrupo.get(g) ?? [];
      for (const id of [j.casa, j.fora]) if (!ids.includes(id)) ids.push(id);
      porGrupo.set(g, ids);
    }
    for (const [g, ids] of porGrupo) {
      const { linhas, resultados } = somar(ids, js, !!g);
      const r = classificar(linhas, { perfil: PERFIL_SUL, resultados, chaveSorteio: chave(g || "geral") });
      out.push({ titulo: g ? `${rotuloFase(fase)} · ${rotuloGrupo(g)}` : rotuloFase(fase), fase, linhas: (r.ordem as typeof linhas).map(paraLinha) });
    }
  }
  return out;
}

export type EtapaChave = { etapa: string; titulo: string; confrontos: Array<Confronto & { jogos: JogoEdicao[] }> };

/** Chave (mata-mata) com os confrontos cuja primeira partida é até `ate`. */
export function chaveDaEdicao(ed: Edicao, ate: string | null): EtapaChave[] {
  const out: EtapaChave[] = [];
  for (const c of ed.confrontos) {
    const jogos = ed.jogos.filter((j) => j.conf === c.id).sort((a, b) => (a.perna ?? 0) - (b.perna ?? 0));
    if (!jogos.length || (ate != null && jogos[0].data > ate)) continue;
    const visiveis = jogos.filter((j) => ate == null || j.data <= ate);
    const terminou = visiveis.length === jogos.length;
    let e = out.find((x) => x.etapa === c.etapa);
    if (!e) { e = { etapa: c.etapa, titulo: rotuloFase(c.etapa), confrontos: [] }; out.push(e); }
    e.confrontos.push({ ...c, vencedor: terminou ? c.vencedor : null, como: terminou ? c.como : null, jogos: visiveis });
  }
  return out;
}

const BASES: Record<string, string> = {
  final: "Final", reducido: "Reducido", liguilla: "Liguilla", playoff: "Playoff", semifinal: "Semifinal",
  "segunda-fase": "Segunda fase", decisao: "Decisão",
};
const ETAPAS: Record<string, string> = {
  oitavas: "Oitavas de final", quartas: "Quartas de final", semis: "Semifinal", final: "Final",
  quadrangular: "Quadrangular", acesso: "Acesso", decisao: "Decisão", "1": "1ª fase", "2": "2ª fase",
};
const GRUPOS: Record<string, string> = {
  titulo: "Grupo do título", sulamericana: "Grupo da Sul-Americana", permanencia: "Grupo da permanência",
  acesso: "Grupo do acesso", descenso: "Grupo do descenso",
};

/** Rótulo do grupo ("A" → "Grupo A"; "titulo" → "Grupo do título"). */
export function rotuloGrupo(g: string): string {
  return GRUPOS[g] ?? `Grupo ${g}`;
}

/** Rótulo legível da fase ("Apertura-oitavas" → "Apertura · Oitavas de final"). */
export function rotuloFase(fase: string): string {
  if (BASES[fase]) return BASES[fase];
  const [base, ...resto] = fase.split("-");
  const b = BASES[base] ?? base;
  if (!resto.length) return b;
  const etapa = resto.join("-");
  return `${b} · ${ETAPAS[etapa] ?? etapa}`;
}
