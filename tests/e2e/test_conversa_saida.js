// CONVERSA-SAIDA-001 (21/12/2026, pedido do Murilo: "Quando o jogador pede
// para conversar uma das alternativas tem que ser que ele pode procurar
// outro clube"). Sem navegador, pela ponte (_sem_tela.js).
//  1) "Liberar": o atleta vai ao mercado pelo valor dele (anúncio), a moral
//     sobe 8, ele fica marcado como querendo sair.
//  2) Já anunciado: a opção é recusada ("sem-liberar"); emprestado de outro
//     clube também.
//  3) As outras opções seguem iguais (apoiar +12).
const { check } = require("./_check");
const { abrirPagina } = require("./_sem_tela");

(async () => {
  const pg = await abrirPagina();
  if (!pg.pronta) throw new Error("ponte não ficou pronta");
  const comp = await pg.P.escolherCompeticao("brasileirao");
  await pg.P.criarCarreira(comp.clubes[0].id);
  const ler = (codigo) => JSON.parse(pg.rodar(`JSON.stringify((() => { const M = window.BRDATA_MOTOR, E = M.estado, C = E.carreiraAtual(); ${codigo} })())`, "teste"));
  // Três reservas do principal liberados para conversa (banco seguido, moral baixa).
  const ids = ler(`const tit = new Set(C.lineup.starters);
    const r = C.squad.filter((p) => p.origin === "principal" && !tit.has(p.id) && p.group !== "G").slice(0, 3);
    r.forEach((p) => { p.benchStreak = 4; p.morale = 30; p.lastTalkRound = null; });
    return r.map((p) => p.id);`);

  const r1 = await pg.P.conversar(ids[0], "liberar");
  const d1 = ler(`const p = C.squad.find((x) => x.id === ${JSON.stringify(ids[0])}); const l = (C.pendingListings || []).find((x) => x.playerId === p.id);
    return { moral: p.morale, quer: p.wantsTransfer, anuncio: l ? { valor: l.askingValue, mercado: p.value } : null };`);
  check("1) Liberar: anunciado pelo valor dele, moral +8 e marcado como querendo sair:",
    r1.ok && r1.efeito === 8 && /procurar outro clube/.test(r1.texto) && d1.moral === 38 && d1.quer === true && d1.anuncio && d1.anuncio.valor === Math.max(1000, Math.round(d1.anuncio.mercado)), JSON.stringify({ r1, d1 }));

  ler(`const p = C.squad.find((x) => x.id === ${JSON.stringify(ids[1])}); M.clube.createListing(p, p.value); return 1;`);
  const r2 = await pg.P.conversar(ids[1], "liberar");
  ler(`const p = C.squad.find((x) => x.id === ${JSON.stringify(ids[2])}); p.origin = "loan"; return 1;`);
  const r2b = await pg.P.conversar(ids[2], "liberar");
  const n = ler(`return (C.pendingListings || []).length;`);
  check("2) Já anunciado ou emprestado de outro clube: recusado, sem anúncio novo:", !r2.ok && r2.motivo === "sem-liberar" && !r2b.ok && r2b.motivo === "sem-liberar" && n === 2, JSON.stringify({ r2, r2b, n }));

  ler(`const p = C.squad.find((x) => x.id === ${JSON.stringify(ids[2])}); p.origin = "principal"; return 1;`);
  const r3 = await pg.P.conversar(ids[2], "apoiar");
  check("3) As outras opções seguem iguais (apoiar +12):", r3.ok && r3.efeito === 12, JSON.stringify(r3));
  process.exit(0);
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
