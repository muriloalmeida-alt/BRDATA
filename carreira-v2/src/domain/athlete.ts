// SEMANA-001 (R03 — telas 05 a 08): o perfil único do atleta, pela id,
// para jogador do seu elenco ou de outro clube (liga do save). Abas Geral,
// Atributos (os 32 detalhados, motor/atributos.js) e Comparar; ações
// conforme o dono. Funções puras sobre o save; nada é gravado.
import type { Career, Player, PlayerGroup } from "./types.ts";
import * as atributos from "../../../public/js/motor/atributos.js";
import { potentialText } from "./potential.ts";
import { moneyShort } from "./home.ts";
import { positionCode, positionName, posicoes, secondaryNames } from "./positions.ts";

const SIGLA: Record<PlayerGroup, string> = { G: "GOL", D: "DEF", M: "MEI", F: "ATA" };
export interface Found { p: Player; clubId: string; own: boolean }
export function findAthlete(career: Career, id: string): Found | null {
  const own = (career.squad || []).find((x) => String(x.id) === String(id));
  if (own) return { p: own, clubId: String(career.clubId), own: true };
  for (const [cid, sq] of Object.entries(career.leagueSquads || {})) {
    const p = (sq as Player[]).find((x) => String(x.id) === String(id));
    if (p && cid !== String(career.clubId)) return { p, clubId: cid, own: false };
  }
  return null;
}

// SEMANA-001 (R09): a promessa de minutos em andamento, em texto.
export function promiseText(p: Player): string | null {
  const pm = p.promessaMinutos;
  if (!pm) return null;
  const feitos = Math.max(0, Math.min(pm.jogos, (p.appsSeason || 0) - pm.apps0));
  return `${feitos} de ${pm.jogos} jogos · até a rodada ${pm.ate}`;
}
export const moraleWord = (m: number) => (m >= 80 ? "Ótima" : m >= 60 ? "Boa" : m >= 40 ? "Regular" : m >= 20 ? "Baixa" : "Péssima");

export interface AthleteModel {
  id: string; name: string; clubId: string; own: boolean; group: PlayerGroup;
  line: string; // "Bragantino · MEI · 21 anos"
  stats: { label: string; value: string }[];
  general: { label: string; value: string }[];
  performance: string; contract: string;
  attrs: atributos.GrupoDaFicha[];
  aggregate: { label: string; value: number }[];
  ownTo: { ficha: string } | null;
}

export function buildAthlete(career: Career, id: string, clubName: (id: string) => string): AthleteModel | null {
  const f = findAthlete(career, id);
  if (!f) return null;
  const { p, own } = f;
  const pot = own ? potentialText(p) : null;
  const apps = p.appsSeason ?? p.apps ?? 0;
  const clubs = new Set((p.seasonHistory || []).map((h) => h.clubName).filter(Boolean)).size;
  return {
    id: String(p.id), name: p.name, clubId: f.clubId, own, group: p.group,
    line: [clubName(f.clubId), positionCode(p) || SIGLA[p.group], p.age != null ? `${p.age} anos` : null].filter(Boolean).join(" · "),
    stats: [
      { label: "Geral", value: String(p.overall) },
      { label: "Potencial", value: pot || (own ? "—" : "Observar") },
      { label: "Valor", value: p.value != null ? moneyShort(p.value) : "—" },
    ],
    general: [
      { label: "Posição", value: positionName(p) },
      ...(secondaryNames(p) ? [{ label: "Também joga como", value: secondaryNames(p) }] : []),
      ...(own || p.condition != null ? [{ label: "Condição física", value: `${Math.round(p.condition ?? 100)}%` }] : []),
      ...(p.morale != null ? [{ label: "Moral", value: moraleWord(p.morale) }] : []),
      ...(own && promiseText(p) ? [{ label: "Promessa", value: promiseText(p) as string }] : []),
      ...(p.status && p.status !== "ok" ? [{ label: "Situação", value: p.status === "contundido" ? "Lesionado" : p.status === "suspenso" ? "Suspenso" : p.status }] : []),
    ],
    performance: `${apps} ${apps === 1 ? "jogo" : "jogos"} · ${p.goalsSeason || 0} ${(p.goalsSeason || 0) === 1 ? "gol" : "gols"} · ${p.assistsSeason || 0} ${(p.assistsSeason || 0) === 1 ? "assistência" : "assistências"}`,
    contract: [p.contractUntil != null ? `Até ${p.contractUntil}` : p.origin === "loan" ? "Emprestado" : "Contrato não informado", clubs ? `${clubs} ${clubs === 1 ? "clube" : "clubes"}` : null].filter(Boolean).join(" · "),
    attrs: atributos.ficha(p),
    aggregate: [{ label: "Ataque", value: p.atk ?? 0 }, { label: "Defesa", value: p.def ?? 0 }, { label: "Físico", value: p.phys ?? 0 }],
    ownTo: own ? { ficha: `/elenco/ficha?id=${encodeURIComponent(p.id)}` } : null,
  };
}

