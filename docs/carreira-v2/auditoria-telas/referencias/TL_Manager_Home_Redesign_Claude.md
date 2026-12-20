# Touchline — TL Manager | Redesign da Home (Notícias)
**Handoff de Produto e UX para Claude · 19/12/2026**
**Prioridade:** Alta · **Escopo:** somente a experiência visual e de interação da Home, sem regressões funcionais.

## 1. Instrução principal

Implementar a proposta visual aprovada da Home do TL Manager no projeto existente (repositório BRDATA). O objetivo é transformar a tela inicial em uma central de comando do treinador: compacta, legível e orientada à ação, mantendo a identidade Touchline.

A tela atual tem tipografia condensada em excesso, títulos desproporcionais, metadados amarelos, espaçamentos irregulares, decisões com quebras de linha ruins, notícias duplicadas e um rodapé que sobrepõe o conteúdo. **Não reproduzir esses problemas.**

O layout de referência a seguir é obrigatório. Não substituir por outro conceito, dashboard genérico, cards decorativos ou um feed editorial. A versão com decisão resolvida e o rodapé compacto foram aprovados pelo responsável de produto. O estado pendente abaixo é um exemplo complementar apresentado para validação, seguindo a mesma linguagem visual.

Antes de alterar o código, localizar os componentes reais da Home, o design system, assets, rotas, estados, mecanismos de decisão, calendário, notícias e avanço da simulação. Este documento é uma especificação de produto, não uma auditoria do código atual. Não presumir nomes de rotas, arquivos, APIs, schemas ou tecnologias sem verificá-los.

## 2. Estrutura da tela (de cima para baixo)

### Wireframe de referência — decisão resolvida
Os dados abaixo são exemplos retirados do contexto do jogo; em produção devem ser dinâmicos.

```text
┌──────────────────────────────────────┐
│ TL                         🔔  [MFC] │
├──────────────────────────────────────┤
│ Notícias              Jogo em 4 dias │
│ Quarta, 29 de abril de 2026 · Manhã   │
│ Seg  Ter  Qua  Qui  Sex  Sáb  Dom     │
│  27   28  [29]  30    1    2   [3]   │
├──────────────────────────────────────┤
│ Decisão do dia              Resolvida│
│ ┌──────────────────────────────────┐ │
│ │ ✓ Mudar para o 4-1-3-2         ⌄ │ │
│ └──────────────────────────────────┘ │
│ ⚠ Wendel Lomar suspenso · rodada 9 › │
│                                      │
│ Próximo jogo       Série C · Rodada 9│
│ ┌──────────────────────────────────┐ │
│ │ Dom, 03 mai                       │ │
│ │ [MAC] [MFC] Maranhão × Maringá  ›  │ │
│ │──────────────────────────────────│ │
│ │ 16º na tabela   Últimos 5 D V D E D│
│ └──────────────────────────────────┘ │
│                                      │
│ Últimas notícias     Ver todas (78) ›│
│ 🏆 Competições · Ontem             ⌃ │
│    Maringá cai para a 16ª posição    │
│    O clube perdeu posições após a    │
│    última rodada do Brasileirão.     │
│    Ver classificação ›              │
│ ──────────────────────────────────── │
│ ♙ Comissão técnica · Ontem        ⌄ │
│   Relatório destaca Tony Batista     │
│ ──────────────────────────────────── │
│ 🏆 Competições · 26 abr            ⌄ │
│    Maringá 0 × 3 Guarani             │
├──────────────────────────────────────┤
│ [          Avançar um dia        → ] │
│              8 px                    │
│    ⌂         ♙         ▦       •••   │
│   Início    Elenco     Jogos    Mais │
└──────────────────────────────────────┘
```

Os símbolos e siglas de escudos no wireframe são somente marcadores. Usar o logo oficial Touchline já existente e os escudos reais disponíveis no projeto. Não desenhar, recriar nem substituir os assets. Os ícones devem seguir a biblioteca existente, não emojis.

### Hierarquia obrigatória

1. Header padrão.
2. Título Notícias, data/hora simulada e contagem regressiva.
3. Calendário semanal compacto.
4. Decisão do dia, pendente ou resolvida.
5. Alertas acionáveis, quando existirem.
6. Próxima partida com classificação e retrospecto.
7. Últimas notícias com uma notícia aberta e demais recolhidas.
8. Rodapé persistente (avanço e menu inferior).

Manter a Home como área de notícias e decisões do jogo, não transformar em nova tela inicial separada.

