// Mercado da janela (PC-001, PROJETO.md regras 4 e 5). Propostas dependem de
// fase da carreira, posição, necessidade do clube, vínculo, taxa e orçamento.
// Valor, taxa, capacidade e minutos são simulações (estimativas).
import { nivelNaFuncao, type Atleta } from "./atleta.ts";
import { forcaClube, jogosDaTemporada, type Catalogo } from "./catalogo.ts";
import { gerarConcorrentes, intervaloMinutos, papelPorParticipacao, participacaoEsperada, principalConcorrente } from "./elenco.ts";
import type { Carreira, Oferta, TipoOferta } from "./estado.ts";
import { faixaSalarial } from "./financas.ts";
import { rodadaDaVaga } from "./relacoes.ts";
import { domestico, encaixeNoClube, paisDoClube, pesoMercado, PESO_ENCAIXE } from "./perfil.ts";
import { NAC } from "./atleta.ts";
import { metricaPrincipal, POS, type Posicao } from "./posicoes.ts";
import { clamp, rngFrom } from "./rng.ts";

export const idadeEm = (a: Atleta, ano: number) => ano - a.anoNascimento;

/** Valor de mercado simulado (€ mi). */
export function valorMercado(a: Atleta, idade: number): number {
  const fIdade = idade <= 21 ? 1.6 : idade <= 24 ? 1.3 : idade <= 28 ? 1 : idade <= 31 ? 0.6 : 0.3;
  return 0.02 * Math.pow(1.16, a.nivel - 40) * fIdade * (1 + Math.max(0, a.potencial - a.nivel) / 40);
}

/** Capacidade de investimento simulada do clube (€ mi por operação). */
export function capacidadeClube(forca: number): number {
  return 0.03 * Math.pow(1.17, forca - 40);
}

/** Papel e previsão do atleta num clube, para a temporada `ano`. */
export function projetarPapel(cat: Catalogo, c: Carreira, clubeId: string, ano: number, funcao: Posicao = c.atleta.posicao) {
  const conc = gerarConcorrentes(cat, c.semente, clubeId, funcao, ano);
  // Em outro clube a confiança é neutra (a do clube atual não se transfere).
  const atual = (c.emprestimo?.clubeId ?? c.vinculo?.clubeId) === clubeId;
  const enc = encaixeNoClube(c.atleta.pe, funcao, clubeId);
  const ef = nivelNaFuncao(atual ? c.atleta : { ...c.atleta, confianca: 0.5 }, funcao) + PESO_ENCAIXE * enc.valor;
  const part = participacaoEsperada(ef, conc);
  const previsao = intervaloMinutos(part);
  const clube = cat.clube(clubeId);
  const { jogos } = jogosDaTemporada(clube && cat.liga(clube.ligaId));
  const mins = (p: number) => Math.round((p / 100) * jogos * 90 / 100) * 100;
  return { conc, part, previsao, papel: papelPorParticipacao(part), minutosPrevistos: [mins(previsao[0]), mins(previsao[1])] as [number, number], encaixe: enc };
}

const FRASE_PAPEL: Record<string, string> = { Titular: "ser titular", "Rotação": "a rotação", Reserva: "compor o elenco", Promessa: "o futuro" };

/** Qual vaga existe no clube (a partir do papel projetado). */
export function textoVaga(clubeNome: string, funcao: Posicao, papel: string): string {
  return `O ${clubeNome} busca ${POS[funcao].nome.toLowerCase()} para ${FRASE_PAPEL[papel] ?? "o elenco"}.`;
}

/** Fato verificável da última temporada, do registro do save. */
export function fatoDaTemporada(c: Carreira): string | null {
  const ult = c.historico[c.historico.length - 1];
  if (!ult || ult.jogos === 0) return null;
  const pct = Math.round(ult.participacao * 100);
  const vaga = ult.partidas ? rodadaDaVaga(ult.partidas, "ganhou") : null;
  if (ult.resultado === "ganhou" && vaga) return `Você ganhou a vaga na rodada ${vaga} e disputou ${pct}% dos minutos.`;
  return `Você disputou ${pct}% dos minutos em ${ult.ano}, com nota média ${ult.media.toLocaleString("pt-BR")}.`;
}

