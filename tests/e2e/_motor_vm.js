// Carrega os módulos do motor (public/js/motor/*.js, ES modules) dentro
// de um `vm` das simulações (sim_*.js), sem `import`/`export`: cada módulo
// vira window.BRDATA_MOTOR.<nome>, e os imports entre módulos leem de lá.
// Uso: const { motorCode } = require("./_motor_vm");
//      vm.runInContext("var window = { BRDATA_MOTOR: {} };\n" + motorCode() + ..., sb);
// Com `rev` (revisão git), lê os módulos daquela revisão; módulo que não
// existe nela fica null (revisões antigas, sem o motor, não o chamam).
// `transform(nome, fonte)` permite ajustar um fonte antes (ex.: calibrar
// uma constante numa simulação).
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.resolve(__dirname, "../..");
// Ordem de dependência (quem importa vem depois).
const ORDER = ["mundoconfig", "partida", "substituicao", "tabela", "calendario", "rodada", "financas", "treino", "mercado", "temporada", "camisas", "destaques", "estado", "eventos", "registro", "texto", "economia", "banco", "favoritos", "atributos", "posicoes", "treinoindividual", "taticafases", "promessas", "ocorrencias", "dia", "diario", "bastidores", "escalacao", "semana", "desempate", "parceiros", "fechamento", "aovivo", "posjogo", "clube", "virada", "relogio", "fases", "formatos", "viradapais", "mundoleve", "continental", "uefa", "copasmundo", "copasuefa", "calendariomundo", "carreiramundo", "copasvista", "acordos", "negociacao", "ponte", "jogo", "carga", "repositorio", "v2"];

