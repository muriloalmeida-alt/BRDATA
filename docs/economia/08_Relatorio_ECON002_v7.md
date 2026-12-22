# ECON-002 · Relatório da economia v7 (E1–E6)

**Data:** 21/12/2026 · **Status:** APROVADO (Murilo, 22/12/2026; v13.45.0)
**Base:** briefing em `06_Briefing_ECON002_Motor_Economico.md`, diagnóstico
em `07_Diagnostico_ECON002_E0.md` (causas C1–C8).
**Escolhas do Murilo:** tudo num ciclo só; recusas vistas em carreira nova
no Brasil; sem centavos nem código ISO por enquanto.

## 1. O que mudou (motor, `public/js/motor/`)

A economia v7 evolui a v6. A regra é a mesma para o técnico e para a CPU:
`economia.avaliarOperacao`. As regras novas só valem com `economia.versao >= 7`.
Carreiras de antes da v6 seguem como estão. As da v6 migram ao abrir.

| Causa | O que a v7 faz | Onde |
|---|---|---|
| C1 teto preso em folha × 1,1 | **Verba da diretoria.** Os recursos livres são o menor caixa projetado em 12 meses (com a folha no teto e o orçamento todo gasto), menos a reserva. O técnico divide essa verba entre contratações e folha (0/25/50/75/100% para a folha). O caixa não muda na hora. A parte da folha vira teto mensal (dividida por 12) até a virada. A CPU recebe a mesma verba, com metade para a folha. O teto da CPU parte da folha de abertura da temporada (antes subia a cada contratação). | `economia.recursosLivres/redistribuicao`, `semana.estadoFinanceiroDaCpu`, ponte `verbaDaDiretoria/redistribuirVerba` |
| C2 "disponível para empréstimo" recusado | Só aparece como disponível quem seria titular ou rotação no seu time. A recusa vem com o motivo de verdade (ex.: "Ele precisa de minutos…"). | ponte `mercado` (`motivoRecusaEmprestimo`) |
| C3 0% estreito | Empréstimo a 0% para jovens até 23 anos (antes 21) que seriam titulares **ou rotação** no seu time | `parceiros.avaliarEmprestimoZero` (`zeroIdadeV7`) |
| C4 luvas e comissão gastavam o orçamento | Os `custos` (luvas e comissão) saem do caixa e entram na projeção. Não gastam o orçamento de transferências. | `avaliarOperacao(op.custos)`, `clube.contratarAgenteLivre` |
| C5 nenhum agente livre na criação | 16 agentes livres na criação: o reserva excedente de cada elenco cheio da CPU, em ordem de id (determinístico). Teto da lista: 32 na v7 (40 antes), para não estourar o limite de tamanho do save. | `semana.semearAgentesLivres` |
| C6 reserva não barrava aumento de folha | Com o caixa abaixo da reserva (folha + despesas de 1 mês), só passa operação que não aumenta a folha nem tira dinheiro agora (ex.: empréstimo a 0%, venda). O motivo diz quanto falta. | `avaliarOperacao` (motivo `reserva`) |
| C7 duas checagens de teto | Na v7 sobra uma, a da avaliação. O teto antigo saiu do agente livre e do pedido de empréstimo. | `clube.js`, `ponte.js` |
| **C8 salário cobrado 2×** | "Ajustar teto com o caixa" tirava 12× o aumento do caixa, e os salários continuavam saindo do caixa todo mês. Na v7 o recurso sai (a ponte recusa com `use-verba`). Na migração v6→v7, o valor reservado volta ao caixa (com lançamento no extrato) e vira verba autorizada da temporada. | `semana.migrarEconomiaV7`, ponte `ajustarTeto` |

Mais:

- **Venda:** só 60% do que entra de uma venda volta ao orçamento de transferências. O resto fica no caixa. Isso evita o ciclo comprar e vender para inflar o orçamento.
- **Cenário adverso:** a avaliação calcula o pior caixa com a receita 10% menor (`piorAdverso`, `risco`). Esse cálculo não barra: a tela de proposta avisa "Cabe, mas é arriscado…".
- **Razão da temporada** (`CAREER.razao`): entradas e saídas por tipo, abertura e fechamento, e a temporada anterior só com os totais. `financas.conciliar` confere o razão com o caixa (0 = fecha). Para fechar, ganharam lançamento no extrato três entradas que antes iam direto ao caixa: a bilheteria da copa e do continental, a recompensa diária e a recompensa de objetivo.
- **Chave de teste:** `estado.LACUNAS.economiaV7` existe só para os testes de equivalência com as cópias congeladas (página antiga). Desligada, a carreira nova nasce na v6 e não migra.

## 2. Telas (v2)

- **Finanças:** o orçamento de transferências segue a fórmula v7 (base + verba autorizada − gasto + 60% das vendas). Linhas novas na tela:
  - "Verba da diretoria", com a verba autorizada;
  - a nota sobre as vendas;
  - "Contas da temporada": abertura, entradas, saídas, as 3 maiores linhas e se as contas fecham com o caixa.
- **Verba da diretoria** (`/financas/verba`, no lugar de "Ajustar teto com o caixa" na v7):
  - mostra caixa, reserva, folha e teto, orçamento e recursos livres;
  - oferece 5 divisões, com prévia de cada uma;
  - sem recursos, explica por quê (reserva ou projeção).
