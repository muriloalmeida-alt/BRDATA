# Produto e design · Telas e interação

## Requisitos de interface

- **UI-01** Preserve o header vigente do TL Manager e os componentes de marca. Use navy escuro, lima para o time do treinador e azul-claro para o adversário. Mantenha essa relação quando o treinador for visitante. Mostre as formações ao lado das cores ou nomes correspondentes.
- **UI-02** Coloque abaixo do placar a área principal da partida. Use campo vertical, vista superior, linhas regulamentares simplificadas, faixas discretas de gramado, traves nos extremos, bola contrastante e peças redondas. Faça o campo ocupar a maior parte da primeira dobra útil. Priorize a ação em 390 × 844 CSS px, com fallback de rolagem em telas menores e sem rolagem horizontal.
- **UI-03** Uma peça por atleta em campo. A camisa fica no centro da peça com dígitos legíveis. Goleiros se distinguem por aro ou acabamento, mantendo a cor do time. Disponibilize nome, camisa e função no texto acessível. A bola é menor e visualmente distinta.
- **UI-04** Preserve placar, minuto, pausa, velocidade, tática e acesso a lances. Mantenha os controles essenciais acessíveis durante a reprodução, respeitando safe areas no Safari iOS. Sem modal de destaque por cima do campo em cada gol. Ações existentes da pausa, substituição, tática, intervalo e pular para o fim continuam operáveis.
- **UI-05** Destaques usam texto curto e contraste além da cor. Sem rastro permanente. Sem anunciar toda posição ao leitor de tela. Em movimento reduzido, use estados estáticos por lance e transições discretas, mantendo placar, texto e controles.
- **UI-06** Mostre o número no elenco, na ficha e nas vistas de escalação e substituição quando couber, com rótulo claro. Preserve a leitura do overall como atributo independente. Considere toque ou foco na peça para identificação sem abrir um modal.

## O que se vê em cada estado

| Estado | Posição e sinal no campo | Transição |
|---|---|---|
| Saída de bola e reinício | Bola no centro, cada time no seu lado, com as linhas da formação reconhecíveis | Primeiros deslocamentos saem das posições-base |
| Jogo corrido | Todos ajustam altura, largura e cobertura em função da bola, da posse e da posição | Interpolação suave com trajetórias curtas |
| Ataque perigoso | Destaque âmbar no atleta envolvido, com deslocamento dos companheiros, reação da defesa e rastro curto da bola | Animação segue passe, defesa ou finalização conforme o evento |
| Falta | Bola no ponto da infração e cobrador em posição. Em cobrança direta próxima da área, forme barreira entre bola e gol | Retoma após a cobrança |
| Escanteio | Bola no arco do lado correto, cobrador na bandeira, defesa e ataque ocupando a área e jogadores de cobertura atrás | Rastro do cruzamento aparece após a batida |
| Pênalti | Bola na marca. Cobrador no ponto de aproximação, goleiro sobre a linha e demais fora da área e da meia-lua | Exiba resultado da cobrança conforme o motor |
| Gol | Bola cruza a linha, rede recebe brilho breve, aviso **GOL!** aparece perto da meta e o placar muda em sincronia com a apresentação | Curta celebração, retorno ao centro |
| Pausa ou intervalo | Congele a cena e o relógio visual. Ao confirmar substituição ou tática, redesenhe para refletir o novo estado | Retomada parte do estado atual, sem refazer um lance consumido |

## Pranchas de referência

- [Jogo em andamento, ataque perigoso e gol](apoio/01_jogo_ataque_gol.png)
- [Falta, escanteio e pênalti](apoio/02_bolas_paradas.png)

As imagens são referências de hierarquia, acabamento, composição e destaque. Há peças repetidas ou ausentes e agrupamentos ilustrativos nas pranchas. O jogo deve renderizar exatamente o estado do motor, com 11 por lado no início e com as vagas corretas.
