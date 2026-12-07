// CONEXAO-IDB (07/12/2026): no iPhone, o sistema fecha a conexão do
// IndexedDB quando o app fica em segundo plano. O repositório guardava a
// conexão para sempre, e "Tentar novamente" falhava até fechar e abrir o app.
// Agora a conexão perdida é esquecida e reaberta (public/js/motor/repositorio.js).
// Sem navegador: um IndexedDB falso, em memória, que sabe "perder" a conexão.
// Uso: node tests/unit/test_repositorio_conexao.js
const assert = require("assert");
const path = require("path");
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

const semRede = () => Promise.reject(new TypeError("Failed to fetch"));

(async () => {
  const { criarRepositorio } = await import(pathToFileURL(path.join(ROOT, "public/js/motor/repositorio.js")).href);

  await check("Conexão fechada pelo sistema sem aviso: a próxima leitura reabre e lê o que estava guardado", async () => {
    const idb = idbFalso();
    const repo = criarRepositorio({ indexedDB: idb, fetch: semRede });
    assert.strictEqual(await repo.disponivel(), true);
    const c1 = await repo.conta();
    assert.ok(c1 && c1.local, "perfil local criado sem rede");
    idb.ctl.conexoes.at(-1).fechada = true; // iPhone: app em segundo plano
    const c2 = await repo.conta();
    assert.strictEqual(c2.user.id, c1.user.id, "mesmo perfil (leu o guardado, não criou outro)");
    assert.strictEqual(idb.ctl.aberturas, 2, "abriu uma conexão nova");
  });

  await check("Conexão fechada com aviso (onclose): esquece e abre outra na próxima operação", async () => {
    const idb = idbFalso();
    const repo = criarRepositorio({ indexedDB: idb, fetch: semRede });
    await repo.conta();
    const db = idb.ctl.conexoes.at(-1);
    db.fechada = true; db.onclose();
    const u = await repo.nomeLocal("Técnico Teste");
    assert.ok(u && u.name === "Técnico Teste", "gravou o nome");
    const c = await repo.conta();
    assert.strictEqual(c.user.name, "Técnico Teste", "o nome ficou guardado");
    assert.strictEqual(idb.ctl.aberturas, 2);
  });

  await check("Gravação com a conexão perdida no meio (UnknownError): tenta de novo e grava", async () => {
    const idb = idbFalso();
    const repo = criarRepositorio({ indexedDB: idb, fetch: semRede });
    await repo.conta();
    idb.ctl.falhaTx = erro("UnknownError", "Connection to Indexed Database server lost. Refresh the page to try again");
    const u = await repo.nomeLocal("Depois da Queda");
    assert.ok(u && u.name === "Depois da Queda");
    assert.strictEqual((await repo.conta()).user.name, "Depois da Queda");
  });

  await check("Outros erros (ex.: espaço cheio) não são repetidos: o erro chega a quem chamou", async () => {
    const idb = idbFalso();
    const repo = criarRepositorio({ indexedDB: idb, fetch: semRede });
    await repo.conta();
    idb.ctl.falhaTx = erro("QuotaExceededError", "quota");
    await assert.rejects(() => repo.nomeLocal("X"), (e) => e.name === "QuotaExceededError");
    assert.strictEqual(idb.ctl.aberturas, 1, "não reabriu");
  });

  console.log(`\n${n - failed}/${n} ok`);
  if (failed) process.exitCode = 1;
})();
