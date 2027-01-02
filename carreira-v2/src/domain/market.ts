// Fase 8 (plano de independência) — mercado. Funções puras, só exibição, a
// partir do save e da leitura `mercado` da ponte (janela, clubes do mercado,
// recusas de empréstimo). Quem decide tudo é o motor (carreira.js).
// Pranchas: complemento 33 (Mercado e filtros), 34 (Perfil do alvo, Fazer
// proposta, Negociação), 35 (Minhas propostas, Comparar propostas, Colocar à
// venda), 36 (Minhas vendas, Empréstimo entrada/saída), 37 (Confirmar compra,
// Histórico). Decisões de 04/11: só reforços na lista; filtros da prancha +
// clube e ordenação; aumentar com valor livre (também na contraproposta);
// empréstimo de saída como o jogo; histórico em abas com a frase do jogo;
// propostas da venda: escolher (com confirmação), recusar todas ou uma;
// confirmação da compra; proposta pendente no Mercado.
import type { Career, OfferOut, OfferRole, Player, PlayerGroup } from "./types.ts";
import { offerEffectiveValue as effective, creditoDaTroca, motivoSemTroca } from "../../../public/js/motor/mercado.js";
import { moneyShort, roundsOf } from "./home.ts";
import { shortName, sortKey } from "./lineup.ts";
import { matchesPosition, positionName, type Posicao } from "./positions.ts";
import { potentialText } from "./potential.ts";
import { partnerIds } from "./partners.ts";

export interface MarketInfo {
  // JANELA-001: fechada, quando os acordos chegam e quantos ainda cabem.
  janela: { aberta: boolean; texto: string; chegaEm?: string | null; vagasAcordo?: number };
  multi: boolean;
  clubes: { id: string; nome: string; sigla: string | null; divisao: string }[];
  desconto: number;
  parcelas: number[];
  esperaRodadas: number;
  recusaEmprestimo: string[];
  // ECON-002 (v7): o motivo da recusa por jogador (ausente = "peça importante").
  motivoRecusaEmprestimo?: Record<string, string>;
  // EMPRESTIMO-DISPONIVEL: jogadores da CPU disponíveis para empréstimo.
  disponiveisEmprestimo?: string[];
  // VENDA-DISPONIVEL: jogadores que a CPU pôs à venda, com os motivos, a
  // chance de vir (maior = mais provável) e o valor que o clube aceita.
  aVenda?: SaleListing[];
  // PARIDADE-CPU · E3: agentes livres (sem taxa, só o salário).
  agentesLivres?: FreeAgent[];
}
export interface FreeAgent { id: string; nome: string; grupo: PlayerGroup; idade: number | null; overall: number; potencial: number | null; salario: number; ultimoClube: string | null; lesionado: boolean }
export interface SaleListing { id: string; clubeId: string; motivos: string[]; motivo: string; papelNoSeuTime: "titular" | "rotacao" | "reserva"; chance: number; valorMinimo: number }
export const DIVISION: Record<string, string> = { brasileirao: "Série A", serie_b: "Série B", serie_c: "Série C" };
// DESEMPENHO-001: com muitas ligas o Mercado filtra milhares de nomes a cada
// tecla; o nome normalizado fica guardado (nomes se repetem entre buscas).
const NORM = new Map<string, string>();
const norm = (s: string) => {
  let v = NORM.get(s);
  if (v === undefined) { v = s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); if (NORM.size > 60000) NORM.clear(); NORM.set(s, v); }
  return v;
};

