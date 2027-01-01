// ECON-004 (31/12/2026). Sem navegador, pela ponte (_sem_tela.js): duas
// temporadas seguidas de uma carreira nova da Série C, com o técnico sem
// mexer em nada, passando pela virada. A medição de 10 temporadas fica em
// sim_economia_temporadas.js (relatório: docs/economia/09_Relatorio_ECON004_10_temporadas.md).
//  1) A virada passa: ano seguinte, rodada 1, sem demissão.
//  2) O razão fecha com o caixa em todas as rodadas e abre a temporada nova
//     na virada, ainda fechando com o caixa.
//  3) O caixa total da CPU não infla (variação de até 10% em duas temporadas).
//  4) A CPU negocia em cada temporada (pelo menos uma transferência).
//  5) O save gravado cabe com folga no limite do servidor (gzip < metade de 768 KB)
//     e a lista de agentes livres respeita o teto.
//  6) ECON-005 (R3): depois de cada virada, os clubes da CPU da divisão do
//     técnico têm pelo menos 22 atletas e os das outras divisões, 14 a 16.
//  7) ECON-005 (R2): no fim de cada temporada, a renda de um jogo em casa
//     com o estádio lotado (fase máxima) é no máximo 1,2 × a renda com a
//     ocupação de referência (time sem fase), no mesmo estádio e preço.
const zlib = require("zlib");
const { check } = require("./_check");
const { abrirPagina, jogarRodada } = require("./_sem_tela");

(async () => {
  const pg = await abrirPagina();
  if (!pg.pronta) throw new Error("ponte não ficou pronta");
  const comp = await pg.P.escolherCompeticao("serie_c");
  await pg.P.criarCarreira(comp.clubes[comp.clubes.length - 1].id);
  const ler = (c) => JSON.parse(pg.rodar(`JSON.stringify((() => { const M = window.BRDATA_MOTOR, C = M.estado.carreiraAtual(); ${c} })())`, "teste"));
  const caixaCpu = () => ler(`const meu = String(C.clubId); return Object.keys(C.leagueSquads || {}).filter((id) => id !== meu).reduce((s, id) => s + (M.semana.caixaDaCpu(id) || 0), 0);`);
  const fimDaTemporada = () => ler(`return C.currentRound > M.estado.rodadasDaTemporada(C);`);

  const ano0 = ler(`return C.seasonYear;`), cpu0 = caixaCpu();
  const difs = [], transf = [], viradas = [], elencos = [];
  const bilheteria = [];
  let topo = null;
  const novasDaCpu = () => {
    const log = ler(`return (C.transferLog || []).map((e) => e.text);`);
    let n = 0;
    for (const t of log) { if (topo !== null && t === topo) break; if (!/^Você /.test(t) && / contratou .* do .* por /.test(t)) n++; }
    topo = log[0] ?? topo;
    return n;
  };
  for (let temp = 1; temp <= 2; temp++) {
    let n = 0;
    for (let guarda = 0; !fimDaTemporada() && guarda < 60; guarda++) {
      const r = await jogarRodada(pg.P);
      if (!r.ok) throw new Error(`rodada falhou: ${r.passos.slice(-3).join(" ")}`);
      n += novasDaCpu();
      difs.push(ler(`return M.financas.conciliar(C.razao, C.finances.cash);`));
    }
    transf.push(n);
    bilheteria.push(ler(`const clube = M.estado.timePorId(C.clubId), antes = C.recentForm, renda = (f) => { C.recentForm = f; return M.aovivo.computeTicketRevenue(clube).revenue; };
      const r = { lotado: renda([3, 3, 3, 3, 3]), semFase: renda([]) }; C.recentForm = antes; return r;`));
    // Medição sem demissão: o técnico não mexe em nada de propósito.
    ler(`C.negativeSeasonsStreak = 0; return 1;`);
    const v = await pg.P.proximaTemporada();
    topo = null; novasDaCpu();
    elencos.push(ler(`const meu = String(C.clubId), ids = Object.keys(C.leagueSquads).filter((id) => id !== meu);
      const propria = ids.filter((id) => M.semana.maxSquadSizeFor(id) === M.semana.MAX_LEAGUE_SQUAD).map((id) => C.leagueSquads[id].length);
      const outras = ids.filter((id) => M.semana.maxSquadSizeFor(id) !== M.semana.MAX_LEAGUE_SQUAD).map((id) => C.leagueSquads[id].length);
      return { propria: [Math.min(...propria), Math.max(...propria)], outras: [Math.min(...outras), Math.max(...outras)] };`));
    viradas.push({ ok: !!(v && v.ok), demitido: !!(v && v.demitido), ...ler(`return { ano: C.seasonYear, rodada: C.currentRound, razao: C.razao && C.razao.temporada === C.seasonYear, rz: C.razao && { t: C.razao.temporada, s: C.razao.saldoInicial, n: C.razao.n, caixa: C.finances.cash }, conc: M.financas.conciliar(C.razao, C.finances.cash) };`) });
  }

  check("1) A virada passa duas vezes: ano seguinte, rodada 1, sem demissão:",
    viradas.length === 2 && viradas.every((v, i) => v.ok && !v.demitido && v.ano === ano0 + i + 1 && v.rodada === 1), JSON.stringify(viradas));
  check("2) O razão fecha com o caixa em todas as rodadas e abre a temporada nova na virada, fechando com o caixa:",
    difs.length >= 70 && difs.every((d) => d === 0) && viradas.every((v) => v.razao && v.conc === 0), JSON.stringify({ rodadas: difs.length, diferentes: difs.filter((d) => d !== 0).length }));
  const cpu2 = caixaCpu();
  check("3) O caixa total da CPU não infla (até 10% em duas temporadas):",
    Math.abs(cpu2 / cpu0 - 1) <= 0.1, JSON.stringify({ cpu0, cpu2, variacao: Math.round((cpu2 / cpu0 - 1) * 1000) / 10 + "%" }));
  check("4) A CPU negocia em cada temporada:", transf.length === 2 && transf.every((n) => n >= 1), JSON.stringify(transf));
  const salvo = (await pg.api("/api/career")).career;
  const gz = zlib.gzipSync(JSON.stringify(salvo)).length, livres = (salvo.agentesLivres || []).length;
  check("5) Save cabe com folga (gzip < metade de 768 KB) e agentes livres dentro do teto:",
    gz < 384 * 1024 && livres > 0 && livres <= 32 && salvo.seasonYear === ano0 + 2, JSON.stringify({ gz, bruto: JSON.stringify(salvo).length, livres, ano: salvo.seasonYear }));
  check("6) Depois da virada: CPU da divisão do técnico com 22 ou mais; outras divisões com 14 a 16:",
    elencos.length === 2 && elencos.every((e) => e.propria[0] >= 22 && e.outras[0] >= 14 && e.outras[1] <= 16), JSON.stringify(elencos));
  check("7) Com o estádio lotado, o jogo em casa rende no máximo 1,2 × a renda do time sem fase:",
    bilheteria.length === 2 && bilheteria.every((b) => b.semFase > 0 && b.lotado > b.semFase && b.lotado <= b.semFase * 1.2 + 1000), JSON.stringify(bilheteria));
  process.exit(0);
})().catch((e) => { console.error("FATAL:", e.message); process.exit(1); });
