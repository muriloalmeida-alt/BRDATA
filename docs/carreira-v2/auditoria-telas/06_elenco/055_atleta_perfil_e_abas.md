# TL Manager — Atleta — perfil e abas

**ID:** TL-055 · **Prioridade:** P1 · **Tela/estado:** /atleta

## Objetivo e referência obrigatória

**A aparência e navegação devem derivar da Home aprovada:** `../referencias/TL_Manager_Home_Redesign_Claude.md` e `../00_PADRAO_TRANSVERSAL.md`. Não criar identidade paralela.

Este é um handoff de produto para Claude, não implementação. Preservar a lógica de jogo, APIs, ativos, dados e destinos existentes; ajustar layout e jornada sem criar regras novas silenciosamente.

## Diagnóstico localizado

**Evidência:** revisão estática do componente; estado visual ao vivo e comportamento precisam ser validados no dispositivo.

- Código: [carreira-v2/src/screens/Athlete.tsx · linhas 37–119](https://github.com/muriloalmeida-alt/BRDATA/blob/edf61db02df294f14d9c4439815f9969524e85bf/carreira-v2/src/screens/Athlete.tsx#L37).
- Componente: `Athlete`. A tela utiliza componentes/classes compartilhados de `base.css` (onde título chega a 37 px, linha 19 px/56 px e CTA 20 px); revisar somente seletores efetivamente presentes nesta tela e migrá-los ao padrão comum.
- L52: `<Link key={t.id} className={'at-tab${tab === t.id ? " is-on" : ""}'} aria-current={tab === t.id ? "page" : undefined} to={t.id === "geral" ? q : '${q}&aba=${t.id}'}>{t.label}</Link>`.
- L60: `<Link className="row" to={m.own ? '${BASE}${m.ownTo!.ficha}' : '${q}&aba=atributos'}>`.
- L65: `<Link className="row" to={m.own ? '${BASE}${m.ownTo!.ficha}' : '${BASE}/mercado/alvo?clube=${encodeURIComponent(m.clubId)}&id=${encodeURIComponent(m.id)}'}>`.
- L75: `<h2 className="kicker-caps dy-kicker" id={'at-g-${g.grupo}'}>{g.nome}</h2>`.
- L91: `<select value={compare.b.id} onChange={(e) => navigate('${q}&aba=comparar&com=${encodeURIComponent(e.target.value)}', { replace: true })}>`.
- L108: `<Link className="cta" to={tab === "atributos" ? '${q}&aba=comparar' : '${BASE}/atleta/acoes?id=${encodeURIComponent(m.id)}'}>`.

Estilos encontrados por classes do componente (verificar cascata e estado):
- `athlete.css:13`: `.at-tab { display: flex; align-items: center; justify-content: center; min-height: 48px; color: var(--bd-muted); font-family: var(--bd-font-display); font-weight: 600; font-size: 18px; text-decoration: none; border-botto…`.
- `athlete.css:18`: `.at-bars li { display: grid; grid-template-columns: minmax(0, 1fr) 42% 32px; align-items: center; gap: 12px; min-height: 44px; border-bottom: 1px solid var(--bd-line); font-size: 15px; color: var(--bd-muted); }`.
- `athlete.css:27`: `.at-cmp li { display: grid; grid-template-columns: 40px 1fr 40px; align-items: center; min-height: 40px; border-bottom: 1px solid var(--bd-line); font-size: 15px; color: var(--bd-muted); text-align: center; }`.

Preservar os dados e ações reais mapeados no componente, mesmo quando não forem a primeira informação a aparecer.

## Proposta visual e ordem de leitura

- Resumo de identidade e condição com abas compactas e conteúdo por seção.
- Cabeçalho: aplicar o mesmo logo, alinhamento, área segura e escudo da Home; em tela subordinada, usar voltar e título contextual sem repetir cabeçalho/slogan. Se a tela for modal, manter o contexto atrás com sheet, sem novo header global.
- **Respiro superior (ajuste final de produto):** nas telas completas, reservar 12 px após a safe area antes do cabeçalho e 12–16 px do fim do cabeçalho ao título/primeiro bloco. Quando não houver cabeçalho, usar 16 px após a safe area até o primeiro conteúdo; sheets mantêm 12–16 px internos no topo. Não somar com margens antigas: aplicar uma vez no container apropriado. Manter o restante da densidade da Home e 8 px entre CTA/menu.
- Priorizar na primeira dobra o dado ou a ação que resolve a tarefa descrita acima; detalhes secundários em expansão ou navegação existente. Não apagar funcionalidades ou estados para ganhar espaço.
- Tipografia: única família natural da Home (Inter se já disponível, senão sistema), título 21/700, seção 15/600–650, item 14/600, corpo 13–14/400, meta 11–12/400–600, CTA 14/700; line-height flexível 1,35–1,45. Números/placar podem ter 16–24 px se necessários. Não usar Barlow Condensed para texto, slogans, caps ou amarelo para metadados.
- Espaçamento: 16 px de margem lateral (12 px estreito), 14–16 entre seções, 8 título–conteúdo, 10–12 de padding de superfície; linhas compactas de altura natural com alvo de toque ≥44 px. Não somar padding, margin e gap em dobro. Evitar área vazia artificial, divisores e cards em excesso.
- Fundo #0B111B, texto #F4F6FA, meta #98A6B7, superfície #121D2B e borda #263445; verde #B4E64B para ação/seleção, dourado #F0C66A só alerta. Status com texto/ícone, não somente cor.
- Rodapé, quando houver ação primária: CTA compacto e visível, com margem de 8 px para menu quando ambos existirem. Reservar espaço real no scroll, incluindo safe area/teclado; não encobrir última linha. Telas subordinadas preservam voltar e contexto sem forçar menu em modal/partida.

## Fluxo de jogo e regras de interação

Manter dados/ações conforme relação clube-atleta e disponibilidade.

- Identificar estado de carregamento, erro, vazio, indisponível, pendente, resolvido e sucesso pertinentes a esse fluxo. Mostrar erro junto ao contexto e permitir tentativa segura.
- Um toque deve executar a decisão do dia e escolhas reversíveis aplicáveis; não introduzir confirmação extra. Operações destrutivas, pagamentos, contratos e compromissos financeiros mantêm proteção proporcional e consequência explícita.
- Não avançar dias/partidas nem modificar outras partes do save apenas por consulta de informação. Troca de contexto e voltar preservam estado já salvo; se edição for rascunho, sinalizar antes de descartá-la.

## Critérios de aceite obrigatórios

- [ ] Implementar o requisito visual específico: Resumo de identidade e condição com abas compactas e conteúdo por seção.
- [ ] Validar a jornada específica: Manter dados/ações conforme relação clube-atleta e disponibilidade.
- [ ] Conferir paridade com referência Home (tipografia, hierarquia, cores, geometria e foco de ação), em Safari/iPhone PWA e larguras 320, 360, 375, 390, 414 e 430 CSS px; zoom e texto longo sem corte ou rolagem horizontal não intencional.
- [ ] Respiro superior de acordo com o ajuste final: 12 px após safe area, 12–16 px entre header e conteúdo, sem margens acumuladas nem corte.
- [ ] Alvos ≥44 px, contraste AA, rótulos acessíveis, foco visível; CTA/teclado/menu não cobrem informação; scroll chega ao último item.
- [ ] Testar retorno a partir de detalhes, estado vazio e carga de dados longa, sem perder contexto.
- [ ] Dados/rotas/ações reais permanecem acessíveis, inclusive carregamento/falha; registrar screenshots antes/depois e testes efetuados por estado. Não marcar aprovado por inspeção de código apenas.

## Entrega esperada do Claude

Alterar o componente real e CSS pertinente, reaproveitando os tokens/componentes compartilhados migrados no padrão transversal. Apresentar lista de arquivos alterados, screenshots 390 px (normal + estado crítico) e resultado dos critérios acima. Não alterar motor ou criar outra experiência sem aprovação de produto.
