# TL Manager — Revisão estrutural do motor econômico
**Handoff de desenvolvimento para Claude | 21/12/2026 | Prioridade P0**

## 0. Instrução ao desenvolvedor
Implemente esta evolução no TL Manager, no projeto BRDATA/Touchline. O objetivo é tornar o mercado de jogadores acessível a todos os perfis de clubes, sem inflar artificialmente a economia. Não implemente um novo jogo nem substitua o motor de maneira indiscriminada. Preserve os fluxos, identidade visual Touchline, componentes, design system, header e padrões mobile-first existentes.

Antes de alterar código, inventarie as regras e modelos atuais: criação de carreira, clubes e ligas, moedas, contratos, orçamento, salários, avaliação de atletas, empréstimos, agentes livres, transferências, eventos de partida, calendário, simulação CPU, persistência, APIs e telas. Identifique por que mesmo empréstimos e agentes livres estão sendo recusados; procure principalmente dupla contagem salarial, valores anuais tratados como mensais, problemas de moeda, arredondamento e confusão entre orçamento de compra e caixa. Registre exemplos reais reproduzíveis e a correção de cada causa. Reutilize estruturas existentes quando compatíveis. Os nomes de tabelas e serviços abaixo são conceituais, não pressupõem arquitetura ou tecnologia já presente.

**Princípio inegociável:** clubes pequenos devem ter alternativas reais de contratação, não direito a qualquer jogador. A dificuldade deve decorrer de negociação, concorrência, atratividade e gestão, jamais de um bloqueio econômico sistêmico. CPU e humano seguem o mesmo motor.

## 1. Escopo e ordem de entrega

| Etapa | Prioridade | Entrega | Dependência |
|---|---|---|---|
| E0 | P0 | Diagnóstico e fixtures de regressão | Nenhuma |
| E1 | P0 | Unidades, caixa, razão financeiro, projeção, orçamentos | E0 |
| E2 | P0 | Inicialização equilibrada, salários, preços e mercado | E1 |
| E3 | P0 | Compra, parcelamento, empréstimo, agente livre e renovação | E1–E2 |
| E4 | P0 | Planejamento financeiro e IA de mercado | E3 |
| E5 | P1 | Diretoria, redistribuição, interface, feedback | E1–E4 |
| E6 | P0 | Migração de saves, auditoria, simulação e QA | E1–E5 |

Não publicar em produção sem aprovação dos testes P0. Trocas de jogadores e cláusulas elaboradas são P1; se ainda não disponíveis, concluir primeiro as modalidades essenciais. Compatibilidade com todas as ligas ativas e competições existentes é P0.

## 2. Modelo de domínio financeiro

Separar fluxo financeiro de restrições orçamentárias. Persistir em moeda inteira de menor unidade (centavos ou equivalente), com código ISO da moeda; conversão explícita e determinística quando houver transferência internacional. Não utilizar float para valores monetários. Definir convenção mensal/anual e vencimento explícito de cada responsabilidade.

| Informação | Definição |
|---|---|
| Caixa | Saldo líquido efetivo em conta; varia exclusivamente por lançamentos |
| Orçamento de transferências disponível | Autorização da diretoria para comprometer gastos de aquisição; não é dinheiro adicional |
| Limite salarial mensal | Despesa salarial máxima autorizada pela diretoria |
| Folha comprometida mensal | Salários ativos, parcelas salariais de empréstimos, reajustes vigentes e custo de pessoal relevante, sem duplicação |
| Margem salarial mensal | Limite salarial menos folha comprometida (pode ficar negativa) |
| Contas a receber/pagar | Obrigações e direitos com valor, origem, moeda, vencimento e status |
| Orçamento de aquisição comprometido | Gastos aprovados conforme política do clube, incluindo parcelas futuras pertinentes |
| Caixa projetado | Caixa futuro após entradas e saídas previstas |
| Reserva operacional | Piso de caixa para financiar despesas essenciais |
| Patrimônio/dívidas | Visão econômica de obrigações e ativos, separada de disponibilidade de caixa |

