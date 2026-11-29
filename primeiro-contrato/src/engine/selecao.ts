// Seleção (PC-004): só estrelas são avaliadas para convocação.
//
// 1. Classificação esportiva (configuração versionada ESTRELA): janela móvel
//    dos últimos jogos do clube, atravessando temporadas, com minutos e
//    amostra mínimos, nota ajustada à força da liga, produção da função contra
//    a referência calibrada por posição (relacoes.criterioDaFuncao) e
//    reputação. Estrela mundial exige ainda nível competitivo alto. Um título
//    na janela conta como evidência pequena, sem substituir consistência.
//    O overall sozinho, a idade ou o fim da temporada não convocam ninguém.
// 2. Convocação de fato: só nas janelas da seleção, com o atleta disponível
//    (sem lesão) e com vaga na função (concorrência simulada, determinística).
import { nivelLiga, type Catalogo } from "./catalogo.ts";
import { NAC } from "./atleta.ts";
import type { Carreira, NivelEstrela, Partida, Temporada } from "./estado.ts";
import type { Edicao } from "./competicoes.ts";
import { jogosDoClube } from "./competicoes.ts";
import { criterioDaFuncao, valorCriterio } from "./relacoes.ts";
import { POS, type Posicao } from "./posicoes.ts";
import { rngFrom } from "./rng.ts";

export const ESTRELA = {
  versao: "estrela-v1 (29/11/2026)",
  janelaJogos: 76, // ~2 temporadas de jogos do clube, atravessando temporadas
  recenteJogos: 20, // forma atual: minutos mínimos nos últimos jogos
  // Faixas calibradas num lote de 150 carreiras automáticas (29/11/2026):
  // ~22% chegam a estrela nacional e são convocadas ao menos uma vez; estrela
  // mundial exige liga de nível ≥ 78 (as cinco grandes da Europa) e é rara.
  nacional: { minutos: 2700, jogos: 30, minutosRecentes: 900, nota: 7.4, producao: 1.5, reputacao: (tradicao: number) => 38 + 16 * tradicao },
  mundial: { minutos: 4000, jogos: 45, minutosRecentes: 1200, nota: 7.8, producao: 1.7, reputacao: () => 70, nivelLigaMedio: 78 },
  ajusteLiga: (nivel: number) => (nivel - 70) / 25, // nota ajustada à força da competição
  bonusTitulo: 0.05, // por título na janela, até 2
  vagas: { mundial: 0.92, nacional: (tradicao: number) => 0.8 - 0.3 * tradicao, jaConvocado: 0.12 },
};

type Amostra = { p: Partida; funcao: Posicao; nivel: number; ano: number };

function amostra(cat: Catalogo, c: Carreira): Amostra[] {
  const out: Amostra[] = [];
  for (const h of c.historico) for (const p of h.partidas ?? []) out.push({ p, funcao: h.funcao, nivel: nivelLiga(cat.liga(h.ligaId)), ano: h.ano });
  const t = c.temporada;
  if (t && c.fase === "temporada") for (const p of t.partidas) out.push({ p, funcao: t.funcao, nivel: nivelLiga(cat.liga(t.ligaId)), ano: t.ano });
  return out.slice(-ESTRELA.janelaJogos);
}

export type AvaliacaoEstrela = {
  nivel: NivelEstrela;
  motivo: string;
  minutos: number; jogos: number; nota: number; producao: number; reputacao: number; nivelLigaMedio: number;
};

