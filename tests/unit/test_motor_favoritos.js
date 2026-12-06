// FAVORITOS-001 (06/12/2026): favoritos do técnico (public/js/motor/favoritos.js).
// Regras F1–F7 em docs/HANDOFF_CLAUDE.md.
// Uso: node tests/unit/test_motor_favoritos.js   (sai com 1 se algo falhar)
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

let failed = 0, n = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); }
}
const jog = (id) => ({ id, name: `J ${id}` });
const carreira = (extra = {}) => ({ squad: [jog("s1"), jog("s2")], leagueSquads: { pal: [jog("p1"), jog(7)], fla: [jog("f1")] }, ...extra });

(async () => {
  const F = await import(pathToFileURL(path.join(__dirname, "..", "..", "public", "js", "motor", "favoritos.js")).href);

  await check("F1/F3: marca e desmarca jogador do mercado e do seu elenco (ids viram texto)", () => {
    const c = carreira();
    assert.deepEqual(F.alternar(c, "p1", true), { ok: true, favorito: true, total: 1 });
    assert.deepEqual(F.alternar(c, 7, true), { ok: true, favorito: true, total: 2 });
    assert.ok(F.alternar(c, "s1", true).ok);
    assert.deepEqual(c.favoritos, ["p1", "7", "s1"]);
    assert.ok(F.ehFavorito(c, 7));
    assert.deepEqual(F.alternar(c, "p1", false), { ok: true, favorito: false, total: 2 });
    // Marcar de novo não duplica; sem "ligar" alterna.
    F.alternar(c, "s1", true);
    assert.equal(c.favoritos.length, 2);
    assert.equal(F.alternar(c, "s1").favorito, false);
  });

  await check("F4: o favorito segue o jogador que muda de clube; quem saiu do mundo do jogo é limpo ao marcar outro", () => {
    const c = carreira();
    F.alternar(c, "p1", true); F.alternar(c, "f1", true);
    // p1 vai para o seu elenco: continua favorito.
    c.leagueSquads.pal = c.leagueSquads.pal.filter((p) => p.id !== "p1"); c.squad.push(jog("p1"));
    // f1 some de todos os elencos.
    c.leagueSquads.fla = [];
    assert.ok(F.alternar(c, "s2", true).ok);
    assert.deepEqual(c.favoritos, ["p1", "s2"]);
  });

  await check("F5: até 50; no limite recusa sem mudar a lista; desmarcar continua possível", () => {
    const c = carreira({ leagueSquads: { x: Array.from({ length: 60 }, (_, i) => jog(`x${i}`)) } });
    for (let i = 0; i < F.FAVORITOS_MAX; i++) assert.ok(F.alternar(c, `x${i}`, true).ok);
    const r = F.alternar(c, "x55", true);
    assert.equal(r.ok, false); assert.equal(r.motivo, "limite");
    assert.equal(c.favoritos.length, 50);
    assert.ok(F.alternar(c, "x0", false).ok);
    assert.ok(F.alternar(c, "x55", true).ok);
  });

  await check("Jogador que não existe é recusado", () => {
    const c = carreira();
    assert.equal(F.alternar(c, "nada", true).motivo, "jogador-invalido");
    assert.equal(F.alternar(c, null, true).motivo, "jogador-invalido");
    assert.equal(c.favoritos, undefined);
  });

  await check("F7: save antigo sem a lista não tem favoritos e passa a ter ao marcar", () => {
    const c = { squad: [jog("a")] };
    assert.deepEqual(F.lista(c), []);
    assert.equal(F.ehFavorito(c, "a"), false);
    assert.ok(F.alternar(c, "a", true).ok);
    assert.deepEqual(c.favoritos, ["a"]);
  });

  console.log(`\n${n - failed}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
