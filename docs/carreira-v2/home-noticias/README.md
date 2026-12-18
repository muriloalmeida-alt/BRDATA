# TL Manager — Home / Notícias — handoff para Claude

**Objetivo:** refinar a home existente, tornando-a uma central de comando diária compacta, legível e orientada à ação. Este pacote é uma proposta de UI/UX, não um pedido de reescrever o motor do jogo.

## Ordem de leitura
1. `01_Requisitos_e_Regras.md` — especificação funcional, visual e restrições.
2. `02_Criterios_de_Aceite.md` — checklist de QA e regressão.
3. `visual/03_Home_Referencia.html` — abra no navegador; protótipo local demonstrativo (decisão e notícias interativas).
4. `visual/04_Home_Decisao_Pendente.png` e `visual/05_Home_Decisao_Resolvida.png` — pranchas estáticas ilustrativas.

O protótipo e as pranchas foram reconstruídos a partir da proposta discutida com o PM, com os assets do próprio projeto; o histórico original de previews era temporário. A referência definitiva para comportamento é a especificação. Os exemplos de notícias são simulados, não dados reais do save. Nenhuma alteração foi feita no GitHub ou Railway.

## Instrução ao Claude
Leia todo o pacote antes de implementar. Compare com a versão atual do repositório e respeite integralmente os padrões visuais e componentes já adotados pelo TL Manager. Não altere layout global, navegação, regras de carreira ou persistência para viabilizar esta melhoria. Use as referências como direção visual fiel, não como código de produção, e valide em Safari/iPhone em homologação antes de propor merge/deploy.

## Limite de validação
As duas pranchas são mockups estáticos de 390 × 844 CSS px, exportados em 3×, com fontes e imagens originais. Não são capturas do aplicativo publicado. O HTML possui navegação demonstrativa local, sem APIs ou persistência; as ações de escalação/preparar partida apenas identificam o destino previsto. A sintaxe do JavaScript e os arquivos de apoio foram verificados, mas o protótipo e a futura implementação ainda precisam de validação visual/interativa em Safari/iPhone real.
