# TL Manager · Notícias como Início e avanço persistente

Revisão 2 · 17/12/2026 · Prioridade P0. Resumo fiel do pedido do Murilo
(texto colado na conversa). Substitui os comportamentos das telas 01–04 e o
atalho Início da tela 24. Vale para a carreira oficial, inclusive saves
antigos. Preservar identidade visual, as quatro abas, o cabeçalho e as
funções existentes. Onde houver conflito com material anterior, vale esta
revisão.

## Requisito 1 — Escolher uma vez

- Na primeira tentativa de avançar sem preferência salva, mostrar as opções
  da tela 02 ("Avançar até…").
- Escolher uma opção salva o modo **e** executa o avanço no mesmo gesto.
- Fechar sem escolher mantém o dia atual.
- Com preferência válida, reutilizá-la imediatamente.
- Modos:
  - **Um dia:** vai ao próximo dia de simulação e abre as notícias dele.
  - **Próxima decisão:** para na primeira decisão que pede participação,
    mesmo no mesmo dia.
  - **Próxima partida:** busca o próximo pré-jogo, respeitando as paradas
    obrigatórias.
  - **Até uma data:** segue até o destino salvo mesmo depois de pausas. Na
    chegada, o calendário só aparece ao tocar em "Definir nova data". O modo
    escolhido continua.
- Guardar a preferência no perfil do treinador (conta), sincronizada entre
  aparelhos. O destino específico fica no save da carreira.
- A preferência sobrevive a recarregar, fechar o PWA, novo login e troca de
  temporada. Armazenamento local como cópia offline. Se a sincronização
  falhar, manter a escolha e tentar de novo sem perguntar.
- Nunca reabrir a escolha sozinho depois de salva. Troca voluntária em
  Mais → Preferências → Forma de avançar.
- Mostrar o modo ativo de forma discreta ao lado do botão.
- Prazo, decisão ou partida interrompem o tempo sem apagar a escolha.
  Retomar com um toque, sem perguntar de novo.

## Requisito 2 — Notícias é a primeira tela

- Iniciar ou retomar a carreira, tocar em Início ou terminar um avanço
  normal abre direto as Notícias do clube.
- Manter a partida em andamento e as rotas explícitas de retomada. Sem aba
  nova, sem precisar tocar no sino. O sino aponta para as pendências do
  mesmo histórico.
- Ordem da tela:
  1. Cabeçalho atual, título "Notícias", data, período e faixa compacta da
     semana.
  2. Manchete do clube + decisão prioritária, com ação visível acima da
     dobra. Quando notícia e pergunta forem do mesmo fato, um destaque só.
  3. Demais pendências, próximo jogo compacto e manchetes recentes. No dia
     de jogo, o jogo é a notícia principal, com acesso à escalação.
  4. Botão contextual fixo e o menu original. Depois de decidir, mostrar o
     efeito no próprio item e liberar o avanço se nada bloquear.
- O histórico mantém filtros, lidas e ações concluídas. Voltar de uma
  negociação restaura o assunto.
- Remover a Home intermediária. Atalhos antigos levam à mesma fonte.

## Requisito 3 — Uma notícia do clube e uma decisão por dia

- Para cada data simulada com clube sob comando, desde o primeiro dia:
  ao menos uma notícia específica do clube e uma decisão válida para o
  técnico. Inclui folga, dia de jogo, pré-temporada, pausas e dias
  passados no avanço rápido. Conta por data da carreira, uma vez por dia,
  independentemente dos 3 períodos ou da data real.
- Reaproveitar primeiro os eventos reais do dia. Notícia de rival, pendência
  antiga repetida, botão de "lido" ou o simples ato de avançar **não**
  contam. Um item pode valer pelos dois se trouxer fato e escolha com
  efeito real.

| Situação | Manchete | Decisão | Efeito |
|---|---|---|---|
| carga alta pós-jogo | Dois titulares terminaram o clássico desgastados | Poupar os dois / ajustar individualmente | plano de recuperação |
| proposta recebida | (clube) quer (atleta) | negociar / recusar / aceitar | estado da proposta |
| véspera de jogo | Comissão conclui análise do rival | aplicar sugestão / manter plano | tática |
| folga sem nada externo | Comissão revisa a próxima semana | recuperação / organização tática | foco da próxima sessão |
| pausa sem treino | Comissão apresenta a composição do elenco | observar uma posição / revisar contratos | próxima tarefa da comissão |

- Sem evento espontâneo, gerar boletim com dados atuais e abrir uma decisão
  de planejamento viável. Escolher temas pelo contexto e pelo último uso,
  alternando.
- Nunca inventar lesão, crise ou proposta. Respeitar a folga. Preservar
  ajustes manuais. Mostrar só opções executáveis e explicar o efeito antes
  de confirmar.
- Regra padrão: antes de encerrar o dia, exigir resposta a ao menos uma
  decisão do dia. Escolhas diretas na própria notícia. Decisão real já
  tomada em outro módulo conta.
- O técnico pode ligar explicitamente "delegação de rotinas" em
  Preferências: registrar qual decisão a comissão tomou a cada dia e a
  consequência. Avanço rápido sozinho não autoriza delegação.
- Negociações vinculantes, compromissos pessoais, bloqueios e partidas
  continuam exigindo intervenção. Sem delegação, avançar até a partida pode
  parar todo dia, mantendo o destino.

## Implementação e aceite

- Usar o motor existente. Processar cada dia em ordem e validar a
  cobertura diária antes de virar a data.
- Registrar por carreira, clube, data e evento: origem, opções,
  responsável, prazo, resposta e efeito.
- Gerar uma vez por evento; aplicar cada resposta exatamente uma vez.
- A migração começa na data atual, sem inventar história retroativa.
- Checklist:
  - Escolher cada modo, repetir 10 avanços, fechar, reabrir e trocar de
    temporada: sem nova pergunta de modo. Trocar manualmente e confirmar
    que persiste.
  - Data-alvo com 2 pausas intermediárias mantém o destino; a escolha da
    data é distinta da escolha do modo.
  - Carreira nova e antiga, tocar em Início de outras abas: Notícias
    aparece direto.
  - Simular 30 dias com folga e partida: toda data tem notícia própria e
    decisão válida, sem lacunas. Sem delegação, nenhuma data fecha sem
    resposta humana.
  - Ligar a delegação: o histórico diário identifica as decisões da
    comissão; atos não delegáveis continuam parando.
  - Reabrir o mesmo dia, trocar de período, toque duplo, recuperar a
    conexão: sem notícia duplicada, preferência perdida ou efeito repetido.
  - Entregar capturas atualizadas das telas 01–04 e da preferência em Mais,
    comparação mobile com o padrão atual e evidência dos testes do motor.