Estruturas conceituais: FinanceAccount, LedgerEntry, FinancialCommitment, ClubBudget, Forecast, RevenueContract, TransferAgreement, WageAllocation e FinancePolicy. Identificador único para evento financeiro, save, clube, data e chave de idempotência. Lançamentos precisam ter categoria, sinal, valor, moeda, origem, data de competência e data de liquidação. Compromisso e pagamento são etapas diferentes: não baixar caixa ao criar obrigação futura; liquidar somente no vencimento. Não sobrescrever silenciosamente saldo; reconciliação = saldo inicial + entradas − saídas.

## 3. Receitas, despesas e calendário

Integrar ao calendário simulado do jogo, não à data real do servidor. Processar cada dia/evento uma única vez, mesmo em avanço acelerado.

Receitas:
- Direitos de transmissão, patrocínios e sócios: cronograma contratual mensal, inicial ou específico.
- Bilheteria: por jogo oficial em casa, multiplicando público pagante por ticket médio líquido. Limitar pela capacidade, demanda e política de preços; não creditar em jogos fora, salvo divisão de receita prevista.
- Licenciamento: previsões conservadoras por porte/reputação.
- Premiações: somente por desempenho efetivamente alcançado, conforme regulamento e vencimento.
- Venda/empréstimo: entrada e parcelas efetivamente recebidas da contraparte, com taxas, mecanismo de solidariedade e comissões quando modelados.
- Aportes/financiamento: apenas se previstos, condicionados, registrados e limitados; nunca como ajuste automático mensal.

Despesas:
- Salários de jogadores e staff: datas de pagamento definidas e proporcionais ao período de contrato.
- Operação, manutenção, viagens, logística e custos de partida: recorrência calibrada ao clube.
- Compras, taxa de empréstimo, luvas, comissão, bônus atingidos, rescisões e dívidas: compromissos com cronograma explícito.
- Reajustes, vencimentos e encerramento: atualizar folha e agenda sem criar retroativos indevidos.

Evitar contabilizar receitas já recebidas na projeção futura, pagar salário integral e parcela de empréstimo simultaneamente, ou registrar a mesma premiação em mais de um evento.

## 4. Inicialização, distribuição e matriz de clubes

Ao criar carreira, inicializar caixa, orçamento e receita com base em divisão/país, porte, reputação, capacidade e ocupação média do estádio, elenco, dívidas, patrocínios, regras da competição e histórico disponível. Se faltarem dados, utilizar tabela calibrável por liga/perfil; não imputar automaticamente valores de clubes grandes a clubes menores.

Distribuição de referência para orçamento anual previsto (não somar ao caixa nem creditar 100% imediatamente):
- folha: 55%; operação: 20%; aquisições: 15%; margem de segurança: 10%.
- Faixas iniciais sugeridas: folha 45–65%; operação 15–25%; aquisições 5–20%; segurança 5–15%. Escolher combinação coerente com o total, ajustar compromissos existentes e evitar aplicar simultaneamente extremos que somem mais de 100%.

Configurar política de reserva: inicialmente 1 a 3 meses de despesas essenciais, conforme perfil/risco, parametrizável. Se clube já estiver abaixo do piso, preservar dificuldades realistas; permitir ofertas sem taxa que sejam sustentáveis ou reduzam custo total, respeitando pagamentos imediatos, e encaminhar recuperação prevista em política. Não exigir que o clube recupere integralmente a reserva no mesmo dia para realizar uma operação neutra ou benéfica.

| Perfil | Mercado prioritário e comportamento |
|---|---|
| Elite mundial | Titulares de alto nível, jovens de destaque, compras definitivas |
| Potência nacional | Titulares, promessas, combinações à vista e parceladas |
| Médio | Compras pontuais, parcelas, agentes livres e empréstimos |
| Pequeno | Jovens, agentes livres acessíveis, empréstimos sem taxa ou salário compartilhado |
| Semiprofissional | Atletas locais, base, contratos reduzidos e compatíveis com regras da divisão |

