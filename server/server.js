/* ===================================================================
   SERVER.JS — Backend do Simulador Brasileirão 2026
   -------------------------------------------------------------------
   - Serve os arquivos estáticos do front-end (pasta ../public)
   - Faz proxy autenticado para a API-Sports (protege sua chave —
     ela nunca é exposta ao navegador do usuário)
   - Cacheia respostas em memória pra economizar sua cota diária
     (plano free = 100 requisições/dia)

   Como rodar:
     1) cp .env.example .env   e cole sua chave (API_SPORTS_KEY)
     2) node server.js
     3) abra http://localhost:8787
   Não requer "npm install" — usa só módulos nativos do Node 18+.
=================================================================== */

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const zlib = require("zlib");

// Precisa rodar ANTES de qualquer require de módulo nosso que leia
// variável de ambiente no topo do arquivo (ex.: server/src/supportPlans.js,
// que calcula os preços dos planos assim que é carregado) — módulo
// Node só executa o corpo 1x, na primeira vez que é importado, então
// se o .env fosse lido depois desses requires, esses módulos nunca
// veriam as variáveis definidas nele (só as já exportadas pelo host,
// tipo Railway). function loadDotEnv() é uma "function declaration",
// por isso pode ser chamada aqui mesmo estando definida mais abaixo
// no arquivo (hoisting).
loadDotEnv();

// Camada de fornecedor de dados esportivos (ver server/src/providers/
// index.js) — server.js só fala com essa interface, nunca direto com
// apiSportsGet/adapter.js. Trocar de fornecedor é 100% isolado ali.
const dataProvider = require("./src/providers");
const cache = require("./src/cache");
const oddsHistory = require("./src/oddsHistory");
const { fetchBroadcastStation } = require("./src/broadcastSource");
const { fetchBroadcastFromEPG, getStats: getEpgStats } = require("./src/epgSource");
// Requerido direto (não só através de providers/sportmonks.js) pra
// expor métricas de tráfego na área administrativa (ver
// GET /api/adminpanel/integrations) mesmo quando o fornecedor ativo
// hoje é outro (api-sports) — nesse caso as métricas simplesmente
// ficam zeradas (nenhuma chamada foi feita), o que já é a resposta
// certa. Seguro de exigir sempre: nenhum código desse módulo roda de
// verdade até sportmonksGet/sportmonksGetAll serem chamados, então
// não faz chamada nenhuma nem exige token só por ser importado aqui.
const sportmonksClient = require("./src/sportmonksClient");
const analytics = require("./src/analytics");
const { fetchNews } = require("./src/newsSource");
const mercadoPago = require("./src/mercadoPago");
const lojaCatalog = require("./src/lojaCatalog");
const supportPlans = require("./src/supportPlans");
const users = require("./src/users");
const sessions = require("./src/sessions");
const competitions = require("./src/competitions");
const paymentsLedger = require("./src/paymentsLedger");
const contentStore = require("./src/contentStore");
const careerStore = require("./src/careerStore");
const captureSnapshot = require("./src/captureSnapshot");
const leaderboard = require("./src/leaderboard");
const push = require("./src/push");
const { flushAllSync } = require("./src/debouncedPersist");
const db = require("./src/db");
const persistencia = require("./src/persistencia");
const publicRateLimit = require("./src/publicRateLimit");
const { slugify, matchSlug } = require("./src/slug");

const PORT = process.env.PORT || 8787;
// Muda sozinho a cada boot do processo (todo deploy no Railway reinicia
// o processo) — usado pra substituir "__DEPLOY_VERSION__" dentro de
// public/sw.js na hora de servir (ver serveStatic abaixo), gerando um
// CACHE_NAME novo a cada deploy sem precisar editar sw.js manualmente
// (era o processo antigo — ver histórico de "BUMP" no git blame de
// sw.js). Também exposto em GET /api/health, só pra debug.
const DEPLOY_VERSION = Date.now().toString(36);
const LEAGUE_ID = process.env.LEAGUE_ID || "71"; // 71 = Brasileirão Série A na API-Sports (confirme no /api/leagues/search)
// Temporada usada no modo ao vivo — configurável no Railway/host, sem
// precisar editar código nem dar redeploy manual de código toda vez
// que quiser trocar (ex.: plano free da API-Sports geralmente só cobre
// temporadas passadas, não a corrente). O front-end nunca mais
// hardcoda esse valor — ele pergunta pro backend via GET /api/health.
const LIVE_SEASON = process.env.LIVE_SEASON || "2023";
const PUBLIC_DIR = path.join(__dirname, "..", "public");

// Anúncio em vídeo do plano Freemium (ver #adModal em index.html e
// showAdModal()/loadAdSenseScript() em app.js) — engine real do
// Google AdSense no lugar do placeholder simulado que tinha antes.
// Sem os 2 valores abaixo configurados, o front-end nem injeta o
// script do AdSense nem tenta mostrar o modal de anúncio nenhuma vez
// (nada quebra, a feature só fica "desligada" — ver campo "adsense"
// em GET /api/health, e o mesmo aviso em docs/ops/README-PAGAMENTOS.md sobre
// como o app se comporta sem uma credencial paga configurada). Os 2
// valores vêm do painel da sua conta AdSense (adsense.google.com):
//   ADSENSE_CLIENT_ID — o "ID do editor" da conta, formato
//     "ca-pub-XXXXXXXXXXXXXXXX" (aparece em qualquer bloco de anúncio
//     gerado, e em Conta > Informações da conta).
//   ADSENSE_AD_SLOT_FREEMIUM_MODAL — o "ID do slot" (só números) do
//     bloco de anúncio criado especificamente pra esse modal — crie
//     um bloco de "Display ads" comum em Anúncios > Por unidade de
//     anúncio (não existe um tipo "vídeo" separado pra criar: o
//     Google decide sozinho, no leilão de cada impressão, se o
//     criativo mostrado vai ser imagem, vídeo ou HTML5 — não temos
//     controle nem confirmação de qual tipo veio numa impressão
//     específica; ver aviso maior em app.js sobre essa limitação).
// IMPORTANTE: client ID e slot NÃO são segredo nenhum — qualquer
// visitante do site já vê os dois no HTML/JS da página (é assim que
// o AdSense funciona, o anúncio carrega direto no navegador de quem
// visita, sem passar pelo nosso backend) — não tem problema nenhum
// esses 2 valores aparecerem numa resposta pública da API.
const ADSENSE_CLIENT_ID = (process.env.ADSENSE_CLIENT_ID || "").trim() || null;
const ADSENSE_AD_SLOT_FREEMIUM_MODAL = (process.env.ADSENSE_AD_SLOT_FREEMIUM_MODAL || "").trim() || null;

// Endpoint de admin (GET /api/admin/users) — consulta manual do que
// está persistido no Volume (usuários/sessões), sem precisar de acesso
// via terminal/CLI ao container. Fica completamente desativado (404 em
// qualquer chamada, mesmo com senha certa) se ADMIN_SECRET não estiver
// configurado neste host — nunca fica aberto por acidente. Configure
// um valor forte e aleatório na env var do Railway (só no HML/PRD,
// nunca comitado no código) e passe em ?secret=... ou no header
// X-Admin-Secret.
const ADMIN_SECRET = (process.env.ADMIN_SECRET || "").trim();
function isValidAdminSecret(req, searchParams) {
  if (!ADMIN_SECRET) return false;
  const provided = String(req.headers["x-admin-secret"] || searchParams.get("secret") || "");
  const expected = Buffer.from(ADMIN_SECRET);
  const got = Buffer.from(provided);
  if (expected.length !== got.length) return false; // timingSafeEqual exige mesmo tamanho
  return crypto.timingSafeEqual(expected, got);
}

// APP_MODE — controla o modo ao vivo/exemplo de fora, sem precisar
// mexer em código (útil pra configurar direto no Railway/painel do
// host). Valores aceitos:
//   auto (padrão) — ao vivo se API_SPORTS_KEY estiver configurada,
//                    exemplo se não estiver (comportamento de sempre).
//   live           — força modo ao vivo. Se a chave não estiver
//                    configurada, os endpoints falham com um erro
//                    explícito em vez de cair silenciosamente pro
//                    modo exemplo — bom pra pegar erro de configuração
//                    (chave/variável faltando no host) na hora.
//   demo           — força modo exemplo mesmo que a chave esteja
//                    configurada. Útil pra não gastar cota da API
//                    (plano free = 100 req/dia) em ambiente de teste,
//                    ou pra mostrar o app sem depender da API.
const RAW_APP_MODE = (process.env.APP_MODE || "").trim().toLowerCase();
const APP_MODE = ["auto", "live", "demo"].includes(RAW_APP_MODE) ? RAW_APP_MODE : "auto";

// Se true, os endpoints que dependem do fornecedor de dados ativo (ver
// server/src/providers/) devem responder. Combina APP_MODE com a
// credencial daquele fornecedor especificamente estar configurada —
// nem todo fornecedor precisa de chave (ex.: um scraper gratuito
// poderia ter hasCredential() sempre true).
function liveModeEnabled() {
  if (APP_MODE === "demo") return false;
  return dataProvider.hasCredential();
}

// URL pública do site — usada pra montar os back_urls/notification_url
// do Mercado Pago (precisam ser URLs absolutas). Por padrão, deriva do
// próprio request (funciona bem atrás do proxy do Railway, que envia
// x-forwarded-proto); defina PUBLIC_BASE_URL manualmente só se a
// detecção automática não bater (ex.: domínio customizado atrás de
// outro proxy/CDN).
function publicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/$/, "");
  const host = req.headers.host || `localhost:${PORT}`;
  const proto = req.headers["x-forwarded-proto"] || (/^(localhost|127\.0\.0\.1)/.test(host) ? "http" : "https");
  return `${proto}://${host}`;
}

function isHttps(req) {
  return String(req.headers["x-forwarded-proto"] || "").includes("https") || !!req.socket?.encrypted;
}

// Ambiente de homologação: qualquer host cujo nome comece com "hml"
// (ex.: hml.seusite.com, hml-brdata.up.railway.app). Usado pra liberar
// o login padrão admin/admin (ver /api/auth/login) e — pedido do
// usuário — pra bloquear indexação/rastreio nesse host (ver
// withRobotsMetaIfHomolog e /robots.txt logo abaixo). Nunca bate em
// produção contanto que o domínio de produção não comece com "hml".
function isHomologHost(req) {
  return String(req.headers.host || "").toLowerCase().startsWith("hml");
}

// Domínio definitivo de produção (decidido pelo usuário) — usado SÓ
// pra dado voltado pra SEO (canonical/OG/sitemap.xml/robots.txt),
// NUNCA pra link funcional de verdade (checkout do Mercado Pago,
// etc. — esses continuam via publicBaseUrl(req) acima, que precisa
// refletir o host que atendeu a requisição de fato, senão homologação
// mandaria quem está testando um pagamento de volta pra produção no
// meio do fluxo). Fixo no código de propósito (não por env var): é
// uma decisão de produto definitiva, não uma configuração de host que
// muda por ambiente — e evita qualquer chance de página de
// homologação declarar canonical pra si mesma (o certo é sempre
// apontar pra produção, mesmo que algo escape do bloqueio abaixo).
const CANONICAL_SITE_URL = "https://brdata.online";
// Fase 11 (corte da Carreira 2.0, 04/11/2026): a raiz do domínio passou
// a abrir a Carreira (v2) e o site do Brasileirão (tabela, jogos,
// estatísticas, times, jogadores) mudou inteiro para /brasileirao/*.
// As rotas do site continuam escritas sem o prefixo: o handler tira o
// prefixo antes de despachar (ver isSite no createServer) e sitePath()
// põe de volta em todo link, canonical, redirect e sitemap.
const SITE_BASE = "/brasileirao";
function sitePath(p) { return p === "/" ? SITE_BASE : SITE_BASE + p; }
const LEGACY_UI_FOR_TESTS = process.env.BRDATA_LEGACY_UI === "1";

// Pedido do usuário: homologação nunca deveria aparecer indexada no
// Google nem ter link nenhum seguido a partir dela — é uma cópia de
// teste do mesmo conteúdo de produção; indexar as duas seria
// duplicidade de conteúdo, e pior, hml podia até competir com
// produção num resultado de busca por engano. Aplica em QUALQUER
// página HTML servida desse host (raiz, entidades, privacidade,
// admin) — ver chamadas em serveStatic() e renderShellWithSeo().
// Redundante de propósito com o Disallow: / do /robots.txt logo
// abaixo: robots.txt impede a TENTATIVA de rastreio; a meta tag
// garante que, mesmo se algo escapar disso (um link externo apontando
// direto pra uma URL de homologação, por exemplo), o Google ainda
// sabe que não deve indexar nem seguir link nenhum a partir dali.
function withRobotsMetaIfHomolog(req, html) {
  if (!isHomologHost(req)) return html;
  return html.replace("<head>", `<head>\n<meta name="robots" content="noindex, nofollow">`);
}

// Bootstrap opcional de admin via variável de ambiente — alternativa ao
// fluxo normal (POST /api/adminpanel/promote?secret=..., ver rota mais
// abaixo), pra quando não dá pra rodar curl/console contra o host de
// produção (proxy/firewall bloqueando esse tipo de chamada, sem acesso
// a shell externo, etc.). Só faz alguma coisa se as 2 variáveis abaixo
// estiverem preenchidas no host (Railway/etc.) — sem elas, não roda
// nada, comportamento de sempre (ninguém vira admin sozinho por
// acidente). Roda 1x a cada boot do processo: cria a conta se ainda não
// existir, ou só garante a role "admin" se a conta já existir mas não
// for admin ainda — idempotente, então também serve pra RECUPERAR o
// acesso admin se esse campo se perder por algum motivo, sem precisar
// de mais nada além da env var já configurada. Diferente do login
// admin/admin de homologação (isHomologHost acima), esse funciona em
// QUALQUER host, inclusive produção — de propósito: é o usuário quem
// escolhe e-mail/senha reais (nunca hardcoded no código/commitado no
// git) preenchendo a env var, exatamente como ADMIN_SECRET.
async function bootstrapDefaultAdmin() {
  const email = (process.env.DEFAULT_ADMIN_EMAIL || "").trim();
  const password = process.env.DEFAULT_ADMIN_PASSWORD || "";
  if (!email || !password) return;

  const normalized = users.normalizeEmail(email);
  let admin = users.findByEmail(normalized);
  if (!admin) {
    admin = await users.createUser({
      name: "Administrador", email: normalized, phone: "00000000000",
      password, plan: "enterprise", planStatus: "active",
    });
    console.log(`[bootstrap] usuário admin padrão criado a partir de DEFAULT_ADMIN_EMAIL (${normalized}).`);
  }
  if (admin.role !== "admin") {
    users.updateUser(admin.id, { role: "admin" });
    console.log(`[bootstrap] conta ${normalized} promovida a admin (via DEFAULT_ADMIN_EMAIL/DEFAULT_ADMIN_PASSWORD).`);
  }
}

// ---- Login (cookie de sessão) ----
const SESSION_COOKIE = "brdata_session";

function parseCookies(req) {
  const header = req.headers.cookie;
  const out = {};
  if (!header) return out;
  header.split(";").forEach(pair => {
    const idx = pair.indexOf("=");
    if (idx === -1) return;
    const k = pair.slice(0, idx).trim();
    if (k) out[k] = decodeURIComponent(pair.slice(idx + 1).trim());
  });
  return out;
}

function setSessionCookie(res, token, secure) {
  const parts = [`${SESSION_COOKIE}=${encodeURIComponent(token)}`, "Path=/", "HttpOnly", "SameSite=Lax", `Max-Age=${Math.floor(sessions.SESSION_TTL_MS / 1000)}`];
  if (secure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

// IP de verdade do visitante — atrás de proxy/CDN (Railway inclusive)
// o socket sempre mostra o IP do proxy, não do cliente; X-Forwarded-For
// é quem carrega o IP real (primeiro da lista, se houver mais de um
// proxy no meio). Usado só pro rate-limit das rotas públicas (ver
// PUBLIC_READ_EXACT/PUBLIC_READ_PATTERNS mais abaixo) — não é uma
// verificação de segurança forte (X-Forwarded-For pode ser forjado por
// quem fala direto com o processo Node, sem passar pelo proxy), só
// precisa ser bom o bastante pra distinguir visitantes normais de um
// scraper insistindo no mesmo IP.
function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  if (xff) return String(xff).split(",")[0].trim();
  return req.socket.remoteAddress || "unknown";
}

function clearSessionCookie(res, secure) {
  const parts = [`${SESSION_COOKIE}=`, "Path=/", "HttpOnly", "SameSite=Lax", "Max-Age=0"];
  if (secure) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

const TTL = {
  teams: 12 * 60 * 60 * 1000,      // 12h — elenco de times quase não muda
  standings: 15 * 60 * 1000,       // 15min
  fixtures: 15 * 60 * 1000,        // 15min
  fixtureDetail: 7 * 24 * 60 * 60 * 1000, // 7 dias — jogo encerrado não muda mais
  lineups: 15 * 60 * 1000,          // 15min — escalação pode ser publicada/ajustada perto do jogo
  odds: 10 * 60 * 1000,             // 10min — odds pré-jogo mudam com frequência
  leagueSearch: 24 * 60 * 60 * 1000,
  playersLeaders: 6 * 60 * 60 * 1000, // 6h — rankings de jogadores não mudam durante o dia
  broadcast: 6 * 60 * 60 * 1000,     // 6h — fonte comunitária (TheSportsDB), não muda de hora em hora
  news: 20 * 60 * 1000,              // 20min — feed de notícias, atualiza mas não precisa ser em tempo real
  // AJUSTE (26/08/2026, pedido do usuário: "Quero que a página de jogos
  // reflita os resultados ao vivo"): bem mais curto que TTL.fixtures
  // (15min) de propósito — um placar/minuto que só atualiza a cada
  // 15min não é "ao vivo" de verdade. 45s é um meio-termo: rápido o
  // bastante pra parecer em tempo real (o front-end também só faz
  // polling a cada 45s, ver LIVE_SCORES_POLL_MS em app.js — pedir mais
  // rápido que isso só bateria no mesmo cache, sem ganho nenhum de
  // frescor), sem chamar a Sportmonks/API-Sports a cada requisição de
  // cada visitante (o cache aqui é compartilhado entre TODOS os
  // usuários vendo essa competição, então 1 chamada real a cada 45s
  // atende qualquer quantidade de gente olhando a aba Jogos ao mesmo
  // tempo).
  liveScores: 45 * 1000,
};

function loadDotEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  fs.readFileSync(envPath, "utf8").split("\n").forEach(line => {
    const m = line.match(/^\s*([\w.-]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
    }
  });
}

// MUNDO-001: catálogo do mundo (ligas da Europa e da América do Sul).
const { criarMundo, mundoAtivo } = require("./src/mundo");
const mundo = criarMundo();

// OFFLINE-001: catálogo da carreira para jogar sem rede, com as mesmas
// fontes e chaves de cache das rotas /api/career/* abaixo.
const catalogoOffline = require("./src/catalogoOffline").criarCatalogoOffline({
  hasKey: () => liveModeEnabled(),
  season: LIVE_SEASON,
  resolverCompeticao: (id) => resolveCompetition({ authUser: null }, new URLSearchParams({ competition: id }), { skipPlanCheck: true }),
  buscarTimes: (comp, season) => withCache(`teams:${comp.id}:${season}`, TTL.teams, () => dataProvider.getTeams({ leagueId: comp.leagueId, season })),
  buscarTabela: (comp, season) => withCache(`standings:${comp.id}:${season}`, TTL.standings, () => dataProvider.getStandings({ leagueId: comp.leagueId, season })),
  buscarJogadores: (comp, teamId, season) => withCache(`teamplayers:${comp.id}:${teamId}:${season}`, TTL.teams, () => dataProvider.getTeamPlayers({ teamId, season, leagueId: comp.leagueId })),
  log: (m) => console.warn(m),
});

async function withCache(key, ttl, fetcher) {
  const hit = cache.get(key);
  if (hit) return hit;
  const value = await fetcher();
  cache.set(key, value, ttl);
  return value;
}

// Resolve qual campeonato uma rota de dado (teams/standings/fixtures/
// players) deve usar — ?competition=ID na query string, "brasileirao"
// por padrão (mantém compatível quem já chamava essas rotas sem esse
// parâmetro). Valida em 2 camadas: o plano do usuário alcança esse
// campeonato (403), e o campeonato já está habilitado de verdade
// (501 "em breve" — ver server/src/competitions.js).
// AJUSTE (pedido do usuário: "acrescentar Série B, C [ao Modo Carreira]
// com dados reais... liberar pra todo mundo no Modo Carreira") — as
// rotas /api/career/* (ver mais abaixo) passam skipPlanCheck:true de
// propósito: a trava de plano (Pro/Enterprise) do site principal NÃO
// vale dentro do Modo Carreira, por decisão explícita do usuário — as
// duas travas ficam INDEPENDENTES (mudar uma não afeta a outra). Isso
// NÃO abre mão da checagem de "campeonato existe de verdade" logo
// abaixo (enabled + liga mapeada no fornecedor) — essa é sobre o dado
// real estar configurado, não sobre monetização, e continua valendo
// nos dois casos.
function resolveCompetition(req, searchParams, opts = {}) {
  const compId = searchParams.get("competition") || "brasileirao";
  const comp = competitions.getCompetition(compId);
  if (!comp) {
    const err = new Error("Campeonato desconhecido.");
    err.status = 400;
    throw err;
  }
  // req.authUser vem null em rota de leitura pública sem sessão (ver
  // PUBLIC_READ_EXACT/PATTERNS acima) — desde a Fase 1 do "Freemium sem
  // login" isso passou a ser o caso NORMAL pra visitante, não exceção.
  // BUG CORRIGIDO: aqui ainda lia req.authUser.plan direto, sem
  // fallback — pra qualquer visitante sem conta, isso estourava
  // TypeError ("Cannot read properties of null") em toda chamada de
  // /api/teams, /api/standings, /api/fixtures, /api/players/leaders
  // etc. (as próprias rotas que carregam o dado AO VIVO do dashboard).
  // O erro 500 fazia tryLoadLiveData() cair silenciosamente pro modo
  // Exemplo no front-end (ver liveData.js) — visitante (inclusive
  // crawler de busca) via sempre dado de mentira, mesmo com a API
  // funcionando normalmente. Mesmo fallback já usado em /api/competitions
  // logo acima: sem conta = trata como Freemium.
  if (!opts.skipPlanCheck && !competitions.planAllowsCompetition(req.authUser?.plan || "freemium", comp)) {
    const err = new Error("Esse campeonato não está disponível no seu plano — faça upgrade pra Pro ou Enterprise.");
    err.status = 403; err.code = "PLAN_UPGRADE_REQUIRED";
    throw err;
  }
  if (!comp.enabled) {
    const err = new Error(`${comp.name} ainda não está disponível — em breve.`);
    err.status = 501; err.code = "COMPETITION_COMING_SOON";
    throw err;
  }
  // Resolve o id desse campeonato NO FORNECEDOR ATIVO (ver
  // server/src/providers/) — se o fornecedor atual não tiver esse
  // campeonato cadastrado (ex.: trocou de fornecedor e o novo ainda
  // não tem os 3 mapeados), trata igual a "em breve" em vez de
  // deixar a chamada quebrar lá na frente.
  const leagueId = competitions.providerLeagueId(comp, dataProvider.ACTIVE_PROVIDER_NAME);
  if (!leagueId) {
    const err = new Error(`${comp.name} ainda não está mapeado pro fornecedor de dados ativo (${dataProvider.ACTIVE_PROVIDER_NAME}).`);
    err.status = 501; err.code = "COMPETITION_COMING_SOON";
    throw err;
  }
  return { ...comp, leagueId };
}

// Lê o corpo de um POST (JSON ou form-urlencoded, o Mercado Pago pode
// mandar qualquer um dos dois no webhook dependendo da configuração).
// Limite de 1MB — esses endpoints só recebem payloads pequenos.
function readBody(req, max = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > max) { reject(new Error("corpo da requisição grande demais")); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      const contentType = req.headers["content-type"] || "";
      try {
        if (contentType.includes("application/json")) return resolve(JSON.parse(raw));
        if (contentType.includes("application/x-www-form-urlencoded")) {
          return resolve(Object.fromEntries(new URLSearchParams(raw)));
        }
        // sem content-type declarado (ou algo inesperado) — tenta JSON
        // por ser o mais comum, cai pro corpo cru se não parsear.
        return resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
    req.on("error", reject);
  });
}

// D6 (decisão do Murilo 20/11, "Comprimir o envio"): o corpo do PUT
// /api/career pode vir em gzip (Content-Encoding: gzip), ~10x menor. Limites:
// 1 MB no fio (como sempre) e 8 MB depois de abrir (contra "zip bomb"; o
// careerStore ainda limita o comprimido em 768 KB). Sem gzip, readBody com o
// limite do save cru (CAREER_BODY_RAW_MAX). Erro de tamanho vira 413; gzip ou JSON quebrado, 400.
const CAREER_BODY_WIRE_MAX = 1024 * 1024;
const CAREER_BODY_OPEN_MAX = 8 * 1024 * 1024;
// MUNDO-001 (M11, 25/11/2026): o save do mundo em JSON cru (navegador sem
// CompressionStream: Safari < 16.4, Firefox < 113) passa de 1 MB (pior caso
// medido: ~1,2 MB, Primera Nacional argentina, 66 elencos no save). Sem gzip,
// o PUT da carreira aceita até 3 MB; o careerStore continua limitando o
// comprimido em 768 KB.
const CAREER_BODY_RAW_MAX = 3 * 1024 * 1024;
function readCareerBody(req) {
  const gz = /\bgzip\b/i.test(req.headers["content-encoding"] || "");
  if (!gz) {
    return readBody(req, CAREER_BODY_RAW_MAX).catch((err) => { err.status = 413; throw err; });
  }
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > CAREER_BODY_WIRE_MAX) { const e = new Error("corpo da requisição grande demais"); e.status = 413; reject(e); req.destroy(); return; }
      chunks.push(chunk);
    });
    req.on("end", () => {
      let raw;
      try {
        raw = zlib.gunzipSync(Buffer.concat(chunks), { maxOutputLength: CAREER_BODY_OPEN_MAX });
      } catch (err) {
        const e = new Error(err && err.code === "ERR_BUFFER_TOO_LARGE" ? "save grande demais" : "corpo gzip inválido");
        e.status = err && err.code === "ERR_BUFFER_TOO_LARGE" ? 413 : 400;
        return reject(e);
      }
      try { resolve(JSON.parse(raw.toString("utf8"))); }
      catch { const e = new Error("JSON inválido"); e.status = 400; reject(e); }
    });
    req.on("error", reject);
  });
}

