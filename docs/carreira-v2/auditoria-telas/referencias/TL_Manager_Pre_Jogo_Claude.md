# Touchline — TL Manager | Redesign do Pré-jogo e resolução da escalação
**Handoff de PM/UX para Claude · 19/12/2026**  
**Prioridade: alta | Escopo: tela de preparação para partida e fluxos de correção da escalação**

## 1. Objetivo e orientação obrigatória

Implementar a proposta visual aprovada pelo responsável de Produto para a tela de pré-jogo do TL Manager (projeto BRDATA), mantendo a identidade Touchline e as funcionalidades existentes.

A tela atual apresenta uma mensagem extensa quando a escalação é insuficiente, campo com elementos sobrepostos e uma única ação genérica de escalação automática. O treinador não consegue identificar e corrigir facilmente a falta de reservas sem o risco de perder a escalação titular que já definiu.

A nova experiência deve orientar o treinador a **resolver apenas o problema existente e iniciar a partida com o mínimo de interações**.

- Manter header, marca, cores, tema escuro, fontes e componentes padrão definidos no redesign da Home.
- Usar assets reais do clube, uniforme, escudos e ícones já existentes. Não substituir por imagens genéricas.
- Utilizar toda a área útil do mobile, sem margens desnecessárias, títulos enormes, textos redundantes e sobreposições.
- Não substituir o motor de escalação, de calendário ou de partidas.
- Não alterar a regra de 11 titulares e 11 reservas, com um goleiro em cada grupo.
- Não modificar outras telas, regras de competição e funcionalidades não relacionadas ao escopo sem justificação e aprovação.

**Importante:** este documento foi elaborado a partir do print da tela e da proposta visual validada, sem inspeção do repositório ou da implementação. Antes de desenvolver, Claude deve localizar os componentes, serviços, rotas, modelos, estados e regras reais do projeto. Não presumir nomes de arquivos ou APIs.

## 2. Proposta visual aprovada

### 2.1 Wireframe — situação de banco incompleto

A referência usa os dados do print apresentado. Os nomes dos três atacantes estavam encobertos; as posições representadas na primeira linha do campo são ilustrativas. Na implementação, todos os nomes, números, posições, formações, status e informações devem vir do save.

```text
┌──────────────────────────────────────┐
│ TL                            🔔 MFC │
├──────────────────────────────────────┤
│ Pré-jogo                     ‹ Voltar│
│ Maranhão × Maringá                   │
│ ┌──────────────────────────────────┐ │
│ │ ⚠ Escalação incompleta           │ │
│ │ Faltam 2 reservas, sendo 1 goleiro│ │
│ └──────────────────────────────────┘ │
│ ┌────────────────┐ ┌───────────────┐│
│ │ Titulares      │ │ Reservas       ││
│ │ 11/11       ✓  │ │ 9/11         ! ││
│ └────────────────┘ └───────────────┘│
│ Escalação titular   Editar escalação ›│
│ ┌──────────────────────────────────┐ │
│ │   [—]        [—]        [—]      │ │
│ │ Atacante   Atacante   Atacante   │ │
│ │                                  │ │
│ │  [31]        [26]       [35]     │ │
│ │ Paulinho     Kelvi   Danielzinho │ │
│ │                                  │ │
│ │ [32]     [28]      [20]     [25] │ │
│ │ T. Rosa Jonathan  Jesiel   Rhuan │ │
│ │                                  │ │
│ │               [19]               │ │
│ │             T. Batista           │ │
│ └──────────────────────────────────┘ │
│ ♙ Banco de reservas                › │
│   9 atletas · sem goleiro reserva    │
├──────────────────────────────────────┤
│ ▦ Semana de 2 jogos                ⌄ │
│   Copa do Brasil na quarta           │
├──────────────────────────────────────┤
│ ▤ Preparação                       ⌄ │
│   Adversário, regras e comissão      │
├──────────────────────────────────────┤
│ ◷ Histórico do duelo               ⌄ │
│   Jogos contra o Maranhão            │
├──────────────────────────────────────┤
│ [           Completar banco       →] │
│ [        Escalar automaticamente   ] │
│       🔒 Início da partida bloqueado │
└──────────────────────────────────────┘
```