## 3. Design system e dimensões

Usar as variáveis existentes sempre que equivalentes; criar somente tokens locais necessários. Não modificar o design system global nem afetar outras telas sem aprovação.

### Paleta de referência

| Aplicação | Valor de referência |
|---|---|
| Fundo principal, header e rodapé | #0B111B |
| Superfície de próxima partida | #121D2B |
| Superfície de decisão pendente (proposta) | #131D29 |
| Bordas discretas | #263445 |
| Texto principal | #F4F6FA |
| Texto secundário | #98A6B7 |
| Verde-lima Touchline | #B4E64B |
| Texto do CTA verde | #152004 |
| Fundo de decisão resolvida | #14231A |
| Dourado para alerta/pendência | #F0C66A |
| Derrota (texto / fundo) | #FF9298 / #35212A |
| Vitória (texto / fundo) | #B4E64B / #26371B |
| Empate (texto / fundo) | #C2CCD8 / #283442 |

O dourado não deve ser usado para toda categoria de notícia, datas e subtítulos. O verde deve sinalizar seleção, ação primária e estado positivo; evitar múltiplos botões preenchidos em verde competindo entre si. Contraste adequado e significado acompanhado de texto/ícone, não apenas cor.

### Tipografia (CSS px, referência mobile)

Usar uma única família sem serifa de leitura natural, como Inter quando já disponível no produto, com fallback para fonte de sistema iOS/Android. Não introduzir uma segunda família ou fonte condensada para conteúdo da Home. Preservar marca e logotipo originais.

| Elemento | Fonte | Peso sugerido |
|---|---:|---:|
| Título Notícias | 21 px | 700 |
| Títulos de seção | 15 px | 600–650 |
| Nome do confronto | 16 px | 700 |
| Decisão/questão pendente | 14 px | 650–700 |
| Manchete | 13–14 px | 600 |
| Texto de notícia e contexto | 12–13 px | 400 |
| Categorias/datas/status | 11–12 px | 400–600 |
| CTA Avançar | 14 px | 700–750 |
| Menu inferior (rótulos) | 11–12 px | 500 |

Altura de linha de cerca de 1,35–1,45, com exceção do título principal (1,18). Não reduzir fontes para evitar quebra. Usar quebra natural e altura flexível quando necessária. Evitar maiúsculas generalizadas, letter-spacing exagerado e fonte muito pesada em textos longos.

### Espaçamento e geometria

- Largura de referência: 390 px (CSS, não resolução física do print).
- Recuo lateral: 16 px; em telas muito estreitas pode cair para 12 px.
- Header: cerca de 55 px, excluindo a área segura do sistema.
- Separação vertical entre seções: 14–16 px.
- Distância entre título e conteúdo: 8 px.
- Espaçamento interno de cards: 10–12 px.
- Raio de card: 9–11 px; calendário: 7 px.
- Divisores: 1 px, discretos, não em excesso.
- Linhas da lista de notícias: aproximadamente 8 px de padding vertical, altura variável por conteúdo.
- Ícones de conteúdo: 16–18 px; menu inferior: 21–24 px. Alvos interativos de pelo menos 44 × 44 px.
- Não criar altura fixa em títulos, textos, alertas, decisões ou notícias que possam crescer.
- Aplicar espaçamentos uma vez (não somar margin + gap redundantes).

## 4. Requisitos por componente

### HOME-01 — Header e data

- Mostrar logo Touchline à esquerda; sino de notificações com contador atual e escudo do clube à direita.
- Remover do header a repetição do nome do clube e do ano, mantendo informações acessíveis nos pontos correspondentes já existentes.
- Não alterar o comportamento do sino, escudo ou navegação.
- Logo e escudo devem vir dos assets existentes.
- Título Notícias e contagem até a partida na mesma linha quando couber; reflow natural em largura/zoom reduzidos.
- Data completa e período simulado em uma única linha quando possível, em cinza secundário. Não confundir com a hora real do aparelho.
- Contagem regressiva dinâmica (ex.: Jogo em 4 dias; em dia de jogo usar texto apropriado).

### HOME-02 — Calendário

- Uma semana com 7 colunas iguais, dias abreviados e números de data.
- Dia atual preenchido em verde-lima; dia de partida com contorno verde discreto; dias passados em cinza; demais em cor neutra.
- Indicação de partida não deve depender somente de cor: manter acessibilidade semântica.
- Preservar todas as ações existentes do calendário e os dados de agenda.
- Em dias com mais de uma condição, preservar legibilidade e destaque coerente.
- Evitar controles gigantes, cabeçalhos redundantes e grandes espaços abaixo do calendário.