Validar que cada oferta plausível tenha pelo menos um conjunto de candidatos acessíveis. Ajustar distribuição inicial, preços e folha conjuntamente; não criar crédito fictício para compensar erro de precificação.

## 5. Motor de capacidade financeira e autorização

Toda alteração relevante, inclusive renovação e rescisão, deve chamar o mesmo serviço de validação para humano e CPU. As fórmulas são conceituais:

    margem_salarial = limite_salarial - folha_comprometida
    caixa_projetado(t) = caixa_atual
                      + soma(receitas_liquidas_com_vencimento_ate_t)
                      - soma(despesas_com_vencimento_ate_t)
    impacto_caixa_oferta(t) = entradas_incrementais(t) - saidas_incrementais(t)
    caixa_pos_oferta(t) = caixa_projetado(t) + impacto_caixa_oferta(t)
    custo_aquisicao = taxa + parcelas + luvas + comissoes + custos_obrigatorios
    custo_total_contrato = custo_aquisicao + salarios + adicionais_garantidos

A projeção deve cobrir pelo menos 12 meses e considerar todos os compromissos até o último vencimento para operações de prazo maior. Usar cronograma por datas de pagamento para detectar falta de liquidez dentro do mês. Considerar receitas contratuais e estimativas conservadoras de operação (desconto de risco configurável). Não financiar compras com vendas ou premiações ainda não concretizadas. Incluir cenários base e adverso.

Algoritmo:
1. Validar identidade, elegibilidade, janela, disponibilidade do jogador, inscrições, regulamentos, tamanho/necessidade do elenco e contrato.
2. Calcular taxa, entrada, parcelas, salário, divisão salarial, luvas, comissões e extras garantidos; incluir bônus condicionais num cenário de risco, sem contabilizar como dívida realizada.
3. Comparar custos pertinentes de aquisição ao orçamento disponível segundo política da diretoria. Taxa zero deve consumir zero desse componente; luvas/comissões têm alocação explícita no orçamento apropriado e continuam sendo despesas reais.
4. Projetar a folha por mês durante contrato, incluindo a saída de atletas somente se já confirmada ou parte atômica da operação.
5. Projetar caixa com vencimentos e alterações de operação; validar pagamento imediato e valores futuros. Nunca aprovar com saldo projetado negativo, exceto limite de financiamento já contratado e explicitamente modelado.
6. Aplicar reserva operacional: se a base estiver abaixo do piso, aceitar apenas operação sustentável que não agrave esse déficit de segurança, incluindo em datas críticas.
7. Verificar limites de salário, endividamento e comprometimento de transferências futuras; se necessário encaminhar redistribuição legítima à diretoria.
8. Retornar decisão estruturada, resumo financeiro, motivo de recusa e alternativas factíveis.
9. Na aceitação final, revalidar estado atualizado e executar transação atômica (jogador, contrato, registro, obrigações, orçamentos e caixas envolvidos). Proteger contra dupla contratação e repetição da requisição.

O orçamento não pode ser confundido com caixa. É proibido exigir orçamento de taxas positivo para transferência de taxa zero. Também é proibido considerar custo total do contrato como saída imediata de caixa quando o pagamento é futuro.

Retornos sugeridos: APPROVED, INSUFFICIENT_IMMEDIATE_CASH, TRANSFER_BUDGET_EXCEEDED, WAGE_LIMIT_EXCEEDED, FUTURE_LIQUIDITY_RISK, RESERVE_RISK, REGULATORY_RESTRICTION, PLAYER_OR_CLUB_REJECTED, BOARD_APPROVAL_REQUIRED, STALE_OFFER. Traduzir cada motivo para português claro; não expor código técnico ao jogador.

## 6. Modalidades de mercado

