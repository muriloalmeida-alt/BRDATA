/* ===================================================================
   MOTOR — DIA (SEMANA-001, "A semana do treinador", etapa 1)
   -------------------------------------------------------------------
   O relógio diário da carreira (decisão D1 do Murilo, 16/12/2026):
   dia da semana e período (manhã, tarde, noite) dentro da semana do
   calendário. As etapas da semana sem jogo (treino, obras, mercado,
   respostas, vendas, fechamento) têm dia e período fixos
   (semana.ETAPAS_DA_SEMANA) e rodam na mesma ordem de sempre.

   Funções puras sobre o save (a v2 importa este módulo para montar o
   Início, o sino e o histórico): data do relógio, rótulos, decisões
   abertas (derivadas do estado, sem lista paralela), prazos e o carimbo
   de data das notícias e avisos.

   Save: CAREER.relogioDia = { ano, wi, feitos, dia, per, pausas? } vale
   só para a semana atual (wi === calendar.idx); sem ele, ou de outra
   semana, o relógio é a segunda de manhã. CAREER.prazos = { chave:
   "AAAA-MM-DDTHH" } guarda o prazo de cada decisão aberta (nasce 7 dias
   depois de a decisão aparecer, na hora do fim do período em que ela
   apareceu: manhã 12h, tarde 18h, noite 22h; "deixar para depois"
   empurra 7 dias e mantém a hora). LACUNAS-001 (G1, 17/12/2026): prazo
   antigo só com a data vale até as 22h.
   Nada expira sozinho: no prazo o avanço para e o técnico decide.
=================================================================== */

