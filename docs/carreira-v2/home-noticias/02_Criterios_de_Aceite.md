# QA — TL Manager / Home Notícias

Antes de implementar, documentar a versão HEAD e comparar com PR #210 (referência histórica). Validar staging antes de merge/deploy conforme processo do projeto. Não realizar alteração em produção a partir deste pacote.

## Visual / mobile
- [ ] Cabeçalho, barra inferior, marca, fontes, paleta e identidade Touchline preservados.
- [ ] Em 390 × 844, contexto da partida + decisão + início das manchetes aparecem com menos espaço vertical que a tela original (com dados equivalentes e sem cortar).
- [ ] Estádio fica restrito ao confronto; escudos reais e nomes alinhados, escalação acessível.
- [ ] Verificar 320, 360, 375, 390, 414 e 430 px; zoom/texto aumentado; nomes de clubes extensos; tela sem jogo; temporada encerrada.
- [ ] Títulos, resumos, ícones, setas, filtros, estados e botões legíveis; não há overlap, truncamento indevido nem rolagem horizontal.
- [ ] CTA fixo e TabBar sem sobreposição; última notícia e controles continuam acessíveis com safe area (Safari PWA).
- [ ] Teste em iPhone/Safari real ou ambiente de dispositivo, além de Android Chrome e desktop responsivo.

## Decisões
- [ ] Uma, duas e 3+ opções; rótulos curtos, longos; opções com efeito vazio/longos; confirmação única e loading.
- [ ] Selecionar opção não altera o save até confirmar. Efeito real mostrado antes de confirmar.
- [ ] Erro de rede, duplo toque, sessão expirada, resposta já registrada e opção indisponível não duplicam ações.
- [ ] Resolvida pelo usuário/comissão: resumo compacto, efeito expansível; nenhuma ação repetida.
- [ ] Decisão adiada, sem opções (rota), vencida, compromisso e delegação respeitam regras existentes.
- [ ] Avanço bloqueado conduz à decisão; preferência de avanço segue persistida, não pede modo novamente sem necessidade.

## Notícias
- [ ] Gerar exemplos com fatos conhecidos do save: lesão, consulta/proposta de mercado, resultado/classificação, treino, evento de outro clube ativo, decisão registrada.
- [ ] Exibir categoria, data, manchete e texto disponível; expandir/recolher no local, sem navegar.
- [ ] Notícias sem corpo adicional não inventam texto; atalho somente quando destino e contexto existem.
- [ ] Filtro Todas, Clube, Mercado, Competições, Mundo e Decisões; resultado vazio, grupos sem resultado e mudança de filtro.
- [ ] Destaques automáticos: zero, um, dois; prioridades e desempate determinísticos; sem duplicata.
- [ ] Abrir terceira fecha a aberta há mais tempo; mudar filtro, voltar, atualizar notícia, avançar dia, trocar save; resultado local consistente.
- [ ] Eventos de ligas não ativadas não entram no feed; fatos do save permanecem coerentes, ordem estável e sem duplicatas.
- [ ] Mantém a regra diária de notícia do clube e decisão/rotina existente.

## Regressão e entrega
- [ ] Testes atuais passam (incluindo day, home, week, calendar); acrescentar testes de destaque, expansão, filtros, layout de decisão e bloqueio/CTA.
- [ ] Revalidação dos fluxos Pré-jogo, Escalação, Amistoso, Avanço diário/semana/data, Preferências, Notificações, Recompensa, Propostas e encerramento de temporada.
- [ ] Sem alteração de regras financeiras, motor, save, dados do usuário, TL Player ou navegação global.
- [ ] Comparar screenshots de staging em estado pendente, resolvido, dia sem jogo, notícias abertas e recolhidas. Verificar leitura sem ajustar escala.
- [ ] Reportar alterações, arquivos modificados, testes e screenshots ao PM; se houver limitações, evidenciar e não declarar implementação completa.
