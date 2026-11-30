// Resumo do fim da carreira (PC-006): títulos, convocações e a notícia de
// despedida. Tudo derivado do save (histórico, títulos, seleção, torcida e
// marcos), sem campo novo e sem fato inventado: cada frase da notícia sai de
// um dado guardado. Determinístico (mesmo save, mesmo texto).
import { NAC, nomeExibicao } from "./atleta.ts";
import { idadeEm } from "./mercado.ts";
import type { Carreira, RegistroTemporada } from "./estado.ts";
import { metricaPrincipal, POS } from "./posicoes.ts";
import { passagens, totais } from "./carreira.ts";

export type TituloResumo = { nome: string; temporada: string; clubeNome: string; emprestimo: boolean; legado: boolean };
export type ConvocacoesAno = { ano: number; vezes: number };
export type ResumoCarreira = {
  titulos: TituloResumo[];
  convocacoes: { total: number; selecao: string; porAno: ConvocacoesAno[]; legado: number; primeira: number | null };
  noticia: { manchete: string; linhaFina: string; paragrafos: string[] };
};

const plural = (n: number, um: string, varios: string) => `${n.toLocaleString("pt-BR")} ${n === 1 ? um : varios}`;
const lista = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} e ${xs[xs.length - 1]}`);
const f1 = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function resumoDaCarreira(c: Carreira): ResumoCarreira {
  const tot = totais(c);
  const m = metricaPrincipal(c.atleta.posicao);
  const nome = nomeExibicao(c.atleta);
  const nac = NAC[c.atleta.nacionalidade];
  const selecao = nac?.selecao ?? "seleção";

  // Títulos: os oficiais (PC-004) e os registros de versões anteriores.
  const titulos: TituloResumo[] = [
    ...(c.titulos ?? []).map((t) => ({ nome: t.nome, temporada: t.temporada, clubeNome: t.clubeNome, emprestimo: t.emprestimo, legado: false })),
    ...c.historico.filter((r) => r.titulo && !r.titulos).map((r) => ({ nome: r.ligaNome, temporada: String(r.ano), clubeNome: r.clubeNome, emprestimo: r.emprestimo, legado: true })),
  ].sort((a, b) => a.temporada.localeCompare(b.temporada));

  // Convocações por ano; as de saves antigos entram só no total.
  const porAnoMap = new Map<number, number>();
  for (const cv of c.selecao?.convocacoes ?? []) porAnoMap.set(cv.ano, (porAnoMap.get(cv.ano) ?? 0) + 1);
  const porAno = [...porAnoMap.entries()].sort((a, b) => a[0] - b[0]).map(([ano, vezes]) => ({ ano, vezes }));
  const marcoConv = c.marcos.filter((x) => x.tipo === "convocacao").map((x) => x.ano).sort((a, b) => a - b)[0] ?? null;
  const primeira = porAno[0]?.ano ?? marcoConv;
  const legado = c.selecao?.legado ?? 0;

  return {
    titulos,
    convocacoes: { total: tot.convocacoes, selecao, porAno, legado, primeira },
    noticia: noticia(c, { nome, selecao, titulos, total: tot.convocacoes, primeira, metrica: tot.metrica, rotulo: m.rotulo, chave: m.chave }),
  };
}

function noticia(c: Carreira, d: { nome: string; selecao: string; titulos: TituloResumo[]; total: number; primeira: number | null; metrica: number; rotulo: string; chave: string }) {
  const regs = c.historico;
  const tot = totais(c);
  const pos = POS[c.atleta.posicao].nome.toLowerCase();
  const ultimoAno = regs[regs.length - 1]?.ano ?? c.ano;
  const idadeFim = idadeEm(c.atleta, ultimoAno);
  const ps = passagens(c);
  const clubes = new Set(regs.map((r) => r.clubeId)).size;
  const met = (n: number) => d.chave === "semSofrer" ? `${plural(n, "jogo", "jogos")} sem sofrer gol` : `${n.toLocaleString("pt-BR")} ${d.rotulo.toLowerCase()}`;
  const metricaTxt = met(d.metrica);

  if (!regs.length) {
    return { manchete: `${d.nome} encerra a carreira antes da estreia`, linhaFina: "Sem temporada registrada.", paragrafos: [`${d.nome}, ${pos}, deixou o futebol sem completar uma temporada profissional.`] };
  }

  // Manchete: o feito mais forte da carreira.
  const T = d.titulos.length, C = d.total;
  const manchete = T > 0 && C > 0 ? `${d.nome} se despede com ${plural(T, "título", "títulos")} e ${plural(C, "convocação", "convocações")}`
    : T >= 2 ? `${d.nome} pendura as chuteiras com ${plural(T, "título", "títulos")}`
    : T === 1 ? `${d.nome} se aposenta campeão`
    : C > 0 ? `${d.nome} encerra a carreira com ${plural(C, "convocação", "convocações")} pela ${d.selecao}`
    : `${d.nome} se despede aos ${idadeFim} anos, depois de ${plural(tot.jogos, "jogo", "jogos")}`;
  const linhaFina = `${regs.length} ${regs.length === 1 ? "temporada" : "temporadas"}, ${plural(clubes, "clube", "clubes")}, ${plural(tot.jogos, "jogo", "jogos")} e ${metricaTxt}.`;

  const p: string[] = [];
  const ini = regs[0];
  p.push(`${d.nome}, ${pos}, anunciou o fim da carreira aos ${idadeFim} anos. A história profissional começou em ${ini.ano}, no ${ini.clubeNome} (${ini.ligaNome}), aos ${ini.idade} anos.`);

  // Melhor temporada: maior média com amostra mínima (10 jogos); empate pela métrica.
  const validas = regs.filter((r) => r.jogos >= 10);
  const melhor = (validas.length ? validas : regs).slice().sort((a, b) => b.media - a.media || (b.stats as Record<string, number>)[d.chave] - (a.stats as Record<string, number>)[d.chave] || a.ano - b.ano)[0];
  p.push(`O auge veio em ${melhor.ano}, no ${melhor.clubeNome}: ${plural(melhor.jogos, "jogo", "jogos")}, ${met((melhor.stats as Record<string, number>)[d.chave] ?? 0)} e média ${f1(melhor.media)}${colocacao(melhor)}.`);

  if (d.titulos.length) {
    // Agrupado por clube: poucos títulos aparecem pelo nome; muitos, pelo período.
    const porClube = new Map<string, TituloResumo[]>();
    for (const t of d.titulos) porClube.set(t.clubeNome, [...(porClube.get(t.clubeNome) ?? []), t]);
    const grupos = [...porClube.entries()].sort((a, b) => b[1].length - a[1].length);
    const ano = (t: TituloResumo) => Number(t.temporada.slice(0, 4));
    const frase = ([clube, ts]: [string, TituloResumo[]]) => ts.length <= 2
      ? `no ${clube}, ${lista(ts.map((t) => `${t.nome} ${t.temporada}`))}`
      : `no ${clube}, ${ts.length} títulos entre ${ano(ts[0])} e ${ano(ts[ts.length - 1])}`;
    const txt = grupos.map(frase).join("; ");
    p.push(d.titulos.length === 1 ? `A taça da carreira veio ${txt}.` : `Foram ${plural(d.titulos.length, "título", "títulos")}: ${txt}.`);
  }

  if (d.total > 0) {
    p.push(d.primeira ? `Pela ${d.selecao}, somou ${plural(d.total, "convocação", "convocações")}; a primeira chegou em ${d.primeira}.` : `Pela ${d.selecao}, somou ${plural(d.total, "convocação", "convocações")}.`);
  }

  // Clube em que mais jogou e a torcida de lá (identificação guardada no save).
  const jogosPorClube = new Map<string, { nome: string; jogos: number }>();
  for (const r of regs) { const x = jogosPorClube.get(r.clubeId) ?? { nome: r.clubeNome, jogos: 0 }; x.jogos += r.jogos; jogosPorClube.set(r.clubeId, x); }
  const [casaId, casa] = [...jogosPorClube.entries()].sort((a, b) => b[1].jogos - a[1].jogos)[0];
  // Ídolo: a maior identificação com a torcida (70+ de 100), empate pelos jogos.
  const idolo = [...jogosPorClube.entries()].map(([id, x]) => ({ id, ...x, ident: c.torcida?.[id]?.identificacao ?? 0 }))
    .filter((x) => x.ident >= 70).sort((a, b) => b.ident - a.ident || b.jogos - a.jogos)[0] ?? null;
  if (ps.length > 1) {
    const partes = [`Passou por ${plural(clubes, "clube", "clubes")}; o ${casa.nome} foi onde mais jogou, com ${plural(casa.jogos, "jogo", "jogos")}.`];
    if (idolo) partes.push(idolo.id === casaId ? `Saiu de lá como ídolo, com identificação de ${Math.round(idolo.ident)} de 100 com a torcida.` : `Virou ídolo no ${idolo.nome}, com identificação de ${Math.round(idolo.ident)} de 100 com a torcida em ${plural(idolo.jogos, "jogo", "jogos")}.`);
    p.push(partes.join(" "));
  } else {
    p.push(idolo ? `Fez a carreira inteira no ${casa.nome} e saiu com identificação de ${Math.round(idolo.ident)} de 100 com a torcida.` : `Fez a carreira inteira no ${casa.nome}.`);
  }

  const ult = regs[regs.length - 1];
  p.push(`A última temporada foi em ${ult.ano}, no ${ult.clubeNome}. Sai com ${plural(tot.jogos, "jogo", "jogos")}, ${metricaTxt} e ${plural(tot.minutos, "minuto", "minutos")} em campo.`);
  return { manchete, linhaFina, paragrafos: p };
}

function colocacao(r: RegistroTemporada): string {
  if (!r.colocacao) return r.posicaoLiga ? `, com o clube em ${r.posicaoLiga}º lugar` : "";
  // Formatos do fechamento: "3º na Série B 2031 · acesso" e "5º · Apertura · Zona A".
  const partes = r.colocacao.split(" · ");
  const mov = partes.includes("acesso") ? ", com acesso" : partes.includes("rebaixado") ? ", com rebaixamento" : "";
  const resto = partes.slice(1).filter((x) => x !== "acesso" && x !== "rebaixado");
  const m = /^(\d+)º(?: na (.+))?$/.exec(partes[0]);
  if (!m) return `, com o clube em ${r.colocacao}`;
  const local = m[2] ?? resto.join(" · ");
  return `, com o clube em ${m[1]}º lugar${local ? ` (${local})` : ""}${mov}`;
}
