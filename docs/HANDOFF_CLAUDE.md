HANDOFF_CLAUDE — Demandas vigentes e histórico

As regras de governança deste Handoff estão definidas em
docs/README_HANDOFF.md. Claude deve consultar o README_HANDOFF.md
para conhecer as regras (responsabilidades, fluxo, estados, escopo,
divergências, aprovação) — elas não são repetidas aqui.

⸻

Demandas vigentes

Em 07/12/2026 o Murilo encerrou todas as demandas, menos as do TL Player
(Primeiro Contrato); as encerradas estão no Histórico, abaixo. Demandas
novas entram aqui, acima das do TL Player.

⸻

VISUAL-002 — Sobras da VISUAL-001 (Simular, Passar, nome na comissão)

Status: APROVADO (Murilo, 02/01/2027, "Aprovado"; v13.56.0).
Antes: REVISÃO DO PM NECESSÁRIA (02/01/2027) — código ainda não
commitado.
Antes: EM IMPLEMENTAÇÃO (02/01/2027). Pedido do Murilo: "Pode fazer o 1,
2 e 3", sobre as três sobras listadas ao fechar a VISUAL-001:
1. "Simular" na Escalação: jogar a partida direto até o fim, sem abrir o
   Ao vivo;
2. "Passar" no Mercado: pular para o próximo alvo sem voltar à lista;
3. nome na sugestão da comissão do Treino: o nome curto, não só a
   inicial ("Poupar F. e I.").

Relatório, 02/01/2027:
- 1) Escalação (`screens/Lineup.tsx`): botão secundário "Simular partida"
  sob o CTA, só quando o próximo passo é a partida ("Preparar partida") e
  a escalação não tem pendência. Ele abre `/partida?iniciar=1&simular=1`;
  a Partida (`screens/Match.tsx`) começa o jogo com as mesmas regras do
  "Iniciar partida" e chama o mesmo "Pular para o fim". Enquanto o motor
  simula, a tela mostra "Simulando a partida…" e só depois o Resultado;
  o pós-jogo (coletiva, etc.) segue igual. Se o motor recusar (fora do dia
  do jogo, escalação com pendência), aparece a mesma mensagem de hoje.
- 2) Mercado (`screens/Market.tsx`): a lista guarda a ordem que está na
  tela (com os filtros e a ordenação); no alvo, "Passar · próximo alvo"
  abre o seguinte, pulando quem saiu do save. A troca substitui a entrada
  do histórico: "Voltar ao mercado" volta à lista. Aberto fora da lista
  (clube, ficha, link direto) ou no último da lista, o botão não aparece.
  Atletas da vitrine (clube ainda fora do save) ficam fora do "Passar".
  Domínio com teste: `nextTarget` em `domain/market.ts`.
- 3) Treino (`screens/Training.tsx`): "Poupar I. Santos e B. Costa e mais
  1", com o nome curto de sempre (inicial e sobrenome).
- Nenhuma regra do jogo mudou; sem campo novo no save.
- Testes: tsc; v2 `npm test` 255/255; build; verificação da tela antiga;
  e2e novo `test_v2_visual_sobras` 5/5; 20 e2e de escalação, partida,
  pausa, substituição, mercado, treino e das etapas visuais, todos
  passando; suíte completa 267/267.
- Evidência: `docs/carreira-v2/visual-001/evidencias/sobras_*.png`.

⸻

SUBST-FIFA-001 — Substituições durante o jogo pela Regra 3 da IFAB/FIFA

Status: APROVADO (Murilo, 31/12/2026, "aprovado"; v13.47.0).
Antes: REVISÃO DO PM NECESSÁRIA (31/12/2026).
Antes: PRONTO PARA IMPLEMENTAÇÃO (31/12/2026). Pedido do Murilo: "Revise
as substituições durante o jogo respeitando as regras da Fifa". Respostas
de 31/12/2026:
- 3 paradas: regra estrita;
- concussão: não por agora;
- banco: manter 11.

Diagnóstico (motor, aovivo.js / jogo.js / substituicao.js / fechamento.js):
- G1 Quem sai volta ao banco (`applyLiveSub` põe o atleta de volta em
  `lineup.bench`) e pode entrar de novo no mesmo jogo. A Regra 3 proíbe.
- G2 Só existe o limite de 5 trocas (`MAX_SUBS_PER_MATCH`). Falta o limite
  de 3 paradas durante o jogo, para o técnico e para a CPU.
- Já seguem a regra:
  - expulso não é substituído (a vaga fica vazia);
  - lesionado trocado conta como troca;
  - só entra quem está no banco relacionado;
  - banco de 11 (a FIFA permite até 15, a critério da competição).
- A prorrogação das copas é simulada fora do jogo ao vivo, sem trocas, então
  a troca e a parada extras da prorrogação não se aplicam.

Especificação (chapéu PM):
- Até 5 trocas por jogo, em no máximo 3 paradas durante o jogo:
  - toda troca feita na mesma parada (mesma pausa, mesmo minuto) conta como
    uma parada só;
  - as trocas do intervalo não gastam parada (a partida abre com a bola
    rolando: antes do apito, quem muda o time é a escalação);
  - as trocas forçadas (lesão, novo goleiro) gastam troca e parada.
- Regra estrita: sem parada ou sem troca sobrando, ninguém entra. O
  lesionado sai e o time fica com um a menos. Se o goleiro for expulso, um
  jogador de linha vai para o gol (regras da SUBST-001).
- Quem saiu não volta: o atleta substituído sai do banco da partida e fica
  marcado como substituído até o fim do jogo. A escalação salva volta ao
  normal depois do jogo.
- CPU: as mesmas regras (5 trocas, 3 paradas, sem volta).
- Tela da partida (Pausa e Substituição):
  - mostra "Trocas: X de 5 · Paradas: Y de 3", e "intervalo: não gasta
    parada" quando for o caso;
  - quem saiu aparece como "Substituído" e não pode ser escolhido;
  - sem parada sobrando, o botão explica por que não dá para trocar.
- Comissão: "Pular para o fim" e as trocas automáticas respeitam as mesmas
  regras.
- Saves: os campos novos da partida em andamento são opcionais. Uma partida
  já começada conta as paradas dali em diante.
- Testes: unitário das regras (paradas, intervalo, sem volta, CPU) e e2e
  da tela (contador, substituído bloqueado, 4ª parada recusada, lesão sem
  parada sobrando).
- Fora: concussão, mudança do tamanho do banco e trocas na prorrogação.
Relatório da implementação:
- Motor, substituicao.js:
  - regras novas: `PARADAS_MAX = 3`, `paradaLivre` (intervalo),
    `podeTrocarAgora`, `gastarParada`, `fecharParada`, `foiSubstituido`,
    `marcarSubstituido` e, para a CPU, `cpuPodeTrocarAgora` e
    `cpuGastarParada`;
  - `reservasDisponiveis` deixa de fora quem saiu;
  - `opcoes` informa `semParada`, e sem parada não deixa trocar;
  - o goleiro reserva da CPU (`obrigatoriasDaCpu`) também respeita as paradas.
- aovivo.js:
  - `applyLiveSub` recusa "ja-substituido" e "sem-paradas", gasta a parada
    e marca quem saiu;
  - o bloco fecha a parada quando a bola volta a rolar;
  - a comissão na volta do intervalo não gasta parada.
- jogo.js:
  - `substituir` devolve os motivos com mensagem e não ignora mais a recusa;
  - Retomar e "Começar 2º tempo" fecham a parada;
  - o retomar e pausar interno do comando não fecha, então trocas seguidas
    na mesma pausa contam uma parada só.
- fechamento.js: as trocas da CPU (lesão, cansaço, plano) respeitam as 3
  paradas. As do intervalo (45') não gastam parada.
- carga.js (o que a tela recebe da ponte):
  - `substituicoes.paradas` (usadas, total, livre, aberta, podeTrocar);
  - `substituido: true` no banco;
  - `semParada` na pendência.
  Os campos novos só aparecem com a regra ligada, por causa dos testes de
  equivalência.
- Quem saiu continua no banco da escalação, para a escalação salva voltar
  ao normal depois do jogo. Só fica travado na partida.
- Mudança da especificação: as trocas "antes do apito" não existem como
  caso à parte. A partida abre com a bola rolando, e antes dela quem muda o
  time é a escalação. Só o intervalo é livre.
- v2:
  - a Pausa mostra "X de 5 trocas · Y de 3 paradas", com "no intervalo não
    gasta parada" quando é o caso;
  - sem parada, "Substituir jogador" fica inativo e diz por quê;
  - a tela de troca mostra o contador e "Já saíram e não voltam", e explica
    as recusas novas;
  - a substituição obrigatória diz "As 3 paradas para substituição já foram
    usadas" e oferece só sair sem troca, ou um de linha no gol.
- Saves: os campos novos da partida são opcionais. Uma partida já começada
  conta as paradas dali em diante.
- Testes:
  - novo `tests/unit/test_subst_fifa.js` (9/9): mesma parada, 4ª recusada,
    intervalo, sem volta, lesão e goleiro sem parada, comissão, CPU e regra
    desligada;
  - novo `tests/e2e/test_v2_subst_fifa.js` (7/7): tela, ponte e 360 px;
  - `match.test.ts` da v2, com caso novo;
  - `test_motor_substituicao` 12/12;
  - v2: 237 testes, tsc e build.
  - suíte completa: 256/258. `test_v2_expulsao` esperava o contador
    antigo ("X de 5"); a expectativa foi atualizada para o texto novo e o
    teste passa. `test_v2_dia` (avançar um dia na Início, não usa
    substituição) falha de forma intermitente também sem esta mudança:
    3 de 4 rodadas falharam no código do main. Fica registrado à parte.
- Riscos:
  - a CPU vai trocar menos, porque o cansaço e o plano dos 75' agora
    disputam as 3 paradas;
  - quem usar as 3 paradas cedo pode ficar com um a menos numa lesão
    tardia. É a regra estrita escolhida.

⸻

Decisões do Murilo (28/12/2026) sobre os pontos em aberto. Ele respondeu
às perguntas sobre os itens deixados pelos relatórios aprovados:
- "Pedir mais orçamento": virar verba → ECON-003.
- Riscos: só a simulação de 10 temporadas vira demanda agora → ECON-004.
  O tamanho do save e o elenco esvaziado (PRE-09) ficam para depois.
- Ajustes: resumo da semana no domingo, coletiva em 1 toque, posição na
  substituição e resumo da notícia → AJUSTES-007 (a até d).
- Sair da conta: com confirmação → AJUSTES-007 (e).
Ordem de entrega: ECON-003, AJUSTES-007, ECON-004. Cada uma tem o seu
relatório e a sua aprovação.

⸻

ECON-003 — "Pedir mais orçamento" vira verba da diretoria (economia v7)

Status: APROVADO (Murilo, 30/12/2026, "Aprovado"; v13.46.0).
Antes: REVISÃO DO PM NECESSÁRIA (28/12/2026).
Antes: PRONTO PARA IMPLEMENTAÇÃO (28/12/2026). Decisão do Murilo: "Virar
verba". Veio do risco 1 da ECON-002.
Especificação (chapéu PM):
- Na economia v7, quando a diretoria aprova o pedido:
  - o teto salarial sobe pelo mesmo aumento de hoje;
  - o que hoje entra no caixa (3× o aumento) vira verba autorizada para
    contratações nesta temporada (`economia.autorizacao.compras`);
  - o aumento do teto entra em `autorizacao.folhaMensal`;
  - o caixa não muda, e nenhum lançamento "diretoria" vai para o extrato.
- A regra de aprovar ou negar continua como está: posição na tabela,
  sorteio e espera de 4 rodadas.
- Carreiras de antes da v7 seguem como estão, com o dinheiro entrando no caixa.
- Tela (Diretoria → Orçamento da diretoria): a resposta aprovada mostra
  "Teto salarial +X" e "Verba para contratações +Y", e avisa que o caixa
  não muda. O texto da resposta no motor diz o mesmo.
- A ponte devolve `aporte: 0` e `verbaCompras` na v7.
- Anti-exploit: a verba não cria dinheiro, porque toda compra continua
  passando pela avaliação (caixa, reserva e projeção). A espera de 4
  rodadas segue.
- Testes: `test_board.js` passo 1 (v7: caixa igual, verba +3×, sem
  lançamento) e um caso v6 sem navegador; `test_economia_v7`.
Relatório da implementação:
- Motor (clube.js, `boardRequest`): na economia v7, um pedido aprovado
  soma o aumento ao teto e a `autorizacao.folhaMensal`, e soma 3× o aumento
  a `autorizacao.compras`. Nada entra no caixa e o extrato não ganha
  lançamento. A resposta diz "verba para contratações +Y (o caixa não muda)".
  Na v6 e antes, segue como era. A regra de aprovar ou negar não mudou.
- A verba soma com a da tela Verba da diretoria e vale até a virada, como
  ela. O orçamento de transferências de Finanças já conta essa verba
  (`autorizadoCompras`).
- Ponte (`pedirOrcamento`): devolve `aporte: 0` e `verbaCompras` na v7.
- v2 (Diretoria → Orçamento da diretoria): a resposta aprovada mostra
  "Teto salarial" e "Verba para contratações", e avisa que o caixa não muda.
- Saves: nada novo. Usa a `economia.autorizacao` da ECON-002.
- Testes: `test_board.js` passo 1 reescrito (v7: caixa e extrato iguais,
  verba +3× e folha +1× o aumento, tela com a verba) e passo 6 novo (v6:
  caixa +3×, com lançamento). Rodei também test_board_goals,
  test_economia_v7_ponte, test_v2_verba e test_v2_jogos_mais, além de
  tsc, 236 testes da v2 e o build.
- Suíte completa: 255/256. A falha foi o `test_v2_subst_obrigatoria`, a
  mesma do CI do PR #231. Causa: o teste esperava 1 e depois 2
  substituições em valor absoluto. Quando uma lesão de verdade acontece
  antes dos 15', a troca já gasta uma substituição antes do teste começar.
  Corrigido no teste, que agora conta a partir do número que encontra.
  Passou 3 vezes seguidas. O jogo não tem defeito aqui.
- Risco: o aumento do teto continua sendo uma porcentagem do teto atual
  (30–70% na briga pelo título ou contra o rebaixamento). Pedidos seguidos,
  a cada 4 rodadas, fazem o teto crescer bastante. A verba não cria
  dinheiro, porque cada contratação passa pelo caixa e pela reserva, mas o
  teto alto deixa a folha subir até onde o caixa aguenta. A regra de
  aprovação é a mesma de antes, e isso fica para a ECON-004 medir.

⸻

AJUSTES-007 — Pontos em aberto de telas e notícias

Status: APROVADO (Murilo, 31/12/2026, "Aprovado"; v13.48.0).
Antes: REVISÃO DO PM NECESSÁRIA (31/12/2026).
Antes: EM IMPLEMENTAÇÃO (31/12/2026, Murilo: "Pode seguir").
Antes: PRONTO PARA IMPLEMENTAÇÃO (28/12/2026). Decisões do Murilo, de
28/12/2026.
(a) Resumo da semana no domingo (TL-117): o domingo traz de volta a tela
    /semana como resumo da semana que fecha (jogos, resultados, treino,
    moral, finanças e notícias da semana). Ela abre pela Home no domingo e
    vale também para quem já está no domingo, em save antigo.
(b) Coletiva em 1 toque (TL-032): escolher a resposta já avança; o efeito
    da resposta aparece como aviso na etapa seguinte do pós-jogo.
(c) Posição na substituição: a tela de substituição durante a partida
    mostra a posição específica de cada atleta (LD, VOL, CA…) no lugar do
    setor. A ponte da partida passa a mandar a posição.
(d) Resumo da notícia: o motor guarda um resumo curto e real de cada
    notícia, montado com os dados do fato. A notícia aberta mostra esse
    resumo; as notícias antigas, sem resumo, seguem como hoje.
(e) Sair da conta (TL-018): "Sair" abre a folha "Sair da conta?", com
    Sair e Cancelar.
Relatório da implementação:
- (a) Resumo da semana no domingo (TL-117):
  - novo `carreira-v2/src/domain/weekreview.ts`, lido só do save: o seu
    jogo e os resultados da rodada da semana (o seu primeiro), o plano de
    treino e a decisão de treino do diário, a moral (média e quem está
    abaixo de 35), as entradas e saídas da rodada e o caixa, e as
    notícias da semana (segunda a domingo, as suas primeiro);
  - no domingo, a Início mostra "Ver resumo da semana", que abre /semana
    com a tela nova; nos outros dias, o atalho não aparece;
  - antes do jogo de domingo, a tela diz "O jogo da rodada N é hoje";
  - save antigo já no domingo funciona, porque nada novo é gravado;
  - o resumo de quando a semana fecha no avanço ("Semana concluída")
    continua como era.
- (b) Coletiva em 1 toque (TL-032): tocar na resposta grava e já avança.
  O efeito ("Reputação +1 · Moral do elenco +3") aparece como aviso
  "Coletiva: …" no topo da etapa seguinte do pós-jogo e some na próxima.
  A coletiva avulsa (renovação recusada) não mudou: ela não tem etapa
  seguinte.
- (c) Posição na substituição:
  - a ponte da partida (`carga.ponteJogador`) passa a mandar a posição
    natural do atleta;
  - a tela de troca e a lista "vai para o gol" mostram a sigla (LD, VOL,
    CA…) e, para leitor de tela, o nome da posição;
  - sem posição no save, mostra o setor.
- (d) Resumo da notícia:
  - o motor guarda `resumo` em cada notícia nova da rodada, montado com os
    dados do fato:
    - seu jogo: placar, quem marcou dos dois lados e a posição na tabela;
    - novo líder: pontos e a distância para o 2º;
    - goleada: placar, mando e posição;
    - zebra e empate defendido: força média dos elencos;
    - lanterna que reage: posição nova;
    - fim de jejum: tamanho do jejum;
    - resumo da rodada: mandantes, visitantes, empates e média de gols;
  - o jogo grande e a rivalidade levam o retrospecto;
  - a notícia aberta mostra o resumo, seguido do desfecho da decisão,
    quando houver; as antigas, sem resumo, seguem como hoje;
  - chave `estado.NOTICIA.resumo`, como as outras chaves dos testes de
    equivalência. Os testes `test_motor_*` passam sem precisar desligá-la.
- (e) Sair da conta: "Sair" abre a folha "Sair da conta?", com Sair e
  Cancelar. Só Sair encerra a sessão.
- Testes:
  - novos:
    - `tests/e2e/test_v2_ajustes007.js` (5/5): domingo, resumo, notícia
      aberta, Sair e 360 px;
    - `tests/unit/test_noticia_resumo.js` (4/4);
    - `weekreview.test.ts` (3) e um caso em `homenoticias.test.ts`;
  - ajustados:
    - `test_v2_posjogo` (1 toque e aviso só na etapa seguinte);
    - `test_v2_subst_fifa` (posição) e `test_v2_subst_obrigatoria`, que
      filtram o goleiro pela sigla nova;
  - os `test_motor_*` passam;
  - v2: 241 testes, tsc e build.
  - suíte completa: 255/260 na primeira rodada. Três falhas eram
    expectativas antigas e foram atualizadas, e os testes passam:
    - `test_v2_navegacao`: o "Sair" agora tem confirmação;
    - `test_v2_semana`: no domingo existe também o atalho do domingo;
    - `test_motor_registro`: a cópia congelada não tem o resumo, e a
      chave foi desligada nesse teste.
    `test_v2_inicio` e `test_v2_home_noticias` passaram ao rodar de novo
    (falha intermitente).
- Gaps:
  - as notícias de mercado, SAF, banco, copas continentais e o boletim do
    diário ainda saem sem resumo. Elas já mostram o desfecho da decisão,
    e o resumo delas fica para depois;
  - no resumo da semana, as finanças são as da rodada da semana: o razão
    não guarda data por dia.

⸻

VISUAL-001 — Revolução visual (proposta)

Status: CONCLUÍDA — ETAPA 5 APROVADA (Murilo, 02/01/2027, "Sim";
v13.55.0). As 5 etapas da proposta (Hoje, Decisão/Escalação, Ao vivo,
Treino, Mercado) estão na main.
Antes: REVISÃO DO PM NECESSÁRIA (02/01/2027) — etapa 5 implementada
(Mercado, cartão do alvo); código ainda não commitado.
Antes: EM IMPLEMENTAÇÃO — etapa 5 (02/01/2027, Murilo: "Sim").
Antes: ETAPA 4 APROVADA (Murilo, 02/01/2027, "Sim"; v13.54.0) — etapa
seguinte (Mercado) a implementar.
Antes: REVISÃO DO PM NECESSÁRIA (02/01/2027) — etapa 4 implementada
(Treino); código ainda não commitado.
Antes: EM IMPLEMENTAÇÃO — etapa 4 (02/01/2027, Murilo: "Sim").
Antes: ETAPA 3 APROVADA (Murilo, 02/01/2027, "Aprovado"; v13.53.0;
painel abaixo do campinho, regra do CAMPO-001 mantida) — etapas seguintes
(Treino, Mercado) a implementar.
Antes: REVISÃO DO PM NECESSÁRIA (02/01/2027) — etapa 3 implementada
(Ao vivo + plano de jogo); código ainda não commitado.
Antes: EM IMPLEMENTAÇÃO — etapa 3 (02/01/2027, Murilo: "Pode começar").
Antes: AJUSTE DE FONTES APROVADO (Murilo, 02/01/2027, "Aprovado";
v13.52.0) — etapas seguintes (Ao vivo, Treino, Mercado) a implementar.
Antes: REVISÃO DO PM NECESSÁRIA (02/01/2027) — ajuste de fontes: o
Murilo pediu "Estou achando as fontes muito grandes. Podemos experimentar
diminuir um pouco ?". Tamanhos da fonte de ação ~20% menores nas telas
Hoje, Decisão e Escalação (título 32→26 px, contagem 48→38, botão
principal 19→16, atalhos 18→15, números 24→20, chips 14→13, nomes no
campo 13→12); a fonte de texto e os alvos de toque não mudam. Capturas
enviadas ao Murilo; `test_v2_home_noticias` e `test_v2_visual_etapa2`
passam. Código ainda não commitado.
Antes: ETAPA 2 APROVADA (Murilo, 02/01/2027, "Aprovado"; v13.51.0) —
etapas seguintes (Ao vivo, Treino, Mercado) a implementar.
Antes: REVISÃO DO PM NECESSÁRIA (01/01/2027) — etapa 2 implementada
(Decisão do dia em tela cheia + Escalação); código ainda não commitado.
Antes: EM IMPLEMENTAÇÃO — etapa 2 (01/01/2027, Murilo: "Pode seguir"):
Decisão do dia em tela cheia (efeito de cada opção à vista, confirmar,
seguir a comissão) e Escalação (anel de condição, alerta de cansaço com
troca em um toque, tipografia nova).
Antes: ETAPA 1 APROVADA (Murilo, 01/01/2027, "Aprovado"; v13.50.0) —
etapas seguintes (Decisão do dia, Escalação, Ao vivo, Treino, Mercado) a
implementar.
Antes: REVISÃO DO PM NECESSÁRIA (01/01/2027) — etapa 1 implementada
(fontes + tela Hoje); código ainda não commitado, aguardando aprovação.
Antes: EM IMPLEMENTAÇÃO (01/01/2027, Murilo: "sim, pode iniciar").
Antes: AGUARDANDO DEFINIÇÃO (01/01/2027) — proposta visual entregue para
o Murilo escolher o caminho antes de qualquer código.
Pedido do Murilo: "Quero uma revolução visual no jogo. Algo voltado a ação,
com muito menos texto e com ações simplificadas para o dia a dia do
treinador. Me faça uma proposta visual". Depois: "Pode mudar fonte,
espaçamento. Mas não mude logo e cores".

Proposta (canvas de design, 7 pranchas, link com o Murilo):
- Conceito "Touchline Ação": uma ação principal por tela, número no lugar
  de frase, escolhas com o efeito à vista, automático por padrão.
- Mantidos: logo Touchline e todas as cores atuais (navy, lima, dourado,
  azul do adversário, vermelho).
- Novo: tipografia Saira Condensed 800/700 (placar, números, títulos) +
  Inter Tight (rótulos); espaçamento 4/8/16/24/32, cantos 16–28, botão
  principal de 56 px no polegar.
- Telas: Hoje, Decisão do dia, Escalação, Ao vivo, Treino da semana,
  Mercado, ligadas como protótipo.
- Próximo passo: o Murilo escolhe o que segue; a implementação vai só em
  carreira-v2/ (seção 0 do CLAUDE.md), em etapas, com testes de tela.

Relatório da etapa 1 (fontes + tela Hoje):
- Fontes locais (OFFLINE-001, sem Google Fonts): Saira Condensed 600/700/800
  e Inter Tight 400–700 em `public/fonts/` (woff2 do @fontsource, licença
  OFL junto), ligadas no `carreira-v2/index.html` e no cache do `sw.js`.
- Tokens: `--bd-font-text` passa a ser Inter Tight (Inter de reserva), o
  que vale para todas as telas da v2; novo `--bd-font-acao` (Saira
  Condensed) para números, títulos e botões. Nenhuma cor e nenhuma logo
  mudaram.
- Tela Hoje (o Início, `NewsHome.tsx` + `newshome.css`):
  - título "HOJE" (antes "Notícias") em Saira 32 px; data e faixa da semana
    como antes;
  - próximo jogo em destaque: escudos de 52 px, nomes em caixa alta,
    contagem em número grande ("6 / DIAS"; no dia do jogo, "VS"), forma
    V/E/D em fichas coloridas;
  - decisão do dia igual na regra (um toque decide), com cartão dourado e
    botões de 48 px;
  - três atalhos novos: Treino (Você monta / Com a comissão), Time (Pronto /
    9/11 titulares) e Mercado (N propostas / N negociações / Buscar
    reforços), tirados do save (`quickTiles` em `domain/home.ts`, com teste);
  - dois números: Tabela (posição + pontos, abre a tabela) e Caixa (abre
    Finanças);
  - últimas notícias: 5 em vez de 8 ("Ver todas" continua com o histórico);
  - botão principal de 56 px, cantos de 18 px, Saira em caixa alta; quando a
    forma de avançar não é "dia", aparece ao lado o botão "+1 dia".
  - O histórico "Ver todas" continua com o título "Notícias".
- Ajuste colateral: com a Inter Tight (mais estreita), o "Editar" da
  revisão da nova carreira ficou com 42 px de largura; ganhou largura
  mínima de 44 px (`access.css`).
- Fora desta etapa: barra inferior (continua Início/Elenco/Jogos/Mais) e
  as outras telas da proposta (Decisão, Escalação, Ao vivo, Treino,
  Mercado).

Arquivos: `carreira-v2/index.html`, `src/styles/tokens.css`,
`src/domain/home.ts` (+ `home.test.ts`), `src/screens/NewsHome.tsx`,
`src/screens/newshome.css`, `src/screens/access.css`, `public/fonts/*`
(novos), `public/sw.js`, build em `public/carreira/`; testes e2e ajustados
ao título "Hoje" e ao CTA de 56 px: `test_v2_dia`, `test_v2_home_noticias`,
`test_v2_inicio`, `test_v2_inicio_noticias`, `test_v2_semana`.

Testes: `tsc` ok; `npm test` da v2 242/242; build ok; guarda da tela
antiga ok; e2e do Início/dia/semana/tabela/offline 14/14; suíte completa
261/262 — a falha era o "Editar" de 42 px (corrigido; `test_v2_onboarding_mundo`
passou de novo, com `test_v2_home_noticias`, `test_v2_inicio` e
`test_v2_tabela`).

Evidências: `docs/carreira-v2/visual-001/evidencias/etapa1_*.png` (390 e
320 px: decisão pendente, resolvida, dia de jogo, tela curta 375×600).

Riscos: a troca da fonte de texto atinge todas as telas da v2 (Inter
Tight é um pouco mais estreita que a Inter); a suíte mediu alvos de toque
e rolagem horizontal nas telas que cobre.

Recomendação: aprovar a etapa 1; a etapa 2 segue a proposta (Decisão do
dia em tela cheia e Escalação), depois Ao vivo, Treino e Mercado.

Relatório da etapa 2 (Decisão do dia em tela cheia + Escalação):
- Decisão do dia (`/decisao`, `screens/Decision.tsx` + `decision.css`):
  título em Saira caixa alta, a pergunta, as opções em botões de 56 px com
  o chip do efeito de moral ("Moral +12" / "Moral −8", lido do texto do
  motor por `effectChip` em `domain/day.ts`), a opção que a comissão
  escolheria marcada ("Comissão") e pré-selecionada, o efeito completo da
  opção escolhida, "Confirmar" (56 px, no polegar) e "Seguir a comissão"
  quando outra opção está marcada. Escolher não grava; confirmar grava
  pelo mesmo `DayGateway.answer` do Início e volta ao Início. Já
  respondida, a tela mostra a resposta e "Voltar para Hoje".
- Início: o cartão da decisão ganhou "Ver efeitos" (abre a tela cheia); o
  toque direto na opção continua decidindo (TL-120). Decisões com tela
  própria (treino) seguem com "Ajustar no Treino".
- `DailyModel.suggested`: a opção padrão da comissão, só em decisão
  delegável (campo `padrao` do motor; nenhuma regra nova).
- Escalação: título, abas (Formação / Com bola / Sem bola, agora em
  segmento) e formação em Saira; barra de condição sob a camisa de cada
  titular (verde 85%+, dourado 70–84%, vermelho abaixo de 70%) com
  legenda; alerta do titular mais cansado ("B. COSTA cansado · 55%") com
  "Trocar", que abre a troca daquela vaga (`tiredStarter` /
  `conditionTone` em `domain/lineup.ts`). Pré-jogo não muda (o campo só
  mostra a barra na Escalação).
- Fora desta etapa: o plano Atacar/Equilíbrio/Segurar da proposta (mexe
  na tática) e "Jogar ao vivo / Simular" na Escalação; ficam para a etapa
  do Ao vivo.

Arquivos: `src/App.tsx` (rota), `src/screens/Decision.tsx` e
`decision.css` (novos), `src/screens/NewsHome.tsx` e `newshome.css` ("Ver
efeitos"), `src/screens/Lineup.tsx` e `lineup.css`, `src/ui/pitch.tsx`,
`src/domain/day.ts` e `lineup.ts` (+ testes), build em `public/carreira/`;
teste novo `tests/e2e/test_v2_visual_etapa2.js`.

Testes: `tsc` ok; `npm test` da v2 244/244 (novos: chip de efeito,
condição e titular mais cansado); build ok; guarda da tela antiga ok;
e2e novo 5/5 (decisão com chips e sugestão, confirmar grava uma vez,
escalação com barras e "Trocar", 320/360/390 sem rolagem lateral e alvos
≥ 44 px); e2e de Início/dia/escalação/pré-jogo/treino 14/14; suíte
completa 262/263 — a falha (`test_v2_saf`, regra da SAF, sem relação com
as telas) passou ao rodar sozinha.

Evidências: `docs/carreira-v2/visual-001/evidencias/etapa2_*.png`
(decisão e escalação, 390 e 320 px).

Recomendação: aprovar a etapa 2; a etapa 3 é o Ao vivo (placar grande,
pressão, sugestão de troca, postura em 3 botões), com o plano de jogo na
Escalação.

Relatório da etapa 5 (Mercado, cartão do alvo), 02/01/2027:
- Alvo de mercado (carreira-v2, `screens/Market.tsx`, `Target`): no lugar
  da linha do jogador e da seção Atributos, um cartão com:
  - overall grande (OVR) em bloco lima, nome, posição, idade e clube, e a
    estrela de favorito (a mesma de antes);
  - "Vira titular" / "Briga pela vaga" / "Chega como reserva", comparando
    o overall do alvo com o titular mais fraco do mesmo setor (goleiro,
    defesa, meio, ataque) na sua escalação, com o nome e o overall dele;
  - barras de ataque, defesa e físico com os valores do motor.
  - Título da tela em Saira.
- Abaixo, sem mudança: potencial, contrato, salário, valor de mercado,
  empréstimo, perfil completo, comparar, elenco do clube e "Fazer
  proposta". Tirei da lista só idade e overall, que agora estão no cartão.
- Domínio novo com testes: `starterVerdict` e `attrBars` em
  `domain/market.ts`.
- Nenhuma regra do jogo mudou; sem campo novo no save.
- Fora desta etapa: o "Passar" da proposta (pular para o próximo alvo, em
  estilo de baralho de cartas) pede uma lista navegável dentro do alvo;
  hoje o "Voltar ao mercado" cumpre esse papel.
- Testes: tsc; v2 `npm test` 254/254; build; verificação da tela antiga;
  e2e novo `test_v2_visual_etapa5` 5/5; e2e de mercado, favoritos,
  parceiros, janela, filtros, lances e onboarding 10/10; suíte completa
  266/266.
- Evidência: `docs/carreira-v2/visual-001/evidencias/etapa5_*.png`.

Relatório da etapa 4 (Treino), 02/01/2027:
- Treino da semana (carreira-v2, `screens/Training.tsx`), no topo:
  - Faixa da semana: 7 blocos (Seg…Dom), cada um com a sigla do foco (TÉC,
    FÍS, TÁT, OFF; sábado JOGO), a intensidade em 3 pontos e borda rosa na
    folga protegida ocupada. Tocar num dia abre a folha do dia (a mesma de
    antes). Em 320 px a faixa rola de lado para manter os 44 px de toque.
  - Risco de lesão em 3 níveis (Baixo, Médio, Alto), pela fadiga que o
    motor projeta para o plano da semana: quantos atletas chegam a 80% (a
    mesma regra da tela Condição do elenco). 0 = Baixo, 1–2 = Médio, 3 ou
    mais = Alto. Mostra quem chega a 80%, os dias intensos e as folgas;
    "Ver elenco" abre a Condição. Muda na hora quando um dia é editado.
  - Título em Saira (só nesta tela).
- Folha do dia: o foco virou 4 blocos (TÉC/Técnico, FÍS/Físico,
  TÁT/Tático, OFF/Descanso); intensidade, duração e grupo como antes.
- Mantido abaixo, sem mudança: comissão técnica, lista dos dias, modelo da
  semana, resumo do elenco e "Aplicar treino da semana".
- Domínio novo com testes: `weekStrip` e `weekRisk` em `domain/prep.ts`.
- Nenhuma regra do jogo mudou; sem campo novo no save.
- Visto e não mexido (já existia): "Poupar F. e I. e mais 3" na comissão
  usa só a inicial do nome.
- Testes: tsc; v2 `npm test` 252/252; build; verificação da tela antiga;
  e2e novo `test_v2_visual_etapa4` 5/5; e2e de treino, foco, tática,
  semana e Jogos/Mais 7/7; suíte completa 265/265.
- Evidência: `docs/carreira-v2/visual-001/evidencias/etapa4_*.png`.

Relatório da etapa 3 (Ao vivo + plano de jogo), 02/01/2027:
- O que mudou na Partida ao vivo (carreira-v2, `screens/Match.tsx`,
  novo `ActionPanel`, logo abaixo do campinho):
  - Pressão por trecho: 6 barras (0–90'), lima para o seu time e rosa para
    o adversário, com o total de cada lado. Conta os lances já mostrados
    na tela: gol vale 3, pênalti 2, chance perdida e finalização defendida
    1; cartões não contam.
  - Postura em 3 botões: Segurar / Equilíbrio / Atacar. Cada uma põe
    ritmo, pressão e linha defensiva no mesmo nível (2, 3 ou 4), os mesmos
    3 eixos que a sugestão de tática do motor já usa; o estilo de passe
    fica como está. Usa o comando que a Pausa já usa (`aplicarTatica`) e o
    jogo que estava rolando segue rolando. Tática fora desses níveis
    aparece sem botão marcado.
  - Troca sugerida: o titular de linha mais cansado (condição abaixo de
    70%) pelo reserva disponível do mesmo setor com maior overall.
    "Trocar" faz a substituição na hora (mesmo comando da Pausa,
    `substituir`), respeitando limite e paradas; some quando não há troca
    possível ou há substituição obrigatória.
  - Placar e minuto na fonte de ação (Saira).
- Escalação: "Plano de jogo" (Segurar / Equilíbrio / Atacar) abaixo da
  formação, gravando os mesmos 3 eixos (`salvarTatica`). A partida ao vivo
  começa com essa postura marcada.
- Domínio novo com testes: `domain/posture.ts` (`postureOf`,
  `postureAxes`, `pressureOf`, `suggestedSub`).
- Nenhuma regra do jogo mudou; sem campo novo no save.
- Correção junto: a bola e as faixas do campinho passavam por cima da
  barra fixa de controles ao rolar (camada da barra).
- Decisão pendente para o Murilo: testei o painel ACIMA do campinho, logo
  abaixo do placar (postura e troca à vista sem rolar), mas isso quebra a
  regra aprovada do CAMPO-001 de o campo caber inteiro acima dos controles
  em 390 × 844 (`test_v2_campo`, item 10, na volta da Copa). Mantive o
  painel abaixo do campo (é preciso rolar um pouco para chegar nele). Se
  preferir o comando acima do campo, a regra do CAMPO-001 precisa mudar.
- Fora desta etapa: botão "Simular" na Escalação. "Pular para o fim" na
  partida já faz isso.
- Testes: tsc; v2 `npm test` 250/250 (6 novos); build; verificação da tela
  antiga; e2e novo `test_v2_visual_etapa3` 6/6; e2e da partida, campo,
  lances, pausa, substituição obrigatória, resultado, escalação, pré-jogo,
  etapa 2 e ao vivo 12/12; suíte completa 264/264.
- Evidência: `docs/carreira-v2/visual-001/evidencias/etapa3_*.png`.

⸻

ECON-005 — Recalibração da ECON-004 (R1 a R4)

Status: APROVADO (Murilo, 01/01/2027, "Aprovado"; v13.49.0).
Antes: REVISÃO DO PM NECESSÁRIA (01/01/2027).
Antes: EM IMPLEMENTAÇÃO (01/01/2027). Murilo: "Faça do R1 ao R4".

Pedido: aplicar as propostas R1 a R4 do relatório da ECON-004
(docs/economia/09_Relatorio_ECON004_10_temporadas.md).

Relatório (detalhes em docs/economia/10_Relatorio_ECON005_recalibracao.md):
- R1 (12 meses): nenhum código. O diagnóstico da ECON-004 estava errado: da
  2ª temporada em diante, os 12 meses já são cobrados (janeiro na virada).
  Só a 1ª temporada de uma carreira nova começa em março, sem janeiro e
  fevereiro de despesa e de receita. O relatório da ECON-004 foi corrigido.
- R2 (bilheteria): feito. Acima de 72% de ocupação, o ingresso médio cai e
  a renda do jogo fica em 1,2 × a renda com a ocupação de referência.
  A 1º: R$ 193,2 → 170,7 mi na 1ª temporada; A 20º sem mudança.
- R3 (elencos da CPU na virada): feito. A CPU da divisão do técnico é
  completada até 22 (agente livre do nível, senão um gerado). Nas outras
  divisões, o elenco fica entre 14 e 15, uma vaga abaixo do teto de 16.
  - Recusas por "sem peças" ou "sem vaga" em T10: 29–36% → 0–5%.
  - Transferências da CPU em 10 temporadas: A 1º 48 → 61, A 20º 32 → 53,
    B 1º 44 → 71, C 20º 66 → 87.
- R4 (teto da folha da CPU): feito, medido e retirado.
  - Cortou as transferências da CPU pela metade (C 20º: 54 → 27).
  - Causou 21–36% de recusas por folha já na criação.
  - Não segurou a folha da CPU (A 1º: 451 com e 464 sem).
  - A alta da folha vem do salário por atleta (overall e idade), não das
    compras.
- Sem mudança: caixa da CPU parado, razão fechado em todas as rodadas,
  save de cerca de 100 KB em gzip, agentes livres no teto. Sem campo novo no
  save e sem mudança nas telas.
- Chave `estado.RECALIBRAGEM = { bilheteria, elencosCpu }`, desligada nos
  testes de equivalência.
- Testes:
  - novo tests/unit/test_economia_recalibragem.js (3/3);
  - tests/e2e/test_economia_temporadas_ponte.js (ECON-004) com as
    verificações 6 e 7 (elencos e teto da bilheteria), 7/7;
  - test_motor_jogo e test_motor_virada desligam a recalibração;
    test_motor_jogo também desliga a regra do expulso, que a cópia
    congelada não tem (ele já falhava no main antes desta demanda);
  - test_motor_serie_d (D7) aceita o elenco completado ou cortado na virada;
  - test_mercado_multi_season espera 14 (ou 22, se o clube entrou na
    divisão do técnico);
  - suíte completa: 257/262. Os 2 ligados à demanda foram ajustados; os 3
    de tela (test_v2_dia, test_v2_lances, test_v2_semana) passam de novo
    sozinhos.
- Pontos abertos: a folha da CPU continua subindo (15–46% em 10
  temporadas). Se precisar de freio, o caminho é a renovação e a evolução da
  CPU, não o teto de compra.

⸻

ECON-004 — Simulação de 10 temporadas da economia v7

Status: APROVADO (Murilo, 01/01/2027, "Aprovado"; v13.49.0).
Antes: REVISÃO DO PM NECESSÁRIA (31/12/2026). Relatório em
docs/economia/09_Relatorio_ECON004_10_temporadas.md.
Antes: EM IMPLEMENTAÇÃO (31/12/2026, Murilo: "Prosseguir").
Antes: PRONTO PARA IMPLEMENTAÇÃO (28/12/2026). Decisão do Murilo:
"Simulação de 10 temporadas". Veio dos riscos 4 e 5 da ECON-002.
- Medir, em 10 temporadas seguidas sem o técnico mexer, para clubes das
  Séries A, B e C:
  - caixa total do mundo;
  - folha da CPU;
  - transferências da CPU por temporada;
  - verba;
  - agentes livres;
  - tamanho do save;
  - conciliação do razão.
- Para isso, fazer o teste sem navegador passar da virada de temporada.
- Se houver inflação, ou se a CPU parar de negociar, propor uma
  recalibração em números, sem mexer antes da aprovação.

Relatório da medição (detalhes e tabelas no 09_Relatorio):
- Como foi medido:
  - o teste sem navegador passa da virada sem mudar o motor: a ponte já
    tinha `proximaTemporada`;
  - ferramenta nova `tests/e2e/sim_economia_temporadas.js`;
  - quatro carreiras (A 1º, A 20º, B 1º, C 20º), 10 temporadas cada, com o
    técnico sem mexer e a demissão desligada para a medição.
- Resultado:
  - caixa total da CPU: não infla (−0,4% a −0,7% em 10 temporadas);
  - razão: fecha em todas as 1.520 rodadas e na virada;
  - save: estável em cerca de 100 KB gzip (13% do limite);
  - agentes livres: no teto de 32 a partir de T2;
  - folha da CPU: sobe 16–25%, sem efeito no caixa da CPU;
  - transferências da CPU: não param, mas caem de 2,7–12 por temporada
    (T1–T3) para 3,3–4,3 (T4–T10).
- Achados:
  1. O clube do técnico acumula caixa todo ano e a CPU não. Na 1ª
     temporada, com o elenco inteiro: +R$ 117,8 mi (A 1º), +31,1 (A 20º),
     +5,7 (B 1º) e +1,4 (C 20º). A verba cresce junto. As causas, além da
     margem de 5% da base:
     - só 10 dos 12 meses de folha, despesas, TV e patrocínio são cobrados;
     - a bilheteria de quem vence muito fica até 43% acima da base.
  2. Os clubes que sobem ou caem para a divisão do técnico chegam com
     elenco de 12 a 16 e nunca são completados. Isso trava o mercado da CPU:
     "vendedor sem peças" e "comprador sem vaga" vão de 0% a 29–36% das
     tentativas.
  3. A folha da CPU sobe sem freio, porque o teto da CPU é 1,35× a própria
     folha.
- Propostas (nada mudado; números no relatório):
  - R1: cobrar os 12 meses, lançando os 2 meses fora do calendário na
    virada;
  - R2: bilheteria presa à base (fase máxima até +20%);
  - R3: na virada, completar até 22 quem entra na divisão do técnico e
    cortar para 16 quem sai;
  - R4 (opcional): teto da CPU pela base financeira (folha-base × 1,1).
- Testes:
  - novo `tests/e2e/test_economia_temporadas_ponte.js` (5/5, cerca de
    15 s): duas temporadas da Série C passando pela virada;
  - `test_economia_v7_ponte` segue passando;
  - nenhuma mudança no motor ou nas telas.

⸻

ECON-002 — Revisão estrutural do motor econômico (mercado acessível a todos os perfis)

Status: APROVADO (Murilo, 22/12/2026, "Aprovado"; v13.45.0).
Antes: REVISÃO DO PM NECESSÁRIA (21/12/2026) — economia v7 (E1–E6)
implementada; relatório em docs/economia/08_Relatorio_ECON002_v7.md.
Antes: EM IMPLEMENTAÇÃO (21/12/2026). Murilo: "Tudo de uma vez"; recusas
vistas em "Carreira nova (Brasil)"; centavos/ISO "Não por agora".
Antes: AGUARDANDO DEFINIÇÃO (21/12/2026) — E0 (diagnóstico) entregue.
Pedido do Murilo: briefing "TL Manager — Revisão estrutural do motor
econômico" (P0), copiado em docs/economia/06_Briefing_ECON002_Motor_Economico.md.
Objetivo: clubes pequenos com alternativas reais de contratação (agente
livre, empréstimo, parcelado), sem inflar a economia; CPU e humano no
mesmo motor.

E0 — diagnóstico (docs/economia/07_Diagnostico_ECON002_E0.md):
- Medido em carreiras novas (economia v6) de Série A, B e C, com 1.096
  candidatos cada, uma temporada inteira do menor clube da Série C e os
  fixtures A–E do briefing contra `economia.avaliarOperacao`.
- Na criação, caixa, orçamento e projeção não bloqueiam; as recusas vêm de:
  C1 teto da folha preso em folha × 1,1 (o clube da Série C dobra o caixa
  na temporada e segue com R$ 59 mil/mês de espaço); C2 quem o clube põe
  "disponível para empréstimo" é recusado se não for jogar (34 de 40 na
  Série C); C3 0% e desenvolvimento estreitos (0%: 1 a 3 de 1.096
  candidatos); C4 luvas e comissão do agente livre gastam o orçamento de
  transferências (com orçamento zero, recusa); C5 nenhum agente livre na
  criação; C6 reserva operacional não pesa em quem só aumenta a folha
  (falta a trava do briefing); C7 duas checagens de teto no código.
- Não apareceram (nas carreiras v6): salário anual como mensal, folha
  contada duas vezes, orçamento confundido com caixa, problema de câmbio.
  Saves antigos (economia v1–v4) usam outra regra e não foram medidos.
- Fixtures: A1, A2, B1, B2, B3, B4, C1, D1 passam; B2' (luvas) e D2
  (reserva) falham; E (redistribuição pela diretoria) não existe.
- Proposta: evoluir a v6 para a v7 (sem reconstruir), em 3 ciclos: (1)
  destravar C1–C7 com os fixtures como teste; (2) razão reconciliável,
  redistribuição pela diretoria, tela de Finanças, venda que devolve parte
  ao orçamento; (3) cenário adverso, recalibração, simulação de 10
  temporadas e saves antigos. Centavos com código ISO só se o Murilo pedir.
- Aguardando: decisão do Murilo sobre a proposta e onde viu as recusas.

Relatório da implementação (v7; detalhes, tabelas e riscos no 08_Relatorio):
- Motor: economia.js (VERSAO_ECONOMIA 7; `custos` de luvas/comissão fora do
  orçamento; trava da reserva, motivo "reserva"; cenário adverso só avisa;
  `recursosLivres`/`redistribuicao` = verba da diretoria; 60% das vendas
  voltam ao orçamento); semana.js (16 agentes livres semeados na criação,
  teto da lista 32; teto da CPU pela folha de abertura; `migrarEconomiaV7`
  devolve ao caixa o "teto com caixa" e vira verba); financas.js (razão da
  temporada e `conciliar`); ponte.js (disponível p/ empréstimo só quem joga,
  motivo real da recusa; `verbaDaDiretoria`/`redistribuirVerba`;
  `ajustarTeto` recusa na v7 — C8: cobrava o salário duas vezes);
  parceiros.js (0% até 23 anos, titular ou rotação); posjogo/carga/registro
  (bilheteria de copa, recompensa diária e de objetivo agora no extrato).
  Chave `LACUNAS.economiaV7` só para os testes de equivalência com cópias
  congeladas.
- v2: Finanças (verba autorizada, nota das vendas, "Contas da temporada"),
  tela nova Verba da diretoria (/financas/verba), /financas/teto explica a
  mudança na v7, Mercado (motivo real da recusa, regra do 0%, risco).
- Medido: na criação nada muda em caixa/folha/teto/orçamento; agentes
  livres que cabem 0 → 12–16 em todos os perfis; disponíveis listados =
  aceitos; 0% aceito sobe em todos; verba de R$ 95 mil (Série C 20º) a
  R$ 3,9 mi (Série A 1º). Numa temporada da Série C a verba vai a R$ 1,69 mi,
  o razão fecha em todas as rodadas e o caixa total da CPU não muda.
- Testes: novos test_economia_v7.js (13 fixtures), test_economia_v7_ponte.js,
  test_v2_verba.js, verba.test.ts; 16 testes ajustados à regra nova; v2 236
  testes + tsc + build; suíte completa 256/256 verde.
- Riscos/decisões: (1) "Pedir orçamento à diretoria" ainda põe 3× o aumento
  no caixa (cria dinheiro) — decidir se vira verba; (2) save longo segue
  perto de 768 KB (762 KB; já era 765 KB antes); (3) CPU fechou menos
  transferências numa temporada (13 × 19); (4) simulação de 10 temporadas
  não feita (o teste sem navegador não passa da virada).

⸻

CONVERSA-SAIDA-001 — Na conversa, liberar o atleta para procurar outro clube

Status: APROVADO (Murilo, 21/12/2026, "Aprovado"; v13.44.0).
Antes: REVISÃO DO PM NECESSÁRIA (21/12/2026).
Antes: EM IMPLEMENTAÇÃO (21/12/2026). Pedido do Murilo: "Quando o jogador
pede para conversar uma das alternativas tem que ser que ele pode procurar
outro clube".

Especificação (chapéu PM):
- A conversa com o atleta (Elenco → jogador → Conversa, e a decisão do dia
  "conversa") ganha a 4ª resposta "Liberar para procurar outro clube".
- Efeito: o atleta é anunciado no mercado pelo valor dele (o mesmo anúncio
  de "Colocar à venda"), a moral sobe 8 (alívio de ter a saída aberta) e
  ele fica marcado como querendo sair. As propostas chegam em Minhas
  vendas; aceitar ou recusar continua com o técnico (nada é vendido
  sozinho).
- Só para quem é do clube (principal ou base); não aparece para atleta
  emprestado de outro clube nem para quem já está anunciado.
- Anti-exploit: a conversa continua limitada a uma por rodada e só com
  quem está na reserva seguida ou com moral baixa; liberar não pode ser
  repetido (já anunciado = opção some); o +8 é menor que "Ouvir e apoiar"
  (+12), então não vira atalho de moral.

Relatório da implementação:
- Motor: clube.js — `podeLiberar(p)` (do clube e não anunciado) e a opção
  "liberar" em `applyTalkEffect` (anúncio pelo valor, +8, `wantsTransfer`,
  `liberadoNaRodada`). ponte.js — `conversar(id, "liberar")`, recusa com
  "sem-liberar". diario.js/jogo.js — a decisão do dia "conversa" oferece a
  opção quando o atleta pode ser liberado (antes de "Deixar para depois").
- v2: SquadPlus.tsx (Conversa) — a 4ª resposta aparece só quando cabe; o
  resultado explica que ele foi anunciado e onde chegam as propostas; se
  já está anunciado, a conversa avisa.
- Saves antigos: nada novo obrigatório (`liberadoNaRodada` é opcional).
- Testes: test_motor_diario.js (opção na decisão do dia), novo
  tests/e2e/test_conversa_saida.js (sem navegador: anúncio pelo valor,
  moral +8, querendo sair; recusa quando já anunciado ou emprestado; as
  outras respostas iguais), test_v2_atleta.js passo 8 (tela: opção,
  anúncio no save, a opção some depois e o aviso aparece),
  test_v2_diario_pessoas.js (a decisão do dia passa a ter 4 respostas).
  Todos os testes de motor, v2 234/234 e a suíte completa 252/253 — a
  única falha era essa expectativa antiga de 3 respostas, ajustada e
  passando na nova rodada.
- Recomendação: aprovar.

⸻

BUG-DIA-PROPOSTA — Jogo trava depois de aceitar a proposta da decisão do dia

Status: APROVADO (Murilo, 20/12/2026, "Aprovado").
Antes: REVISÃO DO PM NECESSÁRIA (20/12/2026). Defeito (P0), relatado pelo
Murilo com captura ("Já aceitei a proposta mas o jogo travou"): a decisão
do dia "Proposta por Serginho" continuava "Pendente" depois de aceita, e o
Início não deixava avançar.

Causa: a proposta aceita no Mercado sai do save, mas a decisão do dia só
era marcada como resolvida quando o motor avançava o relógio. O Início, vendo
o dia "Pendente", bloqueia o botão principal ("Decida o dia para avançar")
antes de chamar o motor — o dia nunca fechava. Vale para qualquer decisão
real do dia respondida na tela dela (proposta, contraproposta, pedido de
empréstimo, ofertas por anúncio).

Correção (motor, sem mudança de regra nem de save):
- ocorrencias.marcarResolvidas: marca como decididas as decisões abertas
  que já não estão abertas no estado (não registra nada novo);
- jogo.fecharDecisoesResolvidas: marcarResolvidas + diario.atualizar; roda
  em toda gravação da ponte (ponteGravar) e ao abrir o Início
  (garantirDia, que grava só quando fechou algo) — um save que já ficou
  preso destrava ao abrir o Início.

Testes: test_v2_dia_proposta (novo; sem a correção reproduz o defeito:
"Pendente" + "Decida o dia para avançar") — proposta como decisão do dia,
Responder → Aceitar, Início "Resolvida", o botão avança o dia, e o save
preso destrava ao abrir o Início. Tipos da v2 ok. Suíte completa: 250/250
(a 1ª rodada pegou o test_save_limit_001: a sincronização completa ao abrir
o Início registrava avisos sem gravar; trocada por marcarResolvidas, que só
fecha decisões).

⸻

MENU-MAIS-002 — Mais com o que não está na tela principal (Mercado acessível)

Status: APROVADO e mesclado (Murilo, 20/12/2026, "Aprovado"; PR #226, v13.40.0).
Antes: REVISÃO DO PM NECESSÁRIA (20/12/2026).
Relatório: o Mais ganhou o grupo "Gestão" no topo — Mercado, Treino,
Finanças, Contratos, Base e olheiros, Clube — acima de Carreira, Conta,
Configurações e Suporte; rodapé com 4 abas; os caminhos antigos continuam
(Clube → Mercado, link no Elenco). Só tela (carreira-v2/src/screens/
Hubs.tsx); sem motor nem save. Testes: test_v2_jogos_mais (novo 1b: grupo
no topo, na ordem, e o Mercado abre dali), test_v2_navegacao (ordem do
Mais). Suíte completa: 249/250 — test_v2_home_noticias (dia de jogo) falhou
uma vez e passou nas 3 rodadas seguintes (intermitente, fora da área).
Evidência: docs/carreira-v2/menu-mais/evidencias/mais_{antes,depois}.png.
Antes: PRONTO PARA IMPLEMENTAÇÃO (20/12/2026) — definição do Murilo:
"Gestão no topo do Mais". Escopo: o Mais ganha o grupo "Gestão" no topo
(Mercado, Treino, Finanças, Contratos, Base e olheiros, Clube), acima de
Carreira/Conta/Configurações/Suporte; rodapé continua com 4 abas; os
caminhos atuais continuam valendo. Aceite: Mercado a 2 toques do Início
(Mais → Mercado); teste de tela cobre os destinos do grupo.
Antes: AGUARDANDO DEFINIÇÃO (20/12/2026). Pedido do Murilo: "O mercado
ficou de difícil acesso. Será que o menu mais não deveria ser revisto para
trazer opções que não estão na tela principal?". Hoje o Mercado fica em
Início → escudo → Clube → Elenco e mercado → Mercado (ou no link do fim do
Elenco); o Mais só tem Carreira, Conta, Configurações e Suporte.

⸻

POSICOES-002 — Escalação ideal pela posição de cada jogador

Status: APROVADO (Murilo, 21/12/2026, "Aprovado"; v13.43.0).
Antes: REVISÃO DO PM NECESSÁRIA (21/12/2026).
Antes: EM IMPLEMENTAÇÃO (21/12/2026). Pedido do Murilo: "A escalação
ideal deve considerar a posição ideal de cada jogador. Se eu tenho 1 PE
com overall de 67 e dois Centroavantes com overall de 70 um centroavante
deve ser colocado no banco". Correção sobre o POSICOES-001.

Diagnóstico: a escalação automática (montar) já escalava pela posição,
mas dois caminhos ainda usavam só o grupo e o overall:
- "Completar automaticamente" (vaga vazia, lesão, suspensão): punha o
  melhor overall do setor (o CA de 70) na vaga do ponta;
- a orientação da comissão (titular indisponível, desgastado e "maior
  ganho"): comparava overall dentro do grupo; trocar o CA (70) pelo PE
  (67) na ponta dava "−3" e nunca era sugerido; e podia sugerir o CA para
  a vaga do ponta.

Relatório da implementação:
- Uma nota só para as três decisões: `posicoes.notaNaVaga` = overall ×
  rendimento na vaga, +2 na posição natural, +1 na secundária. Com PE 67 e
  CA 70: PE na ponta esquerda = 69; CA na ponta = 61,6 (sem a posição) ou
  67,5 (com a ponta como secundária). O PE joga e um CA vai para o banco.
- escalacao.js: `completarEscalacao` recebe a vaga inteira e o módulo de
  posições (injetado pela ponte; o arquivo também roda como script nos
  testes): a vaga vazia vai para quem encaixa no setor, principal antes da
  base, maior nota.
- ponte.js: a comissão usa a mesma nota nos três casos e explica pela
  posição ("A. Silva (PE, 67) rende mais que B. Souza (CA, 70) como ponta
  esquerda", "+N de rendimento na posição").
- virada.js: a escalação automática usa `notaNaVaga` (mesma conta de antes).
- Tudo sob `LACUNAS.foraDePosicao` (equivalências inalteradas).
- Testes: test_motor_posicoes.js caso 7 (o cenário do pedido em 4-3-3,
  com e sem a ponta como secundária do CA; completar; nota). Todos os
  testes de motor, v2 234/234 e a suíte completa 252/252 passam.
- Fora do escopo: a escolha da formação pela comissão continua pela força
  (num 4-4-2 há duas vagas de centroavante, então os dois CA jogam).
- Recomendação: aprovar.

⸻

POSICOES-001 — Posições específicas por atleta, mais de uma, e treino para novas

Status: APROVADO (Murilo, 21/12/2026, "Aprovado"; v13.42.0).
Antes: REVISÃO DO PM NECESSÁRIA (21/12/2026).
Antes: EM IMPLEMENTAÇÃO (21/12/2026).

Relatório da implementação:
- O que mudou para o técnico: cada atleta tem uma posição natural (GOL,
  ZAG, LD, LE, VOL, MC, MD, ME, PD, PE, CA) e de 0 a 2 secundárias. O
  Elenco mostra a sigla em cada linha e filtra por setor ou por posição
  (natural ou secundária); o perfil e a ficha mostram "Posição" e "Também
  joga como"; na Escalação, "Trocar atleta" lista primeiro quem joga na
  posição da vaga e marca cada um ("Na posição", "Secundária −5%",
  "Improvisado −12%", "Fora de posição −25%"); o aviso "Fora de posição"
  passa a comparar a vaga (LAT D, PONTA E...) com a posição; o Mercado
  filtra por posição; no Treino individual, "Aprender posição" escolhe a
  posição específica (6 semanas até 23 anos, 10 depois; máximo de 3
  secundárias) e a notificação diz "aprendeu a jogar como lateral direito".
- Motor (public/js/motor):
  - posicoes.js (novo, puro): nomes, setores, `posicaoDaVaga` (ALA D é
    lateral numa vaga de defesa e meia numa de meio; "MEIA D/E" na linha de
    ataque do 3-4-2-1 é ponta), `derivar` (determinístico pelo id: sorteio
    fixo com viés pelos atributos — velocidade/cruzamento puxam para lateral
    e ponta, força/cabeceio/marcação para zagueiro e centroavante;
    secundárias pelas vizinhas da natural), `fatorNaVaga` (100/95/88/75,
    goleiro 40 como antes), `encaixe`, `garantir`/`garantirElenco`
    (migração), `podeAprender`/`aprender`.
  - taticafases.js: `fatorDePosicao` usa a vaga (grupo + rótulo); aceita o
    grupo sozinho (legado).
  - fechamento.js: a força da CPU aplica o mesmo rendimento por vaga
    (paridade com o humano); a força dos dois lados devolve os atletas de
    verdade como titulares (antes, quem jogava fora da posição recebia os
    jogos/gols numa cópia — defeito latente do LACUNAS G3 que as posições
    por lado deixaram visível).
  - virada.js: escalação automática por posição (nota = overall × encaixe,
    +2 para a natural e +1 para a secundária); a base só entra quando o
    principal não tem mais ninguém daquele setor (como antes); banco igual.
  - treinoindividual.js / ponte.js / semana.js: plano "posicao" com a
    posição específica (o plano antigo por grupo vale a típica: D→ZAG,
    M→MC, F→CA); semanas pela idade.
  - carga.js / jogo.js: backfill ao carregar e ao gravar.
  - Tudo sob a chave já existente `LACUNAS.foraDePosicao` (os testes de
    equivalência com as cópias congeladas a desligam).
- Save: campos opcionais `posicao` e `posicoesSec` só nos atletas do seu
  elenco (gravados uma vez, não mudam quando os atributos mudam); o
  `posicoesExtras` antigo (por grupo) vira secundária típica e sai. Sem
  troca de schemaVersion (backfill idempotente). CPU e mercado derivam na
  hora (memória por sessão), sem crescer o save.
- Distribuição no Brasileirão (655 atletas): ZAG 131, LD 48, LE 41, VOL 49,
  MC 59, MD 33, ME 42, CA 110, PD 34, PE 37, GOL 71; 42% sem secundária,
  40% com uma, 19% com duas.
- Telas (carreira-v2): domain/positions.ts (novo); athlete.ts, squad.ts,
  squadplus.ts, club.ts, prep.ts, market.ts, lineup.ts, types.ts;
  Squad.tsx, Market.tsx, Substitute.tsx, Training.tsx; CSS de elenco e
  escalação.
- Testes:
  - Motor: tests/unit/test_motor_posicoes.js (novo, 6/6: derivação,
    distribuição, rendimento por vaga em todas as 14 formações, migração,
    aprendizado, escalação automática); lacunas, treino_tatica e expulsao
    atualizados; jogo, ponte e virada desligam a regra (cópias congeladas);
    _motor_vm.js inclui o módulo. 91/91 arquivos passam.
  - v2: 234/234 (novo positions.test.ts; lineup, prep e squad
    atualizados); tsc e build ok.
  - e2e: test_v2_elenco e test_v2_escalacao atualizados (sigla na linha,
    posição no perfil, ordem do "Trocar atleta"); test_paridade_forca
    compara as duas forças com o rendimento na vaga; atleta, elenco_avancado,
    favoritos, mercado, subst_obrigatoria, treino_semana e treino_tatica
    passam sem mudança. Suíte completa (npm run test:full): 252/252.
- Evidência: docs/carreira-v2/posicoes/evidencias/ (390 px): elenco com
  siglas, filtro por posição, elenco filtrado (LD), perfil com "Também joga
  como", trocar lateral, escalação, aprender posição, filtro do Mercado.
  Sem rolagem horizontal e sem erros de página.
- Riscos e gaps:
  - Balanceamento: lado trocado no mesmo setor agora custa 12% (antes 0);
    vale para a CPU também, então a média de força cai um pouco para todos.
  - Elencos reais com poucos laterais naturais (ex.: só da base) escalam um
    zagueiro improvisado na lateral quando ele rende mais (é o que a nota
    manda; o aviso "Fora de posição" mostra).
  - A posição derivada de um atleta da CPU pode mudar se os atributos dele
    mudarem muito (só ao entrar no seu elenco ela fica gravada).
  - A tela de substituição durante a partida ainda mostra o setor (a ponte
    da partida não manda a posição); fica para um próximo ajuste.
- Recomendação: aprovar.
Antes: PRONTO PARA IMPLEMENTAÇÃO (20/12/2026) — definição do Murilo:
"Natural + secundárias". Regras: posições GOL, ZAG, LD, LE, VOL, MC
(meia central), MD, ME, PD, PE, CA (centroavante); cada atleta tem 1
posição natural e 0–2 secundárias (derivadas do grupo e dos 32 atributos,
determinísticas por id; CPU também). Rendimento na vaga da formação:
natural 100%; secundária −5%; mesmo setor sem a posição −12%; outro setor
−25% (substitui a penalidade de grupo atual). "Aprender posição" no plano
individual torna uma posição secundária em algumas semanas (mais rápido
até 23 anos); máximo de 3 secundárias. Save: campo novo opcional no
atleta, com migração (backfill) para saves antigos; sem perder grupo.
Telas: elenco, ficha, escalação (vaga x posição), mercado (filtro por
posição). Aceite: testes de motor (derivação, penalidade, aprendizado,
migração) e de tela.
Antes: AGUARDANDO DEFINIÇÃO (20/12/2026). Pedido do Murilo: "Implementar
posições como lateral direito, lateral esquerdo, volante, meia direita,
meia esquerda, ponta direita, ponta esquerda e centroavante. Hoje está
muito genérico" e "O jogador pode ter mais de uma posição e pode treinar
para obter novas". Hoje o atleta só tem o grupo (G/D/M/F); as formações já
têm vagas específicas (LAT D/E, ZAG, VOL, MEIA D/E, PONTA D/E, CENTROAV.,
ALA); "fora de posição" (LACUNAS G3) compara só o grupo; o plano individual
já tem "Aprender posição" (adaptação gradual) — base para treinar posições.
Afeta motor (campo novo no atleta, geração de todos os elencos, migração
de save, penalidade por vaga, escalação automática da CPU), telas
(elenco, ficha, escalação, mercado) e testes.

⸻

DIARIO-TREINO-005 — Aplicar o treino como decisão do dia (1× por semana)

Status: APROVADO e mesclado (Murilo, 21/12/2026, "Aprovado"; PR #227, v13.41.0).
Antes: REVISÃO DO PM NECESSÁRIA (20/12/2026).

Relatório da implementação:
- O que mudou para o técnico: na segunda, a decisão do dia é "Treino da
  semana" — "A comissão sugere <esquema>. <motivo>." com "Aplicar
  <sugestão>", "Manter <plano atual>" (só quando o plano atual é outro) e o
  link "Ajustar no Treino" (abre o Treino; aplicar lá responde o dia como
  "Aplicado no Treino"). Com a delegação ligada, a comissão aplica a
  sugestão ao avançar. Se uma decisão real (proposta etc.) chega na
  segunda, ela tem prioridade e o treino vai para o próximo dia de decisão
  da semana. Uma única decisão de treino por semana; conta na cota de 3–4.
- Motor (public/js/motor):
  - diario.js: rotina nova `decisaoTreino` (tema "treino", padrão
    "sugestao", rota /treino); `garantir` escolhe o treino antes das outras
    rotinas enquanto a semana não teve decisão de treino; ação
    "treinoSemana" vai ao motor por `exec`.
  - jogo.js: `contextoDoDia.treinoSemana` (sugestão da comissão =
    `planoDaComissao`, plano atual; nulo em férias ou com o treino da
    semana já aplicado); `execDoDiario.treinoSemana` troca o esquema (se
    for a sugestão) e aplica a semana de treino (a escolha do técnico vale
    nesta semana mesmo com o treino delegado à comissão);
    `fecharDecisoesResolvidas` responde a decisão de treino aberta quando o
    treino foi aplicado na tela do Treino.
  - semana.js: com o diário, a etapa de segunda de manhã não aplica mais o
    treino sozinha (era isso que impedia a decisão: o treino já estava
    aplicado antes da resposta); o fechamento da semana aplica o treino se
    a decisão não aconteceu (rede de segurança). Sem diário (ponte antiga,
    testes de equivalência), a ordem de sempre.
- Tela (carreira-v2): NewsHome — link "Ajustar no Treino" sob as opções da
  decisão quando ela tem tela própria (newshome.css, alvo de 44 px).
- Testes: novo tests/e2e/test_v2_treino_semana.js (7 verificações:
  segunda com o treino, aplicar grava o esquema, uma decisão por semana,
  proposta na segunda empurra o treino, Ajustar no Treino fecha o dia,
  delegação, 360 px). tests/unit/test_motor_diario.js: verificação nova do
  treino (14/14) e as existentes aceitam o tema "treino" (no máximo 1 por
  semana). Ajustados por a segunda agora ser o treino:
  test_v2_home_noticias (1 opção + "Ajustar no Treino" vale) e
  test_v2_diario_pessoas (treino já aplicado ao forçar outra rotina).
  v2: tsc, 231 testes e build ok. Suíte completa: 250/251; a falha
  (test_v2_subst_obrigatoria, partida ao vivo) passou 2/2 isolada —
  intermitente, sem relação com o diário.
- Evidência: docs/carreira-v2/treino-semana/evidencias/
  (treino_segunda_pendente.png, treino_segunda_resolvida.png, 390 px).
- Riscos/observações: (1) se decisões reais ocuparem todos os dias de
  decisão da semana, não há decisão de treino; o fechamento da semana
  aplica o plano atual. (2) "Aplicar a sugestão" troca o esquema salvo
  (fica para as semanas seguintes). (3) Com o diário, a ordem do sorteio
  da semana mudou (treino aplicado na resposta, não na etapa de segunda):
  resultados não são idênticos aos de antes para a mesma semente.

Antes: EM IMPLEMENTAÇÃO (20/12/2026).
Antes: PRONTO PARA IMPLEMENTAÇÃO (20/12/2026) — definição do Murilo:
"Segunda, dentro da cota". Escopo: toda segunda-feira (que já é sempre dia
de decisão) a decisão do dia é "Treino da semana": aplicar a sugestão da
comissão, manter o plano atual ou ajustar (abre o Treino). Conta como uma
das 3–4 decisões da semana; delegável (a comissão aplica a sugestão). Uma
decisão real que chegue na segunda tem prioridade; aí o treino vai para o
próximo dia de decisão da semana. Reaproveita a ação de aplicar o esquema
que ficou no diário. Aceite: em toda semana há exatamente uma decisão de
treino; teste de motor + tela.
Antes: AGUARDANDO DEFINIÇÃO (20/12/2026). Pedido do Murilo: "Aplicação do
treino deve ser decisão do dia pelo menos uma vez por semana". Desde
DIARIO-RITMO-004 (19/12/2026) a semana de treino saiu do diário (temas:
escalação, formação, conversa, renovação; cota de 3–4 dias); a ação de
aplicar o esquema da semana continua no motor (entradas antigas).

⸻

AUDITORIA-TELAS-006 — Padrão da Home em todas as telas do TL Manager

Status: CICLO 8 APROVADO (Murilo, 20/12/2026, "Sim") — todas as telas
P1 e P2 restantes; com ele, todo o índice está no padrão da Home.
Ciclo 7 APROVADO e mesclado (Murilo, 20/12/2026, "Aprova"; PR #223) —
centrais e classificação (TL-016, 018, 037); com ele, os 75 P0 no padrão.
Ciclo 6 APROVADO e mesclado (Murilo, 20/12/2026, "Aprovado"; PR #222) —
elenco e tática (TL-046, 047, 049, 051, 056, 057, 060–065, 067, 130,
131), 15 telas.
Ciclo 5 APROVADO e mesclado (Murilo, 20/12/2026, "Aprovado"; PR #221) —
operações críticas (TL-084, 086, 087, 088, 094, 097, 102, 111, 112, 113,
114), 11 telas.
Ciclo 4 APROVADO e mesclado (Murilo, 20/12/2026, "Aprovado"; PR #220) —
mercado: seção 08_mercado inteira (TL-071 a 083, 125 a 128), 17 telas.
Ciclo 3 APROVADO e mesclado (Murilo, 20/12/2026, "Aprovado"; PR #219) —
criação e save: 02_acesso (TL-005 a 015) + TL-110 e TL-136, 13 telas.
Ciclo 2 APROVADO e mesclado (Murilo, 20/12/2026, "Aprovado"; PR #218) —
escalação, partida e pós-jogo (seção 04_partida, 24 telas).
Ciclo 1 APROVADO e mesclado (Murilo, 20/12/2026, "Aprovar e seguir para o
ciclo 2"; PR #217) — padrão transversal + Home, decisões e notificações
(TL-001, 002, 003, 004, 117, 118, 120, 121, 122).
Antes: ciclo 8 REVISÃO DO PM NECESSÁRIA (20/12/2026); ciclo 8 EM IMPLEMENTAÇÃO (20/12/2026); ciclo 7 APROVADO (20/12/2026); ciclo 7 REVISÃO DO PM NECESSÁRIA (20/12/2026); ciclo 7 EM IMPLEMENTAÇÃO (20/12/2026); ciclo 6 APROVADO (20/12/2026); ciclo 6 REVISÃO DO PM NECESSÁRIA (20/12/2026); ciclo 6 EM IMPLEMENTAÇÃO (20/12/2026); ciclo 5 APROVADO (20/12/2026); ciclo 5 REVISÃO DO PM NECESSÁRIA (20/12/2026); ciclo 5 EM IMPLEMENTAÇÃO (20/12/2026); ciclo 4 APROVADO (20/12/2026); ciclo 4 REVISÃO DO PM NECESSÁRIA (20/12/2026); ciclo 4 EM IMPLEMENTAÇÃO (20/12/2026); ciclo 3 APROVADO (20/12/2026); ciclo 3 REVISÃO DO PM NECESSÁRIA (20/12/2026); ciclo 3 EM IMPLEMENTAÇÃO (20/12/2026); ciclo 2 APROVADO (20/12/2026); ciclo 2 REVISÃO DO PM NECESSÁRIA (20/12/2026); ciclo 2 EM IMPLEMENTAÇÃO (20/12/2026); ciclo 1 APROVADO (20/12/2026); REVISÃO DO PM NECESSÁRIA (20/12/2026); EM IMPLEMENTAÇÃO (20/12/2026); PRONTO PARA IMPLEMENTAÇÃO (20/12/2026).
Pedido (Murilo, 20/12/2026): pacote "Touchline — TL Manager | Auditoria e
handoff por tela" (19/12/2026), guardado em docs/carreira-v2/auditoria-telas/
(00_INDICE.md, 00_PADRAO_TRANSVERSAL.md, referências Home e Pré-jogo, 138
especificações por tela: 75 P0, 57 P1, 6 P2).
Aprovação final: Murilo (por ciclo/PR).

Escopo: só a apresentação das telas do TL Manager (carreira-v2) no padrão
da Home aprovada, com o ajuste final de respiro no topo (12 px após a área
segura; 12–16 px do cabeçalho ao conteúdo). Motor, regras de jogo, save,
TL Player, admin e marketing ficam fora. Uma PR por ciclo/módulo, com
capturas 390 px antes/depois, critérios e arquivos por tela.

Sequência (do índice): 1) padrão transversal (tokens/componentes só do TL
Manager, sem mexer na Home aprovada); 2) P0 por ciclo (Home/decisão/avanço;
escalação/partida/pós-jogo; criação/save; mercado; operações críticas);
3) P1; 4) P2; QA mobile em cada ciclo.

Mudança de comportamento já especificada (não é só visual):
- Decisão do dia em um toque: a referência da Home foi atualizada
  (HOME-03): tocar na opção já executa e registra; sai o "Confirmar
  decisão" da HOME-REDESIGN-005. Erro mantém pendente; toque repetido
  não grava duas vezes.

Respostas do Murilo (20/12/2026):
- Fonte: "Adicionar Inter local" — Inter (OFL) empacotada em /fonts, fonte
  de texto única em todas as telas, inclusive na Home aprovada.
- Cadência: "Um ciclo por vez" — implemento, entrego, espero aprovação,
  faço o merge e sigo para o próximo.

Relatório do ciclo 8 (chapéu implementador)

Escopo: as telas P1 e P2 que ainda não estavam no padrão, de 13 arquivos
de tela (Club, More, Games, Season, SquadPlus, Training, Week, Hubs,
Explore, Athlete, Board, Calendar, PostMatch). Os P1/P2 que já tinham
entrado de carona em ciclos anteriores foram só conferidos. Sem mudança
de regra, motor ou save.

O que muda em todas:
- a raiz de cada tela (e cada folha inferior) liga a classe .tl: Inter,
  título 21, margem lateral da Home (16 px), cabeçalho sem a marca;
- sai a barrinha dourada abaixo do título (tb-bar);
- títulos objetivos no lugar de slogans, sem ponto final. Exemplos:
  "Fortaleça a comissão." → Comissão técnica; "Parceiros abrem portas."
  → Clubes parceiros; "Cada movimento conta." → Extrato; "Amplie seu
  alcance." → Olheiros; "Sua vitrine." → Conquistas; "Veja sua posição."
  → Ranking; "Mais opções de jogo." → Loja; "Do seu jeito." →
  Configurações; "Como podemos ajudar?" → Ajuda; "O jogo em números." →
  Estatísticas; "O histórico do duelo." → Histórico do confronto;
  "Conheça seu jogador." → Ficha do jogador; "Compare lado a lado." →
  Comparar jogadores; "Conheça o adversário." → Elenco do clube;
  "Prepare a semana." → Treino da semana; "Entre em campo." → Amistoso;
  "Nos bastidores." → Bastidores; "Seu clube." → Clube. Títulos de copa
  e liga perdem o ponto final ("A caminho da taça", "A Copa é sua",
  "Fora desta Copa", "Premier League");
- saem os subtítulos que só repetiam o slogan ("Profissionais que
  trabalham com você.", "Créditos e itens disponíveis." etc.); ficam os
  que dão contexto real (temporada, clube, saldo, competição);
- Calendário e Diretoria trocam o cabeçalho em caixa alta ("CALENDÁRIO /
  Seu próximo compromisso.", "DIRETORIA / O que o clube espera.") por
  título + linha de contexto ("Próximos jogos e resultados da
  temporada.", "Metas e objetivos da diretoria."); contexto do cabeçalho
  Início e Clube.

Testes:
- v2: tsc ok, 231 unitários ok, build ok.
- Atualizados os textos/seletores esperados em 24 testes e2e (títulos
  novos; .screen-title/.screen-sub no Calendário e na Diretoria; margem
  da Home em Calendário e Diretoria no test_v2_sistema).
- Suíte completa: 249/249 (a primeira rodada achou 8 testes com o texto
  antigo; corrigidos e a suíte inteira rodou de novo).

Evidência: docs/carreira-v2/auditoria-telas/evidencias/ciclo8/{antes,
depois}, 42 telas em 390 px cada.

Limites conhecidos:
- /clube-ver não abriu no roteiro de captura (precisa de outro
  parâmetro); a tela recebeu as mesmas mudanças e passa nos testes.
- No save de captura, /semana e /amistoso redirecionam para o Início
  (estado do calendário); as telas foram conferidas pelos testes
  test_v2_semana e test_v2_tatica_treino.
- A cor e o espaçamento internos de listas e cartões seguem os tokens
  já existentes; não houve redesenho de layout além do cabeçalho.

Recomendação: aprovar. Com o ciclo 8, todas as telas do índice (P0, P1
e P2) ficam no padrão da Home.

Relatório do ciclo 7 (chapéu implementador)

Escopo: centrais e classificação — os últimos P0 do índice: TL-016 Jogos,
TL-018 Mais e TL-037 Classificação (3 telas; a classificação vale também
quando aberta pela partida e pelo pós-jogo). Todas ligam a classe .tl.
Sem mudança de regra, motor ou save. Com este ciclo, os 75 P0 do pacote
estão no padrão.

Títulos objetivos: "Seus jogos." → Jogos; "Seu jogo continua." → Mais
(sai "Conta, carreira e preferências."); "A disputa continua." →
Classificação (sai "Confira a tabela do … e os resultados da rodada.").
O contexto do cabeçalho deixa de repetir o título (Jogos e Mais → Início;
Classificação → Jogos, ou Resultado quando aberta pela partida).

Por tela:
- TL-016 Jogos: o próximo jogo vem primeiro, num bloco (confronto, data e
  rodada) que abre o calendário; os destinos ficam em "Agenda"
  (Calendário), "Competições" (Tabela, Copa do Brasil, copas
  continentais, ligas do mundo — conforme o save) e "Análise"
  (Estatísticas). Disponibilidade por save preservada.
- TL-018 Mais: "Carreira" (Explorar, Perfil do treinador, Conquistas,
  Premiações, Ranking, Saves), "Conta" (Loja), "Configurações"
  (Preferências, Configurações) e "Suporte" (Central de ajuda, Histórico
  de atualizações); "Sair" isolado no fim, em vermelho, com "Sua carreira
  fica salva".
- TL-037 Classificação: seletor de divisão em 44 px; competição e rodada
  alinhadas à esquerda em 15/12; tabela com posição, escudo, nome e
  pontos em destaque e, além de J, as colunas V e SG (somem abaixo de
  340 px para não comprimir o nome); seu clube com fundo leve, não mais
  só a linha verde; resultados, próxima rodada e Copa em 14 sem a fonte
  condensada.

Divergências / decisões para o PM:
1. TL-018 pede "logout com proteção adequada": "Sair" ficou isolado, em
   vermelho e com o aviso de que a carreira fica salva, mas sem
   confirmação — sair não apaga nada (o save está no servidor) e a regra
   transversal é não criar confirmação extra para o que não é destrutivo.
   Se quiser confirmação, é um ajuste pequeno.
2. TL-037 pede "estatísticas sem compressão": entraram V e SG; gols pró e
   contra (GP/GC) e derrotas ficaram de fora para caber a 360 px sem
   cortar o nome. Ficam nas Estatísticas.
3. "Saves" foi para o grupo Carreira (antes era o penúltimo item da
   lista); o teste de navegação passou a esperar a nova ordem.
4. O teste de sistema passa a esperar margem 16 px também na Tabela.
5. A tela Clube (TL-017, P1) usa o mesmo componente mas não entrou: o
   título "Seu clube." fica para o ciclo dos P1.

Testes ajustados: test_v2_navegacao (Jogos; ordem do Mais),
test_v2_tabela (Classificação), test_v2_sistema (margem 16 na Tabela).

Validação: tsc ok; v2 231/231; build ok; testes da área (navegação,
tabela, tabela na partida, resultado, jogos e mais, calendário, mundo,
início, notícias, foco, corte, sistema) ok; suíte completa 249/249.

Evidências 390 px antes/depois:
docs/carreira-v2/auditoria-telas/evidencias/ciclo7/{antes,depois}/
(Jogos, Mais e Classificação, com páginas inteiras e a tabela completa).

Arquivos: carreira-v2/src/screens/Hubs.tsx (Jogos, Mais), Table.tsx,
domain/table.ts (V e SG na linha, derivados da classificação que já
existe), styles/tl.css; public/carreira (build); testes citados acima.

Critérios: atendidos — padrão TL nas 3 telas (respiro do topo, título 21,
seções 15/650, linhas 14/12, alvos ≥ 44 px, sem slogans nem caixa-alta
dourada), próximo jogo como elemento principal em Jogos, Mais agrupado
com Sair isolado, tabela com os dados prioritários legíveis a 360 px.
Pendentes — validação em Safari/iPhone PWA (fora do alcance aqui) e as
divergências acima. Encerrados os P0; seguem os P1 (57) e P2 (6) quando
você decidir.

Relatório do ciclo 6 (chapéu implementador)

Escopo: elenco e tática — os P0 de 06_elenco e 07_tatica_treino:
TL-046 Elenco, 047 Perfil do jogador, 049 Conversa com atleta, 051
Contratos, 056 Ações do atleta, 057 Preparação, 060 Tática (central),
061 Instruções táticas, 062 Tática por setor, 063 Esquemas táticos, 064
Marcação, 065 Instruções individuais, 067 Condição do elenco, 130
Negociar contrato (folha), 131 Renovar contrato (folha) — 15 telas.
Todas ligam a classe .tl; as folhas também. Sem mudança de regra, motor
ou save.

Títulos objetivos: "ELENCO / Seu time começa aqui." → Elenco; "Abra o
diálogo." → Conversa ("Conversa encerrada." → Conversa encerrada);
"Cuide da continuidade." → Contratos; "Seu time em campo." → Tática; "Dê
seu ritmo." → Instruções táticas; "Ajuste cada setor." → Instruções por
setor; "Guarde sua ideia." / "Seu plano de jogo." → Esquemas táticos;
"Acompanhe de perto." → Marcação individual; "Instruções individuais." →
sem ponto; "Cuide do elenco." → Condição do elenco; "Mantenha seu
jogador." → Renovar contrato. O contexto do cabeçalho deixa de repetir o
título (Conversa → Elenco, Contratos → Clube, Tática central → Escalação,
Preparação → Pré-jogo).

Por tela:
- TL-046 Elenco: resumo (jogadores · fora · condição média), busca e
  filtros primeiro, grupos por posição recolhíveis com a contagem,
  linhas 14/12 com camisa 36; treino, condição, contratos e contratar
  vão para "Gestão do elenco", no fim.
- TL-047 Perfil: identidade compacta (camisa 64, nome 21, posição,
  número) e, acima da lista, Situação · Overall · Condição em três
  blocos; a lista completa e as ações seguem abaixo.
- TL-049 Conversa: jogador, moral e situação; "Como falar com ele" com as
  três respostas em lista (o toque já envia, sem CTA redundante).
- TL-051 Contratos: o subtítulo diz quantos contratos terminam nesta
  temporada e a regra da renovação uma vez só (antes repetida em cada
  linha); salário e término lado a lado sob o nome; término em dourado
  só quando vence; "Renovar" só onde cabe.
- TL-056 Ações do atleta: ações agrupadas pela consequência — "Dia a dia"
  (ficha, conversar, plano, comparar) e "Vínculo" (negociar); para atleta
  de outro clube, "Conhecer o atleta" e "Negociação".
- TL-057 Preparação: ordem de preparação — adversário, regras do jogo,
  conselho da comissão (bloco neutro, sem dourado) e atalhos (desenhos,
  histórico do confronto); título 21 e linha de contexto cinza.
- TL-060 a 065 Tática: títulos objetivos, escalas com passos de 44 px e
  rótulos 14/12, sem a fonte condensada; a central mostra a formação e
  os módulos em linhas.
- TL-067 Condição: menor condição primeiro, o valor na própria linha
  (vermelho só para quem corre risco) e o total em risco no subtítulo.
- TL-130 / 131 Folhas: no padrão TL; a renovação mostra salário atual e
  sugerido lado a lado antes do campo.

Correção de carona: nas escalas de tática dentro do padrão TL o passo
escolhido ficava sem número visível (o estilo de "preenchido" do ciclo 2
cobria o de "escolhido"); corrigido em tl.css — vale também para o
Ajustar tática da partida.

Divergências / decisões para o PM:
1. TL-046 pede grupos "em accordion": ficaram recolhíveis, mas abertos
   por padrão (fechar tudo esconderia o elenco na primeira visita).
2. TL-047 fala em "abas": o perfil do elenco não tem abas hoje (as abas
   Geral/Atributos/Comparar são do perfil único /atleta, TL-048, P1). Os
   indicadores principais ficaram acima da lista, sem criar abas.
3. Os resultados da renovação ("Proposta aceita." / "Proposta
   recusada.") mantêm o texto, como os resultados do ciclo 5.
4. O teste de sistema passa a esperar margem 16 px também em Elenco e
   Perfil (padrão TL).
5. A captura da folha de renovação (TL-131) não saiu no "antes"/"depois"
   automático porque o save novo não tem contrato vencendo na temporada;
   a folha é coberta pelos testes de renovação.

Testes ajustados: test_s4_b3_004_contratos e test_v2_elenco_avancado
(Contratos, Conversa, Conversa encerrada), test_v2_tatica_treino (Tática,
Instruções táticas, Instruções por setor, Esquemas táticos, Marcação
individual, Condição do elenco), test_v2_sistema (margem 16 em Elenco e
Perfil), test_v2_nomes_lances (grupo da Base pela classe).

Validação: tsc ok; v2 231/231; build ok; testes da área (elenco, elenco
avançado, contratos, renovação, atleta, explorar/preparação, tática e
treino, marcação, negociar, camisa, favoritos, sistema, navegação,
empréstimo, corte, colocar à venda, foco, moral) ok; suíte completa
248/249 na primeira rodada; a falha (test_v2_nomes_lances) era real — o teste achava o grupo da Base pela tag section, que virou bloco recolhível; ajustado para a classe do grupo e passou.

Evidências 390 px antes/depois:
docs/carreira-v2/auditoria-telas/evidencias/ciclo6/{antes,depois}/
(14–15 telas de cada lado mais as versões de página inteira).

Arquivos: carreira-v2/src/screens/Squad.tsx, Profile.tsx, SquadPlus.tsx
(Conversa, Contratos, Renovar), Athlete.tsx (Ações), Explore.tsx
(Preparação), Tactics.tsx, Training.tsx (Condição), styles/tl.css;
public/carreira (build); testes citados acima.

Critérios: atendidos — padrão TL nas 15 telas (respiro do topo, título
21, seções 15/650, linhas 14/12, CTA 44, sem caixa-alta dourada nem
slogans), busca no topo do elenco, indicadores do atleta acima da
lista, vencimentos em evidência, ações separadas por consequência,
condição ordenada por risco. Pendentes — validação em Safari/iPhone PWA
(fora do alcance aqui) e as divergências acima. Fica o ciclo 7
(centrais e classificação: TL-016, 018, 037).

Relatório do ciclo 5 (chapéu implementador)

Escopo: operações críticas — os P0 de dinheiro e destino da carreira:
TL-084 Finanças, 086 Orçamento da diretoria, 087 Teto salarial, 088
Banco e crédito, 094 Obra do estádio, 097 Contratar olheiro, 102
Categorias de base, 111 Fim de temporada, 112 Demissão, 113 Nova
temporada, 114 Proposta de clube (11 telas). Todas ligam a classe .tl;
as folhas de confirmação também. Sem mudança de regra, motor ou save.

Títulos objetivos: "Peça reforço." → Orçamento da diretoria; "Ajuste o
teto." → Teto salarial; "Empréstimo bancário." → Empréstimo bancário;
"O clube em obras." → Obra do estádio (e "Faça o clube crescer." →
Estádio, mesma tela); "Monte sua rede." → Contratar olheiro; "O futuro
está aqui." → Categorias de base; "Temporada encerrada." → Fim de
temporada; "O ciclo terminou." → Demissão; "Temporada 2024." →
Temporada 2024; "Um novo caminho." → Proposta de clube. Saem os slogans
("Cuide do seu clube.", "Uma nova temporada começa." etc.); ficam os
subtítulos que informam. Resultados ("Pedido aprovado." / "Pedido
negado.") mantêm o título.

Por tela:
- TL-084 Finanças: cabeçalho com voltar e "Clube"; saldo disponível num
  bloco em destaque (28/700, vermelho se negativo); folha × teto e o
  orçamento (espaço na folha, transferências, parcelas) em linhas com o
  número à direita; as ações de dinheiro juntas em "Gestão do caixa"
  (empréstimo bancário quando houver, ajustar teto, pedir orçamento);
  depois as últimas movimentações e, por fim, os atalhos (elenco,
  mercado, patrocínios, estádio, comissão).
- TL-086 Orçamento da diretoria: orçamento atual (teto e caixa) em linhas
  comparáveis, regra da diretoria, atalho do teto e o CTA.
- TL-087 Teto salarial: hoje (teto, folha, caixa, reservado) sem duplicar,
  ajuste em opções de 44 e o campo com o limite logo abaixo.
- TL-088 Banco: com empréstimo ativo, "Saldo devedor" e "Parcela mensal"
  lado a lado antes do detalhe; oferta, pedido e "Como fica" (parcela,
  juros, total, caixa depois) em seções separadas; quitar/contratar só
  com confirmação, como antes.
- TL-094 Obra do estádio: melhoria, custo, prazo, lugares a mais e
  situação em linhas; andamento e concluídas em seções 15/650.
- TL-097 Contratar olheiro: candidatos em linhas comparáveis (região,
  avaliação, rede, salário) com "Contratar" ao lado.
- TL-102 Categorias de base: abas por categoria (14/600), atletas com
  posição · idade · overall · potencial.
- TL-111 Fim de temporada: sai a foto do estádio; um bloco compacto com
  a posição (40/700), a competição e o clube; meta com ✓/✗ e texto;
  classificação, histórico e compartilhar título em linhas.
- TL-112 Demissão: motivo em texto 14, passagem em linhas, um CTA.
- TL-113 Nova temporada: virada, objetivo, temporada anterior, base e
  finanças em seções 15/650 e linhas; CTA "Começar temporada".
- TL-114 Proposta de clube: clube interessado e clube atual em seções
  com as mesmas linhas (divisão, orçamento, posição, reputação);
  "Aceitar e mudar de clube" com confirmação, "Recusar" como texto.

Divergências / decisões para o PM:
1. O índice chama de "operações críticas" um ciclo só; os P0 que faltam
   são 32. Este ciclo pegou os 11 de dinheiro e destino da carreira;
   ficam para os próximos: ciclo 6 elenco e tática (TL-046, 047, 049,
   051, 056, 057, 060–065, 067, 130, 131) e ciclo 7 centrais e
   classificação (TL-016, 018, 037).
2. TL-114 pede comparar os dois clubes: ficaram em duas seções com as
   mesmas linhas, uma abaixo da outra (lado a lado não cabe a 390 px
   com o escudo e o nome).
3. A tela Estádio (TL-093, P1) entrou junto por ser o mesmo componente
   da obra (título "Estádio").
4. O teste de sistema conferia a cor do "Voltar" pelo tom antigo do texto
   (#f5f7fa); passou a aceitar também o tom TL (#f4f6fa).

Testes ajustados: test_v2_financas (ordem dos atalhos), test_v2_sistema
(margem 16 em Finanças, tom do texto TL), test_board e test_v2_jogos_mais
("Orçamento da diretoria"), test_v2_clube (Estádio, Obra do estádio,
Contratar olheiro, Categorias de base), test_v2_onboarding e
test_v2_temporada (Fim de temporada, Temporada N, Proposta de clube,
Demissão).

Validação: tsc ok; v2 231/231; build ok; testes da área (financas, banco,
clube, oferta custo, saf, sistema, teto caixa, board, board goals,
jogos_mais, onboarding, onboarding mundo, temporada, diretoria,
reputação/propostas) ok; suíte completa 248/249 (a falha foi test_v2_home_noticias, do Início, que não mudou neste ciclo; passou ao repetir sozinho).

Evidências 390 px antes/depois:
docs/carreira-v2/auditoria-telas/evidencias/ciclo5/{antes,depois}/
(13 telas de cada lado mais as versões de página inteira, incluindo fim
de temporada com e sem meta e a confirmação da proposta de clube).

Arquivos: carreira-v2/src/screens/Finance.tsx, Bank.tsx, More.tsx
(Orçamento e Teto), Club.tsx (Estádio/Obra, Contratar olheiro, Base),
Season.tsx (Fim de temporada, Nova temporada, Demissão, Proposta de
clube), styles/tl.css; public/carreira (build); testes citados acima.

Critérios: atendidos — padrão TL nas 11 telas (respiro do topo, título
21, seções 15/650, linhas 14/12 com números alinhados, CTA 44, sem
caixa-alta dourada nem foto de fundo), saldo em destaque, ações de
dinheiro agrupadas, dívida e parcela comparáveis, fim de temporada
compacto. Pendentes — validação em Safari/iPhone PWA (fora do alcance
aqui) e as divergências acima.

Relatório do ciclo 4 (chapéu implementador)

Escopo: seção 08_mercado inteira — TL-071 a 083 e TL-125 a 128 (17 telas,
todas em carreira-v2/src/screens/Market.tsx). Todas ligam a classe .tl;
as 9 folhas do mercado também. Sem mudança de regra, motor ou save.

Títulos objetivos (saem os slogans e a barra dourada):
"Busque seu reforço." → Mercado; "Conheça seu reforço." → Alvo de
mercado; "Faça sua oferta." → Proposta de compra; "Suas negociações." →
Minhas propostas; "A negociação continua." → Negociação; "Jogadores no
mercado." → Minhas vendas; "Escolha a melhor oferta." → Ofertas de venda;
"Combine o empréstimo." → Proposta de empréstimo; "Seu histórico começa."
e "O mercado do clube." → Histórico de transferências; "Uma oferta
chegou." → Oferta recebida; "Jogadores para empréstimo." → Empréstimos;
"Clubes de outros países." → Mercado mundial. Folhas: Filtros, Condições
de pagamento, Aumentar proposta, Confirmar contratação, Confirmar venda,
Colocar à venda. Subtítulos-slogan saíram; ficaram só os que informam
(prazo da resposta, condições do empréstimo, regra dos agentes livres).
Telas de resultado ("Proposta enviada.", "Reforço contratado.", "Venda
concluída." etc.) mantêm o título.

Por tela:
- TL-071 Mercado: busca e Filtros logo após o título, depois Favoritos e
  a janela (12, cinza); a proposta recebida vira alerta dourado (o único
  dourado da tela); os seis atalhos viram blocos compactos em duas
  colunas com o número em andamento num selo verde; o resumo da janela e
  a lista vêm depois. A linha de valor sob cada atleta passou a meta 12
  com o valor à direita.
- TL-072 Alvo: identidade, idade/overall/potencial/contrato/salário/valor
  em linhas 14, atributos em seção 15/650, CTA "Fazer proposta".
- TL-073 Proposta de compra: resumo do alvo, campos com rótulo 13 cinza e
  entrada de 44, pagamento/cláusulas em linhas, "Antes de enviar" com o
  impacto (como antes).
- TL-074 Minhas propostas: agrupadas por "Com resposta do clube",
  "Aguardando resposta" e "Acordos fechados", com contagem.
- TL-075 Negociação: com contraproposta, "Você ofereceu" e "O clube pede"
  lado a lado (o pedido do clube em alerta dourado); aceitar (CTA),
  aumentar (linha) e desistir (texto vermelho) ficam diferentes.
- TL-076 Minhas vendas: uma linha por atleta (posição · pedido · mercado)
  com "N propostas"/"Sem propostas" à direita; ver propostas e retirar
  como antes.
- TL-077 Ofertas de venda: ofertas em linhas comparáveis (valor, parcelas,
  quanto entra agora); os selos ("Mais dinheiro agora", "Maior valor
  garantido") ficam neutros, sem dourado.
- TL-078 Empréstimos: "Saída · disponíveis para empréstimo" e "Entrada ·
  chegaram emprestados" separadas (a entrada lista quem está no elenco
  por empréstimo e quanto do salário você paga).
- TL-079 Proposta de empréstimo: duração, % do salário e cláusula em
  opções de 44 (14/600), custo mensal logo abaixo.
- TL-080 Histórico de transferências: abas Compras/Vendas/Empréstimos
  (operação), data em cada linha; vazio com a mesma tela e o aviso.
- TL-081 Oferta recebida: clube, valor em destaque, parcelamento, valor
  de mercado e diferença; Aceitar/Recusar.
- TL-082 Agentes livres: lista com margem lateral (antes encostava na
  borda e cortava o texto a 390 px), salário pedido em destaque "/mês".
- TL-083 Mercado mundial: chips de país compactos, busca e linhas com
  escudo (como antes, no padrão TL).
- TL-125 Filtros: agrupados em Perfil (posição, overall, idade), Origem
  (país/liga/divisão, clube), Negócio (disponibilidade, valor, favoritos)
  e Ordenação; contagem de filtros ativos no topo; "Aplicar filtros" e
  "Limpar filtros" num rodapé fixo da folha.
- TL-126 Condições de pagamento: entrada e saldo em opções alinhadas com
  o resumo "Entrada de … e N parcelas de …".
- TL-127 Aumentar proposta: campo de 44 com o valor sugerido já
  preenchido; o valor atual e o pedido do clube ficam lado a lado na
  Negociação, logo atrás da folha.
- TL-128 Colocar à venda: valor de mercado ao lado do valor pedido.

Padrão novo no tl.css (vale para qualquer tela .tl): rótulo de campo
(.pr-label) 13/600 cinza, opções (.pr-seg-btn) 14/600 Inter com borda
discreta, entrada (.pr-input) 15. Antes eram 17–18 na fonte condensada.

Divergências / decisões para o PM:
1. TL-078 pede entrada e saída separadas; a entrada é só leitura (quem
   chegou emprestado). Pedir empréstimo continua pela ficha do alvo.
2. TL-127 pede "valor atual vs novo": a folha mostra só o novo valor; o
   atual e o pedido do clube ficam lado a lado na Negociação,
   logo atrás da folha.
3. TL-080 pede agrupar por período: mantive as abas por operação e a data
   em cada linha (agrupar por janela exigiria um dado que o histórico não
   guarda hoje).
4. Os textos dos atalhos ("Meus jogadores para empréstimo", "Histórico de
   negociações") ficaram, pois testes e o caminho do usuário dependem
   deles; só mudou o formato.

Testes ajustados (só títulos): test_v2_mercado, test_v2_mer,
test_mercado_negociacao, test_mercado_concorrencia, test_ux_mercado_001,
test_colocar_a_venda, test_historico_negociacoes, test_mercado_multi_divisao,
test_mercado_filtros_ampliados, test_comissao_mercado_proposta,
test_v2_oferta_custo, test_v2_clube, test_v2_financas, test_v2_nomes_lances,
test_v2_agentes_livres, test_v2_onboarding_mundo.

Validação: tsc ok; v2 231/231; build ok; testes da área (23: mercado,
mer, negociação, concorrência, ux_mercado, colocar à venda, histórico,
multi divisão, filtros ampliados, comissão, oferta custo, clube, finanças,
nomes lances, agentes livres, favoritos, janela, empréstimo disponível,
empréstimos idade, loan advanced, mundo, onboarding mundo, elenco
avançado) ok; suíte completa 249/249.

Evidências 390 px antes/depois:
docs/carreira-v2/auditoria-telas/evidencias/ciclo4/{antes,depois}/
(21 telas de cada lado mais as versões de página inteira; inclui o
Mercado com proposta recebida, histórico vazio e as quatro folhas).

Arquivos: carreira-v2/src/screens/Market.tsx, styles/tl.css;
public/carreira (build); testes citados acima.

Critérios: atendidos — padrão TL nas 17 telas (respiro do topo, título
21, seções 15/650, linhas 14/12, CTA 44, sem caixa-alta dourada; dourado
só em proposta recebida e contraproposta), busca primeiro no Mercado,
atalhos compactos, propostas agrupadas, contraproposta lado a lado,
vendas em uma linha, empréstimo entrada/saída, filtros agrupados com
rodapé fixo, agentes livres sem corte a 390 px. Pendentes — validação em
Safari/iPhone PWA (fora do alcance aqui) e as divergências acima.

Relatório do ciclo 3 (chapéu implementador)

Escopo: TL-005 a 015 (acesso e criação de carreira) e TL-110 / TL-136
(save e backup). Todas ligam a classe .tl; folhas de confirmação também.
Sem mudança de regra, motor ou save.

Por tela:
- TL-005 Carregamento: só a marca, a barra discreta e "Carregando…" (13,
  cinza), no fundo da Home; sai a foto do túnel. O fluxo de carregamento
  e os estados de erro de cada tela não mudaram.
- TL-006 Login: logo completa menor, título "Entrar na sua conta" (sai
  "Volte para o jogo."), campos de 44 px, erro junto ao formulário, um CTA;
  sai a foto do estádio.
- TL-007 Primeiro acesso: "Carreira criada", clube numa linha (escudo 48,
  competição · temporada), "Objetivo da diretoria" e "Próximo jogo" em uma
  linha com escudos 20; "Ir para o clube" fixo no rodapé (entra uma vez,
  com replace, como antes).
- TL-008 Boas-vindas: ícone 48, título 21, texto 14, pontos de progresso
  pequenos; "Pular" e "Avançar/Começar" como antes (não reabre).
- TL-009 Assistente: barra compacta (passo em 12 cinza, tarefa 14/600),
  "Pular etapa" e "Continuar" lado a lado; a barra ocupa ~110 px em vez de
  ~186 e não cobre o CTA da tela.
- TL-010 Recompensa: "Recompensa diária" com "Dia N de 7", grade de 7 dias
  compacta, "Hoje" com o valor em 18/700; resgate e estado "Já recebida"
  como antes.
- TL-011 Países: título "Países", busca por nome (sem acento), grupos por
  região em 15/650, linhas 14/12 com caixa verde, contador no rodapé.
- TL-012 Divisões: grupos por país que recolhem (contador "1 de 3"); a
  seleção fica ao recolher.
- TL-013 Copas: agrupadas por quem disputa (Brasil, América do Sul,
  Europa); a linha mostra só o critério (sai o "Com clube da …" repetido);
  "Não se aplica ao seu clube" continua.
- TL-014 Clube e treinador: nome do treinador em campo de 44, filtros de
  país/divisão em chips de 44, clubes em linhas comparáveis (escudo 32,
  nome, cidade) e prévia (elenco, orçamento, objetivo) sem caixa-alta.
- TL-015 Revisão: seções compactas com "Editar" em cada uma, contagem de
  atletas e um CTA; criação única e erro mantendo o rascunho como antes.
- TL-110 Carreira salva: título "Carreira salva", cartão "Em uso" (clube,
  temporada, rodada, caixa, data e hora da gravação e selo "Ativa"),
  backup numa seção própria e "Reiniciar carreira" separado em "Recomeçar".
- TL-136 Backup e restauração: seção "Backup e restauração" (situação da
  cópia, exportar, importar, trazer a cópia da conta); a confirmação de
  substituir continua com "Manter a atual" em destaque e a validação do
  arquivo antes de restaurar.

Divergências / decisões para o PM:
1. TL-110 pede "carreiras salvas" com lista; o jogo tem uma carreira por
   conta. Mantive uma linha só ("Em uso") e o título no singular.
2. TL-012 pede grupos expansíveis: ficam abertos por padrão e recolhem
   por toque; a escolha não muda ao recolher.
3. TL-010 é P2 e entrou por ser da mesma seção (02_acesso).

Testes ajustados: test_v2_acesso (primeira entrada .fe-club, título),
test_v2_temporada (primeira entrada .fe-club), test_v2_inicio e
test_s4_b2_002_login (título do login; o token de erro é lido dentro da
tela .tl), test_v2_jogos_mais (título "Carreira salva").

Validação: tsc ok; v2 231/231; build ok; testes da área (acesso, inicio,
login, onboarding, onboarding_mundo, assistente_inicio, jogos_mais,
offline, mundo, sistema, foco, temporada, saf) ok; suíte completa
249/249.

Evidências 390 px antes/depois:
docs/carreira-v2/auditoria-telas/evidencias/ciclo3/{antes,depois}/
(24 capturas de cada lado, incluindo erro de login, países vazio, clube
sem escolha e as folhas de reiniciar e restaurar).

Arquivos: carreira-v2/src/screens/Access.tsx, NewCareer.tsx,
Onboarding.tsx, DailyReward.tsx, More.tsx (Saves e Backup),
styles/tl.css; public/carreira (build); testes citados acima.

Critérios: atendidos — padrão TL nas 13 telas (respiro do topo, título
21, seções 15/650, linhas 14/12, CTA 44, sem caixa-alta dourada), busca e
contador nos países, grupos nas divisões e copas, linhas comparáveis de
clube, revisão compacta, save com backup e risco separados. Pendentes —
validação em Safari/iPhone PWA (fora do alcance aqui) e as divergências
acima.

Relatório do ciclo 2 (chapéu implementador)

Escopo: TL-019 Pré-jogo (pela referência TL_Manager_Pre_Jogo_Claude.md,
PRE-01 a PRE-10); Escalação TL-020, 021, 022, 023, 123, 124; Partida
TL-024 a 031, 132, 133, 134; Pós-jogo TL-032 a 035, 119, 137. Todas as
telas ligam a classe .tl (padrão do ciclo 1); as folhas recebem .tl também.

TL-019 Pré-jogo (a única com comportamento novo):
- PRE-01: cabeçalho da Home (marca + escudo), título "Pré-jogo" 21/700 com
  "Voltar", confronto em uma linha (escudos 20) e "competição · rodada ·
  data". Sem slogan.
- PRE-02: aviso curto em dourado só quando há pendência, com título
  ("Escalação incompleta" / "Escalação com pendência") e frases exatas:
  "Falta 1 titular.", "Faltam 2 reservas, sendo 1 goleiro.", "Titular fora:
  X (lesionado).", "Substitua 1 reserva por um goleiro disponível.", e a
  mensagem do motor para repetido / fora do elenco / estrangeiros.
- PRE-03: dois contadores (Titulares N/11, Reservas N/11) com check verde ou
  alerta e o motivo curto ("sem goleiro reserva", "faltam 2"); tocar abre a
  Escalação (reservas rolam até o banco, /escalacao#banco).
- PRE-04: campinho de ~290 px na largura de 390, formação real, camisa e
  nome, goleiro com uniforme próprio, "Editar escalação" e o campo levam
  à edição existente.
- PRE-05: linha "Banco de reservas · N atletas · sem goleiro reserva".
- PRE-06/07: um CTA verde por estado: "Completar banco" (só o banco; os
  titulares não mudam), "Completar escalação" (só as vagas com problema;
  os titulares válidos ficam), "Iniciar partida" quando válido, "Ver elenco"
  quando o elenco não tem como completar. Usa a regra que já existia no
  motor (completarEscalacao). Não inicia sozinho; "Completando…" trava o
  toque duplo; falha mostra o erro e não altera nada. Abaixo do CTA:
  "Início da partida bloqueado até a escalação ficar completa."
- PRE-08: "Escalar automaticamente" virou ação secundária (contorno
  neutro, ícone pequeno), com a regra de sempre (melhores por posição).
- PRE-09: o completarEscalacao do motor já promove goleiro da base em
  emergência. Sem atletas nem na base, o CTA vira "Ver elenco" e o
  início segue bloqueado. Pendente: a auditoria preventiva (vendas,
  empréstimos e CPU que podem esvaziar o elenco) não foi feita neste ciclo;
  proponho uma demanda separada.
- PRE-10: semana de 2 jogos e motivação viram linhas informativas; mais
  as linhas Preparação e Histórico do duelo (destinos existentes).

Escalação (TL-020..023, 123, 124): subtela com voltar + nome do clube
(sem caixa-alta dourada), título "Escalação"; campo até 430 px; banco em
grade de 4; folhas de formação, fase com/sem bola e escalação automática
no padrão (título 21, linhas 44 px, seleção verde). Trocar atleta
(TL-023): título "Trocar atleta"; cada opção mostra posição/situação e,
à direita, overall e condição física.

Partida (TL-024..031, 132..134): ao vivo, pausa, equipe, substituição
(quem sai/quem entra, título "Substituição"), ajustes táticos, lances,
resultado e as folhas de sair, substituição obrigatória e conselho com o
padrão (subtelas com voltar + "Partida", título 21, escudos 32 na pausa e
48 no resultado). Folha "Sair da partida": CTA principal "Continuar
jogando" (foco inicial) e secundário "Sair e simular o resto".

Pós-jogo (TL-032..035, 119, 137): títulos objetivos — "Coletiva",
"Notícias da rodada", "Resultados da rodada" (com "Todos os jogos da
rodada N."), "Proposta recebida"; sem as barras decorativas; escudos 22
nos resultados. Folha "Sair do pós-jogo": "Voltar aos resultados"
(foco inicial) e "Sair mesmo assim".

Divergências / decisões para o PM:
1. TL-032 Coletiva: depois de escolher a resposta, a tela continua
   mostrando o efeito com "Continuar" (não avança sozinha), para o
   treinador ver a consequência (explicabilidade). A especificação pede um
   toque; a escolha é um toque, mas a saída exige outro.
2. Pré-jogo sem sino: os avisos ficam na Home; aqui só a pendência da
   escalação.
3. Capturas que o roteiro não alcançou (os estados dependem de sorteio do
   jogo): TL-032 coletiva, TL-035 proposta, TL-119 classificação, TL-133
   substituição obrigatória, TL-134 conselho. O estilo está aplicado e os
   testes que passam por elas (test_v2_saf, test_v2_subst_obrigatoria,
   test_v2_posjogo, test_v2_tabela_partida) passam.
4. Continua do ciclo 1: TL-117 /semana fora do fluxo.

Testes ajustados: test_v2_prejogo (título, contadores, linhas, pendência
exata, "Completar escalação" mantém os outros titulares, novo 5c "Completar
banco" com 8 reservas sem goleiro: fecha 11 com goleiro e não mexe nos
titulares), test_v2_esc (7: "Completar escalação" troca só o lesionado),
test_v2_escalacao (título e contexto; posição sem overall na linha),
test_v2_sistema (margem 16 na Escalação), test_ge_balance_001
(.pm-rows), test_v2_resultado, test_v2_posjogo, test_v2_saf e _v2_carreira.js
(títulos novos do pós-jogo; ordem dos botões da folha de sair).
Unitários: prematch.test.ts (pendências, contadores e CTA por estado).

Validação: tsc ok; v2 231/231; build ok; testes da área (prejogo, esc,
escalacao, foco, posjogo, resultado, tatica_treino, pausa, pausa_evento,
ajustes, subst_obrigatoria, tabela_partida, saf, gravacao, motor, lances)
ok; suíte completa 247/250 — test_v2_sistema (a Escalação agora usa a
margem 16 da Home) e test_ge_balance_001 (linhas do Pré-jogo mudaram de
lugar) ajustados; test_v2_ajustes falhou por tempo sob carga. Os três passam
ao repetir.

Evidências 390 px antes/depois:
docs/carreira-v2/auditoria-telas/evidencias/ciclo2/{antes,depois}/
(27 capturas de cada lado, PNG reduzido a 256 cores).

Arquivos: carreira-v2/src/domain/prematch.ts (+ teste), adapters/prep.ts,
App.tsx, screens/PreMatch.tsx, prematch.css, Lineup.tsx, Substitute.tsx,
Match.tsx, MatchAdjust.tsx, PostMatch.tsx, styles/tl.css; public/carreira
(build); testes citados acima.

Critérios: atendidos — padrão TL nas 24 telas, Pré-jogo PRE-01..08 e
PRE-10, CTA contextual sem sobrescrever escolhas, folhas com ação segura
em destaque. Pendentes — PRE-09 auditoria preventiva (demanda separada),
divergência 1 (coletiva), capturas do item 3.

Relatório do ciclo 1 (chapéu implementador)

Padrão transversal (base de todos os ciclos):
- Inter local (OFL, @fontsource 5.1.0, pesos 400–700, latim):
  public/fonts/inter-latin-*.woff2, inter.css, OFL-Inter.txt; ligada no
  index.html da v2 e guardada pelo service worker (funciona sem rede).
  --bd-font-text passa a ser Inter (Barlow fica como reserva).
- styles/tl.css: classe .tl que cada tela liga quando entra num ciclo.
  Troca os tokens --bd-* pela paleta da Home (fundo #0B111B, linha #263445,
  texto #F4F6FA, cinza #98A6B7, lima #B4E64B, dourado só alerta), tira a
  fonte condensada, margem 16 (12 abaixo de 340 px), respiro do topo
  (área segura + 12 px), cabeçalho de subtela 55 px com voltar + contexto
  (sem a marca repetida), título 21/700, seção 15/650 sem caixa-alta
  dourada, linhas ≥ 44 px (14/600 + 12 cinza, ícones 18), CTA 44 px 14/700,
  folhas com 12 px no topo e título 21, menu como o da Home.
  Telas fora do ciclo não mudam.

Por tela:
- TL-001 Home: respiro do topo (cabeçalho com área segura + 12 px; 12 px do
  cabeçalho ao título). Inter. Resto como aprovado na HOME-REDESIGN-005.
- TL-120 Decisão do dia: um toque na opção decide e grava (sai o
  "Confirmar decisão"); toque duplo grava uma vez (botões travados enquanto
  grava, "Decidindo…"); erro devolve a decisão para pendente com a
  mensagem. O efeito registrado fica no detalhe da linha "Resolvida".
- TL-003 Sino (folha): título 21, contador ("N aguardam você · N novos ·
  N avisos"), grupos "Aguardam você" (ícone dourado, leva ao destino real)
  e "Avisos", itens 14/12 sem cartão dentro de cartão, ícones 18.
- TL-002 Histórico (Ver todas): mesmo feed da Home com o padrão novo
  (fonte, respiro); filtro e posição como já estavam.
- TL-004 Preferências: subtela com voltar + "Mais", sem marca, título 21,
  seções 15/650, linhas selecionáveis com check verde, sem CTA redundante.
- TL-121 Forma de avançar (folha) e TL-122 Data (folha): folha .tl, linhas
  44 px com ícone 18, título 21; a data abre na própria folha.
- TL-118 Pré-amistoso: subtela padrão (voltar + "Amistoso"), título 21,
  seções 15/650, convites com seleção verde única, CTA 44 px.
- TL-117 Resumo da semana: estilo aplicado (classe .tl), mas a tela hoje
  não abre no fluxo — desde a INICIO-NOTICIAS-001 o avanço de semana
  inteira saiu e /semana sem resumo em memória volta às Notícias. Sem
  captura "depois". Recomendo decidir num ciclo próximo: remover a tela
  ou trazê-la de volta como resumo no domingo.

Achado (P0, já corrigido neste ciclo): o PR #216 (HOME-REDESIGN-005) foi
mesclado sem o commit 1241d6c, que ajustava 12 testes que ainda liam a
Home antiga (.home-date, .home-phase, #nh-jogo-t, .home-pos, margem do
Início, título "Temporada encerrada."). Essas correções voltam aqui, junto
com o ponto final do título.

Testes ajustados ao comportamento novo: test_v2_home_noticias (2b: um
toque, toque duplo sem erro; cabeçalho ≤ 72 px com o respiro),
test_v2_inicio_noticias (3), test_v2_diario_pessoas (2 e 3),
_v2_carreira.js (resolverDecisoes sem Confirmar), test_v2_offline (Inter
local carregada, inter.css).

Validação: tsc ok; v2 228/228; build ok; testes da área (home_noticias,
inicio_noticias, diario_pessoas, semana, sistema, offline, amistoso) ok;
suíte completa 247/249 — test_v2_lances (clique em elemento instável, passa ao repetir) e
test_v2_temporada (build feito antes do ponto final do título; refeito o
build, passa); depois do novo build, temporada, home_noticias,
inicio_noticias, offline e sistema passam.

Evidências 390 px antes/depois:
docs/carreira-v2/auditoria-telas/evidencias/ciclo1/{antes,depois}/.

Arquivos: carreira-v2/index.html, src/main.tsx, src/styles/tokens.css,
src/styles/tl.css (novo), src/screens/NewsHome.tsx, Week.tsx,
newshome.css; public/fonts/inter*.{css,woff2}, OFL-Inter.txt; public/sw.js;
public/carreira (build); testes citados acima + os 12 do achado.

Critérios: atendidos — respiro do topo, fonte única, tokens da Home,
decisão em um toque, sino separado com contador, folhas curtas com
seleção verde, subtelas com voltar + contexto. Pendente — TL-117 (tela
fora do fluxo, decisão do PM).

⸻

HOME-REDESIGN-005 — Redesign da Home (Notícias) do TL Manager

Status: APROVADO (Murilo, 20/12/2026, "Aprovado"; código commitado e PR aberto).
Antes: REVISÃO DO PM NECESSÁRIA (20/12/2026); EM IMPLEMENTAÇÃO (20/12/2026); PRONTO PARA IMPLEMENTAÇÃO (20/12/2026).
Pedido (Murilo, 20/12/2026): documento de produto/UX "Touchline — TL
Manager | Redesign da Home (Notícias)", guardado em
docs/carreira-v2/home-redesign/TL_Manager_Home_Redesign.md (requisitos
HOME-01 a HOME-07, critérios de aceite da seção 6).
Aprovação final: Murilo.

Escopo: só a apresentação do Início (carreira-v2: NewsHome.tsx,
newshome.css e o modelo de notícias do Início em domain/day.ts). Motor,
save, geração de notícias/decisões, regras de avanço e outras telas ficam
como estão.

Conflitos decididos pelo Murilo (20/12/2026), os dois "Seguir o redesign":
- Decisão pendente: opções direto no cartão; sai a folha da INICIO-DECISAO-003.
- Dia de jogo: cartão único "Próximo jogo" com "Hoje" e "Preparar partida";
  sai o cartão com foto da HOME-NOTICIAS-002.

Relatório (chapéu implementador)

O que mudou na Home (tudo sob .nh, paleta local do documento, fonte única
--bd-font-text; DS global e outras telas intactos):
- HOME-01 Cabeçalho ~55 px: marca, sino com contador e escudo (sem nome e
  ano do clube na tela; continuam no rótulo acessível do escudo).
- HOME-02 "Notícias" 21 px/700 com a contagem à direita ("Jogo em N dias",
  "Jogo amanhã", "Jogo hoje"); linha cinza com a data completa e o ano
  ("Segunda, 6 de março de 2023 · Manhã"). Calendário de 7 colunas
  iguais ("Seg 6"…), hoje em lima, dia do jogo com contorno verde
  discreto, dias passados em cinza, raio 7 px.
- HOME-03 Decisão do dia: pendente = status dourado, a chamada curta em
  14 px, a explicação como contexto e as opções reais no cartão (2 curtas
  lado a lado com 8 px; longas ou 3+ empilhadas). Escolher mostra o
  efeito e "Confirmar decisão"; erro mantém pendente com a mensagem;
  toque repetido não grava duas vezes. Resolvida = uma linha (check,
  opção, chevron) com "Resolvida" em verde; os detalhes mostram o efeito
  e "Decidida pela comissão." só quando foi a comissão. "Decidido por
  você" saiu de todos os estados da Home (inclusive do corpo das
  notícias). O CTA com decisão pendente rola até o cartão e explica.
- HOME-04 Alertas compactos (sem o título "Aguardam você"): ícone
  pequeno, texto, chevron para o destino (lesionado/suspenso → Elenco;
  propostas, escalação, amistoso, recompensa como antes).
- HOME-05 Próximo jogo: título à esquerda, "Competição · Rodada N" à
  direita; um cartão com a data relativa (Hoje/Amanhã/"Dom, 12 mar"),
  os dois escudos reais, mandante × visitante e chevron para o
  Pré-jogo; divisória com a posição e os últimos 5 (V/E/D nas cores do
  documento). Vale também no dia do jogo. Estado vazio honesto.
- HOME-07 "Últimas notícias" + "Ver todas (N) ›": linhas (não cartões),
  ícone monocromático, "categoria · data relativa", manchete, chevron só
  quando abre; a primeira com conteúdo abre sozinha uma vez por dia (o
  que o técnico fecha não reabre); até 8 notícias reais; placar repetido
  e a manchete da decisão do dia não se repetem; sem divisão por dia.
  As decisões respondidas ficam no histórico. "Ver todas" abre o
  histórico completo (/?filtro=todas) com o filtro único e os dias.
- HOME-08 Rodapé: CTA 44 px, raio 9 px, lima com texto escuro e seta, a
  16 px das bordas e 8 px acima do menu; abas de 44 px, ícone 22 px,
  3 px até o rótulo, topo 8 px, só a ativa verde; área segura somada uma
  vez; o conteúdo compensa embaixo (a última notícia termina acima do CTA).

Arquivos: carreira-v2/src/screens/NewsHome.tsx, newshome.css,
domain/day.ts (fullDate/period/countdown, matchDateLabel, homeNews),
App.tsx (modo histórico quando há ?filtro=), public/carreira (build);
testes e2e test_v2_home_noticias (reescrito para o redesign),
test_v2_inicio, test_v2_dia, test_v2_diario_pessoas,
test_v2_inicio_noticias, _v2_carreira.js (opções no cartão).

Testes: v2 tsc + 228 unitários + build OK; e2e da área 6/6 (Home,
Início, Dia, Pessoas, Início/Notícias, Semana); suíte completa: ver abaixo.
Medidas (test_v2_home_noticias): 320/360/375/390/414/430 e 375×600 sem
rolagem horizontal e sem alvo < 44 px em todos os estados; CTA 44 px,
8 px do menu, 16 px das bordas; abas 44 px.
Evidências: docs/carreira-v2/home-redesign/evidencias/ (pendente 390 e
320, escolhida, resolvida e detalhe, dia de jogo 390/320, depois do
jogo, notícias fechadas, Ver todas, fim da rolagem, tela curta,
medidas.json).

Divergências e riscos:
- A "pergunta" do diário às vezes é o texto explicativo e a manchete é a
  chamada curta: a Home põe a mais curta em destaque e a outra como
  contexto (sem mudar o motor).
- Capturas de página inteira mostram o CTA e o menu fixos no meio (efeito
  da captura); a de fim de rolagem mostra a posição real.
- O "Decidido por você:" é tirado só do corpo das notícias na Home; o
  histórico ("Ver todas", filtro Decisões) continua mostrando a origem.
Recomendação: aprovar.

⸻

DIARIO-RITMO-004 — 3 a 4 decisões por semana; dia sem decisão passa direto

Status: APROVADO (Murilo, 19/12/2026, "Aprovado"; código commitado e PR aberto).
Antes: REVISÃO DO PM NECESSÁRIA (19/12/2026); EM IMPLEMENTAÇÃO (19/12/2026); PRONTO PARA IMPLEMENTAÇÃO (19/12/2026).
Pedido (Murilo, 19/12/2026): "Fazer decisões diárias deixou o jogo muito
moroso. Coloque 3/4 decisões sobre escalação, formação e moral do atleta
misturadas com propostas e contratos encerrando. Nos dias sem decisão
apenas pule o dia".
Aprovação final: Murilo.

Especificação (chapéu PM, decisões minhas, a revisar):
R1 Cota semanal: cada semana do calendário tem 3 ou 4 dias de decisão
   (sorteio determinístico pela semana), espalhados pelos dias sem jogo.
   Num dia planejado sem decisão viável, a vez passa para o próximo dia.
R2 Temas (revezando pelo uso mais antigo, só quando a situação existe):
   - Escalação: titular abaixo de 70% de condição (ou reserva do mesmo
     setor bem melhor que o titular mais fraco) → "Trocar A por B" na
     escalação ou manter.
   - Formação: a formação em que a escalação automática da comissão
     rende mais que a atual (força de jogo do motor, mesma fórmula da
     partida) → mudar e remontar a escalação, ou manter.
   - Moral do atleta: a conversa (DIARIO-PESSOAS-001).
   - Contratos encerrando: a renovação (DIARIO-PESSOAS-001).
   - Propostas: as decisões reais (proposta recebida etc.) entram no dia
     em que chegam, sempre, e contam na cota da semana.
R3 Dia sem decisão: o diário registra o dia como livre (sem boletim da
   comissão, sem pergunta) e o avanço passa por ele sem parar, também em
   "Um dia" (vai ao próximo dia com decisão, jogo ou evento).
R4 Saem do diário (continuam nas telas de sempre): semana de treino,
   tarefas da comissão (observar setor / revisar contratos), foco
   individual, subir da base, recuperação pós-jogo e a tática do dia de
   jogo e da véspera. O dia de jogo não tem decisão do diário (a partida
   é a parada).
R5 Delegação: escalação e formação mantêm (padrão seguro); conversa e
   renovação como aprovado em DIARIO-PESSOAS-001.
Persistência: diario.dias ganha `livre: true` nos dias sem decisão e a
chave da semana; saves antigos seguem (entradas antigas pendentes ainda
podem ser respondidas: as ações antigas continuam no motor).

Relatório (chapéu implementador, 19/12/2026):
- motor/diario.js: temas de rotina = escalação, formação, conversa e
  renovação; `diasDeDecisao(semana, temJogo)` sorteia 3 ou 4 dias
  (determinístico pela semana; a segunda sempre entra; o domingo de jogo
  nunca). A decisão de rotina só nasce se a semana ainda deve uma (dias
  planejados até hoje > decisões já feitas); propostas reais entram
  sempre e contam. Dia sem decisão = entrada `livre` (fechada, resposta
  "auto", notícia "Dia sem decisões" fora do feed; relatório antigo e
  fato real do clube continuam aparecendo). Ações antigas (tática,
  recuperação, treino, tarefa, plano, promover) ficam para entradas
  pendentes de saves anteriores.
- motor/jogo.js: o contexto do dia leva a semana e as sugestões da
  comissão (mesmas contas da tela da comissão). A ação "comissao"
  recalcula a sugestão e só aplica se ela ainda propõe a mesma troca
  (quem sai/entra; formação de/para); senão, "Essa opção não vale mais".
  "Um dia" passa direto pelos dias livres (até 14) e para no próximo dia
  com decisão, no dia de jogo ou numa pausa. garantirHoje não recalcula o
  contexto quando a entrada de hoje já existe.
- Ajustes de viabilidade (sem eles a semana ficava com 1 decisão):
  formação no diário mostra a melhor alternativa até 3% abaixo da atual
  nos gols esperados, com o texto honesto ("a comissão vê o X um pouco à
  frente", ataque/defesa com sinal); a tela da comissão segue com o
  limiar de 3% acima (ponte.comissaoFormacao ganhou `opcoes.ganhoMin`).
  Conversa no diário: além de quem já pede conversa, o reserva que ficou
  no banco e o atleta com moral ≤ 55; uma conversa por atleta por rodada,
  como na tela (mesmo applyTalkEffect).
- motor/ponte.js: aplicarItemDaComissao extraído de comissaoAplicar
  (tela da comissão e diário usam a mesma aplicação).
- v2: dia livre sem seção de decisão nem manchete "Dia sem decisões";
  fora do histórico "Decisões". Build em public/carreira/.
- Testes: test_motor_diario reescrito (13/13: 4 semanas com 3–4 por
  semana e dias livres pulados, cota determinística, efeitos de
  escalação/formação, sugestão vencida, entradas antigas, delegação,
  carreira real); test_motor_dia (2: "Um dia" pula livres); v2 228/228;
  e2e test_v2_dia, test_v2_home_noticias (dia de jogo sem decisão),
  test_v2_inicio_noticias (4, 7, 8, 10 com dias livres e jogo no meio).
Suíte completa (test:full, com INICIO-DECISAO-003 junto): 248/249; a
falha foi timeout de test_v2_inicio_noticias (90 s): o passo 10 agora
joga uma partida (a semana de jogo com delegação vai por "Preparar
partida"), então o teste entrou na classe longa (suites.json, 240 s);
rodado de novo, passou 3 vezes (~28 s sozinho).
Medição (carreira real, 4 semanas, sem delegação): 3, 4, 3, 4 decisões
por semana; 12 dias livres; temas formação/escalação/conversa.
Riscos e divergências:
- R2 dizia "titular abaixo de 70%" para escalação; usei a regra que já
  existe na comissão (titular indisponível, desgastado ou reserva com
  overall melhor), para não ter duas fórmulas.
- Semana de início de temporada (moral alta, ninguém no banco) pode ter
  menos de 3 decisões se a escalação já é a ideal; a formação quase
  sempre tem alternativa.
- Com delegação ligada, numa semana de jogo o botão segue "Preparar
  partida" (comportamento anterior).

⸻

INICIO-DECISAO-003 — Decisão do dia compacta no Início

Status: APROVADO (Murilo, 19/12/2026, "Aprovado"; código commitado e PR aberto).
Antes: REVISÃO DO PM NECESSÁRIA (19/12/2026); EM IMPLEMENTAÇÃO (19/12/2026).
Pedido (Murilo, 19/12/2026): "A tela principal ficou muito poluída".
Na pergunta de escopo (o que enxugar), escolheu só "Decisão compacta";
manchete do clube, manchetes com filtro e faixa da semana ficam.
Aprovação final: Murilo.

Especificação (chapéu PM):
- Pendente com opções: a seção "Decisão do dia · Pendente" mostra um
  cartão de uma linha com a pergunta (até 2 linhas) e "Decidir ›". As
  opções, o efeito e "Confirmar decisão" passam para uma folha inferior
  (Sheet da v2: foco preso, Escape e toque no fundo fecham, "Cancelar").
- Confirmar grava uma vez (como hoje) e fecha a folha; a seção vira a
  linha de resolvida que já existe.
- "Decida o dia para avançar" abre a folha da decisão (em vez de rolar
  até ela com aviso).
- Decisões reais sem opções (Responder / Deixar para depois), resolvida
  e delegada: sem mudança.
Fora de escopo: motor, save, outras seções do Início.

Relatório (chapéu implementador, 19/12/2026):
- carreira-v2/src/screens/NewsHome.tsx: DailyDecision com cartão
  .nh-dec-open e folha .nh-dec-sheet (opções .nh-opt, .nh-confirm); o
  estado de abertura fica na tela, para o botão de avançar abrir a folha.
- carreira-v2/src/screens/newshome.css: cartão (borda dourada à
  esquerda, toque ≥ 56 px) e superfícies da folha (fora de .nh, no portal).
- Build em public/carreira/.
- Testes ajustados ao cartão: _v2_carreira.js (resolverDecisoes abre a
  folha antes de escolher), test_v2_home_noticias (2a: cartão ≤ 80 px,
  sem opções na tela, folha com pergunta e opções no layout certo),
  test_v2_inicio_noticias (2: o botão de avançar abre a folha),
  test_v2_inicio (3c), test_v2_diario_pessoas.
- v2: tipos, 227/227 unitários, build. E2e do Início: 6/6.
- Suíte completa (19/12/2026): 247/249; as 2 falhas
  (test_v2_subst_obrigatoria, test_v2_venda_disponivel) passaram ao
  rodar de novo.
Riscos: quem abria o Início e respondia num toque agora usa dois (abrir
e escolher) mais o confirmar, como antes.

⸻

DIARIO-PESSOAS-001 — Rotinas de pessoas no diário do técnico

Status: APROVADO (Murilo, 19/12/2026, "Aprovado"; código commitado e PR aberto).
Antes: REVISÃO DO PM NECESSÁRIA (19/12/2026); EM IMPLEMENTAÇÃO (18/12/2026); PRONTO PARA IMPLEMENTAÇÃO (18/12/2026).
Pedido (Murilo, 18/12/2026, sobre capturas de produção do diário com só
"Observar os goleiros / Revisar contratos" e a semana de treino): "O
treinador tem apenas essas duas atividades? Ruim demais". Escolha na
pergunta de escopo: grupo "Pessoas (Recomendado)". Preparação, Mercado e
Diretoria ficaram de fora.
Aprovação final: Murilo.

Especificação (chapéu PM, decisões minhas, a revisar):
Objetivo: o dia sem fato real oferece decisões sobre pessoas do elenco,
com efeito real nos sistemas que já existem, em vez de só duas tarefas
de planejamento.
Escopo (motor/diario.js + contexto em motor/jogo.js; a tela do Início já
mostra qualquer decisão do diário, sem mudança de layout):
P1 Conversa — atleta do elenco com conversa liberada (regra atual
   canTalkTo: 3+ jogos no banco ou moral ≤ 30, uma conversa por rodada).
   Opções: "Conversar e apoiar" (applyTalkEffect "apoiar", +12 de moral),
   "Prometer minutos" (applyTalkEffect "prometer" + promessa de 3 jogos em
   5 rodadas; só sem promessa ativa e com rodada da liga pela frente) e
   "Deixar para depois". Padrão da delegação: apoiar.
P2 Foco individual — jovem (até 21 anos) do elenco principal, sem plano
   individual, com 5+ pontos de distância do potencial, sem lesão.
   Opções: foco nos dois atributos mais fracos entre os quatro principais
   da posição (CAREER.planosIndividuais, plano "atributo", mesma regra do
   treino individual) e "Seguir com o grupo". Padrão: seguir.
P3 Subir da base — melhor atleta da base (sem lesão) cujo overall
   alcança o mais fraco do mesmo setor no principal e cujo salário cabe
   no teto.
   Opções: "Promover" (mesma regra de Elenco → Promover) e "Manter na
   base". Padrão: manter.
P4 Renovação — atleta do principal com contrato vencendo nesta
   temporada e moral ≥ 30 (mais forte primeiro). Opções: renovar por 2 ou
   3 anos pelo salário sugerido (suggestedRenewalWage), só as durações
   que o atleta aceita (renewalVerdict) e que cabem no teto; "Deixar para
   depois". Padrão: deixar (a comissão não gasta por você).
Regras gerais: cada rotina só aparece quando a condição vale; as rotinas
viáveis alternam com as de hoje (semana de treino, composição do
elenco) pelo uso mais antigo; nenhuma opção inexecutável; a resposta é
única e idempotente como hoje; delegação usa o padrão de cada uma.
Fora de escopo: grupos Preparação, Mercado e Diretoria; mudanças nas
regras de conversa, promessa, renovação, promoção ou treino individual;
mudança visual do Início.
Persistência: nenhum campo novo no save além do que as ações já gravam
(diario.temas ganha as chaves novas; saves antigos seguem iguais).
Critérios de aceite: unitários cobrindo condição de aparecer, efeito
real de cada opção, padrão da delegação, alternância e opção que deixou
de valer; e2e abrindo uma decisão de pessoa no Início e confirmando.

Relatório (chapéu implementador, 18/12/2026):
O que mudou:
- motor/diario.js: quatro temas novos em TEMAS_DE_ROTINA (conversa,
  individual, base, renovacao), cada um com montagem própria que devolve
  null sem o atleta no contexto; escolherRotina usa uma tabela única de
  rotinas e alterna pelo uso mais antigo, como antes. Ações novas:
  "conversa", "promover" e "renovar" chegam por ctx.exec (o diário segue
  puro); "plano" grava CAREER.planosIndividuais com validarPlano.
  responder/delegarSePuder aceitam exec; opção que deixou de valer cai na
  opção segura (deixar / seguir / manter).
- motor/jogo.js: contextoDoDia traz conversa, jovem, base e renovacao
  (pessoasDoDia, com as regras de sempre: canTalkTo, isContractExpiring,
  suggestedRenewalWage, renewalVerdict, teto da folha); execDoDiario
  monta as ações (applyTalkEffect + prometerMinutos, promoverAtleta,
  aplicarRenovacao) e entra em responderDia e na delegação.
- Sem regra duplicada: a promoção saiu de handlePlayerAction (carga.js)
  para promoverAtleta (virada.js), usada pelo Elenco e pelo diário; a
  gravação da renovação aceita saiu de ponte.renovar para
  aplicarRenovacao (clube.js), usada pelos dois.
- Tela: nenhuma mudança (o Início já mostra qualquer decisão do diário;
  3 opções longas vão em linhas).
Persistência: nenhum campo novo; diario.temas ganha as chaves novas.
Saves antigos seguem iguais.
Testes:
- tests/unit/test_motor_diario.js: 12/12. Novas: 11 (motor puro:
  condição, alternância pelos 6 temas sem repetir, padrões, sem promessa
  possível, exec ausente, delegação com ação inválida) e 12 (carreira
  real: conversa com promessa, plano individual, promoção conta "Joia da
  Base", renovação grava contrato e salário). A 4 passou a aceitar os
  padrões novos.
- tests/unit/test_*.js: todos passam (inclui equivalência de clube,
  carga e ponte depois da extração das duas funções).
- tests/e2e/test_v2_diario_pessoas.js (novo): conversa no Início
  (pergunta "Costa está há 4 jogos no banco (moral 45)", 3 opções),
  confirmar apoiar (moral 45 → 57 no save, resposta do técnico),
  renovação por 2/3 anos grava o contrato, 360 px sem rolagem.
- Suíte completa (npm run test:full): 244/249; as 5 falhas (2 de
  equivalência com diferença de data, a suíte cruzou a meia-noite, e 3
  timeouts de carga) passaram ao rodar de novo (6/6).
Decisões para o PM revisar:
1. Delegação da conversa: a comissão escolhe "Conversar e apoiar"
   (+12 de moral, gasta a conversa da rodada). Alternativa: "Deixar para
   depois".
2. Frequência: com as seis rotinas viáveis, cada uma volta a cada ~6
   dias sem fato real; as de pessoas só entram quando a condição vale.
3. "Prometer minutos" só aparece com 3+ rodadas da liga pela frente.
Riscos: os textos usam o sobrenome (mesma regra do diário de hoje).
Respostas do Murilo (19/12/2026): delegação da conversa = apoiar;
frequência = revezar as seis; "Prometer minutos" = só com 3+ rodadas.
As três batem com o que foi implementado; nenhum ajuste de código.

⸻

HOME-NOTICIAS-002 — Refinamento do Início (Notícias)

Status: APROVADO (Murilo, 18/12/2026, "Aprovar e seguir"; código commitado e PR aberto).
Antes: REVISÃO DO PM NECESSÁRIA (18/12/2026); EM IMPLEMENTAÇÃO (18/12/2026).
Ajuste no fechamento: notícia de SAF mantém o rótulo "SAF" (não
"Diretoria"); test_v2_sistema aceita a margem 16/12 px do Início.
Pedido (Murilo, 18/12/2026): pacote "TL Manager — Home / Notícias —
handoff para Claude" (requisitos R01–R07, critérios de aceite, protótipo
e duas pranchas 390 × 844). Cópia em docs/carreira-v2/home-noticias/.
Escopo: só apresentação do Início e interação local do feed. Sem mexer em
motor, save, avanço, delegação, preferências ou outras telas.
Aprovação final: Murilo.

Especificação (chapéu PM, decisões minhas, a revisar):
R01 Ordem: cabeçalho, título, data e faixa da semana; no dia de jogo, o
    cartão do confronto (foto só nele, escudos ao lado dos nomes, rodada,
    data, mando e "Escalação ›"); nos outros dias, a manchete do clube e o
    próximo jogo compacto, sem foto. Depois a decisão do dia, as
    pendências (só quando houver), as manchetes e o botão principal fixo
    acima da barra inferior. Margem local de 16 px (12 px até 360 px).
R02 Decisão do dia fora da foto: "Decisão do dia" + Pendente / Resolvida
    / Com a comissão, a pergunta e o contexto. Até duas opções curtas lado
    a lado; textos longos ou 3+ opções em linhas de largura total.
    Escolher mostra o efeito; "Confirmar decisão" aplica (uma vez).
    Resolvida vira uma linha com check, a opção e quem decidiu; tocar
    mostra o efeito.
R03 Manchetes agrupadas por data ("Hoje · 05 abr", "Ontem · 04 abr"…),
    turno quando existir, mais recentes primeiro. Cada item: ícone,
    rótulo curto (categoria e turno), manchete inteira e seta. Filtro
    único compacto (lista nativa) com as seis opções e as contagens reais.
R04 Ao abrir um dia novo (filtro Todas), até duas notícias do seu clube
    abrem sozinhas, por prioridade: atenção (lesão, suspensão, prazo),
    mercado do clube, competições do clube. No máximo duas abertas; a
    terceira fecha a mais antiga. O estado fica na sessão do navegador
    (por save e por dia), nunca no save.
R05 O botão principal e as pendências continuam como estão; só mudam de
    lugar e de densidade.
Lacuna de dados (registrada, não resolvida aqui): o motor guarda só a
    manchete de cada notícia, sem texto de resumo. Como R03 e R07 proíbem
    inventar texto e mexer no motor, a notícia aberta mostra só o que
    existe: o desfecho da decisão daquele dia (diário) e um atalho real
    (Ver elenco, Ver mercado, Ver tabela). Notícia sem nada a mostrar não
    tem seta. Resumos como os das pranchas pedem uma demanda de motor
    (gravar um corpo curto ao criar a notícia).

Relatório da implementação (18/12/2026, chapéu implementador):
Ponto de partida: main em d8d6000 (merge do PR #212), não o 9bfcc9b citado
no pacote (PR #210).
Feito
- Ordem do Início como em R01: cabeçalho, título, data e faixa da semana;
  no dia de jogo, o cartão do confronto (foto só nele, escudos ao lado dos
  nomes, rodada no topo, data e mando embaixo, "Escalação ›"); nos outros
  dias, a manchete do clube sem foto e o próximo jogo compacto. Depois a
  decisão do dia, as pendências (só quando há), as manchetes e o botão
  principal fixo acima da barra inferior.
- Decisão do dia (R02): título, status (Pendente, Resolvida ou Com a
  comissão), pergunta e contexto. Até duas opções curtas (≤ 15 letras)
  lado a lado, e em linha quando a tela é estreita. Textos longos ou 3+
  opções vão em linhas. Escolher mostra o efeito e não grava;
  "Confirmar decisão" grava uma vez. Resolvida vira uma linha com check, a
  opção e quem decidiu, e tocar abre o efeito registrado.
- Manchetes (R03): chave estável (não mais o índice da lista), turno quando
  existe, rótulo editorial (Médico, Comissão, Diretoria ou a categoria),
  ícone por rótulo, manchete inteira, seta só quando há o que abrir.
  Grupos "Hoje · 13 mar", "Ontem · 12 mar" e datas. Turno mais recente
  primeiro. As notícias da rodada, que só guardavam o número, ganham a
  data do jogo pelo calendário (só da temporada atual).
- Destaques (R04): até duas notícias do seu clube, de hoje ou de ontem (o
  jogo da véspera), abrem sozinhas. Prioridade: atenção → mercado →
  competições → desfecho de decisão. A terceira fecha a mais antiga; o que
  o técnico fechou não reabre; o estado fica na sessão do navegador (por
  save e dia), nunca no save.
- Filtro único (lista nativa) com as seis opções e as contagens; mudar não
  rola a página para o topo.
- Concordância no motor (capturas do Murilo, 18/12/2026, versão
  publicada): "1 goleiros" e "Observar os goleiros" com um goleiro só.
  Agora "1 goleiro", "Observar o goleiro", "relatório do goleiro"
  (public/js/motor/diario.js); teste em tests/unit/test_motor_diario.js,
  vermelho sem a correção.
- Botão principal fixo acima da barra inferior (respeita a área segura),
  sem sobrepor a barra nem a última manchete. Comportamento de avanço,
  bloqueio, delegação e preferências intocado.
Arquivos
- carreira-v2/src/screens/NewsHome.tsx, newshome.css (reescritos no
  trecho do Início; Preferências sem mudança de comportamento).
- carreira-v2/src/domain/day.ts (modelo das manchetes, destaques, limite
  de duas), carreira-v2/src/ui/icons.tsx (ícone "+" do Médico).
- Testes: carreira-v2/src/domain/homenoticias.test.ts (novo, 7 casos),
  day.test.ts (rótulo do grupo), tests/e2e/test_v2_home_noticias.js (novo,
  aceite pela tela), test_v2_dia.js e test_v2_inicio_noticias.js (filtro
  em lista e a linha da decisão resolvida).
- Build em public/carreira/. Evidências em
  docs/carreira-v2/home-noticias/evidencias/.
Testes
- v2: tsc, 227/227 unitários, build.
- e2e do Início e vizinhos (15 arquivos): todos passam. O novo
  test_v2_home_noticias passou duas vezes seguidas.
- 320, 360, 375, 390, 414 e 430 px em seis estados: sem rolagem
  horizontal e sem alvo menor que 44 px.
Divergências e lacunas
- Resumo das notícias: o motor só guarda a manchete. A notícia aberta
  mostra o desfecho real da decisão daquele dia e um atalho (Ver elenco,
  Ver mercado, Ver tabela), não frases como as das pranchas. Fica para uma
  demanda de motor.
- Avisos antigos sem data (criados antes do relógio diário) ficam em
  "Antes".
- Primeira dobra: em 390 × 844 aparecem o confronto, a decisão e o título
  "Manchetes"; os itens começam logo abaixo quando a pergunta tem 3 linhas
  ou há pendências. Não cortei texto para caber.
- Margem lateral de 16 px vale só no Início (mais estreita que os 24 px
  das outras telas), como pede o pacote.
- Sem validação em iPhone/Safari real neste ambiente: só Chromium com
  largura de celular. Validar em homologação antes do merge, como pede o
  pacote.
Recomendação: revisar as capturas e validar no iPhone; aprovar se a
leitura e o espaço estiverem bons.

⸻

INICIO-NOTICIAS-001 — Notícias como Início e avanço persistente

Status: APROVADO (Murilo, 18/12/2026, "Aprovado"; código commitado e PR aberto).
Antes: REVISÃO DO PM NECESSÁRIA (17/12/2026); EM IMPLEMENTAÇÃO (17/12/2026).
Pedido (Murilo, 17/12/2026): documento "TL Manager · Notícias como Início e
avanço persistente", revisão 2, P0 — "aplique estes três requisitos à
carreira oficial, incluindo saves antigos". Substitui o comportamento das
telas 01–04 e o atalho Início da tela 24. Resumo fiel do pedido em
docs/carreira-v2/inicio-noticias/BRIEFING.md. Aprovação final: Murilo.

Especificação (chapéu PM, decisões tomadas por mim, a revisar):
R1 Escolher uma vez a forma de avançar.
   - Modos: "Um dia" (dia), "Próxima decisão" (evento), "Próxima partida"
     (partida), "Até uma data" (data). Sem preferência salva, o 1º toque em
     Avançar abre as opções da tela 02; escolher salva o modo e já avança
     (mesmo gesto). Fechar sem escolher não mexe no dia.
   - A preferência mora no perfil da conta (servidor: PUT
     /api/account/preferences, campo formaDeAvancar) e numa cópia local
     (offline). Falha de rede: a escolha fica valendo e é reenviada
     sozinha quando a rede volta ou na próxima abertura, sem perguntar.
     Conta só local: só a cópia local.
   - O destino de "Até uma data" fica no save (CAREER.avanco.destino), não
     na conta. Pausas no caminho não apagam o destino; na chegada o botão
     vira "Definir nova data" (o calendário só abre nesse toque) e o modo
     continua "Até uma data".
   - Nunca mais se pergunta o modo depois de salvo. Trocar: Mais →
     Preferências → Forma de avançar. O modo ativo aparece discreto ao lado
     do botão. Prazo, decisão ou partida param o tempo sem apagar a
     escolha; um toque retoma.
R2 Notícias é a primeira tela.
   - "/" (Início) passa a ser as Notícias do clube; a Home intermediária
     sai. /noticias continua funcionando e mostra a mesma tela (mesma
     fonte). Partida em andamento e rotas de retomada continuam como
     estão. O sino abre a folha "Avisos" (a mesma da Semana), com as
     decisões do dia.
   - Ordem: cabeçalho atual, título "Notícias", data, período e faixa
     da semana; destaque do clube + decisão prioritária com ação visível
     sem rolar (notícia e pergunta do mesmo fato viram um destaque só);
     demais pendências, próximo jogo compacto (no dia de jogo, o jogo é a
     manchete, com acesso à escalação) e manchetes recentes; botão fixo
     contextual e o menu original. Ao decidir, o efeito aparece no
     próprio item e o avanço é liberado se nada mais bloquear.
   - Histórico mantém filtros, lidas e ações concluídas; voltar de uma
     negociação devolve ao assunto (rolagem até o item).
R3 Uma notícia do clube e uma decisão por dia.
   - Módulo novo do motor public/js/motor/diario.js. Para cada data da
     carreira (desde a migração), uma entrada única em CAREER.diario.dias:
     notícia do clube + decisão, com origem (evento/boletim), opções,
     responsável (técnico/comissão), prazo (fim do dia), resposta e
     efeito. Gerada uma vez por data; cada resposta aplica o efeito uma
     vez só (idempotente). Até 45 dias guardados.
   - Primeiro os fatos reais do dia (notícia do seu clube com a data de
     hoje; decisão real nascida hoje). Sem fato real: boletim da comissão
     com dados atuais e uma decisão viável, por contexto e alternando
     temas pelo último uso: carga pós-jogo (poupar titulares abaixo de
     70% com plano individual de recuperação / manter), véspera do jogo
     (aplicar a postura sugerida pela comissão contra o rival / manter),
     próxima semana de treino (esquema recomendado / alternativo /
     manter), composição do elenco (observar o setor mais fraco / revisar
     contratos → relatório da comissão no dia seguinte), dia de jogo
     (o jogo é a manchete; a decisão é a tática sugerida ou, sem
     sugestão, a postura: mais ofensiva / mais cautelosa / manter; jogar a
     partida conta como decisão). Só entram
     opções executáveis e com efeito explicado antes de confirmar. Nada de
     lesão, crise ou proposta inventada; ajustes manuais só mudam por
     escolha do técnico.
   - Regra: o dia não fecha sem resposta a ao menos uma decisão do dia
     (a do diário, uma decisão real decidida ou adiada hoje em outro
     módulo, ou a partida jogada). Sem delegação, o avanço para no dia
     novo para o técnico responder, mantendo o destino.
   - "Delegar rotinas à comissão" (Mais → Preferências, guardado no save,
     desligado por padrão): a comissão responde as decisões de rotina do
     dia que ficaram sem resposta, com a opção conservadora (não mexe em
     ajuste manual), e o diário registra "decidido pela comissão" e o
     efeito. Avanço rápido sozinho não delega. Negociação, compromisso,
     bloqueio e partida continuam parando.
   - Saves antigos: o diário começa na data atual, sem história inventada.
   - O avanço processa dia a dia em ordem: nunca pula uma data sem
     entrada e valida a cobertura antes de virar a data.
Fora de escopo: TL Player; a tela antiga.

Relatório da implementação (chapéu implementador, 17/12/2026)
O que foi feito
- Motor: public/js/motor/diario.js (novo) gera a entrada única do dia
  (notícia + decisão), responde uma vez só, aplica a delegação e compacta
  dias passados já respondidos (sem opções/pergunta) para não pesar no
  save. jogo.js: avancarRelogio processa dia a dia e para no dia sem
  resposta; destino "Até uma data" em CAREER.avanco; comandos novos da
  ponte (garantirDia, responderDia, delegarRotinas, destino). Iniciar a
  partida antes do dia de jogo só é recusado quando pedido pela v2
  (iniciar({ diario: true })): a ponte antiga e os testes de equivalência
  seguem iguais. Saves antigos: o diário nasce na data atual, na primeira
  abertura pela v2 (garantirDia), sem história inventada.
- Servidor: PUT /api/account/preferences (formaDeAvancar no perfil, devolvido
  em /api/auth/me). Defeito achado e corrigido: a rota era barrada pelo
  bloqueio LIVE_ONLY quando não há provedor de dados ao vivo.
- v2: NewsHome.tsx (novo) é o Início em "/" e em /noticias; Home.tsx e
  Day.tsx saíram. Folha "Como avançar?" (escolher salva e avança no mesmo
  toque), Mais → Preferências (forma de avançar + delegar rotinas), linha
  discreta do modo ativo com "Alterar", "Definir nova data" na chegada.
  Pendências do Início também mostram o amistoso opcional da semana e a
  recompensa diária (que só existiam na Home). No dia de jogo, Escalação e
  "Preparar partida" no botão principal. Toque duplo em Avançar anda um
  dia só (trava até recarregar).
- Rota /semana?avancar=… (pulo de semana) agora cai no Início sem avançar:
  o avanço passa sempre pelo diário. O resumo da semana segue em "Ver
  resumo da semana" quando a semana vira.

Testes
- Motor: test_motor_diario 8/8 e test_motor_dia 10/10; todos os unitários
  ok (inclusive equivalência com a tela antiga e série D: save < 768 KB
  em 10 temporadas).
- v2: tsc ok, 220/220 testes (inicio.test.ts novo), build ok.
- e2e novo test_v2_inicio_noticias.js: 11/11 (Notícias acima da dobra;
  sem resposta não avança; efeito antes de confirmar; folha de modos; modo
  salvo na conta; 10 avanços sem perguntar, datas seguidas, todas
  respondidas; recarregar e outro aparelho não perguntam; Início pelas
  abas; toque duplo; "Até uma data" com pausas, recarga e "Definir nova
  data"; preferência offline sincronizada ao voltar a rede; delegação;
  360 px / alvos ≥ 44 px).
- e2e ajustados à Home removida: acesso, calendario, dia, diretoria,
  escalacao, financas, foco, inicio, modulo, mundo, navegacao, semana,
  tatica_treino, temporada, board_goals (meta lida no Clube),
  multi_divisao (Série B lida no "Próximo jogo").
- Suíte completa: 240/247 na 1ª passada; das 7, board_goals e
  multi_divisao ainda liam a Home (corrigidos, passam); gravacao,
  temporada, modulo, prejogo e semana passam isoladas (instáveis sob
  carga).

Evidências (390×844): docs/carreira-v2/inicio-noticias/evidencias/
01 Notícias no Início (01b página inteira), 02a efeito antes de
confirmar, 02b decisão registrada, 03 escolher a forma de avançar, 04 dia
seguinte, 05 Mais → Preferências, 06 menu Mais, 07 dia de jogo, 08 sino
(Avisos), 09 Até uma data, 10 comparativo mobile (antes × depois).

Checklist de aceite
- [x] Modo escolhido uma vez, salvo na conta + cópia local, não volta a
      perguntar (recarga e outro aparelho).
- [x] Escolher já avança; fechar não mexe no dia.
- [x] Destino da data no save; pausas não apagam; "Definir nova data".
- [x] Notícias é o Início; Home intermediária removida; manchete + decisão
      acima da dobra.
- [x] 1 notícia + 1 decisão por data, gerada uma vez, resposta
      idempotente; fato real antes do boletim; nada inventado.
- [x] Dia não fecha sem resposta (salvo delegação); negociação e partida
      não são delegáveis.
- [x] Saves antigos: diário começa na data atual.
- [x] 360 px sem rolagem horizontal, alvos ≥ 44 px.

Depois da aprovação (CI do PR, 18/12/2026)
- Defeito corrigido: "Deixar para depois" na decisão real do dia adiava a
  proposta, mas o Início continuava pedindo a decisão até reabrir (o
  adiarDecisao não atualizava o diário). Teste unitário cobre.
- O Início não recarrega mais o motor quando o pedido "garantir o dia"
  falha, e marca data-dia="pronto" ao terminar; os testes que editam o save
  por fora esperam essa marca (eram a fonte das falhas sob carga no CI).
- Testes ajustados à nova Início: tabela, gravação, offline, finanças,
  semana, módulo (116 s → 10 s), calendário, temporada, pré-jogo.

Depois do merge (relato do Murilo, 18/12/2026: "Não consigo ir para o jogo")
- Defeito: "Um dia" chega ao domingo de manhã, mas o motor só liberava a
  partida no período do jogo (tarde). Sem a delegação, "Iniciar partida"
  recusava com "A partida é no dia do jogo".
- Correção: no dia do jogo, em qualquer período, a partida começa e o
  relógio vai ao período do jogo. Antes do domingo continua recusando.
  Teste unitário novo (vermelho sem a correção, verde com ela).

Riscos e lacunas
- Proposta que chega no meio do avanço vira pausa "Nova decisão" e
  pendência; só vira a decisão do diário se nascer no próprio dia.
- No dia de jogo a postura é opcional: jogar a partida fecha o dia.
- A delegação vale por save (não por conta), como pedia o documento.
- Cinco e2e antigos oscilam sob carga paralela; passam isolados.

⸻

LACUNAS-001 — As lacunas G1 a G7 da SEMANA-001

Status: APROVADO (Murilo, 17/12/2026, "Aprovado"; código commitado e PR aberto).
Antes: REVISÃO DO PM NECESSÁRIA (17/12/2026).
Pedido (Murilo, 17/12/2026): "Execute todos em ordem" (as lacunas G1–G7
registradas na entrega da SEMANA-001). Aprovação final: Murilo.

Especificação (chapéu PM, decisões tomadas por mim, a revisar):
G1 Prazo com hora. O prazo de uma decisão passa a ter dia e hora de fim de
   período (manhã 12h, tarde 18h, noite 22h): nasce 7 dias depois, no fim do
   período em que a decisão apareceu; "deixar para depois" empurra 7 dias e
   mantém a hora. O avanço para no período do prazo (não na manhã do dia).
   Telas: "vence quinta, 18h". Saves com prazo só de data: vale 22h.
G2 Registro único de eventos. Um registro na carreira (`CAREER.eventos`,
   até 200, mais novo primeiro) com id estável, tipo, nível (decisão,
   atenção, informação), data e período, texto, rota, lido e desfecho
   (decidido, adiado, vencido). Alimentado pelas decisões abertas (nascem,
   são adiadas, somem = decididas) e pelos avisos. O sino e "Aguardam
   você" leem desse registro; as listas atuais continuam (compatibilidade).
G3 Fora de posição pesa. Titular escalado fora da posição natural perde
   força no cálculo do time (10% do que ele soma); posição aprendida
   (`posicoesExtras`) conta como natural. Goleiro na linha ou atleta de
   linha no gol: 40%. A Escalação avisa quem está fora de posição.
G4 Teto da temporada também no treino individual. O ganho de atributo do
   plano individual entra no mesmo teto de evolução por temporada do treino
   coletivo; batido o teto, o plano não dá ganho e a tela avisa.
G5 Mercado por janela. Cada registro novo de transferência guarda a
   janela (abertura/meio da temporada, ano); o resumo mostra a janela atual
   e a anterior. Registros antigos sem janela ficam em "Temporada".
G6 Promessa no apito final. A promessa é avaliada no fim de cada jogo da
   liga (onde já contam os jogos do atleta), e não só no avanço do relógio.
G7 Itens novos:
   a) Troca: proposta de compra com um atleta seu como parte do pagamento
      (o clube vendedor avalia o atleta pelo valor de mercado com desconto
      de 20%; o restante em dinheiro).
   b) Rescisão com custo: dispensar um atleta com contrato custa 50% dos
      salários até o fim do contrato (mínimo 1 mês), lançado no extrato;
      a confirmação mostra o valor; sem caixa, não rescinde.
   c) Obrigação de compra no empréstimo: já existia (motor, tela e
      execução no fim); só confirmar com teste.
   d) Limite de estrangeiros: até 9 estrangeiros entre os relacionados
      (titulares + banco), regra do jogo para todas as ligas. Estrangeiro =
      atleta contratado de um clube de outro país (o país de origem fica
      guardado na contratação); o elenco inicial é do país. A Escalação
      avisa e o jogo não começa acima do limite.
   e) Página do treinador: cada clube da CPU tem um técnico (nome gerado e
      fixo pelo id do clube; estilo de jogo pela postura da CPU); a página
      mostra clube, estilo, retrospecto contra você e o histórico de duelos.
   f) Rivalidade entre técnicos e empresários: o retrospecto contra cada
      técnico vira rivalidade a partir de 3 duelos com vantagem de um lado
      (notícia quando nasce e no reencontro); cada atleta tem um empresário
      (nome gerado e fixo), com comissão já cobrada nas contratações, agora
      mostrada no perfil e na proposta.
   g) Vitória no clássico: o pós-jogo contra clube grande (a regra já usada
      pela coletiva) ganha um destaque de clássico vencido ou perdido.

Relatório da implementação (17/12/2026, chapéu implementador):
G1 Prazo com hora: feito. `dia.lerPrazo`/`montarPrazo`/`prazoChegou`
   ("AAAA-MM-DDTHH"; prazo antigo só com data vale 22h). O avanço para no
   dia e no período do prazo. Telas: "vence hoje, 12h", "vence amanhã, 18h",
   "vence quinta, 8 jan, 18h".
G2 Registro de decisões: feito, com divergência. Módulo novo
   `motor/ocorrencias.js` (`CAREER.ocorrencias`, até 120; as abertas nunca
   saem): decisões (aberta, decidida, adiada, vencida) e avisos. Em
   Notícias, filtro novo "Decisões" com o desfecho de cada uma.
   Divergência: o sino e "Aguardam você" continuam lendo as listas de hoje
   (mesmo conteúdo). O registro é a memória do que já foi decidido. O
   campo é `ocorrencias`, não `eventos`, porque `eventos` já é usado.
G3 Fora de posição: feito. 90% na linha e 40% com goleiro na linha (ou
   atleta de linha no gol), só no cálculo da força. Posição aprendida
   conta como natural. A Escalação avisa ("M. Costa como ponta D (−10%)").
G4 Teto no treino individual: feito. O ganho do plano entra no
   `seasonGain` e respeita `seasonGainRoom`. Batido o teto, o plano não
   rende, vem um aviso por temporada e o Treino mostra uma nota.
G5 Mercado por janela: feito. O registro ganha `jan` ("2026:1"/"2026:2").
   O resumo do Mercado tem o título da janela atual e a nota da anterior.
   Registros antigos sem janela ficam fora do resumo por janela.
G6 Promessa no apito final: feito. A avaliação roda no fechamento da
   rodada da liga (`finishRoundTail`), com a mesma notificação. As
   chamadas antigas (relógio, início do jogo) ficaram e não repetem nada.
G7 a) Troca: feito. "Cláusulas" tem "Atleta seu na troca (opcional)",
      com o abatimento (valor −20%, até o valor da proposta). Ficam fora:
      base, emprestados, anunciados, já em outra troca e elenco no mínimo
      de 14. No fechamento, o atleta vai para o vendedor e só a diferença
      sai do caixa (parcelas e mensais sobre a diferença). Se ele não
      estiver mais no elenco, a negociação cai.
   b) Rescisão: feito. Metade dos salários que faltam: os meses restantes
      desta temporada mais 12 por ano seguinte de contrato, com mínimo de
      1 mês. O valor entra no extrato ("Rescisão — nome") e no registro
      de transferências, e a confirmação mostra o valor. Sem caixa, a
      rescisão é recusada.
   c) Obrigação de compra no empréstimo: já existia, e agora tem teste
      (no retorno o atleta fica e a cláusula é paga).
   d) Estrangeiros: feito. Quem chega de clube de outro país (compra,
      empréstimo ou agente livre vindo do exterior) é marcado
      (`estrangeiro` = país). Mais de 9 entre os relacionados vira
      pendência da escalação e o jogo não começa. A Escalação mostra
      "Estrangeiros relacionados: X de 9" e a ficha mostra "Origem".
      Saves antigos e carreiras de um país só: ninguém é estrangeiro.
   e) Técnico da CPU: feito, como seção "Técnico" na página do clube (não
      é uma página à parte). Tem nome gerado e fixo pelo id do clube, o
      estilo pelo perfil de técnico que a CPU já usa e o retrospecto
      contra você. O histórico jogo a jogo segue em "Histórico de
      confrontos".
   f) Rivalidade e empresário: a rivalidade nasce com 3 jogos e 2 vitórias
      de vantagem de um lado. Vira notícia uma vez por clube e aparece como
      "Rival desde AAAA" na página do clube. Não há notícia nova a cada
      reencontro (fica para depois, se quiser). Cada atleta tem um
      empresário com nome gerado e fixo, mostrado na ficha e na proposta.
      Divergência: a comissão de empresário só existe na contratação de
      agente livre (economia v6). Nas compras comuns não há comissão, e eu
      não criei uma nova cobrança. Fica para decidir.
   g) Jogo grande: feito como manchete "Jogo grande: ..." (vitória, derrota
      ou empate), logo depois da notícia do seu jogo no pós-jogo e em
      Notícias. Usa a regra de sempre (`aovivo.isBigClub`).
Chaves de regra: `estado.LACUNAS` (foraDePosicao, rescisao, confronto,
janela), todas ligadas. Só os testes de equivalência com as cópias
congeladas as desligam.
Testes: unitários novos `test_motor_lacunas.js` (4/4) e
`test_motor_lacunas_carreira.js` (6/6), G1 e G6 em `test_motor_dia.js`
(10/10), `test_motor_ocorrencias.js` (5/5), v2 `lacunas.test.ts` e G1/G2/G5
em `day.test.ts` (v2: 217/217). Ajustes por mudança intencional:
`test_motor_semana` (campo `jan`), `test_motor_expulsao` (atletas na posição
natural), `test_motor_fechamento`/`aovivo`/`carga` (chaves desligadas),
`test_v2_dia` (prazo com hora, filtro Decisões), `squadplus.test.ts`
(empresário na ficha). Suíte completa: 244/245 na primeira passada. A
falha era o `test_v2_dia` (expectativa antiga), corrigido, e depois passou.
Depois dos ajustes de tela, os 64 testes e2e da v2 passaram.
Evidências (390×844): `docs/carreira-v2/lacunas/evidencias/` (técnico na
página do clube, ficha com empresário e origem, confirmação da rescisão,
proposta com troca, escalação com estrangeiros e fora de posição,
Notícias > Decisões). Em 360 px não há rolagem horizontal nas 6 telas.
Riscos: a troca muda o caixa da CPU só pela diferença (o atleta entra no
elenco dela). O limite de estrangeiros só vale para quem chega do
exterior daqui em diante. A rescisão agora custa dinheiro, e quem dispensava
à vontade vai sentir.
Recomendação: aprovar. Decidir em seguida a comissão de empresário nas
compras comuns e a notícia de reencontro de rivais.
Decisões do Murilo (18/12/2026): "Comissão só em transferências com
empresário; rivalidade só quando nasce". As duas confirmam o que já está no
código, sem mudança: a comissão do agente é cobrada só na contratação de
agente livre (nas compras de clube para clube não há comissão), e a notícia
de rivalidade sai uma vez, quando ela nasce (sem notícia a cada reencontro).
Questões fechadas.

⸻

SEMANA-001 — TL Manager | A semana do treinador (R01–R10, 24 telas)

Status: APROVADO (Murilo, 17/12/2026, "Aprovado"; gaps G1–G7 ficam como demandas futuras).
Antes: REVISÃO DO PM NECESSÁRIA (16/12/2026) — etapas 1 a 5 implementadas
(relatório abaixo, "Entrega"); EM IMPLEMENTAÇÃO (16/12/2026); AGUARDANDO
DECISÕES DO PM (16/12/2026).
Decisões (Murilo, 16/12/2026): D1 relógio diário (a); D2 atributos detalhados
como origem; D3 "Tudo de uma vez": as etapas 1 a 5 em sequência, com um
relatório único no final.
Pedido (Murilo, 16/12/2026): pacote "TL_Manager_Claude" (handoff de produto
e design de 16/12/2026), guardado em `docs/carreira-v2/semana-do-treinador/`
(00 a 04 do pacote + `pranchas/`; telas recortadas e PDF/HTML ficam no
pacote original). Jornada diária na carreira oficial: o treinador percebe o
que mudou, decide no contexto da notícia e chega à partida com poucos toques.
Escopo: R01–R10 (P0: R01–R04 e R10; P1: R05–R09), em 6 etapas (0 a 5,
`02_INTEGRACAO.md`). Aprovação final: Murilo. Não altera o TL Player.

Etapa 0 — inventário: `docs/carreira-v2/semana-do-treinador/05_INVENTARIO.md`
(cada requisito com situação, arquivo e lacuna). Resumo:
- Já existe e fica: identidade visual (R10), quatro abas, Mais, notícias do
  save, conversas, promessa de papel na contratação, coletiva, diretoria,
  proposta com parcelas/salário/papel/contraproposta, empréstimo com % de
  salário e cláusula, treino semanal por dia, escalação automática, 14
  formações, instruções por setor, campo com 22 atletas, pré e pós-jogo.
- Parcial: Início (destaque fixo, sem faixa da semana), sino (só contagem),
  perfil do atleta (três telas diferentes), comparação, vendas com várias
  propostas, análise do adversário, página de clube e de competição.
- Ausente: relógio por dia e período, "Avançar até…", prazos com hora e
  adiar, histórico com filtros, registro único de eventos, 32 atributos
  detalhados, bônus/revenda/troca/sigilosa, delegar treino, aprender
  posição, Com bola/Sem bola, instruções individuais, regras da competição
  na tela, busca global, promessa de minutos com prazo.

Decisões pedidas antes da etapa 1 (os três itens mudam o motor e o save):
D1 Relógio. (a) Relógio diário de verdade: a carreira passa a ter data e
   período (manhã, tarde, noite); a semana de hoje é dividida em dias (o
   treino já é planejado por dia; respostas do mercado, prazos, coletivas e
   recuperação ganham dia e período). Migração única dos saves com versão e
   cópia; teste de equivalência: avançar a semana de uma vez = dia a dia,
   mesma semente. (b) Agenda por cima da semana: só a tela mostra dias e
   períodos; o motor segue resolvendo tudo na virada da semana (mais rápido
   de fazer, mas prazos "até quinta 18h" e pausas no meio da semana viram
   aproximação). Recomendação: (a), feito em passos com o teste de
   equivalência a cada passo.
D2 Atributos detalhados (R03, 24 de linha + 8 de goleiro). Hoje o atleta
   tem só geral, ataque, defesa e físico. Proposta: os detalhados passam a
   ser a origem e ataque/defesa/físico/geral são calculados deles por
   fórmula calibrada para dar os mesmos números de hoje (o equilíbrio do
   jogo não muda; nada é contado duas vezes). Guardados só no elenco do
   técnico; dos outros clubes, gerados na hora a partir do id e dos números
   atuais (o save não cresce com milhares de atletas). Saves antigos: gerados
   uma vez na migração.
D3 Entrega: uma etapa por vez (1: R01+R02; 2: R03+R04; 3: R05+R06; 4:
   R07+R08; 5: R09 e regressão), cada uma com testes, capturas 390 × 844 e
   relatório para aprovação antes da seguinte.

Entrega (16/12/2026) — etapas 1 a 5, em sequência (D3 "Tudo de uma vez").
Regras novas no motor (`public/js/motor/`, cada uma com teste); telas só na
v2. TL Player e carreira antiga não mudaram (o `carreira.js` não foi tocado).

E1 · R01 + R02 (relógio diário, Início, Avançar até, notícias)
- `motor/dia.js` (novo): data e período (manhã, tarde, noite) sobre a semana
  do calendário; jogo no domingo à tarde, amistoso no sábado à tarde;
  faixa seg–dom; decisões abertas com prazo de 7 dias ("deixar para depois"
  empurra 7 dias; nada expira sozinho); notícias e avisos novos carimbados
  com a data. `motor/semana.js`: a semana sem jogo em etapas por dia e
  período (`rodarProximaEtapa`), com o MESMO resultado de rodar a semana
  inteira (teste de equivalência, 3 sementes × 6 semanas). `motor/jogo.js`:
  `avancarAte` (próximo evento, um dia, partida, data) com paradas
  automáticas (decisão nova, prazo, amistoso, dia de jogo) e `adiarDecisao`.
- Save antigo / relógio de outra semana: abre na segunda de manhã (sem
  migração destrutiva; campos novos opcionais).
- v2: Início refeito (data, competição · período · dias até o jogo, faixa
  de 7 dias, destaque por fase, até 3 decisões com prazo, próximo jogo,
  manchetes, "Avançar" e "Avançar até…"); `/avancar` (ritmo e paradas
  automáticas); `/noticias` com "Aguardam você", grupos por dia e filtros
  (Todas, Clube, Mercado, Competições, Mundo); decisão × atenção ×
  informação por ícone e texto.
E2 · R03 + R04 (perfil único, 32 atributos, mercado)
- `motor/atributos.js` (novo, D2): 24 atributos de linha + 8 de goleiro são
  a origem; ataque, defesa, físico e geral saem deles por fórmula calibrada
  (mesmos números de hoje). Guardados só no elenco do técnico; de outros
  clubes, gerados na hora pelo id (o save não cresce). Ganho de treino passa
  por `aplicarGanho` e nunca passa do potencial.
- v2: `/atleta?id=` é o perfil único (Geral, Atributos, Comparar) a partir
  do Elenco, Mercado, Explorar e clubes; `/atleta/acoes` (próprio: ficha,
  conversa, plano individual, comparar, negociar; externo: proposta,
  empréstimo, condições, comparar, elenco do clube).
- Mercado: cláusulas na proposta (bônus por jogos, pago na rodada em que o
  atleta atinge os jogos; proposta sigilosa, fora do radar dos rivais);
  vendas com "agora" (valor à vista/parcela) e as marcas "Maior valor
  garantido" e "Mais dinheiro agora" quando há 2+ ofertas; resumo
  "Mercado nesta temporada" (entradas, saídas, empréstimos, saldo, em
  andamento, encerradas). Bônus inválido é recusado sem criar proposta.
E3 · R05 + R06 (treino e tática)
- `motor/treinoindividual.js` (novo): "Delegar à comissão" (recuperação se
  a condição média < 72 ou 4+ atletas abaixo de 60; pré-temporada; senão
  equilíbrio), "Atenção da comissão" (titulares abaixo de 70) e plano
  individual por atleta: recuperação (+15 de condição na semana), treino
  específico de atributo (chance por idade, nunca passa do potencial) e
  aprender posição (10 semanas; depois "Também joga como").
- `motor/taticafases.js` (novo): desenhos Com bola e Sem bola com os mesmos
  11 da formação e instruções individuais (apoiar, ultrapassar, cortar,
  segurar, recompor). Efeito pequeno e explicado na força (±8% no máximo:
  +2% por atacante a mais com bola, +2% por defensor a mais sem bola, −1%
  por atleta que troca de linha), aplicado em `fechamento.comFases`; sem os
  campos novos, a força é a de hoje.
- v2: Treino com "Atenção da comissão", "Delegar à comissão" e
  `/treino/individual`; Escalação com abas Formação / Com bola / Sem bola e
  a linha "Ataque x% · Defesa y% · N trocam de linha"; `/tatica/individual`.
E4 · R07 + R08 (preparação, regras, Explorar)
- Ponte `preparacao()`: formação e postura prováveis do adversário, ponto
  forte e fraco (contra a média da liga), desfalques, destaque, últimos 5,
  regras (banco, 5 substituições, inscrições pendentes) e a sugestão da
  comissão (desenho com ou sem bola), com Aplicar e Desfazer.
- v2: `/preparacao` (linha "Preparação" no Pré-jogo); `/explorar` (busca
  global de atletas, clubes e competições, a partir de 2 letras; destaques,
  seu clube e o próximo rival, topo da tabela, competições) e
  `/clube-ver?id=` (página do clube: números, elenco, transferências,
  jogos ou classificação, confrontos). "Explorar" é o 1º item do Mais.
E5 · R09 (promessa de minutos) e regressão
- `motor/promessas.js` (novo): "Prometer mais chances" na conversa grava a
  promessa: entrar em campo em 3 dos próximos 5 jogos da liga. Cumprida:
  moral +6; quebrada (prazo ou virada da temporada): moral −15. Cada
  desfecho vira notificação e entra no histórico da carreira (até 20).
- v2: a promessa aparece na conversa ("Promessa: 0 de 3 jogos · até a
  rodada N"), no perfil (Geral) e as anteriores na conversa do atleta.
- Início: o nome da competição voltou ao subtítulo (a suíte completa pegou
  a ausência em `test_multi_divisao` e `test_v2_mundo`).

Testes
- Novos unitários: `test_motor_dia` 8/8, `test_motor_atributos` 6/6,
  `test_motor_clausulas` 4/4, `test_motor_treino_tatica` 6/6,
  `test_motor_promessas` 7/7. Todos os `test_motor_*` passam (equivalência
  da ponte 3/3 e do jogo 3/3 incluídas).
- Novos e2e (telas da v2): `test_v2_dia`, `test_v2_atleta` (7 checagens,
  inclui a promessa), `test_v2_treino_tatica`, `test_v2_explorar`.
  Ajustados por mudança proposital: `test_v2_inicio`, `test_v2_semana`,
  `test_ge_calendar_001`, `test_v2_navegacao` (Explorar no Mais),
  `test_v2_prejogo` (linha Preparação), `test_v2_tatica_treino` (2 linhas
  novas no hub), `test_v2_dia`/`test_multi_divisao`/`test_v2_mundo`
  (competição no subtítulo). `test_motor_ponte`: o retorno novo do `treino`
  e o prazo da promessa ficam fora da comparação com a cópia congelada
  (cobertos pelos testes próprios); `_motor_vm` carrega os módulos novos.
- v2: `tsc` limpo, 210 testes de domínio, build ok.
- Suíte completa (`npm run test:full`): 240/242; as 2 falhas eram a
  competição fora do Início, corrigida, e os 5 testes afetados passam.

Desempenho (motor, sem navegador, carreira da Premier no mundo): avançar
7 dias 35–87 ms; 30 dias 70–110 ms; igual com só a Premier ou com todas
as ligas no Mercado (o filtro de ligas só muda a lista do Mercado; a
simulação do mundo é a mesma). No navegador soma a gravação do save
(~630 KB, como antes). Save: +atributos só do elenco próprio.

Capturas 390 × 844: `docs/carreira-v2/semana-do-treinador/evidencias/`
(01–24 na ordem do `04_MAPA.md`; 21 é o Pré-jogo e 25–26 a conversa com
a promessa). Sem rolagem horizontal em nenhuma.

Gaps e divergências (para decisão)
G1 Prazos por dia (7 dias), não por hora ("até quinta 18h" vira "até
   quinta").
G2 Sem registro único de eventos com id estável: decisões têm chave e
   prazo; avisos e notícias ganharam data, mas seguem nas listas de hoje.
G3 Aprender posição não muda a força em campo (o motor não pune atleta
   fora de posição); serve para a lista de trocas e o perfil.
G4 Ganho de atributo do plano individual não entra no teto da temporada
   (só no potencial).
G5 Resumo do mercado é por temporada (os registros não guardam a janela).
G6 A promessa é avaliada ao avançar o relógio ou começar o jogo, não no
   apito final.
G7 Fora do escopo entregue: troca de jogadores, rescisão com custo,
   obrigação de compra no empréstimo, limite de estrangeiros, página de
   treinador, rivalidade entre técnicos e empresários; a tela 21 (vitória
   no clássico) usa o pós-jogo existente.
Riscos: o Início e o avanço mudaram de comportamento (por dia); quem jogava
"Avançar semana" passa a ter "Avançar até… → partida". Saves antigos abrem
na segunda de manhã, sem migração destrutiva.
Recomendação: aprovar; G1–G7 como demandas futuras se fizerem falta.

⸻

DESEMPENHO-001 — Velocidade do jogo com muitas ligas escolhidas

Status: APROVADO (Murilo, 07/12/2026, "Aprovado"; janela de 60 s, "Suba pra 60s").
Antes: REVISÃO DO PM NECESSÁRIA (07/12/2026).
Pedido (Murilo, 07/12/2026): "Vamos ter que lidar com a velocidade do jogo.
Ficou muito lento em várias telas ao selecionar diversas ligas".

Diagnóstico (medido no navegador, carreira nova com as 33 ligas e clube da
Premier League; celular simulado: CPU 4× mais lenta e rede 4G de 150 ms /
1,6 Mbps):
D1 Causa principal: cada comando do motor (abrir o Mercado, o Treino, os
   Clubes de outros países, cada prévia de proposta, cada passo da rodada)
   conferia se o save mudou no servidor BAIXANDO o save inteiro (~700 KB;
   ~70 KB em gzip) e recalculando o hash dele. O Mercado fazia isso 3 vezes
   a cada abertura. Quanto maior o save (mais ligas, mais temporadas), pior.
D2 Mercado: com todas as ligas a lista tem ~10 mil atletas, refeita a cada
   desenho da tela e a cada tecla da busca (nome normalizado de novo a cada vez).
D3 Criação: os elencos das ligas de fora eram baixados uma liga por vez
   (contagem da Revisão e 1ª abertura do Mercado).
As telas que não usam o motor (Início, Elenco, Tabela, Jogos, Clube,
Finanças etc.) já eram rápidas (20–100 ms) e seguem iguais.

O que foi feito:
F1 A conferência com o servidor vale por 60 s na mesma janela do jogo
   (`public/js/motor/repositorio.js`, CONCILIACAO_MS). O save do aparelho
   continua lido a cada vez, então tudo o que este aparelho grava aparece
   na hora. Só o progresso feito em OUTRO aparelho espera: entra na próxima
   conferência (depois de 60 s, ao voltar para o jogo vindo de outro app, ou
   ao recarregar). Conflito entre aparelhos já detectado sempre confere.
   Apagar e importar carreira fecham a janela. Sem rede, nada muda.
F2 Mercado (`carreira-v2/src/screens/Market.tsx`, `domain/market.ts`): a
   lista só é refeita quando mudam os dados ou os filtros; a busca usa
   `useDeferredValue` (a digitação não trava); nome normalizado guardado.
F3 Motor (`carreiramundo.js`): elencos das ligas de fora em paralelo na
   contagem da Revisão e na vitrine do Mercado.

Medição (antes → depois, celular simulado):
| Tela / ação | Antes | Depois |
|---|---|---|
| Mercado (volta à tela) | 1,7–2,1 s, 3 downloads do save | 0,17–0,22 s, nenhum |
| Mercado (1ª abertura, abre o motor) | 4,0 s | 1,8 s |
| Treino | 0,85 s | 0,07–0,1 s |
| Clubes de outros países | 0,9 s | 0,1 s |
| Rodada inteira (semana, jogo, pós-jogo) | 4,1–4,5 s | 2,1–2,3 s |
| Busca no Mercado (6 teclas) | 0,45 s, travadas de 0,3 s | 0,21 s, 0,05 s |
| Revisão da criação (contagem) | 4,4 s | 4,4 s (ver pendência P2) |

Testes:
- Novo: `tests/unit/test_repositorio_conciliacao.js` (7 casos: sem novo
  download dentro da janela; gravação deste aparelho aparece na hora; outro
  aparelho entra depois da janela; janela 0 fora do navegador; conflito
  sempre confere; apagar fecha a janela; sem rede não abre janela).
- `test_v2_escalacao` (passo 7, "outra aba grava no servidor") e
  `test_v2_foco` (passo 4, "motor que não abre") simulam gravação/espera no
  servidor: desligam a janela com `window.__BRDATA_CONCILIACAO_MS__ = 0`.
- v2: tsc, 202 testes, build. Suíte completa: 233/233 (07/12/2026).

Pontos para o PM:
P1 Risco aceito por F1: se a mesma conta estiver aberta em DOIS aparelhos ao
   mesmo tempo e os dois jogarem dentro de 60 s, a gravação de um pode cobrir
   a do outro sem o aviso de conflito (antes o intervalo era de
   milissegundos a poucos segundos). Duas abas do mesmo navegador seguem
   protegidas (só uma joga por vez). Janela ajustada de 30 s para 60 s a
   pedido do Murilo (07/12/2026, "Suba pra 60s").
P2 A Revisão da criação ainda leva ~4 s no 1º uso: é o download e a
   gravação no aparelho dos elencos das ~30 ligas (uma vez só; depois ficam
   no aparelho). Melhorar exige mudar o servidor (um pacote só com a
   contagem); fica para uma próxima demanda, se quiser.
P3 A 1ª abertura do Mercado na sessão (1,8 s) inclui abrir o motor; já é
   pré-carregado depois do Início.

⸻

ONBOARDING-001 — Onboarding da nova carreira (5 etapas) e mercado das ligas escolhidas

Status: APROVADO (Murilo, 07/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (07/12/2026); AGUARDANDO APROVAÇÃO DAS REGRAS; regras O1–O13 aprovadas (Murilo,
07/12/2026, "Seguir"; os interruptores das copas ficaram como escritos em O6).
Pedido (Murilo, 07/12/2026): pacote "TL Manager | Onboarding da nova
carreira", guardado em `docs/carreira-v2/onboarding-mundo/` (especificação,
checklist de aceite e prancha). O design vigente do TL Manager manda; a
prancha define fluxo, hierarquia e ações.

O que existe hoje (MUNDO-001): o novo save escolhe um país e uma divisão e
depois o clube. O país do técnico joga com simulação completa (Brasil: Séries
A, B e C, e a Série D para a Copa do Brasil; nos outros, as 2 divisões); os
outros 10 países jogam sempre no mundo leve. No Mercado, os clubes dos
outros países aparecem por clube e o elenco só entra no save quando o
técnico abre o clube (M8a). O catálogo tem 11 países com liga jogável:
Brasil; Inglaterra, Espanha, Itália, Alemanha, França; Argentina, Chile,
Colômbia, Equador, Uruguai. Paraguai, Bolívia, Peru e Venezuela só têm
clubes para a Libertadores e a Sul-Americana (sem liga jogável).

Regras propostas:
O1 Fluxo: Países → Ligas → Competições → Clube e treinador → Revisão, uma
   etapa por tela, "N de 5" com a barra de progresso, ação principal no
   rodapé. Substitui as telas atuais do novo save ("Onde começa sua
   história?", clube e nome). Componentes e tokens atuais (cabeçalho com a
   marca, Crest, cta, lg-field, listas ac-*). O rascunho fica guardado ao
   voltar, avançar e recarregar a página (no aparelho, até criar a carreira).
O2 Países: os 11 com liga jogável, agrupados por região (América do Sul,
   Europa), com as divisões e o número de clubes. Pelo menos 1. O Paraguai
   não aparece (sem liga jogável no catálogo).
O3 Ligas: por país escolhido, as divisões jogáveis; ao marcar o país, a 1ª
   divisão vem marcada. Pelo menos 1 por país.
O4 Simulação igual à de hoje: o país do clube joga com simulação completa
   (Brasil: Séries A, B e C, mais a Série D para a Copa do Brasil; nos
   outros, as 2 divisões) e todos os outros países no mundo leve, escolhidos
   ou não (copas, acesso e rebaixamento, propostas de emprego de outros
   países, troca de país). A escolha de países e ligas muda só o Mercado
   (decisão 5, que substitui as decisões 1, 2 e 4).
O5 Países e ligas não escolhidos: tudo como hoje, mas fora do Mercado
   (busca, filtros e propostas). Vale também para as divisões do seu país
   que você não marcou.
O6 Competições: as copas de hoje (Copa do Brasil, só com clube brasileiro;
   Libertadores e Sul-Americana; Champions, Liga Europa e Conference), cada
   uma com o critério de vaga ("pela classificação") e sem vaga garantida ao
   seu clube. Ligadas por padrão; desligada, a copa não é jogada pelo seu
   clube. Não dependem dos países escolhidos (os clubes de países fora do
   Mercado jogam como hoje).
O7 Clube e treinador: só clubes das ligas escolhidas, com filtros de país e
   divisão; o escolhido mostra escudo, tamanho do elenco, orçamento e
   objetivo calculados pelas mesmas regras da criação. Nome do treinador com
   o campo e a validação de hoje.
O8 Revisão: clube, países, ligas, copas e a contagem de atletas únicos do
   Mercado; cada linha volta à etapa dela. "Iniciar carreira" confere a
   seleção e carrega os elencos antes de gravar; se falhar, as escolhas
   ficam e dá para tentar de novo; clique repetido cria uma carreira só.
O9 Mercado: desde a primeira abertura, a busca tem todos os atletas dos
   elencos das ligas escolhidas (sem o seu elenco, cada um uma vez, com
   clube e contrato atuais), paginada, com filtros de clube, país, liga,
   posição e faixa de valor. A contagem da revisão é essa mesma população.
   Para não estourar o save (teto de 768 KB comprimidos), os atletas de
   clubes estrangeiros vêm do pacote do mundo e o clube entra no save quando
   o técnico faz proposta (como o "abrir clube" de hoje, M8a).
O10 Propostas: compra e empréstimo pelos fluxos de hoje (janela, orçamento,
   salário, inscrição, contrato, negociação e decisão do clube); bloqueio
   mostra o motivo; atleta fora da lista de transferências pode receber
   proposta. Propostas, contratos e empréstimos ficam ao reabrir.
O11 Viradas: o Mercado segue as ligas escolhidas; com acesso e rebaixamento,
   os clubes entram e saem conforme a liga em que estão (decisão 3).
   Contratos e empréstimos em andamento continuam.
O12 Save: a configuração do mundo (países, ligas, copas) é gravada na criação
   (`CAREER.mundoConfig`, com versão). Saves antigos não têm o campo e seguem
   como hoje (todos os países no mundo leve, mercado como hoje). A seleção
   só acontece na criação.
O13 Depois de criar: "Seu trabalho começa agora.", tutorial e assistente de
   escalação e tática como hoje.

Decisões do Murilo (07/12/2026, perguntas): 1) países não escolhidos
"Jogam em segundo plano"; 2) copas "Exigir as ligas"; 3) Mercado nas
viradas "Segue a liga"; 4) divisões do seu país "Entram sozinhas, com aviso".
5) (07/12, depois das perguntas) "Se eu não escolho um país, o que muda é o
mercado que não fica disponível mas todo o resto deve ser igual ao jogo
atual": vale sobre as decisões 1, 2 e 4.

Fora de escopo: mudar a seleção depois de criada a carreira; ligas que não
existem no catálogo (Paraguai, Bolívia, Peru, Venezuela).

Relatório da implementação (07/12/2026):

Motor (`public/js/motor/`):
- novo `mundoconfig.js`: a configuração (`CAREER.mundoConfig = { formato: 1,
  ligas, copas }`), "liga no Mercado", "copa ligada" e a contagem da
  população. Sem o campo (saves anteriores), tudo como antes.
- `carga.js` (comandos da ponte): `opcoesDoNovoSave` (11 países por região,
  divisões e clubes; as 6 copas com o critério), `contagemDoMercado`
  (contagem da revisão), `previaDoClube` (elenco, orçamento e objetivo pelas
  mesmas regras da criação), `vitrineDoMercado` e `criarCarreira(clube,
  config)`, que confere a seleção antes de gravar (liga desconhecida, ou a
  liga do clube fora da seleção: não cria; `config-invalida`). Copa do Brasil
  desligada: o save nasce sem a copa (`cup` nulo, como nos saves do mundo).
- `carreiramundo.js`: a vitrine do Mercado (atletas dos clubes das ligas
  escolhidas que ainda não estão no save, montados com as mesmas regras e a
  mesma escala de salários de quando o clube entra no save; não é gravada,
  para não pesar no save) e a contagem (mesmas fontes e limites de elenco da
  criação). `abrirClubeDoMundo` passou a usar a mesma montagem.
- `ponte.js`: o Mercado só lista clubes das ligas escolhidas; proposta,
  prévia e empréstimo de clube fora da seleção são recusados com o motivo
  ("Este clube é de uma liga que você deixou fora do Mercado…").
- `copasmundo.js` e `copasuefa.js`: copa desligada, o clube do técnico sai
  da edição e a vaga passa ao próximo da fila (na Champions, se ele era o
  titular, a vaga de titular vai ao clube mais forte que sobra, como na 1ª
  edição; a edição segue com o mesmo número de clubes). `virada.js` e
  `carga.js`: sem Copa do Brasil quando desligada, também nas viradas.

Telas (`carreira-v2/`):
- novo `screens/NewCareer.tsx` + `domain/newcareer.ts`: as 5 etapas
  (/nova, /nova/ligas, /nova/competicoes, /nova/clube, /nova/revisao), "N de
  5" e a barra de progresso, ação principal no rodapé, componentes da
  criação de antes (ac-opt, ac-club, ac-chip, lg-field, cta) e o interruptor
  de Mais (mo-toggle). Rascunho guardado na sessão do navegador (voltar,
  avançar, recarregar); remover um país ou uma liga avisa quando o clube
  escolhido sai. Etapa 4: filtros de país e divisão, prévia do clube, nome do
  treinador (validação de antes). Revisão: cada seção com "Editar", contagem
  de atletas, "Iniciar carreira" protegido contra clique repetido; se falhar,
  as escolhas ficam. As telas antigas (Competição, Clube, Configurar) saíram.
- Mercado (`screens/Market.tsx`, `domain/market.ts`): a busca junta os
  clubes do save e a vitrine, cada atleta uma vez; filtros de país e liga
  (ordem do catálogo, o Brasil primeiro), só nas carreiras com a
  configuração (saves anteriores: filtros como antes). Tocar num atleta da vitrine traz o
  clube ao save e abre a ficha (daí em diante, os fluxos de proposta e
  empréstimo de sempre).

Testes:
- novo `tests/unit/test_motor_onboarding.js` (7/7): opções; carreira na
  Argentina com Brasil A e B (prévia = carreira criada; contagem = população
  da busca; Mercado só com as ligas escolhidas); proposta e empréstimo
  bloqueados fora da seleção; atleta da vitrine entra no save com o mesmo
  elenco; Brasil só com a Série A e sem Copa do Brasil; Libertadores
  desligada (técnico fora, vaga ao próximo); Champions desligada com o
  técnico titular (edição completa); save anterior sem vitrine; configuração
  inválida não cria.
- novo `carreira-v2/src/domain/newcareer.test.ts` (6 casos): etapas,
  dependências, rascunho, configuração, vitrine e filtros (v2: 202/202).
- novo `tests/e2e/test_v2_onboarding_mundo.js` (5/5): Argentina + Brasil,
  rascunho após recarregar, copa desligada, prévia, "Editar", carreira
  gravada com ligas e copas; Mercado com a mesma quantidade da revisão
  (1.074 = 1.074), filtro de país, atleta da vitrine abre a ficha e o clube
  entra no save; 360 px sem rolagem horizontal e alvos ≥ 44 px. Capturas
  390/360 em `docs/carreira-v2/onboarding-mundo/evidencias/`.
- testes que criavam a carreira pelas telas antigas passaram para as 5
  etapas (ajudante `etapasDaNovaCarreira` em `tests/e2e/_v2_carreira.js`):
  test_v2_acesso (agora cobre as etapas no Brasil), test_assistente_inicio,
  test_multi_divisao, test_onboarding, test_serie_b_escudos,
  test_v2_dados_reais, test_v2_offline_catalogo, test_v2_onboarding,
  test_v2_temporada e test_v2_mundo.
- equivalência e mundo sem mudança: test_motor_ponte, clube, carga,
  novo_save_mundo, copas_mundo, copas_uefa, uefa, mundo_carreira,
  mundoleve, mercado.
- suíte completa (com os 2 testes novos): 231/232; o que falhou
  (test_v2_dados_reais, item 4, a Tabela) foi tempo esgotado sob carga e
  passou sozinho 2 de 2 (a criação, itens 1 a 3, passou também na suíte).
  Uma rodada anterior pegou um defeito meu, já corrigido: a regra "cada
  atleta uma vez" tirava jogadores gerados com o mesmo id em clubes
  diferentes; agora só o atleta da vitrine sai se já aparece num clube do
  save (entre os clubes do save, como antes). v2: 202 unitários, tipos e
  build.

Pontos para o PM:
1) Elencos: "todos os atletas do elenco" segue o limite de elenco do jogo
   (até 26 na sua liga e 16 nas outras, com os que faltam gerados até o
   mínimo), o mesmo de quando o clube entra no save. Ampliar muda a economia
   e o tamanho do save.
2) O9 dizia que o clube estrangeiro entra no save "quando o técnico faz
   proposta"; ficou ao abrir a ficha do atleta (a ficha e a proposta já
   precisam do clube no save). Para o técnico, o efeito é o mesmo.
3) O Paraguai (citado no pacote) não tem liga jogável no catálogo; não
   aparece (fora de escopo).
4) Copa do Brasil desligada: o save fica sem a copa, também nas viradas.
   Copa que não se aplica ao clube (ex.: Champions com clube argentino)
   aparece como "Não se aplica ao seu clube" e fica guardada como escolhida
   (vale se o técnico trocar de país depois).
5) Validação no Safari do iPhone fica com o Murilo (aqui só Chromium).

Riscos: tamanho do save e tempo de criação com muitos países (a contagem e
a busca vêm do pacote, sem gravar os elencos estrangeiros); copas
continentais com países de fora; validação no Safari do iPhone fica com o
Murilo (aqui só Chromium).

⸻

CONEXAO-IDB — "Não foi possível carregar." e "Tentar novamente" sem efeito

Status: APROVADO (Murilo, 07/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (07/12/2026). Defeito (P0), relatado pelo
Murilo com captura do iPhone: quando aparece a tela "Não foi possível
carregar.", o "Tentar novamente" nunca funciona; só fechar e abrir o app.

Causa: a carreira mora no aparelho (IndexedDB, OFFLINE-001). O repositório
(`public/js/motor/repositorio.js`) abria a conexão uma vez e a guardava para
sempre. No iPhone, o sistema fecha essa conexão quando o app fica em segundo
plano; a partir daí toda leitura falha ("connection is closing" /
"Connection to Indexed Database server lost"), e o "Tentar novamente" refazia
a carga sobre a mesma conexão morta. Fechar e abrir o app criava uma nova.

Correção:
- `repositorio.js`: a conexão fechada pelo sistema é esquecida (onclose e
  onversionchange) e, se uma operação falhar por conexão perdida
  (InvalidStateError, UnknownError ou mensagem de conexão), o repositório
  abre outra e repete a operação uma vez (put e delete repetidos não mudam o
  resultado). Outros erros (ex.: espaço cheio) chegam a quem chamou, como
  antes. Vale para a tela e para o motor (as duas instâncias do repositório).
- `carreira-v2/src/App.tsx`: rede de segurança — se a carga falhar de novo
  depois de um "Tentar novamente", o botão seguinte recarrega o app inteiro
  (o mesmo que fechar e abrir).

Testes:
- novo `tests/unit/test_repositorio_conexao.js` (4/4), com um IndexedDB falso
  que perde a conexão: sem aviso, com aviso, no meio de uma gravação, e erro
  que não é de conexão (não repete). Sem a correção, 3 dos 4 falham;
- v2: tipos, unitários e build;
- suíte completa: 230/230 (com o teste novo); v2: 196 unitários.

Pontos para o PM:
1. Não consegui reproduzir no iPhone daqui (só Chromium); a causa é a mais
   provável pela captura e pelo comportamento conhecido do Safari. Vale
   conferir no aparelho depois do deploy.
2. A tela de erro continua a mesma ("Não foi possível carregar.").

⸻

PC-010 — TL Player: voltar à posição de origem

Status: APROVADO (Murilo, 01/12/2026, "Manda ver"). Código commitado na
branch `claude/new-session-ygru7q` (a partir de `main` em 0552183, #185).
Ponto 1 aprovado como está (confiança −3 com plano ativo).

Origem: pedido do Murilo (01/12/2026): "Quando o jogador muda de posição
por sugestão do treinador ele deve ter a opção de voltar a posição
original".

Como era: aceitar a adaptação (ou cobrir/ajustar função) trocava a função
da temporada, que no mesmo clube passava para a temporada seguinte, sem
caminho de volta.

Entregue:
1. Motor (`src/engine/carreira.ts`): `previaVoltaPosicao` (sem mudar o
   save) e `voltarPosicaoOriginal`: volta à `atleta.posicao`, concorrentes
   da posição de origem, previsão e papel recalculados; plano de adaptação
   ativo em outra função é encerrado ("o atleta pediu para voltar à posição
   de origem") e a confiança do treinador cai 3 pontos; a familiaridade
   ganha fica; decisão registrada; consequência explicada.
2. Tela "Sua temporada" (fora da reprodução dos jogos, inclusive no início
   da temporada seguinte no mesmo clube): "jogando como {função}" ao lado
   do clube e o link "Voltar a jogar como {posição de origem}", com
   confirmação que mostra a disputa e a previsão de minutos.

Arquivos: `src/engine/carreira.ts`, `src/screens/Carreira.tsx`,
`src/App.tsx`, `src/engine/posicao.test.ts` (novo) e o build.

Validação (01/12/2026): `npm test` 75/75 (2 novos); tela em 390 e 320 px
(ponta esquerda → centroavante), sem erro e sem rolagem horizontal.
Capturas em `docs/primeiro-contrato/v10/evidencia/`.

Ponto para o PM decidir:
1. Custo de voltar com o plano do treinador em andamento: confiança −3
   pontos. Ok? Sem plano ativo (temporada seguinte), não há custo.

Observação: no caso testado, a sugestão do treinador (ponta esquerda,
35–55% dos minutos) prevê menos minutos que a posição de origem
(centroavante, 60–80%) no clube do empréstimo. A regra da sugestão não
mudou nesta entrega; se quiser, reviso quando o treinador deve sugerir a
troca.

⸻

PC-009 — TL Player: elencos reais do Touchline

Status: APROVADO (Murilo, 01/12/2026, "Aprovado"). Código commitado na
branch `claude/new-session-ygru7q` (a partir de `main` em c01182c, #184).
Ponto 1 aprovado como está (2ª metade de carreira longa volta a nomes
gerados); a 2ª etapa (ponto 2) fica para uma demanda nova, quando pedida.

Origem: pedido do Murilo (01/12/2026): "Quero que os elencos reais do
Touchline sejam melhor explorados no TL Player". Escopo aprovado ("Ok") com
as recomendações: 1ª etapa nos concorrentes, vaga aberta, reforço e textos
do mercado; posição só por setor; envelhecer e aposentar aos 35.

Entregue:
1. **Arquivo versionado** `primeiro-contrato/public/elencos/2026.12-1.json`
   (script `scripts/importar-elencos.mjs`, imutável por versão): 450 clubes
   do catálogo, 11.057 jogadores com setor (nome, setor G/D/M/A, idade,
   jogos, gols, assistências da temporada 2026), dos retratos congelados do
   Touchline (`server/frozen-catalog`, Sportmonks). Ficam de fora a Série D e
   as terceiras divisões (sem elenco real) e 3.229 jogadores sem setor.
   516 KB (~180 KB compactado), carregado junto com o catálogo; sem o
   arquivo, tudo segue gerado.
2. **Concorrentes reais** (`src/engine/elenco.ts`): o dono da vaga e o
   reserva são jogadores reais do setor do clube, ordenados por jogos,
   gols e assistências na temporada de referência; os titulares do setor se
   distribuem entre as funções (cada função da defesa, do meio e do ataque
   tem o seu). Nível pela força do clube (titular ≈ força, reserva 7 abaixo,
   como antes), com ajuste pela idade. Faltando jogador real, nome gerado
   (marcado como simulado).
3. **Tempo**: a idade sobe a cada temporada e quem passa dos 35 sai. Medido:
   titular real em ~76% das vagas até 2031, 70% em 2036, 60% em 2038, 32%
   em 2041 e 0% em 2046.
4. **Reforço real**: jogador de outro clube do mesmo país, 22 a 29 anos na
   temporada, com 10+ jogos na referência ("O clube contratou X, que estava
   no Y, (nível N) para a sua posição.").
5. **Vaga aberta e textos do mercado/negociação/balanço** passam a citar o
   jogador real; "simulado" só aparece para nome gerado.
6. Carreiras salvas: a temporada em andamento não muda; a próxima já usa os
   elencos reais.

Arquivos: `primeiro-contrato/scripts/importar-elencos.mjs`,
`public/elencos/`, `src/engine/elenco.ts`, `catalogo.ts`, `carreira.ts`,
`mercado.ts`, `negociacao.ts`, `teste-catalogo.ts`, `src/store/catalogo.ts`,
`src/engine/elencos.test.ts` (novo) e o build em `public/primeiro-contrato/`.

Validação (01/12/2026):
- Testes: 73/73 (`npm test`), 6 novos (arquivo, concorrentes reais por
  função, clube sem elenco, envelhecimento e aposentadoria, reforço real,
  textos sem "simulado" em clube real). E2E `test_primeiro_contrato.js` e
  `test_pc_decisao.js` ok.
- Equilíbrio (120 carreiras automáticas, gerados × reais): participação
  média 43,7% × 44,8%, titular 30,2% × 31,6%, nível máximo 73,0 × 73,1,
  convocados 25% × 30%, títulos 0,72 × 0,63 por carreira (variação dentro
  do ruído da amostra; o ajuste de idade foi recentrado para isso).
- Tela: "Vinícius Barata está fora até a rodada 12. A vaga está aberta."
  (390 px). Captura em `docs/primeiro-contrato/v9/evidencia/`.

Pontos para o PM decidir:
1. Com o envelhecimento, a 2ª metade de uma carreira longa volta a ter
   nomes gerados (2041: 32% reais; 2046: nenhum). Ok, ou prefere que os
   elencos reais "renovem" (jovens da base reais não existem no dado)?
2. Segunda etapa (companheiros nas partidas e notícias: artilheiro,
   capitão, quem fez os gols): sigo depois desta?

⸻

PC-008 — TL Player: decisão sem tela de confirmação

Status: APROVADO (Murilo, 01/12/2026, "Sim" à proposta). Código commitado na
branch `claude/new-session-ygru7q`.

Origem: pergunta do Murilo sobre o painel "Confirmar permanência" (print
com Termos negociados / Renovar / Cumprir): "Essa tela é necessária? A
decisão foi tomada na tela anterior". Proposta aceita: tirar a
confirmação e levar a escolha do contrato para a coluna.

Entregue (`src/screens/Decisao.tsx`, `src/ui/decisao.ts`, CSS):
1. Sem painel de confirmação: "Aceitar proposta do {clube}" / "Continuar no
   {clube}" grava direto pelo `decidir` do motor, uma vez, travado
   ("Salvando…") enquanto salva; falha mantém a tela com "Tente de novo".
2. Escolha do contrato na própria coluna quando há mais de uma variante
   (ex.: "Negociado · 2042", "Renovar · 2042", "Cumprir · 2041"); a coluna
   mostra os termos da opção marcada; tocar numa opção também seleciona o
   clube.
3. A consequência ("Você segue no CRB sem renovar. O contrato termina em
   2029.") aparece abaixo da comparação para o clube selecionado.
4. A negociação continua em painel inferior.

Validação (01/12/2026): `npm test` 67/67; E2E `test_pc_decisao.js`
atualizado (sem confirmação, consequência na tela, selecionar não grava,
botão grava uma vez e avança); tela em 390 e 320 px com renovação e
contrato atual, sem rolagem horizontal. Capturas em
`docs/primeiro-contrato/v8/evidencia/`.

⸻

PC-007 — TL Player: propostas para encerrar a carreira em casa

Status: APROVADO (Murilo, 01/12/2026, "Commit e PR"). Código commitado na
branch `claude/new-session-ygru7q` (a partir de `main` em c24b1bc, #182).
Os pontos 1 a 3 de revisão foram aprovados como estão (31 anos, uma
proposta garantida por janela, além das transferências normais).

Origem: pedido do Murilo (30/11/2026): "Perto do final da carreira devem
chegar propostas do país de origem para que o atleta possa encerrar a
carreira em casa."

Entregue:
1. **Regra** (`ofertasDeCasa` em `src/engine/mercado.ts`): atleta jogando
   fora do país de origem (pelo clube do vínculo) e com 31 anos ou mais na
   temporada seguinte recebe, em toda janela, uma proposta de clube do país
   de origem; em 35% das janelas, duas. Vale até os 39 (limite da carreira
   é 40). Quem já joga em casa, ou está emprestado por um clube de casa,
   não recebe.
2. **Quem propõe**: primeiro ex-clubes do país (maior identificação com a
   torcida, depois o clube onde a carreira começou); depois clubes de nível
   próximo ao do atleta. Só entra proposta com papel em campo (nunca
   "Promessa"). Contrato de 2 anos até os 33 e de 1 ano depois.
3. **Texto**: "O {clube} quer você para encerrar a carreira no {país}." e,
   quando for verdade, "A torcida ainda lembra de você: identificação X de
   100." ou "Foi lá que a sua carreira começou.".
4. **Tela**: etiqueta "Volta para casa" na comparação e no seletor;
   confirmação "Você volta ao Brasil e assina com o {clube}, até {ano}.";
   em "Mais uma temporada?" (33+), aviso da proposta de casa antes da
   escolha.
5. Save: campo opcional `casa` na oferta, sem migração.
6. Texto: preposição de direção do país ("ao Brasil", "à Argentina").

Arquivos: `primeiro-contrato/src/engine/mercado.ts`, `src/engine/estado.ts`
(campo opcional), `src/engine/casa.test.ts` (novo), `src/ui/decisao.ts`,
`src/screens/Mercado.tsx` e o build em `public/primeiro-contrato/`.

Validação (30/11/2026):
- Testes: 65/65 (`npm test`), 4 novos: brasileiro, argentino e uruguaio
  fora com 31, 33 e 36 anos recebem 1 ou 2 propostas de casa (país certo,
  papel em campo, duração, motivo); antes dos 31 ou já em casa, nenhuma;
  ex-clube com torcida tem prioridade; 6 carreiras inteiras na França:
  toda janela elegível tem proposta de casa e a volta pode ser aceita.
- Tela em 390 px: comparação com "Volta para casa", confirmação e "Mais
  uma temporada?" com o aviso. Capturas em
  `docs/primeiro-contrato/v7/evidencia/`.

Pontos para o PM decidir:
1. Idade de início: 31 (temporada seguinte). Ok, ou prefere 32/33?
2. Uma proposta garantida por janela (duas em 35%). Ok?
3. A proposta de casa entra além das transferências normais (não ocupa a
   vaga delas). Ok?

Validação pendente do Murilo: Safari do iPhone.

⸻

PC-006 — TL Player: resumo do fim da carreira (títulos, convocações e notícia)

Status: APROVADO (Murilo, 30/11/2026, "Manda ver"). Código commitado na
branch `claude/new-session-ygru7q`. Os pontos 1 e 2 de revisão foram
aprovados como estão (notícia só na tela; ídolo com identificação 70+).

Origem: pedido do Murilo (30/11/2026): "Ao final da carreira, deve-se
trazer um resumo com os títulos, convocações e uma notícia contando como
foi a carreira do atleta."

Entregue (tela "Seu legado", depois do cartão):
1. **Títulos**: todos, em ordem de temporada, com competição, temporada e
   clube ("emprestado" quando for o caso; registros de versões anteriores
   marcados).
2. **Seleção**: total de convocações pela seleção do país do atleta, ano
   da primeira e quantas por ano. Convocações de saves antigos entram no
   total, com aviso de que não têm o ano detalhado.
3. **Notícia de despedida**: manchete pelo feito mais forte (títulos e
   convocações, títulos, campeão, seleção ou jogos), linha fina com
   temporadas, clubes, jogos e a métrica da posição, e parágrafos com o
   começo (clube, liga e idade), o auge (melhor média com 10+ jogos e a
   colocação do clube), os títulos agrupados por clube, a seleção, o clube
   em que mais jogou e o ídolo (identificação 70+ com a torcida) e a
   despedida (último clube e totais). Cada frase sai de um dado do save;
   sem título ou convocação, a notícia não fala neles.
4. Motor: `src/engine/resumo.ts` (`resumoDaCarreira`), derivado do save,
   sem campo novo e determinístico.

Arquivos: `primeiro-contrato/src/engine/resumo.ts` e
`src/engine/resumo.test.ts` (novos), `src/screens/Legado.tsx`,
`src/styles/app.css` e o build em `public/primeiro-contrato/`.

Validação (30/11/2026):
- Testes: 61/61 (`npm test`), 3 novos: 16 carreiras encerradas (títulos e
  convocações batem com o save, a notícia cita começo, despedida, totais,
  clubes dos títulos e seleção, sem "undefined", determinística), save
  antigo (título e convocações legadas) e plural/goleiro.
- Tela "Seu legado" em 390 e 320 px com uma carreira de 10 títulos e 11
  convocações, sem erro de página e sem rolagem horizontal. Capturas em
  `docs/primeiro-contrato/v6/evidencia/`.

Pontos para o PM decidir:
1. A notícia fica na própria tela "Seu legado", abaixo do resumo. Deve
   entrar também no cartão compartilhável (imagem)?
2. "Ídolo" = identificação da torcida 70+ de 100. Ok?

Validação pendente do Murilo: Safari do iPhone.

⸻

PC-005 — TL Player: decisão de carreira e comparação de propostas

Status: APROVADO (Murilo, 30/11/2026, "Aprovado"). Código commitado na
branch `claude/new-session-ygru7q` (a partir de `main` em c6ae009, #180).
Os pontos 1 a 4 de revisão foram aprovados junto com a entrega.

Origem: handoff do Murilo (30/11/2026), versionado em
`docs/primeiro-contrato/v5/LEIA_PRIMEIRO_CLAUDE.md`. As duas pranchas citadas
são links da biblioteca do ChatGPT e não abrem deste ambiente: a tela segue
o texto do handoff e o design system atual do jogo (header, tipografia,
botões, painel inferior do Dialogo, tokens).

Entregue:
1. **Comparação direta** (`src/screens/Decisao.tsx`): substitui "Janela
   aberta", "Qual caminho você escolhe?" com 4 respostas e a tela de
   negociação. Dois clubes lado a lado, papel e minutos em destaque,
   salário mensal (moeda da proposta), vínculo e prazo nas mesmas linhas;
   bônus e compromisso só quando algum dos dois tem. Abre com a primeira
   proposta na ordem do jogo e o clube atual; sem clube atual, as duas
   primeiras; uma opção, uma coluna.
2. **Seletor por coluna** (mais de duas opções): botão "Trocar" acima de
   cada coluna abre painel inferior com escudo, nome, tipo e papel; marca
   "Nesta coluna", bloqueia o da outra com "Já na comparação"; troca só a
   coluna e fecha. Duas propostas externas podem ser comparadas.
3. **Seleção para agir**: abre sem seleção; tocar na coluna seleciona
   (contorno de 3 px, "✓ Selecionado" e aria-checked). Trocar a outra
   coluna mantém; tirar o clube selecionado limpa. Rodapé: "Aceitar
   proposta do {clube}" ou "Continuar no {clube}" e, quando elegível,
   "Negociar com o {clube}".
4. **Confirmação em painel inferior**: clube, consequência em uma frase e
   termos; "Confirmar transferência" ou "Confirmar permanência". Voltar,
   Fechar, Esc ou toque no fundo preservam comparação e seleção. A decisão
   só é gravada na confirmação, pela operação existente (`decidir`), com o
   botão bloqueado durante o envio; termos que mudaram entre abrir e
   confirmar pedem nova conferência; falha mantém o painel com "Tente de
   novo".
5. **Negociação em painel inferior** (`negociar` do motor, um pedido por
   proposta): resposta do clube; com contraproposta, "Usar os novos termos"
   ou "Manter a proposta original". Os termos negociados entram na própria
   coluna, com os campos alterados em lima e "· novo"; a outra coluna fica
   como estava. Proposta retirada sai da comparação e a coluna é completada
   com a próxima opção.
6. **Clube atual com renovação**: renovação e contrato vigente viram uma
   coluna só (um clube nunca aparece duas vezes). A coluna mostra a
   renovação; a confirmação de permanência deixa escolher "Renovar · Até
   2031" ou "Cumprir o contrato atual · Até 2029".
7. **Empréstimo**: salário mostra o valor e quem paga ("metade pelo
   destino"); prazo "Só 2029, volta ao {clube}".
8. **Texto**: "Primeira chance de jogar fora, na Itália/na Espanha/no
   Chile" (antes "em Itália"). Saves já abertos guardam o texto antigo até
   a próxima janela.
9. Painel inferior reutilizável (`Painel` em `src/ui/componentes.tsx`), no
   visual do Dialogo: foco no item marcado ao abrir e de volta ao controle
   de origem ao fechar, Tab preso no painel, rolagem própria.

Motor, regras de elegibilidade, validade das ofertas e save não mudam.

Arquivos: `primeiro-contrato/src/screens/Decisao.tsx` (novo),
`src/ui/decisao.ts` e `src/ui/decisao.test.ts` (novos), `src/App.tsx`,
`src/screens/Mercado.tsx` (só "Mais uma temporada?"),
`src/ui/componentes.tsx`, `src/styles/app.css`, `src/engine/mercado.ts`
(preposição do país), build em `public/primeiro-contrato/` e
`tests/e2e/test_pc_decisao.js` (novo).

Validação (30/11/2026):
- Testes do motor e da decisão: 58/58 (`npm test`), 5 novos.
- E2E novo `test_pc_decisao.js` (joga até a janela pela tela, 360 px):
  comparação direta, seletor, ação, confirmação, voltar sem gravar,
  confirmar grava uma vez e avança. Smoke `test_primeiro_contrato.js` e
  `test_pwa_manifest.js` continuam passando.
- Cenários pela interface em 390, 360 e 320 px, sem erro de página e sem
  rolagem horizontal: três opções (empréstimo, transferência para a Itália,
  CRB com renovação), duas externas lado a lado, troca da coluna
  selecionada, permanência com escolha de contrato, negociação com
  contraproposta, Esc, transferência confirmada; duas opções (sem seletor);
  uma opção. Capturas em `docs/primeiro-contrato/v5/evidencia/`.

Pontos para o PM decidir:
1. Clube atual com renovação: uma coluna só, mostrando a renovação, e a
   escolha "Renovar / Cumprir o contrato atual" dentro da confirmação. Ok?
2. Empréstimo confirma como "Confirmar transferência" (o handoff só define
   transferência e permanência). Prefere "Confirmar empréstimo"?
3. A ordem do jogo põe a renovação e a compra primeiro, depois encaixe e
   papel; por isso a comparação pode abrir com um empréstimo à frente de
   uma transferência. Manter?
4. Depois de negociar, o mesmo clube não mostra mais "Negociar" (regra
   atual: um pedido por proposta); a escolha entre termos novos e originais
   fica na confirmação.

Validação pendente do Murilo: Safari do iPhone (nomes longos, rolagem dos
painéis, rodapé).

⸻

TOUCHLINE-002 — Ícones e nomes no celular: TL Manager e TL Player

Status: APROVADO (Murilo, 30/11/2026, "Aprovado"). Código commitado na
branch `claude/new-session-ygru7q` (recriada a partir de `main` em 7d87b4e,
#179). Os pontos 1 e 2 de revisão foram aprovados junto com a entrega.

Origem: pedido do Murilo (30/11/2026), com as duas logos (originais em
`docs/marca/`): "Alterar as logos para facilitar a identificação no
celular. 1. A logo em Azul Escuro é a do TL Manager e esse deve ser o nome
que vai aparecer no celular. 2. A logo em lima é a do TL Player."

Entregue:
1. **TL Manager** (carreira de treinador, `/`): ícones de
   `public/img/touchline/` trocados pela logo azul-escuro (apple-touch 180,
   favicons 16/32/48, 192 e 512, maskable 192 e 512 com margem de
   segurança); `manifest-treinador.json` com name e short_name
   "TL Manager"; `apple-mobile-web-app-title` e `application-name`
   "TL Manager" na v2. O `id` do manifest não muda: quem já instalou não
   ganha um segundo ícone.
2. **TL Player** (Primeiro Contrato, `/primeiro-contrato`): ícones trocados
   pela logo lima e manifest próprio novo (`/primeiro-contrato/manifest.json`,
   name e short_name "TL Player", escopo `/primeiro-contrato`), mais as
   mesmas tags do iPhone.
3. Símbolo do header dentro dos apps e títulos das abas não mudaram.
4. Teste `tests/e2e/test_pwa_manifest.js` atualizado (nome TL Manager,
   título do iPhone e o app TL Player com ícones 200). Passam também
   `test_sw_offline_carreira.js` e `test_primeiro_contrato.js`.
   Prévia: `docs/marca/evidencia/tela_inicial_previa.png`.

Pontos para o PM decidir:
1. Nome no celular do Primeiro Contrato: assumi "TL Player" (o pedido
   nomeia a logo). Ok?
2. No iPhone, o ícone e o nome ficam gravados quando o atalho é criado:
   quem já adicionou à Tela de Início precisa remover e adicionar de novo
   para ver a mudança (Android atualiza sozinho com o tempo).

Validação pendente do Murilo: adicionar os dois à Tela de Início no iPhone.

⸻

PC-004 — Primeiro Contrato: perfil do atleta, competições e seleção

Status: APROVADO (Murilo, 29/11/2026, "Aprovado"). Código commitado na
branch `claude/new-session-ygru7q` (recriada a partir de `main` em a3ec9ac,
#178). Os pontos 1 a 5 de revisão foram aprovados junto com a entrega, como
estão descritos abaixo.

Origem: handoff do Murilo (26/11/2026), versionado em
`docs/primeiro-contrato/v4/LEIA_PRIMEIRO_CLAUDE.md`, e decisão do Murilo de
29/11/2026 para o Brasil: Séries A, B, C e D com 20 clubes, os 4 primeiros
sobem e os 4 últimos descem (referência: livro de regras CBF 2025-2026).

Especificação (chapéu PM) e o que foi entregue:

1. **Perfil** (`src/engine/perfil.ts`):
   - pé dominante (direito ou esquerdo) na criação, com seletor de toque
     entre nacionalidade e número;
   - save antigo: o pé é definido uma vez, na abertura da próxima janela
     (tela "Seu pé dominante"); até lá, encaixe neutro;
   - país de origem = nacionalidade do save (seleção elegível);
   - encaixe por clube (estilo estável por ID: ponta aberto ou invertido em
     cada lado, zagueiro e lateral canhotos pela esquerda) entra no papel
     previsto, na chance e na ordem das propostas, nas sugestões iniciais e
     na conversa de adaptação (frase do técnico na tela). Peso 1,5 ponto só
     na disputa daquela vaga; nenhum bônus geral de nível;
   - mercado: doméstico com peso 1,5 no início; o internacional cresce com
     reputação, minutos e passagem anterior por outro país; o catálogo
     inteiro continua disponível na escolha de clube. Sem regra de
     estrangeiro (não há dado verificado);
   - até dois motivos concretos por proposta, sem contar o mesmo sinal duas
     vezes.

2. **Competições** (`src/engine/competicoes.ts`, dados em
   `primeiro-contrato/public/competicoes/2026.11-1.json`, gerados por
   `scripts/importar-competicoes.mjs`):
   - 24 ligas com edição oficial, todas jogáveis com tabela e título:
     - 10 europeias em pontos corridos, com o desempate oficial de cada
       regulamento (`desempate.js` do Touchline);
     - 10 sul-americanas (Argentina, Chile, Colômbia, Equador e Uruguai, 1ª
       e 2ª divisões) com zonas, grupos, quadrangulares, mata-mata, finais,
       prorrogação e pênaltis pelo `formatos.js` do Touchline;
     - 4 séries brasileiras pela decisão de 29/11: 20 clubes, turno e
       returno, 4 sobem e 4 descem. Na Série D (40 clubes no catálogo),
       jogam os 20 mais fortes no primeiro ano; os 4 últimos saem e entram
       os 4 mais fortes de fora. A série do clube muda de ano para ano pela
       pirâmide, inclusive a do clube do atleta;
   - ficam simplificadas, sem título: as terceiras divisões fora do Brasil
     e o clube da Série D que não está entre os 20 do ano;
   - calendário: a agenda real do pacote (2026 e 2026-27) como modelo de
     semanas, com confrontos gerados para cada temporada da carreira
     (`relogio.js` do Touchline). Brasil: agenda gerada, uma rodada por
     domingo a partir de abril;
   - todos os jogos da edição são simulados de uma vez pela semente. A tela,
     a tabela, a chave, o card do jogo e os títulos leem o mesmo registro;
     assistir, acelerar ou pular dá o mesmo resultado (teste);
   - Tabela (posição, J, V, E, D, GP, GC, SG, Pts; uma por zona ou grupo) e
     Chave (confrontos por etapa, com pênaltis e prorrogação) em Sua
     temporada, parcial até o último jogo exibido, e no balanço, final; o
     clube do atleta destacado. O card mostra a fase ("Apertura · Oitavas
     de final");
   - título por ID da edição e torneio (Apertura, Clausura, Intermedio,
     Competencia, campeonato), gravado uma vez, para o atleta com minutos
     pelo clube campeão nas fases daquele torneio (inclusive emprestado),
     com jogos, minutos e fases. Aparece no balanço, na trajetória e no
     legado. Títulos antigos do save ficam como "registro de versão
     anterior", sem recálculo.

3. **Seleção** (`src/engine/selecao.ts`, configuração `ESTRELA`, versão
   `estrela-v1`):
   - classificação de estrela centralizada (janelas e fim de temporada):
     últimos 76 jogos do clube, atravessando temporadas; minutos e jogos
     mínimos; minutos recentes; nota ajustada à força da liga; produção da
     função contra a referência por posição; reputação (a nacional
     considera a tradição do país); a mundial exige liga de nível alto. Um
     título na janela vale pouco, sem substituir consistência;
   - convocação só numa janela da seleção (março, junho, setembro, outubro
     e novembro, pelas datas da edição), com o atleta sem lesão e com vaga
     na função (sorteio determinístico, mais fácil para estrela mundial e
     para quem já foi chamado);
   - primeira convocação: tela com a razão esportiva. As seguintes: registro
     e manchete. Marco só quando há convocação;
   - removidos os caminhos antigos (overall + reputação no checkpoint e no
     fim da temporada). Convocação legada ainda não exibida sai da fila na
     migração e só volta se passar pelo critério novo; convocações antigas
     ficam como histórico.

4. **Save v4**: pé (null em save antigo), títulos, estado da seleção e
   edição da temporada. A temporada em andamento numa versão anterior
   termina no calendário em que começou.

Resultado da entrega (29/11/2026):
- Testes do motor: 53/53 (`npm test` em `primeiro-contrato/`), com os novos
  `competicoes.test.ts` (liga, grupos, zonas e mata-mata, pontos e
  desempate recalculados pela lista de placares, pirâmide brasileira,
  título uma vez depois de recarregar, simplificada sem título, saves
  antigos) e `selecao.test.ts` (boa fase abaixo do patamar, estrela
  nacional e mundial, sem vaga, lesão, janela fechada, convocação legada,
  determinismo, perfil de pé e país).
- Tipos e build ok; smoke E2E `tests/e2e/test_primeiro_contrato.js` ok.
- Navegação pela interface em 390 e 360 px (Argentina e Flamengo, seis
  temporadas cada), sem erro de página. Capturas em
  `docs/primeiro-contrato/v4/evidencia/`.
- Calibração (150 carreiras automáticas): ~22% chegam a ser convocadas ao
  menos uma vez; estrela mundial é rara (exige as cinco grandes ligas).
- Bug achado e corrigido na validação: a folha (Tabela/Chave) aberta de
  dentro de Sua temporada ficava sob o header; agora abre por portal.

Fontes dos regulamentos por edição: no próprio arquivo de competições
(`fontes.regulamento` e `fontes.calendario` de cada liga), herdadas do
catálogo Touchline (Premier League, EFL, RFEF, Lega Serie A, Lega B, DFL,
LFP, AFA, ANFP, Dimayor, LigaPro e AUF). Brasil: livro de regras da CBF
2025-2026 (link do Murilo) e o critério de desempate do REC 2026 como
noticiado (Trivela, NetVasco): pontos, vitórias, saldo, gols pró, confronto
direto só entre dois clubes, cartões e sorteio. O site da CBF não abre
deste ambiente; o jogo não registra cartões, então depois do confronto
direto vale sorteio determinístico.

Pontos para o PM decidir:
1. Brasil: o formato de 29/11 é regra do jogo. Na vida real, as Séries C e
   D têm fases com grupos e mata-mata. Manter assim?
2. Série D: começar com os 20 mais fortes dos 40 do catálogo e repor os 4
   que caem com os 4 mais fortes de fora. Ok, ou prefere outro critério
   (sorteio, região)?
3. Playoffs e barragens de acesso na Europa (EFL, LaLiga Hypermotion,
   Serie B, 2. Bundesliga, Ligue 2) não entram nesta entrega: título e
   tabela da liga sim, acesso e queda fora do Brasil não mudam a liga do
   clube (o catálogo é fixo).
4. Tabela anual e líder anual (Argentina, Uruguai) não contam como título.
   Torneo Intermedio conta.
5. Faixas de estrela (`ESTRELA`): ~22% das carreiras convocadas. Subir ou
   baixar?

Validação pendente do Murilo (fora do bloqueio da aprovação): Safari do iPhone (seletor de pé, Tabela,
Chave e histórico de conquistas).

⸻

PC-003 — Primeiro Contrato: relações (diretoria, técnico, imprensa, torcida) e evolução de carreira

Status: APROVADO (Murilo, 26/11/2026, "Aprovado"). Código commitado na
branch `claude/new-session-ygru7q` (recriada a partir de `main` em 16663ea,
#177). Os pontos 1 a 5 de revisão foram aprovados junto com a entrega.

Origem: handoff do Murilo (26/11/2026), versionado em
`docs/primeiro-contrato/v3/LEIA_PRIMEIRO_CLAUDE.md`.

Especificação (chapéu PM). O handoff é a especificação; a ordem de entrega
é a dele:
- **A. Diretoria e técnico:**
  - negociação com um único pedido por proposta (mais espaço, contrato mais
    curto, melhores condições, buscar empréstimo);
  - resposta da diretoria: aceita, recusa, alternativa ou retirada;
  - termos com salário e bônus;
  - compromissos com rodada de revisão;
  - planos do técnico com janela de avaliação de 4 partidas elegíveis e
    critério por função;
  - devolutiva com os jogos da janela.
- **B. Imprensa e torcida:**
  - declarações com memória;
  - identificação da torcida por par carreira–clube;
  - primeiro gol em clássico (rivalidades cadastradas);
  - reação da arquibancada;
  - rumor que reaparece no desfecho;
  - recepção no antigo estádio, só como reação no jogo a jogo.
- **C. Evolução e mercado:**
  - as quatro dimensões (nível e familiaridade, forma e confiança,
    reputação, identificação);
  - sem ganho automático por prestígio da liga: sai o "ambiente de treino"
    da PC-002;
  - a oferta explica por que o clube procurou o atleta e qual vaga existe;
  - comparação das três rotas.
- **D. Jornada completa** como teste de ponta a ponta do motor.
- **E. Validação mobile:**
  - medição no Chromium em tamanhos de iPhone;
  - o Safari real fica com o Murilo.

Recortes desta entrega:
- **Salário:**
  - estimado por liga e papel, com moeda por país (R$, €, £, US$) e
    valores mensais;
  - fallback documentado no código, já que o primeiro-contrato não lê o
    modelo financeiro do Modo Técnico;
  - vínculos de saves antigos ficam sem salário ("não mapeado"), em vez de
    reconstruir dados.
- **Rivalidades:** cadastro editorial por ID do catálogo, só com clássicos
  conhecidos; sem cadastro, não há evento de clássico.
- **Save v3:** migração v2 → v3 com estados novos neutros.

Relatório de implementação (26/11/2026)

**A. Diretoria e técnico**
- **Negociação** (`src/engine/negociacao.ts`):
  - pedidos: mais espaço, contrato mais curto, melhores condições e buscar
    empréstimo (este só no clube atual);
  - um pedido por proposta, sem cadeia de negociação;
  - resposta determinística, gravada na pendência da janela: reabrir
    recupera a mesma resposta;
  - respostas possíveis:
    - aceita, com os termos atualizados;
    - alternativa: salário fixo menor, bônus único por jogos ou empréstimo
      autorizado;
    - recusa: a original continua válida;
    - retirada: a proposta expira e não pode mais ser assinada;
  - o vínculo só muda quando o jogador confirma;
  - na tela, Comparar ganhou a opção "Negociar com o {clube}", e a tela
    Negociar mostra os termos, o pedido e a resposta com a razão.
- **Termos** (`src/engine/financas.ts`):
  - salário mensal na moeda do país (R$, €, £, US$);
  - faixa por função calculada pelo nível da liga e pelo papel (fallback
    documentado no arquivo);
  - bônus único por jogos na temporada, pago uma vez se a condição for
    cumprida;
  - o primeiro contrato e a comparação mostram o salário;
  - vínculos de saves antigos aparecem como "não mapeado".
- **Compromissos** (diretoria):
  - guardam clube, origem (a decisão que os criou), termos, rodada de
    revisão, estado, evidência e motivo;
  - na rodada combinada, "A diretoria te chamou" mostra os jogos, os
    minutos e a nota média reais;
  - cumprido: o papel é revisto; a escalação continua com o técnico;
  - não cumprido: a decisão é explicada;
  - lesão ou mudança de clube encerram o compromisso com o motivo.
- **Técnico:** planos com janela de 4 partidas elegíveis e meta por função,
  normalizada por 90 minutos:
  - volantes e zagueiros: desarmes e interceptações;
  - meia: criação;
  - goleiro: defesas;
  - nunca exige gols de defensores;
  - devolutiva com os jogos da janela;
  - amostra insuficiente não penaliza e permite encerrar ou revisar o plano
    (um plano revisado por temporada);
  - gatilhos novos: vaga aberta (o concorrente principal fica fora por
    algumas rodadas), boas entradas (3 seguidas) e reforço na posição;
  - "Focar no treino" e a adaptação também passam a gerar plano.

**B. Imprensa e torcida**
- Declarações com memória.
- Manchetes que refletem o que foi dito.
- Identificação da torcida por par carreira–clube: regularidade, atuação,
  jogos marcantes e tempo de casa, além da forma como o atleta saiu.
- Rivalidades cadastradas por ID (`src/engine/rivalidades.ts`, 46
  clássicos): o primeiro gol em clássico gera a cena "Gol no clássico".
- Reação da arquibancada depois de 5 jogos ruins.
- Declaração de permanência que reaparece se o atleta se transfere na mesma
  janela, com manchete e saída "ruim".
- Reencontro no estádio do ex-clube confirmado pelo calendário: aplausos,
  vaias ou recepção dividida, só como reação no card do jogo a jogo.
- Prioridade: pendências contratuais e esportivas vêm antes da imprensa, que
  tem limite de 2 interrupções por temporada.

**C. Evolução e mercado**
- Sai o "ambiente de treino" da PC-002: a liga não dá ganho por prestígio.
- A reputação ganha exposição (nível da liga) e cobertura.
- A oferta explica a temporada e a vaga, com fatos do save. Exemplo: "Você
  ganhou a vaga na rodada 18 e disputou 64% dos minutos. O Ceará busca meia
  para a rotação."
- Três rotas, mesma semente, meia de potencial 80, 30 carreiras, 6
  temporadas (mediana):

| Rota | Minutos | Nível | Reputação | Salário do 1º contrato | Propostas |
|---|---|---|---|---|---|
| Titular em clube menor | 15.159 | 75 | 44,5 | € 2,4 mil | 6 |
| Com empréstimo | 9.526 | 72 | 26,2 | € 4,0 mil | 7 |
| Banco em clube maior | 1.561 | 66 | 9,2 | € 4,0 mil | 9 |

  - O titular evolui e ganha reputação.
  - O banco paga mais e atrai mais propostas, mas trava a evolução.
  - O empréstimo fica no meio.

**D. Jornada:** teste de ponta a ponta com reserva, empréstimo, ganho de
espaço, retorno com o histórico intacto e renegociação do papel. Os jogos do
balanço batem com o registro jogo a jogo.

**E. Mobile (Chromium)**
- Com a rolagem no topo, o botão principal fica 0 px fora da primeira dobra
  em todas as telas, inclusive negociação, resposta e revisões, em 430×932,
  390×844, 390×664, 375×667 e 360×740.
- Card do jogo sob os controles: 0 de 390×844 a 320×568.
- Safari no iPhone: com o Murilo.

**Save v3:**
- migração v2 → v3 com relações vazias e vínculo sem salário;
- pendência e histórico preservados.

**Tempos:**
- motor: 8,8 ms por temporada (mediana de 2 ms por avanço; máximo de 83
  ms);
- reprodução de 8 a 15 s por trecho, sem mudança;
- pausado, acelerado e pulado dão o mesmo resultado (teste da PC-002 segue
  verde).

**Testes:**
- `primeiro-contrato`: 36/36, dos quais 10 novos em `relacoes.test.ts`;
- E2E `test_primeiro_contrato.js`: atualizado para o salário no contrato;
  passou;
- rota rápida: 65/65;
- suíte completa: 206/206;
- `verificar-tela-antiga`: OK;
- typecheck limpo.

Evidência em `docs/primeiro-contrato/v3/evidencia/`: diretoria e
negociação, técnico e revisões, imprensa e torcida, balanço e cenas.

**Para a revisão do Murilo:**
1. **Telas novas sem prancha**, montadas com os mesmos componentes:
   - Negociar com a diretoria e a resposta da diretoria;
   - A diretoria te chamou e a revisão do plano;
   - A arquibancada reagiu;
   - Gol no clássico.
2. **Linhas novas:**
   - "Salário" no primeiro contrato;
   - "Salário", "Bônus" e "Compromisso" na comparação;
   - "Torcida", "Salário", "Bônus pago", compromissos e uma manchete no
     balanço.
3. **Salário estimado:** fallback por liga e papel, porque o
   primeiro-contrato não lê o modelo financeiro do Modo Técnico.
4. **Rivalidades:** cadastro editorial; só clássicos conhecidos geram a cena.
5. **Reencontro:** recepção só como reação no card; não interrompe a
   temporada.

**Riscos:**
- o reencontro com aplausos depende de passagens longas e de saída "boa":
  nas carreiras automáticas, que trocam de clube quase toda janela,
  predominam as vaias e a recepção dividida;
- a retirada de proposta é rara (cerca de 5% dos pedidos de melhores
  condições).

⸻

PC-002 — Primeiro Contrato: temporada visível, treinador e imprensa, evolução coerente

Status: APROVADO (Murilo, 26/11/2026, "Aprovado"). Código commitado na
branch `claude/new-session-ygru7q` (recriada a partir de `main` em cd175c2,
#175). Os pontos de homologação 1 a 6 do relatório foram aprovados junto com
a entrega; o ritmo dos trechos curtos pode ser ajustado depois de testado no
iPhone. Mesclado em `main` pelo #176 (ab0e0cc), na versão sem os ajustes
abaixo. Os dois ajustes pedidos pelo Murilo depois da aprovação foram
enviados à branch depois do merge e não entraram no #176 (o registro anterior
dizia o contrário, por engano). Eles entram no PR seguinte:
- rolagens desnecessárias: medido em 390×844 e 360×740, 13 estados de tela
  rolavam; agora só rolam a lista de clubes e as trajetórias longas;
- o card do jogo não fica mais sob Pausar/Acelerar: sobreposição 0 de
  390×844 a 320×568;
- no iPhone (captura do Murilo, 26/11/2026) o card ainda ficava sob os
  botões, porque o aparelho rodava a versão do #176. Mesmo assim, a
  reprodução passou a usar o fluxo normal da página:
  - foto como fundo, card e controles em sequência, sem posição fixa;
  - sobreposição 0 nos 6 tamanhos medidos;
- o escudo em branco no card (Araguaína) era o carregamento preguiçoso da
  imagem dentro de um contêiner com rolagem própria no Safari: o escudo
  passa a carregar na hora, exceto na lista de clubes.
- botão cortado na primeira dobra (captura do Murilo na entrevista, versão
  do #176):
  - nas decisões, as respostas ficam no conteúdo e o "Confirmar" numa barra
    fixa embaixo; nas telas com cena, o CTA também fica fixo;
  - a foto encolhe antes;
  - medido com a rolagem no topo: o botão principal fica 0 px fora da
    primeira dobra em todas as telas, em 430×932, 390×844, 390×664,
    375×667 e 360×740.
- logo do header achatada e sem respiro:
  - o `marca-t.webp` (198×160) era um recorte com o topo do T cortado;
  - o símbolo passa a ser extraído do ícone oficial do pacote
    (`Touchline_Icone_App.png`), em alta resolução (`simbolo-t.webp`), com a
    mesma proporção (1,24);
  - o header ganhou o respiro da prancha: 20 px acima, símbolo de 30 px e
    26 px até o título;
  - o botão principal continua 0 px fora da primeira dobra nos tamanhos
    medidos.

Aprovação final reconfirmada pelo Murilo em 26/11/2026 ("Aprovado").

Origem: pacote "Temporada" do Murilo (26/11/2026), versionado em
`docs/primeiro-contrato/v2/` (`LEIA_PRIMEIRO_CLAUDE.md` e `ASSETS.md`). Os 5
fundos novos (WebP) estão em `primeiro-contrato/public/fundos/`.

Especificação (chapéu PM; o pacote é a especificação, com estes recortes):
1. **Temporada visível:**
   - o motor gera o calendário da liga (rodízio entre os clubes da inscrição)
     e o placar de todos os jogos da rodada;
   - gols e assistências do atleta saem dos gols do próprio time;
   - a classificação é calculada da mesma fonte;
   - cada partida do atleta é gravada com chave estável `ano:rodada` (rodada,
     adversário, mando, placar, situação titular/entrou/banco/indisponível,
     minutos, nota e destaques da função);
   - a reprodução na tela é separada do avanço do domínio: o motor avança até
     a decisão e a tela reproduz os jogos novos em trechos de 8–15 s;
   - controles **Pausar**, **Acelerar** e **Ir à próxima decisão**;
   - o ponteiro da reprodução é persistido no save;
   - com movimento reduzido, não há animação.
2. **Treinador e imprensa**, como eventos tipados do sistema atual:
   - plano do treinador na pré-temporada;
   - disputa por vaga: é o evento de perda de espaço já existente, com a
     cena nova e os textos da prancha aprovada;
   - entrevista pós-jogo por atuação marcante ou gol decisivo do registro;
   - rumor de saída quando há interesse concreto, com reação conforme o
     desfecho real da janela;
   - volta ao treino, com a cena nova na decisão de retorno.

   Limite: uma conversa de pré-temporada e até duas interrupções novas
   (entrevista e rumor) por temporada.
3. **Evolução:**
   - nível (capacidade duradoura);
   - forma e confiança (no clube, mudam mais rápido após transferência,
     adaptação ou mudança de papel);
   - reputação (lenta; entra na observação e no mercado).
4. **Save:**
   - esquema v2 com migração v1 → v2;
   - temporadas antigas preservadas com a origem "resumo";
   - temporada em andamento migrada sem perder pendência nem jogos.

Fora deste recorte: validação no Safari de um iPhone real (fica com o
Murilo; entrego as capturas e os tempos de reprodução).

Relatório de implementação (26/11/2026)

**Temporada visível (motor):**
- módulo novo `src/engine/calendario.ts`:
  - participantes: com formato verificado, todos os inscritos da liga; na
    temporada simplificada, um grupo simulado do tamanho do calendário;
  - rodízio pelo método do círculo (turno e returno);
  - placar de cada jogo pelo perfil de ataque e defesa do catálogo e pela
    força relativa;
  - classificação calculada desses mesmos placares;
  - tudo regenerado da semente e nunca gravado inteiro.
- o simulador por jogo de `carreira.ts` foi reaproveitado:
  - situação: titular, entrou, banco ou indisponível;
  - gols e assistências do atleta saem de cada gol do próprio time com ele
    em campo, então nunca passam do placar;
  - goleiro: jogo sem sofrer gol só como titular por 90 minutos com 0 gol
    contra;
  - cada partida é gravada com chave `ano:rodada`, adversário, mando, placar,
    minutos, nota, destaques e marcos (estreia, volta da lesão, gol decisivo,
    atuação acima da média).
- **Balanço:**
  - minutos previstos × realizados, titularidades, nota média, métricas da
    posição e reputação;
  - motivo verificável, por exemplo "Você ganhou a vaga na rodada 18…",
    calculado pela sequência de titularidades;
  - campanha (V/E/D, pontos), com posição e título só com formato
    verificado;
  - jogos da temporada e classificação consultáveis.

**Reprodução (tela):**
- o motor avança até a decisão, e "Sua temporada" reproduz os jogos novos;
- CTA "Iniciar temporada" no primeiro trecho e "Continuar temporada" nos
  seguintes;
- trecho de 8 a 15 s (8 s + 0,25 s por jogo);
- Pausar, Acelerar (1×, 2×, 4×) e Ir à próxima decisão (só pula a
  exibição);
- o ponteiro `exibidos` é gravado no save a cada jogo; recarregar retoma do
  ponto (rodada 9 → 9 na captura);
- com movimento reduzido, a entrada do card não é animada;
- a cena muda com o marco: gol decisivo usa `gol-decisivo` e volta da lesão
  usa `volta-ao-treino`;
- se uma cena falhar, a tela usa o fundo original.

**Treinador e imprensa** (eventos tipados, com chave de repetição e a
referência ao fato no contexto):
- **plano do treinador:** na pré-temporada, quando há necessidade numa função
  compatível. Usa a cena `plano-treinador`, o título aprovado "O treinador te
  chamou" e as respostas da prancha. A adaptação do meio da temporada não se
  repete no mesmo ano;
- **disputa por vaga:** é o evento de perda de espaço, agora com o gatilho
  "participação recente abaixo do papel previsto", a cena `disputa-por-vaga`
  e a linha "Nos últimos 8 jogos você teve X% dos minutos; a previsão era
  Y%";
- **entrevista pós-jogo:** dispara por gol decisivo ou nota 8+ no registro.
  "Valorizar o time" dá confiança e +1 de reputação; "Assumir a ambição" dá
  +3 de reputação e expectativa, que pesa no balanço se a temporada ficar
  abaixo da previsão;
- **rumor de saída:** dispara por interesse concreto (clube com necessidade
  na posição, nível compatível e orçamento para a taxa). O rumor vira
  proposta na janela se ainda couber no orçamento, e a reação ao que o atleta
  disse é aplicada conforme o desfecho real;
- **volta ao treino:** a decisão "Voltar antes da hora?" usa a cena
  `volta-ao-treino`, com as mesmas regras de indisponibilidade e recaída;
- **limite:** uma conversa de pré-temporada e até 2 interrupções novas por
  temporada. Os eventos obrigatórios de antes continuam.

**Evolução:**
- confiança no clube (0–1):
  - entra no nível efetivo da escalação;
  - recomeça pelo papel em clube novo;
  - cai com a adaptação;
  - muda jogo a jogo;
- reputação (0–100, lenta):
  - vem de minutos, nível da liga, nota, gols, títulos, convocação e
    entrevistas;
  - amplia a observação e o teto das propostas;
  - entra no critério da convocação;
- a evolução usa os minutos ponderados pela nota e o ambiente de treino (um
  clube acima do nível do atleta acelera a evolução);
- o motivo das propostas cita a temporada ("Acompanhou seus 31 jogos, 9 gols
  e nota 7,1 em 2028").

**Calibração (60 sementes, meia de potencial 80, nível mediano):**

| Rota | Aos 20 anos | Aos 24 anos | Jogos em 8 temporadas |
|---|---|---|---|
| Titular em clube menor | 73 | 77 | 268 |
| Com empréstimo | 69 | 74 | 201 |
| Banco em clube maior | 66 | 71 | 126 |

As três rotas são viáveis. Sem o ajuste do ambiente de treino, a rota de
banco ficava em 68 aos 24 anos.

Em 200 carreiras automáticas: cerca de 470 jogos, pico mediano de 75,
cerca de uma entrevista a cada duas temporadas e 29% de convocados.

**Save v2:**
- migração v1 → v2: confiança 0,5, reputação estimada pelo histórico,
  temporadas antigas com origem "resumo";
- a temporada em andamento guarda `origemParcial` (jogos sem registro) e
  segue sem perder a pendência;
- trajetória e balanço indicam a origem.

**Testes:**
- `primeiro-contrato`: 26/26. São 8 novos, cobrindo:
  - rodízio;
  - totais = soma das partidas;
  - gols cabem no placar;
  - campanha e tabela;
  - título com formato verificado;
  - mesmos resultados com reprodução normal, acelerada ou pulada (com
    recargas);
  - sem duplicação após recarregar;
  - eventos e limite;
  - migração v1 → v2;
  - determinismo;
- E2E `test_primeiro_contrato.js`: atualizado para o CTA inicial, o card com
  placar e a reprodução; passou;
- rota rápida: 65/65;
- suíte completa: 205/206. O `test_v2_semana.js`, da carreira do treinador,
  estourou o tempo de espera; rodado de novo isolado, passou;
- `verificar-tela-antiga`: OK;
- typecheck limpo.

**Evidência** (`docs/primeiro-contrato/v2/evidencia/`):
- reprodução: início, jogando, pausado, marco e trecho seguinte;
- plano do treinador e disputa (opção selecionada e consequência);
- entrevista, rumor e volta ao treino;
- balanço com jogos e classificação;
- conjunto a 360 px;
- as 16 telas anteriores continuam alcançáveis pela interface (rodada de
  regressão sem erro).

Tempos medidos no app (log por rodada):

| Trecho | Velocidade | Tempo | Esperado pela fórmula |
|---|---|---|---|
| 9 jogos | normal | 10,1 s | 10,25 s |
| 16 jogos | normal | 11,9 s | 12 s |
| 25 jogos | normal | 14,3 s | — |
| 13 jogos | 2× | 5,7 s | — |
| temporada inteira (38 jogos) | normal | 15 s | teto de 15 s |

**Para homologação com o Murilo:**
1. O ritmo: um trecho de 1 jogo dura 8 s, o piso da faixa. Talvez valha um
   piso menor para trechos curtos.
2. As telas novas "Entrevista pós-jogo" e "Rumor de saída" não têm prancha;
   usam os mesmos componentes e tokens.
3. Na tela "O treinador te chamou" do plano, entrou o subtítulo "Plano para
   a temporada {ano}".
4. A linha de contexto da disputa por vaga (minutos recentes × previsão) é
   nova.
5. O card da partida aparece só durante a reprodução; parado, a tela mostra
   os totais.
6. Na temporada simplificada (14 ligas sem rodadas no catálogo, entre elas a
   Série B), o card mostra "simulada" e o balanço mostra a campanha sem
   classificação.

**Gaps e riscos:**
- o placar do clube não depende da atuação do atleta: é a mesma fonte para a
  tabela, ao custo de o atleta não mudar o resultado do time;
- o save cresce cerca de 8 KB por temporada com o registro jogo a jogo
  (IndexedDB, sem limite prático);
- falta validar no Safari de um iPhone real.

⸻

PC-001 — Touchline · Primeiro Contrato (carreira de atleta, app independente)

Status: APROVADO (Murilo, 26/11/2026, "Aprovado"). Código commitado na
branch `claude/new-session-ygru7q`. Base: `main` em 5060b61 (#172).
As divergências visuais 1 a 9 do relatório foram aprovadas junto com a
entrega. As fotos que faltam podem ser trocadas quando chegarem os ativos.

Origem: o Murilo enviou o pacote "Primeiro Contrato" (26/11/2026). O pacote
está versionado em `docs/primeiro-contrato/`:
- `LEIA_PRIMEIRO_CLAUDE.md` governa a parte visual;
- `PROJETO.md` traz o produto, as regras e a arquitetura;
- `CATALOGO.md` define o catálogo;
- `FUNDOS.md` define os fundos;
- `pranchas/` traz as 4 pranchas aprovadas.

Decisões do Murilo (26/11/2026, nesta sessão):
- **Prioridade:** o MERCADO-001 fica PAUSADO na etapa 2 (já mesclada); o
  PC-001 é a demanda vigente;
- **Local:** pasta nova `primeiro-contrato/` neste repositório, com Vite,
  React e TypeScript próprios (o mesmo stack da `carreira-v2`), build em
  `public/primeiro-contrato/` e rota `/primeiro-contrato`;
- **Escopo desta entrega:** as etapas 1 e 2 do `PROJETO.md` (fundação e
  carreira completa), com as 16 telas e o motor, da criação à aposentadoria.

Especificação (chapéu PM):

Objetivo: jogar uma carreira de atleta inteira no celular, numa sessão
curta. Nela o jogador:
- escolhe a posição e qualquer clube do snapshot;
- assina o contrato;
- simula as temporadas;
- decide nos momentos-chave (adaptação, lesão, perda de espaço, janela,
  convocação, aposentadoria);
- termina com o cartão de legado compartilhável.

Escopo:
1. **Fundação:**
   - app separado;
   - tokens e fontes originais (`touchline/`);
   - símbolo T original (`/img/touchline/marca-t.webp`, o mesmo da v2);
   - snapshot do catálogo versionado (795 clubes e 34 ligas);
   - escudos resolvidos por ID pelo índice `escudos-touchline.json`;
   - busca sem acentos por nome, sigla, país e liga, com filtros de país e
     liga;
   - qualquer clube pode ser escolhido.
2. **Motor puro** (`primeiro-contrato/src/engine/`, sem DOM e
   determinístico por semente):
   - atributos e potencial derivados da semente;
   - goleiro e linha com perfis próprios;
   - disputa por minutos contra concorrentes fictícios persistidos e
     marcados como simulados, calibrados pela força do clube;
   - previsão em intervalo;
   - temporada com jogos e minutos limitados ao calendário da liga e
     métricas por posição;
   - evolução por idade e minutos, com pico e declínio;
   - eventos tipados (id, condição, prioridade, chave de repetição, opções,
     efeitos, texto da consequência);
   - mercado (transferência, empréstimo, renovação ou ficar);
   - empréstimo com clube de origem e retorno;
   - primeira convocação, como marco único;
   - aposentadoria só depois de confirmada.
3. **As 16 telas do mapa do `LEIA_PRIMEIRO_CLAUDE.md`**, fiéis às pranchas.
4. **Save anônimo em IndexedDB:**
   - versão de esquema e versão de catálogo;
   - decisão pendente que volta igual depois de recarregar;
   - efeitos gravados uma vez só.
5. **Cartão de legado** em imagem exportável: compartilhamento nativo, com
   download como alternativa.

Fora de escopo nesta entrega:
- etapa 3 (cobertura mundial e API-Football);
- etapa 4 (competições continentais, desafios, sincronização);
- conta e login;
- métricas de produto (instrumentação).

Critérios de aceite:
- os do `LEIA_PRIMEIRO_CLAUDE.md` ("Evidência de aceite");
- os do `PROJETO.md` ("Aceite do MVP"), exceto os testes de usabilidade com
  pessoas, que ficam com o Murilo;
- mesma semente e mesmas decisões dão o mesmo resultado;
- decisões diferentes dão efeitos coerentes.

Riscos e lacunas conhecidos:
- as pranchas usam fotos que não vieram em `fundos/`:
  - lesão;
  - banco de reservas;
  - camisa 9 de costas;
  - convocação na escada;
  - retrato do cartão de legado.

  Nessas telas uso o fundo mais próximo do pacote ou um degradê, e registro
  como divergência visual para aprovação.
- 70 dos 795 clubes não têm escudo no índice e caem nas iniciais (fallback
  previsto). Outros 60 usam URL externa (sportmonks), que também cai nas
  iniciais se falhar.

Relatório de implementação (26/11/2026)

O que foi feito, etapas 1 e 2 completas, nas 16 telas do mapa:
- **App independente** `primeiro-contrato/`:
  - Vite, React e TypeScript nas mesmas versões da `carreira-v2`;
  - build versionado em `public/primeiro-contrato/`;
  - rota `/primeiro-contrato` no `server.js` (index da raiz do app; asset
    inexistente é 404, como na v2);
  - não importa nada do Modo Técnico: nem estado global, nem sessão, nem
    `public/js/motor`.
- **Fundação:**
  - tokens e fontes originais do pacote (WOFF2 locais, OFL);
  - símbolo T original (`marca-t.webp`, o mesmo da v2) como único elemento do
    header.
- **Catálogo:**
  - importador `scripts/importar-catalogo.mjs`, com validação de duplicata,
    país, liga e inscrição órfã;
  - snapshot imutável por versão (`public/primeiro-contrato/catalogo/2026.11-1.json`)
    e ponteiro `ativo.json`. Uma versão já publicada não é sobrescrita;
  - escudo por ID: a cópia local do BRDATA (`LOCAL_CREST_BY_ID`, ESCUDOS-001)
    tem precedência sobre a URL externa do índice. Com isso, 0 escudos externos
    e 725 locais;
  - os 70 clubes sem ativo caem nas iniciais;
  - busca sem acento por nome e sigla, também antes dos filtros;
  - filtros de país (agrupados por continente) e de liga;
  - três sugestões com papéis diferentes;
  - lista paginada de 40 em 40, com volta à posição anterior da lista.
- **Motor puro** (`src/engine/`, sem DOM, determinístico por semente):
  - atleta com perfis próprios de goleiro e de linha;
  - concorrentes fictícios persistidos, marcados como simulados e calibrados
    pela força do clube (nível da liga ± perfil de ataque e defesa do
    catálogo);
  - previsão de minutos em intervalo;
  - simulação jogo a jogo, limitada às rodadas da liga. Sem formato
    verificado (14 das 34 ligas), a temporada é "simplificada", identificada
    na tela, sem classificação nem título;
  - métricas por posição: gols, assistências, desarmes e jogos sem sofrer gol;
  - evolução por idade e minutos, com pico e declínio (goleiro mais tarde);
  - eventos tipados (id, prioridade, chave de repetição, condição, opções,
    efeitos, texto da consequência): adaptação, volta antes da hora, perda de
    espaço e primeira convocação;
  - janela com renovação, transferência (taxa dentro da capacidade do
    comprador), empréstimo (só com vaga e orçamento no destino), compra
    depois do empréstimo e agente livre;
  - empréstimo com origem e destino separados, retorno automático e passagem
    preservada;
  - aposentadoria só com confirmação: opcional a partir dos 33 anos,
    obrigatória aos 40.
- **Save** em IndexedDB (localStorage e memória como reserva):
  - versão de esquema, versão do catálogo e migração explícita v0 → v1;
  - uma única transação por avanço ou decisão;
  - a decisão pendente volta igual depois de recarregar;
  - repetir a resposta não aplica o efeito de novo.
- **Cartão de legado:** PNG de 1080×1350, com compartilhamento nativo quando o
  aparelho aceita arquivo e download como alternativa.

Testes:
- motor e importador: `npm test` em `primeiro-contrato/`, 18/18:
  - determinismo;
  - decisões divergentes;
  - pendência após recarregar;
  - efeito único;
  - empréstimo com retorno;
  - aposentadoria;
  - calendário;
  - métricas por posição;
  - convocação única;
  - migração;
  - catálogo e escudos;
- E2E novo `tests/e2e/test_primeiro_contrato.js`, PASS:
  - rota e catálogo;
  - 404 de asset;
  - header só com o T;
  - famílias e pesos computados;
  - 11 posições com seleção única;
  - busca sem acento;
  - contrato;
  - decisão;
  - retomada depois de recarregar;
- rota rápida 65/65;
- suíte completa: ver abaixo;
- `verificar-tela-antiga`: OK;
- typecheck limpo;
- balanceamento em 200 carreiras automáticas:
  - fim mediano aos 35 anos;
  - cerca de 500 jogos (p25 de 473, p75 de 521);
  - nível de pico mediano de 76;
  - 35% de convocados;
  - 83% com empréstimo, com uma política de decisões que força empréstimos.

Evidência (`docs/primeiro-contrato/evidencia/`):
- as 4 pranchas com as 4 telas reais a 390 px embaixo
  (`*_comparacao.jpg`);
- as 16 telas a 360 px com nome longo (`360/`);
- os estados selecionados (lima + Confirmar) e o detalhe da convocação
  (`estado_*.jpg`);
- o cartão exportado (`cartao_legado.jpg`).

As 16 telas foram alcançadas jogando pela interface (Playwright), sem erro de
console. Famílias computadas depois de `document.fonts.ready`:
- título: Barlow Condensed 700;
- CTA: Barlow Condensed 600;
- apoio e campos: Barlow 400;
- rótulos: Barlow 500.

A navegação só por teclado foi exercitada: foco visível e setas no campo de
posições.

Divergências visuais para aprovação do Murilo:
1. **Fotos ausentes no pacote** (`fundos/` só tem 4):
   - lesão, banco, convocação na escada e camisa 9 de costas: usei o
     02_estadio e o 01_tunel;
   - retrato do cartão de legado: usei o 04_despedida.
2. **Camisa de "Seu jogador":** é vetorial, com número dinâmico, no lugar da
   foto.
3. **Confirmação:** nas telas de decisão, a resposta escolhida fica lima e
   surge o CTA "Confirmar", conforme a regra "Decisões" do briefing. As
   pranchas mostram a ênfase direto na opção.
4. **Textos dependentes do dado:**
   - "O clássico é domingo" virou "O próximo jogo é contra {adversário da
     liga}";
   - "Tentar jogar o clássico" virou "Tentar jogar o próximo jogo";
   - "Duas propostas chegaram" conta as propostas reais.
5. **Elementos de apoio a mais:**
   - em "Escolha seu clube": os grupos "Sugestões para você" e "Todos os
     clubes · temporada 2026", e a linha do catálogo (versão e fonte);
   - linha de jogo/temporada simplificada em "Sua temporada";
   - fato explicativo e aviso de simulação no balanço (PROJETO.md: "um fato
     que explique o resultado");
   - linha "Interesse" na comparação (PROJETO.md: "exibir motivos do
     interesse");
   - nota "estimativas" na janela;
   - consequência da decisão em "Sua temporada".
6. **Título do balanço** conforme o resultado:
   - "Você ganhou espaço";
   - "Temporada de afirmação";
   - "Temporada de pouco espaço";
   - "Temporada interrompida".
7. **Métrica principal** por posição: o meia mostra assistências, enquanto a
   prancha mostra gols com MEI selecionado. A regra 3 do PROJETO.md prevalece
   sobre o exemplo.
8. **Liga com o nome canônico do catálogo** ("Brasileirão Série B"), em vez do
   curto da prancha ("Série B").
9. **Trajetória e comparação:** escudos por ID no lugar das letras.

Gaps e riscos:
- capturas no Chromium (emulação de 390 px), sem Safari iOS real: falta a
  validação em iPhone (safe areas via `env()`; zoom não bloqueado);
- "marcar interesse" em clubes durante a carreira está no motor
  (`clubesDeInteresse` aumenta a chance de proposta), mas ainda sem tela;
- métricas de produto (início, conclusão, compartilhamento) ficaram fora,
  conforme o escopo;
- a primeira convocação depende do nível (exigência de 70 a 79 pela tradição
  da seleção), e 65% das carreiras não chegam lá.

Commit: o commit do código foi barrado nesta sessão, de acordo com a regra de
governança "sem commit de código antes da aprovação". Nesta branch estão só o
handoff, o pacote e a evidência. O código está na área de trabalho do
container (efêmera) e precisa ser commitado assim que o Murilo autorizar.

Recomendação: aprovar a fundação e o motor, e decidir as divergências 1 a 9
(principalmente as fotos que faltam).

⸻

Histórico

Demanda	Data	Commit	Changelog
S4-B5-QA-001 — Batch 5: QA Visual/UX transversal (fecha a S4)	26/10/2026	branch `claude/s4-b5-qa-001` (`09a967b`)	docs/project/CHANGELOG.md (v11.0.0)

Encerramento em lote (07/12/2026): todas as demandas do TL Manager que
estavam em "Demandas vigentes" foram encerradas a pedido do Murilo ("Registre
o encerramento de todas as demandas com exceção das relacionadas ao TL
Player"). As que não estavam aprovadas ficaram com o status ENCERRADA e o
status anterior em "Antes:". Nenhum código mudou.

⸻

SAF-003 — SAF com aporte maior, estádio novo, CT novo e nome novo

Status: APROVADO (Murilo, 07/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Regras S1–S8 aprovadas
(Murilo, "Pode seguir", 06/12).

Entregue:
- Motor (`motor/saf.js`): S1 aporte na compra de 60% da receita (mínimo
  R$ 15 mi), além de quitar o negativo; S2 parcela de 30% da receita (as
  respostas da coletiva dobraram: 36% / 30% / 24%), teto de R$ 80 mi para
  todos os clubes. Na compra entra só o aporte; a 1ª parcela vem na virada
  seguinte sem exigência e, da 2ª em diante, só com temporada saudável.
  S3 estádio novo "Arena <sigla>" (+50% da capacidade, mín. 5.000; pronto
  na metade da temporada; no seu clube conclui as 3 melhorias, inclusive a
  obra em andamento; não sai do caixa; na CPU entra na bilheteria).
  S4 CT nível 2 na temporada seguinte à compra (treino +10% de evolução em
  média, `treino.js`; risco de lesão −15%, `fechamento.js`), seu clube e
  CPU. S5 nome novo pela sigla do dono ("HS Bragantino") ou "<nome> SA",
  metade cada pelo sorteio fixo; vale depois que a temporada que acabou foi
  registrada (títulos e histórico ficam com o nome antigo) e é reaplicado
  quando as divisões são remontadas na virada. Siglas fictícias, uma por
  dono, nenhuma "RB". Notícia e notificação dizem aporte, estádio, CT e
  nome. S8 campos opcionais (`aporte`, `nome`/`nomePendente`, `estadio`,
  `ct`); SAFs de antes seguem sem nome, estádio e CT.
- Ponte: `estadio()` traz o estádio novo (nome quando pronto); comando
  novo `ct()`.
- v2: Clube › Estrutura ganha "Centro de treinamento" (tela nova com nível
  e efeito); Estádio mostra a arena em obra (lugares, rodada) e, pronta,
  o nome novo; Finanças › SAF mostra o aporte da compra, o nome antigo e a
  regra da 1ª parcela.
- Testes: `test_motor_saf` atualizado (12, números novos);
  `test_motor_saf003` novo (9: aporte, nomes, nome depois do registro,
  estádio, CT no treino e na lesão, CPU, save antigo); `test_v2_saf`
  ampliado (7 verificações: aporte, nome novo, estádio, CT, 1ª parcela no
  negativo, 2ª retida).

Pontos para o PM:
1. S4 "risco de lesão no treino": o jogo não tem lesão no treino (só em
   jogo, com chance que sobe com o cansaço). O −15% vale na chance de lesão
   em jogo dos atletas do clube com CT novo (confirmado pelo Murilo, 06/12).
2. S1/S2 (confirmado pelo Murilo, 06/12): aporte na compra; a 1ª parcela
   na virada seguinte (sem exigência); antes a 1ª parcela entrava na compra.
3. Decidido (Murilo, 06/12): aporte da compra com teto de R$ 160 mi
   (`SAF_CFG.aporteMaximo`), já aplicado.
4. S7 na CPU: o estádio entra na bilheteria (quando a conta da receita usa
   a bilheteria) e o CT na evolução e nas lesões; o nome muda igual.

Origem: Murilo (06/12/2026): "O valor que a SAF aporta deve ser mais
substancial e deve vir junto de novo estádio, novo CT e até mesmo mudança
de nome para o clube. Mudança de nome deve ser algo como: de Bragantino
para RB Bragantino; de Maringá para Maringá SA."

Como é hoje (SAF-001/002): na virada, o dono quita o negativo e paga 10
parcelas anuais de 15% da receita anual da compra (teto de R$ 30 mi por
parcela no seu clube); da 2ª em diante só com temporada saudável. Receitas
no save: Série A de R$ 180 mi a R$ 2 bi; Série B de R$ 36 mi a R$ 218 mi;
Série C de R$ 10 mi a R$ 49 mi. Um clube de Série C com R$ 20 mi de
receita recebe hoje R$ 3 mi por ano. Estádio: só as 3 obras compráveis
(Setor Norte, LED, camarotes). CT: não existe.

Etapa do loop (CLAUDE.md §11): Board / Objectives (virada da temporada,
como hoje) + Training (efeito do CT) + Finances (bilheteria do estádio).

Regras propostas (* = proposta do Claude):
S1 Aporte na compra*: 60% da receita anual, no mínimo R$ 15 mi, além de
   quitar o negativo. Ex.: Série C de R$ 20 mi recebe R$ 15 mi na hora.
S2 Parcelas*: 30% da receita anual por temporada (hoje 15%), 10
   temporadas, teto de R$ 80 mi por parcela (hoje R$ 30 mi); continua
   exigindo temporada saudável da 2ª em diante. Ex.: clube de R$ 40 mi:
   R$ 24 mi na hora + R$ 12 mi/ano (hoje R$ 6 mi/ano).
S3 Estádio novo*: o dono paga a obra (não sai do caixa); fica pronto em
   meia temporada; +50% de capacidade (mín. +5.000 lugares) e as 3
   melhorias atuais concluídas. Nome do estádio: "Arena <sigla do dono>".
S4 CT novo* (sistema novo, nível 1 → 2): pronto na temporada seguinte à
   compra; treino rende +10% de evolução e o risco de lesão no treino cai
   15%. Aparece no Clube (Estrutura) com o nível e o efeito.
S5 Nome novo: o dono escolhe um dos dois formatos (sorteio fixo pela seed,
   metade cada)*: "<sigla do dono> <nome>" (ex.: "HS Bragantino", de
   Horizonte Sports Holding) ou "<nome> SA" (ex.: "Maringá SA"). Só siglas
   dos donos fictícios, sem marca real (não usar "RB"). O nome novo vale
   em todas as telas daqui para frente; títulos e histórico antigos ficam
   com o nome da época. Notícia e notificação.
S6 Seu clube: o técnico é avisado na coletiva/notícia do desfecho; não
   escolhe o nome nesta versão* (alternativa: o técnico escolhe entre os
   dois formatos).
S7 CPU: clubes da CPU que viram SAF também ganham aporte maior, estádio,
   CT (efeito na evolução dos elencos da CPU) e nome novo*.
S8 Save: campos opcionais (`saf[id].nome`, `estadio`, `ct`); saves antigos
   e SAFs já feitas seguem como estão (sem nome novo retroativo)*.

⸻

EMPRESTIMO-003 — Empréstimo sem pagar salário

Status: APROVADO (Murilo, 07/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Regras E1–E5 aprovadas
(Murilo, "Pode seguir", 06/12).

Entregue (junto com PARCEIROS-001, módulo novo `motor/parceiros.js`):
- E1 opção 0% no pedido de empréstimo (`economia.EMPRESTIMO_V6` e ponte);
  o jogador chega com salário zero (`loanWagePct: 0`).
- E2 parceiro aceita sempre; fora disso, só jovem de até 21 anos, reserva
  lá e que seria titular no seu time; o clube ainda pode recusar ou pedir
  20%–50% (contraproposta, com o botão "Aceitar N% do salário" de sempre).
- E3 sem taxa a 0%; cláusula de compra segue possível.
- E4 na CPU, clubes do mesmo grupo SAF emprestam jovem reserva (até 21
  anos, titular no parceiro) a 0% na janela, um por par por temporada;
  volta na virada. Fica fora do mercado enquanto emprestado.
- E5 no máximo 3 emprestados a 0% (elenco + acordos fora da janela).
- v2: botão "0%" no percentual; texto explicando quem paga, a regra (ou
  "Clube parceiro: aceito") e "n de 3"; tela final "sem salário".

Pontos para o PM:
1. A tela de empréstimo da v2 só oferecia 50/75/100% (o motor aceita
   20–40% desde o MERCADO-001); mantive assim e acrescentei o 0%.
2. E4: na CPU o salário do emprestado continua na folha do clube onde ele
   joga (a folha da CPU é estimada pelo elenco).

Origem: Murilo (06/12/2026): "Empréstimo sem pagar nenhum salário".

Como é hoje: ao pegar emprestado, você paga 20% a 100% do salário
(20%–50% só para jovem de até 23 anos que seria titular ou rotação).

Regras propostas (* = proposta do Claude):
E1 Nova opção "0%: o clube de origem paga tudo".
E2 Quando o clube aceita 0%*: (a) sempre, entre clubes parceiros
   (PARCEIROS-001); (b) fora disso, só jovem de até 21 anos que o clube
   quer ver jogando (seria titular no seu time) e que é reserva lá; o
   clube pode recusar ou pedir uma porcentagem (contraproposta, como hoje).
E3 Sem taxa de empréstimo no 0%*; a cláusula de compra continua possível.
E4 Vale para a CPU também*: clubes da CPU emprestam jovens entre si a 0%
   (só entre parceiros nesta versão).
E5 Anti-exploit*: no máximo 3 emprestados a 0% ao mesmo tempo no seu
   elenco.

⸻

PARCEIROS-001 — Clubes parceiros

Status: APROVADO (Murilo, 07/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Regras P1–P6 aprovadas
(Murilo, "Pode seguir", 06/12).

Entregue:
- Motor (`motor/parceiros.js`): P1 grupo SAF (mesmo dono, sem nada no
  save) e parceria avulsa com clube de divisão abaixo: aceita com
  reputação 50+ (1 divisão abaixo) ou 30+ (2 ou mais); clube SAF de outro
  dono recusa; até 2. P2 empréstimo a 0% aceito e sem taxa de empréstimo
  (em qualquer percentual); sem proposta concorrente da CPU e sem venda à
  CPU do jogador com a sua proposta aberta; à vista pelo valor de mercado
  ou mais, o clube aceita. P3 2 temporadas; "Renovar" na última; "Encerrar"
  vale na virada (com "Manter" para desfazer). P5 só grupo SAF na CPU. P6
  `CAREER.parceiros.avulsas` (opcional).
- Ponte: `parceiros()`, `firmarParceria`, `encerrarParceria`,
  `renovarParceria` (desfazem se a gravação falhar).
- v2: Clube › "Clubes parceiros" (benefícios, emprestados a 0% n de 3,
  seus parceiros com Renovar/Encerrar, candidatos com "Propor" e motivo
  quando o clube não aceita, confirmação); marca "Parceiro" na linha do
  Mercado e explicação na ficha do alvo.
- Testes: `test_motor_parceiros` (9: firmar, grupo, 0% com parceiro, 0%
  fora de parceria, limite de 3, prioridade e preço, duração e virada, CPU,
  save antigo); `test_v2_parceiros` (4, pela tela, 360 px).
- Validação das três demandas: v2 tsc, 196 unitários e build; suíte
  completa 228/229 (a falha era o teste de equivalência com a carreira
  antiga, `test_motor_clube`, pelo campo novo `loanWagePct` em todo
  empréstimo; agora só vai no empréstimo a 0%). Depois do ajuste e do teto,
  de novo verdes: unitários do motor (saf, saf003, parceiros, clube, ponte,
  módulos) e, pela tela, test_v2_saf, parceiros, janela, mercado,
  emprestimo_disponivel e negociar.

Pontos para o PM:
1. Decidido (Murilo, 06/12): candidatos agrupados por divisão ("Série B ·
   n de m aceitam"), quem aceita primeiro; já aplicado.
2. A marca "Parceiro" aparece no clube da linha do jogador (Mercado) e na
   ficha do alvo; a lista de clubes do mercado mundial não tem a marca.

Origem: Murilo (06/12/2026): "Clubes parceiros".

Como é hoje: não existe parceria entre clubes.

Regras propostas (* = proposta do Claude):
P1 Origem das parcerias*: (a) clubes com o mesmo dono de SAF viram
   parceiros automaticamente (grupo multiclube); (b) o técnico pode firmar
   parceria com até 2 clubes de divisão abaixo da sua (proposta ao clube,
   que aceita conforme o prestígio e a divisão).
P2 Benefícios*: empréstimo a 0% (EMPRESTIMO-003), sem taxa de empréstimo;
   prioridade na compra (o parceiro não aceita proposta concorrente da CPU
   pelo jogador que você quer, enquanto a sua estiver aberta); o parceiro
   aceita à vista o valor de mercado sem contraproposta.
P3 Custo/limite*: parceria dura 2 temporadas e pode ser renovada; você
   pode encerrar na virada.
P4 Telas: "Clubes parceiros" no Clube (lista, benefícios, firmar/encerrar);
   no Mercado, marca "Parceiro" no clube e no jogador.
P5 CPU*: parcerias de grupo SAF valem entre clubes da CPU (empréstimos de
   jovens a 0%); a CPU não firma parcerias avulsas nesta versão.
P6 Save: `CAREER.parceiros` (opcional).

⸻

FAVORITOS-001 — Marcar jogadores como favoritos e filtrar por eles

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Regras F1–F7 aprovadas
(Murilo, "Aprovar tudo", 06/12).

Entregue:
- Motor: módulo novo `motor/favoritos.js` (lista, ehFavorito, alternar com
  limite de 50 e limpeza de quem saiu de todos os elencos). `ponte.js`:
  comando `favoritar(id, ligar)` (desfaz se a gravação falhar; mensagens
  para limite e jogador que não existe mais).
- v2: estrela (contorno; dourada quando marcada, botão de 44 px com
  aria-pressed e aviso curto para leitor de tela) em cada linha do Mercado
  (ao lado do link, não dentro), na ficha do alvo e no Perfil do seu
  jogador. Mercado: atalho "Favoritos (n)" acima da lista e "Favoritos:
  Todos / Só favoritos" nos filtros (conta como filtro ativo); com o filtro
  e nenhum favorito: "Nenhum favorito ainda. Toque na estrela de um jogador
  para marcá-lo." Elenco: estrela pequena ao lado do nome e "Favoritos" na
  Situação dos filtros.
- Testes: `test_motor_favoritos` (5: marcar/desmarcar, segue o jogador,
  limite, jogador inválido, save antigo); `test_v2_favoritos` (6, pela
  tela: estrela no Mercado, atalho filtrando, ficha do alvo e vazio
  explicado, Perfil + Elenco + filtro, limite de 50, 360 px). v2: tsc, 195
  unitários (filtro do Mercado e do Elenco), build. Suíte completa: 226/226 (com JANELA-001).

Pontos para o PM:
1. F4 "aposentado sai": a carreira não tem aposentadoria de jogador; quem
   some de todos os elencos (fim de contrato sem clube, por exemplo) sai da
   lista na próxima vez que o técnico marca alguém.
2. O atalho "Favoritos (n)" conta todos os favoritos, inclusive os do seu
   elenco (que não aparecem na lista do Mercado).

Origem: Murilo (06/12/2026): "Permitir colocar jogadores como Favoritos para
permitir filtro".

Como é hoje: não existe favorito, lista de observados nem shortlist. O
Mercado tem busca e filtros (posição, idade, overall, valor, divisão etc.);
o Elenco tem filtros por situação (titular, banco, lesionado, à venda...).

Etapa do loop (CLAUDE.md §11): Market / Management (só organização do
técnico; nenhuma regra do jogo muda).

Regras propostas (* = proposta do Claude):
F1 Onde marcar: estrela (☆/★) na ficha do jogador do Mercado (jogador de
   outro clube) e em cada linha da lista do Mercado*. Toque liga/desliga, na
   hora, com aviso curto ("Adicionado aos favoritos").
F2 Filtro: no Mercado, "Só favoritos" nos filtros e um atalho "Favoritos
   (n)" acima da lista*; com o filtro ligado e nenhum favorito, a tela
   explica como marcar.
F3 Seu elenco também*: estrela no Perfil do jogador e filtro "Favoritos" no
   Elenco. (Se preferir, fica só no Mercado.)
F4 O favorito segue o jogador: mudou de clube (inclusive para o seu),
   continua favorito; aposentado sai da lista*.
F5 Até 50 favoritos*; no limite, a estrela avisa.
F6 Fora desta versão*: avisos automáticos sobre favoritos (ex.: "seu
   favorito foi colocado à venda"). Dá para fazer numa demanda à parte.
F7 Save: CAREER.favoritos (lista de ids, opcional); saves antigos sem
   favoritos. CPU não usa.

⸻

JANELA-001 — Negociar contratações fora da janela (efetiva na abertura)

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Regras J1–J11 aprovadas
(Murilo, "Aprovar tudo", 06/12).

Entregue:
- Motor: módulo novo `motor/acordos.js` (acordos, vagas, folha dos acordos,
  quando chega, acordar, acordo de empréstimo, efetivar). `negociacao.js`:
  proposta enviada fora da janela que fecha com a janela fechada vira
  acordo (também ao aceitar contraproposta ou salário pedido).
  `ponte.js`: fazerProposta e pegarEmprestado liberados fora da janela
  (com limite de 3, folha e elenco contando os acordos); acordo não se
  retira nem se aumenta; o mercado informa quando chega e as vagas.
  `semana.js`/`fechamento.js`: a efetivação roda na semana com e sem jogo
  quando a janela está aberta, antes do mercado da CPU; o acordo entra
  mesmo com o caixa/folha piores (J6); o caixa/folha prometidos contam os
  acordos; fora da janela não nasce proposta rival (J9). `clube.js`: a
  chegada por empréstimo ganhou versão síncrona (`finalizeLoanInAgora`).
- v2: Mercado com "Janela fechada · … · negociações fechadas agora chegam
  em <mês>"; ficha do alvo, Fazer proposta e Pegar emprestado liberados
  com o aviso "Fora da janela: se fechar, o jogador chega em <mês>";
  limite de 3 explicado; Minhas propostas com "Acordo fechado · chega em
  <mês>"; negociação do acordo com o texto e sem Desistir; lista do
  Mercado com "acordo fechado". Olheiros: "Propor" liberado fora da janela.
- Testes: `test_motor_janela` (8: proposta marcada e leitura do mercado,
  acordo sem pagar e contando no prometido, J5, limite de 3 com compra e
  empréstimo, efetivação na semana, acordo que cai, empréstimo, save
  antigo); `test_v2_janela` (5, pela tela). v2: tsc, 196 unitários, build.
  Suíte completa: 226/226; CI do PR #202 verde.
- Correção junto: na ficha, "Colocar à venda" fechava a folha antes de a
  carreira recarregar; reabrir na hora mostrava o estado antigo
  (`test_v2_negociar` falhando). Agora fecha depois da recarga.

Pontos para o PM:
1. No calendário do save do mundo, a janela do meio do ano cai em semanas
   com jogo; a efetivação roda no fechamento da rodada (antes do mercado da
   CPU). O e2e dispara a efetivação direto (chegar à janela jogando seriam
   ~14 rodadas); o caminho da semana sem jogo está no teste do motor.
2. J8 "aposentar": não existe aposentadoria; vale "saiu do clube" ou
   "contrato vencido".
3. O empréstimo acordado de 6 meses conta os 6 meses a partir da chegada.
4. O limite de 3 soma acordos e propostas ainda abertas enviadas fora da
   janela (senão daria para ter mais de 3 acordos de uma vez).
5. J9 na proposta rival: só a proposta enviada fora da janela fica sem
   concorrente enquanto a janela está fechada; a enviada dentro da janela
   segue podendo ter concorrente depois do fechamento, como antes.

Origem: Murilo (06/12/2026): "Liberar contratações fora da janela mas elas
só se efetivam quando a janela abre. Isso permite maior prazo pra negociar".

Como é hoje (calendário: janelas em férias/pré-temporada — jan/fev — e
pausa de julho):
- Fora da janela, "Fazer proposta" (compra) e "Pegar emprestado" são
  recusados ("Janela de contratações encerrada").
- Proposta enviada dentro da janela continua sendo respondida depois do
  fechamento; se o clube e o atleta aceitam, o jogador chega na hora, mesmo
  com a janela fechada.
- Agentes livres e vendas já são liberados o ano todo.

Etapa do loop (CLAUDE.md §11): Market / Management (proposta e resposta
semanais, como hoje) + virada da janela (efetivação na primeira semana da
janela, antes do mercado da CPU).

Regras propostas (* = proposta do Claude):
J1 Vale para compra e empréstimo de entrada ("Pegar emprestado").
   Agentes livres e vendas seguem como hoje (já liberados).
J2 Fora da janela dá para fazer proposta; a negociação corre igual
   (clube responde, contraproposta, atleta aceita/pede salário/recusa).
J3 Acordo fechado fora da janela vira "Acordo fechado — chega em <mês da
   abertura>": nada é pago, ninguém muda de clube e o salário não começa.
   O jogador segue jogando pelo clube dele até lá.
J4 Na primeira semana da janela, o acordo se efetiva: pagamento (à vista
   ou entrada + parcelas, como foi fechado), o jogador entra no elenco e o
   salário começa. A efetivação acontece antes do mercado da CPU, então
   ninguém "rouba" o jogador acordado.
J5 Proposta fechada dentro da janela segue como hoje (chega na hora),
   inclusive a que for respondida depois do fechamento*. (Alternativa:
   respondida fora da janela também espera a próxima.)
J6 O acordo conta desde já para caixa, teto salarial e tamanho do elenco
   (a capacidade de compra já conta as propostas pendentes); na
   efetivação, ele entra mesmo que o caixa tenha piorado (é compromisso
   assinado)*.
J7 Até 3 acordos à espera ao mesmo tempo*. Acordo fechado não se cancela*
   (contrato assinado).
J8 Se o jogador se aposentar ou o acordo atravessar a virada de temporada
   com o contrato do jogador vencido, o acordo cai com aviso*. Lesão não
   cancela.
J9 CPU: os clubes da CPU continuam negociando só na janela nesta versão*.
J10 Telas: no Mercado, fora da janela, a proposta avisa "Fora da janela: se
   fechar, o jogador chega em <mês>". Em Minhas propostas, o acordo
   aparece como "Acordo fechado · chega em <mês>". Notificação e notícia na
   efetivação.
J11 Save: o acordo fica na própria proposta (status "acordada"), campo
   opcional; saves antigos seguem iguais.

⸻

BANCO-001 — Empréstimo bancário para clube sem dinheiro

Status: APROVADO (Murilo, 06/12/2026, "Aprovar tudo"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Regras B1–B10 aprovadas
(Murilo, "Aprovado", 06/12).

Entregue:
- Motor: módulo novo `motor/banco.js` (oferta, Price, contratar, parcela,
  saldo devedor, quitar, caixa para compras). `semana.js`: a parcela do
  banco sai no fechamento do mês (mesmo sem caixa), numerada "parcela x de
  N", e a última avisa a quitação (notificação + notícia); o caixa usado na
  capacidade de compra desconta o valor recebido do banco (B7). `ponte.js`:
  comandos `emprestimoBancario`, `contratarEmprestimoBancario(valor,
  meses)` e `quitarEmprestimoBancario()` (desfazem tudo se a gravação
  falhar). Ícone de notificação "banco".
- v2: tela nova `/financas/banco` (`Bank.tsx`): sem oferta (motivo), oferta
  (caixa, juros, faixa de valor, pedido em mil reais, prazo 12/24/36,
  prévia com parcela, juros, total e caixa depois, confirmação em folha) e
  empréstimo ativo (parcelas pagas, saldo para quitar, "Quitar agora" com
  confirmação). Finanças: linha "Empréstimo bancário" com o caixa abaixo de
  R$ 3 mi ou com empréstimo. Extrato: categoria "Banco".
- Exemplo (receita de R$ 100 mi): limite de R$ 20 mi; R$ 10 mi a 2% em 12
  meses = 12 × R$ 945,6 mil (R$ 1,35 mi de juros); em 36 meses = 36 ×
  R$ 392,3 mil (R$ 4,1 mi de juros).
- Testes: `test_motor_banco` (8: elegibilidade, limites, Price, contratar,
  um por vez, quitação, B7, save antigo); `test_v2_banco` (6, pela tela:
  sem oferta, oferta com 3% e mínimo do negativo, contratar grava tudo, B7,
  parcela do mês numerada, quitar). v2: tsc, 194 unitários, build. Suíte
  completa: 222/222.
- Correção de teste: `test_v2_resultado` falhava de vez em quando na CI
  (PRs #199 e #200) esperando o jogo rodar depois de uma parada automática;
  agora desliga as paradas, como os outros testes de partida (5/5 local).

Pontos para o PM:
1. B7 desconta o valor recebido inteiro até quitar (as parcelas também
   entram na projeção de caixa); é conservador: com empréstimo ativo, fica
   bem mais difícil contratar.
2. Sem a receita da economia no save (carreiras bem antigas), o limite usa
   12 meses de folha + 5% (a mesma aproximação da capacidade de compra).
3. Carreira sem calendário (antiga, até a próxima virada): o banco avisa
   que abre na próxima temporada (as parcelas são mensais).

Origem: Murilo (06/12/2026): "Se o clube estiver falido deve-se haver uma
oportunidade de empréstimo junto aos bancos com juros e pagamentos mensais."

Como é hoje: não existe empréstimo bancário nem dívida com banco. O caixa
pode ficar negativo; a saída prevista para clube sem dinheiro é a SAF
(caixa abaixo de R$ 3 mi na virada). Já existe a estrutura de parcelas
mensais (`CAREER.parcelasMensais`, paga no fechamento de cada mês, com linha
no extrato e nas Finanças), usada nas compras parceladas.

Etapa do loop (CLAUDE.md §11): Finances (contratação na tela Finanças;
parcela no fechamento do mês).

Regras propostas (* = proposta do Claude):
B1 Quem pode: o seu clube com caixa abaixo de R$ 3 mi (o mesmo limite da
   SAF)* ou negativo. Clubes da CPU ficam fora nesta versão* (o caixa deles
   já volta ao normal do porte na virada).
B2 Onde: em Finanças aparece "Empréstimo bancário" quando o clube pode
   pedir; o banco oferece valor e prazo, e uma folha mostra parcela, juros
   e total antes de confirmar.
B3 Valor: até 20% da receita anual do clube*; o mínimo é o que zera o
   negativo, se houver.
B4 Juros e prazo: parcelas fixas mensais (tabela Price), prazo de 12, 24 ou
   36 meses*. Taxa de 2% ao mês com caixa positivo e 3% ao mês com caixa
   negativo* (banco cobra mais de quem está no vermelho).
B5 Pagamento: uma parcela por mês no fechamento do mês (na lista de
   parcelas mensais que já existe), com linha "Empréstimo bancário (x de N)"
   no extrato. Se o caixa não cobrir, a parcela sai assim mesmo (o caixa
   fica mais negativo)*.
B6 Um empréstimo por vez*; outro só depois de quitar. Quitação antecipada:
   paga o saldo devedor sem os juros que faltam*.
B7 Anti-exploit: o dinheiro entra no caixa, mas não aumenta o orçamento de
   contratações da temporada* (senão vira farm de empréstimo para comprar
   craque).
B8 Narrativa: notícia e notificação ao contratar e ao quitar. A dívida não
   muda o conselho nesta versão* (fica para uma demanda à parte).
B9 A SAF segue como está: quem quitar o negativo com o empréstimo pode sair
   da faixa da SAF (é escolha do técnico).
B10 Save: `CAREER.emprestimoBancario` (opcional: valor, taxa, meses,
   parcela, pagas); sem ele, nenhum empréstimo. Saves antigos seguem iguais.

⸻

NEGOCIAR-001 — "Negociar com o jogador" no Perfil e marcações no Elenco

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026).

Origem: Murilo (06/12/2026): "Nessa tela ao invés do botão 'Ver escalação'
quero um botão 'Negociar com o jogador'. Ao clicar deve abrir uma modal com
03 opções - Renovar contrato - Quando elegível - Colocar a venda -
Disponível para empréstimo. Na tela elenco o jogador deve ter uma marcação
quando estiver a venda ou disponível para empréstimo".

Como era: o Perfil (/elenco/jogador) tinha "Ver escalação" como botão
principal; renovar ficava na Ficha completa e "Colocar à venda" / "Disponível
para empréstimo" em Ficha → "A temporada em números". O Elenco não marcava
quem está à venda ou para empréstimo.

Regras*:
N1 No Perfil, "Negociar com o jogador" substitui "Ver escalação" (a
   Escalação segue pela aba e pelo Pré-jogo).
N2 A folha tem três linhas, reaproveitando os fluxos da Ficha (nenhuma regra
   nova do motor):
   - Renovar contrato: ligado só no último ano de contrato (mesma regra de
     hoje); desligado mostra o motivo; abre a proposta de renovação;
   - Colocar à venda: abre o anúncio (valor pedido); se já está à venda, a
     linha vira "À venda" e leva a Mercado → Minhas vendas (ver/retirar);
   - Disponível para empréstimo: chave liga/desliga na hora; o motor pode
     recusar (jogador que quer brigar por espaço), e a folha mostra o motivo.
   Venda e empréstimo desligados para base e emprestados ao clube.
N3 Elenco: etiqueta "À venda" (dourada) e "Empréstimo" (cinza) ao lado do
   nome; também no leitor de tela. Nada novo no save.

Entregue:
- v2: `Profile.tsx` (`NegotiateSheet`), `App.tsx` (passa a Ficha ao Perfil),
  `SquadPlus.tsx` (`RenewSheets` volta ao Perfil após a coletiva),
  `domain/squad.ts` (`marketTags`, `tags` na linha), `domain/squadplus.ts`
  (filtros com tags), `Squad.tsx`, `squad.css`.
- Testes: novo `test_v2_negociar` (5 itens: botão, Renovar desligado com
  motivo, empréstimo grava + "Empréstimo" no Elenco, anúncio grava + "À
  venda", Renovar ligado no último ano, base desligada, 360 px);
  `test_v2_elenco` (4: folha com as três opções, sem gravar); unitário das
  marcações. v2: tsc, 190 unitários, build. Suíte completa: 220/220.

Pontos para o PM:
1. "Ver escalação" saiu do Perfil (pedido). Quem quiser a Escalação usa a
   aba ou o Pré-jogo.
2. "Emprestar" direto (escolher clube agora) continua só na Ficha → A
   temporada em números; a folha só põe o jogador na lista de disponíveis.
3. Na Ficha → A temporada em números, as linhas de venda e empréstimo
   continuam (duplicadas com a folha). Dá para tirar de lá se preferir.

⸻

ESCALACAO-AUTO — "Escalar automaticamente" sempre à mostra, só com os melhores

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026).

Origem: Murilo (06/12/2026): "Sempre mostrar o botão 'Escalar
Automaticamente' ao preparar o time para a partida e escolher sempre os
melhores de cada posição pelo overall. Não faz sentido ter uma opção de
apenas completar sem considerar os melhores por posição".

Como era (ESCALACAO-ORG): a Escalação tinha a folha "Escalação automática"
com "Completar o que falta" e "Montar com os melhores"; no Pré-jogo e na
partida bloqueada só aparecia "Completar escalação" (troca só o que falta),
e só quando havia pendência.

Regras*:
A1 Uma só função: "Escalar automaticamente" = os melhores de cada posição
   pelo overall na formação atual, titulares e banco (a `autoLineup` que já
   existe; elenco principal e emprestados primeiro). Sai "Completar o que
   falta".
A2 Sempre à mostra: Escalação (linha + folha com "Incluir jovens da base"),
   Pré-jogo (linha "Escalar automaticamente" nas ações; com pendência, vira
   o botão principal no lugar de "Iniciar partida") e partida bloqueada.
A3 Se sem a base a escalação não fica válida (ex.: só um goleiro
   disponível), a comissão sobe goleiro(s) da base (o socorro que já existe)
   e escala com a base; se ainda faltar gente, avisa "Faltam jogadores
   disponíveis no elenco para escalar tudo. Ajuste na Escalação.".

Entregue:
- Motor: comando novo `escalarComOsMelhores(incluirBase)` em `ponte.js`
  (comandosGestao): `autoLineup` + validação + socorro de goleiro da base;
  devolve `{valida, pendencias, goleirosDaBase}`. `escalarAutomaticamente` e
  `completarEscalacao` ficam como estão (testes de equivalência e testes de
  regra da ponte usam). Nada novo no save.
- v2: `adapters/prep.ts` (`bestLineup`; saíram `autoLineup` e
  `completeLineup`), `App.tsx`, `Lineup.tsx` (folha sem modos; botão
  "Escalar"), `PreMatch.tsx` (linha sempre à mostra; botão principal com
  pendência), `Match.tsx` (bloqueada: "Escalar automaticamente" e "Editar
  escalação"), CSS (saíram `.lu-auto-mode*`; `.pm-auto`).
- Testes: `test_v2_prejogo` (linha à mostra; 5b novo: escala, tira o
  lesionado, libera o início), `test_v2_esc` (7: resultado = melhores),
  `test_v2_tatica_treino` (6: sem modos, grava os melhores),
  `test_v2_modulo`, `_v2_carreira.js`, `test_goleiro_emergencia` (4b novo:
  um goleiro só → sobe da base, válida, titulares de linha são os
  melhores). v2: tsc, 189 unitários, build. Suíte completa: 219/219.

Pontos para o PM:
1. No Pré-jogo, a linha aplica direto, sem confirmação (o campinho mostra o
   resultado na hora). Na Escalação continua com a folha (por causa de
   "Incluir jovens da base").
2. A `autoLineup` prefere o elenco principal à base mesmo quando um jovem
   da base tem overall maior (só com "Incluir jovens da base" ele entra,
   e ainda depois do principal). Se "os melhores" deve valer também para a
   base, é uma demanda à parte.

⸻

EMPRESTIMO-002 — Quem está disponível para empréstimo não pode ser relevante ao clube

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Regras E1–E3 aprovadas
("Todas", 06/12); implementado, código não commitado (aguarda "Aprovado").

Entregue:
- Motor `mercado.js`: `relevanteNoElenco` (E1: 16 melhores overalls do
  elenco, OU overall acima da média do elenco, OU até 21 anos com potencial
  acima da média de overall do elenco; limites em `RELEVANCIA`).
  `precisaDeMinutos` passa a exigir "não relevante" (E2). As mesmas funções
  alimentam a lista, o selo e o desconto (E3). Nada novo no save.
- Medição (carreira nova, mesmos 60 clubes): disponíveis 137 → 43; acima
  da média do clube: 0; entre os 11 melhores: 0. Exemplos que ficaram:
  zagueiro 71 (média 80), atacante 78 de 33 anos (média 80), goleiros
  reservas 76 e 62.
- Testes: `test_motor_emprestimo_disponivel` 10/10 (3 casos novos: topo 16,
  acima da média, promessa até 21 × aos 22); e2e de empréstimo e mercado
  (`test_loans`, `test_loan_advanced`, `test_emprestimos_idade_confirmacao`,
  `test_v2_emprestimo_disponivel`, `test_v2_venda_disponivel`) e unitários de
  mercado: 10/10.

Ponto para o PM: com a regra, sobra ~1 disponível a cada 1,4 clube (eram
2,3). Se a lista ficar curta demais, dá para trocar o topo 16 por 14.

Origem: Murilo (06/12/2026): "Jogador disponível para empréstimo não pode
ser relevante ao clube. Fica incoerente."

Como é hoje (`mercado.precisaDeMinutos`, EMPRESTIMO-DISPONIVEL de 15/11):
o clube da CPU põe para empréstimo quem é "reserva" no grupo da posição
pela ordem de overall (fora de 1+1 goleiros, 4+3 defensores, 4+3 meias,
2+2 atacantes), com a posição coberta sem ele.

Medição (carreira nova, Série A, 60 clubes): 141 disponíveis. O problema
está nos atacantes: com só 4 vagas de titular/rotação, o 5º e o 6º
atacante viram "reserva" mesmo sendo dos melhores do elenco. Exemplos:
Caio Martins (Atlético-MG, 82, R$ 39,9 mi), Bruno Ribeiro (Fortaleza, 81,
21 anos), Felipe Souza (Fluminense, 80, 18 anos, potencial 87). 15 dos
141 estão acima da média de overall do próprio clube; 3 estão entre os 11
melhores do elenco.

Regra proposta (* = proposta do Claude):
E1 Relevante = está entre os 16 melhores overalls do elenco (os 11 + as 5
   trocas)*, OU tem overall acima da média do elenco*, OU é jovem promessa
   (até 21 anos com potencial acima da média do elenco)*.
E2 Só fica disponível para empréstimo quem precisa de minutos (regra de
   hoje) E não é relevante.
E3 Vale para a lista "Disponível para empréstimo", o selo na ficha e o
   desconto no salário (as mesmas funções do motor). Nada novo no save.

⸻

ESCALACAO-ORG — Uma função de escalação automática, sem repetição

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Proposta O1–O4 aprovada
("Todas", 06/12); implementado, código não commitado (aguarda "Aprovado").

Entregue (só tela; nenhuma regra do motor mudou):
- Escalação: a linha "Escalação automática" abre a folha com
  "Completar o que falta" (desligado quando não falta nada) e "Montar com
  os melhores" ("Incluir jovens da base" só nesta); botão "Completar
  escalação" / "Montar escalação".
- Pré-jogo: "Editar" no título "Sua escalação" e o campinho tocável abrem a
  Escalação; a linha "Revisar escalação" saiu; com pendência, o botão
  principal é "Completar escalação".
- Partida bloqueada: "Completar escalação" e "Editar escalação".
- Testes ajustados: `test_v2_prejogo`, `test_v2_esc`, `test_v2_modulo`,
  `test_v2_tatica_treino` (e comentários); com `test_v2_tabela_partida`,
  `test_v2_partida`, `test_v2_clube`, `test_comissao_tecnica`,
  `test_assistente_inicio`: 10/10. v2: tsc, 189 unitários, build.

Origem: Murilo (06/12/2026): "Completar automaticamente, Revisar Escalação,
Escalar automaticamente. Três funções que fazem a mesma coisa. Organize
melhor isso."

Como é hoje:
- Pré-jogo: linha "Revisar escalação" (só abre a Escalação) e, com
  pendência, o botão "Completar automaticamente" (troca só o que falta).
- Partida bloqueada por pendência: "Completar automaticamente" e "Revisar
  escalação".
- Escalação: "Escalar automaticamente" (refaz titulares e banco com os
  melhores; opção "Incluir jovens da base").
- E a aba flutuante da Comissão técnica (ver COMISSAO-ABA) também sugere
  escalação.

Proposta*:
O1 Uma só função automática, na Escalação: "Escalação automática", que
   abre uma folha com duas escolhas:
   - "Completar o que falta" — troca só lesionados, suspensos e vagas
     vazias; o resto fica como você deixou (a de hoje do Pré-jogo);
   - "Montar com os melhores" — refaz titulares e banco (a de hoje da
     Escalação), com "Incluir jovens da base".
O2 Pré-jogo: sai a linha "Revisar escalação"; o título "Sua escalação"
   ganha o link "Editar" (e tocar no campinho abre a Escalação). Com
   pendência, o botão principal vira "Completar escalação" (a mesma
   função de "Completar o que falta"), no lugar de "Iniciar partida".
O3 Partida bloqueada: os mesmos dois nomes — "Completar escalação" e
   "Editar escalação".
O4 Nenhuma regra muda: são as mesmas funções do motor, só com nomes e
   lugares únicos.

⸻

COMISSAO-ABA — Remover a aba flutuante da Comissão técnica

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Aprovado o escopo ("Todas",
06/12); implementado, código não commitado (aguarda "Aprovado").

Entregue: saíram a aba e o painel (`Commission.tsx`, `commission.css`,
`adapters/comissao.ts`) e o teste `test_v2_comissao` (também de
`suites.json`). Ficam a tela Comissão técnica em Clube e os conselhos do
intervalo. As funções de sugestão do motor ficaram sem uso na tela (não
apagadas).

Origem: Murilo (06/12/2026): "Remova a aba flutuante pois não tem função
alguma para o jogo. Aba flutuante da Comissão Técnica."

O que sai: a aba na borda direita do Início, da Escalação e do Pré-jogo e
o painel de sugestões dela (Escalação, Formação, Postura), com o teste
`test_v2_comissao`.
O que fica: a tela Comissão técnica (contratar/demitir, em Clube) e os
conselhos da comissão no intervalo da partida, que é onde ela tem efeito
no jogo. As funções de sugestão do motor ficam sem uso na tela (não
apago o motor sem necessidade; posso remover se preferir).

⸻

SUBST-001 — Substituição obrigatória na lesão e na expulsão do goleiro

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos para o PM ficam como estão).
Antes: REVISÃO DO PM NECESSÁRIA (06/12/2026). Regras R1–R8 aprovadas
("Todas", 06/12; pontos em aberto 1 e 2 como propostos); implementado,
código não commitado (aguarda "Aprovado").

Entregue:
- Motor, módulo novo `substituicao.js` (chave `partida.SUBST`, com
  `goleiroImprovisado: 1.25`):
  - pendências (R1, R3): lesionado em campo; ninguém no gol. Com o goleiro
    lesionado em campo, primeiro a lesão;
  - R2 `sairSemTroca` (só sem substituição ou sem reserva; o goleiro, também
    sem goleiro no banco): a vaga fica vazia e pesa como a expulsão;
  - R4 `irParaOGol` (só sem substituição ou sem goleiro no banco);
  - R5: com goleiro improvisado, a defesa do time × 1,25 (o adversário tem
    +25% de chance de gol), nos dois lados;
  - R6 `resolverPelaComissao`, chamado no início de cada bloco (pular para o
    fim, partida sem resposta): reserva da mesma posição; para o goleiro
    expulso, sai o de linha de menor overall e entra o goleiro reserva; sem
    troca, o de linha de maior defesa vai para o gol;
  - com as paradas por evento desligadas (`lm.pararEmEvento === false`, só
    testes), a comissão resolve na hora (ajuste após a CI do PR #198:
    `test_v2_pausa` pegou uma lesão sorteada pendente);
  - R7 `obrigatoriasDaCpu`: depois das trocas de sempre da CPU, o lesionado
    sem troca sai (vaga vazia) e o gol vazio é coberto pela mesma regra;
  - a ponte recusa "Retomar" e "Começar 2º tempo" com pendência
    (`substituicao-obrigatoria`); comandos novos `sairSemTroca` e
    `irParaOGol`; o único goleiro em campo só sai para outro goleiro
    (`sem-goleiro`).
- R8 save: só campos opcionais da partida em andamento (`foraSemTroca`,
  `goleiroImprovisado`, `cpuForaSemTroca`, `cpuGoleiroImprovisado`);
  checkpoint antigo segue igual. Testes de equivalência com a regra
  desligada (`test_motor_aovivo`, `_fechamento`, `_jogo`).
- v2, Pausa: seção "Substituição obrigatória" (lesão: "Escolher quem
  entra" ou "Sair sem substituição") e "Novo goleiro" ("Escolher quem sai",
  e aí só goleiros para entrar; ou a lista "Vai para o gol"). O botão
  principal fica bloqueado ("Resolva a substituição para seguir"); no
  placar, o botão leva à Pausa. O goleiro improvisado aparece na vaga GOL,
  com a camisa de goleiro (campo ao vivo e "Revisar time"); quem saiu sem
  troca deixa a vaga vazia.
- Testes: `test_motor_substituicao` 12/12; `test_v2_subst_obrigatoria`
  (lesão → troca; goleiro expulso → goleiro reserva; sem substituições →
  de linha no gol, camisa de goleiro; lesão sem substituições → sai sem
  troca; pular para o fim com pendência; 360 px); v2 189/189 (+1).

Suíte completa com as quatro demandas juntas (06/12): 218/219; a falha foi
`test_v2_offline` (intermitente conhecido), que passou nas reexecuções
sozinho.

Pontos para o PM:
1. Goleiro lesionado sem goleiro no banco mas com substituições: dá para
   trocar por um de linha (o time fica com 11 e depois alguém vai para o
   gol) ou sair sem troca (fica com 10). A comissão escolhe a 2ª (R4 ao pé
   da letra). Prefere que a comissão faça a 1ª?
2. O +25% segue como ponto de partida; não medi o efeito na temporada
   (lesão de goleiro + sem goleiro no banco é raro).

Origem: Murilo (06/12/2026): "Quando jogador lesiona precisa ser
substituído obrigatoriamente. O mesmo vale para quando o goleiro é expulso
que um jogador da linha deve sair pra entrar um novo goleiro. Se as
substituições já tiverem sido feitas um jogador da linha deve ir para o
gol."

Como é hoje (código):
- Lesão do seu jogador: o jogo pausa sozinho (PAUSA-EVENTO, `jogo.js`),
  mas trocar é opcional. Sem troca, o lesionado fica na vaga e não conta
  na força (`forcaDoLado` só usa status "ok"): o time joga com 10 sem que
  a tela mostre isso.
- Expulsão do seu goleiro: a vaga fica vazia (EXPULSAO); não entra outro
  goleiro e ninguém vai para o gol; só pesa o "jogar com menos".
- CPU: o lesionado sai no início do bloco seguinte (`substituicoesDaCpu`);
  goleiro expulso sai do XI e ninguém vai para o gol.
- Limite: 5 substituições (`MAX_SUBS_PER_MATCH`).

Regras propostas (* = proposta do Claude, a aprovar):
R1 Lesão (seu time): o jogo pausa como hoje, com "Substituição
   obrigatória": "Retomar" fica bloqueado até você trocar o lesionado
   (a lista de reservas já abre com ele selecionado). Conta como uma das
   5 substituições.
R2 Sem substituição ou sem reserva disponível: o lesionado sai e o time
   segue com 10 (vaga vazia, como na expulsão), com aviso.
R3 Goleiro expulso (seu time): o jogo pausa com "Novo goleiro": você
   escolhe o jogador de linha que sai, e entra o goleiro reserva (gasta
   uma substituição).
R4 Sem substituição ou sem goleiro no banco: você escolhe um jogador de
   linha para ir ao gol (sem troca). O time segue com 10.
   O mesmo vale para o goleiro lesionado sem substituição ou sem goleiro
   no banco*.
R5 Goleiro improvisado*: enquanto um jogador de linha estiver no gol, o
   adversário tem +25% de chance de gol (a defesa do time piora). O
   campinho mostra esse jogador com a camisa de goleiro.
R6 Pular para o fim / sem resposta: a comissão decide sozinha, pela regra
   da CPU (reserva da mesma posição; no gol, o jogador de linha de maior
   defesa).
R7 CPU, pela mesma regra: lesionado sai na hora; goleiro expulso → sai o
   jogador de linha de menor overall e entra o goleiro reserva; sem
   substituição ou sem goleiro reserva, o de linha de maior defesa vai
   para o gol (R5 vale para ela também).
R8 Save: só a partida em andamento (`lm`), com campos opcionais;
   checkpoint antigo segue funcionando. Testes de equivalência com a
   regra desligada (flag), como EXPULSAO e GOLS.

Pontos em aberto:
1. A pausa da lesão hoje só acontece no seu time; na CPU a troca é
   automática (R7). Ok?
2. O +25% do goleiro improvisado é um ponto de partida (meço depois).

Etapas (código só commitado após "Aprovado"):
1. Motor: R1–R8, testes unitários.
2. Tela v2: pausa obrigatória, escolha do goleiro, camisa no campinho,
   teste e2e e mobile.

⸻

SAF-002 — SAF vira opção: rumores, notícias e coletiva antes da venda

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; ponto 1 fica como está:
notícias de SAF só da sua divisão), branch `claude/new-session-ygru7q`.
Regras R10–R16 aprovadas com o teto de R$ 30 mi por parcela no seu clube.

Entregue:
- Motor `saf.js`: radar 8 rodadas antes do fim (`rodadaDaSaf`, chamado em
  `fechamento.finishRoundTail`), rumor (notícia "SAF" + notificação),
  coletiva (pergunta "22" na biblioteca de `aovivo.js`, com o nome do
  investidor; prioridade máxima; resposta aplicada em
  `posjogo.applyPressEffects`), andamento 2 rodadas antes do fim
  ("avança"/"esfria"), desistência se o caixa voltar a R$ 3 mi, desfecho
  na virada ("vira SAF" ou "sem acordo"); meta do dono de 1 ou 2 degraus;
  teto de R$ 30 mi na parcela do seu clube (`SAF_CFG.tetoParcelaMeu`).
  Sorteios determinísticos pela chave (clube + temporada).
- Save: `CAREER.safRadar` (opcional, zera na virada). Save antigo: sem
  radar, a virada não vende ninguém; SAFs já feitas seguem iguais.
- v2: marca "SAF" nas notícias; seção "Venda do clube (SAF)" em Finanças
  (investidor, andamento, sua posição na coletiva) enquanto a negociação
  existe; depois da venda, a seção SAF de antes.
- Testes: `test_motor_saf` (12/12, reescrito para o fluxo novo),
  `test_v2_saf` (rumor → coletiva com resposta A → venda com teto →
  parcela retida, 16 s), `finance.test` (+1), v2 188/188,
  `test_coletiva_imprensa` (biblioteca agora com 22 situações).
  Suíte completa: 215/218; as 3 falhas foram a contagem da biblioteca
  (corrigida) e duas intermitentes já conhecidas (`test_v2_lances`, clique
  em "Pular para o fim" sob carga; `test_v2_venda_disponivel`, rival
  Palmeiras), que passam sozinhas.

Medição (2 temporadas reais, carreira na Série A):
| Temporada | Abaixo de R$ 3 mi na reta final | Investidor | Avançou | Esfriou | Vendas |
| 1 | 11 | 7 | 5 | 2 | 5 |
| 2 | 8 | 6 | 5 | 1 | 5 |
Antes (SAF-001): 14 vendas só na 1ª virada. Nenhuma notícia de SAF chegou
à Série A nesse teste: os clubes vendidos eram das Séries C/D, e a regra
R11 só noticia a sua divisão.

Pontos para o PM:
1. Quer notícias de SAF das outras divisões também (ex.: só as vendas
   concluídas)? Hoje o técnico da Série A não fica sabendo.

Origem: Murilo (06/12/2026): "Sobre a SAF, não deve ser uma regra e sim
uma opção. Perto de acontecer devem surgir notícias e comentários.
Perguntas ao técnico também podem influenciar."

Decisões do Murilo (06/12/2026):
- D5 Quem decide: proposta + chance. Clube abaixo de R$ 3 mi fica
  disponível; um investidor pode aparecer ou não; se aparecer, a venda
  acontece ou não conforme a situação do clube e as respostas do técnico.
  Vale para o seu clube e para a CPU (D1 e D3 seguem).
- D6 As respostas do técnico influenciam: a chance da venda, as condições
  do dono (aporte e meta) e a confiança/torcida (reputação e moral, como
  as coletivas de hoje).

O que muda em relação à SAF-001: hoje todo clube abaixo de R$ 3 mi na
virada vira SAF, sem aviso. Passa a ser uma história em três atos —
rumor, negociação, desfecho — e pode não acontecer. O resto da SAF-001
(parcelas, retenção, meta, telas) fica como está.

Reaproveita: coletiva pós-jogo (biblioteca de perguntas em `aovivo.js`,
`firePressConference`/`applyPressEffects` em `posjogo.js`, `pressLog`),
notícias da rodada (`registro.js`), notificações e o próprio `saf.js`.

Regras propostas (* = proposta do Claude, a aprovar):
R10 Radar*: da rodada 30 em diante, o clube com caixa abaixo de R$ 3 mi
    entra no radar. Uma vez por clube por temporada, um investidor
    fictício pode mostrar interesse: chance de 70%*, sorteada pela seed.
    Sem interesse, não há venda naquela virada.
R11 Rumor: com interesse, sai a notícia "<Dono> avalia comprar o <Clube>"
    (e a notificação, se for o seu). CPU: só notícias de clubes da sua
    divisão.
R12 Coletiva (seu clube): na coletiva do jogo seguinte ao rumor, a
    pergunta "Há conversas para a venda do clube à <Dono>. Qual a sua
    posição?":
    A "Um investidor sério pode recolocar o clube no caminho." — chance
      +20 pontos, aporte 18% da receita, meta +2 degraus; reputação 0,
      moral +1.
    B "Isso é assunto da diretoria; meu foco é o campo." — sem mudança
      (60%, 15%, +1 degrau); reputação +1, moral 0.
    C "O clube tem dono: a torcida. Não vejo com bons olhos." — chance
      −30 pontos, aporte 12% se sair, meta +1 degrau; reputação +1 com a
      torcida, moral −1 (o vestiário teme a instabilidade).
    Chance base da venda: 60%*, +10 pontos se o caixa estiver negativo.
R13 Andamento*: na rodada 36, nova notícia — "negociação avança" ou
    "negociação esfria" (pelo sorteio já feito, para o desfecho não ser
    surpresa). Se o caixa voltar a R$ 3 mi ou mais antes da virada, a
    negociação acaba ("<Dono> desiste da compra").
R14 Desfecho na virada: com o negócio avançado e o caixa ainda abaixo de
    R$ 3 mi, a venda sai (regras R3–R9 da SAF-001, com o aporte e a meta
    da R12). Senão, notícia "negociação encerrada sem acordo".
R15 CPU: mesmo fluxo, sem coletiva (chance base).
R16 Save: `CAREER.safRadar[id] = { dono, rodada, chance, fracao,
    degraus, avancou }` (opcional; zera na virada). Saves com SAF
    feita seguem iguais.

Pontos em aberto:
1. Brecha (já apontada na SAF-001): um técnico de clube grande pode
   gastar até ficar abaixo de R$ 3 mi e responder A para ganhar um
   aporte enorme. Proposta*: no seu clube, a parcela tem teto de R$ 30 mi
   por temporada.
2. Os números (70% de interesse, 60% base, ±20/30 pontos, 12–18%) são
   ponto de partida; meço depois de implementar.

Etapas (código só commitado após "Aprovado"):
1. Motor: radar, rumor, andamento, desfecho, coletiva e testes.
2. Tela v2: notícias/notificações, a pergunta na coletiva, teste e2e.

⸻

GOLS-001 — Menos gols por jogo e goleadas mais raras

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; ponto 1 fica como está),
branch `claude/new-session-ygru7q`.

Origem: Murilo (05/12/2026): "Revisa a regra para diminuir a quantidade de
gols por jogo. As goleadas devem ser menos comuns."

Entregue (motor, `public/js/motor/partida.js` e `fechamento.js`):
- `GOLS = { ativa, fator: 0,82, margem: 2, freio: 0,35, fatias: 6 }`.
- Fator: a força de ataque e de defesa dos times da carreira é multiplicada
  por √0,82 (`forcaDoLado`): ~18% menos gols esperados. A calibragem das
  ligas do mundo (`nivelDeGols`) não muda.
- Freio de goleada: o jogo é sorteado em 6 fatias (o ao vivo, a cada bloco
  de 15'); quem já vence por 2 ou mais tem a chance de gol multiplicada
  por 0,35 nas fatias seguintes ("tirar o pé"). O perdedor segue normal.
- Determinístico com a mesma seed. Testes de equivalência com a regra
  desligada (`GOLS.ativa = false`), como EXPULSAO/CAMPO.

Medição (1 temporada real por divisão, pela ponte):
| Divisão | Gols/jogo | Vitória por 3+ | Por 4+ |
| Série A | 3,08 → 2,41 | 15,8% → 7,4% | 7,1% → 1,1% |
| Série B | 2,96 → 2,29 | 17,6% → 5,8% | — |
| Série C | 2,77 → 2,12 | 15,0% → 5,5% (0x0 em 12,9%) | — |
Referência real: Brasileirão ~2,3–2,5 gols/jogo.

Testes: `test_motor_partida` (+2 verificações), equivalências (aovivo,
jogo, tabela, fechamento), `test_motor_gols_reais`, `test_motor_mundoleve`.

Pontos para o PM:
1. Série C ficou em 2,12 gols/jogo (0x0 em 12,9%). Fica assim ou alivio o
   fator só nas divisões de baixo?

⸻

AOVIVO-TABELA — Classificação e outros jogos durante a partida

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"), branch
`claude/new-session-ygru7q`.

Origem: Murilo (05/12/2026): "Durante o jogo deve ser possível ver a
classificação em tempo real e os resultados de outros jogos."

Entregue:
- Motor: `aovivo.rodadaAoVivo` manda à tela os jogos da rodada (resolvidos
  no apito inicial, como já era) com o minuto de cada gol (determinístico
  pela seed) e a tabela de antes da rodada (`carga.js`, `ponteEstado`).
- v2: botão "Rodada" na barra da partida e linha "Rodada ao vivo" no menu
  de pausa. Abre uma folha por cima do jogo (que continua correndo) com
  os placares do momento e a classificação ao vivo (setas ▲/▼ de quem
  sobe e desce, zonas da tabela). O minuto é o mesmo do relógio do
  placar. Só em jogo do campeonato (Copa e amistoso não mostram).
- Arquivos: `domain/liveround.ts` (+ teste), `ui/liveround.tsx`,
  `screens/Match.tsx`, `match.css`, `ui/livepitch.tsx`, `adapters/match.ts`.

Testes: `test_v2_rodada_aovivo` (novo, 6 verificações, inclui 360 px),
`test_v2_pausa` (nova linha), unitários da v2 (187). Captura:
`docs/carreira-v2/evidencia/dez05/rodada_aovivo_360.png`.

⸻

CAMPO-009 — Pré-jogo sem o overall no campinho

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"), branch
`claude/new-session-ygru7q`.

Origem: Murilo (05/12/2026): "Remover o overall do campinho na tela de pré
jogo."

Entregue: `PitchPlayers` ganhou `ovr` (padrão: mostra); o Pré-jogo passa
`ovr={false}` (sem o número e sem o overall no texto de leitura de tela).
Escalação e demais telas seguem iguais. Testes: `test_v2_prejogo`,
`test_v2_campo`.

⸻

SAF-001 — Clube em crise financeira vira SAF (novo dono e aporte)

Status: APROVADO (Murilo, 06/12/2026, "Aprovado"; pontos 1 a 5 ficam
como estão), branch `claude/new-session-ygru7q`. Regras R1–R9 aprovadas em
05/12; gatilho trocado pelo Murilo (05/12): "Se o time tem menos de 3MM em
caixa ele deve estar disponível para aquisição" — vale fechar a temporada
com caixa abaixo de R$ 3 mi (era "caixa negativo", que na medição nunca
disparava).

Entregue:
- Motor `public/js/motor/saf.js` (R1–R7, `SAF_CFG.limiteCaixa = 3 mi`),
  gancho na virada (`virada.js`), meta um degrau acima, reversão do caixa
  da CPU mira o normal + a parcela (o aporte não some, `semana.js`).
- v2 (R8): notificação e aviso da compra; seção "SAF" em Finanças (dono,
  aporte por temporada, parcelas recebidas/retidas, recebido, regra da
  próxima); linha "SAF" com o dono no Outro clube; extrato "SAF".
- Testes: `test_motor_saf` (8/8), `test_v2_saf` (novo, 4 verificações:
  compra, Finanças a 360 px, CPU, parcela retida), finance.test (v2).
  Captura: `docs/carreira-v2/evidencia/dez05/saf_financas_360.png`.

Medição com o gatilho de R$ 3 mi (carreira na Série A):
- 1ª virada: 14 clubes da Série C viram SAF de uma vez (os pequenos da C
  têm caixa normal de R$ 1,5–2,8 mi). Depois, ~4 por temporada, quase
  todos recém-subidos da Série D.
- O seu clube não dispara na prática: o caixa cresce (R$ 135 → 270 mi).

Pontos para o PM:
1. 14 SAFs na 1ª virada (quase toda a Série C) está ok? Alternativa:
   limite proporcional à receita do clube (ex.: caixa < 10% da receita).
2. Exploit (CLAUDE.md §29): como o gatilho aceita caixa positivo, um
   técnico de clube grande pode gastar até ficar abaixo de R$ 3 mi na
   última rodada e ganhar 15% da receita por 10 anos (no teste com o
   Flamengo: R$ 313,5 mi por temporada). Sugestão: no seu clube, exigir
   caixa negativo OU limitar a parcela (ex.: teto em R$).
3. SAF rebaixada à Série D (sem elenco no save) não recebe parcela nem
   conta como retida enquanto estiver lá.
4. SAF fora da sua divisão não gera notificação (só na sua).
5. Carreiras de outros países: o limite de 3 mi é na moeda do save.

Origem: Murilo (04/12/2026): "Clubes sem dinheiro podem ser comprados e
virar SAF; com isso o clube passa a ter um novo dono e aporte financeiro
para crescer de maneira saudável."

Decisões do Murilo (04/12/2026):
- D1 Quem: o seu clube e os da CPU.
- D2 Gatilho: caixa negativo na virada da temporada.
- D3 Venda do seu clube: a diretoria decide sozinha (o técnico é avisado
  e passa a trabalhar para o novo dono).
- D4 Aporte: em parcelas durante 10 anos (10 temporadas).

Objetivo: dar uma saída narrativa e econômica para o clube quebrado. Hoje
o caixa pode ficar negativo sem consequência nem saída (só aparece em
vermelho nas finanças). Com a SAF, a crise vira um capítulo da história do
clube: muda o dono, entra dinheiro novo e o dono cobra gestão saudável.

O que já existe e será reaproveitado (nada novo em paralelo):
- Caixa do seu clube: `CAREER.finances.cash`, ledger (`pushLedger`), teto
  salarial e pedido à diretoria (`boardRequest`).
- Caixa dos clubes da CPU: `CAREER.caixaCpu` (PARIDADE-CPU E3,
  `caixaDaCpu` / `moverCaixaCpu` / `viradaDoCaixaCpu` em `semana.js`).
- Economia por clube (receita, folha, teto, orçamento em `economia.js`),
  metas da diretoria e demissão por sequência (`virada.js`,
  `temporada.js`), notícias e notificações.

Regras (propostas por Claude onde o Murilo não fixou — marcadas com *):
R1 Gatilho (D2): na virada, antes da reversão do caixa da CPU, todo clube
   com caixa < 0 vira SAF. Uma SAF por clube na carreira*. Determinístico
   pela seed.
R2 Dono*: investidor fictício (nome de um catálogo próprio, sem marcas
   reais) sorteado pela seed.
R3 Na compra*: o dono quita o caixa negativo (o caixa volta a 0) — sem
   isso o clube seguiria quebrado na primeira temporada.
R4 Aporte (D4): 10 parcelas, uma por virada, cada uma de 15%* da receita
   anual recorrente do clube na compra (total ~1,5× a receita, perto das
   SAFs reais brasileiras, que comprometem 1–2× a receita).
R5 Gestão saudável*: a parcela da temporada só entra se o clube fechou a
   temporada sem caixa negativo e com a folha dentro do teto. Se não, a
   parcela é retida (não volta). Evita o exploit "quebrar de propósito
   para ganhar dinheiro" e dá sentido ao "crescer de maneira saudável".
R6 Metas*: no seu clube, o novo dono sobe a meta da diretoria um degrau
   na temporada seguinte (falhar segue contando para a demissão como
   hoje). D3: você não decide a venda, só é avisado.
R7 CPU: o aporte entra no `caixaCpu` (o clube volta a contratar); notícia
   no mundo quando um clube da liga vira SAF.
R8 Tela (v2): aviso/notícia da compra; marca "SAF" e o nome do dono no
   clube; parcelas recebidas, retidas e a receber nas finanças.
R9 Save: campos novos opcionais (`CAREER.saf` por clube: dono, temporada,
   parcela, pagas, retidas). Save antigo = nenhum clube SAF.

Fora de escopo: o técnico comprar o clube, revenda da SAF, recuperação
judicial, falência ou punição nova por caixa negativo, SAF por outro
motivo que não a crise.

Etapas (cada uma com teste e relatório; código só commitado após
"Aprovado"):
1. Motor: `public/js/motor/saf.js` (R1–R7), virada, save, testes
   unitários. Medir quantos clubes da CPU fecham negativos por temporada
   (risco: o caixa da CPU volta ao "normal" em toda virada e quase nunca
   fica negativo — se for raro demais, trago números para decidir).
2. Tela v2: aviso, marca SAF/dono, finanças (R8), teste e2e, mobile.

⸻

CAMPO-008 — Partida de Copa: o campinho volta a caber na primeira dobra

Status: APROVADO (Murilo, 05/12/2026, "Aprovado"; ponto 1 fica como está),
branch `claude/new-session-ygru7q`.

Origem: Murilo (04/12/2026): "Quando aparece a informação 'Agregado' em
jogos de copas o campinho fica fora da primeira dobra."

Diagnóstico: a altura do campinho é calculada para caber na tela junto com
o placar e os controles, mas a linha "Agregado: …" (volta da Copa) entra
acima dele com ~34 px que a conta não previa. Medido em 390 × 844: o campo
terminava 25 px abaixo do topo dos controles (o goleiro de baixo ficava
atrás deles); o mesmo em 375 × 667 e 360 × 740.

Entregue (só a tela da partida com o campinho):
- A linha do agregado fica compacta no modo campinho (13 px, uma linha; se
  não couber, termina em "…").
- O campo desconta a altura dessa linha quando ela existe (`--mt-extra`).
  Depois: o campo termina no mesmo ponto de um jogo sem Copa, 9 px acima
  dos controles, em 390 × 844, 375 × 667 e 360 × 740.

Validação: `test_v2_campo` ganhou a verificação 10 (volta da Copa com o
agregado: campo inteiro acima dos controles, sem rolar, em 390 × 844);
`test_v2_partida`, `test_v2_lances`; tipos e build. Capturas antes/depois
em `docs/carreira-v2/campinho/evidencia/copa_agregado/`.

Pontos para o PM:
1. Em 320 × 568 (iPhone SE de 1ª geração) o campinho não cabe nem em jogo
   sem Copa: a altura mínima dele é 300 px. Encolher abaixo disso deixa as
   peças muito juntas. Fica assim?

Observação (CI): `test_v2_tabela_partida` 4 (perna da Copa depois do
pós-jogo) falhou 2 vezes no CI desde o CAMPO-003 (PR #192 e #194) e passou
ao repetir só o job. Não reproduz aqui (nem com Postgres, nem com a
máquina carregada). Fica registrado para investigar se voltar.

⸻

CAMPO-007 — "O-74" também nas linhas de texto

Status: APROVADO (Murilo, 04/12/2026, "Aprovado"), branch
`claude/new-session-ygru7q`.

Origem: Murilo (04/12/2026), sobre o ponto 1 do CAMPO-005: "Coloca O-74
também nas linhas de texto."

Escopo: onde o overall está numa linha de texto, "O-74" no lugar de
"Overall 74": Elenco ("Titular · O-74"), Trocar titular/Substituição e
Ajustes da partida ("Goleiro · O-74 · 100%"), banco do "Revisar time"
("· O-74") e a lista de escolha do Elenco avançado ("O-74 · 25 anos"). A
tabela de dados do Perfil continua com o rótulo "Overall" (é um rótulo,
não uma linha de texto).

Entregue: as 5 telas acima (`Squad`, `Substitute`, `MatchAdjust`, `Match`
e `SquadPlus`). O texto acessível segue dizendo "overall" por extenso.

Validação: `test_v2_elenco` 2 e `test_v2_escalacao` 3 atualizados;
`test_v2_elenco_avancado`, `test_v2_ajustes`, `test_v2_pausa`,
`test_v2_prejogo`, `test_v2_camisa`, `test_v2_partida`; 182 da v2, tipos
e build. Capturas em `docs/carreira-v2/campinho/evidencia/elenco_numero/`
(430 a 432).

⸻

CAMPO-006 — Partida: os times trocam de lado no 2º tempo

Status: APROVADO (Murilo, 04/12/2026, "Aprovado"), branch
`claude/new-session-ygru7q`.

Origem: Murilo (04/12/2026): "No segundo tempo os times devem trocar de
lado."

Entregue (só a tela do campinho; motor, placar e save não mudam):
- 1º tempo como antes: o seu time ataca para cima. Do 2º tempo em diante
  (a partir dos 45'), o campo gira: o seu time ataca para baixo e o
  adversário para cima. Vale para o jogo correndo e para os lances (gol,
  pênalti, escanteio…), com a rede certa acesa no gol e o destaque do lance
  do lado oposto à jogada.
- No intervalo a tela ainda mostra o fim do 1º tempo; o giro acontece ao
  começar o 2º tempo, com a saída de bola no meio.
- O texto acessível do campo diz quem ataca para cima e para baixo em cada
  tempo.

Validação: teste novo na v2 (`lances.test.ts`: 1º tempo para cima, intervalo
ainda 1º tempo, 2º tempo girado, lances do 2º tempo girados);
`test_v2_pausa` ganhou a 4b (na UI real: o seu goleiro a 94% da altura do
campo no 1º tempo e a 9% no 2º); `test_v2_campo`, `test_v2_lances`,
`test_v2_offline`, `test_v2_partida`, `test_v2_nomes_lances`; 182 da v2,
tipos e build. Capturas em `docs/carreira-v2/campinho/evidencia/lados/`.

⸻

CAMPO-005 — Sem "lance ilustrativo" e "O-70" embaixo do jogador

Status: APROVADO (Murilo, 04/12/2026, "Aprovado"; ponto 1 fica como está),
branch `claude/new-session-ygru7q`.

Origem: Murilo (04/12/2026): "Tem uma mensagem de lance ilustrativo que
aparece às vezes. Ao invés de imprimir Overall 70 abaixo do jogador coloca
apenas O-70."

Entregue:
- O aviso "lance ilustrativo" sai do destaque do campinho (aparecia no
  escanteio e na falta, que são projeções do motor). O lance e o texto
  continuam iguais; só a etiqueta sai. Isso revoga a regra do pacote
  CAMPO-001 de identificar a projeção na tela.
- Embaixo do jogador, "O-70" no lugar de "Overall 70": campinho da
  Escalação e banco, Pré-jogo e "Revisar time" da partida.
- Onde o overall está numa linha de texto ("Titular · Overall 74" no
  Elenco; "Goleiro · Overall 74" na Substituição e nos Ajustes; "· Overall
  74" no banco do Revisar time) ficou como estava.

Validação: `test_v2_escalacao` 1 atualizado; `test_v2_prejogo`,
`test_v2_pausa`, `test_v2_ajustes`, `test_v2_campo`, `test_v2_lances`,
`test_v2_elenco`, `test_v2_camisa`; 181 da v2, tipos e build. Captura em
`docs/carreira-v2/campinho/evidencia/elenco_numero/398_escalacao_o70.png`.

Pontos para o PM:
1. Levar o "O-74" também para as linhas de texto (Elenco, Substituição,
   Ajustes, banco do Revisar time)?

⸻

CAMPO-004 — Partida: as peças com as cores dos clubes

Status: APROVADO (Murilo, 04/12/2026, "Aprovado"; pontos 1 e 2 ficam
como estão), branch `claude/new-session-ygru7q`.

Origem: Murilo (04/12/2026): "Que tal se na simulação de jogo usarmos as
cores dos times que estão jogando?"

Entregue (só a tela do campinho, `domain/kits.ts` + `ui/livepitch.tsx`):
- As peças usam as cores que os clubes já têm no cadastro (c1/c2/c3, as do
  escudo de reserva; 140 clubes). Antes: verde-limão para o seu time e azul
  para o adversário.
- Mandante joga com a cor principal. Visitante também, se ela não se
  confunde com a do mandante; senão troca para a 2ª ou a 3ª cor, e em
  último caso branco ou grafite. Ex.: Flamengo × Internacional, o Inter de
  branco com aro vermelho; Corinthians × Botafogo, o Botafogo de branco;
  Palmeiras × Cuiabá, o Cuiabá de amarelo. Na Série A, o visitante troca
  em 74 dos 380 jogos.
- Cada peça tem um aro numa cor do próprio time, diferente do preenchimento
  e do gramado (time verde não some na grama). Número preto ou branco, o de
  maior contraste. Goleiro com um segundo aro, como antes.
- A legenda acima do campo usa as mesmas cores. O texto acessível deixa de
  citar "verde-limão/azul" e diz quem ataca para cima e para baixo.
- Sem cor cadastrada (ou inválida): as do DS de antes.
- Placar, motor e save não mudam.

Validação: 7 testes novos em `domain/kits.test.ts` (cores diferentes, troca
do visitante, todas parecidas, aro, contraste do número, sem cor,
determinismo); `test_v2_campo` ganhou a verificação 9 (as suas peças na cor
principal do seu clube, as do adversário em outra cor);
`test_v2_lances`, `test_v2_offline`, `test_v2_nomes_lances`,
`test_v2_partida`; 181 da v2, tipos e build. Capturas em
`docs/carreira-v2/campinho/evidencia/cores/` (partida real Flamengo ×
Cuiabá e prancha de confrontos).

Pontos para o PM:
1. O destaque de gol do SEU time continua verde-limão (cor do app), para
   você saber na hora que o gol é seu. Pintar com a cor do clube?
2. Goleiro com as cores do time (só o aro duplo o diferencia). Na vida real
   ele usa outra cor; dá para fazer, se quiser.

⸻

CAMPO-003 — Partida: nada aparece antes de acontecer no campinho

Status: APROVADO (Murilo, 04/12/2026, "Aprovado"; o minuto dentro do bloco
fica para outra demanda), branch `claude/new-session-ygru7q`.

Origem: Murilo (04/12/2026): "Na simulação de jogo, as mensagens estão
sendo exibidas antes de acontecer em campo. Isso tira a emoção."

Diagnóstico: o motor resolve o bloco de 15' inteiro e só depois os lances
passam no campo. A tela já segurava o gol até a bola entrar (EVT-03), mas:
1. os outros eventos do bloco (cartão, lesão, chance que não virou lance,
   troca da CPU) entravam no feed e no "Último evento" no início da fila,
   antes dos lances que vêm antes deles;
2. chance perdida, defesa, escanteio e falta entravam no feed no começo da
   cena, antes do chute/da falta;
3. o destaque do campo dizia o desfecho desde o início ("Defesa do
   goleiro", "Falta… Cartão amarelo para X").

Entregue (só a apresentação; placar, eventos, estatísticas e save do motor
não mudam):
- Cada lance tem o instante do desfecho no campo (`LANCE_CLIMAX`): gol
  quando a bola entra; pênalti marcado quando o juiz marca e cobrança
  quando a bola sai; chance perdida quando o chute sai pela linha; defesa
  quando o goleiro pega; escanteio quando a bola vai à bandeirinha; falta
  quando sai a falta. Feed, "Último evento", placar e destaque só mostram o
  lance a partir desse instante.
- Até o desfecho, o destaque diz só "Ataque perigoso · time" em todos os
  tipos (sem "lance ilustrativo", que entregaria a projeção).
- Os outros eventos do bloco (cartão, lesão, chance que não virou lance,
  troca da CPU) entram na ordem do motor: cada um espera os lances que vêm
  antes dele. O motor passa a dizer onde terminam os eventos do bloco
  (`apresentacao.fimEventos`); dados antigos sem esse campo seguem como
  antes.

Validação: 3 testes novos na v2 (`lances.test.ts`: desfecho por tipo,
pênalti em dois tempos, ordem dos eventos do bloco) e 1 ajustado (o
"Chance perdida" agora só depois do chute); `test_v2_lances` ganhou a
verificação 9 (na UI real: "Ataque perigoso" e feed sem o lance antes do
desfecho; os dois depois); `test_v2_offline`, `test_v2_pausa`,
`test_v2_pausa_evento`, `test_v2_ajustes`, `test_v2_nomes_lances`,
`test_v2_partida`; unitários do motor; 174 da v2, tipos e build. Capturas
(antes/depois de uma chance e de um gol) em
`docs/carreira-v2/campinho/evidencia/suspense/`.

Pontos para o PM:
1. O minuto do placar continua no fim do bloco (15', 30'…) durante os
   lances, porque o motor dá a todos os eventos do bloco o mesmo minuto.
   Espalhar os minutos dentro do bloco seria uma mudança no motor (outra
   demanda), se quiser.

⸻

CAMPO-002 — O número da camisa no lugar do overall, em todas as telas

Status: APROVADO (Murilo, 04/12/2026, "Aprovado"), branch
`claude/new-session-ygru7q`.

Origem: Murilo (04/12/2026), com captura do Elenco: "Ao invés de deixar o
overall em destaque coloque o número da camisa." Depois, sobre levar a
outras telas: "Inverte em todas as telas."

Regra única (`shirtValue` em `ui/components.tsx`): a camisa desenhada mostra
o número do atleta no clube; sem número confiável, um traço (nunca pela
posição, NUM-05). O overall vira texto, em cinza, perto do nome.

Telas da v2:
- Elenco: "Titular · Overall 74" na linha da situação; o selo "Nº 28" sai
  do nome (o número já está na camisa).
- Escalação (campinho e banco), Pré-jogo e "Revisar time" da partida (o
  campinho): número na camisa e "Overall 74" pequeno sob o nome.
- Trocar titular / Substituição (lista de quem entra e quem sai): número na
  camisa; "Meio-campo · Overall 72 · No banco"; o selo "Nº" sai.
- Ajustes da partida (substituição ao vivo: quem sai, os dois lados e o
  banco): número na camisa; "Atacante · Overall 74 · 88%".
- "Revisar time" (banco): número na camisa e "· Overall 74" ao lado do nome.
- Perfil do atleta: camisa grande com o número (o overall já está nos
  dados do topo; a linha "Camisa N · Trocar número" fica).
O texto acessível segue com camisa e overall; filtros, ordenação e o motor
não mudam. Para a partida ao vivo a escalação passa a levar a camisa
(`buildLiveLineup`, `buildSubs`).

Validação: testes de tela atualizados onde liam o overall na camisa
(`test_v2_elenco` 2, `test_v2_escalacao` 1 e 3, `test_v2_pausa` 2,
`test_v2_prejogo` 2); suíte completa de tela e unitários; 171 unitários da
v2, tipos e build. Capturas em
`docs/carreira-v2/campinho/evidencia/elenco_numero/`.

Pontos para o PM:
1. No Perfil, o overall não ganhou texto novo porque já aparece nos dados
   do topo. Confirmar.

⸻

CAMPO-001 — TL Manager: campinho ao vivo e numeração fixa

Status: APROVADO (04/12/2026; etapas 1 a 4 e o adendo da camisa aprovados), branch `claude/new-session-ygru7q`
(a partir de `main` em a43e754, #186).

Origem: pacote do Murilo (03/12/2026), versionado em
`docs/carreira-v2/campinho/` (`00_Leia_Primeiro_Claude.md`, produto e design,
regras e integração, aceite e QA, pranchas e cenários de validação).

Escopo: na partida ao vivo do TL Manager (Liga, Copa do Brasil, amistosos e
continentais), campo vertical estilo futebol de botão com os 22 atletas em
campo (formações vigentes dos dois times, camisa fixa de cada atleta),
movimentação por função e destaques de ataque perigoso, falta, escanteio,
pênalti e gol, sem mudar o motor (probabilidades, placar, desgaste). Camisa
fixa por vínculo atleta–clube, persistida no save, para o seu elenco e os
da CPU. Fora: motor físico, áudio, replay, TL Player e redesign da
navegação. A edição manual da camisa saiu do "fora" por pedido do Murilo
(03/12/2026, adendo abaixo).

Plano em 4 etapas, cada uma com revisão do PM:
1. Numeração persistida, migração e exibição no elenco (NUM-01..05).
2. As duas escalações e formações vigentes na ponte da partida, com
   substituições e expulsões (CAM-01..03).
3. Campo, movimentação por função e ciclo de reprodução (CAM-04, MOV).
4. Destaques de lances, fallback visual e QA mobile (EVT, UI, QA).

Etapa 1 — numeração fixa: APROVADA (Murilo, 03/12/2026, "Aprovado").
Código commitado na branch `claude/new-session-ygru7q`. Ponto 1 sem mudança:
a numeração segue a regra do pacote (ordem do ID, sem derivar da posição).

Entregue:
- `public/js/motor/camisas.js` (novo, puro, determinístico): camisa por
  vínculo atleta–clube, única no elenco ativo do clube (titulares, reservas
  e base; na CPU, junto com a base guardada em `basesCpu`), o mesmo número
  pode existir em clubes diferentes. Ordem de atribuição: camisa válida já
  persistida; volta a um clube onde jogou (a camisa de antes, se livre);
  número de origem ou o que o atleta trouxe, se livre; menor número livre
  (1–99, depois 100+), sempre na ordem estável do ID. Idempotente: nunca
  renumera incumbentes. Não deriva de posição, vaga, ordem ou overall.
- Save: migração 3 (`SCHEMA_VERSION` 3) numera os saves antigos; a
  numeração roda também na carga e em toda gravação (quem entrou no elenco
  desde a última gravação ganha número). Campos no jogador: `camisa` e, só
  em quem já trocou de clube, `camisasAnteriores` (para o retorno de
  empréstimo). A troca de clube é percebida em memória na sessão, sem
  gravar o clube em cada atleta: com o clube por atleta o save de 10
  temporadas passava de 768 KB (798 KB medidos); com só o número fica em
  766 KB (antes 753 KB). A margem do teste de tamanho, que já era pequena,
  ficou mínima.
- Telas (UI-06): "Nº 28" ao lado do nome no Elenco, no banco da Escalação e
  na lista de Substituição; "Goleiro · Camisa 28" na ficha; "camisa 28" no
  texto acessível. O overall continua dentro do desenho da camisa, como
  antes. Sem número confiável, nada aparece (nunca por posição).
- `camisas.js` entrou na lista do modo offline (`public/sw.js`) e na montagem
  do motor dos testes sem navegador (`tests/e2e/_motor_vm.js`).

Validação: `tests/unit/test_motor_camisas.js` (novo, 8 verificações: QA-08,
idempotência e reordenação, QA-09 contratação com camisa ocupada e volta de
empréstimo, elenco acima de 99, QA-10 com base da CPU, QA-14 migração e
gravações repetidas, rótulo neutro); 64/64 testes de motor, save,
equivalência e paridade; `npm test` da v2 152/152 e build; testes offline
ok; carreira real criada na v2 (Flamengo): save v3, 40/40 camisas únicas no
seu elenco e nas da CPU. Capturas em
`docs/carreira-v2/campinho/evidencia/etapa1/`.

Pontos para o PM decidir:
1. Os números saem pela ordem do ID do jogador (o dado real não traz a
   camisa), então um goleiro pode ser o 28 e um centroavante o 3. Ok, ou
   prefere uma convenção por posição só na primeira atribuição (1 para o
   goleiro titular, 9 para o centroavante etc.)? O pacote pede não derivar
   da posição; perguntando porque o resultado pode parecer estranho.
2. No desenho do campinho da Escalação o número aparece na etapa 3.

Correção depois da aprovação (03/12): o CI do PR #187 pegou três testes que
liam o nome ou a posição com o número junto (`test_v2_elenco`,
`test_v2_escalacao`) e um que esperava a versão 2 do save
(`test_gols_reais_catalogo`). O número passou para um elemento ao lado do
nome e a camisa da ficha para uma linha própria ("Camisa 28"); o teste usa
a versão 3.

Etapa 2 — os dois times na partida: APROVADA (Murilo, 03/12/2026,
"Aprovado"). Código commitado na branch `claude/new-session-ygru7q`.

Entregue (motor; nada visível ainda, o campo é a etapa 3):
- Ao abrir a partida ao vivo, a partida guarda a formação da CPU
  (`cpuFormacao`) e as vagas do XI dela (`cpuVagas`, na ordem das vagas da
  formação, como a escalação automática monta), à parte da lista que o motor
  usa para a força (`cpuXI`, sem mudança).
- Substituição da CPU: quem entra assume a vaga de quem sai. Expulsão da
  CPU: a vaga fica vazia (`null`), os vizinhos não andam, e o motor segue
  com o XI sem o expulso, como antes. A retomada de checkpoint guarda a
  partida inteira, então as vagas voltam iguais.
- Camisas antes de abrir o jogo: os dois elencos pela regra da etapa 1; a
  base que a CPU convoca só para o jogo recebe número livre no conjunto do
  clube dela (nunca calculado pelos 11 titulares).
- Ponte da partida: `adversario` (formação, titulares por vaga com `null`
  na vaga vazia, banco) e `camisa` em cada jogador dos dois lados.
  Partida aberta antes desta versão (sem as vagas) sai pela ordem do XI.
- Chave `CAMPO.ativo` (motor/estado.js), ligada no jogo e desligada só no
  teste que compara o motor com a cópia congelada de antes
  (`test_motor_aovivo`), como já é feito com a expulsão e a CPU.
- A CPU não troca de formação durante o jogo neste motor (no intervalo só
  muda os eixos); se um dia trocar, a ponte já publica a formação vigente.

Validação: `tests/unit/test_motor_campo.js` (novo, 5 verificações: QA-01,
QA-03 na CPU, QA-04 com retomada, QA-10, partida antiga); 57 testes de
motor, equivalência, paridade e partida da v2; partida real pela v2
(Flamengo 4-3-3 × adversário 5-4-1): 11 × 11 únicos, camisas dos dois
lados, banco do adversário com 11.

Observado: `test_sem_tela` (verificação 7, substituição pela ponte) falha
de vez em quando com "sem-partida" e passa ao repetir; é a falha sem
motivo vista antes no CI. Não depende desta entrega; fica para investigar.

Adendo — o treinador escolhe o número: APROVADO (Murilo, 03/12/2026,
"Aprovado"; pontos 1 e 2 como estão). Código commitado junto com a etapa 2.

Origem: Murilo (03/12/2026): "A numeração pode ser definida pelo treinador.
Todo jogador precisa de um número na camisa para o seu primeiro jogo."
Muda o escopo do pacote, que deixava a edição manual de fora.

Entregue:
- Número garantido: todo atleta do seu elenco (com a base) e dos elencos da
  CPU já tem número antes de qualquer jogo (regra da etapa 1: carga,
  gravação e abertura da partida); quem chega recebe o menor livre. A
  escolha do treinador só troca esse número.
- Ficha do jogador (v2): "Camisa 27 · Trocar número" abre uma folha com os
  números de 1 a 99; os que já têm dono no elenco têm um ponto. Número
  livre: "Usar este número". Número ocupado: a folha avisa "A 2 é de
  G. Silva. Os dois trocam: G. Silva fica com a 27." e o botão vira
  "Trocar os números". Depois, a ficha confirma o que mudou.
- Motor: `trocarCamisa` (camisas.js, pura) e o comando `definirCamisa` da
  ponte, que grava o save. A escolha vale como qualquer camisa persistida:
  a numeração automática nunca a desfaz. Só no seu elenco (a CPU continua
  automática), só de 1 a 99, e recusada com a partida em andamento (a
  camisa não muda com a bola rolando).
- Save: sem campo novo e sem migração (usa o `camisa` da etapa 1).

Validação: `test_motor_camisas` (2 verificações novas: livre, troca,
respeito à escolha, recusas), `tests/e2e/test_v2_camisa.js` (novo, 6
verificações pela UI em 360 px: elenco todo numerado antes do 1º jogo,
grade 1–99 com donos, número livre, troca, escolha no save após recarga,
recusa com partida em andamento), e de novo `test_v2_elenco`,
`test_v2_elenco_avancado`, `test_v2_escalacao`, `test_motor_ponte`,
`test_motor_carga`, `test_motor_aovivo`, `test_motor_campo` e os 152
unitários da v2. Capturas em
`docs/carreira-v2/campinho/evidencia/adendo_camisa/`.

Pontos para o PM:
1. Número ocupado troca os dois atletas (não bloqueia). Alternativa:
   mostrar só os livres.
2. Faixa de 1 a 99 para a escolha (a automática passa de 99 só em elenco
   excepcional).

Etapa 3 — o campo, a movimentação e o ciclo de reprodução: APROVADA
(Murilo, 03/12/2026, "Aprovado"; pontos 1 a 3 como estão). Código
commitado na branch `claude/new-session-ygru7q`.

Entregue:
- Campo na partida ao vivo (v2): vertical, visto de cima, linhas
  regulamentares simplificadas, faixas de gramado e traves; abaixo do
  placar, que fica compacto, e ocupa a maior parte da primeira dobra
  (514 px de altura em 390 × 844). Lances e o último evento seguem
  abaixo. Seu time em lima, atacando para cima; o adversário em
  azul-claro, para baixo, também quando você é visitante. As formações
  aparecem ao lado das cores (UI-01, UI-02).
- Peças: uma por atleta em campo, com a camisa no centro; o goleiro tem um
  aro na cor do time; a bola é menor, branca com contorno. Tocar numa peça
  mostra "9 · G. Silva · centroavante" por 2,5 s, sem modal. O leitor de
  tela ouve uma descrição do campo e a lista de quem está em campo, sem
  anunciar posição a cada movimento (UI-03, UI-05).
- Desenho por função (CAM-04): posições-base por vaga da formação vigente,
  com lateralidade espelhada no adversário. Volantes atrás dos meias no
  4-2-3-1; pontas abertos e centroavante central no 4-3-3; três zagueiros
  cobrindo o centro e alas com mais mobilidade no 3-5-2.
- Movimento (MOV-01..03, `domain/pitchscene.ts`, puro e determinístico):
  cada bloco de 15' é contado em 8 batidas de posse e bola; entre elas as
  peças deslizam. Com a bola, o bloco sobe e laterais e alas apoiam por
  fora; sem a bola, recua e fecha. Os dois times deslizam para o lado da
  bola; o goleiro acompanha pouco, sem sair da meta; há distância mínima
  entre as peças. A bola fica sempre com um atleta do time que tem a posse.
  Saída de bola no começo de cada tempo (mandante no 1º, visitante no 2º).
  O motor não muda: placar, eventos e escalações chegam prontos pela ponte.
- Ciclo de reprodução: com o campo, cada bloco de 15' fica 4 s na tela em
  1× e 2 s em 2× (antes, 0,9 s e 0,45 s), mais o tempo de destaque de gol
  que já existia. O minuto anda junto com a cena. A pausa congela cena e
  minuto e guarda o quanto do bloco já correu; a retomada segue dali, sem
  refazer o trecho. Trocar a velocidade no meio do bloco vale na hora.
  Substituição, expulsão e troca de formação redesenham na hora, com as
  camisas presas aos atletas. "Pular para o fim" vai direto ao resultado.
  O campo só pede quadros com o bloco correndo (nada em segundo plano).
  Com movimento reduzido, a cena muda a cada batida, sem deslizar.
- Motor: só o ritmo (`CAMPO.msPorBloco` em estado.js, `ajustarRitmoDoBloco`
  em jogo.js) e o estado do bloco na ponte (`bloco`). Com a chave
  desligada, o ritmo antigo; os testes que comparam com as cópias
  congeladas do motor rodam assim (`test_motor_jogo`, `test_motor_aovivo`).

Validação:
- `carreira-v2/src/domain/pitchscene.test.ts` (novo, 11 testes): QA-01 com
  4-2-3-1 × 4-3-3, espelhamento, QA-02 com 3-5-2 → 4-3-3, QA-04,
  determinismo, bola com o time da posse, QA-05 com a bola nos dois
  corredores, saídas de bola, distância mínima e o ciclo do bloco.
- `tests/unit/test_motor_campo.js` (+1): ritmo de 4 s / 2 s, pausa e
  retomada da fração, velocidade no meio do bloco, chave desligada.
- `tests/e2e/test_v2_campo.js` (novo, 8 verificações pela UI): 22 peças com
  as camisas dos dois times, peças andando, pausa congelada, substituição
  na vaga, troca de formação com as mesmas camisas, retomada sem
  recomeçar, sem rolagem lateral em 390 e 320 px, e pular para o fim.
- 163 unitários da v2, e de novo as suítes de partida da v2, de motor,
  de equivalência e de paridade.

Pontos para o PM:
1. Ritmo: a partida em 1× passa de uns 6 s para uns 25 s, mais os destaques
   de gol; em 2×, uns 12 s. Ajustável numa linha (`CAMPO.msPorBloco`).
2. O campo não troca de lado no intervalo: o seu time sempre ataca para
   cima, para a leitura ficar estável.
3. Os destaques (ataque perigoso, falta, escanteio, pênalti e gol, com o
   placar sincronizado à cena) e o fallback para dados antigos são a
   etapa 4. Por enquanto, o gol aparece no placar e nos lances, como antes.

Etapa 4 — os lances no campo, o placar junto com a cena e o fallback:
APROVADA (Murilo, 04/12/2026, "Aprovado"; pontos 1 e 2 como estão, ponto 3
com o Murilo). Código commitado na branch `claude/new-session-ygru7q`.

Entregue:
- Lances no campo (EVT-01): depois de cada bloco de 15', os lances que o
  motor já calculou passam no campinho, um depois do outro, no lugar do
  destaque de gol em tela cheia. Gol: a jogada sobe, o autor chuta, a bola
  entra e a rede acende; depois, saída de bola de quem sofreu. Pênalti: só
  o cobrador e o goleiro na área; convertido na rede, perdido com o goleiro
  (o placar não muda). Chance perdida: chute para fora e tiro de meta.
  Defesa: o goleiro fica com a bola.
- Escanteio e falta: o motor não tem esses lances um a um, então são
  projeções de eventos que já existem, marcadas "lance ilustrativo" no
  destaque e contadas uma vez só: parte das defesas do goleiro sai pela
  linha de fundo (escanteio, com a área cheia e o cruzamento); cada cartão
  vira a falta que o gerou (barreira de três a 9 m e cobrança por cima).
- O que entra (EVT-02): gols e pênaltis sempre, na ordem do motor (marcação
  e cobrança juntas); dos demais, no máximo um por bloco, e nenhum se o
  bloco já tem dois gols. O VAR vai junto do gol do mesmo lado. O resto
  continua só no feed, como antes. Gol aos 45' e aos 90' aparece antes do
  intervalo e do resultado.
- Placar e lances da tela (EVT-03): o gol só entra no placar e no feed
  quando a bola entra; ao fim de cada fila, o placar da tela é o oficial.
  Pausa congela o lance no ponto (sem temporizador pendente) e a retomada
  segue dali; 2× encurta o lance na hora. "Pular para o fim" encerra a
  apresentação e vai ao resultado oficial. Retomada de um checkpoint tirado
  no meio de um lance volta sem lance e com o placar oficial.
- Destaque (UI-04/05): texto curto ("GOL!", "9 · Pedro · Flamengo",
  "Pênalti para o Cuiabá", "Escanteio para o Flamengo"...), na metade do
  campo oposta à jogada, sem modal e sem bloquear toque; borda na cor do
  time no gol, texto além da cor. O leitor de tela ouve só o texto do
  destaque. Movimento reduzido: um estado parado por passo do lance.
- Dados antigos (fallback): partida aberta numa versão anterior (sem
  lances) mostra o oficial, como antes; lance sem ID de autor usa a peça
  mais plausível do time, sem inventar nome no texto.
- Ritmo (1×): gol 3 s, pênalti 3,2 s, escanteio 2,6 s, falta 2,4 s, chance
  e defesa 1,8 s; em 2×, metade, com gol e pênalti em 1,8 s e 2 s.
- Motor: `public/js/motor/destaques.js` (novo, puro: escolhe os lances dos
  eventos do bloco, sem consumir o sorteio do jogo), a fila em `jogo.js`
  (`lm.lances`, `lm.apresentacao`, no mesmo temporizador do destaque de
  gol), a ponte publica `lances` e `apresentacao`. Placar, eventos,
  estatísticas, desgaste e save não mudam (QA-13). Com a chave desligada,
  o comportamento antigo (testes de equivalência). Corrigido de passagem:
  checkpoint tirado logo depois do bloco dos 90' agora termina a partida ao
  retomar (antes tentaria um 7º bloco).
- v2: `domain/lances.ts` (novo: coreografias, encadeamento com os blocos,
  placar da tela e texto do destaque), bola parada em `pitchscene.ts`,
  destaque e rede no `LivePitch`, a Partida usa o placar da tela.

Validação:
- `tests/unit/test_motor_destaques.js` (novo, 7): pênalti convertido e
  perdido, dois gols no bloco, VAR, projeções de escanteio e falta presas a
  um evento, determinismo, ritmo.
- `tests/unit/test_motor_campo.js` (+2): a fila (retomar, 2×, um lance
  depois do outro, só então o bloco seguinte, pular) e QA-13 (montar os
  lances não toca no sorteio).
- `carreira-v2/src/domain/lances.test.ts` (novo, 8): placar da tela antes e
  depois da bola entrar, dois gols no bloco, pausa, cadeias de gol,
  pênalti, escanteio e falta, fallback e texto.
- `tests/e2e/test_v2_lances.js` (novo, 9 verificações pela UI, sorteio
  semeado): placar um gol atrás antes da bola entrar e oficial depois, com
  "GOL!" e a rede acesa; pausa no meio do lance; retomada do ponto; 2×;
  convergência ao fim da fila; destaque dentro do campo em 320 px;
  retomada de checkpoint; pular para o fim no meio de um lance.
- `test_v2_offline` (verificação 6) agora compara a volta com o placar
  oficial do momento da pausa: pausado no meio de um lance, a tela pode
  estar um gol atrás e a retomada volta com o oficial (EVT-03). Bloco
  resolvido com o jogo já parado (só por teste; a pausa da tela cancela o
  bloco) segue sem fila, como o destaque de antes (`test_v2_pausa_evento`).
- Suíte completa: 215/215 (e2e e unitários, servidor isolado), 171
  unitários da v2, tipos e build.

Capturas em `docs/carreira-v2/campinho/evidencia/etapa4/` (390 × 844): início
11 × 11, gol, pênalti convertido e perdido, escanteio, falta, chance,
defesa, troca para 3-5-2 com as mesmas camisas e substituição no campo e
em "Revisar time".

Pontos para o PM:
1. Ritmo: uma partida em 1× passa de uns 25 s mais os gols (etapa 3) para
   uns 40 a 45 s com os lances (medido: 45,6 s num 3 × 1); em 2×, uns 22 s.
   Ajustável: menos lances extras por bloco ou durações menores
   (`LANCE_MS` em destaques.js).
2. Escanteio e falta são ilustrativos (marcados assim no destaque), porque
   o motor não tem esses lances. Ok, ou prefere mostrar só o que o motor
   tem (gol, pênalti, chance e defesa)?
3. Fica com o Murilo: a passada no Safari do iPhone (aqui só o Chromium,
   em 320 e 390 px e com movimento reduzido).

⸻

MERCADO-001 — Implementação do mercado e da economia (Touchline)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: PAUSADO (Murilo, 26/11/2026) depois da etapa 2 mesclada (#172), para
priorizar o PC-001. Próximo ao retomar: etapa 3. Histórico abaixo.
Status anterior: EM IMPLEMENTAÇÃO — etapa 1 (valor de mercado inicial por atleta),
branch `claude/mercado-e1-valor`. Pedido do Murilo (25/11/2026): "Faça o
merge e a seguir execute o md" (handoff em `docs/economia/04_Handoff_Mercado.md`).
Base: `main` em ba1a580 (#170).

Relatório da etapa 1, valor de mercado (25/11/2026)

O que foi feito (economia versão 4, só carreiras novas; as versões 2 e 3
seguem lidas como eram):
- catálogo `REFERENCIA_OV75` (EUR, overall 75, 24–28 anos) para as 23
  ligas jogáveis:
  - os 11 valores da tabela do handoff como "estimado";
  - os demais "imputados" por mercado comparável;
  - perfis de fallback explícitos: Série D, clube fictício das copas,
    andinos e 5º pacote da UEFA;
- `valorDeMercado` = referência da liga × qualidade(overall, interpolada) ×
  idade e potencial (goleiro com as faixas 2 anos depois), em R$ pelo câmbio
  fixo e arredondado uma vez;
- o valor nasce no save com `valorInicial` e o fator individual, na criação
  da carreira e em todo atleta gerado depois (base, olheiro, reposição e
  promoção da CPU). Liga do clube detentor; o livre, pela liga do último
  clube; o fictício, pelo fallback;
- na abertura de cada janela, o valor corrente segue a evolução e a idade
  (valor anterior × fator atual ÷ anterior), uma vez por janela. Minutos e
  desempenho ficam neutros até a calibração em simulação;
- demanda entre países pela razão das referências.

Sem avaliação individual nos catálogos: os pacotes do mundo só têm o valor
do elenco inteiro (`squadMarketValueEur`), usado aqui como conferência.

Calibração: com a tabela do handoff, os elencos ficam entre 0,42× e 0,68×
do valor do Transfermarkt (Premier League 0,42; LaLiga 0,68). A fonte do
mundo comprime os overalls no topo (máximo 78 na Premier League), então os
craques ficam baratos (topo da Premier League: € 26,8 mi). Proposta de
ajuste para a próxima etapa: deslocamento do overall do mundo ou faixas.

Testes: `test_economia_mercado` 8/8 (caso 4 novo: os 4 valores da tabela,
interpolação, goleiro, livre, fictício e a janela uma vez).

Etapa 1 mesclada (#171).

Relatório da etapa 2, caixa, folha, parcelas, pedidas e avaliação (25/11/2026)

Branch `claude/mercado-e2-financas`, base 37dae8d (#171). Economia versão 5
(carreiras novas; as anteriores seguem lidas como eram).

O que foi feito:
- teto de folha pela faixa do handoff:
  - 60% do custo do elenco, convertido à folha-base pela razão do catálogo
    (folha-base ÷ custo salarial ≈ 0,62–0,65), cerca de 39% da receita;
  - folga de abertura de 10% sobre a folha de quem abre a temporada acima
    (14 de 24 clubes da Championship);
  - sem a conversão, o espaço não usado virava lucro (R$ 1,3 bi/ano no
    Arsenal);
- despesas operacionais calculadas com a folha no teto: o resultado da base
  vale quando o clube usa todo o orçamento de folha;
- `avaliarOperacao`, a mesma para o técnico e para a CPU:
  - espaço de entrada: caixa − 1 mês de despesas essenciais − entradas
    prometidas;
  - espaço para parcelas por mês: o resultado com a folha no teto, no
    mínimo 4% da receita, menos as parcelas assumidas;
  - espaço de folha: teto − folha − salários prometidos;
  - orçamento da temporada: o da base − o gasto + as vendas da temporada;
  - projeção do caixa mês a mês, com os recebíveis firmes no mês;
  - motivo e valor que falta;
- a CPU usa o próprio estado: caixa guardado, folha, teto pela faixa e a
  receita/resultado do clube gravados no save;
- compra parcelada por mês (entrada + saldo em até 24 meses):
  - proposta e prévia com `termos.entrada` e `termos.meses`;
  - uma parcela por mês no fechamento do mês, e o vendedor da CPU recebe
    cada uma;
  - extrato e orçamento registrados;
- pedidas do vendedor pelas faixas do handoff (`mercado.pedidaV5`):
  - jovem: 80% a 130%;
  - titular com contrato longo: 130% a 180%;
  - titular sem reposição e sem cobertura: não é negociado;
  - titular em fim de contrato: 100% a 130%;
  - rotação: 100% a 110%;
  - reserva: 80% a 90%;
  - fim de janela e caixa apertado do vendedor.

Testes:
- `tests/unit/test_mercado_etapa2.js` 5/5. Inclui o aceite "janela de um
  clube pequeno" com os valores exatos (R$ 1,2 mi / 70 mil / 130 mil ->
  R$ 300 mil / 7,5 mil / 25 mil);
- `test_economia_mercado` 8/8; `test_motor_mer_integracao` 10/10 (o
  orçamento da temporada junto com o caixa do teste);
- `test_motor_serie_d` 9/9;
- rota rápida 65/65.

Riscos e pendências:
- save da Série D em 10 temporadas: 753 KB (limite 768 KB). Os campos por
  atleta foram enxugados: o `fatorValor` marca o atleta escalado, sem o
  `escalaEco`;
- a oferta parcelada por mês ainda não está na tela (etapa 4). A tela de
  hoje continua com as parcelas por rodada (1 a 4), que contam como
  entrada;
- catálogo salarial por divisão e papel, agente livre, empréstimos e
  percentual de revenda: etapa 3.

Etapa 2 mesclada (#172).

Relatório da etapa 3, compra definitiva, agente livre e empréstimos (26/11/2026)

Branch `claude/mercado-e3-operacoes`, base 5060b61 (#172). Economia versão 6
(carreiras novas). Pedido do Murilo: "siga para as fases 3, 4 e 5 ao mesmo
tempo" (as etapas 4 e 5 seguem em frentes paralelas, em branches próprias).

O que foi feito:
- catálogo salarial por divisão e papel (jovem, reserva, titular,
  destaque): faixas p25–p75 dos contratos de cada divisão, montadas na
  criação (`CAREER.economia.salarios`). O salário vigente de quem já está
  contratado não muda;
- referência salarial do atleta numa oferta: a média geométrica entre o
  salário atual e o meio da faixa do destino para o papel que ele teria
  lá. A oferta sugerida na tela e o salário que a CPU oferece não ficam
  abaixo dela. A decisão do atleta segue contra o salário atual: na 1ª
  versão a referência entrava na decisão, e quem subia da Série B recusava
  o salário atual, travando compras comuns (7 testes de mercado no CI). O
  atleta ainda pode recusar condições com o clube vendedor de acordo
  (papel, divisão, força);
- agente livre:
  - taxa zero ao clube anterior;
  - salário pela faixa do seu clube (o veterano de 31+ aceita 20% menos);
  - luvas (2 salários) e comissão do agente (1 salário) pela mesma
    avaliação, lançadas no extrato (os testes de agente livre passaram a
    contar esses custos);
  - pré-contrato não é suportado hoje (fica como pendência);
- empréstimos:
  - desenvolvimento: 20% a 50% do salário, sem taxa; só para jovem de até
    23 anos que não seria reserva no seu time;
  - fora dos planos: 50% a 100%, com taxa ao clube de origem de 10% do
    valor com 50%, caindo a zero com 100%;
  - obrigação de compra: registrada como compromisso futuro na assinatura
    (o valor e o salário cheio entram na projeção) e baixada uma vez na
    conclusão;
  - opção de compra: revalidada na execução (caixa, folha, parcelas e
    orçamento);
- percentual de revenda (10% a 20%):
  - na proposta (`termos.revendaPct`), o vendedor aceita taxa fixa menor
    (abate metade do percentual);
  - o percentual fica com o atleta (`p.revenda`) e é pago uma vez, na
    próxima venda, sobre cada recebimento (à vista e parcelas);
- persistência e idempotência:
  - parcelas, compromissos e revenda vão no save;
  - a repetição da mesma operação (opId) não duplica empréstimo,
    compromisso nem lançamento.

Testes:
- `tests/unit/test_mercado_etapa3.js` 5/5;
- etapas 1 e 2 e integração do mercado seguem passando
  (`test_economia_mercado` 8/8, `test_mercado_etapa2` 5/5,
  `test_motor_mer_integracao` 10/10).

Pendências:
- pré-contrato (não suportado no jogo);
- revenda para o técnico quando ele vende com percentual (o lado
  CPU → CPU);
- a tela dos empréstimos de desenvolvimento e da revenda (a ponte já
  aceita os percentuais e `termos.revendaPct`).

Etapa 2 mesclada (#172). As etapas 3, 4 e 5 seguem em paralelo (pedido do
Murilo, 26/11/2026: "siga para as fases 3, 4 e 5 ao mesmo tempo").

Relatório da etapa 4, telas de Mercado e Finanças (26/11/2026)

Branch `claude/mercado-e4-telas`, base 5060b61 (#172). Só `carreira-v2/` e
o build versionado (`public/carreira/`). O motor não mudou.

O que foi feito (economia v5; nas carreiras de antes, as telas seguem como
eram):
- oferta (Fazer proposta):
  - os três números: "Paga agora", "Custo mensal total" (salário + parcela
    do mês) e "Compromisso total" (taxa + salário pelo contrato);
  - o detalhe do período ("R$ X/mês por N meses; depois R$ Y/mês") e da taxa;
  - os espaços antes → depois: caixa livre para entradas, parcelas e folha;
- "Editar condições" (folha de baixo):
  - à vista ou parcelado, com entrada de 20%, 30%, 40% ou 60% (30% sugerido)
    e saldo em 6, 12, 18 ou 24 meses;
  - a proposta vai com `termos.entrada` e `termos.meses`. As parcelas por
    rodada saem da tela na v5;
- bloqueio: o motivo concreto do motor, com o valor que falta, e o botão de
  enviar desativado. O adaptador trata os motivos novos (caixa, parcelas,
  fluxo, orçamento) como recusas esperadas, sem reiniciar o motor;
- Valor de mercado: já estava na lista do mercado, no perfil do alvo, na
  ficha do jogador e na proposta (pelo formatador comum);
- Finanças: seção Orçamento com o espaço na folha (teto − folha), o
  orçamento de transferências da temporada (base − gasto + vendas) e as
  parcelas a pagar, as mais próximas primeiro;
- extrato: o filtro "Despesas" (despesas operacionais do mês) aparece
  quando há lançamento.

Testes:
- v2: `npm test` 152/152 (novos: custo da oferta, condições, orçamento);
  `tsc` ok; build ok;
- e2e novo `test_v2_oferta_custo` 1/1, com 6 verificações: os três números
  e os espaços; parcelado 30% + 12 meses; bloqueio sem caixa com o valor
  que falta e sem enviar; proposta parcelada gravada com entrada e meses;
  Orçamento em Finanças; sem erro na página;
- rota rápida 65/65.

Evidência mobile (390×844, deviceScaleFactor 2), em `docs/economia/evidencias/`:
- `oferta_a_vista.png`;
- `oferta_parcelada.png`;
- `oferta_bloqueada.png`;
- `financas_orcamento.png`.

Pendências:
- a moeda de exibição do país (libra, dólar) não chega às telas da v2: o
  formatador comum da v2 (`moneyShort`) é só em R$. Já era assim antes desta
  etapa;
- empréstimo (compromisso com taxa, salário assumido e obrigação de compra;
  opção facultativa à parte) depende das modalidades da etapa 3;
- Negociação e Confirmar compra (contraproposta) ainda mostram as parcelas
  por rodada.

⸻

ECON-001 — Recalibração da economia do Modo Carreira (Touchline)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: Entrega 1 mesclada (#167, 25/11/2026). EM IMPLEMENTAÇÃO — Entrega 2
(mercado), branch `claude/economia-e2`. Pedido do Murilo (25/11/2026): "execute esse md"
(proposta em `docs/economia/00_Proposta.md`), com o merge na main
autorizado depois do commit. Especificação e decisões de PM em
`docs/economia/01_Especificacao.md`: escala real em R$, só carreiras novas
(versão da regra no save), ativação junto com os preços na Entrega 2.

Relatório da Entrega 1, base financeira (25/11/2026)

Base: `main` em c86ae26. O jogo não muda nesta entrega: o módulo ainda não
é chamado pela carreira. Ele entra nas carreiras novas junto com os preços
(Entrega 2), com a versão da regra no save.

O que foi feito:
- `public/js/motor/economia.js` (+ `.d.ts`), módulo puro:
  - catálogo versionado (`VERSAO_ECONOMIA = 2`, período 2024/25–2025/26)
    com perfil para as 23 ligas jogáveis; todo número tem item, valor,
    moeda, período, tipo (publicado, estimado ou imputado), confiança e
    fonte;
  - `economiaDaLiga`: receita recorrente (TV, comercial, jogo), folha-base,
    despesas, resultado, caixa inicial e orçamento de transferências de
    cada clube. Distribuição por lei de potência na posição financeira,
    ajustada à concentração da liga. As âncoras da proposta (Flamengo,
    Palmeiras, Bahia, Mirassol, Arsenal, River, Peñarol) entram exatas e o
    resto é reescalado para manter o total da liga;
  - `economiaNaVirada`: subir e cair (rebaixado da Premier League com a
    transição de 3 anos; caixa e obrigações seguem com o clube);
  - `capacidadeDeCompra`: o mínimo entre orçamento, caixa para o pagamento
    imediato (com 1 mês de folha de reserva), parcelas futuras (caixa
    projetado mês a mês, recebível só no mês em que entra) e espaço de
    folha, com o motivo do bloqueio.
- Quadro por perfil e tabela de fontes: `docs/economia/02_Quadro_E1.md`
  (gerado por `node tests/sim/economia_quadro.js`).

Decisões:
- resultado operacional limitado por margem por região (Europa 3%, Brasil
  5%, América do Sul 0%; Championship −10% no jogo, porque os −46% da
  Deloitte são cobertos por aportes de donos);
- receita anual e caixa inicial são grandezas separadas (caixa = 8% da
  receita);
- no Brasil a folha segue uma curva de potência calibrada nas âncoras de
  folha (Flamengo 37,5 mi/mês, Mirassol 6 mi/mês).

Testes: `tests/unit/test_economia_base.js` 6/6 (catálogo, liga, ordens de
grandeza, virada, capacidade, pureza).

Próximo: Entrega 2 (valor, reserva e salário dos atletas na mesma escala;
CPU e técnico pela mesma regra; ativação para carreiras novas).

Relatório da Entrega 2, mercado (25/11/2026)

Base: `main` em e7fe17f (#167). Detalhe, antes × depois e negócios de
referência em `docs/economia/03_Mercado_E2.md` (gerado por
`node tests/sim/economia_mercado.js`).

O que foi feito:
- economia v2 ativada nas carreiras novas (Brasil e mundo; também na troca
  de país de quem já está nela): `CAREER.economia` com versão, escalas por
  clube, escala de valor por liga e fluxos do clube do técnico. Save sem o
  campo segue a regra de antes, sem migração;
- salário e valor: a regra de sempre (overall, idade, potencial) com a
  escala:
  - salário: a da liga (soma das folhas = soma das folhas-base) × o porte
    do clube^0,4;
  - valor: média geométrica do clube e da liga;
  - todos os contratos do save escalados uma vez; contratos gerados depois
    (base, prospecto, reposição e renovação da CPU) já na escala do clube;
  - salário justo (moral, agente livre, "à venda") na escala do clube;
- demanda entre países: comprador de mercado mais caro paga parte da
  diferença de preço na reserva do vendedor (técnico e CPU). No mercado
  doméstico, o preço parte do valor exibido;
- mesma capacidade de compra para o técnico e a CPU
  (`economia.capacidadeNoJogo`): pagamento inicial com 1 mês de folha de
  reserva, teto, e parcelas sem caixa negativo. O técnico recebe o motivo
  na proposta, na prévia e na conclusão;
- finanças do clube do técnico pela base:
  - caixa inicial;
  - TV e despesas operacionais por mês (despesas fecham a margem com a
    folha real; lançamento "Despesas operacionais");
  - patrocínio e bilheteria na escala comercial e de dia de jogo;
  - virada pela divisão nova (rebaixado à Championship com a transição de
    3 anos) e troca de clube pelos fluxos do clube novo;
- CPU: caixa inicial da base e volta ao caixa da base na virada.

Decisões:
- folha real pelos contratos (±30% da folha-base), e não igual a ela. Com a
  escala exata por clube, um clube da Championship pagava mais que o
  Arsenal pelo mesmo atleta;
- parâmetros imputados e exportados: porte salarial 0,4, expoente de valor
  1,0, demanda (expoente 0,5, teto 3).

Testes:
- `tests/unit/test_economia_mercado.js` 6/6;
- `test_economia_base` 6/6;
- `test_motor_mundo_carreira` 14/14;
- testes de equivalência com a cópia congelada (`test_motor_carga`,
  `test_motor_virada`) com a v2 desligada, como as outras chaves de
  paridade.
- testes da regra da CPU de antes (`test_paridade_financas`,
  `test_paridade_mercado`) com a v2 desligada (a regra dos saves de hoje);
  testes do mercado (`test_transfer_ai_*`, `test_mercado_negociacao`,
  `test_historico_negociacoes`) com alvos e valores na escala nova;
- suíte completa local: 204/204.

Save: carreira nova no Arsenal com 547 KB de JSON e 61 KB em gzip (sem a
v2: 530 KB e 57 KB). O campo `economia` tem cerca de 2 KB.

Casos não confirmados:
- grande português: Portugal não está nas 20 ligas do mundo;
- distribuição das transferências feitas por temporada (FIFA): na
  simulação de 5 temporadas (Entrega 3);
- valores do Brasil medidos no modo exemplo (elencos fictícios);
- custos fixos de antes em R$ (obras do estádio, prêmios da liga, recompensas
  da loja) ficam pequenos para clubes grandes. Fica para a Entrega 3.

Ajuste das divisões de baixo (25/11/2026)

Relato do Murilo: "A parte financeira ficou inviável para os times da Série
C. Com esse orçamento o clube não consegue contratar nenhum jogador".

Medição: em todas as ligas, o atleta mediano valia de 1 a 3,4 vezes o caixa
inicial inteiro do clube mediano. Duas causas:
- preço fora da escala da receita nas divisões de baixo: a curva de sempre
  dava 17% a 27% da receita anual do clube mediano, contra ~9% nas de topo;
- caixa inicial de 8% da receita (~1 mês), quase todo tomado pela reserva de
  1 mês de folha.

Correção:
- escala de valor por liga, com o atleta mediano em 9% da receita do clube
  mediano (`PRECO_SOBRE_RECEITA`) e o porte do vendedor pela raiz;
- caixa inicial de 15% da receita (~2 meses).

Resultado:
- em todas as 23 ligas, atleta mediano ≈ 60% do caixa do clube mediano;
- Série C (modo exemplo, compra em 4 parcelas):
  - mais pobre: 241 de 456 atletas da divisão ao alcance;
  - mediano: 327;
  - mais rico: 451.

Teste novo: caso 6 de `test_economia_mercado`.

Revisão de todos os orçamentos: nivelamento mundial (25/11/2026)

Relato do Murilo: "Os jogadores da Série A do Brasil estão mais caros que os
da Premier League. Esse nivelamento de orçamentos em todo o mundo precisa de
uma regra bem feita".

Medição com o catálogo real (perfil congelado, como em produção):
- a receita e a folha-base dos clubes estavam certas (Flamengo R$ 2,09 bi,
  Arsenal R$ 4,44 bi). O defeito estava no preço e no salário dos atletas;
- craque do Flamengo (overall 84): R$ 848 mi. Maior salário do Flamengo:
  R$ 9,9 mi/mês;
- os overalls do Brasil vêm de outra fonte, mais larga (mediana 67, topo 84;
  Premier League do mundo: 71 e 78), e a curva de sempre é exponencial no
  overall. O fator linear por liga mantinha esse formato.

Regra nova (economia versão 3, carreiras novas; a versão 2 segue lida):
- o nível vem do dinheiro e o formato da posição relativa na liga
  (log-normal comum);
- o valor estica ou comprime; o salário só comprime;
- a ordem é garantida:
  - na liga, o clube mais rico nunca paga menos pela mesma qualidade;
  - entre divisões, o clube de baixo não paga mais que o vizinho de cima
    em receita;
- o preço mediano é 3% da receita média dos clubes da liga.
Detalhe em `docs/economia/03_Mercado_E2.md`.

Resultado (catálogo real, R$):

| | Brasil | Premier League | LaLiga |
|---|---:|---:|---:|
| Atleta mediano | 16,5 mi | 71 mi | 37 mi |
| Topo | 274 mi | 487 mi | 303 mi |
| Overall 75 | 59 mi | 205 mi | 124 mi |

- maior salário do Flamengo: R$ 5,4 mi/mês;
- folha do Flamengo: R$ 41,6 mi/mês (base R$ 37,5 mi);
- Série C: o clube mais pobre alcança 399 de 456 atletas da divisão.

Testes: `test_economia_mercado` 8/8 (caso 7 novo: Brasil, no modo exemplo,
abaixo da Premier League no topo, na mediana e no maior salário; ordem no
país).

Próximo: Entrega 3 (interface "Paga agora / Custo mensal / Caixa após",
motivos na tela, Finanças com espaço de folha e parcelas, simulação de 5
temporadas, desempenho e save, compatibilidade de saves).

⸻

TOUCHLINE-001 — Nova marca do jogo (25/11/2026)

Pedido do Murilo: "Substitua a marca BRData por Touchline. Esse é o novo
nome do jogo. Aplique em todos os lugares que requerem logomarca", com o
ícone do app e a logo completa ("Touchline — Modo Carreira").

Escopo aplicado: o jogo (Modo Carreira, v2). O site do Brasileirão (BR
Data: `index.html`, `manifest.json` e os ícones dele) não muda; o teste
do PWA confere isso. A tela antiga da carreira está congelada (CLAUDE.md,
seção 0).

O que mudou:
- `public/img/touchline/`: ícones do app (16, 32, 48, 180, 192, 512 e os
  maskable), a logo completa (`logo-completa.webp`) e o "T" com fundo
  transparente (`marca-t.webp`), feitos a partir das imagens enviadas;
- v2:
  - cabeçalho com o "T" e o nome TOUCHLINE (`Wordmark`);
  - logo completa na abertura, no login e na escolha do novo save;
  - título "Touchline · Modo Carreira" e ícones da página;
  - textos de compartilhar e do arquivo exportado;
- manifesto do app (`manifest-treinador.json`): nome "Touchline — Modo
  Carreira", nome curto "Touchline", descrição e ícones. O `id` fica o
  mesmo, para quem já instalou não ganhar um 2º ícone;
- service worker com os arquivos da marca; histórico de atualizações.

Não mudou: nomes internos do código (BRDATA_*, pastas, repositório), as
cores do DS e o site do Brasileirão.

Ajuste (25/11/2026, pedido do Murilo: "Remova o texto touchline das
aplicações da marca e deixe apenas o 'T' com exceção da tela de login"):
o cabeçalho (`Wordmark`), a abertura e a escolha do novo save mostram só o
"T"; a logo completa (com TOUCHLINE e "Modo Carreira") fica só no login. O
nome continua no texto alternativo (leitor de tela), no título da página, no
manifesto do app e no rodapé das imagens de compartilhar (texto, não logo).

⸻

MUNDO-001 — Ligas da Europa e da América do Sul, em paralelo, com continentais

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: M1 a M9 APROVADAS e mescladas (Murilo: #154 mesclado por ele;
#155 a #157 com "Vamos fazer os merges pendentes?", 24/11/2026; #158 com
"158 aprovado" e #159 com "Aprovado", 25/11/2026). M10a e M10b
aprovadas e mescladas (#160 e #161, "Aprovado", 25/11/2026). M10c aprovada e
mesclada (#162 e #163). M10d (liberação) aprovada e mesclada (#164, "Faça o merge completo com
a main", 25/11/2026). M11 (validação final) feita, mesclada pelo mesmo
pedido.
- Etapas M1 a M6a: PR #154 (suíte completa 191/191), mesclado.
- M6b, passos 1 a 4: PR #155, empilhado sobre o #154 (suíte completa
  191/192; a falha, instável e sem relação com o mundo, está no PR).
- M6b, passo 5 (o Brasil no mundo): PR #156, empilhado sobre o #155
  (suíte completa 192/192).
- M7, moeda e porte: PR #157, empilhado sobre o #156 (suíte completa
  192/192).
- M8, mercado e carreira do técnico no mundo: branch `claude/mundo-m8`,
  empilhada sobre o #157.

Relatório da M8a, mercado do mundo (24/11/2026)

O que foi feito (`carreiramundo.js`):
- `clubesDoMundo(CAREER, filtro)`: os clubes dos outros países (as 20 ligas
  e o Brasil), sem os do país do técnico e sem o catálogo de 3ª. Filtros
  por país, liga e nome.
- `abrirClubeDoMundo(CAREER, id)`: o clube entra no save quando o técnico o
  abre no mercado. O time vai para `CAREER.exterior.clubes` e o elenco para
  `CAREER.leagueSquads`, montado do pacote pelo construtor de sempre
  (`virada.buildLeagueSquad`), com o ajuste de nível da liga em que o clube
  está agora e a idade avançada pelos anos do save.
  - A partir daí, proposta, negociação, venda, empréstimo e a CPU do país
    usam as regras de hoje, sem regra nova.
  - O estado (`timePorId`) e o mercado (`marketTeamsPool`) passam a
    enxergar os clubes de fora. Isso também libera a CPU do país a comprar
    deles e a vender para eles (MUN-10).
- `podarExterior` na virada: sai do save o clube de fora sem vínculo com o
  técnico (atleta que veio do save, proposta, parcela ou empréstimo). Os
  atletas do pacote que saíram dele ficam anotados em
  `CAREER.exterior.saidas` e não reaparecem quando ele é aberto de novo.
- Servidor: a rota `/api/career/mundo/elencos/<liga>` também serve as 3
  divisões do Brasil.
- Defeito achado na medição e corrigido: os jovens da base da CPU
  (`basecpu_`) contavam como vínculo, e nenhum clube de fora saía do save.

Testes:
- `test_motor_mundo_carreira` 13/13. Caso novo: no Arsenal, a lista do
  mundo (300+ clubes, sem ingleses, com o Brasil); o Real Madrid no save;
  contratação de um atleta dele pelas regras de hoje; poda na virada; o
  atleta não reaparece.
- Fora da suíte: 2 temporadas na Premier League com 7 clubes de fora
  abertos (Barcelona, Lyon, Talleres, Bragantino...). A CPU inglesa negociou
  com eles. Ficaram no save só os 3 que receberam atletas do país do
  técnico; o save foi a 840 KB de JSON.
- Testes do motor: 39/39. Rota rápida: 54/54. Testes da v2: 47/47.

Limites desta etapa:
- os clubes de fora entram com o limite de elenco de "outra divisão" (16
  atletas), como as outras divisões no Brasil;
- a CPU de países no mundo leve não negocia entre si (não tem elencos);
- a tela do mercado do mundo vem com as telas (M10).

Relatório da M8b, propostas de emprego de outros países (24/11/2026)

O que foi feito (`carreiramundo.js`):
- `propostaDeFora`, chamada no fim da virada quando não há proposta da
  própria liga (gancho `ganchosMundo.propostaDeFora`). Um clube de outro
  país pode chamar o técnico:
  - prestígio exigido pelo nível da liga do clube e pela força dele nela,
    contra a reputação do técnico;
  - sorteio entre os 5 mais exigentes que ele alcança.
  - Só países com o mesmo tipo de calendário (Europa com Europa; América
    do Sul e Brasil com América do Sul) e cuja temporada nova ainda não
    começou: a troca cai entre temporadas dos dois lados.
  - O Brasil, que tem caminho próprio na carreira, não entra como destino
    nesta etapa.
- Aceitar (`ponte.aceitarPropostaClube`, por `trocarDePais`):
  - a carreira continua no clube novo, no mesmo mundo, com reputação e
    histórico herdados;
  - o país novo sai do mundo leve com a composição de agora (inclusive
    clubes que subiram do catálogo, com a força guardada);
  - o país antigo volta ao mundo leve com a composição da virada;
  - saindo do Brasil, a entrada do Brasil no mundo leve recebe a
    composição e a temporada da carreira.
- `criarCarreiraNoMundo` aceita a composição do mundo leve (`mundoLeve`)
  além da do pacote. Nova função `timeDoMundo`.

Defeito achado e corrigido (vinha da M6b): na Argentina, da 2ª temporada
em diante, o calendário do técnico lia as zonas no lugar errado
(`CAREER.mundo.zonas` em vez da entrada do país no mundo leve), e clubes
recém-promovidos podiam ficar sem jogo. Agora a Liga Profesional tem 30
clubes com 32 jogos e a Primera Nacional 36 com 36, conferido no teste.

Testes:
- `test_motor_mundo_carreira` 14/14. Caso novo: o técnico do Arsenal
  aceita um clube de outro país europeu e joga 8 rodadas lá; a Inglaterra
  segue jogando no mundo leve.
- O caso da Argentina passou a checar a temporada nova. A 1ª versão da
  checagem supunha a Liga Profesional e falhou quando o clube caiu para a
  Primera Nacional; corrigido.
- Fora da suíte: saída do Brasil para o Equador.
- Testes do motor: 39/39. Testes da v2: 47/47.

Limites (propostas para o Murilo):
1. Troca entre hemisférios (Europa ↔ América do Sul/Brasil): cairia no
   meio da temporada do destino. Ideia para depois: a proposta vale "a
   partir da próxima temporada" do destino, com o técnico terminando a sua.
2. O Brasil como destino de um técnico que está fora dele.

Relatório da M11, validação final (25/11/2026)

O que foi validado:
1. Teste rápido das 20 ligas (`test_mundo_validacao_europa` e
   `_america`, 10/10 cada, ~7 s por região).
   - Para cada liga: carreira nova no clube mais forte e a temporada
     inteira pelo relógio (mundo leve, CONMEBOL e UEFA).
   - Resultado:

     | Medida | Faixa |
     |---|---|
     | Semana do mundo | 8–15 ms |
     | Criação da carreira | 26–208 ms |
     | Save (JSON) | 475–953 KB |
     | Save (gzip) | 57–95 KB |
     | Erros nas copas | nenhum |

2. Pior caso jogado de verdade (`test_mundo_validacao_temporadas`, 3/3):
   - Primera Nacional argentina (66 elencos no save, o maior país), duas
     temporadas inteiras pela ponte e duas viradas;
   - 159 gravações; maior save 1.199 KB de JSON e 142 KB comprimido;
   - depois das viradas: 1.046 KB e depois 1.048 KB (estável).
3. Limite do envio sem compressão:
   - o navegador sem CompressionStream (Safari < 16.4, Firefox < 113)
     manda o save em JSON cru, e o pior caso passava de 1 MB. O jogador não
     conseguiria salvar;
   - o PUT da carreira sem gzip agora aceita até 3 MB (`server/server.js`,
     `CAREER_BODY_RAW_MAX`);
   - o careerStore continua com o limite de 768 KB comprimido; as outras
     rotas seguem com 1 MB;
   - teste e2e `test_save_mundo_cru` (3/3).
4. Suíte completa com o mundo ligado (na M10d): 198/198.

Resumo: o mundo cabe nos limites com folga no comprimido (142 de 768 KB) e
roda em ~10 ms por semana no Node. O ponto de atenção é o JSON cru (1,2
MB), que pesa no armazenamento do aparelho e no envio sem gzip: hoje 79%
dele são os elencos da CPU (`leagueSquads`). Se algum dia for preciso
reduzir, o caminho é guardar os elencos do pacote como diferença (planejado
na M6, "delta por atleta").

Relatório da M10d, liberação (25/11/2026)

O que foi feito:
- Servidor: o mundo fica ligado por padrão (`server/src/mundo.js`).
  `MUNDO_ATIVO=false` no `server/.env` desliga as rotas (chave de
  emergência).
- Índice offline (`public/js/motor/repositorio.js`):
  - o aparelho guarda o índice do mundo (versionado: a rota responde
    "atual" quando não mudou);
  - guarda os elencos de cada liga na 1ª vez que o jogo pede, na versão do
    índice;
  - um save do mundo abre sem rede.
- v2 (`public/js/motor/v2.js`):
  - o motor recebe `indiceDoMundo` e `elencosDoMundo` (com IndexedDB, pela
    cópia do aparelho; sem ele, direto do servidor);
  - servidor desligado e sem cópia: sem mundo, como antes.
- O que muda para o jogador quando o PR for mesclado e implantado:
  - o novo save oferece os 10 países;
  - todo save novo do Brasil nasce com o mundo em paralelo (Libertadores,
    Sul-Americana, mercado e propostas de fora);
  - saves que já existem continuam como estão (D4).

Correções que a suíte completa com o mundo ligado mostrou:
- Um erro nas copas nunca trava a carreira: o relógio das copas é isolado
  e a edição com erro é encerrada (antes, uma exceção no sorteio subia até
  o fim da partida do técnico).
- Sorteio da fase de liga da UEFA:
  - busca pelo clube com menos opções;
  - o par de potes que travou é repetido antes de recomeçar;
  - com muitos clubes de poucas associações (vaga extra e titular), o
    limite de 2 adversários de outra associação quase não tem solução.
    Depois de 15 tentativas ele sobe para 3 (regra de jogo, com a mesma
    associação continua vedado). Pior caso medido: ~0,3 s.
- CONMEBOL: a edição é montada até o começo dos grupos. Um save do Brasil
  começa depois da fase 1 e ficava sem a Libertadores do 1º ano.
- O jogo continental não trava a semana. A v2 o oferece antes (CTA do
  Início), e o "avançar até o jogo" da v2 para nele. Os chamadores antigos
  da ponte avançam, e o jogo é simulado.
- Testes atualizados para o mundo ligado:
  - a API de mentira do teste do hospedeiro responde "mundo desligado";
  - a aba Jogos ganha "Ligas do mundo";
  - os chips de país têm alvo de 44 px;
  - teste novo `test_v2_mundo` (seletor, save na Argentina, índice no
    aparelho, abertura sem rede, ligas do mundo).

Pendente (bloqueado nesta sessão): escudos locais dos 60 clubes andinos e
dos 84 do 5º pacote. Os pacotes trazem só o link da fotmob, e o download
está bloqueado na rede desta sessão. As telas mostram o escudo remoto e,
sem rede, o monograma do clube.

Relatório da M10c (parte 3), ligas do mundo, calendário e mercado (25/11/2026)

O que foi feito (MUN-15):
- Ligas do mundo:
  - motor: `ligasDoMundoNoSave` (em `copasvista.js`) dá, para cada liga do
    mundo leve, a tabela da fase em andamento (por zona quando há), os
    últimos resultados e os campeões; numa temporada nova sem jogo, a
    classificação final da anterior;
  - v2: `/carreira/mundo` (aba Jogos → "Ligas do mundo"), com seletor de
    país e liga.
- Calendário com mais de um compromisso por semana: os jogos do técnico
  nas copas continentais entram no calendário da v2, com data, dia, fase
  (grupo, rodada da fase de liga, ida/volta) e placar; o ano de cada
  semana vem do save do mundo.
- Mercado do mundo:
  - motor: `clubesDoMundo` (filtros de país e liga) e `abrirClubeDoMundo`
    (traz o clube ao save, grava), ligando a M8a às telas;
  - v2: `/carreira/mercado/mundo` (Mercado → "Clubes de outros países"),
    com chips de país e liga e busca; abrir um clube leva ao elenco dele,
    de onde sai a proposta pelo fluxo de sempre;
  - os clubes de fora que entram no save passam a ter nome e escudo nas
    telas (o catálogo de times é refeito ao recarregar a carreira).

Testes:
- `test_motor_novo_save_mundo` 3/3, com as ligas do mundo e o mercado do
  mundo pela ponte (Real Madrid trazido ao save e gravado);
- v2 148/148 (novo: jogos continentais no calendário); typecheck.

Limite: o clube de fora continua com 16 atletas (limite de "outra
divisão", da M8).

Relatório da M10c (partes 1 e 2), novo save no mundo e tela das copas (25/11/2026)

A M10c ficou em três partes:
- 1: o novo save no mundo e a v2 sem supor o Brasil;
- 2: a tela das copas continentais;
- 3: ligas do mundo, calendário com mais de um compromisso por semana e
  filtros do mercado.

Parte 1, novo save no mundo (MUN-14):
- Motor:
  - `competicoesDoMundo` devolve os 10 países com as 2 divisões (null sem
    o mundo);
  - `escolherCompeticao` de uma liga do mundo devolve os clubes do índice
    (carrega o índice se a página foi recarregada);
  - `criarCarreira` cria a carreira no país e grava;
  - o save guarda os nomes das ligas (`nomesDasLigas`).
- v2, seletor do novo save:
  - com o mundo ligado, o país vem antes (Brasil primeiro, em chips com
    rolagem horizontal), depois a divisão e o clube;
  - sem o mundo, só o Brasil, como sempre.
- v2 sem supor o Brasil:
  - rodadas da liga (`rodadasLiga`: 32 na Argentina, 46 na Championship) no
    Início, Temporada, Tabela, Semana, Calendário e Mais;
  - nome das ligas do save;
  - seletor de divisão da tabela com as 2 divisões do país;
  - ano de cada semana no dia do jogo;
  - sem a Copa do Brasil na aba Jogos do save do mundo.

Parte 2, tela das copas continentais (MUN-15):
- Motor (`copasvista.js`, comando `copasContinentais`): a edição em
  andamento de cada confederação e os campeões anteriores. Por copa, as
  fases criadas:
  - grupos: tabela por grupo;
  - fase de liga: tabela com as faixas de oitavas, playoff e eliminados;
  - mata-mata: confrontos com ida, volta, agregado e quem passou;
  - o clube do técnico marcado.
- v2, `/carreira/continental` (aba Jogos → "Copas continentais"):
  - seletor de copa (★ onde o técnico joga) e de fase;
  - tabelas, confrontos e edições anteriores, pelo DS.

Testes:
- `test_motor_novo_save_mundo` 3/3: sem o mundo; Argentina pela ponte
  (32 rodadas, nomes, moeda, gravação); mundo e depois Brasil;
- `test_motor_copas_uefa` 6/6 (novo: a visão das copas);
- v2 147/147 (novos: domínio das copas continentais, Início e Partida);
  typecheck.

Relatório da M10b, as copas da UEFA no save (25/11/2026)

O que foi feito:
- DEP-2 conferida na fonte: a França é a 5ª associação (ranking de 5
  temporadas 2020/21–2024/25), com 3 vagas diretas em 2026/27; as vagas
  extras de desempenho de 2026/27 foram de Inglaterra e Espanha.
- Catálogo (`scripts/mundo_catalogo.js --uefa-extra DIR`):
  - os 84 clubes do 5º pacote, com elencos reais, em `copas.uefa` e
    `snapshot-uefa_extra.json`;
  - 70 clubes de 20 outras associações, com nome real e elenco fictício
    (DEP-1);
  - a tabela de acesso de jogo (`scripts/dados/uefa_acesso.json`).
- `public/js/motor/copasuefa.js` (+ `.d.ts`), como `copasmundo.js` na
  CONMEBOL:
  - classificados: as 5 ligas pela classificação da temporada anterior.
    A 1ª divisão agora grava a classificação no fim da fase regular, sem
    esperar os playoffs da 2ª (a Itália terminava em julho). O 5º pacote e
    as outras associações saem de uma tabela anual simplificada;
  - vagas pela tabela de jogo. O titular já classificado passa a vaga.
    Na 1ª edição, os titulares são os 2 clubes mais fortes das 5 ligas;
  - coeficiente de jogo: por clube (2 por vitória, 1 por empate, bônus
    pela fase de liga e por fase do mata-mata, nas últimas 5 edições, para
    os potes e os cabeças de chave; na 1ª edição, a força) e por
    associação (média dos clubes; as 2 melhores das 5 ligas ganham a vaga
    extra da edição seguinte);
  - relógio: a edição da temporada é montada na 1ª semana de julho, se
    ainda dá tempo, e fecha em junho (a final pode cair na 1ª semana da
    temporada seguinte);
  - prêmios: EUR × R$ 6,00 × 0,2 (escala da Copa do Brasil), no caixa e
    no ledger do técnico e no caixa da CPU do país dele;
  - avisos e notícias.
- O jogo do técnico ao vivo, como na M9c: o adversário de fora entra no
  save. Os clubes fictícios ganham elenco gerado (o da Série D), na escala
  dos reais: +14 de overall pelo `AJUSTE_FICTICIO` (Slavia/Olympiacos
  64,6 × Celtic 65,8).
- v2: o Início e a Partida também com a Champions, a Europa League e a
  Conference ("Champions League · Fase de liga · Rodada 3").
- Desempenho: uma temporada inteira do Arsenal (mundo leve, CONMEBOL e
  UEFA) em ~0,6 s; as copas da UEFA no save até 74 KB durante a edição.

Medição (40 edições, força do índice):
- títulos da Champions: Inglaterra 10, Espanha 9, Itália 7, Alemanha 7,
  França 5, Turquia 1, Bélgica 1;
- Europa League e Conference mais espalhadas;
- 2,97 gols por jogo; o mandante vence 42%.

Testes:
- `test_motor_copas_uefa` 5/5: vagas, temporada inteira do Arsenal, a
  edição seguinte pelas classificações, escala dos elencos fictícios e o
  jogo da Champions ao vivo;
- `test_mundo_catalogo` 10/10;
- v2 144/144.

Decisões de jogo para o Murilo (podem mudar):
1. A tabela de acesso das associações fora das 5 ligas e a lista dos
   clubes delas (nomes reais, 4 por associação, 2 nas menores).
2. A força dos clubes do 5º pacote pela tabela da temporada consultada
   (início de campeonato: faixa mais estreita).

Relatório da M10a, motor das copas da UEFA (25/11/2026)

A M10 foi dividida em quatro partes:
- M10a: o motor das copas da UEFA;
- M10b: classificados, clubes do 5º pacote e das outras associações,
  coeficiente, relógio, prêmios e o jogo do técnico;
- M10c: telas da v2 (seletor do novo save, calendário, tabelas por fase,
  ligas do mundo, grupos e chaves, mercado com filtros);
- M10d: liberação (mundo ligado, índice offline, escudos andinos).

O que foi feito: `public/js/motor/uefa.js` (+ `.d.ts`), módulo puro e
serializável. Champions, Europa League e Conference de uma edição andam
juntas, pelo regulamento do pacote:
- Qualificação (Q1, Q2, Q3, PO): cabeças de chave pelo coeficiente, sem a
  mesma associação, mando da ida sorteado; o derrotado desce pelos fluxos
  do pacote (Champions Q1 → Conference Q2, Q2 → Europa League Q3, Q3 → EL
  PO, PO → fase de liga da EL; EL Q1/Q2/Q3/PO → Conference).
- Fase de liga de 36:
  - Champions e Europa League: 4 potes de 9, 2 adversários de cada pote
    (1 em casa e 1 fora), 8 rodadas;
  - Conference: 6 potes de 6, 1 adversário de cada pote, casa e fora por
    par de potes, 6 rodadas;
  - sem clube da mesma associação, no máximo 2 de outra associação, sem
    confronto repetido;
  - sorteio por busca com volta; rodadas por emparelhamentos perfeitos;
  - tabela pelos critérios do pacote (saldo, gols, gols fora, vitórias,
    vitórias fora, pontos/saldo/gols dos adversários, coeficiente).
- Mata-mata: playoff 9º–24º pelos blocos (volta do 9º–16º em casa);
  oitavas pelos blocos (volta do 1º–8º); ida e volta por saldo, prorrogação
  e pênaltis; final neutra em jogo único.
- Regras de jogo (faltam no pacote o Anexo A, o Anexo B e a circular de
  premiação 2026/27):
  - qualificação num caminho só, sem separar campeões e liga;
  - árvore depois das oitavas pela posição: quartas 1×8, 4×5, 2×7, 3×6;
    semis (1×8)×(4×5) e (2×7)×(3×6); a volta é de quem herdou a melhor
    posição;
  - premiação por fase em EUR (`PREMIACAO_UEFA`), próxima à de 2024/25:
    participação, vitória e empate na fase de liga, cada fase do mata-mata
    e o título; chave única por crédito.
- Desempenho: ~25 ms para montar e jogar uma edição inteira (~470 jogos).

Testes: `test_motor_uefa` 7/7:
- fases de liga com 144/144/108 jogos, mandos, adversários por pote e uma
  partida por rodada;
- restrições do sorteio;
- fluxos da qualificação;
- blocos e mandos do mata-mata, final neutra;
- critérios da tabela;
- premiação sem duplicar;
- determinismo, plano relido no meio, edição de 2027/28 e 30 edições
  aleatórias.

Relatório da M9a, motor das copas da CONMEBOL (25/11/2026)

A M9 foi dividida em três partes:
- M9a: o motor das copas;
- M9b: os classificados pelas ligas do save e a ligação com o mundo, as
  finanças e as notícias;
- M9c: as partidas do técnico ao vivo.

O que foi feito: `public/js/motor/continental.js` (+ `.d.ts`), módulo puro
e serializável. A Libertadores e a Sul-Americana de uma edição andam juntas,
pelo regulamento do pacote continental:
- Libertadores:
  - fase 1 (pote 1 decide em casa);
  - fase 2, sem cruzar clubes da mesma associação (só o vindo da fase 1
    pode);
  - fase 3, C1×C8 pelo ranking, volta na casa do melhor;
  - 8 grupos de 4 pelos potes do ranking, sem dois clubes da mesma
    associação (exceto quem vem da fase 3), com o padrão de mandos das
    rodadas do pacote;
  - 1º e 2º às oitavas.
- Sul-Americana:
  - 1ª fase com dois duelos nacionais por associação, jogo único e pênaltis
    no empate;
  - grupos com os 12 diretos, os 16 vencedores e os 4 derrotados da fase 3
    da Libertadores, sem a mesma associação no grupo;
  - playoff 2º da Sul-Americana × 3º da Libertadores pelos pares do pacote
    (9×24, 10×23...), com a ida na casa do 3º da Libertadores.
- Mata-mata das duas copas:
  - oitavas por potes (o líder decide em casa), rotuladas A–H;
  - quartas e semis pela chave do pacote (S1 = A×H...), volta na casa do
    melhor na ordem de performance;
  - ida e volta por pontos, saldo e pênaltis;
  - final neutra em jogo único, com prorrogação e pênaltis.
- Sorteios com seed (a chave da edição), resolvidos por busca com volta
  para as últimas vagas não travarem.
- Datas: as janelas do pacote no ano da edição (mesma semana, k anos
  depois).
- Premiação em USD do pacote: mando por fase, vitória nos grupos, campeão e
  vice. Cada crédito tem chave única (jogo, clube e tipo).

Testes: `test_motor_continental` 7/7, com os critérios de aceite do pacote:
- 155 jogos na Libertadores e 157 na Sul-Americana, 96 de grupos em cada,
  3 em casa e 3 fora;
- as transferências e os pares do playoff;
- grupos sem a mesma associação;
- oitavas com volta na casa do líder, pênaltis e final;
- premiação de mando e vitória sem duplicar;
- determinismo, plano relido no meio e edição de 2027;
- 80 edições aleatórias terminam (fora da suíte: 200).

Relatório da M9b, as copas da CONMEBOL no save (25/11/2026)

O que foi feito (`public/js/motor/copasmundo.js` + `.d.ts`):
- Catálogo (`scripts/mundo_catalogo.js --andino DIR`):
  - os 60 clubes das 1ªs divisões de Bolívia, Paraguai, Peru e Venezuela
    em `copas.conmebol` do índice, com ids próprios (870000001+);
  - elencos reais em `snapshot-conmebol_andinos.json`, servidos pela rota
    de elencos;
  - as regras do pacote continental no índice (`continentais`);
  - fontes do 4º pacote em `mundo/fonte/bol-par-per-ven/`.
- Classificação: a virada de cada país grava a classificação da 1ª
  divisão (campeões da temporada e tabela anual) no mundo leve, no país do
  técnico e no Brasil com o mundo anexado (Série A e campeão da Copa do
  Brasil, gancho `fimDaTemporada`).
- Vagas (regra de jogo, o pacote não traz as regras nacionais de acesso):
  - cada associação preenche a tabela de vagas do pacote na ordem grupos da
    Libertadores, fase 2, fase 1, grupos da Sul-Americana e 1ª fase;
  - a ordem é campeões da temporada e depois a tabela;
  - os 2 campeões da edição anterior entram nos grupos; se já estavam
    classificados, a vaga passa ao próximo;
  - 1ª edição do save, sem temporada anterior: clubes pela força, e as 2
    vagas de titulares para Brasil e Argentina.
- Andinos: tabela anual simplificada (força com uma variação sorteada por
  ano, determinística).
- Força entre ligas: força na liga × nível da liga (gameplayLevel do
  pacote; Brasil 1,20, Paraguai 0,98, Peru 0,95, Bolívia 0,90, Venezuela
  0,88), no nível de gols de 1,25 por time. Ranking da edição (potes) pela
  mesma força.
- Relógio: a edição do ano é montada na semana do save antes da fase 1 (se
  o save começa depois, como na Europa em julho, a edição do ano é pulada)
  e os jogos de cada semana são jogados junto com o mundo leve.
- Premiação: USD do pacote × R$ 5,50 × 0,2. A Copa do Brasil do jogo paga
  ~1/5 da premiação real; sem a escala, uma semifinal da Sul-Americana
  triplicava o caixa de um clube argentino médio. Vai para o caixa e o
  ledger do técnico e para o caixa da CPU dos clubes do país dele. Sem
  crédito em dobro.
- Avisos e notícias: classificação do técnico, mudança de copa,
  eliminação, título e os campeões no feed.
- Save: só a edição em andamento, sem as regras do pacote, com jogos em
  lista e confrontos sem o que se refaz (até 47 KB durante a edição; 0,2 KB
  fora dela), o histórico e os titulares.

Medição (40 edições, força do índice): títulos da Libertadores Brasil 18,
Argentina 12, Paraguai 3, Uruguai 3, Equador 2, Colômbia 1, Peru 1; 2,49
gols por jogo; mandante vence 42%.

Testes: `test_motor_copas_mundo` 6/6, `test_mundo_catalogo` 9/9; motor e
mundo 42/42; fast 56/56.

Limites e decisões para o Murilo:
1. Força dos andinos: o pacote não traz nota de atleta nem força (só nome,
   posição, idade e nacionalidade). Usei a ordem dos clubes no pacote, que
   é a tabela de 2026 consultada, para a força relativa dentro da liga, e
   o nível da associação. "Estimada pelo elenco" no sentido estrito não dá.
2. Escudos andinos: só a URL remota (fotmob); o download está bloqueado na
   rede desta sessão. Ficam para o pacote offline da M10.
3. As partidas do técnico nas copas são simuladas, como as da CPU (M9c as
   leva para o ao vivo). Sem colisão de agenda com a liga ainda.

Relatório da M9c, o jogo do técnico nas copas ao vivo (25/11/2026)

O que foi feito:
- Motor:
  - o jogo do técnico na semana não é simulado com os da CPU: fica pendente
    (`CAREER.copas.conmebol.pendente`, com copa, fase, data, adversário e
    ida) para ele jogar ao vivo;
  - se a semana passa sem ele jogar, o jogo é simulado como os da CPU (a
    copa nunca trava);
  - a partida usa o mesmo motor ao vivo da Copa do Brasil (blocos,
    substituições, tática, intervalo), com o contexto `continental`
    (`posjogo.iniciarJogoContinental`/`encerrarJogoContinental`,
    `jogo.startContinentalLive`/`finishContinentalLive`);
  - no fim, o placar vai para o plano da copa
    (`copasmundo.registrarJogoDoHumano`); prorrogação e pênaltis, quando o
    confronto pede, pelo simulador; recuperação, renda em casa (final
    neutra sem renda), evolução, prêmios e avisos como antes;
  - o adversário de fora (outro país ou andino) entra no save com o elenco
    do pacote, como no mercado do mundo (M8), e sai na virada;
  - ponte: `jogoContinental()` e `iniciarJogoContinental()`;
    `avancarSemana` para com o motivo `continental` enquanto há jogo
    pendente; o estado da partida traz `contexto: "continental"` e
    `continental` (copa, fase, perna, ida, desfecho).
- v2:
  - Início: o CTA vira "Jogar a Libertadores" (ou Sul-Americana) e uma linha
    mostra data, copa, fase e adversário;
  - Partida: `?iniciar=continental`, cabeçalho "Libertadores · Fase de
    grupos · Grupo C", agregado na volta e desfecho (pênaltis,
    prorrogação, classificado, eliminado, campeão);
  - fim do jogo volta ao Início (sem pós-jogo de rodada);
  - a semana que para no jogo continental volta ao Início;
  - os clubes de fora no save aparecem com nome e escudo.

Testes: `test_motor_copas_mundo` 7/7 (novo: o jogo ao vivo pela ponte, com
adversário andino e brasileiro carregados, placar no plano e cota de
mando); v2 142/142 (Início e Partida com o jogo continental); typecheck.

Limites:
1. Jogo da copa e da liga na mesma semana: o técnico joga os dois (a
   condição física cai pelo motor de sempre), sem rodízio automático.
2. Sem tela de chaves e grupos continentais (M10).

Relatório da M7, moeda e finanças por país (24/11/2026)

Decisões do Murilo (24/11):
- economia única pelo overall (salário, valor e orçamento pela regra de
  hoje; dos pacotes, só o porte relativo entre clubes da mesma liga);
- câmbio fixo só para exibição: 1 libra = R$ 7,00; 1 euro = R$ 6,00;
  1 dólar = R$ 5,50 (a América do Sul usa dólar, como nos pacotes).

O que foi feito:
- `texto.fmtBRL` mostra a moeda do país do save (`texto.definirMoeda`,
  `CAMBIO`). O motor continua guardando tudo em R$. Sem moeda definida
  (todo save do Brasil), o formatador é o de sempre.
  - A moeda fica em `globalThis.BRDATA_MOEDA`, para a remontagem da página
    antiga nos testes de equivalência continuar funcionando.
- Save do mundo:
  - `CAREER.moeda` (GBP, EUR ou USD);
  - caixa inicial do técnico e caixa guardado de cada clube da CPU do país
    pelo porte relativo no pacote (raiz da razão com a mediana da liga,
    entre 0,6 e 1,8, pela receita anual);
  - TV mensal pela regra do Brasil vezes o porte na TV da liga;
  - bilheteria pela capacidade real do estádio do pacote
    (`financas.stadiumCapacity`; sem capacidade, a estimativa de sempre).
- A carga e a criação no Brasil voltam a moeda para R$ (gancho
  `ganchosMundo.moeda`).
- A v2 ainda formata dinheiro por conta própria em R$. A moeda nas telas da
  v2 entra com as telas (M10).

Testes:
- `test_motor_mundo_carreira` 12/12. Caso novo: Arsenal em libras (câmbio
  conferido), porte acima da mediana, caixa da CPU, TV, capacidade real;
  Argentina em dólar; Brasil em reais.
- Testes do motor: 39/39. Rota rápida: 54/54. Testes da v2: 47/47.

Pontos para o Murilo (efeito da economia única, a tratar no balanceamento
do mercado, M8):
1. Em moeda estrangeira, os valores ficam na escala do Brasil. Exemplo: o
   teto salarial mensal de um clube da Premier League fica entre £ 170 mil
   e £ 250 mil (no real, milhões).
2. Em 2 temporadas sem o técnico mexer em nada, um clube da Ligue 2 juntou
   € 8,4 milhões de caixa, mais que clubes da Premier League. A folha baixa
   com as receitas da regra de hoje acumula caixa. Vale conferir se a
   Série C brasileira tem o mesmo comportamento antes de mudar a regra.

M6b-5a, carreira no Brasil com o mundo em paralelo (24/11/2026):
- Carreira nova no Brasil com o mundo ligado (o hospedeiro fornece o índice
  em `ambiente.indiceDoMundo`; a v2 passa a fornecê-lo na liberação, M10):
  os 10 países entram no mundo leve, pré-simulados até a semana em que a
  carreira começa, e andam junto com o calendário do Brasil.
  - A carreira continua brasileira: Copa do Brasil, Série D e o caminho de
    hoje.
- Sem o índice, a carreira nasce exatamente como hoje, sem nenhum pedido a
  mais ao servidor. A equivalência de carga (`test_motor_carga`) pegou o
  pedido extra na 1ª versão e ele saiu.
- Reabrir: o save do Brasil com o mundo carrega só o índice. Sem o índice,
  o mundo leve fica parado até ele voltar.
- Testes:
  - `test_motor_mundo_carreira` 11/11. Caso novo: carreira no Brasileirão
    sem rede, sem o índice (como sempre) e com o índice (10 países em
    paralelo, Copa mantida, 3 rodadas com o mundo na mesma semana).
  - Testes do motor: 39/39. Rota rápida: 54/54. A especificação saiu do pedido do
Murilo (24/11/2026), dos três pacotes de dados anexos e das decisões dele
na mesma data:
- D1: simulação híbrida;
- D2: formatos sul-americanos fiéis;
- D3: continentais junto com as ligas;
- D4: só saves novos.
Especificação: `docs/mundo/01_Requisitos.md` (MUN-01 a MUN-15, aceite).
Plano: `docs/mundo/02_Plano_de_execucao.md` (etapas M1 a M11, um PR por
etapa; liberação no seletor só na M10).
Pendências de decisão do Murilo (não bloqueiam M1 a M8):
- DEP-1: DECIDIDA (Murilo, 24/11/2026).
  - CONMEBOL: o 4º pacote (Bolívia, Paraguai, Peru e Venezuela, recebido em
    24/11 e guardado em `docs/mundo/pacotes/bol-par-per-ven/`) entra só nas
    copas. São 60 clubes das 1ªs divisões, com elencos reais, como CPU na
    Libertadores e na Sul-Americana, e uma tabela anual simplificada para
    os classificados. A força é estimada pelo elenco.
  - UEFA: as outras associações entram com nome real e elenco fictício.
  - 5º pacote (24/11/2026, clubes e elencos da Europa): Portugal, Países
    Baixos, Bélgica, Turquia e Escócia, 84 clubes das 1ªs divisões com
    elencos reais. Mesma regra do pacote andino (só nas copas da UEFA).
    Assim como ele, não traz jogos, força, finanças nem escudos locais.
    A importação vai com a M10.
  - Leitura do pacote: não traz jogos, força, finanças nem escudos locais;
    as segundas divisões estão incompletas (21 de 24 clubes bolivianos sem
    elenco nominal).
- DEP-2: DECIDIDA (Murilo, 24/11/2026, "Aprovado"). Tabela de jogo fixa
  com as vagas por posição na liga, +1 vaga na Champions pelo desempenho
  europeu no save, vaga dos campeões continentais e potes pelo coeficiente
  do clube no save. Detalhe em `docs/mundo/01_Requisitos.md`, DEP-2.
  Conferir na fonte qual associação é a 5ª do ranking de 2026/27 antes de
  implementar.
- DEP-3: promedio da 2ª uruguaia sem 2025. Proposta: começar sem
  histórico.
Divergência registrada: os handoffs dos pacotes supõem um país por save,
com "as outras ligas disponíveis só para outro save". O pedido do Murilo
(ligas em paralelo) prevalece (CLAUDE.md, seção 2, ordem de conflito). A
D1 (híbrido) é a forma de caber no save e no celular.

Relatório da etapa M1, catálogo do mundo (24/11/2026)

O que foi feito:
- `scripts/mundo_catalogo.js` lê os 3 pacotes e grava:
  - os 20 snapshots das ligas novas em `server/frozen-catalog/`;
  - o índice `server/frozen-catalog/mundo/mundo.json`: 10 países, 20 ligas
    com regulamento, calendário e moeda, 390 clubes, 305 da 3ª divisão e
    6.822 jogos das fases fixas com data local;
  - os JSON originais em `mundo/fonte/`, sem alteração;
  - 625 escudos em `public/img/teams/mundo/`.
- Servidor: `server/src/mundo.js` e as rotas `/api/career/mundo` (índice
  versionado, gzip ~110 KB) e `/api/career/mundo/elencos/<liga>`. Só
  respondem com `MUNDO_ATIVO=true` (`server/.env.example`). Sem a chave,
  devolvem 404 e nada muda para o jogador.
- Validação: `tests/unit/test_mundo_catalogo.js`, 8 verificações:
  - contagens por liga;
  - IDs únicos e sem colisão com o Brasil;
  - escudos existentes;
  - elencos com 22+ atletas e 2 goleiros, sem atleta repetido;
  - jogos por clube iguais em cada fase (34/38/42/46 nas europeias);
  - clubes B ligados ao clube pai;
  - versão do índice;
  - as rotas.

Decisões tomadas na M1 (para o Murilo conferir):
1. Vínculos duplicados (MUN-03): os 10 atletas listados pelo próprio pacote
   ficam no clube com menos atletas e saem do outro, que continua com 23+
   e 2 goleiros. A lista está em `mundo.json` (`vinculosResolvidos`).
   - Há ~90 homônimos de mesmo nome e idade entre clubes, inclusive com o
     Brasil, que NÃO foram mexidos: sem id de origem comum, podem ser
     pessoas diferentes.
2. Mínimo de elenco: o Everton tem 22 atletas no pacote (o pacote prometia
   23 na América do Sul, que cumpre). O teste exige 22 (11 + 11). O motor
   completa o elenco como já faz hoje.
3. Os jogos das fases que dependem de resultado ficam fora do índice: 333
   jogos de mata-mata, quadrangulares, hexagonais, Intermedio e finais. O
   motor vai gerá-los na M4. O original continua em `mundo/fonte/`.
4. O registro `server/competitions.js` não foi usado: ver o item 2 da M1 em
   `docs/mundo/02_Plano_de_execucao.md`.

Testes: `test_mundo_catalogo` 8/8; rota rápida (`test:fast`) 48/48.

Relatório da etapa M2, relógio do mundo (24/11/2026)

O que foi feito: `public/js/motor/relogio.js` (+ `.d.ts`), módulo puro.
- Semana do mundo = segunda-feira com o ano, a mesma unidade do calendário
  da carreira brasileira.
- Agenda por liga:
  - temporada 1: os jogos com data dos pacotes;
  - temporadas seguintes: as semanas e os dias de cada rodada da temporada
    do pacote, k anos depois, com os confrontos gerados para os clubes do
    save. O padrão é turno e returno, como no Brasil. Formatos com grupos
    passam o próprio gerador (M4).
- Início do save (MUN-06): 4 semanas antes do 1º jogo da liga escolhida.
  As outras ligas jogam até lá, na ordem do relógio (`jogosAntesDe`).
- O calendário brasileiro de hoje é convertido em semanas do relógio sem
  mudar nenhuma rodada.

Testes: `test_motor_relogio` 8/8, com os jogos reais das 20 ligas:
- nenhum jogo perdido e cada jogo na semana da própria data;
- temporadas geradas com um jogo por rodada e nenhum clube com dois jogos
  no mesmo dia;
- sem escorregar o calendário em 12 anos;
- Apertura/Clausura;
- Premier League começando em 20/07/2026 com a América do Sul pré-simulada;
- as 52/53 semanas do Brasil com as rodadas 1–38 intactas.

Observações:
1. Nos pacotes, há 1.517 casos de clube com 2 jogos na mesma semana
   (rodadas de meio de semana, como na Championship). A M6 trata a semana
   com 2 jogos do técnico como a semana de Copa de hoje (`w.c`).
2. Mudança de rota no plano:
   - o relógio só passa a conduzir o avanço de semana no save do mundo,
     na M6;
   - na M2, o Brasil não muda (risco zero para os saves de hoje);
   - os módulos novos ficam em `public/js/motor/` sem subpasta.

Relatório da etapa M3, desempates e fases das ligas europeias (24/11/2026)

O que foi feito (módulos puros, com `.d.ts`):
- `public/js/motor/desempate.js`: classificação pelos perfis do pacote
  (`premier`, `efl`, `spainTwo`/`spainMulti`, `italy`, `germany`,
  `france`).
  - O confronto direto usa a minitabela só dos empatados, refeita para cada
    subgrupo.
  - Os critérios "em posição decisiva" (Premier) só valem quando o empate
    disputa título, acesso, playoff ou queda.
  - Na Alemanha e na França, o confronto direto só conta com os dois jogos
    feitos.
  - O fim da lista (jogo neutro, sorteio) vira sorteio determinístico pela
    chave da temporada. Quando decide algo, volta em `sorteios`, para a tela
    explicar.
- `public/js/motor/fases.js`: o plano de fim de temporada do país, em JSON
  (vai no save), jogado perna a perna no relógio:
  - Championship: playoff de 8 (5×8 e 6×7; o 3º pega o vencedor pior
    colocado; final neutra);
  - Hypermotion: clubes B pulados, com a vaga indo ao próximo elegível;
    semis e final em ida e volta; empate = melhor campanha;
  - Serie A: jogo de título e decisão de queda com pontos iguais;
  - Serie B: 3º direto com +15; playoff 3º–8º; playout com até 4 pontos;
  - Alemanha: 16º × 3º da divisão de baixo, com mando da volta por sorteio
    (ver a nota 2);
  - França: 4º × 5º, o vencedor no 3º, e o sobrevivente × 16º da Ligue 1;
  - barrage da 2ª com o representante da 3ª, quando ele é informado.
  - Resultado: campeão, quem sobe e quem desce de cada divisão. A troca
    efetiva de clubes e o sorteio do catálogo ficam para a M5.

Testes: `test_motor_fases_europa` 11/11, com as regras reais do índice:
- cada evento do critério de aceite 3 da Europa, com placares roteirizados;
- o plano salvo e relido no meio, terminando igual;
- 5 países × 300 temporadas aleatórias: sempre termina, quem sobe = quem
  cai, e clube B nunca sobe.

Notas para o Murilo:
1. "Jogo neutro" (Premier, Espanha e Alemanha no fim da lista de
   desempate) virou sorteio determinístico. É raríssimo, e a tela vai
   dizer que foi sorteio. Os jogos de decisão que o regulamento italiano
   prevê são jogados de verdade.
2. Alemanha: o regulamento dá a volta a quem teve menos descanso. Na
   simulação, o descanso é igual para os dois, então vale o desempate do
   próprio regulamento, que é o sorteio.

Relatório da etapa M4, formatos sul-americanos fiéis (24/11/2026)

O que foi feito: `public/js/motor/formatos.js` (+ `.d.ts`). O plano é a
temporada inteira de cada liga, em JSON (vai no save). As fases que
dependem de resultado são criadas quando a anterior acaba.
- Argentina, 1ª:
  - Apertura e Clausura por zonas, com interzonais;
  - mata-mata dos 8 de cada zona (A1 e B1 só se cruzam na final);
  - tabela anual;
  - 1 queda pela anual e 1 pelo promedio de 3 temporadas, clubes distintos;
  - empate em pontos ou em promedio (fração exata) = jogo de decisão.
- Argentina, 2ª: final dos líderes em campo neutro (1º acesso) e Reducido
  com os pares do regulamento (o perdedor da final entra na 2ª fase) para o
  2º acesso; caem os 2 últimos de cada zona.
- Chile: turno e returno.
  - Na 1ª, caem 15º e 16º.
  - Na 2ª, o campeão sobe e a Liguilla (3×8, 4×7, 5×6; o 2º pega o pior
    vencedor) dá a 2ª vaga; cai o último.
  - Empate em pontos no título ou na queda = decisão.
- Colômbia:
  - 1ª: Apertura com mata-mata dos 8; Clausura com 2 quadrangulares
    (cabeças 1º e 2º, sorteio do resto) e final; caem 2 pelo promedio de 3
    temporadas (só todos contra todos);
  - 2ª: quadrangulares e final nos dois torneios, e os 4 cenários de acesso
    (campeão repetido, os dois no top 2, só um, nenhum: Gran Final e
    repechaje).
- Equador: hexagonais (e o grupo da Sul-Americana) com os pontos da 1ª fase
  carregados. Na B, o clube vinculado é pulado no acesso.
- Uruguai, 1ª:
  - Apertura;
  - Intermedio em 2 grupos (ímpares e pares do Apertura), com final;
  - Clausura;
  - anual das três fases;
  - título: semifinal Apertura × Clausura e final contra o líder da anual;
  - 3 quedas pelo promedio de 2 temporadas.
- Uruguai, 2ª: Competencia com final; sobem 1º e 2º da anual e o vencedor
  do playoff 3º–6º; caem 2 pelo promedio.
- Temporadas seguintes: gerador de confrontos por liga, para o relógio
  (zonas com interzonal na Argentina, turno único por torneio, grupos do
  Competencia).
- Catálogo (`scripts/mundo_catalogo.js`):
  - zonas da Argentina e grupos do Competencia no índice;
  - promedio inicial do histórico do pacote, sem as tabelas repetidas:
    Argentina 2024–25, Colômbia 2024–25 e Uruguai 2025.

Testes: `test_motor_formatos_sa` 8/8.
- As 10 ligas jogam 2026 (pacote) e 2027 (gerada) inteiras, com:
  - acessos e quedas certos;
  - nenhum clube com 2 jogos no mesmo dia;
  - as fases geradas nas pausas entre as fases fixas;
  - tudo dentro do ano.
- Cada caso do critério de aceite 3 da América do Sul.
- Plano relido no meio termina igual.
- Fora da suíte: 400 temporadas aleatórias, sem falha. Apareceram todos os
  jogos de decisão e 3 dos 4 cenários colombianos; o 4º está no teste.

Interpretações de regulamento (para o Murilo conferir):
1. Datas das fases geradas: um jogo a cada 3–4 dias depois da fase
   anterior. Cabem nas pausas reais (o teste confere).
2. Reducido argentino: jogo único com vantagem do melhor colocado nas duas
   primeiras fases, semis em ida e volta e final em ida e volta com
   pênaltis. O pacote remete ao "item 7" do boletim sem detalhar.
3. Liguilla chilena: ida e volta, com vantagem do melhor colocado; na final,
   pênaltis (art. 85 citado, sem os detalhes).
4. Equador: arrastre total (pontos, jogos e gols da 1ª fase).
5. Uruguai, 2ª: a anual soma os grupos do Competencia e a fase regular; a
   final do Competencia fica de fora.
6. Colômbia, 1ª: quadrangular empatado em pontos = vantagem do melhor
   colocado no Clausura. A reclassificação da B soma todos os jogos do ano,
   menos as finais.
7. Primera C colombiana: zero trocas, o padrão do pacote.

Etapa M5, a virada por país (acesso e queda aplicados, clubes B,
catálogo de 3ª divisão, proteção do clube do jogador).

Relatório da etapa M5, virada por país (24/11/2026)

O que foi feito: `public/js/motor/viradapais.js` (+ `.d.ts`), módulo puro.
A virada é uma transação só: confere contagens e conjuntos disjuntos antes
de devolver, e não mexe na entrada.
- Troca entre 1ª e 2ª pelo resultado das fases (Europa) ou dos formatos
  (América do Sul).
- Reposição da 2ª pelo catálogo de 3ª, como a Série D: sorteio
  determinístico (país + ano), sem repetição, entre os elegíveis. Quem cai
  entra no catálogo e quem sobe sai.
- Argentina: metade das vagas pela Primera B Metropolitana e metade pelo
  Federal A.
- Clubes B:
  - nunca na 1ª;
  - se o principal cai para a 2ª onde está o B, o B cai para o catálogo e
    entra mais um;
  - no catálogo, o "condicional" só é elegível com o principal na 1ª da
    temporada nova, e o "bloqueado" (II alemães) nunca;
  - Colômbia: a Primera C (`simulation_only`) fica fora.
- Representante do catálogo no barrage (Alemanha e França), sorteado ao
  montar as fases.
- Proteção do clube do jogador na divisão jogável mais baixa: cai o próximo
  da zona de baixo, e a exceção vai no resumo.
- Zonas da temporada nova (Argentina: quem chega ocupa a vaga de quem saiu),
  grupos sorteados (Competencia uruguaio) e histórico do promedio pela
  janela.

Testes: `test_motor_viradapais` 6/6.
- 3 temporadas encadeadas nos 10 países, com o calendário gerado com os
  clubes do save, as fases ou formatos de verdade e a virada:
  - tamanhos e disjunção certos;
  - o total de clubes conservado entre divisões e catálogo;
  - bloqueado e `simulation_only` nunca entram;
  - mesma seed, mesma virada.
- Cada regra de clube B, os 200 sorteios alemães, a proteção (Inglaterra e
  Uruguai pelo promedio), as zonas argentinas e os circuitos.
- O histórico do promedio pela janela, e a entrada inválida falhando sem
  mexer em nada.

Nota: o destino de quem cai da Primera Nacional (Metropolitana ou Federal
A) não vem no pacote. O clube volta ao catálogo sem circuito e conta em
qualquer um dos dois.

Relatório da etapa M6a, mundo leve (24/11/2026)

A M6 foi dividida em duas:
- M6a: o mundo leve, as ligas fora do país do técnico;
- M6b: a ligação com o save e a carreira do técnico (próxima).

O que foi feito: `public/js/motor/mundoleve.js` (+ `.d.ts`). As 20 ligas
andam semana a semana com as peças M1–M5:
- agenda pelo relógio;
- placar pela mesma conta de gols do motor (`partida.scoreGoals`), com a
  força do clube no nível de gols da liga (`partida.forcaComNivel`), como as
  divisões que o técnico não joga no Brasil;
- Europa: tabela com os desempates e o fim de temporada pelas fases;
- América do Sul: a temporada pelos formatos;
- virada por país.

Detalhes:
- O sorteio de cada jogo é pela chave (liga, temporada, jogo). Salvar e
  reabrir não muda nada.
- Save enxuto:
  - a agenda é derivada do índice e não vai no save;
  - os placares das fases fixas viram uma string (2 caracteres por jogo);
  - a tabela é recalculada a partir dos placares;
  - vão no save as fases geradas, os confrontos, o catálogo alterado, as
    zonas, o histórico do promedio e a força de quem mudou de divisão.
- Força de quem muda de divisão: pela razão do nível das ligas
  (`nivel`/gameplayLevel do pacote), amortecida (expoente 0,5, parâmetro de
  balanceamento).
- Início do save: a pré-temporada da liga escolhida. As ligas que já
  estariam em andamento são pré-simuladas até lá.
- Catálogo do mundo: o índice ganhou o nível e a média de gols de cada
  liga.

Testes: `test_motor_mundoleve` 5/5.
- Início na Premier League com a América do Sul pré-simulada até
  20/07/2026.
- 3 anos de mundo com 3 viradas por país e todas as contagens certas.
- Salvar e reabrir a cada 5 semanas igual a jogar direto.
- Gols por jogo de cada liga a menos de 25% da referência do pacote.

Medições (ambiente de teste), mundo inteiro, 3 anos:
- semana: média 3,9 ms, p95 10,3 ms, pior 16,5 ms;
- parte do mundo no save: 77 KB de JSON e 15 KB comprimida.
- A decisão D1 (híbrido) cabe com folga: o save da carreira brasileira de
  hoje tem ~830 KB de JSON e ~100 KB comprimido.

Próxima etapa: M6b, o save do mundo na carreira. O país do técnico na
simulação completa de hoje e o resto no mundo leve. O Brasil também entra
no mundo leve quando o técnico está fora dele.

Relatório da M6b, passos 1 e 2 (24/11/2026; branch `claude/mundo-m6b`,
empilhada sobre o PR #154, por decisão do Murilo)

M6b-1, divisões do país do save:
- `estado.divisoesDoPais()` no lugar da lista fixa das 3 divisões
  brasileiras: na criação da carreira, na carga, nas divisões e nos
  amistosos (`virada.js`, `carga.js`) e na divisão do clube na negociação
  (`negociacao.js`).
- Sem o campo `divisoes` no save (todos os saves de hoje), continuam as 3
  do Brasil.
- A cascata de acesso do Brasil (`applyPromotionRelegation`) não mudou: o
  save do mundo terá a virada dele (M6b-4).

M6b-2, calendário:
- `estado.rodadasDaTemporada()` no lugar do 38 fixo onde ele é o tamanho
  da temporada: fim da temporada, rodada do técnico, empréstimo de meia
  temporada, notícia de título, demissão no fim do ano.
  - Sem o campo `rodadasLiga`, continua 38.
  - Ficam como estão o calendário do Brasil, o patrocínio por rodada das
    carreiras antigas (sem calendário) e as escalas de evolução do jogador
    (`temporada.js`), que usam 38 como temporada de referência.
- Janela de transferências: a semana do save do mundo traz `j` (janela do
  país pelas datas da FIFA). Sem `j` (Brasil), vale a fase do ano, como
  sempre.
- `public/js/motor/calendariomundo.js` (+ `.d.ts`), módulo puro: monta o
  calendário do save do mundo no formato de hoje, com o ano em cada semana.
  - As rodadas da liga do técnico são numeradas em sequência: Apertura e
    Clausura viram 1–32.
  - A semana com 2 rodadas vira 2 entradas.
  - Os jogos da outra divisão vão para a entrada da semana deles.
- Testes: o carregador dos testes de equivalência (`tests/e2e/_motor_vm.js`)
  aprendeu os dois atalhos.
  - `test_motor_mundo_carreira`: 5/5 (Premier League, Championship com 46
    rodadas e semanas duplas, Argentina 1–32, janela, rodadas).
  - Testes do motor: 39/39. Rota rápida: 54/54.

M6b-3, carreira nova num país do mundo (24/11/2026):
- `public/js/motor/carreiramundo.js` (+ `.d.ts`) cria a carreira num clube
  do índice. Reaproveita a montagem de sempre (`virada.montarCarreira`) e
  troca o que é do Brasil:
  - as 2 divisões do país com simulação completa;
  - calendário, rodadas e janela pelo relógio;
  - sem Copa do Brasil e sem Série D;
  - os outros 9 países no mundo leve (`CAREER.mundoLeve`), pré-simulados
    até a pré-temporada. O mundo leve anda junto com a semana da carreira
    pelo gancho `ganchosMundo.semanaDoMundo`, chamado na virada de semana
    do calendário.
- Mudanças no núcleo, todas sem efeito no Brasil:
  - `montarCarreira` ganhou `extras` (vazio no Brasil);
  - `buildRealPlayer` soma `club.ajusteNivel` (MUN-02; os clubes do Brasil
    não têm o campo);
  - a carga não recria a Copa num save do mundo.
- Força entre ligas (MUN-02, 1ª versão): o overall do jogador ganha
  (nível da liga − 1) × 25. Medido na criação: Premier League 70,6 e
  Championship 64,8 de média.
  - O Brasil fica sem ajuste até a calibração do mercado (M8): é preciso
    pôr a Série A na mesma escala.
- Testes: `test_motor_mundo_carreira` 7/7.
  - Carreira no Arsenal: criação em ~0,15 s; save de 525 KB de JSON
    (56 KB comprimido).
  - 4 rodadas jogadas pela ponte da v2 (semana, partida, pós-jogo,
    gravação), com a Championship jogando pelas datas e o mundo leve na
    mesma semana.
  - Fora da suíte, também jogaram: a Championship (46 rodadas, semanas
    duplas) e a Argentina (save de 907 KB de JSON, o pior caso, com 66
    clubes; o envio vai comprimido).
  - Testes do motor: 39/39. Rota rápida: 54/54.
- Ainda não ligado:
  - a tela (seletor de novo save, M10);
  - a reabertura do save do mundo (carga do índice ao abrir, M6b-4);
  - as fases do técnico (a Argentina ainda joga numa tabela só) e a virada
    do país (M6b-4);
  - a moeda (o caixa ainda sai na escala do Brasil, M7).

M6b-4a, virada do país do técnico na Europa (24/11/2026):
- A virada de temporada de hoje (`virada.advanceSeason`) faz tudo o que já
  fazia (meta, prêmios, reputação, renovação dos elencos, caixa da CPU...).
  No save do mundo, troca só três pontos, todos por ganchos
  (`estado.ganchosMundo`):
  - acesso e queda: `carreiramundo.viradaDoPaisAtivo` no lugar da cascata
    do Brasil;
  - sem Copa do Brasil;
  - calendário, rodadas e tabela da temporada nova pelo relógio
    (`novaTemporadaDoMundo`).
- `viradaDoPaisAtivo`:
  - tabelas finais com os desempates da liga;
  - fim de temporada pelas fases da M3;
  - troca entre divisões e catálogo pela virada da M5, com a proteção do
    clube do técnico;
  - quem chega do catálogo ganha elenco gerado (como a Série D) e quem sai
    para o catálogo sai do save;
  - catálogo, campeões e histórico de viradas guardados na entrada do país
    no mundo leve;
  - mudança de divisão do técnico, com aviso ("Acesso! EFL Championship →
    Premier League.").
- Limite desta etapa: os jogos de fim de temporada do país são simulados
  na hora, inclusive os do técnico. Jogar o playoff ao vivo fica para uma
  etapa seguinte (registrado).
- Defeito achado e corrigido no caminho: o mundo leve aberto em memória
  regravava o catálogo antigo do país depois da virada, e a 2ª virada
  acusava clube repetido. A checagem da transação pegou o problema e agora
  diz quais clubes se repetem.
- Testes:
  - `test_motor_mundo_carreira` 8/8. Novo caso: temporada inteira na
    Championship com o técnico em 1º (sobe para a Premier League, 38
    rodadas, 2027/28, total de clubes conservado), depois em último (volta
    à Championship, 46 rodadas).
  - Fora da suíte: 2 temporadas em cada uma das 10 ligas europeias, sem
    falha. ~1,3 s por temporada; saves entre 650 e 780 KB de JSON.
  - Testes do motor: 39/39. Rota rápida: 54/54.
- Falta na M6b-4: América do Sul (fases do técnico pelo plano dos formatos
  e a virada do país); feito em seguida, ver M6b-4b abaixo.

M6b-4, reabrir o save do mundo (24/11/2026):
- A carga de hoje (`carga.enterAfterAuth`) chama
  `carreiramundo.abrirSaveDoMundo` quando o save é do mundo (gancho
  `ganchosMundo.abrirSave`). Ela carrega o índice (rota
  `/api/career/mundo`, ou o do ambiente) e monta o mundo do motor com as
  divisões gravadas no save, sem buscar times pela rota do Brasil.
- Os módulos do mundo entram no app:
  - `v2.js` importa `carreiramundo.js`, que registra os ganchos;
  - o app shell do service worker (`public/sw.js`) recebe os 8 módulos
    novos, para o modo offline;
  - o carregador dos testes (`tests/e2e/_motor_vm.js`) recebe os módulos
    na ordem de dependência e passa a aceitar `import { a as b }`.
- `fases.js` e `desempate.js` deixaram o `export { ... }` pelo formato de
  exportação dos outros módulos.
- Testes:
  - `test_motor_mundo_carreira` 9/9. Novo caso: o save reaberto mantém a
    liga, as divisões, a rodada e a semana, não recria a Copa e segue
    jogando e gravando.
  - Testes do motor: 39/39. Testes da v2: 47/47. Rota rápida: 54/54.

M6b-4b, América do Sul no país do técnico (24/11/2026):
- Cada liga do país tem o plano da temporada (`formatos.js`), guardado
  compacto em `CAREER.mundo.planos`.
- Os jogos das fases de tabela fixa são os que o motor já joga por rodada,
  na liga do técnico e na outra divisão. O placar chega ao plano por um
  gancho (`ganchosMundo.resultadoDoMundo`), colocado nos dois pontos por
  onde passa todo resultado: `applyResultToStandings` e
  `resolveOtherDivisionsRound`.
- As fases geradas (mata-matas, quadrangulares, hexagonais, Intermedio,
  finais, acesso) são jogadas pela semana, com a mesma conta de gols,
  inclusive as do técnico. A partida ao vivo nessas fases fica para uma
  etapa seguinte, como o playoff europeu.
- Virada: termina o que faltar dos planos e aplica o acesso e a queda do
  regulamento:
  - zonas argentinas novas;
  - grupos do Competencia sorteados;
  - histórico do promedio atualizado;
  - proteção do clube do técnico.
- A tabela do técnico na tela soma as fases de tabela fixa (a "anual"). As
  tabelas por zona, grupo e fase vêm com as telas (M10).
- Rodada de folga do técnico (grupos de 7 do Competencia uruguaio): o motor
  já resolvia a rodada na hora (`resolveRoundInstant`), caminho que o
  Brasil nunca usou. A tela da v2 precisa ser conferida nesse caso (M10).
- Testes:
  - `test_motor_mundo_carreira` 10/10. Caso novo: temporada inteira na Liga
    Profesional (15 jogos de mata-mata do Apertura, 480 placares de zonas no
    plano), virada com 2 quedas distintas, zonas 15/15 e 18/18, histórico de
    2026 no promedio; Segunda uruguaia com folga.
  - Fora da suíte: 2 temporadas em cada uma das 10 ligas sul-americanas,
    sem falha, ~2 s por temporada, com o técnico subindo e caindo (Chile,
    Colômbia, Uruguai).
  - Testes do motor: 39/39. Rota rápida: 54/54.

M6b-5b, o Brasil no mundo leve (24/11/2026):
- Índice do mundo (`scripts/mundo_catalogo.js`): ganhou o Brasil.
  - Séries A, B e C do catálogo congelado, com a força calculada pela mesma
    função da carreira (`carga.calibrateStrengths`, importada pelo script,
    sem segunda implementação) e a média de gols da liga.
  - A Série D do jogo (`js/data.js`).
- Mundo leve (`mundoleve.js`): o Brasil joga quando o técnico está fora
  dele.
  - Calendário pela regra da carreira (segundas do ano, rodadas 1–38 nas
    semanas de "temporada") e turno e returno de
    `calendario.generateAllRounds`.
  - Tabelas pelos critérios do Brasileirão (`tabela.sortRows`).
  - Virada pela cascata da carreira (`temporada.promotionRelegation`):
    perdão da tradição, 4 da Série D por sorteio e força de quem muda de
    divisão.
- Carreira no Brasil com o mundo (M6b-5a): o Brasil fica de fora do mundo
  leve (`ativos: ["BR"]`).
- Testes:
  - `test_motor_mundoleve` 6/6. Os 3 anos de mundo agora incluem o Brasil
    (3 viradas, 20/20/20 clubes, Série D conservada, 4 sobem e 4 descem por
    fronteira). A parte do mundo no save foi a 82 KB de JSON e 16 KB
    comprimida.
  - `test_motor_mundo_carreira` 11/11. Testes do motor: 39/39. Rota rápida:
    54/54.
  - Fora da suíte: 2 temporadas na Premier League com o Brasil jogando no
    mundo leve (2 viradas, campeões registrados).
- Com isso, a M6b está completa. Ficam registrados para as etapas
  seguintes:
  - jogar ao vivo os playoffs e as fases geradas do técnico;
  - os elencos dos clubes de fora do país do técnico, para o mercado (M8);
  - a moeda (M7). Testes da v2: 47/47.
    `test_v2_venda_disponivel` falhou uma vez em paralelo, passou 2/2
    sozinho e 47/47 numa segunda rodada (instável, sem relação com o
    mundo).
- Risco: o save argentino chega a ~1,1 MB de JSON. Ele vai comprimido
  (~120 KB) desde a D6. Um navegador sem `CompressionStream` (Safari
  anterior ao 16.4) manda o JSON cru, que passa do limite de 1 MB do
  servidor. Proposta: tratar na M7/M10 (podar o save do mundo ou recusar o
  mundo nesses navegadores).

⸻

FASE1-ESC — Fase 1: escalação e orientação da comissão técnica

Status: APROVADO (Murilo, 12/11/2026, "Aprovado" sobre a recomendação
abaixo; PR #105). Decisões:
1) REVISTA pelo Murilo (12/11): "Escalação incompleta e sem goleiro titular
   deve bloquear início do jogo". Implementação aprovada por ele em 12/11
   ("Continue", em resposta ao pedido de aprovação desta versão). Escopo escolhido por ele: qualquer
   pendência dos 11 titulares + 11 reservas (inclui banco de save antigo e
   banco sem goleiro) mais goleiro disponível entre os titulares. No
   Pré-jogo: aviso com o que falta e "Completar automaticamente".
   - Motor: `escalacao.bloqueioInicio` (liga, perna da Copa e amistoso
     recusam com motivo "escalacao"); `escalacao.completarEscalacao` e o
     comando `completarEscalacao` da ponte (corrige só as vagas com
     problema; nunca inventa atleta; falha de gravação devolve a escalação
     de antes). Nova pendência "sem-goleiro-titular".
   - v2: Pré-jogo troca "Iniciar partida" por "Completar automaticamente"
     enquanto houver pendência; a Partida (amistoso e perna da Copa)
     mostra o mesmo bloqueio com as duas ações.
   - Efeito no jogo: lesão, suspensão ou venda de quem está na escalação
     passa a exigir correção antes do próximo jogo (antes o time entrava
     com força reduzida).
   - Validação: motor 21/21 (`test_motor_escalacao`, +7 casos),
     equivalência `test_motor_jogo` 3/3 (o roteiro completa a escalação
     nos dois mundos antes de cada início), v2 121/121, `test_v2_esc`
     item 7 (Pré-jogo bloqueado e completado) e `test_v2_tabela_partida`
     item 4 (perna da Copa bloqueada no pós-jogo, completada na Partida,
     pós-jogo até o fim). Contraprova: sem o bloqueio, o item 7 falha.
     Suíte completa 210/211; a falha (`test_botoes_rodape`, tela antiga,
     espera fixa de 150 ms) passou 2/2 sozinha e não passa pelo início
     da partida do motor.
   - Ponto de atenção: com menos de 22 jogadores disponíveis (principal
     + base), "Completar" não resolve tudo e o jogo fica bloqueado até
     contratar ou recuperar alguém. A tela explica isso.
2) Revisão da escalação, não do save inteiro.
3) Aceite em modo avião fica para a OFFLINE-001.
Origem: documento do Murilo (12/11/2026), guardado sem alteração em
`docs/carreira-v2/fase1/01_Requisitos_Escalacao.md` (ESC-01 a ESC-05 e
aceite). A especificação é esse documento; abaixo, só o que o PM
acrescenta.
Prioridade: 1ª das frentes novas (decisão do Murilo, 12/11: Fase 1 →
Série D → Offline).

Leitura do PM (o que já existe e o que falta, conferido no código de
`main` em 12/11):
- "Orientação lateral" = a sugestão de escalação da comissão técnica
  (aba lateral no Início, Escalação e Pré-jogo; `comissaoAplicar` em
  `public/js/motor/ponte.js`). Hoje ela faz a própria troca, separada da
  troca manual da v2 (`applyLineupChange` em
  `carreira-v2/src/domain/lineup.ts`). ESC pede uma operação só.
- A escalação automática (`autoLineup`, `motor/virada.js`) já monta 11
  titulares + banco de 11 com goleiro (`MAX_BENCH = 11`). Falta garantir
  isso nas trocas manuais e na orientação (ESC-01/03), a recomposição com
  confirmação (ESC-03), o modo de revisão para save antigo com banco menor
  (ESC-04) e a gravação transacional com toque duplo/falha (ESC-02/04).
- Regra do jogo nova vai para `public/js/motor/` com teste; a tela, para
  `carreira-v2/` (CLAUDE.md, seção 0).
- "Reabrir em modo avião" (aceite 1) depende do Offline: até lá, o aceite
  confere reabrir o jogo (motor recarregado do servidor). Registrado como
  pendência do aceite, a fechar quando o Offline existir.

Entrega: PR próprio, relatório nesta seção e status REVISÃO DO PM
NECESSÁRIA; o merge espera a aprovação do Murilo.

Relatório de implementação (12/11/2026)

O que foi feito:
- Motor: novo módulo puro `public/js/motor/escalacao.js` (+ `.d.ts`), sem
  ler CAREER, tela ou rede. Funções:
  - `validarEscalacao`: as pendências da escalação confirmada (11
    titulares, 11 reservas, sem repetição, do elenco, disponíveis, com
    goleiro disponível no banco);
  - `trocar`: a troca titular–reserva da ESC-02, com conferência de quem
    estava na vaga; inclui a vaga vazia do banco, só para quem está fora
    da escalação;
  - `recomposicaoGoleiro` e `aplicarRecomposicao`: a ESC-03; o candidato é
    sempre um goleiro disponível de fora da escalação, nunca inventado;
  - `trocarComRecomposicao`: a confirmação conjunta.
- Uma operação só (pedido central da ESC):
  - a troca manual da v2 (`carreira-v2/src/domain/lineup.ts`, que importa
    o módulo no build) e a orientação da comissão técnica
    (`comissaoEscalacao`/`comissaoAplicar` em `motor/ponte.js`) usam a
    mesma `trocarComRecomposicao`;
  - a sugestão da comissão já traz a recomposição quando precisa ("… · X no
    banco no lugar de Y"), aplicada no mesmo toque;
  - sem goleiro para recompor, a comissão não sugere a troca e explica.
- ESC-04, falha de escrita: na comissão, a escalação confirmada volta
  inteira se a gravação falhar. Na v2, a troca já é "relê → aplica →
  grava", e na falha nada muda.
- v2, tela:
  - "Quem entra?" abre a folha "Manter um goleiro no banco" quando a troca
    tiraria o goleiro do banco (as duas trocas numa gravação) e mostra o
    bloqueio com o motivo;
  - a Escalação mostra "Revise a escalação" com as pendências (modo de
    revisão do save antigo) e as vagas vazias do banco ("Vaga no banco").
- Defeito achado e corrigido: na v2, dois toques no mesmo instante em
  "Confirmar troca" passavam os dois (a trava era estado React, que só
  vale depois do render). As duas gravações disputavam e a tela travava.
  Agora a trava é síncrona. O teste novo do aceite 3 achou o defeito.

Arquivos:
- Novos:
  - `public/js/motor/escalacao.js` e `escalacao.d.ts`;
  - `tests/unit/test_motor_escalacao.js` (14 casos do aceite);
  - `tests/e2e/test_v2_esc.js` (aceites 1 a 3 e a comissão, pelas telas e pelo motor da v2).
- Alterados:
  - `public/js/motor/ponte.js` (comissão);
  - `carreira-v2/src/domain/lineup.ts`, `adapters/gateways.ts`, `App.tsx`,
    `screens/Substitute.tsx`, `screens/Lineup.tsx`, `screens/lineup.css` e
    `domain/lineup.test.ts` (+4 casos);
  - `public/sw.js` (o módulo novo no app shell);
  - `tests/e2e/_motor_vm.js` e `_v2_carreira.js` (o módulo novo nas listas);
  - `tests/unit/test_motor_ponte.js` (o token "desfazer" da comissão, que
    mudou de formato de propósito, não entra na comparação);
  - `tests/e2e/test_v2_escalacao.js` (mensagem do item 6 mais detalhada);
  - build da v2.

Testes:
- motor 14/14;
- v2 120/120, com tipos e build;
- `test_v2_esc` (6 verificações);
- testes do motor, incluindo a equivalência da ponte em 30 mundos;
- suíte completa (com o Postgres temporário): 211/211.
- Contraprova: com a recomposição desligada no motor, 4 casos do motor e 2
  da v2 falham.

Divergências e decisões para o Murilo:
1. "O jogo só confirma a lista válida" (ESC-03).
   - Implementado: a troca que quebraria uma escalação válida não é
     gravada sem a recomposição.
   - Em revisão (save antigo, lesão nova), a edição pode gravar com
     pendência visível, como o próprio texto permite.
   - NÃO foi implementado bloquear o início da partida enquanto houver
     pendência. Isso muda a regra do jogo de hoje: o pré-jogo aceita a
     escalação como está.
   - Decisão sua: bloquear o início (com uma ação "completar
     automaticamente") ou manter como está.
2. "Revisão do save ao confirmar" (ESC-01).
   - Implementado como revisão da ESCALAÇÃO: quem estava em cada vaga mais a
     revalidação completa sobre o save relido do servidor. Não é o
     carimbo do save inteiro.
   - Motivo: assim uma mudança em outra parte do save (por exemplo, uma
     notícia lida) não invalida a troca.
   - Se preferir o save inteiro, é uma linha.
3. Aceite 1, "após reabrir em modo avião": depende da OFFLINE-001. Hoje o
   teste reabre o jogo (o motor recarrega do servidor) e confere as
   contagens. Fica pendente até existir o modo offline.

Riscos: baixos. A escalação automática (`autoLineup`) não mudou. O que
muda é a troca manual e a da comissão, cobertas pelos testes acima.

Observação de teste:
- Uma execução de `test_v2_escalacao` falhou uma vez no item 6 (formação),
  em paralelo com o teste novo.
- Não reproduziu em 6 execuções seguintes, sozinho e em paralelo.
- A mensagem do item agora mostra as duas escalações, para a causa
  aparecer se voltar.

Recomendação: aprovar com as decisões 1 e 2 acima.

⸻

V2-ANTIGA-01 — Dois recursos da tela antiga trazidos para a v2

Status: APROVADO. A demanda foi aprovada pelo Murilo em 12/11/2026
("1. Sim! 2. Sim", sobre as diferenças achadas no lote L3 de testes,
docs/carreira-v2/ENTREGA_TESTES_L3.md), e a implementação em 12/11
("Aprovado"). Mergeado no PR #109.
1. Nome do jogador nos lances da partida.
   - Na partida encerrada ("Ver lances"), o nome do jogador do lance (gol,
     cartão, lesão) é link.
   - O seu jogador abre a ficha; o do adversário, o perfil no Mercado
     ("Conheça seu reforço.", com "Fazer proposta").
   - Passa pela confirmação de saída do Resultado ("Sair e ver …"), porque
     sair pode pular o pós-jogo, como tocar num clube na Tabela.
   - Com a partida ao vivo, os nomes ficam como texto: sair simularia o
     resto do jogo.
   - Motor: os lances que vão para a v2 passam a levar `jogadorId` e
     `assistenciaId` (campos novos; o resto igual).
2. Faixa de potencial no Elenco.
   - A linha de cada jovem da base mostra "pot. …" (a mesma faixa do
     olheiro da ficha), também no texto lido pelo leitor de tela.
Testes: domínio da v2 +2 casos (123/123); motor ponte 3/3, jogo 3/3,
hospedeiro 4/4, ao vivo 3/3; e2e novo `test_v2_nomes_lances` (3/3) e os
testes da partida, do Elenco, de foco e de sistema (10/10).

⸻

FASE1-MER — Fase 1: mercado, empréstimos e contratação

Status: APROVADO (Murilo, 13/11/2026, "APROVADO"; PR #110). Balanceamento
mantido como calibrado (Murilo, 13/11: "Pode manter o balanceamento").
Plano: `docs/carreira-v2/fase1/PLANO_MER.md`.
Calibração: `docs/carreira-v2/fase1/CALIBRACAO_MER.md`. Três pontos de
balanceamento ficaram para decisão do PM e não foram alterados:
- empréstimo de rotação muito binário;
- valor de mercado raramente fecha de primeira;
- força da promessa de titularidade.
Entregue:
- motor: `motor/negociacao.js`. O clube vendedor tem reserva nova (papel,
  cobertura, reposição, fim de janela). O atleta decide salário, papel e
  duração, com motivo. Empréstimo avaliado dos dois lados. Sorteio com
  chave, operação com id (MER-07). Promessa cobrando a moral na temporada
  da contratação.
- v2:
  - Elenco > Contratar jogador;
  - lista do Mercado preservada;
  - "Faça sua oferta." com salário, papel, duração e resumo;
  - negociação com motivo e ações (Aceitar salário pedido, Fazer nova
    proposta, Dispensar);
  - empréstimo com "Aceitar N% do salário".
- testes:
  - novos: `test_motor_mer`, `test_motor_mer_integracao`, `test_v2_mer`
    e o domínio da v2;
  - equivalência ajustada só no que mudou de propósito;
  - script `tests/unit/calibracao_mer.js`.
- defeitos achados no caminho e corrigidos:
  - id de proposta podia repetir no mesmo milissegundo;
  - o Link da v2 descartava um onClick próprio (a navegação virava recarga);
  - o salário pedido podia arredondar para baixo do oferecido. Decisões do Murilo (13/11):
1) a proposta leva salário, papel prometido e duração, e o atleta decide
   junto com o clube;
2) decisões determinísticas (MER-06);
3) a promessa de papel vale já nesta fase: deixar no banco quem foi
   prometido titular derruba a moral e pode gerar pedido de saída;
4) entrega num PR só.
Origem: `docs/carreira-v2/fase1/02_Requisitos_Mercado.md` (MER-01 a
MER-07 e matriz de aceite), sem alteração.
Ordem: antes de mexer nas regras do mercado, o lote L3 do plano
`docs/carreira-v2/PLANO_TESTES_TELA_ANTIGA.md` (os 22 testes de mercado
saem da tela antiga), para as regras novas já nascerem com teste.
Leitura do PM: o motor já tem IA de mercado, avaliação, propostas,
empréstimo e parcelamento (`motor/mercado.js`, `motor/clube.js`); MER
evolui o que existe (CLAUDE.md, seções 5 e 21), com calibração
registrada (MER-06).

⸻

SERIED-001 — Catálogo da Série D e integração com a Copa do Brasil

Status: APROVADO (Murilo, 13/11/2026, "Aprovado"; PR #111). Os 20 escudos de
uso restrito ficam no jogo (Murilo, 13/11: "Ficam no jogo").
Plano: `docs/carreira-v2/serie-d/PLANO_SERIED.md` (seção 7: decisões e relatório).
Decisões do Murilo (13/11):
1) ABC, Retrô, CSA e Tombense continuam na Série C;
2) Copa com a D: preliminar em jogo único na rodada 1;
3) escudos: revista em 13/11 para "Faça uma cópia local das logos obtidas
   na Wikipédia. Para que o jogo funcione offline". Feito:
   - os 40 escudos estão em `public/img/teams/` e no pré-carregamento do
     service worker;
   - a origem está em `docs/carreira-v2/serie-d/escudos_origem.json`;
   - atenção: 20 dos 40 vêm da Wikipédia em português, onde são de uso
     restrito (fair use), e precisam de decisão do PM antes de distribuir;
4) só carreiras novas recebem o catálogo.
Origem: `docs/carreira-v2/serie-d/03_Catalogo_e_Integracao.md` e o
catálogo `serie_d_40_clubes.json`/`.csv` (40 clubes, edição 2026), sem
alteração.
Leitura do PM: hoje a Série D é um conjunto de 20 clubes de exemplo
(`DEMO_TEAMS_SERIE_D` em `public/js/data.js`, `serieDPool` na virada,
`motor/virada.js`). O catálogo novo substitui esse conjunto. Os escudos
estão "pendente" em todos os 40 registros: pela regra do próprio
documento, a integração só fica completa com cada escudo verificado em
fonte oficial e empacotado localmente.

⸻

ESCUDOS-001 — elencos reais, escudos locais e escudo original

Status: APROVADO (Murilo, 14/11, "Aprovado"; PR #115).
Plano e relatório: `docs/carreira-v2/escudos/PLANO_ESCUDOS.md`.
Origem: relato do Murilo (13/11): elencos falsos, escudos que não carregam
e escudos em negativo.
Decisões do Murilo (13/11):
1) dados reais nas 3 divisões: o Murilo configura a produção
   (DATA_PROVIDER=frozen, ENABLED_COMPETITIONS=serie_b,serie_c,
   LIVE_SEASON=2026); passos na seção 4 do plano;
2) cópia local dos escudos das Séries A, B e C;
3) escudo original sobre chapinha clara (sem negativo).
Pendente com o Murilo: configurar as variáveis na produção.
Decisão do Murilo (14/11) sobre a licença dos escudos de uso restrito
(Séries A–D): "Manter todos" — ficam no jogo, sem nova decisão antes da loja.

⸻

NOTICIAS-RODADA — toda rodada gera notícias

Status: APROVADO (Murilo, 16/11, "Pode fazer o merge"; PR #129).
Pedido do Murilo (15/11): "As notícias precisam atualizar após todos os
jogos." Decisão (16/11): "Notícia de toda rodada" — mesmo sem fato marcante,
a rodada gera notícias (o resultado do seu jogo e um resumo). Copa, outras
divisões e a tela não foram pedidos.
Hoje: `generateRoundNews` (fechamento da rodada) só tinha manchete de fato
marcante (líder, goleada, zebra, empate defendido, lanterna, jejum); sem
nenhum, saía "Rodada N não teve grandes surpresas".
Regras: a cada rodada, (1) a notícia do seu jogo, primeiro ("X vence Y por
2 x 1 em casa", "perde para", "empata com", do seu ponto de vista); (2) as
manchetes de sempre (até 6); (3) o resumo, por último ("Rodada N: G gols em
J jogos; maior vitória: …; Z lidera com P pontos"). O "sem surpresas" saiu.
Etiquetas na v2: "Seu jogo" e "Resumo da rodada".
Relatório (16/11): `motor/registro.js` (`noticiaDoSeuJogo`,
`resumoDaRodada`); `carreira-v2/src/domain/week.ts` (etiquetas). Testes:
`tests/unit/test_motor_noticias_rodada.js` (4); `test_noticias_rodada` item 7
e `test_portal_noticias_premiacoes` item 2 passam a esperar o resumo;
`test_motor_registro` desconta as notícias novas na comparação com a cópia
congelada. Contraprovas (sem o seu jogo, sem o resumo, placar do ponto de
vista errado) falham o teste.

⸻

CONSELHO-INTERVALO — a comissão opina no intervalo

Status: APROVADO (Murilo, 16/11, "Pode fazer o merge"; PR #130).
Pedido do Murilo (16/11): "O assistente deve opinar no intervalo. Sugerir
mudanças táticas, alterações e dicas sobre o time."
Decisões do Murilo (16/11): quem opina é a comissão técnica, se contratada
(sem ela, a Pausa do intervalo convida a contratar); cobre tática pelo
placar, cansaço e cartões, desempenho do 1º tempo e formação; conselho com
mudança se aplica com um toque.
Regras (motor/conselho.js):
- Tática pelo placar: perdendo → "Partir para cima" (ritmo 4, pressão 4,
  linha 4); ganhando → "Segurar o resultado" (ritmo 2, pressão 3, linha 2);
  empate → "Seguir o plano" (sem mudança).
- Cansaço e cartões: o titular em mais risco (amarelo no jogo, condição
  abaixo de 60%) sai para o melhor reserva da mesma posição no banco; gasta
  1 substituição; sem substituição ou sem reserva da posição, explica.
- Desempenho: leitura das estatísticas do 1º tempo (finalizações, no gol,
  posse) — só texto.
- Formação: com os mesmos 11 em campo, cada um na sua posição, a formação
  que rende pelo menos 5% mais (gols a favor/contra) contra o adversário;
  aplicar troca o esquema (com a perda de efetividade de sempre).
- Aplicar confere que o conselho ainda vale (chave); se o time mudou, mostra
  o conselho atualizado. Só no intervalo.
Etapa do loop: Match (intervalo).
Relatório (16/11): `motor/conselho.js` (novo), comandos `conselhoIntervalo`
e `aplicarConselho` (`motor/jogo.js`); v2: seção "A comissão no intervalo"
na Pausa do intervalo (`screens/Match.tsx`, `match.css`); teste
`test_v2_conselho_intervalo` (6 itens: sem comissão convida a contratar;
com comissão, perdendo e com um cansado, os 4 conselhos; aplicar a tática;
aplicar o cansaço; o amarelo passa à frente do cansaço; 2º tempo e 360 px).
Contraprovas (opinar sem comissão, aplicar a tática sem mudar os eixos,
amarelo pesando menos, aplicar o cansaço sem substituir) falham o teste.
Depende da PAUSA-EVENTO (mesma tela da Pausa): branch montada sobre ela.

⸻

PAUSA-EVENTO — lesão ou expulsão sua para a partida e abre a Pausa

Status: APROVADO (Murilo, 16/11, "Pode fazer o merge"; PR #128).
Pedido do Murilo (15/11): "Quando um jogador se lesiona ou é expulso o jogo
deve pausar e abrir as mesmas opções de quando o jogo é pausado manualmente."
Decisões do Murilo (15/11): só jogador do seu time; a Pausa mostra o motivo.
Regras: no fim do bloco de 15', se um jogador seu se lesionou ou foi expulso,
a partida para como na pausa manual e a v2 abre a Pausa sozinha (uma vez por
parada), com o título "Jogo parado" e uma linha por lance ("Fulano foi
expulso (30’)"); as opções são as mesmas (Revisar time, Substituir, Ajustar
tática, Lances, Retomar). No intervalo, a Pausa do intervalo mostra o motivo.
Não para no último bloco (o jogo acaba) nem em "Pular para o fim". Retomar
ou pausar à mão tira o motivo. Lesão/expulsão do adversário só aparece nos
lances.
Relatório (16/11):
- Motor: `jogo.js` (`resolveLiveChunk` marca a parada e guarda
  `lm.pausaMotivo`; retomar/continuar o intervalo/pausar à mão apagam);
  `carga.js` (`ponteEstado` devolve `paradaPor`). `lm.pararEmEvento ===
  false` desliga a regra: só os testes de equivalência com as cópias
  congeladas (`test_motor_jogo`, `test_motor_aovivo`) usam.
- v2: `domain/match.ts` (`stoppageOf`), `screens/Match.tsx` (abre a Pausa
  sozinha e mostra a faixa), `match.css` (`.pz-stop`).
- Testes: `test_v2_pausa_evento` (5 itens: pausa manual sem faixa, parada
  com a Pausa aberta sozinha e só os seus, retomar limpa, Pular para o fim
  não para, 360 px) e `match.test.ts`. Contraprovas (não parar, contar o
  adversário, parar no Pular para o fim, retomar sem limpar) falham o teste.
- Efeito nos testes antigos: a partida agora para sozinha às vezes. Os testes
  que acompanham a partida andando (`test_v2_resultado`, `test_v2_pausa`,
  `test_v2_partida`, `test_v2_ajustes`, `test_v2_foco`, `test_v2_offline`)
  retomam essas paradas pelo ajudante `retomarParadasAutomaticas`
  (`_v2_carreira.js`): 4 rodadas seguidas, 24/24.

⸻

EMPRESTIMO-DISPONIVEL — "Disponível para empréstimo" e filtro no Mercado

Status: APROVADO (Murilo, 15/11, "Aprovado").
Pedido do Murilo (15/11): "Criar a opção 'Disponível para empréstimos' onde
os clubes podem colocar os jogadores que precisam de minutagem. Criar filtro
em mercado com a opção 'Disponível para empréstimo'."
Hoje: dá para pedir empréstimo de jogador da CPU (`avaliarPedidoDeEmprestimo`,
pelo papel na origem, cobertura e % do salário) e emprestar um seu
("Emprestar" acha um interessado). Não há marca de disponibilidade nem filtro.
O jogo não registra minutos jogados dos jogadores da CPU.
Decisões do Murilo (15/11):
1) a CPU marca sozinha e o técnico marca os dele;
2) critério da CPU: reserva no próprio elenco (a regra de papel do mercado),
   com a posição coberta sem ele; na lista, jovens até 23 anos primeiro;
3) a marca facilita e barateia: o clube da CPU aceita emprestar se o
   jogador for titular ou rotação no seu time, já a partir de 50% do
   salário; recusa se ele ficar reserva com você;
4) jogador seu marcado recebe propostas de empréstimo da CPU na janela, e
   você aceita ou recusa.
Regras (spec):
- CPU: calculado na hora, sem guardar no save (`mercado.precisaDeMinutos`):
  papel "reserva" no clube, posição com a cobertura mínima sem ele, sem estar
  emprestado.
- Pedido de empréstimo de jogador disponível: titular ou rotação no seu time
  e ≥ 50% do salário → aceita; reserva no seu time → recusa ("ele precisa de
  minutos"). A cláusula, a duração, o teto e a janela seguem a regra de hoje.
- Seu jogador: `loanListed` no jogador (só elenco principal). Na janela, a
  cada rodada (sorteio com chave), um clube da CPU em que ele seria titular
  ou rotação pode mandar proposta (até 2 abertas por jogador): temporada
  inteira, taxa igual à do "Emprestar" (10% do valor). Aceitar empresta
  (mesmo fechamento do "Emprestar"); recusar descarta. Fechada a janela, as
  propostas abertas caem. Sair do elenco, ir para a base ou tirar a marca
  descarta as propostas. O mínimo de 14 no elenco principal vale.
- v2: filtro "Disponível para empréstimo" no Mercado (e a marca na linha);
  no Perfil do jogador, o interruptor "Disponível para empréstimo"; no
  Mercado, "Meus jogadores para empréstimo" com as propostas (Aceitar ou
  Recusar).
- Etapa do loop: Market / Management.
Critérios de aceite:
1) O filtro mostra só jogadores da CPU disponíveis (reservas com a posição
   coberta), jovens até 23 anos primeiro.
2) Pedir um disponível que seria titular ou rotação no seu time, a 50%:
   aceito. Que seria reserva: recusado com o motivo.
3) Seu jogador marcado recebe proposta na janela; aceitar empresta e cobra
   a taxa; recusar descarta; fora da janela, nenhuma.
4) Tirar a marca, vender, emprestar por outro caminho ou mandar para a base
   descarta as propostas; save antigo abre sem marca nem propostas.
Anti-exploit: só durante a janela; até 2 propostas por jogador; sorteio
com chave (recarregar não muda o resultado); taxa igual à do Emprestar.
Relatório (15/11):
- Motor: `mercado.js` (`precisaDeMinutos`; `avaliacaoEmprestimo` com
  `ctx.disponivel`), `negociacao.js` (passa a marca ao avaliar o pedido),
  `semana.js` (`resolveLoanListingsRound`, propostas na janela, chamada na
  semana sem jogo e em `fechamento.js` na rodada), `clube.js`
  (`setLoanListed`, `acceptLoanOfferIn`, `rejectLoanOfferIn`), `ponte.js`
  (`disponivelEmprestimo`, `aceitarPropostaEmprestimo`,
  `recusarPropostaEmprestimo`; `mercado()` devolve `disponiveisEmprestimo`).
  Save: `loanListed` no jogador e `loanOffersIn` na carreira, só quando
  usados; save antigo abre sem nada.
- Ajuste achado nos testes: quem já recusa empréstimo pela regra de sempre
  (`isLoanOutRefused`, jogador importante demais) não pode ser marcado
  (mensagem); se passar a recusar depois de marcado, o "Aceitar" explica.
- v2: filtro "Disponibilidade" (Todos / Disponível para empréstimo) e a
  marca na linha do Mercado; "Meus jogadores para empréstimo" no Mercado
  (`/mercado/emprestimos`, Aceitar/Recusar/Tirar da lista); interruptor na
  ficha ("A temporada em números"); aviso na tela de pedir empréstimo. A
  tela "A temporada em números" passou a mostrar o erro das ações.
- Mudança de comportamento (decisão 3): pedir um reserva disponível que
  ficaria reserva no seu time agora é recusado. `test_loans`,
  `test_loan_advanced` e `test_v2_mercado` pediam justamente esse caso e
  passaram a pedir um disponível que seria titular ou rotação aqui.
- Testes: `tests/unit/test_motor_emprestimo_disponivel.js` (7),
  `market.test.ts` (filtro e ordem) e `test_v2_emprestimo_disponivel` (9
  itens, critérios 1 a 4 e 360 px). Contraprovas (precisaDeMinutos sempre
  falso, marca sem efeito na avaliação, até 3 propostas, propostas fora da
  janela, marcar quem recusa, sem a ordem dos jovens) falham os testes.

⸻

TETO-CAIXA — o técnico aumenta o teto salarial com dinheiro do caixa

Status: APROVADO (Murilo, 15/11, "Aprovado pode mergear"; PR #126).
Pedido do Murilo (15/11): "Quando tiver dinheiro em caixa o técnico deve ter
autonomia para aumentar o valor em salários e com isso diminuir o valor para
transferências. Esse cálculo deve considerar que cada real ampliado em
salários equivale a 12x que deve ser retirado do orçamento para
transferências."
Hoje: o teto salarial (`finances.wageCap`, mensal) barra contratar, renovar,
promover e pegar emprestado; as compras saem do caixa (`finances.cash`); não
existe verba de transferências separada. Só a diretoria ("Pedir mais
orçamento", com espera de 4 rodadas) aumenta o teto no meio da temporada. Na
virada, o teto é recalculado (folha × 1,35, `motor/virada.js`).
Decisões do Murilo (15/11):
1) os 12× saem do caixa (não se cria verba nova);
2) dá para desfazer só a folga não usada, devolvendo 12× o que baixar;
3) o aumento vale até a virada: o teto da temporada nova é recalculado como
   hoje e o dinheiro reservado não volta;
4) caixa mínimo: depois da troca, o caixa não pode ficar abaixo de 1 mês de
   folha.
Regras (spec):
- Aumentar o teto em X (R$ por mês, X > 0, múltiplo de R$ 1 mil): sai 12·X do
  caixa na hora; só se caixa − 12·X ≥ folha mensal atual. Lançamento no
  extrato: "Reserva para salários (teto +R$ X/mês)", −12·X.
- Devolver Y (Y > 0, múltiplo de R$ 1 mil): só até o que o técnico aumentou
  nesta temporada e sem o teto ficar abaixo da folha atual; volta 12·Y ao
  caixa, com lançamento no extrato. Aumentar e devolver não dá lucro.
- O aumento da diretoria não entra na conta do que pode ser devolvido.
- Virada: o reservado da temporada zera, sem devolver dinheiro.
- Save: campo novo `finances.wageCapBought`, gravado só quando o técnico
  usa o ajuste (e zerado na virada); ausente vale 0, então save antigo
  abre sem migração.
- CPU: não usa (o orçamento dos clubes da CPU é calculado à parte).
- Tela (v2): "Ajustar teto salarial", aberta pelas Finanças e pela tela de
  orçamento da Diretoria; mostra teto, folha, caixa e o caixa mínimo; escolhe
  o valor em passos de R$ 1 mil, com a prévia de quanto sai (ou volta) do
  caixa e o novo teto; motivo claro quando não pode.
- Etapa do loop: gestão (Market / Management), qualquer momento da temporada.
Critérios de aceite:
1) Aumentar X tira exatamente 12·X do caixa, soma X ao teto e lança no
   extrato; o teto novo libera contratar/renovar até ele.
2) Sem caixa (caixa − 12·X < folha), recusa com o motivo, e nada muda.
3) Devolver Y ≤ reservado e sem ficar abaixo da folha: volta 12·Y; acima
   disso, recusa com o motivo.
4) Na virada, o teto é recalculado como hoje e o reservado zera.
5) Save antigo abre com reservado 0.
6) A tela da v2 mostra a prévia antes de confirmar, e o resultado depois.
Anti-exploit: devolver só o que foi reservado na temporada, 12× nos dois
sentidos (sem ganho), nada volta na virada, caixa mínimo de 1 mês de folha.
Relatório (15/11):
- Motor: `financas.js` (`wageCapTrade`, `wageCapTradeLimits`,
  `WAGE_CAP_CASH_MULT = 12`, passo de R$ 1 mil; função pura); `ponte.js`
  (comandos `tetoSalarial` e `ajustarTeto`, lançamento "Reserva para
  salários" no extrato, tipo `salario`); `virada.js` (zera o reservado);
  save antigo: o campo ausente vale 0 (sem preenchimento ao carregar, para
  o save em memória continuar igual ao do servidor; ver `test_save_limit_001`).
- v2: tela "Ajuste o teto." em `/financas/teto` (`More.tsx`,
  `WageCapScreen`), com a prévia em `domain/wagecap.ts`; link nas
  Finanças e na tela de orçamento da Diretoria.
- Testes: `tests/unit/test_motor_teto.js` (8), `wagecap.test.ts` (5) e
  `test_v2_teto_caixa` (8 itens, critérios 1 a 6, save antigo e 360 px).
  Contraprovas: multiplicador 11, sem caixa mínimo, devolver além do
  reservado e virada sem zerar falham os testes.
- Não muda: o pedido à diretoria, a CPU e o mercado (as compras continuam
  saindo do caixa, agora menor).

⸻

SONS-V2 — efeitos sonoros na partida da v2

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REGISTRADA (Murilo, 15/11, "Registrar demanda"); aguarda priorização.
Origem: lacuna achada no lote L6a (docs/carreira-v2/ENTREGA_TESTES_L6.md).
A tela antiga tocava apito de início e fim, som de gol e torcida ambiente
(Web Audio, sem arquivo de áudio, em `public/js/carreira.js`). A v2 tem o
interruptor "Efeitos sonoros" em Configurações, com o texto "Apito, som de
gol e torcida durante a partida ao vivo", mas nenhum som toca: o interruptor
só grava a preferência (`mt_sfx_enabled`, `motor/v2.js`).
Pendente: decidir quando levar os sons para a partida da v2. O teste antigo
(`test_efeitos_sonoros`) saiu da suíte; o interruptor segue coberto por
`test_v2_jogos_mais` item 7.

⸻

OBJETIVOS-V2 — objetivos diários, semanais e da temporada na v2

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REGISTRADA (Murilo, 15/11, "Registrar demanda"); aguarda priorização.
Origem: lacuna achada no lote L6a (docs/carreira-v2/ENTREGA_TESTES_L6.md).
A tela antiga tinha a aba Objetivos (3 diários, 2 semanais, 2 da temporada,
com prêmio ao coletar). O motor ainda conta o progresso (`CAREER.objectives`,
`motor/registro.js` e `motor/aovivo.js`), mas a v2 não tem tela nem comando
da ponte para ver ou coletar.
Pendente: decidir se a v2 ganha a tela ou se os objetivos saem do jogo. Os
itens 3 a 5 do `test_engajamento` antigo não têm equivalente até lá.

⸻

SHARE-RESULTADO-V2 — compartilhar o resultado da rodada como imagem

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REGISTRADA (Murilo, 15/11, "Registrar demanda"); aguarda priorização.
Origem: lacuna achada no lote L6a (docs/carreira-v2/ENTREGA_TESTES_L6.md).
A tela antiga tinha "Compartilhar" em "Seu jogo" (cartão PNG do resultado).
A v2 compartilha conquista (`test_share_cards`) e título
(`test_v2_onboarding` item 5), mas não o resultado da rodada.
Pendente: decidir quando o Resultado da v2 ganha o cartão.

⸻

GOLS-REAIS — nível de gols real e menos 0x0 com dados reais

Status: APROVADO (Murilo, 17/11, "Aprovado"; PR #133).
Pedido (Murilo, 17/11): "Com certa frequência o jogo repete o placar de 0x0
por 5/6 partidas seguidas. Isso precisa ser evitado pois tira a realidade do
jogo."
Diagnóstico (antes de especificar):
- Gols esperados = ataque × defesa do adversário (× 1,12 do mandante). Com
  dados reais (catálogo congelado ou API), `calibrateStrengths` divide os
  gols de cada clube pela média da liga: a força vira só relativa e o motor
  perde quantos gols o campeonato faz. Toda divisão real vira ~2,1 gols por
  jogo (real: A 2,64; B 2,28; C 2,27) e ~13% de 0x0 (real: ~7–11%).
- Clubes de ataque e defesa baixos ficam com 20–23% de 0x0; com 5-4-1 e
  táticas no mínimo, ~31%.
- Medido no motor de verdade (80 temporadas, 8 clubes, catálogo congelado,
  tática padrão): 17,4% de 0x0 no seu time, liga com 2,1 gols por jogo;
  3+ 0x0 seguidos em 6 temporadas e 5 seguidos em 1.
- O Modo Exemplo não tem o problema (~2,95 gols, ~5% de 0x0).
Decisões do Murilo (17/11):
- "Calibrar + suavizar": gols no nível real de cada campeonato e extremos
  de ataque/defesa amortecidos em 30% em direção à média; sem regra
  artificial contra sequência.
- "Vale para todas": carreiras em andamento também.
Especificação:
- Força DE JOGO (só para os gols): `atk' = ((1 − 0,3) × atk + 0,3) × k`,
  `def' = ((1 − 0,3) × def + 0,3) × k`, com `k = √(2 × média de gols por
  time na liga real ÷ (1 + 1,12))` do campeonato do clube.
- A força gravada (`atk`/`def`) NÃO muda: ela também gera jogadores e base
  (overall de atacante usa `atk`, de defensor `2 − def`); escalar ali
  distorceria os elencos.
- `k` por campeonato fica no save (`CAREER.nivelGols`), só para campeonatos
  com dados reais. Sem entrada (Modo Exemplo, Série D): força de sempre.
- Carreira nova: `nivelGols` gravado na criação, pela tabela real carregada.
- Carreira em andamento: migração 2 do save (`schemaVersion` 1 → 2) preenche
  `nivelGols` dos campeonatos em modo real nesta abertura, com o `k` da
  tabela carregada; sem ela, o valor fixo do catálogo de 2026
  (A 1,115; B 1,036; C 1,034). Vale a partir da próxima partida; nada já
  jogado muda.
- Entra em todo lugar que calcula gols com a força do clube: partida ao vivo
  e direta, jogos da CPU, outras divisões, Copa, conselho do intervalo,
  prévia do confronto e sugestão de tática.
Critérios de aceite:
1. Com o catálogo congelado, a liga simulada fica perto da real (A ~2,6;
   B e C ~2,3 gols por jogo) e o 0x0 médio cai para ~7–11%.
2. 5 0x0 seguidos do seu time viram raridade (≤ 0,5% por temporada no
   pior clube, tática padrão).
3. Modo Exemplo e Série D inalterados.
4. Save antigo migra uma vez (versão 2), sem mudar resultados já jogados;
   save novo nasce na versão 2.
5. Geração de jogadores e base igual à de antes.
Fora de escopo: regra artificial contra sequência de 0x0; mudar o efeito
de táticas/formação; recalibrar a força ao longo da temporada.
Relatório (17/11):
- Motor:
  - `partida.js`: `GOLS_SUAVIZACAO` (0,3), `nivelDeGols(média)` e
    `forcaComNivel(clube, nível)`, puros.
  - `estado.js`: `SCHEMA_VERSION` 2; migração 2; `completarNivelGols`;
    `forcaDeJogo(clube)` (nível do campeonato do clube, pelo
    `competitionId`); `NIVEL_GOLS_CATALOGO`.
  - `carga.js`: `mediaGolsDaLiga`; o nível de cada liga real carregada; o
    nível gravado na criação; o mesmo completar depois da migração (só
    preenche campeonato real sem nível).
  - A força de jogo entra em `computeHumanStrength`, nos jogos da CPU
    (`resolveCpuFixture`), nas outras divisões, na Copa
    (`simulateCupLeg`), na partida ao vivo (`aovivo.js`), no conselho do
    intervalo, na prévia do confronto (`ponte.js`) e na sugestão de tática.
  - `calibrateStrengths`, a geração de jogadores e a base não mudam.
- Resultado no motor de verdade (catálogo congelado, 80 temporadas, os
  mesmos 8 clubes, quase todos os mais retrancados de cada divisão; tática
  padrão):

  | | Antes | Depois | Real |
  |---|---|---|---|
  | Gols por jogo, A | 2,13 | 2,65 | 2,64 |
  | Gols por jogo, B | 2,13 | 2,30 | 2,28 |
  | Gols por jogo, C | 2,10 | 2,30 | 2,27 |
  | 0x0 do seu time | 17,4% | 12,1% | — |
  | Temporadas com 3+ 0x0 seguidos | 5 | 4 | — |
  | Temporadas com 5+ 0x0 seguidos | 1 | 0 | — |

  Por clube, depois: Botafogo 3,4%, América-MG 7,5%, Corinthians 10,7%,
  os retrancados da B e da C 14–18% (eles também fazem poucos gols de
  verdade).
- Testes:
  - `tests/unit/test_motor_gols_reais.js` (11/11): fórmula, nível do
    catálogo, liga simulada perto da real, 5 seguidos ≤ 0,5% no pior clube
    (critério 2), migração, Modo Exemplo e Série D iguais, nível fixo,
    força humana.
  - `tests/e2e/test_gols_reais_catalogo.js`, perfil `frozen` (3/3):
    carreira nova na versão 2 com o nível; save antigo (versão 1) migra ao
    abrir sem mudar a força gravada; a rodada seguinte grava.
  - Unitários do motor (equivalência com as cópias congeladas) seguem
    iguais: sem nível (Modo Exemplo), a força é a de sempre.
  - Contraprovas: suavização 0 (falham 2, 5 e 9); força de jogo sem
    nível (9); migração vazia (6 e 7); força humana com a força crua (10).
    Depois, o motor voltou ao estado esperado.
  - v2: tipos e 137 unitários ok.
- Riscos e observações:
  - Mais gols também na Copa e nas outras divisões (é o objetivo);
    clubes reais ficam mais fortes que os da Série D na Copa (k > 1 só
    para eles), o que é coerente.
  - O conselho do intervalo e a prévia do confronto passam a usar a força
    de jogo; a comparação entre formações não muda de sentido.
  - Com dado ao vivo (API), o nível vem da tabela real do dia da criação
    e fica fixo na carreira (fora de escopo recalibrar).
  - Carreira em andamento: vale a partir da próxima partida; partida em
    andamento (checkpoint) termina com o nível novo nos blocos restantes.

⸻

PARIDADE-E4-3 — Minutos para os jovens; orçamento e base do clube na troca (PARIDADE-CPU, E4, PR3)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA.
Decisões do Murilo (24/11), sobre os pontos em aberto do relatório final:
"1. Dar minutos para os jovens"; "2. Pode considerar concluído" (validação
no iPhone, D5/V09); "3. O orçamento e a base é do clube e não do treinador.
Não faz sentido ter mudanças porque um treinador mudou de clube".
Feito (motor):
- Minutos para os jovens (virada.minutosParaJovem, na convocação da CPU,
  JOVENS_CPU): a CPU põe até 2 jovens por jogo (até 21 anos, potencial ao
  menos 6 acima do overall, do elenco todo, não só do banco) no lugar do
  titular mais fraco da posição, se a diferença for de até 12; quem sai
  vai para o banco. Jogando, o jovem evolui pela regra da rodada jogada,
  como os seus.
- Medido: os jovens passaram a jogar (~860 escalações por temporada) e
  chegam ao potencial em 1–2 temporadas, mas só isso não segurava o nível
  (o XI caía de 77,1 para 73,6 em 5 temporadas): o teto é o potencial de
  quem sobe da base. Por isso a peneira da base da CPU foi ampliada:
  BASE_CPU.olhados 6 → 20 (sobem os 3 de maior potencial, como antes).
  Calibração (dados reais, 3 seeds × 5 temporadas; overall médio / XI):
  6 olhados 72,3→68,4 / 77,1→73,6; 12: 72,3→71,7 / 77,1→75,4;
  16: 72,3→72,3 / 77,1→75,8; 20: 72,3→73,1 / 77,1→76,7 (escolhido: o XI,
  que decide o jogo, fica estável; o overall sobe ~0,2 por temporada).
- Troca de clube (virada.trocarDeClube):
  - as parcelas a pagar e a receber ficam com o clube antigo: o saldo delas
    (a receber menos a pagar) entra no caixa guardado dele
    (saldoDasParcelas); você não leva nem paga as do clube antigo;
  - a base fica no clube antigo (CAREER.basesCpu[clube], no mundo da
    troca); na virada, ele olha primeiro a base guardada, junto com os
    gerados, e promove os de maior potencial; ela envelhece um ano e quem
    passa de 21 sem subir sai;
  - o clube novo vem com a base dele: a guardada, se um treinador a deixou
    lá; senão, 16 jovens como numa carreira nova nesse clube.
- Simplificação (registrada): as parcelas do clube antigo entram de uma vez
  no caixa dele, não rodada a rodada (a CPU não tem parcelas).
Testes:
- test_paridade_troca (7/7): itens 2 e 3 com parcelas e base; novo item 7
  (o clube antigo promove primeiro da base guardada);
- test_paridade_evolucao (6/6): novo item 6 (minutos para os jovens).
Validação de 5 temporadas (real e exemplo, 3 seeds; RELATORIO_FINAL.md):
- XI da CPU: real 77,1 → 77,1; exemplo 80,6 → 78,9;
- gols A/B/C real 2,60 / 3,02 / 2,87; zebras dentro de ±1,5 p.p. do E0;
- rodada p50/p95 168/319 ms; pico do save 883 KB (JSON), ~97 KB comprimido;
  nenhum problema.

⸻

PARIDADE-E4-2 — Troca de clube sem recomeçar o mundo (PARIDADE-CPU, E4, PR2)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA.
Requisitos: CPU-10, V07, V08; achado A12. Decisão do Murilo (22/11): "Mundo
segue, clube novo como está".
Feito (motor, virada.trocarDeClube, chamado por aceitarPropostaClube):
- O mundo segue: temporada, rodada, calendário, tabela, divisões, Copa,
  elencos e contas da CPU, agentes livres, perfis dos técnicos, notícias,
  conquistas e objetivos (MUNDO_NA_TROCA). A reputação e o histórico do
  técnico seguem como antes (endCurrentClubStint).
- O clube antigo volta à CPU:
  - o elenco principal (pela entrada comum, com dispensa de excedente para
    os agentes livres se passar de 26);
  - o seu caixa vira o caixa guardado dele;
  - quem você pegou emprestado volta ao dono;
  - quem você emprestou volta ao elenco do clube antigo;
  - a base fica de fora (a CPU não tem base).
- Você assume o elenco e o caixa guardado do clube novo (ele sai da CPU).
  Estádio, patrocínio, meta do conselho, comissão, olheiros, esquemas e
  estatísticas da passagem começam como numa carreira nova (montarCarreira).
- Chave estado.PARIDADE_CPU.troca (sem ela, carreira nova como antes; false
  no test_motor_carga, que compara com a cópia congelada).
Ficam de fora (registrado):
- as parcelas a pagar e a receber do clube antigo deixam de existir;
- o clube novo começa sem jogadores da base.
Também neste PR (fecha o E4):
- Base da CPU (decisão do Murilo 23/11, "Base da CPU"):
  - na virada, cada clube olha 6 jovens da base (o gerador da sua base) e
    promove os 3 de maior potencial ao profissional, com 90% do potencial
    (BASE_CPU);
  - cada um entra no lugar do mais velho da posição, que vai para os
    agentes livres; o elenco não cresce;
  - quem acabou de voltar de empréstimo na virada não é substituído.
- O histórico de lesões da CPU recomeça na virada (o save não cresce
  temporada a temporada; test_motor_serie_d de 10 temporadas: 664 → 688 KB).
- paridade_achados: o A9 passa a olhar o mercado que roda com a regra
  ligada.
- Relatório final: docs/paridade-cpu/RELATORIO_FINAL.md, com a validação
  de 5 temporadas e os pontos em aberto. O principal: o overall médio da
  CPU ainda cai ~0,9–1,1 por temporada.
Testes:
- test_paridade_troca (novo, frozen, 6/6): mundo, clube antigo, clube novo,
  técnico, jogar e gravar depois da troca, chave;
- test_motor_carga com a chave desligada;
- suíte completa: 185/185 (com a base da CPU e o relatório).

⸻

PARIDADE-E4-1 — Treino, evolução e moral da CPU (PARIDADE-CPU, E4, PR1)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA (mesclado dentro da autorização de 20/11).
Requisito: CPU-09; achado A11.
Decisões do Murilo (22/11):
- "Treino semanal igual ao seu";
- "Mesma regra, sem conversas";
- custo: "Aceitar e validar no iPhone".
Feito (motor):
- Semana: a CPU treina com o plano padrão pela mesma regra do seu treino
  (treino.trainingWeek: condição, evolução com potencial, teto da temporada
  e faixa alta). Não guarda o histórico de fadiga nem a tendência, que só as
  telas do seu elenco usam.
- Depois de cada jogo de liga da CPU (direto, outras divisões e o adversário
  da sua partida), duas regras do seu elenco passam a valer para ela:
  - a evolução por rodada jogada (treino.agingWeek);
  - a moral pela regra da sua partida (aovivo.moralDaCpu): resultado;
    titular, banco ou fora da lista; fator de reclamação; "pede para sair"
    com banco seguido e moral baixa. Sem conversas e sem motivo em texto.
- Quem pede para sair entra nos motivos de venda como "Insatisfeito".
- Virada: sem a evolução anual de antes (temporada.renewLeagueSquad,
  evolucaoAnual).
- Desempenho:
  - treino.patchOf compara números e textos direto (só os objetos passam
    pelo JSON);
  - o mercado CPU × CPU monta o clube comprador uma vez por tentativa;
  - os resultados são os mesmos.
- Chave estado.PARIDADE_CPU.evolucao (false só nos testes de equivalência).
Medido (baseline, dados reais, 3 seeds × 3 temporadas):
- gols iguais aos do E3;
- overall médio da CPU 72,3 / 71,1 / 70,0 por temporada (antes: 71,1 /
  70,6 / 70,2);
- save: pico de 916 KB (o envio vai comprimido desde a D6);
- tempo da rodada (Node, com gravação, medido no mesmo momento): p50 de
  131 → 177 ms e p95 de 245 → 373 ms em relação ao E2. Disso, o E3 (mercado
  e save) responde por ~+23% e o E4 pelo resto. Aceito pelo Murilo; validar
  no iPhone (D5/V09).
Testes:
- test_paridade_evolucao (novo, frozen, 5/5);
- test_training_evolution, item 2: agora confere que o seu plano não vale
  para a CPU (ela treina pelo plano padrão dela);
- suíte completa: 184/184 (com o item 2 ajustado);
- equivalências com a regra desligada.

⸻

PARIDADE-E3-3 — Contratos da CPU e agentes livres (PARIDADE-CPU, E3, PR3)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA (mesclado dentro da autorização de 20/11).
Requisito: CPU-08. Decisão do Murilo: "Lista de agentes livres" (20/11).
Feito (motor):
- Virada (virada.renovarElencoDaCpu):
  - quem a CPU não renova (regra do A14) vai para CAREER.agentesLivres (até
    40), com o último clube;
  - a reposição usa primeiro um agente livre da mesma posição e do nível de
    quem saiu (até 2 abaixo, até 33 anos, de outro clube), com o contrato e
    o salário do gerado que ocuparia a vaga;
  - sai da lista quem está livre desde antes da temporada que acabou
    (viradaDosAgentesLivres): uma temporada sem clube.
- Você contrata um agente livre (clube.contratarAgenteLivre; ponte
  contratarAgenteLivre; a lista vem em mercado().agentesLivres):
  - sem taxa de transferência, só com o salário que ele pede (o justo pelo
    nível e pela idade, temporada.fairWageFor);
  - contrato de 2 temporadas, a qualquer momento;
  - cabendo no teto salarial e no tamanho do elenco.
- Cláusula de compra da CPU (fechamento.shouldExerciseBuyOption): a opção
  facultativa passa a ser decidida pelo preço (até 1,2× o valor), pelo caixa
  e pela contribuição (ele não seria reserva no elenco dela), sem sorteio.
  A compra obrigatória e os retornos seguem como estavam.
- Chave estado.PARIDADE_CPU.contratos (false só nos testes de equivalência).
v2:
- Mercado → "Agentes livres" (com a quantidade);
- a tela lista posição, overall, idade, último clube e salário pedido, com
  "Contratar sem taxa".
Testes:
- test_paridade_contratos (novo, frozen, 6/6);
- test_v2_agentes_livres (novo, 5/5, com 360 px);
- equivalências com a regra desligada; hospedeiro e virada (100 mundos) ok;
- suíte completa: 183/183.

⸻

PARIDADE-E3-2 — Mercado CPU × CPU com os avaliadores do seu mercado (PARIDADE-CPU, E3, PR2)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA (mesclado dentro da autorização de 20/11).
Requisitos: CPU-07 e V06; achado A9.
Decisões do Murilo:
- 20/11: "Libera excedente antes" e "Lista de agentes livres";
- 21/11: volume "Moderado" e propostas pelos seus jogadores "~35%".
Feito (motor):
- Vaga (semana.temVagaCpu): o elenco cheio (26) tem vaga se houver um
  excedente, isto é, um reserva com a posição coberta sem ele (o pior, e o
  mais velho no empate). Vale para o CPU × CPU, para as propostas da CPU
  pelos seus jogadores, para os anúncios e para os empréstimos.
- Todo jogador que chega a um elenco da CPU passa por
  semana.entrarNoElencoCpu. Se o elenco está cheio, o excedente é dispensado
  para CAREER.agentesLivres (até 40, com a data e o último clube). A
  contratação dos agentes livres vem no PR3.
- Mercado CPU × CPU (negociacao.mercadoCpuDaRodada), nas janelas, com 6
  tentativas por semana (~15–25 transferências por temporada):
  - o comprador olha 4 vendedores sorteados e ranqueia por transferScore
    (necessidade, adequação, caixa, contexto);
  - o vendedor pede a reserva da regra do seu mercado
    (reservaParaProposta: papel, cobertura, reposição, "à venda");
  - o comprador paga até o teto dele (caixa e 1,5× o valor);
  - o atleta decide pela mesma regra (avaliacaoAtleta: papel no destino,
    divisão, força, salário) e pode pedir mais salário, desde que caiba na
    folha;
  - o contrato novo é de 3 anos.
- Propostas da CPU pelos seus jogadores: 35% por semana de janela (a nota
  escolhe o clube). Dá cerca de 1 por janela; antes era sempre 0, por causa
  dos elencos cheios.
- Chave estado.PARIDADE_CPU.mercado (false só nos testes de equivalência).
Medido (1 temporada, dados congelados):
- 14–18 transferências CPU × CPU;
- uma dispensa por transferência para elenco cheio;
- caixas entre R$ 0,04 mi e R$ 30 mi;
- 2 propostas pelos seus jogadores.
Correções achadas no caminho (o teste do hospedeiro, página × motor):
- A suspensão pendente da CPU (3º amarelo) passa a valer logo no fim do jogo
  dela (fechamento.fecharSuspensoesCpu), não no fim da rodada. Antes, o jogo
  de Copa no meio da semana via o jogador disponível ou suspenso conforme o
  momento em que alguma tela chamava refreshAvailability.
- Quem leva o 3º amarelo e se lesiona no mesmo jogo cumpre a suspensão
  durante a lesão (semana.aplicarSuspensaoPendente). Antes, a lesão era
  apagada e ele virava só "suspenso".
Testes:
- test_paridade_mercado (novo, perfil frozen, 6/6);
- test_transfer_ai_balance_132, item 14: com o caixa guardado, confere que a
  negociação real não fecha (antes, a nota financeira);
- test_transfer_ai_market_dynamics, item 6: conta também os agentes livres;
- equivalências com a regra desligada; hospedeiro (40 mundos) ok;
- suíte completa: 181/181.

⸻

PARIDADE-E3-1 — Caixa da CPU guardado por clube (PARIDADE-CPU, E3, PR1)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA (mesclado dentro da autorização de 20/11).
Decisão do Murilo (20/11): D2 "Guardado por clube". Achado A10.
Feito (motor):
- semana.caixaDaCpu / moverCaixaCpu: o caixa de cada clube da CPU fica em
  CAREER.caixaCpu (por id, ~1,5 KB). Nasce no "normal" do porte (6 tetos de
  folha, mercado.caixaNormal) na primeira vez que o clube negocia. A folha
  continua derivada do elenco.
- O mercado (mercado.clubBudget) usa o caixa guardado: sem dinheiro, o
  clube não consegue pagar.
- O dinheiro mexe nos dois lados:
  - você vende para a CPU (anúncio, proposta recebida, empréstimo);
  - você compra da CPU (o vendedor recebe o valor);
  - CPU × CPU;
  - cláusula de compra exercida pela CPU ou por você.
- Virada (viradaDoCaixaCpu): as receitas da temporada menos a folha levam o
  caixa metade do caminho até o normal; quem caiu para a Série D sai da
  lista.
- Chave estado.PARIDADE_CPU.financas (false só nos testes de equivalência).
Achado para o PR2, já decidido pelo Murilo ("Libera excedente antes"):
os 59 elencos da CPU nascem com o máximo (26), e a regra de vaga travava
todo o mercado CPU × CPU e as propostas da CPU pelos seus jogadores (já era
assim na main). Dispensados vão para uma lista de agentes livres (decisão
"Lista de agentes livres", PR3).
Testes:
- test_paridade_financas (novo, perfil frozen, 6/6);
- suíte completa: 180/180;
- equivalências (clube, mercado, temporada) com a regra desligada.

⸻

PARIDADE-D6 — Save comprimido no envio (PARIDADE-CPU, antes do E3)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA (mesclado dentro da autorização de 20/11).
Decisão do Murilo (20/11): D6 "Comprimir o envio".
Feito:
- Servidor: o PUT /api/career aceita o corpo em gzip (Content-Encoding:
  gzip). Os limites são:
  - 1 MB no fio, como sempre;
  - 8 MB depois de abrir (proteção contra "zip bomb"); o careerStore segue
    limitando o comprimido a 768 KB.
  Erros: tamanho vira 413; gzip ou JSON quebrado vira 400 (antes, o corpo
  grande caía num erro genérico). A resposta (o save) também vai
  comprimida quando o cliente aceita.
- Cliente (repositorio.js, a cópia ao servidor): envia em gzip quando o
  navegador tem CompressionStream (Safari 16.4+, Chrome, Firefox). Um
  servidor que ainda não abre gzip recusa com 400 sem gravar nada (o
  formato não confere); aí vai de novo sem compressão, uma vez.
- Bundle da v2 regerado (o repositório entra no build).
Efeito: um save de ~890 KB vai ao servidor com ~100 KB. O limite de 1 MB
deixa de ser o teto do save; o novo teto é o do careerStore (768 KB
comprimidos, ~7 MB em JSON).
Não muda: o formato do save, o armazenamento, a leitura (GET já era
comprimido) e o modo offline.
Testes:
- test_save_gzip (novo, 6/6): cópia em gzip, PUT direto, gzip quebrado,
  "zip bomb", JSON puro e servidor antigo;
- suíte completa: 178/178.
PARIDADE-E2 — Outras divisões e Copa jogando com os jogadores (PARIDADE-CPU, E2)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA (mesclado dentro da autorização de 20/11).
Requisitos: CPU-05 e V05 (parte da liga e da Copa); achados A6 e A7.
Decisões do Murilo (20/11):
- tempo "Aceitar ~+6–10%";
- Série D "Gerado sob demanda";
- D6 "Comprimir o envio" (PR próprio, antes do E3);
- D2 "Guardado por clube" (E3).
Feito (motor):
- fechamento.jogoCpuComJogadores: o núcleo do CPU × CPU da sua divisão
  (postura, XI, força, cartões e lesões, autores, recuperação de quem
  jogou), agora usado também:
  - nas rodadas das outras divisões (resolveOtherDivisionsRound), uma vez
    por partida, na ordem do calendário;
  - nos jogos de Copa entre dois clubes da CPU (simulateCupLeg).
  No jogo de Copa simulado contra você, o lado da CPU também leva cartões,
  lesões, gols e recuperação.
- Série D (CPU-06, decisão "Gerado sob demanda"): o elenco do clube da D
  continua gerado na hora, sempre o mesmo. Só vai para o save quando ele
  enfrenta você ou sobe de divisão; nos jogos de Copa entre CPUs, o
  desgaste dele não fica guardado.
- Save: o jogador da CPU guarda as 3 últimas lesões, sem a fadiga (só a
  preparação física do seu elenco mostra o histórico). A condição depois
  do jogo é arredondada.
- Desempenho: busca de time por id com índice (estado.timePorId) e média da
  divisão do perfil do técnico em cache durante a rodada.
- Chave estado.PARIDADE_CPU.divisoes (false só nos testes de equivalência).
Resultado (baseline, dados reais, 5 seeds × 5 temporadas, contra a main):
- gols: A 2,54 → 2,59; B 2,88 → 2,98; C 2,85 → 2,89 (dentro de 0,15);
- 0×0: dentro de 1 p.p.;
- zebras: todas as faixas de todas as divisões dentro de ±4 p.p. (a maior
  variação é −3,7, na faixa 15–30% da Série B); o CPU × CPU geral fica
  dentro de 1,2 p.p.;
- save: pico de 863 → 892 KB (meta de 900 KB; sem o histórico enxuto, eram
  933 KB);
- tempo da rodada (Node, com gravação): p95 de 175 → 186 ms (+6%); p50 de
  93 → 103 ms (+10%). Acima da meta de +5%, aceito pelo Murilo; a V09
  (iPhone) confirma depois.
Achados: A6 e A7 "NÃO confirmado" (paridade_achados); A8 segue como está,
pela decisão.
Testes:
- test_paridade_divisoes (novo, perfil frozen, 4/4);
- suíte completa: 178/178;
- equivalências com a regra desligada.

⸻

PARIDADE-E1b-2 — Substituições da CPU na sua partida e o resumo do adversário (PARIDADE-CPU, E1b, PR2)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA (mesclado dentro da autorização de 20/11).
Requisitos: CPU-04 (substituições pela mesma cota) e V03; D3 "Lances +
resumo" (a parte do resumo).
Feito (motor):
- fechamento.substituicoesDaCpu: o adversário da sua partida ao vivo
  (Brasileirão e Copa) troca jogadores no início de cada bloco, sem sorteio
  e dentro da mesma cota do seu time (5):
  - quem se lesiona em campo sai na hora, pelo reserva da mesma posição;
  - aos 45', 60' e 75', até 2 jogadores com condição abaixo de 55 saem
    para reservas da posição mais descansados;
  - aos 75', perdendo, o pior defensor ou meia sai e entra o melhor
    atacante do banco (uma vez);
  - o expulso não volta.
  O banco é o da convocação comum (escalacaoDaCpu), que fica na partida
  (lm.cpuBench).
- Cada troca vira um lance "Substituição" nos Lances (a v2 já mostra).
- D3: a notícia do seu jogo ganha "Do outro lado, <adversário> partiu
  para o ataque no intervalo e fez N substituições". A linha só vale para
  a notícia: não vai para o resultado gravado (resultsByRound).
- Com a chave estado.PARIDADE_CPU.tecnico desligada, nada muda (os
  testes de equivalência continuam iguais).
Não muda: os jogos CPU × CPU continuam sem trocas (são de uma vez só, sem
blocos). O baseline de gols é o do PR1.
Testes:
- test_paridade_tecnico: 8/8, com o item 7 (a regra das trocas numa
  partida montada) e o item 8 (trocas, lances e notícia na sua partida);
- suíte completa: 177/177.

⸻

PARIDADE-E1b-1 — O técnico da CPU: perfil, postura no pré-jogo e intervalo (PARIDADE-CPU, E1b, PR1)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA (mesclado dentro da autorização de 20/11).
Decisões do Murilo (20/11):
- D1 "Do clube + variação";
- D3 "Lances + resumo";
- D8 "Depois do E1b";
- D12 "Embutida no perfil".
Requisito CPU-03 (postura e decisão pelo contexto), parte do CPU-04 (o
intervalo).
Feito (motor):
- fechamento.perfilDoTecnico: ousadia de −1 a +1, que soma:
  - o porte (força de jogo contra a média da divisão);
  - uma variação de ±0,3, sorteada uma vez por clube e guardada em
    CAREER.perfisCpu (~2 KB).
- fechamento.posturaDaCpu: 4 posturas (retranca 5-4-1, defensiva 4-5-1,
  equilibrada 4-4-2, ofensiva 4-3-3), com eixos pelas tabelas do seu time.
  A escolha usa o perfil, a diferença de força para o adversário e o mando.
  Calibrada para ~51% de jogos equilibrados, 22% defensivos, 22% ofensivos
  e 4% de retranca.
- fechamento.posturaNoIntervalo: perdendo, abre um nível; ganhando, fecha
  um (o perfil ousado só com 2+ gols de vantagem); empate, mantém. A
  formação fica.
- A postura entra na convocação (formação) e na força (tacticModDe): em
  CPU × CPU, na Copa, na sua partida ao vivo (o adversário) e no conselho
  do intervalo.
- D3: a mudança do intervalo aparece nos Lances da sua partida ("Mudança
  tática · <time> parte para o ataque (...)" / "recua para segurar o
  resultado (...)"). v2: tipo "tatica" (domain/match.ts).
- Chave estado.PARIDADE_CPU.tecnico (false só nos testes de equivalência).
Critério da retranca (pedido do Murilo, conta exata pelo modelo de gols):
- contra um adversário 30% mais forte, o mais fraco que se fecha faz 0,90
  ponto por jogo (equilibrado: 0,86), e a zebra sobe de 46,5% para 50,5%,
  com menos gols a favor;
- em jogo parelho, a retranca rende menos que a postura ofensiva (1,25
  contra 1,27).
Nenhuma postura fixa domina.
Resultado (baseline, 5 seeds × 5 temporadas):
- gols, Brasileirão real: 2,54 (E0: 2,63; dentro de 0,15);
- 0×0: 8,1%;
- zebra CPU × CPU: dentro de 1,4 p.p. do E0;
- a 1ª calibração (posturas fortes demais) dava 2,44 gols e foi suavizada.
As substituições da CPU e a linha no resumo (D3) vieram no PR2
(PARIDADE-E1b-2).
Testes:
- test_paridade_tecnico (novo, perfil frozen, 6/6);
- domain/match.test.ts (lance "tatica");
- equivalências com a regra desligada.

⸻

PARIDADE-O2 — Goleiro da base de emergência (PARIDADE-CPU, fecha o E1a)

Status: APROVADO e mesclado (#143, dentro da autorização de 20/11 "Pode
trabalhar até concluir todas as atividades").
Decisão do Murilo (19/11, "Base de emergência"), observação O2 do PR #142:
com o cansaço valendo, o seu time pode ficar com um só goleiro disponível,
e a regra "goleiro no banco" (12/11) bloqueava o jogo.
Autorização (20/11): "Pode trabalhar até concluir todas as atividades".
Feito:
- virada.goleirosDeEmergencia: goleiros gerados na hora pelo gerador da
  base, sempre os mesmos por clube, temporada e ordem de subida.
- ponte.completarEscalacao ("Completar automaticamente") e
  escalarAutomaticamente(com a base): com menos de 2 goleiros disponíveis,
  sobem da base os que faltam (1 ou 2). Eles ficam no elenco (origem base).
  Há um aviso ("Goleiro da base") e uma notificação. Se a gravação
  falhar, os goleiros saem de novo.
- Nenhuma mudança na regra da escalação (validarEscalacao) nem na v2.
Testes: test_goleiro_emergencia (novo, 5/5). A baseline volta a completar
as 5 temporadas nas carreiras que travavam (seeds 1 e 3, dados reais).

⸻

PARIDADE-E1a-2 — Força comum pelo XI e condição recalibrada (PARIDADE-CPU, E1a, PR2)

Status: APROVADO (Murilo, 20/11, "Aprovado e fazer o merge"; PR #142).
Pedido: "Sim" (Murilo, 19/11), o PR2 do E1a. Requisito CPU-02, V01.
Feito (motor):
- fechamento.forcaDoLado: a força de jogo de um lado, a mesma regra para o
  seu time (computeHumanStrength vira um invólucro dela) e para a CPU
  (forcaDaCpu). Sobre a força de jogo do clube (GOLS-REAIS), entram:
  - o XI em campo contra a média do elenco principal;
  - a completude (o expulso conta na vaga);
  - a formação e a tática (a CPU fica neutra até o E1b);
  - a condição média do XI.
  Usada ao vivo, no direto, em CPU × CPU, na Copa e no conselho do
  intervalo.
- 3º amarelo acumulado da CPU: segue em campo e só suspende depois do jogo,
  como o seu.
- Defeito antigo achado (decisão do Murilo 19/11, "Corrigir e recalibrar"):
  - O problema: cada jogo CPU × CPU da rodada chamava a recuperação de
    condição do SEU elenco (~9 vezes por rodada). Por isso, o seu titular
    entrava sempre com ~100 de condição; a CPU, com ~30.
  - A correção: a chamada indevida saiu.
  - A recalibragem: quem jogou recupera 45% do que falta depois do jogo,
    dos dois lados (RECUPERACAO_POS_JOGO). Agora o titular de toda rodada
    entra com ~80, nos dois lados; com dois jogos na semana, menos.
- Decisão do Murilo (19/11, "Semana da CPU só na condição"): a CPU passa
  pela semana de treino padrão só no efeito na condição
  (treino.condicaoDaSemana) e recupera nas semanas sem jogo como o seu
  elenco (+15; férias: cheia). A evolução por treino da CPU fica no E4.
- Chave estado.PARIDADE_CPU.forca (false só nos testes de equivalência).
Resultado (baseline, 5 seeds × 5 temporadas, comparado ao PR1):
- gols: Brasileirão real 2,61 (antes 2,65), Série B 2,89, Série C 2,83;
- 0×0: Brasileirão real 8,3% (+1,0 p.p.);
- zebra CPU × CPU: dentro de 1,6 p.p. por faixa;
- tempo: rodada p95 igual à main medida na mesma hora (213 × 222 ms);
- pico do save: 841 KB.
Observação para decisão (O2): com o cansaço valendo para você, seus
titulares se lesionam mais. Em 2 de 5 carreiras simuladas, o seu time ficou
com um só goleiro disponível na temporada 3, e a regra da escalação (goleiro
no banco, decisão de 12/11) bloqueou o jogo. A simulação não contrata.
Testes: test_paridade_forca (novo, perfil frozen, 6/6); test_motor_expulsao
(3º amarelo da CPU); equivalências com a regra desligada (aovivo,
fechamento, posjogo, semana, jogo). tests/sim/paridade_achados.js: A1 agora
"não confirmado" (A1, A2, A4, A5 e A14 resolvidos).

⸻

PARIDADE-E1a-1 — Convocação comum (11+11) e recuperação da CPU (PARIDADE-CPU, E1a, PR1)

Status: APROVADO (Murilo, 19/11, "Aprovado"; PR #141).
Pedido: "Comece" (Murilo, 18/11), o E1a do plano aprovado. Requisitos
CPU-01 e CPU-05 (parte de condição e retorno), V02.
Feito (motor):
- virada.convocacaoDaCpu: a CPU convoca pela mesma escalação automática do
  seu time (autoLineup: titulares pela formação, banco de 11 com goleiro,
  principal antes da base, por posição). A formação é 4-4-2 até o perfil
  do técnico (E1b, D1). Disponível = status "ok".
- Elenco curto (D7): entram 11 jogadores da base gerados na hora
  (cpubase_<clube>_<ano>_<n>), sempre os mesmos por clube e temporada,
  fora do save. A Série D sem elenco no save usa o elenco gerado de 22.
- fechamento.escalacaoDaCpu/xiDaCpu nas partidas da CPU: ao vivo, direto,
  CPU × CPU, Copa ao vivo, Copa simulada e amistoso.
- Recuperação (A4): depois do jogo, quem não jogou recupera condição pela
  regra do seu elenco (fechamento.recuperarCpu), no CPU × CPU e no
  adversário ao vivo (liga e Copa).
- Retorno (A5): semana.refreshAvailability devolve os jogadores da CPU de
  lesão e suspensão pela mesma regra (antes, só na virada).
- Chave estado.PARIDADE_CPU.convocacao (false só nos testes de
  equivalência: aovivo, fechamento, posjogo, semana).
Igual ao seu time: a escalação automática não olha a condição (a CPU
escala um cansado, como o seu "Completar automaticamente").
A força ainda é a do clube (A1): a força pelo XI é o PR2 do E1a.
Resultado (baseline, 5 seeds × 5 temporadas, comparado ao A14):
- gols, 0×0 e zebra: dentro de 0,04 gol, 0,4 p.p. e 2 p.p.;
- rodada p95: 144 ms (antes, 183 ms; variação da medida);
- pico do save: 867 KB (antes, 837 KB; 83% do limite de 1 MB do envio,
  abaixo da meta de 900 KB). Mais jogadores da CPU se lesionam, voltam e
  guardam histórico de lesão.
- tests/sim/paridade_achados.js: A2, A4 e A5 agora "não confirmados".
Testes: test_paridade_convocacao (novo, perfil frozen, 6/6); equivalências
com a regra desligada.

⸻

PARIDADE-D7 — Elenco curto: Série D com 22 e base sob demanda (PARIDADE-CPU, antes do E1a)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: REVISÃO DO PM NECESSÁRIA.
Decisão do Murilo (17/11, D7): "Série D 22 + base sob demanda".
- Série D com elenco gerado de 22 (ELENCO_SERIE_D, virada.elencoSerieD):
  os 12 de sempre (mesma semente e ordem) e mais 10. Fica fora do save,
  salvo o adversário do seu time na Copa. Quem sobe para a C leva os
  mesmos jogadores (os primeiros).
- Elencos curtos dos outros clubes da CPU (16–26 na sua divisão, 12–16 nas
  outras): no E1a, o banco da CPU é completado com jogadores da base
  gerados na hora, sempre os mesmos e sem ir para o save (zero byte a
  mais), como o seu "Completar com a base". Guardar 22 para todos
  estouraria o limite de 1 MB do envio (D6).
Testes: unit/test_motor_serie_d com o item D7 (22 jogadores com ids
únicos; quem sobe leva os mesmos jogadores).

⸻

PARIDADE-A14 — Elencos da CPU estáveis na virada (PARIDADE-CPU, antes do E1a)

Status: APROVADO (Murilo, 17/11, "Aprovado para o merge"; PR #139).
Decisões do Murilo (17/11):
- D10 "Corrigir já";
- regra "Serve": na virada, a CPU renova o contrato vencido de quem tem até
  32 anos e overall ≥ média do elenco, ou de quem falta para cobrir a
  posição (G 2, D 6, M 6, F 4); os outros saem; o gerado ganha contrato
  contado do ano da carreira.
Feito (motor):
- temporada.RENOVACAO_CPU e renovacoesDaCpu; renewLeagueSquad renova
  (contrato de 1 a 4 temporadas e salário de mercado);
- virada: base e profissionais gerados na virada (seus e da CPU) com
  contrato contado do ano da carreira. Os clubes que sobem da Série D
  mantêm o elenco de sempre, com o contrato deslocado para o ano da
  carreira.
Reposição até o tamanho que o elenco tinha (não só até o mínimo): aprovada
pelo Murilo em 17/11 ("Manter"). Só com a regra, os elencos encolhiam até
o mínimo, cerca de 1.134 → 890 jogadores.
Calibração do gerado, decisão do Murilo (17/11, "Calibrar o gerado já"):
quem repõe um jogador que saiu nasce na posição dele e perto do overall
dele (−3 a +2), com atributos, potencial, salário, valor e contrato
recalculados.
Resultado (baseline, 5 seeds × 5 temporadas, comparado ao E0):
- jogadores da CPU: 1.134 → 1.103 (antes, 784);
- reais na 5ª temporada: 712 (antes, 250);
- overall médio: 71 → 67,7 (antes, 57,1; sem a calibração, 65,4);
- gols, 0×0 e zebra: dentro de 0,05 gol, 0,8 p.p. e 1,5 p.p. da baseline;
- pico do save: 837 KB (antes, 833 KB); rodada p95: 183 ms (antes,
  174 ms; a virada não roda na rodada, a diferença é variação da medida).
O que ainda cai (cerca de 0,9 de overall por temporada) é a evolução anual
da CPU: os veteranos caem e os jovens não crescem. Isso entra no E4
(treino e evolução da CPU, CPU-09).
Testes:
- unit/test_motor_a14 (novo, 7/7);
- test_motor_temporada e test_motor_virada com a regra desligada
  (equivalência);
- tests/sim/paridade_achados.js: A14 agora "não confirmado" (12/13, como
  esperado).

⸻

PARIDADE-CPU — Paridade esportiva dos clubes geridos pela CPU (nova fase)

Status: ENCERRADA (Murilo, 07/12/2026, "Registre o encerramento de todas as demandas com exceção das relacionadas ao TL Player").
Antes: PLANO APROVADO (Murilo, 17/11: "Autorizado"). E0 APROVADO
(Murilo, 17/11, "Aprovado para o merge"; PR #138,
docs/paridade-cpu/RELATORIO_E0.md).
Pedido (Murilo, 17/11): "Temos uma nova fase do projeto pela frente que visa
melhorar a jogabilidade dando mais realismo para os times geridos pelo CPU.
Siga os docs anexos e monte um plano de desenvolvimento."
Especificação: pacote "BRDATA · Clubes geridos pela CPU" (17/11), guardado
em docs/paridade-cpu/: requisitos CPU-01..CPU-10, validação V01..V10,
etapas E0, E1a, E1b, E2, E3, E4.
Plano: docs/paridade-cpu/PLANO_DESENVOLVIMENTO.md. Em resumo:
- arquitetura "um executor, dois controladores";
- 13 achados no código atual (A1–A13), entre eles força da CPU só do
  clube, XI fixo, condição e lesão da CPU sem recuperação até a virada,
  outras divisões só com placar, troca de clube recomeçando o mundo e
  limite de 768 KB do save;
- etapas E0 a E4 em 10–12 PRs, 27–43 dias úteis (a revisar depois do E0);
- decisões de produto pedidas: D1 a D6;
- critério de zebra (pedido do Murilo, 17/11): o favorito continua
  favorito pela força do XI, mas a zebra continua possível, pela sorte e
  pela postura (o mais fraco pode jogar fechado). A taxa de zebra é
  medida por faixa de diferença de força no E0 e conferida em cada etapa.
E0 (17/11, "Pode começar o E0"):
- o inventário de ações fechado (05_Inventario_de_acoes.md);
- a baseline sob demanda (tests/sim/paridade_baseline.js): 57 mil jogos
  em 5 seeds × 5 temporadas, nos dois modos;
- os achados confirmados no motor (tests/sim/paridade_achados.js): 13/13.
Achado novo, A14: os elencos da CPU encolhem e enfraquecem a cada
virada. Saem os contratos vencidos e os repostos nascem com contrato
contado do ano do catálogo. Em 4 temporadas, 1.134 → 784 jogadores e
overall médio 71 → 57.
Limite do save: o que pesa é o 1 MB de JSON cru no envio do save. O pico
medido é de 833 KB (79,5%); comprimido fica em cerca de 10% dos 768 KB.
Decisões do Murilo (17/11):
- D4: itens da loja só para você;
- D9: a CPU joga amistosos (entra no E4);
- D10: corrigir o A14 já, num PR antes do E1a;
- D13: manter o nível atual de zebra (até 4 p.p. da baseline por faixa).
As outras decisões (D1–D3, D5–D8, D11, D12) ficam para as etapas.
Próximo passo: PR do A14; depois o E1a.

⸻

VENDA-DISPONIVEL — "Disponível para venda" e filtro no Mercado

Status: APROVADO (Murilo, 17/11, "Sim, faça o push, PR e merge").
Pedido (Murilo, 17/11): "Assim como fizemos com os 'disponíveis para
empréstimo' acho interessante criar um filtro com os 'disponíveis para
venda' onde traria todos os jogadores dos outros clubes que foram colocados
à venda e que terão maior probabilidade de aceitar uma transferência."
Hoje: nenhum clube da CPU põe jogador à venda; o vendedor sempre pede o
valor com o prêmio de importância (MER-04) e o atleta avalia salário,
papel, divisão, força e reputação.
Decisões do Murilo (17/11):
- Critério: "a CPU deve definir os critérios. Ex.: poucos jogos,
  insatisfação etc." (a CPU decide sozinha, pelos sinais do jogador).
- Efeito: "Facilita e barateia".
- Ordem: "Mais chance primeiro".
Especificação:
- A CPU põe à venda (calculado na hora, sem guardar no save,
  `mercado.motivosAVenda`) quem não é titular, tem a posição coberta sem
  ele, não está emprestado e tem pelo menos um motivo:
  - Poucos jogos: depois de 5 rodadas, jogou menos de 30% delas (só na sua
    divisão, a única em que o jogo conta os jogos de cada jogador);
  - Insatisfeito: joga pouco sendo bom o bastante para jogar (overall até
    3 abaixo do pior titular da posição);
  - Fim de contrato: último ano de contrato;
  - Excedente: reserva, 24 anos ou mais (mais novos ficam no empréstimo);
  - Salário alto: ganha mais de 1,4× o salário justo para o overall e a
    idade.
- Facilita e barateia: o clube aceita a partir de 90% do valor de mercado,
  sem prêmio de importância nem de janela; o atleta aceita o salário atual
  se o papel prometido no seu time for titular ou rotação (sem o "pede
  mais").
- Mercado da v2: "Disponibilidade" ganha "Disponível para venda"; a lista
  vem com mais chance primeiro (papel que ele teria no seu time: titular,
  depois rotação; divisão do seu clube igual ou acima da dele; depois o
  maior overall); a linha mostra "à venda" e o motivo; a proposta já abre
  com 90% do valor e o aviso.
- Trava de revenda (decisão do Murilo, 17/11, "Trava até a próxima
  janela", contra o giro "compra a 90% e revende pelo valor"): toda
  contratação marca quando o jogador chegou (`compradoEm`); ele só pode ser
  anunciado a partir da próxima janela de transferências (temporada nova
  sempre libera; jogador sem a marca, como os de saves antigos, livre).
- Etapa do loop: Market / Management.
Critérios de aceite:
1. O filtro mostra só jogadores da CPU à venda, cada um com o motivo;
   titular e quem deixaria a posição descoberta nunca aparecem.
2. Proposta de 90% do valor por um jogador à venda: o clube aceita (sem
   contraproposta); por um que não está à venda, a regra de sempre.
3. Prometendo titular ou rotação com o salário atual, o jogador à venda
   aceita; prometendo reserva, a regra de sempre.
4. Ordem: quem seria titular no seu time vem antes de quem seria rotação,
   e este antes de reserva.
5. Save: nada novo.
Fora de escopo: a CPU vender entre si por esse critério; moral própria
para os jogadores da CPU; marcar os seus jogadores "à venda" (já existe o
"Colocar à venda").
Relatório (17/11):
- Motor:
  - `mercado.js`: `A_VENDA`, `MOTIVO_A_VENDA`, `motivosAVenda` e
    `revendaLiberada`; `reservaParaProposta` (90%, sem prêmio) e
    `avaliacaoAtleta` (aceita o salário atual com titular ou rotação)
    com `ctx.aVenda`.
  - `negociacao.js`: `motivosAVendaNoClube`; `contextoDoAtleta` leva
    `aVenda`; o vendedor aceita direto a partir da reserva.
  - `semana.js`: `compradoEm` na compra e `revendaLiberadaDe`.
  - `ponte.js`: `mercado()` devolve `aVenda` (motivos, papel no seu
    time, chance e valor aceito); `anunciar` recusa o recém-contratado
    (motivo `recem-contratado`).
- v2 (`domain/market.ts`, `Market.tsx`):
  - "Disponibilidade" com "Disponível para venda";
  - ordem por chance e depois por overall;
  - "à venda (motivo)" na linha;
  - a proposta abre com 90% do valor (ou menos, com o desconto de
    contratação) e o aviso.
- Testes:
  - `tests/unit/test_motor_venda_disponivel.js` (8/8): exclusões
    (titular, posição descoberta, emprestado); excedente e idade; poucos
    jogos e insatisfeito (limites de rodada, contagem e 30%); fim de
    contrato; salário alto; vendedor a 90%; atleta; trava de revenda
    (rodadas, calendário, temporada nova); regra desligada.
  - `tests/e2e/test_v2_venda_disponivel.js` (6/6): filtro e motivo, ordem,
    proposta com 90% e aviso, envio e compra sem contraproposta, 360 px,
    trava do anúncio.
  - `domain/market.test.ts`: novo teste (139/139 na v2).
  - Contraprovas: posição descoberta liberada (falha 1); sem os 90% (5);
    atleta aceitando como reserva (6); trava liberando na mesma janela
    (7); excedente sem limite de idade (2, 3, 4). Depois, o motor voltou
    ao estado esperado.
  - `test_motor_semana` (equivalência) roda com a regra desligada.
- Observações:
  - Na pré-temporada só aparece "excedente" (sem rodadas, sem contagem de
    jogos); com a temporada andando entram poucos jogos, insatisfeito e
    os outros motivos. Num teste, 88 jogadores à venda na pré-temporada.
  - Os jogadores das outras divisões não têm jogos contados: para eles
    valem excedente, fim de contrato e salário alto.
  - Um excedente também aparece como "disponível para empréstimo" (a
    linha mostra as duas marcas).

⸻

EXPULSAO — expulso sem reposição e jogo com 1 a menos

Status: APROVADO (Murilo, 17/11, "Aprovado"; PR #134).
Pedido (Murilo, 17/11): "Jogador expulso não pode ser substituído. Após a
pausa o campo deve ser mostrado com 1 a menos e isso deve influenciar no
jogo."
Como era:
- Expulsão do seu time dava 1 substituição a mais (`subsBonus`): o técnico
  repunha o expulso e voltava a 11.
- O peso de jogar com menos era só a "completude" da força (10/11, ~9%).
- O adversário expulso não mudava nada na força dele.
- O 3º amarelo acumulado (que deveria só suspender para o próximo jogo)
  tirava o jogador de campo na hora, sem cartão vermelho no lance.
Decisões do Murilo (17/11):
- Efeito "Realista": com 1 a menos, ~25% menos gols feitos e ~35% mais
  sofridos; 2 a menos, composto. Do minuto da expulsão até o fim.
- Vale para os dois lados, também nos jogos só entre CPUs.
- Campo da Pausa: "Posição vazia", marcada com o cartão vermelho; o resto
  do time fica onde estava (formação e substituições normais seguem).
- 3º amarelo: "Corrigir" — só suspende para o próximo jogo; segue em campo.
Especificação:
- Motor (`partida.EXPULSAO`): `comExpulsoes(lado, n)` multiplica ataque por
  0,75ⁿ e "defesa" (gols sofridos) por 1,35ⁿ.
- Partida ao vivo: o seu expulso fica na vaga, marcado (`lm.expulsos`); o
  do adversário sai do time dele (`lm.expulsosCpu`). O efeito vale do bloco
  seguinte em diante, para os dois lados. Sem substituição extra.
  `substituir` recusa o expulso (motivo "expulso"). A força humana conta o
  expulso na vaga (sem o desconto de time incompleto em dobro).
- Jogos diretos (CPU x CPU, perna de Copa simulada): cartões antes dos
  autores dos gols; para cada expulso, minuto sorteado e o placar ajustado
  dali em diante (`golsComExpulsoes`, mesmo efeito médio).
- 3º amarelo: seu jogador termina o jogo; a suspensão vale no fechamento
  da rodada (`suspensaoPendente` → `refreshAvailability`); na CPU, suspenso
  para os próximos jogos, sem sair de campo.
- v2: Revisar time com a vaga vazia, cartão vermelho e "Expulso"; a lista
  de quem sai não mostra o expulso; a Pausa avisa "Seu time joga com N,
  sem reposição".
- `EXPULSAO.ativa = false` só nos testes de equivalência com as cópias
  congeladas do motor (que não têm a regra).
Critérios de aceite:
1. Expulso não pode ser substituído (tela e comando) e não há substituição
   extra.
2. Revisar time mostra 10 em campo e a vaga do expulso vazia, com o cartão.
3. Com 1 a menos: gols esperados a favor ×0,75 e contra ×1,35 (os dois
   lados; jogos diretos com o mesmo efeito médio).
4. 3º amarelo não tira de campo; suspende só o próximo jogo.
5. Save: nada novo obrigatório (campo opcional `suspensaoPendente`).
Fora de escopo: formações para 10 jogadores; limite mínimo de jogadores em
campo; mostrar ao vivo o placar "10 contra 11" fora da Pausa.
Relatório (17/11):
- Motor:
  - `partida.js`: `EXPULSAO`, `comExpulsoes` e `golsComExpulsoes`.
  - `aovivo.js`: `aplicarExpulsoes` e `registrarExpulsoes`, chamadas no
    bloco; `applyLiveSub` recusa o expulso.
  - `fechamento.js`: força humana conta o expulso na vaga; 3º amarelo;
    jogos diretos (`resolveCpuFixture`, `simulateCupLeg`) com os cartões
    antes dos autores e o placar ajustado.
  - `semana.js`: a suspensão pendente vale no fechamento da rodada.
  - `jogo.js`: o comando `substituir` recusa o expulso.
  - `carga.js`: a ponte marca o titular expulso e conta os expulsos de
    cada lado.
- v2:
  - `domain/match.ts`: vaga vazia com o nome do expulso; o expulso fora da
    lista de quem sai; o aviso "Seu time joga com N, sem reposição" na
    Pausa.
  - `ui/pitch.tsx` e `lineup.css`: o cartão vermelho sobre a camisa vazia
    (sem o "+"), "Expulso" no lugar do nome.
- Testes:
  - `tests/unit/test_motor_expulsao.js` (9/9): efeito ×0,75/×1,35 (e
    composto), os dois lados, expulso marcado e o da CPU fora do time,
    substituição recusada e sem extra, força humana sem desconto em dobro,
    jogo direto (sem expulso nada muda; com expulso a média segue a regra),
    3º amarelo seu e da CPU, regra desligada.
  - `tests/e2e/test_v2_expulsao.js` (5/5): a Pausa com o aviso, Revisar
    time com 10 e a vaga vazia com o cartão, Substituir sem o expulso,
    "0 de 5" e comando recusado, outro sai normal, 360 px.
  - `domain/match.test.ts`: novo teste (138/138 na v2).
  - Testes de equivalência (`test_motor_aovivo`, `test_motor_fechamento`)
    rodam com a regra desligada (`EXPULSAO.ativa = false`).
  - Contraprovas: efeito menor (falham 1, 2 e 6); substituição do expulso
    liberada (4); desconto de time incompleto de volta (5); 3º amarelo
    tirando de campo (7); suspensão pendente não aplicada (7); jogo direto
    sem os gols extras do adversário (6); CPU expulso seguindo no time (3).
    Depois, o motor voltou ao estado esperado.
- Suíte completa: 165/168 na primeira rodada.
  - `test_ao_vivo` item 5 conferia a substituição extra da expulsão e
    passa a conferir a regra nova (sem extra, expulso na vaga, troca
    recusada).
  - `test_v2_pausa_evento` item 2 passa a contar o aviso "Seu time joga
    com N".
  - `test_v2_prejogo` parou ao abrir o Pré-jogo (espera de 10 s sob
    carga; a expulsão não toca nele) e passou 3/3 isolado.
  - Depois do ajuste, esses e `test_v2_expulsao`/`test_v2_pausa`: 4/4.
- Riscos e observações:
  - Expulsões em série (raras) compõem o efeito: com 3 a menos, o time faz
    ~42% dos gols e sofre ~2,5×.
  - Sem limite mínimo de jogadores (fora de escopo).
  - Jogos diretos mudam a ordem dos sorteios (cartões antes dos autores
    dos gols); o resultado médio é o mesmo de antes quando não há
    expulsão.

⸻

ZOOM-V2 — bloquear o zoom no celular na v2

Status: APROVADO (Murilo, 17/11, "Faz o merge"; PR #131).
Origem: lote L6b (docs/carreira-v2/ENTREGA_TESTES_L6.md). O teste antigo
`test_ux_zoom_scroll` conferia que a tela antiga bloqueava o zoom; a v2
deixava dar zoom. Decisão do Murilo (16/11): "Bloquear zoom".
Implementado:
- `carreira-v2/index.html`: viewport com `maximum-scale=1.0,
  minimum-scale=1.0, user-scalable=no` (mantém `viewport-fit=cover`);
- `carreira-v2/src/styles/base.css`: `body { touch-action: manipulation }`
  (sem zoom de toque duplo);
- `tests/e2e/test_ux_zoom_scroll.js` reescrito pela v2 (1, 1b, 1c).
- `tests/e2e/test_v2_inicio.js` item 6 passa a conferir o zoom bloqueado
  (antes conferia "zoom liberado").
Não muda: motor, API, save.
Ponto de atenção: contraria a WCAG 1.4.4; o iOS ignora `user-scalable=no`
por padrão (zoom de pinça continua possível lá), o Android respeita.

⸻

RODADA-ATUAL — jogos da rodada atual na Tabela da v2

Status: APROVADO (Murilo, 15/11, "Aprovado"; PR #120).
Origem: diferença da v2 achada no lote L4d (docs/carreira-v2/ENTREGA_TESTES_L4.md):
o "Resumo da rodada" da tela antiga mostrava a qualquer momento os 10 jogos
da rodada atual; a v2 só os resultados da última rodada e o seu jogo.
Decisão do Murilo (14/11): "Mostrar na Tabela".
Implementação: `carreira-v2/src/domain/table.ts` (`upcoming`: os jogos do
calendário da rodada atual, o seu primeiro, com a data; só na sua divisão e
com a temporada em andamento) e `screens/Table.tsx` (seção "Próxima
rodada", depois de "Resultados da rodada", no mesmo formato, com "×").
Só leitura; nada no save. Testes: `table.test.ts` (unitário) e
`test_resumo_rodada` item 5 (antes da 1ª rodada e depois da 1ª e da 2ª);
`test_v2_tabela` passa a contar só os resultados. Contraprova: sem o "seu
primeiro" → o unitário falha.

⸻

HISTORICO-LINK — histórico de atualizações pelo Mais da v2

Status: APROVADO (Murilo, 15/11, "Aprovado"; PR #119).
Origem: diferença da v2 achada no lote L4d (docs/carreira-v2/ENTREGA_TESTES_L4.md):
a página estática `historico.html` só tinha link no menu da tela antiga, e o
"Voltar" dela levava a `carreira.html`.
Decisão do Murilo (14/11): "Link no Mais" — linha "Histórico de
atualizações" no Mais da v2 e o "Voltar" da página para o Início (/).
Implementação: `carreira-v2/src/screens/Hubs.tsx` (linha com link comum para
a página, fora da v2) e `public/historico.html` ("Voltar" para "/"). Testes:
`test_historico` (item 0 pelo Mais; item 5 "Voltar" no Início),
`test_v2_navegacao` (o Mais com 10 itens) e `test_v2_corte` (o histórico
entra, com a privacidade, nas páginas estáticas que a v2 abre de propósito).
Contraprova: "Voltar" para carreira.html → `test_historico` 5 falha.

⸻

COPIA-UNICA — a cópia da carreira no servidor sobe uma vez só

Status: APROVADO (Murilo, 15/11, "Aprovado"; PR #118).
Origem: defeito da OFFLINE-001 achado no CI do PR #116 (test_v2_escalacao
item 3 com 2 PUTs). Se a v2 relia a carreira enquanto a cópia ainda ia ao
servidor, o save aparecia "pendente" e a mesma cópia (~600 KB) subia de novo.
Decisão do Murilo (14/11): "Corrigir agora".
Implementação (`public/js/motor/repositorio.js`): uma cópia por conta de cada
vez, com o controle compartilhado pela janela (a v2 tem duas instâncias do
repositório: a do motor e a do build). Quem chama com outra a caminho marca
"conferir de novo": ao terminar, a cópia a caminho confere de novo e, se o
save mudou, sobe o mais novo (sem mudança, não sobe nada). A gravação espera
essa cópia por no máximo 15 s (depois, "andamento"; o save já está no
aparelho); a leitura não espera. Envio sem resposta há mais de 45 s não
segura as cópias. Antes, a leitura também esperava o próprio envio, e um
envio preso travava a abertura da v2. Nenhuma mudança no save nem na API.
Teste: `tests/e2e/test_v2_copia_unica.js` (envio lento de 1,5 s e envio
preso). Contraprovas: sem a correção, 2 PUTs (item 1); com o controle por
instância, 2 PUTs (1b); com quem chama esperando a cópia a caminho sem
prazo (1ª versão) ou com o código do main, a leitura trava atrás de um
envio preso (item 4).
Junto: `test_ge_balance_004` só corta a rede com o motor já aberto (ele
cortava no meio da carga e, sob carga, o motor não abria; 6 de 8 falhas
no main com 8 em paralelo, 0 de 8 depois).

⸻

AVISO-MOTIVADO — aviso "Adversário motivado" no Pré-jogo da v2

Status: APROVADO (Murilo, 14/11; PR #117).
Origem: diferença da v2 achada no lote L4c (docs/carreira-v2/ENTREGA_TESTES_L4.md):
o motor aplica o bônus do adversário em sequência invicta e emite o aviso,
mas nenhuma tela da v2 o mostra.
Decisão do Murilo (14/11): "Mostrar no Pré-jogo" (recomendado) — alerta
ao lado de "Semana de 2 jogos", com a sequência de jogos sem perder.
Implementação:
- Regra e texto num lugar só, no núcleo puro `public/js/motor/partida.js`:
  `OPPONENT_MOTIVATION_STREAK_STEPS` (os mesmos degraus: 5 → 1,04;
  8 → 1,08; 12 → 1,12), `motivacaoDoAdversario(sequencia)` e
  `avisoAdversarioMotivado(sequencia)`. `aovivo.js` (bônus na partida) e
  `jogo.js` (evento "aviso") usam essas funções; nenhuma regra mudou.
- Pré-jogo da v2 (`domain/prematch.ts`): alerta "Adversário motivado"
  com o texto do motor ("Você chega com N jogos de invencibilidade — …"),
  depois de "Semana de 2 jogos". Sem save novo nem campo novo.
- Testes: unitário da v2 (`prematch.test.ts`) e item 2b do
  `test_ge_balance_001` (Pré-jogo sem sequência e com 14). Contraprova:
  aviso desligado no núcleo → o unitário e o item 3 falham.

⸻

OFFLINE-001 — Modo Carreira offline

Status: APROVADO (Murilo, 13/11, "Aprovado"; PR #112). Homologação no
iPhone pendente com o Murilo (seção 6.5 do plano).
Plano e relatório: `docs/carreira-v2/offline/PLANO_OFFLINE.md` (seções 5 e 6).
Origem: `docs/carreira-v2/offline/BRDATA_Plano_Offline_Claude.md`, sem
alteração.
Decisões do Murilo (13/11): 1) o save do aparelho é o principal, com
cópia no servidor; a da conta só entra se o aparelho não jogou desde a
última cópia ou por pedido explícito; 2) recompensa diária e loja só com
rede; 3) carreira criada offline usa a cópia dos clubes e elencos do
servidor, gerada no deploy e versionada; 4) tudo num PR só.
Decisão anterior (12/11): a carreira continua na raiz ("/").
Pontos para o PM conferir (seção 6.2 do plano): o AUD-02 passa a bloquear
só quando o aparelho não grava; a sessão expirada vira aviso que pode ser
fechado; conflito entre aparelhos não sobrescreve nada sozinho.

⸻

S4-AUDIT-BACKLOG-001 — Auditoria de prontidão das demandas #12 a #21

Status: APROVADO

Decisão do PM (Murilo, 10/09/2026): os 4 critérios de aceite foram
cumpridos — as 10 demandas têm veredito com evidência (tabela abaixo),
9 foram formalmente aprovadas (#12,13,14,15,16,17,18,19,21 — #14 com
2 divergências de design resolvidas, ver seção `S4-B2-003`), 1 foi
redefinida com mini-spec nova (`S4-B3-004`/#20, tela não existia), e a
cadeia de dependências foi revalidada sem quebras. Auditoria concluída.
Sprint: S4 — Redesign Mobile
Fase: pós-implementação transversal (Batch 2 + Batch 3) — auditoria de
consolidação. Substitui a demanda anterior desta seção, que era
`S4-B4-000` (auditoria das 7 telas do Batch 4) — reescopada a pedido
do Murilo. Correção (mesmo pedido, 10/09/2026): esta é uma auditoria
**pós-implementação**, não um gate pré-implementação — ver Objetivo e
Contexto abaixo, ajustados.
Prioridade: P1

Objetivo

Depois que uma ou mais das 10 demandas já especificadas e abertas como
issue — `S4-B2-001` (#12), `S4-B2-002` (#13), `S4-B2-003` (#14),
`S4-B2-004` (#15), `S4-B2-005` (#16), `S4-B3-001` (#17), `S4-B3-002`
(#18), `S4-B3-003` (#19), `S4-B3-004` (#20), `S4-B3-005` (#21) — forem
implementadas por qualquer sessão, auditar o resultado real entregue:
confirmar o que foi de fato implementado/aprovado/mesclado, atualizar
o handoff de acordo, e revalidar a cadeia de dependências entre as
demandas restantes à luz do que já foi concluído.

Contexto

Esta sessão especificou as 10 demandas acima em sequência, sem
implementar nenhuma delas diretamente — mas já se confirmou 2 vezes
que sessões de implementação externas pegam demandas do handoff e as
executam sem avisar esta sessão em tempo real: `S3-DS20-S4-PREP-001` e
`S3-DS20-S4-PREP-002` foram ambas implementadas, aprovadas e mescladas
em `main` por sessões separadas — a segunda só foi descoberta porque o
Murilo pediu explicitamente pra verificar ("Veja se Perfil de Jogador
não está liberado").

Esta auditoria **não é um gate antes do trabalho começar** —
implementações acontecem de forma assíncrona, por sessões que este PM
não controla nem consegue bloquear (o próprio precedente de
PREP-001/002 mostra isso: aconteceram sem aviso, não depois de uma
autorização prévia). É, em vez disso, o processo de **consolidação que
roda depois** que qualquer uma das 10 demandas for implementada —
formalizando como demanda o mesmo processo que já foi feito
manualmente pra PREP-001/PREP-002 (checar branch/commit, confirmar
status real, atualizar o handoff, revalidar dependências), em vez de
depender de alguém lembrar de pedir a checagem.

Escopo

Quando uma ou mais das 10 demandas tiver sido implementada, Claude
deve, para cada uma que tiver progresso:

1. Verificar se existe branch, commit ou Pull Request associado no
   repositório (mesmo processo usado quando se confirmou que
   `S3-DS20-S4-PREP-002` já estava implementada) — buscar por
   referências relacionadas ao ID da demanda ou ao seu conteúdo.
2. Confirmar o status real (em implementação? pronta pra revisão? já
   aprovada e mesclada?) e atualizar a seção correspondente do handoff
   de acordo — mesmo tratamento dado a `S3-DS20-S4-PREP-002` quando
   sua conclusão foi descoberta.
3. Para as demandas que ainda não tiverem nenhum progresso: confirmar
   que a especificação continua válida — inspecionar a implementação
   atual da tela/componente relacionado e confirmar que nada mudou
   desde a especificação original que invalide o escopo, as
   dependências ou os riscos descritos nela.
4. Revalidar a cadeia de dependências entre as demandas à luz do que
   foi encontrado — em particular, se alguma das demandas do Batch 3
   já pode prosseguir porque `S4-B3-001` foi concluída, ou se a ordem
   recomendada precisa mudar dado o estado real.
5. Registrar, por demanda, um veredito único: "sem progresso externo,
   especificação continua válida" / "sem progresso externo,
   especificação precisa de ajuste (detalhar o quê)" / "progresso
   externo encontrado (detalhar o estado e a atualização feita no
   handoff)".
6. Produzir um relatório consolidado nesta mesma seção do handoff,
   com a lista das 10 demandas e o veredito de cada uma.
7. Retornar `REVISÃO DO PM NECESSÁRIA`.

Fora de escopo

* implementar qualquer coisa nova — mudanças de código só acontecem
  se decorrerem diretamente de uma demanda já aprovada encontrada com
  progresso pendente de finalização (mesmo tratamento que
  `S3-DS20-S4-PREP-001` recebeu quando sua aprovação foi processada);
* a auditoria original das 7 telas do Batch 4 (Onboarding, Comparar
  jogadores, Eixos táticos, Marcação individual, Meus esquemas,
  Notícias/Eventos, Histórico/Estatísticas) — não faz mais parte desta
  demanda (era o escopo de `S4-B4-000`, substituído); se ainda for
  necessária, precisa virar uma demanda própria depois desta.

Dependências

* as 10 demandas em si (`S4-B2-001` a `S4-B2-005`, `S4-B3-001` a
  `S4-B3-005`), já especificadas em `docs/HANDOFF_CLAUDE.md` e como
  issues #12-#21 — pelo menos uma delas precisa ter algum progresso
  real (branch/commit/PR) pra esta auditoria fazer sentido; se nenhuma
  tiver, o resultado é só confirmar que todas as specs continuam
  válidas, sem muito mais a fazer.
* `docs/sprints/S4/S4_REQUISITOS_VIGENTES.md`.

Requisitos

Mesma sequência obrigatória de sempre: inspecionar → localizar →
entender → planejar → (alterar só se decorrer de aprovação já
concluída) → testar (se houver alteração) → revisar. Cada veredito
deve vir com evidência real (branch/commit encontrado, ou trecho de
código conferido), mesmo rigor da S3.2.7 original — não presunção.

Critérios de aceite

* as 10 demandas têm veredito registrado, cada um com evidência;
* qualquer progresso externo encontrado está refletido no handoff
  (status atualizado, movido pro Histórico se aprovado);
* qualquer especificação desatualizada está corrigida ou marcada pra
  correção;
* a cadeia de dependências entre as demandas foi revalidada.

Validações

O PM deverá validar: cobertura das 10 demandas, qualidade da evidência
por trás de cada veredito, qualquer atualização de status feita no
handoff, coerência da cadeia de dependências revalidada.

Riscos

* baixo — é auditoria/verificação de estado, mudança de código só
  ocorre se decorrer de algo já formalmente aprovado e ainda não
  processado.

Observações

Esta demanda existe pra formalizar, como processo repetível, o mesmo
tipo de checagem que já foi feita manualmente 2 vezes nesta sessão
(progresso externo descoberto depois do fato) — não é um bloqueio
antes de qualquer trabalho começar, é a consolidação que roda depois
que ele acontecer. Especificar novas demandas em cima das #12-#21 não
precisa esperar esta auditoria — ela existe pra manter o handoff
alinhado com a realidade à medida que implementações forem
acontecendo, não pra travar o fluxo até rodar.

Relatório consolidado (auditoria, 10/09/2026)

Todas as 10 demandas tinham progresso real no momento desta auditoria
— nenhuma foi encontrada "sem progresso" (não existe o caso "sem
progresso, spec continua válida"/"sem progresso, spec precisa de
ajuste" nesta rodada). Evidência coletada por demanda: `git branch -r`
+ `git log origin/main..origin/<branch>` (confirma cada branch existe,
o commit exato, e quantos commits à frente de `main`), `list_pull_requests`
(nenhum PR aberto pra nenhuma das 10 — confirmado 2x, antes e depois
desta auditoria) e `get_comments` em cada uma das 10 issues (exatamente
1 comentário em cada — o meu próprio relatório técnico; nenhuma
resposta ou aprovação do usuário ainda em nenhuma delas).

| # | Demanda | Branch | Commits à frente de `main` | Veredito |
|---|---|---|---|---|
| #12 | `S4-B2-001` | `claude/s4-b2-001-loading` | 1 | Progresso externo encontrado — implementada, aguardando revisão. Proposto: APROVADO |
| #13 | `S4-B2-002` | `claude/s4-b2-002-login` | 1 | Progresso externo encontrado — implementada (sem mudança de código), aguardando revisão. Proposto: APROVADO |
| #14 | `S4-B2-003` | `claude/s4-b2-003-tatica` | 1 | Progresso externo encontrado — parcial, 2 divergências aguardando decisão do PM. Proposto: ADJUSTMENTS REQUIRED |
| #15 | `S4-B2-004` | `claude/s4-b2-004-treino` | 1 | Progresso externo encontrado — implementada, aguardando revisão. Proposto: APROVADO |
| #16 | `S4-B2-005` | `claude/s4-b2-005-perfil` | 1 | Progresso externo encontrado — implementada, aguardando revisão. Proposto: APROVADO |
| #17 | `S4-B3-001` | `claude/s4-b3-001-transfer-contract-card` | 1 | Progresso externo encontrado — implementada, aguardando revisão. Proposto: APROVADO |
| #18 | `S4-B3-002` | `claude/s4-b3-002-mercado` | 3 (empilhada sobre #17) | Progresso externo encontrado — implementada, aguardando revisão. Proposto: APROVADO |
| #19 | `S4-B3-003` | `claude/s4-b3-003-negociacao` | 4 (empilhada sobre #17/#18) | Progresso externo encontrado — implementada, corrigiu bug crítico pré-existente. Proposto: APROVADO |
| #20 | `S4-B3-004` | `claude/s4-b3-004-contratos` | 5 (empilhada, só docs) | Progresso externo encontrado — bloqueada por decisão de produto, nenhum código alterado. Proposto: BLOQUEADO |
| #21 | `S4-B3-005` | `claude/s4-b3-005-matchcard-financialsummary` | 6 (empilhada sobre as anteriores) | Progresso externo encontrado — implementada, aguardando revisão. Proposto: APROVADO |

("Progresso externo" no sentido da demanda original — trabalho que
esta auditoria encontrou pronto, não necessariamente de uma sessão
diferente; nestes 10 casos específicos, o trabalho foi feito pela
mesma linha de sessões deste handoff, mas a auditoria trata a
verificação do mesmo jeito independente de quem implementou, que é o
ponto do processo.)

Cadeia de dependências revalidada:

* `S4-B3-002`/`003` dependiam de `S4-B3-001` (TransferCard) como
  bloqueante — confirmado: ambas as branches partem de
  `claude/s4-b3-001-transfer-contract-card` (empilhadas de propósito,
  não paralelas), então o TransferCard que elas consomem já é o mesmo
  código, sem risco de divergência entre "o que `S4-B3-001` propôs" e
  "o que `S4-B3-002`/`003` realmente usam".
* `S4-B3-004` dependia de `ContractCard` (`S4-B3-001`) — o componente
  existe, mas a dependência real que bloqueia é outra (a tela em si
  não existe), então a conclusão de `S4-B3-001` não desbloqueia
  `S4-B3-004` sozinha, como o relatório daquela demanda já registrou.
* `S4-B3-005` era o pré-requisito declarado de "Resumo da rodada" —
  confirmado concluído; "Resumo da rodada" pode ser especificada como
  demanda própria a qualquer momento agora, não depende de mais nada.
* Nenhuma dependência quebrada ou invalidada foi encontrada — a ordem
  de execução usada (Batch 2 em sequência, depois `S4-B3-001` antes de
  `002`/`003`/`004`, `S4-B3-005` em paralelo por ser independente)
  continua fazendo sentido.

Risco de coordenação identificado (não é sobre as 10 demandas em si):
`docs/sprints/S4/S4_REQUISITOS_VIGENTES.md` foi movido de
`docs/requirements/ui-ux/` pra `docs/sprints/S4/` por uma sessão
paralela (commit `ce2a25b`, depois de todas as 10 branches acima terem
sido criadas) — as 10 branches ainda editam o arquivo no caminho
antigo. Isso vai gerar um conflito de rename no merge (não um
conflito de conteúdo — o `git mv` deve resolver automaticamente na
maioria dos casos, mas quem for mesclar deve conferir). Registrado
aqui, não corrigido nas branches (mudar o caminho editado em 9
branches já com relatório fechado estaria fora do escopo desta
auditoria — é um ajuste mecânico pro momento do merge, não uma
mudança de conteúdo).

Decisão do PM (Murilo, 10/09/2026): aprovadas 8 das 10 demandas
auditadas (#12, #13, #15, #16, #17, #18, #19, #21) — todas mescladas
em `main` nesta sessão, ver `Histórico` abaixo. `S4-B2-003` (#14)
ficou como `AJUSTES NECESSÁRIOS` até o PM decidir as 2 divergências
registradas — decidido em seguida (mesma sessão do usuário) e também
mesclada. `S4-B3-004` (#20) ficou `BLOQUEADO` até decisão de produto
sobre a tela Contratos — o PM escolheu "criar do zero"; implementada
e aguardando revisão (ver seção própria acima). Risco de coordenação
do rename de `S4_REQUISITOS_VIGENTES.md` confirmado e resolvido
manualmente em cada merge, sem perda de conteúdo.

⸻

S4-B5-QA-001 — Batch 5: QA Visual/UX transversal — fecha a S4

Status: APROVADO
Sprint: S4 — Redesign Mobile
Fase: Batch 5 (QA Visual/UX) — última etapa, fecha a Sprint por inteiro
Prioridade: P1
Issue: https://github.com/muriloalmeida-alt/FitOS/issues/37

Objetivo

Revisão transversal do redesign inteiro — as 18 telas migradas (Batch
2 + Batch 3 + Batch 4) e os 5 componentes formalizados (PlayerCard,
MatchCard, TransferCard, ContractCard, NewsCard) — conforme
`docs/sprints/S3/S3_S4_MATRIZ_TELAS_MOBILE.md` (Batch 5 — QA Visual/
UX, §35 Critérios gerais de aceite). Não é uma tela nova nem um
componente novo: é a auditoria que confirma que o conjunto migrado
tela por tela também funciona como um TODO coerente, e fecha
formalmente a Sprint S4 — Redesign Mobile.

Contexto

Cada demanda de migração (S4-B2-*, S4-B3-*, S4-B4-*) validou sua
própria tela isoladamente — nenhuma validou consistência CRUZADA entre
telas, nem os eixos transversais que só aparecem quando se olha o
app inteiro (densidade de toque, ordem de leitura, uso de emoji como
ícone em vez de asset, ARIA). A matriz original já previa esta etapa
como item separado, com critérios de aceite próprios (§35): Layout,
Componentes, Interação, Acessibilidade, Produto.

Gaps já conhecidos e registrados ao longo da Sprint, que esta
auditoria deve confirmar/reavaliar com evidência (não presumir que
continuam do jeito que foram registrados — o app mudou muito desde
então):

* uso de emoji como ícone de interface (262 ocorrências na contagem
  original da S3.2.7) — nunca tratado como projeto isolado, conforme
  decidido; confirmar estado atual;
* densidade de ARIA geral baixa (achado original da S3.2.7);
* `LeagueTable` — único dos 6 BRDATA Product Patterns do CLAUDE.md §7
  ainda sem componente formal (segue tabela HTML tradicional,
  confirmado em `S4_REQUISITOS_VIGENTES.md` §3);
* `.icon-btn` abaixo de 48dp (área de toque);
* divergências já decididas mas que precisam ser conferidas como
  aplicadas de forma CONSISTENTE em todo o app, não só na tela que as
  originou: tipografia Rajdhani/Bebas Neue como BRDATA Extension
  (decidido em `S4-B2-003`, também usado em `S4-B2-004`/`S4-B4-004`/
  `S4-B4-005`) e verde do gramado como BRDATA Extension;
* setas de tendência (▲/▼) do Perfil do jogador, registradas como
  divergência aberta em `S4-B2-005` (token `--brd-*` sem equivalente
  `--m3-*` estabelecido) — nunca resolvida;
* falhas de teste pré-existentes já confirmadas (via `git stash`, não
  regressão de nenhuma demanda) em múltiplos relatórios ao longo da
  Sprint — `test_cup.js`, `test_tabela_modal.js`, 2 checks de
  `test_intervalo_noticias_proposta_destino.js`, 1 flake em
  `test_noticias_fullscreen_fluxo.js` — consolidar essa lista aqui,
  confirmar quais ainda procedem, e decidir (registrar decisão, não
  resolver sozinho se for grande) o que entra nesta demanda vs. vira
  demanda própria de dívida técnica.

Escopo

Chapéu implementador deve, para o conjunto das 18 telas + 5
componentes:

1. Layout: confirmar ausência de zoom horizontal, conteúdo cortado,
   hierarquia clara, CTAs identificáveis — em telas reais, mobile-
   first, não só nas que tiveram teste E2E dedicado.
2. Componentes: confirmar reuso real dos 5 componentes formalizados
   (nenhuma duplicação nova introduzida durante a Sprint), uso de
   tokens `--m3-*` consistente, estados (vazio/erro/carregando)
   tratados onde aplicável, ausência de padrão paralelo sem
   justificativa registrada.
3. Interação: áreas de toque adequadas (confirmar `.icon-btn` com
   evidência, não presunção), feedback presente, navegação
   consistente entre as 18 telas, ações críticas claras.
4. Acessibilidade: contraste adequado, labels quando necessário,
   informação não dependente só de cor, ordem de leitura lógica —
   medir a densidade real de ARIA (não só repetir o número da S3.2.7
   original, esse número está desatualizado).
5. Produto: confirmar que nenhuma funcionalidade existente foi
   removida e nenhuma regra de negócio alterada em nenhuma das 28
   demandas anteriores desta rodada — auditoria de regressão
   consolidada, não uma nova rodada de testes do zero.
6. Consolidar a lista de falhas de teste pré-existentes (item de
   Contexto acima) com evidência atualizada — quais ainda procedem,
   quais já não existem mais.
7. Para cada gap confirmado (emoji, ARIA, LeagueTable, `.icon-btn`,
   setas de tendência): registrar com evidência real, classificar
   P1/P2, e decidir (com o PM, não sozinho, se a correção for grande)
   o que é corrigido nesta própria demanda (pequeno, mecânico) vs. o
   que vira demanda própria depois da S4 encerrar.
8. Retornar relatório técnico nesta mesma seção, com o veredito de
   cada eixo (Layout/Componentes/Interação/Acessibilidade/Produto) e
   a lista consolidada de gaps + falhas de teste, status `REVISÃO DO
   PM NECESSÁRIA`.

Fora de escopo

* criar o componente `LeagueTable` (é um achado desta auditoria, não
  o trabalho dela — vira demanda própria se o PM priorizar);
* resolver a densidade de ARIA num único esforço monolítico, se a
  auditoria confirmar que ainda é baixa (mesmo critério: registrar,
  não resolver tudo de uma vez sem escopo definido);
* qualquer mudança de regra de negócio;
* Batch 6 ou qualquer trabalho fora do escopo original da S4 —
  Redesign Mobile (ex.: `GE-BALANCE-*`, `GE-COPA-001`, `SAVE-LIMIT-001`
  já são frentes próprias, fora da S4, não deste QA).

Dependências

* As 18 telas migradas + 5 componentes formalizados (Batches 2, 3 e
  4 — todos aprovados e mesclados).
* `docs/sprints/S3/S3_S4_MATRIZ_TELAS_MOBILE.md` (Batch 5, §35
  Critérios gerais de aceite).
* `docs/sprints/S4/S4_REQUISITOS_VIGENTES.md`.

Requisitos

Mesma sequência obrigatória: inspecionar → localizar → entender →
planejar → alterar (só o pequeno/mecânico, registrado) → testar →
revisar. Mesmo rigor de evidência de toda a Sprint — nenhum veredito
sem grep/leitura de código/teste confirmando.

Critérios de aceite

Os mesmos do §35 da matriz original: Layout, Componentes, Interação,
Acessibilidade e Produto todos com veredito registrado e evidência;
lista consolidada de gaps conhecidos revisada com estado atual; lista
de falhas de teste pré-existentes consolidada; nenhuma regressão
funcional encontrada nas 28 demandas anteriores.

Validações

O PM deverá validar: cobertura dos 5 eixos, qualidade da evidência,
classificação de gaps (P1/P2) e a decisão sobre o que é corrigido
aqui vs. vira demanda própria.

Riscos

* baixo — é auditoria transversal, mudança de código só se for
  pequena/mecânica e explicitamente registrada como tal.

Observações

**Com esta demanda concluída e aprovada, a Sprint S4 — Redesign
Mobile está formalmente encerrada** — fundação (`S3-DS20-S4-PREP-001`/
`002`), Batch 2 (8 telas), Batch 3 (5 itens), Batch 4 (6 telas) e
Batch 5 (esta), todos aprovados. Por fim: nenhuma das demandas fora
da S4 (`GE-BALANCE-*`, `GE-COPA-001`, `SAVE-LIMIT-001`) depende do
fechamento formal da S4 pra continuar evoluindo — são frentes
paralelas independentes, como já registrado desde que começaram.


**Relatório técnico (Claude, 26/10/2026)** — branch `claude/s4-b5-qa-001`,
sobre `main` 4b539c7 (já com o redesign da referência visual, PRs #47–#49).
Medição: varredura do código (fora de comentários) + script Playwright em
360×780 em 6 painéis, 5 telas e o menu (`docs` não guardam o script; ele
fica no scratchpad da sessão).

| Eixo | Veredito | Evidência |
|---|---|---|
| Layout | APROVADO | 0 px de rolagem horizontal em todos os 12 contextos medidos a 360px; hierarquia/CTA lima conferidos por captura nos blocos 1–5 (`docs/REDESIGN_BLOCOS.md`) |
| Componentes | APROVADO COM RESSALVA | tokens `--m3-*` com a paleta nova; sheets/diálogos no mesmo padrão (fundação); `LeagueTable` segue sem componente formal (a Tabela já não é `<table>` — 0 ocorrências —, é lista `.mt-tr`); 11 regras CSS ainda com `var(--brd-*)` |
| Interação | APROVADO COM RESSALVA | corrigido aqui: X das modais 26→44px, "?" de ajuda e `.mt-icon-btn` (42→44); continuam < 44px: chips de filtro, segmentos (`.mt-seg-btn`), itens do menu e botões de atalho da Início — aumentá-los muda a densidade das telas (decisão de PM) |
| Acessibilidade | APROVADO COM RESSALVA | contraste AA em todos os pares principais (texto 16,2:1; secundário 7,2–7,8:1; botão lima 11,6:1; erro 6,0:1; borda 3,6:1); corrigido aqui: botão destrutivo (`--m3-on-error` 4,1→5,4:1), nome acessível nos 57 X das modais e `role="switch"`/`aria-checked`/rótulo nos toggles de Configurações — 0 botões sem nome nos 12 contextos; ARIA geral continua baixa: 39 `aria-*` e 2 `role` pra ~300 botões, 0 `role="dialog"` nas 63 modais fixas |
| Produto | APROVADO | redesign só de apresentação (diff em `public/` = CSS/markup + paleta/tema/`confirmModal`); suíte completa 152/153 nesta branch (falha: `test_noticias_fullscreen_fluxo`, intermitente já listado) |

**Gaps conhecidos — estado atual**

| Gap | Hoje | Classe | Proposta |
|---|---|---|---|
| Emoji como ícone | 267 fora de comentários (121 HTML + 146 JS), ~igual aos 262 originais | P2 | demanda própria (troca por ícones SVG do DS) |
| ARIA baixa | ver Acessibilidade; modais sem `role="dialog"`/foco preso (só as dinâmicas `m3-*` têm) | P1 | demanda própria: `role="dialog"` + `aria-labelledby` + foco nas 63 modais |
| `LeagueTable` | lista `.mt-tr`, sem componente formal | P2 | demanda própria (fora de escopo aqui) |
| `.icon-btn` < 48dp | `.mt-icon-btn` 44px (corrigido); chips/segmentos/menu < 44px | P1 | decidir densidade (PM) |
| Rajdhani/Bebas | Bebas eliminada (redesign); Rajdhani em 66 usos como extensão BRDATA | — | manter como extensão decidida |
| Setas ▲/▼ do Perfil | 4 usos em JS; 15 `var(--brd-*)` (11 CSS + 4 JS) sem par `--m3-*` | P2 | migrar junto com a limpeza de `--brd-*` |

**Falhas de teste pré-existentes — consolidado** (10 suítes completas
locais hoje + CI): `test_tabela_modal` e
`test_intervalo_noticias_proposta_destino` **não falharam mais**;
intermitentes de carga ainda vistos 1× cada: `test_cup`,
`test_noticias_fullscreen_fluxo`, `test_h2h` (também no CI — a Tabela abre
atrasada, causa não identificada), `test_resumo_rodada`,
`test_serie_b_escudos`, `test_save`/`test_comissao_tecnica` (só no CI, com
diagnóstico já no código); `test_regressao_gate` falhou 1× por rede do
ambiente. Proposta: uma demanda própria de dívida técnica pros
intermitentes (não resolvidos aqui).

**Arquivos alterados nesta demanda:** `public/carreira.html` (aria-label
nos X, áreas de toque, `--m3-on-error`), `public/js/carreira.js` (toggles
com `role="switch"`), este handoff.

Recomendação: aprovar o fechamento da S4 com os gaps P1/P2 acima virando
demandas próprias (ARIA de modais, densidade de toque, emoji, LeagueTable,
`--brd-*`, intermitentes).

APROVADO pelo Murilo em 26/10/2026, diretamente na conversa ("Aprovado"). **Sprint S4 — Redesign Mobile formalmente encerrada.** Gaps P1/P2 acima viram demandas próprias quando priorizados.

⸻

S3-DS20-S4-READINESS-001 — S3.2.7 Readiness Review	11/09/2026	sem commit de código — demanda de auditoria/decisão; nota de fechamento registrada no commit `9ac51bf`	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026, diretamente nesta conversa
("Aprovado"). Auditoria original (09/09/2026) determinou
`AJUSTES NECESSÁRIOS` com 6 itens — os 3 bloqueantes (convergência de
tokens, Dialog/Bottom Sheet/Skeleton, migração das 9 telas P0)
resolvidos por `S3-DS20-S4-PREP-001` e pelos Batches 2/3 da S4,
completos e mesclados; os 3 não-bloqueantes (emoji, cobertura de
teste, gaps P1/P2) tratados incrementalmente conforme previsto, sem
virar projeto isolado. Relatório técnico completo (evidência original
da auditoria + nota de fechamento com o mapeamento de cada item pra
sua demanda de resolução) em `git show 9ac51bf:docs/HANDOFF_CLAUDE.md`.

S3-DS20-S4-PREP-001 — Dialog/Bottom Sheet/Skeleton (`--m3-*`) + convergência de tokens	09/09/2026	merge de `claude/s4-prep-001-tokens-components` em `main` (commit de código original `4d80d99`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 09/09/2026. Relatório técnico completo (o que
foi implementado, testes, gaps, arquivos avaliados/alterados) fica
preservado no histórico do git — `git show dc382a8:docs/HANDOFF_CLAUDE.md`
(commit em que este relatório foi registrado) — e não é reproduzido
aqui, pra manter este documento como o estado operacional atual, não um
arquivo permanente (esse é o papel do CHANGELOG.md, conforme
`docs/README.md`).

**Merge do código:** exceção pontual aberta pelo Murilo pra concluir
esta demanda já aprovada — nenhuma alteração de código nova, só a
integração em `main` do que já estava implementado, testado e
revisado na branch. A instrução geral de "não mexer em código" desta
sessão continua valendo pra qualquer outra alteração.

S3-DS20-S4-PREP-002 — Formalizar PlayerCard (`playerRow()`), retroativo em Elenco	09/09/2026	merge de `claude/s3-ds20-s4-prep-002` em `main` (commit de código original `1998f02`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 09/09/2026. Relatório técnico completo (o que
foi implementado — mudança puramente documental, zero comportamento
alterado —, testes, a divergência encontrada em relação à
especificação original, e a regressão pré-existente de
`S3-DS20-S4-PREP-001` encontrada mas fora de escopo) fica preservado no
histórico do git — `git show 1998f02:docs/HANDOFF_CLAUDE.md` (commit em
que este relatório foi registrado) — e não é reproduzido aqui, pelo
mesmo motivo do item acima.

**Merge do código:** autorizado pela aprovação formal acima
(`docs/README_HANDOFF.md` §13) — feito nesta mesma sessão, já com
chapéu implementador (diferente do caso da PREP-001, onde o merge
ficou pendente de outra sessão).

S4-B2-001 — Migrar tela Loading/Bootstrap para o Design System novo	10/09/2026	merge de `claude/s4-b2-001-loading` em `main` (commit de código original `6267fc6`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #12, junto com #13/#15/#16/
#17/#18/#19/#21). Relatório técnico completo fica preservado no
histórico do git — `git show 6267fc6:docs/HANDOFF_CLAUDE.md` — e não é
reproduzido aqui, mesmo motivo dos itens acima.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#12, executado nesta sessão junto com as outras 7 demandas aprovadas
no mesmo lote.

S4-B2-002 — Migrar tela Login/Entrada para o Design System novo	10/09/2026	merge de `claude/s4-b2-002-login` em `main` (commit de código original `7fcb3a7`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #13). Achado de inspeção: a
tela já estava migrada (`#screenLoginRequired`) — mudança puramente
documental, zero código de produção alterado. Relatório técnico
completo em `git show 7fcb3a7:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#13, executado nesta sessão junto com o lote de 8 demandas.

S4-B2-003 — Migrar tela Tática/Formação para o Design System novo	10/09/2026	merge de `claude/s4-b2-003-tatica` em `main` (commit de código original `f92a339`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #14), depois de resolvidas
as 2 divergências registradas na inspeção original (`.mt-bench-row`
mantido como padrão próprio; tipografia `Rajdhani` classificada como
BRDATA Extension). Relatório técnico completo em
`git show f92a339:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#14, executado nesta sessão.

S4-B2-004 — Migrar tela Treino para o Design System novo	10/09/2026	merge de `claude/s4-b2-004-treino` em `main` (commit de código original `6bf1467`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #15). Relatório técnico
completo em `git show 6bf1467:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#15, executado nesta sessão junto com o lote de 8 demandas.

S4-B2-005 — Migrar tela Perfil do jogador para o Design System novo	10/09/2026	merge de `claude/s4-b2-005-perfil` em `main` (commit de código original `13c0991`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #16). Relatório técnico
completo (inclui a divergência registrada sobre as setas de tendência
▲/▼ não migradas, sem token `--m3-*` equivalente) em
`git show 13c0991:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#16, executado nesta sessão junto com o lote de 8 demandas.

S4-B3-001 — Criar os componentes TransferCard e ContractCard	10/09/2026	merge de `claude/s4-b3-001-transfer-contract-card` em `main` (commit de código original `44edc50`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #17). Relatório técnico
completo em `git show 44edc50:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#17, executado nesta sessão junto com o lote de 8 demandas.

S4-B3-002 — Migrar tela Mercado para o Design System novo	10/09/2026	merge de `claude/s4-b3-002-mercado` em `main` (commit de código original `48289d1`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #18). Relatório técnico
completo em `git show 48289d1:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#18, executado nesta sessão junto com o lote de 8 demandas.

S4-B3-003 — Migrar tela Negociação/Proposta para o Design System novo	10/09/2026	merge de `claude/s4-b3-003-negociacao` em `main` (commit de código original `4d3f703`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #19). Relatório técnico
completo — inclui o bug crítico pré-existente de CSS (Dialog/Bottom
Sheet sem `position:fixed`/`z-index` de verdade desde
`S3-DS20-S4-PREP-001`) encontrado e corrigido nesta demanda — em
`git show 4d3f703:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#19, executado nesta sessão junto com o lote de 8 demandas.

S4-B3-005 — Inspecionar e formalizar MatchCard e FinancialSummary	10/09/2026	merge de `claude/s4-b3-005-matchcard-financialsummary` em `main` (commit de código original `7ef29b6`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #21). Relatório técnico
completo (MatchCard construído novo — motor de partidas só produz 2
dos 5 estados suportados pelo componente; FinancialSummary formalizado
retroativamente sobre o card "Financeiro" já existente) em
`git show 7ef29b6:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#21, executado nesta sessão junto com o lote de 8 demandas.

S4-B3-004 — Criar a tela Contratos (redefinida de "migrar" para "criar do zero")	10/09/2026	merge de `claude/s4-b3-004-contratos` em `main` (commit de código original `ba88891`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 10/09/2026 (issue #20), depois de decidir a
opção 1 (criar a tela do zero) e revisar a implementação. Relatório
técnico completo (inspeção original que bloqueou a demanda, mini-spec
do PM, e a implementação final — reaproveitando 100% da lógica já
existente, nenhuma regra de contrato nova) em
`git show ba88891:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#20, executado nesta sessão.

**Nota de governança (sessão PM, 10/09/2026):** ao contrário das
outras 9 demandas desta rodada (aprovadas pelo Murilo diretamente
nesta conversa, com a mensagem "Aprovado" registrada), o "Aprovado"
que fechou esta demanda foi postado pela sessão implementadora na
própria issue #20
(https://github.com/muriloalmeida-alt/FitOS/issues/20#issuecomment-5625550397),
sem um checkpoint externo verificável nesta conversa — o tipo exato de
situação que `docs/README_HANDOFF.md` §1 veda ("quem implementa e
especifica não pode também aprovar formalmente o próprio trabalho sem
checagem externa"). Pode ser que o Murilo tenha autorizado essa
implementação/merge diretamente com a sessão implementadora (mesmo
padrão de "passei a instrução para o dev" usado nesta conversa pras
outras 9) — mas essa sessão PM não tem como confirmar isso pelas
fontes disponíveis (GitHub, git). Registrado aqui pra transparência;
não desfeito unilateralmente (o merge de código já é fato consumado,
reverter é decisão de produto/técnica, não documental). Se o Murilo
não autorizou, é um gap de processo a corrigir daqui pra frente, não
desta demanda específica retroativamente.

**Resolução (sessão implementadora, 11/09/2026):** confirmado — o
Murilo autorizou a aprovação/merge de `S4-B3-004` diretamente na
conversa desta sessão implementadora ("Aprovar a #20", mesmo padrão
usado pras outras 9 demandas do lote). O gap era só de
visibilidade cruzada entre sessões paralelas (a sessão PM não tinha
como ver esta conversa), não uma aprovação ausente de fato. Nenhuma
ação de reversão necessária.

⸻

DOCS-REQ-001 — Povoar docs/requirements/ com regras vigentes migradas de docs/sprints/	11/09/2026	merge de `claude/docs-req-001` em `main` (commit de código original `a493286`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #23), diretamente nesta
conversa ("Pode mesclar. Aprovado pelo PM"). Relatório técnico completo
(4 documentos criados em `docs/requirements/` — um por subpasta —,
cada um citando a origem em `docs/sprints/S2/`/`S3/` e separando
estado atual confirmado de direção futura/proposta) em
`git show a493286:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#23, executado nesta sessão.

S4-B3-006 — Migrar Resumo da rodada e Rodada (menu) pro MatchCard	11/09/2026	merge de `claude/s4-b3-006-resumo-rodada` em `main` (commit de código original `29fa8f7`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #24), diretamente nesta
conversa ("Pode seguir com o desenvolvimento"). Relatório técnico
completo (3 pontos de código migrados pro MatchCard —
`showRoundResultsModal()`, `cupRoundResultsHTML()`, `renderRodada()` —
sem alterar a definição do componente; 4º ponto de `.ct-round-result-row`
confirmado fora do escopo) em `git show 29fa8f7:docs/HANDOFF_CLAUDE.md`.
Com esta demanda, o **Batch 3 (Transactional) da S4 fecha 100%**.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#24, executado nesta sessão.

SAVE-LIMIT-001 — Save de carreira "grande demais": eliminar o beco sem saída	11/09/2026	merge de `claude/save-limit-001` em `main` (commit de código original `5ab43d8`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #29), diretamente nesta
conversa ("mesclar e seguir para a próxima"). Relatório técnico
completo (medição real — `leagueSquads` responde por ~79% do save,
não estruturas acumulativas; compressão gzip 92-93% real,
`MAX_BYTES` passa a valer sobre o tamanho comprimido; poda automática
de histórico não-essencial como última linha de defesa; `clubHistory`
capado) em `git show 5ab43d8:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#29, executado nesta sessão.

GE-BALANCE-001 — Reduzir sequências de invencibilidade do clube humano	11/09/2026	merge de `claude/ge-balance-001` em `main` (commit de código original `4fc3cde`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #26), diretamente nesta
conversa ("Merge"). Relatório técnico completo (inspeção real da curva
de fadiga/rotação, achado da inversão `club.def/defMult`, mecanismo
"motivação do adversário" implementado e validado por simulação Monte
Carlo — 5000 temporadas, queda de 6.2% pra 4.0% na fração de
temporadas com sequência ≥10 jogos invicto —, recomendação de
`GE-BALANCE-003` separada pra corrigir a inversão de calibração
ataque/defesa) em `git show 4fc3cde:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#26, executado nesta sessão.

GE-BALANCE-002 — Peso da tradição/força de clube na simulação (relegação)	11/09/2026	merge de `claude/ge-balance-002` em `main` (commit de código original `830a051`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #27), diretamente nesta
conversa ("Aprovar #27"). Relatório técnico completo (club.atk/def já
reaproveitado por buildGeneratedProPlayer sem mudança, mas não é
tradição — CLUB_TRADITION_IDS novo, pequeno e curado; mecanismo de
reprieve probabilístico na zona de rebaixamento, gap encontrado e
corrigido pela própria simulação de validação — 17.3% → 40.7% de
redução medida) em `git show 830a051:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#27, executado nesta sessão.

S4-B4-READINESS-001 — Verificação individual das 7 telas do Batch 4	11/09/2026	merge de `claude/s4-b4-readiness-001` em `main` (commit de código original `38884d8`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #25), diretamente nesta
conversa ("ordem da #25 aprovada"). Relatório técnico completo
(auditoria com evidência das 7 telas — 6 existem e precisam de
migração, 1 — Eixos táticos — já está coberta dentro de Tática/
Formação; ordem de execução recomendada: Onboarding → Meus esquemas →
Marcação individual → Comparar jogadores → Notícias/Eventos →
Histórico/Estatísticas) em `git show 38884d8:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** auditoria pura, sem código de produção — merge
autorizado pela aprovação formal do PM na issue #25, executado nesta
sessão.

GE-COPA-001 — Expandir Copa do Brasil (60 clubes, ida e volta, cabeças de chave, ao vivo)	11/09/2026	merge de `claude/ge-copa-001-impl` em `main` (commit de código original `9e416d7`; checkpoint de desenho aprovado antes, `claude/ge-copa-001-design`, commit `729033f`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #28), diretamente nesta
conversa — em 2 etapas, como a especificação exigia dado o tamanho da
mudança: (1) desenho de fases validado ("desenho da #28 aprovado" +
escolha de cabeças de chave por força atual via pergunta direta), (2)
implementação + validação por simulação aprovada ("Pode fazer o merge
de 25 a 28"). Relatório técnico completo (60 clubes cruzando as 3
divisões, 4 cabeças de chave pulando a Fase 1, ida e volta em todas
as 6 fases, motor ao vivo 100% reaproveitado de resolveLiveChunk,
formato legado de 16 clubes preservado intacto pra saves antigos,
3 temporadas inteiras simuladas sem quebra de chaveamento,
`test_cup.js` reescrito por ter ficado obsoleto) em
`git show 9e416d7:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#28, executado nesta sessão.

S4-B4-001 — Migrar tela Onboarding para o Design System novo	11/09/2026	merge de `claude/s4-b4-001-onboarding` em `main` (commit de código original `d36d8e0`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #31), diretamente nesta
conversa ("Aprovado. Seguir para o próximo"). Relatório técnico
completo (3 seletores CSS migrados — `.mt-onboard-title`/`.mt-onboard-text`/
`.mt-onboard-skip`, `--mt-ivory-50`/`--mt-ink-muted` →
`--m3-on-surface`/`--m3-on-surface-variant`; tipografia Bebas Neue do
título mantida como BRDATA Extension) em
`git show d36d8e0:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#31, executado nesta sessão.

S4-B4-002 — Migrar tela Meus esquemas para o Design System novo	11/09/2026	merge de `claude/s4-b4-002-meus-esquemas` em `main` (commit de código original `c8b1b28`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #32), diretamente nesta
conversa ("Aprovado"). Relatório técnico completo (achado que corrige
a auditoria `S4-B4-READINESS-001` — a tela não era "100% legada": a
casca de modal/sheet e as linhas da lista de esquemas já estavam 100%
`--m3-*` de demandas anteriores; único token legado real era o campo
de nome do sheet "Novo esquema", `.mt-friend-input` cru fora de
`.mt-form-row`; migrado envolvendo-o em `.mt-form-row`, reaproveitando
regra que já existia pra "Editar perfil", sem CSS novo) em
`git show c8b1b28:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#32, executado nesta sessão.

S4-B4-003 — Migrar tela Marcação individual para o Design System novo	11/09/2026	merge de `claude/s4-b4-003-marcacao-individual` em `main` (commit de código original `a4cdb6d`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #33), diretamente nesta
conversa ("Aprovado"). Relatório técnico completo (mesmo achado de
`S4-B4-002` — casca de modal já `--m3-*` antes desta demanda; tokens
legados reais eram `.mt-sel-row`/`.mt-sel-name`/`.mt-info-line b`,
migrados via override CSS ESCOPADO a `#markingOverlay` em vez de mudar
a regra base, compartilhada com Comparar jogadores e o seletor de
substituição ao vivo, ambos fora de escopo; decisão registrada de NÃO
reaproveitar `playerRow()`/PlayerCard — o componente não mostra
posição/subposição, informação essencial numa lista não agrupada por
posição; guard `:not(.selected)` necessário pra não quebrar o estado
selecionado pré-existente, achado e corrigido no próprio teste antes do
merge) em `git show a4cdb6d:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#33, executado nesta sessão.

S4-B4-004 — Migrar tela Comparar jogadores para o Design System novo	11/09/2026	merge de `claude/s4-b4-004-comparar-jogadores` em `main` (commit de código original `74465a1`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #34), diretamente nesta
conversa ("Aprovado"). Relatório técnico completo (decisão registrada:
reaproveitar `playerRow()`/PlayerCard na lista de escolha — SIM, ao
contrário de `S4-B4-003`, porque aqui o pool já é sempre da mesma
subposição e o subtítulo já anuncia qual, então o chip por linha seria
redundante; achado de 3 tokens exclusivos do resultado que a auditoria
tinha marcado como "novo" — `.m3-compare-player b`/`.m3-compare-row`/
`.m3-compare-val`, migrados na regra base já que a classe é exclusiva
desta tela, sem precisar de override escopado) em
`git show 74465a1:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#34, executado nesta sessão.

S4-B4-005 — Migrar tela Notícias/Eventos e formalizar NewsCard	11/09/2026	merge de `claude/s4-b4-005-noticias-eventos` em `main` (commit de código original `4f56673`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #35), diretamente nesta
conversa ("Aprovado"). Relatório técnico completo (`NewsCard`
formalizado PARCIALMENTE retroativo — `newsItemHTML()` já cobria o
layout de linha do feed; a manchete em destaque, que nunca foi função
própria, virou a variação `featured` do MESMO componente; classes
`.mt-news-*` renomeadas `.m3-news-*`, tokens `--mt-gold-400/600` →
`--m3-secondary` e demais → `--m3-on-surface(-variant)`/
`--m3-outline-variant`; cores categóricas por tipo e destaque "mine"
preservados como cor categórica da BRDATA; verificação pós-merge
encontrou 1 flake em `test_noticias_fullscreen_fluxo.js` — timing de
simulação ao vivo, não relacionado a esta demanda, confirmado
reproduzindo isoladamente 2x limpo em seguida) em
`git show 4f56673:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#35, executado nesta sessão.

S4-B4-006 — Migrar tela Histórico/Estatísticas para o Design System novo	11/09/2026	merge de `claude/s4-b4-006-historico-estatisticas` em `main` (commit de código original `a4238b0`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #36), diretamente nesta
conversa ("Aprovado e a 30 tbm"). Relatório técnico completo
(`kpiHTML()` já tinha a variante `block:"m3"` em produção no card
Financeiro — Estatísticas nunca adotou, migração foi só passar `"m3"`
em cada chamada, zero CSS novo; `.mt-obj-tabs`/`.mt-obj-tab`/
`.mt-mini-*` migrados via override ESCOPADO a `#panel-estatisticas`,
compartilhados com Objetivos/Loja e o Histórico por temporada do
Perfil do jogador; MatchCard avaliado e não aplicável, nenhuma lista
de "resultados recentes" nesta tela) em
`git show a4238b0:docs/HANDOFF_CLAUDE.md`.

**Última tela do Batch 4 (Complementary) — fecha 100% (6/6 telas
migradas + Eixos táticos já coberto, sem demanda própria).** Resta só
o Batch 5 (QA Visual/UX transversal) pra completar a Sprint S4 por
inteiro.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#36, executado nesta sessão.

GE-BALANCE-003 — Corrigir inversão de defesa no motor de partida	11/09/2026	checkpoint de desenho mesclado (`claude/ge-balance-003-design`, commit `fe77506`); implementação mesclada em seguida (`claude/ge-balance-003-impl` em `main`, commit de código original `422d523`)	docs/project/CHANGELOG.md (a atualizar)

APROVADO pelo Murilo em 11/09/2026 (issue #30), em 2 etapas nesta
conversa — checkpoint de desenho ("Aprovada a 30") e implementação
("Aprovado"). Relatório técnico completo: causa raiz determinada com
evidência (hipótese a — o operador da fórmula de gol estava errado,
`atk/def` deveria ser `atk*def`; os ~180 valores de `def` em
`data.js` já estavam curados certos, confirmado por
`buildRealPlayer`/`buildGeneratedProPlayer`, que já fazem
`(2-club.def)` pra inverter o mesmo valor em outro lugar). Isso
revisou o item 1 original da especificação: `computeHumanStrength`
já estava correto e NÃO foi alterado. 6 funções/11 divisões
corrigidas (`simulateCupLeg`/`resolveOtherDivisionsRound`/
`attributeChances`/`resolveCpuFixture`/`resolveLiveChunk`/
`suggestTactics`), mais 2 ajustes multiplicativos encontrados durante
a implementação (penalidade de familiaridade tática e o mecanismo de
"adversário motivado" de `GE-BALANCE-001`, ambos dependiam do sentido
antigo de `def`). Validado com simulação de campeonato completo nova
(300 temporadas, 20 clubes reais do Brasileirão — achado extra: o
ranking de pontos era essencialmente achatado com o bug, e passa a
refletir a força real dos clubes depois do fix) e reexecução de
`sim_ge_balance_001.js` (atualizado, mecanismo de motivação continua
funcionando mas proporcionalmente mais fraco contra a nova baseline —
achado registrado pra uma possível demanda futura de recalibração)/
`sim_ge_balance_002.js` (inalterado, 40,7% idêntico ao já medido) em
`git show 422d523:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do PM na issue
#30, executado nesta sessão.

GE-BALANCE-005 — Evolução de jogadores realista (fim da inflação de overall)	25/10/2026	merge de `claude/ge-balance-005-impl` em `main` (commit de código original `5949f4a`, merge `ed42a7b`)	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026, nesta conversa ("Faça o merge do
que está pronto"). Teto de ganho por temporada por idade/minutagem,
freio de faixa alta, potencial que cai a partir dos 30, base/olheiro
com potencial enviesado e evolução anual dos elencos CPU. Validado por
`tests/e2e/sim_ge_balance_005.js`: top-11 +13,8 → +4,3 em 10
temporadas; jogadores 90+ por elenco 8,9 → 0,8. Relatório técnico
completo em `git show 5949f4a:docs/HANDOFF_CLAUDE.md`. Pendências
registradas lá: ids de base repetidos na reposição anual (P0, demanda
própria a abrir) e potencial da base acima do nível de elenco de
preenchimento.

**Merge do código:** autorizado pela aprovação formal do Murilo,
executado nesta sessão.

UX-COMISSAO-001 — Acessos rápidos da Comissão com confirmação	25/10/2026	merge de `claude/ux-comissao-001` em `main` (commit de código original `c586cf5`, merge `c1e4e37`)	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026, nesta conversa ("Faça o merge da
UX-Comissao-001"). O ícone da Comissão no Início abre um diálogo com a
sugestão completa e os botões Aplicar / Agora não / Ver na Comissão.
Relatório completo em `git show c586cf5:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do Murilo,
executado nesta sessão.

UX-MERCADO-001 — Mercado acessível e proposta de qualquer lugar	25/10/2026	PR #40 (`claude/ux-mercado-001` → `main`, commit de código original `0f77c0c`, merge `4ed8938`)	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026: ele mesmo fez o merge do PR #40.
Card de jogador de outro clube com proposta, empréstimo e comparar;
nomes clicáveis em lances e premiações; operações de mercado não
voltam pra home; atalhos no topo do Mercado; filtros em bottom sheet
com ordenação; card Mercado no Início. Relatório completo e o achado
de ids de jogador repetidos entre clubes em
`git show 0f77c0c:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** feito pelo Murilo (PR #40).

P0-IDS-001 — Ids de jogador únicos no save inteiro	25/10/2026	merge de `claude/ge-calendar-001-b1` (que contém `claude/p0-ids-unicos`, commit de código original `647c783`) em `main`, merge `ed04331`	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026 ("Branches Aprovadas").
`ensureUniquePlayerIds()` ao criar a carreira, ao carregar o save e na
virada de temporada; referências por (clube, jogador) atualizadas.
Relatório em `git show 647c783:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do Murilo,
executado nesta sessão.

GE-SCOUT-001 — Olheiros nacionais e unificados	25/10/2026	mesmo merge `ed04331` (commit de código original `1f3bb67`)	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026 ("Branches Aprovadas"). Catálogo
nacional com Avaliação/Rede, missão com foco e indicações do Mercado
vindas da missão Profissional, com relatório. Ponto deixado para
decisão futura: o especialista regional acha um pouco mais que o
olheiro-chefe na própria região (mantido como está). Relatório em
`git show 1f3bb67:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do Murilo,
executado nesta sessão.

GE-CALENDAR-001 (B1) — Calendário real jan–dez	25/10/2026	mesmo merge `ed04331` (commit de código original `fb21130`)	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026 ("Branches Aprovadas"), com as
decisões da implementação: carreira nova começa na pré-temporada;
semanas de 2 jogos = semanas de Copa; recalibração via Cota de TV.
B2 (amistosos) e B3 (tela de calendário) seguem na seção vigente da
demanda. Relatório em `git show fb21130:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do Murilo,
executado nesta sessão.

GAME-2048-001 — Minijogo "BRDATA 2048" (webview, estilo 2048)	25/10/2026	PR de `claude/game-2048-spec` para `main` (commit de código original `a113f6a`)	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026, diretamente nesta conversa
("Aprovado"), aceitando as 5 divergências do relatório: fundo nas
superfícies neutras `--m3-surface*`, sem "voltar"/menu (só "Como
jogar"), `<dialog>` nativo com o visual de `.m3-dialog`, 128 e 1024 no
mesmo fundo (1024 com contorno dourado) e gancho `window.__game2048`.
Página `/2048.html` standalone (só números, sem ligação com a
carreira, sem desfazer, sem atalho no site); tokens `--m3-*` extraídos
para `public/css/m3-tokens.css`. Testes: motor 20/20, E2E 25/25, suíte
E2E sem regressão (mesmas falhas pré-existentes antes/depois). Após
trazer o `main` (`7c253e8`) para o branch, tokens e screenshots da
carreira conferidos de novo (idênticos, exceto a animação do aviso de
recompensa). Especificação + relatório em
`git show a113f6a:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do Murilo, via PR.

GE-CALENDAR-001 (B2, B3) — Amistosos e tela Calendário	25/10/2026	merge `c44dd4c` (commits de código originais `f193c9c` B2 e `546a773` B3)	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026, diretamente nesta conversa ("Faça
merge da Ge-balance-004" — a branch levava B2 e B3 empilhadas). B2: 3
amistosos na pré-temporada + até 2 opcionais em julho, com as regras
de amistoso escolhidas na implementação (sem tabela/cartões/pontos
oficiais). B3: tela Calendário por mês, data no topo e aviso de
rodízio. Especificação + relatórios em
`git show d972dc0:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do Murilo,
executado nesta sessão.

GE-BALANCE-004 — Realismo de acesso/rebaixamento: força relativa à divisão	25/10/2026	mesmo merge `c44dd4c` (commit de código original `ec21b48`; suíte em `d972dc0`)	docs/project/CHANGELOG.md (atualizado)

APROVADO pelo Murilo em 25/10/2026 ("Faça merge da Ge-balance-004"),
com a decisão anterior "Sem convergência". Reposicionamento por degrau
na virada de temporada (issue #39). Os 2 critérios que ficaram no
limite (rebaixado volta em 50–52%; promovido à B cai de novo em
45–48%) foram ACEITOS pelo Murilo em 25/10/2026, depois do merge ("Os
critérios estão ok").
Validação no merge: testes novos 4/4, rota rápida 18/18, suíte
completa sem regressão (única falha fora da lista conhecida,
`test_loan_advanced`, é o flake de onboarding sob carga descrito em
`docs/MOTOR_TESTES_FASE_A.md` e passou 2/2 isolado). Especificação +
relatório em `git show d972dc0:docs/HANDOFF_CLAUDE.md`.

**Merge do código:** autorizado pela aprovação formal do Murilo,
executado nesta sessão.
