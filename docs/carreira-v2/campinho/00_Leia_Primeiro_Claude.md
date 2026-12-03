# TL Manager · Campinho ao vivo e numeração fixa

## Briefing para o Claude

Implemente no TL Manager (BRDATA, rota de partida do Carreira 2.0) um campinho vertical estilo futebol de botão. Ele usa os atletas efetivamente em campo, as formações vigentes de ambas as equipes e a camisa fixa de cada atleta no clube. A animação deve exibir jogo corrido e destacar ataque perigoso, falta, escanteio, pênalti e gol dentro do campo. O usuário continua gerenciando a equipe pelos controles da partida.

Comece fazendo leitura do HEAD em que for trabalhar. A referência consultada foi `muriloalmeida-alt/BRDATA` @ `a43e754`. As pranchas são referências de estilo. Para quantidade, numeração, posições e comportamento, prevalecem os requisitos e os exemplos estruturados deste ZIP.

1. Leia [produto e design](01_Produto_e_Design.md).
2. Use [regras e integração](02_Regras_e_Integracao.md) para localizar os pontos de mudança no repositório.
3. Execute a [matriz de aceite](03_Aceite_e_QA.md). Use os [cenários determinísticos](apoio/cenarios_validacao.json) para montar fixtures na suíte existente.
4. Valide no fluxo real de partida mobile e regenere o bundle versionado de `public/carreira/` pelo build oficial do frontend.

## Ordem sugerida

| Etapa | Entrega | Prioridade | Complexidade | Dependência |
|---|---|---|---|---|
| 1 | Numeração persistida, migração e exibição no elenco | P0 | Média | Ciclo de vida de elenco e save |
| 2 | Duas escalações e formações vigentes, incluindo substituições e expulsões | P0 | Alta | Estado do jogo e regras de camisa |
| 3 | Campo, movimentação por função e ciclo de reprodução | P0 | Alta | Contrato de projeção dos dois times |
| 4 | Destaques de lances, fallback visual e QA mobile | P0 | Alta | Eventos existentes e fila visual |

O escopo inclui Liga, Copa do Brasil, amistosos e competições continentais que abrem a partida ao vivo do TL Manager. Edição manual da camisa, novo motor físico, áudio novo, replay navegável, aplicação ao TL Player e redesign da navegação ficam fora desta entrega.
