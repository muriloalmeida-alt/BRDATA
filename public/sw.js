/* ===================================================================
   SERVICE WORKER — deixa o BR Data instalável (PWA) e funcionando
   parcialmente offline.
   -------------------------------------------------------------------
   Estratégia:
   - "App shell" (HTML/CSS/JS/ícones): NETWORK-FIRST — toda vez que o
     visitante está online, busca a versão atual direto do servidor
     (com cache:"no-store", ignorando até o cache HTTP nativo do
     navegador) e só cai pro que estiver salvo em cache se a rede
     falhar (offline). Isso existe pra o app SEMPRE abrir com o deploy
     mais recente pra quem está online, sem exigir um 2º reload nem um
     clique em "atualizar" — só entra em jogo o que está em cache
     quando não há internet nenhuma.
   - /api/*: mesma ideia (network-first), já era assim antes.
   - Qualquer outra origem (fontes do Google, etc.): não intercepta,
     deixa o navegador cuidar do jeito normal dele.

   AJUSTE (29/08/2026, pedido do usuário: "Todo deploy novo estou com
   problema de cache no navegador"): a estratégia ANTERIOR pro app
   shell era "stale-while-revalidate" (responde na hora com o que já
   tava em cache, atualiza em segundo plano só pra PRÓXIMA visita) —
   ou seja, depois de todo deploy, o primeiro carregamento de quem já
   tinha o site aberto/instalado SEMPRE vinha da versão antiga, e só
   ficava em dia depois de um 2º carregamento (ou de esperar o aviso
   "nova versão disponível" e clicar em atualizar). Reportado
   repetidamente como "problema de cache a cada deploy" -- histórico
   de vários BUMPs manuais de CACHE_NAME abaixo (removidos deste
   comentário, mas seguem no histórico do git) tentando contornar o
   sintoma sem resolver a causa. Network-first resolve a causa: com
   internet, a versão nova aparece JÁ NO PRIMEIRO carregamento depois
   do deploy, sem esperar nada.

   CACHE_NAME não precisa mais ser bumpado manualmente a cada deploy
   (era o processo antigo, documentado nas versões anteriores deste
   arquivo) — o servidor substitui "__DEPLOY_VERSION__" abaixo por um
   valor calculado no boot do processo (ver DEPLOY_VERSION em
   server.js) toda vez que serve este arquivo, então cada novo deploy
   (que reinicia o processo no Railway) já gera um nome de cache novo
   sozinho — isso só importa pro fallback OFFLINE (o "activate" abaixo
   limpa o cache antigo), já que a estratégia network-first acima nem
   depende do cache pra quem está online. */
const CACHE_NAME = "brdata-shell-__DEPLOY_VERSION__";
// OFFLINE-001 (13/11/2026): v2 — o cache v1 guardava respostas PRIVADAS
// (/api/auth/me, /api/career...) por endereço, não por conta; o "activate"
// apaga o v1. A carreira offline mora no repositório do aparelho
// (IndexedDB, js/motor/repositorio.js), separada por conta.
const API_CACHE_NAME = "brdata-api-v2";

// Carreira 2.0 (fase 11, a raiz do app instalado): JS/CSS do build da v2,
// com hash no nome — o servidor troca o comentário abaixo pela lista lida
// de public/carreira/index.html (ver serveStatic em server.js), para a tela
// abrir offline já na 1ª vez.
const V2_ASSETS = /*__V2_ASSETS__*/[];

