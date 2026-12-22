// ECON-002 (economia v7, 21/12/2026). Sem navegador, pela ponte (_sem_tela.js),
// numa carreira nova da Série C (perfil do diagnóstico E0).
//  1) Carreira nova: economia v7, agentes livres semeados e razão aberto no caixa.
//  2) Verba da diretoria: autoriza compras + folha sem mexer no caixa; o
//     teto sobe a parte da folha; os recursos livres encolhem depois (não
//     dá para pedir de novo o mesmo dinheiro).
//  3) "Ajustar teto com o caixa" não existe na v7 (cobrava salário 2×).
//  4) Empréstimos: só aparece como disponível quem jogaria no seu time; a
//     recusa vem com o motivo de verdade.
//  5) O razão fecha com o caixa rodada a rodada.
//  6) Migração v6 → v7: devolve a reserva 12× ao caixa (com lançamento),
//     vira verba autorizada e é idempotente.
const { check } = require("./_check");
const { abrirPagina, jogarRodada } = require("./_sem_tela");

(async () => {
  const pg = await abrirPagina();
  if (!pg.pronta) throw new Error("ponte não ficou pronta");
  const comp = await pg.P.escolherCompeticao("serie_c");
  await pg.P.criarCarreira(comp.clubes[comp.clubes.length - 1].id);
  // Os comandos novos da ECON-002 vivem só no motor (a página antiga não os repassa).
  const G = (cmd, ...a) => pg.rodar(`window.BRDATA_MOTOR.ponte.comandosGestao.${cmd}(${a.map((x) => JSON.stringify(x)).join(",")})`, "gestao");
  const ler = (c) => JSON.parse(pg.rodar(`JSON.stringify((() => { const M = window.BRDATA_MOTOR, C = M.estado.carreiraAtual(); ${c} })())`, "teste"));

  const i1 = ler(`return { versao: C.economia.versao, livres: (C.agentesLivres || []).length, razao: C.razao && { t: C.razao.temporada, s: C.razao.saldoInicial }, caixa: C.finances.cash, ano: C.seasonYear };`);
  check("1) Carreira nova: economia v7, agentes livres semeados e razão aberto no caixa:",
    i1.versao === 7 && i1.livres > 0 && i1.razao && i1.razao.t === i1.ano && i1.razao.s === i1.caixa, JSON.stringify(i1));

  const v0 = await G("verbaDaDiretoria");
  const antes = ler(`return { caixa: C.finances.cash, teto: C.finances.wageCap };`);
  const r2 = await G("redistribuirVerba", 50);
  const depois = ler(`return { caixa: C.finances.cash, teto: C.finances.wageCap, a: C.economia.autorizacao };`);
  const v1 = await G("verbaDaDiretoria");
  check("2) Verba: compras + folha autorizadas sem mexer no caixa; teto +folha; recursos livres encolhem:",
    v0.ok && v0.livres > 0 && r2.ok && depois.caixa === antes.caixa && depois.teto === antes.teto + r2.folhaMensal
      && depois.a.compras === r2.compras && depois.a.folhaMensal === r2.folhaMensal && v1.livres < v0.livres,
    JSON.stringify({ v0: v0.livres, r2, antes, depois, v1: v1.livres }));

  const r3 = await G("ajustarTeto", 10000);
  const t3 = await G("tetoSalarial");
  check("3) Na v7 o teto não sobe com o caixa (use a verba):", r3.ok === false && r3.motivo === "use-verba" && t3.v7 === true, JSON.stringify({ r3, v7: t3.v7 }));

  const m = await pg.P.mercado();
  const papeis = ler(`const MC = M.mercado; const ids = new Set(${JSON.stringify((m.disponiveisEmprestimo || []).map(String))});
    const principal = C.squad.filter((x) => x.origin !== "base"), out = [];
    Object.values(C.leagueSquads || {}).forEach((sq) => sq.forEach((p) => { if (ids.has(String(p.id))) out.push(MC.papelNoElenco(p, [...principal, p])); }));
    return out;`);
  const motivos = Object.values(m.motivoRecusaEmprestimo || {});
  check("4) Empréstimo: disponíveis só quem jogaria aqui; recusas com motivo:",
    papeis.every((x) => x === "titular" || x === "rotacao") && motivos.length > 0 && motivos.every((x) => typeof x === "string" && x.length > 10),
    JSON.stringify({ papeis, n: motivos.length, ex: motivos.slice(0, 2) }));

  const difs = [];
  for (let i = 0; i < 3; i++) { const r = await jogarRodada(pg.P); if (!r || r.ok === false) break; difs.push(ler(`return M.financas.conciliar(C.razao, C.finances.cash);`)); }
  check("5) O razão fecha com o caixa a cada rodada:", difs.length === 3 && difs.every((d) => d === 0), JSON.stringify(difs));

  const mg = ler(`C.economia.versao = 6; delete C.economia.autorizacao; delete C.razao; C.finances.wageCapBought = 100000; const caixa = C.finances.cash, n = C.financeLedger.length;
    M.semana.migrarEconomiaV7(C); const um = { caixa: C.finances.cash, versao: C.economia.versao, comprado: C.finances.wageCapBought, a: C.economia.autorizacao, razao: !!C.razao, lanc: C.financeLedger[0] };
    M.semana.migrarEconomiaV7(C); return { caixa0: caixa, um, caixa2: C.finances.cash, n0: n, n2: C.financeLedger.length };`);
  check("6) Migração v6→v7: devolve 12× a reserva com lançamento, vira verba autorizada e é idempotente:",
    mg.um.caixa === mg.caixa0 + 1200000 && mg.um.versao === 7 && mg.um.comprado === 0 && mg.um.a && mg.um.a.folhaMensal === 100000 && mg.um.razao
      && mg.um.lanc && mg.um.lanc.amount === 1200000 && mg.caixa2 === mg.um.caixa && mg.n2 === mg.n0 + 1,
    JSON.stringify(mg));
  process.exit(0);
})().catch((e) => { console.error("FATAL:", e); process.exit(1); });