A iconografia é esquemática. Usar a biblioteca de ícones do projeto e escudos/uniformes reais. Não renderizar emojis como ícones de interface.

### 2.2 Ordem obrigatória dos componentes

1. Header padrão Touchline (marca, sino e escudo, respeitando componentes existentes).
2. Título Pré-jogo, ação Voltar e confronto.
3. Mensagem compacta com as pendências reais, somente quando houver bloqueio.
4. Contadores de titulares e reservas.
5. Escalação titular em campo com acesso à edição.
6. Acesso ao banco de reservas.
7. Semana de jogos, preparação e histórico do duelo em linhas compactas.
8. Área inferior com ação contextual e ação secundária de escalação automática.

Não duplicar o botão Voltar na parte inferior. Não inventar um menu de navegação novo para essa tela; respeitar a arquitetura de navegação existente.

## 3. Design system e especificação visual

Seguir o mesmo padrão da Home validada no arquivo TL_Manager_Home_Redesign_Claude.md, reutilizando os tokens e componentes do projeto. Não criar um segundo design system.

| Elemento | Referência |
|---|---|
| Fundo principal | #0B111B |
| Superfície escura / cards | #121D2B |
| Fundo de aviso | #201E17 |
| Contorno discreto de aviso | #54482B |
| Dourado de pendência | #F0C66A |
| Verde-lima Touchline | #B4E64B |
| Texto principal | #F4F6FA |
| Texto secundário | #98A6B7 |
| Divisores e bordas | #263445 |
| Campo (referência de fundo) | #102332 |
| Linhas do campo (referência) | #527084, com opacidade discreta |

- Fonte sem serifa conforme padrão aprovado da Home (Inter/sem serifa do design system).
- Título da tela: 21 px / peso 700.
- Título de seção: 15 px / peso 600–650.
- Texto principal do alerta: 13–14 px / peso 600–700.
- Subtítulos e informações auxiliares: 11–12 px.
- Nomes dos atletas no campo: 11–12 px, peso 600; número da camisa: 13–14 px, peso 700.
- CTA: 14 px, peso 700–750, altura mínima 44 px, raio 9 px.
- Espaçamento lateral: 16 px; 12 px em telas estreitas.
- Espaço entre grupos: 12–14 px; título/conteúdo: 8 px.
- Espaço entre CTA principal e secundário: 8 px.
- Cards compactos de contagem/alerta: raio 8–9 px e padding de 9–11 px.
- Campos e textos não podem sofrer clipping. Alturas devem se adaptar aos dados.
- Ações interativas: área mínima de toque de 44 × 44 px.
- Aplicar safe area nativa do iOS, Android e PWA sem duplicá-la.
- Manter o rodapé acessível/persistente segundo padrão do app, reservando espaço para não encobrir nenhum conteúdo.
- Não adicionar fundo decorativo, grandes boxes, fontes condensadas, texto explicativo longo ou áreas centrais vazias.
- Aproveitar toda a largura útil, com reflow para nomes de clubes e atletas maiores.

## 4. Requisitos funcionais e comportamentais

### PRE-01 — Identificação da partida e navegação

- Exibir o confronto real, com mando correto e clubes atuais.
- Exibir competição, rodada e data caso façam parte do header/dados já disponíveis, sem poluir a tela.
- Header padrão, logo e escudo reais. Ação Voltar no topo retorna ao fluxo anterior e preserva alterações de escalação já gravadas.
- Não replicar a barra do sistema (hora, bateria, ícones) no frontend.

### PRE-02 — Validação e alertas compactos

- Substituir o bloco longo de instruções por uma mensagem curta, dinâmica e específica.
- Exemplo: 11 titulares válidos e 9 reservas disponíveis sem goleiro reserva:
  - Título: **Escalação incompleta**.
  - Texto: **Faltam 2 reservas, sendo 1 goleiro.**
  - A contagem 9/11 refere-se a jogadores realmente elegíveis/selecionados.