const APP_SHELL = [
  ...V2_ASSETS,
  "/",            // desde a fase 11, a Carreira 2.0 (a raiz abre a v2)
  "/brasileirao", // o site do Brasileirão (index.html, servido pelo servidor)
  "/index.html",
  "/manifest.json",
  "/css/style.css",
  "/js/qrcode-lib.js",
  "/js/data.js",
  "/js/engine.js",
  "/js/liveData.js",
  "/js/affiliates.js",
  "/js/app.js",
  "/img/logo.png",
  "/img/cbf-logo.png",
  "/img/icons/icon-192.png",
  "/img/icons/icon-512.png",
  // Modo Técnico (carreira.html/carreira.js) — item 9 da lista de
  // melhorias ("Cache offline do Modo Técnico"): antes desta lista, só
  // os arquivos do site principal (acima) entravam em cache na
  // instalação do service worker; carreira.html/carreira.js só
  // ficavam disponíveis offline DEPOIS de uma 1ª visita online (o
  // network-first acima só cacheia o que é de fato requisitado). Pra
  // quem instala o app já direto pelo Modo Técnico (manifest-
  // treinador.json, ver carreira.html) e depois perde a conexão sem
  // nunca ter aberto o site principal, o app shell abaixo garante que
  // a tela abre mesmo assim — dados de carreira (fetch/api) continuam
  // exigindo rede na 1ª vez, como já era.
  // Fase 11: /carreira.html virou redirecionamento para "/" (já acima).
  // Etapa G2d: carreira.js saiu do shell (nenhuma página do app o carrega
  // mais; a v2 abre o motor como módulo, /js/motor/v2.js).
  // Fase 12: núcleo do motor (a v2 importa estes módulos).
  "/js/motor/partida.js",
  "/js/motor/tabela.js",
  "/js/motor/calendario.js",
  "/js/motor/rodada.js",
  "/js/motor/financas.js",
  "/js/motor/treino.js",
  "/js/motor/mercado.js",
  "/js/motor/temporada.js",
  "/js/motor/camisas.js",
  "/js/motor/destaques.js",
  "/js/motor/estado.js",
  "/js/motor/eventos.js",
  "/js/motor/registro.js",
  "/js/motor/texto.js",
  "/js/motor/semana.js",
  "/js/motor/treinoindividual.js",
  "/js/motor/taticafases.js",
  "/js/motor/promessas.js",
  "/js/motor/bastidores.js",
  "/js/motor/ocorrencias.js",
  "/js/motor/diario.js",
  "/js/motor/dia.js",
  "/js/motor/atributos.js",
  "/js/motor/fechamento.js",
  "/js/motor/aovivo.js",
  "/js/motor/posjogo.js",
  "/js/motor/clube.js",
  "/js/motor/virada.js",
  "/js/motor/ponte.js",
  "/js/motor/jogo.js",
  "/js/motor/carga.js",
  "/js/motor/escalacao.js",
  "/js/motor/negociacao.js",
  "/js/motor/repositorio.js",
  // MUNDO-001: a carreira nos países do mundo.
  "/js/motor/desempate.js",
  "/js/motor/relogio.js",
  "/js/motor/fases.js",
  "/js/motor/formatos.js",
  "/js/motor/viradapais.js",
  "/js/motor/mundoleve.js",
  "/js/motor/continental.js",
  "/js/motor/uefa.js",
  "/js/motor/copasmundo.js",
  "/js/motor/copasuefa.js",
  "/js/motor/mundoconfig.js",
  "/js/motor/calendariomundo.js",
  "/js/motor/carreiramundo.js",
  "/js/motor/copasvista.js",
  // OFFLINE-001: fontes da Carreira (Barlow), sem Google Fonts.
  "/fonts/barlow.css",
  "/fonts/barlow-latin-400-normal.woff2",
  "/fonts/barlow-latin-500-normal.woff2",
  "/fonts/barlow-latin-600-normal.woff2",
  "/fonts/barlow-condensed-latin-500-normal.woff2",
  "/fonts/barlow-condensed-latin-600-normal.woff2",
  "/fonts/barlow-condensed-latin-700-normal.woff2",
  "/fonts/barlow-condensed-latin-700-italic.woff2",
  "/fonts/barlow-condensed-latin-800-italic.woff2",
  // AUDITORIA-TELAS-006: Inter, a fonte de texto do TL Manager.
  "/fonts/inter.css",
  "/fonts/inter-latin-400-normal.woff2",
  "/fonts/inter-latin-500-normal.woff2",
  "/fonts/inter-latin-600-normal.woff2",
  "/fonts/inter-latin-700-normal.woff2",
  // VISUAL-001: Saira Condensed (ação) e Inter Tight (texto).
  "/fonts/saira-condensed.css",
  "/fonts/saira-condensed-latin-600-normal.woff2",
  "/fonts/saira-condensed-latin-700-normal.woff2",
  "/fonts/saira-condensed-latin-800-normal.woff2",
  "/fonts/inter-tight.css",
  "/fonts/inter-tight-latin-400-normal.woff2",
  "/fonts/inter-tight-latin-500-normal.woff2",
  "/fonts/inter-tight-latin-600-normal.woff2",
  "/fonts/inter-tight-latin-700-normal.woff2",
  // Etapa G2c: a v2 abre o motor como módulo por este hospedeiro (com o
  // /js/data.js, já acima), sem a página escondida.
  "/js/motor/v2.js",
  "/manifest-treinador.json",
  "/img/brand-icon.png",
  "/img/icons/apple-touch-icon.png",
  "/img/icons/favicon-16.png",
  "/img/icons/favicon-32.png",
  "/img/icons/icon-maskable-192.png",
  "/img/icons/icon-maskable-512.png",
  // Touchline (25/11/2026): a marca do jogo (logo, "T" do cabeçalho e ícones do app).
  "/img/touchline/logo-completa.webp",
  "/img/touchline/marca-t.webp",
  "/img/touchline/apple-touch-icon.png",
  "/img/touchline/favicon-16.png",
  "/img/touchline/favicon-32.png",
  "/img/touchline/favicon-48.png",
  "/img/touchline/icon-192.png",
  "/img/touchline/icon-512.png",
  "/img/touchline/icon-maskable-192.png",
  "/img/touchline/icon-maskable-512.png",
  // BRDATA 2048 (GAME-2048-001) — página standalone para WebView; entra no
  // app shell para funcionar offline desde a instalação. css/m3-tokens.css
  // também é usado por carreira.html.
  "/css/m3-tokens.css",
  // Redesign capítulos 1–7 — estilos e cenas da splash/login (abrem
  // offline desde a instalação, como o resto do app shell).
  "/css/brdata-redesign.css",
  "/img/redesign/background-navy-clean.svg",
  "/2048.html",
  "/js/game2048/engine.js",
  "/js/game2048/ui.js",
  // ESCUDOS-001: escudos das Séries A, B e C (cópias locais, para abrir
  // offline e sem o site externo). Bloco gerado por scripts/escudos_catalogo.js --gravar.
  /*__ESCUDOS_ABC__*/
  "/img/teams/abc-rn.png",
  "/img/teams/acg_b.png",
  "/img/teams/amazonas-am.png",
  "/img/teams/america-mg.svg",
  "/img/teams/anapolis-go.png",
  "/img/teams/atc_b.png",
  "/img/teams/ava_b.png",
  "/img/teams/bah.svg",
  "/img/teams/barra-sc.png",
  "/img/teams/bot.svg",
  "/img/teams/botafogo-pb.png",
  "/img/teams/bra.svg",
  "/img/teams/brusque-sc.svg",
  "/img/teams/bsp_b.png",
  "/img/teams/cam.svg",
  "/img/teams/cap.svg",
  "/img/teams/caxias-rs.svg",
  "/img/teams/ceara-ce.svg",
  "/img/teams/chapecoense-sc.svg",
  "/img/teams/confianca-se.svg",
  "/img/teams/cor.svg",
  "/img/teams/coritiba-pr.svg",
  "/img/teams/crb_b.png",
  "/img/teams/cri_b.png",
  "/img/teams/cru.svg",
  "/img/teams/csa-al.png",
  "/img/teams/cui.svg",
  "/img/teams/ferroviaria-sp.svg",
  "/img/teams/figueirense-sc.svg",
  "/img/teams/fla.svg",
  "/img/teams/floresta-ce.png",
  "/img/teams/flu.svg",
  "/img/teams/for.svg",
  "/img/teams/goi_b.png",
  "/img/teams/gre.svg",
  "/img/teams/guarani-sp.svg",
  "/img/teams/int.svg",
  "/img/teams/inter-limeira-sp.svg",
  "/img/teams/itabaiana-se.png",
  "/img/teams/ituano-sp.svg",
  "/img/teams/juv.svg",
  "/img/teams/londrina-pr.png",
  "/img/teams/maranhao-ma.png",
  "/img/teams/maringa-pr.png",
  "/img/teams/mirassol-sp.png",
  "/img/teams/nautico-pe.png",
  "/img/teams/nvz_b.png",
  "/img/teams/ope_b.png",
  "/img/teams/pal.svg",
  "/img/teams/paysandu-pa.png",
  "/img/teams/ponte-preta-sp.png",
  "/img/teams/remo-pa.svg",
  "/img/teams/retro-pe.png",
  "/img/teams/san.svg",
  "/img/teams/santa-cruz-pe.svg",
  "/img/teams/sao-bernardo-sp.png",
  "/img/teams/sao.svg",
  "/img/teams/sport-pe.svg",
  "/img/teams/tombense-mg.png",
  "/img/teams/vas.svg",
  "/img/teams/vit.svg",
  "/img/teams/vno_b.png",
  "/img/teams/volta-redonda-rj.svg",
  "/img/teams/ypiranga-rs.png",
  /*__FIM_ESCUDOS_ABC__*/
  // SERIED-001: escudos da Série D (cópias locais, para abrir offline).
  // Bloco gerado por scripts/serie_d_catalogo.js --gravar.
  /*__ESCUDOS_SERIE_D__*/
  "/img/teams/abc-rn.png",
  "/img/teams/aguia-maraba-pa.png",
  "/img/teams/america-rn.svg",
  "/img/teams/aparecidense-go.png",
  "/img/teams/araguaina-to.png",
  "/img/teams/asa-al.png",
  "/img/teams/brasil-pelotas-rs.svg",
  "/img/teams/brasiliense-df.png",
  "/img/teams/cascavel-pr.png",
  "/img/teams/ceilandia-df.png",
  "/img/teams/cianorte-pr.png",
  "/img/teams/csa-al.png",
  "/img/teams/ferroviario-ce.png",
  "/img/teams/gama-df.svg",
  "/img/teams/imperatriz-ma.png",
  "/img/teams/independencia-ac.png",
  "/img/teams/joinville-sc.png",
  "/img/teams/juazeirense-ba.png",
  "/img/teams/luverdense-mt.png",
  "/img/teams/manaus-am.png",
  "/img/teams/mixto-mt.svg",
  "/img/teams/monte-roraima-rr.png",
  "/img/teams/moto-club-ma.png",
  "/img/teams/nacional-am.png",
  "/img/teams/nova-iguacu-rj.png",
  "/img/teams/operario-ms.png",
  "/img/teams/parnahyba-pi.png",
  "/img/teams/porto-velho-ro.png",
  "/img/teams/portuguesa-sp.svg",
  "/img/teams/retro-pe.png",
  "/img/teams/sampaio-correa-ma.png",
  "/img/teams/sao-raimundo-rr.png",
  "/img/teams/sergipe-se.png",
  "/img/teams/sousa-pb.png",
  "/img/teams/tocantinopolis-to.svg",
  "/img/teams/tombense-mg.png",
  "/img/teams/treze-pb.svg",
  "/img/teams/uberlandia-mg.png",
  "/img/teams/vitoria-es.png",
  "/img/teams/xv-piracicaba-sp.png",
  /*__FIM_ESCUDOS_SERIE_D__*/
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      // Sem repetidos: cache.addAll recusa a lista inteira se um endereço
      // aparece duas vezes (ex.: escudo da Série D que também está na C).
      .then((cache) => cache.addAll([...new Set(APP_SHELL)]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME && key !== API_CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    ).then(() => self.clients.claim())
  );
});