| Modalidade | Regras |
|---|---|
| Compra à vista | Taxa e custos imediatos liquidados; salários futuros agendados |
| Compra parcelada | Entrada + parcelas explícitas, duração e limite negociáveis; vendedor recebe conforme vencimento, com risco e compromisso persistidos |
| Empréstimo sem taxa | Taxa = zero; salário compartilhável; conferir somente compromissos efetivos e regras esportivas |
| Empréstimo com taxa | Taxa inicial ou parcelada, salário compartilhado, data de retorno |
| Agente livre | Nenhuma taxa ao clube anterior; luvas e comissões podem existir ou ser zero; avaliar salários e liquidez |
| Empréstimo com opção | Opção facultativa não é dívida realizada antes de exercício; mostrar exposição potencial e revalidar no exercício |
| Empréstimo com obrigação | Incluir compra obrigatória na projeção desde contrato conforme condições |
| Renovação | Comparar saldo futuro do contrato antigo com novo, sem dupla cobrança |
| Troca (P1) | Operação atômica envolvendo jogadores elegíveis, valores líquidos, salários e eventuais parcelas |

Em empréstimos, permitir salário compartilhado de 0% a 100% entre os clubes (soma obrigatória = 100%); não fixar 20% como direito automático. Aceitação depende de tempo de jogo, desenvolvimento, disponibilidade, economia do cedente e reputação. Clube cedente pode aceitar empréstimo a custo zero quando tiver benefício esportivo plausível.

Nas vendas, devolver ao orçamento somente a parcela autorizada pela diretoria, conforme política configurável (referência 30–80%, normalmente 50–70% dos recebimentos líquidos efetivamente liquidados). Não disponibilizar 100% de uma venda parcelada antes do recebimento sem autorização explícita e previsão de liquidez. Liberar margem salarial quando a saída se tornar efetiva, descontando salários residuais e rescisões.

## 7. Recalibrar salário, valor e pedidos do mercado

Não corrigir apenas o orçamento. Rever tabela de salários, pedidas e valores por grupo de idade, qualidade atual/potencial, posição, contrato restante, reputação, minutos, divisão, país e demanda. Usar pisos/faixas configuráveis calibrados em unidades consistentes. Jogador livre não tem taxa de compra, mas conserva expectativa salarial e possibilidade de luvas.

- Separar valor de mercado estimado de valor pedido e preço efetivo de transferência.
- Ajustar expectativa salarial por mercado e perfil do interessado, mas respeitar patamar plausível do atleta e sua situação; não reduzir tudo artificialmente para encaixar qualquer orçamento.
- Contratos curtos, excedentes do elenco, jovens sem minutos e atletas sem clube devem gerar oportunidades economicamente viáveis.
- Clubes de menor porte devem buscar titulares dentro da própria realidade; evitar que contratem sem esforço titulares essenciais da elite.
- Não aumentar automaticamente preços porque clubes receberam novos orçamentos.
- Recalibrar por índices salariais/receitas entre países e ligas, não por multiplicador global.
- Evolução intertemporadas controlada por parâmetros de receita, oferta/demanda, desempenho e inflação simulada; evitar crescimento exponencial sem fundamento.

## 8. CPU: mesma economia e estratégia sustentável

IA usa o serviço de autorização idêntico ao humano. Planejar por necessidade de posição, idade, potencial, desempenho, adequação tática, salário, custo total e janela.

Sequência: diagnosticar lacunas -> ordenar candidatos viáveis -> decidir modalidade -> negociar -> executar -> reavaliar elenco e liquidez. Quando o orçamento estiver restrito: priorizar base, agentes livres, empréstimos com divisão salarial e vendas de excedentes. Negociar valores dentro de faixas plausíveis; rejeitar ofertas que prejudiquem elenco ou caixa. Preservar a configuração de escalação, inscrições e profundidade já definida no jogo (incluindo reserva de goleiro quando aplicável). Não vender titulares apenas para acumular caixa.

Evitar loops de compra/venda sem benefício, empréstimos circulares, contratações duplicadas, contratações de jogadores sem necessidade e operações repetidas entre os mesmos clubes. Não utilizar bypass financeiro para CPU. Cachear projeção por versão de estado financeiro do clube e invalidar em eventos relevantes; não recalcular toda a liga a cada clique. Simular apenas clubes ativos conforme arquitetura existente, preservando disponibilidade de mercado configurada pelo onboarding.

## 9. Diretoria, interface e experiência

