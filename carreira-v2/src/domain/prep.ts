// Fase 6 (plano de independência) — tática e treino. Tipos das leituras do
// motor e funções puras de exibição:
// - Instruções táticas (CAP03-T03) e por setor (CAP03-N01, escala de 5 — P4);
// - Esquemas salvos (CAP03-T04);
// - Marcação individual (CAP03-N02);
// - Treinamento semanal, dia e condição (CAP03-T05);
// - Evolução e condição física (CAP03-T06), lida do save.
// Decisões de 04/11: tática pela Escalação e treino pelo Início/Elenco; o
// treino com tudo o que o jogo tem (jogo no sábado, folgas protegidas,
// duração, individual, modelos); overall por temporada passa a ser guardado;
// escalação automática na Escalação.
import { potentialText } from "./potential.ts";
import type { Player } from "./types.ts";
import { shortName } from "./lineup.ts";
import { positionName } from "./positions.ts";

export interface Axis { id: string; nome: string; baixo: string; alto: string; nivel: number }
export interface TacticsData { formacao: string; eixos: Axis[]; setores: { id: string; nome: string; instrucoes: Axis[] }[] }
export interface SchemeItem { id: string; nome: string; formacao: string; titulares: number; eixos: { id: string; nome: string; nivel: number }[]; criadoRodada: number; usadoRodada: number | null }
export interface SchemesData { max: number; ativo: string | null; lista: SchemeItem[] }
export interface MarkingPlayer { id: string; nome: string; posicao: string | null; overall?: number }
export type MarkingData = { adversario: null } | { adversario: { id: string; nome: string; sigla: string | null }; meus: MarkingPlayer[]; rivais: MarkingPlayer[]; atual: { meu: string; rival: string } | null };
export type Focus = "tecnico" | "fisico" | "tatico" | "descanso" | "jogo";
export interface TrainingDay { dia: number; nome: string; jogo: boolean; protegido: boolean; foco: Focus | string; intensidade: string | null; grupo: string | null; duracao: number | null; jogador: string | null }
export interface TrainingData {
  dias: TrainingDay[]; modelo: string | null; modelos: { id: string; nome: string; descricao: string }[]; aplicado: boolean;
  duracao: { min: number; max: number; passo: number; padrao: Record<string, number> };
  resumo: { fadigaMedia: number; moral: number; folgas: number };
  elenco: { id: string; nome: string; posicao: string | null; condicao: number; fadigaProjetada: number }[];
  // SEMANA-001 (R05).
  delegado?: boolean;
  comissao?: { id: string; nome: string; motivo: string };
  atencao?: { id: string; name: string; condicao: number }[];
  planos?: Record<string, IndividualPlan>;
}
export interface IndividualPlan { tipo: "atributo" | "recuperacao" | "posicao"; atributo?: string; grupo?: "D" | "M" | "F"; posicao?: string; semanas?: number; teto?: number }
export interface TrainingDayInput { foco: string; intensidade?: string; grupo?: string; duracao?: number; jogador?: string | null }

export const FOCUS_LABEL: Record<string, string> = { tecnico: "Técnico", fisico: "Físico", tatico: "Tático", descanso: "Descanso", jogo: "Jogo" };
export const INTENSITY_LABEL: Record<string, string> = { leve: "Leve", moderada: "Moderada", intensa: "Intensa" };
export const GROUP_LABEL: Record<string, string> = { principal: "Elenco", misto: "Misto com Sub-20", individual: "Individual" };
// Mesmo limiar do aviso da versão anterior (renderTreinos): fadiga ≥ 80% na
// semana projetada.
export const RISK_FATIGUE = 80;

// "Ritmo 3 · Pressão 4 / Linha 2 · Passe 3" do esquema salvo.
const SHORT: Record<string, string> = { ritmo: "Ritmo", pressao: "Pressão", linhaDefensiva: "Linha", estiloPasse: "Passe" };
export function schemeAxes(s: SchemeItem): [string, string] {
  const parts = s.eixos.map((e) => `${SHORT[e.id] || e.nome} ${e.nivel}`);
  return [parts.slice(0, 2).join(" · "), parts.slice(2).join(" · ")];
}
export function schemeMeta(s: SchemeItem): string {
  return [`Salvo na rodada ${s.criadoRodada}`, `${s.titulares}/11 titulares`, s.usadoRodada != null ? `usado na rodada ${s.usadoRodada}` : null].filter(Boolean).join(" · ");
}

