# Regras e integração · Motor, campo e save

## Estado e formação

- **CAM-01** A chave de cada peça é time + ID do atleta. Cada posição vem do índice da vaga na formação ativa e do atleta designado naquela vaga. Use a fonte canônica de formações e preserve lateralidade. A posição natural do jogador pode aparecer na ficha. O deslocamento é orientado pela função que ele ocupa, inclusive quando escalado fora da sua posição natural.
- **CAM-02** Consuma formação e titulares do adversário a partir da escalação real da CPU. A ponte atualmente expõe a escalação humana em `MatchSnapshot.escalacao`. Estenda o contrato para projetar os dois times. Preserve vagas vazias e ausências quando o XI da CPU for compactado após uma expulsão. Uma troca da formação da CPU deve publicar os novos vínculos de atleta e vaga efetivamente aplicados.
- **CAM-03** Mudança tática confirmada atualiza as posições-base de uma vez. Substituição troca ID e camisa apenas na vaga correspondente, conforme o motor. Expulsão remove a peça, mantém o time com menos atletas e deixa a vaga desocupada até reorganização prevista pelo estado tático. Atualize ambos os lados. Em retomada de checkpoint, reconstrua a cena com as escalações correntes.
- **CAM-04** Defina coordenadas normalizadas e espelhe o sentido de ataque e a lateralidade da equipe oposta. Na fase inicial, forme as linhas com as vagas originais. Diferencie funções dentro do grupo amplo. Em 4-2-3-1, os volantes ficam atrás da linha de três meias. Em 4-3-3, os pontas dão largura e o centroavante ocupa corredor central. Em 3-5-2, os alas têm mobilidade longitudinal maior e os três zagueiros cobrem o centro.

## Movimentação e eventos

| Função | Com a bola | Sem a bola |
|---|---|---|
| Goleiro | Acompanhamento discreto da circulação e saída curta quando envolvido | Mantém referência da meta e ajusta posição ao ângulo da bola |
| Zagueiro | Abre linha de saída e sobe com o bloco | Encurta, protege o centro e mantém cobertura |
| Lateral ou ala | Abre no corredor correspondente e apoia por fora | Volta pelo mesmo corredor e fecha o lado da bola |
| Volante | Oferece apoio atrás da jogada e cobre a subida dos laterais | Protege o espaço diante dos zagueiros |
| Meia | Aproxima para receber e conectar setores | Recompõe sua linha e pressiona por proximidade |
| Ponta | Dá largura ou faz diagonal pelo seu lado | Fecha linha de passe e acompanha o avanço adversário |
| Centroavante | Ataca profundidade e oferece referência central | Orienta a primeira pressão |

- **MOV-01** Modele a cena por fases discretas, com interpolação visual entre alvos. Estabeleça área de atuação por vaga, limites do campo e distância mínima entre peças. A posse desloca o bloco, com ajuste lateral em direção à bola. Todos os atletas participam da movimentação, incluindo os distantes da ação. Exceções à zona-base ocorrem em uma corrida envolvida no lance ou em posicionamento de bola parada.
- **MOV-02** O motor atual resolve blocos de 15 minutos. A apresentação pode detalhar visualmente esses blocos com sequência leve e determinística. A camada visual consome placar, eventos, equipe e IDs do motor. Ela não interfere em probabilidades, desgaste, arbitragem, gols, classificação ou contadores.
- **MOV-03** Em jogo corrido, vincule a bola a portador, passe, interceptação ou chute visualmente legíveis e mantenha coerência entre posse, equipe, direção e alvo. Use ID de jogador do lance quando houver. Em falta de ID, use a equipe e a vaga plausível para a cena, sem publicar nome de autor inferido.
- **EVT-01** Consuma gols, chances/defesas e pênaltis do motor. Se falta ou escanteio não existir de forma individual no HEAD, acrescente uma projeção visual determinística coerente com as estatísticas ou com um desfecho compatível de jogada, como defesa desviada que sai pela linha de fundo. Mantenha essa projeção identificável e evite contar duas vezes o mesmo evento. Use uma representação de fallback sem coordenadas precisas para dados antigos.
- **EVT-02** Faça a fila respeitar minuto, sequência e identidade do evento. Em um mesmo bloco, preserve a ordem da cobrança de pênalti e do resultado, e transições de cada gol. Priorize gols e pênaltis sem eliminar a leitura de outros lances do feed. Preveja destaques aos 45 e 90 minutos e evite saltar diretamente para intervalo ou resultado antes de mostrar um gol já calculado. O comando de pular encerra a apresentação imediatamente e usa o resultado oficial.
- **EVT-03** O placar mostrado reflete a sequência visual em reprodução e converge ao estado oficial no fim da fila, ao pular e ao retomar um save. Congele fila, apresentação e animação em pausa. Trate 1× e 2× como ritmo de exibição, com janela legível para gol e pênalti. Cancele agendamentos ao sair, pular ou trocar de sessão.