function montarOferta(cat: Catalogo, c: Carreira, tipo: TipoOferta, clubeId: string, anoNovo: number, duracao: number, motivo: string, taxa: number): Oferta {
  const p = projetarPapel(cat, c, clubeId, anoNovo);
  const clubeNome = cat.clube(clubeId)?.nome ?? clubeId;
  const faixa = faixaSalarial(cat, clubeId, p.papel, c.atleta.nivel);
  const salarioDestino = tipo === "emprestimo" ? (forcaClube(cat, clubeId) >= 65 ? 1 : 0.5) : undefined;
  return {
    id: `${tipo}:${clubeId}:${anoNovo}`, tipo, clubeId, clubeNome,
    papel: p.papel, previsao: p.previsao, minutosPrevistos: p.minutosPrevistos, duracao, motivo,
    taxa: Math.round(taxa * 100) / 100,
    ...(salarioDestino !== undefined ? { salarioDestino } : {}),
    salario: faixa.ref, bonus: null, revisaoRodada: null, validaAte: anoNovo - 1,
    vaga: textoVaga(clubeNome, c.atleta.posicao, p.papel), encaixe: p.encaixe.valor,
  };
}

/** Até dois motivos concretos para o interesse (PC-004): encaixe do pé na
 *  função, trajetória/observação (mercado de origem) e a vaga com o fato da
 *  temporada. Cada sinal conta uma vez. */
export function motivosDoInteresse(cat: Catalogo, c: Carreira, clubeId: string, anoNovo: number): string[] {
  const a = c.atleta;
  const conc = gerarConcorrentes(cat, c.semente, clubeId, a.posicao, anoNovo);
  const top = principalConcorrente(conc);
  const idade = idadeEm(a, anoNovo);
  const fato = fatoDaTemporada(c);
  const p = projetarPapel(cat, c, clubeId, anoNovo);
  const nome = cat.clube(clubeId)?.nome ?? clubeId;
  const vaga = textoVaga(nome, a.posicao, p.papel);
  const out: string[] = [];
  if (p.encaixe.valor > 0 && p.encaixe.motivo) out.push(p.encaixe.motivo);
  const trajetoria = motivoTrajetoria(cat, c, clubeId);
  if (trajetoria) out.push(`${trajetoria}${out.length ? "" : ` ${vaga}`}`);
  if (out.length < 2) {
    const necessidade = top && top.nivel < nivelNaFuncao({ ...a, confianca: 0.5 }, a.posicao) ? ` O titular${top.simulado ? " simulado" : ", " + top.nome + ","} tem nível ${top.nivel}.` : "";
    if (fato) out.push(`${fato}${trajetoria ? "" : ` ${vaga}`}${necessidade}`);
    else if (idade <= 21 && a.potencial - a.nivel >= 8) out.push(`Aposta no seu potencial. ${vaga}`);
    else if (!out.length) out.push(`${vaga}${necessidade}`);
  }
  return out.slice(0, 2);
}

/** Observação pela trajetória: liga onde o atleta jogou, ou mudança de país. */
function motivoTrajetoria(cat: Catalogo, c: Carreira, clubeId: string): string | null {
  const pais = paisDoClube(cat, clubeId);
  const nac = NAC[c.atleta.nacionalidade]?.nome;
  const ult = c.historico[c.historico.length - 1];
  if (!ult) return null;
  const destinoLiga = cat.clube(clubeId)?.ligaId;
  const jogouNaLiga = c.historico.find((h) => h.ligaId && cat.liga(h.ligaId)?.pais === pais && h.jogos > 0);
  if (ult.pais && ult.pais !== nac && pais === nac) return `Proposta para voltar a jogar no ${nac}.`;
  if (pais && pais !== ult.pais && ult.pais === nac && ult.jogos > 0) return `Primeira chance de jogar fora, ${emPais(pais)}.`;
  if (jogouNaLiga && jogouNaLiga.ligaId !== destinoLiga) return `O clube acompanha você desde a ${jogouNaLiga.ligaNome}.`;
  return null;
}

