# ECON-004 — Simulação de 10 temporadas da economia v7

Data: 31/12/2026. Status: REVISÃO DO PM NECESSÁRIA.
Origem: riscos 4 e 5 do relatório da ECON-002 (`08_Relatorio_ECON002_v7.md`).

## 1. Como foi medido

- Ferramenta nova: `tests/e2e/sim_economia_temporadas.js`. Roda sem navegador,
  pela ponte (`_sem_tela.js`), com o motor de verdade.
- O teste sem navegador passa da virada sem nenhuma mudança no motor: a
  ponte já tinha `proximaTemporada`. O que faltava era o roteiro.
- Quatro carreiras novas, 10 temporadas cada (380 rodadas, cerca de 2 minutos
  por carreira): Série A 1º, Série A 20º, Série B 1º e Série C 20º.
- O técnico não mexe em nada:
  - escalação automática;
  - propostas por jogador e de clubes recusadas;
  - nenhuma compra, venda, renovação ou patrocínio novo.
- Para medir 10 temporadas, a demissão foi desligada (a série de temporadas
  sem meta é zerada antes de cada virada).
- Medido ao fim de cada temporada:
  - caixa, folha e verba do clube;
  - caixa e folha da CPU (os 59 clubes das Séries A, B e C);
  - transferências da CPU;
  - agentes livres;
  - tamanho do save gravado no servidor (bruto e gzip, que é o que conta
    para o limite de 768 KB);
  - conciliação do razão, a cada rodada.
- Diagnóstico extra:
  - motivos das recusas no mercado da CPU: 600 tentativas simuladas a seco,
    sem mudar o save;
  - tamanho dos elencos da CPU.

## 2. Resultado por critério

| Critério | Resultado |
|---|---|
| Caixa total da CPU | **Não infla.** Varia de −0,4% a −0,7% em 10 temporadas nos quatro perfis: o caixa de cada clube volta 50% ao normal a cada virada. |
| Folha da CPU | **Sobe 16% a 25% em 10 temporadas** (pico de +21% a +35% entre T5 e T7) com o caixa da CPU parado. Sem efeito no caixa, porque a CPU não paga folha rodada a rodada e o teto dela acompanha a própria folha (1,35×). |
| Transferências da CPU | **Não param, mas caem.** Média por temporada: 2,7 a 12 em T1–T3; 3,3 a 4,3 em T4–T10. A taxa de sucesso das tentativas cai de 17–42% na criação para 5–8% em T10. |
| Verba | Acompanha o caixa do clube: cresce todo ano (ver item 4.1). |
| Agentes livres | Chega ao teto de 32 em T2 e fica entre 23 e 32. |
| Tamanho do save | **Estável:** cerca de 0,9 MB bruto e 100 KB em gzip (13% do limite) a partir de T2, sem crescer até T10. |
| Conciliação do razão | **Fecha em todas as rodadas** (1.520 rodadas, diferença 0) e na virada. |

## 3. Tabelas por perfil

**Série A, 1º** (R$ mi; divisão no fim da temporada)

| Temporada | Div. | Caixa | Folha/mês | Verba | Caixa da CPU | Folha/mês da CPU | Transf. da CPU | Agentes livres | Save (gzip, KB) |
|---|---|---|---|---|---|---|---|---|---|
| Criação | A | 67,8 | 12,4 | 3,9 | 1.844,7 | 308,6 | – | 16 | – |
| T1 | A | 199,0 | 12,4 | 135,1 | 1.844,7 | 309,3 | 8 | 16 | 93 |
| T2 | A | 290,8 | 12,4 | 227,0 | 1.832,1 | 304,6 | 5 | 32 | 98 |
| T3 | A | 281,7 | 9,7 | 220,7 | 1.832,2 | 321,9 | 7 | 32 | 102 |
| T4 | A | 255,2 | 8,2 | 195,7 | 1.829,9 | 347,6 | 8 | 32 | 100 |
| T5 | B | 228,2 | 7,3 | 197,0 | 1.832,5 | 376,1 | 2 | 32 | 101 |
| T6 | A | 264,0 | 0,8 | 227,7 | 1.833,1 | 417,6 | 3 | 32 | 102 |
| T7 | A | 300,3 | 0,9 | 266,4 | 1.835,7 | 415,3 | 4 | 32 | 100 |
| T8 | A | 327,1 | 0,9 | 290,7 | 1.836,3 | 410,8 | 2 | 32 | 102 |
| T9 | B | 340,1 | 0,7 | 323,1 | 1.837,2 | 402,0 | 3 | 32 | 102 |
| T10 | B | 347,5 | 0,7 | 336,0 | 1.837,9 | 384,2 | 6 | 32 | 101 |

