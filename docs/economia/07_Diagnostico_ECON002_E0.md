# ECON-002 · E0 — Diagnóstico do bloqueio do mercado

Diagnóstico do Claude em 21/12/2026, sobre o `main` em `7809afc` (v13.44.0).
O briefing do Murilo está em `06_Briefing_ECON002_Motor_Economico.md`.

Como medi: carreiras novas criadas sem navegador, pela ponte (`_sem_tela`),
com a economia v6, que é a atual. Usei o maior e o menor clube da Série A, da
Série B e da Série C. Em cada carreira testei 1.096 atletas dos outros clubes
como pedido de empréstimo, em cada percentual, e como agente livre. Joguei uma
temporada inteira com o menor clube da Série C (Ypiranga). Também passei os
fixtures A–E do briefing na avaliação atual (`economia.avaliarOperacao`). Os
scripts ficaram no scratchpad da sessão, fora do repositório.

## 1. O que já existe (não reconstruir)

A economia v6 já cobre boa parte do modelo do briefing:

- **Avaliação única para técnico e CPU** (`economia.avaliarOperacao`, chamada
  por `semana.capacidadeDoTecnico` e `estadoFinanceiroDaCpu`). Ela separa:
  - caixa livre (caixa menos 1 mês de despesas essenciais);
  - espaço de parcelas;
  - espaço na folha (teto menos folha menos compromissos);
  - orçamento de transferências da temporada (o gasto sai dele, e as vendas
    recebidas voltam);
  - projeção do caixa mês a mês por pelo menos 12 meses, com parcelas,
    recebíveis e obrigação de compra.
- **Motivos de recusa em português** (`MOTIVO_V5`), sem código técnico.
- **Modalidades**:
  - compra à vista;
  - compra parcelada (entrada mais até 24 meses);
  - empréstimo a 0%, 20–50% (desenvolvimento) e 50–100% (fora dos planos),
    com taxa só nos de fora dos planos;
  - opção e obrigação de compra;
  - agente livre (taxa zero, luvas de 2 salários e comissão de 1);
  - troca, revenda e renovação.
- **Receitas e despesas no calendário**:
  - por mês: cota de TV, patrocínio, folha e despesas operacionais;
  - por jogo em casa: bilheteria;
  - premiações, uma vez cada.
- **Base por clube** (receita, folha-base, orçamento) calibrada por liga e
  perfil (ECON-001, `01_Especificacao.md`).
- **O dinheiro do banco não conta para comprar** (BANCO-001).

## 2. O que foi medido

### 2.1 Na criação da carreira, o dinheiro não bloqueia

| Clube (posição na lista) | Caixa | Folha/mês | Teto/mês | Espaço na folha | Orçamento de transferências | Agentes livres que cabem* | Empréstimo a 0%: cabe no dinheiro |
|---|---|---|---|---|---|---|---|
| Série A, 1º | R$ 38,4 mi | R$ 7,95 mi | R$ 8,74 mi | R$ 795 mil | R$ 17,3 mi | 1.067 de 1.096 | 1.096 de 1.096 |
| Série A, 20º | R$ 32,8 mi | R$ 7,24 mi | R$ 7,97 mi | R$ 724 mil | R$ 14,8 mi | 1.052 | 1.096 |
| Série B, 1º | R$ 6,5 mi | R$ 1,72 mi | R$ 1,90 mi | R$ 173 mil | R$ 2,9 mi | 829 | 1.096 |
| Série C, 1º | R$ 2,8 mi | R$ 858 mil | R$ 944 mil | R$ 86 mil | R$ 1,27 mi | 810 | 1.096 |
| Série C, 20º | R$ 1,66 mi | R$ 599 mil | R$ 658 mil | R$ 59 mil | R$ 748 mil | 650 | 1.096 |

\* Supondo que o atleta estivesse livre, com o salário que ele pediria pela
regra atual.

A ordem "1º/20º" é a da lista de clubes da competição, não força nem
riqueza; por isso o 20º da Série A tem quase o mesmo dinheiro do 1º.

Nas carreiras novas da economia v6, o caixa, o orçamento e a projeção não
barram empréstimos nem agentes livres. As recusas por dinheiro vêm só do
espaço na folha.

### 2.2 Na temporada, o clube pequeno acumula caixa, mas o espaço na folha não cresce

