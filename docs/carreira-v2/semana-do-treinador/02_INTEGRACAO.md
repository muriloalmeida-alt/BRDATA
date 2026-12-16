# Integração e execução

## Contrato visual transversal · R10 · P0

- Trabalhar na carreira oficial em /carreira. Usar carreira-v2/src para React e public/js/motor para regras. Seguir o processo do repositório para gerar public/carreira. Preservar a tela congelada public/carreira.html e public/js/carreira.js. Não editar diretamente o build.
- Verificar src/styles/tokens.css, base.css, screens/Home.tsx, home.css, Week.tsx, domain/home.ts, domain/week.ts, ui/components.tsx, ui/icons.tsx, adapters/gateways.ts e domain/crests.ts em carreira-v2. Confirmar caminhos na revisão atual. Reutilizar Wordmark, Crest, TabBar, CTA, avisos, avanço rápido e componentes equivalentes.
- Fundo #080E18, fundo profundo #070F18, texto #F5F7FA, apoio #A9AEB7, linhas #2B333F, ação #B4E64B sobre texto escuro #0B1508, dourado editorial #F0C35A e perigo #EF5C62. Campo #1F6A36 e #237440. Usar variáveis do produto. Dourado reservado à hierarquia editorial e às convenções esportivas existentes.
- Barlow Condensed nos títulos e números, Barlow nos apoios. Usar public/fonts/barlow.css, marca /img/touchline/marca-t.webp, escudos pelo resolvedor oficial e cena /carreira/assets-scene/cen-02-estadio-header.webp. Garantir contraste, proporção, monograma de fallback e funcionamento com imagens indisponíveis.
- Referência de 390 × 844 CSS px. Margens de 24 px, 20 px até 360 px. Raios de 8 e 12 px, alvos mínimos de 44 px, CTA de 48 px acima da barra inferior de 64 px. Respeitar áreas seguras do iPhone, teclado, foco e rolagem. Não sobrepor CTA à última ação. Texto e ícones complementam cores. Não acrescentar uma quinta aba.
- Reproduzir cada prancha com componentes vivos. Preservar a navegação existente de cada módulo, sem criar uma segunda Home ou um segundo Mercado. Em telas pequenas, rolar conteúdo secundário mantendo prazo e ação principal legíveis.

## Plano e dependências

| Etapa | Escopo | Dependência | Evidência |
|---|---|---|---|
| 0 | Inventário e R10 | Revisão atual | Mapa de componentes, fotos das telas atuais e métricas iniciais |
| 1 | R01 e R02 | Calendário, persistência e notificações | Semana sem jogo e semana com prazo e jogo |
| 2 | R03 e R04 | Identidades, contratos, regras financeiras e fila de eventos | Compra, venda, recusa salarial e empréstimo |
| 3 | R05 e R06 | Atletas, agenda e motor de partida | Carga individual e três fases do mesmo time |
| 4 | R07 e R08 | Competições, tática e índices de busca | Clássico completo e exploração sem perda de contexto |
| 5 | R09 e regressão | Eventos, histórico e reputação | Promessa acompanhada e revisão das 24 telas |

## Comportamento técnico recomendado

1. Um único relógio por carreira. Mapear as datas oficiais já salvas antes de migrar a granularidade semanal. Preservar temporada, rodada, jogos disputados, negociações, lesões, treinos, caixa, recompensas e histórico. Migrar uma única vez com versão, cópia recuperável e teste de restauração. Diferenciar data simulada de recompensa por dia real.
2. Registrar identificador estável de evento, carreira, data e período, origem, entidades, assunto, prazo, prioridade, estado de leitura, estado da decisão e destino. Referenciar identificadores do motor. Derivar textos e ações do estado vigente. Histórico e sino compartilham a mesma origem.
3. Avançar cronologicamente até o primeiro limite entre destino, decisão crítica e partida. Processar eventos simultâneos em ordem estável e exibir todas as pendências do instante antes de consumir um prazo. Revalidar estado ao abrir e confirmar. Gravar efeitos e relógio juntos. Em falha, retornar ao último ponto consistente e oferecer nova tentativa. Bloquear duplo toque.
4. Negociação percorre enviada, análise, eventual contraproposta, acordo entre clubes, contrato, registro e conclusão. Recusa, expiração e desistência encerram a tentativa. Reservar compromissos sem duplicar gasto, liberar reservas em falha, resolver ofertas concorrentes atomicamente e impedir dupla transferência. Acordo entre clubes não equivale a atleta contratado.
5. Simular clubes de CPU sob as mesmas regras de elegibilidade, calendário, orçamento e elenco. Processar eventos devidos em lote, indexar por data e entidade, paginar históricos e evitar recalcular todas as ligas a cada renderização. Testar equivalência entre avanço manual e rápido sob a mesma semente.
6. Prever carregamento, vazio, imagem ausente, offline, reconexão, erro, dados desatualizados, temporada encerrada e intervalo sem partidas. Não mostrar conclusão de operação que falhou.

## Divergências conhecidas da demonstração

- Tela 01 abre o seletor para apresentá-lo. A experiência padrão deve preservar avanço rápido em um toque.
- Tela 10 leva ao exemplo de compra da tela 09. Em venda, manter atleta e comprador originais. Aceitar uma proposta exige confirmação contextual.
- Telas 13 a 18 exemplificam destinos comuns. Não fixar Léo como destino de todos os jogadores. Na tela 19, substituir “Ver resultado simulado” pela entrada real na partida.
- O HTML não representa todos os detalhes de conversas, contratos, filtros, automações, erros, histórico e regulamentos. Estender os padrões existentes para esses estados. Nenhum atalho de demonstração deve permanecer em produção.
