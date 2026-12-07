/* OFFLINE-001 (13/11/2026) — repositório da carreira no aparelho.

   Decisão do Murilo (13/11): o save do APARELHO é o principal. Com rede e
   conta, uma cópia vai ao servidor (backup). A cópia do servidor só entra
   no aparelho quando o aparelho não jogou nada desde a última cópia
   (avanço só do lado do servidor) ou por importação explícita.

   Usado pela tela (carreira-v2, adapters/gateways.ts) e pelo motor
   (motor/v2.js -> ambiente.armazem). Os dois falam com o mesmo banco
   (IndexedDB "brdata-carreira"), cada um com a sua instância deste módulo.

   Registro por conta: { conta, save, rev, hash, sincronizado, atualizadoEm }
   - rev: conta as gravações no aparelho (revisão esperada em gravar());
   - hash: do save gravado; sincronizado: hash da última cópia confirmada
     com o servidor (enviada ou recebida). hash != sincronizado = o aparelho
     tem progresso que o servidor ainda não tem.

   Sem IndexedDB (testes do motor em Node, navegador que recusa), o
   repositório fica "indisponivel" e quem usa cai no caminho de sempre
   (só o servidor). */

import { SCHEMA_VERSION } from "./estado.js";

const BANCO = "brdata-carreira";
const VERSAO_BANCO = 1;
const LOJA_SAVES = "saves";
const LOJA_PERFIL = "perfil";
export const VERSAO_REGISTRO = 1;

// Hash rápido (FNV-1a 32 bits) do texto do save: igualdade de conteúdo.
export function hashTexto(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(16).padStart(8, "0") + ":" + s.length;
}

function prometer(req) {
  return new Promise((resolve, reject) => { req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error); });
}

// ---------- Arquivo de exportação (OFFLINE-001, etapa 3) ----------
// { formato, versaoArquivo, exportadoEm, resumo, hash, save }. O hash é do
// texto do save: confere que o arquivo não foi cortado nem alterado. Sem
// dados da conta (e-mail, nome) no arquivo: só a carreira.
export const FORMATO_ARQUIVO = "brdata-carreira";
export const VERSAO_ARQUIVO = 1;
export function montarArquivo(save, agora = Date.now()) {
  return {
    formato: FORMATO_ARQUIVO, versaoArquivo: VERSAO_ARQUIVO, exportadoEm: agora,
    resumo: { clube: save.clubName || null, temporada: save.seasonYear || null, rodada: save.currentRound || null },
    hash: hashTexto(JSON.stringify(save)), save,
  };
}
// Confere um arquivo lido (objeto já do JSON). { ok, save } ou { ok: false, motivo }:
// "formato" (não é um arquivo do jogo), "versao" (de uma versão mais nova do
// jogo), "integridade" (hash não confere), "conteudo" (save sem o essencial).
export function conferirArquivo(arq) {
  if (!arq || typeof arq !== "object" || arq.formato !== FORMATO_ARQUIVO || !arq.save || typeof arq.save !== "object") return { ok: false, motivo: "formato" };
  if (Number(arq.versaoArquivo) > VERSAO_ARQUIVO) return { ok: false, motivo: "versao" };
  if (hashTexto(JSON.stringify(arq.save)) !== arq.hash) return { ok: false, motivo: "integridade" };
  const sv = arq.save;
  if (Number(sv.schemaVersion || 0) > SCHEMA_VERSION) return { ok: false, motivo: "versao" };
  if (sv.clubId == null || !Array.isArray(sv.squad) || !sv.squad.length || typeof sv.currentRound !== "number" || !sv.lineup || !sv.finances) return { ok: false, motivo: "conteudo" };
  return { ok: true, save: sv };
}

