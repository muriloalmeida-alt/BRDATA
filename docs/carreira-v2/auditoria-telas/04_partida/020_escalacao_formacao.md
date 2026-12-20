# TL Manager — Escalação — formação

**ID:** TL-020 · **Prioridade:** P0 · **Tela/estado:** /escalacao

## Objetivo e referência obrigatória

**A aparência e navegação devem derivar da Home aprovada:** `../referencias/TL_Manager_Home_Redesign_Claude.md` e `../00_PADRAO_TRANSVERSAL.md`. Não criar identidade paralela.

Este é um handoff de produto para Claude, não implementação. Preservar a lógica de jogo, APIs, ativos, dados e destinos existentes; ajustar layout e jornada sem criar regras novas silenciosamente.

## Diagnóstico localizado

**Evidência visual:** Homologação desktop: campo ocupa largura excessiva e cresce verticalmente; somente atacantes visíveis na primeira dobra. Tabs e rótulos com dourado e tipografia antiga.

- Código: [carreira-v2/src/screens/Lineup.tsx · linhas 91–258](https://github.com/muriloalmeida-alt/BRDATA/blob/edf61db02df294f14d9c4439815f9969524e85bf/carreira-v2/src/screens/Lineup.tsx#L91).
- Componente: `Lineup`. A tela utiliza componentes/classes compartilhados de `base.css` (onde título chega a 37 px, linha 19 px/56 px e CTA 20 px); revisar somente seletores efetivamente presentes nesta tela e migrá-los ao padrão comum.
- L133: `<h1 className="screen-title">Escale seu time.</h1>`.
- L162: `<h2 className="kicker-caps" id="lu-issues-t">Revise a escalação</h2>`.
- L186: `<Link className="cta cta--inline" to={phase === "com" ? '${BASE}/escalacao?fase=sem' : '${BASE}/escalacao'} replace>{phase === "com" ? "Ver sem bola" : "Voltar à formação"}<IconArrow className="c…`.
- L193: `<h2 className="kicker-caps" id="lu-bench-title">Banco de reservas</h2>`.
- L237: `<h2 id="au-t" className="sheet-title">Escalar automaticamente</h2>`.
- L243: `<button type="button" className="cta" aria-disabled={autoBusy || undefined} onClick={async () => {`.

Estilos encontrados por classes do componente (verificar cascata e estado):
- `lineup.css:8`: `.lu-form-btn { display: inline-flex; align-items: center; gap: 8px; min-height: var(--bd-touch); margin-right: -6px; padding: 0 6px; border: 0; background: none; color: var(--bd-text); font-family: var(--bd-font-display)…`.
- `lineup.css:22`: `.lu-name { max-width: 82px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-family: var(--bd-font-display); font-weight: 600; font-size: 13px; line-height: 1.15; text-shadow: 0 1px 4px rgba(0, 0, 0, …`.
- `lineup.css:23`: `.lu-ovr { max-width: 82px; overflow: hidden; white-space: nowrap; font-size: 11px; line-height: 1.15; color: rgba(255, 255, 255, .78); text-shadow: 0 1px 4px rgba(0, 0, 0, .8); }`.

Preservar o conteúdo e as ações evidenciados acima, simplificando somente rótulos redundantes.

## Proposta visual e ordem de leitura

- Campo proporcional e limitado na largura, camisas/nome legíveis; formação e banco compactos sem scroll horizontal.
- Cabeçalho: aplicar o mesmo logo, alinhamento, área segura e escudo da Home; em tela subordinada, usar voltar e título contextual sem repetir cabeçalho/slogan. Se a tela for modal, manter o contexto atrás com sheet, sem novo header global.
- **Respiro superior (ajuste final de produto):** nas telas completas, reservar 12 px após a safe area antes do cabeçalho e 12–16 px do fim do cabeçalho ao título/primeiro bloco. Quando não houver cabeçalho, usar 16 px após a safe area até o primeiro conteúdo; sheets mantêm 12–16 px internos no topo. Não somar com margens antigas: aplicar uma vez no container apropriado. Manter o restante da densidade da Home e 8 px entre CTA/menu.
- Priorizar na primeira dobra o dado ou a ação que resolve a tarefa descrita acima; detalhes secundários em expansão ou navegação existente. Não apagar funcionalidades ou estados para ganhar espaço.
- Tipografia: única família natural da Home (Inter se já disponível, senão sistema), título 21/700, seção 15/600–650, item 14/600, corpo 13–14/400, meta 11–12/400–600, CTA 14/700; line-height flexível 1,35–1,45. Números/placar podem ter 16–24 px se necessários. Não usar Barlow Condensed para texto, slogans, caps ou amarelo para metadados.
- Espaçamento: 16 px de margem lateral (12 px estreito), 14–16 entre seções, 8 título–conteúdo, 10–12 de padding de superfície; linhas compactas de altura natural com alvo de toque ≥44 px. Não somar padding, margin e gap em dobro. Evitar área vazia artificial, divisores e cards em excesso.
- Fundo #0B111B, texto #F4F6FA, meta #98A6B7, superfície #121D2B e borda #263445; verde #B4E64B para ação/seleção, dourado #F0C66A só alerta. Status com texto/ícone, não somente cor.
- Rodapé, quando houver ação primária: CTA compacto e visível, com margem de 8 px para menu quando ambos existirem. Reservar espaço real no scroll, incluindo safe area/teclado; não encobrir última linha. Telas subordinadas preservam voltar e contexto sem forçar menu em modal/partida.

## Fluxo de jogo e regras de interação

Toque no atleta abre troca; preservar numeração, posição e formação; validação de onze e banco.

- Identificar estado de carregamento, erro, vazio, indisponível, pendente, resolvido e sucesso pertinentes a esse fluxo. Mostrar erro junto ao contexto e permitir tentativa segura.
- Um toque deve executar a decisão do dia e escolhas reversíveis aplicáveis; não introduzir confirmação extra. Operações destrutivas, pagamentos, contratos e compromissos financeiros mantêm proteção proporcional e consequência explícita.
- Não avançar dias/partidas nem modificar outras partes do save apenas por consulta de informação. Troca de contexto e voltar preservam estado já salvo; se edição for rascunho, sinalizar antes de descartá-la.

## Critérios de aceite obrigatórios

- [ ] Implementar o requisito visual específico: Campo proporcional e limitado na largura, camisas/nome legíveis; formação e banco compactos sem scroll horizontal.
- [ ] Validar a jornada específica: Toque no atleta abre troca; preservar numeração, posição e formação; validação de onze e banco.
- [ ] Conferir paridade com referência Home (tipografia, hierarquia, cores, geometria e foco de ação), em Safari/iPhone PWA e larguras 320, 360, 375, 390, 414 e 430 CSS px; zoom e texto longo sem corte ou rolagem horizontal não intencional.
- [ ] Respiro superior de acordo com o ajuste final: 12 px após safe area, 12–16 px entre header e conteúdo, sem margens acumuladas nem corte.
- [ ] Alvos ≥44 px, contraste AA, rótulos acessíveis, foco visível; CTA/teclado/menu não cobrem informação; scroll chega ao último item.
- [ ] Testar fadiga de cliques: tocar duas vezes rapidamente, voltar/retomar e reabrir após falha; não duplicar efeitos nem avançar estado por engano.
- [ ] Dados/rotas/ações reais permanecem acessíveis, inclusive carregamento/falha; registrar screenshots antes/depois e testes efetuados por estado. Não marcar aprovado por inspeção de código apenas.

## Entrega esperada do Claude

Alterar o componente real e CSS pertinente, reaproveitando os tokens/componentes compartilhados migrados no padrão transversal. Apresentar lista de arquivos alterados, screenshots 390 px (normal + estado crítico) e resultado dos critérios acima. Não alterar motor ou criar outra experiência sem aprovação de produto.
