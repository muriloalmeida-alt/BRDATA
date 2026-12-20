# TL Manager — Comparar jogadores

**ID:** TL-050 · **Prioridade:** P1 · **Tela/estado:** /elenco/comparar

## Objetivo e referência obrigatória

**A aparência e navegação devem derivar da Home aprovada:** `../referencias/TL_Manager_Home_Redesign_Claude.md` e `../00_PADRAO_TRANSVERSAL.md`. Não criar identidade paralela.

Este é um handoff de produto para Claude, não implementação. Preservar a lógica de jogo, APIs, ativos, dados e destinos existentes; ajustar layout e jornada sem criar regras novas silenciosamente.

## Diagnóstico localizado

**Evidência:** revisão estática do componente; estado visual ao vivo e comportamento precisam ser validados no dispositivo.

- Código: [carreira-v2/src/screens/SquadPlus.tsx · linhas 350–397](https://github.com/muriloalmeida-alt/BRDATA/blob/edf61db02df294f14d9c4439815f9969524e85bf/carreira-v2/src/screens/SquadPlus.tsx#L350).
- Componente: `Compare`. A tela utiliza componentes/classes compartilhados de `base.css` (onde título chega a 37 px, linha 19 px/56 px e CTA 20 px); revisar somente seletores efetivamente presentes nesta tela e migrá-los ao padrão comum.
- L364: `<h1 className="screen-title">Compare lado a lado.</h1>`.
- L373: `<section className="wk-sec" aria-labelledby="cp-a"><h2 className="kicker-caps" id="cp-a">Atributos principais</h2>`.
- L379: `<button type="button" className="cta" onClick={() => setPick(true)}>{m ? "Trocar jogador" : "Escolher jogador"}</button>`.
- L380: `<button type="button" className="link-back" onClick={() => goBackTo(back)}>{extP ? "Voltar ao clube" : "Voltar ao jogador"}</button>`.
- L384: `<h2 id="cp-t" className="sheet-title">Comparar com</h2>`.
- L386: `{pool.map((p) => <button key={p.id} type="button" role="radio" aria-checked={p.id === b} className={'sheet-opt pr-opt${p.id === b ? " is-on" : ""}'} onClick={() => { setPick(false); go(p.id); }}>`.

Estilos encontrados por classes do componente (verificar cascata e estado):
- `newshome.css:155`: `.nh .nh-ctabar .cta { min-height: var(--nh-cta-h); margin: 0; padding: 0 44px; border-radius: 9px; background: var(--nh-lime); color: var(--nh-on-lime); font-family: var(--bd-font-text); font-size: 14px; font-weight: 700…`.
- `prep.css:30`: `.pr-opt small { font-family: var(--bd-font-text); font-weight: 400; font-size: 14px; color: var(--bd-muted); }`.
- `squadplus.css:12`: `.sp-cmp-col b { margin-top: 6px; font-family: var(--bd-font-display); font-size: 21px; }`.

Preservar o conteúdo e as ações evidenciados acima, simplificando somente rótulos redundantes.

## Proposta visual e ordem de leitura

- Dois jogadores em colunas simétricas, atributos alinhados e diferenças legíveis.
- Cabeçalho: aplicar o mesmo logo, alinhamento, área segura e escudo da Home; em tela subordinada, usar voltar e título contextual sem repetir cabeçalho/slogan. Se a tela for modal, manter o contexto atrás com sheet, sem novo header global.
- **Respiro superior (ajuste final de produto):** nas telas completas, reservar 12 px após a safe area antes do cabeçalho e 12–16 px do fim do cabeçalho ao título/primeiro bloco. Quando não houver cabeçalho, usar 16 px após a safe area até o primeiro conteúdo; sheets mantêm 12–16 px internos no topo. Não somar com margens antigas: aplicar uma vez no container apropriado. Manter o restante da densidade da Home e 8 px entre CTA/menu.
- Priorizar na primeira dobra o dado ou a ação que resolve a tarefa descrita acima; detalhes secundários em expansão ou navegação existente. Não apagar funcionalidades ou estados para ganhar espaço.
- Tipografia: única família natural da Home (Inter se já disponível, senão sistema), título 21/700, seção 15/600–650, item 14/600, corpo 13–14/400, meta 11–12/400–600, CTA 14/700; line-height flexível 1,35–1,45. Números/placar podem ter 16–24 px se necessários. Não usar Barlow Condensed para texto, slogans, caps ou amarelo para metadados.
- Espaçamento: 16 px de margem lateral (12 px estreito), 14–16 entre seções, 8 título–conteúdo, 10–12 de padding de superfície; linhas compactas de altura natural com alvo de toque ≥44 px. Não somar padding, margin e gap em dobro. Evitar área vazia artificial, divisores e cards em excesso.
- Fundo #0B111B, texto #F4F6FA, meta #98A6B7, superfície #121D2B e borda #263445; verde #B4E64B para ação/seleção, dourado #F0C66A só alerta. Status com texto/ícone, não somente cor.
- Rodapé, quando houver ação primária: CTA compacto e visível, com margem de 8 px para menu quando ambos existirem. Reservar espaço real no scroll, incluindo safe area/teclado; não encobrir última linha. Telas subordinadas preservam voltar e contexto sem forçar menu em modal/partida.

## Fluxo de jogo e regras de interação

Comparar mesmos critérios, preservar seleção e não inventar dados ocultos.

- Identificar estado de carregamento, erro, vazio, indisponível, pendente, resolvido e sucesso pertinentes a esse fluxo. Mostrar erro junto ao contexto e permitir tentativa segura.
- Um toque deve executar a decisão do dia e escolhas reversíveis aplicáveis; não introduzir confirmação extra. Operações destrutivas, pagamentos, contratos e compromissos financeiros mantêm proteção proporcional e consequência explícita.
- Não avançar dias/partidas nem modificar outras partes do save apenas por consulta de informação. Troca de contexto e voltar preservam estado já salvo; se edição for rascunho, sinalizar antes de descartá-la.

## Critérios de aceite obrigatórios

- [ ] Implementar o requisito visual específico: Dois jogadores em colunas simétricas, atributos alinhados e diferenças legíveis.
- [ ] Validar a jornada específica: Comparar mesmos critérios, preservar seleção e não inventar dados ocultos.
- [ ] Conferir paridade com referência Home (tipografia, hierarquia, cores, geometria e foco de ação), em Safari/iPhone PWA e larguras 320, 360, 375, 390, 414 e 430 CSS px; zoom e texto longo sem corte ou rolagem horizontal não intencional.
- [ ] Respiro superior de acordo com o ajuste final: 12 px após safe area, 12–16 px entre header e conteúdo, sem margens acumuladas nem corte.
- [ ] Alvos ≥44 px, contraste AA, rótulos acessíveis, foco visível; CTA/teclado/menu não cobrem informação; scroll chega ao último item.
- [ ] Testar retorno a partir de detalhes, estado vazio e carga de dados longa, sem perder contexto.
- [ ] Dados/rotas/ações reais permanecem acessíveis, inclusive carregamento/falha; registrar screenshots antes/depois e testes efetuados por estado. Não marcar aprovado por inspeção de código apenas.

## Entrega esperada do Claude

Alterar o componente real e CSS pertinente, reaproveitando os tokens/componentes compartilhados migrados no padrão transversal. Apresentar lista de arquivos alterados, screenshots 390 px (normal + estado crítico) e resultado dos critérios acima. Não alterar motor ou criar outra experiência sem aprovação de produto.
