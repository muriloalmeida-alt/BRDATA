# BRDATA — CHANGELOG
**Gerado em:** 09/09/2026 (atualizado em 26/10/2026)
**Cobertura:** 2026-08-14 até 2026-09-11 (251 commits em 18 dias, branch `main`)
**Versão atual:** v12.0.0

## Metodologia

Este changelog é derivado diretamente de `git log`, não de memória de
conversa — cada entrada tem o hash curto do commit real para conferência
(`git show <hash>`).

- **De 30/08/2026 em diante**, o projeto adotou o fluxo
  branch→implementar→testar→commit→merge `--no-ff` descrito no `CLAUDE.md`.
  Nesse período, cada linha da lista é um **commit de merge** — cada merge
  representa uma unidade de trabalho testada e revisada antes de entrar
  em `main`. Merges puramente de sincronização entre branches
  (`Merge pull request #N`, sincronizações de sessão) foram omitidos por
  não carregarem conteúdo de produto.
- **Antes disso** (14–29/08/2026), não havia esse fluxo — os commits eram
  diretos. Nesse período, cada linha é um **commit direto** (raiz do
  histórico do repositório).
- Datas são as do commit (`%ad`, formato `YYYY-MM-DD`), não de um
  changelog editado manualmente — por isso a ordem é estritamente
  cronológica e verificável.
- Este documento é **técnico e completo** (nível de commit). Para a
  versão resumida e em linguagem de usuário final, ver `public/historico.html`
  (versões v1.0 em diante, a partir do redesign visual de 31/08 — **numeração
  independente** da usada aqui; não confundir os dois esquemas).

## Esquema de versionamento (1 versão por dia de trabalho)

A pedido do usuário, a versão é atribuída **por dia** (o conjunto de
commits feitos naquela data), não por commit individual — cada dia de
trabalho é um bump só, calculado pelo item de **maior complexidade**
daquele dia:

| Nível | Quando bumpa | Critério aplicado |
|---|---|---|
| **PATCH** (x.y.**Z**) | 3º dígito | O dia inteiro só teve ajustes pontuais, correções de bug, texto/cor/espaçamento — nenhum item novo de peso. |
| **MINOR** (x.**Y**.0) | 2º dígito, zera o 3º | O dia teve ao menos uma feature completa e testável (um item de "Fase", um "Bloco" numerado, uma tela inteira refeita, uma nova página) — mesmo que também tenha tido ajustes menores junto. |
| **MAJOR** (**X**.0.0) | 1º dígito, zera os outros dois | O dia entregou ao menos um pilar novo do produto ou uma reconstrução completa de um já existente: um módulo de negócio novo (Loja, Engajamento), uma mudança de arquitetura (multi-divisão, catálogo congelado), o fechamento de uma "Fase" inteira da simulação, um redesign completo do design system, ou uma fundação de governança/IA nova. **Mantido deliberadamente raro** (7 dos 16 dias) — dias marcados MAJOR trazem uma linha "Bump MAJOR porque:" citando o item exato que justificou. |

O primeiro dia com commit (14/08) é o **baseline v1.0.0** — não é o
"começo do projeto" (o site já existia antes disso), é só o ponto em que
este changelog passa a existir e a numerar.

**Isso é uma classificação minha (Claude), não uma medição objetiva** — a
linha entre PATCH/MINOR/MAJOR em vários dias é uma chamada de julgamento
(por isso os dias MAJOR vêm com a justificativa explícita). Se algum bump
parecer errado pra você, é só apontar qual dia e eu ajusto — a ordem
cronológica e os hashes continuam verdadeiros de qualquer forma.

**Daqui pra frente**: ao fechar um dia de trabalho novo, aplique a mesma
tabela acima sobre o conjunto de commits daquele dia antes de decidir o
bump.

## Visão geral por era

| Dia | Versão | Era |
|---|---|---|
| 14/08 | v1.0.0 | Site principal: Freemium sem login (fases 1-2), parceiros de apostas, correções de Estatísticas |
| 15/08 | v1.1.0 | Site principal: Plano de Indexação (SEO) completo, páginas de time/jogador/partida/tabela, cores reais de clube |
| 16/08 | v1.1.1 | Bump de cache do Service Worker (1º deploy automático) |
| 26/08 | v1.1.2 | Placar ao vivo (Sportmonks livescores) |
| 29/08 | **v2.0.0** | **Nasce o Modo Técnico** (carreira estilo Elifoot) + elenco/mercado/contratos reais + diretoria/ingressos/multitemporada |
| 30/08 | **v3.0.0** | Fecham as Fases 1 (lesões reais), 2 (olheiro/potencial) e 4 (coletiva de imprensa) da simulação de carreira, no mesmo dia |
| 31/08 | v3.1.0 | Refatoração visual tela-a-tela seguindo o material do designer (Login → Escolha do Clube → ... → 19 telas) |
| 01/09 | v3.2.0 | Polish pós-lançamento do redesign (rodapé fixo, toasts, modais) |
| 02/09 | **v4.0.0** | **Série B/C real dentro do Modo Técnico** (multi-divisão) + Play-by-Play v1/v2 + Histórico de Atualizações |
| 03/09 | **v5.0.0** | **Engajamento/retenção, Loja (monetização) e catálogo real congelado** — 3 subsistemas novos no mesmo dia |
| 04/09 | **v6.0.0** | **Redesign completo do design system (Material 3, 9 blocos)** + Comissão Técnica + início do Bloco 3 (Mercado) |
| 05/09 | v6.1.0 | Conclusão do Bloco 3, Bloco 5 (treino/fadiga), performance de save, Módulo de Estatísticas |
| 06/09 | v6.2.0 | Transições suaves, suíte de regressão E2E no repositório, filtros de Mercado |
| 07/09 | v6.3.0 | Notificações push, onboarding, efeitos sonoros, compartilhar imagem, convite de amigo, histórico do jogador |
| 08/09 | **v7.0.0** | **Documentação formal de governança (CLAUDE.md/GDD/Game Engine Spec) + nasce o Transfer AI** |
| 09/09 | v7.1.0 | Transfer AI Fases 1.4/1.5 + reorganização de documentação em `docs/` + este CHANGELOG.md |

---

## Histórico completo (mais recente primeiro)

### 2027-01-02 — v13.56.0  (VISUAL-002, branch `claude/new-session-ygru7q`)