### HOME-03 — Decisão do dia

A decisão é uma ação do treinador, não uma notícia repetida. Mostrar logo abaixo do calendário, com prioridade visual enquanto pendente.

**Estado pendente — proposta visual complementar:**

```text
Decisão do dia                   Pendente
┌──────────────────────────────────────┐
│ Mudar a formação para o 4-1-3-2?      │
│ A comissão sugere reforçar o meio-    │
│ campo contra o Maranhão e melhorar    │
│ a proteção defensiva.                │
│ [ Manter atual ] [ Adotar 4-1-3-2 ]   │
└──────────────────────────────────────┘
```

- Exemplo contextual ilustrativo (não hardcodear motivo ou opções).
- Mostrar o enunciado e contexto breve já fornecido pelo jogo; exibir consequências quando disponibilizadas pela regra existente.
- Mostrar opções reais de decisão diretamente no card. **A decisão deve valer em um único toque: tocar na opção já executa e registra a escolha, sem botão Confirmar, modal de confirmação, tela intermediária ou segundo toque.** Remover a etapa de confirmação existente especificamente para a decisão do dia, mantendo a lógica de negócio e os impactos reais. Não deixar a escolha meramente selecionada aguardando submissão.
- Estado pendente em dourado discreto; superfície escura neutra. Opção recomendada pode ter contorno verde quando a indicação existir no dado real; outra opção neutra.
- Duas opções lado a lado quando o conteúdo couber, com gap de 8 px e área mínima de toque de 44 px. Com opções longas ou mais de duas, empilhar em vez de cortar texto ou reduzir fonte.
- Não escolher automaticamente a opção do treinador. Se houver mais de uma decisão, permitir acesso a todas as decisões pendentes sem esconder nenhuma obrigatória; apresentar as demais em lista compacta.

**Estado resolvido (aprovado):**
- Card recolhido em uma única linha sempre que couber, com check, texto da opção escolhida e chevron de expansão. Status Resolvida em verde ao lado do título da seção. **Remover o texto "Decidido por você" em todos os estados da Home, inclusive nos detalhes expandidos; não substituí-lo por outro subtítulo redundante.** A origem e o contexto só aparecem nos detalhes quando acrescentarem informação relevante, nunca como segunda linha obrigatória.
- Ao tocar em uma opção, disparar imediatamente a execução da decisão. Após sucesso confirmado pelo backend/estado real, marcar como Resolvida e recolher automaticamente o card na mesma tela, sem solicitar nova interação do jogador.
- Tocar no card abre os detalhes da decisão, sem repetir a ação nem permitir alteração indevida.
- Se houver erro de gravação, manter a decisão pendente e oferecer tentativa novamente; não mostrar sucesso falso.
- Desabilitar envios repetidos durante processamento. Preservar persistência ao recarregar e reabrir o save.
- Não recriar lógica de decisões, impactos, geração, prazos, obrigatoriedade ou simulação. A regra atual define se avanço é permitido com pendência. Se uma pendência obrigatória bloquear avanço, aplicar o estado bloqueado existente com mensagem breve; não bloquear decisões opcionais por conta própria.
- Manter a geração diária de notícias sobre o clube e decisões conforme as regras já definidas para a Home, sem degradar frequência/conteúdo para obter compactação visual.

### HOME-04 — Alertas

- Mostrar itens relevantes do elenco e do clube (suspensão, lesão e outras pendências existentes) com ícone pequeno, texto curto e chevron quando houver destino.
- O alerta exemplificado é Wendel Lomar suspenso, retorno na rodada 9.
- Não mostrar o título Aguardam você quando não existir conteúdo.
- Se houver vários alertas, usar lista compacta; não ocultar ou perder alertas obrigatórios.
- Alertas devem navegar para a funcionalidade existente quando já houver vínculo.

### HOME-05 — Próxima partida, tabela e forma

- Título Próximo jogo à esquerda; competição e rodada em texto secundário à direita.
- Card único com data, escudos reais de ambos os clubes, nomes na ordem correta mandante × visitante, chevron de navegação.
- Abaixo do confronto, mesma superfície: posição na tabela e últimos cinco jogos em mini-indicadores V/E/D.
- Classificação e retrospecto reais, com ordem cronológica de acordo com a convenção atual do produto.
- Preservar acesso ao jogo, tabela e demais atalhos existentes. Nomes longos não devem se sobrepor aos escudos/chevron.
- Sem partida agendada, mostrar estado vazio compacto e verdadeiro, sem inventar dados.
- Não duplicar uma notícia apenas para dizer qual é a próxima partida se a mesma informação já estiver visível e não houver conteúdo adicional.