**Série A, 20º** (R$ mi; divisão no fim da temporada)

| Temporada | Div. | Caixa | Folha/mês | Verba | Caixa da CPU | Folha/mês da CPU | Transf. da CPU | Agentes livres | Save (gzip, KB) |
|---|---|---|---|---|---|---|---|---|---|
| Criação | A | 32,8 | 7,3 | 1,5 | 1.879,7 | 313,8 | – | 16 | – |
| T1 | A | 62,6 | 7,3 | 31,2 | 1.879,7 | 314,1 | 3 | 16 | 92 |
| T2 | B | 96,8 | 7,3 | 53,7 | 1.867,3 | 309,3 | 3 | 32 | 97 |
| T3 | B | 100,0 | 5,8 | 84,1 | 1.869,3 | 331,5 | 2 | 32 | 100 |
| T4 | B | 94,6 | 3,6 | 84,0 | 1.869,8 | 357,0 | 3 | 32 | 102 |
| T5 | A | 103,9 | 1,8 | 78,3 | 1.867,3 | 373,6 | 9 | 32 | 101 |
| T6 | A | 122,4 | 0,5 | 100,3 | 1.869,3 | 409,0 | 3 | 32 | 100 |
| T7 | B | 130,9 | 0,4 | 122,8 | 1.872,3 | 418,9 | 2 | 32 | 101 |
| T8 | C | 131,7 | 0,5 | 128,1 | 1.874,2 | 414,6 | 2 | 32 | 102 |
| T9 | C | 132,3 | 0,6 | 128,0 | 1.872,3 | 402,8 | 0 | 23 | 102 |
| T10 | B | 131,4 | 0,6 | 125,5 | 1.866,6 | 382,8 | 5 | 30 | 102 |

**Série B, 1º** (R$ mi; divisão no fim da temporada)

| Temporada | Div. | Caixa | Folha/mês | Verba | Caixa da CPU | Folha/mês da CPU | Transf. da CPU | Agentes livres | Save (gzip, KB) |
|---|---|---|---|---|---|---|---|---|---|
| Criação | B | 6,5 | 1,7 | 0,3 | 1.906,0 | 317,5 | – | 16 | – |
| T1 | B | 11,9 | 1,7 | 5,7 | 1.906,0 | 317,9 | 5 | 19 | 91 |
| T2 | B | 23,2 | 1,7 | 17,0 | 1.900,5 | 308,7 | 8 | 32 | 98 |
| T3 | B | 17,8 | 1,5 | 11,9 | 1.899,0 | 330,4 | 8 | 32 | 99 |
| T4 | B | 11,6 | 1,2 | 5,2 | 1.878,9 | 356,7 | 6 | 32 | 102 |
| T5 | B | 9,4 | 0,6 | 3,9 | 1.887,8 | 370,2 | 6 | 32 | 100 |
| T6 | C | 12,0 | 0,1 | 9,2 | 1.893,6 | 398,7 | 1 | 32 | 99 |
| T7 | C | 16,1 | 0,1 | 13,7 | 1.894,6 | 402,5 | 3 | 31 | 102 |
| T8 | C | 19,9 | 0,1 | 17,1 | 1.898,2 | 403,1 | 1 | 25 | 101 |
| T9 | C | 24,5 | 0,1 | 21,8 | 1.899,3 | 378,7 | 1 | 27 | 101 |
| T10 | B | 29,5 | 0,1 | 24,5 | 1.898,4 | 369,3 | 5 | 29 | 101 |

**Série C, 20º** (R$ mi; divisão no fim da temporada)