- **Sobras da VISUAL-001** (aprovado pelo Murilo em 02/01/2027,
  "Aprovado"):
  - Escalação: "Simular partida" joga direto até o Resultado, sem o Ao
    vivo (`/partida?iniciar=1&simular=1`, mesmo "Pular para o fim");
  - Mercado: "Passar · próximo alvo" abre o próximo da lista, na ordem e
    com os filtros da tela (`nextTarget`);
  - Treino: a sugestão da comissão usa o nome curto ("Poupar I. Santos e
    B. Costa e mais 1").
  Sem regra nova nem campo novo no save. Teste novo
  `test_v2_visual_sobras.js`.

### 2027-01-02 — v13.55.0  (VISUAL-001 etapa 5, branch `claude/new-session-ygru7q`)

- **Revolução visual, etapa 5: Mercado** (aprovado pelo Murilo em
  02/01/2027, "Sim"; encerra a VISUAL-001). Alvo de mercado com cartão:
  overall grande, nome/posição/idade/clube, estrela de favorito, selo
  "Vira titular" / "Briga pela vaga" / "Chega como reserva" contra o
  titular mais fraco do setor (`starterVerdict`) e barras de ataque,
  defesa e físico (`attrBars`). Sem regra nova nem campo novo no save.
  Teste novo `test_v2_visual_etapa5.js`.

### 2027-01-02 — v13.54.0  (VISUAL-001 etapa 4, branch `claude/new-session-ygru7q`)

- **Revolução visual, etapa 4: Treino** (aprovado pelo Murilo em
  02/01/2027, "Sim"). Treino da semana com faixa de 7 dias (sigla do foco,
  intensidade em 3 pontos, folga ocupada em destaque; `weekStrip`) e risco
  de lesão em 3 níveis pela fadiga projetada pelo motor (atletas que
  chegam a 80%; `weekRisk`), com "Ver elenco". Folha do dia com os focos em
  4 blocos. Sem regra nova nem campo novo no save. Teste novo
  `test_v2_visual_etapa4.js`.

### 2027-01-02 — v13.53.0  (VISUAL-001 etapa 3, branch `claude/new-session-ygru7q`)

- **Revolução visual, etapa 3: Ao vivo e plano de jogo** (aprovado pelo
  Murilo em 02/01/2027, "Aprovado"). Partida ao vivo com painel de comando
  abaixo do campinho: pressão por trecho de 15' (`pressureOf`), postura
  Segurar/Equilíbrio/Atacar nos eixos ritmo, pressão e linha
  (`postureOf`/`postureAxes`, via `aplicarTatica`, sem pausar) e troca
  sugerida do titular mais cansado (`suggestedSub`, via `substituir`).
  Placar em Saira; barra de controles acima do campinho ao rolar.
  Escalação com "Plano de jogo" (`salvarTatica`). Sem regra nova nem campo
  novo no save. Teste novo `test_v2_visual_etapa3.js`.

### 2027-01-02 — v13.52.0  (VISUAL-001 ajuste de fontes, branch `claude/new-session-ygru7q`)

- **Fontes de ação menores** (pedido e aprovação do Murilo em 02/01/2027:
  "Estou achando as fontes muito grandes..."; "Aprovado"). Saira Condensed
  ~20% menor nas telas Hoje, Decisão e Escalação (título 32→26 px,
  contagem 48→38, botão principal 19→16, título da decisão 30→24, atalhos
  18→15, números 24→20, chips e nomes no campo −1 px). Texto comum e alvos
  de toque sem mudança.

### 2027-01-02 — v13.51.0  (VISUAL-001 etapa 2, branch `claude/new-session-ygru7q`)

- **Revolução visual, etapa 2: Decisão do dia em tela cheia e Escalação**
  (aprovado pelo Murilo em 02/01/2027, "Aprovado"). Nova tela `/decisao`:
  opções de 56 px com chip do efeito de moral (`effectChip`), sugestão da
  comissão marcada (`DailyModel.suggested`), efeito completo da opção,
  "Confirmar" e "Seguir a comissão"; "Ver efeitos" no cartão do Início.
  Escalação com título, abas e formação em Saira, barra de condição sob
  cada titular (`conditionTone`) com legenda e alerta do titular mais
  cansado com "Trocar" (`tiredStarter`). Teste novo
  `test_v2_visual_etapa2.js`.

### 2027-01-01 — v13.50.0  (VISUAL-001 etapa 1, branch `claude/new-session-ygru7q`)

- **Revolução visual, etapa 1: fontes e tela Hoje** (aprovado pelo Murilo em
  01/01/2027, "Aprovado"). Saira Condensed (ação) e Inter Tight (texto)
  locais em `public/fonts/`, no `index.html` da v2 e no cache do `sw.js`;
  token `--bd-font-acao`; Inter Tight como fonte de texto da v2. O Início
  vira "HOJE": próximo jogo em destaque com contagem grande e forma V/E/D,
  decisão do dia em cartão dourado, atalhos Treino/Time/Mercado com estado
  do save (`quickTiles`), números de Tabela e Caixa, 5 últimas notícias,
  botão principal de 56 px e "+1 dia". Cores e logo mantidos. "Editar" da
  revisão de nova carreira com largura mínima de 44 px. Testes de tela
  ajustados ao título "Hoje" e ao CTA de 56 px.

### 2027-01-01 — v13.49.0  (ECON-004 e ECON-005, branch `claude/new-session-ygru7q`)

- **Economia em 10 temporadas e recalibração** (aprovado pelo Murilo em
  01/01/2027):
  - ECON-004: simulação de 10 temporadas (A 1º, A 20º, B 1º, C 20º) pela
    ponte, sem navegador. Caixa da CPU parado, razão fechado, save de cerca
    de 100 KB em gzip. Relatório em
    `docs/economia/09_Relatorio_ECON004_10_temporadas.md`.
  - ECON-005 R2: bilheteria com teto. Acima de 72% de ocupação, a renda do
    jogo em casa fica em até 1,2 × a de um time sem fase
    (`financas.rendaComTeto`).
  - ECON-005 R3: na virada, a CPU da divisão do técnico é completada até 22
    (agente livre do nível, senão um gerado); nas outras divisões, o elenco
    fica entre 14 e 15 (`virada.ajustarElencosDaCpu`). O mercado da CPU não
    trava mais com o tempo: recusas por "sem vaga/sem peças" em T10 de
    29–36% para 0–5%.
  - R1 sem código (o diagnóstico estava errado); R4 medido e retirado.
    Relatório em `docs/economia/10_Relatorio_ECON005_recalibracao.md`.
  - Chave `estado.RECALIBRAGEM = { bilheteria, elencosCpu }`. Sem campo novo
    no save e sem mudança nas telas.
- Testes: novos `tests/e2e/test_economia_temporadas_ponte.js` e
  `tests/unit/test_economia_recalibragem.js`; ferramenta
  `tests/e2e/sim_economia_temporadas.js`; ajustados `test_motor_jogo`,
  `test_motor_virada`, `test_motor_serie_d` e `test_mercado_multi_season`.

### 2026-12-31 — v13.48.0  (AJUSTES-007, branch `claude/new-session-ygru7q`)

- **Pontos em aberto de telas e notícias** (aprovado pelo Murilo em
  31/12/2026):
  - (a) resumo da semana no domingo (TL-117): "Ver resumo da semana" na
    Início abre /semana com jogos e resultados, treino, moral, finanças da
    rodada e notícias da semana, lido do save (vale para save antigo);
  - (b) coletiva em 1 toque (TL-032): a resposta já avança, e o efeito
    vira aviso na etapa seguinte do pós-jogo;
  - (c) a tela de troca mostra a posição específica (LD, VOL, CA…); a
    ponte da partida manda a posição;
  - (d) o motor guarda um resumo curto e real em cada notícia nova da
    rodada (seu jogo, líder, goleada, zebra, empate defendido, lanterna,
    jejum, resumo da rodada, jogo grande, rivalidade). A notícia aberta
    mostra o resumo; as antigas seguem como antes;
  - (e) "Sair" abre a folha "Sair da conta?" (Sair / Cancelar).
- Testes: novos `tests/e2e/test_v2_ajustes007.js`,
  `tests/unit/test_noticia_resumo.js` e `weekreview.test.ts`; ajustados
  `test_v2_posjogo`, `test_v2_subst_fifa`, `test_v2_subst_obrigatoria`,
  `test_v2_navegacao`, `test_v2_semana` e `test_motor_registro`.

### 2026-12-31 — v13.47.0  (SUBST-FIFA-001, branch `claude/new-session-ygru7q`)

- **Substituições pela Regra 3 da IFAB/FIFA** (aprovado pelo Murilo em
  31/12/2026):
  - até 5 trocas em no máximo 3 paradas durante o jogo; várias trocas na
    mesma pausa contam uma parada; o intervalo não gasta parada;
  - regra estrita: a 4ª parada é recusada; lesão sem parada sobrando deixa
    o time com um a menos, e goleiro expulso sem parada põe um de linha
    no gol;
  - quem saiu não volta ("Já saíram e não voltam");
  - a CPU segue as mesmas 3 paradas;
  - na v2, a Pausa e a tela de troca mostram "X de 5 trocas · Y de 3
    paradas" e explicam as recusas.
- Motor: `substituicao.js`, `aovivo.js`, `jogo.js`, `fechamento.js`,
  `carga.js`. Os campos novos da partida são opcionais (saves
  compatíveis).
- Testes: novos `tests/unit/test_subst_fifa.js` e
  `tests/e2e/test_v2_subst_fifa.js`; `test_v2_expulsao` atualizado para o
  contador novo; caso novo em `match.test.ts`.

### 2026-12-30 — v13.46.0  (ECON-003, branch `claude/new-session-ygru7q`)

- **"Pedir mais orçamento" vira verba da diretoria** (aprovado pelo Murilo
  em 30/12/2026). Na economia v7, quando a diretoria aprova:
  - o teto sobe o mesmo aumento de antes;
  - os 3× do aumento, que entravam no caixa, viram verba para
    contratações da temporada (`economia.autorizacao`);
  - caixa e extrato não mudam.
- Antes da v7 segue como era. A tela de resposta mostra a verba.
- Testes: `test_board.js` (casos v7 e v6). `test_v2_subst_obrigatoria.js`
  conta as substituições a partir das que já tinham sido usadas, porque
  uma lesão de verdade antes dos 15' fazia o teste falhar às vezes.

### 2026-12-22 — v13.45.0  (ECON-002, branch `claude/new-session-ygru7q`)

- **Economia v7: mercado acessível a todos os perfis sem inflar a
  economia** (aprovado pelo Murilo em 22/12/2026). Mesmo motor para técnico
  e CPU (`economia.avaliarOperacao`):
  - luvas e comissão saem do caixa, não do orçamento;
  - trava da reserva (motivo "reserva");
  - cenário adverso só avisa;
  - 60% das vendas voltam ao orçamento.
- **Verba da diretoria** (`recursosLivres`/`redistribuicao`): o caixa
  livre projetado em 12 meses é dividido entre contratações e folha. Tela
  nova `/financas/verba`. "Ajustar teto com o caixa" saiu na v7, porque
  cobrava o salário duas vezes; a migração v6→v7 devolve o valor ao caixa.
- **Agentes livres:** 16 semeados na criação, com a lista limitada a 32.
- **Empréstimo:** "disponível" só lista quem jogaria, e a recusa mostra o
  motivo real. O 0% vale até 23 anos, para titular ou rotação.
- **Razão da temporada** reconciliável com o caixa (`financas.conciliar`);
  a seção "Contas da temporada" mostra o resultado em Finanças.
- `LACUNAS.economiaV7` desliga a v7 só nos testes de equivalência com
  cópias congeladas.
- **Testes:** novos `test_economia_v7.js`, `test_economia_v7_ponte.js`,
  `test_v2_verba.js` e `verba.test.ts`; suíte completa 256/256. Relatório
  em `docs/economia/08_Relatorio_ECON002_v7.md`.
- **Pendente de decisão:** o "Pedir mais orçamento" à diretoria ainda põe
  no caixa 3× o aumento pedido.

### 2026-12-21 — v13.44.0  (CONVERSA-SAIDA-001, branch `claude/new-session-ygru7q`)

- **Na conversa, liberar o atleta para procurar outro clube** (aprovado
  pelo Murilo em 21/12/2026): 4ª resposta na Conversa e na decisão do dia.
  O atleta é anunciado no mercado pelo valor dele, a moral sobe 8 e ele
  fica querendo sair; vender continua sendo decisão do técnico. Só para
  quem é do clube e ainda não está anunciado.
- Motor: `clube.podeLiberar`, opção "liberar" em `applyTalkEffect`,
  `conversar(id, "liberar")` na ponte (recusa "sem-liberar").
- Testes: novo `test_conversa_saida.js`, `test_motor_diario.js`,
  `test_v2_atleta.js` (passo 8), `test_v2_diario_pessoas.js`.

### 2026-12-21 — v13.43.0  (POSICOES-002, branch `claude/new-session-ygru7q`)

- **Escalação ideal pela posição** (aprovado pelo Murilo em 21/12/2026):
  montar, "Completar automaticamente" e a orientação da comissão usam a
  mesma nota na vaga (`posicoes.notaNaVaga`: overall × rendimento na vaga,
  +2 na natural, +1 na secundária). Com 1 PE (67) e 2 CA (70), o PE joga na
  ponta e um CA vai para o banco; a comissão explica pela posição.
- `escalacao.completarEscalacao` aceita a vaga inteira e o módulo de
  posições (injetado pela ponte).
- Teste: `test_motor_posicoes.js` caso 7; suíte completa 252/252.

### 2026-12-21 — v13.42.0  (POSICOES-001, branch `claude/new-session-ygru7q`)

- **Posições específicas, natural + secundárias** (aprovado pelo Murilo em
  21/12/2026): cada atleta tem uma posição natural (GOL, ZAG, LD, LE, VOL,
  MC, MD, ME, PD, PE, CA) e 0–2 secundárias, derivadas do id e dos 32
  atributos (CPU também). Rendimento na vaga da formação: natural 100%,
  secundária 95%, mesmo setor 88%, outro setor 75% (goleiro 40%).
- Motor: `posicoes.js` novo; `fatorDePosicao` pela vaga (grupo + rótulo);
  força da CPU com o mesmo rendimento; escalação automática por posição;
  "Aprender posição" com a posição específica (6 semanas até 23 anos, 10
  depois; máximo de 3 secundárias); backfill no save (`posicao`,
  `posicoesSec`; `posicoesExtras` antigo vira secundária).
- Correção: jogos/gols de quem jogava fora da posição caíam numa cópia do
  atleta; agora caem no atleta.
- Telas: sigla no Elenco e filtro por posição; "Também joga como" no
  perfil e na ficha; "Trocar atleta" ordenado e marcado pelo encaixe na
  vaga; filtro por posição no Mercado; escolha da posição no plano
  individual.
- Testes: `test_motor_posicoes.js` e `positions.test.ts` novos; suíte
  completa 252/252.

### 2026-12-21 — v13.41.0  (DIARIO-TREINO-005, branch `claude/new-session-ygru7q`)

- **Treino da semana como decisão do dia** (aprovado pelo Murilo em
  21/12/2026): na segunda, "Treino da semana" com "Aplicar <sugestão da
  comissão>", "Manter <plano atual>" (quando é outro) e "Ajustar no
  Treino". Uma vez por semana, dentro da cota de 3–4 decisões; delegável
  (a comissão aplica a sugestão). Proposta real na segunda empurra o
  treino ao próximo dia de decisão. Aplicar na tela do Treino responde o
  dia. Com o diário, a etapa de segunda não aplica mais o treino sozinha;
  o fechamento da semana garante o treino se a decisão não aconteceu.
  Sem campo novo no save.

### 2026-12-20 — v13.40.0  (MENU-MAIS-002, branch `claude/new-session-ygru7q`)

- **Mais com o grupo "Gestão" no topo** (aprovado pelo Murilo em
  20/12/2026): Mercado, Treino, Finanças, Contratos, Base e olheiros e
  Clube — o Mercado fica a dois toques do Início. Carreira, Conta,
  Configurações e Suporte seguem abaixo; os caminhos antigos continuam.
  Só tela; sem mudança de regra nem de save.

### 2026-12-20 — v13.39.1  (BUG-DIA-PROPOSTA, branch `claude/new-session-ygru7q`)

- **Correção: jogo travava depois de aceitar a proposta da decisão do dia**
  (aprovado pelo Murilo em 20/12/2026). A decisão real do dia respondida
  na tela dela (proposta, contraproposta, pedido de empréstimo, ofertas por
  anúncio) agora fecha o dia já na gravação, e abrir o Início destrava um
  save que ficou preso. Sem mudança de regra nem de save. Teste novo
  test_v2_dia_proposta.

### 2026-12-20 — v13.39.0  (AUDITORIA-TELAS-006 ciclo 8, branch `claude/new-session-ygru7q`)

- **Padrão da Home nas telas do TL Manager — ciclo 8** (aprovado pelo
  Murilo em 20/12/2026): todas as telas P1 e P2 restantes num ciclo só
  (clube, finanças, olheiros, comissão, CT, parceiros, conquistas,
  ranking, loja, configurações, ajuda, perfil e histórico do treinador,
  ficha/atributos/comparação de jogador, treino, evolução, calendário,
  diretoria, copas, ligas, estatísticas e confronto). Classe .tl em
  todas as telas e folhas, sem a barrinha dourada, títulos objetivos sem
  ponto final e sem subtítulos-slogan; Calendário e Diretoria com título
  e linha de contexto. Com isso, todo o índice (P0, P1 e P2) está no
  padrão. Sem mudança de regra do jogo nem de save.

### 2026-12-20 — v13.38.0  (AUDITORIA-TELAS-006 ciclo 7, branch `claude/new-session-ygru7q`)

- **Padrão da Home nas telas do TL Manager — ciclo 7** (aprovado pelo
  Murilo em 20/12/2026): centrais e classificação (TL-016 Jogos, TL-018
  Mais, TL-037 Classificação) — com isso, os 75 P0 do pacote estão no
  padrão. Jogos com o próximo jogo em destaque e os destinos em Agenda,
  Competições e Análise; Mais agrupado em Carreira, Conta, Configurações
  e Suporte, com "Sair" isolado; Classificação com título objetivo,
  colunas V e SG (ocultas abaixo de 340 px) e o seu clube destacado. Sem
  mudança de regra do jogo nem de save.

### 2026-12-20 — v13.37.0  (AUDITORIA-TELAS-006 ciclo 6, branch `claude/new-session-ygru7q`)

- **Padrão da Home nas telas do TL Manager — ciclo 6** (aprovado pelo
  Murilo em 20/12/2026): elenco e tática (TL-046, 047, 049, 051, 056,
  057, 060–065, 067, 130, 131). Elenco com resumo, busca primeiro e
  grupos recolhíveis; perfil com situação, overall e condição em
  destaque; conversa em lista de respostas; contratos com os vencimentos
  no topo e salário/término lado a lado; ações do atleta agrupadas pela
  consequência; preparação na ordem adversário → regras → conselho →
  atalhos; títulos objetivos na tática; condição do elenco com o valor
  na linha e risco em vermelho; renovação com salário atual e sugerido
  lado a lado. Corrige o passo escolhido invisível nas escalas de tática
  (também no Ajustar tática da partida). Sem mudança de regra do jogo nem
  de save.

### 2026-12-20 — v13.36.0  (AUDITORIA-TELAS-006 ciclo 5, branch `claude/new-session-ygru7q`)

- **Padrão da Home nas telas do TL Manager — ciclo 5** (aprovado pelo
  Murilo em 20/12/2026): operações críticas (TL-084, 086, 087, 088, 094,
  097, 102, 111, 112, 113, 114). Finanças com título objetivo, seção
  "Gestão do caixa" (empréstimo, teto e orçamento) e valores alinhados à
  direita; empréstimo ativo com saldo devedor e parcela lado a lado;
  "Orçamento da diretoria", "Teto salarial", "Obra do estádio",
  "Contratar olheiro", "Categorias de base"; fim de temporada, nova
  temporada, demissão e proposta de clube sem slogans, com resumo
  compacto. Sem mudança de regra do jogo nem de save.

### 2026-12-20 — v13.35.0  (AUDITORIA-TELAS-006 ciclo 4, branch `claude/new-session-ygru7q`)

- **Padrão da Home nas telas do TL Manager — ciclo 4** (aprovado pelo
  Murilo em 20/12/2026): mercado (17 telas, TL-071 a 083 e 125 a 128).
  Títulos objetivos ("Mercado", "Proposta de compra", "Minhas propostas",
  "Negociação", "Minhas vendas", "Empréstimos", "Histórico de
  transferências", "Mercado mundial"…), sem slogans. Mercado com busca e
  filtros primeiro, atalhos compactos em duas colunas e proposta recebida
  como alerta; propostas agrupadas por situação; contraproposta lado a
  lado com a sua; vendas em uma linha por atleta; empréstimos com saída e
  entrada separadas; agentes livres sem corte a 390 px e salário em
  destaque; filtros agrupados com rodapé fixo. Campos de formulário em
  .tl com rótulo 13 e opções 14. Testes ajustados só nos títulos.

### 2026-12-20 — v13.34.0  (AUDITORIA-TELAS-006 ciclo 3, branch `claude/new-session-ygru7q`)

- **Padrão da Home nas telas do TL Manager — ciclo 3** (aprovado pelo
  Murilo em 20/12/2026): acesso, criação de carreira e save (13 telas).
  Abertura só com a marca e barra discreta; login "Entrar na sua conta"
  com campos de 44 px, sem fotos de fundo; primeiro acesso "Carreira
  criada" com o clube numa linha; boas-vindas curtas; assistente em barra
  compacta (~110 px) com "Pular etapa" e "Continuar" lado a lado;
  recompensa diária compacta. Nova carreira com títulos objetivos, busca
  de países, divisões recolhíveis por país, copas agrupadas por quem
  disputa, clubes em linhas comparáveis e revisão compacta. "Carreira
  salva" com cartão "Em uso", backup e reinício em seções separadas.
  Testes ajustados (acesso, temporada, inicio, login, jogos_mais).

### 2026-12-20 — v13.33.0  (AUDITORIA-TELAS-006 ciclo 2, branch `claude/new-session-ygru7q`)

- **Padrão da Home nas telas do TL Manager — ciclo 2** (aprovado pelo
  Murilo em 20/12/2026): escalação, partida e pós-jogo (24 telas). Pré-jogo
  refeito pela referência PRE-01..10: título "Pré-jogo" com voltar,
  confronto numa linha, aviso só com a pendência exata, contadores
  Titulares/Reservas, campinho compacto, linha do banco, CTA contextual
  ("Completar banco" / "Completar escalação" pelo `completarEscalacao` do
  motor, sem sobrescrever escolhas válidas; "Iniciar partida"; "Ver
  elenco") e "Escalar automaticamente" como ação secundária. Escalação,
  troca de atleta (overall e condição à direita), partida ao vivo, pausa,
  equipe, substituição, ajustes, lances, resultado, coletiva, notícias,
  resultados e proposta com a classe `.tl` e títulos objetivos; folhas de
  sair com a ação segura em destaque. Testes ajustados (prejogo com o novo
  5c, esc, escalacao, sistema, ge_balance_001, resultado, posjogo, saf).

### 2026-12-20 — v13.32.0  (AUDITORIA-TELAS-006 ciclo 1, branch `claude/new-session-ygru7q`)

- **Padrão da Home nas telas do TL Manager — ciclo 1** (aprovado pelo
  Murilo em 20/12/2026). Inter local (OFL) como fonte única de texto, no
  cache do service worker; `styles/tl.css` com a classe `.tl` (paleta da
  Home, respiro do topo de 12 px, subtela com voltar + contexto, título
  21, seções 15/650, linhas e CTA de 44 px, folhas com 12 px no topo).
  Aplicado à Home, histórico, sino (contador e grupos), Preferências,
  folhas de forma de avançar e de data, pré-amistoso e resumo da semana.
  Decisão do dia em um toque (sai o "Confirmar decisão"; toque duplo grava
  uma vez; erro mantém pendente). Volta o ajuste dos 12 testes que liam a
  Home antiga, que tinha ficado fora do PR #216.

### 2026-12-20 — v13.31.0  (HOME-REDESIGN-005, branch `claude/new-session-ygru7q`)

- **Redesign da Home (Notícias) do TL Manager** (aprovado pelo Murilo em
  20/12/2026). Cabeçalho só com marca, sino e escudo; "Notícias" com a
  contagem do jogo e a data completa com ano e período; calendário de 7
  colunas; decisão do dia com as opções no próprio cartão (sai a folha da
  INICIO-DECISAO-003) e resolvida em uma linha, sem "Decidido por você";
  alertas compactos; cartão único "Próximo jogo" (também no dia do jogo,
  sai o cartão com foto) com escudos, competição · rodada, posição e
  últimos 5; "Últimas notícias" em linhas com uma aberta por padrão e
  "Ver todas (N)" para o histórico com filtro (`/?filtro=…`); rodapé com
  CTA de 44 px a 8 px do menu e abas de 44 px. Tudo sob `.nh` com a
  paleta local do documento e a fonte `--bd-font-text`. Domínio:
  `buildDay` ganhou `fullDate`/`period`/`countdown`; novos
  `matchDateLabel` e `homeNews` (day.ts). Testes: `test_v2_home_noticias`
  reescrito; `test_v2_inicio`, `test_v2_dia`, `test_v2_diario_pessoas`,
  `test_v2_inicio_noticias` e `_v2_carreira.js` adaptados.

### 2026-12-19 — v13.30.0  (DIARIO-RITMO-004, branch `claude/new-session-ygru7q`)

- **3 ou 4 decisões por semana; dia sem decisão passa direto** (aprovado
  pelo Murilo em 19/12/2026). O diário sorteia, de forma determinística
  pela semana, 3 ou 4 dias de decisão (a segunda sempre; o domingo de jogo
  nunca), com os temas escalação e formação (sugestões da comissão, as
  mesmas contas da tela da comissão), moral (conversa) e contrato
  encerrando (renovação); propostas reais entram no dia em que chegam e
  contam na cota. Os outros dias nascem livres (fechados, sem boletim) e
  "Um dia" passa direto por eles. Saíram do diário a semana de treino, as
  tarefas da comissão, foco individual, subir da base, recuperação
  pós-jogo e a tática do dia de jogo (ações antigas seguem para entradas
  pendentes). `aplicarItemDaComissao` (ponte.js) passou a ser a aplicação
  única da tela da comissão e do diário; `comissaoFormacao` ganhou
  `opcoes.ganhoMin`. Testes: `test_motor_diario.js` (13),
  `test_motor_dia.js`, e2e do Início; `test_v2_inicio_noticias` na classe
  longa.

### 2026-12-19 — v13.29.0  (INICIO-DECISAO-003, branch `claude/new-session-ygru7q`)

- **Decisão do dia compacta no Início** (aprovado pelo Murilo em
  19/12/2026). A decisão pendente vira um cartão de uma linha (pergunta +
  "Decidir ›"); opções, efeito e "Confirmar decisão" ficam numa folha
  inferior, que fecha ao confirmar. "Decida o dia para avançar" abre a
  folha.

### 2026-12-19 — v13.28.0  (DIARIO-PESSOAS-001, branch `claude/new-session-ygru7q`)

- **Rotinas de pessoas no diário** (aprovado pelo Murilo em 19/12/2026).
  Em dia sem fato real, o diário passa a oferecer decisões sobre pessoas do
  elenco, cada uma só quando a situação existe e revezando com as rotinas
  de treino e elenco: conversa com atleta insatisfeito (apoiar, prometer
  minutos com 3+ rodadas pela frente, deixar), foco individual de um jovem
  (dois atributos mais fracos da posição), subir da base (atleta que já
  alcança o mais fraco do setor e cabe no teto) e renovação (2/3 anos pelo
  salário sugerido). Efeitos pelas regras de sempre; a promoção
  (`promoverAtleta`, virada.js) e a gravação da renovação
  (`aplicarRenovacao`, clube.js) passaram a ser funções únicas usadas pelo
  Elenco e pelo diário. Delegação: apoiar / seguir / manter / deixar.
  Testes: verificações 11 e 12 de `test_motor_diario.js`,
  `test_v2_diario_pessoas.js`.

### 2026-12-18 — v13.27.0  (HOME-NOTICIAS-002, branch `claude/new-session-ygru7q`)

- **Refinamento do Início (Notícias)** (aprovado pelo Murilo em
  18/12/2026). Cartão do dia de jogo com foto, times e atalho para a
  Escalação; "Decisão do dia" com opções em botões de escolha, efeito
  antes de confirmar e nada salvo antes de "Confirmar decisão"; decisão
  resolvida vira linha que expande. Manchetes agrupadas por dia ("Hoje ·
  12 jan", "Ontem · …"), notícia só de rodada datada no domingo da rodada,
  rótulos (Médico, Comissão, Diretoria, SAF…) e atalhos (elenco, mercado,
  tabela); até 2 destaques abertos (FIFO), estado guardado na sessão;
  filtro em select com contagem; botão de avançar fixo acima da barra de
  abas; margem local 16/12 px. Motor: concordância no diário ("1
  goleiro", "Observar o goleiro"). Testes: `homenoticias.test.ts`,
  `test_v2_home_noticias.js`, verificação 10 de `test_motor_diario.js`.

### 2026-12-18 — v13.26.0  (INICIO-NOTICIAS-001, branch `claude/new-session-ygru7q`)

- **Notícias como Início e avanço persistente** (aprovado pelo Murilo em
  18/12/2026). R1: forma de avançar escolhida uma vez (Um dia / Próxima
  decisão / Próxima partida / Até uma data), salva na conta (`PUT
  /api/account/preferences`, `formaDeAvancar`) com cópia local e reenvio
  offline; destino da data no save (`CAREER.avanco`); Mais → Preferências.
  R2: `NewsHome.tsx` é o Início ("/" e /noticias); Home e Day saíram;
  manchete + decisão acima da dobra, pendências (amistoso opcional,
  recompensa), próximo jogo e manchetes. R3: `motor/diario.js` — 1 notícia +
  1 decisão por data (fato real antes do boletim da comissão), resposta
  idempotente, dia não fecha sem resposta salvo delegação, compactação dos
  dias passados; saves antigos começam na data atual. Servidor: rota de
  preferências liberada no modo LIVE_ONLY. Iniciar antes do dia de jogo
  recusado só pela v2 (`iniciar({ diario: true })`). Testes: novo
  `test_v2_inicio_noticias.js`, `test_motor_diario.js`, e2e ajustados à
  Home removida.

### 2026-12-17 — v13.25.0  (LACUNAS-001, branch `claude/new-session-ygru7q`)

- **As lacunas G1–G7 da SEMANA-001** (aprovado pelo Murilo em 17/12/2026).
  G1 prazo com dia e hora (`dia.lerPrazo`/`montarPrazo`/`prazoChegou`;
  prazo antigo vale 22h). G2 registro de decisões e avisos
  (`ocorrencias.js`, `CAREER.ocorrencias`; filtro "Decisões" em Notícias).
  G3 fora de posição pesa na força (90% na linha, 40% goleiro/linha trocados;
  aviso na Escalação). G4 treino individual dentro do teto da temporada.
  G5 transferências por janela (`jan`; resumo do Mercado por janela). G6
  promessa de minutos avaliada no apito final (`finishRoundTail`). G7:
  troca na proposta (atleta seu pelo valor −20%), rescisão com multa de
  metade dos salários restantes (extrato; sem caixa não rescinde), teste da
  obrigação de compra no empréstimo, limite de 9 estrangeiros relacionados
  (marcados na chegada do exterior), técnico da CPU e rivalidade na página
  do clube, empresário do atleta e manchete de jogo grande
  (`bastidores.js`). Chaves `estado.LACUNAS` (desligadas só nos testes de
  equivalência). Testes novos: `test_motor_lacunas.js`,
  `test_motor_lacunas_carreira.js`, `lacunas.test.ts`; evidências em
  `docs/carreira-v2/lacunas/evidencias/`.

### 2026-12-17 — v13.24.0  (SEMANA-001, branch `claude/new-session-ygru7q`)

- **A semana do treinador** (SEMANA-001, pacote TL Manager, aprovado pelo
  Murilo em 17/12/2026; decisões D1 relógio diário, D2 atributos detalhados
  como origem, D3 tudo de uma vez). Motor: `dia.js` (data e período, prazos
  de 7 dias, `jogo.avancarAte`/`adiarDecisao`, semana em etapas com o mesmo
  resultado da semana inteira), `atributos.js` (32 atributos; ataque,
  defesa, físico e geral derivados e calibrados; guardados só no elenco
  próprio), cláusulas de bônus por jogos e proposta sigilosa
  (`negociacao.js`, `ponte.fazerProposta`), `treinoindividual.js` (delegar
  à comissão, atenção, plano individual, aprender posição),
  `taticafases.js` (Com bola / Sem bola e instruções individuais, ±8% na
  força via `fechamento.comFases`), `ponte.preparacao()` e `promessas.js`
  (promessa de minutos com prazo e histórico). v2: Início por dia,
  `/avancar`, `/noticias` com filtros, perfil único `/atleta`, Mercado com
  cláusulas e resumo, treino individual, abas de fase na Escalação,
  `/preparacao`, `/explorar`, `/clube-ver`. Testes novos: `test_motor_dia`,
  `test_motor_atributos`, `test_motor_clausulas`, `test_motor_treino_tatica`,
  `test_motor_promessas`, `test_v2_dia`, `test_v2_atleta`,
  `test_v2_treino_tatica`, `test_v2_explorar`. Gaps G1–G7 no handoff.

### 2026-12-07 (6) — v13.23.1  (DESEMPENHO-001, branch `claude/new-session-ygru7q`)

- **Jogo mais rápido com muitas ligas** (DESEMPENHO-001, aprovado pelo
  Murilo em 07/12/2026). Cada comando do motor baixava o save inteiro do
  servidor (~700 KB) só para conferir se mudou — o Mercado, 3 vezes por
  abertura. Agora a conferência com o servidor vale por 60 s na mesma janela
  (`public/js/motor/repositorio.js`; o save do aparelho segue lido a cada
  vez; outro aparelho entra na próxima conferência, ao voltar ao jogo ou ao
  recarregar). Mercado: lista refeita só quando mudam dados ou filtros, busca
  sem travar (`carreira-v2/src/screens/Market.tsx`, `domain/market.ts`).
  Elencos das ligas de fora baixados em paralelo (`motor/carreiramundo.js`).
  Celular simulado: Mercado 1,7–2,1 s → 0,2 s; Treino 0,85 → 0,1 s; rodada
  ~4,3 → ~2,2 s. Teste novo `tests/unit/test_repositorio_conciliacao.js`.

### 2026-12-07 (5) — v13.23.0  (ONBOARDING-001, branch `claude/new-session-ygru7q`)

- **Nova carreira em 5 etapas e Mercado das ligas escolhidas**
  (ONBOARDING-001, aprovado pelo Murilo em 07/12/2026). Países → Ligas →
  Competições → Clube e treinador → Revisão (`carreira-v2/src/screens/
  NewCareer.tsx`), com rascunho guardado, prévia do clube (elenco,
  orçamento, objetivo) e a contagem de atletas do Mercado na revisão. A
  configuração fica no save (`CAREER.mundoConfig`, `motor/mundoconfig.js`):
  o Mercado só tem as ligas escolhidas, desde a 1ª abertura com todos os
  atletas delas (a vitrine, sem gravar os elencos estrangeiros) e filtros
  de país e liga; proposta e empréstimo fora da seleção são recusados com o
  motivo. Copa desligada: o clube do técnico fica fora e a vaga passa ao
  próximo (sem Copa do Brasil, o save fica sem a copa). O resto do jogo
  segue igual; saves anteriores, como antes. Testes
  `tests/unit/test_motor_onboarding.js`, `tests/e2e/test_v2_onboarding_mundo.js`
  e `carreira-v2/src/domain/newcareer.test.ts`.

### 2026-12-07 (4) — v13.22.1  (CONEXAO-IDB, branch `claude/new-session-ygru7q`)

- **"Tentar novamente" volta a funcionar** (CONEXAO-IDB, aprovado pelo
  Murilo em 07/12/2026). No iPhone, o sistema fecha a conexão do
  armazenamento do aparelho (IndexedDB) com o app em segundo plano, e o
  repositório seguia usando a conexão morta: a tela "Não foi possível
  carregar." só saía fechando e abrindo o app. Agora a conexão perdida é
  reaberta e a operação repetida uma vez (`motor/repositorio.js`); se a
  carga falhar de novo depois de um "Tentar novamente", o botão recarrega o
  app. Teste `tests/unit/test_repositorio_conexao.js`.

### 2026-12-07 (3) — v13.22.0  (PARCEIROS-001, branch `claude/new-session-ygru7q`)

- **Clubes parceiros** (PARCEIROS-001, aprovado pelo Murilo em 07/12/2026).
  Clubes do mesmo dono de SAF são parceiros automáticos; além disso, até 2
  parcerias avulsas com clubes de divisão abaixo (aceitam com reputação
  ≥ 50 uma divisão abaixo, ≥ 30 duas ou mais), por 2 temporadas, renováveis
  na última; encerrar vale na virada. Benefícios: empréstimo a 0% aceito e
  sem taxa; com proposta sua aberta, o parceiro não recebe concorrente nem
  vende o jogador a outro clube; à vista pelo valor de mercado, aceita sem
  contraproposta. Tela "Clubes parceiros" (candidatos por divisão) e marca
  "Parceiro" no Mercado. Módulo `motor/parceiros.js`.

### 2026-12-07 (2) — v13.21.0  (EMPRESTIMO-003, branch `claude/new-session-ygru7q`)

- **Empréstimo a 0%** (EMPRESTIMO-003, aprovado pelo Murilo em 07/12/2026).
  Nova opção em que o clube de origem paga todo o salário, sem taxa. Parceiro
  aceita sempre; fora disso, só jovem até 21 anos, reserva lá e titular no
  seu time (o clube pode recusar ou pedir 20–50%). Máximo de 3 emprestados a
  0% no elenco. Na CPU, clubes do mesmo dono emprestam jovens entre si a 0%
  na janela, e eles voltam na virada.

### 2026-12-07 (1) — v13.20.0  (SAF-003, branch `claude/new-session-ygru7q`)

- **SAF com aporte maior, estádio novo, CT novo e nome novo** (SAF-003,
  aprovado pelo Murilo em 07/12/2026). Na compra o dono aporta 60% da
  receita anual (mínimo R$ 15 mi, teto R$ 160 mi) e quita o negativo;
  parcelas de 30% da receita, teto R$ 80 mi; a 1ª parcela entra na virada
  seguinte sem exigência. Arena do dono pronta na metade da temporada (+50%
  de lugares, mínimo 5.000, conclui as melhorias). CT pronto na temporada
  seguinte: +10% de evolução no treino e −15% de chance de lesão em jogo
  (também na CPU). Nome novo ("HS Bragantino" ou "Maringá SA"), com títulos
  antigos no nome da época. Telas: "Centro de treinamento", arena no
  Estádio e aporte/nome antigo em Finanças › SAF.

### 2026-12-06 (8) — v13.19.0  (JANELA-001, branch `claude/new-session-ygru7q`)

- **Contratações negociadas fora da janela** (JANELA-001, aprovado pelo
  Murilo em 06/12/2026). Fora da janela dá para fazer proposta e pedir
  empréstimo; se fechar, vira "Acordo fechado · chega em <mês>": nada é
  pago e ninguém muda de clube até a janela abrir. Na primeira semana da
  janela (antes do mercado da CPU) o acordo se efetiva. Até 3 negociações
  fora da janela; acordo não se desfaz; cai se o jogador sair do clube ou o
  contrato vencer. A CPU segue só na janela. Módulo `motor/acordos.js`.
- Ficha do jogador: "Colocar à venda" fecha a folha depois de recarregar a
  carreira (`test_v2_negociar` estável).

### 2026-12-06 (7) — v13.18.0  (FAVORITOS-001, branch `claude/new-session-ygru7q`)

- **Jogadores favoritos** (FAVORITOS-001, aprovado pelo Murilo em
  06/12/2026). Estrela na lista e na ficha do Mercado e no Perfil do seu
  jogador; atalho "Favoritos (n)" e filtro "Só favoritos" no Mercado;
  estrela e filtro "Favoritos" no Elenco. Até 50; o favorito segue o
  jogador entre clubes. Módulo `motor/favoritos.js`.

### 2026-12-06 (6) — v13.17.0  (BANCO-001, branch `claude/new-session-ygru7q`)

- **Empréstimo bancário** (BANCO-001, aprovado pelo Murilo em 06/12/2026).
  Com o caixa abaixo de R$ 3 mi ou negativo, Finanças → Empréstimo bancário:
  até 20% da receita anual (mínimo cobre o negativo), juros de 2% ao mês
  (3% no vermelho), 12/24/36 parcelas mensais (Price), um por vez, quitação
  antecipada pelo saldo devedor. O dinheiro do banco não conta para
  contratar. Módulo `motor/banco.js`.
- Teste `test_v2_resultado` estabilizado (paradas automáticas desligadas).

### 2026-12-06 (5) — v13.16.0  (NEGOCIAR-001, branch `claude/new-session-ygru7q`)

- **"Negociar com o jogador" no Perfil** (NEGOCIAR-001, aprovado pelo
  Murilo em 06/12/2026). Substitui "Ver escalação" e abre uma folha com
  Renovar contrato (só no último ano de contrato; senão, o motivo), Colocar
  à venda (ou "À venda", que leva ao anúncio) e Disponível para empréstimo
  (chave; o jogador pode recusar). Base e emprestados: venda e empréstimo
  desligados.
- **Marcações no Elenco**: "À venda" e "Empréstimo" ao lado do nome.

### 2026-12-06 (4) — v13.15.0  (ESCALACAO-AUTO, branch `claude/new-session-ygru7q`)

- **"Escalar automaticamente" sempre à mostra, só com os melhores**
  (ESCALACAO-AUTO, aprovado pelo Murilo em 06/12/2026). Uma só função:
  os melhores de cada posição pelo overall, titulares e banco. Sai
  "Completar o que falta". Na Escalação, no Pré-jogo (linha sempre à
  mostra; com pendência, vira o botão principal) e na partida bloqueada.
  Sem a base inválida (ex.: um goleiro só): sobe goleiro da base. Comando
  novo da ponte `escalarComOsMelhores`.

### 2026-12-06 (3) — v13.14.0  (SUBST-001 + EMPRESTIMO-002 + ESCALACAO-ORG + COMISSAO-ABA, branch `claude/new-session-ygru7q`)

- **Substituição obrigatória** (SUBST-001, aprovado pelo Murilo em
  06/12/2026). Lesão para o jogo até a troca (sem substituição/reserva, o
  lesionado sai e o time segue com menos); goleiro expulso pede o goleiro
  reserva no lugar de um de linha, ou, sem troca, um de linha vai para o gol
  (adversário +25% de chance de gol). Pular para o fim: a comissão decide; a
  CPU segue a mesma regra. Módulo `motor/substituicao.js`.
- **Empréstimo só de quem não é relevante** (EMPRESTIMO-002). Fora da lista
  quem está entre os 16 melhores, acima da média do elenco ou é promessa
  (até 21 anos, potencial acima da média). Disponíveis: 137 → 43.
- **Uma escalação automática** (ESCALACAO-ORG): "Completar o que falta" ou
  "Montar com os melhores"; Pré-jogo com "Editar" e o campinho tocável.
- **Aba flutuante da Comissão técnica removida** (COMISSAO-ABA).

### 2026-12-06 (2) — v13.13.0  (SAF-002, branch `claude/new-session-ygru7q`)

- **SAF vira opção** (SAF-002, aprovado pelo Murilo em 06/12/2026). Clube
  com menos de R$ 3 mi na reta final pode atrair um investidor (rumor com
  notícia "SAF"); no seu clube, a coletiva pergunta sua posição e a
  resposta muda a chance, o aporte (12–18% da receita) e a meta; a
  negociação avança ou esfria 2 rodadas antes do fim e só vende na virada
  se avançou e o caixa segue abaixo de R$ 3 mi. Teto de R$ 30 mi na
  parcela do seu clube. Finanças mostram a negociação em andamento.

### 2026-12-06 — v13.12.0  (GOLS-001 + AOVIVO-TABELA + CAMPO-009 + SAF-001, branch `claude/new-session-ygru7q`)

- **Menos gols e goleadas raras** (GOLS-001, aprovado pelo Murilo em
  06/12/2026). Força dos times da carreira × √0,82 e freio de goleada
  (quem vence por 2+ tem a chance de gol × 0,35 nas fatias seguintes).
  Série A: 3,08 → 2,41 gols/jogo; vitória por 4+ de 7,1% para 1,1%.
- **Rodada ao vivo** (AOVIVO-TABELA): durante a partida do campeonato, o
  botão "Rodada" e o menu de pausa abrem os placares do momento dos outros
  jogos e a classificação ao vivo (setas de quem sobe e desce).
- **Pré-jogo sem overall no campinho** (CAMPO-009).
- **SAF** (SAF-001): clube que fecha a temporada com menos de R$ 3 mi em
  caixa (o seu ou da CPU) é comprado por um investidor fictício, que quita
  o negativo e aporta 15% da receita por temporada durante 10 anos, só se
  o clube fechar no azul e com a folha no teto; a meta sobe um degrau.
  Seção "SAF" em Finanças, dono no Outro clube, extrato e aviso.

### 2026-12-05 (1) — v13.11.3  (CAMPO-008, branch `claude/new-session-ygru7q`)

- **TL Manager: o campinho cabe na primeira dobra na volta da Copa**
  (CAMPO-008, aprovado pelo Murilo em 05/12/2026). A linha "Agregado: …"
  fica compacta no modo campinho e o campo desconta a altura dela; em
  390 × 844, 375 × 667 e 360 × 740 o campo termina acima dos controles,
  como num jogo sem Copa. 320 × 568 fica como está (altura mínima 300 px).

### 2026-12-04 (5) — v13.11.2  (CAMPO-007, branch `claude/new-session-ygru7q`)

- **TL Manager: "O-74" também nas linhas de texto** (CAMPO-007, aprovado
  pelo Murilo em 04/12/2026). Elenco, Trocar titular/Substituição, Ajustes
  da partida, banco do Revisar time e a lista do Elenco avançado mostram
  "O-74" no lugar de "Overall 74". A tabela do Perfil mantém o rótulo.

### 2026-12-04 (4) — v13.11.1  (CAMPO-005 + CAMPO-006, branch `claude/new-session-ygru7q`)

- **TL Manager: sem "lance ilustrativo"; "O-70" embaixo do jogador**
  (CAMPO-005, aprovado pelo Murilo em 04/12/2026). A etiqueta de projeção
  sai do destaque do campinho; no campinho da Escalação, no banco, no
  Pré-jogo e no Revisar time, "O-70" no lugar de "Overall 70".
- **TL Manager: os times trocam de lado no 2º tempo** (CAMPO-006, aprovado
  pelo Murilo em 04/12/2026). A partir dos 45' o campinho gira 180° (jogo
  e lances, rede do gol e destaque acompanham); no intervalo ainda o 1º
  tempo. Motor, placar e save não mudam.

### 2026-12-04 (3) — v13.11.0  (CAMPO-003 + CAMPO-004, branch `claude/new-session-ygru7q`)

- **TL Manager: nada aparece antes de acontecer no campinho** (CAMPO-003,
  aprovado pelo Murilo em 04/12/2026). Cada lance tem o instante do
  desfecho no campo (`LANCE_CLIMAX` para gol, pênalti, chance, defesa,
  escanteio e falta); feed, "Último evento", placar e destaque só o mostram
  dali em diante, e o destaque diz "Ataque perigoso" até lá. Os outros
  eventos do bloco entram na ordem do motor, depois dos lances que vêm
  antes deles (`apresentacao.fimEventos`). Motor, placar e save não mudam.
- **TL Manager: as cores dos clubes no campinho** (CAMPO-004, aprovado
  pelo Murilo em 04/12/2026). Peças com a cor principal de cada clube e
  aro na secundária; o visitante troca de cor quando se confunde com o
  mandante (`domain/kits.ts`); número preto ou branco pelo contraste; sem
  cor cadastrada, as do DS.

### 2026-12-04 (2) — v13.10.1  (CAMPO-002, branch `claude/new-session-ygru7q`)

- **TL Manager: número da camisa no lugar do overall** (CAMPO-002, aprovado
  pelo Murilo em 04/12/2026). Em todas as telas da v2 (Elenco, Escalação,
  Pré-jogo, Trocar titular, Revisar time, Ajustes da partida, Perfil) a
  camisa desenhada mostra o número do atleta (sem número, um traço); o
  overall vira texto em cinza perto do nome. Regra única `shirtValue`;
  escalação ao vivo leva a camisa. Motor, filtros e save não mudam.

### 2026-12-04 — v13.10.0  (CAMPO-001 etapa 4, branch `claude/new-session-ygru7q`)

- **TL Manager: lances no campinho** (CAMPO-001, etapa 4, aprovada pelo
  Murilo em 04/12/2026). Depois de cada bloco, os lances do motor passam no
  campo (gol, pênalti convertido/perdido, chance, defesa; escanteio e falta
  como projeções marcadas "lance ilustrativo"), com o placar e o feed da
  tela entrando quando a bola entra. Pausa, 2×, pular e retomada de
  checkpoint respeitam a fila; dados antigos mostram o oficial. Motor
  `destaques.js` (puro), fila em `jogo.js`, v2 `domain/lances.ts`. Placar,
  eventos e save não mudam.

### 2026-12-03 (3) — v13.9.0  (CAMPO-001 etapa 3, branch `claude/new-session-ygru7q`)

- **TL Manager: campinho ao vivo** (CAMPO-001, etapa 3, aprovada pelo
  Murilo em 03/12/2026). Campo vertical com as peças dos dois times (camisa
  de cada atleta, lima × azul-claro, formações), desenho por função e
  movimentação determinística por posse e bola (`domain/pitchscene.ts`).
  Ritmo com o campo: 4 s por bloco em 1×, 2 s em 2×; pausa e retomada da
  fração jogada; velocidade vale no meio do bloco (`CAMPO.msPorBloco`).

### 2026-12-03 (2) — v13.8.1  (CAMPO-001 etapa 2 + adendo, branch `claude/new-session-ygru7q`)

- **TL Manager: os dois times na partida** (CAMPO-001, etapa 2, aprovada
  pelo Murilo em 03/12/2026). A partida ao vivo guarda a formação e as
  vagas do XI da CPU; substituição assume a vaga de quem sai, expulsão
  deixa a vaga vazia; ponte com `adversario` e `camisa` dos dois lados
  (chave `CAMPO.ativo`). Nada visível ainda (o campo é a etapa 3).
- **TL Manager: o treinador escolhe o número da camisa** (adendo aprovado).
  Ficha do jogador → "Trocar número" (1 a 99); número ocupado troca os dois
  atletas; fora da partida em andamento; sem campo novo no save.

### 2026-12-03 — v13.8.0  (CAMPO-001 etapa 1, branch `claude/new-session-ygru7q`)

- **TL Manager: camisa fixa por atleta no clube** (CAMPO-001, etapa 1,
  aprovada pelo Murilo em 03/12/2026). `public/js/motor/camisas.js`: número
  único no elenco do clube (com a base; CPU incluída), determinístico pelo
  ID, sem renumerar incumbentes; volta de empréstimo recupera a camisa;
  save v3 com migração e numeração na carga e em cada gravação. "Nº 28" no
  Elenco, na Escalação e na Substituição; "Camisa 28" na ficha.

### 2026-12-01 (4) — v13.7.1  (PC-010, branch `claude/new-session-ygru7q`)

- **TL Player: voltar à posição de origem** (PC-010, aprovado pelo Murilo
  em 01/12/2026). Jogando em outra função por sugestão do treinador, "Sua
  temporada" mostra a função atual e "Voltar a jogar como {posição}", com
  prévia da disputa e da previsão; plano de adaptação ativo é encerrado
  (confiança −3). Testes: 75 (2 novos).

### 2026-12-01 (3) — v13.7.0  (PC-009, branch `claude/new-session-ygru7q`)

- **TL Player: elencos reais do Touchline** (PC-009, aprovado pelo Murilo
  em 01/12/2026). Arquivo versionado `primeiro-contrato/public/elencos/`
  (450 clubes, 11.057 jogadores da temporada 2026, dos retratos congelados
  do Touchline). Concorrentes da posição, vaga aberta, reforço e textos do
  mercado/negociação/balanço com jogadores reais; nível pela força do clube
  (equilíbrio medido), idade sobe a cada temporada e saem depois dos 35;
  clubes sem elenco real seguem com nomes gerados. Testes: 73 (6 novos).

### 2026-12-01 (2) — v13.6.1  (PC-008, branch `claude/new-session-ygru7q`)

- **TL Player: decisão sem tela de confirmação** (PC-008, aprovado pelo
  Murilo em 01/12/2026): o botão principal decide direto; a escolha do
  contrato (renovar, cumprir, negociado) fica na coluna do clube; a
  consequência aparece abaixo da comparação.

### 2026-12-01 — v13.6.0  (PC-007, branch `claude/new-session-ygru7q`)

- **TL Player: propostas para encerrar a carreira em casa** (PC-007,
  aprovado pelo Murilo em 01/12/2026). Atleta fora do país de origem com
  31+ anos na temporada seguinte recebe, em toda janela, uma proposta de
  clube de casa (às vezes duas): ex-clubes primeiro (torcida, clube de
  origem), depois nível compatível; sempre com papel em campo; contrato de
  2 anos até 33 e 1 depois. Etiqueta "Volta para casa", confirmação "Você
  volta ao Brasil…" e aviso em "Mais uma temporada?". Testes: 67 (4 novos).
- **Correções (#182):** "nível undefined" no evento de reforço; CI estável
  (teste do hospedeiro sozinho, classe longa 240 s, concorrência 6, testes
  intermitentes corrigidos, runner mostra a verificação que falhou).

### 2026-11-30 (3) — v13.5.0  (PC-006, branch `claude/new-session-ygru7q`)

- **TL Player: resumo do fim da carreira** (PC-006, aprovado pelo Murilo em
  30/11/2026). "Seu legado" mostra os títulos (competição, temporada e
  clube), as convocações por ano pela seleção do país e uma notícia de
  despedida escrita a partir dos dados da carreira (começo, auge, títulos,
  seleção, clube e ídolo, despedida). `engine/resumo.ts`, derivado do save,
  determinístico. Testes: 61 (3 novos).

### 2026-11-30 (2) — v13.4.0  (PC-005, branch `claude/new-session-ygru7q`)

- **TL Player: decisão de carreira e comparação de propostas** (PC-005,
  aprovado pelo Murilo em 30/11/2026).
  - Comparação direta de dois clubes na janela, com seletor por coluna em
    painel inferior quando há mais de duas opções.
  - Seleção da coluna para agir: "Aceitar proposta do …" ou "Continuar no
    …", e "Negociar com o …" quando elegível.
  - Confirmação e negociação em painel inferior; termos negociados na
    própria coluna, com os campos alterados destacados.
  - Clube atual com renovação numa coluna só, com a escolha entre renovar
    e cumprir o contrato na confirmação.
  - "Primeira chance de jogar fora, na Itália" (antes "em Itália").
  - Testes: 58 do motor e da decisão (5 novos) e E2E `test_pc_decisao.js`.

### 2026-11-30 — v13.3.1  (TOUCHLINE-002, branch `claude/new-session-ygru7q`)

- **Ícones e nomes no celular** (TOUCHLINE-002, aprovado pelo Murilo em
  30/11/2026): carreira de treinador instala como **TL Manager** (logo
  azul-escuro); Primeiro Contrato ganha manifest próprio e instala como
  **TL Player** (logo lima). Teste `test_pwa_manifest.js` atualizado.

### 2026-11-29 — v13.3.0  (PC-004, branch `claude/new-session-ygru7q`)

- **Primeiro Contrato: perfil do atleta, competições e seleção** (PC-004,
  aprovado pelo Murilo em 29/11/2026).
  - **Perfil:** pé dominante na criação (save antigo escolhe na próxima
    janela); encaixe tático por clube no papel, nas propostas e na
    conversa; país de origem pesa no mercado doméstico.
  - **Competições:** arquivo versionado `public/competicoes/2026.11-1.json`
    (24 competições) com regulamento, desempate, grupos e agenda real;
    edições determinísticas; Tabela e Chave na temporada e no balanço;
    título uma vez por edição, com participação.
  - **Brasil:** Séries A a D com 20 clubes, 4 sobem e 4 descem, desempate
    do REC 2026 (decisão do Murilo, 29/11/2026).
  - **Seleção:** convocação só para estrela nacional ou mundial
    (configuração `estrela-v1`), nas janelas, com disponibilidade e vaga.
  - **Save v4** com migração.
  - **Testes:** 53 do motor (17 novos).

### 2026-11-26 (3) — v13.2.0  (PC-003, branch `claude/new-session-ygru7q`)

- **Primeiro Contrato: relações e evolução de carreira** (PC-003, aprovado
  pelo Murilo em 26/11/2026).
  - **Diretoria:**
    - negociação com um pedido por proposta;
    - respostas: aceita, contraproposta, recusa ou retirada;
    - salário por liga e papel, na moeda do país;
    - bônus único por jogos;
    - compromissos com revisão na rodada combinada.
  - **Técnico:** planos com janela de 4 jogos e meta por função; vaga
    aberta, boas entradas e reforço.
  - **Imprensa e torcida:**
    - declarações com memória e manchetes;
    - identificação por clube;
    - gol em clássico (rivalidades cadastradas);
    - arquibancada;
    - reencontro com o ex-clube.
  - **Evolução:** sem ganho por prestígio da liga; reputação com exposição;
    a oferta explica a vaga.
  - **Save v3** com migração.
  - **Testes:** 36 do motor (10 novos).
  - **Ajustes de tela do PC-002** (#177): rolagem, card do jogo, primeira
    dobra e símbolo do header.

### 2026-11-26 (2) — v13.1.0  (PC-002, branch `claude/new-session-ygru7q`)

- **Primeiro Contrato: temporada visível, treinador e imprensa, evolução**
  (PC-002, aprovado pelo Murilo em 26/11/2026).
  - **Temporada visível:**
    - calendário da liga, placares e classificação da mesma fonte;
    - registro de cada partida do atleta;
    - reprodução jogo a jogo, com pausar, acelerar e ir à próxima decisão, e
      ponteiro persistido no save;
    - balanço com minutos previstos × realizados, motivo verificável, jogos e
      tabela.
  - **Eventos novos:** plano do treinador, disputa por vaga, entrevista
    pós-jogo, rumor de saída e volta ao treino, com 5 fundos novos.
  - **Evolução:** confiança e reputação; ambiente de treino na evolução.
  - **Save v2** com migração.
  - **Testes:** 26 do motor (8 novos) e o E2E atualizado.

### 2026-11-26 — v13.0.0  (PC-001, branch `claude/new-session-ygru7q`)

- **Touchline · Primeiro Contrato** (PC-001, aprovado pelo Murilo em
  26/11/2026): app independente de carreira de atleta em
  `primeiro-contrato/`, com build em `public/primeiro-contrato/` e rota
  `/primeiro-contrato`. Entraram:
  - 16 telas das pranchas;
  - motor puro e determinístico;
  - catálogo versionado: 795 clubes, 34 ligas, escudos por ID;
  - save em IndexedDB;
  - empréstimo com retorno;
  - aposentadoria com confirmação;
  - cartão de legado exportável;
  - testes do motor (18) e E2E `test_primeiro_contrato.js`.

  O MERCADO-001 fica pausado na etapa 2.

### 2026-11-24 — v12.0.0  (MUNDO-001, PRs #154 a #157)

> **Bump MAJOR porque:** a carreira passa de um Brasil com 3 divisões para um
> mundo de 25 ligas (Europa e América do Sul) rodando em paralelo. Tudo fica
> desligado para o jogador até a liberação (seletor de novo save, M10).
> Nota: este changelog não registra os PRs de 27/10 a 23/11 (#50 a #153); o
> histórico deles está em `docs/HANDOFF_CLAUDE.md`.

- `ea0b996` — PR #154, M1 a M6a:
  - catálogo das 20 ligas (pacotes de 24/11, escudos e rotas do servidor
    desligadas por `MUNDO_ATIVO`);
  - relógio por data;
  - desempates e fases europeias;
  - formatos sul-americanos fiéis;
  - virada por país;
  - mundo leve.
- PR #155, M6b passos 1 a 4: carreira num país do mundo (divisões, rodadas,
  janela por data, calendário, criação, virada do país do técnico na Europa
  e na América do Sul, reabrir o save).
- PR #156, M6b passo 5: o Brasil no mundo (carreira brasileira com o mundo
  em paralelo; o Brasil no mundo leve quando o técnico está fora).
- PR #157, M7: moeda do país (câmbio fixo, só exibição) e porte do clube no
  caixa, na TV e na bilheteria; decisões DEP-1 e DEP-2 e 4º e 5º pacotes de
  clubes registrados.

### 2026-10-26 — v11.0.0  (7 PRs + 1 em revisão)

> **Bump MAJOR porque:** redesign completo do design system da carreira
> pela referência visual aprovada (paleta navy + verde-lima, bottom
> sheets, tipografia do DS, blocos 1–5 — PRs #47/#48) e fechamento da
> Sprint S4 — Redesign Mobile (S4-B5-QA-001).

- `7794c4a` — PR #43, motor de testes Fases B e C + CI no GitHub Actions
  (rota rápida + suíte completa em 4 máquinas).
- `c25f26f` — PR #44, correções P1 (toast sobre o botão flutuante), P2
  (anúncio de venda nunca recebia proposta; trava anti-exploit de 1,3×
  o valor) e P3 ("?" das instruções de jogo).
- `980bf71`, `2b1ec38` — PRs #45/#46, esperas de estado e diagnóstico de
  testes intermitentes no CI.
- `7a50c74` — PR #47, fundação do redesign: paleta navy + lima (lima fixo
  pra todo clube, só tema escuro), diálogos e seletor como bottom sheets.
- `e27a36f` — PR #48, redesign blocos 1–5 (entrada, clube/elenco,
  tática/treino, partidas, estados; `docs/REDESIGN_BLOCOS.md`).
- `4b539c7` — PR #49, confirmação destrutiva em vermelho; aceite do
  redesign registrado.
- S4-B5-QA-001 (branch `claude/s4-b5-qa-001`): auditoria transversal da
  S4 + correções mecânicas de acessibilidade (nome nos X das modais,
  toque de 44px, toggles `role="switch"`, contraste do botão destrutivo).

### 2026-10-25 (4) — v10.2.0  (1 PR + 1 commit de merge)

> **Bump MINOR porque:** adiciona conteúdo ao calendário já existente
> (amistosos, tela Calendário) e rebalanceia acesso/rebaixamento, sem
> mudar o loop central. O motor de testes é infraestrutura, sem efeito
> no jogo.

- `89f5131` — PR #42, motor de testes Fase A (código `d3ca67d`): runner
  paralelo com concorrência proporcional às CPUs, servidor isolado,
  rota rápida, cobertura JS e relatório `docs/MOTOR_TESTES_FASE_A.md`
  (suíte completa 412 s → 305 s).
- `c44dd4c` — Merge GE-CALENDAR-001 B2 (amistosos na pré-temporada e em
  julho), B3 (tela Calendário, data no topo, aviso de rodízio) e
  GE-BALANCE-004 (força relativa à divisão no acesso/rebaixamento,
  issue #39).

### 2026-10-25 (3) — v10.1.0  (1 PR)

- PR de `claude/game-2048-spec` (código original `a113f6a`) —
  GAME-2048-001: minijogo BRDATA 2048 em `/2048.html` (página standalone
  para WebView, regras com seed, save em `localStorage`, offline via
  service worker) + tokens `--m3-*` extraídos de `carreira.html` para
  `public/css/m3-tokens.css`.

### 2026-10-25 (2) — v10.0.0  (1 commit de merge)

> **Bump MAJOR porque:** muda o loop central do jogo — a carreira passa
> a ter calendário real de janeiro a dezembro (semana como unidade de
> tempo, férias, pré-temporada, pausa de julho, janela de transferências
> por fase e finanças mensais com cota de TV). Junto, a correção P0 de
> ids de jogador repetidos e os olheiros nacionais com missões com foco.

- `ed04331` — Merge P0-IDS-001 (ids de jogador únicos no save inteiro),
  GE-SCOUT-001 (olheiros nacionais, missão com tipo/posição/duração,
  indicações do Mercado com relatório) e GE-CALENDAR-001 B1 (calendário
  real jan–dez).

### 2026-10-25 — v9.2.0  (3 commits de merge)

> **Bump MINOR porque:** mudança completa de balanceamento do Player
> Engine (GE-BALANCE-005, issue #38) — evolução de jogadores deixa de
> inflar o elenco inteiro acima de 90 — e o Mercado reorganizado
> (UX-MERCADO-001), com proposta a partir de qualquer nome de jogador.

- `c1e4e37` — Merge UX-COMISSAO-001: acessos rápidos da Comissão abrem
  diálogo de confirmação (Aplicar / Agora não / Ver na Comissão).
- `4ed8938` — Merge UX-MERCADO-001 (PR #40): card de jogador de outro
  clube com proposta/empréstimo/comparar, nomes clicáveis em lances e
  premiações, operações de mercado sem voltar pra home, atalhos no topo
  do Mercado, filtros em bottom sheet + ordenação, card Mercado no
  Início.

- `ed42a7b` — Merge GE-BALANCE-005: teto de ganho por temporada por idade/
  minutagem (+6/+4/+2/0), freio de faixa alta (80+/88+), potencial que
  cai a partir dos 30 (32 goleiro), potencial enviesado na base/olheiro,
  evolução anual dos elencos CPU e linha explicativa no perfil do
  jogador. Validação: `tests/e2e/sim_ge_balance_005.js`.

### 2026-09-11 — v9.0.0  (15 commits de merge)

> **Bump MAJOR porque:** fecha o Batch 3 (Transactional) E o Batch 4
> (Complementary) do redesign mobile S4 por completo (4/4 e 6/6 telas)
> — com isso, os Batches 2, 3 e 4 da S4 estão 100% mesclados em `main`,
> restando só o Batch 5 (QA Visual/UX transversal) pra fechar a Sprint
> inteira. O Batch 4 também formalizou `NewsCard`, o último dos Product
> Patterns do CLAUDE.md §7 que ainda não tinha contrato. Mais uma
> correção P0 de confiabilidade (SAVE-LIMIT-001) que
> muda a arquitetura de armazenamento do save (compressão) pra
> eliminar um beco sem saída real relatado pelo usuário. Mais 2 ajustes
> de balanceamento do motor de partida (GE-BALANCE-001/002, fora da S4)
> reduzindo sequências de invencibilidade e rebaixamento de clubes de
> tradição. A Copa do Brasil (GE-COPA-001) deixa de ser um mata-mata de
> 16 clubes/jogo único e passa a ter 60 clubes (as 3 divisões
> inteiras), ida e volta em todas as fases, cabeças de chave e
> confronto do próprio técnico jogável ao vivo — validado com 3
> temporadas inteiras simuladas pela pipeline real, sem quebrar o
> formato legado nos saves antigos. E a correção mais profunda do dia:
> `GE-BALANCE-003` corrige uma inversão real no motor de partida onde
> "melhor defesa" produzia MAIS gols sofridos — validada com uma nova
> simulação de campeonato completo que revelou um achado maior que o
> esperado (o bug achatava o ranking do Brasileirão simulado a ponto
> de favoritos e lanternas reais ficarem indistinguíveis; corrigido, o
> ranking passa a refletir a força real dos clubes).

- `a493286` `DOCS-REQ-001` (issue #23) — povoa as 4 subpastas de
  `docs/requirements/` (antes vazias) com o que ainda é regra vigente
  de `docs/sprints/S2/` e `S3/` (que permanecem intocados como
  histórico): visão de produto/loop, arquitetura/motores, mecânicas/
  economia, e Design System — este último reconciliado com o estado
  real de execução da S4 até a data, não uma cópia da especificação
  original.
- `29fa8f7` `S4-B3-006` (issue #24) — migra "Resumo da rodada" e
  "Rodada" (menu) pro MatchCard (`matchCardHTML()`, `S4-B3-005`) no
  lugar do antigo `.ct-round-result-row`, em 3 pontos de código
  (`showRoundResultsModal()`, `cupRoundResultsHTML()`, `renderRodada()`)
  — sem alterar a definição do componente. **Fecha o Batch 3
  (Transactional) da S4 por completo.**
- `5ab43d8` `SAVE-LIMIT-001` (issue #29) — elimina o beco sem saída de
  save "grande demais" (relato real do usuário). Medição real
  (`tests/e2e/sim_save_growth.js`) achou `CAREER.leagueSquads` (elenco
  dos 59 outros clubes) respondendo por ~79% do save, não estruturas
  acumulativas — dado repetitivo que comprime 92-93% com gzip.
  `server/src/careerStore.js` passa a armazenar cada carreira já
  comprimida (memória + disco), com `MAX_BYTES` valendo sobre o
  tamanho comprimido (teto efetivo de JSON bruto sobe de ~768KB pra
  ~10MB sem mudar o número declarado), migração transparente de saves
  antigos, e poda automática de histórico não-essencial como última
  linha de defesa antes de recusar salvar. `GET /api/career` responde
  comprimido (`Content-Encoding: gzip`). `CAREER.clubHistory` capado
  (gap confirmado, sem cap antes).
- `4fc3cde` `GE-BALANCE-001` (issue #26) — reduz sequências de
  invencibilidade do clube humano. Inspeção achou a fadiga por falta de
  rotação insuficiente sozinha, e um achado mais sério: o lado
  defensivo de `computeHumanStrength` está efetivamente invertido
  (`club.def / defMult` faz um time cansado parecer "melhor"
  defensivamente na fórmula de gol). Implementado o mecanismo
  "motivação do adversário" (bônus de atk/def do rival quando o clube
  humano chega numa partida do Brasileirão com sequência de
  invencibilidade ≥5/8/12 jogos, determinístico e avisado por toast
  antes da partida). Validado por simulação Monte Carlo (5000
  temporadas, mesma fórmula real de lambda/Poisson): sequências ≥10
  jogos caem de 6.2% pra 4.0% das temporadas. Inversão
  `club.def/defMult` e calibração atk/def de `data.js` registradas como
  achado pra uma futura `GE-BALANCE-003` dedicada (fora de escopo
  aqui).
- `830a051` `GE-BALANCE-002` (issue #27) — reduz rebaixamento de
  clubes de tradição (Corinthians, Flamengo, etc.) até a Série C.
  `club.atk`/`club.def` já eram reaproveitados pela geração de elenco
  de CPU sem mudança nenhuma, mas não são "tradição" (Corinthians tem
  `atk` de meio de tabela apesar de ser gigante histórico) — criado
  `CLUB_TRADITION_IDS`, Set pequeno e curado (12 clubes), e um
  mecanismo de reprieve probabilístico (50%, determinístico por
  temporada) na zona de rebaixamento. Gap encontrado pela própria
  simulação de validação e corrigido antes de commitar (trocar sempre
  com "quem está logo acima da linha" trocava 1 tradicional por outro
  — corrigido pra procurar o não-tradicional mais próximo): medição
  final de 40.7% de redução no rebaixamento de clube de tradição que
  cai na zona, sem prejudicar nenhum clube não-tradicional.
- `38884d8` `S4-B4-READINESS-001` (issue #25) — auditoria das 7 telas
  do Batch 4 (redesign mobile S4), sem alteração de código. 6 telas
  existem e precisam de migração (Onboarding, Comparar jogadores,
  Marcação individual, Meus esquemas, Notícias/Eventos, Histórico/
  Estatísticas); a 7ª (Eixos táticos) já está coberta dentro da tela
  Tática/Formação (`S4-B2-003`), confirmado com evidência — não gera
  demanda própria. Achados extras: "Comparar jogadores" existe (a
  checagem preliminar suspeitava que não) mas não reaproveita
  PlayerCard; "Notícias/Eventos" é o único `NewsCard` do CLAUDE.md §7
  ainda sem componente formalizado.
- `9e416d7` `GE-COPA-001` (issue #28) — expande a Copa do Brasil de 16
  pra 60 clubes (as 3 divisões inteiras), com 4 cabeças de chave (maior
  força de elenco, recalculado toda temporada) pulando a 1ª fase, ida
  e volta em todas as 6 fases (antes: jogo único), desempate no
  agregado direto pros pênaltis (sem gols fora — abolida na Copa do
  Brasil/UEFA real desde 2021), e o confronto do próprio técnico agora
  jogável ao vivo — reaproveita 100% o motor de partida do
  Brasileirão (`resolveLiveChunk`), sem duplicar nenhum motor.
  Checkpoint de desenho validado em 2 etapas antes/depois de codar
  (maior risco das demandas desta rodada). Formato legado (16 clubes/
  jogo único) preservado intacto pra saves sem sistema de divisões.
  Validado com 3 temporadas inteiras simuladas pela pipeline real
  (114 rodadas): chaveamento sempre fecha em 1 campeão, cabeças de
  chave nunca jogam a 1ª fase, motor ao vivo decide as pernas do
  técnico sem travar o fluxo da rodada. `test_cup.js` reescrito (a
  técnica antiga de saltar rodada direto via API não é compatível com
  o encadeamento ida/volta do formato novo).
- `d36d8e0` `S4-B4-001` (issue #31) — migra a tela Onboarding pro
  Design System novo, item 1/6 do Batch 4. 3 seletores CSS migrados
  (`--mt-ivory-50`/`--mt-ink-muted` → `--m3-on-surface`/
  `--m3-on-surface-variant`); tipografia `Bebas Neue` do título mantida
  como BRDATA Extension (mesmo critério de `S4-B2-003`/`004`). Nenhuma
  mudança de comportamento.
- `c8b1b28` `S4-B4-002` (issue #32) — migra a tela Meus esquemas pro
  Design System novo, item 2/6 do Batch 4. Achado que corrige
  `S4-B4-READINESS-001`: a tela não era "100% legada" — a casca de
  modal/sheet e as linhas da lista de esquemas (`.m3-scheme-*`) já
  estavam 100% `--m3-*` de demandas anteriores do Batch 3. Único token
  legado real: o campo de nome do sheet "Novo esquema"
  (`#newSchemeNameInput`, `.mt-friend-input` cru fora de
  `.mt-form-row`); migrado envolvendo-o em `.mt-form-row`,
  reaproveitando a regra que já existia pra "Editar perfil" — nenhum
  CSS novo, nenhuma mudança de comportamento.
- `a4cdb6d` `S4-B4-003` (issue #33) — migra a tela Marcação individual
  pro Design System novo, item 3/6 do Batch 4. Mesmo achado de
  `S4-B4-002`: a casca do modal já estava `--m3-*`. Tokens legados
  reais (`.mt-sel-row`/`.mt-sel-name`/`.mt-info-line b`) migrados via
  override CSS escopado a `#markingOverlay`, não a regra base
  (compartilhada com Comparar jogadores e o seletor de substituição ao
  vivo, ambos fora de escopo). Decisão registrada: NÃO reaproveitar
  `playerRow()`/PlayerCard — o componente não mostra posição/
  subposição, informação essencial numa lista não agrupada por
  posição. Guard `:not(.selected)` necessário pra não quebrar o estado
  selecionado pré-existente (achado e corrigido no próprio teste antes
  do merge). Nenhuma mudança de comportamento.
- `74465a1` `S4-B4-004` (issue #34) — migra a tela Comparar jogadores
  pro Design System novo, item 4/6 do Batch 4. Decisão registrada:
  reaproveitar `playerRow()`/PlayerCard na lista de escolha — SIM, ao
  contrário de `S4-B4-003` (lá a lista misturava posições e o chip por
  linha era essencial; aqui o pool já é sempre da mesma subposição e o
  subtítulo já anuncia qual, repetir seria redundante). Achado: 3
  tokens exclusivos do resultado que a auditoria tinha marcado como
  "novo" (`.m3-compare-player b`/`.m3-compare-row`/`.m3-compare-val`),
  migrados na regra base (classe exclusiva desta tela, sem risco de
  vazar). Nenhuma mudança de comportamento.
- `4f56673` `S4-B4-005` (issue #35) — migra a tela Notícias/Eventos pro
  Design System novo e formaliza `NewsCard`, item 5/6 do Batch 4 —
  único dos Product Patterns do CLAUDE.md §7 ainda sem contrato.
  Formalização PARCIALMENTE retroativa: `newsItemHTML()` já cobria o
  layout de linha do feed (mesmo caminho de PlayerCard); a manchete em
  destaque, que nunca foi função própria (HTML inline), virou a
  variação `featured` do MESMO componente (`newsCardHTML(n, opts)`).
  Classes `.mt-news-kicker/-headline/-brief/-sq` renomeadas
  `.m3-news-*` (convenção `.m3-mc-*`/`.m3-op-*`), tokens migrados
  (`--mt-gold-400/600` → `--m3-secondary`, mesmo token de
  `.mt-badge-gold`; demais → `--m3-on-surface(-variant)`/
  `--m3-outline-variant`). Cores categóricas por tipo de notícia e
  destaque "mine" preservados (categórico BRDATA, mesmo critério de
  `.m3-form-dot`). Nenhuma mudança de comportamento.
- `a4238b0` `S4-B4-006` (issue #36) — migra a tela Histórico/
  Estatísticas pro Design System novo, item 6/6 (último) do Batch 4 —
  **fecha o Batch 4 por completo**. Achado: `kpiHTML()` já tinha a
  variante `block:"m3"` (`.m3-stat-card`) em produção no card
  Financeiro — Estatísticas nunca adotou; migrar as 7 grades de KPI
  foi só passar `"m3"` como 4º argumento em cada chamada, zero CSS
  novo. `.mt-obj-tabs`/`.mt-obj-tab`/`.mt-mini-*` (compartilhados com
  Objetivos/Loja e o Histórico por temporada do Perfil do jogador)
  migrados via override escopado a `#panel-estatisticas`, mesmo
  padrão de `S4-B4-003`. MatchCard avaliado e não aplicável — nenhuma
  lista de "resultados recentes" nesta tela. Nenhuma mudança de
  comportamento.
- `422d523` `GE-BALANCE-003` (issue #30) — corrige a inversão de
  defesa no motor de partida: "melhor defesa" produzia numericamente
  MAIS gols sofridos, não menos. Checkpoint de desenho determinou a
  causa raiz com evidência — o operador da fórmula de gol estava
  errado (`atk/def` deveria ser `atk*def`); os ~180 valores de `def`
  em `data.js` já estavam curados certos (confirmado por
  `buildRealPlayer`/`buildGeneratedProPlayer`, que já invertem o
  mesmo valor via `(2-club.def)` em outro lugar). Isso revisou o
  diagnóstico original: `computeHumanStrength` já estava correto e
  NÃO foi alterado. 6 funções/11 divisões corrigidas
  (`simulateCupLeg`/`resolveOtherDivisionsRound`/`attributeChances`/
  `resolveCpuFixture`/`resolveLiveChunk`/`suggestTactics`), mais 2
  ajustes multiplicativos encontrados durante a implementação
  (penalidade de familiaridade tática e o mecanismo de "adversário
  motivado" de `GE-BALANCE-001`) que também dependiam do sentido
  antigo de `def`. Validado com simulação nova de campeonato completo
  (300 temporadas, 20 clubes reais — achado extra: o ranking de
  pontos era essencialmente achatado com o bug, favoritos e
  lanternas reais indistinguíveis; corrigido, o ranking passa a
  refletir a força real dos clubes) e reexecução de
  `sim_ge_balance_001.js`/`002.js` (mecanismo de motivação de
  `GE-BALANCE-001` continua funcionando mas proporcionalmente mais
  fraco contra a nova baseline, achado registrado pra possível
  demanda futura de recalibração; mecanismo de tradição de
  `GE-BALANCE-002` inalterado, 40,7% idêntico ao já medido).

### 2026-09-10 — v8.0.0  (10 commits de merge)

> **Bump MAJOR porque:** fecha o Batch 2 (Core) do redesign mobile S4
> por completo (8/8 telas) e o Batch 3 (Transactional) por completo
> (4/4 mescladas, exceto a migração de "Resumo da rodada" em si, sem
> demanda própria) — governança PM↔Claude (`docs/HANDOFF_CLAUDE.md`),
> issues #12, #13, #15, #16, #17, #18, #19, #21 aprovadas pelo Murilo
> no mesmo lote, `S4-B2-003` (#14) aprovada em seguida depois de
> resolvidas 2 divergências de design, e `S4-B3-004` (#20) — tela
> Contratos criada do zero por decisão do PM — aprovada por último.

- `e894c78` S4-B2-001 — Loading/Bootstrap migrada pro Design System `--m3-*`
- `1ea5bd1` S4-B2-002 — Login/Entrada: achado de inspeção (já estava
  migrada, mudança puramente documental)
- `83dc57e` S4-B2-003 — Tática/Formação migrada (parcial): 2 tokens de
  cor legados; 2 divergências de design decididas pelo PM
  (`.mt-bench-row` mantido como padrão próprio; tipografia `Rajdhani`
  classificada como BRDATA Extension)
- `fc84582` S4-B2-004 — Treino migrada pro Design System `--m3-*`
- `0002afc` S4-B2-005 — Perfil do jogador migrado pro Design System
  `--m3-*`
- `3aeb1e0` S4-B3-001 — Cria os componentes TransferCard e ContractCard
  (BRDATA Product Patterns novos)
- `26c6331` S4-B3-002 — Mercado migrado pro TransferCard/Design System
  novo
- `f956e43` S4-B3-003 — Negociação/Proposta migrada pro
  TransferCard+Dialog; **achado e corrigido bug crítico pré-existente**
  de CSS que deixava todo Dialog/Bottom Sheet sem `position:fixed`/
  `z-index` de verdade desde `S3-DS20-S4-PREP-001`
- `70ac576` S4-B3-005 — Cria MatchCard e formaliza FinancialSummary
  (retroativo, mesmo caminho de PlayerCard)
- `31917dc` S4-B3-004 — Cria a tela Contratos do zero (redefinida de
  "migrar", já que a tela não existia): visão consolidada do elenco
  usando ContractCard, ações "Renovar"/"Dispensar" 100% reaproveitadas
  dos fluxos já existentes do Perfil do jogador, nenhuma regra de
  contrato nova

### 2026-09-09 — v7.1.0  (4 commits catalogados + 2 adicionados depois, ver nota)

- `c11e61f` Adiciona CHANGELOG.md com histórico completo do projeto
- `de928ec` Reorganiza documentação em docs/ (project/reqs/library/ops)
- `472217a` Fase 1.5 — Transfer AI: Market Dynamics
- `19d0ce2` Transfer AI Fase 1.4 (Negotiation AI)
- `8dcff10` S3-DS20-S4-PREP-001 — Dialog/Bottom Sheet/Skeleton (`--m3-*`) +
  convergência de nomenclatura de tokens (governança PM↔Claude,
  `docs/HANDOFF_CLAUDE.md`): 3 componentes P0 novos, isolados dos
  sistemas legados (`.ct-modal-*`/`.mt-sheet-overlay` intocados),
  Dialog integrado em `openPlayerCard()`; 12/12 testes automatizados
  (`tests/e2e/test_m3_dialog_sheet_skeleton.js`)
- `95fc77e` S3-DS20-S4-PREP-002 — Formaliza `playerRow()` como o BRDATA
  Product Pattern PlayerCard (governança PM↔Claude,
  `docs/HANDOFF_CLAUDE.md`): comentário de contrato completo (10
  campos), zero mudança de comportamento; divergência encontrada e
  registrada entre a especificação original e os 3 pontos de uso reais
  (`Elenco`/`Treino`/`openClubRoster()` — não "ajuste de escalação"
  como a spec citava); verificado contra `test_treinos.js` (12/12) e
  `test_ux_nomes_clicaveis.js`

**Nota (adicionada depois, mesmo dia):** o resto do trabalho de
09/09/2026 além destes 6 commits — a governança PM↔Claude em si
(`docs/HANDOFF_CLAUDE.md`/`README_HANDOFF.md`), a S3.2.7 Readiness
Review, o checkpoint de conclusão da S8, e as demais reorganizações de
`docs/` — não está catalogado commit a commit nesta entrada ainda
(ficou registrado em `docs/HANDOFF_CLAUDE.md` e nos documentos de
`docs/project/`/`docs/requirements/`, não aqui). Adicionar só os
commits `8dcff10`/`95fc77e` (não uma re-tabulação completa do dia) foi
uma escolha deliberada: eram os itens que motivaram esta atualização
(conclusão formal de demandas aprovadas), catalogar o resto é um
trabalho à parte.

### 2026-09-08 — v7.0.0  (3 commits)

> **Bump MAJOR porque:** Assistente de início + documentação (CLAUDE.md/GDB/GDB Técnico/Game Engine Spec); Transfer AI (Fases 1.1, 1.2, 1.3)

- `202fc99` Transfer AI Fase 1.3.2 (Balanceamento estrutural)
- `5145b7d` Transfer AI (Fases 1.1, 1.2, 1.3)
- `9c83e4b` Assistente de início + documentação (CLAUDE.md/GDB/GDB Técnico/Game Engine Spec)

### 2026-09-07 — v6.3.0  (6 commits)

- `b163340` Histórico individual do jogador
- `2666a8a` Convite de amigo por link + bug fix de login
- `6110c93` Compartilhar resultado/título/conquista como imagem
- `5149db9` Efeitos sonoros leves (apito/gol/torcida)
- `3c69f52` Onboarding: tutorial de boas-vindas
- `2babe65` Notificações push (lembrete de streak)

### 2026-09-06 — v6.2.0  (4 commits)

- `cd8d401` Mensagens de rodapé no visual placar de LED
- `3a9e8a7` Filtros ampliados no Mercado
- `82260b5` Suíte de regressão E2E no repositório
- `22f9591` Transições suaves ao trocar de aba e abrir modal

### 2026-09-05 — v6.1.0  (9 commits)

- `f4e774b` Corrige respiro no topo das modais em tela cheia
- `76c8e4e` Corrige respiro no topo + Módulo de Estatísticas completo
- `da9650e` Checklist de UX: zoom, foco, nomes clicáveis, fechar+Início, M3 (Login/Loading/Treino)
- `fac8211` Histórico de Atualizações: registra v1.9 a v2.8
- `4f180a0` Bloco 7/8/9 pendentes: Editar perfil, Configurações, Central de notificações, Histórico de compras, Central de ajuda, Sistema
- `9356abe` Performance: escrita de save assíncrona e debounced
- `b9619b8` Bloco 5: Treino (foco Tático, duração, resumo/aviso de risco) + Histórico de fadiga
- `79701ae` Bloco 3 (4/4): Histórico de negociações, fecha o Bloco 3
- `00b6356` Bloco 3 (3/4): Colocar à venda + Indicações dos olheiros

### 2026-09-04 — v6.0.0  (18 commits)

> **Bump MAJOR porque:** Redesign M3: Blocos 1-9 completos

- `272dd31` Comissão Técnica: sugestão de Mercado abre proposta real
- `340541c` evolução de atributos mais realista, acesso/rebaixamento A/B/C + Série D, Comissão Técnica no lugar do elenco em destaque
- `748ad44` tela de loading, Menu em submenus, card da Comissão Técnica no Início e Bloco 3 (1/4 e 2/4) do Mercado
- `da028a1` Comissão Técnica
- `f6e1b38` Instruções por setor (fecha Bloco 2)
- `63be887` Marcação individual
- `033e725` Meus esquemas
- `f41bdc6` Bloco 2: eixos táticos + reskin
- `f53b63d` remove card + contraste acessível dos escudos
- `988cb83` Comparar jogadores lado a lado
- `5f91366` Resumo da rodada
- `87c64bc` Histórico de confrontos (H2H)
- `271f674` Bloco 1: reorganiza Onboarding/Elenco/Perfil + carrossel de destaque
- `c04135d` toast/snackbar 100% M3
- `94f2352` header sem quadrado atrás da logo
- `b21074f` escudo real sem fundo colorido
- `c8191c9` elimina o diamante atrás das logos dos clubes
- `62f8419` Redesign M3: Blocos 1-9 completos

### 2026-09-03 — v5.0.0  (8 commits)

> **Bump MAJOR porque:** login diário, objetivos, conquistas, ranking; Loja: catálogo (pacotes + boosts), sem pagamento real ainda; catálogo real congelado + fornecedor "frozen"

- `d96e740` catálogo real congelado + fornecedor "frozen"
- `6810677` Loja: catálogo (pacotes + boosts), sem pagamento real ainda
- `a8ddb32` registra v1.7 no Histórico
- `83a50cf` login diário, objetivos, conquistas, ranking
- `b6a11c1` captura por divisão
- `39e0b79` captura via GET (navegador)
- `1521ce3` captura de elenco real via HTTP
- `2bb5dcc` Módulo de Treinos + nav de 6 itens

### 2026-09-02 — v4.0.0  (14 commits)

> **Bump MAJOR porque:** Série B/C no Modo Técnico

- `2c32fbd` script de captura de elenco real
- `7665cfe` registra Mercado com as 3 divisões
- `f095066` mercado de 60 times
- `8a83ea5` filtra times placeholder da Sportmonks
- `fe2bf17` corrige "Time #xxx" ao ligar dado real
- `dcc57b5` escudos reais na Série B
- `e7aff3f` Série B/C no Modo Técnico
- `a32a900` Nova página pública: Histórico de Atualizações (versionamento do produto, clicável por versão)
- `66a898a` Logo do header sem moldura de fundo (ícone isolado no lugar do hexágono navy+dourado)
- `32e9e0b` Play-by-Play v2: lesão narrada, pênalti (marcado/perdido), VAR check, barra de posse de bola ao vivo
- `399e93d` Play-by-Play v1: banco de comentários por tipo de evento, estatísticas agregadas (posse/finalizações), controles de velocidade, destaque de gol em tela cheia, "Rever lances"
- `ffde664` Label do botão de avançar temporada simplificado para "Próxima Temporada"
- `a7c01b0` Botões "Avançar temporada" e "Salvar escalação e táticas" no padrão dourado dos demais botões primários
- `d93a86f` Escudo dos clubes: monograma como fallback (sigla no hexágono) + Opção B no card "Próximo jogo" (escudo ampliado com halo de cor)

### 2026-09-01 — v3.2.0  (14 commits)

- `89bc0d7` Toast de rodapé: fundo cor gelo (marfim) em vez de navy escuro, pra se destacar do resto da tela
- `42fbf40` Toast de rodapé: largura fixa igual ao botão "Ir para o jogo" (Opção B) + revisão de todos os ~48 textos do app
- `4f220d3` Merge: toast se reposiciona sozinho durante transições de tela
- `1f38750` Merge: "BR Treinador" no Adicionar à tela de início do Modo Técnico
- `4972aa5` Merge: toast flutua acima do rodapé fixo em qualquer situação
- `82f3ccd` Merge: pequena margem entre o botão da barra de ação e a nav
- `48b3044` Merge: botão da barra de ação cola na nav fixa
- `8198359` Merge: remove texto de disclaimer da modal de Tabela
- `ff755ab` Merge: cabeçalho da modal de Tabela alinhado ao novo layout
- `9bde4a4` Merge: "Ir para o jogo" na Central + resumo financeiro nas Notícias
- `76a9b62` Merge: modal de Tabela alinhada ao novo layout
- `3266bd8` Merge: modal de "Ajustar escalação" no pré-jogo
- `0c1025c` Merge: revisão das modais de pós-jogo
- `a960dc4` Merge: botões de ação principal travados no rodapé

### 2026-08-31 — v3.1.0  (32 commits)

- `2b2ae19` Merge: Notícias redesenhada pra "capa de jornal" (Opção B)
- `ae36ea6` Merge: Banco de reservas da escalação automática sempre em 1-4-3-3
- `dc2deb5` Merge: Corrige placar quebrando em 2 linhas (Tela 14/Ao Vivo)
- `fd5d206` Merge: Botões do Mercado no canto, discretos (feedback do usuário)
- `82ee5d0` Merge: Ajustes de modais no rodapé, botões discretos e ícones no Mercado
- `21dd157` Merge: Refatoração completa de Premiações (Tela 11c)
- `7ea512b` Merge: Refatoração completa de Perfil do Técnico (Tela 11b)
- `e2cc2f1` Merge: Refatoração completa de Coletiva de imprensa (Tela 14b)
- `6b4b4b2` Merge: Refatoração completa de Notícias (Telas 11d/15)
- `f0ab2e8` Merge: Refatoração completa de Resultados da rodada (Tela 16)
- `f071b95` Merge: Refatoração completa de Resultado do jogo (Tela 14)
- `ed20073` Merge: Refatoração completa de Confirmar escalação (Tela 12f)
- `c29a74e` Merge: Refatoração completa de Propostas de patrocínio (Tela 12b)
- `b475c7b` Merge: Refatoração completa de Detalhe da proposta (Tela 12d)
- `58d757b` Merge: Refatoração completa de Proposta em destaque, Nova temporada e Demissão (Telas 16b, 18, 19)
- `023ab48` Merge: Refatoração completa da tela Ao Vivo (Tela 13b)
- `ba1c38c` Merge: Refatoração completa do modal de confirmação genérico (Tela 10b)
- `940f6d7` Merge: Refatoração completa das Telas 8, 9 e 10 (Tabela, Estatísticas, Mercado)
- `c4e487f` Merge: refatoração completa das Telas 5, 6 e 7
- `7bbf3b6` Merge: refatoração completa da Tela 4 (Elenco) — idêntica ao mockup
- `a6d7a5d` Merge: corrige cor de fundo do Atlético-MG e do Coritiba
- `658948e` Merge: cabeçalho maior, cores de clube mais robustas, meta na Elenco
- `d857406` Merge: refatoração completa da Tela 3 (Central) + navegação global
- `3c031d9` Merge: clubes em ordem alfabética + remove texto decorativo das telas 1 e 2
- `66f631e` Merge: refatoração completa da tela 2 (Escolha do Clube) — idêntica ao material do designer
- `9132ca5` Merge: aumenta o logo dentro do badge da tela de Login
- `87466b4` Merge: ajusta espaçamento da tela de Login pra caber na primeira dobra
- `1090d64` Merge: refatoração completa da tela 1 (Login) — idêntica ao material do designer
- `a9b28b3` Merge: reverte redesign visual do Modo Técnico (fase 1)
- `1a8909d` Merge: redesign visual do Modo Técnico — fase 1 (fundação + Login/Central/navegação)
- `acf3837` Merge: corrige link de cadastro do Modo Técnico que mandava pra home
- `ae948b6` Merge: intervalo pausável, notícias por rodada, destaque a propostas e clube destino

### 2026-08-30 — v3.0.0  (33 commits)

> **Bump MAJOR porque:** Fase 1 item 4 (lesões reais) — fecha a Fase 1; Fase 2 item (olheiro/potencial na base) — fecha a Fase 2; Merge feature/fase4-coletiva-imprensa: coletiva de imprensa pós-jogo (Fase 4 item 2 — fecha a Fase 4 inteira)

- `974d177` Merge feature/emprestimos-idade-confirmar-escalacao: empréstimos realistas, idade real da API, confirmação de escalação
- `5476f9b` Merge feature/noticias-fullscreen-pre-resultados: notícias em tela cheia antes dos resultados
- `057a109` Merge feature/fase4-coletiva-imprensa: coletiva de imprensa pós-jogo (Fase 4 item 2 — fecha a Fase 4 inteira)
- `d9bba4f` Merge feature/portal-noticias-premiacoes-design: tela de notícias estilo portal + redesign das premiações
- `3ac78c6` Merge feature/fase4-reputacao-propostas: reputação do técnico → propostas de outros clubes (Fase 4 item 4)
- `871d346` Merge feature/fase4-moral-relacionamento: moral/relacionamento jogador-técnico (Fase 4 item 1)
- `2590b67` Merge feature/fase4-premiacoes: premiações de final de temporada (Fase 4 item 6)
- `3882429` Merge feature/fase4-noticias-rodada: notícias da rodada (Fase 4 item 3)
- `d944a8a` Merge feature/fase4-patrocinio: patrocínio e material esportivo (Fase 4 item 5)
- `efc43b7` Merge feature/condicao-nota-e-ajuda: condição em nota 1-5 e textos explicativos em '?'
- `ebade8c` Merge feature/elenco-status-icones: status do jogador em ícone + semáforo
- `d729f9c` Merge feature/tabela-modal: tabela atualizada abre em modal tela cheia
- `a194ee5` Merge feature/ui-fullscreen-modais: botão auto-escalar como ícone, toggle de base e modais em tela cheia
- `a005a75` Merge feature/escalacao-avancada: escalação automática, mais formações e troca simples
- `99faf0d` Merge feature/ao-vivo-substituicao-tatica: tela Ao Vivo com substituição e tática (Fase 3 itens 1 e 2)
- `15b2499` Merge feature/evolucao-atributos-treino: evolução de atributos por treino (Fase 3 item 4)
- `fe9a975` Merge feature/emprestimo-avancado: evolução do empréstimo (Fase 3 item 3)
- `fb1d884` Fase 2 item (olheiro/potencial na base) — fecha a Fase 2
- `beb79bb` Fase 2 item (empréstimo de jogadores)
- `28e9164` Fase 2 item (moral do elenco)
- `d5146d0` Fase 2 item (Copa do Brasil)
- `e99ded1` Fase 1 item 4 (lesões reais) — fecha a Fase 1
- `b977515` Fase 1 item 3 (metas da diretoria)
- `10edca2` Fase 1 item 1 (renovação de contrato)
- `ad915be` toast contido na tela
- `4a7f051` venda exige comprador interessado
- `09ed38b` texto do aviso de janela encerrada
- `f473701` layout do aviso de janela fechada
- `6e7d811` Fase 1 item 2 (janela de transferências)
- `e54b163` botão Simular rodada maior
- `ddceb77` botões do detalhe do jogador em coluna cheia
- `ed7bf7f` componentes seguindo o design system
- `42c929a` refatoração visual do Modo Carreira

### 2026-08-29 — v2.0.0  (32 commits)

> **Bump MAJOR porque:** NOVA FEATURE: Modo Técnico — carreira estilo Elifoot no Brasileirão

- `0ca3c23` AJUSTE: confirm() nativo virou modal + botão da diretoria centralizado
- `9d6c9bb` AJUSTE: renderização isolada por aba + erro visível (relato: Elenco em branco)
- `806da08` BUG CORRIGIDO: 'não deu pra carregar o Modo Técnico' em carreira antiga
- `0ad66fd` FASE 3 (c): multitemporadas — envelhecimento, contrato vencendo, renovação da liga inteira
- `1a74030` FASE 3 (b): renda de ingressos, público reflete a fase recente
- `aae9c4f` FASE 3 (a): diretoria — pedir mais orçamento avaliando risco/disputa de título
- `31816b0` AJUSTE: tira a tag 'gerado' dos jogadores da base
- `739a6fb` AJUSTE: Mercado em cards de 2 linhas + salário/valor em linhas separadas
- `ee7afbf` FASE 2 (c): mercado de transferências com os 19 times negociando entre si
- `42e4f1d` FASE 2 (b): contrato, salário, valor de mercado e orçamento real
- `c9e7f6a` FASE 2 (a): elenco individual pra todos os 20 times + estatísticas reais da liga
- `83292bd` AJUSTE: header minimalista (logo + Modo Carreira + menu hambúrguer)
- `235785f` AJUSTE: X pra fechar em todas as modais, header com escudo do clube, rodada ao lado de Próximo jogo
- `9c3ff23` AJUSTE: cabeçalho do Modo Técnico redesenhado
- `13e4527` BUG CORRIGIDO: gols do adversário sumiam do detalhe do jogo (placar não batia)
- `f913013` BUG CORRIGIDO: erro 400 'Formato de save inválido' ao salvar (dados reais)
- `fa62522` BUG CORRIGIDO: header/JS/CSS do Modo Técnico não atualizava a cada deploy
- `8f622fa` AJUSTE: mensagem de erro ao salvar mostra o código/motivo real
- `0eb4589` BUG CORRIGIDO: não dava pra salvar o progresso ao simular rodada
- `7c13c1a` AJUSTE: layout e header novos pras modais do Modo Técnico
- `fba561b` NOVA FEATURE: nomes abreviados, detalhe de jogo, aba Estatísticas e modais de rodada
- `0d694e4` BUG CORRIGIDO: linha de 5 no campinho quebrava em 2 (3-5-2, 4-2-3-1, 4-5-1, 5-3-2)
- `fce5abd` AJUSTE: README-DEPLOY-RAILWAY.md atualizado pra branch main
- `b55b620` AJUSTE: banco de reservas em tabela (Nome/Posição/Overall) e até 11 reservas
- `fb1e853` BUG CORRIGIDO: elenco do Sportmonks sem posição real (goleiro sumindo/posição errada)
- `777f7ef` BUG CORRIGIDO: goleiro reserva sem estatística sumia do elenco (API-Sports)
- `a2cb5d4` BUG CORRIGIDO: elenco gerando jogador de mentira mesmo com real completo, e posição fabricada
- `9f0d0ed` BUG CORRIGIDO: cache do navegador travando em versão antiga a cada deploy
- `2fbc7b7` AJUSTE: tela de "login necessário" do Modo Técnico agora é a de login de verdade
- `cdfc82a` AJUSTE: banco de reservas ordenado por posição (pedido do usuário)
- `e45cda0` AJUSTE: 4 melhorias no Modo Técnico (pedido do usuário)
- `adb2225` NOVA FEATURE: Modo Técnico — carreira estilo Elifoot no Brasileirão

### 2026-08-26 — v1.1.2  (1 commit)

- `cb96062` Placar ao vivo na aba Jogos (Sportmonks livescores/inplay)

### 2026-08-16 — v1.1.1  (1 commit)

- `f984b0a` AJUSTE: bump do cache do Service Worker — gatilho do 1º deploy automático em produção

### 2026-08-15 — v1.1.0  (36 commits)

- `8aed45d` AJUSTE: /apoie renomeada pra /seja-premium
- `a865243` NOVA FEATURE: conclui o plano de SEO — /estatisticas, /noticias e /apoie indexáveis
- `9bcddec` NOVA FEATURE: página própria da Tabela — "tabela do brasileirão" indexável
- `500ed8e` AJUSTE: revisão do funil de páginas — 3 páginas sem link interno de volta
- `39874d0` BUG CORRIGIDO: página de Jogador (e outras) quebrando por cache do Service Worker desatualizado
- `041fb37` NOVA FEATURE: página própria da Partida com hero nas cores dos 2 times
- `a821048` NOVA FEATURE: página própria por partida — "onde assistir" e horário indexáveis no Google
- `1f9d291` AJUSTE: página de Jogos abria numa rodada já passada por padrão
- `4600806` BUG CORRIGIDO: card do Athletico aparecia VERDE em modo ao vivo
- `440d4aa` AJUSTE: vermelho do Athletico/Flamengo ficava escurecido demais no hero
- `035eb51` BUG CORRIGIDO: Posse média em branco na página inicial (Dashboard)
- `41ecd43` AJUSTE: Athletico Paranaense com as mesmas cores do Flamengo
- `8f9a7f4` NOVA FEATURE: degradê de 3 cores pros 5 times tricolores
- `aa96a2c` BUG CORRIGIDO: cor do Cuiabá estava errada (azul em vez de verde/dourado)
- `190e3c8` BUG CORRIGIDO: heros não usavam a cor real do clube em modo ao vivo
- `14268a1` AJUSTE: mais espaçamento no botão Voltar (header e hero)
- `cc19c40` AJUSTE: heros do Time e do Jogador mais compactos (foto/escudo lado a lado com o conteúdo)
- `8d67871` AJUSTE: botão 'Voltar' mais bonito + logo sem desalinhamento
- `5780d50` NOVA FEATURE: religa link de jogador + refatora página do Time (hero + remove aviso de 'sem jogos decididos')
- `0683e51` AJUSTE: nota do jogador não aparece mais duplicada
- `8f8b0bb` NOVA FEATURE: página de jogador reconstruída (hero + estatísticas em destaque)
- `c108776` AJUSTE: URL de jogador aninhada em time (/times/:slug/jogadores/:id)
- `c4bf516` AJUSTE: melhorias no tagueamento de SEO (og:image por entidade, imagem 1200x630, sitemap com jogadores)
- `9f5c43e` AJUSTE: logo horizontal com a imagem final do usuário + fundo transparente
- `6498660` AJUSTE: logo horizontalizada no cabeçalho (ícone + "BR DATA" lado a lado)
- `6115b86` AJUSTE: logo com mais destaque no cabeçalho (sidebar desktop + topbar mobile)
- `f0bbfe2` BUG CORRIGIDO: raiz do site sem conteúdo pré-renderizado (achado numa simulação de crawl do Googlebot)
- `d804e54` NOVA FEATURE: domínio de produção definitivo (brdata.online) + homologação bloqueada pra robô
- `57766ae` NOVA FEATURE: Fase B continuação — página do Jogador (/jogadores/:id[-slug]) também ganha URL própria
- `7c27bda` NOVA FEATURE: Fase B + C do "Plano de Indexação" — cada time do Brasileirão ganha URL própria e indexável
- `bfcba60` NOVA FEATURE: Fase A do "Plano de Indexação" (SEO) — robots.txt, sitemap.xml, meta tags e dados estruturados
- `632be60` NOVA FEATURE: Fase 5 do plano "Freemium sem login" — funil do admin agora mede "visitante → cadastrou"
- `3fd52e0` NOVA FEATURE: Fase 3 do plano "Freemium sem login" — anúncio roda igual pra visitante
- `87a49ea` BUG CORRIGIDO: elenco (e outros dados) sumindo sem motivo + cache do PWA menos "desgastante" pra atualizar
- `bd5cfd7` BUG CORRIGIDO: tela em branco pós-deploy — cache do Service Worker desatualizado
- `360ec60` BUG CORRIGIDO: visitante via dado de EXEMPLO em vez de AO VIVO + flash da tela de login no boot

### 2026-08-14 — v1.0.0  (12 commits)

- `0756fd0` NOVA FEATURE: Fase 4 do plano "Freemium sem login" — clube favorito por navegador pra visitante
- `11cf76c` AJUSTE: renomeia "Apoie o BR Data" pra "Assine o BR Data"
- `9ce22e0` NOVA FEATURE: Fase 2 do "Freemium sem login" — app funciona pra visitante
- `c225d46` NOVA FEATURE: Fase 1 do "Freemium sem login" — rotas públicas com rate-limit
- `ebbdc42` NOVA FEATURE: remove o bloqueio de desktop, vira faixa dispensável
- `5d70109` AJUSTE: Elenco ordenado por gols, busca por nome, card reposicionado
- `5ac08f2` BUG CORRIGIDO: número de cartão por time ficava ERRADO em Estatísticas
- `03d6eb0` BUG CORRIGIDO: cartões zerados e "Desempenho ofensivo" quebrado em Estatísticas
- `d298072` AJUSTE: tira Superbet por enquanto, centraliza os 3 restantes
- `ea0fa09` AJUSTE: chip de parceiro com tamanho padronizado + borda em relevo
- `20c5544` AJUSTE: logos reais dos 4 parceiros (bet365, Betano, KTO, Superbet)
- `355fbf9` AJUSTE: link direto pras casas de apostas + logo no lugar do nome
---

## Notas de governança

- Este arquivo cobre até o commit `c11e61f` (09/09/2026, este próprio
  arquivo) — o mais recente na branch `claude/elifoot-brasileirao-game-epw0sz`
  no momento em que este changelog foi gerado.
- Segundo a regra fixada em `docs/README.md`, mudanças relevantes de
  produto/arquitetura daqui pra frente devem ser adicionadas no topo deste
  arquivo (mais recente primeiro), com a versão do dia calculada pela
  tabela de bump acima — não é regerado automaticamente do zero a cada
  vez, para não perder as anotações manuais das entradas antigas (como as
  expansões de `[feature/...]` e as justificativas de bump MAJOR feitas
  nesta primeira versão).
- Para o status/sequência de Sprints (diferente de "o que já foi feito"),
  a fonte de verdade é `docs/project/ROADMAP.md` (pendente).
