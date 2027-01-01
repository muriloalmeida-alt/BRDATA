# ECON-005 — Recalibração da ECON-004 (R1 a R4)

Data: 01/01/2027. Pedido do Murilo: "Faça do R1 ao R4".
Base: `09_Relatorio_ECON004_10_temporadas.md`.

## 1. Resumo

| # | Proposta | O que foi feito |
|---|---|---|
| R1 | Cobrar os 12 meses | **Nenhum código.** O diagnóstico estava errado. Da 2ª temporada em diante, os 12 meses já são cobrados: janeiro na virada e fevereiro a dezembro no calendário. Só a 1ª temporada de uma carreira nova começa em março, sem janeiro nem fevereiro, de despesa e de receita. |
| R2 | Bilheteria presa à base | **Feito.** Acima de 72% de ocupação (a de referência, 60%, × 1,2), o ingresso médio cai e a renda do jogo fica no teto. |
| R3 | Completar e cortar os elencos da CPU na virada | **Feito.** Divisão do técnico: completa até 22. Outras divisões: de 14 a 15, para sobrar vaga para comprar. |
| R4 | Teto da folha da CPU pela base financeira | **Feito, medido e retirado.** Reduziu as transferências da CPU pela metade e não segurou a folha. |

## 2. O que mudou no motor

- `estado.RECALIBRAGEM = { bilheteria, elencosCpu }`: chaves ligadas. Os
  testes de equivalência com cópias congeladas as desligam.
- **R2** (`financas.BILHETERIA`, `financas.rendaComTeto`, usado em
  `aovivo.computeTicketRevenue`):
  - até 72% de ocupação, a renda do jogo é a de sempre;
  - acima disso, a renda fica em 1,2 × a renda com 60% de ocupação, e o
    ingresso médio cai na mesma proporção;
  - vale para os jogos em casa do técnico, do campeonato e da Copa.
- **R3** (`virada.ajustarElencosDaCpu`, chamado na virada logo depois da
  tabela nova, para saber quem está na divisão do técnico):
  - Divisão do técnico, menos de 22 atletas: completa até 22.
    - Primeiro, com agentes livres da posição que falta, com até 3 de
      overall de diferença da mediana da posição no clube e até 33 anos.
    - Senão, com um profissional gerado no nível da posição.
    - A composição-alvo é G 2, D 7, M 7, F 6.
  - Outras divisões (teto de 16, pelo tamanho do save):
    - acima de 15: corta o pior reserva de posição coberta (G 2, D 4, M 4,
      F 3) e o manda para os agentes livres;
    - abaixo de 14: completa até 14.
  - No fim, a lista de agentes livres volta ao teto de sempre.
  - Carreiras com o mundo do onboarding (`CAREER.mundo`) ficam de fora: elas
    têm virada própria (`viradaDoPais`), com elencos próprios.
- `temporada.reporNoNivel` passou a ser exportado.
- Nada mudou nas telas. Nenhum campo novo no save.

## 3. Medição (10 temporadas, técnico sem mexer)

Mesma ferramenta e mesmos perfis da ECON-004
(`tests/e2e/sim_economia_temporadas.js`): o 1º e o 20º da Série A, o 1º da
Série B e o 20º da Série C. A demissão fica desligada para a medição.

### 3.1 Mercado da CPU

| Perfil | Transferências da CPU em 10 temporadas, antes → depois | Recusas por "sem peças" ou "sem vaga" em T10, antes → depois |
|---|---|---|
| A 1º | 48 → 61 | 34% → 0% |
| A 20º | 32 → 53 | 29% → 0% |
| B 1º | 44 → 71 | 33% → 4% |
| C 20º | 66 → 87 | 36% → 5% |

- As transferências ficam de 2 a 13 por temporada até T10. Na ECON-004,
  caíam para 0 a 5 a partir de T4.
- Depois da virada, a CPU da divisão do técnico tem de 21 a 24 atletas e as
  outras divisões têm de 13 a 16.
- A primeira versão do R3 cortava para 16, o teto das outras divisões. Com
  isso, "comprador sem vaga" subia até 35% em T10. Cortar para 15 resolveu.

### 3.2 Bilheteria (R2), 1ª temporada

| Perfil | Antes | Depois |
|---|---|---|
| A 1º | R$ 193,2 mi | R$ 170,7 mi |
| A 20º | R$ 64,8 mi | R$ 65,1 mi |
| B 1º | R$ 13,7 mi | R$ 11,5 mi |
| C 20º | R$ 3,8 mi | R$ 3,5 mi |

