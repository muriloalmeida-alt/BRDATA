// AJUSTES-007 (d) (31/12/2026): cada notícia nova da rodada guarda um resumo
// curto e real, montado com os dados do fato (public/js/motor/registro.js e
// bastidores.js). Com o campo desligado (testes de equivalência), nada muda.
// Uso: node tests/unit/test_noticia_resumo.js   (sai com 1 se algo falhar)
const assert = require("assert");
const path = require("path");
const { pathToFileURL } = require("url");

let failed = 0, n = 0;
async function check(name, fn) {
  n++;
  try { await fn(); console.log(`${n}) ${name}: true`); }
  catch (e) { failed++; console.log(`${n}) ${name}: false\n   ${e.message.split("\n").slice(0, 6).join("\n   ")}`); }
}
const row = (id, pts, j, v, gp, gc) => ({ id, pts, j, v, e: j - v, d: 0, gp, gc, sg: gp - gc });

(async () => {
  const dir = path.join(__dirname, "..", "..", "public", "js", "motor");
  const E = await import(pathToFileURL(path.join(dir, "estado.js")).href);
  const R = await import(pathToFileURL(path.join(dir, "registro.js")).href);
  const B = await import(pathToFileURL(path.join(dir, "bastidores.js")).href);
  const times = [["fla", "Flamengo"], ["pal", "Palmeiras"], ["san", "Santos"], ["gre", "Grêmio"]].map(([id, name]) => ({ id, name }));
  E.definirLigaAtual(times);
  const forte = (o) => Array.from({ length: 11 }, () => ({ overall: o, origin: "principal" }));
  const nova = () => E.definirCarreira({
    clubId: "fla", clubName: "Flamengo", seasonYear: 2026,
    squad: forte(70),
    leagueSquads: { pal: forte(60), san: forte(80), gre: forte(60) },
    standings: { fla: row("fla", 7, 3, 2, 6, 2), pal: row("pal", 3, 3, 1, 3, 5), san: row("san", 4, 3, 1, 3, 3), gre: row("gre", 2, 3, 0, 2, 4) },
    teamWinlessStreak: {},
  });
  const antes = { fla: row("fla", 4, 2, 1, 2, 1), pal: row("pal", 3, 2, 1, 3, 1), san: row("san", 3, 2, 1, 3, 3), gre: row("gre", 1, 2, 0, 2, 3) };
  const results = [
    { home: "fla", away: "pal", gh: 4, ga: 1, events: [{ type: "gol", player: "Atacante A", mine: true }, { type: "gol", player: "Atacante A", mine: true }, { type: "gol", player: "Meia B", mine: true }, { type: "gol", player: "Zagueiro C", mine: true }, { type: "gol", player: "Rival D", mine: false }, { type: "amarelo", player: "X", mine: true }] },
    { home: "gre", away: "san", gh: 0, ga: 0 },
  ];

  await check("Seu jogo: placar, quem fez os gols dos dois lados e a posição na tabela", () => {
    nova();
    const news = R.generateRoundNews(3, results, antes);
    const seu = news.find((x) => x.type === "seu_jogo");
    assert.strictEqual(seu.resumo, "Flamengo 4 x 1 Palmeiras. Gols do seu time: Atacante A, Atacante A, Meia B, Zagueiro C. Do adversário: Rival D. Flamengo fica em 1º lugar, com 7 pontos.");
  });
  await check("Manchetes da rodada com resumo dos dados: novo líder, goleada, empate defendido, resumo da rodada", () => {
    nova();
    const news = R.generateRoundNews(3, results, antes);
    const por = (t) => news.find((x) => x.type === t);
    assert.strictEqual(por("goleada").resumo, "Flamengo 4 x 1 Palmeiras, pela rodada 3, em casa. Flamengo fica em 1º lugar, com 7 pontos.");
    assert.strictEqual(por("empate_defendido").resumo, "Grêmio 0 x 0 Santos. O elenco de Santos tem força média 80, contra 60 de Grêmio.");
    assert.strictEqual(por("resumo").resumo, "1 vitória de mandante, 0 de visitante e 1 empate. Média de 2,5 gols por jogo.");
    assert.ok(news.every((x) => typeof x.resumo === "string" && x.resumo.length > 10), JSON.stringify(news));
  });
  await check("Rivalidade e jogo grande: retrospecto de verdade no resumo", () => {
    const c = nova();
    c.matchLog = [{ opponentId: "pal", home: true, gh: 2, ga: 0 }, { opponentId: "pal", home: false, gh: 0, ga: 1 }, { opponentId: "pal", home: true, gh: 3, ga: 1 }];
    const out = B.noticiasDoConfronto(c, { id: "pal", nome: "Palmeiras" }, { grande: true, pro: 3, contra: 1 });
    assert.strictEqual(out[0].type, "jogo_grande");
    assert.match(out[0].resumo, /^Flamengo 3 x 1 Palmeiras\. Retrospecto na sua carreira: 3 vitórias, 0 empates e 0 derrotas em 3 jogos\.$/);
    assert.strictEqual(out[1].type, "rivalidade");
    assert.match(out[1].resumo, /^Em 3 jogos: 3 vitórias suas, 0 empates e 0 derrotas; 6 gols marcados e 1 sofridos\.$/);
  });
  await check("Campo desligado (testes de equivalência): a notícia sai como antes, sem resumo", () => {
    E.NOTICIA.resumo = false;
    try {
      nova();
      const news = R.generateRoundNews(3, results, antes);
      assert.ok(news.every((x) => !("resumo" in x)));
    } finally { E.NOTICIA.resumo = true; }
  });

  console.log(failed ? `\n${failed} de ${n} falharam` : `\n${n}/${n} ok`);
  process.exit(failed ? 1 : 0);
})();
