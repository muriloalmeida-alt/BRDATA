// CAMPO-001, etapa 1 (03/12/2026): camisa fixa por vínculo atleta–clube
// (docs/carreira-v2/campinho, NUM-01..05 e QA-08/09/10/14).
// Uso: node tests/unit/test_motor_camisas.js   (sai com 1 se algo falhar)
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

let failed = 0, n = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); }
}
const mod = (f) => import(pathToFileURL(path.resolve(__dirname, "../../public/js/motor", f)).href);
const camisas = (lista) => Object.fromEntries(lista.map((p) => [p.id, p.camisa]));
const unicos = (lista) => new Set(lista.map((p) => p.camisa)).size === lista.length && lista.every((p) => Number.isInteger(p.camisa) && p.camisa > 0);

(async () => {
  const C = await mod("camisas.js");
  const E = await mod("estado.js");

  await check("QA-08: persistida fica, origem livre entra, colisão e lacunas pelo menor livre na ordem do ID", () => {
    const l = [{ id: "a", camisa: 7 }, { id: "b", camisaOrigem: 7 }, { id: "c", camisaOrigem: 10 }, { id: "d" }];
    C.atribuirCamisas(l, "x");
    assert.deepStrictEqual(camisas(l), { a: 7, b: 1, c: 10, d: 2 });
  });

  await check("Idempotente e estável: rodar de novo ou reordenar o elenco não muda nenhuma camisa", () => {
    const l = Array.from({ length: 30 }, (_, i) => ({ id: `p${String(i).padStart(2, "0")}` }));
    C.atribuirCamisas(l, "x");
    const antes = camisas(l);
    assert.ok(unicos(l));
    C.atribuirCamisas(l, "x");
    const embaralhado = [...l].reverse();
    C.atribuirCamisas(embaralhado, "x");
    assert.deepStrictEqual(camisas(l), antes);
    // Não deriva de posição, vaga ou overall: os mesmos IDs com outros dados dão as mesmas camisas.
    const outro = l.map((p) => ({ id: p.id, group: "G", overall: 99 }));
    C.atribuirCamisas(outro, "x");
    assert.deepStrictEqual(camisas(outro), antes);
  });

  await check("QA-09: contratado com camisa ocupada recebe número livre; incumbentes não mudam; volta de empréstimo recupera a camisa", () => {
    const mem = new Map();
    const elenco = [{ id: "a" }, { id: "b" }, { id: "c" }];
    C.atribuirCamisas(elenco, "meu", mem);
    const antes = camisas(elenco);
    // Chega um atleta de outro clube com a camisa 2 (ocupada aqui).
    const novo = { id: "z", camisa: 2 };
    C.atribuirCamisas([{ id: "w", camisa: 1 }, novo], "outro", mem);
    elenco.push(novo);
    C.atribuirCamisas(elenco, "meu", mem);
    assert.deepStrictEqual(camisas(elenco.slice(0, 3)), antes, "incumbentes preservados");
    assert.ok(unicos(elenco));
    assert.strictEqual(novo.camisa, 4, "menor livre");
    assert.deepStrictEqual(novo.camisasAnteriores, { outro: 2 });
    // Chega com uma camisa livre aqui: mantém o número que trouxe.
    const livre = { id: "y", camisa: 30 };
    C.atribuirCamisas([livre], "outro", mem);
    elenco.push(livre);
    C.atribuirCamisas(elenco, "meu", mem);
    assert.strictEqual(livre.camisa, 30);
    // Empréstimo de "b" para o clube "emp" (onde a camisa dele está ocupada) e volta.
    const b = elenco.find((p) => p.id === "b");
    const camB = b.camisa;
    const meu = elenco.filter((p) => p !== b);
    const emp = [{ id: "e1", camisa: camB }, b];
    C.atribuirCamisas(emp, "emp", mem);
    C.atribuirCamisas(meu, "meu", mem);
    assert.notStrictEqual(b.camisa, camB, "no clube do empréstimo, outro número");
    assert.strictEqual(b.camisasAnteriores.meu, camB);
    meu.push(b);
    C.atribuirCamisas(meu, "meu", mem);
    assert.strictEqual(b.camisa, camB, "na volta, a camisa antiga (livre)");
    assert.ok(unicos(meu));
  });

  await check("Volta de empréstimo com a camisa antiga ocupada: recebe outra livre", () => {
    const mem = new Map([["b", "emp"], ["a", "meu"]]);
    const b = { id: "b", camisa: 9, camisasAnteriores: { meu: 5 } };
    const meu = [{ id: "a", camisa: 5 }, b];
    C.atribuirCamisas(meu, "meu", mem);
    assert.strictEqual(meu[0].camisa, 5);
    assert.strictEqual(b.camisa, 9, "fica com a que trouxe (livre aqui)");
  });

  await check("Elenco excepcional passa de 99: segue de 100 em diante, sem repetir", () => {
    const l = Array.from({ length: 105 }, (_, i) => ({ id: `q${String(i).padStart(3, "0")}` }));
    C.atribuirCamisas(l, "x");
    assert.ok(unicos(l));
    assert.strictEqual(Math.max(...l.map((p) => p.camisa)), 105);
  });

  await check("QA-10: carreira inteira — seu elenco com a base, CPU com a base guardada; mesmo número em clubes diferentes; base convocada distinta", () => {
    const save = {
      clubId: "fla",
      squad: [{ id: "f1" }, { id: "f2", origin: "base" }],
      leagueSquads: { pal: [{ id: "p1" }, { id: "p2" }], sao: [{ id: "s1" }] },
      basesCpu: { pal: [{ id: "pb1", origin: "base" }] },
    };
    C.garantirCamisas(save);
    assert.ok(unicos(save.squad));
    const pal = [...save.leagueSquads.pal, ...save.basesCpu.pal];
    assert.ok(unicos(pal), "base da CPU no mesmo conjunto do clube");
    assert.strictEqual(save.leagueSquads.sao[0].camisa, 1, "o mesmo número pode existir em outro clube");
    // A CPU convoca a base para o elenco: a camisa continua a mesma, distinta das demais.
    const pb1 = save.basesCpu.pal.pop();
    save.leagueSquads.pal.push(pb1);
    const camAntes = pb1.camisa;
    C.garantirCamisas(save);
    assert.strictEqual(pb1.camisa, camAntes);
    assert.ok(unicos(save.leagueSquads.pal));
  });

  await check("NUM-05/QA-14: migração 3 numera o save antigo; gravações seguidas não criam duplicatas nem trocam números", async () => {
    const antigo = { clubId: "fla", schemaVersion: 2, squad: [{ id: "b" }, { id: "a" }], leagueSquads: { pal: [{ id: "x" }] } };
    assert.deepStrictEqual(E.migrarSave(antigo), [3]);
    assert.deepStrictEqual(camisas(antigo.squad), { b: 2, a: 1 });
    const pedidos = [];
    const pedir = async (url, o) => { pedidos.push(JSON.parse(o.body)); return {}; };
    antigo.squad.push({ id: "c" });
    await E.gravarSave(antigo, pedir);
    await E.gravarSave(antigo, pedir); // retry
    assert.deepStrictEqual(camisas(pedidos[0].squad), { b: 2, a: 1, c: 3 });
    assert.deepStrictEqual(camisas(pedidos[1].squad), camisas(pedidos[0].squad));
  });

  await check("Adendo: treinador escolhe número livre; ocupado troca os dois; a numeração automática respeita a escolha", () => {
    const save = { clubId: "fla", squad: [{ id: "a" }, { id: "b" }, { id: "c" }] };
    C.garantirCamisas(save);
    const [a, b, c] = save.squad;
    assert.deepStrictEqual(C.trocarCamisa(save.squad, "a", 10), { ok: true, camisa: 10, trocadoCom: null });
    const r = C.trocarCamisa(save.squad, "c", 2); // a 2 é de "b"
    assert.ok(r.ok);
    assert.deepStrictEqual([b.camisa, c.camisa], [3, 2], "os dois trocam");
    assert.deepStrictEqual(r.trocadoCom, { id: "b", camisa: 3 });
    C.garantirCamisas(save);
    assert.deepStrictEqual([a.camisa, b.camisa, c.camisa], [10, 3, 2], "a escolha fica");
    assert.ok(unicos(save.squad));
    // Contratado depois: ganha o menor livre (1), sem mexer em ninguém.
    save.squad.push({ id: "d" });
    C.garantirCamisas(save);
    assert.strictEqual(save.squad[3].camisa, 1);
  });

  await check("Adendo: número fora de 1–99 ou atleta de fora do elenco é recusado sem mudar nada", () => {
    const l = [{ id: "a", camisa: 1 }, { id: "b", camisa: 2 }];
    for (const n of [0, 100, -3, 2.5, "x", null]) assert.deepStrictEqual(C.trocarCamisa(l, "a", n), { ok: false, motivo: "numero-invalido" });
    assert.deepStrictEqual(C.trocarCamisa(l, "z", 5), { ok: false, motivo: "jogador-invalido" });
    assert.deepStrictEqual(l.map((p) => p.camisa), [1, 2]);
    // Escolher o próprio número: nada muda.
    assert.deepStrictEqual(C.trocarCamisa(l, "b", 2), { ok: true, camisa: 2, trocadoCom: null });
  });

  await check("Rótulo: número ou marcador neutro (nunca inventa por posição)", () => {
    assert.strictEqual(C.rotuloCamisa({ camisa: 23 }), "23");
    assert.strictEqual(C.rotuloCamisa({}), "–");
    assert.strictEqual(C.rotuloCamisa(null), "–");
  });

  console.log(`\n${n - failed}/${n} ok`);
  if (failed) process.exit(1);
})();