- Se existem 11 reservas, mas nenhum goleiro elegível, não dizer que falta uma vaga: informar **Substitua 1 reserva por um goleiro disponível**.
- Se faltam titulares ou goleiro titular, explicar o problema exato e distinguir titularidade de banco.
- Se houver atletas indisponíveis por lesão, suspensão, inscrição ou outra regra existente, exibir a pendência com motivo específico.
- Quando houver problemas simultâneos, mostrar uma lista curta sem mensagens contraditórias nem duplicadas.
- Quando tudo estiver válido, remover o alerta e liberar o início da partida.
- Texto sobre regra geral (11 + 11 incluindo goleiros) fica em Preparação/Regras, não repetido diariamente em um bloco dominante.
- O estado de bloqueio deve corresponder à validação real do engine/backend, não a um cálculo apenas cosmético.

### PRE-03 — Contadores de titulares e reservas

- Exibir dois contadores compactos lado a lado: Titulares X/11; Reservas Y/11.
- Verde + check para grupo completo e válido; dourado + ícone/texto para grupo incompleto ou inválido.
- Mesmo com 11/11, se faltar um goleiro ou existir um jogador inelegível, o grupo não está válido. Explicar o motivo.
- Contadores devem acompanhar qualquer alteração manual ou automática, troca de atleta e atualização de disponibilidade.
- Se possível, tocar nos contadores abre o respectivo grupo de escalação já existente.
- Não confundir total de jogadores do clube com quantidade inscrita/disponível para aquele jogo.

### PRE-04 — Campo e edição do titular

- Preservar o campinho como principal representação visual da equipe.
- Renderizar os 11 atletas conforme a formação efetivamente selecionada; nunca assumir 4-3-3, 4-1-3-2 ou qualquer esquema fixo.
- Renderizar posição, camisa com numeração fixa, nome e uniforme conforme dados e regras existentes.
- Goleiro com uniforme visualmente distinto, seguindo assets do jogo.
- Todos os nomes e camisas devem ficar dentro da área útil do campo. Não sobrepor nome do goleiro ao limite inferior ou card subsequente.
- Usar desenho compacto, idealmente cerca de 280–300 px de altura na referência mobile de 390 px; adaptar para formações com mais linhas e nomes longos. Não encolher texto a ponto de ficar ilegível.
- Respeitar posicionamento, espaçamento horizontal e vertical, nomes abreviados somente quando necessário (nome completo acessível).
- Jogadores em falta devem ser representados por vagas reais ainda não preenchidas, com acesso à seleção; não inventar atletas para preencher visualmente.
- Ação **Editar escalação** leva ao fluxo de edição já existente, preservando formação, postura e escolhas manuais.
- Sempre que o clique em um atleta/vaga já permitir edição, manter esse comportamento; não inserir nova etapa ou formulário.

### PRE-05 — Banco de reservas

- Acesso visível logo abaixo do campo, em linha compacta, com quantidade real e problema quando houver.
- Exemplo: **Banco de reservas · 9 atletas · sem goleiro reserva**.
- Tocar na linha abre a edição atual do banco, com os jogadores selecionados e as vagas faltantes identificadas.
- Exibir a distribuição relevante e o goleiro reserva no editor já existente.
- Se tiver goleiro, permitir identificar rapidamente o grupo completo; se faltar, destacar a necessidade de goleiro.
- Ao retornar do editor, atualizar contagem, avisos e CTA sem perder escolhas manuais.

### PRE-06 — Ação principal contextual

A ação principal muda de acordo com o estado de validação, sem múltiplos CTAs verdes competindo pela atenção.

| Estado real | CTA principal | Resultado esperado |
|---|---|---|
| Titulares válidos; banco incompleto ou inválido; candidatos elegíveis suficientes | Completar banco | Preencher/corrigir exclusivamente o banco, mantendo todos os titulares atuais |
| Titulares incompletos ou inválidos; existe candidato elegível | Completar escalação | Corrigir apenas titulares/vagas inválidas; recompor banco em seguida, se necessário e possível |
| Titulares e banco válidos | Iniciar partida | Iniciar o jogo pelo fluxo existente |
| Falta real de jogadores ou goleiro elegível, sem solução pela escalação | Resolver pendência / Ver elenco | Abrir caminho acionável de contingência (PRE-09) |
| Operação em andamento | Carregando | Impedir toques repetidos e submissões concorrentes |
| Falha de gravação ou mudança de disponibilidade | CTA correto para o novo estado | Explicar falha, manter escolhas válidas e permitir nova tentativa |

