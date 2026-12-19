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
=================================================================== */
import { defaultTrainingPlan, TRAINING_SCHEMES } from "./treino.js";
import { RECUPERACAO_SEMANA, validarPlano } from "./treinoindividual.js";

export const MAX_DIAS = 45;
export const TEMAS_DE_ROTINA = ["semana", "elenco", "conversa", "individual", "base", "renovacao"];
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

function decisaoCarga(ctx) {
  const c = ctx.cansados || [];
  if (!c.length) return null;
  const nomes = c.slice(0, 3).map((p) => primeiroNome(p.name)).join(", ");
  return {
    tema: "carga",
    noticia: `${qtd(c.length, "titular terminou", "titulares terminaram")} o último jogo desgastado${c.length === 1 ? "" : "s"}`,
    pergunta: `${nomes}${c.length > 3 ? " e outros" : ""} estão abaixo de 70% de condição. Como a comissão conduz a recuperação?`,
    opcoes: [
      { id: "poupar", rotulo: c.length === 1 ? `Poupar ${primeiroNome(c[0].name)}` : `Poupar os ${c.length}`, efeito: `Plano individual de recuperação na próxima semana de treino (+${RECUPERACAO_SEMANA}% de condição, sem ganho de atributo).`, acao: { tipo: "poupar", ids: c.map((p) => String(p.id)) } },
      manter("Seguem no treino do grupo, sem plano individual."),
    ],
    padrao: "manter",
  };
}
function decisaoTatica(ctx, tema) {
  const s = ctx.taticaSugerida;
  if (!s || !ctx.adversario) return null;
  return {
    tema,
    noticia: tema === "jogo" ? `Dia de jogo: ${ctx.partida || `contra o ${ctx.adversario.nome}`}` : `Comissão conclui análise do ${ctx.adversario.nome}`,
    pergunta: `Recomendação: ${s.rotulo}. Aplicar à tática do jogo?`,
    opcoes: [
      { id: "aplicar", rotulo: "Aplicar a sugestão", efeito: `Ritmo, pressão e linha defensiva passam para ${s.nivel} de 5 no próximo jogo.`, acao: { tipo: "tatica", nivel: s.nivel } },
      manter("A tática atual fica como está."),
    ],
    padrao: "manter",
  };
}
// Dia de jogo sem sugestão de tática (já está no nível recomendado): a
// postura do time para o jogo, a partir da tática atual.
function decisaoPostura(ctx) {
  if (!ctx.adversario) return null;
  return {
    tema: "jogo",
    noticia: `Dia de jogo: ${ctx.partida || `contra o ${ctx.adversario.nome}`}`,
    pergunta: `A tática já segue a recomendação da comissão. Qual postura contra o ${ctx.adversario.nome}?`,
    opcoes: [
      { id: "ofensiva", rotulo: "Mais ofensiva", efeito: "Ritmo, pressão e linha defensiva passam para 4 de 5 neste jogo: mais chances, mais espaço atrás.", acao: { tipo: "tatica", nivel: 4 } },
      { id: "cautelosa", rotulo: "Mais cautelosa", efeito: "Ritmo, pressão e linha defensiva passam para 2 de 5 neste jogo: menos risco, menos volume.", acao: { tipo: "tatica", nivel: 2 } },
      manter("A tática atual fica como está."),
    ],
    padrao: "manter",
  };
}
function decisaoSemana(ctx) {
  const t = ctx.treino;
  if (!t || t.delegado || ctx.fase === "ferias") return null;
  const ids = [t.recomendado, "recuperacao", "equilibrio", "pre_jogo"].filter((id, i, a) => id && id !== t.atual && a.indexOf(id) === i).slice(0, 2);
  if (!ids.length) return null;
  return {
    tema: "semana",
    noticia: "Comissão revisa a próxima semana de treino",
    pergunta: `Esquema atual: ${t.atual && ESQUEMA(t.atual) ? ESQUEMA(t.atual).name : "personalizado"}. ${t.motivo || ""}`.trim(),
    opcoes: [
      ...ids.map((id) => ({ id: `esquema:${id}`, rotulo: ESQUEMA(id).name, efeito: `O plano da próxima semana de treino passa a ${ESQUEMA(id).name}: ${ESQUEMA(id).desc}`, acao: { tipo: "treino", esquema: id } })),
      manter("O plano de treino que você montou fica como está."),
    ],
    padrao: "manter",
  };
}
function decisaoElenco(ctx) {
  const setores = (ctx.setores || []).filter((s) => s.qtd > 0);
  const fraco = setores.slice().sort((a, b) => a.media - b.media)[0];
  const resumo = setores.map((s) => setorQtd(s.grupo, s.qtd)).join(", ");
  const opcoes = [];
  if (fraco) opcoes.push({ id: "setor", rotulo: `Observar ${setorArt(fraco.grupo, fraco.qtd)}`, efeito: `Amanhã a comissão entrega um relatório ${setorArt(fraco.grupo, fraco.qtd, "d")} (média ${fraco.media}).`, acao: { tipo: "tarefa", tarefa: { tipo: "setor", grupo: fraco.grupo, qtd: fraco.qtd } } });
  opcoes.push({ id: "contratos", rotulo: "Revisar contratos", efeito: "Amanhã a comissão entrega a lista dos contratos que vencem nesta temporada.", acao: { tipo: "tarefa", tarefa: { tipo: "contratos" } } });
  return {
    tema: "elenco",
    noticia: "Comissão apresenta a composição do elenco",
    pergunta: resumo ? `Elenco: ${resumo}. Qual é a próxima tarefa da comissão?` : "Qual é a próxima tarefa da comissão?",
    opcoes,
    padrao: "contratos",
  };
}
// ---------- rotinas de pessoas (DIARIO-PESSOAS-001) ----------
// ctx.conversa: { id, nome, moral, banco, prometer } — conversa liberada.
function decisaoConversa(ctx) {
  const c = ctx.conversa;
  if (!c) return null;
  const n = primeiroNome(c.nome);
  const motivo = c.banco >= 3 ? `está há ${c.banco} jogos no banco` : "anda desanimado";
  const opcoes = [
    { id: "apoiar", rotulo: "Conversar e apoiar", efeito: `Conversa de apoio: a moral de ${n} sobe (+12).`, acao: { tipo: "conversa", id: c.id, opcao: "apoiar" } },
  ];
  if (c.prometer) opcoes.push({ id: "prometer", rotulo: "Prometer minutos", efeito: `A moral de ${n} sobe (+10), com a expectativa de jogar 3 dos próximos 5 jogos da liga. Cumprida, mais moral; quebrada, a moral cai.`, acao: { tipo: "conversa", id: c.id, opcao: "prometer" } });
  opcoes.push({ id: "depois", rotulo: "Deixar para depois", efeito: `${n} segue sem conversa por enquanto.`, acao: { tipo: "nenhum" } });
  return {
    tema: "conversa",
    noticia: `${c.nome} pede uma conversa com o técnico`,
    pergunta: `${n} ${motivo} (moral ${c.moral}). Como você conduz a conversa?`,
    opcoes,
    padrao: "apoiar",
  };
}
// ctx.jovem: { id, nome, idade, overall, potencial, focos: [{ id, nome, valor }] }.
function decisaoIndividual(ctx) {
  const j = ctx.jovem;
  if (!j || !j.focos || !j.focos.length) return null;
  const n = primeiroNome(j.nome);
  return {
    tema: "individual",
    noticia: `Comissão sugere um foco individual para ${j.nome}`,
    pergunta: `${n}, ${j.idade} anos, overall ${j.overall} e potencial ${j.potencial}. Em que ele treina à parte nas próximas semanas?`,
    opcoes: [
      ...j.focos.slice(0, 2).map((f) => ({ id: `foco:${f.id}`, rotulo: `Foco em ${f.nome.toLowerCase()}`, efeito: `Plano individual: ${f.nome} (${f.valor}) recebe a tentativa semanal de +1, dentro do teto da temporada.`, acao: { tipo: "plano", id: j.id, atributo: f.id } })),
      { id: "grupo", rotulo: "Seguir com o grupo", efeito: `${n} segue só no treino coletivo.`, acao: { tipo: "nenhum" } },
    ],
    padrao: "grupo",
  };
}
// ctx.base: { id, nome, idade, overall, potencial, grupo, salario, alvo }.
function decisaoBase(ctx) {
  const b = ctx.base;
  if (!b) return null;
  const n = primeiroNome(b.nome);
  return {
    tema: "base",
    noticia: `${b.nome} se destaca na base`,
    pergunta: `${n}, ${b.idade} anos, ${GRUPO_UM[b.grupo] || "atleta"}, overall ${b.overall} (potencial ${b.potencial}). Já alcança ${b.alvo}. Subir para o elenco principal?`,
    opcoes: [
      { id: "promover", rotulo: `Promover ${n}`, efeito: `${n} vai para o elenco principal; o salário (${reais(b.salario)}/mês) entra na folha.`, acao: { tipo: "promover", id: b.id } },
      { id: "manter", rotulo: "Manter na base", efeito: `${n} segue na base por enquanto.`, acao: { tipo: "nenhum" } },
    ],
    padrao: "manter",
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
const ROTINAS = { semana: decisaoSemana, elenco: decisaoElenco, conversa: decisaoConversa, individual: decisaoIndividual, base: decisaoBase, renovacao: decisaoRenovacao };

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
  if (!dec && ctx.jogoHoje) dec = decisaoTatica(ctx, "jogo") || decisaoPostura(ctx);
  if (!dec && ctx.diasParaJogo === 1) dec = decisaoTatica(ctx, "vespera");
  if (!dec && ctx.posJogo) dec = decisaoCarga(ctx);
  if (!dec) dec = escolherRotina(d, ctx);
  // A notícia: relatório pedido ontem → fato real do clube → a do tema.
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
  d.dias.unshift(entrada);
  if (d.dias.length > MAX_DIAS) d.dias.length = MAX_DIAS;
  // Save enxuto: o dia passado e resolvido guarda só o que o histórico mostra.
  for (const e of d.dias) {
    const x = e.decisao;
    if (e === entrada || !(x.resposta || x.outra) || !x.opcoes || (!x.opcoes.length && !x.pergunta)) continue;
    x.opcoes = []; x.pergunta = ""; delete x.padrao; delete x.prazo; delete x.adiamentos0; delete x.rota;
  }
  if (dec.tema !== "evento") d.temas[dec.tema] = ctx.data;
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
    case "conversa": case "promover": case "renovar": {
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