### HOME-06 — Notícias

- Título Últimas notícias e ação Ver todas (N), N vindo da quantidade real conforme a abrangência atual do histórico.
- Priorizar notícias do próprio clube, contexto do dia e competição relevante, respeitando a lógica de relevância existente.
- Uma notícia expandida por padrão e as demais recolhidas. Três notícias são uma referência inicial, não um limite rígido: preencher a área útil restante com mais notícias reais e relevantes sempre que houver espaço, sem criar espaços vazios, conteúdo artificial ou comprometer a leitura. Os demais itens continuam disponíveis no histórico completo. Se houver menos notícias, mostrar só as existentes.
- Usar linhas, não cards enormes para cada notícia: ícone monocromático pequeno, metadados discretos em cinza (categoria e data relativa, quando adequada), manchete e chevron quando expandível.
- A notícia aberta mostra resumo útil de 1–3 linhas quando disponível e a ação contextual existente (ex.: Ver classificação). Textos maiores devem poder ser acessados integralmente.
- Tocar na linha expande/recolhe; não depender de tocar precisamente na seta. Estado acessível via aria-expanded ou mecanismo equivalente.
- Itens sem conteúdo adicional não devem exibir affordance de expansão falsa.
- Preservar filtros existentes, histórico, datas, categorias, links e navegação em Ver todas, sem inventar nova lógica de filtros.
- Evitar repetição editorial: resultado de Maringá × Guarani não deve aparecer duas vezes consecutivas apenas com redações diferentes. Preferir uma notícia canônica no resumo da Home, mantendo registros e dados originais no histórico. Quando houver perspectivas genuinamente diferentes com informação útil, preservá-las. Não apagar notícias do banco.
- A notícia que originou a decisão pode aparecer como contexto no card de decisão, em vez de repetir a mesma manchete na prévia. Continuar disponível no histórico.
- Não usar blocos de divisores por dia para cada item individual no resumo compacto; metadados de cada linha bastam. No histórico completo, agrupamento por data pode ser mantido.

### HOME-07 — Rodapé compacto (ajuste explicitamente aprovado)

Este requisito não é opcional. O espaço entre botão e menu foi revisado e aprovado visualmente.

| Medida | Valor |
|---|---:|
| Altura do CTA Avançar um dia | 44 px |
| Distância entre CTA e área do menu | **8 px** |
| Altura mínima dos alvos do menu | 44 px |
| Espaço entre ícone e rótulo | 3 px |
| Padding superior do rodapé | 8 px |
| Recuo lateral do CTA | 16 px |
| Raio do CTA | 9 px |

- Manter botão Avançar um dia acima do menu inferior, sem um bloco de espaço vazio entre os dois.
- CTA em verde-lima, texto escuro centralizado e seta à direita.
- Menu com quatro itens atuais: Início, Elenco, Jogos e Mais; somente o item ativo em verde.
- Footer persistente conforme padrão do app; considerar safe area do iPhone e Android. Não desenhar a barra nativa do sistema, nem somar duas vezes a safe area.
- Scroll do conteúdo nunca pode passar por baixo do CTA/menu sem compensação: reservar espaço inferior correspondente à altura efetiva do footer + safe area. A última notícia/alerta deve poder ser completamente lida e acionada.
- Se a preferência de avanço já estiver gravada, respeitá-la. Não perguntar novamente; manter modos, regras e rótulos dinâmicos existentes.
- Não avançar duas vezes por toque duplo, nem perder decisões ou eventos. Preservar loading, tratamento de erros e estado recuperado.

## 5. Estados, responsividade e qualidade

