# Plano 6 — Leilão e vitrine (Implementation Plan)

> **Execução escolhida pelo usuário: NATIVE.** REQUIRED SUB-SKILL: superpowers:executing-plans (com test-driven-development e verification-before-completion). Steps usam checkbox (`- [ ]`). Ao fim da branch, uma revisão independente (semantic_reviewer) da branch inteira antes do PR.

**Goal:** Ligar a fase `auction` de ponta a ponta. Entram o cadastro dos presentes mistério (com lance inicial aleatório e guardrails), o início e o encerramento do leilão, o leiloeiro ("Vendido!" e "Sem lance"), a tela do leilão no celular com a animação "VENDIDO!" pra todos, o registro do presente aberto (só nome) e a vitrine de revenda.

**Architecture:**
- **Regras:** as puras ficam em `lib/game`. Já existem `auction.ts` (`createAuctionItems`, `validateSale`, `passItem`, `saleCredit`) e `resale.ts` (`validateListing`, `validatePurchase`, `resaleCredits`, `walletLockOrder`), e entra um `auction-bids.ts` novo.
- **Servidor:** domínio em `lib/server/auction/*` (transação `withTx`, trava `for update`, `withIdempotency`, `applyCoins`). Server actions finas em `lib/server/actions/{auction,showcase}.ts`, no padrão de `lib/server/actions/battle.ts`: `schema.parse` → `createSessionClient` → `getAuthUid` → domínio → `revalidatePath` + `emitTopic`.
- **Leituras:** pela RLS, em `lib/server/read/{auction,showcase,gifts}.ts` (padrão `read/wallet.ts`, com `resolveEvent` e `unwrap`), route handlers finos em `app/api/e/[code]/*` (padrão da rota `wallet`) e hooks TanStack Query em `lib/realtime/hooks.ts` com `personKey`.
- **Tempo real:** o tópico `auction` passa a invalidar as queries novas. A animação nasce do diff da leitura (`lastSale`) e não de dado no canal (R12).

**Tech Stack:** Next.js (App Router), Supabase local, Drizzle, zod, TanStack Query, framer-motion `14.3.0` (já instalado), Vitest.

**Spec:** `docs/regras-de-negocio.md` (§ Leilão, § Vitrine de revenda) · `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md` (§3.4, §4, §5, §6.8, §6.9) · `docs/superpowers/DECISOES.md`

## Requisitos acordados com o usuário

- Foto do presente fica fora do Plano 6: o registro leva só o nome. Vai pras pendências do ROADMAP. A foto dá pra fazer de graça com o Supabase Storage do plano Free (1 GB de armazenamento, 5 GB de egress por mês; ~30 fotos JPEG de 1280px dão ~6 MB). Não há transformação de imagem no Free, então a compressão é no cliente.
- O plano cobre `grand_reveal → auction` e `auction → closed`. No `closed` a vitrine fecha e os presentes que sobraram viram `unsold`. Os troféus de `closed` ficam pro Plano 7.
- A venda é definitiva, sem "desfazer". Antes de gravar, confirma com "Vender Presente nº 7 pra Tia Ana por 80?".
- Presentes podem ser cadastrados em qualquer fase antes do leilão, inclusive antes das sobremesas, e não dependem do avanço das etapas. Durante o leilão, só dá pra adicionar. Em `closed`, nada.
- Lance inicial por presente: botão "Gerar valores aleatoriamente" sorteia todos os presentes, cada um com o seu valor; cada presente tem −/+ pra ajustar à mão. Guardrails: faixa de 10 até 15% do piso do votante (start + vote + auctionBonus = 220), arredondado pra baixo em múltiplos de 5 — hoje 10–30, em passos de 5. O valor manual também fica preso na faixa. Muda a regra "lance inicial único" → decisão D12.
- Encerrar com presentes na fila mostra um aviso com confirmação (`needs_confirm`).
- Celular durante o leilão: tela completa com o presente no martelo, o meu saldo, a última venda, as vendas recentes, "Mais ricos agora" e o link pra vitrine. **Animação "VENDIDO!" pra TODOS** em toda venda da casa (leilão), com vibração — não é popup nem modal, é uma animação que toma a tela e some sozinha. O comprador vê a versão "é seu". A vitrine (venda entre pessoas) NÃO tem animação.
- Telas do leiloeiro e da vitrine seguem o canvas `Family Battle — Natal 2026.html` com textos idênticos; o que não estiver no canvas é inventado no mesmo tema.

