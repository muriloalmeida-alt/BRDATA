# QA · Critérios de aceite e roteiro

| ID | Validação | Resultado esperado |
|---|---|---|
| QA-01 | Iniciar jogo com 4-2-3-1 contra CPU em 4-3-3, como mandante e como visitante | 22 peças únicas; 2 volantes atrás de 3 meias; pontas abertos na CPU; orientação e lado corretos |
| QA-02 | Abrir 3-5-2 e depois alterar para 4-3-3 no intervalo | Linhas assumem o desenho de cada esquema e a camisa permanece vinculada ao atleta |
| QA-03 | Substituir camisa 9 por camisa 23; repetir numa troca da CPU | A peça antiga sai. A camisa 23 aparece uma vez, na vaga atual, e as demais permanecem |
| QA-04 | Expulsar uma peça no meio da linha e retomar de checkpoint | 10 peças do lado expulso, 11 do outro; posições vizinhas e camisas coerentes após retomada |
| QA-05 | Observar posse nos dois corredores e inversão de jogo | Os dois blocos reagem; alas, centrais, volantes e goleiros mantêm comportamento coerente com a vaga |
| QA-06 | Reproduzir ataque, falta, escanteio, pênalti convertido, pênalti perdido e gol comum | Cada evento tem cadeia visual e equipe correta. Gol e placar entram em sincronia. Pênalti perdido não altera o placar |
| QA-07 | Produzir dois gols no mesmo bloco e um aos 90 minutos; pausar no meio e testar 2× e pular | Ordem e placar corretos, sem duplicação ou temporizador órfão; pular chega ao resultado oficial |
| QA-08 | Abrir save antigo, salvar, reabrir e reordenar o elenco | Migração determinística, camisas únicas e estáveis por ID |
| QA-09 | Contratar atleta com camisa ocupada e retornar emprestado | Incumbentes preservam camisas; recém-chegado recebe número livre; retorno recupera camisa anterior quando livre |
| QA-10 | Abrir partida após troca de temporada e incluir base convocada pela CPU | Numeração permanece nos vínculos ativos; convocado recebe número distinto das demais peças |
| QA-11 | Exercitar Liga, amistoso, Copa do Brasil e continental | Campo aparece por todas as entradas válidas e preserva substituições, tática, avanço e resultado |
| QA-12 | Safari iOS e viewport estreito de 320–390 px, incluindo texto ampliado e movimento reduzido | Campo sem rolagem horizontal; placar e números legíveis; ações dentro da área segura; versão estática usável |
| QA-13 | Comparar simulação e save com e sem apresentação em fixture de RNG controlado | Placar, pontos, métricas oficiais e consequências coincidem. Nenhum timer ou render contínuo em segundo plano |
| QA-14 | Testar alterações sucessivas no elenco, recarga offline e gravação concorrente | Sem duplicatas; segue a política de conflito do save vigente; números não pulam de atleta após retry |

## Evidências para a revisão do PR

- Capturas mobile do início 11 × 11, de um gol no campo e de uma bola parada.
- Evidência de que dois esquemas diferentes produzem geometrias diferentes com os mesmos números por atleta.
- Evidência de substituição ou expulsão refletida no campo e na revisão da escalação.
- Resultado de `npm test` e `npm run build` em `carreira-v2`, checagem do bundle versionado e suítes de motor relacionadas a partida, escalação e saves. Prefira casos puros e determinísticos. Um único teste ponta a ponta pode exercitar início, pausa, troca e resultado, reutilizando a infraestrutura atual.
- Conferência de que o ritmo atual de simulação rápida e os fluxos de pós-jogo continuam dentro das métricas existentes. Registre dispositivo ou navegador e compare o tempo mediano de simulação sem apresentação antes e depois com o mesmo cenário.

Os casos abaixo do arquivo JSON são dados de QA, com IDs fictícios. Ajuste as fixtures à convenção do repositório e mantenha as expectativas observáveis.
