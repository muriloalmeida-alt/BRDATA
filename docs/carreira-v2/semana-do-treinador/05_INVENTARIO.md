# Inventário da versão atual (etapa 0) — SEMANA-001

Revisão de referência: `main` em 35e0be2 (v13.23.1), 16/12/2026.
Fotos das telas atuais (390 × 844): geradas em uma carreira nova do Brasil
(Athletico, Série A). Ficam fora do repositório; as pranchas aprovadas
estão em `pranchas/`. As 24 telas recortadas (`telas/`) e as referências
(PDF e HTML do protótipo) ficam no pacote original do Murilo; não foram
copiadas para o repositório porque somam cerca de 13 MB. O `04_MAPA.md` aponta para
elas.

Classificação: **existente validado** (já atende e tem teste),
**parcial** (base existe, falta parte do requisito), **ausente**,
**pendente de validação** (parece atender, sem teste que prove).

## R10 · Contrato visual (P0)

| Item | Situação | Evidência |
|---|---|---|
| Cores, fontes, marca, escudos, cena do estádio | existente validado | `carreira-v2/src/styles/tokens.css`, `public/fonts/barlow.css`, `domain/crests.ts`, Home atual |
| Abas Início, Elenco, Jogos, Mais (sem 5ª) | existente validado | `ui/components.tsx` (TabBar) |
| Cabeçalho com marca, sino, escudo, clube e temporada | parcial | Home tem marca, sino e escudo com clube; as outras telas usam cabeçalho de contexto (voltar + nome da seção) |
| CTA 48 px acima da barra de 64 px, margens 24/20 px | existente validado | padrão `.cta` / `.tabbar` das telas v2 |

## R01 · Início e ritmo da carreira (P0)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Relógio da carreira | parcial | Unidade é a **semana** (`motor/relogio.js`, `motor/semana.js`); não existem dia e período (manhã, tarde, noite) |
| Data, período e distância até o compromisso no topo | ausente | Home mostra competição e "Pré-temporada · semana 1 de 4" |
| Faixa da semana (seg–dom, dia atual, jogos, decisões) | ausente | Calendário em lista (`screens/Calendar.tsx`) |
| Destaque + até 3 decisões + próximo jogo + até 5 manchetes | parcial | Home tem confronto, atalhos fixos (escalação, recompensa, treino, clube, calendário) e objetivo; manchetes ficam em `/noticias` |
| Destaque muda por fase (apresentação, pré-temporada, janela, véspera, jogo, pós-jogo, reta final, fim) | parcial | Home muda entre pré-temporada / próximo jogo / fim de temporada (`domain/home.ts`) |
| "Avançar" até o próximo evento, com pausas | parcial | "Avançar semana" e "Avançar até o próximo jogo" (`avancarSemana`); existem paradas automáticas de propostas na semana (`retomarParadasAutomaticas`) |
| Seletor "Avançar até…" (decisão, um dia, partida, data) | ausente | — |
| Prazos com hora (ex.: "até quinta 18h") e adiar com lembrete | ausente | Prazos hoje são por rodada/semana |

## R02 · Notícias e decisões (P0)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Notícias geradas do save | existente validado | `buildNews` (`domain/week.ts`), `/noticias` |
| Sino com contagem | parcial | Sino na Home com número; não agrupa por assunto nem tem histórico próprio |
| Decisão × atenção × informação por ícone e texto | ausente | — |
| Histórico por dia e período, com filtros | ausente | — |
| Agrupar propostas concorrentes por jogador; história única proposta → desfecho | parcial | Propostas por listagem em Minhas vendas (`/mercado/vendas/propostas`); sem história única no feed |
| Cobertura (lesões, contratos, diretoria, torcida, rivais, títulos, seleções, mercado mundial) | parcial | Várias já viram notícia/aviso (`motor/eventos.js`); falta inventário fino por tipo |
| Registro de evento com id estável, prazo, prioridade, leitura, decisão | ausente | Avisos e eventos não têm esse registro único |