| Temporada | Div. | Caixa | Folha/mês | Verba | Caixa da CPU | Folha/mês da CPU | Transf. da CPU | Agentes livres | Save (gzip, KB) |
|---|---|---|---|---|---|---|---|---|---|
| Criação | C | 1,7 | 0,6 | 0,1 | 1.910,8 | 319,2 | – | 16 | – |
| T1 | C | 4,1 | 0,6 | 2,5 | 1.910,8 | 318,5 | 14 | 24 | 92 |
| T2 | C | 5,4 | 0,6 | 3,7 | 1.899,7 | 308,9 | 16 | 32 | 96 |
| T3 | C | 7,1 | 0,6 | 5,4 | 1.891,0 | 329,6 | 6 | 32 | 98 |
| T4 | C | 5,1 | 0,5 | 3,2 | 1.895,6 | 345,5 | 4 | 31 | 98 |
| T5 | C | 2,7 | 0,4 | 0,9 | 1.899,4 | 357,3 | 4 | 26 | 98 |
| T6 | C | 4,8 | 0,0 | 3,3 | 1.898,0 | 386,8 | 4 | 29 | 96 |
| T7 | C | 5,9 | 0,0 | 4,4 | 1.899,4 | 376,8 | 10 | 30 | 96 |
| T8 | C | 8,2 | 0,0 | 6,7 | 1.900,7 | 362,8 | 1 | 28 | 97 |
| T9 | C | 9,9 | 0,0 | 8,4 | 1.900,0 | 346,2 | 2 | 30 | 97 |
| T10 | C | 11,4 | 0,0 | 9,9 | 1.900,7 | 369,6 | 5 | 30 | 95 |

Leitura:
- A partir de T3, a folha do clube do técnico cai porque os contratos vencem
  e ninguém renova (o técnico não mexe). Em T6 a folha já é quase só da base.
  Por isso, o caixa do técnico depois de T3 é um teto, não um caso real. O
  número que vale para o clube do técnico é o de T1–T2, com o elenco inteiro.

## 4. Achados

### 4.1 O clube do técnico acumula caixa todo ano; a CPU não

Na primeira temporada, com o elenco inteiro e sem patrocínio novo (R$ mi):

| Perfil | Receita da base | Entradas reais | Saídas reais | Resultado | Caixa inicial |
|---|---|---|---|---|---|
| Série A, 1º | 451,8 | 451,6 | 333,8 | **+117,8** | 67,8 |
| Série A, 20º | 218,6 | 196,9 | 165,8 | **+31,1** | 32,8 |
| Série B, 1º | 43,1 | 38,0 | 32,4 | **+5,7** | 6,5 |
| Série C, 20º | 11,1 | 9,5 | 8,2 | **+1,4** | 1,7 |

O resultado previsto pela base financeira é a margem de 5% da receita mais a
folha que sobra abaixo do teto. O real passa dele por dois motivos:

> **Correção (01/01/2027, ECON-005):** o item 1 abaixo estava errado. Da 2ª
> temporada em diante, os 12 meses são cobrados: janeiro na virada e
> fevereiro a dezembro no calendário. Só a 1ª temporada de uma carreira nova
> começa em março e não tem janeiro nem fevereiro, nem de despesa nem de
> receita, o que é coerente. O R1 não precisou de código. Detalhes em
> `10_Relatorio_ECON005_recalibracao.md`.

1. ~~**Só 10 meses de contas por temporada.**~~ Folha, despesas operacionais, TV
   e patrocínio entram em 10 dos 12 meses (o real é 83% da base nos quatro
   tipos). Como as saídas mensais são maiores que as entradas mensais, os 2
   meses que faltam deixam no caixa: +R$ 15,7 mi (A 1º), +7 mi (A 20º),
   +1,6 mi (B 1º) e +0,4 mi (C 20º) por temporada.
2. **Bilheteria acima da base para quem vence muito.** A ocupação segue a
   fase do time. O 1º da Série A fez R$ 193,2 mi de bilheteria contra 135,5 mi
   da base (+43%). Nos outros perfis, a bilheteria ficou perto da base.

A CPU não tem esse fluxo: o caixa dela só muda com transferências e volta ao
normal na virada. Em 10 temporadas, o técnico fica muito mais rico que
qualquer clube da CPU (A 1º: 67,8 → 347,5 mi, com a folha quase zerada a
partir de T6; o caixa médio de um clube da CPU é de R$ 31 mi).

### 4.2 Os elencos da CPU encolhem na divisão do técnico e travam o mercado