// ---------- Lista e filtros (CAP05-T01) ----------
export type MarketSort = "valor" | "overall" | "idade";
export interface Range { min: number | null; max: number | null }
export interface MarketFilters { q: string; pos: "todas" | PlayerGroup | Posicao; country?: string; div: string; club: string; ovr: Range; age: Range; val: Range; sort: MarketSort; loan: boolean; sale?: boolean; fav?: boolean }
export const NO_MARKET_FILTERS: MarketFilters = { q: "", pos: "todas", country: "", div: "", club: "", ovr: { min: null, max: null }, age: { min: null, max: null }, val: { min: null, max: null }, sort: "valor", loan: false, sale: false, fav: false };
const rangeOn = (r: Range) => r.min != null || r.max != null;
const inRange = (v: number | undefined, r: Range) => (r.min == null || (v ?? -Infinity) >= r.min) && (r.max == null || (v ?? Infinity) <= r.max);
export function marketFiltersActive(f: MarketFilters): number {
  return [f.pos !== "todas", !!f.country, !!f.div, !!f.club, rangeOn(f.ovr), rangeOn(f.age), rangeOn(f.val), f.sort !== "valor", !!f.loan || !!f.sale, !!f.fav].filter(Boolean).length;
}
export interface MarketRow { player: Player; clubId: string; clubName: string; clubShort: string | null; division: string | null; pendingOfferId: string | null; pendingRefused: boolean; pendingAgreed?: boolean; loanAvailable: boolean; sale: SaleListing | null; fav: boolean; partner?: boolean; showcase?: boolean }
// ONBOARDING-001: a vitrine (atletas das ligas escolhidas cujo clube ainda
// não está no save) e os nomes das ligas e dos países.
export interface ShowcaseClub { id: string; nome: string; sigla: string | null; escudo: string | null; divisao: string; pais: string; ligaNome: string }
export interface Showcase { clubes: ShowcaseClub[]; elencos: Record<string, Player[]> }
export interface LeagueName { nome: string; pais: string; paisNome: string }
export interface MarketExtra { showcase?: Showcase | null; leagues?: Record<string, LeagueName> | null }
export function leagueNames(op: { paises: { codigo: string; nome: string; ligas: { id: string; nome: string }[] }[] } | null | undefined): Record<string, LeagueName> {
  const out: Record<string, LeagueName> = {};
  for (const p of op?.paises || []) for (const l of p.ligas) out[l.id] = { nome: DIVISION[l.id] || l.nome, pais: p.codigo, paisNome: p.nome };
  return out;
}
// Ligas e países presentes no Mercado (para os filtros).
export function marketLeagues(info: MarketInfo, x?: MarketExtra) {
  const L = x?.leagues || {};
  const ids = [...new Set([...info.clubes.map((c) => c.divisao), ...(x?.showcase?.clubes || []).map((c) => c.divisao)])];
  // Na ordem do catálogo (o Brasil primeiro).
  const ordem = Object.keys(L);
  const pos = (id: string) => { const i = ordem.indexOf(id); return i < 0 ? (DIVISION[id] ? -1 : 1e6) : i; };
  ids.sort((a, b) => pos(a) - pos(b) || a.localeCompare(b));
  const ligas = ids.map((id) => ({ id, nome: DIVISION[id] || L[id]?.nome || id, pais: L[id]?.pais || (DIVISION[id] ? "BR" : ""), paisNome: L[id]?.paisNome || (DIVISION[id] ? "Brasil" : "") }));
  const paises = [...new Map(ligas.filter((l) => l.pais).map((l) => [l.pais, { codigo: l.pais, nome: l.paisNome }])).values()];
  return { ligas, paises };
}
const baseId = (id: string | number) => String(id).replace(/~\d+$/, "");
// Mesmo universo de allMarketPlayers (sem os seus e sem quem você emprestou)
// e a mesma ordem de renderMercado (valor; overall; idade). ONBOARDING-001:
// mais a vitrine; cada atleta uma vez.
export function marketList(career: Career, info: MarketInfo, f: MarketFilters, x?: MarketExtra): MarketRow[] {
  const L = x?.leagues || {};
  const countryOf = (div: string) => L[div]?.pais || (DIVISION[div] ? "BR" : "");
  const pending = new Map((career.pendingOffersOut || []).map((o) => [String(o.playerId), o]));
  const q = norm(f.q.trim());
  const loanSet = new Set(info.disponiveisEmprestimo || []);
  const saleMap = new Map((info.aVenda || []).map((s) => [`${s.clubeId}:${s.id}`, s]));
  const favs = new Set(career.favoritos || []);
  const partners = partnerIds(career);
  const rows: MarketRow[] = [];
  const inSave = new Set(info.clubes.map((c) => c.id));
  const sources: { c: { id: string; nome: string; sigla: string | null; divisao: string }; squad: Player[]; showcase: boolean }[] = [
    ...info.clubes.map((c) => ({ c, squad: (career.leagueSquads || {})[c.id] || [], showcase: false })),
    ...(x?.showcase?.clubes || []).filter((c) => !inSave.has(c.id)).map((c) => ({ c, squad: x!.showcase!.elencos[c.id] || [], showcase: true })),
  ];
  // Cada atleta uma vez: o da vitrine sai se já aparece num clube do save ou
  // num clube anterior da vitrine. Entre os clubes do save, como antes.
  const seen = new Set<string>();
  for (const { c, squad, showcase } of sources) {
    if (showcase || c.id === String(career.clubId)) continue;
    for (const p of squad) if (p.onLoanFromClubId == null) seen.add(baseId(p.id));
  }
  const owner = new Map<string, string>();
  for (const { c, squad, showcase } of sources) {
    if (!showcase) continue;
    for (const p of squad) { const k = baseId(p.id); if (!seen.has(k) && !owner.has(k)) owner.set(k, c.id); }
  }
  for (const { c, squad, showcase } of sources) {
    if (c.id === String(career.clubId)) continue;
    if (f.country && countryOf(c.divisao) !== f.country) continue;
    if (f.div && c.divisao !== f.div) continue;
    if (f.club && c.id !== f.club) continue;
    const clubHit = q && (norm(c.nome).includes(q) || (c.sigla ? norm(c.sigla).includes(q) : false));
    for (const p of squad) {
      if (p.onLoanFromClubId != null) continue;
      if (showcase && owner.get(baseId(p.id)) !== c.id) continue;
      const loanAvailable = loanSet.has(String(p.id));
      if (f.loan && !loanAvailable) continue;
      const sale = saleMap.get(`${c.id}:${p.id}`) || null;
      if (f.sale && !sale) continue;
      const fav = favs.has(String(p.id));
      if (f.fav && !fav) continue;
      if (f.pos !== "todas" && !matchesPosition(p, f.pos)) continue; // POSICOES-001: setor ou posição
      if (!inRange(p.overall, f.ovr) || !inRange(p.age, f.age) || !inRange(p.value, f.val)) continue;
      if (q && !clubHit && !norm(p.name).includes(q)) continue;
      rows.push({ player: p, clubId: c.id, clubName: c.nome, clubShort: c.sigla, division: DIVISION[c.divisao] || L[c.divisao]?.nome || null, showcase,
        pendingOfferId: pending.get(String(p.id))?.id || null, pendingRefused: pending.get(String(p.id))?.status === "recusada", pendingAgreed: pending.get(String(p.id))?.status === "acordada", loanAvailable, sale, fav, partner: partners.has(c.id) });
    }
  }
  const by = { valor: (a: MarketRow, b: MarketRow) => (b.player.value || 0) - (a.player.value || 0),
    overall: (a: MarketRow, b: MarketRow) => (b.player.overall - a.player.overall) || ((b.player.value || 0) - (a.player.value || 0)),
    idade: (a: MarketRow, b: MarketRow) => ((a.player.age || 0) - (b.player.age || 0)) || (b.player.overall - a.player.overall) }[f.sort];
  // EMPRESTIMO-DISPONIVEL: com o filtro, jovens até 23 anos primeiro.
  const young = (r: MarketRow) => ((r.player.age ?? 99) <= YOUNG_LOAN_AGE ? 0 : 1);
  // VENDA-DISPONIVEL: com o filtro, mais chance de vir primeiro; depois o overall.
  if (f.sale) return rows.sort((a, b) => ((b.sale?.chance || 0) - (a.sale?.chance || 0)) || (b.player.overall - a.player.overall) || by(a, b));
  return rows.sort(f.loan ? (a, b) => (young(a) - young(b)) || by(a, b) : by);
}
export const YOUNG_LOAN_AGE = 23;
export function findTarget(career: Career, clubId: string, playerId: string): Player | null {
  return ((career.leagueSquads || {})[clubId] || []).find((p) => String(p.id) === String(playerId)) || null;
}

