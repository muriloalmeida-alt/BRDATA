# TL Manager — Decisão pendente e resolvida

**ID:** TL-120 · **Prioridade:** P0 · **Tela/estado:** Home · decisão do dia

## Objetivo e referência obrigatória

**A aparência e navegação devem derivar da Home aprovada:** `../referencias/TL_Manager_Home_Redesign_Claude.md` e `../00_PADRAO_TRANSVERSAL.md`. Não criar identidade paralela.

Este é um handoff de produto para Claude, não implementação. Preservar a lógica de jogo, APIs, ativos, dados e destinos existentes; ajustar layout e jornada sem criar regras novas silenciosamente.

## Diagnóstico localizado

**Evidência:** revisão estática do componente; estado visual ao vivo e comportamento precisam ser validados no dispositivo.

- Código: [carreira-v2/src/screens/NewsHome.tsx · linhas 98–167](https://github.com/muriloalmeida-alt/BRDATA/blob/edf61db02df294f14d9c4439815f9969524e85bf/carreira-v2/src/screens/NewsHome.tsx#L98).
- Componente: `DailyDecision`. O CSS desta tela deve ser comparado ao padrão comum; não presumir que a aparência atual está correta só por não usar todas as classes compartilhadas.
- L115: `{detail.length ? <button type="button" className="nh-done-row" aria-expanded={more} aria-controls="nh-done-e" onClick={() => setMore(!more)}>{inner}</button> : <div className="nh-done-row">{inner…`.
- L131: `{d.route && <Link className="nh-act nh-act--main" to={'${BASE}${d.route}'} onClick={() => d.key && lembrar('dec:${d.key}')}>Responder</Link>}`.
- L132: `{onLater && <button type="button" className="nh-act" disabled={busy} onClick={async () => { setBusy(true); await onLater(); setBusy(false); }}>Deixar para depois</button>}`.
- L145: `<button key={o.id} type="button" role="radio" aria-checked={pick === o.id} className={'nh-act nh-opt${pick === o.id ? " is-on" : ""}'}`.
- L152: `<button type="button" className="nh-act nh-act--main" aria-busy={busy || undefined} aria-disabled={busy || undefined} onClick={async () => {`.

Estilos encontrados por classes do componente (verificar cascata e estado):
- `day.css:23`: `.dy-pause { margin: 4px 0 10px; padding: 10px 12px; border-left: 3px solid var(--bd-gold); background: rgba(240, 195, 90, .08); font-size: 14px; line-height: 1.35; }`.
- `newshome.css:55`: `.nh-q { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.38; }`.
- `newshome.css:56`: `.nh-ctx { margin: -2px 0 0; font-size: 12px; line-height: 1.4; color: var(--nh-muted); }`.

Preservar o conteúdo e as ações evidenciados acima, simplificando somente rótulos redundantes.

## Proposta visual e ordem de leitura

- Uma única pergunta, opções compactas, resolvida em uma linha com expansão; remover “Decidido por você”.
- Cabeçalho: aplicar o mesmo logo, alinhamento, área segura e escudo da Home; em tela subordinada, usar voltar e título contextual sem repetir cabeçalho/slogan. Se a tela for modal, manter o contexto atrás com sheet, sem novo header global.
- **Respiro superior (ajuste final de produto):** nas telas completas, reservar 12 px após a safe area antes do cabeçalho e 12–16 px do fim do cabeçalho ao título/primeiro bloco. Quando não houver cabeçalho, usar 16 px após a safe area até o primeiro conteúdo; sheets mantêm 12–16 px internos no topo. Não somar com margens antigas: aplicar uma vez no container apropriado. Manter o restante da densidade da Home e 8 px entre CTA/menu.
- Priorizar na primeira dobra o dado ou a ação que resolve a tarefa descrita acima; detalhes secundários em expansão ou navegação existente. Não apagar funcionalidades ou estados para ganhar espaço.
- Tipografia: única família natural da Home (Inter se já disponível, senão sistema), título 21/700, seção 15/600–650, item 14/600, corpo 13–14/400, meta 11–12/400–600, CTA 14/700; line-height flexível 1,35–1,45. Números/placar podem ter 16–24 px se necessários. Não usar Barlow Condensed para texto, slogans, caps ou amarelo para metadados.
- Espaçamento: 16 px de margem lateral (12 px estreito), 14–16 entre seções, 8 título–conteúdo, 10–12 de padding de superfície; linhas compactas de altura natural com alvo de toque ≥44 px. Não somar padding, margin e gap em dobro. Evitar área vazia artificial, divisores e cards em excesso.
- Fundo #0B111B, texto #F4F6FA, meta #98A6B7, superfície #121D2B e borda #263445; verde #B4E64B para ação/seleção, dourado #F0C66A só alerta. Status com texto/ícone, não somente cor.
- Rodapé, quando houver ação primária: CTA compacto e visível, com margem de 8 px para menu quando ambos existirem. Reservar espaço real no scroll, incluindo safe area/teclado; não encobrir última linha. Telas subordinadas preservam voltar e contexto sem forçar menu em modal/partida.

## Fluxo de jogo e regras de interação

Toque aplica imediatamente uma vez, sem confirmação; preservar decisão escolhida e consequência.

- Identificar estado de carregamento, erro, vazio, indisponível, pendente, resolvido e sucesso pertinentes a esse fluxo. Mostrar erro junto ao contexto e permitir tentativa segura.
- Um toque deve executar a decisão do dia e escolhas reversíveis aplicáveis; não introduzir confirmação extra. Operações destrutivas, pagamentos, contratos e compromissos financeiros mantêm proteção proporcional e consequência explícita.
- Não avançar dias/partidas nem modificar outras partes do save apenas por consulta de informação. Troca de contexto e voltar preservam estado já salvo; se edição for rascunho, sinalizar antes de descartá-la.

## Critérios de aceite obrigatórios

- [ ] Implementar o requisito visual específico: Uma única pergunta, opções compactas, resolvida em uma linha com expansão; remover “Decidido por você”.
- [ ] Validar a jornada específica: Toque aplica imediatamente uma vez, sem confirmação; preservar decisão escolhida e consequência.
- [ ] Conferir paridade com referência Home (tipografia, hierarquia, cores, geometria e foco de ação), em Safari/iPhone PWA e larguras 320, 360, 375, 390, 414 e 430 CSS px; zoom e texto longo sem corte ou rolagem horizontal não intencional.
- [ ] Respiro superior de acordo com o ajuste final: 12 px após safe area, 12–16 px entre header e conteúdo, sem margens acumuladas nem corte.
- [ ] Alvos ≥44 px, contraste AA, rótulos acessíveis, foco visível; CTA/teclado/menu não cobrem informação; scroll chega ao último item.
- [ ] Testar fadiga de cliques: tocar duas vezes rapidamente, voltar/retomar e reabrir após falha; não duplicar efeitos nem avançar estado por engano.
- [ ] Dados/rotas/ações reais permanecem acessíveis, inclusive carregamento/falha; registrar screenshots antes/depois e testes efetuados por estado. Não marcar aprovado por inspeção de código apenas.

## Entrega esperada do Claude

Alterar o componente real e CSS pertinente, reaproveitando os tokens/componentes compartilhados migrados no padrão transversal. Apresentar lista de arquivos alterados, screenshots 390 px (normal + estado crítico) e resultado dos critérios acima. Não alterar motor ou criar outra experiência sem aprovação de produto.
