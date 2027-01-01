// ECON-004 (31/12/2026) — simulação de várias temporadas da economia v7,
// sem navegador, pela ponte (_sem_tela.js), com o técnico sem mexer em nada
// (propostas recusadas, escalação automática). Ferramenta de medição, fora
// da suíte de regressão (o teste permanente é
// test_economia_temporadas_ponte.js). Mede, ao fim de cada temporada: caixa
// e folha do clube, verba, caixa e folha da CPU, transferências da CPU,
// agentes livres, tamanho do save (bruto e gzip), conciliação do razão a
// cada rodada, motivo das recusas no mercado da CPU (simulação seca, sem
// mudar o save) e tamanho dos elencos da CPU.
// Uso (servidor de testes no ar):
//   node sim_economia_temporadas.js <brasileirao|serie_b|serie_c> <índice do clube|last> <temporadas> <saida.json>
const fs = require("fs");
const S = require("./_sem_tela");
const [comp = "serie_c", idxArg = "last", nTemp = "10", out = "sim_economia_temporadas.json"] = process.argv.slice(2);
(async () => {
  const t0 = Date.now();
  const pg = await S.abrirPagina();
  if (!pg.pronta) throw new Error("ponte não ficou pronta");
  // SEM=elencosCpu,bilheteria desliga chaves de estado.RECALIBRAGEM (comparação).
  for (const k of (process.env.SEM || "").split(",").filter(Boolean)) pg.rodar(`window.BRDATA_MOTOR.estado.RECALIBRAGEM[${JSON.stringify(k)}] = false`, "sem");
  const c = await pg.P.escolherCompeticao(comp);
  const clube = idxArg === "last" ? c.clubes[c.clubes.length - 1] : c.clubes[+idxArg];
  await pg.P.criarCarreira(clube.id);
  const ler = (code) => JSON.parse(pg.rodar(`JSON.stringify((() => { const M = window.BRDATA_MOTOR, C = M.estado.carreiraAtual(); ${code} })())`, "sim"));
  const G = (cmd) => pg.rodar(`window.BRDATA_MOTOR.ponte.comandosGestao.${cmd}()`, "g");
  const foto = async (rotulo) => {
    const v = await G("verbaDaDiretoria");
    const m = ler(`
      const meu = String(C.clubId), wb = (sq) => (sq || []).reduce((s, p) => s + (p.wage || 0), 0);
      const cpuIds = Object.keys(C.leagueSquads || {}).filter((id) => id !== meu);
      const caixaCpu = cpuIds.reduce((s, id) => s + (M.semana.caixaDaCpu(id) || 0), 0);
      const folhaCpu = cpuIds.reduce((s, id) => s + wb(C.leagueSquads[id]), 0);
      const tam = JSON.stringify(C).length;
      return { ano: C.seasonYear, rodada: C.currentRound, divisao: C.competitionId || C.compId || null,
        caixa: C.finances.cash, folha: wb(C.squad), teto: C.finances.wageCap, orcamento: C.finances.transferBudget ?? null,
        caixaCpu, nCaixaCpu: Object.keys(C.caixaCpu || {}).length, folhaCpu, nCpu: cpuIds.length,
        elencoCpuMedio: cpuIds.length ? cpuIds.reduce((s, id) => s + C.leagueSquads[id].length, 0) / cpuIds.length : 0,
        tamProprio: cpuIds.filter((id) => M.semana.maxSquadSizeFor(id) === M.semana.MAX_LEAGUE_SQUAD).map((id) => C.leagueSquads[id].length).sort((a, b) => a - b),
        tamOutras: cpuIds.filter((id) => M.semana.maxSquadSizeFor(id) !== M.semana.MAX_LEAGUE_SQUAD).map((id) => C.leagueSquads[id].length).sort((a, b) => a - b),
        ovrCpu: Math.round(cpuIds.reduce((s, id) => s + C.leagueSquads[id].reduce((t, p) => t + (p.overall || 0), 0), 0) / Math.max(1, cpuIds.reduce((s, id) => s + C.leagueSquads[id].length, 0)) * 10) / 10,
        salarioCpu: Math.round(folhaCpu / Math.max(1, cpuIds.reduce((s, id) => s + C.leagueSquads[id].length, 0))),
        elenco: C.squad.length, livres: (C.agentesLivres || []).length,
        conc: M.financas.conciliar(C.razao, C.finances.cash), tam,
        razao: C.razao ? { e: C.razao.entradas, s: C.razao.saidas, ini: C.razao.saldoInicial } : null,
        base: C.squad.filter((p) => p.origin === "base").length, ovr: Math.round(C.squad.reduce((s, p) => s + (p.overall || 0), 0) / Math.max(1, C.squad.length)),
        venc: C.squad.filter((p) => (p.contractUntil || 0) <= C.seasonYear).length,
      };`);
    return { rotulo, ...m, verba: v && v.ok ? v.livres : null };
  };

  const diagCpu = () => ler(`
    const S = M.semana, MC = M.mercado, N = M.negociacao, meu = String(C.clubId), t = {};
    const r0 = Math.random; let a = 12345; Math.random = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
    try {
      for (let i = 0; i < 600; i++) {
        const comp = S.pickRandomOtherClub(meu);
        if (!comp) { t["sem comprador"] = (t["sem comprador"] || 0) + 1; continue; }
        if (!S.temVagaCpu(comp.id)) { t["comprador sem vaga"] = (t["comprador sem vaga"] || 0) + 1; continue; }
        const vs = []; for (let k = 0; k < N.MERCADO_CPU.vendedores; k++) { const v = S.pickRandomOtherClub(comp.id); if (v && String(v.id) !== meu && !vs.some((x) => String(x.id) === String(v.id))) vs.push(v); }
        const csq = S.leagueSquadFor(comp.id), clube = S.marketClub(comp.id);
        let fin0 = 0;
        const cands = vs.flatMap((v) => S.leagueSquadFor(v.id).filter((p) => p.onLoanFromClubId == null).filter((p) => { const ok = MC.financeiroScore(p, csq, clube) > 0; if (!ok) fin0++; return ok; }).map((p) => ({ item: { p, v }, score: MC.transferScore(p, clube) }))).sort((x, y) => y.score - x.score).slice(0, N.MERCADO_CPU.candidatos);
        if (!cands.length) { t["nenhum candidato que caiba"] = (t["nenhum candidato que caiba"] || 0) + 1; continue; }
        const { p, v } = S.pickWeightedByScore(cands);
        const n = N.negociacaoCpu(p, v.id, comp.id);
        const k = n.ok ? "ok" : n.motivo;
        t[k] = (t[k] || 0) + 1;
      }
    } finally { Math.random = r0; }
    return t;`);
  const linhas = [];
  let topo = null, cpuTransf = 0, cpuValor = 0, humTransf = 0, concMax = 0, rodadas = 0, falhas = [];
  const contarNovas = () => {
    const log = ler(`return (C.transferLog || []).slice(0, 60).map((e) => e.text);`);
    let n = 0;
    for (const t of log) {
      if (topo !== null && t === topo) break;
      n++;
      if (/^Você /.test(t)) humTransf++;
      else if (/ contratou .* do .* por /.test(t)) { cpuTransf++; const m = t.match(/por R\$\s*([\d.,]+)\s*(mi|mil)?/); if (m) cpuValor += parseFloat(m[1].replace(/\./g, "").replace(",", ".")) * (m[2] === "mi" ? 1e6 : m[2] === "mil" ? 1e3 : 1); }
    }
    topo = log[0] ?? topo;
  };
  linhas.push({ ...(await foto("criação")), diag: diagCpu() });
  for (let temp = 1; temp <= +nTemp; temp++) {
    cpuTransf = 0; cpuValor = 0; humTransf = 0; concMax = 0;
    let guarda = 0;
    while (ler(`return C.currentRound <= M.estado.rodadasDaTemporada(C);`) && guarda++ < 60) {
      const r = await S.jogarRodada(pg.P);
      rodadas++;
      if (!r.ok) { falhas.push({ temp, passos: r.passos.slice(-4) }); if (falhas.length > 5) break; }
      contarNovas();
      const cc = ler(`return M.financas.conciliar(C.razao, C.finances.cash);`);
      if (Math.abs(cc) > Math.abs(concMax)) concMax = cc;
      if (ler(`return (C.clubProposals || []).length;`)) { for (const p of ler(`return (C.clubProposals || []).map((x) => x.id ?? x.clubId);`)) await pg.P.recusarPropostaClube(p); }
    }
    const fim = await foto(`fim T${temp}`);
    { const sv = await pg.api("/api/career"); fim.gz = sv && sv.career ? require("zlib").gzipSync(JSON.stringify(sv.career)).length : null; }
    if ([1, 3, 5, 7, 10].includes(temp)) fim.diag = diagCpu();
    fim.cpuTransf = cpuTransf; fim.cpuValor = cpuValor; fim.humTransf = humTransf; fim.concMax = concMax;
    linhas.push(fim);
    console.log(JSON.stringify(fim));
    if (temp === +nTemp) break;
    // Medição: sem demissão (o técnico não mexe em nada de propósito).
    ler(`C.negativeSeasonsStreak = 0; return 1;`);
    const v = await pg.P.proximaTemporada();
    if (!v || !v.ok) { falhas.push({ temp, virada: v }); console.log("VIRADA FALHOU", JSON.stringify(v)); break; }
    if (v.demitido) { falhas.push({ temp, demitido: true }); console.log("DEMITIDO"); break; }
    topo = null; contarNovas(); // a virada zera o log
    linhas[linhas.length - 1].posicao = v.posicao; linhas.push({ ...(await foto(`início T${temp + 1}`)), divisaoMov: v.divisao, contratacoesVirada: v.contratacoes, saidasVirada: v.saidas.length });
  }
  const salvo = await pg.api("/api/career");
  fs.writeFileSync(out, JSON.stringify({ comp, clube: clube.nome || clube.name, linhas, falhas, rodadas, seg: Math.round((Date.now() - t0) / 1000), saveServidor: salvo && salvo.career ? JSON.stringify(salvo.career).length : null, saveGzip: salvo && salvo.career ? require("zlib").gzipSync(JSON.stringify(salvo.career)).length : null }, null, 1));
  console.log("FIM", comp, rodadas, "rodadas", Math.round((Date.now() - t0) / 1000), "s", "falhas", falhas.length);
  process.exit(0);
})().catch((e) => { console.error("FATAL", e); process.exit(1); });