- Completar banco e Completar escalação devem executar diretamente a correção automática quando a solução for determinística/elegível, sem confirmação intermediária desnecessária.
- Se faltar escolha manual exigida pelo motor, abrir o editor correspondente e indicar a vaga específica.
- Após correção persistida e validação real, atualizar o campo, contadores e aviso automaticamente; CTA passa para Iniciar partida quando válido.
- Não iniciar a partida automaticamente ao completar a escalação. O treinador ainda controla quando começa.
- Enquanto incompleto, explicar de forma breve que o início está bloqueado. Não mostrar CTA Iniciar partida ativo indevidamente.
- Ao tocar em Iniciar partida, revalidar e usar o mecanismo real; impedir início duplicado por duplo toque.

### PRE-07 — Completar banco e completar escalação sem sobrescrever as escolhas

**Completar banco: ação de preenchimento restrito ao banco de reservas.**
1. Ler os titulares, a formação, a postura, os reservas atuais e as regras de elegibilidade da partida.
2. Preservar integralmente todos os titulares escolhidos (IDs, posição, número da camisa e funções táticas).
3. Preservar reservas válidos já selecionados sempre que possível.
4. Identificar vagas e restrições (em especial goleiro reserva). Se necessário substituir um reserva inválido ou remover um reserva de linha para dar lugar ao goleiro.
5. Selecionar atletas elegíveis que não sejam titulares e não estejam duplicados no banco.
6. Priorizar a vaga de goleiro, depois as vagas restantes, considerando critérios e posições do algoritmo existente. Não alterar globalmente o algoritmo de avaliação de overall.
7. Se a composição não for possível, preencher apenas os casos válidos que a regra existente permitir (sem tornar a escalação falsamente válida) e informar o que falta; apresentar PRE-09.
8. Persistir mudanças e validar o conjunto final; não alterar formação ou postura.

**Completar escalação: correção direcionada.**
- Preservar titulares válidos em suas posições e corrigir somente vagas vazias, inelegíveis ou incompatíveis conforme as regras reais.
- Priorizar goleiro titular quando faltar.
- Se promover um reserva, retirar esse atleta do banco e tentar recompor a vaga com outro atleta elegível.
- Não escalar o mesmo jogador duas vezes. Usar identificador estável de atleta, não nome ou número de camisa.
- Respeitar formação, postura, disponibilidade, suspensões, lesões, inscrições e regras de partida.
- Só considerar a equipe pronta após validação dos dois grupos.

### PRE-08 — Escalar automaticamente (ação secundária)

- Manter funcionalidade existente, separada de Completar banco e Completar escalação.
- Ação secundária com contorno neutro e ícone pequeno, sem concorrer visualmente com CTA principal.
- Essa ação é uma reescalação completa deliberada. Pode modificar os titulares, respeitando a formação, a postura e todas as restrições existentes.
- Manter o algoritmo atual de seleção dos melhores por posição/overall e demais critérios que já existirem. Não criar regra nova de simulação por conta própria.
- Se houver ação capaz de substituir várias escolhas manuais, a distinção entre os dois comandos deve ficar clara: completar preserva escolhas válidas; escalar automaticamente recalcula.
- Evitar pop-ups e cliques extras desnecessários; preservar proteções existentes somente quando realmente necessárias para a operação de reescalação integral.
- Nunca apresentar uma reescalação incompleta como bem-sucedida ou pronta para jogar.

### PRE-09 — Contingência de falta real de atletas (evitar carreira bloqueada)

A situação do print sinaliza ausência de goleiro reserva e duas vagas no banco. É necessário diferenciar dois cenários:
- O elenco tem jogadores elegíveis, mas eles não foram selecionados: PRE-07 resolve automaticamente.
- O elenco realmente não tem atletas elegíveis suficientes, ou não tem segundo goleiro: repetir Escalar automaticamente não é solução.

**Regra aprovada: manter 11 titulares e 11 reservas, incluindo 1 goleiro por grupo.** Não liberar partida com menos, não duplicar atleta, não converter jogador de linha em goleiro sem suporte válido do jogo, não ignorar indisponibilidade ou inscrições.

