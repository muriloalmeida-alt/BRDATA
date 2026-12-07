// DESEMPENHO-001 (07/12/2026): a conciliação do save com o servidor (baixar o
// save inteiro e conferir o hash) vale por uma janela de tempo. Antes, cada
// comando do motor e cada tela que relia a carreira baixava o save inteiro —
// no celular, segundos por tela com muitas ligas. O save do aparelho segue
// lido a cada vez; só o avanço feito em OUTRO aparelho espera a janela.
// Sem navegador: IndexedDB falso (o mesmo de test_repositorio_conexao.js) e
// um servidor falso que conta os downloads do save.
// Uso: node tests/unit/test_repositorio_conciliacao.js
const assert = require("assert");
const path = require("path");
const zlib = require("zlib");
const { pathToFileURL } = require("url");
const ROOT = path.resolve(__dirname, "../..");

let n = 0, failed = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${String(e && e.stack || e).split("\n").slice(0, 6).join("\n   ")}`); }
}

const erro = (name, message = name) => Object.assign(new Error(message), { name });
const depois = (fn) => setTimeout(fn, 0);
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

// IndexedDB falso: lojas em memória compartilhadas entre conexões.
function idbFalso() {
  const lojas = new Map();
  const ctl = { aberturas: 0, conexoes: [], falhaTx: null };
  function pedido(executar) {
    const req = {};
    depois(() => { try { req.result = executar(); req.onsuccess && req.onsuccess(); } catch (e) { req.error = e; req.onerror && req.onerror(); } });
    return req;
  }
  function conexao() {
    const db = {
      fechada: false,
      objectStoreNames: { contains: (k) => lojas.has(k) },
      createObjectStore: (k, { keyPath }) => { lojas.set(k, { keyPath, dados: new Map() }); },
      close() { db.fechada = true; },
      transaction(nome, modo) {
        if (db.fechada) throw erro("InvalidStateError", "The database connection is closing.");
        const loja = lojas.get(nome);
        const tx = {};
        let pendentes = 0;
        const fim = () => depois(() => {
          if (ctl.falhaTx && modo === "readwrite") { const e = ctl.falhaTx; ctl.falhaTx = null; tx.error = e; (tx.onabort || tx.onerror) && (tx.onabort || tx.onerror)(); return; }
          tx.oncomplete && tx.oncomplete();
        });
        const op = (f) => { pendentes++; const r = pedido(f); depois(() => { if (--pendentes === 0) fim(); }); return r; };
        tx.objectStore = () => ({
          get: (k) => op(() => loja.dados.get(k)),
          put: (v) => op(() => { loja.dados.set(v[loja.keyPath], v); }),
          delete: (k) => op(() => { loja.dados.delete(k); }),
        });
        return tx;
      },
    };
    return db;
  }
  return {
    ctl,
    open() {
      ctl.aberturas++;
      const req = {};
      depois(() => {
        const db = conexao();
        ctl.conexoes.push(db);
        req.result = db;
        req.onupgradeneeded && req.onupgradeneeded();
        req.onsuccess && req.onsuccess();
      });
      return req;
    },
  };
}

// Servidor falso: GET/PUT/DELETE /api/career; conta os GET (downloads do save).
function servidorFalso(career = null, conta = null) {
  const s = { career, gets: 0, conta };
  s.fetch = async (url, init = {}) => {
    const metodo = (init.method || "GET").toUpperCase();
    const resp = (status, corpo) => ({ ok: status < 400, status, json: async () => corpo });
    if (url === "/api/auth/me") return resp(200, { authenticated: true, user: { id: s.conta } });
    if (url !== "/api/career") return resp(404, {});
    if (metodo === "GET") { s.gets++; return resp(200, { career: s.career ? JSON.parse(JSON.stringify(s.career)) : null }); }
    if (metodo === "DELETE") { s.career = null; return resp(200, { ok: true }); }
    const h = init.headers || {};
    const corpo = h["Content-Encoding"] === "gzip" ? zlib.gunzipSync(Buffer.from(init.body)).toString() : init.body;
    s.career = JSON.parse(corpo);
    return resp(200, { ok: true, career: s.career });
  };
  return s;
}
const save = (rodada, updatedAt) => ({ clubId: "fla", currentRound: rodada, updatedAt, squad: [{ id: 1 }], lineup: {}, finances: {} });

(async () => {
  const { criarRepositorio } = await import(pathToFileURL(path.join(ROOT, "public/js/motor/repositorio.js")).href);

  await check("Dentro da janela: a 2ª e a 3ª leitura não baixam o save do servidor", async () => {
    const srv = servidorFalso(save(5, 100));
    const repo = criarRepositorio({ indexedDB: idbFalso(), fetch: srv.fetch, conciliacaoMs: 30000 });
    const a = await repo.ler("c1");
    assert.strictEqual(a.career.currentRound, 5);
    assert.strictEqual(srv.gets, 1);
    const b = await repo.ler("c1");
    assert.strictEqual(await repo.versao("c1"), 100);
    assert.strictEqual(b.career.currentRound, 5);
    assert.strictEqual(b.pendente, false);
    assert.strictEqual(srv.gets, 1, "sem novo download");
  });

  await check("Gravação deste aparelho aparece na hora, sem baixar o save", async () => {
    const srv = servidorFalso(save(5, 100), "c2");
    const repo = criarRepositorio({ indexedDB: idbFalso(), fetch: srv.fetch, conciliacaoMs: 30000 });
    await repo.ler("c2");
    const g = await repo.gravar("c2", save(6, 200));
    assert.ok(g.ok && g.copia === "ok", JSON.stringify(g));
    const r = await repo.ler("c2");
    assert.strictEqual(r.career.currentRound, 6);
    assert.strictEqual(await repo.versao("c2"), 200);
    assert.strictEqual(srv.gets, 1);
    assert.strictEqual(srv.career.currentRound, 6, "a cópia foi ao servidor");
    assert.strictEqual((await repo.ler("c2")).pendente, false, "cópia confirmada");
    assert.strictEqual(srv.gets, 1);
  });

  await check("Avanço em outro aparelho: entra depois da janela (como antes, só que não a cada tela)", async () => {
    const srv = servidorFalso(save(5, 100));
    const repo = criarRepositorio({ indexedDB: idbFalso(), fetch: srv.fetch, conciliacaoMs: 80 });
    await repo.ler("c3");
    srv.career = save(9, 900); // outro aparelho jogou
    assert.strictEqual((await repo.ler("c3")).career.currentRound, 5, "dentro da janela: ainda o do aparelho");
    await esperar(120);
    const r = await repo.ler("c3");
    assert.strictEqual(r.career.currentRound, 9, "depois da janela: adotou o do servidor");
    assert.strictEqual(r.origem, "servidor");
    assert.strictEqual(srv.gets, 2);
  });

  await check("Sem janela (0, o padrão fora do navegador): concilia a cada leitura, como antes", async () => {
    const srv = servidorFalso(save(5, 100));
    const repo = criarRepositorio({ indexedDB: idbFalso(), fetch: srv.fetch });
    await repo.ler("c4"); await repo.ler("c4"); await repo.versao("c4");
    assert.strictEqual(srv.gets, 3);
  });

  await check("Conflito entre aparelhos: sempre concilia (a janela não esconde o conflito)", async () => {
    const srv = servidorFalso(save(5, 100));
    const idb = idbFalso();
    const repo = criarRepositorio({ indexedDB: idb, fetch: srv.fetch, conciliacaoMs: 30000 });
    await repo.ler("c5");
    const reg = await repo.registro("c5");
    await repo.guardar("c5", reg.save, { conflito: "x" });
    await repo.ler("c5");
    assert.strictEqual(srv.gets, 2);
  });

  await check("Apagar a carreira fecha a janela: a próxima leitura concilia", async () => {
    const srv = servidorFalso(save(5, 100));
    const repo = criarRepositorio({ indexedDB: idbFalso(), fetch: srv.fetch, conciliacaoMs: 30000 });
    await repo.ler("c6");
    await repo.apagar("c6");
    srv.career = save(1, 10); // nova carreira criada em outro aparelho
    const r = await repo.ler("c6");
    assert.strictEqual(r.career.currentRound, 1);
    assert.strictEqual(srv.gets, 2);
  });

  await check("Sem rede: não abre janela (a próxima leitura com rede concilia)", async () => {
    const srv = servidorFalso(save(5, 100));
    let rede = true;
    const repo = criarRepositorio({ indexedDB: idbFalso(), fetch: (...a) => (rede ? srv.fetch(...a) : Promise.reject(new TypeError("Failed to fetch"))), conciliacaoMs: 30000 });
    globalThis.__BRDATA_CONCILIADAS__.delete("c7");
    rede = true; await repo.ler("c7");
    globalThis.__BRDATA_CONCILIADAS__.delete("c7");
    rede = false;
    const off = await repo.ler("c7");
    assert.strictEqual(off.offline, true);
    rede = true; srv.career = save(8, 800);
    const r = await repo.ler("c7");
    assert.strictEqual(r.career.currentRound, 8, "com rede de novo: adotou");
  });

  console.log(`\n${n - failed}/${n} ok`);
  if (failed) process.exitCode = 1;
})();