function isApiRequest(url) {
  return url.pathname.startsWith("/api/");
}

const PUBLIC_API = [
  /^\/api\/health$/,
  /^\/api\/career\/(teams|standings)(\/|$)/,
  /^\/api\/(competitions|fixtures|livescores|news|standings|teams|broadcast)(\/|$)/,
  /^\/api\/players\/leaders$/,
  /^\/api\/leagues\/search$/,
  /^\/api\/support\/plans$/,
  /^\/api\/push\/vapid-public-key$/,
];
function isPublicApi(url) {
  return PUBLIC_API.some((re) => re.test(url.pathname));
}

// networkFirst genérico — tenta a rede primeiro (cache:"no-store" pra
// nem o cache HTTP nativo do navegador servir uma cópia antiga sem
// perguntar pro servidor) e só cai pro cache dado (offline, ou o
// servidor fora do ar) se a rede falhar de verdade.
async function networkFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const response = await fetch(request, { cache: "no-store" });
    if (response && response.ok) cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    if (cached) return cached;
    throw new Error("offline e sem cache pra essa consulta");
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return; // não intercepta POST/etc.

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // deixa passar (fontes externas etc.)

  // OFFLINE-001: só dados PÚBLICOS da API entram no cache (catálogo de
  // clubes, tabela, site). Conta, sessão, carreira, loja, amigos, ranking e
  // push vão sempre à rede, sem cópia aqui.
  if (isApiRequest(url) && !isPublicApi(url)) return;
  const cacheName = isApiRequest(url) ? API_CACHE_NAME : CACHE_NAME;
  // OFFLINE-001: subrota da Carreira nunca aberta online (ex.: /elenco,
  // /recompensa) abre sem rede com a página do app ("/", pré-carregada); o
  // roteador da v2 mostra a tela certa.
  if (request.mode === "navigate" && !url.pathname.startsWith("/brasileirao")) {
    event.respondWith(networkFirst(request, cacheName).catch(async () => {
      const shell = await caches.match("/");
      if (shell) return shell;
      throw new Error("offline e sem a página do app em cache");
    }));
    return;
  }
  event.respondWith(networkFirst(request, cacheName));
});

/* AJUSTE (notificações push do Modo Técnico, pedido do usuário —
   sugeri como melhoria de retenção e ele confirmou implementar; ver
   server/src/push.js) — handler de "push" (mostra a notificação) +
   "notificationclick" (foca uma aba já aberta no destino, ou abre uma
   nova). Só o Modo Técnico assina push por enquanto (o site principal,
   index.html, não usa isso ainda), mas o handler mora neste MESMO
   arquivo porque as duas páginas registram o MESMO service worker
   (mesmo escopo "/") — não dá pra ter 2 workers competindo por ele. */
self.addEventListener("push", (event) => {
  let data = { title: "BR Treinador", body: "Você tem uma novidade no Modo Técnico." };
  try {
    if (event.data) data = { ...data, ...event.data.json() };
  } catch {
    // payload não era JSON (não deveria acontecer, ver push.js) —
    // segue com o texto genérico acima em vez de falhar a notificação.
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/img/icons/icon-192.png",
      badge: "/img/icons/icon-192.png",
      data: { url: data.url || "/" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || "/", self.location.origin);
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((c) => new URL(c.url).pathname === targetUrl.pathname);
      if (existing) return existing.focus();
      return self.clients.openWindow(targetUrl.href);
    })
  );
});