// Linha do dia no Treinamento semanal.
export function dayLine(d: TrainingDay, players: { id: string; nome: string }[] = []): { value: string; editable: boolean; warn: boolean } {
  if (d.jogo) return { value: "Dia de jogo", editable: false, warn: false };
  const rest = d.foco === "descanso";
  if (rest) return { value: d.protegido ? "Folga protegida" : "Descanso", editable: true, warn: false };
  const who = d.grupo === "individual" ? (players.find((p) => p.id === d.jogador)?.nome ? shortName(players.find((p) => p.id === d.jogador)!.nome) : "Individual") : null;
  const parts = [FOCUS_LABEL[d.foco] || d.foco, d.intensidade ? INTENSITY_LABEL[d.intensidade] : null, d.duracao ? `${d.duracao} min` : null, who];
  return { value: parts.filter(Boolean).join(" · "), editable: true, warn: d.protegido };
}

// ---------- Evolução e condição ----------
export interface EvolutionModel {
  name: string; position: string; condition: string;
  fatigue: { label: string; value: string }[];
  seasons: { label: string; value: string }[];
  potential: string;
  injuries: { label: string; value: string }[];
  empty: boolean;
}
const SEVERITY: Record<string, string> = { leve: "leve", moderada: "moderada", grave: "grave" };
export function buildEvolution(p: Player): EvolutionModel {
  // O motor guarda 1 registro por semana; na pré-temporada (e em semanas sem
  // jogo) várias semanas têm a mesma rodada: numera as semanas dessa rodada.
  const recent = (p.fatigueHistory || []).slice(-8);
  const per = new Map<number, number>();
  recent.forEach((f) => per.set(f.round, (per.get(f.round) || 0) + 1));
  const seen = new Map<number, number>();
  const fatigue = recent.map((f) => {
    const n = (seen.get(f.round) || 0) + 1;
    seen.set(f.round, n);
    return { label: (per.get(f.round) || 0) > 1 ? `Rodada ${f.round} · semana ${n}` : `Rodada ${f.round}`, value: `${f.fadiga}% de fadiga` };
  }).reverse();
  const seasons = (p.seasonHistory || []).filter((h) => h.overall != null).map((h) => ({ label: `Temporada ${h.year}`, value: `Overall ${h.overall}` }));
  const injuries = (p.injuryHistory || []).slice(-5).reverse().map((i) => ({
    label: `Lesão ${SEVERITY[String(i.severity)] || ""}`.trim(),
    value: `Rodada ${i.round} · ${i.durationRounds} ${i.durationRounds === 1 ? "rodada" : "rodadas"}`,
  }));
  return {
    name: shortName(p.name), position: positionName(p),
    condition: `${Math.round(p.condition == null ? 100 : p.condition)}%`,
    fatigue, seasons, injuries,
    potential: potentialText(p) ? `${p.overall} · teto estimado ${potentialText(p)}` : String(p.overall),
    empty: !fatigue.length && !seasons.length && !injuries.length,
  };
}

// ---------- VISUAL-001 (etapa 4): semana em faixa e risco de lesão ----------
// Faixa da semana: um bloco por dia (foco, intensidade em 0–3, folga
// ocupada). Risco: quantos atletas chegam a RISK_FATIGUE de fadiga com o
// plano desta semana (a projeção do motor, a mesma da Condição do elenco).
export type StripKind = "jogo" | "descanso" | "tecnico" | "fisico" | "tatico";
export interface StripDay { dia: number; abbr: string; kind: StripKind; intensity: 0 | 1 | 2 | 3; warn: boolean; editable: boolean }
const INT_LEVEL: Record<string, 1 | 2 | 3> = { leve: 1, moderada: 2, intensa: 3 };
export function weekStrip(d: Pick<TrainingData, "dias">): StripDay[] {
  return d.dias.map((x) => {
    const kind: StripKind = x.jogo ? "jogo" : x.foco === "descanso" ? "descanso" : (["tecnico", "fisico", "tatico"].includes(x.foco) ? x.foco : "tecnico") as StripKind;
    const work = kind !== "jogo" && kind !== "descanso";
    return { dia: x.dia, abbr: x.nome.slice(0, 3), kind, intensity: work ? INT_LEVEL[x.intensidade || "moderada"] || 2 : 0, warn: work && x.protegido, editable: !x.jogo };
  });
}
export type RiskLevel = "baixo" | "medio" | "alto";
export interface WeekRisk { level: RiskLevel; label: string; atRisk: number; names: string[]; intense: number; folgas: number }
export function weekRisk(d: Pick<TrainingData, "dias" | "elenco" | "resumo">): WeekRisk {
  const risky = d.elenco.filter((p) => p.fadigaProjetada >= RISK_FATIGUE).sort((a, b) => b.fadigaProjetada - a.fadigaProjetada);
  const n = risky.length;
  const level: RiskLevel = n === 0 ? "baixo" : n <= 2 ? "medio" : "alto";
  return { level, label: level === "baixo" ? "Baixo" : level === "medio" ? "Médio" : "Alto", atRisk: n, names: risky.slice(0, 2).map((p) => shortName(p.nome)),
    intense: d.dias.filter((x) => !x.jogo && x.foco !== "descanso" && x.intensidade === "intensa").length, folgas: d.resumo.folgas };
}