Ypiranga (Série C, 20º), sem nenhuma contratação, 38 rodadas:

- o caixa foi de R$ 1,66 mi para R$ 3,34 mi (+101%);
- a folha ficou em R$ 599 mil/mês;
- o teto ficou em R$ 658 mil/mês, e o espaço na folha em R$ 59 mil/mês o ano
  todo;
- o orçamento de transferências ficou em R$ 748 mil, parado.

O dinheiro que sobra não vira capacidade de contratar.

### 2.3 Lançamentos do mês conferidos

Conferi o caixa contra os lançamentos rodada a rodada.

- **Lançamentos do mês** (TV, patrocínio, folha e despesas): batem com a
  variação do caixa, sem duplicação.
- **Bilheteria e premiação**: a minha leitura rodada a rodada não fecha a
  conta. Em três rodadas o caixa mudou por bilheteria ou premiação sem o
  lançamento no período lido. Isso parece efeito da forma como o script
  separa os lançamentos novos; não confirmei se é defeito do jogo.
- **Razão limitado a 60 lançamentos**: o razão (`financeLedger`) guarda só os
  60 mais recentes. Não dá para reconciliar uma temporada inteira (saldo
  inicial + entradas − saídas), que é o que o briefing pede.

## 3. As causas do bloqueio

| # | Causa | Evidência | Efeito para o técnico |
|---|---|---|---|
| C1 | **Teto da folha preso em +10% da folha atual.** Os clubes que gastam acima da faixa-alvo (39% da receita em folha-base, que é o caso da maioria nas Séries B e C) ficam com `teto = folha × 1,1` (`economia.tetoDaFolha`, `FOLGA_ABERTURA`). O teto só muda na virada. | §2.2: Ypiranga com R$ 59 mil/mês de espaço o ano todo, mesmo dobrando o caixa | É a única recusa por dinheiro medida. Clube pequeno não consegue pagar mais de um reforço modesto. |
| C2 | **Empréstimo de quem o clube põe "disponível" quase sempre é recusado.** O clube anuncia quem precisa de minutos (`precisaDeMinutos`) e depois recusa se o atleta não for titular ou rotação no destino (`avaliacaoEmprestimo`, "Ele precisa de minutos…"). | Dos disponíveis: 34 de 40 recusados na Série C e 25 de 34 na Série A (20º) | É a principal frustração: a tela mostra a lista, e o pedido volta "recusado". |
| C3 | **0% e desenvolvimento (20–40%) estreitos demais.** 0% só para jovem de até 21 anos, reserva lá e titular aqui. 20–40% só até 23 anos e quem não seria reserva aqui. | Série A (20º): a 0% passam 3 de 1.096; de 20% a 40%, 16. Série C: a 0%, 1. | Taxa zero quase não existe para clube pequeno, ao contrário do briefing (§6). |
| C4 | **Luvas e comissão do agente livre gastam o orçamento de transferências.** Com orçamento zero (ou esgotado), um agente livre sem taxa é recusado. | Fixture B2': R$ 10 mil de salário com 3 salários de luvas e comissão é recusado por "orcamento" | Contraria o briefing: "taxa zero consome zero desse componente". |
| C5 | **Nenhum agente livre na criação da carreira.** A lista começa vazia; aparecem 4 na 1ª rodada e 11 ou 12 na metade da temporada. Todos seriam reserva ou rotação. | §2.1, `livres: 0` | No começo, não há a alternativa "agente livre". |
| C6 | **Reserva operacional não pesa em operação sem desembolso.** Abaixo do piso, um agente livre que aumenta a folha é aprovado, porque a reserva só entra no pagamento imediato. | Fixture D2 | É o contrário do bloqueio: falta a trava do briefing (§5, passo 6). |
| C7 | **Duas checagens de teto no código.** O pedido de empréstimo e o agente livre checam o teto antigo (`finances.wageCap`) e depois a avaliação v6 (teto menos folha menos compromissos). Hoje dão o mesmo resultado, mas são duas regras para manter. | `ponte.pegarEmprestadoAgora`, `clube.contratarAgenteLivre` | Risco de divergência; não bloqueia hoje. |
| C8 | **Salário cobrado duas vezes (achado depois do E0).** "Ajustar teto com o caixa" (TETO-CAIXA) tira do caixa 12× o aumento do teto como "reserva", e os salários continuam saindo do caixa todo mês. Quem sobe o teto em R$ 10 mil/mês paga R$ 120 mil na hora e mais R$ 10 mil por mês por jogador contratado. | `financas.wageCapTrade`, ponte `ajustarTeto`, v2 `/financas/teto` | Dupla contagem salarial: o clube pequeno que usa o recurso fica sem caixa para contratar. |

