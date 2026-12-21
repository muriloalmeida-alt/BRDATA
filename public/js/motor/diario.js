/* ===================================================================
   MOTOR — DIÁRIO DO CLUBE (INICIO-NOTICIAS-001, R3, 17/12/2026)
   -------------------------------------------------------------------
   Toda data da carreira com clube sob comando tem uma notícia do clube e
   uma decisão válida para o técnico. Uma entrada por data, gerada uma vez
   (idempotente); cada resposta aplica o efeito uma vez só.

   Fontes, nesta ordem: os fatos reais do dia (notícia do seu clube com a
   data de hoje; decisão real nascida hoje) e, sem fato real, um boletim
   da comissão com os dados atuais e uma decisão de planejamento viável,
   escolhida pelo contexto e alternando temas pelo último uso. Nada de
   lesão, crise ou proposta inventada; só opções executáveis, com o efeito
   explicado; ajuste manual só muda por escolha do técnico.

   O dia fecha quando há resposta a ao menos uma decisão do dia: a do
   diário, uma decisão real decidida ou adiada hoje, ou a partida jogada.
   Com a delegação de rotinas ligada, a comissão responde a decisão de
   rotina sem resposta (opção conservadora) e o diário registra.
   Decisões reais (negociação, compromisso) não são delegáveis.

   Save: CAREER.diario = { desde, delegar?, tarefa?, temas: {tema: data},
   dias: [ { data, clube, noticia: { titulo, origem, tema }, decisao: {
   id, tema, origem, chave?, rota?, titulo, pergunta, opcoes: [{ id,
   rotulo, efeito, acao }], padrao, delegavel, prazo, resposta: null |
   { opcao, rotulo, por: "tecnico" | "comissao", efeito, dt, pe } } } ] },
   mais nova primeiro, até MAX_DIAS. Save antigo: o diário começa na data
   atual (desde), sem história retroativa.
   Puro: recebe a carreira e o contexto do dia (montado em motor/jogo.js).

   DIARIO-PESSOAS-001 (18/12/2026): rotinas de pessoas do elenco —
   conversa (moral / promessa de minutos), foco individual de um jovem,
   subir da base e renovação. Cada uma só entra quando a condição vale
   (o contexto traz o atleta já filtrado) e alterna com as outras pelo
   uso mais antigo. Os efeitos são os das regras de sempre: conversa,
   promoção e renovação chegam por ctx.exec (funções do motor, montadas
   em jogo.js); o plano individual usa treinoindividual.validarPlano.

   DIARIO-RITMO-004 (19/12/2026): 3 ou 4 dias de decisão por semana (sorteio
   determinístico pela semana; a segunda-feira sempre entra), com temas de
   escalação, formação, moral (conversa) e contratos (renovação); as
   decisões reais (propostas) entram no dia em que chegam e contam na cota.
   Dia sem decisão: entrada `livre` (já fechada, sem boletim) — o avanço
   passa direto. Saíram do diário a semana de treino, as tarefas da
   comissão, foco individual, base, recuperação pós-jogo e a tática do dia
   de jogo; as ações delas continuam aqui para entradas antigas pendentes.
=================================================================== */
import { defaultTrainingPlan, TRAINING_SCHEMES } from "./treino.js";
import { validarPlano } from "./treinoindividual.js";