// Comparar (tela 07): o atleta contra um do seu elenco (o mesmo setor, o
// de maior overall, se nenhum for escolhido).
export interface CompareRow { id: string; nome: string; a: number; b: number }
export interface CompareModel { a: { id: string; name: string }; b: { id: string; name: string } | null; options: { id: string; name: string }[]; rows: CompareRow[]; summary: { label: string; a: number; b: number }[] }
export function buildAthleteCompare(career: Career, id: string, otherId: string | null): CompareModel | null {
  const f = findAthlete(career, id);
  if (!f) return null;
  const mine = (career.squad || []).filter((x) => String(x.id) !== String(id));
  const same = mine.filter((x) => x.group === f.p.group).sort((x, y) => y.overall - x.overall);
  const other = (otherId && mine.find((x) => String(x.id) === otherId)) || same[0] || mine[0] || null;
  const options = [...same, ...mine.filter((x) => x.group !== f.p.group)].map((x) => ({ id: String(x.id), name: x.name }));
  if (!other) return { a: { id: String(f.p.id), name: f.p.name }, b: null, options, rows: [], summary: [] };
  const atA = atributos.atributosDe(f.p), atB = atributos.atributosDe(other);
  const pesa = new Set(Object.values(atributos.eixosDe(f.p.group)).flat());
  const rows = atributos.ATRIBUTOS.map((at, i) => ({ id: at.id, nome: at.nome, a: atA[i], b: atB[i], i }))
    .filter((r) => pesa.has(r.i))
    .sort((x, y) => Math.abs(y.a - y.b) - Math.abs(x.a - x.b))
    .map(({ id: aid, nome, a, b }) => ({ id: aid, nome, a, b }));
  return {
    a: { id: String(f.p.id), name: f.p.name }, b: { id: String(other.id), name: other.name }, options, rows,
    summary: [
      { label: "Geral", a: f.p.overall, b: other.overall },
      { label: "Ataque", a: f.p.atk ?? 0, b: other.atk ?? 0 },
      { label: "Defesa", a: f.p.def ?? 0, b: other.def ?? 0 },
      { label: "Físico", a: f.p.phys ?? 0, b: other.phys ?? 0 },
    ],
  };
}

// Ações (tela 08): o que dá para fazer com o atleta, conforme o dono.
export interface AthleteAction { id: string; title: string; sub: string; to: string }
export function athleteActions(career: Career, id: string): { own: boolean; list: AthleteAction[]; primary: AthleteAction } | null {
  const f = findAthlete(career, id);
  if (!f) return null;
  const pid = encodeURIComponent(String(f.p.id)), cid = encodeURIComponent(f.clubId);
  if (f.own) {
    const list: AthleteAction[] = [
      { id: "ficha", title: "Ficha e escalação", sub: "Titular, banco, base ou dispensa", to: `/elenco/ficha?id=${pid}` },
      { id: "conversa", title: "Conversar", sub: "Moral, papel e promessas", to: `/elenco/conversa?id=${pid}` },
      { id: "treino", title: "Plano individual", sub: "Atributo, posição e carga", to: `/treino/individual?id=${pid}` },
      { id: "comparar", title: "Comparar jogadores", sub: "Com outro atleta do elenco", to: `/atleta?id=${pid}&aba=comparar` },
    ];
    if (f.p.origin !== "loan") list.push({ id: "vender", title: "Negociar o atleta", sub: "Anunciar venda ou empréstimo", to: "/mercado/vendas" });
    return { own: true, list, primary: { id: "ficha", title: "Abrir a ficha", sub: "", to: `/elenco/ficha?id=${pid}` } };
  }
  const list: AthleteAction[] = [
    { id: "proposta", title: "Fazer proposta", sub: "Compra definitiva", to: `/mercado/proposta?clube=${cid}&id=${pid}` },
    { id: "emprestimo", title: "Propor empréstimo", sub: "Com ou sem opção de compra", to: `/mercado/emprestimo?clube=${cid}&id=${pid}` },
    { id: "condicoes", title: "Consultar condições", sub: "Valor pedido, salário e situação", to: `/mercado/alvo?clube=${cid}&id=${pid}` },
    { id: "comparar", title: "Comparar jogadores", sub: "Usar um atleta do meu elenco", to: `/atleta?id=${pid}&aba=comparar` },
    { id: "clube", title: "Elenco do clube dele", sub: "Os outros atletas do clube", to: `/clube-elenco?id=${cid}` },
  ];
  return { own: false, list, primary: { id: "mercado", title: "Acompanhar no Mercado", sub: "", to: `/mercado/alvo?clube=${cid}&id=${pid}` } };
}

// ---------- Plano individual (SEMANA-001, R05) ----------
export const POSITION_NAME: Record<string, string> = { G: "Goleiro", D: "Defensor", M: "Meio-campista", F: "Atacante" };
// POSICOES-001: aprender posição leva 6 semanas até 23 anos, 10 depois.
export const learnWeeks = (age: number | null | undefined): number => posicoes.semanasParaAprender(age ?? null);
/** Posição do plano (a específica; o plano antigo por setor vale a típica). */
export const planPosition = (plan: { posicao?: string; grupo?: string } | undefined): string =>
  (plan && (plan.posicao || (plan.grupo ? posicoes.TIPICA[plan.grupo as "D" | "M" | "F"] : ""))) || "";
export function attributeName(id: string): string {
  return (atributos.ATRIBUTOS.find((a) => a.id === id) || { nome: id }).nome;
}
// Atributos que pesam na posição (os que o treino individual mais aproveita).
export function trainableAttributes(p: Player): { id: string; nome: string; valor: number }[] {
  return atributos.ficha(p).flatMap((g) => g.itens.filter((i) => i.pesa).map((i) => ({ id: i.id, nome: i.nome, valor: i.valor })));
}
export function planLabel(plan: { tipo: string; atributo?: string; grupo?: string; posicao?: string; semanas?: number } | undefined, age?: number | null): string {
  if (!plan) return "Sem plano";
  if (plan.tipo === "recuperacao") return "Recuperação";
  if (plan.tipo === "atributo") return `Treino específico · ${attributeName(plan.atributo || "")}`;
  return `Aprender posição · ${posicoes.rotulo(planPosition(plan))} (${plan.semanas || 0}/${learnWeeks(age)})`;
}