## R03 · Perfil, observação e ações (P0)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Mesmo perfil por id a partir de qualquer lugar | parcial | Perfil próprio `/elenco/jogador`, ficha `/elenco/ficha`, alvo do Mercado `/mercado/alvo`: três telas diferentes |
| Abas Geral, Atributos, Comparar | parcial | Ficha tem "Atributos" (geral, ataque, defesa, físico, moral); comparação existe para o elenco (`/elenco/comparar`) |
| Atributos técnicos, físicos, mentais e de goleiro (32) | **ausente** | O atleta tem só `overall`, `atk`, `def`, `phys` (`domain/types.ts`). Exige decisão de modelo (D2) |
| Limites de conhecimento dos olheiros | parcial | Potencial "Não avaliado" sem relatório (`domain/potential.ts`) |
| Ações de atleta externo (observar, condições, empréstimo, semelhantes) | parcial | Proposta, empréstimo e favorito existem; "buscar semelhantes" e "consultar condições" ausentes |
| Ações de atleta próprio (renovar, conversar, listar, emprestar) | parcial | Existem; rescisão com custo ausente |

## R04 · Mercado e negociação (P0)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Proposta com valor, parcelas, salário, papel, anos, contraproposta, concorrência | existente validado | `motor/negociacao.js`, `/mercado/proposta`, testes `test_v2_mercado`, `test_motor_mercado` |
| Oferta rápida sugerida, limite autorizado, verba livre | parcial | Valor inicial sugerido (`initialOffer`); verba exibida no Mercado/Finanças |
| Bônus por jogos/convocação, revenda %, troca, sigilosa, entrada + parcelas com vencimento | **ausente** (bônus de contrato de atleta existe só no TL Player) | — |
| Comparar ofertas de venda (maior valor × liquidez), aceitar/recusar todas, adiar | parcial | Lista de propostas por listagem com aceitar/recusar (`Market.tsx` vendas) |
| Empréstimo com taxa, duração, divisão de salário, opção/obrigação de compra | parcial | Taxa, duração, % salarial e cláusula de compra existem (`loanIn`/`loanOut`); obrigação de compra e retorno condicionado ausentes |
| Respostas em períodos variáveis; recusa salarial depois do acordo | parcial | Respostas na virada da semana; acordo → salário existe (`acceptWage`) |
| Resumo da janela (entradas, saídas, saldo, em andamento, encerradas) | parcial | Histórico de negociações existe; resumo por janela ausente |

## R05 · Treino e delegação (P1)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Plano semanal por dia (foco, intensidade, duração, grupo) | existente validado | `motor/treino.js`, `/treino`, testes `test_motor_treino*` |
| Alertas do elenco por condição e próximo jogo | parcial | Condição por atleta no Elenco; sem seção "Atenção da comissão" |
| Grupos por posição com foco próprio | parcial | Grupos defesa/meio/ataque/individual (`trainingTargets`) |
| Plano individual (atributo, recuperação, aprender posição) | parcial / ausente | Dia "individual" para um atleta; aprender posição ausente |
| Delegar à comissão | ausente | — |

## R06 · Tática e partida (P1)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Escalação automática, manual, 14 formações, instruções por setor, marcação | existente validado | `/escalacao`, `/tatica/*`, ESCALACAO-ORG, CAMPO-001 |
| Banco com 11 reservas | pendente de validação | Banco usa `RESERVAS` (`motor/escalacao.js`); conferir valor e regulamento por competição |
| Formação / Com bola / Sem bola com os mesmos 11 | **ausente** | Uma formação só |
| Instruções individuais (apoiar, cortar, ultrapassar…) | ausente | Só marcação individual |
| Campo com 22 atletas por fase de posse | parcial | CAMPO-001 movimenta por função; sem desenho por fase definido pelo técnico |