const f1 = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** Classificação esportiva do atleta agora (centralizada: janelas e fim de temporada usam esta função). */
export function avaliarEstrela(cat: Catalogo, c: Carreira): AvaliacaoEstrela {
  const xs = amostra(cat, c);
  const jog = xs.filter((x) => x.p.minutos > 0);
  const minutos = jog.reduce((s, x) => s + x.p.minutos, 0);
  const recentes = xs.slice(-ESTRELA.recenteJogos).reduce((s, x) => s + x.p.minutos, 0);
  const pesoMin = Math.max(1, minutos);
  const notaBruta = jog.reduce((s, x) => s + (x.p.nota ?? 6) * x.p.minutos, 0) / pesoMin;
  const nivelLigaMedio = jog.reduce((s, x) => s + x.nivel * x.p.minutos, 0) / pesoMin;
  const anos = new Set(xs.map((x) => x.ano));
  const titulos = (c.titulos ?? []).filter((t) => anos.has(t.ano)).length;
  const nota = notaBruta + ESTRELA.ajusteLiga(nivelLigaMedio) + Math.min(2, titulos) * ESTRELA.bonusTitulo;
  const producao = jog.reduce((s, x) => { const cr = criterioDaFuncao(x.funcao); return s + valorCriterio(x.p, cr.chave) / cr.alvo90; }, 0) / Math.max(1, minutos / 90);
  const reputacao = c.atleta.reputacao ?? 0;
  const tradicao = NAC[c.atleta.nacionalidade]?.tradicao ?? 0.5;
  const base = { minutos, jogos: jog.length, nota: Math.round(nota * 100) / 100, producao: Math.round(producao * 100) / 100, reputacao, nivelLigaMedio: Math.round(nivelLigaMedio) };
  const funcao = POS[c.temporada?.funcao ?? c.atleta.posicao].nome.toLowerCase();
  const evid = `média ${f1(nota)} ajustada à força da liga, ${f1(producao)}× a referência de ${funcao} e ${minutos.toLocaleString("pt-BR")} minutos nos últimos ${xs.length} jogos do clube; reputação ${Math.round(reputacao)}`;
  const falta = (k: "nacional" | "mundial"): string | null => {
    const r = ESTRELA[k];
    if (minutos < r.minutos || jog.length < r.jogos) return `amostra insuficiente (${minutos.toLocaleString("pt-BR")} de ${r.minutos.toLocaleString("pt-BR")} minutos)`;
    if (recentes < r.minutosRecentes) return "poucos minutos nos jogos recentes";
    if (nota < r.nota) return `média ajustada ${f1(nota)} abaixo de ${f1(r.nota)}`;
    if (producao < r.producao) return `produção da função ${f1(producao)}× abaixo de ${f1(r.producao)}×`;
    if (reputacao < r.reputacao(tradicao)) return `reputação ${Math.round(reputacao)} abaixo de ${Math.round(r.reputacao(tradicao))}`;
    if (k === "mundial" && nivelLigaMedio < ESTRELA.mundial.nivelLigaMedio) return "nível competitivo abaixo do exigido para comparação mundial";
    return null;
  };
  if (!falta("mundial")) return { ...base, nivel: "mundial", motivo: `Estrela mundial: ${evid}.` };
  const fn = falta("nacional");
  if (!fn) return { ...base, nivel: "nacional", motivo: `Estrela nacional: ${evid}.` };
  return { ...base, nivel: "nenhuma", motivo: `Ainda não é estrela: ${fn}.` };
}

const DATAS_JANELA = ["03-23", "06-02", "09-01", "10-06", "11-10"];

/** Índices dos jogos do clube antes dos quais abre uma janela da seleção.
 *  Edição oficial: pelas datas (março, junho, setembro, outubro, novembro);
 *  temporada simplificada: quatro janelas distribuídas no calendário. */
export function janelasDaTemporada(t: Temporada, ed: Edicao | null): number[] {
  if (ed) {
    const js = jogosDoClube(ed, t.clubeId);
    if (!js.length) return [];
    const out = new Set<number>();
    for (const ano of [t.ano, t.ano + 1]) {
      for (const md of DATAS_JANELA) {
        const d = `${ano}-${md}`;
        if (d <= js[0].data || d > js[js.length - 1].data) continue;
        const i = js.findIndex((j) => j.data >= d);
        if (i > 0) out.add(i);
      }
    }
    return [...out].sort((a, b) => a - b);
  }
  return [0.2, 0.45, 0.65, 0.85].map((f) => Math.floor(t.jogosTotal * f)).filter((i) => i > 0);
}

export type ResultadoJanela = { convocado: boolean; motivo: string; nivel: NivelEstrela };

/** Decide a convocação numa janela. Não muda o save. */
export function decidirJanela(cat: Catalogo, c: Carreira, t: Temporada, idx: number): ResultadoJanela {
  const av = avaliarEstrela(cat, c);
  if (av.nivel === "nenhuma") return { convocado: false, motivo: av.motivo, nivel: av.nivel };
  if (t.lesao && idx < t.lesao.retorno) return { convocado: false, motivo: `${av.motivo} Fora da janela por lesão.`, nivel: av.nivel };
  const tradicao = NAC[c.atleta.nacionalidade]?.tradicao ?? 0.5;
  const ja = c.selecao.convocacoes.length > 0 || c.selecao.legado > 0;
  const chance = Math.min(0.97, (av.nivel === "mundial" ? ESTRELA.vagas.mundial : ESTRELA.vagas.nacional(tradicao)) + (ja ? ESTRELA.vagas.jaConvocado : 0));
  const r = rngFrom(c.semente, "selecao-vaga", t.ano, idx, c.atleta.nacionalidade);
  if (!r.chance(chance)) return { convocado: false, motivo: `${av.motivo} Sem vaga de ${POS[t.funcao].nome.toLowerCase()} nesta convocação: o técnico da seleção manteve os nomes da função.`, nivel: av.nivel };
  return { convocado: true, motivo: av.motivo, nivel: av.nivel };
}