Reutilizar os componentes e navegação existentes. Não criar painéis redundantes ou transformar o jogo em um relatório financeiro.

Tela de finanças:
- Primeira dobra: caixa atual, saldo de transferências, margem salarial mensal e próxima obrigação relevante.
- Receitas/despesas do mês, projeção dos próximos meses e compromissos com vencimento.
- Ação de redistribuição de recursos livres entre compras e folha, com limite realmente calculado.
- Informação sobre risco e situação financeira; acesso a detalhes sem poluir a home.

Exemplo de redistribuição: recursos livres autorizáveis de R$ 3 milhões nos próximos 12 meses, 40% para compras (R$ 1,2 mi) e 60% para folha (R$ 150 mil/mês), desde que o fluxo por vencimento suporte ambos. Aumento salarial de longo prazo deve considerar todo o prazo dos contratos; não tratar caixa futuro como autorização permanente.

Na tela de negociação, mostrar preço/entrada/parcelas, taxa, luvas, salário mensal, participação salarial e impacto no caixa/margem, antes do botão final. Se indisponível: explicar exatamente o motivo, sem mensagens genéricas, e oferecer ações possíveis (reduzir salário, renegociar parcelas/luvas, solicitar verba, buscar empréstimo). Não prometer aprovação de alternativas ainda não aceitas. Filtros de busca: faixa de preço/salário, livre, empréstimo e opções compatíveis com orçamento. Para decisões sem impacto irreversível, respeitar padrão de ação direta existente.

No celular: valores legíveis, unidades exibidas (mês/ano), sem quebra de layout, sem tabelas horizontais obrigatórias para informação crítica. Usar padrão visual e tipografia Touchline já existentes.

## 10. Virada de temporada e persistência

Preservar saldo, contratos, ativos, parcelas, dívidas e obrigações. Não resetar caixa ou conceder nova verba sem lastro. Atualizar previsões de receitas e orçamento da próxima temporada por resultados, divisão, contratos, tamanho do elenco, endividamento e política de retenção. Promoções aumentam capacidade conforme receitas reais previstas; rebaixamentos exigem redução progressiva de folha, sem apagar dívidas. Premiações ganhas entram uma vez; títulos não geram múltiplos créditos.

Migração:
1. Backup e inventário de saves e versões do esquema.
2. Conversão de moeda/unidade verificada, preservando contratos e histórico. Reconstruir agenda de compromissos a partir dos registros existentes, distinguindo pagos de pendentes.
3. Preservar o caixa verificado e evitar duplicação. Quando necessário, registrar ajuste contábil único, documentado e rastreável, somente com base em erro confirmado. Se existir ambiguidade de saldo não reconstruível, sinalizar para decisão e não inventar crédito.
4. Recalcular limites disponíveis com as novas políticas sem reescrever saldo ou contratos. Para saves legados bloqueados, avaliar recuperação via reorçamento, empréstimos sem taxa, folha liberada e oportunidades de mercado; qualquer aporte excepcional precisa de regra de diretoria explícita, limitada e auditável.
5. Migração idempotente e versionada; rollback testado em ambiente de homologação. Não executar diretamente na produção.

## 11. Fixtures e exemplos executáveis de QA

Todos os números são ilustrativos em BRL. Configurar explicitamente folgas, reservas e demais restrições em cada teste. Para isolar um teste de mercado, assumir aceitação esportiva, janelas e registros válidos, salvo quando forem o objeto do teste.

### Fixture A — Clube médio
Caixa inicial R$ 5 milhões; receitas médias mensais R$ 2,4 mi; despesas médias R$ 1,9 mi, incluindo folha R$ 1,3 mi; limite salarial R$ 1,5 mi; orçamento de transferências R$ 1,5 mi; reserva R$ 1,9 mi. Se a distribuição for uniforme, saldo mensal +R$ 500 mil e caixa após 12 meses R$ 11 mi antes de novas operações.
- Compra à vista R$ 1 mi, salário R$ 50 mil/mês por 12 meses, sem outros custos: caixa imediato R$ 4 mi; margem salarial pós-operação R$ 150 mil/mês; orçamento de transferência residual R$ 500 mil; caixa no fim dos 12 meses R$ 9,4 mi; oferta aprovada.
- Compra parcelada R$ 1,2 mi, entrada R$ 300 mil e 9 parcelas de R$ 100 mil, salário R$ 30 mil/mês: caixa imediato R$ 4,7 mi; orçamento residual R$ 300 mil; caixa no fim de 12 meses R$ 9,44 mi, se todos os vencimentos estiverem nesse período.

