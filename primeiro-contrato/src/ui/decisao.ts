// Decisão de carreira (PC-005): estado de interface da comparação da janela.
// Puro e testável: monta as opções por clube a partir da decisão pendente,
// escolhe as colunas iniciais, troca colunas, reconcilia depois de uma
// negociação e descreve ações e termos efetivos. Não muda o save: aceitar,
// permanecer e negociar continuam nas operações do motor (`decidir`,
// `negociar`) com os identificadores de caminho que o motor já usa.
import type { Catalogo } from "../engine/catalogo.ts";
import type { Carreira, Oferta, Pendente } from "../engine/estado.ts";
import { formatarDinheiro } from "../engine/financas.ts";
import { pedidosDisponiveis, termosDoCaminho } from "../engine/negociacao.ts";
import { aoPais } from "../engine/mercado.ts";
import { NAC } from "../engine/atleta.ts";

/** Uma opção da comparação = um clube. O clube atual junta, numa opção só,
 *  a renovação proposta (se houver) e o contrato vigente ("ficar"). */
export type OpcaoDecisao = {
  chave: string; // "atual" ou o id da proposta externa
  clubeId: string;
  clubeNome: string;
  atual: boolean;
  /** Caminhos do motor que esta opção pode assinar, do preferido ao último
   *  (termos negociados antes dos originais; renovação antes de cumprir). */
  variantes: string[];
  /** Caminho base usado para negociar (sem `#neg`). */
  baseNegociacao: string;
};

const NEG = "#neg";
const base = (id: string) => (id.endsWith(NEG) ? id.slice(0, -NEG.length) : id);

/** Opções válidas da janela, na ordem atual do jogo (externas pela ordem das
 *  propostas; o clube atual por último). */
export function opcoesDaDecisao(c: Carreira, p: Pendente): OpcaoDecisao[] {
  const ids = new Set(p.opcoes.map((o) => o.id));
  const ofertas = p.ofertas ?? [];
  const atualId = c.vinculo?.clubeId ?? null;
  const ehDoAtual = (id: string) => id === "ficar" || ofertas.find((o) => o.id === id)?.tipo === "renovacao" && ofertas.find((o) => o.id === id)?.clubeId === atualId;
  const variantesDe = (b: string) => [`${b}${NEG}`, b].filter((x) => ids.has(x));
  const externas: OpcaoDecisao[] = [];
  const vistos = new Set<string>();
  for (const o of p.opcoes) {
    const b = base(o.id);
    if (vistos.has(b) || ehDoAtual(b)) continue;
    vistos.add(b);
    const of = ofertas.find((x) => x.id === b);
    if (!of) continue;
    const variantes = variantesDe(b);
    if (variantes.length) externas.push({ chave: b, clubeId: of.clubeId, clubeNome: of.clubeNome, atual: false, variantes, baseNegociacao: b });
  }
  const renov = ofertas.find((o) => o.tipo === "renovacao" && o.clubeId === atualId);
  const varAtual = [...(renov ? variantesDe(renov.id) : []), ...variantesDe("ficar")];
  const out = [...externas];
  if (c.vinculo && varAtual.length) {
    out.push({
      chave: "atual", clubeId: c.vinculo.clubeId, clubeNome: c.vinculo.clubeNome, atual: true, variantes: varAtual,
      baseNegociacao: renov && (ids.has(renov.id) || ids.has(renov.id + NEG)) ? renov.id : "ficar",
    });
  }
  return out;
}

/** Colunas ao abrir: primeira proposta externa e o clube atual; sem clube
 *  atual, as duas primeiras propostas; uma opção, uma coluna; nenhuma, vazio. */
export function colunasIniciais(ops: OpcaoDecisao[]): string[] {
  const atual = ops.find((o) => o.atual);
  const ext = ops.filter((o) => !o.atual);
  if (atual && ext.length) return [ext[0].chave, atual.chave];
  return ops.slice(0, 2).map((o) => o.chave);
}

/** Troca só a coluna `idx`. Um clube nunca aparece dos dois lados. A seleção
 *  é limpa só se o clube selecionado saiu da comparação. */