- **`/financas/teto` na v7:** explica a mudança (o salário era cobrado duas vezes) e leva à verba.
- **Diretoria → orçamento:** na v7, o atalho também leva à verba.
- **Mercado:**
  - a recusa de empréstimo mostra o motivo do motor;
  - a regra do 0% aparece com 23 anos e "titular ou rotação";
  - a proposta avisa o risco no cenário adverso;
  - o motivo "reserva" aparece no bloqueio.

## 3. Antes × depois (medido, sem navegador)

Carreiras novas no Brasil. "v6" é a mesma carreira com `LACUNAS.economiaV7` desligada.
Na criação, caixa, folha, teto e orçamento são **iguais** nas duas: a v7
não cria dinheiro.

| Perfil | Agentes livres que cabem | Disponíveis p/ empréstimo listados → aceitos a 50% | 0% aceito (jovens ≤ 23) | Verba da diretoria |
|---|---|---|---|---|
| Série A, 1º (caixa R$ 67,8 mi) | 0 → **16** | 34 → 4 (v6) · **4 → 4** (v7) | 0 → **7** | **R$ 3,9 mi** |
| Série A, 20º (R$ 32,8 mi) | 0 → **16** | 34 → 9 · **9 → 9** | 3 → **16** | **R$ 1,45 mi** |
| Série B, 1º (R$ 6,5 mi) | 0 → **14** | 47 → 10 · **10 → 10** | 8 → **14** | **R$ 316 mil** |
| Série C, 1º (R$ 2,8 mi) | 0 → **15** | 39 → 2 · **2 → 2** | 1 → **7** | **R$ 149 mil** |
| Série C, 20º (R$ 1,66 mi) | 0 → **12** | 40 → 6 · **6 → 6** | 8 → **10** | **R$ 95 mil** |

Uma temporada inteira (38 rodadas) do menor clube da Série C, sem o técnico mexer em nada:

| Rodada | Caixa v6 | Caixa v7 | Verba v7 | Agentes livres que cabem (v6 · v7) | Folha total da CPU (v6 · v7) | Transferências da CPU (v6 · v7) |
|---|---|---|---|---|---|---|
| 1 | 1,66 mi | 1,66 mi | 95 mil | 0 · 12 | 321,3 mi · 319,2 mi | 0 · 0 |
| 19 | 2,04 mi | 2,03 mi | 469 mil | 5 · 15 | 320,0 mi · 319,7 mi | 19 · 13 |
| 39 | 3,24 mi | 3,26 mi | **1,69 mi** | 5 · 15 | 320,0 mi · 319,7 mi | 19 · 13 |

Leitura:

- O caixa do clube acumulado na temporada (C1) agora vira verba utilizável: de R$ 95 mil para R$ 1,69 mi. Na v6, o espaço na folha ficava em R$ 59 mil o ano todo.
- A economia não inflou:
  - o caixa do técnico é o mesmo (a diferença vem dos jogos);
  - a folha total da CPU ficou um pouco menor;
  - o caixa da CPU não mudou dentro da temporada.
- A CPU fechou menos transferências (13 contra 19), porque o teto dela parou de subir a cada contratação. Fica para observar nas próximas temporadas.
- O razão fechou com o caixa em todas as rodadas (diferença 0).
- Limite: o teste sem navegador não passa da virada. A simulação de 10 temporadas ficou para depois (ver riscos).

## 4. Testes

- Novos:
  - `tests/unit/test_economia_v7.js`: fixtures A1–G do briefing, 13/13;
  - `tests/e2e/test_economia_v7_ponte.js`, pela ponte, Série C, 6 verificações: semeadura, verba, teto com caixa recusado, empréstimo, razão por rodada e migração v6→v7 idempotente;
  - `tests/e2e/test_v2_verba.js`: Finanças, verba sem recursos e com recursos, `/financas/teto` na v7, 360 px;
  - `carreira-v2/src/domain/verba.test.ts`.
- Ajustados para a regra nova, sempre com comentário "ECON-002":
  - motivo `reserva` aceito onde o teste zera o caixa;
  - idade 23 no 0%;
  - "folha" no lugar de "teto" no agente livre;
  - lista de disponíveis só com quem joga;
  - população do mercado conta os agentes livres;
  - a força da Copa medida com os semeados de volta;
  - candidato de empréstimo em `test_mercado_etapa3`;
  - `test_v2_teto_caixa` roda numa carreira de antes da v6.
- Testes de equivalência com cópias congeladas (`test_motor_ponte`, `_jogo`, `_carga`, `_hospedeiro`): rodam com `LACUNAS.economiaV7 = false`. A v7 tem teste próprio.

## 5. Riscos e pontos para o Murilo decidir

1. **"Pedido de orçamento à diretoria" ainda cria dinheiro.** Quando aprovado, sobe o teto e põe 3× o aumento no caixa. Na lógica da v7 (a diretoria redistribui, não cria), isso devia sair ou virar verba. Não mexi, porque muda uma regra existente. Decidir.
2. **Tamanho do save:** numa carreira longa ele já ficava em 765 KB de 768 KB antes da v7. Com a v7 (lista de agentes livres em 32 e o razão anterior só com totais), ficou em 762 KB. O limite segue perto e merece demanda própria.
3. **Revisão × Mercado no onboarding:** a revisão conta os atletas antes da semeadura. O Mercado mostra até 16 a menos na lista dos clubes, e esses atletas aparecem em "Agentes livres".
4. **CPU menos ativa** (13 × 19 transferências numa temporada): observar com a simulação de várias temporadas.
5. **Não feito:** simulação de 10 temporadas (o teste sem navegador não passa da virada), centavos/ISO (o Murilo disse que não por agora) e saves v1–v4 (sem mudança).
