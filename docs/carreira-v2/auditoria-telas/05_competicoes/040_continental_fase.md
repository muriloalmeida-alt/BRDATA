# TL Manager — Continental — fase

**ID:** TL-040 · **Prioridade:** P1 · **Tela/estado:** /continental?copa=...&fase=...

## Objetivo e referência obrigatória

**A aparência e navegação devem derivar da Home aprovada:** `../referencias/TL_Manager_Home_Redesign_Claude.md` e `../00_PADRAO_TRANSVERSAL.md`. Não criar identidade paralela.

Este é um handoff de produto para Claude, não implementação. Preservar a lógica de jogo, APIs, ativos, dados e destinos existentes; ajustar layout e jornada sem criar regras novas silenciosamente.

## Diagnóstico localizado

**Evidência:** revisão estática do componente; estado visual ao vivo e comportamento precisam ser validados no dispositivo.

- Código: [carreira-v2/src/screens/Games.tsx · linhas 211–273](https://github.com/muriloalmeida-alt/BRDATA/blob/edf61db02df294f14d9c4439815f9969524e85bf/carreira-v2/src/screens/Games.tsx#L211).
- Componente: `ContinentalScreen`. A tela utiliza componentes/classes compartilhados de `base.css` (onde título chega a 37 px, linha 19 px/56 px e CTA 20 px); revisar somente seletores efetivamente presentes nesta tela e migrá-los ao padrão comum.
- L225: `<div className="wk pr"><Head ctx="Jogos" back={back} /><h1 className="screen-title">Copas continentais.</h1><span className="tb-bar" aria-hidden="true" />`.
- L235: `<h1 className="screen-title">{cur ? cur.nome : "Copas continentais"}{cur && cur.confed.rotuloAno ? ' ${cur.confed.rotuloAno}' : ""}.</h1>`.
- L245: `<section key={g.grupo} className="wk-sec" aria-labelledby={'ct-g-${g.grupo}'}><h2 className="kicker-caps" id={'ct-g-${g.grupo}'}>Grupo {g.grupo}</h2><CTable rows={g.linhas} label={'Grupo ${g.grup…`.
- L248: `<section className="wk-sec" aria-labelledby="ct-liga"><h2 className="kicker-caps" id="ct-liga">Fase de liga · {ph.rodadas} rodadas</h2>`.
- L254: `<section className="wk-sec" aria-labelledby="ct-mm"><h2 className="kicker-caps" id="ct-mm">{ph.nome}</h2>`.
- L259: `<section className="wk-sec" aria-labelledby="ct-h"><h2 className="kicker-caps" id="ct-h">Edições anteriores</h2>`.

Estilos encontrados por classes do componente (verificar cascata e estado):
- `week.css:14`: `.wk-note { margin: 10px 0 0; font-size: 15px; color: var(--bd-muted); }`.
- `prematch.css:28`: `.state .pm-blocked { margin: 0 0 12px; text-align: left; width: 100%; max-width: 480px; }`.
- `table.css:6`: `.tb-bar { display: block; width: 38px; height: 4px; margin: 10px var(--bd-gutter) 0; border-radius: 2px; background: var(--bd-gold); }`.

Preservar o conteúdo e as ações evidenciados acima, simplificando somente rótulos redundantes.

## Proposta visual e ordem de leitura

- Duelos e tabela de grupo legíveis, classificação sinalizada sem depender de cor.
- Cabeçalho: aplicar o mesmo logo, alinhamento, área segura e escudo da Home; em tela subordinada, usar voltar e título contextual sem repetir cabeçalho/slogan. Se a tela for modal, manter o contexto atrás com sheet, sem novo header global.
- **Respiro superior (ajuste final de produto):** nas telas completas, reservar 12 px após a safe area antes do cabeçalho e 12–16 px do fim do cabeçalho ao título/primeiro bloco. Quando não houver cabeçalho, usar 16 px após a safe area até o primeiro conteúdo; sheets mantêm 12–16 px internos no topo. Não somar com margens antigas: aplicar uma vez no container apropriado. Manter o restante da densidade da Home e 8 px entre CTA/menu.
- Priorizar na primeira dobra o dado ou a ação que resolve a tarefa descrita acima; detalhes secundários em expansão ou navegação existente. Não apagar funcionalidades ou estados para ganhar espaço.
- Tipografia: única família natural da Home (Inter se já disponível, senão sistema), título 21/700, seção 15/600–650, item 14/600, corpo 13–14/400, meta 11–12/400–600, CTA 14/700; line-height flexível 1,35–1,45. Números/placar podem ter 16–24 px se necessários. Não usar Barlow Condensed para texto, slogans, caps ou amarelo para metadados.
- Espaçamento: 16 px de margem lateral (12 px estreito), 14–16 entre seções, 8 título–conteúdo, 10–12 de padding de superfície; linhas compactas de altura natural com alvo de toque ≥44 px. Não somar padding, margin e gap em dobro. Evitar área vazia artificial, divisores e cards em excesso.
- Fundo #0B111B, texto #F4F6FA, meta #98A6B7, superfície #121D2B e borda #263445; verde #B4E64B para ação/seleção, dourado #F0C66A só alerta. Status com texto/ícone, não somente cor.
- Rodapé, quando houver ação primária: CTA compacto e visível, com margem de 8 px para menu quando ambos existirem. Reservar espaço real no scroll, incluindo safe area/teclado; não encobrir última linha. Telas subordinadas preservam voltar e contexto sem forçar menu em modal/partida.

## Fluxo de jogo e regras de interação

Mostrar regras e fase corretas; retorno mantém competição.

- Identificar estado de carregamento, erro, vazio, indisponível, pendente, resolvido e sucesso pertinentes a esse fluxo. Mostrar erro junto ao contexto e permitir tentativa segura.
- Um toque deve executar a decisão do dia e escolhas reversíveis aplicáveis; não introduzir confirmação extra. Operações destrutivas, pagamentos, contratos e compromissos financeiros mantêm proteção proporcional e consequência explícita.
- Não avançar dias/partidas nem modificar outras partes do save apenas por consulta de informação. Troca de contexto e voltar preservam estado já salvo; se edição for rascunho, sinalizar antes de descartá-la.

## Critérios de aceite obrigatórios

- [ ] Implementar o requisito visual específico: Duelos e tabela de grupo legíveis, classificação sinalizada sem depender de cor.
- [ ] Validar a jornada específica: Mostrar regras e fase corretas; retorno mantém competição.
- [ ] Conferir paridade com referência Home (tipografia, hierarquia, cores, geometria e foco de ação), em Safari/iPhone PWA e larguras 320, 360, 375, 390, 414 e 430 CSS px; zoom e texto longo sem corte ou rolagem horizontal não intencional.
- [ ] Respiro superior de acordo com o ajuste final: 12 px após safe area, 12–16 px entre header e conteúdo, sem margens acumuladas nem corte.
- [ ] Alvos ≥44 px, contraste AA, rótulos acessíveis, foco visível; CTA/teclado/menu não cobrem informação; scroll chega ao último item.
- [ ] Testar retorno a partir de detalhes, estado vazio e carga de dados longa, sem perder contexto.
- [ ] Dados/rotas/ações reais permanecem acessíveis, inclusive carregamento/falha; registrar screenshots antes/depois e testes efetuados por estado. Não marcar aprovado por inspeção de código apenas.

## Entrega esperada do Claude

Alterar o componente real e CSS pertinente, reaproveitando os tokens/componentes compartilhados migrados no padrão transversal. Apresentar lista de arquivos alterados, screenshots 390 px (normal + estado crítico) e resultado dos critérios acima. Não alterar motor ou criar outra experiência sem aprovação de produto.