## Camisa fixa do elenco

- **NUM-01** Persista o número no vínculo atleta–clube da carreira. Deve ser inteiro positivo e único no conjunto do elenco ativo do clube, incluindo reservas e base disponíveis para escalação. Um mesmo número pode existir em clubes diferentes. Não derive a camisa da vaga, posição, ordem do elenco ou overall.
- **NUM-02** Na criação ou migração, preserve atribuições válidas já persistidas. Onde não houver atribuição, aceite números de origem disponíveis e válidos sem colisão. Para empates e lacunas, ordene de forma estável pelo ID persistente e atribua o menor número livre. Reserve os números de origem elegíveis antes de preencher lacunas. Use 1 a 99 como faixa preferencial e estenda de forma consistente se um elenco excepcional exceder a faixa. Aplique a operação de modo idempotente, sem apagar ou renumerar incumbentes ao adicionar atletas.
- **NUM-03** Mantenha o número ao alternar entre titular, reserva e base no mesmo clube, além de trocas de formação, partidas e temporadas no mesmo vínculo. Determine o número ao entrar efetivamente no elenco do clube por transferência, empréstimo ou promoção, conforme o ciclo de vida do atleta. No retorno de empréstimo, priorize a camisa anterior no clube se estiver livre. Atribua uma nova se ela tiver sido ocupada. A saída libera o número após efetivação. Um atleta emprestado ao adversário tem o número daquele vínculo no match.
- **NUM-04** Atribua números para elencos CPU, incluindo atletas da base convocados sob demanda. Faça isso no contexto do elenco ou vínculo antes de publicar peças. Numeração calculada apenas a partir dos 11 titulares varia com a escalação e viola o requisito.
- **NUM-05** Integre novos campos ao ciclo oficial de save, migração e checkpoint. Use o controle de versão/conflito existente e valide no save oficial junto à alteração de elenco. Offline e retomada não devem criar duplicatas. Se um snapshot antigo ou incompleto não permitir atribuição confiável, mostre um marcador neutro temporário e não invente número por posição.

## Pontos de partida no repositório

| Área | Arquivos observados na referência | O que revisar |
|---|---|---|
| UI ao vivo | `carreira-v2/src/screens/Match.tsx`, `MatchAdjust.tsx`, `match.css` | Posicionar campo, controles, fila e leitura da partida |
| Tipos e domínio | `carreira-v2/src/adapters/match.ts`, `domain/match.ts`, `domain/lineup.ts` | Contrato bilateral, formações e resolução de eventos |
| Elenco e save | `carreira-v2/src/screens/Squad.tsx`, `domain/types.ts`, `adapters/gateways.ts`, `public/js/motor/carga.js`, `virada.js`, `clube.js`, `estado.js` | Persistência, fluxos de entrada e saída, dados antigos e ficha |
| Motor ao vivo | `public/js/motor/aovivo.js`, `jogo.js`, `partida.js`, `fechamento.js`, `posjogo.js`, `carga.js` | Blocos, checkpoint, projeção CPU, amistoso/copas e eventos |
| Publicação | `carreira-v2/vite.config.ts`, `.github/workflows/testes.yml` | Build versionado e verificações existentes |

Preserve o caminho rápido de simulação e CPU fora da partida acompanhada. Monte somente os elementos visuais necessários para o jogo aberto. Atualize posições sem reconstruir a lista de lances a cada quadro e use transições no compositor quando fizer sentido.