function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

// SAVE-LIMIT-001 — resposta comprimida pra GET /api/career (a única
// rota que devolve o blob de carreira inteiro pro cliente, hoje na
// casa de ~500-600KB pra uma carreira "multi" — ver careerStore.js).
// Escopo deliberadamente restrito a ESTA rota (não vira um middleware
// genérico em sendJSON pra todo o resto da API): é a única resposta
// grande o bastante pra o ganho de gzip (~92-95% medido, ver
// careerStore.js) valer o custo/risco de mudar. PUT (cliente -> servidor)
// fica de fora de propósito: o problema relatado (413 sem saída) já
// está resolvido pela compressão no armazenamento (careerStore.js);
// comprimir o UPLOAD também exigiria mudança no cliente (CompressionStream,
// suporte de navegador a checar) sem resolver nada que ainda esteja
// quebrado — ver relatório técnico em docs/HANDOFF_CLAUDE.md
// (SAVE-LIMIT-001) pro registro completo dessa decisão.
function sendJSONMaybeGzip(req, res, status, obj) {
  const body = Buffer.from(JSON.stringify(obj), "utf8");
  const acceptsGzip = /\bgzip\b/.test(req.headers["accept-encoding"] || "");
  if (!acceptsGzip || body.length < 2048) { // corpo pequeno: overhead de gzip não compensa
    res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
    return res.end(body);
  }
  const gz = zlib.gzipSync(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Encoding": "gzip",
    "Cache-Control": "no-store",
  });
  res.end(gz);
}

function handleError(res, err) {
  console.error("[API ERROR]", err.message);
  const status = err.code === "NO_API_KEY" ? 501 : (err.status || 502);
  sendJSON(res, status, { error: err.message, code: err.code || null });
}

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  // Cenas da Carreira 2.0 (public/carreira/assets-scene/*.webp) — antes saíam
  // como application/octet-stream (AUD-01, conferência de content-type).
  ".webp": "image/webp",
  // OFFLINE-001: fontes da Carreira empacotadas (public/fonts).
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