## R07 · Preparação e repercussão (P1)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Pré-jogo com confronto, escalação, histórico do duelo | existente validado | `/pre-jogo`, `screens/PreMatch.tsx` |
| Últimos 5, análise do adversário (formação provável, forças, desfalques) | parcial | Histórico do duelo existe; análise ausente |
| Regras da competição (banco, substituições, inscrição, estrangeiros) | parcial | Substituições no motor (`MAX_SUBS`); sem tela de regras e sem limite de estrangeiros |
| Sugestão da comissão com prévia e desfazer | parcial | "Escalar automaticamente"; sem desfazer |
| Pós-jogo com números, tabela, coletiva opcional, notícia única | existente validado | `/pos-jogo`, coletiva, `test_v2_posjogo*` |

## R08 · Explorar e Mais (P1)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Abas e Mais com atalhos | existente validado | `/mais` |
| Busca global (jogadores, treinadores, clubes, competições) | **ausente** | Busca só no Mercado e no Elenco |
| Página de clube de terceiros (visão geral, elenco, treinador, títulos) | parcial | Elenco de outro clube (`/clube-elenco`), Clubes de outros países; sem página única do clube |
| Página de competição (classificação, artilharia, campeões) | parcial | Tabela, Copa, Ligas do mundo, Estatísticas |

## R09 · Continuidade e bastidores (P1)

| Item | Situação | Evidência / lacuna |
|---|---|---|
| Conversas com atletas | existente validado | `/elenco/conversa` |
| Promessa de papel na contratação, cobrada na moral | existente validado | `motor/aovivo.js` (FASE1-MER) |
| Promessa de minutos com prazo e registro de cumprimento/quebra | parcial | Só a promessa da contratação; sem prazo nem histórico |
| Diretoria, torcida, propostas de emprego, coletivas | existente validado | Diretoria, PC/ofertas de clubes, coletiva |
| Rivalidade entre técnicos, empresários, histórico da carreira por evento | ausente / parcial | — |

## Desempenho (linha de base)

Medido em DESEMPENHO-001 (07/12/2026, celular simulado): Início 20–60 ms,
Mercado 0,2 s, rodada ~2,2 s, save ~700–780 KB. Avanço de 7 e 30 dias:
a medir quando o relógio diário existir.

## Situação depois da entrega (etapas 1 a 5, 16/12/2026)

Detalhe, testes e gaps no relatório de SEMANA-001 em `docs/HANDOFF_CLAUDE.md`.

| Requisito | Antes | Agora |
|---|---|---|
| R01 relógio, Início, Avançar até, prazos | parcial / ausente | atendido (`motor/dia.js`, `jogo.avancarAte`); prazo por dia, não por hora (G1) |
| R02 notícias, sino, níveis, histórico e filtros | parcial / ausente | atendido; sem registro único de eventos (G2) |
| R03 perfil único, 32 atributos, ações | parcial / ausente | atendido (`motor/atributos.js`, `/atleta`); rescisão com custo fora (G7) |
| R04 cláusulas, comparar ofertas de venda, resumo | ausente / parcial | bônus por jogos, sigilosa, "agora" e marcas nas ofertas, resumo por temporada (G5); troca e obrigação de compra fora (G7) |
| R05 delegar, atenção, plano individual, aprender posição | ausente / parcial | atendido (`motor/treinoindividual.js`); posição sem efeito na força (G3) |
| R06 Com bola / Sem bola, instruções individuais | ausente | atendido (`motor/taticafases.js`, ±8% explicado) |
| R07 análise do adversário, regras, sugestão com desfazer | parcial | atendido (`/preparacao`); limite de estrangeiros fora (G7) |
| R08 busca global, página de clube e competição | ausente / parcial | atendido (`/explorar`, `/clube-ver`); página de treinador fora (G7) |
| R09 promessa de minutos com prazo e histórico | parcial | atendido (`motor/promessas.js`); avaliada no avanço, não no apito (G6) |
| R10 contrato visual | existente | mantido (tokens e componentes da v2) |

Desempenho: avançar 7 dias 35–87 ms e 30 dias 70–110 ms no motor, igual
com uma ou todas as ligas no Mercado.