### Fixture B — Clube pequeno sem orçamento de compra
Caixa inicial R$ 300 mil; receita recorrente R$ 160 mil/mês; despesa R$ 130 mil/mês, incluindo folha de R$ 90 mil; limite salarial R$ 110 mil; reserva R$ 130 mil; orçamento de taxas = zero.
- Empréstimo sem taxa com salário original R$ 40 mil/mês, clube pequeno paga 20% (R$ 8 mil) por 6 meses: aprovar; margem salarial passa a R$ 12 mil/mês; caixa imediato inalterado; cedente arca com R$ 32 mil/mês. Após 6 meses, caixa do pequeno R$ 432 mil; ainda respeita reserva.
- Agente livre salário R$ 10 mil/mês, sem luvas/comissão, contrato 12 meses: aprovar de forma independente; margem R$ 10 mil, caixa no fim de 12 meses R$ 540 mil. Não exigir orçamento de taxa.
- Agente livre salário R$ 25 mil/mês: reprovar por limite salarial; oferecer negociação compatível, sem prometer aceitação do jogador.
- Empréstimo com taxa R$ 50 mil: reprovar por orçamento de taxas zero, ainda que haja caixa. Taxa zero pode ser negociada.

### Fixture C — Clube com caixa alto, mas projeção negativa
Caixa R$ 2 milhões; receitas futuras insuficientes; parcela de dívida de R$ 1,9 mi no dia 30. Compra à vista R$ 300 mil inviabiliza o pagamento, mesmo com permissão orçamentária. Reprovar pela falta de liquidez futura; propor alternativa somente se projeção recalculada a validar.

### Fixture D — Clube abaixo da reserva
Caixa R$ 60 mil; piso R$ 100 mil; compromissos vencidos já tratados e previsão viável positiva. Uma troca/saída efetiva que diminua folha em R$ 10 mil/mês e não tenha desembolso deve ser elegível à análise/aceitação; oferta que agrava o déficit sem solução deve ser recusada. Não forçar aporte.

### Fixture E — Mudança de orçamento
Com R$ 3 mi livres autorizados para 12 meses, transferir 40% a compras e 60% a salários significa R$ 1,2 mi em transferências e R$ 150 mil/mês adicionais. Caixa não muda no ato. Simule datas de pagamento, risco e duração dos contratos antes de aprovar.

### Testes de integridade
- Compra/venda conciliadas entre clubes, preservando conservação monetária líquida de taxas explícitas.
- Empréstimo com divisão salarial somando 100%, encerramento antecipado e fim do período.
- Parcela futura não liquidada duas vezes; avanço dia a dia ou em lote produz mesmos lançamentos.
- Contrato expirado deixa de gerar salários; rescisão registra compensação uma única vez; renovação sem sobreposição indevida.
- Premiações, bilheteria e receitas nunca duplicadas; IVA/impostos/taxas somente quando modelados.
- Oferta simultânea, reenvio, erro durante conclusão e rollback sem caixa/contratos parcialmente atualizados.
- Compromisso de prazo maior que 12 meses validado até último vencimento.
- Moedas e conversões coerentes; arredondamento na menor unidade e nenhuma perda silenciosa.
- Projeção pessimista exclui receitas incertas e identifica falta de caixa.
- Mesma oferta/contexto produz mesmo resultado humano/CPU.
- Save antigo após migração preserva contratos e saldo apurado; migrar duas vezes não duplica dados.
- Nova carreira, virada de temporada, promoção, rebaixamento e janela de transferência validados.

## 12. Simulação de dez temporadas e métricas

