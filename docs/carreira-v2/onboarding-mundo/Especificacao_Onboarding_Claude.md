# Onboarding da nova carreira e mercado internacional

## Objetivo

Permitir que o treinador defina o mundo da carreira antes de escolher seu clube. Desde a primeira abertura do Mercado, todos os atletas dos elencos das ligas selecionadas devem estar na busca e acessíveis às propostas de compra e empréstimo, respeitando as regras de elegibilidade de cada modalidade.

## Requisito obrigatório de design

Use o TL Manager atual como fonte de verdade. Antes de construir as telas, identifique em `carreira-v2/` os componentes e tokens usados em criação de carreira, listas, seleção e Mercado. Reaproveite header e marca, tipografia, cores, espaçamentos, ícones, escudos, botões, estados interativos, filtros, rodapé e navegação. Use os mesmos padrões de feedback para foco, seleção, carregamento, erro e indisponibilidade. Siga o espaçamento e as áreas seguras do layout mobile existente. A prancha aprovada define fluxo e conteúdo. Em qualquer divergência de acabamento, use o componente ou token vigente. Valide no Safari do iPhone.

## Fluxo em cinco etapas

| Etapa | Tela | Comportamento |
|---|---|---|
| 1 | Países | Seleção múltipla, com agrupamento por região conforme o catálogo. Exibir divisões disponíveis e quantidade de clubes com base na seleção. Exigir ao menos um país. |
| 2 | Ligas | Agrupar por país selecionado. Pré-selecionar a primeira divisão disponível ao adicionar o país e permitir ajustes. Exigir ao menos uma divisão ativa por país. |
| 3 | Competições | Exibir copas nacionais e continentais suportadas. Para cada opção, indicar critérios de classificação e dependências. Se a edição exigir outras ligas, explicar quais faltam e oferecer retorno ao passo de ligas. |
| 4 | Clube e treinador | Listar apenas clubes elegíveis para assumir o comando nas ligas ativas, com filtros por país e divisão. Exibir escudo, elenco, orçamento e objetivo do clube selecionado com dados do jogo. Usar o campo e a validação de nome já existentes. |
| 5 | Revisão | Mostrar clube, países, divisões, competições e contagem de atletas únicos que estarão na busca. Cada seção leva à edição correspondente. Confirmar em **Iniciar carreira**. |

Uma etapa por tela. Mostrar progresso e manter a ação principal no rodapé conforme os padrões existentes. Preservar o rascunho ao voltar e ao avançar. Ao remover um país ou uma liga, revalidar somente as seleções dependentes e informar quando o clube escolhido ou uma copa precisar ser revisto. Apresentar o tutorial e o assistente de escalação e tática conforme as regras atuais após a criação.

## Mundo, competições e Mercado

- Usar o catálogo do motor como origem dos países, ligas, competições, clubes e elencos. Usar IDs estáveis. Exibir somente opções suportadas e sinalizar explicitamente uma seleção que não possa ser carregada.
- Salvar os IDs selecionados, o clube e a configuração de mundo na criação. Aplicar simulação completa no país do treinador e simulação leve às ligas estrangeiras ativadas, aproveitando os modos existentes. Respeitar as dependências domésticas do motor, como os dados necessários a acesso e rebaixamento.
- Aplicar a configuração às edições de copas sem garantir vaga ao clube do treinador. Clubes convidados para completar uma edição entram no Mercado quando sua liga estiver ativa.
- Usar o elenco completo de cada liga ativa para preencher e paginar a busca. Usar a liga do clube atual, sem filtrar pela nacionalidade. Apresentar cada atleta uma vez, com clube e situação contratual atuais. Usar a mesma população para a contagem da revisão e para a busca inicial, excluindo duplicatas e o próprio elenco das opções de contratação.
- Usar os fluxos existentes de compra e empréstimo, mantendo janela, orçamento, salários, regras de inscrição, restrições contratuais, negociação e decisão do clube. Quando uma modalidade estiver bloqueada, exibir o motivo. Um atleta elegível pode receber proposta mesmo fora da lista de transferências.
- Refletir mudanças de elenco e de divisão no mercado após transferências e viradas de temporada. Preservar contratos, empréstimos e propostas ao recarregar. Manter a configuração atual dos saves anteriores. Nesta entrega, a seleção de ligas acontece na criação da carreira.
- Validar a seleção e a disponibilidade dos elencos antes de gravar. Se o carregamento falhar, preservar as escolhas e permitir tentar novamente. Evitar saves parciais e criação duplicada em cliques repetidos.

## Pontos de integração no BRDATA

- `carreira-v2/src/screens/Access.tsx` e `carreira-v2/src/adapters/access.ts` para a entrada existente da nova carreira.
- `carreira-v2/src/domain/onboarding.ts` para a convivência com o tutorial e o assistente atuais.
- `public/js/motor/carreiramundo.js` para índice, modo de simulação e elencos internacionais.
- `public/js/motor/mercado.js` para reaproveitamento das regras. Verificar também a origem da busca e os pontos de execução de propostas na versão atual.
- Seguir a arquitetura e a governança de `CLAUDE.md` e `docs/README_HANDOFF.md`. Implementar a interface na carreira oficial e a lógica no motor.

Entregar evidências de comparação visual com os componentes atuais e o resultado dos testes do checklist.