function readModule(name, rev) {
  try {
    return rev
      ? execSync(`git show ${rev}:public/js/motor/${name}.js`, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] })
      : fs.readFileSync(path.join(ROOT, `public/js/motor/${name}.js`), "utf8");
  } catch (_) { return null; }
}
function moduleCode(name, src) {
  if (src == null) return `window.BRDATA_MOTOR.${name} = null;\n`;
  const names = [...src.matchAll(/^export (?:async )?(?:function|const|let) (\w+)/gm)].map((m) => m[1]);
  const body = src
    // `import { a as b }` vira a desestruturação `{ a: b }`.
    .replace(/^import \{([^}]*)\} from "\.\/(\w+)\.js";$/gm, (_, list, mod) => `const {${list.replace(/(\w+)\s+as\s+(\w+)/g, "$1: $2")}} = window.BRDATA_MOTOR.${mod};`)
    .replace(/^import \* as (\w+) from "\.\/(\w+)\.js";$/gm, (_, nome, mod) => `const ${nome} = window.BRDATA_MOTOR.${mod};`)
    // import só pelo efeito (o módulo já entra pela ordem de ORDER).
    .replace(/^import "\.\/\w+\.js";.*$/gm, "")
    .replace(/^export /gm, "");
  return `window.BRDATA_MOTOR.${name} = (function () {\n${body}\nreturn { ${names.join(", ")} };\n})();\n`;
}
function motorCode(rev, transform) {
  return ORDER.map((n) => {
    const src = readModule(n, rev);
    return moduleCode(n, src != null && transform ? transform(n, src) : src);
  }).join("");
}
// Etapa C2 (09/11): a semana sem jogo saiu do carreira.js para
// motor/semana.js (e a formatação para motor/texto.js); no carreira.js ficaram
// atalhos. Para as simulações que recortam funções do carreira.js pelo nome,
// devolve o fonte da página com cada atalho trocado pelo texto de lá, no
// formato da página (CAREER, ALL_TEAMS_FLAT, motorMercado(), toast...).
// Revisão sem semana.js: o fonte como está.
// `so` (opcional): só os módulos listados voltam para a página (ex.: ["virada"]
// remonta a página de antes da etapa F, para os testes das etapas anteriores).
function paginaComoAntes(src, rev, so) {
  const ler = (m) => (so && !so.includes(m) ? "" : readModule(m, rev));
  const semana = ler("semana"), texto = ler("texto"), fechamento = ler("fechamento"), aovivo = ler("aovivo"), posjogo = ler("posjogo"), clube = ler("clube"), virada = ler("virada"), ponte = ler("ponte"), jogo = ler("jogo"), carga = ler("carga");
  if (semana == null || (so && !so.length)) return src;
  const comoPagina = (t) => t.replace(/^export /gm, "")
    // etapa G1c: variáveis da página no estado, a carreira trocada, telas e o ambiente da entrada
    .replace(/\bestado\.definirConta\(([^;\n]+)\);/g, "ME = $1;").replace(/\bestado\.definirModoReal\(([^;\n]+)\);/g, "LIVE_MODE = $1;")
    .replace(/\bestado\.definirTemporadaReal\(([^;\n]+)\);/g, "LIVE_SEASON = $1;").replace(/\bestado\.definirHerancaDoTecnico\(([^;\n]+)\);/g, "TECHNICIAN_CARRY = $1;")
    .replace(/\bestado\.modoRealPorCompeticao\(\)/g, "LIVE_MODE_BY_COMPETITION").replace(/\bestado\.herancaDoTecnico\(\)/g, "TECHNICIAN_CARRY")
    .replace(/\bestado\.modoReal\(\)/g, "LIVE_MODE").replace(/\bestado\.conta\(\)/g, "ME").replace(/\bestado\.temporadaReal\(\)/g, "LIVE_SEASON")
    .replace(/(await startCareer\([^;\n]*\);) CAREER = carreiraAtual\(\);/g, "$1").replace(/ *let CAREER = carreiraAtual\(\);\n?/g, "")
    .replace(/(^|[^\w.])CAREER = definirCarreira\(([^;\n]+)\);/gm, "$1CAREER = $2;")
    .replace(/tela\("estiloDe", "(\w+)", "(\w+)", ([^;\n]+)\);/g, 'document.getElementById("$1").style.$2 = $3;')
    .replace(/tela\("desabilitar", "(\w+)", ([^;\n]+)\);/g, 'document.getElementById("$1").disabled = $2;')
    .replace(/tela\("telaDeCarga", ([^;\n]+)\);/g, 'document.getElementById("screenLoading").innerHTML = splashLoadingHTML($1);')
    .replace(/\bambiente\.incluirBaseNaEscalacao\(\)/g, 'document.getElementById("autoLineupIncludeBase")?.checked')
    .replace(/\bambiente\.algumModalAberto\(\)/g, '[...document.querySelectorAll(".ct-modal-overlay.open")].some((o) => o.id !== "actionLoadingOverlay")').replace(/ *const CAREER = carreiraAtual\(\);\n?/g, "")
    .replace(/\bconst CAREER = carreiraAtual\(\); /g, "")
    .replace(/\btodosTimes\(\)/g, "ALL_TEAMS_FLAT").replace(/\bligaAtual\(\)/g, "LEAGUE_TEAMS")
    .replace(/(^|[^\w./]|\.\.\.)rodada\.(?=[A-Za-z_])/gm, (_, a) => `${a}motorModulo("rodada").`)
    .replace(/(^|[^\w./]|\.\.\.)(financas|mercado|treino|temporada|partida|tabela|registro)\.(?=[A-Za-z_])/gm, (_, a, m) => `${a}motor${m[0].toUpperCase()}${m.slice(1)}().`)
    .replace(/\bambiente\.primeirosNomes\b/g, "DEMO_FIRST_NAMES").replace(/\bambiente\.sobrenomes\b/g, "DEMO_LAST_NAMES")
    .replace(/\bambiente\.rngDaChave\(/g, "seededRngFromKey(").replace(/\bavisar\(/g, "toast(")
    // etapa F: o mundo (estado.js) e o que vem da página pelo ambiente
    .replace(/\bdefinirCompeticaoAtual\(([^;\n]+)\);/g, "CURRENT_COMPETITION_ID = $1;").replace(/\bdefinirLigaAtual\(([^;\n]+)\);/g, "LEAGUE_TEAMS = $1;")
    .replace(/\bdefinirTodosTimes\(([\s\S]+?)\);/g, "ALL_TEAMS_FLAT = $1;").replace(/\bcompeticaoAtual\(\)/g, "CURRENT_COMPETITION_ID")
    .replace(/\bambiente\.timesSerieD\(\)/g, "DEMO_TEAMS_SERIE_D").replace(/\bambiente\.temporadaReal\(\)/g, "LIVE_SEASON")
    .replace(/\bambiente\.buscarJogadores\(/g, "fetchRealPlayers(").replace(/\benvJogador\(\)/g, "playerBuildEnv()")
    .replace(/\bambiente\.contaCriadaEm\(\)/g, "ME && ME.createdAt")
    // etapa G1b: relógio, gravar, modo ponte, botão Simular, overlays, espelhos e resumo da rodada
    .replace(/\bambiente\.agendar\(/g, "setTimeout(").replace(/\bambiente\.cancelar\(/g, "clearTimeout(")
    // CAMPO-001 (etapa 3): a chave do campinho mora no estado do motor.
    .replace(/(^|[^\w.])CAMPO\./gm, "$1window.BRDATA_MOTOR.estado.CAMPO.")
    .replace(/\bambiente\.persistir\(\)/g, "persistCareer()").replace(/\bambiente\.modoPonte\(\)/g, "V2_PONTE")
    .replace(/\bambiente\.botaoSimular\(\)/g, 'document.getElementById("btnSimulate")')
    .replace(/tela\("abrirOverlay", "(\w+)"\);/g, 'document.getElementById("$1").classList.add("open");')
    .replace(/\bdesenharTudo\(\)/g, "renderAll()").replace(/\bdesenharPartida\(\)/g, "renderLiveMatch()").replace(/\blerTaticaDaTela\(\)/g, "commitLineupTactics()").replace(/\bmostrarJogo\(\)/g, "showGameScreen()")
    .replace(/\bestado\.definirResumoDaRodada\(([^;\n]+)\);/g, "PENDING_ROUND_SUMMARY = $1;").replace(/\bestado\.resumoDaRodada\(\)/g, "PENDING_ROUND_SUMMARY")
    .replace(/\bdefinirPartida\(([^;\n]+)\);/g, "LIVE_MATCH = $1;").replace(/\bdefinirColetivaPendente\(([^;\n]+)\);/g, "PENDING_PRESS = $1;")
    // etapa G1a: estado da partida e da coletiva, o da ponte e o que vem da página
    .replace(/\bpartidaAtual\(\)/g, "LIVE_MATCH").replace(/\bcoletivaPendente\(\)/g, "PENDING_PRESS")
    .replace(/(^|[^\w.])ponte\./gm, "$1PONTE.").replace(/\bambiente\.gravar\(\)/g, "ponteGravar()")
    .replace(/\bambiente\.somLigado\(\)/g, "SFX_ENABLED").replace(/\bambiente\.nomeTecnico\(\)/g, "(ME && ME.name)")
    // MUNDO-001 (M6b-1): na página, as divisões eram sempre as 3 do Brasil.
    .replace(/(^|[^\w.])(?:estado\.)?rodadasDaTemporada\([^()]*\)/gm, "$138")
    .replace(/\bDIVISOES_BRASIL\b/g, '["brasileirao", "serie_b", "serie_c"]')
    .replace(/(^|[^\w.])(?:estado\.)?divisoesDoPais\([^()]*\)/gm, "$1ALL_COMPETITIONS_ORDER")
    .replace(/(^|[^\w./]|\.\.\.)(estado|calendario)\.(?=[A-Za-z_])/gm, (_, a, m) => m === "estado" ? `${a}motorEstado().` : `${a}motorModulo("calendario").`)
    .replace(/tela\("fecharOverlay", "(\w+)"\);/g, 'document.getElementById("$1").classList.remove("open");')
    .replace(/tela\("(\w+)"\)/g, "$1()").replace(/tela\("(\w+)", /g, "$1(")
    .replace(/emitir\("coletiva", \{ id: "15", rodada: CAREER\.currentRound \}\);/g, '{ firePressConference("15", CAREER.currentRound, false); openPressConferenceModal(); }');
  // Os módulos da G1b em diante (jogo.js) chamam os outros por namespace.
  const nsDeVolta = (t) => t.replace(/(^|[^\w./]|\.\.\.)(semana|fechamento|aovivo|posjogo|clube|virada|texto|jogo)\.(?=[A-Za-z_])/gm,
    (_, a, m) => `${a}motor${{ semana: "Semana", fechamento: "Fechamento", aovivo: "AoVivo", posjogo: "PosJogo", clube: "Clube", virada: "Virada", texto: "Texto", jogo: "Jogo" }[m]}().`)
    .replace(/(^|[^\w./]|\.\.\.)calendario\.(?=[A-Za-z_])/gm, '$1motorModulo("calendario").');
  // Definições por módulo: só o que o módulo exporta volta para a página (os
  // atalhos locais do cabeçalho, como myLeaguePosition, não substituem nada),
  // e cada atalho da página volta com a definição do módulo que ele chama
  // (há nomes iguais em módulos diferentes, como simulateRound).
  const MOD = { Semana: "semana", Texto: "texto", Fechamento: "fechamento", AoVivo: "aovivo", PosJogo: "posjogo", Clube: "clube", Virada: "virada", Ponte: "ponte", Jogo: "jogo", Carga: "carga" };
  const crus = { semana, texto, fechamento, aovivo, posjogo, clube, virada, ponte, jogo, carga };
  const defs = {};
  for (const [mod, cru] of Object.entries(crus)) {
    defs[mod] = {};
    if (!cru) continue;
    const exportados = new Set([...cru.matchAll(/^export (?:async )?(?:function|const) (\w+)/gm)].map((m) => m[1]));
    const blocos = mod === "jogo" || mod === "carga" ? nsDeVolta(comoPagina(cru)) : comoPagina(cru);
    for (const m of blocos.matchAll(/^((?:async )?function (\w+)\(|const (\w+) = )/gm)) {
      const nome = m[2] || m[3];
      if (!exportados.has(nome)) continue;
      // Função: do "{" que fecha a primeira linha ("...) {") até a chave que
      // o fecha. Constante: até o ";" fora de chaves, colchetes e parênteses.
      const i = m.index;
      const linha = blocos.slice(i, blocos.indexOf("\n", i));
      let j0 = m[2] ? i + linha.lastIndexOf(") {") + 2 : i, d = 0, fim = -1;
      for (let j = j0; j < blocos.length; j++) {
        const c = blocos[j];
        if (m[2]) { if (c === "{") d++; else if (c === "}" && --d === 0) { fim = j + 1; break; } continue; }
        if ("{[(".includes(c)) d++; else if ("}])".includes(c)) d--;
        else if (d === 0 && c === ";") { fim = j + 1; break; }
      }
      defs[mod][nome] = blocos.slice(i, fim);
    }
  }
  return src
    .replace(/^((?:async )?function (\w+)\([^\n]*\) \{\n  (?:\/\/[^\n]*\n  )?return motor(Semana|Texto|Fechamento|AoVivo|PosJogo|Clube|Virada|Ponte|Jogo|Carga)\(\)\.\w+\([^\n]*\);\n\})/gm, (bloco, _, nome, m) => defs[MOD[m]][nome] || bloco)
    .replace(/^Object\.defineProperty\(window, "(\w+)", \{ configurable: true, get\(\) \{ return motor(Semana|Fechamento|AoVivo|PosJogo|Clube|Virada|Ponte|Jogo|Carga)\(\)\.\w+; \} \}\);$/gm, (linha, nome, m) => defs[MOD[m]][nome] || linha);
}
module.exports = { motorCode, ORDER, paginaComoAntes };