Também procurei as causas que o briefing levantou como hipótese. Nenhuma
apareceu nas carreiras v6 medidas:

- **Salário anual tratado como mensal**: não aparece. Folha, teto e receita
  estão todos em base mensal.
- **Folha contada duas vezes no empréstimo**: não aparece. A parte do salário
  entra uma vez (`folhaPrometida` ou `folhaDosAcordos`).
- **Orçamento confundido com caixa**: os dois são separados.
- **Câmbio**: tudo vira R$ na entrada do catálogo (`texto.CAMBIO`), com um
  arredondamento só.

Fica um ponto em aberto: **saves antigos (economia de v1 a v4)** usam outra
regra (`economia.capacidadeDeCompra`, com a folha "por rodada" ÷ 4). Ainda
não medi.

## 4. Fixtures do briefing na regra atual

| Fixture | Resultado |
|---|---|
| A1 compra à vista R$ 1 mi + salário de R$ 50 mil | OK (aprovada) |
| A2 parcelada R$ 300 mil + 9 × R$ 100 mil | OK |
| B1 empréstimo sem taxa, pagando R$ 8 mil | OK |
| B2 agente livre de R$ 10 mil sem luvas | OK |
| B2' o mesmo, com as luvas e a comissão da regra atual | **FALHA** (C4) |
| B3 agente livre de R$ 25 mil (passa do teto) | OK (recusado por folha) |
| B4 empréstimo com taxa de R$ 50 mil e orçamento zero | OK (recusado por orçamento) |
| C1 compra de R$ 300 mil com dívida de R$ 1,9 mi no mês | OK (recusada por fluxo) |
| D1 operação neutra abaixo da reserva | OK (aprovada) |
| D2 aumento de folha abaixo da reserva | **FALHA** (C6: aprovado) |
| E redistribuição pela diretoria | **Não existe** (não há a ação) |

## 5. Lacunas frente ao briefing (fora das causas)

- **Dinheiro em centavos inteiros com código ISO**: hoje é Number em R$
  inteiros, arredondado na operação.
- **Razão completo e reconciliável**: hoje guarda só 60 lançamentos.
- **Redistribuição do orçamento pela diretoria** (folha ↔ compras): não existe.
- **Venda devolvendo só parte ao orçamento**: hoje 100% do recebido volta ao
  orçamento.
- **Projeção com cenário adverso**: hoje só o cenário base.
- **Simulação de dez temporadas com métricas por perfil**: há `sim_*.js` de
  economia mais antigos, sem esse conjunto de métricas.

## 6. Proposta de execução (para decisão do Murilo)

Recomendação: **evoluir a v6 para a v7, sem reconstruir**. Isso segue a regra
de ouro do CLAUDE.md, seção 5, e o próprio briefing ("não substitua o motor
de maneira indiscriminada"). A ordem do briefing (E1–E6) fica, mas começando
pelas causas medidas.

- **Ciclo 1 — destravar (C1–C6):**
  - o espaço na folha cresce com o resultado real do clube;
  - empréstimo coerente com a lista de disponíveis;
  - taxa zero acessível para clube pequeno;
  - luvas fora do orçamento de taxas;
  - agentes livres desde a criação da carreira;
  - reserva operacional como trava;
  - uma checagem de teto só.

  Para técnico e CPU juntos, com os fixtures A–E como teste e a simulação
  curta antes/depois.
- **Ciclo 2:** razão completo e reconciliável, redistribuição pela diretoria,
  tela de Finanças (primeira dobra do briefing §9) e venda que devolve só
  parte ao orçamento.
- **Ciclo 3:**
  - projeção adversa;
  - recalibração de salário e pedida por perfil;
  - simulação de dez temporadas com as métricas do §12;
  - saves antigos.
- **Centavos com código ISO** só se o Murilo pedir. Seria uma migração de
  todo o save, e os valores atuais não perdem precisão em R$ inteiros.
