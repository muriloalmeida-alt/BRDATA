# TL Manager — Design system e jogabilidade transversais

A [Home aprovada](referencias/TL_Manager_Home_Redesign_Claude.md) é o padrão obrigatório. O [pré-jogo aprovado](referencias/TL_Manager_Pre_Jogo_Claude.md) complementa o fluxo de partida. Não redesenhar marca, logo, escudos ou assets. A aprovação agora estende o padrão da Home ao TL Manager; alterações compartilhadas devem ser limitadas ao app e validadas por regressão, sem afetar TL Player, admin ou marketing.

## Diagnóstico

Em `carreira-v2/src/styles/tokens.css`, Barlow Condensed e Barlow coexistem; `base.css` usa título display 37 px, linha 19 px com 56 px min-height, CTA display 20 px, caps/dourado em kicker, `.sub-head` com 20 px adicionais após safe area. Esses elementos explicam parte da falta de harmonia observada. Conferir cascata dos CSS locais; não aplicar reset amplo e cego. Home, Elenco, Escalação, Jogos e Mais foram navegados em desktop HML; prints mobile fornecidos para Home/pré-jogo. Demais telas são diagnóstico estático e requisitos para validação real.

## Referência obrigatória: tokens da Home

| Papel | Alvo CSS px / cor | Regra |
|---|---|---|
| Família | Inter se disponível, fallback sistema | Uma única fonte natural; preservar marca |
| Título | 21 / 700, LH 1,18 | Nome funcional, sem slogan |
| Seção | 15 / 600–650 | Gap de 8 px para conteúdo |
| Item / decisão | 14 / 600–700 | Confronto até 16/700 |
| Corpo | 13–14 / 400 | LH 1,35–1,45; quebra natural |
| Meta, status, data | 11–12 / 400–600 | Cinza, não dourado |
| CTA | 14 / 700–750 | Altura 44–48, sem excessos |
| Menu | 11–12 / 500, ícone 21–24 | Somente ativo verde |
| Fundo | #0B111B | Header/rodapé mesmo plano |
| Superfície | #121D2B / #131D29 | Só agrupamento útil |
| Borda | #263445 | 1 px, discreta |
| Texto | #F4F6FA | Principal |
| Meta | #98A6B7 | Secundário |
| Ação/seleção | #B4E64B / #152004 | Primário e positivo |
| Alerta/pendência | #F0C66A | Uso semântico restrito |
| Decisão resolvida | #14231A | Compacta, sem “Decidido por você” |
| Vitória | #B4E64B / #26371B | Cor + texto/ícone |
| Empate | #C2CCD8 / #283442 | Cor + texto/ícone |
| Derrota | #FF9298 / #35212A | Cor + texto/ícone |

Geometria: 390 CSS px de referência; margem lateral 16 (12 estreito); header 55 excluindo safe area; seções 14–16; título/conteúdo 8; padding card 10–12; raio 9–11; ícone conteúdo 16–18; linha lista ~8 px verticais e alvo ≥44×44. Alturas naturais, nunca fixar para textos; contraste AA e números tabulares onde útil. Placar/número principal pode ser 16–24 px, não regra geral. Não comprimir fonte para caber na dobra.

## Ajuste final do topo (prevalece sobre dimensões anteriores)

- **Respiro superior (ajuste final de produto):** nas telas completas, reservar 12 px após a safe area antes do cabeçalho e 12–16 px do fim do cabeçalho ao título/primeiro bloco. Quando não houver cabeçalho, usar 16 px após a safe area até o primeiro conteúdo; sheets mantêm 12–16 px internos no topo. Não somar com margens antigas: aplicar uma vez no container apropriado. Manter o restante da densidade da Home e 8 px entre CTA/menu.

A altura útil do header continua aproximadamente 55 px; o respiro é adicional e controlado, sem aumentar a altura de linhas ou cards. Em partida ao vivo, garantir que placar/campo continuem visíveis, usando o mínimo de 12 px após safe area e sem sobreposição. Para a Home, este adendo de 19/12 complementa a referência integral, que fica arquivada sem alteração.

## Componentes e hierarquia

