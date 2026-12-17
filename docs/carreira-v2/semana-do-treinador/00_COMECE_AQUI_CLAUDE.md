# TL Manager | A semana do treinador

**Handoff de produto e design • 16 de dezembro de 2026 • BRDATA / Touchline Manager**

Claude, implemente a jornada diária na carreira oficial. O treinador deve perceber o que mudou, decidir no contexto da notícia e chegar à partida com poucos toques. Quem quiser controlar todos os detalhes pode fazê-lo nas telas especializadas.

## Como usar o pacote

1. Leia [Requisitos](01_REQUISITOS.md), [Integração](02_INTEGRACAO.md) e [Aceite](03_ACEITE.md). Use o [mapa das 24 telas](04_MAPA.md) para localizar os arquivos.
2. Abra o [PDF aprovado](referencias/TL_Manager.pdf) e o [protótipo offline](referencias/TL_Manager.html). No HTML, use as setas do teclado para percorrer as telas. No celular, toque nas ações. As pranchas independentes estão em `pranchas/` e as telas em `telas/`.
3. Preserve integralmente a identidade visual do produto e a composição aprovada. Para estados ausentes, estenda os componentes atuais. Documente divergências antes de alterar uma decisão visual.
4. Consulte no repositório muriloalmeida-alt/BRDATA os arquivos CLAUDE.md, docs/README.md, docs/README_HANDOFF.md, docs/HANDOFF_CLAUDE.md e os requisitos vivos. Registre esta demanda conforme a governança vigente, preservando outras demandas.
5. Compare cada requisito com a versão atual. Registre arquivo, evidência, lacuna e teste. Classifique como existente validado, parcial, ausente ou pendente de validação. Reutilize regras e telas válidas. A aprovação do conceito visual não comprova entrega funcional.
6. Entregue por etapas testáveis, com evidências mobile, regressões e pendências. P0 e P1 indicam ordem de execução. Ambos integram o escopo. A aprovação final cabe ao Murilo.

## Limites do protótipo

O HTML demonstra cenários independentes. A navegação entre exemplos pode trocar atleta, data ou estado. Os textos, valores, regras de campeonato, nomes, notas, datas e resultados são ilustrativos. Preserve o contexto real em produção. As telas em PNG são referência de composição, nunca fundos de interface. O motor deve gerar os acontecimentos e aplicar as decisões. Não alterar TL Player.