- A renda de jogo da base do A 1º é R$ 135,5 mi, em 19 jogos em casa. O
  teto é por jogo (1,2 × a base por jogo). Os jogos em casa da Copa entram
  por cima, por isso a temporada passa de +20%.
- Quem não lota o estádio (A 20º) não muda.

### 3.3 O que não mudou

- O caixa total da CPU segue parado: de −0,1% a −0,8% em 10 temporadas.
- O razão fecha com o caixa em todas as rodadas dos quatro perfis.
- Save: de 99 a 102 KB em gzip, igual à ECON-004 (cerca de 13% do limite).
- Agentes livres: no teto de 32.
- Folha da CPU:
  - no A 1º, foi de 308,6 para 450,6 mi (era 384,2 na ECON-004), porque a
    CPU da Série A agora fica com 22 atletas ou mais, em vez de encolher;
  - nos outros perfis, ficou como antes: 366 a 373 mi em T10.
- O caixa do técnico sem mexer segue subindo: o elenco envelhece e sai, e a
  folha cai. Não é um jeito real de jogar, como já dizia a ECON-004. Esse
  número não serve para avaliar o R2.

### 3.4 Por que o R4 foi retirado

O R4 foi medido com e sem (10 temporadas, com o R3 ligado):

| | Com R4 | Sem R4 |
|---|---|---|
| Transferências da CPU, A 1º | 18 | 24 |
| Transferências da CPU, C 20º | 27 | 54 |
| Recusas por "folha do comprador" na criação | 21–36% | 0% |
| Folha da CPU em T10, A 1º | R$ 451 mi | R$ 464 mi |

- A folha da CPU subiu igual com o R4. A alta vem do salário por atleta: no
  A 1º, o overall médio da CPU foi de 75,4 para 77,9, e o salário é
  exponencial no overall. Na Série C, o salário subiu cerca de 23% com o
  overall parado, então há outras causas (idade, mistura de escalas).
- Um teto mais baixo só bloqueia compras; não corta a folha que já existe.
- Fica como ponto aberto: se a folha da CPU precisar de freio, o caminho é
  na renovação e na evolução, não no teto de compra.

## 4. Testes

- Novo `tests/unit/test_economia_recalibragem.js` (3/3):
  - a bilheteria com o teto;
  - as chaves ligadas;
  - os tamanhos de elenco da CPU.
- `tests/e2e/test_economia_temporadas_ponte.js` (da ECON-004, agora com 7
  verificações, 7/7):
  - 6) depois de cada virada, a CPU da divisão do técnico tem 22 ou mais e
    as outras divisões têm de 14 a 16;
  - 7) com o estádio lotado, o jogo em casa rende no máximo 1,2 × a renda
    do time sem fase, no mesmo estádio e preço.
- `test_mercado_multi_season`: quem está abaixo do piso volta a 14 (era 12);
  22 se o clube entrou na divisão do técnico.
- Testes de equivalência com as cópias congeladas (`test_motor_jogo`,
  `test_motor_virada`): passam com a recalibração desligada, como as outras
  chaves.
  - `test_motor_jogo` também desliga a regra do expulso (EXPULSAO), que a
    cópia congelada não tem. Ele já falhava no `main` antes desta demanda:
    o roteiro tentava substituir um expulso.
- `test_motor_serie_d` (D7): quem sobe da Série D mantém na mesma ordem os
  atletas do elenco da Copa que ficam (pelo menos 12). A virada pode
  completar ou cortar o resto.
- Todos os testes em `tests/unit/` passam.
- Suíte completa (`npm run test:full`): 257 de 262 passaram.
  - Dois falharam por causa desta demanda e foram ajustados (verificação 7
    e `test_mercado_multi_season`); passam sozinhos.
  - `test_v2_dia`, `test_v2_lances` e `test_v2_semana` são telas sem relação
    com a economia (tempo esgotado com a máquina cheia). Passam ao rodar de
    novo sozinhos.

## 5. Riscos

- O R3 gera atletas novos e move atletas para os agentes livres a cada
  virada. O save não cresceu, porque a lista de agentes livres tem teto.
- Carreiras em andamento recebem o ajuste na próxima virada. Não há
  migração, porque não há campo novo.
- O R2 reduz a receita de quem lota o estádio. Só o A 1º mudou de forma
  visível (cerca de −R$ 22 mi na 1ª temporada).
