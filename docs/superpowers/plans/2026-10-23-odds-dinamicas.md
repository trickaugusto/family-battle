# Odds dinâmicas (D19) — mini-plano

> Pedido no teste manual do Plano 7 (23/10): todas as odds abriam em 3,00x e só mexiam com aposta. Desenho aprovado pelo usuário na conversa. Branch `odds-dinamicas`, a partir da `main` (pós-PR #10). Execução: coordenador no núcleo e servidor (TDD), workers `kiro` na UI.

**Regra (D19):**
- **Abertura desigual:** cada opção nasce com um valor sorteado no pote, de **6 a 14** moedas (antes: 10 pra todas), sorteado com a semente da janela.
- **Oscilação:** a odd de cada opção oscila entre **−10% e +10%**, trocando em intervalos sorteados de **5 a 15 s**. Intervalos e valores saem de uma semente **escondida** (`bet_windows.boost_seed`, fora do grant público desde a `0010`), então ninguém prevê o próximo pico.
- **A odd mostrada é a que trava:** o servidor manda a oscilação do intervalo atual em `readOdds` (nunca as futuras); a TV e o celular aplicam o mesmo número; `placeBet` recalcula com o intervalo do instante da aposta. Odd que caiu entre o toque e a gravação cai no "confirme de novo" que já existe.
- Continua igual: limites 1,10x–10,00x (15,00x turbinada), bônus de coragem, turbinadas.
- Polling das odds com a janela aberta: 3 s → **2 s** (intervalos curtos).

**Destaque (sem regra nova):** aviso grande na TV quando o bônus de coragem cai de degrau e quando entra uma turbinada; turbinada pisca na TV e no celular; seta ↑/↓ quando a odd de uma opção varia.

### Task A — núcleo puro (coordenador)
**Files:** Create `lib/game/drift.ts`, `tests/game/drift.test.ts`; Modify `lib/game/odds.ts` (`quoteOdd` aceita `driftPct`), `tests/game/odds.test.ts`, `lib/ui/odds-view.ts` (`displayOdd` repassa).
- [x] RED → GREEN: intervalos entre 5 e 15 s cobrindo a janela; oscilação inteira em [−10, 10]; determinística pela semente; opções diferentes oscilam diferente; `quoteOdd` com `driftPct` 0 igual a antes; limites mínimo/máximo respeitados; pote inicial entre 6 e 14.

### Task B — servidor (coordenador)
**Files:** Modify `lib/server/phase/effects/open-window.ts`, `lib/server/read/odds.ts`, `lib/server/battle/bet.ts`, `lib/realtime/hooks.ts` + testes em `tests/server`.
- [x] RED → GREEN: opções nascem com pote em [6, 14]; `readOdds` devolve `driftPct` por opção e `driftChangesAtMs` na janela, sem expor a semente; `placeBet` trava a odd com a oscilação do instante; aposta com odd que caiu pede reconfirmação.

**Nota (Task B):** os testes de `readOdds` foram escritos depois da implementação (que entrou junto com o contrato); os de `placeBet` e da abertura foram vistos falhar antes.

### Task C — UI (workers)
- [x] W22 TV (`ctx_91f9c51a4357`, worktree `odds-tv`): aplicar `driftPct`, setas ↑/↓, avisos de bônus e turbinada.
- [x] W23 celular (`ctx_eba9263d7de9`, worktree `odds-celular`): aplicar `driftPct` no grid e no bilhete, setas, turbinada piscando.

### Task D — fecho
- [x] Suíte completa, lint, typecheck, build; D19 no DECISOES; ROADMAP; PR.

**Resultado (23/10):** W22 e W23 mergeados; suíte completa 979 testes verdes em 149 arquivos; lint, typecheck e build limpos. Dívida: `app/tv/[code]/scenes/odds/odds-scene.tsx` com 284 linhas (o worker extraiu os avisos, mas a cena cresceu) — dividir na próxima vez que mexer.
