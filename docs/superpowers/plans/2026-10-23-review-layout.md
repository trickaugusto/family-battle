# Review de layout — mini-plano

> Review ponta a ponta pedido pelo usuário em 23/10: partida inteira com 6 pessoas (celular 390/360, admin, TV 1920×1080 e 1366×768), relatório com 22 achados e prints. Usuário aprovou "atacar todas as frentes". Branch `review-layout`, a partir da ponta da `numeracao-degustacao` (PR #13); rebase na `main` quando o #13 entrar.

Regra de trabalho: o que tem lógica (escala da TV, rótulos, plural, CTA do painel, vínculo do aparelho) vai por TDD em `lib/` ou `tests/server`; o que é só CSS é conferido com print antes e depois.

### Task 1 — Críticos
- [x] TV escala em qualquer tela: `tvScale(w, h)` puro + moldura aplica via JS (o `scale(min(100vw / 1920, …))` é CSS inválido e é descartado).
- [x] Cadastro não vincula o aparelho antes do PIN: a pessoa nova passa pela tela de criar PIN (hoje cai direto no início e qualquer um assume a conta).

### Task 2 — Altos
- [x] TV encerramento: "Saldo final de todo mundo" visível acima do trilho de patrocínio.
- [x] Início: cabeçalho não quebra com saldo de 3 dígitos nem com nome longo.
- [x] Leiloeiro: botões − e + sem encolher.
- [x] TV finalistas: cartão com foto cabe na altura; seção "apostas pagas" com conteúdo ou fora.

### Task 3 — Médios
- [x] TV apostas: rótulo da fase certo na final, colunas pelo número de mercados, opção sem reticências, sem "1 vaga · top 3" em mercado de 2 opções, bônus +0% some.
- [x] TV trilho: "OFERECIMENTO OURO" legível, sem corte.
- [x] Transição de página não esconde o HTML do servidor até hidratar.
- [x] Nomes longos: alinhamento à esquerda nos botões de nome e no "Quem levou?", espaço entre nome e moedas no ranking.
- [x] TV pódio: coluna da foto reservada quando não há foto.
- [x] Painel: uma ação principal por vez nas revelações e nas apostas.

### Task 4 — Baixos
- [x] Check-in: "Chegou ✓" numa linha, sem vão abaixo do chip. (A mesa da degustação nas apostas ficou: foi escolha da D20.)
- [x] TV: plural de votos; "Presente nº 1" sem reticências nas vendas; pódio com caixa no lugar da foto.
- [x] Cadastros: sem "Nenhum patrocinador ainda" duplicado; placeholder do prêmio cabe; aba ativa não encosta na borda.
- [x] Mínimo do pool igual no painel e nos cadastros (cozinheiros pagos, como o sorteio).
- [x] Contador do leilão: não era bug (mesma conta nos dois; o print do admin era de antes da venda).
- [x] Voto da final mostra foto e sobremesa além do número.
- [x] Card "AGORA" com texto próprio nas revelações.
- [ ] Aviso "Multiple GoTrueClient instances" no canal do Realtime: **não mexi**. Compartilhar um cliente faria telas montadas ao mesmo tempo dividirem o mesmo canal (`channel()` devolve o existente) e uma desmontagem derrubaria a outra; o aviso é inofensivo (`persistSession: false`).

### Em aberto (pergunta ao usuário)
- Organizador aparece no "Mais ricos agora" e no "Quem levou?" com moedas. Pela D3 ele não joga?

### Task 5 — Fecho
- [x] Suíte completa, lint, typecheck, build; prints de conferência; ROADMAP; PR.
