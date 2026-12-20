# Touchline — TL Manager | Auditoria e handoff por tela

**19/12/2026 · Produto e UX · Mobile-first**

## Instrução principal ao Claude

A Home aprovada pelo responsável de produto é a referência visual obrigatória para TODAS as telas. Leia primeiro [Home aprovada](referencias/TL_Manager_Home_Redesign_Claude.md), [padrão transversal](00_PADRAO_TRANSVERSAL.md) e [pré-jogo aprovado](referencias/TL_Manager_Pre_Jogo_Claude.md). Execute os MDs individuais por prioridade. Não redesenhar a marca, apagar funções ou mudar regras de jogo sem aprovação. Esta é uma especificação, não autorização de deploy.

**Ajuste final do produto:** aumentar o respiro no topo de todas as telas completas (12 px após safe area + 12–16 px entre cabeçalho e conteúdo), conforme padrão transversal. Preservar o restante da geometria aprovada da Home e o gap de 8 px entre CTA/menu; não duplicar o padding existente.

## Escopo e método

- 138 especificações individuais de telas, variações e modais/estados relevantes (não 138 rotas independentes): 75 P0, 57 P1, 6 P2.
- TL Manager, BRDATA, `carreira-v2`, [commit auditado](https://github.com/muriloalmeida-alt/BRDATA/tree/edf61db02df294f14d9c4439815f9969524e85bf). 30 arquivos TSX de screens, 25 CSS, roteamento e estilos compartilhados; página pública de histórico de atualizações vinculada em Mais incluída.
- [Homologação](https://hml-brdata.up.railway.app): inspeção visual navegada de Home, Elenco, Escalação, Jogos e Mais, no viewport desktop acessível; prints mobile de Home e pré-jogo fornecidos pelo produto complementam diagnóstico. Nenhuma partida simulada, carreira alterada ou transação efetuada.
- Demais telas: revisão estática do componente, linhas e classes encontradas. Não confundir com teste visual/funcional completo; validação iPhone/Safari PWA obrigatória. Alguns estados são descritos por contexto, não por URL copiável.
- /noticias e /avancar são redirecionamentos mapeados nos destinos Home e Preferências. TL Player, admin e legados não vinculados excluídos. Conferir código corrente antes de editar; manter melhorias adicionais.

## Sequência recomendada

1. Padrão transversal: tokens e componentes compartilhados apenas no TL Manager, migração gradual com snapshots; preservar Home aprovada.
2. P0: ciclos completos Home/decisão/avanço, escalação/partida, criação/save, mercado e operações críticas.
3. P1: navegação, competições, gestão, treino e auxiliares. P2: conta/recompensas/conquistas e histórico.
4. QA mobile e fechamento individual: screenshots antes/depois, critérios de aceite, arquivos modificados e pendências. Prioridade é impacto de produto, não estimativa de complexidade ou comprovação de falha em cada caso.

## Índice dos entregáveis

### Home, decisões e notificações (9)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-001 | [Home — Notícias e decisões](01_home/001_home_noticias_e_decisoes.md) | P0 | / |
| TL-002 | [Histórico de notícias](01_home/002_historico_de_noticias.md) | P1 | /?filtro=... |
| TL-003 | [Notificações](01_home/003_notificacoes.md) | P1 | Sino / notificações |
| TL-004 | [Preferências de avanço](01_home/004_preferencias_de_avanco.md) | P0 | /mais/preferencias |
| TL-117 | [Resumo da semana](01_home/117_resumo_da_semana.md) | P1 | /semana |
| TL-118 | [Pré-jogo amistoso](01_home/118_pre_jogo_amistoso.md) | P0 | /amistoso |
| TL-120 | [Decisão pendente e resolvida](01_home/120_decisao_pendente_e_resolvida.md) | P0 | Home · decisão do dia |
| TL-121 | [Escolher modo de avanço](01_home/121_escolher_modo_de_avanco.md) | P0 | Home · modo de avanço |
| TL-122 | [Detalhe de data](01_home/122_detalhe_de_data.md) | P1 | Home · calendário |

### Acesso e criação de carreira (11)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-005 | [Carregamento inicial](02_acesso/005_carregamento_inicial.md) | P1 | Estado de carregamento |
| TL-006 | [Login](02_acesso/006_login.md) | P1 | Estado de autenticação |
| TL-007 | [Primeiro acesso à carreira](02_acesso/007_primeiro_acesso_a_carreira.md) | P1 | /nova/pronto |
| TL-008 | [Boas-vindas](02_acesso/008_boas_vindas.md) | P1 | /boas-vindas |
| TL-009 | [Assistente de início de carreira](02_acesso/009_assistente_de_inicio_de_carreira.md) | P1 | Assistente contextual de início de carreira |
| TL-010 | [Recompensa diária](02_acesso/010_recompensa_diaria.md) | P2 | /recompensa |
| TL-011 | [Países](02_acesso/011_paises.md) | P0 | /nova |
| TL-012 | [Ligas](02_acesso/012_ligas.md) | P0 | /nova/ligas |
| TL-013 | [Competições](02_acesso/013_competicoes.md) | P1 | /nova/competicoes |
| TL-014 | [Escolha de clube](02_acesso/014_escolha_de_clube.md) | P0 | /nova/clube |
| TL-015 | [Revisão e criação](02_acesso/015_revisao_e_criacao.md) | P0 | /nova/revisao |

### Centrais de navegação (3)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-016 | [Jogos — central](03_centrais/016_jogos_central.md) | P0 | /jogos |
| TL-017 | [Clube — central](03_centrais/017_clube_central.md) | P1 | /clube |
| TL-018 | [Mais](03_centrais/018_mais.md) | P0 | /mais |

### Preparação, escalação, partida e pós-jogo (24)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-019 | [Pré-jogo](04_partida/019_pre_jogo.md) | P0 | /pre-jogo |
| TL-020 | [Escalação — formação](04_partida/020_escalacao_formacao.md) | P0 | /escalacao |
| TL-021 | [Escalação — com bola](04_partida/021_escalacao_com_bola.md) | P0 | /escalacao?fase=com |
| TL-022 | [Escalação — sem bola](04_partida/022_escalacao_sem_bola.md) | P0 | /escalacao?fase=sem |
| TL-023 | [Trocar atleta](04_partida/023_trocar_atleta.md) | P0 | /escalacao/trocar |
| TL-024 | [Partida ao vivo](04_partida/024_partida_ao_vivo.md) | P0 | /partida |
| TL-025 | [Partida — pausa e intervalo](04_partida/025_partida_pausa_e_intervalo.md) | P0 | /partida?tela=pausa |
| TL-026 | [Partida — equipe](04_partida/026_partida_equipe.md) | P0 | /partida?tela=time |
| TL-027 | [Partida — resultado](04_partida/027_partida_resultado.md) | P0 | /partida (estado encerrado) |
| TL-028 | [Substituição — quem sai](04_partida/028_substituicao_quem_sai.md) | P0 | /partida?tela=sai |
| TL-029 | [Substituição — quem entra](04_partida/029_substituicao_quem_entra.md) | P0 | /partida?tela=entra&sai=... |
| TL-030 | [Partida — ajustes táticos](04_partida/030_partida_ajustes_taticos.md) | P0 | /partida?tela=tatica |
| TL-031 | [Partida — eventos](04_partida/031_partida_eventos.md) | P1 | /partida?tela=lances |
| TL-032 | [Pós-jogo — coletiva](04_partida/032_pos_jogo_coletiva.md) | P0 | /pos-jogo (coletiva) |
| TL-033 | [Pós-jogo — notícias e finanças](04_partida/033_pos_jogo_noticias_e_financas.md) | P1 | /pos-jogo (noticias) |
| TL-034 | [Pós-jogo — resultados](04_partida/034_pos_jogo_resultados.md) | P0 | /pos-jogo (resultados) |
| TL-035 | [Pós-jogo — oferta](04_partida/035_pos_jogo_oferta.md) | P0 | /pos-jogo (proposta) |
| TL-119 | [Pós-jogo — classificação contextual](04_partida/119_pos_jogo_classificacao_contextual.md) | P1 | /pos-jogo?tela=tabela |
| TL-123 | [Escolher formação](04_partida/123_escolher_formacao.md) | P0 | Escalação · modal |
| TL-124 | [Configurar fase com/sem bola](04_partida/124_configurar_fase_com_sem_bola.md) | P0 | Escalação · modal de fase |
| TL-132 | [Sair da partida](04_partida/132_sair_da_partida.md) | P0 | Partida · sair |
| TL-133 | [Substituição obrigatória](04_partida/133_substituicao_obrigatoria.md) | P0 | Partida · pausa |
| TL-134 | [Conselho da comissão](04_partida/134_conselho_da_comissao.md) | P1 | Partida · intervalo |
| TL-137 | [Sair do pós-jogo](04_partida/137_sair_do_pos_jogo.md) | P0 | Pós-jogo · sair |

### Competições e calendário (10)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-036 | [Calendário](05_competicoes/036_calendario.md) | P1 | /calendario |
| TL-037 | [Classificação](05_competicoes/037_classificacao.md) | P0 | /tabela; /partida?tela=tabela; /pos-jogo?tela=tabela |
| TL-038 | [Copa](05_competicoes/038_copa.md) | P1 | /copa |
| TL-039 | [Continental — competições](05_competicoes/039_continental_competicoes.md) | P1 | /continental |
| TL-040 | [Continental — fase](05_competicoes/040_continental_fase.md) | P1 | /continental?copa=...&fase=... |
| TL-041 | [Mundo — países e ligas](05_competicoes/041_mundo_paises_e_ligas.md) | P1 | /mundo |
| TL-042 | [Mundo — liga](05_competicoes/042_mundo_liga.md) | P1 | /mundo?pais=...&liga=... |
| TL-043 | [Estatísticas](05_competicoes/043_estatisticas.md) | P1 | /estatisticas |
| TL-044 | [Histórico do duelo](05_competicoes/044_historico_do_duelo.md) | P1 | /retrospecto |
| TL-045 | [Premiações](05_competicoes/045_premiacoes.md) | P2 | /premiacoes |

### Elenco, atletas e exploração (17)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-046 | [Elenco](06_elenco/046_elenco.md) | P0 | /elenco |
| TL-047 | [Perfil do jogador](06_elenco/047_perfil_do_jogador.md) | P0 | /elenco/jogador |
| TL-048 | [Ficha do jogador](06_elenco/048_ficha_do_jogador.md) | P1 | /elenco/ficha |
| TL-049 | [Conversa com atleta](06_elenco/049_conversa_com_atleta.md) | P0 | /elenco/conversa |
| TL-050 | [Comparar jogadores](06_elenco/050_comparar_jogadores.md) | P1 | /elenco/comparar |
| TL-051 | [Contratos](06_elenco/051_contratos.md) | P0 | /contratos |
| TL-052 | [Coletiva](06_elenco/052_coletiva.md) | P1 | /coletiva |
| TL-053 | [Elenco de outro clube](06_elenco/053_elenco_de_outro_clube.md) | P1 | /clube-elenco |
| TL-054 | [Atleta de outro clube](06_elenco/054_atleta_de_outro_clube.md) | P1 | /clube-elenco/jogador |
| TL-055 | [Atleta — perfil e abas](06_elenco/055_atleta_perfil_e_abas.md) | P1 | /atleta |
| TL-056 | [Atleta — ações](06_elenco/056_atleta_acoes.md) | P0 | /atleta/acoes |
| TL-057 | [Preparação](06_elenco/057_preparacao.md) | P0 | /preparacao |
| TL-058 | [Explorar clubes](06_elenco/058_explorar_clubes.md) | P1 | /explorar |
| TL-059 | [Perfil de outro clube](06_elenco/059_perfil_de_outro_clube.md) | P1 | /clube-ver |
| TL-129 | [Número da camisa](06_elenco/129_numero_da_camisa.md) | P1 | Perfil · numeração |
| TL-130 | [Negociar contrato](06_elenco/130_negociar_contrato.md) | P0 | Perfil · negociação |
| TL-131 | [Renovar contrato](06_elenco/131_renovar_contrato.md) | P0 | Contratos · renovação |

### Tática e treino (12)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-060 | [Tática — central](07_tatica_treino/060_tatica_central.md) | P0 | /tatica |
| TL-061 | [Instruções táticas](07_tatica_treino/061_instrucoes_taticas.md) | P0 | /tatica/instrucoes |
| TL-062 | [Tática por setor](07_tatica_treino/062_tatica_por_setor.md) | P0 | /tatica/setor |
| TL-063 | [Esquemas táticos](07_tatica_treino/063_esquemas_taticos.md) | P0 | /tatica/esquemas |
| TL-064 | [Marcação](07_tatica_treino/064_marcacao.md) | P0 | /tatica/marcacao |
| TL-065 | [Instruções individuais](07_tatica_treino/065_instrucoes_individuais.md) | P0 | /tatica/individual |
| TL-066 | [Treino semanal](07_tatica_treino/066_treino_semanal.md) | P1 | /treino |
| TL-067 | [Condição do elenco](07_tatica_treino/067_condicao_do_elenco.md) | P0 | /treino/condicao |
| TL-068 | [Treino individual — atletas](07_tatica_treino/068_treino_individual_atletas.md) | P1 | /treino/individual |
| TL-069 | [Treino individual — plano](07_tatica_treino/069_treino_individual_plano.md) | P1 | /treino/individual?id=... |
| TL-070 | [Evolução](07_tatica_treino/070_evolucao.md) | P1 | /treino/evolucao |
| TL-135 | [Editar sessão do dia](07_tatica_treino/135_editar_sessao_do_dia.md) | P1 | Treino · calendário |

### Mercado de transferências (17)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-071 | [Mercado — busca e visão geral](08_mercado/071_mercado_busca_e_visao_geral.md) | P0 | /mercado |
| TL-072 | [Alvo de mercado](08_mercado/072_alvo_de_mercado.md) | P0 | /mercado/alvo |
| TL-073 | [Proposta de compra](08_mercado/073_proposta_de_compra.md) | P0 | /mercado/proposta |
| TL-074 | [Minhas propostas](08_mercado/074_minhas_propostas.md) | P0 | /mercado/propostas |
| TL-075 | [Negociação](08_mercado/075_negociacao.md) | P0 | /mercado/negociacao |
| TL-076 | [Minhas vendas](08_mercado/076_minhas_vendas.md) | P0 | /mercado/vendas |
| TL-077 | [Ofertas de venda](08_mercado/077_ofertas_de_venda.md) | P0 | /mercado/vendas/propostas |
| TL-078 | [Empréstimos — ofertas e listagens](08_mercado/078_emprestimos_ofertas_e_listagens.md) | P0 | /mercado/emprestimos |
| TL-079 | [Proposta de empréstimo](08_mercado/079_proposta_de_emprestimo.md) | P0 | /mercado/emprestimo |
| TL-080 | [Histórico de transferências](08_mercado/080_historico_de_transferencias.md) | P1 | /mercado/historico |
| TL-081 | [Oferta recebida](08_mercado/081_oferta_recebida.md) | P0 | /mercado/oferta |
| TL-082 | [Agentes livres](08_mercado/082_agentes_livres.md) | P0 | /mercado/agentes-livres |
| TL-083 | [Mercado mundial](08_mercado/083_mercado_mundial.md) | P1 | /mercado/mundo |
| TL-125 | [Filtros do mercado](08_mercado/125_filtros_do_mercado.md) | P0 | Mercado · filtros |
| TL-126 | [Termos da negociação](08_mercado/126_termos_da_negociacao.md) | P0 | Mercado · termos |
| TL-127 | [Ajustar proposta](08_mercado/127_ajustar_proposta.md) | P0 | Mercado · contraproposta |
| TL-128 | [Listar atleta](08_mercado/128_listar_atleta.md) | P0 | Mercado · listagem |

### Gestão do clube e finanças (17)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-084 | [Finanças](09_clube_financas/084_financas.md) | P0 | /financas |
| TL-085 | [Diretoria](09_clube_financas/085_diretoria.md) | P1 | /diretoria |
| TL-088 | [Banco e crédito](09_clube_financas/088_banco_e_credito.md) | P0 | /financas/banco |
| TL-089 | [Extrato](09_clube_financas/089_extrato.md) | P1 | /extrato |
| TL-090 | [Comissão técnica](09_clube_financas/090_comissao_tecnica.md) | P1 | /comissao |
| TL-091 | [Centro de treinamento](09_clube_financas/091_centro_de_treinamento.md) | P1 | /ct |
| TL-092 | [Parceiros](09_clube_financas/092_parceiros.md) | P1 | /parceiros |
| TL-093 | [Estádio](09_clube_financas/093_estadio.md) | P1 | /estadio |
| TL-094 | [Obra do estádio](09_clube_financas/094_obra_do_estadio.md) | P0 | /estadio/obra |
| TL-095 | [Patrocínios](09_clube_financas/095_patrocinios.md) | P1 | /patrocinios |
| TL-096 | [Olheiros](09_clube_financas/096_olheiros.md) | P1 | /olheiros |
| TL-097 | [Contratar olheiro](09_clube_financas/097_contratar_olheiro.md) | P0 | /olheiros/contratar |
| TL-098 | [Missão de observação](09_clube_financas/098_missao_de_observacao.md) | P1 | /olheiros/missao |
| TL-099 | [Indicações](09_clube_financas/099_indicacoes.md) | P1 | /olheiros/indicacoes |
| TL-100 | [Relatórios de observação](09_clube_financas/100_relatorios_de_observacao.md) | P1 | /olheiros/relatorios |
| TL-101 | [Prospecto — detalhe](09_clube_financas/101_prospecto_detalhe.md) | P1 | /olheiros/prospecto |
| TL-102 | [Categorias de base](09_clube_financas/102_categorias_de_base.md) | P0 | /base |

### Carreira, conta e suporte (18)

| ID | Tela / estado | Prioridade | Rota / contexto |
|---|---|---|---|
| TL-086 | [Orçamento da diretoria](10_carreira_conta/086_orcamento_da_diretoria.md) | P0 | /diretoria/orcamento |
| TL-087 | [Teto salarial](10_carreira_conta/087_teto_salarial.md) | P0 | /financas/teto |
| TL-103 | [Conquistas](10_carreira_conta/103_conquistas.md) | P2 | /conquistas |
| TL-104 | [Ranking](10_carreira_conta/104_ranking.md) | P2 | /ranking |
| TL-105 | [Loja](10_carreira_conta/105_loja.md) | P1 | /loja |
| TL-106 | [Histórico de compras](10_carreira_conta/106_historico_de_compras.md) | P1 | /loja/historico |
| TL-107 | [Configurações](10_carreira_conta/107_configuracoes.md) | P1 | /configuracoes |
| TL-108 | [Editar perfil](10_carreira_conta/108_editar_perfil.md) | P1 | /configuracoes/perfil |
| TL-109 | [Ajuda](10_carreira_conta/109_ajuda.md) | P2 | /ajuda |
| TL-110 | [Carreiras salvas](10_carreira_conta/110_carreiras_salvas.md) | P0 | /saves |
| TL-111 | [Fim de temporada](10_carreira_conta/111_fim_de_temporada.md) | P0 | /temporada |
| TL-112 | [Demissão](10_carreira_conta/112_demissao.md) | P0 | /demissao |
| TL-113 | [Nova temporada](10_carreira_conta/113_nova_temporada.md) | P0 | /temporada/nova |
| TL-114 | [Proposta de clube](10_carreira_conta/114_proposta_de_clube.md) | P0 | /proposta-clube |
| TL-115 | [Perfil do treinador](10_carreira_conta/115_perfil_do_treinador.md) | P1 | /perfil |
| TL-116 | [Histórico da carreira](10_carreira_conta/116_historico_da_carreira.md) | P1 | /historico |
| TL-136 | [Backup e restauração](10_carreira_conta/136_backup_e_restauracao.md) | P0 | Saves · backup |
| TL-138 | [Histórico de atualizações](10_carreira_conta/138_historico_de_atualizacoes.md) | P2 | /historico.html |