export const MAX_DIAS = 45;
export const TEMAS_DE_ROTINA = ["escalacao", "formacao", "conversa", "renovacao"];
export const COTA_SEMANAL = { min: 3, max: 4 };
const GRUPO_NOME = { G: "goleiros", D: "defensores", M: "meio-campistas", F: "atacantes" };
const GRUPO_UM = { G: "goleiro", D: "defensor", M: "meio-campista", F: "atacante" };
// Concordância: "1 goleiro", "3 goleiros"; "o goleiro" / "os goleiros".
const setorQtd = (g, n) => `${n} ${n === 1 ? GRUPO_UM[g] : GRUPO_NOME[g]}`;
const setorArt = (g, n, prep = "") => (n === 1 ? `${prep ? `${prep}o` : "o"} ${GRUPO_UM[g]}` : `${prep ? `${prep}os` : "os"} ${GRUPO_NOME[g]}`);
const NUM = ["", "Um", "Dois", "Três", "Quatro", "Cinco", "Seis"];
const qtd = (n, um, varios) => `${n <= 6 ? NUM[n] : n} ${n === 1 ? um : varios}`;
const primeiroNome = (s) => String(s || "").split(" ").slice(-1)[0];
const ESQUEMA = (id) => TRAINING_SCHEMES.find((s) => s.id === id);
const reais = (v) => (v >= 1000 ? `R$ ${Math.round(v / 1000).toLocaleString("pt-BR")} mil` : `R$ ${Math.round(v || 0)}`);

function estadoDo(CAREER) {
  if (!CAREER.diario || typeof CAREER.diario !== "object") CAREER.diario = { desde: null, temas: {}, dias: [] };
  const d = CAREER.diario;
  if (!Array.isArray(d.dias)) d.dias = [];
  if (!d.temas || typeof d.temas !== "object") d.temas = {};
  return d;
}
export function entradaDe(CAREER, data) {
  const d = CAREER && CAREER.diario;
  return (d && Array.isArray(d.dias) && d.dias.find((e) => e.data === data)) || null;
}
export const delegando = (CAREER) => !!(CAREER && CAREER.diario && CAREER.diario.delegar);
export function definirDelegacao(CAREER, sim) {
  const d = estadoDo(CAREER);
  if (sim) d.delegar = true; else delete d.delegar;
  return !!sim;
}

// ---------- montagem da decisão ----------
const manter = (efeito) => ({ id: "manter", rotulo: "Manter o plano", efeito, acao: { tipo: "nenhum" } });