export function criarRepositorio(opts = {}) {
  const idb = opts.indexedDB !== undefined ? opts.indexedDB : (typeof indexedDB !== "undefined" ? indexedDB : null);
  const buscar = opts.fetch || ((...a) => fetch(...a));
  let banco = null;
  let conexao = null;

  function abrir() {
    if (!idb) return Promise.reject(new Error("sem-indexeddb"));
    if (!banco) {
      banco = new Promise((resolve, reject) => {
        const req = idb.open(BANCO, VERSAO_BANCO);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(LOJA_SAVES)) db.createObjectStore(LOJA_SAVES, { keyPath: "conta" });
          if (!db.objectStoreNames.contains(LOJA_PERFIL)) db.createObjectStore(LOJA_PERFIL, { keyPath: "chave" });
        };
        req.onsuccess = () => {
          const db = req.result;
          // CONEXAO-IDB: no iPhone, o sistema fecha a conexão quando o app
          // fica em segundo plano. Esquecida aqui, a próxima operação abre
          // outra (antes, "Tentar novamente" usava a conexão morta para sempre).
          const esquecer = () => { if (conexao === db) { conexao = null; banco = null; } };
          db.onclose = esquecer;
          db.onversionchange = () => { esquecer(); try { db.close(); } catch (_) { /* já fechada */ } };
          conexao = db;
          resolve(db);
        };
        req.onerror = () => { banco = null; reject(req.error); };
        req.onblocked = () => { banco = null; reject(new Error("banco-bloqueado")); };
      });
    }
    return banco;
  }
  // CONEXAO-IDB: conexão perdida (InvalidStateError ao abrir a transação,
  // UnknownError/AbortError de conexão no iPhone): esquece, abre outra e tenta
  // de novo, uma vez. put e delete repetidos não mudam o resultado.
  function conexaoPerdida(e) {
    const nome = e && e.name;
    return nome === "InvalidStateError" || nome === "UnknownError" || /connection|conex|closing|closed/i.test(String((e && e.message) || ""));
  }
  async function comBanco(fn) {
    const db = await abrir();
    try { return await fn(db); }
    catch (e) {
      if (!conexaoPerdida(e)) throw e;
      if (conexao === db) { conexao = null; banco = null; }
      try { db.close(); } catch (_) { /* já fechada */ }
      return fn(await abrir());
    }
  }
  function lerLoja(loja, chave) {
    return comBanco((db) => prometer(db.transaction(loja, "readonly").objectStore(loja).get(chave)));
  }
  function escreverLoja(loja, valor) {
    return comBanco(async (db) => {
      const tx = db.transaction(loja, "readwrite");
      tx.objectStore(loja).put(valor);
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error("abortada")); });
    });
  }
  function apagarLoja(loja, chave) {
    return comBanco(async (db) => {
      const tx = db.transaction(loja, "readwrite");
      tx.objectStore(loja).delete(chave);
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error); tx.onabort = () => reject(tx.error || new Error("abortada")); });
    });
  }

  // Pedido ao servidor. Devolve { rede: false } se não houve resposta.
  async function servidor(url, init = {}) {
    try {
      const res = await buscar(url, { credentials: "same-origin", cache: "no-store", ...init, headers: { Accept: "application/json", ...(init.headers || {}) } });
      const corpo = await res.json().catch(() => ({}));
      return { rede: true, ok: res.ok, status: res.status, corpo };
    } catch (_) {
      return { rede: false };
    }
  }

  // D6 (decisão do Murilo 20/11, "Comprimir o envio"): o save vai em gzip
  // (~10x menor) quando o navegador sabe comprimir (CompressionStream). Um
  // servidor que ainda não abre gzip recusa com 400 sem gravar nada (o
  // formato não confere); aí vai de novo sem compressão, uma vez.
  async function comprimir(texto) {
    if (typeof CompressionStream !== "function" || typeof Blob !== "function" || typeof Response !== "function") return null;
    try { return await new Response(new Blob([texto]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer(); }
    catch (_) { return null; }
  }
  async function enviarSave(save) {
    const texto = JSON.stringify(save);
    const gz = await comprimir(texto);
    if (gz) {
      const r = await servidor("/api/career", { method: "PUT", headers: { "Content-Type": "application/json", "Content-Encoding": "gzip" }, body: gz });
      if (!(r.rede && r.status === 400)) return r;
    }
    return servidor("/api/career", { method: "PUT", headers: { "Content-Type": "application/json" }, body: texto });
  }

  // Avisa a tela (evento "brdata:copia" na janela) quando a cópia no
  // servidor não foi: a tela mostra o aviso não bloqueante (sessão expirada).
  function avisarCopia(conta, copia) {
    try {
      if (typeof globalThis.dispatchEvent === "function" && typeof CustomEvent === "function") {
        globalThis.dispatchEvent(new CustomEvent("brdata:copia", { detail: { conta, copia } }));
      }
    } catch (_) { /* sem janela */ }
    return copia;
  }

  // Cópia ao servidor em andamento, por conta (ver copiarParaServidor). Uma
  // só para a janela: a v2 tem duas instâncias do repositório (a do motor,
  // /js/motor, e a cópia no build da v2) e as duas mandam a cópia.
  // DESEMPENHO-001 (07/12/2026): a conciliação com o servidor (baixar o
  // save inteiro e conferir o hash) vale por CONCILIACAO_MS nesta janela.
  // Antes, toda leitura (cada comando do motor, cada tela que relê a
  // carreira) baixava o save de novo — no celular, segundos por tela com
  // saves grandes (muitas ligas). O save do aparelho continua lido a cada
  // vez (as gravações desta janela aparecem na hora); só o avanço feito em
  // OUTRO aparelho espera a próxima conciliação: depois da janela, ao voltar
  // para o jogo (página visível de novo) ou ao recarregar. Uma janela só para
  // as duas instâncias (motor e build da v2). Fora do navegador (testes do
  // motor em Node), 0: concilia sempre, como antes.
  // Testes que simulam outro aparelho gravando direto no servidor desligam a
  // janela com globalThis.__BRDATA_CONCILIACAO_MS__ = 0 (antes de abrir a página).
  const CONCILIACAO_MS = opts.conciliacaoMs != null ? opts.conciliacaoMs
    : globalThis.__BRDATA_CONCILIACAO_MS__ != null ? Number(globalThis.__BRDATA_CONCILIACAO_MS__)
    : (typeof document !== "undefined" ? 60000 : 0);
  const conciliadas = globalThis.__BRDATA_CONCILIADAS__ || (globalThis.__BRDATA_CONCILIADAS__ = new Map());
  if (CONCILIACAO_MS && typeof document !== "undefined" && !globalThis.__BRDATA_CONCILIADAS_VIS__) {
    globalThis.__BRDATA_CONCILIADAS_VIS__ = true;
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") conciliadas.clear(); });
  }
  const COPIA_PRESA_MS = 45000;
  const COPIA_ESPERA_MS = 15000;
  const copiasEmAndamento = globalThis.__BRDATA_COPIAS_EM_ANDAMENTO__ || (globalThis.__BRDATA_COPIAS_EM_ANDAMENTO__ = new Map());

  const repo = {
    // true se o aparelho consegue guardar (IndexedDB abre).
    async disponivel() {
      try { await abrir(); return true; } catch (_) { return false; }
    },

    // ---------- Conta (perfil) ----------
    // Com rede: a conta do servidor (guardada como "último perfil"). Sem rede:
    // o último perfil guardado; sem nenhum, um perfil local. Devolve
    // { user, online, local } ou null (com rede e sem sessão: tela de login).
    async conta() {
      const r = await servidor("/api/auth/me");
      if (r.rede && r.ok) {
        if (r.corpo && r.corpo.authenticated && r.corpo.user) {
          const user = { ...r.corpo.user, id: String(r.corpo.user.id) };
          await escreverLoja(LOJA_PERFIL, { chave: "ultimo", user, quando: Date.now() }).catch(() => {});
          return { user, online: true, local: false };
        }
        return null;
      }
      if (r.rede && r.status === 401) return null;
      const ultimo = await lerLoja(LOJA_PERFIL, "ultimo").catch(() => null);
      if (ultimo && ultimo.user) return { user: ultimo.user, online: false, local: false };
      // Sem nenhuma conta neste aparelho: perfil local (jogar sem login).
      const local = { id: "local", name: "Treinador", local: true, onboardingSeen: false, dailyLogin: null, creditsBR: 0 };
      await escreverLoja(LOJA_PERFIL, { chave: "ultimo", user: local, quando: Date.now() }).catch(() => {});
      return { user: local, online: false, local: true };
    },

    // Nome do treinador no perfil local (sem conta): fica só no aparelho.
    async nomeLocal(nome) {
      const ultimo = await lerLoja(LOJA_PERFIL, "ultimo").catch(() => null);
      if (!ultimo || !ultimo.user || !ultimo.user.local) return null;
      const user = { ...ultimo.user, name: nome };
      await escreverLoja(LOJA_PERFIL, { ...ultimo, user });
      return user;
    },

    // ---------- Save ----------
    async registro(conta) {
      return (await lerLoja(LOJA_SAVES, String(conta)).catch(() => null)) || null;
    },
    // Lê o save da conta, conciliando com o servidor quando há rede.
    // Devolve { career, origem, rev, pendente } (career null = sem carreira).
    async ler(conta) {
      const id = String(conta);
      const reg = await repo.registro(id);
      if (id === "local") return { career: reg ? reg.save : null, origem: "aparelho", rev: reg ? reg.rev : 0, pendente: false };
      const marca = await lerLoja(LOJA_PERFIL, `situacao:${id}`).catch(() => null);
      // Reiniciada sem rede: apaga a do servidor antes de olhar para ela.
      if (!reg && marca && marca.apagarNoServidor) {
        const d = await servidor("/api/career", { method: "DELETE" });
        if (d.rede && d.ok) await escreverLoja(LOJA_PERFIL, { chave: `situacao:${id}`, semCarreira: true, apagarNoServidor: false }).catch(() => {});
        else return { career: null, origem: "aparelho", rev: 0, pendente: true, offline: !d.rede };
      }
      const ultima = conciliadas.get(id);
      if (reg && !reg.conflito && ultima && Date.now() - ultima < CONCILIACAO_MS) {
        return { career: reg.save, origem: "aparelho", rev: reg.rev, pendente: reg.hash !== reg.sincronizado };
      }
      const r = await servidor("/api/career");
      if (r.rede && r.ok && CONCILIACAO_MS) conciliadas.set(id, Date.now());
      if (!r.rede || !r.ok) {
        // Sem cópia no aparelho e sem saber se a conta tem carreira: erro
        // (com "Tentar novamente"), nunca "sem carreira" — criar uma nova
        // aqui apagaria a do servidor na próxima cópia. Se o aparelho já viu
        // (com rede) que a conta não tinha carreira, a criação pode seguir.
        if (!reg && marca && marca.semCarreira && !(r.rede && r.status === 401)) return { career: null, origem: "aparelho", rev: 0, pendente: false, offline: !r.rede };
        if (!reg) {
          const e = new Error(r.rede && r.status === 401 ? "sessao" : "sem-rede");
          e.status = r.rede ? r.status : 0;
          throw e;
        }
        return { career: reg.save, origem: "aparelho", rev: reg.rev, pendente: reg.hash !== reg.sincronizado, offline: !r.rede };
      }
      const doServidor = (r.corpo && r.corpo.career) || null;
      const hashServidor = doServidor ? hashTexto(JSON.stringify(doServidor)) : null;
      if (!reg) {
        // Carreira começada sem conta neste aparelho (perfil local) e a conta
        // sem carreira no servidor: a carreira passa a ser da conta.
        const local = !doServidor ? await repo.registro("local") : null;
        if (local && local.save) {
          await repo.guardar(id, local.save, { sincronizado: null, rev: 1 });
          await apagarLoja(LOJA_SAVES, "local").catch(() => {});
          await repo.copiarParaServidor(id).catch(() => {});
          return { career: local.save, origem: "aparelho", rev: 1, pendente: false, adotouLocal: true };
        }
        if (doServidor) await repo.guardar(id, doServidor, { sincronizado: hashServidor, rev: 1 });
        // Lembra que a conta não tem carreira (para poder criar sem rede).
        await escreverLoja(LOJA_PERFIL, { chave: `situacao:${id}`, semCarreira: !doServidor, apagarNoServidor: false }).catch(() => {});
        return { career: doServidor, origem: "servidor", rev: doServidor ? 1 : 0, pendente: false };
      }
      const aparelhoMudou = reg.hash !== reg.sincronizado;
      const servidorMudou = hashServidor !== reg.sincronizado;
      if (!aparelhoMudou && servidorMudou) {
        // Avanço só do lado do servidor (outro aparelho, reinício, migração):
        // adota. Nada do aparelho se perde (ele não tinha progresso novo).
        if (!doServidor) { await apagarLoja(LOJA_SAVES, id).catch(() => {}); return { career: null, origem: "servidor", rev: 0, pendente: false }; }
        const novo = await repo.guardar(id, doServidor, { sincronizado: hashServidor, rev: reg.rev + 1 });
        return { career: doServidor, origem: "servidor", rev: novo.rev, pendente: false };
      }
      if (aparelhoMudou && doServidor && hashServidor === reg.hash) {
        // A cópia chegou, mas a resposta se perdeu: já está em dia.
        await escreverLoja(LOJA_SAVES, { ...reg, sincronizado: reg.hash, conflito: null });
        return { career: reg.save, origem: "aparelho", rev: reg.rev, pendente: false };
      }
      if (aparelhoMudou && doServidor && servidorMudou && !reg.conflito) {
        // Os dois avançaram (a conta foi jogada em outro aparelho e este também
        // jogou): vale o aparelho, mas a cópia da conta NÃO é sobrescrita
        // sozinha; o técnico escolhe em Saves qual fica.
        await escreverLoja(LOJA_SAVES, { ...reg, conflito: hashServidor });
        avisarCopia(id, "conflito");
        return { career: reg.save, origem: "aparelho", rev: reg.rev, pendente: true, conflito: true };
      }
      if (aparelhoMudou) {
        // O aparelho avançou (offline, ou backup que falhou): vale o aparelho,
        // e a cópia vai ao servidor (decisão do Murilo, 13/11).
        await repo.copiarParaServidor(id, { esperarMs: 0 }).catch(() => {});
        const atual = await repo.registro(id);
        return { career: reg.save, origem: "aparelho", rev: reg.rev, pendente: !!(atual && atual.hash !== atual.sincronizado) };
      }
      return { career: reg.save, origem: "aparelho", rev: reg.rev, pendente: false };
    },
    // Grava só no aparelho (uso interno e importação).
    async guardar(conta, save, extra = {}) {
      const id = String(conta);
      const ant = await repo.registro(id);
      const hash = hashTexto(JSON.stringify(save));
      const reg = {
        conta: id, versao: VERSAO_REGISTRO, save, hash,
        rev: extra.rev != null ? extra.rev : (ant ? ant.rev + 1 : 1),
        sincronizado: extra.sincronizado !== undefined ? extra.sincronizado : (ant ? ant.sincronizado : null),
        // Hash da cópia da conta que avançou em outro aparelho (ver ler()).
        conflito: extra.conflito !== undefined ? extra.conflito : (ant ? ant.conflito || null : null),
        atualizadoEm: Date.now(),
      };
      await escreverLoja(LOJA_SAVES, reg);
      return reg;
    },
    // Grava a carreira: primeiro no aparelho (confirma), depois a cópia no
    // servidor. `revEsperada` (opcional): recusa se outra gravação veio antes.
    // Devolve { ok, rev, copia: "ok"|"andamento"|"offline"|"sessao"|"outra-conta"|"grande"|"falha"|"local" } ou
    // { ok: false, motivo: "armazenamento"|"conflito"|"outra-aba" }.
    async gravar(conta, save, opts = {}) {
      const id = String(conta);
      // Outra aba tomou a vez desta carreira (Web Lock, adapters/local.ts da v2).
      if (globalThis.__BRDATA_ABA_ATIVA__ === false) return { ok: false, motivo: "outra-aba" };
      let reg;
      try {
        const ant = await repo.registro(id);
        if (opts.revEsperada != null && ant && ant.rev !== opts.revEsperada) return { ok: false, motivo: "conflito", rev: ant.rev };
        reg = await repo.guardar(id, save);
      } catch (e) {
        return { ok: false, motivo: "armazenamento", mensagem: (e && e.message) || null };
      }
      const copia = id === "local" ? "local" : await repo.copiarParaServidor(id);
      return { ok: true, rev: reg.rev, copia };
    },
    // Manda ao servidor a cópia do que está no aparelho (se ainda não foi).
    // COPIA-UNICA (14/11): uma cópia por conta de cada vez. Antes, uma
    // leitura (repo.ler) no meio do envio via o save ainda "pendente" e
    // mandava a mesma cópia (~600 KB) de novo. Com outra a caminho, quem
    // chama marca "conferir de novo": ao terminar, a cópia a caminho confere
    // de novo e, se o save mudou, sobe o mais novo. Quem chama espera essa
    // cópia por no máximo `esperarMs` (a gravação: 15 s; a leitura: nada) e
    // depois recebe "andamento" — um envio preso não trava o jogo. Envio sem
    // resposta há mais de 45 s não segura as cópias.
    copiarParaServidor(conta, { esperarMs = COPIA_ESPERA_MS } = {}) {
      const id = String(conta);
      const atual = copiasEmAndamento.get(id);
      if (atual && Date.now() - atual.inicio < COPIA_PRESA_MS) {
        atual.deNovo = true;
        if (!(esperarMs > 0)) return Promise.resolve("andamento");
        return Promise.race([atual.promessa, new Promise((ok) => setTimeout(() => ok("andamento"), esperarMs))]);
      }
      const vez = { deNovo: false, inicio: Date.now(), promessa: null };
      copiasEmAndamento.set(id, vez);
      const rodar = async () => {
        let r;
        do { vez.deNovo = false; vez.inicio = Date.now(); r = await repo.copiarAgora(id).catch(() => "falha"); } while (vez.deNovo);
        return r;
      };
      vez.promessa = rodar().finally(() => { if (copiasEmAndamento.get(id) === vez) copiasEmAndamento.delete(id); });
      return vez.promessa;
    },
    async copiarAgora(id) {
      const reg = await repo.registro(id);
      if (!reg) return "ok";
      if (reg.hash === reg.sincronizado) return "ok";
      if (reg.conflito) return avisarCopia(id, "conflito");
      // A sessão do navegador pode ser de outra conta (entrou com outra em
      // outra aba): a cópia só vai se a sessão for a da carreira.
      const me = await servidor("/api/auth/me");
      if (!me.rede) return avisarCopia(id, "offline");
      if (me.status === 401 || (me.ok && !(me.corpo && me.corpo.authenticated))) return avisarCopia(id, "sessao");
      if (!me.ok) return avisarCopia(id, "falha");
      if (!me.corpo.user || String(me.corpo.user.id) !== id) return avisarCopia(id, "outra-conta");
      const r = await enviarSave(reg.save);
      if (!r.rede) return avisarCopia(id, "offline");
      if (r.status === 401) return avisarCopia(id, "sessao");
      if (r.status === 413) return avisarCopia(id, "grande");
      if (!r.ok) return avisarCopia(id, "falha");
      // Só marca sincronizado se o aparelho não gravou outra coisa no meio.
      const agoraReg = await repo.registro(id);
      if (agoraReg && agoraReg.hash === reg.hash) await escreverLoja(LOJA_SAVES, { ...agoraReg, sincronizado: reg.hash });
      return "ok";
    },
    // Apaga a carreira da conta: no aparelho e (com rede) no servidor.
    async apagar(conta) {
      const id = String(conta);
      conciliadas.delete(id);
      if (id !== "local") {
        const r = await servidor("/api/career", { method: "DELETE" });
        if (r.rede && r.status === 401) { const e = new Error("sessao"); e.status = 401; throw e; }
        // Sem rede (ou falha): apaga a do servidor quando der (ver ler()).
        await escreverLoja(LOJA_PERFIL, { chave: `situacao:${id}`, semCarreira: true, apagarNoServidor: !(r.rede && r.ok) });
      }
      await apagarLoja(LOJA_SAVES, id).catch(() => {});
      await repo.apagarPartida(id);
      return { ok: true };
    },
    // Versão (updatedAt) do save no aparelho, conciliada com o servidor.
    async versao(conta) {
      const r = await repo.ler(conta);
      return r.career && r.career.updatedAt != null ? Number(r.career.updatedAt) : null;
    },

    // ---------- Exportar / importar (etapa 3) ----------
    async exportar(conta) {
      const reg = await repo.registro(conta);
      return reg && reg.save ? montarArquivo(reg.save) : null;
    },
    // Põe no aparelho a carreira de um arquivo conferido (conferirArquivo).
    // Ela passa a valer e a cópia vai ao servidor na próxima vez (com rede).
    async importar(conta, save) {
      const id = String(conta);
      conciliadas.delete(id);
      if (globalThis.__BRDATA_ABA_ATIVA__ === false) return { ok: false, motivo: "outra-aba" };
      try {
        const ant = await repo.registro(id);
        await repo.guardar(id, save, { sincronizado: null, conflito: null, rev: ant ? ant.rev + 1 : 1 });
        await repo.apagarPartida(id);
      } catch (e) { return { ok: false, motivo: "armazenamento" }; }
      const copia = id === "local" ? "local" : await repo.copiarParaServidor(id).catch(() => "falha");
      return { ok: true, copia };
    },
    // A cópia do servidor (para mostrar e, se o técnico pedir, trazer).
    async copiaDoServidor() {
      const r = await servidor("/api/career");
      if (!r.rede) return { ok: false, motivo: "offline" };
      if (r.status === 401) return { ok: false, motivo: "sessao" };
      if (!r.ok) return { ok: false, motivo: "falha" };
      return { ok: true, career: (r.corpo && r.corpo.career) || null };
    },
    // Traz a cópia do servidor para o aparelho por pedido explícito (decisão
    // 1 do Murilo): substitui o que está aqui.
    async trazerDoServidor(conta) {
      const id = String(conta);
      if (globalThis.__BRDATA_ABA_ATIVA__ === false) return { ok: false, motivo: "outra-aba" };
      const c = await repo.copiaDoServidor();
      if (!c.ok) return c;
      if (!c.career) return { ok: false, motivo: "sem-copia" };
      try {
        const ant = await repo.registro(id);
        await repo.guardar(id, c.career, { sincronizado: hashTexto(JSON.stringify(c.career)), conflito: null, rev: ant ? ant.rev + 1 : 1 });
        await repo.apagarPartida(id);
      } catch (e) { return { ok: false, motivo: "armazenamento" }; }
      return { ok: true };
    },
    // Conflito resolvido a favor do aparelho: a cópia da conta passa a ser
    // a deste aparelho (pedido explícito do técnico, em Saves).
    async enviarDoAparelho(conta) {
      const id = String(conta);
      if (globalThis.__BRDATA_ABA_ATIVA__ === false) return { ok: false, motivo: "outra-aba" };
      const reg = await repo.registro(id);
      if (!reg) return { ok: false, motivo: "sem-carreira" };
      try { await escreverLoja(LOJA_SAVES, { ...reg, conflito: null }); } catch (e) { return { ok: false, motivo: "armazenamento" }; }
      // Pedido explícito: espera a cópia a caminho (se houver) e manda.
      let copia = await repo.copiarParaServidor(id);
      for (let n = 0; copia === "andamento" && n < 60; n++) { await new Promise((ok) => setTimeout(ok, 500)); copia = await repo.copiarParaServidor(id); }
      return copia === "ok" ? { ok: true } : { ok: false, motivo: copia };
    },
    // Situação da cópia: "em-dia" | "pendente" | "conflito" | "sem-carreira".
    async situacaoDaCopia(conta) {
      const reg = await repo.registro(conta);
      if (!reg) return "sem-carreira";
      if (reg.conflito) return "conflito";
      return reg.hash === reg.sincronizado ? "em-dia" : "pendente";
    },

    // ---------- Partida em andamento (checkpoint) ----------
    // Guardada a cada bloco pelo motor (jogo.js, checkpointPartida). Vale só
    // enquanto o save do aparelho for o mesmo de quando foi guardada: o fim
    // da partida grava o save e a deixa velha (apagada na próxima leitura).
    async guardarPartida(conta, dados) {
      const id = String(conta);
      const reg = await repo.registro(id);
      if (!reg) return false;
      await escreverLoja(LOJA_PERFIL, { chave: `partida:${id}`, baseHash: reg.hash, dados, quando: Date.now() });
      return true;
    },
    async partidaPendente(conta) {
      const id = String(conta);
      const cp = await lerLoja(LOJA_PERFIL, `partida:${id}`).catch(() => null);
      if (!cp) return null;
      const reg = await repo.registro(id);
      if (!reg || reg.hash !== cp.baseHash) { await repo.apagarPartida(id); return null; }
      return cp.dados;
    },
    async apagarPartida(conta) {
      await apagarLoja(LOJA_PERFIL, `partida:${String(conta)}`).catch(() => {});
    },

    // ---------- Catálogo offline (decisão 3 do Murilo, 13/11) ----------
    // Cópia dos clubes, tabelas e elencos do servidor, versionada por deploy
    // (GET /api/career/catalogo-offline). Fica no aparelho para criar e
    // reabrir a carreira sem rede.
    async catalogo() {
      const r = await lerLoja(LOJA_PERFIL, "catalogo").catch(() => null);
      return r ? r.dados : null;
    },
    // Baixa a versão nova, se houver. "atual" | "novo" | "offline" | "falha".
    async atualizarCatalogo() {
      const atual = await repo.catalogo();
      const q = atual && atual.versao ? `?versao=${encodeURIComponent(atual.versao)}` : "";
      const r = await servidor(`/api/career/catalogo-offline${q}`);
      if (!r.rede) return "offline";
      if (!r.ok || !r.corpo || !r.corpo.versao) return "falha";
      if (r.corpo.atual) return "atual";
      await escreverLoja(LOJA_PERFIL, { chave: "catalogo", dados: r.corpo, quando: Date.now() });
      return "novo";
    },

    // ---------- Mundo offline (MUNDO-001, M10d) ----------
    // O índice do mundo (países, ligas, clubes, calendário e regras das
    // copas), versionado: a rota devolve { atual: true } quando o aparelho já
    // tem a versão. Os elencos de cada liga, guardados na 1ª vez que o jogo
    // pede (novo save, mercado, copas), da mesma versão do índice.
    async indiceDoMundo() {
      const r = await lerLoja(LOJA_PERFIL, "mundo:indice").catch(() => null);
      return r ? r.dados : null;
    },
    // "atual" | "novo" | "desligado" (rota 404) | "offline" | "falha".
    async atualizarIndiceDoMundo() {
      const atual = await repo.indiceDoMundo();
      const q = atual && atual.versao ? `?versao=${encodeURIComponent(atual.versao)}` : "";
      const r = await servidor(`/api/career/mundo${q}`);
      if (!r.rede) return "offline";
      if (r.status === 404) return "desligado";
      if (!r.ok || !r.corpo || !r.corpo.versao) return "falha";
      if (r.corpo.atual) return "atual";
      await escreverLoja(LOJA_PERFIL, { chave: "mundo:indice", dados: r.corpo, quando: Date.now() });
      return "novo";
    },
    async elencosDoMundo(liga) {
      const indice = await repo.indiceDoMundo();
      const versao = indice && indice.versao;
      const chave = `mundo:elencos:${liga}`;
      const guardado = await lerLoja(LOJA_PERFIL, chave).catch(() => null);
      if (guardado && guardado.versao === versao) return guardado.dados;
      const r = await servidor(`/api/career/mundo/elencos/${encodeURIComponent(liga)}`);
      if (r.ok && r.corpo && r.corpo.playersByTeamId) {
        await escreverLoja(LOJA_PERFIL, { chave, versao: r.corpo.versao || versao, dados: r.corpo, quando: Date.now() }).catch(() => {});
        return r.corpo;
      }
      if (guardado) return guardado.dados; // sem rede: a cópia que houver
      throw new Error(`mundo: elencos de ${liga} indisponíveis`);
    },

    // Adaptador no formato de fetchJSON (o motor usa estado.carregarSave /
    // gravarSave com `pedir`): só as rotas da carreira passam por aqui.
    pedirDaConta(contaFn) {
      return async (url, init = {}) => {
        const metodo = (init.method || "GET").toUpperCase();
        if (url === "/api/career" && metodo === "GET") {
          const r = await repo.ler(contaFn());
          return { career: r.career };
        }
        if (url === "/api/career" && metodo === "PUT") {
          const save = typeof init.body === "string" ? JSON.parse(init.body) : init.body;
          const r = await repo.gravar(contaFn(), save);
          if (!r.ok) { const e = new Error(r.motivo); e.status = r.motivo === "armazenamento" ? 507 : 409; throw e; }
          return { ok: true, copia: r.copia };
        }
        if (url === "/api/career" && metodo === "DELETE") return repo.apagar(contaFn());
        throw new Error("rota fora do repositório: " + url);
      };
    },
  };
  return repo;
}