// Sem framework de HTML nenhum nesse projeto (zero-dependência de
// propósito) — até agora nunca precisou escapar HTML dinâmico porque o
// servidor só devolvia JSON. As rotas por entidade (Fase B) são as
// primeiras a interpolar dado (nome de time, vindo do fornecedor
// externo) direto num HTML de verdade — escapa por segurança (nunca
// confia em dado de fornecedor externo cru dentro de HTML, mesmo sendo
// um fornecedor confiável).
function escapeHtml(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

// ================= SEO: shell + conteúdo por entidade (Fase B) =================
// Lê index.html do disco (igual serveStatic faz — sempre fresco, sem
// cache em memória, arquivo é pequeno) e troca 2 blocos marcados nele
// (ver comentários grandes no próprio index.html):
//   SEO:START..SEO:END   -> title/description/OG/Twitter/canonical/JSON-LD
//   SEO:BODY_SNAPSHOT    -> resumo em HTML puro da entidade (ou "" na
//                           raiz/páginas sem entidade — some o
//                           marcador sem deixar nada no lugar)
// canonicalPath já vem tipo "/times/flamengo" (sem domínio) — essa
// função completa com CANONICAL_SITE_URL (ver constante acima), não
// com publicBaseUrl(req) — canonical/OG são sobre SEO, sempre apontam
// pra produção, diferente dos links funcionais do Mercado Pago (esses
// sim usam publicBaseUrl(req), precisam refletir o host de verdade).
//
// `image` é OPCIONAL: quando a página é de uma entidade com foto
// própria (escudo do time, foto do jogador — ver chamadas em
// /times/:slug e /jogadores/:id abaixo), usa ela como og:image/
// twitter:image em vez do banner genérico do site — link
// compartilhado no WhatsApp/Twitter fica com o escudo/foto certo em
// vez da logo do BR Data repetida em toda página. Sem imagem própria
// (raiz, páginas estáticas, jogador/time sem foto cadastrada no
// fornecedor), cai pro banner padrão (img/og-image.png — 1200x630,
// tamanho recomendado por Facebook/Twitter; ANTES disso aqui usava
// img/logo.png, que é só 480x263 — pequena demais, aparecia cortada/
// espremida em vários previews).
async function renderShellWithSeo(req, { title, description, canonicalPath, bodySnapshotHtml, jsonLd, image }) {
  const html = await fs.promises.readFile(path.join(PUBLIC_DIR, "index.html"), "utf8");
  // CANONICAL_SITE_URL (não publicBaseUrl(req)) de propósito -- ver
  // comentário grande na constante: canonical/OG sempre apontam pra
  // produção, mesmo se essa requisição específica veio de
  // homologação (que além disso já leva noindex/nofollow, ver
  // withRobotsMetaIfHomolog mais abaixo).
  const base = CANONICAL_SITE_URL;
  const canonicalUrl = `${base}${sitePath(canonicalPath)}`;
  const ogImage = image || `${base}/img/og-image.png`;
  const ld = jsonLd || {
    "@context": "https://schema.org", "@type": "WebSite",
    name: "BR Data", description, inLanguage: "pt-BR",
  };
  const seoBlock =
    `<title>${escapeHtml(title)}</title>\n` +
    `<meta name="description" content="${escapeHtml(description)}">\n` +
    `<link rel="canonical" href="${escapeHtml(canonicalUrl)}">\n` +
    `<meta property="og:type" content="website">\n` +
    `<meta property="og:site_name" content="BR Data">\n` +
    `<meta property="og:title" content="${escapeHtml(title)}">\n` +
    `<meta property="og:description" content="${escapeHtml(description)}">\n` +
    `<meta property="og:image" content="${escapeHtml(ogImage)}">\n` +
    `<meta property="og:url" content="${escapeHtml(canonicalUrl)}">\n` +
    `<meta property="og:locale" content="pt_BR">\n` +
    `<meta name="twitter:card" content="summary_large_image">\n` +
    `<meta name="twitter:title" content="${escapeHtml(title)}">\n` +
    `<meta name="twitter:description" content="${escapeHtml(description)}">\n` +
    `<meta name="twitter:image" content="${escapeHtml(ogImage)}">\n` +
    `<script type="application/ld+json">\n${JSON.stringify(ld, null, 2)}\n</script>`;

  const startMarker = "<!-- SEO:START -->";
  const endMarker = "<!-- SEO:END -->";
  const startIdx = html.indexOf(startMarker);
  const endIdx = html.indexOf(endMarker);
  let out = html;
  if (startIdx !== -1 && endIdx !== -1) {
    out = html.slice(0, startIdx + startMarker.length) + "\n" + seoBlock + "\n" + html.slice(endIdx);
  }
  out = out.replace("<!-- SEO:BODY_SNAPSHOT -->", bodySnapshotHtml || "");
  return withRobotsMetaIfHomolog(req, out);
}

// ================= Página do Jogador — aninhada em Time (pedido do usuário, 15/08/2026) =================
// Compartilhada pelas 2 rotas que resolvem jogador (ver chamadas mais
// abaixo): a nova /times/:teamSlug/jogadores/:id[-slug] (estrutura
// pedida pelo usuário: "faz sentido /times/flamengo/jogadores/:id")
// e a antiga achatada /jogadores/:id[-slug] (Fase B original) — que
// continua existindo, mas só como fallback pro caso raro de jogador
// SEM time resolvido (não tem como montar o segmento :teamSlug sem
// time) e como REDIRECT 301 pra cá em qualquer outro caso, pra nunca
// servir o mesmo jogador em 2 URLs diferentes (duplicidade de
// conteúdo pro Google).
//
// requestedTeamSlug: null quando veio da rota achatada; a string do
// :teamSlug quando veio da aninhada — nos 2 casos, quem RESOLVE o
// jogador de verdade continua sendo só o ID (igual antes); o slug de
// time na URL é conferido DEPOIS, só pra decidir se essa é a URL
// canônica ou se precisa redirecionar pra ela.
async function handlePlayerRoute(req, res, playerId, requestedTeamSlug) {
  if (!liveModeEnabled()) return serveStatic(req, res);

  try {
    const season = LIVE_SEASON;
    const player = await withCache(`player:${playerId}:${season}`, TTL.teams, () =>
      dataProvider.getPlayer({ playerId, season })
    );

    if (!player) {
      const canonicalPath = requestedTeamSlug ? `/times/${requestedTeamSlug}/jogadores/${playerId}` : `/jogadores/${playerId}`;
      const html = await renderShellWithSeo(req, {
        title: "Jogador não encontrado · BR Data",
        description: "Não encontramos esse jogador. Veja artilheiros e elenco de cada time do Brasileirão no BR Data.",
        canonicalPath,
        bodySnapshotHtml: "",
      });
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    }

    const nameSlug = slugify(player.name);

    // Nome/slug do time só pra enriquecer description/JSON-LD/URL --
    // reusa a MESMA lista de times já cacheada de /api/teams (zero
    // custo extra). Falha aqui não é crítica -- segue sem time (cai
    // pra URL achatada, ver canonicalPath abaixo).
    let teamName = null, correctTeamSlug = null;
    if (player.teamId != null) {
      try {
        const comp = competitions.getCompetition("brasileirao");
        const leagueId = competitions.providerLeagueId(comp, dataProvider.ACTIVE_PROVIDER_NAME);
        const teams = await withCache(`teams:${comp.id}:${season}`, TTL.teams, () =>
          dataProvider.getTeams({ leagueId, season })
        );
        const team = teams.find((t) => String(t.id) === String(player.teamId));
        if (team) { teamName = team.name; correctTeamSlug = slugify(team.name); }
      } catch { /* segue sem time */ }
    }

    const canonicalPath = correctTeamSlug
      ? `/times/${correctTeamSlug}/jogadores/${player.id}-${nameSlug}`
      : `/jogadores/${player.id}-${nameSlug}`;

    // A URL que bateu aqui não é a canônica -- veio da rota achatada
    // mas o jogador TEM time (devia estar em /times/:slug/jogadores/:id),
    // ou veio da aninhada com :teamSlug errado/desatualizado (time
    // mudou de nome, ou alguém digitou torto). Redireciona 301 em vez
    // de servir o mesmo conteúdo debaixo de 2 URLs diferentes.
    const onCanonicalRoute = correctTeamSlug ? (requestedTeamSlug === correctTeamSlug) : (requestedTeamSlug == null);
    if (!onCanonicalRoute) {
      res.writeHead(301, { Location: sitePath(canonicalPath) });
      return res.end();
    }

    const title = `${player.name} — Estatísticas no Brasileirão · BR Data`;
    const description = `${player.name}${teamName ? ` (${teamName})` : ""}: ${player.goals ?? 0} gols e ${player.assists ?? 0} assistências em ${player.games ?? 0} jogos no Brasileirão.`;

    // AJUSTE (pedido do usuário: "revisa o funil pra garantir que
    // todas as páginas estão mapeadas") -- o time já é linkado PRA CÁ
    // (elenco na página do time), mas não tinha o caminho de volta:
    // link daqui pro time só existia no JSON-LD (affiliation, não é
    // clicável/rastreável) -- correctTeamSlug já estava calculado
    // acima, só faltava usar aqui no corpo.
    const teamLinkHTML = correctTeamSlug
      ? `<p><a href="${SITE_BASE}/times/${escapeHtml(correctTeamSlug)}">Ver página do ${escapeHtml(teamName)}</a></p>`
      : "";
    const bodySnapshotHtml = `<div id="seoSnapshot" style="max-width:680px;margin:32px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#0A1424;">
  <h1>${escapeHtml(player.name)}</h1>
  <p>${escapeHtml(description)}</p>
  <ul>
    <li>Jogos: ${Number(player.games) || 0}</li>
    <li>Gols: ${Number(player.goals) || 0}</li>
    <li>Assistências: ${Number(player.assists) || 0}</li>
    <li>Cartões amarelos: ${Number(player.yellow) || 0}</li>
    <li>Cartões vermelhos: ${Number(player.red) || 0}</li>
  </ul>
  ${teamLinkHTML}
</div>`;

    const html = await renderShellWithSeo(req, {
      title, description, canonicalPath, bodySnapshotHtml,
      image: player.photo || null,
      jsonLd: {
        "@context": "https://schema.org", "@type": "Person",
        name: player.name,
        url: `${CANONICAL_SITE_URL}${sitePath(canonicalPath)}`,
        ...(player.photo ? { image: player.photo } : {}),
        ...(teamName ? { affiliation: { "@type": "SportsTeam", name: teamName } } : {}),
      },
    });
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
    return res.end(html);
  } catch (err) {
    console.error("[jogador] falha ao montar a página, servindo o shell padrão:", err.message);
    return serveStatic(req, res);
  }
}

// ================= Página da Partida (pedido do usuário, 15/08/2026) =================
// "Onde assistir e que horas é o jogo é uma das grandes dores da
// internet" -- pra aparecer no Google (ou virar um featured snippet
// de resposta rápida) essa resposta precisa MORAR numa URL própria,
// indexável, com a resposta já pronta no HTML cru -- não só depois de
// interação dentro da SPA (o que o app tinha até aqui: "onde
// assistir" só existia atrás de um clique em "Ver detalhes",
// carregado via JS, invisível pra um crawler que não roda JS ou com
// orçamento curto).
//
// /jogos/:fixtureId[-slug] -- MESMO padrão de
// /times/:slug/jogadores/:id[-slug]: fixtureId é quem resolve de
// verdade (vem de getFixtures, ver contrato em providers/index.js), o
// slug depois do "-" é só cosmético/leitura pro Google e pra quem lê
// a URL -- não precisa bater, nunca redireciona por causa dele (mesmo
// espírito de handlePlayerRoute acima).
//
// "Onde assistir" reusa a MESMA lógica E a MESMA chave de cache de
// GET /api/broadcast (2 fontes -- EPG e TheSportsDB, nenhuma exige
// credencial de fornecedor esportivo, ver aviso grande lá) -- um
// crawler batendo aqui não custa nada a mais além do que o app
// cliente já paga normalmente pro mesmo jogo.
async function handleMatchRoute(req, res, fixtureId) {
  if (!liveModeEnabled()) return serveStatic(req, res);

  try {
    const comp = competitions.getCompetition("brasileirao");
    const leagueId = competitions.providerLeagueId(comp, dataProvider.ACTIVE_PROVIDER_NAME);
    const season = LIVE_SEASON;
    const [teams, fixtures] = await Promise.all([
      withCache(`teams:${comp.id}:${season}`, TTL.teams, () => dataProvider.getTeams({ leagueId, season })),
      withCache(`fixtures:${comp.id}:${season}`, TTL.fixtures, () => dataProvider.getFixtures({ leagueId, season })),
    ]);
    const fixture = fixtures.find((f) => String(f.id) === String(fixtureId));

    if (!fixture) {
      const html = await renderShellWithSeo(req, {
        title: "Partida não encontrada · BR Data",
        description: "Não encontramos esse jogo. Veja a tabela de jogos e o calendário completo do Brasileirão no BR Data.",
        canonicalPath: `/jogos/${fixtureId}`,
        bodySnapshotHtml: "",
      });
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(html);
    }

    const teamById = new Map(teams.map((t) => [t.id, t]));
    const home = teamById.get(fixture.home);
    const away = teamById.get(fixture.away);
    const homeName = home?.name || "Time da casa";
    const awayName = away?.name || "Time visitante";
    const FINISHED_STATUS = ["FT", "AET", "PEN"]; // mesma lista usada no cliente e em /times/:slug, ver tryLoadLiveData em liveData.js
    const finished = FINISHED_STATUS.includes(fixture.status);

    const slug = matchSlug(homeName, awayName, fixture.date);
    const canonicalPath = `/jogos/${fixture.id}${slug ? `-${slug}` : ""}`;

    // Onde assistir -- mesma lógica e mesma chave de cache de GET
    // /api/broadcast (ver aviso grande lá): erro ou "não achou" em
    // qualquer uma das 2 fontes nunca quebra a página, só segue sem
    // essa informação (o resto da página continua valendo — data,
    // horário, local, escalação).
    let broadcastStation = null;
    if (fixture.date) {
      try {
        const data = await withCache(
          `broadcast:${fixture.date.slice(0, 10)}:${homeName}:${awayName}:${fixture.id || ""}`,
          TTL.broadcast,
          async () => {
            try {
              const fromEpg = await fetchBroadcastFromEPG(fixture.date, homeName, awayName);
              if (fromEpg) return { station: fromEpg, source: "epg" };
            } catch (err) {
              console.error("[jogos/:fixtureId] falha ao consultar o EPG:", err.message);
            }
            try {
              const fromSportsDb = await fetchBroadcastStation(fixture.date, homeName, awayName);
              return { station: fromSportsDb, source: fromSportsDb ? "thesportsdb" : null };
            } catch (err) {
              console.error("[jogos/:fixtureId] falha ao consultar TheSportsDB:", err.message);
              return { station: null, source: null };
            }
          }
        );
        broadcastStation = data.station;
      } catch { /* segue sem transmissão */ }
    }

    const d = fixture.date ? new Date(fixture.date) : null;
    const validDate = d && !isNaN(d);
    const dateLabel = validDate
      ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric" }).format(d)
      : null;
    const timeLabel = validDate
      ? new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(d)
      : null;
    const venueName = fixture.venue?.name || home?.venue?.name || null;

    const title = finished
      ? `${homeName} ${fixture.gh} x ${fixture.ga} ${awayName}: resultado, onde assistir e estatísticas · BR Data`
      : `${homeName} x ${awayName}: onde assistir, horário e escalação${dateLabel ? ` — ${dateLabel}` : ""} · BR Data`;

    // "Resposta rápida" -- literal, no formato da própria pergunta que
    // alguém digita no Google ("onde assistir X x Y", "que horas é o
    // jogo hoje") -- vira o 1º texto substancial da página, é isso
    // que dá chance real de featured snippet (Google extrai do
    // CONTEÚDO, não de schema -- ver explicação dada ao usuário).
    const quickAnswer = finished
      ? `${homeName} ${fixture.gh} x ${fixture.ga} ${awayName} — jogo encerrado${dateLabel ? ` em ${dateLabel}` : ""}${venueName ? `, no ${venueName}` : ""}.`
      : `${homeName} x ${awayName} joga${dateLabel ? ` ${dateLabel}` : ""}${timeLabel ? ` às ${timeLabel} (horário de Brasília)` : ""}${venueName ? `, no ${venueName}` : ""}.${broadcastStation ? ` Transmissão: ${broadcastStation}.` : ""}`;

    const description = finished
      ? `${homeName} ${fixture.gh} x ${fixture.ga} ${awayName}, resultado do jogo${dateLabel ? ` de ${dateLabel}` : ""} pelo Brasileirão. Veja gols, escalações e estatísticas completas no BR Data.`
      : `${quickAnswer}${broadcastStation ? "" : " Veja escalação, odds e estatísticas no BR Data."}`;

    // Tempo verbal muda com o status -- "começa às" pra um jogo que já
    // aconteceu há semanas lê estranho (mesmo não sendo errado), e
    // "onde assistir" faz mais sentido no passado pra jogo encerrado.
    const watchAnswer = finished
      ? (broadcastStation ? `A transmissão de ${homeName} x ${awayName} foi pela ${broadcastStation}.` : `Não temos registro de onde esse jogo foi transmitido.`)
      : (broadcastStation ? `A transmissão de ${homeName} x ${awayName} é pela ${broadcastStation}.` : `Ainda não temos confirmação de onde assistir ${homeName} x ${awayName} — confira mais perto da data.`);
    const timeAnswer = (dateLabel && timeLabel)
      ? `${homeName} x ${awayName} ${finished ? "aconteceu" : "começa"} às ${timeLabel} (horário de Brasília), no dia ${dateLabel}${venueName ? `, no ${venueName}` : ""}.`
      : `Horário de ${homeName} x ${awayName} ainda não confirmado pelo Brasileirão.`;

    // AJUSTE (pedido do usuário: "revisa o funil pra garantir que
    // todas as páginas estão mapeadas") -- H1 tinha só texto puro, sem
    // link nenhum pra nenhum dos 2 times (o JSON-LD já tinha homeTeam.
    // url/awayTeam.url, mas isso não é clicável/rastreável por um
    // crawler igual um <a> de verdade é).
    const teamLinksHTML = `<p>${escapeHtml(homeName)} <a href="${SITE_BASE}/times/${escapeHtml(slugify(homeName))}">ver página do time</a> · ${escapeHtml(awayName)} <a href="${SITE_BASE}/times/${escapeHtml(slugify(awayName))}">ver página do time</a></p>`;
    const bodySnapshotHtml = `<div id="seoSnapshot" style="max-width:680px;margin:32px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#0A1424;">
  <h1>${escapeHtml(homeName)} x ${escapeHtml(awayName)}</h1>
  <p><strong>${escapeHtml(quickAnswer)}</strong></p>
  ${teamLinksHTML}
  <h2>Onde assistir ${escapeHtml(homeName)} x ${escapeHtml(awayName)}?</h2>
  <p>${escapeHtml(watchAnswer)}</p>
  <h2>Que horas é o jogo ${escapeHtml(homeName)} x ${escapeHtml(awayName)}?</h2>
  <p>${escapeHtml(timeAnswer)}</p>
  ${venueName ? `<h2>Onde é o jogo?</h2>\n  <p>${escapeHtml(venueName)}</p>` : ""}
</div>`;

    // SportsEvent + BroadcastEvent (só quando a emissora foi
    // confirmada -- nunca inventa dado) é o jeito documentado pelo
    // schema.org de declarar "onde passa"; FAQPage reforça o mesmo
    // conteúdo em formato pergunta/resposta -- vale lembrar que desde
    // ago/2023 o Google restringiu o ACORDEON visual de FAQ a sites
    // "bem conhecidos", então não é garantia de aparecer bonito na
    // busca, mas não atrapalha e ainda ajuda a relevância/snippet.
    const eventJsonLd = {
      "@type": "SportsEvent",
      name: `${homeName} x ${awayName}`,
      url: `${CANONICAL_SITE_URL}${sitePath(canonicalPath)}`,
      eventStatus: finished ? "https://schema.org/EventCompleted" : "https://schema.org/EventScheduled",
      ...(fixture.date ? { startDate: fixture.date } : {}),
      ...(venueName ? { location: { "@type": "Place", name: venueName } } : {}),
      homeTeam: { "@type": "SportsTeam", name: homeName, sport: "Soccer", ...(home?.logo ? { logo: home.logo } : {}), url: `${CANONICAL_SITE_URL}${SITE_BASE}/times/${slugify(homeName)}` },
      awayTeam: { "@type": "SportsTeam", name: awayName, sport: "Soccer", ...(away?.logo ? { logo: away.logo } : {}), url: `${CANONICAL_SITE_URL}${SITE_BASE}/times/${slugify(awayName)}` },
      ...(broadcastStation ? {
        publication: {
          "@type": "BroadcastEvent",
          name: `${homeName} x ${awayName} ao vivo`,
          isLiveBroadcast: true,
          ...(fixture.date ? { startDate: fixture.date } : {}),
          publishedOn: { "@type": "BroadcastService", name: broadcastStation, broadcastDisplayName: broadcastStation },
        },
      } : {}),
    };
    const faqJsonLd = {
      "@type": "FAQPage",
      mainEntity: [
        { "@type": "Question", name: `Onde assistir ${homeName} x ${awayName}?`, acceptedAnswer: { "@type": "Answer", text: watchAnswer } },
        { "@type": "Question", name: `Que horas é o jogo ${homeName} x ${awayName}?`, acceptedAnswer: { "@type": "Answer", text: timeAnswer } },
      ],
    };

    const html = await renderShellWithSeo(req, {
      title, description, canonicalPath, bodySnapshotHtml,
      image: home?.logo || null,
      jsonLd: { "@context": "https://schema.org", "@graph": [eventJsonLd, faqJsonLd] },
    });
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
    return res.end(html);
  } catch (err) {
    console.error("[jogos/:fixtureId] falha ao montar a página, servindo o shell padrão:", err.message);
    return serveStatic(req, res);
  }
}

function serveStatic(req, res) {
  let filePath = path.join(PUBLIC_DIR, decodeURIComponent(req.url.split("?")[0]));
  if (req.url === "/" || req.url === "") filePath = path.join(PUBLIC_DIR, "index.html");
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end("Forbidden"); }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      // Carreira 2.0 (AUD-01): arquivo do bundle que não existe (ex.: um JS
      // com hash de um deploy anterior) é 404 de verdade — nunca o HTML do
      // portal, que o navegador tentaria rodar como módulo (tela em branco).
      // Rotas da v2 SEM extensão já foram atendidas antes (index da SPA).
      const reqPath = decodeURIComponent(req.url.split("?")[0]);
      if ((reqPath.startsWith("/carreira/") || reqPath.startsWith("/primeiro-contrato/")) && path.extname(reqPath)) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-cache" });
        return res.end("Not found");
      }
      // fallback SPA: qualquer rota desconhecida cai no index.html
      fs.readFile(path.join(PUBLIC_DIR, "index.html"), (e2, data2) => {
        if (e2) { res.writeHead(404); return res.end("Not found"); }
        res.writeHead(200, { "Content-Type": MIME[".html"], "Cache-Control": "no-cache" });
        res.end(withRobotsMetaIfHomolog(req, data2.toString("utf8")));
      });
      return;
    }
    const ext = path.extname(filePath);
    const headers = { "Content-Type": MIME[ext] || "application/octet-stream" };
    // O service worker precisa ser sempre revalidado — se o navegador
    // (ou um proxy/CDN no meio do caminho) guardar sw.js em cache por
    // um tempo, o app fica preso numa versão antiga do worker e nunca
    // detecta atualização nenhuma. AJUSTE (29/08/2026, "problema de
    // cache a cada deploy"): também substitui "__DEPLOY_VERSION__" pelo
    // valor calculado no boot deste processo (ver DEPLOY_VERSION acima)
    // — gera um CACHE_NAME novo sozinho a cada deploy (Railway reinicia
    // o processo), sem precisar mais editar sw.js manualmente a cada
    // vez (ver comentário no topo de public/sw.js).
    if (filePath.endsWith("sw.js")) {
      headers["Cache-Control"] = "no-cache";
      res.writeHead(200, headers);
      let v2Assets = [];
      try {
        const v2Index = fs.readFileSync(path.join(PUBLIC_DIR, "carreira", "index.html"), "utf8");
        v2Assets = [...new Set(v2Index.match(/\/carreira\/assets\/[^"']+\.(?:js|css)/g) || [])];
      } catch { /* sem build da v2: segue sem pré-carregar */ }
      return res.end(data.toString("utf8")
        .replaceAll("__DEPLOY_VERSION__", DEPLOY_VERSION)
        .replace("/*__V2_ASSETS__*/[]", JSON.stringify(v2Assets)));
    }
    // Todo .html (raiz, privacidade, admin, carreira) também não deve
    // ficar em cache — é o documento que decide QUAIS versões de JS/CSS
    // carregar; mesmo motivo do sw.js acima, só que pro navegador (o
    // service worker já busca isso com cache:"no-store" quando ativo,
    // isso aqui cobre quem ainda não tem o service worker registrado
    // ou não suporta).
    // BUG CORRIGIDO ("o header não está atualizado" mesmo depois de
    // vários deploys): .js/.css não tinham NENHUM Cache-Control, e o
    // service worker (única coisa forçando rede sempre) só é registrado
    // em index.html — quem visita direto uma página sem esse registro
    // (ex.: carreira.html, ver registro adicionado lá) nunca teria o
    // JS/CSS revalidado, o navegador (ou um proxy no meio) podia
    // guardar a versão antiga por tempo indefinido. Mesmo tratamento do
    // .html: sempre revalida com o servidor, nunca serve do cache local
    // sem perguntar.
    if (ext === ".html" || ext === ".js" || ext === ".css") headers["Cache-Control"] = "no-cache";
    res.writeHead(200, headers);
    // Todo .html (raiz, privacidade, admin) leva a checagem de
    // homologação — ver withRobotsMetaIfHomolog acima.
    if (ext === ".html") return res.end(withRobotsMetaIfHomolog(req, data.toString("utf8")));
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  let { pathname } = url;
  const { searchParams } = url;
  // Fase 11 (corte): o site do Brasileirão mora em /brasileirao/*. Tira o
  // prefixo e segue para as rotas de sempre (escritas sem ele); isSite
  // separa as rotas do site das da Carreira, que agora é a raiz.
  let isSite = false;
  if (pathname === SITE_BASE || pathname.startsWith(SITE_BASE + "/")) {
    isSite = true;
    pathname = pathname.slice(SITE_BASE.length) || "/";
    req.url = pathname + url.search;
  }

  try {
    if (!isSite) {
      const qs = url.search;
      // Endereços antigos do site (antes da raiz virar a Carreira): 301
      // para o mesmo caminho em /brasileirao, com a query.
      if (/^\/(times|jogadores)\//.test(pathname) || /^\/jogos\/\d/.test(pathname)
        || pathname === "/seja-premium" || pathname === "/apoie") {
        res.writeHead(301, { Location: sitePath(pathname) + qs });
        return res.end();
      }
      // Carreira anterior e endereços antigos da v2: tudo vai para a raiz,
      // com a query (convite, retorno do pagamento, source=pwa).
      // BRDATA_LEGACY_UI=1 (só o servidor isolado dos testes E2E, ver
      // tests/e2e/run_parallel.js): a versão anterior continua abrindo em
      // /carreira.html e /carreira-old, porque a suíte de regressão do motor
      // roda pela tela dela até a fase 12 (extração do motor). Em produção
      // a variável não existe e as duas redirecionam. O cabeçalho
      // x-brdata-producao deixa um teste ver o roteamento de produção.
      if (LEGACY_UI_FOR_TESTS && !req.headers["x-brdata-producao"] && (pathname === "/carreira.html" || pathname === "/carreira-old")) {
        return fs.readFile(path.join(PUBLIC_DIR, "carreira.html"), (err, data) => {
          if (err) { res.writeHead(404); return res.end("Not found"); }
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
          res.end(data.toString("utf8").replace("</head>", `<meta name="robots" content="noindex, nofollow">\n</head>`));
        });
      }
      if (pathname === "/carreira.html" || pathname === "/carreira-old" || pathname === "/carreira-v2" || pathname.startsWith("/carreira-v2/")) {
        const rest = pathname.startsWith("/carreira-v2/") ? pathname.slice("/carreira-v2".length) : "/";
        res.writeHead(301, { Location: rest + qs });
        return res.end();
      }
      if (pathname === "/carreira" || (pathname.startsWith("/carreira/") && !path.extname(pathname))) {
        res.writeHead(301, { Location: (pathname.slice("/carreira".length) || "/") + qs });
        return res.end();
      }
      // PC-001 — Touchline · Primeiro Contrato (app independente; fonte em
      // primeiro-contrato/, build em public/primeiro-contrato/). A navegação
      // é interna ao app, então só a raiz dele serve o index; arquivo do
      // bundle que não existe é 404 de verdade (mesmo motivo da v2, AUD-01).
      if (pathname === "/primeiro-contrato" || (pathname.startsWith("/primeiro-contrato/") && !path.extname(pathname))) {
        return fs.readFile(path.join(PUBLIC_DIR, "primeiro-contrato", "index.html"), (err, data) => {
          if (err) { res.writeHead(404); return res.end("Not found"); }
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
          res.end(data);
        });
      }
      // Carreira 2.0 (React; fonte em carreira-v2/, build em
      // public/carreira/): qualquer caminho SEM extensão fora de /api,
      // /admin e do site serve o index da SPA (deep link
      // e recarregar funcionam). Arquivos (assets, ícones, sw.js) seguem
      // para o estático normal.
      if (!path.extname(pathname) && !pathname.startsWith("/api/") && pathname !== "/admin") {
        return fs.readFile(path.join(PUBLIC_DIR, "carreira", "index.html"), (err, data) => {
          if (err) { res.writeHead(404); return res.end("Not found"); }
          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
          res.end(data.toString("utf8").replace("</head>", `<meta name="robots" content="noindex, nofollow">\n</head>`));
        });
      }
    }

    if (pathname === "/api/health") {
      return sendJSON(res, 200, {
        ok: true,
        hasKey: liveModeEnabled(),
        mode: APP_MODE,
        provider: dataProvider.ACTIVE_PROVIDER_NAME,
        // Sinal de qual commit está rodando de verdade nesse host — o
        // Railway preenche RAILWAY_GIT_COMMIT_SHA sozinho em todo build
        // (nenhuma configuração extra necessária). Serve pra confirmar
        // rapidinho, sem precisar entrar no painel do Railway, se um
        // deploy específico já "pegou" (ex.: depois de pedir uma
        // correção, comparar esse valor com o hash do commit no
        // GitHub) — sem isso não dava pra saber, só de olhar o
        // comportamento do site, se o host tinha mesmo redeployado.
        commit: (process.env.RAILWAY_GIT_COMMIT_SHA || process.env.GIT_COMMIT_SHA || "").slice(0, 12) || null,
        deployVersion: DEPLOY_VERSION, // muda a cada boot -- ver comentário ao lado da constante
        // Sinal explícito pra debug: pediram modo ao vivo (APP_MODE=live)
        // mas o fornecedor ativo não tem credencial configurada no host
        // — em vez de cair quieto pro modo exemplo, isso aparece aqui e
        // nos endpoints que dependem dele (erro 501 em vez de resposta
        // vazia).
        warning: (APP_MODE === "live" && !dataProvider.hasCredential())
          ? `APP_MODE=live mas o fornecedor ativo (${dataProvider.ACTIVE_PROVIDER_NAME}) não tem credencial configurada neste host.`
          : null,
        leagueId: LEAGUE_ID,
        season: LIVE_SEASON,
        quota: dataProvider.getQuota(),
        // null = anúncio Freemium desligado (nenhum dos 2 configurados
        // nesse host ainda) — ver comentário de ADSENSE_CLIENT_ID acima.
        adsense: (ADSENSE_CLIENT_ID && ADSENSE_AD_SLOT_FREEMIUM_MODAL)
          ? { clientId: ADSENSE_CLIENT_ID, slotIdFreemiumModal: ADSENSE_AD_SLOT_FREEMIUM_MODAL }
          : null,
      });
    }

    // Arquivo exigido pelo AdSense pra confirmar que esse domínio tem
    // autorização de exibir anúncio da sua conta (padrão IAB
    // "authorized digital sellers") — sem ele, o Google pode não
    // preencher anúncio nenhum aqui, mesmo com o resto configurado
    // certo. Gerado sozinho a partir de ADSENSE_CLIENT_ID (nada pra
    // editar manualmente); sem essa variável configurada, devolve 404
    // (não existe fingir um ads.txt de mentira). O "f08c47fec0942fa0"
    // no fim é a "certification authority ID" fixa e pública do Google
    // pra revenda direta — não é segredo, é sempre o mesmo valor pra
    // qualquer site que vende direto com o Google (não via revenda por
    // terceiro), documentado pelo próprio AdSense.
    if (pathname === "/ads.txt") {
      if (!ADSENSE_CLIENT_ID) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("ads.txt não configurado nesse host (ver ADSENSE_CLIENT_ID).\n"); }
      const pubId = ADSENSE_CLIENT_ID.replace(/^ca-/, ""); // client id do script usa "ca-pub-...", ads.txt espera só "pub-..."
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" });
      return res.end(`google.com, ${pubId}, DIRECT, f08c47fec0942fa0\n`);
    }

    // ================= SEO: robots.txt + sitemap.xml =================
    // AJUSTE (15/08/2026, "Plano de Indexação" — Fase A/B): rota
    // dinâmica (não arquivo estático) — em produção usa
    // CANONICAL_SITE_URL (domínio definitivo, decidido pelo usuário:
    // brdata.online); em homologação (isHomologHost — qualquer host
    // que comece com "hml") bloqueia rastreio por completo, sem
    // exceção (pedido do usuário — ver comentário grande na constante
    // CANONICAL_SITE_URL/withRobotsMetaIfHomolog).
    if (pathname === "/robots.txt") {
      res.writeHead(200, { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" });
      // Homologação: bloqueio TOTAL, sem exceção -- não é conteúdo pra
      // rastrear de jeito nenhum (ver withRobotsMetaIfHomolog acima
      // pro porquê). Sem linha de Sitemap: não faz sentido anunciar um
      // sitemap num host que está pedindo pra não ser rastreado.
      if (isHomologHost(req)) return res.end(`User-agent: *\nDisallow: /\n`);
      return res.end(
        `User-agent: *\n` +
        `Allow: /\n` +
        // /admin e /api/ não são conteúdo pra indexar — só desperdiça
        // orçamento de rastreio do robô sem ganho nenhum de SEO.
        `Disallow: /admin\n` +
        `Disallow: /api/\n\n` +
        `Sitemap: ${CANONICAL_SITE_URL}/sitemap.xml\n`
      );
    }

    // Sitemap — v4 (v2 foi a Fase C do "Plano de Indexação", listando
    // 1 <url> por time; v3 adicionou 1 <url> por JOGADOR também; v4
    // trocou a URL de jogador de achatada pra ANINHADA em time, ver
    // comentário mais abaixo no bloco de rosters): além das URLs
    // estáticas de sempre, lista time e jogador de verdade, buscados
    // ao vivo (mesma chave de cache de /api/teams, /api/teams/:id/
    // players e da própria página /times/:slug — não custa nada extra
    // na cota da Sportmonks além do que o cache já paga). Sem
    // credencial configurada nesse host, cai pra v1 (só as URLs
    // estáticas) — não tem time nem jogador nenhum pra listar sem
    // dado ao vivo.
    if (pathname === "/sitemap.xml") {
      // CANONICAL_SITE_URL (não publicBaseUrl(req)) de propósito: o
      // sitemap é o que se submete pro Google Search Console de
      // PRODUÇÃO -- sempre lista URLs de produção, não importa de qual
      // host essa requisição específica veio (evita listar URL de
      // homologação por engano se alguém bater aqui nesse host, ou de
      // um domínio auxiliar do Railway).
      // Só o site do Brasileirão (/brasileirao/*): a Carreira, na raiz,
      // fica atrás de login e com noindex.
      const base = CANONICAL_SITE_URL + SITE_BASE;
      const today = new Date().toISOString().slice(0, 10);
      const urls = [
        { loc: base, changefreq: "daily", priority: "1.0" },
        { loc: `${base}/tabela`, changefreq: "daily", priority: "0.9" },
        { loc: `${base}/estatisticas`, changefreq: "daily", priority: "0.7" },
        { loc: `${base}/noticias`, changefreq: "hourly", priority: "0.6" },
        { loc: `${base}/seja-premium`, changefreq: "weekly", priority: "0.5" },
        { loc: `${CANONICAL_SITE_URL}/privacidade.html`, changefreq: "yearly", priority: "0.3" },
      ];
      if (liveModeEnabled()) {
        try {
          const comp = competitions.getCompetition("brasileirao");
          const leagueId = competitions.providerLeagueId(comp, dataProvider.ACTIVE_PROVIDER_NAME);
          const teams = await withCache(`teams:${comp.id}:${LIVE_SEASON}`, TTL.teams, () =>
            dataProvider.getTeams({ leagueId, season: LIVE_SEASON })
          );
          teams.forEach((t) => urls.push({ loc: `${base}/times/${slugify(t.name)}`, changefreq: "daily", priority: "0.7" }));

          // Jogadores (v3, pedido do usuário: sitemap não listava
          // /jogadores/:id, só time -- o Google ainda achava essas
          // páginas pelo link interno do time, só demorava mais; v4,
          // pedido do usuário: URL de jogador passou a ser ANINHADA em
          // time -- /times/:teamSlug/jogadores/:id, ver handlePlayerRoute
          // -- então o sitemap lista a forma nova aqui também).
          // Reaproveita a MESMA chave de cache do elenco usado por
          // GET /api/teams/:id/players (ver rota mais abaixo): custo
          // extra real só na 1ª visita ao sitemap depois do cache
          // expirar (1 chamada por time pra listar o elenco); fica de
          // graça enquanto TTL.teams não vencer de novo, igual o
          // resto do sitemap já faz só com a lista de times. Time cujo
          // elenco falha ao buscar não derruba o sitemap inteiro -- só
          // fica de fora da lista dessa vez (Promise.all com catch por
          // time, não um catch só pro Promise.all inteiro).
          //
          // Time de cada jogador vem da PRÓPRIA busca (rosters[i] é o
          // elenco QUE A GENTE PEDIU pro time teams[i]), não do campo
          // player.teamId devolvido pelo fornecedor -- mais confiável
          // (não depende desse campo vir preenchido certo) e já bate
          // exatamente com o slug usado no <url> do time alguns passos
          // acima.
          const rosters = await Promise.all(teams.map((t) =>
            withCache(`teamplayers:${comp.id}:${t.id}:${LIVE_SEASON}`, TTL.teams, () =>
              dataProvider.getTeamPlayers({ teamId: t.id, season: LIVE_SEASON, leagueId })
            ).catch((err) => {
              console.error(`[sitemap] falha ao listar elenco do time ${t.id}:`, err.message);
              return [];
            })
          ));
          teams.forEach((t, i) => {
            const teamSlugStr = slugify(t.name);
            (rosters[i] || []).forEach((p) => {
              urls.push({ loc: `${base}/times/${teamSlugStr}/jogadores/${p.id}-${slugify(p.name)}`, changefreq: "weekly", priority: "0.5" });
            });
          });

          // Partidas (pedido do usuário, 15/08/2026: "onde assistir e
          // que horas é o jogo" como página própria -- ver
          // handleMatchRoute) -- TODAS as rodadas da temporada, não só
          // as próximas: jogo já encerrado continua tendo valor de
          // busca (resultado, estatísticas), só com prioridade/
          // changefreq menor que um jogo ainda por vir (onde a
          // resposta "onde assistir"/"que horas" muda mais e importa
          // mais pra quem busca). Reaproveita a MESMA chave de cache
          // de GET /api/fixtures -- zero custo extra de fornecedor
          // além do que o resto do sitemap/app já paga.
          const teamById = new Map(teams.map((t) => [t.id, t]));
          const fixtures = await withCache(`fixtures:${comp.id}:${LIVE_SEASON}`, TTL.fixtures, () =>
            dataProvider.getFixtures({ leagueId, season: LIVE_SEASON })
          );
          const FINISHED_STATUS_SITEMAP = ["FT", "AET", "PEN"];
          fixtures.forEach((f) => {
            const homeT = teamById.get(f.home), awayT = teamById.get(f.away);
            if (!homeT || !awayT) return; // time não resolvido (raro) -- sem nome pra montar slug, pula essa partida
            const finished = FINISHED_STATUS_SITEMAP.includes(f.status);
            const slug = matchSlug(homeT.name, awayT.name, f.date);
            urls.push({
              loc: `${base}/jogos/${f.id}${slug ? `-${slug}` : ""}`,
              changefreq: finished ? "monthly" : "daily",
              priority: finished ? "0.6" : "0.8",
            });
          });
        } catch (err) {
          // Sitemap nunca deveria quebrar por causa de uma falha
          // pontual do fornecedor -- pior caso, sai só com as URLs
          // estáticas de sempre (v1), não com erro 500.
          console.error("[sitemap] falha ao listar times:", err.message);
        }
      }
      const body = urls.map((u) =>
        `  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
      ).join("\n");
      res.writeHead(200, { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" });
      return res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
    }

    // ================= Raiz ("/") com resumo pré-renderizado =================
    // AJUSTE (achado numa simulação de crawl do Googlebot, pedido pelo
    // usuário): a raiz — a página de MAIOR tráfego do site — nunca
    // tinha conteúdo nenhum no HTML cru, só o <head> (title/description/
    // OG já configurados na Fase A). O corpo inteiro dependia de JS
    // rodando pra aparecer QUALQUER texto — pior caso possível pra um
    // crawler que não executa JS (ou que executa mas com orçamento
    // limitado, o caso comum do Googlebot pra sites menores). Mesma
    // mecânica de /times/:slug: tabela completa do Brasileirão em HTML
    // puro, some assim que o JS termina de carregar (removeSeoSnapshot
    // em app.js, mesmo marcador SEO:BODY_SNAPSHOT). title/description/
    // OG continuam os mesmos defaults já configurados (não muda nada
    // visível no <head> — só o CORPO ganha conteúdo de verdade).
    if (pathname === "/") {
      if (!liveModeEnabled()) return serveStatic(req, res);
      try {
        const comp = competitions.getCompetition("brasileirao");
        const leagueId = competitions.providerLeagueId(comp, dataProvider.ACTIVE_PROVIDER_NAME);
        const season = LIVE_SEASON;
        const [teams, standings, fixtures] = await Promise.all([
          withCache(`teams:${comp.id}:${season}`, TTL.teams, () => dataProvider.getTeams({ leagueId, season })),
          withCache(`standings:${comp.id}:${season}`, TTL.standings, () => dataProvider.getStandings({ leagueId, season })),
          withCache(`fixtures:${comp.id}:${season}`, TTL.fixtures, () => dataProvider.getFixtures({ leagueId, season })),
        ]);
        const teamById = new Map(teams.map((t) => [t.id, t]));
        const sorted = [...standings].sort((a, b) => a.rank - b.rank);
        const FINISHED_STATUS = ["FT", "AET", "PEN"];
        const upcoming = fixtures
          .filter((f) => !FINISHED_STATUS.includes(f.status))
          .sort((a, b) => new Date(a.date) - new Date(b.date))
          .slice(0, 5);

        // AJUSTE (pedido do usuário: "revisa o funil pra garantir que
        // todas as páginas estão mapeadas") -- nome do time aqui era
        // texto puro, sem link nenhum pra /times/:slug. A raiz é a
        // página de MAIOR tráfego do site (tem até comentário próprio
        // sobre isso mais abaixo, na Fase A) -- os 20 times ficavam
        // descobríveis só pelo sitemap, nunca por link interno de
        // verdade a partir da página mais visitada. Sitemap diz "isso
        // existe"; link interno também carrega relevância de rastreio
        // (mesmo raciocínio já aplicado em "Próximos jogos" logo
        // abaixo, pros times só faltava).
        const standingsRowsHTML = sorted.map((r) => {
          const t = teamById.get(r.id);
          const nameHTML = t ? `<a href="${SITE_BASE}/times/${escapeHtml(slugify(t.name))}">${escapeHtml(t.name)}</a>` : "?";
          return `<tr><td>${r.rank}º</td><td>${nameHTML}</td><td>${r.pts}</td><td>${r.j}</td></tr>`;
        }).join("\n    ");
        const upcomingHTML = upcoming.map((f) => {
          const home = teamById.get(f.home)?.name || "?";
          const away = teamById.get(f.away)?.name || "?";
          // Link pra página própria da partida (ver handleMatchRoute) --
          // a raiz é a página de MAIOR tráfego do site, então é o
          // link interno de maior peso pra ajudar o Google a descobrir
          // essas URLs novas (sitemap sozinho não carrega relevância).
          const slug = matchSlug(home, away, f.date);
          const href = `${SITE_BASE}/jogos/${f.id}${slug ? `-${slug}` : ""}`;
          return `<li><a href="${escapeHtml(href)}">${escapeHtml(home)} x ${escapeHtml(away)} — onde assistir e horário</a></li>`;
        }).join("\n    ");

        const bodySnapshotHtml = `<div id="seoSnapshot" style="max-width:680px;margin:32px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#0A1424;">
  <h1>Tabela do Brasileirão</h1>
  <p>Classificação atualizada, próximos jogos e estatísticas de cada time do Campeonato Brasileiro.</p>
  <table>
    <thead><tr><th>Pos</th><th>Time</th><th>Pontos</th><th>Jogos</th></tr></thead>
    <tbody>
    ${standingsRowsHTML}
    </tbody>
  </table>
  <p><a href="${SITE_BASE}/tabela">Ver tabela completa (V/E/D, saldo de gols e zonas de classificação)</a></p>
  ${upcoming.length ? `<h2>Próximos jogos</h2>\n  <ul>\n    ${upcomingHTML}\n  </ul>` : ""}
  <p><a href="${SITE_BASE}/estatisticas">Artilheiros e estatísticas</a> · <a href="${SITE_BASE}/noticias">Notícias</a> · <a href="${SITE_BASE}/seja-premium">Seja Premium</a></p>
</div>`;

        const html = await renderShellWithSeo(req, {
          title: "BR Data · Tabela, Jogos e Estatísticas do Brasileirão 2026",
          description: "Tabela, jogos, estatísticas e simulador de probabilidades do Campeonato Brasileiro 2026 — dados atualizados de cada time, artilheiros e próximos jogos.",
          canonicalPath: "/",
          bodySnapshotHtml,
          jsonLd: {
            "@context": "https://schema.org", "@type": "WebSite",
            name: "BR Data",
            description: "Tabela, jogos, estatísticas e simulador de probabilidades do Campeonato Brasileiro.",
            inLanguage: "pt-BR",
          },
        });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
        return res.end(html);
      } catch (err) {
        console.error("[raiz] falha ao montar o resumo pré-renderizado, servindo o shell padrão:", err.message);
        return serveStatic(req, res);
      }
    }

    // ================= Página da Tabela (pedido do usuário, 15/08/2026: =================
    // "revisa o funil pra garantir que todas as páginas estão
    // mapeadas") -- "tabela do brasileirão" é um dos termos mais
    // buscados do futebol brasileiro; a raiz ("/") já tem uma tabela
    // resumida (Pos/Time/Pts/Jogos) no snapshot dela, mas com
    // título/descrição genéricos do site inteiro -- uma URL e um
    // <title> dedicados aqui ("/tabela") capturam essa intenção de
    // busca específica com muito mais precisão, além de mostrar a
    // classificação COMPLETA (V/E/D/GP/GC/SG, não só Pts/Jogos) e a
    // zona de classificação de cada time (Libertadores/Sul-Americana/
    // Rebaixamento), igual a tela real do app mostra.
    if (pathname === "/tabela") {
      if (!liveModeEnabled()) return serveStatic(req, res);
      try {
        const comp = competitions.getCompetition("brasileirao");
        const leagueId = competitions.providerLeagueId(comp, dataProvider.ACTIVE_PROVIDER_NAME);
        const season = LIVE_SEASON;
        const [teams, standings] = await Promise.all([
          withCache(`teams:${comp.id}:${season}`, TTL.teams, () => dataProvider.getTeams({ leagueId, season })),
          withCache(`standings:${comp.id}:${season}`, TTL.standings, () => dataProvider.getStandings({ leagueId, season })),
        ]);
        const teamById = new Map(teams.map((t) => [t.id, t]));
        const sorted = [...standings].sort((a, b) => a.rank - b.rank);

        // Mesmas 4 zonas e os mesmos números de vagas usados na tela
        // real (ver zoneOfPosition/CONFIG em public/js/engine.js) --
        // duplicado aqui de propósito (mesmo espírito de slugify/
        // matchSlug, ver aviso em server/src/slug.js): servidor não
        // importa nada do front-end e vice-versa nesse projeto.
        const zoneLabel = (pos) => {
          if (pos === 1) return "Campeão";
          if (pos <= 6) return "Libertadores";
          if (pos <= 12) return "Sul-Americana";
          if (pos > sorted.length - 4) return "Rebaixamento";
          return "";
        };

        const rowsHTML = sorted.map((r) => {
          const t = teamById.get(r.id);
          const nameHTML = t ? `<a href="${SITE_BASE}/times/${escapeHtml(slugify(t.name))}">${escapeHtml(t.name)}</a>` : "?";
          const zone = zoneLabel(r.rank);
          return `<tr><td>${r.rank}º</td><td>${nameHTML}</td><td>${r.pts}</td><td>${r.j}</td><td>${r.v}</td><td>${r.e}</td><td>${r.d}</td><td>${r.gp}</td><td>${r.gc}</td><td>${r.sg > 0 ? "+" + r.sg : r.sg}</td><td>${zone}</td></tr>`;
        }).join("\n    ");

        const leader = teamById.get(sorted[0]?.id);
        const description = leader
          ? `Classificação completa e atualizada do Brasileirão 2026: ${leader.name} lidera com ${sorted[0].pts} pontos. Veja pontos, vitórias, saldo de gols e zonas de Libertadores, Sul-Americana e rebaixamento de cada time.`
          : "Classificação completa e atualizada do Brasileirão 2026 — pontos, vitórias, saldo de gols e zonas de Libertadores, Sul-Americana e rebaixamento de cada time.";

        const bodySnapshotHtml = `<div id="seoSnapshot" style="max-width:680px;margin:32px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#0A1424;">
  <h1>Tabela do Brasileirão 2026</h1>
  <p>${escapeHtml(description)}</p>
  <table>
    <thead><tr><th>Pos</th><th>Time</th><th>Pts</th><th>J</th><th>V</th><th>E</th><th>D</th><th>GP</th><th>GC</th><th>SG</th><th>Zona</th></tr></thead>
    <tbody>
    ${rowsHTML}
    </tbody>
  </table>
</div>`;

        const html = await renderShellWithSeo(req, {
          title: "Tabela do Brasileirão 2026 — Classificação Completa e Atualizada · BR Data",
          description,
          canonicalPath: "/tabela",
          bodySnapshotHtml,
          jsonLd: {
            "@context": "https://schema.org", "@type": "WebPage",
            name: "Tabela do Brasileirão 2026",
            description,
            inLanguage: "pt-BR",
            url: `${CANONICAL_SITE_URL}${SITE_BASE}/tabela`,
          },
        });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
        return res.end(html);
      } catch (err) {
        console.error("[tabela] falha ao montar a página, servindo o shell padrão:", err.message);
        return serveStatic(req, res);
      }
    }

    // ================= Página de Estatísticas (pedido do usuário, 15/08/2026: =================
    // "vamos concluir o SEO") -- "artilheiros brasileirão" é outro
    // termo de busca de alto volume, igual "tabela do brasileirão" já
    // era. Reaproveita a MESMA chave de cache de GET /api/players/
    // leaders -- zero custo extra de fornecedor. Cada artilheiro/
    // garçom/cartão linkado pra própria página do jogador -- reforça
    // o funil de descoberta desses milhares de páginas (sitemap já
    // lista todas, mas link interno de uma página de conteúdo
    // carrega mais peso de rastreio que só sitemap, mesmo raciocínio
    // já aplicado nas outras páginas na revisão do funil).
    if (pathname === "/estatisticas") {
      if (!liveModeEnabled()) return serveStatic(req, res);
      try {
        const comp = competitions.getCompetition("brasileirao");
        const leagueId = competitions.providerLeagueId(comp, dataProvider.ACTIVE_PROVIDER_NAME);
        const season = LIVE_SEASON;
        const [teams, players] = await Promise.all([
          withCache(`teams:${comp.id}:${season}`, TTL.teams, () => dataProvider.getTeams({ leagueId, season })),
          withCache(`players:${comp.id}:${season}`, TTL.playersLeaders, () => dataProvider.getPlayersLeaders({ leagueId, season })),
        ]);
        const teamById = new Map(teams.map((t) => [t.id, t]));
        const playerHref = (p) => {
          const t = teamById.get(p.teamId);
          const pSlug = slugify(p.name);
          return t ? `/times/${slugify(t.name)}/jogadores/${p.id}-${pSlug}` : `/jogadores/${p.id}-${pSlug}`;
        };
        const playerRowHTML = (p, valueLabel) => {
          const t = teamById.get(p.teamId);
          return `<li><a href="${escapeHtml(playerHref(p))}">${escapeHtml(p.name)}</a>${t ? ` (${escapeHtml(t.name)})` : ""} — ${escapeHtml(valueLabel)}</li>`;
        };
        const byGoals = [...players].sort((a, b) => (b.goals || 0) - (a.goals || 0)).slice(0, 5);
        const byAssists = [...players].sort((a, b) => (b.assists || 0) - (a.assists || 0)).slice(0, 5);
        const cardsValue = (p) => (p.yellow || 0) + (p.red || 0) * 2; // mesmo critério usado na tela real, ver playerCardsValue em app.js
        const byCards = [...players].sort((a, b) => cardsValue(b) - cardsValue(a)).slice(0, 5);

        const leader = byGoals[0];
        const description = leader
          ? `Artilheiros, garçons e estatísticas do Brasileirão 2026: ${leader.name} lidera a artilharia com ${leader.goals} gols. Veja o ranking completo e o comparador de times no BR Data.`
          : "Artilheiros, assistências, cartões e estatísticas completas de cada time do Brasileirão 2026.";

        const bodySnapshotHtml = `<div id="seoSnapshot" style="max-width:680px;margin:32px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#0A1424;">
  <h1>Artilheiros e Estatísticas do Brasileirão 2026</h1>
  <p>${escapeHtml(description)}</p>
  ${byGoals.length ? `<h2>Artilheiros</h2>\n  <ul>\n    ${byGoals.map((p) => playerRowHTML(p, `${p.goals} gols`)).join("\n    ")}\n  </ul>` : ""}
  ${byAssists.length ? `<h2>Assistências</h2>\n  <ul>\n    ${byAssists.map((p) => playerRowHTML(p, `${p.assists} assistências`)).join("\n    ")}\n  </ul>` : ""}
  ${byCards.length ? `<h2>Cartões</h2>\n  <ul>\n    ${byCards.map((p) => playerRowHTML(p, `${p.yellow || 0} amarelos${p.red ? `, ${p.red} vermelhos` : ""}`)).join("\n    ")}\n  </ul>` : ""}
</div>`;

        const html = await renderShellWithSeo(req, {
          title: "Artilheiros e Estatísticas do Brasileirão 2026 · BR Data",
          description,
          canonicalPath: "/estatisticas",
          bodySnapshotHtml,
          jsonLd: {
            "@context": "https://schema.org", "@type": "WebPage",
            name: "Artilheiros e Estatísticas do Brasileirão 2026",
            description, inLanguage: "pt-BR",
            url: `${CANONICAL_SITE_URL}${SITE_BASE}/estatisticas`,
          },
        });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
        return res.end(html);
      } catch (err) {
        console.error("[estatisticas] falha ao montar a página, servindo o shell padrão:", err.message);
        return serveStatic(req, res);
      }
    }

    // ================= Página de Notícias (pedido do usuário, 15/08/2026: =================
    // "vamos concluir o SEO") -- feed independente da API-Sports (não
    // exige liveModeEnabled, mesma fonte usada em GET /api/news, ver
    // aviso lá). Conteúdo é AGREGADO (título + link pra fonte externa,
    // não texto original nosso) -- valor de SEO real aqui é mais
    // frescor/descoberta que ranking por palavra-chave; por isso os
    // links de cada notícia levam rel="nofollow" (não repassa
    // relevância pra um site de fora que a gente não pode vouch).
    if (pathname === "/noticias") {
      try {
        const data = await withCache("news:brasileirao", TTL.news, async () => {
          try {
            return { items: await fetchNews(20, null) };
          } catch (err) {
            console.error("[noticias] falha ao buscar RSS:", err.message);
            return { items: [] };
          }
        });
        const items = data.items || [];
        const itemsHTML = items.slice(0, 20).map((n) =>
          `<li><a href="${escapeHtml(n.link)}" rel="nofollow noopener" target="_blank">${escapeHtml(n.title)}</a>${n.source ? ` — ${escapeHtml(n.source)}` : ""}</li>`
        ).join("\n    ");
        const description = items.length
          ? `Últimas notícias do Brasileirão 2026 — ${items.length} manchetes atualizadas das principais fontes esportivas, direto no BR Data.`
          : "Últimas notícias e manchetes do Brasileirão 2026.";

        const bodySnapshotHtml = `<div id="seoSnapshot" style="max-width:680px;margin:32px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#0A1424;">
  <h1>Notícias do Brasileirão 2026</h1>
  <p>${escapeHtml(description)}</p>
  ${items.length ? `<ul>\n    ${itemsHTML}\n  </ul>` : `<p>Não foi possível carregar notícias agora — tente novamente mais tarde.</p>`}
</div>`;

        const html = await renderShellWithSeo(req, {
          title: "Notícias do Brasileirão 2026 · BR Data",
          description,
          canonicalPath: "/noticias",
          bodySnapshotHtml,
          jsonLd: {
            "@context": "https://schema.org", "@type": "WebPage",
            name: "Notícias do Brasileirão 2026",
            description, inLanguage: "pt-BR",
            url: `${CANONICAL_SITE_URL}${SITE_BASE}/noticias`,
          },
        });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
        return res.end(html);
      } catch (err) {
        console.error("[noticias] falha ao montar a página, servindo o shell padrão:", err.message);
        return serveStatic(req, res);
      }
    }

    // ================= Página de Planos/Seja Premium (pedido do usuário, 15/08/2026: =================
    // "vamos concluir o SEO" + "apoie ficaria melhor como seja-
    // premium") -- URL trocada de /apoie pra /seja-premium: o próprio
    // site já usa "★ Seja Premium" como texto do botão em vários
    // lugares (sidebar, mobile), bem mais natural/on-brand que "apoie"
    // -- /apoie redireciona 301 pra cá (só por precaução -- a página
    // foi ao ar há poucos minutos, risco baixo de já estar indexada,
    // mas não custa nada tratar direito). Não depende do fornecedor de
    // dados esportivos nem de liveModeEnabled (supportPlans.listPlans()
    // é síncrono, mesma fonte de verdade usada em GET /api/support/
    // plans) -- funciona igual em modo ao vivo ou Exemplo. JSON-LD usa
    // Product/Offer (não só WebPage) pros planos pagos -- é o jeito
    // documentado pelo schema.org de declarar preço, mesmo espírito
    // do SportsEvent/BroadcastEvent já usado em /jogos/:fixtureId.
    if (pathname === "/apoie") {
      // Preserva a query string (url.search) de propósito -- é pra cá
      // que o Mercado Pago traz o usuário de volta depois do
      // pagamento (?status=...&external_reference=..., ver backUrl
      // logo abaixo/em /api/auth/signup) -- um redirect sem a query
      // quebraria captureApoieReturnParams() (app.js), que lê esses
      // parâmetros pra mostrar o resultado do pagamento.
      res.writeHead(301, { Location: `${SITE_BASE}/seja-premium${url.search}` });
      return res.end();
    }
    if (pathname === "/seja-premium") {
      try {
        const plans = supportPlans.listPlans();
        const plansHTML = plans.map((p) => `<div>
    <h2>${escapeHtml(p.title)} — ${p.price > 0 ? escapeHtml(p.price.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })) + "/mês" : "Grátis"}</h2>
    <p>${escapeHtml(p.tagline || "")}</p>
    <ul>${(p.features || []).map((f) => `<li>${escapeHtml(f)}</li>`).join("")}</ul>
  </div>`).join("\n  ");
        const description = "Conheça os planos do BR Data: Freemium grátis, Lite, Pro e Enterprise — tabela, jogos, estatísticas, comparador de times, probabilidades e simulador do Brasileirão.";

        const bodySnapshotHtml = `<div id="seoSnapshot" style="max-width:680px;margin:32px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#0A1424;">
  <h1>Seja Premium — Planos e Preços do BR Data</h1>
  <p>${escapeHtml(description)}</p>
  ${plansHTML}
</div>`;

        const html = await renderShellWithSeo(req, {
          title: "Seja Premium — Planos e Preços · BR Data",
          description,
          canonicalPath: "/seja-premium",
          bodySnapshotHtml,
          jsonLd: {
            "@context": "https://schema.org", "@type": "WebPage",
            name: "Seja Premium — Planos BR Data", description, inLanguage: "pt-BR",
            url: `${CANONICAL_SITE_URL}${SITE_BASE}/seja-premium`,
            mainEntity: plans.filter((p) => p.price > 0).map((p) => ({
              "@type": "Product",
              name: `BR Data ${p.title}`,
              description: p.tagline || "",
              offers: { "@type": "Offer", price: p.price, priceCurrency: "BRL", availability: "https://schema.org/InStock" },
            })),
          },
        });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
        return res.end(html);
      } catch (err) {
        console.error("[seja-premium] falha ao montar a página, servindo o shell padrão:", err.message);
        return serveStatic(req, res);
      }
    }

    // ================= Página do Time (Fase B, "Plano de Indexação") =================
    // /times/:slug — 1ª URL por entidade do plano de SEO (ver Fase A
    // já em produção). Sempre do Brasileirão Série A por enquanto (é a
    // única competição habilitada de verdade hoje, ver
    // server/src/competitions.js) — quando Série B/C saírem de "em
    // breve", essa rota precisa de um jeito de indicar competição
    // (prefixo tipo /serie-b/times/:slug, por exemplo) pra não colidir
    // slug de times com nome parecido entre competições diferentes.
    //
    // Reusa EXATAMENTE as mesmas chaves de cache de /api/teams,
    // /api/standings e /api/fixtures (mesmo dataProvider, mesmo
    // leagueId, mesma season) — um crawler batendo aqui não custa
    // NADA a mais na cota da Sportmonks além do que o tráfego normal
    // do app já paga.
    const timeRouteMatch = pathname.match(/^\/times\/([a-z0-9-]+)\/?$/);
    if (timeRouteMatch) {
      const slug = timeRouteMatch[1];
      // Sem credencial configurada nesse host, não tem dado nenhum pra
      // pré-renderizar (o app cliente, em modo Exemplo, ainda sabe
      // resolver /times/:slug sozinho via JS — só não tem conteúdo
      // pronto pra um crawler que não roda JS, até esse host ganhar
      // uma chave de API de verdade).
      if (!liveModeEnabled()) return serveStatic(req, res);

      // Qualquer falha do fornecedor aqui (Sportmonks fora do ar,
      // token inválido, etc.) cai pro shell normal em vez de 500 --
      // mesmo espírito do "sem credencial" acima: o app cliente ainda
      // sabe se virar sozinho (cai pro modo Exemplo), só não tem
      // conteúdo pronto pra um crawler nesse instante específico.
      try {
        const comp = competitions.getCompetition("brasileirao");
        const leagueId = competitions.providerLeagueId(comp, dataProvider.ACTIVE_PROVIDER_NAME);
        const season = LIVE_SEASON;
        const teams = await withCache(`teams:${comp.id}:${season}`, TTL.teams, () =>
          dataProvider.getTeams({ leagueId, season })
        );
        const team = teams.find((t) => slugify(t.name) === slug);

        if (!team) {
          // Slug desconhecido -- 404 de verdade (não soft-404): status
          // errado aqui confundiria o Google sobre o que é conteúdo real.
          const html = await renderShellWithSeo(req, {
            title: "Time não encontrado · BR Data",
            description: "Não encontramos esse time no Brasileirão. Veja a tabela completa e todos os times na página inicial do BR Data.",
            canonicalPath: "/times/" + slug,
            bodySnapshotHtml: "",
          });
          res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
          return res.end(html);
        }

        const [standings, fixtures] = await Promise.all([
          withCache(`standings:${comp.id}:${season}`, TTL.standings, () => dataProvider.getStandings({ leagueId, season })),
          withCache(`fixtures:${comp.id}:${season}`, TTL.fixtures, () => dataProvider.getFixtures({ leagueId, season })),
        ]);

        const teamById = new Map(teams.map((t) => [t.id, t]));
        const row = standings.find((r) => String(r.id) === String(team.id));
        const teamFixtures = fixtures.filter((f) => f.home === team.id || f.away === team.id);
        const FINISHED_STATUS = ["FT", "AET", "PEN"]; // mesma lista usada no cliente, ver tryLoadLiveData em liveData.js
        const finished = teamFixtures
          .filter((f) => FINISHED_STATUS.includes(f.status))
          .sort((a, b) => new Date(b.date) - new Date(a.date))
          .slice(0, 5);
        const nextMatch = teamFixtures
          .filter((f) => !FINISHED_STATUS.includes(f.status))
          .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
        const oppName = (f) => teamById.get(f.home === team.id ? f.away : f.home)?.name || "adversário a definir";

        const title = `${team.name} — Tabela, Elenco e Próximos Jogos do Brasileirão · BR Data`;
        const description = row
          ? `${team.name} está em ${row.rank}º lugar no Brasileirão, com ${row.pts} pontos em ${row.j} jogos. Veja elenco, últimos resultados e próximos jogos.`
          : `Elenco, tabela e próximos jogos do ${team.name} no Brasileirão.`;

        // Link pra página própria da partida (/jogos/:fixtureId-slug,
        // ver handleMatchRoute) -- além de ajudar quem está lendo, é
        // um LINK INTERNO de verdade (não só sitemap) até essa URL
        // nova, o que ajuda o Google a descobrir/rastrear com mais
        // prioridade (sitemap sozinho é só "aqui existe", link interno
        // também carrega relevância).
        const matchHref = (f) => `/jogos/${f.id}${matchSlug(teamById.get(f.home)?.name, teamById.get(f.away)?.name, f.date) ? `-${matchSlug(teamById.get(f.home)?.name, teamById.get(f.away)?.name, f.date)}` : ""}`;
        const resultLineHTML = (f) => {
          const isHome = f.home === team.id;
          const gf = isHome ? f.gh : f.ga, ga = isHome ? f.ga : f.gh;
          return `<li><a href="${escapeHtml(matchHref(f))}">${escapeHtml(team.name)} ${gf} x ${ga} ${escapeHtml(oppName(f))}</a></li>`;
        };

        const bodySnapshotHtml = `<div id="seoSnapshot" style="max-width:680px;margin:32px auto;padding:0 20px;font:15px/1.6 system-ui,sans-serif;color:#0A1424;">
  <h1>${escapeHtml(team.name)}</h1>
  <p>${escapeHtml(description)}</p>
  ${finished.length ? `<h2>Últimos jogos</h2>\n  <ul>\n    ${finished.map(resultLineHTML).join("\n    ")}\n  </ul>` : ""}
  ${nextMatch ? `<h2>Próximo jogo</h2>\n  <p><a href="${escapeHtml(matchHref(nextMatch))}">${escapeHtml(team.name)} x ${escapeHtml(oppName(nextMatch))} — onde assistir e horário</a></p>` : ""}
</div>`;

        const html = await renderShellWithSeo(req, {
          title, description, canonicalPath: `/times/${slug}`, bodySnapshotHtml,
          image: team.logo || null,
          jsonLd: {
            "@context": "https://schema.org", "@type": "SportsTeam",
            name: team.name, sport: "Soccer",
            url: `${CANONICAL_SITE_URL}${SITE_BASE}/times/${slug}`,
            ...(team.logo ? { logo: team.logo } : {}),
          },
        });
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=600" });
        return res.end(html);
      } catch (err) {
        console.error("[times/:slug] falha ao montar a página, servindo o shell padrão:", err.message);
        return serveStatic(req, res);
      }
    }

    // ================= Página do Jogador (Fase B original + pedido do usuário 15/08/2026) =================
    // /times/:teamSlug/jogadores/:id[-slug] é a URL CANÔNICA hoje
    // (pedido do usuário: "faz sentido /times/flamengo/jogadores/:id");
    // /jogadores/:id[-slug] continua existindo (link antigo já pode
    // ter sido compartilhado/indexado) mas agora só redireciona 301
    // pra cá quando o jogador tem time resolvido -- ver
    // handlePlayerRoute() (definida perto de renderShellWithSeo) pra
    // toda a lógica de fato, compartilhada pelas 2 rotas. Em ambas, o
    // ID sozinho já resolve o jogador (getPlayer()) -- :teamSlug/
    // "-slug" no fim são só pra URL ficar legível/canônica, nunca a
    // chave de busca de verdade.
    const nestedPlayerMatch = pathname.match(/^\/times\/([a-z0-9-]+)\/jogadores\/(\d+)(?:-[a-z0-9-]+)?\/?$/);
    if (nestedPlayerMatch) {
      return handlePlayerRoute(req, res, nestedPlayerMatch[2], nestedPlayerMatch[1]);
    }
    const playerRouteMatch = pathname.match(/^\/jogadores\/(\d+)(?:-[a-z0-9-]+)?\/?$/);
    if (playerRouteMatch) {
      return handlePlayerRoute(req, res, playerRouteMatch[1], null);
    }

    // ================= Página da Partida (pedido do usuário, 15/08/2026) =================
    // /jogos/:fixtureId[-slug] -- ver handleMatchRoute (definida perto
    // de handlePlayerRoute) pra toda a lógica ("onde assistir", horário,
    // JSON-LD). Mesmo padrão: o ID sozinho resolve, "-slug" é só cosmético.
    const matchRouteMatch = pathname.match(/^\/jogos\/(\d+)(?:-[a-z0-9-]+)?\/?$/);
    if (matchRouteMatch) {
      return handleMatchRoute(req, res, matchRouteMatch[1]);
    }

    // URL amigável (sem ".html") pra área administrativa — o resto do
    // acesso é protegido por login + role "admin" (ver
    // /api/adminpanel/* acima), não por essa rota em si; ela só serve
    // o HTML (login form + JS), igual public/admin.html serviria
    // sozinho se alguém acessasse com a extensão.
    if (pathname === "/admin") {
      return fs.readFile(path.join(PUBLIC_DIR, "admin.html"), (err, data) => {
        if (err) { res.writeHead(404); return res.end("Not found"); }
        res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-cache" });
        res.end(withRobotsMetaIfHomolog(req, data.toString("utf8")));
      });
    }

    // (Plano "sem página escondida", etapa G2d: saiu a rota /carreira/motor,
    // que servia a página antiga escondida para a v2. A v2 abre o motor como
    // módulo, /js/motor/v2.js; /carreira/motor cai no redirecionamento de
    // /carreira/… para a raiz.)
    // Beacon de analytics de produto (funil de login + páginas mais
    // navegadas — pedido do usuário, ver server/src/analytics.js e
    // GET /api/adminpanel/analytics mais abaixo) — colocado CEDO de
    // propósito, ANTES do gate de login obrigatório: precisa funcionar
    // pra visitante SEM sessão nenhuma (é literalmente o evento "viu a
    // tela de login" que dispara daqui). userId vem da sessão (se
    // tiver uma válida), nunca do que o corpo da requisição manda —
    // mesma regra de sempre nesse arquivo. Sempre responde 200 rápido,
    // mesmo em evento inválido (recordEvent ignora silenciosamente) —
    // o cliente dispara isso best-effort (fetch com keepalive, sem
    // esperar nem tratar a resposta), não faz sentido devolver erro
    // pra um beacon que ninguém do outro lado vai ler.
    if (pathname === "/api/track" && req.method === "POST") {
      try {
        const body = await readBody(req);
        const cookies = parseCookies(req);
        const session = sessions.getSession(cookies[SESSION_COOKIE]);
        analytics.recordEvent({ type: body.type, page: body.page, userId: session?.userId || null });
      } catch { /* nunca deixa isso quebrar a experiência de quem só tá navegando */ }
      return sendJSON(res, 200, { ok: true });
    }

    // ================= Leitura pública (Freemium sem login) =================
    // AJUSTE (14/08/2026): decisão de produto de abrir o conteúdo do
    // plano Freemium pra qualquer visitante, sem exigir conta — pensando
    // em divulgação/crescimento (link compartilhado, crawler de busca,
    // preview de rede social não passam por login). Cobre só LEITURA de
    // dado esportivo básico (o que já é Freemium hoje); toda ESCRITA
    // (favoritar, checkout) e toda feature paga continuam exigindo
    // sessão — ver bloco "Login obrigatório" logo abaixo, que usa isso.
    // "/api/leagues/search" fica de FORA de propósito (não é rota usada
    // pelo front-end, é utilidade manual de configuração — ver
    // server/.env.example — não faz sentido pra visitante nenhum).
    const PUBLIC_READ_EXACT = new Set([
      "/api/competitions", "/api/teams", "/api/standings", "/api/fixtures",
      "/api/players/leaders", "/api/broadcast", "/api/news",
      "/api/livescores", // mesma classe de dado público que /api/fixtures — placar ao vivo também não exige login
    ]);
    const PUBLIC_READ_PATTERNS = [
      /^\/api\/teams\/\d+\/players$/,
      /^\/api\/players\/\d+$/,
      /^\/api\/fixtures\/\d+\/statistics$/,
      /^\/api\/fixtures\/\d+\/events$/,
      /^\/api\/fixtures\/\d+\/lineups$/,
      /^\/api\/fixtures\/\d+\/odds$/,
      /^\/api\/fixtures\/\d+\/odds\/history$/,
    ];
    function isPublicReadPath(p) {
      return PUBLIC_READ_EXACT.has(p) || PUBLIC_READ_PATTERNS.some((re) => re.test(p));
    }

    // ================= Login obrigatório =================
    // Toda rota /api/* a partir daqui exige sessão válida (cookie),
    // EXCETO as que precisam funcionar antes/sem estar logado: as
    // próprias rotas de auth, a lista de planos (mostrada na tela de
    // cadastro), o webhook/status do Mercado Pago (chamados pelo
    // próprio Mercado Pago, ou consultados durante o retorno do
    // checkout — ainda sem sessão), e agora também as rotas de leitura
    // pública (PUBLIC_READ_EXACT/PATTERNS acima). /api/support/checkout
    // FICA de fora dessa lista de propósito: exige login (é usado tanto
    // durante o cadastro com plano pago quanto pra trocar de plano
    // depois).
    const AUTH_EXEMPT_PATHS = new Set([
      "/api/auth/signup", "/api/auth/login", "/api/auth/logout", "/api/auth/me",
      "/api/support/plans", "/api/support/webhook", "/api/support/status",
      "/api/admin/users", // autenticação própria (ADMIN_SECRET), não usa cookie de sessão
      "/api/adminpanel/promote", // idem — bootstrap de admin, ver rota abaixo
      "/api/admin/snapshot-capture", "/api/admin/snapshot", // idem — captura/download de retrato real de elenco (ver captureSnapshot.js)
    ]);
    if (pathname.startsWith("/api/") && !AUTH_EXEMPT_PATHS.has(pathname)) {
      const cookies = parseCookies(req);
      const session = sessions.getSession(cookies[SESSION_COOKIE]);
      const authUser = session ? users.findById(session.userId) : null;
      req.authUser = authUser; // fica null em rota pública sem sessão — ver isPublicReadPath acima

      if (isPublicReadPath(pathname)) {
        // Funciona com ou sem sessão (inclusive sessão de plano
        // pendente — não faz sentido bloquear leitura básica de quem
        // já tem conta mas ainda não pagou, se um visitante completo
        // sem conta nenhuma já lê de graça). Sem sessão nenhuma,
        // rate-limit por IP no lugar da identificação por conta que a
        // sessão dava de graça (ver server/src/publicRateLimit.js).
        if (!authUser && !publicRateLimit.checkLimit(getClientIp(req))) {
          return sendJSON(res, 429, { error: "Muitas requisições — tente de novo em instantes." });
        }
      } else if (!authUser) {
        return sendJSON(res, 401, { error: "Login necessário.", code: "AUTH_REQUIRED" });
      } else if (pathname !== "/api/support/checkout" && authUser.planStatus !== "active") {
        // /api/support/checkout é a única rota autenticada que não
        // exige plano ativo — é exatamente o endpoint que ativa/
        // retenta o pagamento de quem ainda está com planStatus
        // pendente.
        return sendJSON(res, 402, {
          error: "Pagamento pendente — finalize o pagamento pra liberar o acesso.",
          code: "PAYMENT_REQUIRED", plan: authUser.plan, planStatus: authUser.planStatus,
        });
      }
    }

    // ================= Área administrativa (/admin) =================
    // Toda rota /api/adminpanel/* (exceto /promote, que é bootstrap
    // via ADMIN_SECRET — ver AUTH_EXEMPT_PATHS acima e a rota mais
    // abaixo) exige uma conta logada normal (cookie de sessão de
    // sempre) COM role "admin" (ver users.isAdmin). 404 genérico, não
    // 403 — mesmo motivo de sempre nesse arquivo: não dar pista pra
    // quem não é admin de que essas rotas existem.
    if (pathname.startsWith("/api/adminpanel/") && pathname !== "/api/adminpanel/promote") {
      if (!users.isAdmin(req.authUser)) return sendJSON(res, 404, { error: "endpoint não encontrado" });
    }

    // Bloqueia cedo qualquer rota que dependa da API-Sports quando o
    // modo ao vivo está desligado (sem chave, ou APP_MODE=demo forçando
    // exemplo mesmo com chave presente) — /api/health, /api/broadcast
    // (TheSportsDB), /api/news (RSS), /api/support/*, /api/auth/*,
    // /api/admin/* e /api/adminpanel/* (independentes da API-Sports)
    // não usam a API-Sports, /api/competitions só devolve o registro
    // local (server/src/competitions.js), e /api/account/favorite-club
    // só grava no arquivo local de usuários (server/src/users.js) —
    // nenhum desses chama a API-Sports, ficam de fora dessa checagem.
    // /api/career/* também fica de fora: o "Modo Técnico" guarda um
    // save opaco (ver server/src/careerStore.js) e monta elenco/
    // calendário sozinho no cliente (real quando há dado ao vivo,
    // gerado quando não há — mesma dualidade de sempre, só que decidida
    // em public/js/carreira.js em vez de aqui) — precisa funcionar
    // mesmo sem fornecedor configurado, senão a carreira fica
    // impossível de jogar em qualquer host sem chave.
    const LIVE_ONLY = pathname.startsWith("/api/") && pathname !== "/api/broadcast" && pathname !== "/api/news"
      && pathname !== "/api/competitions" && pathname !== "/api/account/favorite-club" && pathname !== "/api/account/name"
      && pathname !== "/api/account/onboarding-seen" && pathname !== "/api/account/preferences"
      && !pathname.startsWith("/api/support/") && !pathname.startsWith("/api/auth/")
      && !pathname.startsWith("/api/admin/") && !pathname.startsWith("/api/adminpanel/")
      && !pathname.startsWith("/api/career")
      // Retenção/Engajamento (BRDataRetencaoEspecificacao) — mesmo
      // motivo do /api/career acima: não dependem da API-Sports/
      // Sportmonks nenhuma, precisam funcionar mesmo sem fornecedor
      // configurado (login diário/objetivos/conquistas/ranking
      // continuam fazendo sentido inteiramente em Modo Exemplo).
      && !pathname.startsWith("/api/daily-login") && !pathname.startsWith("/api/friends")
      && !pathname.startsWith("/api/leaderboard") && !pathname.startsWith("/api/push")
      // Item 7 da lista de melhorias ("Loja com pagamento de verdade")
      // — mesmo motivo das rotas de Retenção/Engajamento acima: não
      // depende da Sportmonks/API-Sports nenhuma (créditos são da
      // CONTA, boost é efeito na carreira local), precisa funcionar
      // mesmo sem fornecedor de dado ao vivo configurado.
      && !pathname.startsWith("/api/loja");
    if (LIVE_ONLY && !liveModeEnabled()) {
      const err = new Error(
        APP_MODE === "demo"
          ? "Modo Exemplo forçado (APP_MODE=demo) — dados reais desativados de propósito neste host."
          : `Fornecedor ativo (${dataProvider.ACTIVE_PROVIDER_NAME}) sem credencial configurada neste host (ou modo ao vivo desativado).`
      );
      err.code = "NO_API_KEY";
      throw err;
    }

    // Lista de campeonatos disponíveis (Brasileirão + Inglaterra/Espanha
    // "em breve") e temporadas de histórico (Enterprise, "em breve"),
    // já anotados com o que o plano do usuário logado libera — ver
    // server/src/competitions.js. Front-end usa isso pra montar o
    // seletor de campeonato. Rota pública agora (ver PUBLIC_READ_EXACT
    // acima) — req.authUser fica null pra visitante sem sessão, trata
    // como "freemium" (mesmo padrão do resto do app: sem conta = vê o
    // que o Freemium vê, ver planAllowsAdvanced em app.js).
    if (pathname === "/api/competitions") {
      return sendJSON(res, 200, competitions.listForPlan(req.authUser?.plan || "freemium"));
    }

    if (pathname === "/api/leagues/search") {
      const name = searchParams.get("name") || "Brazil";
      const leagues = await withCache(`leagues:${name}`, TTL.leagueSearch, () =>
        dataProvider.searchLeagues({ name })
      );
      return sendJSON(res, 200, { leagues });
    }

    if (pathname === "/api/teams") {
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      const comp = resolveCompetition(req, searchParams);
      const teams = await withCache(`teams:${comp.id}:${season}`, TTL.teams, () =>
        dataProvider.getTeams({ leagueId: comp.leagueId, season })
      );
      return sendJSON(res, 200, { teams });
    }

    if (pathname === "/api/standings") {
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      const comp = resolveCompetition(req, searchParams);
      const standings = await withCache(`standings:${comp.id}:${season}`, TTL.standings, () =>
        dataProvider.getStandings({ leagueId: comp.leagueId, season })
      );
      return sendJSON(res, 200, { standings });
    }

    // AJUSTE (pedido do usuário: "acrescentar Série B, C [ao Modo
    // Carreira] com dados reais... liberar pra todo mundo no Modo
    // Carreira") — variantes de /api/teams, /api/standings e
    // /api/teams/:id/players (mais abaixo) SEM a trava de plano
    // (resolveCompetition com skipPlanCheck:true — ver comentário lá),
    // usadas só pelo Modo Carreira (ver loadLeague/fetchRealPlayers em
    // carreira.js) — nomes de rota distintos de propósito, pra deixar
    // óbvio pra quem ler o código depois que essa ausência de trava é
    // intencional, não um descuido de segurança. Continuam exigindo
    // sessão (mesma seção "Login obrigatório" acima) e continuam
    // respeitando "campeonato existe de verdade" (enabled + liga
    // mapeada), que não é sobre plano — se a Série B/C ainda não tiver
    // o id da liga configurado, cai no mesmo catch de sempre e o
    // cliente usa o modo exemplo (ver DEMO_DATA_BY_COMPETITION).
    // OFFLINE-001: clubes, tabela e elencos das três divisões numa cópia
    // versionada (uma por deploy), guardada pelo app no aparelho para criar
    // e reabrir a carreira sem rede (ver server/src/catalogoOffline.js).
    if (pathname === "/api/career/catalogo-offline") {
      return sendJSON(res, 200, await catalogoOffline.resposta(searchParams.get("versao")));
    }

    // MUNDO-001 (etapa M1): índice e elencos das 20 ligas da Europa e da
    // América do Sul (ver server/src/mundo.js). MUNDO_ATIVO=false desliga.
    if (pathname === "/api/career/mundo" || pathname.startsWith("/api/career/mundo/")) {
      if (!mundoAtivo()) return sendJSON(res, 404, { error: "mundo desligado" });
      if (pathname === "/api/career/mundo") return sendJSONMaybeGzip(req, res, 200, mundo.indice(searchParams.get("versao")));
      const m = pathname.match(/^\/api\/career\/mundo\/elencos\/([a-z0-9_]+)$/);
      const corpo = m && mundo.elencos(m[1]);
      if (!corpo) return sendJSON(res, 404, { error: "liga fora do mundo" });
      return sendJSONMaybeGzip(req, res, 200, corpo);
    }

    if (pathname === "/api/career/teams") {
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      const comp = resolveCompetition(req, searchParams, { skipPlanCheck: true });
      const teams = await withCache(`teams:${comp.id}:${season}`, TTL.teams, () =>
        dataProvider.getTeams({ leagueId: comp.leagueId, season })
      );
      return sendJSON(res, 200, { teams });
    }

    if (pathname === "/api/career/standings") {
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      const comp = resolveCompetition(req, searchParams, { skipPlanCheck: true });
      const standings = await withCache(`standings:${comp.id}:${season}`, TTL.standings, () =>
        dataProvider.getStandings({ leagueId: comp.leagueId, season })
      );
      return sendJSON(res, 200, { standings });
    }

    if (pathname === "/api/fixtures") {
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      const comp = resolveCompetition(req, searchParams);
      const fixtures = await withCache(`fixtures:${comp.id}:${season}`, TTL.fixtures, () =>
        dataProvider.getFixtures({ leagueId: comp.leagueId, season })
      );
      return sendJSON(res, 200, { fixtures });
    }

    // AJUSTE (26/08/2026, pedido do usuário: "Quero que a página de
    // jogos reflita os resultados ao vivo. A Sportmonks tem uma api de
    // live score" — ver getLiveScores em providers/index.js/sportmonks.js/
    // apiSports.js). Sem "season" de propósito — é sempre "o que está
    // rolando agora", não um recorte de temporada. Cache curto
    // (TTL.liveScores, 45s) e compartilhado por competição, não por
    // usuário — ver comentário do TTL acima.
    if (pathname === "/api/livescores") {
      const comp = resolveCompetition(req, searchParams);
      const live = await withCache(`livescores:${comp.id}`, TTL.liveScores, () =>
        dataProvider.getLiveScores({ leagueId: comp.leagueId })
      );
      return sendJSON(res, 200, { live });
    }

    if (pathname === "/api/players/leaders") {
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      const comp = resolveCompetition(req, searchParams);
      const players = await withCache(`players:${comp.id}:${season}`, TTL.playersLeaders, () =>
        dataProvider.getPlayersLeaders({ leagueId: comp.leagueId, season })
      );
      return sendJSON(res, 200, { players });
    }

    const teamPlayersMatch = pathname.match(/^\/api\/teams\/(\d+)\/players$/);
    if (teamPlayersMatch) {
      const teamId = teamPlayersMatch[1];
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      // leagueId aqui é usado só por fornecedores que precisam dele pra
      // resolver estatística de jogador por temporada (ver aviso no
      // contrato em providers/index.js) — resolveCompetition() já
      // trata "competição não informada" caindo pro Brasileirão.
      const comp = resolveCompetition(req, searchParams);
      const players = await withCache(`teamplayers:${comp.id}:${teamId}:${season}`, TTL.teams, () =>
        dataProvider.getTeamPlayers({ teamId, season, leagueId: comp.leagueId })
      );
      return sendJSON(res, 200, { players });
    }

    // AJUSTE (pedido do usuário, Modo Carreira multi-divisão) — mesma
    // rota, sem a trava de plano (ver comentário em /api/career/teams
    // acima).
    const careerTeamPlayersMatch = pathname.match(/^\/api\/career\/teams\/(\d+)\/players$/);
    if (careerTeamPlayersMatch) {
      const teamId = careerTeamPlayersMatch[1];
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      const comp = resolveCompetition(req, searchParams, { skipPlanCheck: true });
      const players = await withCache(`teamplayers:${comp.id}:${teamId}:${season}`, TTL.teams, () =>
        dataProvider.getTeamPlayers({ teamId, season, leagueId: comp.leagueId })
      );
      return sendJSON(res, 200, { players });
    }

    const playerMatch = pathname.match(/^\/api\/players\/(\d+)$/);
    if (playerMatch) {
      const playerId = playerMatch[1];
      const season = searchParams.get("season");
      if (!season) return sendJSON(res, 400, { error: "parâmetro season é obrigatório" });
      const player = await withCache(`player:${playerId}:${season}`, TTL.teams, () =>
        dataProvider.getPlayer({ playerId, season })
      );
      return sendJSON(res, 200, { player });
    }

    const statsMatch = pathname.match(/^\/api\/fixtures\/(\d+)\/statistics$/);
    if (statsMatch) {
      const fixtureId = statsMatch[1];
      const homeId = parseInt(searchParams.get("home"), 10);
      const awayId = parseInt(searchParams.get("away"), 10);
      const stats = await withCache(`fxstats:${fixtureId}`, TTL.fixtureDetail, () =>
        dataProvider.getFixtureStatistics({ fixtureId, homeId, awayId })
      );
      return sendJSON(res, 200, { stats });
    }

    const eventsMatch = pathname.match(/^\/api\/fixtures\/(\d+)\/events$/);
    if (eventsMatch) {
      const fixtureId = eventsMatch[1];
      const { goals, substitutions } = await withCache(`fxevents:${fixtureId}`, TTL.fixtureDetail, () =>
        dataProvider.getFixtureEvents({ fixtureId })
      );
      return sendJSON(res, 200, { goals, substitutions });
    }

    const lineupsMatch = pathname.match(/^\/api\/fixtures\/(\d+)\/lineups$/);
    if (lineupsMatch) {
      const fixtureId = lineupsMatch[1];
      const lineups = await withCache(`fxlineups:${fixtureId}`, TTL.lineups, () =>
        dataProvider.getFixtureLineups({ fixtureId })
      );
      return sendJSON(res, 200, { lineups });
    }

    const oddsMatch = pathname.match(/^\/api\/fixtures\/(\d+)\/odds$/);
    if (oddsMatch) {
      const fixtureId = oddsMatch[1];
      const odds = await withCache(`fxodds:${fixtureId}`, TTL.odds, () =>
        dataProvider.getFixtureOdds({ fixtureId })
      );
      if (odds && typeof odds.home === "number") oddsHistory.record(fixtureId, odds.home);
      return sendJSON(res, 200, { odds });
    }

    const oddsHistoryMatch = pathname.match(/^\/api\/fixtures\/(\d+)\/odds\/history$/);
    if (oddsHistoryMatch) {
      const fixtureId = oddsHistoryMatch[1];
      const range = searchParams.get("range") || "7d";
      const spanMs = { "24h": 24 * 60 * 60 * 1000, "7d": 7 * 24 * 60 * 60 * 1000, "30d": 30 * 24 * 60 * 60 * 1000 }[range] || 7 * 24 * 60 * 60 * 1000;
      const points = oddsHistory.getHistory(fixtureId, Date.now() - spanMs);
      return sendJSON(res, 200, { points });
    }

    if (pathname === "/api/broadcast") {
      // AJUSTE (13/08/2026): o fornecedor de dados esportivos ativo
      // (getFixtureBroadcast — ver providers/index.js, implementado só
      // na Sportmonks via tvStations) foi TIRADO dessa busca por
      // decisão do usuário depois de testar com dado real: a
      // Sportmonks devolve uma lista GENÉRICA de emissoras possíveis
      // da competição, não o canal específico daquele jogo — pior que
      // não mostrar nada, porque parecia um dado confirmado sem ser.
      // getFixtureBroadcast() continua existindo nos providers (não
      // foi removido, só parou de ser chamado aqui) — se a Sportmonks
      // um dia passar a devolver dado por jogo de verdade, é só
      // reativar a chamada que já existe.
      //
      // 2 fontes tentadas em sequência — best-effort: erro ou "não
      // achou" em qualquer uma delas nunca quebra a página, só passa
      // pra próxima (ou devolve station:null no final):
      //   1) epgSource.js (grade de TV real, XMLTV).
      //   2) broadcastSource.js (TheSportsDB) — último fallback, base
      //      de dados esportiva comunitária.
      // Nenhuma das 2 exige API_SPORTS_KEY/SPORTMONKS_API_TOKEN pra
      // FUNCIONAR — por isso essa rota fica de fora do bloqueio
      // LIVE_ONLY acima. "source" na resposta é só debug (não usado
      // pelo front-end) — ajuda a saber qual das 2 achou o dado.
      const date = searchParams.get("date");
      const home = searchParams.get("home");
      const away = searchParams.get("away");
      const fixtureId = searchParams.get("fixtureId");
      if (!date || !home || !away) return sendJSON(res, 400, { error: "date, home e away são obrigatórios" });
      const data = await withCache(`broadcast:${date.slice(0, 10)}:${home}:${away}:${fixtureId || ""}`, TTL.broadcast, async () => {
        try {
          const fromEpg = await fetchBroadcastFromEPG(date, home, away);
          if (fromEpg) return { station: fromEpg, source: "epg" };
        } catch (err) {
          console.error("[broadcast] falha ao consultar o EPG:", err.message);
        }
        try {
          const fromSportsDb = await fetchBroadcastStation(date, home, away);
          return { station: fromSportsDb, source: fromSportsDb ? "thesportsdb" : null };
        } catch (err) {
          console.error("[broadcast] falha ao consultar TheSportsDB:", err.message);
          return { station: null, source: null };
        }
      });
      // Log SEMPRE (não só em falha) — resume numa linha só o
      // resultado final de qualquer consulta de "onde assistir",
      // achando ou não achando em qualquer das 2 fontes. Pensado pra
      // debugar sem precisar abrir a aba Network do navegador (não dá
      // pra usar no celular) — só olhar os logs do Railway já basta.
      console.log(`[broadcast] ${home} x ${away} (${date.slice(0, 10)}${fixtureId ? `, fixture ${fixtureId}` : ", sem fixtureId"}) -> ${data.station ? `"${data.station}" via ${data.source}` : "não encontrado em nenhuma das 2 fontes"}`);
      return sendJSON(res, 200, data);
    }

    if (pathname === "/api/news") {
      // Feed de notícias — fonte independente da API-Sports e da
      // TheSportsDB, não depende de nenhuma chave. Best-effort: erro
      // vira lista vazia, nunca quebra a página (o front mostra um
      // aviso e o usuário pode tentar de novo depois).
      // ?team=Nome do Time — busca notícias daquele time específico
      // (usado pelo card "Últimas notícias" do Dashboard quando há um
      // Clube Favorito selecionado); cache separado por time.
      const team = searchParams.get("team");
      const cacheKey = team ? `news:team:${team.toLowerCase()}` : "news:brasileirao";
      const data = await withCache(cacheKey, TTL.news, async () => {
        try {
          return { items: await fetchNews(20, team) };
        } catch (err) {
          console.error("[news] falha ao buscar RSS:", err.message);
          return { items: [] };
        }
      });
      return sendJSON(res, 200, data);
    }

    // ================= Cadastro / Login / Planos =================
    // Preço de cada plano sempre decidido aqui no backend
    // (server/src/supportPlans.js), nunca confiar em valor vindo do
    // front-end.

    if (pathname === "/api/support/plans") {
      return sendJSON(res, 200, { plans: supportPlans.listPlans() });
    }

    // Cadastro — cria a conta (com senha já com hash) e, se o plano
    // escolhido for pago, já cria a preference do Mercado Pago aqui
    // dentro (não existe mais um /api/support/checkout público — essa
    // rota exige login, ver guard lá em cima — porque na hora do
    // cadastro ainda não existe sessão).
    if (pathname === "/api/auth/signup" && req.method === "POST") {
      const body = await readBody(req);
      const name = String(body.name || "").trim();
      const email = users.normalizeEmail(body.email);
      const phone = String(body.phone || "").trim();
      const password = String(body.password || "");
      const plan = supportPlans.getPlan(String(body.plan || "").trim());

      if (!name || name.length < 2) return sendJSON(res, 400, { error: "Informe seu nome." });
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return sendJSON(res, 400, { error: "E-mail inválido." });
      if (phone.replace(/\D/g, "").length < 8) return sendJSON(res, 400, { error: "Telefone inválido." });
      if (password.length < 8) return sendJSON(res, 400, { error: "A senha precisa ter pelo menos 8 caracteres." });
      if (!plan) return sendJSON(res, 400, { error: "Plano inválido." });
      if (users.findByEmail(email)) return sendJSON(res, 409, { error: "Já existe uma conta com esse e-mail. Faça login." });

      const isFree = plan.price <= 0;
      const user = await users.createUser({
        name, email, phone, password,
        plan: plan.id,
        planStatus: isFree ? "active" : "pending_payment",
      });

      if (isFree) return sendJSON(res, 200, { requiresPayment: false });

      const base = publicBaseUrl(req);
      try {
        const pref = await mercadoPago.createPreference({
          plan, name, email, phone,
          externalReference: user.id,
          backUrl: `${base}${SITE_BASE}/seja-premium`,
          notificationUrl: `${base}/api/support/webhook`,
        });
        users.updateUser(user.id, { preferenceId: pref.id });
        return sendJSON(res, 200, { requiresPayment: true, checkoutUrl: pref.init_point, ref: user.id });
      } catch (err) {
        users.updateUser(user.id, { planStatus: "checkout_error" });
        console.error("[auth/signup] falha ao criar preference:", err.message);
        return sendJSON(res, 200, {
          requiresPayment: true, checkoutUrl: null, ref: user.id,
          warning: "Conta criada, mas não foi possível iniciar o pagamento agora. Faça login que a gente tenta de novo.",
        });
      }
    }

    if (pathname === "/api/auth/login" && req.method === "POST") {
      const body = await readBody(req);
      const rawLogin = String(body.email || "").trim();
      const password = String(body.password || "");

      // Login padrão de homologação (admin/admin, plano Enterprise —
      // todas as permissões liberadas, pra testar qualquer recurso
      // gated por plano sem precisar passar pelo checkout) — só
      // funciona em host que comece com "hml" (ver isHomologHost). É
      // conveniência pra equipe de teste, não passa pela validação de
      // e-mail normal e a conta é criada (1x) na hora que é usada pela
      // 1ª vez. Nunca funciona em produção, contanto que o domínio de
      // produção não comece com "hml".
      if (isHomologHost(req) && rawLogin.toLowerCase() === "admin" && password === "admin") {
        let admin = users.findByEmail("admin@hml.local");
        if (!admin) {
          admin = await users.createUser({
            name: "Admin (homologação)", email: "admin@hml.local", phone: "00000000000",
            password: "admin", plan: "enterprise", planStatus: "active",
          });
          console.log("[auth] usuário admin/admin de homologação criado, plano Enterprise (host:", req.headers.host, ")");
        } else if (admin.plan !== "enterprise" || admin.planStatus !== "active") {
          // Conta já existia (criada antes desse usuário virar Enterprise
          // por padrão, ou com um upgrade pendente travado) — corrige na
          // hora, sem precisar apagar nada do Volume.
          admin = users.updateUser(admin.id, { plan: "enterprise", planStatus: "active", pendingPlan: null });
          console.log("[auth] usuário admin/admin de homologação corrigido pra plano Enterprise (host:", req.headers.host, ")");
        }
        const adminToken = sessions.createSession(admin.id);
        setSessionCookie(res, adminToken, isHttps(req));
        return sendJSON(res, 200, { user: users.publicUser(admin) });
      }

      const email = users.normalizeEmail(rawLogin);
      const user = users.findByEmail(email);
      // Roda o verifyPassword mesmo sem usuário achado (contra um hash
      // fixo, ver users.js) — mantém o tempo de resposta parecido pra
      // não dar pra descobrir por timing se aquele e-mail existe ou não.
      const ok = await users.verifyPassword(password, user?.passwordHash);
      if (!user || !ok) return sendJSON(res, 401, { error: "E-mail ou senha incorretos." });

      const token = sessions.createSession(user.id);
      setSessionCookie(res, token, isHttps(req));
      return sendJSON(res, 200, { user: users.publicUser(user) });
    }

    if (pathname === "/api/auth/logout" && req.method === "POST") {
      sessions.destroySession(parseCookies(req)[SESSION_COOKIE]);
      clearSessionCookie(res, isHttps(req));
      return sendJSON(res, 200, { ok: true });
    }

    if (pathname === "/api/auth/me") {
      const session = sessions.getSession(parseCookies(req)[SESSION_COOKIE]);
      const user = session ? users.findById(session.userId) : null;
      return sendJSON(res, 200, user ? { authenticated: true, user: users.publicUser(user) } : { authenticated: false });
    }

    // Clube favorito do Dashboard (card "⭐ Clube Favorito"/"🏆 Líder")
    // — vinculado à CONTA logada (req.authUser, setado pelo guard de
    // login lá em cima), não mais só ao navegador (era localStorage
    // antes). teamId null/vazio = removeu o favorito (volta a mostrar
    // o líder do campeonato pra essa competição). Não valida teamId
    // contra a lista de times porque o backend não conhece o registro
    // de times de cada competição (isso é dado estático do front-end,
    // ver public/js/data.js) — só limita tamanho pra não guardar lixo.
    if (pathname === "/api/account/favorite-club" && req.method === "POST") {
      const body = await readBody(req);
      const competitionId = String(body.competitionId || "").trim();
      const teamId = String(body.teamId || "").trim().slice(0, 40) || null;
      if (!competitions.getCompetition(competitionId)) return sendJSON(res, 400, { error: "Competição inválida." });
      const updated = users.setFavoriteClub(req.authUser.id, competitionId, teamId);
      return sendJSON(res, 200, { favoriteClubs: updated.favoriteClubs || {} });
    }

    // "Editar perfil" (Modo Técnico, Bloco 8 pendentes) — decisão do
    // usuário via AskUserQuestion: só o NOME é editável por agora
    // (e-mail continua fixo, mostrado mascarado no cliente). Mesmo
    // padrão de validação de tamanho já usado no cadastro
    // (POST /api/auth/signup, ver mais abaixo) — nunca vazio, nunca
    // gigantesco.
    if (pathname === "/api/account/name" && req.method === "PUT") {
      const body = await readBody(req);
      const name = String(body.name || "").trim().slice(0, 80);
      if (!name) return sendJSON(res, 400, { error: "Nome não pode ficar vazio." });
      const updated = users.updateUser(req.authUser.id, { name });
      return sendJSON(res, 200, { user: users.publicUser(updated) });
    }
    // Onboarding (pedido do usuário: "tutorial curtinho na primeira
    // carreira") — marcado como visto quando o usuário pula ou termina
    // o tutorial (ver closeOnboardingOverlay em carreira.js). Ligado à
    // CONTA — nunca reaparece, nem em "Reiniciar"/"Escolher outro clube".
    if (pathname === "/api/account/onboarding-seen" && req.method === "POST") {
      const updated = users.updateUser(req.authUser.id, { onboardingSeen: true });
      return sendJSON(res, 200, { user: users.publicUser(updated) });
    }

    // INICIO-NOTICIAS-001 (R1): preferências do técnico na conta. Só a
    // forma de avançar por enquanto (valores fechados); o que não é
    // conhecido é ignorado. A data de destino fica no save da carreira.
    if (pathname === "/api/account/preferences" && req.method === "PUT") {
      const body = await readBody(req);
      const FORMAS = ["dia", "decisao", "partida", "data"];
      const atual = (users.findById ? users.findById(req.authUser.id) : null) || req.authUser;
      const prefs = { ...(atual.preferences || {}) };
      if (body.formaDeAvancar !== undefined) {
        if (body.formaDeAvancar !== null && !FORMAS.includes(body.formaDeAvancar)) return sendJSON(res, 400, { error: "Forma de avançar inválida." });
        if (body.formaDeAvancar === null) delete prefs.formaDeAvancar; else prefs.formaDeAvancar = body.formaDeAvancar;
      }
      const updated = users.updateUser(req.authUser.id, { preferences: prefs });
      return sendJSON(res, 200, { preferences: updated.preferences || {} });
    }

    // ================= Modo Técnico (carreira estilo Elifoot) =================
    // Save inteiro é opaco pro backend (ver aviso em careerStore.js) —
    // elenco/escalação/tabela/notícias são montados e recalculados no
    // cliente (public/js/carreira.js), aqui só persiste por conta.
    if (pathname === "/api/career" && req.method === "GET") {
      return sendJSONMaybeGzip(req, res, 200, { career: careerStore.getCareer(req.authUser.id) });
    }
    if (pathname === "/api/career" && req.method === "PUT") {
      let body;
      try { body = await readCareerBody(req); }
      catch (err) { return sendJSON(res, err.status || 400, { error: err.message }); }
      const saved = careerStore.saveCareer(req.authUser.id, body);
      // D6: a resposta (o save inteiro) também vai comprimida, se o cliente aceitar.
      return sendJSONMaybeGzip(req, res, 200, { career: saved });
    }
    if (pathname === "/api/career" && req.method === "DELETE") {
      careerStore.deleteCareer(req.authUser.id);
      return sendJSON(res, 200, { ok: true });
    }
    // ================= Retenção/Engajamento (BRDataRetencaoEspecificacao) =================
    // Login diário com streak — ligado à CONTA (users.js), não à
    // carreira (ver comentário lá). `localDate` ("YYYY-MM-DD") vem do
    // relógio local do dispositivo (ver claimDailyLogin) — o reward
    // devolvido aqui é só o formato GENÉRICO do documento; o CLIENTE
    // decide o que cada tipo vira de verdade no jogo (moedas/moral/
    // olheiro/pacote — ver applyDailyLoginReward em carreira.js).
    if (pathname === "/api/daily-login" && req.method === "GET") {
      const u = req.authUser;
      return sendJSON(res, 200, { currentStreakDay: u.dailyLogin?.currentStreakDay || 0, lastClaimDate: u.dailyLogin?.lastClaimDate || null });
    }
    if (pathname === "/api/daily-login/claim" && req.method === "POST") {
      const body = await readBody(req);
      const localDate = String(body.localDate || "");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(localDate)) return sendJSON(res, 400, { error: "localDate precisa ser YYYY-MM-DD." });
      const result = users.claimDailyLogin(req.authUser.id, localDate);
      return sendJSON(res, 200, result);
    }

    // Amigos — pré-requisito do Ranking assíncrono (escopo "friends").
    // Código curto (friendCode) gerado na criação da conta (ver
    // users.js); adicionar é sempre bidirecional, sem convite pendente.
    if (pathname === "/api/friends" && req.method === "GET") {
      return sendJSON(res, 200, { friendCode: req.authUser.friendCode, friends: users.listFriends(req.authUser.id) });
    }
    if (pathname === "/api/friends/add" && req.method === "POST") {
      const body = await readBody(req);
      const friends = users.addFriendByCode(req.authUser.id, body.code);
      return sendJSON(res, 200, { friends });
    }

    // Ranking assíncrono — placar calculado e publicado pelo CLIENTE
    // (ver aviso de confiança no topo de leaderboard.js), managerName
    // SEMPRE do nome real da conta (nunca aceito do body — impediria
    // alguém publicar um nome falso pra aparecer no ranking de outra
    // pessoa). scope=friends devolve só quem já publicou score entre
    // você + sua lista de amigos; scope=global (padrão) devolve o topo
    // 50 + garante a SUA entrada mesmo fora dele (mesmo padrão do
    // mockup — "card fixo destacando a própria posição").
    if (pathname === "/api/leaderboard/publish" && req.method === "POST") {
      const body = await readBody(req);
      const entry = leaderboard.publishScore(req.authUser.id, req.authUser.name, body);
      return sendJSON(res, 200, { entry });
    }
    if (pathname === "/api/leaderboard" && req.method === "GET") {
      const scope = searchParams.get("scope") === "friends" ? "friends" : "global";
      if (scope === "friends") {
        const ids = [req.authUser.id, ...users.listFriends(req.authUser.id).map((f) => f.id)];
        return sendJSON(res, 200, { scope, entries: leaderboard.listForUsers(ids) });
      }
      const entries = leaderboard.listGlobal(50);
      const ownIncluded = entries.some((e) => e.userId === req.authUser.id);
      const own = ownIncluded ? null : leaderboard.getEntry(req.authUser.id);
      return sendJSON(res, 200, { scope, entries, own: own ? { userId: req.authUser.id, ...own } : null });
    }

    // Notificações push (Web Push) — pedido do usuário (sugeri como
    // melhoria de retenção: "o lembrete de streak só funciona com o
    // app aberto", ele confirmou implementar). Ligado à CONTA
    // (users.js), mesmo motivo do login diário/amigos acima. Sem as
    // 3 variáveis VAPID_* configuradas (ver server/.env.example), as
    // 2 primeiras rotas continuam respondendo normal (enabled:false /
    // 404 explícito), nunca derruba o resto do app.
    if (pathname === "/api/push/vapid-public-key" && req.method === "GET") {
      return sendJSON(res, 200, { enabled: push.isEnabled(), publicKey: push.publicKey() });
    }
    if (pathname === "/api/push/subscribe" && req.method === "POST") {
      if (!push.isEnabled()) return sendJSON(res, 404, { error: "Notificações push não configuradas neste host." });
      const body = await readBody(req);
      if (!body.subscription || !body.subscription.endpoint) return sendJSON(res, 400, { error: "subscription inválida." });
      users.setPushSubscription(req.authUser.id, body.subscription);
      return sendJSON(res, 200, { ok: true });
    }
    if (pathname === "/api/push/unsubscribe" && req.method === "POST") {
      users.setPushSubscription(req.authUser.id, null);
      return sendJSON(res, 200, { ok: true });
    }
    // Botão "Enviar notificação de teste" nas Configurações — feedback
    // imediato de que a assinatura funciona, sem esperar o lembrete de
    // streak de verdade (só dispara 1x/dia, às 20h — ver push.js).
    if (pathname === "/api/push/test" && req.method === "POST") {
      if (!push.isEnabled()) return sendJSON(res, 404, { error: "Notificações push não configuradas neste host." });
      if (!req.authUser.pushSubscription) return sendJSON(res, 400, { error: "Ative as notificações antes de testar." });
      const result = await push.sendNotification(req.authUser.pushSubscription, {
        title: "⚽ Tudo certo!",
        body: "As notificações push do Modo Técnico estão funcionando.",
        url: "/",
      });
      if (!result.ok && result.expired) users.setPushSubscription(req.authUser.id, null);
      return sendJSON(res, result.ok ? 200 : 502, result);
    }

    // Cria um novo checkout pra quem já está logado — cobre 2 casos:
    // (1) retomar o pagamento de um cadastro pago que ainda não
    // confirmou (planStatus "pending_payment"/"checkout_error"), e
    // (2) trocar de plano depois de já estar ativo (upgrade). No caso
    // (2), o plano atual só é substituído quando o pagamento é
    // confirmado (ver webhook) — assim ninguém perde acesso no meio de
    // uma troca de plano.
    if (pathname === "/api/support/checkout" && req.method === "POST") {
      const user = req.authUser; // setado pelo guard de login lá em cima
      const body = await readBody(req);
      const plan = supportPlans.getPlan(String(body.plan || "").trim());
      if (!plan) return sendJSON(res, 400, { error: "Plano inválido." });
      if (plan.price <= 0) return sendJSON(res, 400, { error: "Esse plano é gratuito, não precisa de pagamento." });

      const base = publicBaseUrl(req);
      try {
        const pref = await mercadoPago.createPreference({
          plan, name: user.name, email: user.email, phone: user.phone,
          externalReference: user.id,
          backUrl: `${base}${SITE_BASE}/seja-premium`,
          notificationUrl: `${base}/api/support/webhook`,
        });
        if (user.planStatus === "active" && user.plan !== plan.id) {
          users.updateUser(user.id, { pendingPlan: plan.id, pendingPreferenceId: pref.id });
        } else {
          users.updateUser(user.id, { plan: plan.id, planStatus: "pending_payment", preferenceId: pref.id });
        }
        return sendJSON(res, 200, { checkoutUrl: pref.init_point });
      } catch (err) {
        console.error("[support/checkout] falha ao criar preference:", err.message);
        return sendJSON(res, 502, { error: "Não foi possível iniciar o pagamento agora. Tente novamente em instantes." });
      }
    }

    // Item 7 da lista de melhorias ("Loja com pagamento de verdade") —
    // MESMO fluxo Checkout Pro de cima, reaproveitando createPreference
    // sem duplicar nada: só troca o item (pacote de Créditos BR em vez
    // de plano de assinatura) e o formato de external_reference
    // (prefixo "credits:" — ver webhook logo abaixo, que precisa
    // distinguir os dois fluxos compartilhando o mesmo endpoint de
    // notificação). Preço/quantidade de créditos SEMPRE do catálogo do
    // servidor (lojaCatalog.js) — nunca de nada vindo do corpo da
    // requisição.
    if (pathname === "/api/loja/checkout" && req.method === "POST") {
      const user = req.authUser;
      const body = await readBody(req);
      const pkg = lojaCatalog.getCreditPackage(String(body.packageId || "").trim());
      if (!pkg) return sendJSON(res, 400, { error: "Pacote inválido." });
      const base = publicBaseUrl(req);
      try {
        const pref = await mercadoPago.createPreference({
          plan: { id: `credits_${pkg.id}`, title: pkg.title, price: pkg.price, description: `${pkg.credits.toLocaleString("pt-BR")} Créditos BR` },
          itemTitle: `BR Treinador — ${pkg.title} (${pkg.credits.toLocaleString("pt-BR")} Créditos BR)`,
          name: user.name, email: user.email, phone: user.phone,
          externalReference: `credits:${user.id}:${pkg.id}`,
          backUrl: `${base}/loja`, // Fase 11: volta para a Loja da v2 (lê o status na URL)
          notificationUrl: `${base}/api/support/webhook`,
        });
        return sendJSON(res, 200, { checkoutUrl: pref.init_point });
      } catch (err) {
        console.error("[loja/checkout] falha ao criar preference:", err.message);
        return sendJSON(res, 502, { error: "Não foi possível iniciar o pagamento agora. Tente novamente em instantes." });
      }
    }

    // Item 7 — gasta Créditos BR num boost/patrocínio da Loja. Preço
    // SEMPRE do catálogo do servidor (nunca confia em valor vindo do
    // cliente); o EFEITO de cada item (o que ele realmente faz na
    // carreira) é decidido inteiramente no cliente (ver
    // applyBoostEffect em carreira.js) — o servidor só sabe debitar o
    // saldo, não entende nada de futebol, mesma divisão de sempre
    // neste projeto.
    if (pathname === "/api/loja/spend-credits" && req.method === "POST") {
      const body = await readBody(req);
      const itemId = String(body.itemId || "").trim();
      const price = lojaCatalog.getBoostPrice(itemId);
      if (price == null) return sendJSON(res, 400, { error: "Item inválido." });
      try {
        const creditsBR = users.spendCredits(req.authUser.id, price);
        return sendJSON(res, 200, { creditsBR });
      } catch (err) {
        return sendJSON(res, err.status || 500, { error: err.message });
      }
    }

    // Notificação do Mercado Pago quando um pagamento muda de status.
    // Aceita webhooks v2 (POST, corpo JSON: {type, data:{id}}) e o
    // formato mais antigo (query string: ?topic=payment&id=...) — o
    // Mercado Pago já usou os dois ao longo do tempo. Sempre responde
    // 200 rápido (senão ele fica reenviando); erros só vão pro log.
    if (pathname === "/api/support/webhook") {
      try {
        const body = req.method === "POST" ? await readBody(req) : {};
        const type = searchParams.get("type") || searchParams.get("topic") || body.type || body.topic;
        const paymentId = searchParams.get("data.id") || searchParams.get("id") || body?.data?.id || body?.id;

        if (type === "payment" && paymentId) {
          // A verdade sobre o status vem SEMPRE de uma chamada nossa
          // pra API do Mercado Pago (autenticada com nosso access
          // token) — nunca do conteúdo da notificação em si, que
          // poderia ser forjado por qualquer um que descobrisse a URL.
          const payment = await mercadoPago.getPayment(paymentId);
          const ref = String(payment.external_reference || "");
          // Item 7 da lista de melhorias ("Loja com pagamento de
          // verdade") — pagamento de um pacote de Créditos BR usa o
          // formato "credits:<userId>:<packageId>" (ver
          // /api/loja/checkout acima), pra distinguir do formato
          // simples "userId" que a assinatura do site já usava — os
          // dois fluxos compartilham o MESMO endpoint de notificação.
          if (ref.startsWith("credits:")) {
            const [, creditsUserId, packageId] = ref.split(":");
            const creditsUser = creditsUserId ? users.findById(creditsUserId) : null;
            const pkg = lojaCatalog.getCreditPackage(packageId);
            if (creditsUser && pkg) {
              if (payment.status === "approved") users.addCredits(creditsUser.id, pkg.credits, payment.id);
              paymentsLedger.recordIfNew({
                paymentId: payment.id,
                status: payment.status,
                statusDetail: payment.status_detail || null,
                userId: creditsUser.id,
                email: creditsUser.email,
                plan: `credits_${pkg.id}`,
                amount: payment.transaction_amount,
                currency: payment.currency_id,
                method: payment.payment_method_id || payment.payment_type_id || null,
                eventAt: payment.date_approved
                  ? new Date(payment.date_approved).getTime()
                  : (payment.date_created ? new Date(payment.date_created).getTime() : Date.now()),
              });
            }
            return sendJSON(res, 200, { received: true });
          }
          const user = ref ? users.findById(ref) : null;
          if (user) {
            let planForLedger = user.plan;
            if (payment.status === "approved") {
              // Se tinha uma troca de plano em andamento (upgrade), é
              // ela que vira o plano ativo agora; senão é a própria
              // conta nova sendo ativada pela 1ª vez.
              const patch = { planStatus: "active", paymentId: String(payment.id) };
              if (user.pendingPlan) { patch.plan = user.pendingPlan; patch.pendingPlan = null; }
              users.updateUser(user.id, patch);
              planForLedger = patch.plan || user.plan;
            } else {
              users.updateUser(user.id, { lastPaymentStatus: payment.status, paymentId: String(payment.id) });
              planForLedger = user.pendingPlan || user.plan; // recusa/cancelamento pode ter acontecido numa troca de plano em andamento
            }
            // Registro pra seção "Receita" da área administrativa
            // (/admin) — ver paymentsLedger.js. AJUSTE (14/08/2026):
            // registra QUALQUER status (não só aprovado) — pedido do
            // usuário pra entender recusas/cancelamentos/abandonos, não
            // só receita confirmada. Idempotente por (paymentId+status)
            // — reenvio de notificação do Mercado Pago pro MESMO evento
            // não conta em dobro, mas o MESMO paymentId pode gerar mais
            // de 1 entrada se passar por status diferentes com o tempo
            // (ex.: pending -> rejected).
            paymentsLedger.recordIfNew({
              paymentId: payment.id,
              status: payment.status,
              statusDetail: payment.status_detail || null,
              userId: user.id,
              email: user.email,
              plan: planForLedger,
              amount: payment.transaction_amount,
              currency: payment.currency_id,
              method: payment.payment_method_id || payment.payment_type_id || null,
              eventAt: payment.date_approved
                ? new Date(payment.date_approved).getTime()
                : (payment.date_created ? new Date(payment.date_created).getTime() : Date.now()),
            });
          }
        }
      } catch (err) {
        console.error("[support/webhook] falha ao processar notificação:", err.message);
      }
      return sendJSON(res, 200, { received: true });
    }

    // GET /api/support/status?ref=... — a tela de cadastro/retorno do
    // checkout usa isso pra confirmar o pagamento antes mesmo de haver
    // sessão (o redirect de volta do Mercado Pago já vem com o status
    // na URL, mas essa consulta pega o mais recente, atualizado pelo
    // webhook — útil pro PIX, que às vezes confirma alguns segundos
    // depois do redirect). `ref` é o id do usuário — resposta minimalista
    // de propósito, sem nome/telefone/e-mail/senha, é uma rota pública.
    if (pathname === "/api/support/status") {
      const ref = searchParams.get("ref");
      const user = ref ? users.findById(ref) : null;
      if (!user) return sendJSON(res, 404, { error: "cadastro não encontrado" });
      return sendJSON(res, 200, { status: user.planStatus, plan: user.plan });
    }

    // Consulta manual do conteúdo do Volume (usuários + contagem de
    // sessões ativas) — ver comentário do ADMIN_SECRET lá em cima.
    // Responde 404 (não 401/403) tanto sem ADMIN_SECRET configurado
    // quanto com senha errada, de propósito: não dá pra distinguir de
    // fora "rota não existe" de "senha errada".
    if (pathname === "/api/admin/users") {
      if (!isValidAdminSecret(req, searchParams)) return sendJSON(res, 404, { error: "endpoint não encontrado" });
      return sendJSON(res, 200, {
        totalUsers: users.listUsers().length,
        activeSessions: sessions.countActive(),
        users: users.listUsers(),
      });
    }

    // Captura o retrato real de elenco das 3 competições do Modo
    // Técnico (Série A/B/C — ver server/src/captureSnapshot.js) direto
    // por HTTPS, sem precisar de shell nenhum no host. Descoberto na
    // prática que o shell web do Railway não tem como devolver um
    // arquivo pro usuário, e ainda cai (WebSocket) no meio de comandos
    // mais longos — via HTTP comum isso não acontece: mesmo que o
    // cliente desista de esperar a resposta (a captura de 60 times
    // pode levar 1-2 minutos), a captura continua rodando no processo
    // e os arquivos ficam salvos; é só chamar GET /api/admin/snapshot
    // (rota abaixo) de novo depois pra pegar o resultado. Aceita GET
    // além de POST (tecnicamente essa chamada tem efeito colateral —
    // escreve arquivo — então POST seria o correto por convenção REST,
    // mas dado o pedido explícito do usuário de rodar isso só colando a
    // URL no navegador, sem curl/DevTools, aceitar GET também elimina
    // esse atrito; sem risco real, é uma ação admin-only, idempotente
    // na prática (só sobrescreve os mesmos 3 arquivos) e sem nenhum
    // efeito no resto do app.
    if (pathname === "/api/admin/snapshot-capture" && (req.method === "GET" || req.method === "POST")) {
      if (!isValidAdminSecret(req, searchParams)) return sendJSON(res, 404, { error: "endpoint não encontrado" });
      try {
        const summary = await captureSnapshot.captureAllCompetitions();
        return sendJSON(res, 200, { ok: true, summary });
      } catch (err) {
        return sendJSON(res, 500, { ok: false, error: err.message });
      }
    }

    // Baixa um dos 3 arquivos gerados pela captura acima
    // (?file=brasileirao|serie_b|serie_c) — Content-Disposition faz o
    // navegador baixar o arquivo direto, sem precisar copiar/colar
    // texto nenhum de dentro de um terminal.
    //
    // AJUSTE (pedido do usuário: "está dando timeout, melhor fazer 3
    // chamadas (1 por divisão) que já rode o comando e o arquivo a ser
    // salvo") — capturar as 3 competições numa chamada só
    // (/snapshot-capture acima) demora o bastante pra estourar timeout
    // em alguns hosts/navegadores. Com ?capture=1, esta MESMA rota
    // primeiro captura só ESSA competição (~20 times, bem mais rápido)
    // e já devolve o arquivo baixado em seguida — 3 URLs, uma por
    // divisão, cada uma fazendo captura+download juntos numa chamada
    // só. Sem o parâmetro, continua só servindo o que já estiver salvo
    // (útil pra baixar de novo sem gastar cota da API à toa).
    if (pathname === "/api/admin/snapshot") {
      if (!isValidAdminSecret(req, searchParams)) return sendJSON(res, 404, { error: "endpoint não encontrado" });
      const id = searchParams.get("file");
      if (!captureSnapshot.COMPETITION_IDS.includes(id)) {
        return sendJSON(res, 400, { error: `file precisa ser um de: ${captureSnapshot.COMPETITION_IDS.join(", ")}` });
      }
      if (searchParams.get("capture")) {
        try {
          await captureSnapshot.captureOneCompetition(id);
        } catch (err) {
          return sendJSON(res, 500, { ok: false, error: err.message });
        }
      }
      const fileName = `snapshot-${id}.json`;
      const filePath = path.join(captureSnapshot.OUT_DIR, fileName);
      if (!fs.existsSync(filePath)) {
        return sendJSON(res, 404, { error: "ainda não capturado nesse host -- acrescente &capture=1 na URL, ou chame /api/admin/snapshot-capture primeiro" });
      }
      res.writeHead(200, {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-store",
      });
      return res.end(fs.readFileSync(filePath));
    }

    // ================= Área administrativa (/admin) — rotas =================
    // Bootstrap: promove uma conta JÁ CADASTRADA (login normal, e-mail/
    // senha de sempre) pro papel de admin. Protegida por ADMIN_SECRET
    // (não por login — ver AUTH_EXEMPT_PATHS) porque é literalmente a
    // rota que CRIA o primeiro admin, não dava pra exigir já ser admin
    // pra chamar ela. Depois de promovida, a conta usa login normal +
    // o guard de role logo acima em tudo mais — o secret não serve
    // pra mais nada relacionado a essa conta a partir daí.
    if (pathname === "/api/adminpanel/promote" && req.method === "POST") {
      if (!isValidAdminSecret(req, searchParams)) return sendJSON(res, 404, { error: "endpoint não encontrado" });
      const body = await readBody(req);
      const email = users.normalizeEmail(body.email);
      if (!email) return sendJSON(res, 400, { error: "E-mail é obrigatório." });
      const user = users.findByEmail(email);
      if (!user) return sendJSON(res, 404, { error: "Não existe conta com esse e-mail — cadastre a conta normal primeiro (mesmo cadastro de sempre), depois promova." });
      users.updateUser(user.id, { role: "admin" });
      return sendJSON(res, 200, { ok: true, email: user.email });
    }

    // Resumo pra tela inicial de /admin: contagem de usuários por
    // plano, sessões ativas, receita (all-time + mês corrente) e
    // status de cada integração — tudo num request só, pra tela abrir
    // rápido.
    if (pathname === "/api/adminpanel/overview") {
      const allUsers = users.listUsers();
      const byPlan = {};
      allUsers.forEach((u) => { byPlan[u.plan] = (byPlan[u.plan] || 0) + 1; });
      return sendJSON(res, 200, {
        users: { total: allUsers.length, byPlan, activeSessions: sessions.countActive() },
        revenue: paymentsLedger.summary(),
        integrations: {
          dataProvider: {
            name: dataProvider.ACTIVE_PROVIDER_NAME,
            hasCredential: dataProvider.hasCredential(),
            mode: APP_MODE,
            liveModeEnabled: liveModeEnabled(),
          },
          mercadoPago: { configured: !!process.env.MERCADOPAGO_ACCESS_TOKEN },
          adsense: {
            configured: !!(ADSENSE_CLIENT_ID && ADSENSE_AD_SLOT_FREEMIUM_MODAL),
            clientId: ADSENSE_CLIENT_ID || null,
          },
          epg: { url: (process.env.EPG_URL || "").trim() || "https://www.open-epg.com/files/brazil1.xml (padrão)" },
          newsRss: { url: (process.env.NEWS_RSS_URL || "").trim() || null },
        },
      });
    }

    // Tráfego/sucesso/falha da Sportmonks e do EPG — pedido pelo
    // usuário pra acompanhar as 2 integrações que mais dependem de
    // fonte externa instável (Sportmonks é comercial mas ainda assim
    // cai às vezes; EPG é fonte comunitária best-effort de propósito,
    // ver aviso no topo de epgSource.js). Métricas SÓ EM MEMÓRIA
    // (zeram a cada restart/deploy do Railway) — não é histórico
    // permanente tipo Receita, é "o que está acontecendo agora/desde
    // o último boot", que já é o que interessa pra diagnosticar
    // tráfego ao vivo. dataProvider ativo diferente de "sportmonks"
    // não é erro nenhum aqui — as métricas simplesmente ficam
    // zeradas, porque nenhuma chamada foi feita mesmo.
    if (pathname === "/api/adminpanel/integrations") {
      return sendJSON(res, 200, {
        activeProvider: dataProvider.ACTIVE_PROVIDER_NAME,
        sportmonks: sportmonksClient.getStats(),
        epg: getEpgStats(),
      });
    }

    // Comportamento do cliente — funil de login (% que passa da tela
    // de login/cadastro pra dentro do app de verdade) + páginas mais
    // navegadas nos últimos 30 dias — pedido pelo usuário. Ver
    // server/src/analytics.js pra como os eventos são gravados
    // (POST /api/track, disparado pelo front-end).
    if (pathname === "/api/adminpanel/analytics") {
      return sendJSON(res, 200, {
        funnel: analytics.funnel(),
        pageViews: analytics.pageViews(30 * 24 * 60 * 60 * 1000),
      });
    }

    // Edição de conteúdo — /admin > Conteúdo, 1ª versão só dos cards de
    // plano (ver server/src/contentStore.js pro porquê do escopo e o
    // aviso de persistência efêmera). Devolve o padrão do código (pra
    // mostrar como placeholder de "o que aparece se deixar em branco")
    // junto com o override atual (se tiver algum) — a tela de admin
    // pré-preenche os campos com o override, nunca com o padrão.
    if (pathname === "/api/adminpanel/content/plans") {
      return sendJSON(res, 200, {
        plans: Object.values(supportPlans.PLANS).map((base) => ({
          id: base.id,
          price: base.price,
          defaults: { title: base.title, tagline: base.tagline, features: base.features },
          override: contentStore.getPlanOverride(base.id) || {},
        })),
      });
    }
    // Salva o override de UM plano — o formulário sempre manda os 4
    // campos (title/tagline/features/imageUrl), campo vazio vira "sem
    // override nesse campo" (volta pro padrão do código) — ver
    // setPlanOverride em contentStore.js. NUNCA aceita "price" aqui
    // (nem o form manda) — preço continua só em supportPlans.js/
    // variável de ambiente, de propósito.
    const contentPlanMatch = pathname.match(/^\/api\/adminpanel\/content\/plans\/([^/]+)$/);
    if (contentPlanMatch && req.method === "POST") {
      const planId = contentPlanMatch[1];
      if (!supportPlans.PLANS[planId]) return sendJSON(res, 404, { error: "Plano não encontrado." });
      const body = await readBody(req);
      const features = typeof body.features === "string"
        ? body.features.split("\n").map((s) => s.trim()).filter(Boolean)
        : (Array.isArray(body.features) ? body.features : []);
      const saved = contentStore.setPlanOverride(planId, {
        title: body.title, tagline: body.tagline, features, imageUrl: body.imageUrl,
      });
      return sendJSON(res, 200, { ok: true, override: saved || {}, plan: supportPlans.getPlan(planId) });
    }

    // Lista completa de usuários (mesmos campos de users.listUsers(),
    // já com a contagem de sessões ativas de cada um) — a tabela de
    // usuários em /admin filtra/busca do lado do cliente, o volume de
    // contas desse app não justifica paginação/busca no servidor.
    if (pathname === "/api/adminpanel/users") {
      const activeByUser = sessions.countActiveByUser();
      const list = users.listUsers().map((u) => ({ ...u, activeSessions: activeByUser[u.id] || 0 }));
      return sendJSON(res, 200, { users: list });
    }

    // Força logout de UM usuário (derruba todas as sessões ativas
    // dele) — ex.: suspeita de conta comprometida, ou só forçar
    // re-login depois de uma troca manual de plano feita abaixo.
    const adminLogoutMatch = pathname.match(/^\/api\/adminpanel\/users\/([^/]+)\/logout$/);
    if (adminLogoutMatch && req.method === "POST") {
      const target = users.findById(adminLogoutMatch[1]);
      if (!target) return sendJSON(res, 404, { error: "Usuário não encontrado." });
      const n = sessions.destroyAllForUser(target.id);
      return sendJSON(res, 200, { ok: true, sessionsRevoked: n });
    }

    // Troca manual de plano/status — pra suporte (ex.: cortesia,
    // corrigir um pagamento que travou em pending_payment, rebaixar
    // conta problemática). NÃO passa pelo Mercado Pago nem gera
    // registro na Receita (só pagamento de verdade, confirmado pelo
    // webhook, entra no ledger — ver paymentsLedger.js) — é só um
    // ajuste direto no estado da conta.
    const adminPlanMatch = pathname.match(/^\/api\/adminpanel\/users\/([^/]+)\/plan$/);
    if (adminPlanMatch && req.method === "POST") {
      const target = users.findById(adminPlanMatch[1]);
      if (!target) return sendJSON(res, 404, { error: "Usuário não encontrado." });
      const body = await readBody(req);
      const plan = String(body.plan || "").trim();
      const planStatus = String(body.planStatus || "").trim();
      if (!supportPlans.getPlan(plan)) return sendJSON(res, 400, { error: "Plano inválido." });
      if (!["active", "pending_payment", "checkout_error"].includes(planStatus)) return sendJSON(res, 400, { error: "Status de plano inválido." });
      const updated = users.updateUser(target.id, { plan, planStatus, pendingPlan: null });
      return sendJSON(res, 200, { ok: true, user: users.publicUser(updated) });
    }

    // Receita: pagamentos aprovados, tentativas NÃO aprovadas (recusa/
    // cancelamento/pendente/etc. — ver AJUSTE em paymentsLedger.js) e
    // abandono de checkout (conta paga que nunca chegou a tentar pagar
    // nenhuma vez — o Mercado Pago não avisa isso, é inferido aqui:
    // plano pago + ainda não ativa + nunca teve payment nenhum, só o
    // link de checkout criado no cadastro). Não cobre abandono de
    // UPGRADE (troca de plano de quem já é assinante ativo) —
    // pendingPreferenceId existe pra isso mas ainda não tem essa
    // mineração aqui, é um caso bem mais raro/de menor risco que
    // abandono no cadastro pago em si.
    if (pathname === "/api/adminpanel/revenue") {
      const allEvents = paymentsLedger.listAll();
      const payments = allEvents.filter((e) => (e.status || "approved") === "approved");
      const attempts = allEvents.filter((e) => (e.status || "approved") !== "approved");
      const abandoned = users.listUsers()
        .filter((u) => u.plan !== "freemium" && u.planStatus !== "active" && !u.paymentId && u.preferenceId)
        .map((u) => ({ id: u.id, name: u.name, email: u.email, plan: u.plan, planStatus: u.planStatus, createdAt: u.createdAt, updatedAt: u.updatedAt }));
      return sendJSON(res, 200, { summary: paymentsLedger.summary(), payments, attempts, abandoned });
    }

    if (pathname.startsWith("/api/")) {
      return sendJSON(res, 404, { error: "endpoint não encontrado" });
    }

    return serveStatic(req, res);
  } catch (err) {
    return handleError(res, err);
  }
});

// Performance (pedido do usuário: "o jogo está lento") — careerStore/
// sessions/users/analytics/leaderboard/contentStore agora escrevem em
// disco de forma assíncrona e DEBOUNCED (ver debouncedPersist.js), em
// vez de bloquear cada requisição com um fs.writeFileSync síncrono do
// arquivo inteiro. Isso abre uma janela pequena (até DEBOUNCE_MS) onde
// uma mudança já confirmada pro cliente ainda não foi de fato gravada
// no disco — nos 2 sinais de desligamento normal (deploy, restart
// manual), descarrega tudo que ainda está pendente ANTES de soltar a
// porta, então um desligamento gracioso nunca perde a última mudança.
async function iniciarPersistencia() {
  if (!db.bancoConfigurado()) { console.log("[persistencia] sem DATABASE_URL — contas, sessões e carreiras em arquivo (server/data)."); return; }
  const t0 = Date.now();
  let r;
  try {
    r = await persistencia.iniciar();
  } catch (err) {
    console.error(err.message || err);
    console.error("[persistencia] o servidor NÃO vai subir: o banco não ficou pronto (dados intactos nos arquivos).");
    process.exit(1);
  }
  const linha = Object.entries(r).map(([nome, x]) => `${nome}: ${x.carregados} no banco${x.copiadosDoArquivo != null ? ` (${x.copiadosDoArquivo} copiados do arquivo e conferidos)` : ""}${x.aviso ? ` [${x.aviso}]` : ""}`).join("; ");
  console.log(`[persistencia] Postgres pronto em ${Date.now() - t0}ms — ${linha}.`);
}

function gracefulShutdown(signal) {
  console.log(`\n[server] ${signal} recebido — descarregando saves pendentes antes de sair...`);
  flushAllSync();
  // Plano Postgres: com o banco, espera as gravações pendentes (por registro).
  persistencia.descarregarTudo()
    .catch((err) => console.error("[server] falha ao descarregar no banco:", err.message))
    .finally(() => server.close(() => process.exit(0)));
  // Se algo travar o close (conexão pendurada), não fica esperando pra
  // sempre — o flush já rodou, é o que importa de verdade.
  setTimeout(() => process.exit(0), 3000).unref();
}
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// Plano Postgres (08/11): com DATABASE_URL, contas, sessões e carreiras
// vêm do banco (tabelas criadas e cópia conferida dos arquivos na primeira
// vez) ANTES de qualquer requisição. Se não der, o servidor não sobe:
// melhor parado do que com dados pela metade.
iniciarPersistencia()
  .then(() => bootstrapDefaultAdmin())
  .catch((err) => console.error("[bootstrap] falha ao criar/promover admin padrão:", err.message))
  .finally(() => {
    server.listen(PORT, () => {
      console.log(`\n⚽  Brasileirão 2026 rodando em http://localhost:${PORT}`);
      console.log(`   Fornecedor de dados ativo: ${dataProvider.ACTIVE_PROVIDER_NAME}`);
      console.log(dataProvider.hasCredential()
        ? `   Credencial configurada — modo ao vivo disponível.`
        : `   Sem credencial configurada pra esse fornecedor — o site usará dados de exemplo.\n   Copie .env.example para .env e configure a credencial (se esse fornecedor precisar de uma) para ativar dados reais.`);
      // Log explícito do que a variável de ambiente realmente chegou (ou
      // não) no processo — se o valor configurado no host não bater com o
      // que aparece aqui, o problema é no nome/escopo da variável no
      // painel do host (Railway etc.), não no código.
      console.log(`   APP_MODE recebido: ${JSON.stringify(process.env.APP_MODE ?? null)} → modo efetivo: "${APP_MODE}"`);
      console.log(push.isEnabled()
        ? `   Notificações push: ativas (lembrete de streak às 20h, horário de Brasília).`
        : `   Notificações push: desativadas (faltam VAPID_PUBLIC_KEY/VAPID_PRIVATE_KEY no .env).`);
      push.startStreakReminderScheduler();
    });
  });