- Clubes de outra divisão têm elenco de 12 a 16 (limite que segura o
  tamanho do save). Quando um deles sobe ou cai para a divisão do técnico,
  continua com 12 a 16 e nunca é completado. Na Série C 20º, em T10, 13 dos
  19 clubes da divisão do técnico tinham 12 a 16 atletas (na criação, todos
  tinham 24).
- No sentido contrário, quem sai da divisão do técnico fica com 21 a 24,
  acima do limite de 16 das outras divisões.
- Efeito no mercado da CPU: as recusas "vendedor sem peças" (vendedor no
  mínimo) e "comprador sem vaga" (comprador no máximo) vão de 0% das
  tentativas na criação para 29–36% em T10.
- O motivo mais comum continua sendo "acima do teto do comprador", em
  27–60% das tentativas, desde a criação.

### 4.3 A folha da CPU sobe sem freio financeiro

- A folha total da CPU sobe 16–25% em 10 temporadas, enquanto o caixa da CPU
  fica parado.
- O teto da CPU é 1,35× a própria folha, então ele sobe junto: a recusa
  "folha do comprador" fica baixa (até 4% das tentativas).
- Não quebra nada hoje, mas os salários pedidos ao técnico no mercado (a
  referência do destino) sobem com ela.

## 5. Propostas de recalibração (nada foi mudado)

> Resultado na ECON-005: R1 sem mudança (diagnóstico corrigido acima); R2 e
> R3 feitos; R4 medido, piorou o mercado e foi retirado.

| # | O quê | Número proposto | Efeito esperado |
|---|---|---|---|
| R1 | Cobrar os 12 meses: folha, despesas, TV e patrocínio dos 2 meses fora do calendário, lançados na virada | 2/12 da conta anual de cada tipo, no extrato como "Meses sem jogos" | Resultado real igual ao da base: −15,7 mi (A 1º), −7 mi (A 20º), −1,6 mi (B 1º), −0,4 mi (C 20º) por temporada |
| R2 | Bilheteria da temporada presa à base | Ocupação ajustada para que, na fase média, a temporada feche na receita de jogo da base; fase máxima com até +20% (hoje +43%) | 1º da Série A: cerca de −R$ 30 mi por temporada; os outros perfis quase não mudam |
| R3 | Completar e cortar elencos da CPU na virada | Quem entra na divisão do técnico é completado até 22 (com jovens do nível do clube, como a base da CPU); quem sai é cortado para 16 (vende ou libera o excedente, regra que já existe) | "Vendedor sem peças" e "comprador sem vaga" voltam a perto de 0%; transferências da CPU voltam ao nível de T1–T3 (cerca de 5 a 12 por temporada); o save fica igual ou menor |
| R4 (opcional) | Teto da folha da CPU pela base financeira, não pela própria folha | Teto = folha-base da escala do clube × 1,1 | A folha da CPU para de subir sozinha; mais recusas "folha do comprador" (a medir) |

Juntas, R1 e R2 deixam o clube do técnico com o resultado que a base
financeira prevê: margem de 5% da receita, mais o que sobra da folha abaixo
do teto, mais vendas. O caixa ainda cresce para quem administra bem, mas sem
ganho automático só por jogar a temporada.

## 6. Testes

- Novo: `tests/e2e/test_economia_temporadas_ponte.js`, sem navegador, cerca
  de 15 s. Joga duas temporadas da Série C e verifica:
  1. a virada passa (ano seguinte, rodada 1, sem demissão);
  2. o razão fecha em todas as rodadas e na virada;
  3. o caixa da CPU não varia mais de 10%;
  4. a CPU negocia em cada temporada;
  5. o save fica abaixo da metade do limite e os agentes livres respeitam o
     teto.
- Ferramenta: `tests/e2e/sim_economia_temporadas.js`, fora da suíte, como os
  outros `sim_*.js`.
- Nenhuma mudança no motor ou nas telas.

## 7. Limites

- Um sorteio por perfil. Os números de transferências variam de uma
  rodada para outra, por isso as médias são por bloco de temporadas.
- "Sem mexer" não é como um jogador joga. O caixa do técnico depois de T3 está
  inflado pela folha que some. Para R1 e R2, vale a primeira temporada.
