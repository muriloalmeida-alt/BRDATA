/* ===================================================================
   MOTOR — REGISTRO ÚNICO DE OCORRÊNCIAS (LACUNAS-001, G2, 17/12/2026)
   -------------------------------------------------------------------
   Um registro só para o que acontece com o técnico: as decisões (nascem,
   são adiadas, vencem o prazo, saem quando respondidas) e os avisos.
   Cada entrada tem id estável, nível (decisao, atencao, info), data e
   período do relógio, texto, rota e estado.

   Não substitui as listas de hoje (newsFeed, notifications, prazos):
   é alimentado por elas no avanço do relógio (motor/jogo.js) e ao adiar,
   e a v2 lê dele o histórico das decisões com o desfecho.

   Save: CAREER.ocorrencias = [ { id, chave?, nivel, tipo, texto, sub?,
   rota?, dt, pe, estado: "aberta" | "decidida" | "info", prazo?,
   adiamentos?, venceu?, fim? } ], mais nova primeiro, até MAX (as
   decisões abertas nunca saem). Save antigo: nasce vazio na 1ª vez.
   Puro: recebe a carreira e as decisões abertas de motor/dia.js.
=================================================================== */
export const MAX_OCORRENCIAS = 120;

function nivelDoAviso(it) {
  const t = String((it && it.type) || "");
  if (/lesao|contrato|diretoria|financas|alerta|moral|suspensao/.test(t)) return "atencao";
  return /lesão|lesion|suspens|vence|demiss|crise|insatisf|atras/i.test(String((it && it.text) || "")) ? "atencao" : "info";
}

// Sincroniza com as decisões abertas e os avisos. rel = { data, per }.
// Devolve { novas, decididas } (contagens).
export function sincronizar(CAREER, decisoes, rel) {
  if (!CAREER || !rel) return { novas: 0, decididas: 0 };
  const reg = Array.isArray(CAREER.ocorrencias) ? CAREER.ocorrencias : [];
  const abertas = new Map(reg.filter((o) => o.estado === "aberta" && o.chave).map((o) => [o.chave, o]));
  const agora = new Set();
  const novas = [];
  for (const d of decisoes || []) {
    agora.add(d.chave);
    const o = abertas.get(d.chave);
    if (o) { o.texto = d.titulo; o.sub = d.sub; o.rota = d.rota; if (d.prazo) o.prazo = d.prazo; continue; }
    novas.push({ id: `dec:${d.chave}:${rel.data}:${rel.per}`, chave: d.chave, nivel: "decisao", tipo: d.tipo, texto: d.titulo, sub: d.sub, rota: d.rota, dt: rel.data, pe: rel.per, estado: "aberta", prazo: d.prazo || null });
  }
  let decididas = 0;
  for (const [chave, o] of abertas) if (!agora.has(chave)) { o.estado = "decidida"; o.fim = rel.data; decididas++; }
  // Avisos: os mais novos vêm primeiro; para no primeiro já registrado.
  const ids = new Set(reg.map((o) => o.id));
  const avisos = [];
  for (const n of CAREER.notifications || []) {
    const id = `av:${n.id || `${n.dt || ""}:${n.text}`}`;
    if (ids.has(id)) break;
    avisos.push({ id, nivel: nivelDoAviso(n), tipo: n.type || "aviso", texto: n.text, dt: n.dt || rel.data, pe: n.pe != null ? n.pe : rel.per, estado: "info" });
  }
  const todas = [...novas, ...avisos, ...reg];
  // Limite: as abertas ficam sempre; o resto, as mais novas.
  let resto = MAX_OCORRENCIAS - todas.filter((o) => o.estado === "aberta").length;
  CAREER.ocorrencias = todas.filter((o) => o.estado === "aberta" || resto-- > 0);
  return { novas: novas.length + avisos.length, decididas };
}

// BUG-DIA-PROPOSTA (20/12/2026): só marca como decididas as decisões abertas
// que já não estão em `decisoes` (resolvidas na tela delas). Não registra
// nada novo (isso é do avanço). Devolve quantas fechou.
export function marcarResolvidas(CAREER, decisoes, rel) {
  if (!CAREER || !rel || !Array.isArray(CAREER.ocorrencias)) return 0;
  const agora = new Set((decisoes || []).map((d) => d.chave));
  let n = 0;
  for (const o of CAREER.ocorrencias) if (o.estado === "aberta" && o.chave && !agora.has(o.chave)) { o.estado = "decidida"; o.fim = rel.data; n++; }
  return n;
}

// "Deixar para depois": a decisão continua aberta, com o prazo novo.
export function adiar(CAREER, chave, prazo) {
  const o = (CAREER.ocorrencias || []).find((x) => x.estado === "aberta" && x.chave === chave);
  if (!o) return null;
  o.prazo = prazo; o.adiamentos = (o.adiamentos || 0) + 1;
  return o;
}
// O avanço parou no prazo desta decisão.
export function marcarVencida(CAREER, chave) {
  const o = (CAREER.ocorrencias || []).find((x) => x.estado === "aberta" && x.chave === chave);
  if (o) o.venceu = true;
  return o || null;
}
// As decisões do registro (abertas e decididas), mais novas primeiro.
export function decisoes(CAREER) {
  return (CAREER && CAREER.ocorrencias || []).filter((o) => o.nivel === "decisao");
}
