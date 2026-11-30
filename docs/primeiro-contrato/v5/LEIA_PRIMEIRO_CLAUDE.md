# TL Player | Decisão de carreira e comparação de propostas

## Entrega esperada

Implemente a jornada mobile de decisão de carreira na tela existente. Substitua a sequência de quatro ações, seleção e nova comparação por uma comparação interativa com ações contextuais e confirmação na própria tela. Preserve as operações atuais de aceitar, permanecer e negociar com o clube escolhido.

## Padrão visual obrigatório

Use a implementação atual do TL Player como referência principal. Preserve o **header oficial**, incluindo marca, posição, altura, navegação, alinhamento, espaçamentos e integração com a safe area do iPhone. Mantenha também o shell da página, a tipografia, a paleta, os tokens de espaçamento e contraste, o padrão de botões, as superfícies e os estados de interação do jogo. Reutilize os componentes existentes de escudo, painel inferior e feedback onde disponíveis. Limite os ajustes ao conteúdo da decisão e às ações desse fluxo.

As pranchas mostram composição, hierarquia e comportamento. A marca centralizada, a moldura do iPhone, a barra de status e os detalhes visuais ilustrativos da prancha ficam fora da implementação. Use os escudos e nomes que o jogo já fornece.

- [Referência visual com dois clubes](https://chatgpt.com/library?file_id=libfile_f7d31bb8d7688191895b5f104dd78a2d&account_id=personal)
- [Referência visual com três clubes](https://chatgpt.com/library?file_id=libfile_fff8a36801d081919f6bb745e50e1d12&account_id=personal)

## Tela de decisão

- Mostre dois clubes lado a lado. Priorize papel no elenco e minutos previstos. Alinhe salário mensal, vínculo e prazo nas mesmas posições. Exiba os valores na moeda da proposta e preserve os dados do save.
- Com uma proposta externa e um clube atual, abra com esses dois clubes. Com mais opções, abra com a primeira proposta na ordem atual do jogo e o clube atual. Se a carreira estiver sem clube, use as duas primeiras propostas disponíveis. Se houver uma única opção, exiba seus termos em uma coluna. Sem opções, use o estado existente de carreira.
- Quando houver mais de duas opções, adicione um seletor compacto acima de cada coluna. Ao tocar, abra o painel inferior com escudo, nome e papel de cada opção válida. Marque o clube da coluna atual e desabilite o que já está na outra coluna, com o texto “Já na comparação”. Permita comparar duas propostas externas. A troca atualiza somente a coluna escolhida e fecha o painel.
- A seleção para agir é independente da escolha de quais clubes comparar. Abra sem clube selecionado para agir. Toque na coluna para selecioná-la, com contorno e indicador visível. Se o clube selecionado sair da comparação, limpe a seleção. Ao trocar a outra coluna, mantenha a seleção. Use uma única ação primária no rodapé quando houver seleção, acompanhada da ação secundária de negociação quando elegível.
- Quando houver uma mensagem contextual relevante, como a primeira chance de jogar fora, mostre-a abaixo da comparação com quebra natural de linha.

## Ações e confirmação

| Seleção | Ação primária | Ação secundária, quando elegível |
| --- | --- | --- |
| Proposta externa | Aceitar proposta do {clube} | Negociar com o {clube} |
| Clube atual | Continuar no {clube} | Negociar com o {clube} |

- Abra a confirmação em painel inferior sobre a comparação. Mostre clube, consequência da decisão e os termos vigentes relevantes. Use “Confirmar transferência” ou “Confirmar permanência” conforme a ação. Fechar ou voltar preserva a comparação e a seleção.
- Aplique a decisão somente na confirmação final pela operação existente. Durante o envio, bloqueie o acionamento repetido. Se a oferta expirar ou mudar, atualize a comparação e peça confirmação dos termos vigentes. Se houver falha recuperável, preserve o contexto e permita tentar novamente. Após sucesso, avance para o próximo acontecimento da carreira conforme o fluxo existente.
- Abra a negociação em painel inferior e reaproveite as regras e operações atuais. Ao receber contraproposta, atualize os termos efetivos na mesma comparação e destaque os campos alterados. Preserve a outra coluna. Aceitar, recusar ou sair da negociação deve respeitar os estados e consequências que o jogo já aplica.

## Orientações de implementação

Localize a rota de decisão no TL Player e identifique o shell compartilhado, os componentes já disponíveis e a operação que grava a escolha no save. Mantenha as colunas comparadas, a seleção e o painel ativo como estado da interface. Use os identificadores existentes de propostas e contratos nas operações. Preserve os saves atuais e o motor de carreira, incluindo regras de elegibilidade, validade das ofertas e consequências da decisão. Granada, Braga e CSA ilustram os estados das pranchas.

## Critérios de aceite

- [ ] Header, marca, navegação e safe areas seguem a tela atual do TL Player. Tipografia, botões, painel inferior e espaçamentos seguem o design system do jogo.
- [ ] Com duas opções, a comparação abre diretamente. Com três ou mais, ambos os lados podem ser trocados, inclusive para comparar duas ofertas externas. Nenhum clube aparece dos dois lados. Uma única opção e ausência de opções têm estados utilizáveis.
- [ ] Selecionar uma coluna atualiza as ações. Trocar uma coluna, fechar um painel ou voltar da confirmação mantém o estado conforme especificado.
- [ ] Aceitar transferência e permanecer no clube salvam corretamente a decisão uma vez e avançam a carreira. Cancelar a confirmação deixa o save intacto. Uma oferta alterada ou expirada exige revisão dos termos disponíveis.
- [ ] Negociar funciona para qualquer clube elegível. A contraproposta atualiza os dados exibidos antes da confirmação.
- [ ] Em viewport móvel de 320 px e no iPhone/Safari, verifique nomes longos, leitura das duas colunas, áreas de toque, rolagem do painel e rodapé sem sobreposição. O estado selecionado deve ter indicador além da cor. Os controles e painéis devem ter nomes acessíveis e foco coerente ao abrir e fechar.

Na entrega, informe os arquivos alterados, os componentes reaproveitados e os cenários validados. Anexe capturas mobile da comparação com dois clubes, do seletor com três ou mais e da confirmação.
