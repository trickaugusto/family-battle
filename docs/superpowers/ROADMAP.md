# Family Battle — Roteiro de implementação

Controle de andamento do MVP (Natal 2026). Qualquer sessão nova começa por aqui.

**Specs:** `docs/regras-de-negocio.md` · `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md`
**Decisões:** `docs/superpowers/DECISOES.md`
**Revisão pré-início:** `docs/revisao-geral.md`

## Estado atual (19/10/2026)

> ### RETOMADA DO PLANO 7 — leia isto primeiro (19/10, sessão interrompida por limite)
>
> **Branch:** `plano-7` (6 commits, último `0e8c6d7`). **Plano:** `plans/2026-10-19-tv-patrocinio-trofeus.md` — as checkboxes das Tasks 1–5 estão marcadas e as notas de implementação foram escritas lá.
>
> **ATUALIZAÇÃO 19/10 14h40 (sessão Kiro) — onde parou:**
> - **Feito:** Tasks 1–6 e **Onda 1 inteira (Tasks 10–15) integrada na `plano-7`** (merges `--no-ff` de W1 `tv-shell`, W2 `tv-entrada-odds`, W3 `tv-revelacoes`). 443 testes `tests/ui tests/game` verdes, typecheck limpo. Worktrees e branches da Onda 1 **removidos**; o Run `run_38b3a79ee674` não tem mais worker vivo.
> - **RED do logo resolvido** (`ba12410`): lacuna do teste — `createSignedUrls` devolve `signedUrl: null` pra objeto inexistente no bucket privado; o teste agora sobe um arquivo de verdade antes de assinar.
> - **`ResultRow` estendido** pro W3 (`score`, `votes`, `authorName`, `dessert`) — ver nota nas Tasks 14–15 do plano.
> - **Próximo:** contrato do `<PhotoInput>` (pra W6 e W7 não colidirem), despachar a **Onda 2** (W4 Task 16, W5 Task 17, W6 Task 18, W7 Tasks 19–20) e, em paralelo, a espinha serial do coordenador: **Tasks 7, 8, 9**.
>
> **Onda 2 via Orca CANCELADA (19/10 15h40).** Os workers subiram como worktree top-level e sem o agente rodando (terminal zsh puro); o retry como `new-child` ficou 45 min sem produzir nada. Todos parados, liberados e removidos (nenhum trabalho perdido: 0 arquivos, 0 commits). **A execução voltou a ser centralizada nesta sessão**, sem Orca.
>
> **Causa achada (19/10 15h50):** às 14:12 o kiro-cli atualizou o pre block do shell (`~/.zshrc`/`~/.zprofile`), que passou a embrulhar todo shell interativo no `kiro-cli-term` (um PTY aninhado). Dentro do Orca isso engole o comando de launch do agente — por isso a Onda 1 (antes das 14:12) funcionou e tudo depois ficou num zsh vazio. Corrigido com `[[ "$TERM_PROGRAM" == "Orca" ]] && export PROCESS_LAUNCHED_BY_Q=1` no topo dos dois arquivos (backups `*.bak-orca-20261019`). Teste: **W4 (Task 16) relançado como `ctx_54cb65fe021d`**, worktree filho `tv-leilao`, `kiro-cli chat --tui` rodando.
>
> **Onda 2 relançada (19/10 15h52), Run `run_38b3a79ee674`, worktrees filhos em `~/orca/workspaces/family-battle/`, `kiro-cli` confirmado nos 4:**
>
> | Pista | Tasks | Dispatch | Worktree | Estado |
> | --- | --- | --- | --- | --- |
> | W4 | 16 (cena `auction`) | `ctx_54cb65fe021d` | `tv-leilao` | **mergeado** (`506b2c5`) |
> | W5 | 17 (cena `closing`) | `ctx_6692448cf4c5` | `tv-encerramento` | **mergeado** (`fb2721c`) |
> | W6 | 18 (aba Patrocinadores + troféus) | `ctx_a0f7b41fcfcf` | `admin-patrocinio` | **mergeado** (`ddef113`) |
> | W7 | 19–20 (oferecimento master, home reativa, `<PhotoInput>`) | `ctx_797582716f64` | `master-foto` | **mergeado** (`0804642`, `7feab13`) |
>
> **Onda 2 fechada (19/10 16h15):** os 4 mergeados, worktrees removidos, nenhum worker vivo. Suíte completa: **838 testes verdes em 139 arquivos**. Tasks 8 e 9 do coordenador também **feitas** (19/10 16h45).
>
> **ESTADO EM 19/10 16h45 — onde parou:** Tasks **1–20 feitas** na `plano-7`. Suíte completa **850 testes verdes em 140 arquivos**, lint/typecheck limpos, **`npm run build` limpo** (o build pegou um bug de integração da Onda 1 que typecheck/testes não pegam: a cena `entrance` é Server Component e o shell client a importava — corrigido passando a cena como slot do `page.tsx`). Nenhum worker vivo.
> **Falta:** Tasks 21–23 (fluidez em `final`, `admin`, `entry`) — combinado esperar o **teste manual do usuário no PR #8**; e Task 24 (fecho: `db:reset` do zero, suíte, build, teste à mão da TV e das fotos, DECISOES D14–D17, nota do spec §2.2, revisão independente, PR).
> **Pro teste manual (Task 24):** o "JÁ ENTRARAM" da TV é renderizado no servidor e só se atualiza na troca de fase ou no cadastro novo (que emite `people`, mas o `router.refresh()` do canal só roda em `phase`). Quem só **cria o PIN** não emite nada. Conferir no teste e, se incomodar, emitir `people` no `enterWithPin` + `router.refresh()` também em `people` na TV.
>
> **Onda 3 (fluidez) despachada (19/10 16h55)** — usuário confirmou que o PR #8 já foi testado à mão; padrão mantido. Run `run_38b3a79ee674`, worktrees filhos, `kiro-cli` confirmado nos 4:
>
> | Pista | Task | Dispatch | Worktree | Estado |
> | --- | --- | --- | --- | --- |
> | W8 | 21 (`final`) | `ctx_8b3152a34d2a` | `fluidez-final` | **mergeado** (`3d14e4f`) |
> | W9 | 22, painel do admin (`advance-button`, `checkin-list`, `day-panel`, `switch-person-link`, `admin/loading.tsx`) | `ctx_2a099effde78` | `fluidez-admin-dia` | **mergeado** (`3263261`, `a242095`) |
> | W10 | 22, cadastros + participantes (`pool-form`, `rename-modal`, `row-actions`, 2 `loading.tsx`) | `ctx_4e1a55924cb7` | `fluidez-admin-cadastros` | **mergeado** (`bb0d1f5`, `9b9349c`) |
> | W11 | 23, investigação **read-only** do `entry` (relatório no `worker_done`; escopo decidido com o usuário depois) | `ctx_fff0d7e42478` | `entry-investigacao` | **relatório entregue**, worktree removido — aguardando escolha de escopo do usuário |
>
> **ESTADO EM 19/10 17h30 — onde parou:** Tasks **1–22 feitas**; Task 23 com o passo 1 (investigação) feito e **escopo aguardando o usuário** (opções no plano). Suíte completa **870 testes verdes em 143 arquivos**, lint/typecheck/build limpos, nenhum worker vivo. Depois: Task 24 (fecho).
> **Intermitência observada:** na 1ª rodada da suíte completa pós-Onda 3, 2 testes de `tests/server/battle/final-vote.test.ts` estouraram os 20 s; isolado passa 3/3 e a 2ª rodada completa deu 870/870. Mesma família do PR #9 (lentidão sob carga, não regressão — a Onda 3 não toca `lib/server`). No fecho, rodar a suíte completa 3× pra medir.
>
> **ESTADO EM 19/10 19h10 — onde parou:** Tasks **1–23 feitas** (entry: spinner no cadastro + indicador "Entrando…" no PIN, opção 2 escolhida pelo usuário; W12 mergeado `9615f17`/`79f256f`). Task 24: `db:reset` do zero ok (0013 aplica, bucket `event-media` privado), `npm run seed` ok; suíte completa **875/875 em 144 arquivos, 3 de 3 rodadas**; lint/typecheck/build limpos; D14–D17 no DECISOES e nota da TV no spec §2.2. **Revisão independente: APPROVED** (worker `ctx_907dd561ef25`, só leitura, 19/10 19h15) — 0 Critical, 0 Important, as 5 promessas do Review Focus confirmadas item a item; 2 Minors opcionais adiados (comentário em `readMe.eligibility`; `auction-scene.tsx` com 164 linhas, extrair `MysteryIcon`/`SaleRow` se crescer). **PR #10 aberto** (`plano-7` → `main`, 19/10 19h20). **Falta:** teste à mão do usuário em cima do PR (TV 1920×1080 + fotos, Task 24 Steps 3–4); ajuste que aparecer vira commit no PR; depois merge. **Combinado (19/10 19h35):** teste manual → merge do PR #10 → planejar o **Plano 8 (deploy)** já em seguida, antes de qualquer outra frente; o Plano 8 começa pelas duas pendências de segurança (canal Broadcast privado, R12; `balance_ranking` restrito ao evento) e só depois sobe Vercel + Supabase Cloud, ping diário e ensaio `TEST`.
>
> **2ª rodada de ajustes do teste manual (23/10 12h30)** — workers `kiro`, worktrees filhos. Coordenador: `MeRead.ownDishPhotoUrl` (foto já enviada da sobremesa). Diagnóstico: os 3 patrocinadores cadastrados não apareciam porque estavam com "Pago" desligado (RLS esconde por desenho) — vira aviso no cartão.
>
> | Pista | Escopo | Dispatch | Worktree | Estado |
> | --- | --- | --- | --- | --- |
> | W19 | Cadastros: textos que não cabem, foto já enviada no `<PhotoInput>` (`currentUrl`), "Salvo ✓" nos troféus, aviso de não pago | `ctx_091ecedee5b2` | `ajuste2-cadastros-fotos` | **mergeado** |
> | W20 | TV centralizada/escalada em qualquer monitor, margem colada, estado "todo mundo respondeu" | `ctx_a264fd636929` | `ajuste2-tv-odds` | **mergeado** |
> | W21 | TV sem texto piscando nas revelações, "VENDAS E REVENDAS" legível | `ctx_dbcc7c04d443` | `ajuste2-tv-cenas` | **mergeado** |
>
> **Em aberto com o usuário:** odds mais dinâmicas (variação a cada X segundos) — muda regra do jogo, aguardando decisão.
>
> **ESTADO EM 19/10 21h30 — onde parou:** rodada de ajustes **fechada**: W13–W18 mergeados na `plano-7` e no PR #10. Suíte completa **922 testes verdes em 145 arquivos**, lint/typecheck/build limpos, mock `NTAU` recriado, nenhum worker vivo. **Falta:** o usuário re-testar os ajustes; depois merge do PR #10 e Plano 8 (deploy).
> **Dívida menor (tamanho de arquivo, regra ~200 linhas):** `app/tv/[code]/scenes/odds/odds-scene.tsx` (261), `app/e/[code]/apostas/apostas-view.tsx` (248), `app/e/[code]/degustacao/degustacao-view.tsx` (229), `app/tv/[code]/scenes/grand/grand-scene.tsx` (218), `sponsors-manager.tsx` (202). Dividir em subcomponentes quando mexer de novo.
>
> **Rodada de ajustes do teste manual (19/10 20h40)** — o usuário testou o PR #10 de ponta a ponta. Coordenador já corrigiu: "JÁ ENTRARAM" ao vivo (`f4bcef3`) e **fotos que subiam mas não apareciam** (nenhuma leitura devolvia a foto; agora `readShowcase`, `readTasting` e `readReveal` devolvem `photoUrl` assinada). Diagnóstico da "odd errada": não é bug de conta — o mercado é pari-mutuel e a odd do bilhete inclui a própria aposta; vira clareza no slip. Workers `kiro`, worktrees filhos:
>
> | Pista | Escopo | Dispatch | Worktree | Estado |
> | --- | --- | --- | --- | --- |
> | W13 | TV `odds`: telas de espera com progresso, flick na troca de fase, rótulo do mercado margem, tela "APOSTAS FECHADAS" | `ctx_e3cf4c178878` | `ajuste-tv-odds` | **mergeado** |
> | W14 | TV `finalists`/`grand`: drama + comemoração, tirar "QUEM FEZ CADA PRATO", foto no pódio | `ctx_0ef2ed0f5c2e` | `ajuste-tv-revelacoes` | **mergeado** |
> | W15 | TV `auction`/`closing`: "VENDIDO!"/"SEM LANCE..." na TV, saldo final separado, foto do presente mais caro | `ctx_7d1a1254f2d9` | `ajuste-tv-leilao-fim` | **mergeado** |
> | W16 | Celular: hover que apaga o texto, skeletons em cascata (carteira e demais) | `ctx_cc054952f060` | `ajuste-ui-geral` | **mergeado** |
> | W17 | Celular: aposta com 0 moedas, clareza da odd no slip, fotos na vitrine/degustação, orientação da foto da sobremesa | `ctx_bf9ecb4e659e` | `ajuste-apostas-fotos` | **mergeado** |
> | W18 | Admin: UX de todas as abas dos Cadastros | `ctx_2d8fcb64f626` | `ajuste-cadastros` | **mergeado** |
>
> **Lição de orquestração:** a caixa do coordenador é *pull* — o `send` do worker só enfileira, e o aviso não interrompe o agente no meio do turno. Rodar `orca-watch <run_id>` (script em `~/.local/bin`) **entre cada passo** e, quando estiver só esperando, `orca-watch <run_id> 600000` (bloqueia até chegar algo). Vigiar: `orca orchestration check --run run_38b3a79ee674 --types "worker_done,escalation,question" --json`.
>
> **Já pronto pra Onda 2 (contratos commitados):** `app/_ui/photo-input.tsx` (assinatura fixa do `<PhotoInput>`), `SponsorsRead.awards` + `setAwardConfigAction` (`lib/server/awards/config.ts`, `lib/server/actions/awards.ts`). Specs das pistas W4–W7 (Tasks 16–20) ainda servem de referência — o conteúdo está no próprio plano.
>
> **Falta, nesta ordem:** Tasks 7, 8, 9 (servidor, banco — em série) → Tasks 16–20 (UI) → Tasks 21–23 (fluidez, depois do teste manual do PR #8) → Task 24 (fecho).
>
> *(texto original do handoff abaixo, mantido como histórico)*
>
> **Primeira coisa a fazer (RESOLVIDO em `ba12410`):** existe **1 teste RED commitado de propósito** — `tests/server/sponsors/read.test.ts > should sign the logo url`.
>
> **Como rodar teste neste repo:** o hook do rtk engole a saída do `npm test`/`npx vitest` e o relatório JSON em `.vitest/json/output.json` vem **velho**. Use `node ./node_modules/vitest/vitest.mjs run <caminho>` — exit code e saída reais.
>
> **Feito (coordenador, espinha serial no banco):** Task 1 (extrator de artboard + `qrcode` pinado), Task 2 (contratos de tipo: `SponsorsRead`, `ClosingRead`, `AuctionRead.upcoming/resales`, hooks, tópico `sponsors`), Task 2b (contrato de arquivos das cenas — `lib/ui/tv/props.ts` + 6 placeholders), Task 3 (migration `0013`: `dishes.photo_path` + bucket privado `event-media`), Task 4 (device `kind='tv'` sem pareamento, D14, com teste de RLS que trava a promessa da TV), Task 5 (patrocinadores no servidor + `readSponsors`), Task 6 (mídia no Storage, **menos** o teste RED acima).
>
> **Falta na espinha:** Task 7 (troféus no `applyClose`), Task 8 (`readClosing` + rota), Task 9 (`readAuction` com `resales` e `upcoming`). Depois as Ondas 2 (W4–W7), 3 (fluidez) e 4 (fecho).
>
> **Três workers `kiro` ficaram VIVOS no Orca** (Run `run_38b3a79ee674`), cada um num worktree próprio em `~/orca/workspaces/family-battle/`, com trabalho não commitado:
>
> | Pista | Dispatch | Worktree | Estado ao parar |
> | --- | --- | --- | --- |
> | W1 — shell da TV, cena por fase, chrome (Tasks 10–11) | `ctx_9867f2929e60` | `tv-shell` | `lib/game/sponsorship.ts`, `lib/ui/tv/scene.ts` + testes, não commitados |
> | W2 — cenas `entrance` e `odds` (Tasks 12–13) | `ctx_0c76335c2707` | `tv-entrada-odds` | `lib/ui/tv/{entrance,odds}-view.ts` + testes, não commitados |
> | W3 — cenas `finalists` e `grand` (Tasks 14–15) | `ctx_30a78e8962fa` | `tv-revelacoes` | nada escrito ainda |
>
> Decida o que fazer com eles: `orca orchestration worker-list --run run_38b3a79ee674 --json` pra ver o estado, `worker-read --dispatch <id>` pra ler, `worker-stop` + `worker-release` pra encerrar. **Os guardrails que eles receberam** (valem pra qualquer worker novo): só `npx vitest run tests/ui tests/game`; proibido `npm run test:run`, `tests/{server,db,rls}`, `npm run db:*`, `npm run dev`, `npm run build` — há **um único Postgres local** e `fileParallelism: false`, então banco é só do coordenador.
>
> **Dois achados que mudam código:** (1) `participants`, `games` e `bet_windows` têm grant **por coluna**, não por tabela (`pin_hash` e as sementes ficam fora) — `select("*")` nelas é **negado por desenho**, toda leitura precisa nomear colunas; (2) erro de constraint **aborta a transação** no Postgres, então converter 23505 em recusa (ex.: `entrance_taken`) exige SAVEPOINT (transação aninhada do Drizzle), como `insertMemberUnique` já fazia.
>
> **`npm run db:reset` rodou**, então o mock `NTAU` sumiu — `npm run seed` recria quando for testar à mão.

**Plano 7 (TV, patrocínio, troféus e fotos) FEITO e mergeado na `main` (PR #10, 23/10).** 938 testes verdes, lint/typecheck/build limpos. Teste manual do usuário em duas rodadas, ajustes incorporados no PR. **Depois dele:** odds dinâmicas (D19) + 3ª rodada de ajustes do teste manual, **mergeados (PR #12, 23/10)**. **Em PR:** separar "Sortear numeração" de "Começar a degustação" (D20, branch `numeracao-degustacao`). **Próximo:** Plano 8 (deploy). Histórico de execução abaixo.

 Plano escrito em `plans/2026-10-19-tv-patrocinio-trofeus.md` e aprovado pelo usuário; branch `plano-7` criada a partir da `main`. **Execução orquestrada** (Orca + workers `kiro`): uma espinha serial com o coordenador (tudo que toca o banco, porque o Postgres local é único e `fileParallelism: false`) e ondas de workers nas pistas puras/UI (`npx vitest run tests/ui tests/game`, nada de banco). Decisões novas D14–D17: TV sem pareamento (device `kind='tv'` com `participant_id` nulo), QR real com a dependência `qrcode`, fotos/logos no Supabase Storage (bucket privado + URL assinada + compressão no cliente) e rodízio de patrocínio como função pura. O **ensaio saiu deste plano** e virou a primeira tarefa do Plano 8 (ele cria o evento `TEST` em produção, que só existe depois do deploy). A fluidez de `final`/`entry`/`admin` é a **última onda**, depois do teste manual do PR #8.

**Plano 6 (Leilão e vitrine) FEITO e mergeado na `main` (PR #6).** 623 testes verdes, lint/typecheck/build limpos. **O polimento pós-teste manual também FOI mergeado na `main` (PR #7, 19/10).** 665 testes verdes. **Depois dele, duas coisas também já mergeadas na `main`: a fluidez UI de 4 rotas (PR #8, merge `f6ad5c5`)** — apostas, degustação, carteira, pix; dívida menor, não é plano — **e o timeout dos `tests/rls` (PR #9, merge `7b1a7b7`)**. Na `main` de hoje: **681 testes verdes**, lint/typecheck/build limpos. Ainda **sem teste manual no navegador** das 4 rotas de fluidez (foram mergeadas antes do teste); se aparecer ajuste, é polimento novo, não regressão rastreada. **Próximo: planejar o Plano 7 (TV, patrocínio, troféus e ensaio).** É só pedir "planejar o próximo passo" — não há plano "em andamento", então a próxima sessão começa escrevendo o Plano 7 com a skill `writing-plans`, e as notas pra ele estão logo abaixo ("Notas pro Plano 7") mais a dívida marcada "Pro Plano 7" na seção de dívida técnica. O teste manual no navegador do leilão foi feito pelo usuário e gerou o polimento abaixo. Entregou (14 tasks, TDD, native): presentes mistério cadastráveis em qualquer fase antes do leilão (aba "Presentes" nos Cadastros) com lance inicial por presente sorteável e guardrails (D12: 10 a 15% do piso do votante, hoje 10–30); `grand_reveal → auction` (+100 pra todos, fila sorteada com semente em `games.auction_seed`) e `auction → closed` (fila restante vira `unsold`, vitrine fecha; aviso com confirmação); painel do leiloeiro fiel ao canvas ("Vendido!" com confirmação definitiva, "Sem lance", bloqueio de saldo); tela `/leilao` (martelo, últimas vendas, "Mais ricos agora"); animação "VENDIDO!" pra todos nas vendas da casa (vibra no Android, sem replay, reduced-motion = fade; D13); `/vitrine` com registro do presente (só nome) e revenda com corrida/reconfirmação de preço.

**Polimento do leilão (pós-teste manual do Plano 6)**, branch `polimento-leilao`. Seis ajustes pedidos depois do teste no navegador: (1) "Encerrar evento" saiu de perto do "Vendido!": virou um controle discreto no fim do painel ("Encerrar leilão e evento", depois de um divisor), sempre com confirmação no cliente, mais a segunda confirmação do servidor ("Encerrar mesmo assim") quando ainda há presentes na fila; (2) "O que tinha dentro?" salva sozinho (800 ms depois da última tecla e ao sair do campo, status "Salvando…/Salvo ✓"), sem botão, e o cartão não remonta mais no refetch (`key` = `itemId`), então o foco e o texto ficam; (3) `BackButton` compartilhado (borda, fundo, "Voltar", 44 px) no leilão, vitrine e carteira; (4) `WalletPill` compartilhada (borda dourada + seta) na home, leilão e vitrine; (5) animação triste "SEM LANCE..." pra todos os celulares, nascida do diff da leitura como o "VENDIDO!" (R12), com `auction_items.passed_at` (migration `0012`) e uma região viva persistente (`AuctionMoments`) que anuncia os dois momentos; (6) o leiloeiro também vê o "SEM LANCE..." como retorno do toque. O "VENDIDO!" não mudou (só deixou de ser a região viva). O campo do nome também trava enquanto o anúncio está a caminho, e o núcleo do salvar sozinho (`lib/ui/name-autosaver.ts`) tem testes com relógio falso. 665 testes verdes, lint/typecheck/build limpos, conferido no navegador. **Mergeado na `main` (PR #7, 19/10/2026).**

**Notas pro Plano 7 (deixadas pelo Plano 6):**
- Troféus (`awards.ts`) entram no efeito de `closed` (`lib/server/phase/effects/close.ts` já tem o gancho idempotente).
- TV do leilão (canvas "TV · Leilão"): `readAuction` já entrega martelo, `recentSales` (com `toAdmin` pra destacar venda do admin) e `ranking`; faltam as revendas na lista "VENDAS E REVENDAS" (tabela `resales`) e o "A seguir" da fila.
- Encerramento na TV: mais rico, mais pobre e "presente mais caro" (com `opened_name` se registrado).
- Home reativa ao canal (dívida antiga): hoje o "VENDIDO!" só toca nas telas do leilão, da vitrine e do leiloeiro.
- Foto do presente segue pendente (ver "Pendências do usuário").

**Plano 5 (Dia do evento) FEITO e mergeado na `main` (PR #5).** Depois do merge-base, uma longa rodada de **polimento pós-teste manual** (várias frentes em worktrees, cada uma implement-and-review, todas aprovadas e integradas no PR #5 antes do merge). 497+ testes verdes, lint/typecheck/build limpos. **Próximo: planejar o Plano 6 (Leilão e vitrine).** É só pedir "planejar o próximo passo".

**O que a rodada de polimento entregou (sobre o Plano 5, tudo na `main`):**
- Página 404 no tema; roleta de suspense no sorteio; painel admin de progresso do sorteio.
- Home do participante com o sorteio embutido (esconder/revelar), card "AGORA" ciente do sorteio, e — pra quem já agiu — estados "Notas enviadas · você já avaliou", bilhete read-only de apostas com odds ("Ver minhas apostas"), e "Você está na final" pro finalista (em vez do CTA de espectador).
- Painel do organizador reconstruído fiel ao canvas ("Admin · Painel do evento"): checklist de preparação de 2 linhas (Participantes & inscrições → `/participantes`; Pool → `/cadastros`), card do código com "Na TV"/"Copiar link" (QR real adiado pro Plano 7).
- **Fluidez (piloto):** primitivos reutilizáveis em `app/_ui/` — `<PageTransition>` (framer-motion `14.3.0` exato, respeita `prefers-reduced-motion`), `<Skeleton>` (shimmer CSS), `<ButtonSpinner>` + `actionButtonClass`, helper `lib/ui/button-state.ts`. Aplicado só em **home + sorteio** (telas-piloto). **Falta replicar** nas demais — ver "Dívida técnica mapeada" abaixo.
- **Sorteio unificado:** 1 botão "Sortear sobremesa e ingrediente" sorteia os dois; o re-roll (1 só, por item) fica atrás de "Rodar novamente". Regra do servidor inalterada.
- **Aposta sem saldo:** botão "Travar aposta" desabilitado com "Saldo insuficiente" (feedback preventivo; servidor segue validando).
- **Cache por pessoa (bug corrigido):** as queryKeys do React Query agora incluem a identidade do participante (`lib/ui/person-query-key.ts`) e as 4 telas por-pessoa usam skeleton — fim do "flash do estado de outra pessoa" ao trocar de usuário no mesmo aparelho. Era só cosmético (servidor sempre resolveu a identidade por requisição).
- **Flick de loading (bug corrigido):** gate de loading padronizado em `isPending` (antes `!data`, que quebraria com placeholder) com `<Skeleton>`, aplicado também ao painel admin (`day-panel.tsx`) — some o "dois botões no primeiro load" da revelação dos finalistas, que além de feio podia disparar `advanceReveal` cedo demais.
- **Bônus de coragem comprimido na final:** mantém 30/20/10% mas com os cortes **pela metade** na final (30s/60s/90s), proporcional à janela menor; a qualificação segue 60s/120s/180s. `courageBonusPct(elapsedMs, stage)` em `lib/game/odds.ts`, propagado ao servidor (gravado) e à UI (exibido). Decisão nova (ver `DECISOES.md`).

- Plano 1 (Fundação): **feito** e mergeado na `main` (PR #1).
- Plano 2 (`lib/game`): **feito** e mergeado na `main` (PR #2).
- Plano 3 (Identidade): **feito** e mergeado na `main` (PR #3).
- Plano 4 (Pré-evento): **feito** e mergeado na `main` (PR #4). 362 testes verdes, lint/typecheck/build limpos.
- **Prazo:** sem pressa. O deploy (Vercel + Supabase Cloud) acontece **quando migrarmos pro Supabase Cloud** — fazemos os dois juntos nessa hora. Até lá, segue tudo no Supabase local. O Plano 8 (deploy) continua pendente, sem data fixada.
- **Imagens de referência** (foto da sobremesa, foto do presente do leilão) ficaram fora do Plano 4, a decidir onde entram.

**O que o Plano 4 entregou (contexto pro Plano 5):**
- Cadastro aberto pelo link (nome + papel + PIN), Pix copia-e-cola do cozinheiro, troca de papel pela pessoa (bloqueada se pago).
- Painel do organizador em `/e/[code]/admin`: participantes (marcar pago / renomear / remover), cadastros de pools (sobremesas e ingredientes), e o controle de etapas **só até `draw_closed`**.
- Sorteio secreto + 1 re-roll no servidor (semente em `draws.seed`), pools invisíveis ao cliente (só `pool_count`).
- `advancePhase` (`lib/server/phase/advance.ts`) só implementa `setup→draw_open→draw_closed`. **O Plano 5 continua daqui:** os efeitos das transições `checkin`, `tasting`, `qualif_betting`, `qualif_revealed`, `final_voting`, `final_betting`, `grand_reveal`, `auction`, `closed` ainda não existem — o `panel-view.ts` (`nextStep`) devolve `null` dessas fases em diante e precisa ganhar as etapas do dia.
- Admin ao abrir `/e/[code]` é redirecionado pro painel (não vê a home de participante). A home de participante (cook/guest) mostra card "AGORA", linha do tempo, atalho de Pix e sorteio.
- Infra reutilizável pro Plano 5: `applyCoins` (ledger), `withIdempotency`, `createParticipant`/`lateJoinCredits` (bônus coletivos), `loadSnapshot`/`checkTransition` (pré-condições de fase), `createSessionClient` (leitura RLS) e a conexão de service (`lib/server/db.ts`) pras tabelas sem policy. Auth validado localmente com `getClaims` (sem round-trip).

**Testar à mão no local:** o banco de dev e o de teste são o MESMO container Docker (porta 54322), então `npm run test:run` **zera o mock** (o `NTAU` some e o banco fica no estado do último teste). Jeito mais fácil de preparar/repor o mock:
- `npm run dev:mock` — garante PIN+pools e sobe o server; reseta só se o evento não existir (não apaga dados existentes).
- `npm run dev:mock -- --fresh` — zera o banco e recria tudo do zero (volta pro `setup`).
- `npm run seed` — repovoa (PIN+pools) **sem** resetar, se o mock sumiu por um `test:run`.
- O evento, o admin (`Patrick`) e os convidados vêm do `supabase/seed.sql` (aplicado pelo `db:reset`). PIN do admin padrão: `111111`. Código do evento: `NTAU`.
- **Reset é só local; prod é aditivo** (`db push`, sem seed) — ver AGENTS.md § Ambientes.
Não rodar `npm run build` com o `npm run dev` no ar (disputam a pasta `.next`). Medir performance só em `npm run build && npm run start` com extensões off (o volume de requests do `next dev` é inflado por HMR/Bitwarden).

**Notas pro Plano 5 (deixadas pela revisão do Plano 2):** definir qual `tiebreak_seed` alimenta cada `Rng` (uma semente por transição e ordem fixa de chamadas: `scoreQualif` → `qualifWinners`; uma por `computeAwards`); filtrar as notas só pros pratos confirmados antes de chamar `scoreQualif`/`ingredientHitCredits`/`computeAwards`; converter `bets.locked_odd` com `bpFromNumeric`/`bpToNumeric` (nunca `Number(s) * 10000`). O Realtime ("aviso + recarga", spec seção 5) e as leituras via route handler + TanStack Query também são do Plano 5 — **não** cachear saldo/odds por outro caminho.
- **Nota pro Plano 7:** a TV é um PC ligado por HDMI, **sem pareamento** (decisão de 13/10). O spec 2.2 descreve um fluxo de pareamento `kind='tv'` que o MVP não usa; o acesso de leitura da TV (como o navegador da TV lê o evento sem device vinculado) ainda precisa ser definido no Plano 7.

### Dívida técnica mapeada (minors adiados da revisão do Plano 5)

Qualquer sessão nova deve resolver estes junto do plano indicado — não some, está rastreado aqui:

- **Pro Plano 7 (TV, troféus, encerramento):**
  - **Divisão do pote (`splitPot`) em tela.** `lib/game/pot.ts` já calcula; falta exibir (tela de encerramento com a TV). Hoje nenhuma superfície mostra 1º/2º em dinheiro.
  - **Cena cheia das revelações.** O celular já acompanha por `reveal_step` (campeão aparece); a apresentação dramática de finalistas/pódio/autores é da TV.
  - **Home reativa à fase.** `home.tsx` é Server Component e não assina o canal; hoje o `router.refresh()` só dispara nas telas que montam `useEventChannel`. A home ganha um client wrapper que assina o canal.
- **Pro Plano 8 (deploy / Supabase Cloud):**
  - **Canal Broadcast privado.** `lib/realtime/channel.ts` usa canal público e gravável (qualquer um com o código de 4 letras publica avisos → amplificação de recarga, sem vazamento de dado). Fechar com canal privado + RLS em `realtime.messages` quando mexer em RLS na migração pra Cloud. Risco aceito no MVP local (ver `DECISOES.md` R12).
- **Do Plano 6 (minors da revisão da branch `leilao-vitrine`, adiados):**
  - Leituras de fase sem trava contra o `advancePhase` nas fronteiras `auction`/`closed` (venda/anúncio/cadastro no instante exato da transição). Fechar travando `events` no `advancePhase` e `for share` nos escritores.
  - "Vendido!" retentado após resposta perdida mostra "já saiu do martelo" (moedas certas) → uma chave por diálogo de confirmação; erro `not_current` some no remount do `SellForm`.
  - "comprado por" mostra o preço do leilão depois de uma revenda; aba Presentes ignora o resultado das ações (limite de 60 sem aviso); vitrine mostra "Sem saldo" enquanto a carteira carrega; `revalidatePath` órfão de `/admin/presentes`.
  - Live region do "VENDIDO!" monta junto com o texto (leitor de tela pode pular); componentes/CSS acima da meta de tamanho (`ShowcaseView`, `SellForm`, `AuctionView`, `GiftsManager`, CSS da vitrine/leiloeiro).
  - **Pré-existente (Plano 8):** `balance_ranking(p_event_id)` não restringe ao evento do chamador — qualquer um lê nomes/saldos de outro evento em `auction`/`closed`. Corrigir com migration junto do RLS da migração pra Cloud.
- **Dívida menor (qualquer sessão, sem plano fixo):**
  - **Fluidez nas telas restantes.** O padrão de fluidez (`<PageTransition>`, `<Skeleton>`, `<ButtonSpinner>`, gate `isPending`) foi aplicado nas pilotos (home + sorteio) e, em 19/10, em **apostas, degustação, carteira e pix** (3 workers em paralelo, um por rota — ver histórico). **Falta replicar em: final, entry e admin** (e subtelas cadastros/participantes). Duas coisas que a rodada de 19/10 esclareceu e valem pra quem continuar: (1) o `<PageTransition>` já é **herdado** por toda rota via `app/e/[code]/template.tsx` — não criar `template.tsx` por rota; (2) o gap real é o **`loading.tsx` próprio de cada rota**, porque sem ele a rota cai no `app/e/[code]/loading.tsx`, que é o skeleton da *home* (importa `home/home.module.css`) e mostra a forma errada na navegação. Filtro e toggle de estado local **não** é botão de ação: não leva `ButtonSpinner` nem `aria-busy` (no repo `aria-busy` significa o `pending` do `useTransition`, isto é, ação em voo).
    **Auditoria das 3 que faltam (feita em 19/10, não precisa refazer):** as três têm tamanhos bem diferentes, então não é "mais uma onda de 3 iguais".
    - `final` — 1 arquivo com `useTransition` (`final-view.tsx`), sem `loading.tsx`. Pequeno, mesma forma do que já foi feito.
    - `entry` — 9 arquivos e **nenhum** `useTransition`. É o fluxo de cadastro em passos (`entry-flow.tsx` + `welcome/name/pin/signup/confirm-step`), onde o `loading.tsx` de rota pode nem se aplicar. **Precisa de investigação antes de virar spec** — despachar às cegas aqui repetiria o erro que aconteceu com a carteira.
    - `admin` — a grande. 7 componentes com `useTransition` ainda sem o padrão (`advance-button`, `checkin-list`, `day-panel`, `pool-form`, `rename-modal`, `row-actions`, `switch-person-link`) e 3 rotas sem `loading.tsx` (`admin`, `admin/cadastros`, `admin/participantes`). Já feitos e servindo de referência: `auctioneer/sell-form.tsx`, `auctioneer/sale-confirm.tsx`, `cadastros/gifts-manager.tsx`.
    Combinado com o usuário em 19/10: fazer **em algum momento da próxima sessão**, depois do teste manual do PR #8 — se o padrão mudar com o teste no navegador, melhor descobrir antes de replicar em mais 7 componentes.
  - **`withIdempotency` do `placeBet` guarda também as falhas** (`lib/server/battle/bet.ts`): uma retentativa com a mesma chave recebe pra sempre a recusa antiga. Hoje a UI gera UUID novo por clique, então não trava ninguém; corrigir pra gravar só sucesso.
  - **Estados "encerrado" mais ricos.** O slip de aposta e o questionário já derivam fechado no cliente; falta o mesmo polimento em casos de borda (ex.: fase virou enquanto a aba estava aberta sem aviso).
  - **`tests/rls` flaka por timeout na suíte completa.** Rodando `npm run test:run` inteiro (116 arquivos, ~120 s, um worker por arquivo), testes de `tests/rls` que varrem *todas* as tabelas públicas × 2 clientes passam de 5 s e estouram o timeout padrão do Vitest — em 4 rodadas de 19/10, 2 falharam, e o teste que falha **muda** (`no-writes.test.ts`, depois `read-by-phase.test.ts`). Isolado (`npx vitest run tests/rls`) passa sempre: 35/35, 3/3 rodadas, ~1,5 s. Não é regressão de código, é o timeout apertado sob carga. **Corrigido no PR #9** (`testTimeout` e `hookTimeout` pra 20s em `vitest.config.ts`, ≈3x o pior caso medido): timeout pontual nos dois testes foi descartado porque `read-by-phase.test.ts:101` não varre tabelas — é `authedClient()` + `seedBound()` + um `rpc`, ou seja, a lentidão é de toda a pista de integração.

## Como retomar (leia primeiro)

1. Leia este "Estado atual" e a tabela de Planos.
2. **Se há um plano "em andamento":** abra o arquivo dele em `docs/superpowers/plans/` e continue da **primeira checkbox `- [ ]` aberta**; rode `npm run test:run && npm run lint && npm run typecheck` pra confirmar o estado real antes de escrever código.
3. **Se não há plano "em andamento":** o próximo passo é **planejar** o primeiro plano "pendente" (skill `writing-plans`). Não comece a implementar sem o plano escrito e aprovado pelo usuário.
4. Ao terminar cada tarefa de execução: marque as checkboxes no plano, atualize a tabela e o histórico abaixo, e faça commit.
5. O Docker precisa estar rodando pros comandos de banco (`npm run db:start`, `db:reset`).

## Planos (um por subsistema)

| # | Plano | Status | Arquivo |
| --- | --- | --- | --- |
| 1 | Fundação — projeto, Supabase local, migrations, RLS, Drizzle, ledger, idempotência, seed | feito | `plans/2026-10-13-fundacao.md` |
| 2 | `lib/game` — odds, scoring, settlement, pot, draw, boosts, phases, awards, auction, resale (TS puro, TDD) | feito | `plans/2026-10-13-lib-game.md` |
| 3 | Identidade — sessão anônima no servidor, nome + PIN, trocar de pessoa, PIN do admin, reset de PIN | feito | `plans/2026-10-13-identidade.md` |
| 4 | Pré-evento — cadastro aberto pelo link (D7–D10) com Pix do cozinheiro, painel do organizador (renomear/remover/marcar pago), pools, sorteio e re-roll | feito | `plans/2026-10-14-pre-evento.md` |
| 5 | Dia do evento — máquina de fases, check-in, questionário, apostas, revelações, realtime | feito | `plans/2026-10-15-dia-do-evento.md` |
| 6 | Leilão e vitrine | feito | `plans/2026-10-16-leilao-e-vitrine.md` |
| 7 | TV, patrocínio, troféus e fotos | feito | `plans/2026-10-19-tv-patrocinio-trofeus.md` |
| 8 | Deploy — Vercel `gru1` + Supabase Cloud `sa-east-1` + ping diário contra a pausa do Free + **ensaio** (`scripts/rehearsal.ts`, evento `TEST` com janelas de 1 min) | pendente (sem data) | — |

Status possíveis: **pendente** · **em andamento** · **feito**. (Planos 1–6 mergeados nos PRs #1–#6.)

Cada plano roda numa **branch própria** (ex.: `fundacao`) criada a partir de `main`, e termina num **PR** para revisão humana antes do merge. Ver `AGENTS.md`.

## Marco crítico

**Sem pressão de prazo no momento** (decisão de 14/10): seguimos construindo no Supabase local o que precisar, e o **deploy acontece quando migrarmos pro Supabase Cloud** — Vercel `gru1` + Supabase Cloud `sa-east-1` + ping diário feitos juntos nessa hora (Plano 8). A única amarra de calendário real continua sendo liberar o sorteio em produção **antes** do evento (sorteio ~3 semanas antes do Natal); como o prazo está folgado, não há urgência de antecipar o deploy.

## Ambientes (Supabase)

- **Local (Docker):** dev e testes. Supabase CLI como devDependency (`npx supabase`), sem instalação global. Não pausa, não custa.
- **Cloud (`sa-east-1`), plano Free:** só produção (ensaio e Natal). As mesmas migrations de `supabase/migrations` vão pra nuvem com `supabase db push`. App na Vercel `gru1`.

## Regras de código (valem pra todos os planos)

- Arquivos pequenos, uma responsabilidade cada (meta ~200 linhas/arquivo, ~40 linhas/função). Dividir schema e server actions por domínio.
- TypeScript strict, sem `any`.
- Validação de entrada com zod nas server actions; queries parametrizadas (Drizzle).
- Segredos só no servidor; `DATABASE_URL` e `SUPABASE_SERVICE_ROLE_KEY` nunca com prefixo `NEXT_PUBLIC_`. `.env.local` fora do git.
- Banco: RLS em todas as tabelas; sem policy de escrita pra `anon`/`authenticated`; `pin_hash` fora do grant de `select`; funções SQL `security definer` com `search_path` fixo.
- Dependências com versão exata (sem `^`/`~`).
- Migrations SQL são a fonte da verdade; o schema Drizzle espelha o banco.

## Skills (superpowers)

Instaladas **globalmente** em `~/.kiro/skills/` (valem pra todos os projetos; fora do git deste repo).
Origem: `obra/superpowers` @ `bb92a77741419a4ab5f06e711a283343f1ada0c3`.
Fluxo em uso: `writing-plans` (escrever cada plano) → `executing-plans` ou `subagent-driven-development` (executar), com `test-driven-development` e `verification-before-completion`.

## Pendências do usuário (não bloqueiam o código)

- [ ] Preço de cada cota de patrocínio (Entrada, Master, Ouro, Prata).
- [ ] Destino do dinheiro dos patrocínios.
- [ ] Data e horário do evento (noite de 24 ou almoço de 25).
- [x] **Fotos** (do presente aberto e da sobremesa) — **decidido em 19/10: entram no Plano 7** (D16), junto do logo do patrocinador, no Supabase Storage. Contexto original: fora do Plano 6. Dá pra fazer de graça com o Supabase Storage do plano Free (1 GB de armazenamento, 5 GB de egress/mês; ~30 fotos JPEG de 1280px ≈ 6 MB). O Free não tem transformação de imagem, então comprimir no cliente (lado maior 1280px, JPEG) e subir por URL de upload assinada gerada no servidor. Decidir em qual plano entra (7 ou 8).

## Histórico

- 13/10/2026 — Skills do superpowers instaladas globalmente. Docs de andamento criados. Arquivo de regras renomeado pra `docs/regras-de-negocio.md`.
- 13/10/2026 — Plano 1 (Fundação) escrito em `plans/2026-10-13-fundacao.md` e revisado (self-review da skill).
- 13/10/2026 — Plano 1 implementado na branch `fundacao` (execução native, 9 tasks, TDD). 33 testes verdes, lint e typecheck limpos. Self-review da branch feita (fechou corrida de idempotência e cobriu UPDATE/DELETE nos testes de RLS). PR #1 aberto, aguardando revisão/merge. **Próximo: planejar o Plano 2 (`lib/game`).**
- 13/10/2026 — PR #1 mergeado. Plano 2 (`lib/game`) escrito em `plans/2026-10-13-lib-game.md` e aprovado (execução native). Branch `lib-game` criada.
- 13/10/2026 — Plano 2, Task 1: tipos, config do evento (`parseGameConfig`) e `Rng` com semente.
- 13/10/2026 — Plano 2, Task 2: odds travadas em pontos-base e pagamento (`odds.ts`).
- 13/10/2026 — Plano 2, Task 3: abertura de mercados e validação de apostas (`markets.ts`, `bet-rules.ts`).
- 13/10/2026 — Plano 2, Task 4: notas da classificatória e desempate com semente (`scoring.ts`).
- 13/10/2026 — Plano 2, Task 5: numeração da degustação, opções do palpite e regras do questionário (`tasting.ts`, `questionnaire.ts`).
- 13/10/2026 — Plano 2, Task 6: liquidação da classificatória com mercados exclusivos (`settlement.ts`).
- 13/10/2026 — Plano 2, Task 7: duelo, margem, comissão de torcida e divisão do pote (`final.ts`, `pot.ts`).
- 13/10/2026 — Plano 2, Task 8: tamanho mínimo dos pools, sorteio e re-roll (`draw.ts`).
- 13/10/2026 — Plano 2, Task 9: turbinadas pré-sorteadas (`boosts.ts`).
- 13/10/2026 — Plano 2, Task 10: máquina de fases com bloqueios e avisos (`phases.ts`).
- 13/10/2026 — Plano 2, Task 11: bônus de fase, pódio e entrada tardia (`bonuses.ts`).
- 13/10/2026 — Plano 2, Task 12: troféus com elegibilidade e desempate por semente (`awards.ts`).
- 13/10/2026 — Plano 2, Task 13: regras do leilão e da vitrine de revenda (`auction.ts`, `resale.ts`).
- 13/10/2026 — Plano 2, Task 14: teste de pureza do `lib/game`. Revisão da branch inteira (revisor novo): 1 Important (arredondamento de `q4` no meio-ponto pulava o desempate por "gostoso") e a falta de conversão `numeric(8,4)` ↔ pontos-base, ambos corrigidos com teste RED→GREEN; 4 Minors adiados (notas pro Plano 5 no "Estado atual"). 177 testes verdes, lint e typecheck limpos. Plano 2 **feito**; PR aberto. **Próximo: planejar o Plano 3 (Identidade).**
- 13/10/2026 — PR #2 (Plano 2) mergeado na `main`. `semantic-review/` (relatórios locais do revisor) entrou no `.gitignore`. **Próximo: planejar o Plano 3 (Identidade)** numa conversa nova.
- 13/10/2026 — Plano 3 (Identidade) escrito em `plans/2026-10-13-identidade.md` e aprovado (execução native). Branch `identidade` criada a partir de `main`.
- 13/10/2026 — Plano 3 implementado (10 tasks, TDD, native): regras puras de código/PIN/bloqueio (`lib/game/identity.ts`); migration `0006_identity.sql` (coluna `has_pin` gerada, `event_public`/`event_roster` security definer, índice em `devices`); hash de PIN com scrypt e `enterWithPin` (criação, conferência, bloqueio 5×/10min, device por evento, corrida de criação); `switchPerson`, `resetPin` (desvincula todos os aparelhos do alvo) e script `npm run admin:pin`; sessão anônima no servidor + cookie httpOnly de 400 dias + `proxy.ts`; schemas zod e server actions; telas fiéis ao canvas (`/`, `/e/[code]` nome→PIN, início com "Trocar de pessoa", `/e/[code]/admin/participantes`). 239 testes verdes, lint/typecheck/build limpos. Verificação ao vivo contra o Supabase local: sign-in anônimo, criação de PIN, bloqueio e reset. PR aberto. **Próximo: revisão da branch inteira, depois planejar o Plano 4.**
- 14/10/2026 — Revisão da branch inteira (revisor novo): **aprovada**, sem Critical/Important; 2 Minors adiados (scrypt roda com a linha travada em `FOR UPDATE`; lista do admin depende da policy `read_in_event`). Teste visual do usuário achou um flick depois do PIN: a server action grava cookie e o Next redesenha a página na mesma resposta, trocando as boas-vindas pelo início. Corrigido: a action redireciona (`/e/CODE?bem-vindo=1` pra quem criou o PIN, `/e/CODE` pra quem voltou) e as boas-vindas viram tela do servidor com botão, sem timer. 244 testes verdes.
- 14/10/2026 — Decisões D7–D10 (cadastro aberto pelo link, organizador como juiz, Pix estático de R$10 pro cozinheiro, comprovante por WhatsApp) registradas em `DECISOES.md`; mudam o escopo do Plano 4.
- 14/10/2026 — PR #3 (Plano 3) mergeado na `main`. **Próximo: planejar o Plano 4 (Pré-evento + deploy)** numa conversa nova.
- 14/10/2026 — Plano 4 (Pré-evento) escrito em `plans/2026-10-14-pre-evento.md` e aprovado (execução native). Deploy e imagens saíram do escopo. Branch `pre-evento` criada a partir de `main`.
- 14/10/2026 — Plano 4, Task 1: config do seed reescrita em camelCase (fechou o bug do zod descartar chave em snake_case) e schema do `parseGameConfig` com `.strict()`. 247 testes verdes, lint/typecheck limpos.
- 14/10/2026 — Plano 4, Task 2: Pix BR Code estático (`lib/game/pix.ts`) com CRC16-CCITT-FALSE e link de WhatsApp, TS puro. 256 testes verdes.
- 14/10/2026 — Plano 4, Task 3: cadastro aberto (`createParticipant`) com member+participant+carteira, bônus tardios (`lateJoinCredits`) e idempotência; regras puras `normalizeName`/`roleFromChoice`. 271 testes verdes.
- 14/10/2026 — Plano 4, Task 4: troca de papel pela pessoa (`canChangeRole`/`changeOwnRole`, bloqueada se pago) e `setPaid` pelo organizador; checagem de admin extraída pra `identity/admin.ts`. 286 testes verdes.
- 14/10/2026 — Plano 4, Task 5: renomear e remover participante pelo organizador (`manage.ts`); dup de nome por SELECT prévio. 293 testes verdes.
- 14/10/2026 — Plano 4, Task 6: pools de sobremesa e ingrediente (`pools.ts`), cadastro/remoção só em setup. 301 testes verdes.
- 14/10/2026 — Plano 4, Task 7: migration `0007_draw_seed.sql` (coluna `draws.seed`), espelho no Drizzle e teste de RLS confirmando pools/draws invisíveis. 306 testes verdes.
- 14/10/2026 — Plano 4, Task 8: avanço de fase do pré-evento (`loadSnapshot`/`advancePhase`) com pré-condições do `phases.ts` e efeitos de draw_open (não pago→guest) e draw_closed (cria pratos+segredos). 313 testes verdes.
- 14/10/2026 — Plano 4, Task 9: sorteio e re-roll no servidor (`newSeed`/`drawItem`/`rerollItem`) com pool travado e semente gravada. 322 testes verdes.
- 14/10/2026 — Plano 4, Task 10: schemas zod e server actions do pré-evento (participantes, pools, sorteio, fase). 328 testes verdes.
- 14/10/2026 — Plano 4, Task 11: cadastro aberto na entrada (passo "Cadastre-se" → nome+papel → PIN) e tela do Pix copia-e-cola + WhatsApp. 331 testes verdes, build limpo.
- 14/10/2026 — Plano 4, Task 12: troca de papel e atalho "Pagar inscrição" na home (`roleToggle`). 336 testes verdes.
- 14/10/2026 — Plano 4, Task 13: painel do organizador — participantes (marcar pago/renomear/remover), cadastros (pools com mínimo) e etapas (liberar/fechar sorteio). 342 testes verdes, build limpo.
- 14/10/2026 — Plano 4, Task 14: tela do sorteio secreto do cozinheiro (sortear + 1 re-roll) e link na home. 346 testes verdes, build limpo.
- 14/10/2026 — Plano 4, Task 15: script `event:create` (bootstrap de evento sem seed) + `createEvent`. 350 testes verdes.
- 14/10/2026 — Plano 4, Task 16: `.env.example` com os segredos do Pix/WhatsApp; ROADMAP fechado (Plano 4 feito, deploy virou Plano 8). 350 testes verdes, build limpo.
- 14/10/2026 — Plano 4, revisão da branch inteira (revisor novo): **aprovada**. 2 Important corrigidos com TDD — (1) chave de idempotência do cadastro agora é fixa por tentativa (reusada no retry, fecha a duplicação após resposta perdida); (2) nome duplicado concorrente vira `name_taken` via savepoint (`insertMemberUnique`/`renameMemberUnique`), sem 500 nem transação abortada. 1 Minor adiado (título "R$10" fixo vs `PIX_AMOUNT_CENTS`).
- 14/10/2026 — Polimentos pré-evento no teste do usuário (mesmo PR): `proxy.ts` limpa cookie de sessão morta sem poluir o log; modal custom de renomear (fim do `window.prompt`); admin ao abrir `/e/[code]` vai pro painel (D3); "trocar de pessoa" no painel; inputs/abas/botões do cadastro centralizados.
- 14/10/2026 — Otimização de latência de auth (investigação read-only → coder+reviewer, aprovada): `getUser()` → `getClaims()` no `proxy.ts` e no `getAuthUid` (valida o JWT localmente, ES256, sem round-trip ao Auth), com paridade de sessão morta (`invalid_jwt` + fallback de cookie órfão) e dedupe por request com `React.cache()`. Segurança intacta, nenhum cache de dados. Cache de dinheiro/odds segue proibido (Plano 5 via Realtime).
- 14/10/2026 — **PR #4 (Plano 4) mergeado na `main`.** 362 testes verdes, lint/typecheck/build limpos. Branch `pre-evento` apagada. **Próximo: planejar o Plano 5 (Dia do evento)** numa conversa nova. Sem pressa de prazo; deploy fica pra quando migrarmos pro Supabase Cloud.
- 15/10/2026 — Plano 5 (Dia do evento) escrito em `plans/2026-10-15-dia-do-evento.md` e aprovado (execução native). Branch `dia-do-evento` criada a partir de `main`. Decisões de escopo: um plano só até `grand_reveal` (auction/closed ficam pros Planos 6/7); tempo real completo (Broadcast + TanStack Query); turbinadas completas; `reveal_step` pelo celular do admin (TV é do Plano 7).
- 15/10/2026 — Plano 5, Task 1: migration `0008_tasting_seed.sql` (coluna `games.tasting_seed`), espelho no Drizzle, `@tanstack/react-query` em versão exata e `QueryClientProvider` no layout. 363 testes verdes, lint/typecheck limpos.
- 15/10/2026 — Plano 5, Task 2: `loadSnapshot` preenche os campos do dia (pratos confirmados/pendentes, votantes da classificatória e da final com os finalistas fora, janela de apostas da fase atual). 372 testes verdes.
- 15/10/2026 — Plano 5, Task 3: transições `checkin` (+100 todos/+50 admin, idempotente), `tasting` (ausentes→absent/withdrawn, numeração+opções do palpite com semente em `games.tasting_seed`, dessert_name, +50 por confirmado) e `final_voting`; `closeWindowNow`. Efeitos extraídos pra `lib/server/phase/effects/`. `advanceSchema` ampliada pras fases do dia. 380 testes verdes.
- 15/10/2026 — Plano 5, Task 4: `setCheckin` (organizador marca confirmed/absent/pending só na fase `checkin`, prato do próprio evento) + action. 385 testes verdes.
- 15/10/2026 — Plano 5, Task 5: `saveRating` (upsert por `unique(voter_id,dish_id)`, corrige nota, recusa o próprio prato e fora de `tasting`, +20 `vote` uma vez na conclusão por idempotência) + schema/action. 391 testes verdes.
- 15/10/2026 — Plano 5, Task 6: migration `0009_boost_seed.sql`; efeito `applyOpenWindow` abre `qualif_betting`/`final_betting` (janela com duração do config, mercados ligados com opções semeadas em `OPTION_SEED`, turbinadas pré-sorteadas com semente em `bet_windows.boost_seed`; final deriva os 2 finalistas de `results`). 399 testes verdes.
- 15/10/2026 — Plano 5, Task 7: `placeBet` (valida papel/janela/finalista/limites/saldo/dup, `FOR UPDATE` no mercado e carteira, `quoteOdd` com totais+semente e turbinada, reconfirmação quando a odd cai, `locked_odd` via `bpToNumeric`, débito `bet_stake`, idempotente). Teste de 20 apostas concorrentes verde. 406 testes verdes.
- 15/10/2026 — Plano 5, Task 8: `qualif_revealed` — uma semente (gravada em `results.tiebreak_seed`) alimenta `scoreQualif`→`qualifWinners`; grava `results`, liquida cada mercado (payout, bet_win, `settled_at`), credita acertos do ingrediente numa linha por votante. Notas filtradas só dos pratos confirmados. 409 testes verdes.
- 15/10/2026 — Plano 5, Task 9: `grand_reveal` — `resolveFinal` (duelo, desempate por rank), liquida duel+margin, comissão de torcida (10% do real_staked), pódio +500/+300/+150 (1º/2º da final, 3º da classificatória), grava `results` da final; `dish_secrets` fica legível por RLS. `splitPot` fica como exibição (Task 16), não persistido. 413 testes verdes.
- 15/10/2026 — Plano 5, Task 10: `advanceReveal` (incrementa `events.reveal_step` nas fases de revelação, teto 2, zera ao entrar em cada revelação) + `revealView` puro (sub-passos do canvas) + action. 422 testes verdes.
- 15/10/2026 — Plano 5, Task 11: funções de leitura (`lib/server/read/{event,odds,wallet,votes,me,reveal}.ts`) testadas contra o Supabase local pela RLS real, e route handlers finos em `app/api/e/[code]/{odds,wallet,votes,me,reveal}`. 427 testes verdes, build limpo.
- 15/10/2026 — Plano 5, Task 12: Realtime "aviso + recarga" — `lib/realtime/topics.ts` (mapa puro tópico→queries, testado), `emit.ts` (Broadcast HTTP pós-commit), `channel.ts` (assina `event:{code}`, invalida por tópico, refaz tudo em reconnect/visibilitychange), `hooks.ts` (useOdds com polling de 3s das turbinadas enquanto a janela está aberta, useWallet/useVotes/useMe/useReveal). Ações do dia emitem o tópico certo. 432 testes verdes, build limpo.
- 15/10/2026 — Plano 5, Task 13: tela de degustação (`/e/[code]/degustacao`) — navegador de pratos (próprio escondido via lookup de service, não RLS), 4 perguntas com pesos, palpite do ingrediente, nota ao vivo, "Próximo prato"/"Enviar notas". `readTasting` + route handler + `useTasting`. 434 testes verdes, build limpo.
- 15/10/2026 — Plano 5, Task 14: tela de apostas (`/e/[code]/apostas`, classificatória e final) — abas de mercado, grade de odds (odd ao vivo via `quoteOdd` no cliente, TURBO), banner de bônus de coragem, slip com stepper, bilhete travado, reconfirmação de odd (R6). `lib/ui/odds-view.ts` (puro, testado); `readOdds` ganhou o número da degustação por opção. 439 testes verdes, build limpo.
- 15/10/2026 — Plano 5, Task 15: `saveFinalVote` (fase `final_voting`, finalista não vota, upsert) + telas `/final` (voto entre os 2 finalistas, estados voto/apostas/fim) e `/carteira` (saldo, filtros, extrato com `ledger-view` puro). `readReveal` ganhou o número da degustação por resultado. 448 testes verdes, build limpo.
- 15/10/2026 — Plano 5, Task 16: painel do dia do admin — `dayStep`/`isRevealPhase` puros (todas as transições draw_closed→grand_reveal), `DayPanel` client com status ao vivo (votos/relógio da janela), chips dos sub-passos de revelação, "fechar apostas agora" e avanço com confirmação (R11). 458 testes verdes, build limpo.
- 15/10/2026 — Plano 5, Task 17: home do dia (`nowCard`/`homeCta` cobrem as fases do dia com os textos do canvas, link pra degustação/apostas/final por fase) e fecho do plano. Evento `NTAU` + PIN do admin criados pra o teste manual. 461 testes verdes, build limpo.
- 15/10/2026 — Plano 5, revisão multi-modelo (NEEDS_CHANGES, 22 issues). Fix pass (todos os High/Important, TDD RED→GREEN): sementes `tasting_seed`/`boost_seed` fora do grant público (migration `0010`, teste RLS); admin não vota/dá nota; `placeBet` trava o mercado (não a opção); `readReveal` filtra por `reveal_step`; `readOdds` filtra por stage; `readVotes` fase-aware; revelações idempotentes; pódio sem depender do 3º; check-in com UI no painel; `resetDb` determinístico (fim do deadlock intermitente). 476 testes verdes.
- 15/10/2026 — Plano 5, minors baratos pós-revisão: `lib/server/read/*` propagam erro do Supabase (`unwrap`); estados "encerrado"/finalista no cliente (apostas e final) via `MeRead.isFinalist`; timeout no `emitTopic`. Minors restantes mapeados no ROADMAP ("Dívida técnica mapeada") e `DECISOES.md` R12. 479 testes verdes, lint/typecheck/build limpos, suíte roda 3× sem flutuação. **Plano 5 pronto pro PR.**
- 15/10/2026 — **PR #5 (Plano 5) mergeado na `main`** (merge commit `886febb`). Antes do merge, uma rodada de polimento pós-teste manual, cada frente num worktree próprio com implement-and-review (todas aprovadas) e integrada no PR #5: (a) pilha visual — 404, roleta de suspense no sorteio, painel admin de progresso, home com sorteio embutido, painel do organizador fiel ao canvas, checklist de 2 linhas, padding do botão de re-roll; (b) **fluidez piloto** — `app/_ui/` com `<PageTransition>` (framer-motion `14.3.0` exato), `<Skeleton>`, `<ButtonSpinner>` + `lib/ui/button-state.ts`, aplicado em home + sorteio; (c) **sorteio unificado** — 1 botão sorteia os dois, re-roll atrás de "Rodar novamente"; (d) **ui-apostas-notas** — "Notas enviadas" na home, botão de aposta desabilitado com "Saldo insuficiente", bilhete read-only com odds na home; (e) **cache por pessoa** — queryKeys com identidade do participante (`lib/ui/person-query-key.ts`) + skeleton, fim do flash entre usuários (cosmético); (f) **polimento final** — flick do painel admin resolvido com gate `isPending` (migrados os 4 gates `!data`→`isPending`), home do finalista ("Você está na final"), bilhete "Ver minhas apostas", e **bônus de coragem comprimido na final** (cortes 30/60/90s; qualif intacta 60/120/180s) via `courageBonusPct(elapsedMs, stage)`. Também: nota no AGENTS.md esclarecendo que reset é só local e prod é aditivo (`db push`, sem seed); `dev:mock`/`seed` resilientes (não recriam o evento do `seed.sql`). Diagnósticos read-only guiaram os dois bugfixes (flash entre usuários e flick de loading) e a decisão do bônus (Opção B). ~497 testes verdes, lint/typecheck/build limpos. Worktrees e branches de feature removidos; repo limpo na `main`. **Próximo: planejar o Plano 6 (Leilão e vitrine).**
- 16/10/2026 — Plano 6 (Leilão e vitrine) escrito em `plans/2026-10-16-leilao-e-vitrine.md` e aprovado (execução native). Branch `leilao-vitrine` criada a partir de `main`. Escopo: presentes cadastráveis em qualquer fase antes do leilão, lance inicial por presente sorteável com guardrails (10 a 15% do piso do votante, passos de 5), `grand_reveal → auction → closed` (troféus ficam pro Plano 7), venda definitiva com confirmação, "VENDIDO!" animado pra todos nas vendas da casa, registro do presente só com nome (foto pendente), vitrine sem animação.
- 16/10/2026 — Plano 6, Tasks 1–4: guardrails do lance inicial (`lib/game/auction-bids.ts`, D12/D13 no `DECISOES.md`); migration `0011_auction.sql` (`sold_at`, `games.auction_seed` oculta, check de preço, índice); cadastro dos presentes no servidor (`lib/server/auction/gifts.ts`, trava do jogo do leilão serializa tudo); transições `grand_reveal→auction→closed` (bônus +100, fila sorteada com semente, encerramento com aviso). Antes: `npm ci` (faltava `@tanstack/react-query` no `node_modules`). 557 testes verdes.
- 16/10/2026 — Plano 6, Tasks 5–9: venda pelo leiloeiro (`sellItem`, idempotente, item atual + carteira travados), "Sem lance" (`passCurrentItem`), registrar/anunciar (`registerGift`/`setListing`), compra na vitrine (`buyListing`, carteiras em ordem de id, corrida e reconfirmação de preço, estável 3×), leituras `readAuction`/`readShowcase`/`readGifts` + rotas + hooks; tópico `auction` → auction/showcase/gifts/wallet.
- 16/10/2026 — Plano 6, Tasks 10–14: aba "Presentes" nos Cadastros (fiel ao canvas), painel do leiloeiro (canvas "Admin · Leiloeiro"), `/leilao`, animação "VENDIDO!" (`app/_ui/sold-celebration.tsx` + `useSoldCelebration`), `/vitrine` (canvas "Celular · Vitrine de revenda"), home do leilão/encerramento. Teste manual no navegador fica com o usuário (sessão sem browser).
- 16/10/2026 — Plano 6, revisão da branch inteira (semantic_reviewer, contexto novo): NEEDS_CHANGES, 0 Critical, 2 Important corrigidos com TDD — (1) "Sem lance" retentado com chave nova removia o último presente da fila → `expectedPassCount` no `passSchema`/`passCurrentItem`; (2) quem entra no meio do leilão não aparecia no "Quem levou?" → `registerAction` emite `people` e o tópico recarrega o leilão. 10 Minors adiados (ver "Dívida técnica mapeada"). Pronto pro PR.
- 16/10/2026 — **PR #6 (Plano 6) mergeado na `main`.** Branch `leilao-vitrine` apagada. **Próximo: planejar o Plano 7 (TV, patrocínio, troféus e ensaio)** numa conversa nova — notas no "Estado atual".
- 16/10/2026 — **Polimento do leilão** (branch `polimento-leilao`, pós-teste manual do Plano 6, implement-and-review): "Encerrar leilão e evento" discreto no fim do painel com confirmação sempre; "O que tinha dentro?" salva sozinho (800 ms/blur, `key` = `itemId`, campo trava durante o anúncio); `BackButton` e `WalletPill` compartilhados; "SEM LANCE..." triste pra todos e pro leiloeiro (`passed_at`, migration `0012`, região viva única em `AuctionMoments`). Revisão: NEEDS_CHANGES só por evidência; corrigidos os 3 bloqueantes (suíte completa + build, verificação no navegador, este histórico) e os 3 menores (trava no anúncio, núcleo testável do autosave, `NoBidMoment` dividido). 665 testes verdes, lint/typecheck/build limpos. Playwright descartável a 390 px: alvos de 44 px, foco mantido digitando, 151 px entre "Vendido!" e o encerrar, as duas animações em 2 aparelhos + reduced-motion, sem replay ao recarregar.
- 19/10/2026 — **PR #7 (polimento do leilão) mergeado na `main`** (merge commit `f17c290`). Teste manual no navegador feito pelo usuário, sem novos ajustes. Branch `polimento-leilao` apagada (remota e local) e worktree removido. **Próximo: planejar o Plano 7 (TV, patrocínio, troféus e ensaio)** numa conversa nova — notas no "Estado atual".
- 19/10/2026 — **Fluidez UI em 4 rotas mergeada na `main`** (PR #8, merge `f6ad5c5`), dívida menor, branch `fluidez-telas-restantes` apagada. Primeira rodada orquestrada com Orca: 3 workers kiro em paralelo, um dono por rota (`app/e/[code]/<rota>/**` + `tests/ui`), com `app/_ui/` e `lib/ui/` read-only e a suíte de integração **proibida nos workers** — há um único Postgres local (dev = teste, porta 54322) e `vitest.config.ts` tem `fileParallelism: false`, então a pista que toca o banco não paraleliza e ficou com o coordenador. Entregou: `loading.tsx` próprio em apostas, degustação, carteira e pix (antes as quatro herdavam o skeleton da home); CTA por `buttonState` + `<ButtonSpinner>` em apostas (`apostas-cta.ts`, reusando `payout` de `lib/game/odds`) e degustação (`cta.ts`); rótulo do "Copiar código Pix" por `buttonState` (`copy-button-label.ts`, sem spinner nem `aria-busy`, porque a escrita no clipboard é instantânea). Carteira ficou só com o `loading.tsx`: não tem botão de ação, só filtros sincronizados. 681 testes verdes, lint/typecheck/build limpos.
- 19/10/2026 — **Timeout dos testes subiu pra 20s** (PR #9, merge `7b1a7b7`). `testTimeout` e `hookTimeout` em `vitest.config.ts` saíram de 5s/10s pra 20s. Causa: os testes de integração fazem signup no Auth, semeiam fixture e (em `tests/rls`) varrem todas as tabelas públicas × 2 clientes em ida-e-volta sequencial; isolados são rápidos (~1,5s o `tests/rls` inteiro, 35/35 em 3 de 3 rodadas), mas na suíte completa um teste chegava a 6s+ e estourava o teto, com o arquivo que falha mudando de rodada pra rodada — 2 de 4 rodadas vermelhas. **Não era regressão:** a `main` sozinha passava 665/665 e o diff do PR #8 não tocava nada que `tests/rls` importe. 20s é ≈3x o pior caso medido. `fileParallelism: false` ficou como estava (a serialização é proposital, por causa do Postgres único).
- 19/10/2026 — **Plano 7 (TV, patrocínio, troféus e fotos) escrito** em `plans/2026-10-19-tv-patrocinio-trofeus.md` e aprovado (execução **orquestrada**, Orca + workers `kiro`). Branch `plano-7` criada a partir da `main`. 24 tasks em 5 ondas. Escopo: rota `/tv/[code]` com as 6 cenas do canvas (entrada/QR, odds ao vivo, finalistas, grande revelação, leilão, encerramento), patrocínio nas 4 cotas (selo da entrada, oferecimento master no celular, carrossel ouro, faixa prata), troféus no efeito de `closed`, `splitPot` em tela, fotos no Storage, revendas e "A seguir" no `readAuction`, home reativa ao canal, e a fluidez restante na última onda. Decisões D14–D17; ensaio movido pro Plano 8; pendência das fotos resolvida.
- 19/10/2026 — **Plano 7 em execução orquestrada, sessão interrompida por limite de contexto.** Entregues na `plano-7` (6 commits): extrator de artboard + `qrcode`, contratos de tipo e de arquivos das cenas, migration `0013` (foto da sobremesa + bucket privado), device `kind='tv'` sem pareamento (D14) com teste de RLS travando o que a TV **não** lê, patrocinadores no servidor + `readSponsors`, e mídia no Storage com posse por tipo de foto. 1 teste RED commitado de propósito (assinatura do logo em `readSponsors`) — é o ponto de retomada. Três workers `kiro` ficaram vivos no Run `run_38b3a79ee674` com trabalho não commitado; ver o bloco de retomada no "Estado atual".
- 19/10/2026 — **Plano 7, Onda 1 integrada** (sessão retomada no Kiro). RED do logo fechado (lacuna do teste: objeto precisa existir no bucket privado pra assinar). Os três workers estavam travados em `ask` sem coordenador vivo; respondidos pelo `reply --id`, terminaram e foram mergeados na `plano-7`: W1 (Tasks 10–11, rodízio puro + shell da TV), W2 (Tasks 12–13, cenas `entrance`/`odds`), W3 (Tasks 14–15, cenas `finalists`/`grand`). Pro W3, `readReveal` ganhou `score`, `votes` (agregado por service, sem expor voto), `authorName` e `dessert` (a partir de `grand_reveal`). 443 testes ui/game verdes, typecheck limpo; worktrees e branches da Onda 1 removidos. **Próximo:** Onda 2 (W4–W7) + espinha Tasks 7–9.
- 19/10/2026 — **Plano 7, Onda 2 e espinha fechadas.** Orquestração consertada: os workers ficavam num zsh vazio porque o pre block do kiro-cli (atualizado às 14:12) embrulhava todo shell no `kiro-cli-term`, que engole o launch do Orca — exceção `PROCESS_LAUNCHED_BY_Q=1` com `TERM_PROGRAM=Orca` no `~/.zshrc`/`~/.zprofile`; e worker passou a ser `new-child` + `--setup run`. W4–W7 entregaram as Tasks 16–20 (cenas `auction` e `closing`, aba Patrocínio + troféus, oferecimento master + home reativa, `<PhotoInput>`), todas validadas e mergeadas. Coordenador: contrato dos troféus (`setAwardConfig`), Task 7 (troféus no `closed`), Task 8 (`readClosing` + rota), Task 9 (`readAuction` com revendas e "A seguir"), `MeRead.ownDishId` (foto da sobremesa na home, não no sorteio) e o fix do build da cena `entrance`. 850 testes verdes, build limpo. Caixa do coordenador é *pull*: `~/.local/bin/orca-watch`. **Próximo:** teste manual do PR #8 → Tasks 21–23; depois Task 24.
- 19/10/2026 — **Plano 7: Tasks 1–23 feitas e PR #10 aberto.** Onda 3 (fluidez em `final`, admin, cadastros, participantes e `entry`) via 5 workers Orca (W8–W12), mais a investigação read-only do `entry` (escopo escolhido pelo usuário: spinner no cadastro + "Entrando…" no PIN). Fecho: `db:reset` do zero, 875 testes verdes 3/3, lint/typecheck/build limpos, D14–D17 no DECISOES, nota da TV no spec §2.2, revisão independente APPROVED. Falta o teste à mão do usuário no PR.
- 23/10/2026 — **PR #10 (Plano 7) mergeado na `main`.** Antes: rebase sobre o upgrade do Next 16.4.3 (PR #11); 2ª rodada de ajustes do teste manual (W19–W21: cadastros e foto atual no `<PhotoInput>`, "Salvo ✓" nos troféus, aviso de patrocinador não pago, TV escalada e centralizada, estado "todo mundo respondeu", revelações sem texto piscando, vendas/revendas legível) e `MeRead.ownDishPhotoUrl`. PIN do admin no mock virou `111111`. 938 testes verdes em 146 arquivos. **Próximo:** odds dinâmicas (D19), depois Plano 8.
- 23/10/2026 — **Odds dinâmicas (D19)** na branch `odds-dinamicas` (mini-plano `plans/2026-10-23-odds-dinamicas.md`): pote inicial sorteado de 6 a 14, oscilação de ±10% em intervalos sorteados de 5 a 15 s pela semente escondida da janela, `placeBet` trava com a mesma oscilação, polling a 2 s; destaques na TV (setas, aviso de bônus caindo, ODD TURBINADA) e no celular (setas, turbinada pulsando, "Travar a X?" na reconfirmação). Coordenador no núcleo e servidor, W22/W23 na UI. 979 testes verdes, build limpo.
- 23/10/2026 — **PR #12 mergeado** (odds dinâmicas D19 + ajustes): fundo da TV sem preto; classificatória termina nos finalistas (sem o passo "Apostas pagas", teto de sub-passos por fase); trilho fixo de patrocínio na TV (prata em letreiro com logo e nome, ouro em rodízio), regra de imagem (logo contain, foto cover em caixa fixa, PNG transparente sem fundo preto, logo a 0,92); abas dos Cadastros dentro da tela; barra do master contínua; opção de cozinheiro desligada fora do setup (`canSignupAs`); mesa da degustação no painel com foto e modal de detalhes. 1002 testes verdes em 152 arquivos.
- 23/10/2026 — **Numeração separada da degustação (D20)**, branch `numeracao-degustacao`: `drawNumbering` no check-in (fecha o check-in, numera, gera opções; uma vez só), `checkTasting` exige a numeração, check-in trava após o sorteio, painel com "Sortear numeração" → mesa → "Começar a degustação". 621 testes ui/game e os de fase/batalha do servidor verdes; **suíte completa e build pendentes** (outro chat estava usando o banco local pra teste de ponta a ponta).