// ---------- rotinas de pessoas (DIARIO-PESSOAS-001) ----------
// ctx.conversa: { id, nome, moral, banco, prometer, liberar } — conversa liberada.
function decisaoConversa(ctx) {
  const c = ctx.conversa;
  if (!c) return null;
  const n = primeiroNome(c.nome);
  const motivo = c.banco >= 2 ? `está há ${c.banco} jogos no banco` : c.banco === 1 ? "ficou no banco no último jogo" : c.moral <= 55 ? "anda desanimado" : "quer falar sobre o espaço dele no time";
  const opcoes = [
    { id: "apoiar", rotulo: "Conversar e apoiar", efeito: `Conversa de apoio: a moral de ${n} sobe (+12).`, acao: { tipo: "conversa", id: c.id, opcao: "apoiar" } },
  ];
  if (c.prometer) opcoes.push({ id: "prometer", rotulo: "Prometer minutos", efeito: `A moral de ${n} sobe (+10), com a expectativa de jogar 3 dos próximos 5 jogos da liga. Cumprida, mais moral; quebrada, a moral cai.`, acao: { tipo: "conversa", id: c.id, opcao: "prometer" } });
  // CONVERSA-SAIDA-001: liberar para procurar outro clube (vai ao mercado).
  if (c.liberar) opcoes.push({ id: "liberar", rotulo: "Liberar para procurar outro clube", efeito: `${n} é anunciado no mercado pelo valor dele; as propostas chegam e a decisão de vender é sua. A moral sobe (+8).`, acao: { tipo: "conversa", id: c.id, opcao: "liberar" } });
  opcoes.push({ id: "depois", rotulo: "Deixar para depois", efeito: `${n} segue sem conversa por enquanto.`, acao: { tipo: "nenhum" } });
  return {
    tema: "conversa",
    noticia: `${c.nome} pede uma conversa com o técnico`,
    pergunta: `${n} ${motivo} (moral ${c.moral}). Como você conduz a conversa?`,
    opcoes,
    padrao: "apoiar",
  };
}
// ctx.renovacao: { id, nome, overall, idade, salario, sugerido, anos: [2, 3] }.
function decisaoRenovacao(ctx) {
  const r = ctx.renovacao;
  if (!r || !r.anos || !r.anos.length) return null;
  const n = primeiroNome(r.nome);
  return {
    tema: "renovacao",
    noticia: `Contrato de ${r.nome} vence no fim da temporada`,
    pergunta: `${n}, overall ${r.overall}, ganha ${reais(r.salario)}/mês. O empresário aceita ${reais(r.sugerido)}/mês. Renovar?`,
    opcoes: [
      ...r.anos.map((a) => ({ id: `renovar:${a}`, rotulo: `Renovar por ${a} anos`, efeito: `Contrato até ${r.ate + a}, salário de ${reais(r.sugerido)}/mês (${r.sugerido > r.salario ? `+${reais(r.sugerido - r.salario)}` : "igual"} na folha).`, acao: { tipo: "renovar", id: r.id, salario: r.sugerido, anos: a } })),
      { id: "depois", rotulo: "Deixar para depois", efeito: "O contrato segue vencendo no fim da temporada; dá para renovar depois no Elenco.", acao: { tipo: "nenhum" } },
    ],
    padrao: "depois",
  };
}
// ctx.escalacao / ctx.formacao: a sugestão da comissão (ponte.comissaoEscalacao /
// comissaoFormacao) { resumo, motivo, nota, chave }; a ação reaplica a
// sugestão atual se ela ainda for a mesma (chave).
function decisaoComissao(ctx, tema) {
  const c = ctx[tema];
  if (!c) return null;
  const esc = tema === "escalacao";
  return {
    tema,
    noticia: esc ? "Comissão sugere uma mudança na escalação" : `Comissão sugere o ${c.para} para o próximo jogo`,
    pergunta: `${c.motivo}${c.nota ? ` ${c.nota}.` : ""}`.trim(),
    opcoes: [
      { id: "aplicar", rotulo: esc ? "Fazer a troca" : `Mudar para o ${c.para}`, efeito: esc ? `Escalação: ${c.resumo}.` : `Formação ${c.para}; a comissão remonta os titulares para ela.`, acao: { tipo: "comissao", categoria: tema, chave: c.chave } },
      manter(esc ? "A escalação fica como está." : `Segue o ${c.de}.`),
    ],
    padrao: "manter",
  };
}
// DIARIO-TREINO-005 (20/12/2026): o treino da semana como decisão do dia,
// uma vez por semana (na segunda; se uma decisão real ocupar a segunda, no
// próximo dia de decisão). ctx.treinoSemana: { sugestao: {id, nome, motivo},
// atual: {id, nome} } — só vem quando o treino da semana ainda não foi
// aplicado. A opção aplica o esquema escolhido e roda a semana de treino
// (ctx.exec.treinoSemana); "Ajustar no Treino" abre a tela (rota) e o dia
// fecha quando o treino é aplicado lá.
function decisaoTreino(ctx) {
  const t = ctx.treinoSemana;
  if (!t || !t.sugestao) return null;
  const opcoes = [{ id: "sugestao", rotulo: `Aplicar ${t.sugestao.nome}`, efeito: `Treino da semana: ${t.sugestao.nome}, sugerido pela comissão.`, acao: { tipo: "treinoSemana", esquema: t.sugestao.id } }];
  if (t.atual && t.atual.id !== t.sugestao.id) opcoes.push({ id: "atual", rotulo: `Manter ${t.atual.nome}`, efeito: `Treino da semana: ${t.atual.nome}, o plano atual.`, acao: { tipo: "treinoSemana", esquema: null } });
  return {
    tema: "treino",
    noticia: "Treino da semana",
    pergunta: `A comissão sugere ${t.sugestao.nome}. ${t.sugestao.motivo}.`,
    opcoes,
    padrao: "sugestao",
    rota: "/treino",
  };
}
const ROTINAS = { escalacao: (ctx) => decisaoComissao(ctx, "escalacao"), formacao: (ctx) => decisaoComissao(ctx, "formacao"), conversa: decisaoConversa, renovacao: decisaoRenovacao };