Executar simulação determinística com sementes registradas, múltiplos saves e amostras por perfil/divisão/país, incluindo clubes de riqueza elevada e reduzida. Rodar testes curtos em CI e cenários longos offline/homologação (não em cada carregamento ou clique). Registrar tempo, consultas, memória e eventos.

Métricas obrigatórias por temporada/perfil:
- caixa inicial/final, pior saldo, períodos abaixo da reserva, inadimplência e dívida;
- receita e despesa por categoria, razão folha/receita e escala de preços/salários;
- propostas, aceitação/recusa e motivos; transferências efetivadas por modalidade, por divisão e por perfil;
- percentual de clubes com ao menos alternativas plausíveis financeiramente, inclusive com taxa zero;
- atividade de mercado, profundidade de elenco e distribuição de reputação/poder de compra;
- evolução do caixa e preços reais ao longo dos anos, geração/retirada de dinheiro por categoria;
- tempo de simulação e latência das principais ações de mercado frente à linha de base.

Metas iniciais de calibração (não resultados já comprovados):
- 100% dos fixtures financeiros e reconciliações aprovados; zero lançamentos duplicados, zero bypass CPU, zero contratos/caixas apagados por migração.
- 100% de novas carreiras no conjunto de teste com pelo menos uma alternativa plausível de agente livre ou empréstimo (se houver vagas e atletas elegíveis); clubes insolventes previstos pelo cenário podem ter restrições justificadas.
- Em cada amostra saudável de clube com necessidade de elenco e margem, pelo menos três candidatos plausíveis em uma janela, quando o universo de jogadores permitir; se não houver, revisar oferta de mercado e parâmetros.
- Clubes pequenos e médios fazem negócios proporcionais à sua necessidade; não exigir compras caras nem transferências sem motivo esportivo.
- Nenhuma dívida vencida silenciosamente, nenhuma inflação persistente sem lastro de receitas/atividade.
- Benchmark: sem deterioração material do tempo de avanço de dia e de mercado; investigar regressões superiores a 10% na mesma fixture, hardware e semente.
- Se as métricas falharem, identificar causa e recalibrar tabelas; não corrigir com subsídios ilimitados ou relaxamento exclusivo para humano/CPU.

## 13. Critérios de aceite e entrega ao PM

- [ ] Diagnóstico do bloqueio atual com exemplos e causas verificadas.
- [ ] Quatro indicadores financeiros independentes e reconciliados.
- [ ] Receita/despesa no calendário com idempotência.
- [ ] Compra, parcelamento, agentes livres e empréstimos operacionais em todos os perfis elegíveis.
- [ ] Taxa zero não depende de verba positiva; margem salarial e liquidez reais ainda são verificadas.
- [ ] Salários, valores de mercado e oferta de candidatos recalibrados.
- [ ] Validação compartilhada pelo humano e pela CPU.
- [ ] Diretoria redistribui orçamento sem gerar caixa fictício.
- [ ] Feedback de contratação transparente; layout mobile e design existente preservados.
- [ ] Saves novos e antigos, transições de temporada e migração validados em homologação.
- [ ] Relatórios da simulação de dez temporadas e benchmark comparativo disponíveis.
- [ ] Nenhuma regressão nas funcionalidades atuais do TL Manager.

Ao finalizar, entregar ao PM:
1. Resumo técnico de alterações e causas corrigidas, com módulos/arquivos e testes.
2. Tabela de parâmetros finais por liga/perfil e justificativas de balanceamento, destacando valores propostos versus medidos.
3. Relatório antes/depois com exemplos de clube pequeno, médio e grande, incluindo contratações de taxa zero e compra parcelada.
4. Evidências das simulações, dos critérios de aceite e dos testes de desempenho.
5. Plano de migração, rollout gradual e rollback. Não promover produção antes de homologação e revisão do PM.

**Observação:** este documento define requisitos e hipóteses iniciais de balanceamento, não certifica a arquitetura atual nem pressupõe dados já implementados. Validar no repositório antes de codificar. O objetivo é uma economia dinâmica, sustentável e divertida, sem atalhos financeiros artificiais.