// ---------- Perfil do alvo (CAP05-T02) ----------
export function buildTarget(career: Career, info: MarketInfo, clubId: string, p: Player) {
  // Uma proposta recusada não impede outra (a nova substitui a recusada).
  const pending = (career.pendingOffersOut || []).find((o) => String(o.playerId) === String(p.id) && o.status !== "recusada") || null;
  const refused = (career.pendingOffersOut || []).find((o) => String(o.playerId) === String(p.id) && o.status === "recusada") || null;
  const open = info.janela.aberta;
  const semVaga = !open && (info.janela.vagasAcordo ?? 0) <= 0;
  const loanRefused = info.recusaEmprestimo.includes(String(p.id));
  return {
    short: shortName(p.name), position: positionName(p),
    facts: [
      { label: "Idade", value: p.age != null ? `${p.age} anos` : "—" },
      { label: "Overall", value: String(p.overall) },
      { label: "Potencial", value: potentialText(p) || "Não avaliado" },
      { label: "Contrato", value: p.contractUntil != null ? `Até ${p.contractUntil}` : "—" },
      { label: "Salário mensal", value: p.wage != null ? moneyShort(p.wage) : "—" },
      { label: "Valor de mercado", value: p.value != null ? moneyShort(p.value) : "—" },
    ],
    attrs: [
      { label: "Ataque", value: p.atk != null ? String(p.atk) : "—" },
      { label: "Defesa", value: p.def != null ? String(p.def) : "—" },
      { label: "Físico", value: p.phys != null ? String(p.phys) : "—" },
    ],
    pendingOfferId: pending ? pending.id : null,
    refused: refused ? { id: refused.id, motivo: refused.motivo || null } : null,
    propose: pending ? { ok: false as const, why: pending.status === "acordada" ? `Acordo fechado: ele chega ${pending.chegaEm || "na abertura da janela"}.` : "Você já tem uma proposta por esse jogador." }
      : semVaga ? { ok: false as const, why: LIMITE_ACORDOS } : { ok: true as const, why: null },
    loan: loanRefused ? { ok: false as const, why: info.motivoRecusaEmprestimo?.[String(p.id)] || "O clube não empresta: é peça importante demais." } : semVaga ? { ok: false as const, why: LIMITE_ACORDOS } : { ok: true as const, why: null },
    // JANELA-001 (J10): fora da janela dá para negociar; o jogador chega na abertura.
    aviso: open ? null : foraDaJanelaTexto(info),
    clubId,
  };
}
// Valor inicial da proposta: o de mercado, com o desconto do boost da Loja
// quando houver (openOfferModal).
export function initialOffer(p: Player, discountPct: number, sale?: SaleListing | null): number {
  const v = p.value || 0;
  const comDesconto = discountPct ? Math.round(v * (1 - discountPct / 100)) : v;
  // VENDA-DISPONIVEL: à venda, abre com o valor que o clube aceita (90%).
  return sale && sale.valorMinimo > 0 ? Math.min(comDesconto, sale.valorMinimo) : comDesconto;
}
export function saleOf(info: MarketInfo | null | undefined | "erro", clubId: string, playerId: string): SaleListing | null {
  if (!info || info === "erro") return null;
  return (info.aVenda || []).find((s) => s.clubeId === String(clubId) && s.id === String(playerId)) || null;
}
export const installmentsLabel = (n: number) => (n > 1 ? `${n}x` : "À vista (1x)");