function motivoInteresse(cat: Catalogo, c: Carreira, clubeId: string, anoNovo: number): string {
  return motivosDoInteresse(cat, c, clubeId, anoNovo).join(" ");
}

/**
 * Propostas da janela que antecede a temporada `ano + 1`.
 * Regras: renovação quando o vínculo está no fim e o clube quer o atleta;
 * transferência só se a taxa cabe na capacidade do comprador; empréstimo só
 * com vínculo em vigor, vaga (papel Titular/Rotação) e orçamento no destino;
 * compra pelo clube do empréstimo quando a passagem foi boa.
 */
export function gerarOfertas(cat: Catalogo, c: Carreira): Oferta[] {
  const ano = c.ano;
  const anoNovo = ano + 1;
  const a = c.atleta;
  const idade = idadeEm(a, anoNovo);
  const r = rngFrom(c.semente, "janela", ano);
  const ult = c.historico[c.historico.length - 1];
  const part = ult?.participacao ?? 0;
  const vinc = c.vinculo;
  const restante = vinc ? vinc.fim - ano : 0;
  const clubeAtual = vinc?.clubeId ?? "";
  const ef = nivelNaFuncao(a, a.posicao);
  const valor = valorMercado(a, idade);
  const ofertas: Oferta[] = [];
  const usados = new Set<string>([clubeAtual]);

  // Compra pelo clube do empréstimo que terminou nesta temporada.
  if (ult?.emprestimo && ult.participacao >= 0.45 && restante >= 0) {
    const fDest = forcaClube(cat, ult.clubeId);
    const taxa = restante >= 1 ? valor : 0;
    if (taxa <= capacidadeClube(fDest) * 0.8) {
      ofertas.push(montarOferta(cat, c, "compra", ult.clubeId, anoNovo, 3, `Quer comprar você depois do empréstimo: ${Math.round(ult.participacao * 100)}% dos minutos em ${ult.ano}.`, taxa));
      usados.add(ult.clubeId);
    }
  }

  // Renovação: o clube quer manter quem rende ou quem ainda tem margem.
  if (vinc && restante <= 1) {
    const f = forcaClube(cat, clubeAtual);
    const quer = ef >= f - 8 || (idade <= 22 && a.potencial >= f) || part >= 0.4;
    if (quer && idade < 40) {
      ofertas.push(montarOferta(cat, c, "renovacao", clubeAtual, anoNovo, idade >= 32 ? 1 : idade >= 29 ? 2 : 3, `Quer manter você no elenco. ${fatoDaTemporada(c) ?? ""}`.trim(), 0));
    }
  }

  // Rumor da temporada: o interesse concreto vira proposta se ainda couber
  // no orçamento do clube (a reação ao rumor depende deste desfecho).
  if (c.rumor && c.rumor.ano === ano && !usados.has(c.rumor.clubeId) && idade < 39) {
    const f = forcaClube(cat, c.rumor.clubeId);
    const taxa = restante >= 1 ? valor : 0;
    if (taxa <= capacidadeClube(f) * 0.8) {
      ofertas.push(montarOferta(cat, c, "transferencia", c.rumor.clubeId, anoNovo, idade >= 31 ? 1 : idade >= 27 ? 2 : 3,
        `O interesse noticiado em ${ano} virou proposta. ${motivoInteresse(cat, c, c.rumor.clubeId, anoNovo)}`, taxa));
      usados.add(c.rumor.clubeId);
    }
  }

  // Transferências definitivas. A reputação amplia a observação e o teto.
  const rep = a.reputacao ?? 0;
  const desempenho = clamp(0.35 + part * 0.9 + (ult ? (ult.media - 6.5) * 0.25 : 0) + rep / 80, 0.15, 1.8);
  const teto = ef + 4 + (idade <= 22 ? Math.max(0, a.potencial - a.nivel) * 0.35 : 0) + part * 3 + rep / 12;
  const piso = ef - 14;
  const candidatos = cat.clubes
    .filter((cl) => !usados.has(cl.id))
    .map((cl) => ({ cl, f: forcaClube(cat, cl.id), sorte: r.next() }))
    .filter((x) => x.f >= piso && x.f <= teto)
    .sort((x, y) => x.sorte - y.sorte);
  let transf = 0;
  const minutosCarreira = c.historico.reduce((x, h) => x + h.minutos, 0);
  const nac = NAC[a.nacionalidade]?.nome;
  const jaJogouFora = c.historico.some((h) => h.pais && h.pais !== nac && h.jogos > 0);
  for (const { cl, f, sorte } of candidatos) {
    if (transf + ofertas.filter((o) => o.tipo === "transferencia").length >= 2 || idade >= 39) break;
    const interesse = c.clubesDeInteresse.includes(cl.id) ? 0.35 : 0;
    // PC-004: mercado de origem pesa mais no início; encaixe do pé na função.
    const mercado = pesoMercado(domestico(cat, a.nacionalidade, cl.id), rep, minutosCarreira, jaJogouFora);
    const enc = encaixeNoClube(a.pe, a.posicao, cl.id).valor;
    if (sorte > 0.08 * desempenho * mercado * (1 + 0.35 * enc) + interesse + (idade > 33 ? -0.03 : 0)) continue;
    const taxa = restante >= 1 ? valor : 0;
    if (taxa > capacidadeClube(f) * 0.8) continue;
    const motivos = motivosDoInteresse(cat, c, cl.id, anoNovo);
    const of = montarOferta(cat, c, "transferencia", cl.id, anoNovo, idade >= 31 ? 1 : idade >= 27 ? 2 : 3, motivos.join(" "), taxa);
    of.motivos = motivos;
    if (of.papel === "Promessa" && idade >= 21) continue; // ninguém contrata veterano para não jogar
    ofertas.push(of);
    usados.add(cl.id);
    transf++;
  }

  // PC-007: perto do fim da carreira, quem joga fora recebe proposta de casa.
  ofertas.push(...ofertasDeCasa(cat, c, usados, anoNovo, restante >= 1 ? valor * 0.5 : 0));

  // Empréstimo: pedido pelo atleta ou pouco espaço num clube acima do nível.
  const fAtual = forcaClube(cat, clubeAtual);
  const precisaJogar = c.interesseEmprestimo || (part < 0.3 && fAtual > ef + 3);
  if (vinc && restante >= 1 && precisaJogar && idade <= 30) ofertas.push(...ofertasDeEmprestimo(cat, c, usados, 1));

  // Sem vínculo e sem proposta: um clube de nível compatível oferece contrato
  // (agente livre), para a carreira sempre ter caminho até o limite de idade.
  const temCaminho = ofertas.length > 0 || restante >= 1;
  if (!temCaminho && idade < 40) {
    const alvo = cat.clubes
      .filter((cl) => !usados.has(cl.id))
      .map((cl) => ({ cl, d: Math.abs(forcaClube(cat, cl.id) - (ef - 6)), sorte: r.next() }))
      .sort((x, y) => x.d - y.d || x.sorte - y.sorte)[Math.floor(r.next() * 5)];
    if (alvo) ofertas.push(montarOferta(cat, c, "transferencia", alvo.cl.id, anoNovo, 1, "Oferece contrato a um atleta livre.", 0));
  }
  // Classificação das propostas: renovação/compra primeiro, depois encaixe e papel previsto.
  const ordemPapel: Record<string, number> = { Titular: 0, "Rotação": 1, Reserva: 2, Promessa: 3 };
  const fixa = (o: Oferta) => (o.tipo === "renovacao" || o.tipo === "compra" ? 0 : 1);
  return ofertas.map((o, i) => ({ o, i })).sort((x, y) => fixa(x.o) - fixa(y.o) || (y.o.encaixe ?? 0) - (x.o.encaixe ?? 0) || ordemPapel[x.o.papel] - ordemPapel[y.o.papel] || x.i - y.i).map((x) => x.o);
}