export function trocarColuna(cols: string[], idx: number, chave: string, sel: string | null): { cols: string[]; sel: string | null } {
  if (cols.some((x, i) => i !== idx && x === chave)) return { cols, sel };
  const novas = cols.map((x, i) => (i === idx ? chave : x));
  return { cols: novas, sel: sel && novas.includes(sel) ? sel : null };
}

/** Depois de uma mudança no save (proposta retirada, novos destinos):
 *  mantém as colunas válidas e completa com a próxima opção disponível. */
export function reconciliar(cols: string[], ops: OpcaoDecisao[], sel: string | null): { cols: string[]; sel: string | null } {
  const validas = new Set(ops.map((o) => o.chave));
  const alvo = Math.min(2, ops.length);
  const out = cols.filter((x) => validas.has(x));
  if (out.length < alvo) {
    const ini = colunasIniciais(ops);
    for (const x of [...ini, ...ops.map((o) => o.chave)]) if (out.length < alvo && !out.includes(x)) out.push(x);
  }
  return { cols: out, sel: sel && out.includes(sel) ? sel : null };
}

/** Caminho efetivo da opção: a variante escolhida (se ainda válida) ou a
 *  preferida. */
export function caminhoEfetivo(op: OpcaoDecisao, escolha: Record<string, string>): string {
  const e = escolha[op.chave];
  return e && op.variantes.includes(e) ? e : op.variantes[0];
}

export type Acoes = { primaria: string; confirmar: string; negociar: string | null };

/** Ações do rodapé para a coluna selecionada. Negociar só quando o caminho
 *  base ainda não foi negociado e há pedido possível (regras do motor). */
export function acoesDa(cat: Catalogo, c: Carreira, p: Pendente, op: OpcaoDecisao): Acoes {
  const b = op.baseNegociacao;
  const of = p.opcoes.some((o) => o.id === b) ? termosDoCaminho(cat, c, p, b) : null;
  const pode = !!of && !p.negociacoes?.[b] && pedidosDisponiveis(c, of).length > 0;
  return {
    primaria: op.atual ? `Continuar no ${op.clubeNome}` : `Aceitar proposta do ${op.clubeNome}`,
    confirmar: op.atual ? "Confirmar permanência" : "Confirmar transferência",
    negociar: pode ? `Negociar com o ${op.clubeNome}` : null,
  };
}

/** Termos exibidos numa coluna (sempre do motor: proposta, negociação ou
 *  contrato vigente). */
export type Termos = {
  id: string;
  tipo: string; // etiqueta curta
  papel: string;
  minutos: [number, number];
  salario: string;
  salarioNota: string | null; // empréstimo: quem paga
  vinculo: string;
  prazo: string;
  bonus: string | null;
  compromisso: string | null;
  motivo: string | null;
  negociado: boolean;
  oferta: Oferta;
};

const anos = (n: number) => `${n} ${n === 1 ? "ano" : "anos"}`;

export function termosDe(cat: Catalogo, c: Carreira, p: Pendente, id: string): Termos | null {
  const of = termosDoCaminho(cat, c, p, id);
  if (!of) return null;
  const negociado = id.endsWith(NEG);
  const ficar = !!of.manterVinculo;
  const volta = !!p.contexto.voltaDeEmprestimo;
  const restante = c.vinculo ? c.vinculo.fim - c.ano : 0;
  const tipo = ficar ? (volta ? "Retorno" : "Contrato atual") : of.casa ? "Volta para casa" : of.tipo === "renovacao" ? "Renovação" : of.tipo === "emprestimo" ? "Empréstimo" : of.tipo === "compra" ? "Compra" : "Transferência";
  const vinculo = ficar ? `Contrato atual · ${anos(restante)}` : of.tipo === "emprestimo" ? "Empréstimo · 1 ano" : `${of.casa ? "Transferência" : tipo} · ${anos(of.duracao)}`;
  const prazo = ficar ? `Até ${c.vinculo?.fim ?? c.ano}` : of.tipo === "emprestimo" ? `Só ${c.ano + 1}, volta ao ${c.vinculo?.clubeNome ?? "clube"}` : `Até ${c.ano + of.duracao}`;
  return {
    id, tipo, negociado, oferta: of,
    papel: of.papel, minutos: of.minutosPrevistos,
    salario: of.tipo === "emprestimo" && !of.salario ? `Pago ${of.salarioDestino === 1 ? "integralmente" : "pela metade"} pelo destino` : formatarDinheiro(of.salario),
    salarioNota: of.tipo === "emprestimo" ? (of.salarioDestino === 1 ? "pago pelo destino" : "metade pelo destino") : null,
    vinculo, prazo,
    bonus: of.bonus ? `${formatarDinheiro(of.bonus, "")} com ${of.bonus.jogos} jogos` : null,
    compromisso: of.revisaoRodada ? `Revisão do papel na rodada ${of.revisaoRodada}` : of.emprestimoAutorizado ? "Empréstimo autorizado" : null,
    motivo: ficar ? null : of.motivo,
  };
}