**Contingência proposta para validação técnica e de Produto:**
1. Auditar se há jogadores elegíveis fora da lista selecionada, atletas da base ou outro grupo do clube permitido para a competição.
2. Se houver mecanismo existente de promoção/integração ou inscrição, oferecer acesso direto à resolução, preservando regras de elegibilidade.
3. Se nenhum atleta elegível estiver disponível, mostrar uma ação real para regularizar o elenco. Exemplo: promover um goleiro da base quando essa funcionalidade existir e a inscrição for permitida.
4. Se a base estiver vazia e o jogo não possuir uma solução válida para escassez extrema, apresentar a Produto uma proposta de mecanismo de emergência que use os processos de geração/integração de atletas já existentes, com critérios explícitos (somente o déficit real, posição necessária, sem duplicação, sem violar a competição, sem vantagem artificial e com paridade CPU/humano).
5. Não implementar geração automática de atletas de emergência, contratação gratuita, inscrição fora da regra ou exceção à obrigatoriedade 11+11 sem aprovação específica de Produto. A política exata de contingência é uma decisão funcional pendente de validação do sistema atual.
6. Se não existir solução implementável com regras atuais, registrar como bloqueador de produto e apresentar a alternativa para aprovação; não declarar que o risco de deadlock foi eliminado.

**Requisito de prevenção:** revisar as automações de composição de elenco, vendas, empréstimos, desligamentos e escalação CPU que já existirem para detectar risco de ficar sem goleiro reserva ou quantidade elegível mínima. Se for encontrada uma regra que permita esvaziar o elenco e causar bloqueio, documentá-la e propor correção separada, sem alteração ampla neste redesign.

### PRE-10 — Semana de jogos, preparação e histórico

- Converter os blocos grandes atuais em linhas compactas, com ícone pequeno, título e uma linha de contexto.
- Semana de 2 jogos: exibir informações reais do calendário e condição física do elenco, não conteúdo fixo.
- Preparação: manter adversário, regulamento da partida e sugestões da comissão técnica.
- Histórico do duelo: manter acesso aos jogos anteriores contra o adversário na carreira.
- Preferir expansão/recolhimento na mesma tela para conteúdo curto; quando já houver detalhe completo ou rota específica, preservar o acesso original e não substituir funcionalidades por um teaser.
- Chevron de expansão para conteúdo local; seta de navegação para destino externo à tela. Não apresentar affordance falsa.
- Se não houver informação extra ou histórico, usar estado verdadeiro e discreto, sem fabricar jogos ou dados.

## 5. Regras integradas de validação e consistência

- 11 titulares únicos; um deles deve ser goleiro apto.
- 11 reservas únicos; um deles deve ser goleiro apto.
- Nenhum atleta em ambos os grupos.
- Todos os selecionados devem estar disponíveis e elegíveis conforme regras reais da partida.
- Manter todas as demais verificações da competição e da engine existentes.
- Validar na UI e na ação real de iniciar partida; não confiar apenas no estado visual de uma contagem.
- O campo e o banco refletem a mesma fonte de verdade da escalação.
- Salvar e reabrir a carreira preserva formação, postura, escolhas e alterações realizadas.
- Em erro ou concorrência, não declarar sucesso, não duplicar jogadores ou executar efeitos duas vezes, e recuperar estado real.
- Não modificar retrospecto, tabela, calendário, simulação de partidas ou geração de eventos como efeito colateral.
- Não alterar as regras de IA em nome do redesign; qualquer mecanismo funcional de emergência validado deve observar paridade CPU/humano.

## 6. Critérios de aceite e QA

### Visuais e navegação
- [ ] Header padrão Touchline, título Pré-jogo, adversário e Voltar no topo.
- [ ] Alerta curto, acionável e dinâmico, sem bloco de instrução longa.
- [ ] Contadores titulares/reservas claros, com validade real.
- [ ] Campo completo, posicionado conforme formação real; nomes e números integralmente visíveis.
- [ ] Acesso evidente ao editor de titulares e ao banco de reservas.
- [ ] Semana, preparação e histórico preservados em linhas compactas.
- [ ] CTA contextual em verde e reescalação automática secundária.
- [ ] Espaço de 8 px entre ações inferiores; leitura sem sobreposição do rodapé.
- [ ] Interface utiliza toda área útil, respeitando safe area e scroll.
- [ ] Testar Safari iOS/PWA nas larguras 320, 360, 375, 390, 414 e 430 px; validar Android e desktop no padrão existente.
- [ ] Testar nomes longos, fontes ampliadas e várias formações sem cortar ou sobrepor elementos.