// ---------- Termos para o atleta (FASE1-MER, MER-03/04) ----------
export const ROLE: Record<OfferRole, string> = { titular: "Titular", rotacao: "Rotação", reserva: "Reserva" };
export const ROLES: OfferRole[] = ["titular", "rotacao", "reserva"];
export const YEARS = [1, 2, 3, 4, 5];
export const yearsLabel = (n: number) => `${n} ${n === 1 ? "temporada" : "temporadas"}`;
// O que o atleta deve achar do salário, pela prévia do motor (o salário que
// ele aceitaria em cada papel). Só orienta: quem decide é o motor.
export function wageHint(offered: number, expected: number | undefined, current: number | undefined): { text: string; tone: "pos" | "neg" | null } | null {
  if (!expected || !offered) return null;
  if (offered >= expected) return { text: `Salário dentro do que ele espera para esse papel (cerca de ${moneyShort(expected)}).`, tone: "pos" };
  const gap = Math.round((1 - offered / expected) * 100);
  return { text: `Ele deve esperar cerca de ${moneyShort(expected)} para esse papel${current ? ` (hoje ganha ${moneyShort(current)})` : ""}. Abaixo disso (${gap}% a menos), pode pedir mais ou recusar.`, tone: "neg" };
}

// ---------- Minhas propostas (CAP05-N02) e negociação (CAP05-T04) ----------
// JANELA-001: o aviso fora da janela e o limite de acordos (J7).
export const LIMITE_ACORDOS = "Você já tem 3 negociações fora da janela (acordos e propostas). Espere a janela abrir para fazer outra.";
export function foraDaJanelaTexto(info: MarketInfo): string {
  return `Fora da janela: se fechar, o jogador chega ${info.janela.chegaEm || "na abertura da janela"}.`;
}
export function offerStatus(o: OfferOut): { text: string; tone: "gold" | "neg" | null } {
  if (o.status === "acordada") return { text: `Acordo fechado · chega ${o.chegaEm || "na abertura da janela"}`, tone: "gold" };
  if (o.status === "recusada") return { text: o.recusadoPor === "atleta" ? "Recusada pelo jogador" : "Recusada", tone: "neg" };
  if (o.status === "pede-salario") return { text: "Pede mais salário", tone: "gold" };
  if (o.status === "countered") return { text: "Contraproposta", tone: "gold" };
  if (o.rivalOffer) return { text: "Concorrência", tone: "neg" };
  return { text: "Aguardando", tone: null };
}
export function buildNegotiation(o: OfferOut) {
  const rival = o.rivalOffer || null;
  let analysis: string | null = null;
  if (rival) {
    // offerCompareAnalysisText (carreira.js), mesmo critério.
    // Peso da proposta parcelada: offerEffectiveValue do motor (-3% por parcela extra).
    const mineWins = effective(o.offerValue, o.installments) >= effective(rival.offerValue, rival.installments);
    const cheaperMine = o.offerValue < rival.offerValue, fasterMine = o.installments <= rival.installments;
    analysis = mineWins
      ? (cheaperMine ? "Sua proposta é mais barata e ainda assim competitiva no pagamento: você está na frente, mas nada garantido até o clube decidir."
        : `Sua proposta paga mais rápido que a do ${rival.clubName}: isso pesa a seu favor, mesmo sem ser a mais alta.`)
      : (fasterMine ? `O ${rival.clubName} está oferecendo mais: considere aumentar sua proposta antes que o clube decida.`
        : `O ${rival.clubName} paga mais rápido (menos parcelas) e isso pesa a favor dele: considere aumentar ou pagar mais à vista.`);
  }
  return {
    short: shortName(o.playerName), club: o.clubName, status: offerStatus(o),
    mine: { value: moneyShort(o.offerValue), installments: installmentsLabel(o.installments), trade: o.troca ? `${shortName(o.troca.nome)} (abate ${moneyShort(o.troca.credito)})` : null },
    market: moneyShort(o.marketValue),
    counter: o.status === "countered" && o.counterValue != null ? moneyShort(o.counterValue) : null,
    // JANELA-001: acordo fechado fora da janela (não se cancela, J7).
    agreed: o.status === "acordada" ? (o.tipo === "emprestimo"
      ? `Acordo de empréstimo fechado. ${shortName(o.playerName)} chega ${o.chegaEm || "na abertura da janela"}, quando a janela abrir. Até lá ele joga pelo ${o.clubName}.`
      : `Acordo fechado. ${shortName(o.playerName)} chega ${o.chegaEm || "na abertura da janela"}, quando a janela abrir: o pagamento e o salário começam nesse dia. Até lá ele joga pelo ${o.clubName}. O acordo não pode ser desfeito.`) : null,
    wait: o.status !== "pending" ? null : `O ${o.clubName} responde em ${o.roundsLeft} ${o.roundsLeft === 1 ? "rodada" : "rodadas"}.`,
    // FASE1-MER: termos oferecidos ao atleta, a resposta e o que dá para fazer.
    terms: o.salario != null ? [
      { label: "Salário oferecido", value: `${moneyShort(o.salario)}/mês` },
      { label: "Papel prometido", value: ROLE[o.papel || "rotacao"] },
      { label: "Contrato", value: yearsLabel(o.anos || 3) },
    ] : null,
    reason: o.motivo || null,
    askedWage: o.status === "pede-salario" && o.salarioPedido ? moneyShort(o.salarioPedido) : null,
    refused: o.status === "recusada",
    open: o.status === "pending" || o.status === "countered",
    rival: rival ? { club: rival.clubName, value: moneyShort(rival.offerValue), installments: installmentsLabel(rival.installments) } : null,
    analysis,
    // Aumentar: no mínimo acima da atual; sugestão = o pedido do clube, o
    // valor do concorrente ou o de mercado (increaseOffer/increaseOfferFromCompare).
    minRaise: o.offerValue + 1000,
    suggestedRaise: Math.max(o.offerValue + 1000, o.counterValue ?? (rival ? rival.offerValue : o.marketValue)),
  };
}