// Cota da semana: dias (0 = segunda) com decisão, determinísticos pela chave
// da semana; a segunda sempre entra. jogo: semana com jogo no domingo.
function hash(txt) { let h = 2166136261; for (const c of String(txt)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
export function diasDeDecisao(chave, jogo) {
  const q = COTA_SEMANAL.min + (hash(chave) % (COTA_SEMANAL.max - COTA_SEMANAL.min + 1));
  const outros = [1, 2, 3, 4, 5, 6].filter((x) => !jogo || x < 6).sort((a, b) => hash(`${chave}:${a}`) - hash(`${chave}:${b}`));
  return [0, ...outros.slice(0, q - 1)].sort((a, b) => a - b);
}

// Relatório da tarefa pedida ontem (dados atuais).
function relatorio(ctx, tarefa) {
  if (tarefa.tipo === "setor") {
    const s = (ctx.setores || []).find((x) => x.grupo === tarefa.grupo);
    if (!s) return null;
    return `Relatório da comissão: ${setorQtd(s.grupo, s.qtd)}, média ${s.media}${s.melhor ? `; destaque ${s.melhor}` : ""}`;
  }
  const c = ctx.contratos || [];
  return c.length ? `Relatório da comissão: ${qtd(c.length, "contrato vence", "contratos vencem")} nesta temporada (${c.slice(0, 3).map((x) => primeiroNome(x.nome)).join(", ")}${c.length > 3 ? "…" : ""})` : "Relatório da comissão: nenhum contrato vence nesta temporada";
}

function escolherRotina(d, ctx) {
  const viaveis = TEMAS_DE_ROTINA.map((t) => ROTINAS[t](ctx)).filter(Boolean);
  // Alterna: o tema usado há mais tempo (ou nunca) primeiro.
  viaveis.sort((a, b) => String(d.temas[a.tema] || "").localeCompare(String(d.temas[b.tema] || "")));
  return viaveis[0];
}

// ---------- geração (uma vez por data) ----------
// ctx: { data, per, clube: {id, nome}, fase, jogoHoje, diasParaJogo,
//   posJogo, adversario, partida, cansados, taticaSugerida, treino,
//   noticiasReais: [texto], decisaoReal: {chave, titulo, sub, rota} | null,
//   setores, contratos }
// Devolve { entrada, criada, noticia } — noticia: o item a pôr em newsFeed
// (boletim) ou null.
export function garantir(CAREER, ctx) {
  if (!CAREER || !ctx || !ctx.data) return { entrada: null, criada: false, noticia: null };
  const d = estadoDo(CAREER);
  const ja = entradaDe(CAREER, ctx.data);
  if (ja) return { entrada: ja, criada: false, noticia: null };
  if (!d.desde) d.desde = ctx.data;
  // Dias anteriores ainda abertos: a partida jogada fecha o dia de jogo.
  for (const e of d.dias) {
    if (e.data < ctx.data && !e.decisao.resposta && e.jogo) e.decisao.resposta = { opcao: "partida", rotulo: "Partida disputada", por: "tecnico", efeito: "Você comandou o time na partida.", dt: e.data, pe: 1 };
  }
  let dec = null;
  if (ctx.decisaoReal) {
    const r = ctx.decisaoReal;
    const o = (CAREER.ocorrencias || []).find((x) => x.chave === r.chave && x.nivel === "decisao");
    dec = { tema: "evento", origem: "evento", chave: r.chave, rota: r.rota, adiamentos0: (o && o.adiamentos) || 0, noticia: r.titulo, pergunta: r.sub, opcoes: [], padrao: null, delegavel: false };
  }
  // A cota da semana: decisão de rotina só se a semana ainda deve uma
  // (dias planejados até hoje > decisões já feitas). Dia de jogo: livre.
  const sem = ctx.semana || null;
  if (!dec && !ctx.jogoHoje) {
    const devidas = sem ? diasDeDecisao(sem.chave, sem.jogo).filter((x) => x <= sem.dia).length : Infinity;
    const feitas = sem ? d.dias.filter((e) => e.semana === sem.chave && !e.livre).length : 0;
    const treinoFeito = !!sem && d.dias.some((e) => e.semana === sem.chave && e.decisao && e.decisao.tema === "treino");
    if (feitas < devidas) dec = (!treinoFeito && decisaoTreino(ctx)) || escolherRotina(d, ctx) || null;
  }
  // A notícia: relatório pedido ontem → fato real do clube → a do tema.
  if (!dec) return livre(CAREER, d, ctx, sem);
  let titulo = null, origem = "boletim", tema = dec.tema;
  if (d.tarefa && d.tarefa.desde < ctx.data) {
    titulo = relatorio(ctx, d.tarefa); tema = "relatorio";
    delete d.tarefa;
  }
  if (!titulo && ctx.noticiasReais && ctx.noticiasReais.length) { titulo = ctx.noticiasReais[0]; origem = "evento"; tema = "evento"; }
  if (!titulo && ctx.jogoHoje && ctx.partida) { titulo = `Dia de jogo: ${ctx.partida}`; tema = "jogo"; }
  if (!titulo) titulo = dec.noticia;
  const integrado = titulo === dec.noticia;
  const entrada = {
    data: ctx.data, clube: ctx.clube ? String(ctx.clube.id) : null,
    noticia: { titulo, origem, tema },
    jogo: !!ctx.jogoHoje || undefined,
    decisao: {
      id: `dia:${ctx.data}`, tema: dec.tema, origem: dec.origem || "boletim", chave: dec.chave, rota: dec.rota, adiamentos0: dec.adiamentos0,
      titulo: integrado ? null : dec.noticia, pergunta: dec.pergunta, opcoes: dec.opcoes, padrao: dec.padrao,
      delegavel: dec.delegavel !== false, prazo: `${ctx.data}T22`, resposta: null,
    },
  };
  if (!entrada.jogo) delete entrada.jogo;
  if (sem) entrada.semana = sem.chave;
  guardar(d, entrada);
  if (dec.tema !== "evento") d.temas[dec.tema] = ctx.data;
  const noticia = origem === "boletim" ? { type: "comissao", mine: true, texto: titulo, dt: ctx.data, pe: ctx.per | 0, diario: true } : null;
  return { entrada, criada: true, noticia };
}

function guardar(d, entrada) {
  d.dias.unshift(entrada);
  if (d.dias.length > MAX_DIAS) d.dias.length = MAX_DIAS;
  // Save enxuto: o dia passado e resolvido guarda só o que o histórico mostra.
  for (const e of d.dias) {
    const x = e.decisao;
    if (e === entrada || !(x.resposta || x.outra) || !x.opcoes || (!x.opcoes.length && !x.pergunta)) continue;
    x.opcoes = []; x.pergunta = ""; delete x.padrao; delete x.prazo; delete x.adiamentos0; delete x.rota;
  }
}
// Dia sem decisão (DIARIO-RITMO-004): fechado desde o início, sem boletim.
// A notícia é o relatório pedido antes (save antigo) ou o fato real do dia.
function livre(CAREER, d, ctx, sem) {
  let titulo = null, origem = "livre", tema = "livre";
  if (d.tarefa && d.tarefa.desde < ctx.data) { titulo = relatorio(ctx, d.tarefa); origem = "boletim"; tema = "relatorio"; delete d.tarefa; }
  if (!titulo && ctx.noticiasReais && ctx.noticiasReais.length) { titulo = ctx.noticiasReais[0]; origem = "evento"; tema = "evento"; }
  if (!titulo && ctx.jogoHoje && ctx.partida) { titulo = `Dia de jogo: ${ctx.partida}`; tema = "jogo"; }
  const entrada = {
    data: ctx.data, clube: ctx.clube ? String(ctx.clube.id) : null, livre: true,
    noticia: { titulo: titulo || "Dia sem decisões", origem, tema },
    decisao: { id: `dia:${ctx.data}`, tema: "livre", origem: "livre", titulo: null, pergunta: "", opcoes: [], delegavel: false,
      resposta: { opcao: "livre", rotulo: "Sem decisão", por: "auto", efeito: null, dt: ctx.data, pe: ctx.per | 0 } },
  };
  if (ctx.jogoHoje) entrada.jogo = true;
  if (sem) entrada.semana = sem.chave;
  guardar(d, entrada);
  const noticia = origem === "boletim" ? { type: "comissao", mine: true, texto: titulo, dt: ctx.data, pe: ctx.per | 0, diario: true } : null;
  return { entrada, criada: true, noticia };
}

// ---------- respostas ----------
function aplicar(CAREER, acao, ctx) {
  switch (acao && acao.tipo) {
    case "poupar": {
      const ids = new Set((CAREER.squad || []).map((p) => String(p.id)));
      const planos = { ...(CAREER.planosIndividuais || {}) };
      const alvo = acao.ids.filter((id) => ids.has(id) && !planos[id]);
      if (!alvo.length) return { ok: false, motivo: "indisponivel" };
      for (const id of alvo) planos[id] = { tipo: "recuperacao" };
      CAREER.planosIndividuais = planos;
      return { ok: true, efeito: `${qtd(alvo.length, "atleta", "atletas")} em recuperação individual na próxima semana de treino.` };
    }
    case "tatica": {
      const t = CAREER.lineup && CAREER.lineup.tactics;
      if (!t) return { ok: false, motivo: "indisponivel" };
      for (const k of ["ritmo", "pressao", "linhaDefensiva"]) t[k] = acao.nivel;
      if (CAREER.activeSchemeId != null) CAREER.activeSchemeId = null;
      return { ok: true, efeito: `Tática ajustada: ritmo, pressão e linha defensiva em ${acao.nivel} de 5.` };
    }
    case "treino": {
      if (CAREER.treinoDelegado || !ESQUEMA(acao.esquema)) return { ok: false, motivo: "indisponivel" };
      CAREER.trainingSchemeId = acao.esquema;
      CAREER.trainingPlan = defaultTrainingPlan(acao.esquema);
      return { ok: true, efeito: `Próxima semana de treino: ${ESQUEMA(acao.esquema).name}.` };
    }
    case "conversa": case "promover": case "renovar": case "comissao": case "treinoSemana": {
      const fx = ctx.exec && ctx.exec[acao.tipo];
      if (!fx) return { ok: false, motivo: "indisponivel" };
      return fx(acao);
    }
    case "plano": {
      const p = (CAREER.squad || []).find((x) => String(x.id) === String(acao.id));
      const planos = { ...(CAREER.planosIndividuais || {}) };
      const novo = { tipo: "atributo", atributo: acao.atributo };
      if (!p || planos[String(p.id)] || !validarPlano(p, novo)) return { ok: false, motivo: "indisponivel" };
      planos[String(p.id)] = novo;
      CAREER.planosIndividuais = planos;
      return { ok: true, efeito: `${primeiroNome(p.name)} começa o plano individual na próxima semana de treino.` };
    }
    case "tarefa": {
      estadoDo(CAREER).tarefa = { ...acao.tarefa, desde: ctx.data };
      return { ok: true, efeito: acao.tarefa.tipo === "setor" ? `A comissão observa ${setorArt(acao.tarefa.grupo, acao.tarefa.qtd == null ? 2 : acao.tarefa.qtd)}; relatório amanhã.` : "A comissão revisa os contratos; relatório amanhã." };
    }
    default: return { ok: true, efeito: null };
  }
}

// Responde a decisão do diário da data (exatamente uma vez).
// ctx: { data, per, exec? }. por: "tecnico" | "comissao". exec: as ações
// do motor para conversa, promoção e renovação (ver jogo.js).
export function responder(CAREER, data, opcaoId, por, ctx) {
  const e = entradaDe(CAREER, data);
  if (!e) return { ok: false, motivo: "sem-dia" };
  const dec = e.decisao;
  if (dec.resposta) return { ok: false, motivo: "ja-respondida", resposta: dec.resposta };
  const op = dec.opcoes.find((o) => o.id === opcaoId);
  if (!op) return { ok: false, motivo: "opcao-invalida" };
  const r = aplicar(CAREER, op.acao, { data, exec: ctx && ctx.exec });
  if (!r.ok) return r;
  dec.resposta = { opcao: op.id, rotulo: op.rotulo, por, efeito: r.efeito || op.efeito, dt: data, pe: ctx && ctx.per != null ? ctx.per | 0 : 0 };
  return { ok: true, resposta: dec.resposta };
}

// Atualiza a entrada da data com o que aconteceu em outros módulos: a
// decisão real do diário decidida ou adiada; outra decisão real decidida
// hoje. ocorr = CAREER.ocorrencias (registro único).
export function atualizar(CAREER, data, per) {
  const e = entradaDe(CAREER, data);
  if (!e || e.decisao.resposta) return e;
  const ocorr = CAREER.ocorrencias || [];
  const dec = e.decisao;
  if (dec.chave) {
    const o = ocorr.find((x) => x.chave === dec.chave && x.nivel === "decisao");
    if (o && o.estado === "decidida") { dec.resposta = { opcao: "decidida", rotulo: "Decidida", por: "tecnico", efeito: "Você respondeu à decisão.", dt: data, pe: per | 0 }; return e; }
    if (o && (o.adiamentos || 0) > (dec.adiamentos0 || 0)) { dec.resposta = { opcao: "adiada", rotulo: "Deixada para depois", por: "tecnico", efeito: "O prazo foi para 7 dias adiante.", dt: data, pe: per | 0 }; return e; }
  }
  const outra = ocorr.find((x) => x.nivel === "decisao" && x.estado === "decidida" && x.fim === data && x.chave !== "coletiva");
  if (outra) e.decisao.outra = { texto: outra.texto };
  return e;
}

// O dia está fechado (pode virar a data)?
export function fechado(CAREER, data) {
  const e = entradaDe(CAREER, data);
  if (!e) return true; // antes da migração / sem relógio
  return !!(e.decisao.resposta || e.decisao.outra);
}

// Delegação: a comissão responde a decisão de rotina (opção conservadora).
export function delegarSePuder(CAREER, data, per, exec) {
  const e = entradaDe(CAREER, data);
  if (!e || fechado(CAREER, data) || !delegando(CAREER) || !e.decisao.delegavel || !e.decisao.padrao) return false;
  const r = responder(CAREER, data, e.decisao.padrao, "comissao", { per, exec });
  if (!r.ok && r.motivo === "indisponivel") {
    // A opção padrão deixou de valer: "manter" é sempre seguro.
    const m = e.decisao.opcoes.find((o) => o.acao.tipo === "nenhum" || o.acao.tipo === "tarefa");
    return !!(m && responder(CAREER, data, m.id, "comissao", { per, exec }).ok);
  }
  return r.ok;
}

// A decisão do dia, para a tela.
export function hoje(CAREER, data) {
  const e = entradaDe(CAREER, data);
  return e ? { ...e, fechado: fechado(CAREER, data) } : null;
}