## Global Constraints

- TDD: teste RED visto falhar antes do código. Nomes de teste em inglês no estilo `should ...`.
- Arquivos com ~200 linhas e funções com ~40 linhas, uma responsabilidade cada. TS strict, sem `any`. zod em toda server action. Dependências em versão exata (este plano não adiciona nenhuma).
- O servidor é a autoridade: lance inicial, ordem da fila, venda, saldo e compra são decididos no servidor. O cliente só faz o bloqueio preventivo.
- Escrita só por server action e leitura só por route handler. RLS em tudo e nenhuma policy de escrita. Sementes ficam fora do grant de select.
- Toda ação que mexe em moedas é idempotente (`withIdempotency` + `idempotencyKey` uuid). Como `withIdempotency` também guarda falhas (dívida conhecida), a UI gera uma chave nova a cada confirmação.
- Todo movimento de saldo passa por `applyCoins`. A invariante `wallets.balance = sum(coin_ledger.amount)` vale depois de qualquer venda e compra.
- `MIN_PRICE = 10`. Lance inicial em passos de 5. Teto de 15% do piso do votante, hoje 30.
- Commits por task, com arquivos específicos (nunca `git add .`, nunca `.env.local`). Ao fim de cada task: marcar as checkboxes e atualizar o ROADMAP (Histórico).
- Verificação: `npm run test:run && npm run lint && npm run typecheck` e `npm run build` (com o `npm run dev` desligado). `test:run` zera o mock.

## Review Focus

1. **Duplo toque ou item velho no leiloeiro.** Um "Vendido!" ou "Sem lance" repetido, ou mandado pra um presente que já não está no martelo, não grava nada a mais (`not_current` ou replay idempotente). Tasks 5 e 6.
2. **Saldo do comprador mudou entre escolher e confirmar.** O servidor recusa com `insufficient_balance` e devolve o saldo atual; nada é gravado. Task 5.
3. **Corrida na vitrine.** Duas compras simultâneas, ou o vendedor muda o preço durante a compra: um leva, o outro recebe `not_listed` ou `price_changed`; a soma dos saldos se conserva. Task 8.
4. **Replay da animação.** Recarregar não repete o "VENDIDO!" de venda antiga; `prefers-reduced-motion` troca por fade. Task 13.
5. **Editar presentes depois do início.** Durante o `auction`, diminuir/sortear/ajustar são recusados; "Adicionar" põe no fim da fila com lance na faixa; em `closed`, tudo recusado. Task 3.

---

### Preparação

- [x] Criar a branch `leilao-vitrine` a partir da `main` e salvar este plano.
- [x] ROADMAP: Plano 6 "em andamento", arquivo na tabela, Histórico, pendência da foto (Storage Free). Commit.
- [x] `npm run test:run && npm run lint && npm run typecheck` verdes.

### Task 1: Guardrails do lance inicial (TS puro) e decisão D12

**Files:** Create `lib/game/auction-bids.ts`, `tests/game/auction-bids.test.ts`; Modify `docs/superpowers/DECISOES.md` (D12), `docs/regras-de-negocio.md`.

**Interfaces (Produces):** `START_BID_STEP = 5`; `START_BID_CAP_PCT = 15`; `interface StartBidRange { min: number; max: number }`; `voterFloor(config: GameConfig): number`; `startBidRange(config: GameConfig): StartBidRange` (min = `MIN_PRICE`, max = `max(MIN_PRICE, floor(voterFloor × 15/100 / 5) × 5)`); `randomStartBid(range, rng): number`; `randomStartBids(count, range, rng): number[]`; `stepStartBid(current, delta: 1 | -1, range): number`; `isValidStartBid(value, range): boolean`.