export type Campo = "papel" | "minutos" | "salario" | "vinculo" | "prazo" | "bonus" | "compromisso";

/** Campos que mudaram entre os termos originais e os negociados. */
export function camposAlterados(orig: Termos | null, novo: Termos | null): Set<Campo> {
  const s = new Set<Campo>();
  if (!orig || !novo || !novo.negociado) return s;
  if (orig.papel !== novo.papel) s.add("papel");
  if (orig.minutos.join() !== novo.minutos.join()) s.add("minutos");
  if (orig.salario !== novo.salario) s.add("salario");
  if (orig.vinculo !== novo.vinculo) s.add("vinculo");
  if (orig.prazo !== novo.prazo) s.add("prazo");
  if ((orig.bonus ?? "") !== (novo.bonus ?? "")) s.add("bonus");
  if ((orig.compromisso ?? "") !== (novo.compromisso ?? "")) s.add("compromisso");
  return s;
}

/** Termos originais do caminho negociado (para destacar o que mudou). O
 *  motor guarda a proposta original mesmo quando ela é retirada. */
export function termosOriginais(cat: Catalogo, c: Carreira, p: Pendente, id: string): Termos | null {
  return id.endsWith(NEG) ? termosDe(cat, c, p, base(id)) : null;
}

/** Rótulo de cada variante no painel de confirmação. */
export function rotuloVariante(t: Termos): string {
  if (t.negociado) return `Termos negociados · ${t.prazo}`;
  if (t.tipo === "Contrato atual") return `Cumprir o contrato atual · ${t.prazo}`;
  if (t.tipo === "Retorno") return `Voltar ao clube · ${t.prazo}`;
  if (t.tipo === "Renovação") return `Renovar · ${t.prazo}`;
  return `Proposta original · ${t.prazo}`;
}

/** Consequência da decisão, em uma frase, para a confirmação. */
export function consequenciaDe(c: Carreira, op: OpcaoDecisao, t: Termos): string {
  const atual = c.vinculo?.clubeNome;
  if (op.atual) {
    if (t.tipo === "Retorno") return `Você volta ao ${op.clubeNome} para a temporada ${c.ano + 1}. Contrato até ${c.vinculo?.fim}.`;
    if (t.tipo === "Contrato atual") return `Você segue no ${op.clubeNome} sem renovar. O contrato termina em ${c.vinculo?.fim}.`;
    return `Você renova com o ${op.clubeNome}. Novo vínculo ${t.prazo.toLowerCase()}.`;
  }
  if (t.oferta.casa) return `Você volta ${aoPais(NAC[c.atleta.nacionalidade]?.nome ?? "")} e assina com o ${op.clubeNome}, ${t.prazo.toLowerCase()}.`;
  if (t.oferta.tipo === "emprestimo") return `Você joga ${c.ano + 1} emprestado ao ${op.clubeNome} e volta ao ${atual} no fim da temporada.`;
  return atual ? `Você deixa o ${atual} e assina com o ${op.clubeNome}, ${t.prazo.toLowerCase()}.` : `Você assina com o ${op.clubeNome}, ${t.prazo.toLowerCase()}.`;
}

/** Assinatura dos termos para detectar mudança entre exibir e confirmar. */
export function assinaturaTermos(t: Termos | null): string {
  return t ? JSON.stringify([t.id, t.oferta]) : "";
}