// SEMANA-001 (R04): cada proposta mostra quanto entra agora (1ª parcela) e
// a lista marca a de maior valor garantido e a de mais dinheiro agora.
type RawSaleOffer = { id: string; clubName: string; value: number; installments: number };
export function saleOffers(list: RawSaleOffer[]) {
  const now = (o: RawSaleOffer) => Math.round((o.value || 0) / Math.max(1, o.installments || 1));
  const best = list.length > 1 ? list.reduce((a, b) => (b.value > a.value ? b : a)) : null;
  const fast = list.length > 1 ? list.reduce((a, b) => (now(b) > now(a) ? b : a)) : null;
  return list.map((o) => {
    const tags: string[] = [];
    if (best && o.id === best.id) tags.push("Maior valor garantido");
    if (fast && o.id === fast.id) tags.push("Mais dinheiro agora");
    return { id: o.id, club: o.clubName, value: moneyShort(o.value), installments: installmentsLabel(o.installments), now: moneyShort(now(o)), tags };
  });
}

// ---------- Minhas vendas (CAP05-N05) e propostas recebidas (CAP05-N03) ----------
export function buildSales(career: Career) {
  return (career.pendingListings || []).filter((l) => l.id).map((l) => {
    const p = (career.squad || []).find((x) => String(x.id) === String(l.playerId));
    return {
      id: l.id!, playerId: String(l.playerId), short: shortName(l.playerName || p?.name || ""), position: p ? positionName(p) : "",
      asking: moneyShort(l.askingValue || 0), market: moneyShort(l.marketValue ?? p?.value ?? 0),
      offers: saleOffers(l.offers || []),
    };
  });
}