- [x] Step 1: Testes RED — `should derive a 220 floor from the default config`; `should cap the start bid at 30 with the default config`; `should follow the floor when coins are recalibrated` (start 200 → 45); `should never go below 10 even with a tiny floor`; `should draw only multiples of 5 inside the range`; `should be deterministic for the same seed`; `should saturate at the edges when stepping`; `should reject values off the step or out of range`.
- [x] Step 2: rodar e ver FAIL.
- [x] Step 3: implementar (`rng.int(n)` sobre a lista de passos).
- [x] Step 4: PASS + teste de pureza do `lib/game`.
- [x] Step 5: D12 no `DECISOES.md` e ajuste em `regras-de-negocio.md`. Commit.

### Task 2: Migration `0011_auction.sql` e espelho no Drizzle

**Files:** Create `supabase/migrations/0011_auction.sql`, `tests/rls/auction.test.ts`; Modify `lib/db/schema/auction.ts` e o arquivo Drizzle de `games`.

**Produces:** `auction_items.sold_at timestamptz`; `games.auction_seed bigint` (oculta pelo grant por coluna da 0010); índice `resales_item_idx`; check `auction_items.price is null or price >= 10`; espelho `soldAt`, `auctionSeed`.

- [x] Step 1: RED — `should hide games.auction_seed from authenticated`; `should expose auction_items.sold_at to a participant of the event`; `should refuse any write to auction_items and resales from authenticated`.
- [x] Step 2: FAIL.
- [x] Step 3: migration + espelho, `db:reset`.
- [x] Step 4: PASS (`tests/rls/auction.test.ts tests/db`). Commit.

### Task 3: Cadastro dos presentes (servidor)

**Files:** Create `lib/server/auction/game.ts`, `gifts.ts`, `schemas.ts`, `lib/server/actions/auction.ts`, `tests/server/auction/gifts.test.ts`.

**Produces:** `adminAuction(tx, adminAuthUid)` → `{ok: true; eventId; gameId; phase; config} | {ok: false; reason: "forbidden"}` (trava `games` do leilão `for update`); `GiftEditResult`; `MAX_GIFTS = 60`; `addGift`, `removeLastGift`, `randomizeStartBids`, `stepGiftStartBid`; actions `addGiftAction`, `removeLastGiftAction`, `randomizeStartBidsAction`, `stepGiftStartBidAction`; `stepStartBidSchema`.

- [x] Step 1: RED — `should add numbered gifts with in-range start bids from setup`; `should allow editing gifts in any phase before the auction`; `should remove only the highest number`; `should randomize every start bid inside the range`; `should saturate the manual step at the range edges`; `should append a gift at the end of the queue during the auction`; `should refuse removing, randomizing and stepping during the auction`; `should refuse any edit once closed`; `should refuse more than 60 gifts`; `should refuse a non-admin`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS + suíte. Commit.

### Task 4: Transições `grand_reveal → auction → closed`

**Files:** Modify `lib/game/phases.ts`, `tests/game/phases.test.ts`, `lib/server/phase/snapshot.ts`, `lib/server/phase/advance.ts`, `lib/server/phase/effects/context.ts`, `lib/server/preevent/schemas.ts`; Create `lib/server/phase/effects/auction-start.ts`, `lib/server/phase/effects/close.ts`, `tests/server/phase/auction-transitions.test.ts`.

**Produces:** `PhaseSnapshot.auctionItems: {total; queued}`; bloqueio "Cadastre pelo menos 1 presente do leilão."; aviso "1 presente ainda na fila. Encerrar mesmo assim?" / "N presentes ainda na fila. Encerrar mesmo assim?"; `applyAuctionStart` (bônus + semente em `games.auction_seed` + fila embaralhada), `applyClose` (queued/on_block → unsold, delist); `auctionGameId(tx, eventId)`.

- [x] Step 1: RED — puros: `should block the auction without gifts`; `should warn when closing with gifts still queued`; `should close without warnings when the queue is empty`. Integração: `should credit 100 coins to everyone including the admin when the auction starts`; `should shuffle the queue with a stored seed`; `should not pay the auction bonus twice`; `should mark queued gifts as unsold and delist the showcase when closing`; `should give a late joiner in auction the start and auction bonuses`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS + suíte. Commit.

### Task 5: Venda pelo leiloeiro

**Files:** Create `lib/server/auction/sale.ts`, `tests/server/auction/sale.test.ts`; Modify `schemas.ts`, `actions/auction.ts`.