/** Idade (na temporada seguinte) a partir da qual chegam propostas de casa. */
export const IDADE_CASA = 31;

/**
 * PC-007: propostas do país de origem para encerrar a carreira em casa.
 * Atleta fora do país (pelo clube atual; sem clube, pela última temporada)
 * e com IDADE_CASA+ na temporada seguinte recebe uma proposta por janela,
 * às vezes duas. Prioridade: ex-clubes do país (maior identificação da
 * torcida, depois o clube onde começou) e, depois, clubes de nível
 * compatível. Só entra proposta com papel em campo (nunca "Promessa").
 * Determinístico por semente e ano.
 */
export function ofertasDeCasa(cat: Catalogo, c: Carreira, usados: Set<string>, anoNovo: number, taxa: number): Oferta[] {
  const a = c.atleta;
  const idade = idadeEm(a, anoNovo);
  const pais = NAC[a.nacionalidade]?.nome;
  if (!pais || idade < IDADE_CASA || idade >= 40) return [];
  const ult = c.historico[c.historico.length - 1];
  const ondeJoga = c.vinculo ? paisDoClube(cat, c.emprestimo?.clubeId ?? c.vinculo.clubeId) : ult?.pais ?? null;
  if (!ondeJoga || ondeJoga === pais || (c.vinculo && paisDoClube(cat, c.vinculo.clubeId) === pais)) return [];
  const doPais = cat.clubes.filter((cl) => cat.liga(cl.ligaId)?.pais === pais && !usados.has(cl.id));
  if (!doPais.length) return [];
  const r = rngFrom(c.semente, "casa", anoNovo);
  const ef = nivelNaFuncao(a, a.posicao);
  const primeiro = c.historico[0]?.clubeId ?? null;
  const exClubes = new Set(c.historico.map((h) => h.clubeId));
  const ident = (id: string) => c.torcida?.[id]?.identificacao ?? 0;
  const candidatos = doPais
    .map((cl) => {
      const ex = exClubes.has(cl.id);
      const dist = Math.abs(forcaClube(cat, cl.id) - (ef - 4));
      // Ex-clube vem primeiro (identificação, depois o clube de origem); os
      // demais pela proximidade de nível, com sorteio só no desempate.
      const peso = (ex ? 1000 + ident(cl.id) * 5 + (cl.id === primeiro ? 50 : 0) : 0) - dist + r.next();
      return { cl, ex, peso };
    })
    .sort((x, y) => y.peso - x.peso);
  const out: Oferta[] = [];
  const quantas = r.chance(0.35) ? 2 : 1;
  for (const { cl, ex } of candidatos) {
    if (out.length >= quantas) break;
    const duracao = idade >= 33 ? 1 : 2;
    const motivo = [
      `O ${cl.nome} quer você para encerrar a carreira ${emPais(pais)}.`,
      ex && ident(cl.id) >= 50 ? `A torcida ainda lembra de você: identificação ${Math.round(ident(cl.id))} de 100.`
        : cl.id === primeiro ? "Foi lá que a sua carreira começou." : ex ? "Você já jogou no clube." : null,
    ].filter(Boolean).join(" ");
    const of = montarOferta(cat, c, "transferencia", cl.id, anoNovo, duracao, motivo, taxa);
    if (of.papel === "Promessa") continue;
    of.casa = true;
    out.push(of);
    usados.add(cl.id);
  }
  return out;
}