// ---------- Histórico (CAP05-T07) ----------
// Mesma classificação de transferLogIcon (carreira.js). Tentativas de compra
// que não deram certo entram em Compras; registros que não envolvem o seu
// clube (negócios entre outros clubes) não aparecem.
export type HistoryTab = "compras" | "vendas" | "emprestimos";
export function classifyLog(text: string): HistoryTab | null {
  if (/^Você contratou\b|^Você acionou a cláusula e comprou\b/.test(text)) return "compras";
  if (/^Você vendeu\b|acionou a cláusula de compra e ficou definitivamente com/.test(text)) return "vendas";
  if (/^Você emprestou\b|^Você pegou\b.*emprestado|voltou (do|pro) /.test(text)) return "emprestimos";
  if (/^Você retirou sua proposta|venceu a disputa por|recusou sua proposta/.test(text)) return "compras";
  return null;
}
export function buildHistory(career: Career, tab: HistoryTab) {
  const all = (career.transferLog || []).filter((e) => classifyLog(e.text));
  return { total: all.length, items: all.filter((e) => classifyLog(e.text) === tab).map((e) => ({ round: `Rodada ${e.round}`, text: e.text })) };
}

// ---------- Empréstimo ----------
export type LoanDuration = "temporada" | "meia";
export type LoanClause = "nenhuma" | "opcional" | "obrigatoria";
// finalizeLoanIn: salário reduzido arredondado a R$ 100.
export const loanWage = (wage: number, pct: number) => Math.round((wage * (pct / 100)) / 100) * 100;

// Seus jogadores que podem ir a mercado (venda/empréstimo) — elenco principal.
export function mySellable(career: Career): Player[] {
  return (career.squad || []).filter((p) => p.origin === "principal").sort((a, b) => sortKey(a) - sortKey(b));
}