**Produces:** `currentItem(tx, gameId)`; `SaleResult`; `sellItem({adminAuthUid, itemId, buyerId, price, idempotencyKey, nowMs})`; `sellItemAction`; `sellSchema`.

- [x] Step 1: RED — `should sell the current gift and debit the buyer`; `should allow the admin to buy`; `should refuse a price below the start bid`; `should refuse and record nothing when the buyer lacks balance and return the balance`; `should refuse a gift that is not the current one`; `should refuse a buyer from another event`; `should replay a double tap without charging twice`; `should keep the wallet equal to the ledger sum`; `should refuse outside the auction phase`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS. Commit.

### Task 6: "Sem lance"

**Files:** Create `lib/server/auction/pass.ts`, `tests/server/auction/pass.test.ts`; Modify `schemas.ts`, `actions/auction.ts`.

**Produces:** `PassItemResult`; `passCurrentItem({adminAuthUid, itemId, idempotencyKey})`; `passItemAction`; `passSchema`.

- [x] Step 1: RED — `should move a gift with no bid to the end of the queue`; `should remove a gift on its second pass`; `should advance the current gift to the next in queue`; `should replay a double tap without passing twice`; `should refuse a stale item id`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS. Commit.

### Task 7: Registrar o presente e anunciar na vitrine

**Files:** Create `lib/server/auction/register.ts`, `listing.ts`, `lib/server/actions/showcase.ts`, `tests/server/auction/register.test.ts`, `tests/server/auction/listing.test.ts`; Modify `schemas.ts`.

**Produces:** `RegisterResult`; `registerGift({authUid, itemId, name})`; `ListingResult`; `setListing({authUid, itemId, price: number | null})`; `registerGiftAction`, `setListingAction`; `registerSchema`, `listingSchema`.

- [x] Step 1: RED — `should let the owner register what the gift was`; `should refuse registering someone else's gift`; `should refuse renaming while listed`; `should refuse listing an unregistered gift`; `should let the owner change the price and delist`; `should refuse listing outside the auction`; `should refuse a price below 10`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS. Commit.

### Task 8: Comprar na vitrine

**Files:** Create `lib/server/auction/buy.ts`, `tests/server/auction/buy.test.ts`; Modify `schemas.ts`, `actions/showcase.ts`.

**Produces:** `BuyResult`; `buyListing({authUid, itemId, expectedPrice, idempotencyKey})`; `buyListingAction`; `buySchema`.

- [x] Step 1: RED — `should move coins from buyer to seller and transfer ownership`; `should return the new price when it changed and record nothing`; `should let only one of two concurrent buyers win`; `should refuse buying your own gift`; `should refuse without balance`; `should let the new owner resell it`; `should replay the same key without charging twice`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS; suíte 3×. Commit.

### Task 9: Leituras, route handlers, tópicos e hooks

**Files:** Create `lib/server/read/auction.ts`, `showcase.ts`, `gifts.ts`, `app/api/e/[code]/{auction,showcase,gifts}/route.ts`, `tests/server/read/auction.test.ts`; Modify `lib/realtime/topics.ts`, `tests/ui/realtime-topics.test.ts`, `lib/realtime/hooks.ts`.

**Produces:** `AuctionSale`, `AuctionRead`, `readAuction`; `ShowcaseRead`, `readShowcase`; `GiftsRead`, `readGifts`; `useAuction`, `useShowcase`, `useGifts`; `QUERY_KEYS` + `auction|showcase|gifts`; `MAP.auction = ["auction","showcase","gifts","wallet"]`.

- [x] Step 1: RED — `should expose the current gift and the last sale with toMe`; `should return an empty ranking before the auction`; `should list only listed gifts and flag mine`; `should summarize the start bids`; `should map the auction topic to auction, showcase, gifts and wallet`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS + build. Commit.

### Task 10: Tela "Presentes do leilão" no admin

> Ruling na execução: seguindo o canvas "Admin · Cadastros", os presentes viraram a aba **"Presentes"** dos Cadastros (`/admin/cadastros?aba=presentes`, `cadastros/gifts-manager.tsx`), não uma rota nova; o checklist segue com 2 linhas (fiel ao canvas) e o painel do dia ganhou o link "Presentes do leilão".