export const PERIODOS = ["Manhã", "Tarde", "Noite"];
export const DIAS = ["Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado", "Domingo"];
export const DIAS_CURTOS = ["SEG", "TER", "QUA", "QUI", "SEX", "SÁB", "DOM"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
// Dia e período do jogo da liga (domingo à tarde) e do amistoso (sábado à tarde).
export const DIA_DO_JOGO = { dia: 6, per: 1 };
export const DIA_DO_AMISTOSO = { dia: 5, per: 1 };
export const PRAZO_DIAS = 7;
// Hora em que cada período termina (o prazo vence no fim do período).
export const HORA_FIM_DO_PERIODO = [12, 18, 22];

// Prazo: "AAAA-MM-DDTHH" (ou "AAAA-MM-DD", de antes da hora = 22h).
export function lerPrazo(p) {
  if (!p) return null;
  const data = String(p).slice(0, 10);
  const h = Number(String(p).slice(11, 13));
  const per = HORA_FIM_DO_PERIODO.indexOf(h);
  return { data, per: per >= 0 ? per : 2, hora: per >= 0 ? h : 22 };
}
export const montarPrazo = (data, per) => `${data}T${pad(HORA_FIM_DO_PERIODO[Math.max(0, Math.min(2, per | 0))])}`;
// O prazo já chegou na data e período dados?
export function prazoChegou(p, data, per) {
  const q = lerPrazo(p);
  return !!q && (q.data < data || (q.data === data && q.per <= per));
}

const pad = (n) => String(n).padStart(2, "0");
const iso = (d) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
const dataUTC = (s) => { const [a, m, d] = s.split("-").map(Number); return new Date(Date.UTC(a, m - 1, d)); };
export function somarDias(s, n) { const d = dataUTC(s); d.setUTCDate(d.getUTCDate() + n); return iso(d); }
export function diasEntre(a, b) { return Math.round((dataUTC(b) - dataUTC(a)) / 86400000); }

function semanaAtual(CAREER) {
  const cal = CAREER && CAREER.calendar;
  return cal && Array.isArray(cal.weeks) ? cal.weeks[cal.idx] || null : null;
}
// Segunda-feira da semana (AAAA-MM-DD). O ano é o da semana (save do mundo)
// ou o do calendário.
export function segundaDaSemana(CAREER, wi) {
  const cal = CAREER.calendar;
  const w = cal.weeks[wi == null ? cal.idx : wi];
  if (!w) return null;
  return `${w.a || cal.year}-${w.d}`;
}

// O relógio: { dia, per, data, feitos } (relogioDia só vale na semana atual).
export function relogio(CAREER) {
  const w = semanaAtual(CAREER);
  if (!w) return null;
  const cal = CAREER.calendar;
  const r = CAREER.relogioDia;
  const valido = r && r.wi === cal.idx && r.ano === cal.year;
  const dia = valido ? Math.max(0, Math.min(6, r.dia | 0)) : 0;
  const per = valido ? Math.max(0, Math.min(2, r.per | 0)) : 0;
  const seg = segundaDaSemana(CAREER);
  return { dia, per, data: somarDias(seg, dia), segunda: seg, feitos: valido ? r.feitos | 0 : 0, temJogo: !!w.r, fase: w.p };
}
// Posição comparável no tempo da semana (dia e período).
export const posicao = (dia, per) => dia * 3 + per;

export function rotuloData(s, comDiaDaSemana = true) {
  const d = dataUTC(s);
  const dow = (d.getUTCDay() + 6) % 7;
  const base = `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
  return comDiaDaSemana ? `${DIAS[dow]}, ${base}` : base;
}
export function rotuloCurto(s) { const d = dataUTC(s); return `${pad(d.getUTCDate())} ${MESES_CURTOS[d.getUTCMonth()]}`; }
export function diaDaSemana(s) { return (dataUTC(s).getUTCDay() + 6) % 7; }

// A faixa da semana (segunda a domingo) com o que cada dia tem.
export function faixaDaSemana(CAREER) {
  const rel = relogio(CAREER);
  if (!rel) return [];
  const cal = CAREER.calendar;
  const w = cal.weeks[cal.idx];
  const amistoso = (cal.friendlies || []).find((f) => f.wi === cal.idx && !f.played) || null;
  const cont = continentalPendente(CAREER);
  return DIAS_CURTOS.map((rot, i) => {
    const data = somarDias(rel.segunda, i);
    let marca = null;
    if (w.r && i === DIA_DO_JOGO.dia) marca = "jogo";
    else if (amistoso && i === DIA_DO_AMISTOSO.dia && (!amistoso.optional || amistoso.opp)) marca = "amistoso";
    if (cont && cont.data === data) marca = "copa";
    return { dia: i, rotulo: rot, numero: Number(data.slice(8)), data, hoje: i === rel.dia, passado: i < rel.dia, marca };
  });
}

export function continentalPendente(CAREER) {
  const c = CAREER && CAREER.copas;
  return (c && ((c.conmebol && c.conmebol.pendente) || (c.uefa && c.uefa.pendente))) || null;
}

// Decisões abertas, derivadas do estado (nada de lista paralela). Cada uma:
// { chave, tipo, titulo, sub, rota }. `extra.coletiva` (a coletiva pendente
// vive fora do save) entra quando o chamador sabe dela.
export function decisoesAbertas(CAREER, extra = {}) {
  if (!CAREER) return [];
  const out = [];
  const po = CAREER.pendingOffer;
  if (po) out.push({ chave: `oferta:${po.playerId}:${po.clubId}`, tipo: "proposta-recebida", titulo: `Proposta por ${po.playerName}`, sub: `${po.clubName} oferece ${moeda(po.fee)}`, rota: "/mercado/oferta" });
  for (const l of CAREER.pendingListings || []) {
    const n = (l.offers || []).length;
    if (n) out.push({ chave: `anuncio:${l.id || l.playerId}`, tipo: "ofertas-anuncio", titulo: `${n} ${n === 1 ? "oferta" : "ofertas"} por ${l.playerName || "atleta anunciado"}`, sub: "Compare e responda", rota: `/mercado/vendas/propostas?id=${encodeURIComponent(l.id || l.playerId)}` });
  }
  for (const o of CAREER.loanOffersIn || []) out.push({ chave: `emprestimo:${o.id}`, tipo: "emprestimo", titulo: `Pedido de empréstimo por ${o.playerName}`, sub: `${o.clubName} · ${o.papel === "titular" ? "titular" : "rotação"}`, rota: "/mercado/vendas" });
  for (const o of CAREER.pendingOffersOut || []) {
    if (o.status === "countered") out.push({ chave: `contra:${o.id}`, tipo: "contraproposta", titulo: `Contraproposta por ${o.playerName}`, sub: `${o.clubName} pede ${moeda(o.counterValue || 0)}`, rota: `/mercado/negociacao?id=${encodeURIComponent(o.id)}` });
  }
  const prop = (CAREER.clubProposals || [])[0];
  if (prop) out.push({ chave: `emprego:${prop.clubId || prop.clubName}`, tipo: "emprego", titulo: `Proposta do ${prop.clubName}`, sub: "Outro clube quer você no comando", rota: "/proposta-clube" });
  const cal = CAREER.calendar;
  const fr = cal && (cal.friendlies || []).find((f) => f.wi === cal.idx && !f.played);
  if (fr && fr.optional && !fr.opp && (fr.invites || []).length) out.push({ chave: `amistoso:${cal.year}:${cal.idx}`, tipo: "amistoso", titulo: "Amistoso desta semana", sub: `Opcional · ${fr.invites.length} ${fr.invites.length === 1 ? "convite" : "convites"}`, rota: "/amistoso" });
  if (extra.coletiva) out.push({ chave: "coletiva", tipo: "coletiva", titulo: "Entrevista coletiva", sub: "A imprensa espera sua resposta", rota: "/pos-jogo" });
  // Os prazos guardados (quando há relógio).
  const prazos = CAREER.prazos || {};
  return out.map((d) => (prazos[d.chave] ? { ...d, prazo: prazos[d.chave] } : d));
}

function moeda(v) {
  const a = Math.abs(v || 0);
  if (a >= 1e6) return `R$ ${(v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mi`;
  if (a >= 1e3) return `R$ ${Math.round(v / 1e3)} mil`;
  return `R$ ${Math.round(v || 0)}`;
}

// Prazos: a decisão que aparece ganha prazo de 7 dias a partir de hoje; as
// que sumiram (respondidas) saem do mapa. Devolve as chaves novas.
export function atualizarPrazos(CAREER, decisoes, hoje, per = 2) {
  const atuais = CAREER.prazos || {};
  const novo = {};
  const novas = [];
  for (const d of decisoes) {
    if (d.tipo === "coletiva" || d.tipo === "amistoso") continue; // têm hora própria
    if (atuais[d.chave]) novo[d.chave] = atuais[d.chave];
    else { novo[d.chave] = montarPrazo(somarDias(hoje, PRAZO_DIAS), per); novas.push(d.chave); }
  }
  if (Object.keys(novo).length) CAREER.prazos = novo; else delete CAREER.prazos;
  return novas;
}
export function adiarPrazo(CAREER, chave, hoje) {
  if (!CAREER.prazos || !CAREER.prazos[chave]) return null;
  const q = lerPrazo(CAREER.prazos[chave]);
  const base = q.data > hoje ? q.data : hoje;
  CAREER.prazos[chave] = montarPrazo(somarDias(base, PRAZO_DIAS), q.per);
  return CAREER.prazos[chave];
}

// Carimbo de data: notícias e avisos sem data ganham a do relógio (dt) e o
// período (pe). Os antigos (de antes do relógio) ficam sem: o histórico os
// agrupa pela rodada.
export function carimbar(CAREER) {
  const rel = relogio(CAREER);
  if (!rel) return 0;
  let n = 0;
  for (const lista of [CAREER.newsFeed, CAREER.notifications]) {
    if (!Array.isArray(lista)) continue;
    for (const it of lista) {
      if (it && it.dt == null) {
        it.dt = rel.data; it.pe = rel.per; n++;
      } else break; // os mais novos vêm primeiro: parou no primeiro carimbado
    }
  }
  return n;
}

// O que mudou entre duas listas de decisões (novas chaves).
export function decisoesNovas(antes, depois) {
  const tinha = new Set(antes.map((d) => d.chave));
  return depois.filter((d) => !tinha.has(d.chave));
}

// Classificação das novidades do sino (R02): decisão / atenção / informação.
const TIPOS_ATENCAO = new Set(["lesao", "contrato", "diretoria", "financas", "alerta", "moral", "suspensao"]);
export function nivelDoAviso(it) {
  if (!it) return "info";
  if (it.nivel) return it.nivel;
  const t = String(it.type || "");
  if (TIPOS_ATENCAO.has(t)) return "atencao";
  const txt = String(it.text || it.texto || "").toLowerCase();
  if (/lesão|lesion|suspens|vence|demiss|crise|insatisf|atras/.test(txt)) return "atencao";
  return "info";
}

// Categoria do histórico (R02, filtros): clube / mercado / competicoes / mundo.
export function categoriaDaNoticia(it) {
  const t = String((it && it.type) || "");
  if (/mercado|transfer|emprest|venda|compra|anuncio|proposta|olheiro/.test(t)) return "mercado";
  if (/continental|copa|cup|tabela|rodada|resultado|liga|titulo|campeao|calendario|lider|zebra|goleada|jejum|lanterna|empate|generico|seu_jogo|resumo|posicao/.test(t)) return "competicoes";
  if (it && it.mine) return "clube";
  if (/mundo|world|exterior/.test(t)) return "mundo";
  return it && it.mine === false ? "mundo" : "clube";
}