- Mobile-first: Safari iOS/PWA é a referência principal; validar também Android e desktop sem descaracterizar os padrões já existentes.
- Testar larguras CSS 320, 360, 375, 390, 414 e 430 px, e altura curta de viewport.
- Ocupar toda a largura disponível e toda a altura útil da tela (entre header e rodapé persistente), descontando as áreas seguras do aparelho. O layout não deve ficar centralizado em uma coluna estreita nem criar margens vazias artificiais. Usar toda a área de conteúdo para informações reais e acionáveis, com prioridade para decisão, próximo jogo e notícias; quando houver espaço disponível, exibir mais notícias relevantes. Não usar alturas mínimas decorativas, placeholders ou espaços elásticos entre seções. Manter rolagem natural quando necessário e não sacrificar legibilidade, alvos de toque ou safe area para caber no viewport.
- Validar fontes maiores/zoom, nomes longos, datas de diferentes meses, clubes com nome composto, notícias longas, múltiplas decisões, sem alertas, sem partidas, sem notícias, loading e erros.
- Usar contraste, alvos de toque, foco visível e semântica acessível; não depender somente de cor.
- Preservar desempenho: reutilizar dados já carregados, evitar refetch desnecessário ao expandir notícias e não incluir biblioteca de UI adicional somente para este redesign.
- Preservar estados e dados do save atual, rotas, URLs, notificações e componentes compartilhados.
- Não modificar ligas, mercado, elenco, engine de partidas, calendário, evolução ou geração de eventos em nome de melhorias visuais.
- Não hardcodear dados, textos de notícias, escudos, classificações, datas, adversários ou escolhas de exemplo.

## 6. Critérios de aceite (obrigatórios antes de concluir)

- [ ] Home continua sendo a tela inicial de Notícias, com fluxo de avanço existente.
- [ ] Ordem das seções corresponde à referência.
- [ ] Logo, sino e escudo real são os únicos elementos principais do header.
- [ ] Tipografia coerente, sem fonte condensada exagerada, títulos desproporcionais e quebra inadequada.
- [ ] Calendário compacto, com estados do dia atual e partida legíveis.
- [ ] Decisão pendente oferece escolhas reais; um único toque já executa e registra a decisão, sem botão Confirmar, modal, formulário ou segundo toque. O padrão visual pendente deve ser validado com Produto.
- [ ] Decisão resolvida aparece recolhida em uma linha quando possível, com escolha e status corretos, sem "Decidido por você" ou textos redundantes em nenhum estado da Home.
- [ ] Após um único toque e gravação bem-sucedida, o card muda automaticamente para Resolvida; ao recarregar, a escolha permanece registrada. Em erro, mantém-se pendente, com possibilidade de nova tentativa; toques repetidos não executam a decisão duas vezes.
- [ ] Próximo jogo, classificação e retrospecto aparecem no mesmo card e correspondem ao save.
- [ ] Alertas acionáveis estão disponíveis, sem sobreposição.
- [ ] Uma notícia inicial aberta e demais recolhidas; aproveitar o espaço útil restante com mais notícias reais quando disponíveis, sem limite fixo de três no primeiro viewport.
- [ ] Acesso ao histórico completo e aos filtros mantido; nenhuma notícia original excluída.
- [ ] Sem duplicação desnecessária de manchetes no resumo.
- [ ] CTA com 44 px, distância exata de 8 px até a área do menu e alvos mínimos de 44 px.
- [ ] Footer e área segura não encobrem o último item; conteúdo não fica oculto ao rolar.
- [ ] Nenhum overflow horizontal ou elemento cortado nas larguras especificadas; toda a área útil disponível está aproveitada com informação, sem espaços vazios artificiais.
- [ ] Preferência de avanço preservada e sem reconsulta desnecessária.
- [ ] Funcionalidades de navegação, notificações, decisões, notícias, partidas e avanço sem regressões.
- [ ] Nenhuma mudança não autorizada em telas fora da Home.

## 7. Plano de implementação e entrega

1. Auditar o código real da Home e registrar arquivos/componentes envolvidos, ações e estados existentes.
2. Aplicar a estrutura e os tokens visuais locais, reutilizando o design system e assets originais.
3. Ajustar apresentação das decisões, alertas, fixture e notícias; ligar suas ações aos mecanismos existentes e remover a confirmação intermediária da decisão do dia, conforme HOME-03.
4. Corrigir composição do rodapé e área segura, com medição da distância aprovada.
5. Testar estados e dimensões descritos, incluindo regressão com save existente e avanço real da simulação em ambiente de teste.
6. Apresentar evidências visuais mobile: primeira dobra com decisão pendente, primeira dobra resolvida, notícias abertas/recolhidas e final do scroll com footer visível.
7. Entregar resumo de arquivos alterados, testes efetuados e resultados, divergências justificadas e pendências. Não declarar funcionalidades como testadas quando não foram.

**Não publicar em produção sem cumprir os critérios de aceite e apresentar a proposta implementada para validação visual.** Se qualquer especificação conflitar com o comportamento atual necessário, preservar funcionalidade, explicar a divergência e pedir validação de Produto antes de alterar a regra.