**Files:** Create `app/e/[code]/admin/presentes/page.tsx`, `gifts-manager.tsx` (+ css); Modify `prep-checklist.tsx`, `day-panel.tsx`.

- [x] Step 1: tela (contador −/+, "Gerar valores aleatoriamente" com confirmação, −/+ por item com borda, resumo; só "Adicionar" no auction; leitura em closed).
- [x] Step 2: build + teste manual. Commit.

### Task 11: Painel do leiloeiro

**Files:** Modify `lib/ui/day-step.ts` (+ teste), `day-panel.tsx`; Create `app/e/[code]/admin/auctioneer/*`.

**Produces:** `dayStep("grand_reveal")` → `{chip: "GRANDE REVELAÇÃO", cta: "Iniciar leilão", to: "auction", closeable: false}`; `dayStep("auction")` → `{chip: "LEILÃO", cta: "Encerrar evento", to: "closed", closeable: false}`.

- [x] Step 1: RED — `should offer starting the auction after the grand reveal`; `should offer closing the event during the auction`.
- [x] Step 2: FAIL → implementar → PASS; remover fallback "O leilão chega depois".
- [x] Step 3: `AuctioneerPanel` (martelo, contadores, comprador com saldo, stepper ±5, "Vendido!" com confirmação, "Sem lance", erros do servidor, "Fila vazia").
- [x] Step 4: build + manual. Commit.

### Task 12: Tela do leilão no celular e home

**Files:** Create `app/e/[code]/leilao/page.tsx`, `auction-view.tsx` (+ css); Modify `lib/ui/home-view.ts` (+ teste), `home.tsx`.

**Produces:** `nowCard("auction")` → `{title: "Leilão rolando", sub: "Presentes mistério no martelo. Bora dar lance!", tone: "lime"}`; `nowCard("closed")` → `{title: "Evento encerrado", sub: "Obrigado por jogar!", tone: "light"}`; `homeCta("auction")` → "Ir pro leilão"; `homeCta("closed")` → "Meus presentes"; admin recebe esses CTAs.

- [x] Step 1: RED do home-view → FAIL → implementar → PASS.
- [x] Step 2: tela (martelo, saldo, última venda + recentes, "Mais ricos agora", link Vitrine, estados fora do auction).
- [x] Step 3: build. Commit.

### Task 13: Animação "VENDIDO!"

**Files:** Create `lib/ui/sold-celebration.ts`, `tests/ui/sold-celebration.test.ts`, `app/_ui/sold-celebration.tsx` (+ css), `lib/ui/use-sold-celebration.ts`; Modify `leilao/auction-view.tsx`, `auctioneer-panel.tsx`.

**Produces:** `CELEBRATION_WINDOW_MS = 15_000`; `shouldCelebrate(sale, seen, serverNowMs)`; `celebrationCopy(sale)`; `useSoldCelebration(code, identity)`; `<SoldCelebration sale onDone />`.

- [x] Step 1: RED — `should celebrate a fresh unseen sale`; `should not replay a sale already seen`; `should not celebrate a sale older than 15 seconds`; `should not celebrate when there is no sale`; `should address the buyer when the gift is theirs`; `should name the buyer for everyone else`.
- [x] Step 2: FAIL → implementar → PASS.
- [x] Step 3: componente + hook, montar nas telas.
- [x] Step 4: build + manual. Commit.

### Task 14: Tela da vitrine e fecho do plano

**Files:** Create `app/e/[code]/vitrine/*`; Modify `docs/superpowers/ROADMAP.md`.

- [x] Step 1: tela (anúncios com Comprar + confirmação + price_changed/not_listed; meus presentes: registrar, anunciar, mudar preço, tirar; closed só registro; sem animação de revenda).
- [x] Step 2: test/lint/typecheck/build verdes; teste manual do fluxo.
- [x] Step 3: ROADMAP (Plano 6 feito + notas pro Plano 7). Commit.
- [x] Step 4: revisão independente da branch; fix Critical/Important com TDD; PR.

## Escolhas menores já fixadas

- Presente novo nasce com lance sorteado na faixa. Limite de 60 presentes. Animação só nas telas do leilão, vitrine e leiloeiro. Sem renomear enquanto anunciado. `on_block` não é usado: o item atual é o `queued` de menor `queue_pos`.