// ---------- MERCADO-001, etapa 4: custo da oferta (economia v5) ----------
// A avaliação do motor (ponte.previaProposta com termos { entrada, meses }):
// o que se paga agora, a parcela mensal e o espaço antes e depois.
export interface Envelopes { reserva: number; entrada: number; parcelas: number; folha: number; orcamento: number | null }
export interface Capacity {
  ok: boolean;
  motivo: "orcamento" | "caixa" | "parcelas" | "folha" | "fluxo" | "reserva" | null;
  // ECON-002 (v7): cabe, mas com a receita 10% menor o caixa ficaria negativo.
  risco?: boolean;
  piorAdverso?: number | null;
  faltam?: number;
  mensagem: string | null;
  paga?: { agora: number; porMes: number; meses: number; total: number; salario: number };
  antes?: Envelopes;
  depois?: Envelopes;
}
export interface PayTerms { parcelado: boolean; entradaPct: number; meses: number }
// Condições iniciais (handoff, seção 3): à vista; parcelado abre com 30% de
// entrada (faixa 20%–40%) e 12 meses (até 24).
export const ENTRY_PCTS = [20, 30, 40, 60, 100];
export const MONTHS = [6, 12, 18, 24];
export const DEFAULT_TERMS: PayTerms = { parcelado: false, entradaPct: 30, meses: 12 };
// Os termos para o motor: à vista, sem termos (a taxa inteira é a entrada).
export function engineTerms(t: PayTerms, value: number): { entrada: number; meses: number } | null {
  if (!t.parcelado) return null;
  return { entrada: Math.round((value * t.entradaPct) / 100 / 1000) * 1000, meses: Math.max(1, Math.min(24, t.meses)) };
}
// Os três números da oferta e o detalhe.
// - Paga agora: a entrada (ou a taxa à vista).
// - Custo mensal total: salário + parcela do mês (o mês apresentado é o 1º).
// - Compromisso total: a taxa inteira + o salário pelo contrato (anos × 12).
export function offerCost(c: Capacity | undefined | null, years: number) {
  if (!c || !c.paga) return null;
  const p = c.paga;
  const mensal = p.salario + p.porMes;
  const meses = Math.max(1, years) * 12;
  const compromisso = p.total + p.salario * meses;
  const detalheMensal = p.porMes > 0
    ? `${moneyShort(mensal)}/mês por ${p.meses} ${p.meses === 1 ? "mês" : "meses"} (salário ${moneyShort(p.salario)} + parcela ${moneyShort(p.porMes)}); depois ${moneyShort(p.salario)}/mês`
    : `Só o salário: ${moneyShort(p.salario)}/mês`;
  const detalheTotal = `Taxa ${moneyShort(p.total)}${p.porMes > 0 ? ` (${moneyShort(p.agora)} agora + ${p.meses}× ${moneyShort(p.porMes)})` : ""} + salário por ${years} ${years === 1 ? "ano" : "anos"}`;
  return {
    rows: [
      { label: "Paga agora", value: moneyShort(p.agora) },
      { label: "Custo mensal total", value: `${moneyShort(mensal)}/mês` },
      { label: "Compromisso total", value: moneyShort(compromisso) },
    ],
    detalheMensal, detalheTotal,
    bloqueio: c.ok ? null : { motivo: c.motivo, texto: c.mensagem || "A operação não cabe nas finanças do clube.", faltam: c.faltam || 0 },
    risco: c.ok && c.risco ? `Cabe, mas é arriscado: se as receitas caírem 10%, o caixa chega a ${moneyShort(c.piorAdverso || 0)} nos próximos 12 meses.` : null,
    espacos: c.antes && c.depois ? [
      { label: "Caixa livre para entradas", antes: c.antes.entrada, depois: c.depois.entrada },
      { label: "Espaço para parcelas (mês)", antes: c.antes.parcelas, depois: c.depois.parcelas },
      { label: "Espaço na folha (mês)", antes: c.antes.folha, depois: c.depois.folha },
    ] : [],
  };
}

// ---------- Resumo do mercado na temporada (SEMANA-001, R04) ----------
// O registro de transferências e o caixa guardam só a rodada, sem o ano;
// como os dois vêm do mais recente para o mais antigo, a temporada atual é
// o trecho do começo em que a rodada não volta a subir.
function daTemporada<T extends { round: number }>(list: T[] | undefined, round: number): T[] {
  const out: T[] = [];
  let last = Math.max(0, round);
  for (const e of list || []) {
    const r = Number(e.round) || 0;
    if (r > last) break;
    out.push(e); last = r;
  }
  return out;
}
const SALDO_TIPOS = new Set(["transferencia", "venda", "parcela"]);
// LACUNAS-001 (G5): a janela de um registro — o carimbo do motor
// (semana.janelaDoMercado: "ano:1|2") ou, nos antigos, a rodada (a 2ª janela
// começa na metade das rodadas).
export function windowOf(career: Career, e: { round: number; jan?: string }): 1 | 2 {
  if (e.jan && e.jan.startsWith(`${career.seasonYear}:`)) return e.jan.endsWith(":2") ? 2 : 1;
  return (Number(e.round) || 0) > Math.floor(roundsOf(career) / 2) ? 2 : 1;
}
export const WINDOW_LABEL: Record<1 | 2, string> = { 1: "Janela de início da temporada", 2: "Janela do meio da temporada" };
export function marketSeasonSummary(career: Career, janela?: 1 | 2) {
  const round = career.currentRound || 0;
  const inWin = <T extends { round: number; jan?: string }>(l: T[]) => (janela ? l.filter((e) => windowOf(career, e) === janela) : l);
  const logs = inWin(daTemporada(career.transferLog, round));
  const count = (t: HistoryTab) => logs.filter((l) => classifyLog(l.text) === t && !/recusou|retirou|venceu a disputa/.test(l.text)).length;
  const saldo = inWin(daTemporada(career.financeLedger, round)).filter((e) => SALDO_TIPOS.has(e.type)).reduce((t, e) => t + (e.amount || 0), 0);
  const abertas = (career.pendingOffersOut || []).filter((o) => o.status !== "acordada").length;
  const andamento = abertas + (career.pendingListings || []).length + (career.loanOffersIn || []).length + (career.pendingOffer ? 1 : 0);
  const encerradas = logs.filter((l) => classifyLog(l.text)).length;
  return {
    entradas: count("compras"), saidas: count("vendas"), emprestimos: count("emprestimos"),
    saldo, saldoLabel: `${saldo > 0 ? "+" : saldo < 0 ? "−" : ""}${moneyShort(Math.abs(saldo))}`,
    andamento, encerradas,
  };
}
// A janela atual e, no meio da temporada, a anterior.
export function marketWindows(career: Career) {
  const atual = windowOf(career, { round: career.currentRound || 0 });
  const anterior = atual === 2 ? marketSeasonSummary(career, 1) : null;
  return { atual, label: WINDOW_LABEL[atual], resumo: marketSeasonSummary(career, atual), anterior: anterior && anterior.encerradas ? anterior : null };
}