/** Destinos de empréstimo elegíveis: vaga (Titular/Rotação) e orçamento.
 *  Usado na janela e quando a diretoria autoriza a procura (PC-003). */
export function ofertasDeEmprestimo(cat: Catalogo, c: Carreira, usados: Set<string>, max: number, chave = "janela"): Oferta[] {
  const ano = c.ano, anoNovo = ano + 1;
  const a = c.atleta;
  const r = rngFrom(c.semente, "emprestimo", chave, ano);
  const ef = nivelNaFuncao(a, a.posicao);
  const valor = valorMercado(a, idadeEm(a, anoNovo));
  const out: Oferta[] = [];
  const prefereCasa = (a.reputacao ?? 0) < 30;
  const destinos = cat.clubes
    .filter((cl) => !usados.has(cl.id))
    .map((cl) => ({ cl, f: forcaClube(cat, cl.id), sorte: r.next() - (prefereCasa && domestico(cat, a.nacionalidade, cl.id) ? 0.5 : 0) - encaixeNoClube(a.pe, a.posicao, cl.id).valor * 0.15 }))
    .filter((x) => x.f <= ef + 3 && x.f >= ef - 10)
    .sort((x, y) => x.sorte - y.sorte);
  for (const { cl, f } of destinos.slice(0, 60)) {
    if (out.length >= max) break;
    const of = montarOferta(cat, c, "emprestimo", cl.id, anoNovo, 1, "", 0);
    const custo = valor * 0.1 * (of.salarioDestino ?? 1);
    if ((of.papel === "Titular" || of.papel === "Rotação") && custo <= capacidadeClube(f)) {
      const enc = encaixeNoClube(a.pe, a.posicao, cl.id);
      of.motivos = [enc.valor > 0 && enc.motivo ? enc.motivo : of.vaga!, "Tem vaga na posição e o empréstimo cabe no orçamento."];
      of.motivo = of.motivos.join(" ");
      out.push(of);
      usados.add(cl.id);
    }
  }
  return out;
}

