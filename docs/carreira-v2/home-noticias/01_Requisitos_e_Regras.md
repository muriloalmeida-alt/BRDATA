# TL Manager — Refinamento da tela inicial (Notícias)

Data: 18/12/2026  
Papel: PM / UX. Escopo: apresentação da home e interações locais do feed.

## Contexto e diagnóstico
Na inspeção de 18/12/2026, o projeto `muriloalmeida-alt/BRDATA`, branch `main`, commit `9bfcc9be16dbeac62114d8b8bf4f83ccf2c62e44` (PR #210), estava com deploy SUCCESS no serviço BR Data do Railway, em production e staging. Esse é o ponto de referência histórico, não presuma que ainda seja o HEAD.
- `carreira-v2/src/screens/NewsHome.tsx`: renderiza a faixa semanal, manchete/decisão, CTA, pendências, próximo jogo, filtros e histórico.
- `carreira-v2/src/screens/newshome.css`: `.nh-acts` usa flex-wrap; opções de texto longo, confirmação repetida e bloco de resultado competem com a manchete.
- `carreira-v2/src/screens/home.css`: foto de estádio no bloco `.home-match`, que atualmente se estende sobre a decisão; margens e alturas amplas.
- `carreira-v2/src/domain/day.ts`: `NewsDayModel`, `DailyModel`, `NEWS_FILTERS` e regras de ordenação/agrupamento; `carreira-v2/src/adapters/day.ts` contém integração e preferências.
- Preservar o DS: `carreira-v2/src/styles/tokens.css`, Barlow / Barlow Condensed, cor base #080E18, texto #F5F7FA, lima #B4E64B, dourado #F0C35A, linhas #2B333F.

Diagnóstico: funcionalidades estão boas. O problema é hierarquia, quebra de texto, contraste e espaçamento excessivo; as notícias ficam abaixo da primeira dobra.

## R01 — Compactação e hierarquia da home (P0)
Ordem visual:
1. Header atual (marca, notificações, escudo, contexto atual do clube), sem redesign global.
2. Título Notícias, data/turno do jogo e calendário semanal existente.
3. Confronto do dia de jogo; nos demais dias, manchete do clube e próximo jogo compacto.
4. Decisão do dia, destacada e independente do fundo fotográfico.
5. Pendências existentes, quando houver, de forma compacta; não criar caixas vazias.
6. Manchetes do clube e do mundo (notícias).
7. CTA principal fixo acima do menu inferior existente; reservar espaço inferior para não ocultar o conteúdo.

Meta visual: reduzir vazios e permitir ver confronto, decisão e início das manchetes na primeira dobra de um iPhone representativo (390 × 844 CSS px, descontando safe areas). A quantidade de notícias visíveis depende do conteúdo, dos estados e do tamanho de fonte; não cortar dados para atender artificialmente a meta. Usar espaçamentos de 8–12 px entre blocos, sem violações dos tokens do DS e hit targets de 44 px. Margens locais sugeridas 16 px (12 px em telas pequenas), sem modificar os gutters globais. Evitar cards em excesso e cabeçalhos redundantes.
- Calendário: compacto, destaque lima no dia atual, marcações e acessibilidade existentes intactas.
- Confronto: foto somente no card de confronto, escudos reais alinhados ao lado dos nomes, rodada/data/local quando disponível; contraste via gradiente. Atalho Escalação preservado. Sem inventar horário, competição, mando ou status.
- Dia sem partida: substituir pelo contexto real do clube/decisão; não renderizar placeholder de estádio desnecessariamente.
- Header, menu inferior, ícones, tipografia, cores e componentes do produto não devem ser alterados globalmente.

## R02 — Decisões do treinador (P0)
Separar decisão da foto. Exibir título curto, status Pendente/Resolvida, pergunta objetiva e contexto curto. Não omitir a informação necessária à escolha; se texto adicional for necessário permitir expansão.
- Até duas opções de rótulo curto: lado a lado, grid de colunas iguais, sem quebrar a linha dos botões. Ex.: “Aplicar sugestão” e “Manter tática”. Se houver textos longos, traduções ou três ou mais opções, usar linhas de largura total (44 px mínimo); não forçar nowrap com texto cortado, nem reduzir fontes a níveis ilegíveis.
- Selecionar opção ≠ confirmar. Exibir consequência real da opção selecionada, mantendo confirmação explícita e proteção contra toques duplicados. Botão “Confirmar decisão”, sem repetir o rótulo completo escolhido.
- Após sucesso, recolher em uma linha clara com check e opção escolhida; autoria “Decidido por você” ou “Decidido pela comissão”. Toque expande o efeito real, sem reexecutar ou reabrir decisão concluída. Tratamento de loading/falha deve preservar a seleção para nova tentativa.
- Manter todos os tipos de decisão existentes, incluindo delegadas, sem opções (CTA de rota), adiáveis, prazo/pendência, partida, já decidida no dia. Não modificar regras de bloqueio/avanço, prazos, persistência, delegação, modal de escolha de avanço ou navegação de retorno.
- Decisão resolvida pode aparecer como registro no filtro Decisões/histórico, sem duplicar notícias nem gerar efeito novamente.

## R03 — Feed de notícias (P0)
As notícias são uma linha do tempo do save, não um jornal independente nem um mural de textos genéricos. Manter as categorias existentes no código: Todas, Clube, Mercado, Competições, Mundo e Decisões. Elenco/Departamento Médico/Torcida/Diretoria/Comissão são rótulos editoriais ou subcategorias de Clube quando aplicável; não criar uma taxonomia incompatível sem validar dados existentes.
- Agrupar por data do jogo, do mais recente ao mais antigo: Hoje, Ontem e datas anteriores. Usar turno quando o dado existir; caso contrário omitir. Dentro do dia, destaques primeiro e demais itens em ordem cronológica decrescente com desempate estável.
- Cada item: ícone por tipo, categoria em linha curta e legível, manchete em fonte Barlow ~16 px, seta para expandir/recolher. Títulos podem ocupar 2 ou mais linhas naturais se necessário, sem elipse para fatos importantes. Divisores e espaçamento consistentes.
- A expansão ocorre na própria home, sem nova página. Texto descritivo objetivo, tipicamente 1–3 frases ou 2–4 linhas, incluindo impacto quando existir. Não inventar detalhes inexistentes. Se houver destino/contexto real e útil, oferecer um único atalho contextual (ex.: Ver atleta, Ver proposta, Ver tabela). Não simular ações indisponíveis.
- Filtro único compacto, com opções existentes; respeitar seleção e contagens reais. Ao mudar filtro, manter somente datas que possuem resultados; no vazio exibir mensagem curta. Não ocultar pendências nem alterar o avanço ao filtrar.
- Notícias somente originadas de fatos/estados reais do motor e contexto do save: treinos, lesões, suspensões, forma, propostas, negociações, resultados, classificação, imprensa, torcida, diretoria, decisões e competições/ligas ativas. Não publicar fato de outro save ou liga desativada. Reutilizar o gerador/feeds existentes; se dados não existirem para uma manchete, não fabricar. Títulos e resumos podem ser derivados de dados de eventos com templates determinísticos. Manter identidade estável, evitar repetição de eventos e regressões no histórico.
- Todos os dias simulados continuam produzindo ao menos uma notícia do clube e uma decisão/rotina nos termos da lógica já implantada. Se a UI estiver sem dados, tratar loading/vazio e manter as regras existentes; não inventar registro só para preencher.

## R04 — Uma ou duas notícias abertas por padrão (P0)
Na abertura de um novo dia, com filtro Todas, selecionar até duas notícias relevantes do próprio clube, se houver.
Prioridade sugerida (usar dados reais e atributos existentes):
1. Urgência operacional: lesão/suspensão/indisponibilidade, prazo de proposta/compromisso, risco de escalação.
2. Mudança importante para o clube: proposta relevante, contratação, crise, resultado decisivo, decisão com impacto.
3. Contexto útil: preparação para jogo, desempenho do clube, classificação.
4. Notícias gerais de ligas ativas: normalmente recolhidas.
Escolher no máximo dois destaques utilizando relevância, urgência, recência e chave estável. Se só um relevante, abrir um; se nenhum, manter todos recolhidos. Não destacar arbitrariamente dois itens nem duplicar a pergunta já exibida na decisão.
- As duas destacadas têm resumo visível, superfície navy ligeiramente distinta e borda discreta. Recolhidas continuam acessíveis.
- Toque na seta alterna o estado. Máximo de duas abertas simultaneamente. Ao abrir uma terceira, fechar a que está aberta há mais tempo (FIFO por ação do usuário, sem fechar ambas). Ao fechar uma, manter as demais.
- O estado de expansão é local de apresentação; não gravar no save nem disparar request de simulação. Não reabrir automaticamente a manchete que o usuário fechou no mesmo contexto. Resetar as escolhas de destaque em novo dia/save; ao voltar de filtro manter estado consistente e não abrir além do limite. Usar chaves de eventos, não índice de lista.
- Respeitar acessibilidade: estado expandido anunciado, botão/summary acionável por teclado, setas com contraste e área de toque adequada.

## R05 — CTA principal e pendências (P0)
- Preservar a ação correta conforme o estado (Preparar partida, Avançar, amistoso, continental, próxima temporada, bloqueios e preferências).
- Posicionar a ação de maior importância acima da barra de navegação inferior, fixa durante rolagem. Respeitar safe-area-inset-bottom (PWA/Safari), sem sobreposição com o menu ou conteúdo final.
- Não criar um segundo CTA principal duplicado. Se a decisão impede avanço, indicar o bloqueio como hoje e conduzir ao ponto da decisão; preservar comportamento de `advance()`, `DayGateway` e preferências já implementados.
- Preservar pendências “Aguardam você”, alertas, compromissos, recompensa, resumo da semana e status de avanço. Colocá-los em linhas compactas quando presentes, sem esconder informações críticas.

## R06 — Legibilidade e responsividade (P0)
Mobile-first; corpo ~14–16 px, manchete 16 px, metadados 12 px, seção Barlow Condensed ~22–24 px, título ~32–34 px; contraste adequado em superfícies escuras. Não utilizar texto sobre foto de baixa legibilidade. Ajuste local do DS, não substituir fontes ou paleta.
- Layout sem scroll horizontal, cortes ou sobreposição em 320/360/375/390/414/430 px e com nomes longos.
- Botões lado a lado somente quando cabem com legibilidade; fallback vertical automático em largura pequena/zoom/textos longos.
- Sem encolher imagem ou tela por escala artificial. Resumos e manchetes podem crescer naturalmente.
- Validar Safari iOS / modo PWA, Android Chrome e desktop responsivo. Respeitar safe area, text scaling, teclado/foco visível e reduced motion.
- Pranchas representam exemplo ilustrativo de uma carreira no Maringá; use dados e componentes reais em produção.

## R07 — Restrições técnicas (P0)
Mudanças preferencialmente em NewsHome.tsx, newshome.css e estilos locais home.css/day.css apenas se necessário e devidamente escopados. Se forem necessários dados adicionais ao feed, extensão retrocompatível do modelo/adaptador, sem inventar eventos, sem migrar ou alterar contratos desnecessariamente. Reutilizar Wordmark, Crest, TabBar, ícones e gateway existentes.
Não alterar schema, motor, calendário global, transferências, resultados, opções de delegação, acesso/auth, notificações, saves, outras telas, TL Player ou preferência de avanço salva. Não introduzir dependência de API externa, IA em tempo real, polling extra, biblioteca pesada ou trabalho por notícia a cada renderização. Ordenação e expansão devem ser eficientes, determinísticas e não prejudicar simulação.