- Header central idêntico à Home: logo esquerdo, sino/contador + escudo direita, sem repetir nome/ano. Subtelas usam voltar e título contextual sem repetir header; sheets/onboarding/partida não ganham menu global por obrigação.
- Listas de leitura rápida; agrupamento/accordion quando longo, chevron só se abre, preservar busca/filtro/scroll ao voltar. Um card apenas quando agrupar ajuda. Remover slogans e texto redundante, sem remover informação funcional.
- Um CTA primário por etapa, secundário neutro, destrutivo isolado. Distância CTA/menu 8 px; reservar espaço real do footer no scroll, incluir safe area e teclado. Menu Início/Elenco/Jogos/Mais nas áreas centrais.
- Campos ≥44, rótulo, erro contextual; opções simples com toque direto. Sheets com foco e fechamento acessíveis, scroll interno, sem ocultar conteúdo. Ações destrutivas, pagamentos e compromissos mantêm proteção adequada.
- Tabelas: dados prioritários em colunas alinhadas; detalhes em expansão/scroll controlado quando necessário; nada de rolagem horizontal acidental da página. Campo com proporção estável e largura máxima, camisas/nome legíveis, sem esticar no desktop.

## Jogabilidade

1. Decisão do dia aplicada ao toque sem confirmação, modo de avanço persistido e alterável em preferências. Não modificar save apenas por leitura. Uma notícia aberta na Home por padrão; eliminar duplicidade na apresentação, preservar ações e histórico.
2. Escalação: 11 titulares + 11 reservas, goleiro disponível em ambos; **completar banco preserva titulares e escolhas válidas**, preencher só vagas elegíveis. Não criar atletas ou regra de exceção; seguir política de base existente e aprovar exceção nova. CTA jogar somente quando válido; completar não é iniciar partida.
3. Partida: formação, numeração fixa, eventos, minuto, pausa/intervalo/retomada e substituições coerentes com motor; não duplicar simulação, resultado ou finanças. Não mudar probabilidade, regras ou classificação para resolver UX.
4. Mercado/finanças: validar termos e orçamento, distinguir salário/caixa/orçamento, impedir duplicação, confirmar proporcionalmente ação irreversível. Não flexibilizar regras silenciosamente.
5. Carreira/save: persistência e histórico íntegros. Em App.tsx, tratar loading, sessão expirada, conflito de save e sincronização com feedback curto, retry seguro e proteção de exclusão/sobrescrita; não fingir sucesso offline. Manter redirects existentes.
6. Se código/HML/print divergirem, conferir versão corrente e apresentar discrepância; Home e pré-jogo aprovados prevalecem no requisito de UX. Alterações de regra de negócio precisam de aprovação separada.

## Implementação e QA obrigatórios

- Inventariar tokens/estilos em `carreira-v2/src/styles/`, `ui/`, `screens/`, `App.tsx`; migrar componentes compartilhados gradualmente. Usar os componentes, gateways e assets reais; nenhuma rota paralela ou tela mockada. Fazer PRs por ciclo/módulo com evidências por tela, não um PR gigante.
- Safari/iPhone PWA em 320, 360, 375, 390, 414, 430 CSS px; desktop complementar; zoom, textos longos, tamanho de fonte, safe areas, teclado, menu/CTA sem sobreposição, contraste, foco e alvos ≥44. Validar acesso à última linha.
- Para cada tela: loading, erro, vazio, normal, conteúdo longo, bloqueios, pendente/resolvido quando relevante. Testar clique duplo, voltar, retomar e reload sem efeito duplicado; usar saves de teste para ações irreversíveis.
- Testar ciclos Home→decisão→avanço→pré-jogo→escalação→partida→pós-jogo→Home; Mercado→alvo→proposta→negociação→histórico; Nova carreira→review→save→retomar. Conferir rotas do índice, estados pertinentes, preservação de dados e regressão visual da Home.
- Entrega por MD: screenshot 390 px antes/depois (normal e crítico), lista de arquivos alterados, testes e critérios aceitos/pendentes com motivo. Não marcar aprovado por inspeção de código ou simples troca de fonte.