// LACUNAS-001 (G7a): quem do seu elenco pode entrar na troca, com o crédito
// (valor de mercado −20%, nunca acima da proposta). Ordem: maior crédito.
export interface TradeOption { id: string; name: string; credit: number }
export function tradeOptions(career: Career, offerValue: number): TradeOption[] {
  return (career.squad || [])
    .filter((p) => !motivoSemTroca(career, p))
    .map((p) => ({ id: String(p.id), name: shortName(p.name), credit: creditoDaTroca(p, offerValue) }))
    .filter((t) => t.credit > 0)
    .sort((a, b) => b.credit - a.credit);
}

// ---------- VISUAL-001 (etapa 5): cartão do alvo ----------
// "Vira titular": o alvo comparado ao titular mais fraco do mesmo setor
// (goleiro, defesa, meio, ataque) na sua escalação, pelo overall.
export interface StarterVerdict { kind: "titular" | "briga" | "reserva"; label: string; sub: string }
export function starterVerdict(career: Career, p: Player): StarterVerdict {
  const byId = new Map((career.squad || []).map((x) => [String(x.id), x]));
  const mine = (career.lineup?.starters || []).map((id) => (id ? byId.get(String(id)) : undefined)).filter((x): x is Player => !!x && x.group === p.group);
  if (!mine.length) return { kind: "titular", label: "Vira titular", sub: "Você não tem titular no setor" };
  const weak = mine.slice().sort((a, b) => (a.overall - b.overall) || String(a.id).localeCompare(String(b.id)))[0];
  const who = `${shortName(weak.name)} (O-${weak.overall})`;
  if (p.overall > weak.overall) return { kind: "titular", label: "Vira titular", sub: `No lugar de ${who}` };
  if (p.overall === weak.overall) return { kind: "briga", label: "Briga pela vaga", sub: `Mesmo nível de ${who}` };
  return { kind: "reserva", label: "Chega como reserva", sub: `Abaixo de ${who}` };
}
/** Barras de ataque, defesa e físico (0–100); null quando o motor não tem o valor. */
export function attrBars(p: Player): { label: string; value: number | null }[] {
  const v = (x: number | undefined) => (x == null ? null : Math.max(0, Math.min(100, Math.round(x))));
  return [{ label: "Ataque", value: v(p.atk) }, { label: "Defesa", value: v(p.def) }, { label: "Físico", value: v(p.phys) }];
}

// VISUAL-001 (sobras) — "Passar": o próximo alvo da lista do Mercado (na
// ordem e com os filtros que estavam na tela), pulando o que não existe
// mais no save. null quando o alvo não veio da lista ou é o último.
export interface TargetRef { clubId: string; id: string }
export function nextTarget(order: TargetRef[], clubId: string, id: string, exists: (r: TargetRef) => boolean): TargetRef | null {
  const i = order.findIndex((r) => r.clubId === clubId && r.id === id);
  if (i < 0) return null;
  for (let j = i + 1; j < order.length; j++) if (exists(order[j])) return order[j];
  return null;
}
