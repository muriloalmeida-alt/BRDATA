# TL Manager — Ranking

**ID:** TL-104 · **Prioridade:** P2 · **Tela/estado:** /ranking

## Objetivo e referência obrigatória

**A aparência e navegação devem derivar da Home aprovada:** `../referencias/TL_Manager_Home_Redesign_Claude.md` e `../00_PADRAO_TRANSVERSAL.md`. Não criar identidade paralela.

Este é um handoff de produto para Claude, não implementação. Preservar a lógica de jogo, APIs, ativos, dados e destinos existentes; ajustar layout e jornada sem criar regras novas silenciosamente.

## Diagnóstico localizado

**Evidência:** revisão estática do componente; estado visual ao vivo e comportamento precisam ser validados no dispositivo.

- Código: [carreira-v2/src/screens/More.tsx · linhas 92–165](https://github.com/muriloalmeida-alt/BRDATA/blob/edf61db02df294f14d9c4439815f9969524e85bf/carreira-v2/src/screens/More.tsx#L92).
- Componente: `RankingScreen`. A tela utiliza componentes/classes compartilhados de `base.css` (onde título chega a 37 px, linha 19 px/56 px e CTA 20 px); revisar somente seletores efetivamente presentes nesta tela e migrá-los ao padrão comum.
- L120: `<h1 className="screen-title">Veja sua posição.</h1>`.
- L125: `{([["all", "Todos"], ["friends", "Amigos"]] as const).map(([t, l]) => <button key={t} type="button" role="tab" aria-selected={tab === t} className={'pr-tab${tab === t ? " is-on" : ""}'} onClick={…`.
- L145: `<section className="wk-sec pr-pad" aria-labelledby="rk-a"><h2 className="kicker-caps" id="rk-a">Amigos</h2>`.
- L148: `<div className="sq-tools mo-add"><input id="rk-c" className="pr-input sq-search" value={code} maxLength={12} autoCapitalize="characters" onChange={(e) => setCode(e.target.value)} />`.
- L149: `<button type="button" className="state-btn sq-filter" disabled={busy || !code.trim() || !on} onClick={add}>Adicionar</button></div>`.
- L151: `<Foot><Status msg={msg} err={err} /><button type="button" className="cta" aria-disabled={!me?.friendCode || undefined} onClick={invite}>Convidar amigo</button></Foot>`.

Estilos encontrados por classes do componente (verificar cascata e estado):
- `newshome.css:155`: `.nh .nh-ctabar .cta { min-height: var(--nh-cta-h); margin: 0; padding: 0 44px; border-radius: 9px; background: var(--nh-lime); color: var(--nh-on-lime); font-family: var(--bd-font-text); font-size: 14px; font-weight: 700…`.
- `prep.css:7`: `.pr-tab { min-height: 48px; border: 0; border-bottom: 3px solid transparent; background: none; color: var(--bd-muted); font-family: var(--bd-font-display); font-weight: 600; font-size: 19px; text-align: left; cursor: poi…`.
- `prep.css:20`: `.pr-input { width: 100%; min-height: 48px; padding: 0 14px; border: 1px solid #a9aeb7; border-radius: var(--bd-radius-sm); background: #111a28; color: var(--bd-text); font: inherit; font-size: 17px; }`.

Preservar o conteúdo e as ações evidenciados acima, simplificando somente rótulos redundantes.

## Proposta visual e ordem de leitura

- Tabs geral/amigos, posição, nome e pontuação alinhados.
- Cabeçalho: aplicar o mesmo logo, alinhamento, área segura e escudo da Home; em tela subordinada, usar voltar e título contextual sem repetir cabeçalho/slogan. Se a tela for modal, manter o contexto atrás com sheet, sem novo header global.
- **Respiro superior (ajuste final de produto):** nas telas completas, reservar 12 px após a safe area antes do cabeçalho e 12–16 px do fim do cabeçalho ao título/primeiro bloco. Quando não houver cabeçalho, usar 16 px após a safe area até o primeiro conteúdo; sheets mantêm 12–16 px internos no topo. Não somar com margens antigas: aplicar uma vez no container apropriado. Manter o restante da densidade da Home e 8 px entre CTA/menu.
- Priorizar na primeira dobra o dado ou a ação que resolve a tarefa descrita acima; detalhes secundários em expansão ou navegação existente. Não apagar funcionalidades ou estados para ganhar espaço.
- Tipografia: única família natural da Home (Inter se já disponível, senão sistema), título 21/700, seção 15/600–650, item 14/600, corpo 13–14/400, meta 11–12/400–600, CTA 14/700; line-height flexível 1,35–1,45. Números/placar podem ter 16–24 px se necessários. Não usar Barlow Condensed para texto, slogans, caps ou amarelo para metadados.
- Espaçamento: 16 px de margem lateral (12 px estreito), 14–16 entre seções, 8 título–conteúdo, 10–12 de padding de superfície; linhas compactas de altura natural com alvo de toque ≥44 px. Não somar padding, margin e gap em dobro. Evitar área vazia artificial, divisores e cards em excesso.
- Fundo #0B111B, texto #F4F6FA, meta #98A6B7, superfície #121D2B e borda #263445; verde #B4E64B para ação/seleção, dourado #F0C66A só alerta. Status com texto/ícone, não somente cor.
- Rodapé, quando houver ação primária: CTA compacto e visível, com margem de 8 px para menu quando ambos existirem. Reservar espaço real no scroll, incluindo safe area/teclado; não encobrir última linha. Telas subordinadas preservam voltar e contexto sem forçar menu em modal/partida.

## Fluxo de jogo e regras de interação

Ordenação e escopo reais, estado vazio e erro recuperável.

- Identificar estado de carregamento, erro, vazio, indisponível, pendente, resolvido e sucesso pertinentes a esse fluxo. Mostrar erro junto ao contexto e permitir tentativa segura.
- Um toque deve executar a decisão do dia e escolhas reversíveis aplicáveis; não introduzir confirmação extra. Operações destrutivas, pagamentos, contratos e compromissos financeiros mantêm proteção proporcional e consequência explícita.
- Não avançar dias/partidas nem modificar outras partes do save apenas por consulta de informação. Troca de contexto e voltar preservam estado já salvo; se edição for rascunho, sinalizar antes de descartá-la.

## Critérios de aceite obrigatórios

- [ ] Implementar o requisito visual específico: Tabs geral/amigos, posição, nome e pontuação alinhados.
- [ ] Validar a jornada específica: Ordenação e escopo reais, estado vazio e erro recuperável.
- [ ] Conferir paridade com referência Home (tipografia, hierarquia, cores, geometria e foco de ação), em Safari/iPhone PWA e larguras 320, 360, 375, 390, 414 e 430 CSS px; zoom e texto longo sem corte ou rolagem horizontal não intencional.
- [ ] Respiro superior de acordo com o ajuste final: 12 px após safe area, 12–16 px entre header e conteúdo, sem margens acumuladas nem corte.
- [ ] Alvos ≥44 px, contraste AA, rótulos acessíveis, foco visível; CTA/teclado/menu não cobrem informação; scroll chega ao último item.
- [ ] Testar retorno a partir de detalhes, estado vazio e carga de dados longa, sem perder contexto.
- [ ] Dados/rotas/ações reais permanecem acessíveis, inclusive carregamento/falha; registrar screenshots antes/depois e testes efetuados por estado. Não marcar aprovado por inspeção de código apenas.

## Entrega esperada do Claude

Alterar o componente real e CSS pertinente, reaproveitando os tokens/componentes compartilhados migrados no padrão transversal. Apresentar lista de arquivos alterados, screenshots 390 px (normal + estado crítico) e resultado dos critérios acima. Não alterar motor ou criar outra experiência sem aprovação de produto.