### Funcionais — cenários mínimos

| ID | Cenário | Resultado esperado |
|---|---|---|
| T01 | 11 titulares válidos; 9 reservas; nenhum goleiro no banco; 1 goleiro e 1 jogador de linha elegíveis | Completar banco seleciona os 2 atletas, preserva titulares, formação e reservas válidos; 11/11 e início liberado |
| T02 | 11 reservas preenchidos sem goleiro reserva | Informar necessidade de substituir um reserva por goleiro, sem dizer que faltam vagas; corrigir quando houver goleiro elegível |
| T03 | 9 reservas sem goleiro e somente 1 jogador de linha elegível | Não mostrar escalação válida; indicar falta real de goleiro e caminho de contingência |
| T04 | 10 titulares válidos, uma vaga de linha e candidatos | Completar escalação corrige a vaga e recompõe banco se necessário |
| T05 | Goleiro titular indisponível; existe goleiro elegível | Corrigir goleiro titular respeitando regras; revalidar goleiro reserva |
| T06 | Atleta suspenso/lesionado/inelegível selecionado | Mostrar pendência e permitir substituição válida; nunca autoescalar esse atleta indevidamente |
| T07 | 11 titulares + 11 reservas válidos | Alerta desaparece e CTA Iniciar partida habilita |
| T08 | Pressionar Completar banco repetidamente | Executar operação uma vez; não duplicar atletas; sem reescalação de titulares |
| T09 | Pressionar Escalar automaticamente | Recalcular elenco conforme algoritmo e regras atuais; respeitar esquema e numeração fixa |
| T10 | Erro no preenchimento ou persistência | Manter estado real, informar falha e permitir nova tentativa, sem mostrar falso sucesso |
| T11 | Reabrir save após correção | Titulares e reservas persistidos corretamente |
| T12 | Elegibilidade muda após validação ou antes de iniciar partida | Revalidar, bloquear início inválido e mostrar pendência real |
| T13 | Não há goleiro reserva elegível ou quantidade suficiente de atletas no clube | Oferecer fluxo válido existente; se não houver, registrar necessidade de política de contingência pendente de Produto |
| T14 | Coach troca formação e escolhe vários atletas manualmente | Campo corresponde à formação e Completar banco não mexe na escalação manual |
| T15 | Histórico e preparação | Destinos e dados existentes preservados |
| T16 | Iniciar partida por toque duplo | Uma única partida iniciada; nenhuma duplicação de evento ou save |

- [ ] Testes automatizados e manuais devem utilizar dados de save reais ou fixtures de teste controladas, não valores hardcoded na interface.
- [ ] Conferir os efeitos antes e depois da correção do banco, comparando IDs e posições dos titulares.
- [ ] Não considerar uma carreira sem solução como bug resolvido se apenas foi adicionada mensagem de erro.

## 7. Plano de execução para Claude

1. Mapear a tela de pré-jogo real, o editor de escalação/banco, a validação e o início da partida; identificar dependências e política de elegibilidade.
2. Ajustar a estrutura visual conforme wireframe e design system da Home, reutilizando componentes e assets.
3. Consolidar os estados de validação e mensagens compactas.
4. Implementar CTA contextual e ação de preenchimento restrito ao banco/titulares, reaproveitando o motor existente.
5. Auditar e validar os caminhos de contingência disponíveis; sinalizar decisão de Produto se houver necessidade de mecanismo novo.
6. Executar os cenários de QA acima em ambiente de teste com um save existente e casos de escassez de goleiros.
7. Entregar evidências de tela mobile nos estados de banco incompleto, titular incompleto, escalação válida e falta real de jogadores. Mostrar o antes/depois do banco sem alteração dos titulares.
8. Apresentar arquivos alterados, critérios atendidos, testes rodados e pendências, sem declarar implementação ou teste que não ocorreu.

**Não publicar em produção antes da aprovação visual e funcional.** Qualquer alteração de política de composição/inscrição de elenco além das regras existentes deve ser aprovada separadamente pelo responsável de Produto.
