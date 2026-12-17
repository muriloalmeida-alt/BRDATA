# Roteiro de aceite

Executar em carreira nova e existente. Registrar revisão, cenário, dispositivo, evidência, resultado e falhas. Marcar apenas após execução. Os números dos exemplos servem como dados de teste.

- [ ] R01 Sem eventos críticos, tocar Avançar uma vez leva ao pré-jogo. Consultar uma data não modifica o save. Exercitar as quatro modalidades de avanço, virada de mês, ano e temporada.
- [ ] R01 Em 13/01, há duas propostas pelo mesmo jogador com limite em 14/01 às 18h e jogo em 17/01. Avançar até a partida pausa antes do prazo. Adiar mantém lembrete. Resolver permite avançar sem perder outro compromisso simultâneo.
- [ ] R02 Abrir o sino não resolve decisões. Com 33 fatos, manter os limites iniciais, agrupar contratos e permitir abrir todos no histórico. Confirmar que fatos sem ação não barram o avanço.
- [ ] R02/R04 Aceitar entre clubes e receber recusa salarial atualiza a mesma história. O vínculo permanece, o caixa não recebe venda, a reserva é liberada e a notícia não reaparece como pendente.
- [ ] R03 Abrir atletas diferentes da busca, notícias e escalação. Verificar identidade, ações por vínculo, ausência de foto, dados ocultos, comparação e retorno à posição anterior. Validar atributos específicos de goleiro.
- [ ] R04 Oferecer R$ 15 mi à vista e R$ 10 mi em 12 parcelas. Garantido de R$ 25 mi, máximo em dinheiro de R$ 28 mi com bônus de 2 e 1 mi. Revenda de 10% separada. A soma das parcelas fecha até o centavo.
- [ ] R04 Comparar Remo por R$ 9,5 mi parcelados e Goiás por R$ 9 mi à vista. Distinguir maior valor e liquidez. Adicionar terceiro clube. Negociar com Goiás mantém Renan Viana. Cancelar antes da confirmação preserva propostas e saldo.
- [ ] R04 Validar falta de verba, janela fechada, desistência, troca recusada, proposta sigilosa e duas confirmações simultâneas. Confirmar uma única transferência e um único lançamento por obrigação.
- [ ] R04 Empréstimo 60/40 válido, 60/50 inválido. Testar retorno, opção recusada e obrigação cumprida. Validar regras equivalentes para CPU.
- [ ] R05 Delegar treino com dois titulares cansados. Editar apenas um. Reabrir a carreira e verificar exceção, descanso, progressão e ausência de carga duplicada.
- [ ] R06 Conferir os mesmos IDs e números em 4-3-3, 3-2-5 e 4-1-4-1. Conferir as duas equipes em transições, substituições, expulsão e bola parada. Restaurar plano e testar automação.
- [ ] R07 Trocar de competição com regras diferentes. Detectar atleta inelegível e corrigir. Aplicar e desfazer recomendação. Finalizar jogo e conferir placar, tabela, notícia, recuperação e registro único ao recarregar.
- [ ] R08 Buscar homônimos, atleta de segunda divisão ativa e clube sem transferências. Verificar escudo, filtros, histórico, privacidade, resultados das ligas ativas e navegação de volta.
- [ ] R09 Prometer minutos, simular cumprimento e quebra em cenários separados. Conferir efeito único no prazo, histórico, moral e repercussão. Pular entrevista opcional deve permitir seguir.
- [ ] R10 Capturar as 24 telas a 390 × 844. Comparar com PNGs. Revisar Safari no iPhone e PWA nas larguras 360, 390 e 430, áreas seguras, nomes longos, contraste, foco, teclado e carregamento offline de fontes. Não declarar teste em aparelho físico usando apenas emulação.
- [ ] Integração: migrar save anterior, interromper avanço e reabrir. Conferir partidas, compromissos, finanças, recompensas e reversibilidade. Repetir a semana manual e rapidamente nas mesmas condições.
- [ ] Desempenho: medir antes e depois com uma liga e com todas as ligas suportadas. Registrar tempo de avanço de 7 e 30 dias, abertura da Home, tamanho do save e responsividade. Investigar regressões antes de liberar.

## Evidência de conclusão

Para cada R01–R10, entregar situação, alterações, testes executados, capturas e riscos restantes. Separar funcional, parcial, apenas visual e não testado. Anexar instruções de reversão e registrar pendências nos documentos vivos do repositório.