/** "na Itália", "no Chile", "em Portugal": preposição com o artigo do país. */
export function emPais(pais: string): string {
  const no = ["Brasil", "Chile", "Equador", "Uruguai", "Paraguai", "Peru", "México", "Japão", "Catar"];
  const em = ["Portugal", "Israel"];
  return `${no.includes(pais) ? "no" : em.includes(pais) ? "em" : "na"} ${pais}`;
}

/** Direção: "ao Brasil", "à Argentina", "a Portugal". */
export function aoPais(pais: string): string {
  const em = emPais(pais);
  return em.startsWith("no ") ? `ao ${pais}` : em.startsWith("na ") ? `à ${pais}` : `a ${pais}`;
}

export function descricaoTipo(o: Oferta): string {
  return o.tipo === "renovacao" ? "Renovar" : o.tipo === "emprestimo" ? "Empréstimo" : o.tipo === "compra" ? "Compra" : "Transferência";
}

export function vinculoTexto(o: Oferta): string {
  const anos = `${o.duracao} ${o.duracao === 1 ? "ano" : "anos"}`;
  return o.tipo === "renovacao" ? `Renovação (${anos})` : o.tipo === "emprestimo" ? "Empréstimo (1 ano)" : `${o.tipo === "compra" ? "Compra" : "Transferência"} (${anos})`;
}


/**
 * Interesse concreto de outro clube durante a temporada (rumor de saída):
 * um clube com necessidade na posição, nível compatível e orçamento para a
 * taxa, observando o desempenho até aqui. Determinístico por semente e ano.
 */
export function interesseConcreto(cat: Catalogo, c: Carreira): string | null {
  const t = c.temporada;
  if (!t || !c.vinculo || t.jogoAtual < 8) return null;
  const a = c.atleta;
  const idade = idadeEm(a, t.ano + 1);
  if (idade >= 34) return null;
  const part = t.minutos / (90 * t.jogoAtual);
  const media = t.jogos ? t.notas / t.jogos : 0;
  const rep = a.reputacao ?? 0;
  if (part < 0.45 || media < 6.6) return null;
  const r = rngFrom(c.semente, "rumor", t.ano);
  if (!r.chance(clamp(0.25 + (media - 6.6) * 0.5 + rep / 100, 0, 0.85))) return null;
  const ef = nivelNaFuncao({ ...a, confianca: 0.5 }, a.posicao);
  const fAtual = forcaClube(cat, t.clubeId);
  const restante = c.vinculo.fim - t.ano;
  const taxa = restante >= 1 ? valorMercado(a, idade) : 0;
  const cands = cat.clubes
    .filter((cl) => cl.id !== t.clubeId && cl.id !== c.vinculo!.clubeId)
    .map((cl) => ({ id: cl.id, f: forcaClube(cat, cl.id), s: r.next() }))
    .filter((x) => x.f > fAtual && x.f <= ef + 6 + rep / 12 && taxa <= capacidadeClube(x.f) * 0.8)
    .filter((x) => {
      const top = principalConcorrente(gerarConcorrentes(cat, c.semente, x.id, a.posicao, t.ano + 1));
      return !!top && top.nivel <= ef + 3; // necessidade na posição
    })
    .sort((x, y) => x.s - y.s);
  return cands[0]?.id ?? null;
}
