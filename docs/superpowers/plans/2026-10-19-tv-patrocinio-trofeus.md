# Plano 7 — TV, patrocínio, troféus e fotos (Implementation Plan)

> **Execução escolhida pelo usuário: ORQUESTRADA (Orca + workers `kiro`).** O coordenador é o dono do banco e da espinha serial; os workers pegam só pistas puras/UI. REQUIRED SUB-SKILL do coordenador: `orchestration` (carregar o guia versionado com `orca skills get orchestration` antes de qualquer comando). Cada worker segue `superpowers:test-driven-development` e `superpowers:verification-before-completion`. Steps usam checkbox (`- [ ]`). Ao fim da branch, revisão independente da branch inteira antes do PR.

**Goal:** Ligar a terceira superfície do produto — a TV da sala — com as seis cenas do canvas, e com ela as três coisas que já estão prontas no núcleo e não aparecem em lugar nenhum: troféus (`computeAwards`), pote em dinheiro (`splitPot`) e patrocínio. Fecha também as fotos (logo do patrocinador, presente aberto, sobremesa) no Supabase Storage.

**Architecture:**
- **TV:** rota nova `app/tv/[code]/` — um server component resolve o evento e o vínculo do aparelho; um client shell assina o canal (`useEventChannel`), pede Wake Lock e escolhe a cena por uma função pura `tvScene(phase, revealStep)`. Uma cena por pasta, com a lógica derivada num módulo puro `lib/ui/tv/<cena>-view.ts` testado em `tests/ui` (o repo roda Vitest em `environment: "node"`, sem render de componente).
- **Leituras:** as três leituras do dia são identity-free (`readOdds`, `readReveal`, `readAuction` em `lib/server/read/`) e a TV as reusa pelas rotas que já existem em `app/api/e/[code]/`. Entram duas leituras novas no mesmo padrão (`resolveEvent` + `unwrap`): `readSponsors` e `readClosing`.
- **Patrocínio:** rodízio é função pura (`lib/game/sponsorship.ts`), sem estado no banco. CRUD em `lib/server/sponsors/`, no padrão de `lib/server/auction/gifts.ts` (checagem de admin por `adminEventId`, zod na action, `revalidatePath` + `emitTopic`).
- **Troféus:** `computeAwards` entra no efeito de `closed` sob chave de idempotência própria, sem tocar no bloco que já existe em `lib/server/phase/effects/close.ts`.
- **Mídia:** bucket privado; o servidor emite URL de upload assinada (service role) e assina as URLs de leitura dentro das leituras. O cliente comprime por canvas antes do PUT. Nenhuma policy em `storage.objects` — o servidor é a autoridade.

**Tech Stack:** Next.js 16 (App Router), Supabase local (Postgres + Storage), Drizzle, zod, TanStack Query, framer-motion `14.3.0`, Vitest, `qrcode` (novo, versão exata).

**Spec:** `docs/regras-de-negocio.md` (§ Patrocinadores e troféus, § Encerramento) · `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md` (§2.2, §3.5, §5, §6.10, §6.11, §7) · `docs/superpowers/DECISOES.md` · canvas `Family Battle — Natal 2026.html` (7 artboards, extraídos pela Task 1)

## Requisitos acordados com o usuário (19/10/2026)

- **D14 — TV sem pareamento.** Abrir `/tv/[code]` e tocar uma vez em "Conectar esta TV" cria sessão anônima + `devices` com `kind='tv'` e `participant_id` nulo. Honra a decisão de 13/10 (a TV é um PC no HDMI) e reusa a RLS existente: `current_participant_id()` nulo ⇒ carteira, bilhetes, notas e votos invisíveis pra TV. **Risco aceito:** quem tem o código de 4 letras lê o público do evento sem PIN. O spec §2.2 descreve um pareamento `kind='tv'` que o MVP **não** usa — atualizar a nota do spec.
- **D15 — QR real** com a dependência `qrcode` em versão exata, SVG gerado no servidor (zero JS no cliente).
- **D16 — Fotos e logos no Supabase Storage**: bucket privado, URL de upload assinada no servidor, compressão no cliente (lado maior 1280 px, JPEG). O Free não tem transformação de imagem. Fecha a pendência das fotos (logo + presente aberto + sobremesa).
- **D17 — Rodízio do patrocínio é puro**, sem estado no banco: `masterForMoment(masters, momentIndex)` e `goldAt(golds, elapsedMs)`.
- **Ensaio sai deste plano** e vira a primeira tarefa do Plano 8: o `scripts/rehearsal.ts` do spec cria o evento `TEST` **em produção**, que só existe depois do deploy.
- **Fluidez (`final`, `entry`, `admin`) é a última onda**, depois do teste manual do usuário nas 4 rotas do PR #8 — era o combinado de 19/10, pra não replicar em 7 componentes um padrão que o teste pode mudar.
- Preço de cada cota e destino do dinheiro dos patrocínios seguem pendentes do usuário. `sponsors.price_cents` é nullable: não bloqueia nada.
- Fora de escopo: deploy, canal Broadcast privado, `balance_ranking` por evento (dívida pré-existente; fecha com o RLS do Plano 8).

## Global Constraints

- TDD: teste RED visto falhar antes do código. Nomes de teste **em inglês**, estilo `should ...`.
- Arquivos ~200 linhas, funções ~40 linhas, uma responsabilidade cada. TS strict, sem `any`. zod em toda server action. Dependências em **versão exata** (este plano adiciona `qrcode` e `@types/qrcode`).
- O servidor é a autoridade: troféu, vencedor, saldo, patrocinador pago e caminho de mídia são decididos no servidor. A TV **só exibe** e não tem botão nenhum.
- Escrita só por server action; leitura só por route handler. RLS em tudo, nenhuma policy de escrita. Bucket de mídia privado, sem policy em `storage.objects`.
- `migrations` são a fonte da verdade; o schema Drizzle espelha o banco.
- Cenas de TV são **1920×1080, não responsivas**, fiéis ao artboard extraído. Texto idêntico ao canvas; o que não estiver lá é inventado no mesmo tema.
- Commits por task com arquivos específicos (nunca `git add .`, nunca `.env.local`). Ao fim de cada task: marcar as checkboxes e atualizar o ROADMAP (Histórico).
- Verificação do coordenador: `npm run test:run && npm run lint && npm run typecheck` e `npm run build` (com o `dev` desligado). Baseline da `main`: **681 testes verdes**.

## Orquestração

**Regra de ouro (lição do PR #8):** há **um único Postgres local** (dev = teste, porta 54322) e `vitest.config.ts` tem `fileParallelism: false`. Então **toda task que toca o banco é do coordenador, em série**. Os workers rodam **só** `npx vitest run tests/ui tests/game` (31 + 26 arquivos, zero import de banco — conferido) e por isso podem rodar em paralelo com a espinha.

| Onda | Quem | Tasks |
| --- | --- | --- |
| 0 | coordenador, sozinho | 1, 2 (destravam todo mundo) |
| 1 | coordenador (série) | 3, 4, 5, 6, 7, 8, 9 |
| 1 | W1 `kiro` | 10, 11 |
| 1 | W2 `kiro` | 12, 13 |
| 1 | W3 `kiro` | 14, 15 |
| 2 | W4 `kiro` | 16 |
| 2 | W5 `kiro` | 17 |
| 2 | W6 `kiro` | 18 |
| 2 | W7 `kiro` | 19, 20 |
| 3 | 1 worker por rota, **após o teste manual do PR #8** | 21, 22, 23 |
| 4 | coordenador | 24 |

Branch de integração `plano-7` a partir da `main`; um worktree filho por worker (`plano-7/<pista>`); o coordenador faz o merge de cada pista e é o único que roda a suíte completa.

**Guardrails no briefing de cada worker:**
- **Só** `npx vitest run tests/ui tests/game`. **Proibido:** `npm run test:run`, qualquer arquivo em `tests/{server,db,rls}`, `npm run db:*`, `npm run dev` e `npm run build` — o coordenador é o dono do banco, da porta e da pasta `.next`.
- Dono único por caminho. `lib/server/**`, `lib/realtime/**`, `lib/ui/button-state.ts`, os `app/_ui/` que já existem e os contratos da Task 2 são **read-only** salvo se listados como seus.
- Ler o artboard pelo `npm run artboard -- "<título>"` (Task 1). **Nunca abrir** `Family Battle — Natal 2026.html` (7,3 MB).
- Escalonamento volta pro coordenador; worker não mexe em caminho de outro nem resolve conflito de merge.

## Review Focus

1. **A TV não vaza dinheiro.** Um device `kind='tv'` não lê `wallets`, `coin_ledger`, `bets`, `ratings`, `final_votes`, `desserts`, `ingredients`, `draws` nem patrocinador não pago. Tasks 4 e 5.
2. **A TV não rouba o aparelho de ninguém.** Abrir `/tv/CODE` num celular já vinculado a um participante é recusado (`device_is_participant`), sem sobrescrever `devices`. Task 4.
3. **Troféus idempotentes.** Entrar em `closed` duas vezes não troca vencedor nem reescreve semente; `sponsor_id`/`prize_text` configurados pelo admin sobrevivem ao cálculo. Task 7.
4. **Revelação limpa.** Faixa prata e carrossel ouro desaparecem nas cenas `finalists` e `grand` (spec §6.11), e o "Oferecimento master" **não** aparece ao entrar em `qualif_betting`/`final_betting`. Tasks 11 e 19.
5. **Mídia fechada.** O bucket é privado: sem URL assinada nada é servido; só o dono (admin pro logo, comprador pro presente, cozinheiro pra sobremesa) consegue gravar o caminho. Tasks 6 e 20.

---

### Preparação

- [x] Criar a branch `plano-7` a partir da `main` e salvar este plano.
- [x] ROADMAP: Plano 7 "em andamento", arquivo na tabela, Histórico, ensaio movido pro Plano 8. Commit.
- [x] `npm run test:run && npm run lint && npm run typecheck` verdes (baseline confirmada: **683** testes em 116 arquivos — 681 da `main` + os 2 novos da Task 2).

### Task 1: Extrator de artboard e dependência do QR

**Files:** Create `scripts/extract-artboard.ts`; Modify `package.json`, `.gitignore`, `AGENTS.md`.

**Produces:** `npm run artboard -- "TV · Leilão"` escreve `.artboards/tv-leilao.html` (legível, com os `{{placeholders}}`) e imprime o caminho. Dependências `qrcode` e `@types/qrcode` em versão exata.

Receita do extrator (o canvas guarda cada artboard duas vezes comprimido): achar `about:blank#<uuid>\" title=\"<título>` pra resolver o título → uuid; achar `"<uuid>":{"mime":"text/html","compressed":true,"data":"<b64>"`; `gunzip(base64)`; do HTML resultante pegar o conteúdo de `<script type="__bundler/template">` e desescapar (`\"`, `\n`, `/`). Os 7 títulos deste plano: `TV · QR de entrada`, `TV · Odds ao vivo`, `TV · Revelação dos finalistas`, `TV · Grande revelação`, `TV · Leilão`, `TV · Encerramento`, `Celular · Oferecimento master`.

- [x] Step 1: escrever o script (padrão dos scripts de dev existentes, ex. `scripts/create-event.ts`: `tsx`, sem teste automatizado).
- [x] Step 2: rodar pros 7 títulos e conferir que cada arquivo tem o markup da cena (e não o loader "Unpacking...").
- [x] Step 3: `.artboards/` no `.gitignore`; nota no AGENTS.md ("como ler o canvas"); `npm pkg set scripts.artboard=...`; `npm i -E qrcode @types/qrcode`.
- [x] Step 4: `npm run typecheck` limpo. Commit.

### Task 2: Contratos e stubs (destrava os workers)

**Files:** Create `lib/server/read/sponsors.ts`, `lib/server/read/closing.ts`; Modify `lib/realtime/hooks.ts`, `lib/realtime/topics.ts`, `lib/server/read/auction.ts`, `tests/ui/realtime-topics.test.ts`.

Esta task escreve **só tipos** — nenhum corpo de função. As pistas de UI só importam tipos, então é isso que elas precisam pra compilar em paralelo com a espinha do servidor; as funções de leitura nascem já implementadas e testadas nas Tasks 5, 8 e 9 (`AuctionRead` é a exceção: os dois campos novos entram aqui devolvendo `[]`, porque `readAuction` já existe e precisa continuar compilando). **Depois desta task, estes arquivos são read-only pros workers.**

**Produces:**
- `lib/server/read/sponsors.ts` (tipos só): `type SponsorTier = "entrance" | "master" | "gold" | "silver"`; `interface Sponsor { id: string; name: string; slogan: string | null; tier: SponsorTier; logoUrl: string | null; paid: boolean; priceCents: number | null }`; `interface SponsorsRead { phase: string; entrance: Sponsor | null; masters: Sponsor[]; golds: Sponsor[]; silvers: Sponsor[]; all: Sponsor[] }` — `all` já traz os não-pagos quando quem lê é o admin (a policy decide), então não há flag de admin na leitura. A função `readSponsors(client: SupabaseClient, code: string): Promise<SponsorsRead | null>` é da Task 5.
- `lib/server/read/closing.ts` (tipos só): `interface AwardRow { kind: AwardKind; title: string; winnerName: string | null; sponsorName: string | null; prizeText: string | null }`; `interface ClosingRead { phase: string; counts: { sold: number; resales: number }; richest: { name: string; balance: number } | null; poorest: { name: string; balance: number } | null; topGift: { number: number; price: number; buyerName: string; openedName: string | null; photoUrl: string | null } | null; awards: AwardRow[]; balances: { participantId: string; name: string; balance: number }[]; pot: { potCents: number; firstCents: number; secondCents: number } | null }`; A função `readClosing(client, code): Promise<ClosingRead | null>` é da Task 8. `AwardKind` vem de `lib/game/awards.ts`; `title` são os nomes oficiais ("Paladar de ouro", "Rei/rainha da aposta", "Jurado justo").
- `AuctionRead` ganha `upcoming: { itemId: string; number: number }[]` (os próximos 6 da fila, em `queue_pos`) e `resales: { itemId: string; number: number; name: string | null; sellerName: string; buyerName: string; price: number; atMs: number }[]` (mais recentes primeiro).
- `hooks.ts`: `useSponsors(code, identity): UseQueryResult<SponsorsRead>` → `/api/e/${code}/sponsors`; `useClosing(code, identity): UseQueryResult<ClosingRead>` → `/api/e/${code}/closing`.
- `topics.ts`: `QUERY_KEYS` ganha `"sponsors"` e `"closing"`; o mapa passa a ter `sponsors: ["sponsors"]` (hoje vazio). `phase` já é `QUERY_KEYS`, então o encerramento chega sozinho; `auction` não muda (revendas já estão sob ele).

- [x] Step 1: RED em `tests/ui/realtime-topics.test.ts` — `should reload the sponsors query on a sponsors notice`; `should reload the closing query on a phase notice`.
- [x] Step 2: rodar e ver FAIL.
- [x] Step 3: escrever os tipos e o mapa (sem stub de função: o lint recusa parâmetro não usado, e tipo é o que a UI precisa).
- [x] Step 4: `npx vitest run tests/ui` PASS + `npm run typecheck` limpo. Commit. **Dispara as Ondas 1 e 2.**

### Task 2b: Contrato de arquivos das cenas (evita colisão entre workers)

**Files:** Create `lib/ui/tv/props.ts`, `app/tv/[code]/scenes/{entrance,odds,finalists,grand,auction,closing}/<cena>-scene.tsx`.

Sem isto, W1 (dono do shell) e W2–W5 (donos das cenas) disputariam os mesmos arquivos: o shell precisa importar as cenas pra compilar, e cada cena precisa do shell pra existir. O coordenador fixa o contrato antes de despachar, e aí cada worker tem dono único e ninguém espera ninguém.

**Produces:** `TV_IDENTITY = "tv"` e `interface TvSceneProps { code: string; identity: string; phase: string; revealStep: number }` (a TV não tem participante, então usa um balde de cache próprio no `personKey` e nunca compartilha cache com a tela de uma pessoa no mesmo navegador); seis placeholders `export default function <Cena>Scene({ phase }: TvSceneProps)` que mostram qual cena o shell escolheu. **W1 nunca mexe em `scenes/**`; cada worker de cena só reescreve o arquivo da sua pasta.**

- [x] Step 1: escrever o contrato e os seis placeholders.
- [x] Step 2: `npm run lint` e `npm run typecheck` limpos (placeholder usa `phase`, porque o lint recusa parâmetro não usado). Commit. **Agora sim dispara as Ondas 1 e 2.**

### Task 3: Migration `0013_tv_media.sql` e espelho no Drizzle

**Files:** Create `supabase/migrations/0013_tv_media.sql`, `tests/rls/tv-media.test.ts`; Modify `lib/db/schema/battle.ts`.

**Produces:** `dishes.photo_path text` (espelho `photoPath`); bucket privado `event-media` criado por `insert into storage.buckets (id, name, public) values ('event-media','event-media',false) on conflict (id) do nothing`. Nada mais: `sponsors`, `awards` (com `unique(game_id, kind)` e `tiebreak_seed`) e `auction_items.opened_photo_path` já existem desde a `0003`.

- [x] Step 1: RED — `should expose the dish photo path from tasting on`; `should hide the dish photo path before tasting`; `should create the event-media bucket as private`; `should give anon and authenticated no policy on storage objects`. (A recusa de escrita em `sponsors`/`awards` **já é coberta** por `tests/rls/no-writes.test.ts`, que varre todas as tabelas públicas — não vale duplicar.)
- [x] Step 2: FAIL.
- [x] Step 3: migration + espelho; `npm run db:reset`.
- [x] Step 4: PASS — `tests/rls tests/db` com 64 testes em 15 arquivos. Commit.

### Task 4: Device `kind='tv'` sem pareamento (D14)

**Files:** Create `lib/server/identity/tv-device.ts`, `lib/server/read/tv.ts`, `lib/server/actions/tv.ts`, `tests/server/tv-device.test.ts`, `tests/rls/tv-read.test.ts`.

**Produces:** `type TvBindResult = { ok: true; eventId: string } | { ok: false; reason: "not_found" | "device_is_participant" }`; `bindTvDevice(tx: Tx, authUid: string, eventCode: string): Promise<TvBindResult>` (insert `kind='tv'`, `participant_id = null`, `on conflict (auth_uid) do update` **só** quando a linha existente já é `kind='tv'`; se tem `participant_id`, recusa com `device_is_participant`); `tvStatus(client: SupabaseClient, code: string): Promise<"connected" | "unbound">` (lê `devices` pela RLS: sem vínculo, nenhuma linha); action `connectTvAction(code: string): Promise<TvBindResult>` (`ensureAuthUid()` — só pode ser chamado de action, nunca de leitura — e `withTx`).

- [x] Step 1: RED servidor — `should bind a tv device without a participant`; `should be idempotent for the same device`; `should refuse to bind a tv on a device that already belongs to a participant`; `should refuse an unknown event code`.
- [x] Step 2: RED RLS (`tests/rls/tv-read.test.ts`) — `should let a tv device read the event roster, dishes, results, awards and auction items`; `should hide wallets, ledger, bets, ratings and final votes from a tv device`; `should hide unpaid sponsors from a tv device`; `should expose balance_ranking to a tv device only from auction on`.
- [x] Step 3: FAIL nos dois.
- [x] Step 4: implementar.
- [x] Step 5: PASS (9 testes de servidor + 8 de RLS). Commit.

**Achado que vale pros workers e pra Task 8:** três tabelas têm **grant por coluna**, não por tabela — `participants` (sem `pin_hash`, migration `0006`) e `games`/`bet_windows` (sem as sementes, migration `0010`). Nelas `select("*")` é **negado por desenho**, inclusive pra um participante: toda leitura precisa nomear as colunas. O teste de RLS da TV cobre isso explicitamente.

**Decisão de implementação:** `tvStatus` responde pela **ausência de linha** em `devices` (a policy `read_in_event` não devolve nada sem device), em vez de uma leitura privilegiada. E `bindTvDevice` trava a linha com `for update` antes de decidir, pra duas abas da TV não se atropelarem.

### Task 5: Patrocinadores no servidor e `readSponsors`

**Files:** Create `lib/server/sponsors/manage.ts`, `lib/server/sponsors/schemas.ts`, `lib/server/actions/sponsors.ts`, `tests/server/sponsors.test.ts`; Modify `lib/server/read/sponsors.ts` (preenche o stub da Task 2), Create `app/api/e/[code]/sponsors/route.ts`.

**Produces:** `type SponsorEditResult = { ok: true; sponsorId: string } | { ok: false; reason: "forbidden" | "entrance_taken" | "not_found" | "max_sponsors" }`; `MAX_SPONSORS = 20`; `createSponsor`, `updateSponsor`, `removeSponsor`, `setSponsorPaid` (todas com `adminEventId(tx, adminAuthUid)`); schemas `sponsorInputSchema` (`name` 1–40 trim, `slogan` ≤80 nullable, `tier` enum, `priceCents` int ≥0 nullable), `sponsorIdSchema`, `setPaidSchema`; actions `createSponsorAction`, `updateSponsorAction`, `removeSponsorAction`, `setSponsorPaidAction` (cada uma com `revalidatePath` dos cadastros + `emitTopic(code, "sponsors")`). `readSponsors` agrupa por cota e ordena por nome. **`logoUrl` sai `null` nesta task** — quem o assina é a Task 6, que já lista este arquivo em `Modify` (a ordem é de propósito: patrocinador existe antes de ter logo). Route handler fino, no padrão de `app/api/e/[code]/showcase/route.ts`.

- [x] Step 1: RED — `should create a sponsor for each tier`; `should refuse a second entrance sponsor`; `should refuse a non-admin`; `should refuse more than 20 sponsors`; `should toggle paid`; `should remove a sponsor`; `should hide unpaid sponsors from a participant and show them to the admin`; `should group sponsors by tier ordered by name`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar. **O savepoint não era opcional:** a primeira versão capturava o 23505 e devolvia `entrance_taken`, mas o Postgres aborta a transação inteira num erro de constraint, então o retorno nunca commitava. Resolvido com transação aninhada do Drizzle (= SAVEPOINT), exatamente como `insertMemberUnique` do Plano 4 — e com a mesma checagem de código na causa, porque o Drizzle embrulha o erro.
- [x] Step 4: PASS — 15 testes (10 de escrita + 5 da leitura). Commit.

### Task 6: Mídia no Supabase Storage (D16)

**Files:** Create `lib/server/media/paths.ts`, `lib/server/media/sign.ts`, `lib/server/actions/media.ts`, `lib/ui/image-file.ts`, `tests/server/media.test.ts`, `tests/ui/image-file.test.ts`; Modify `lib/server/read/sponsors.ts`, `lib/server/read/showcase.ts`, `lib/server/read/auction.ts`.

**Produces:**
- Puro (`lib/ui/image-file.ts`): `MAX_UPLOAD_BYTES = 4 * 1024 * 1024`; `MAX_EDGE = 1280`; `ACCEPTED_MIME = ["image/jpeg", "image/png", "image/webp"]`; `fitWithin(w: number, h: number, max?: number): { width: number; height: number }` (mantém proporção, nunca aumenta); `isAcceptedImage(mime: string, bytes: number): boolean`.
- Servidor: `type MediaKind = "sponsor-logo" | "gift" | "dish"`; `mediaPath(eventId: string, kind: MediaKind, id: string): string` (`${eventId}/${kind}/${id}.jpg`); `createUploadUrl(path: string): Promise<{ path: string; token: string }>` (service role, `storage.from("event-media").createSignedUploadUrl`); `signMediaUrls(paths: readonly string[], ttlSeconds?: number): Promise<Map<string, string>>` (padrão 3600; caminhos vazios ⇒ mapa vazio, sem round-trip).
- Actions: `requestUploadAction(code, input)` → valida dono e devolve `{path, token}`; `setSponsorLogoAction` (admin), `setGiftPhotoAction` (grava `auction_items.opened_photo_path`, só quando `owner_id` = eu), `setDishPhotoAction` (grava `dishes.photo_path`, só quando `dish_secrets.cook_id` = eu). Todas com zod e `emitTopic` (`sponsors` / `auction` / `votes`).
- As três leituras passam a devolver URL assinada (`logoUrl`, `photoUrl`) em vez do caminho cru.

- [x] Step 1: RED puro — `should shrink the longest edge to 1280 keeping the ratio`; `should never upscale a small image`; `should reject a file over 4 MB`; `should reject a non-image mime`.
- [x] Step 2: RED servidor — `should build a path scoped to the event and kind`; `should mint a signed upload url for the admin logo`; `should refuse a gift photo from someone who does not own the gift`; `should refuse a dish photo from someone who is not the cook`; `should sign read urls for the stored paths`; `should serve nothing without a signed url` (GET direto no bucket → 400/403).
- [x] Step 3: FAIL nos dois.
- [x] Step 4: implementar.
- [x] Step 5: PASS + suíte. Commit.

### Task 7: Troféus no efeito de `closed`

**Files:** Create `lib/server/awards/compute.ts`, `tests/server/awards.test.ts`; Modify `lib/server/phase/effects/close.ts`.

**Produces:** `computeAndStoreAwards(tx: Tx, eventId: string): Promise<void>`, chamada no fim de `applyClose` sob a chave própria `phase:${eventId}:closed:awards` (o bloco idempotente que já existe não muda). Reúne os insumos de `AwardsInput` (participantes com papel; notas **só dos pratos confirmados**; pratos com `questionnaireMean`; `completeVoterIds`; bilhetes já liquidados com `stake`/`payout`), sorteia uma semente com `newSeed()` (`lib/server/draw/seed.ts`), chama `computeAwards` uma única vez e faz upsert em `awards` por `unique(game_id, kind)` gravando **só** `winner_id` e `tiebreak_seed` — `sponsor_id` e `prize_text` configurados pelo admin são preservados.

- [x] Step 1: RED — `should store a winner for each of the three trophies when closing`; `should never award the admin`; `should keep the sponsor and prize configured by the admin`; `should not recompute winners when closed runs twice`; `should leave the winner null when nobody is eligible`; `should break a tie deterministically from the stored seed`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS + suíte. Commit.

### Task 8: `readClosing` e a rota do encerramento

**Files:** Modify `lib/server/read/closing.ts` (preenche o stub); Create `app/api/e/[code]/closing/route.ts`, `tests/server/read-closing.test.ts`.

**Produces:** `readClosing` real: troféus (com nome do vencedor pelo roster, nome do patrocinador e prêmio), mais rico e mais pobre (extremos de `balance_ranking`), presente mais caro (maior `price` entre os `sold`, com `opened_name` e `photoUrl`), contagem de vendidos e de revendas, saldos finais de todo mundo, e `pot` por `splitPot(paidCooks)` — `null` quando há menos de 2 cozinheiros pagos (a função lança nesse caso; a leitura não propaga exceção).

- [x] Step 1: RED — `should report the richest and the poorest only once closed`; `should report the most expensive gift with its registered name`; `should list the three trophies with winner, sponsor and prize`; `should split the pot from the paid cooks`; `should return a null pot with fewer than two paid cooks`; `should hide everything before the auction`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS + suíte. Commit.

**Nota (19/10):** o pote sai em **qualquer** fase (as cenas de odds, finalistas e grande revelação também leem `useClosing().pot`), então o teste virou `should hide everything but the pot before the auction`. Contagem e presente mais caro a partir de `auction`; ranking de diversão, saldos e troféus só em `closed`. Tópicos `auction` e `sponsors` passaram a recarregar `closing`.

### Task 9: `readAuction` ganha revendas e "A seguir"

**Files:** Modify `lib/server/read/auction.ts`, `tests/server/read-auction.test.ts` (ou o arquivo de teste existente da leitura do leilão).

**Produces:** os campos `upcoming` e `resales` declarados na Task 2, preenchidos: `upcoming` são os 6 próximos `queued` por `queue_pos`/`number` (sem o que está no martelo); `resales` lê a tabela `resales` pela RLS `read_in_event`, resolve vendedor e comprador pelo roster e devolve mais recentes primeiro.

- [x] Step 1: RED — `should list the next six gifts in the queue after the one on the block`; `should list resales with seller, buyer and price, newest first`; `should keep both empty before the auction`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS + suíte. Commit. **Fim da espinha: a Onda 2 pode ser despachada.**

### Task 10: Rodízio do patrocínio (TS puro) — W1

**Files:** Create `lib/game/sponsorship.ts`, `tests/game/sponsorship.test.ts`.

**Produces:** `GOLD_PERIOD_MS = 6_000`; `momentIndexForPhase(phase: Phase): number` (= posição em `PHASES`, de `lib/game/types.ts`); `masterForMoment<T>(masters: readonly T[], momentIndex: number): T | null` (rodízio por módulo; lista vazia ⇒ null; índice negativo ⇒ trata como 0); `goldAt<T>(golds: readonly T[], elapsedMs: number, periodMs?: number): T | null`; `silverOrder<T extends { name: string }>(silvers: readonly T[]): T[]` (ordem estável por nome, pra faixa não pular).

- [x] Step 1: RED — `should rotate masters one per moment and wrap around`; `should return null when there is no paid master`; `should keep the same master for the same phase`; `should advance the gold carousel every six seconds`; `should hold a single gold sponsor forever`; `should order the silver band by name`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: PASS + o teste de pureza do `lib/game`. Commit.

### Task 11: Shell da TV, cena por fase e chrome de patrocínio — W1

**Files:** Create `lib/ui/tv/scene.ts`, `tests/ui/tv-scene.test.ts`, `app/tv/[code]/page.tsx`, `app/tv/[code]/layout.tsx`, `app/tv/[code]/tv-shell.tsx`, `app/tv/[code]/connect-tv.tsx`, `app/tv/[code]/tv.module.css`, `app/tv/[code]/_chrome/silver-band.tsx`, `app/tv/[code]/_chrome/gold-carousel.tsx`, `app/tv/[code]/_chrome/chrome.module.css`, `app/tv/[code]/_chrome/use-wake-lock.ts`.

**Produces:** `type TvSceneName = "entrance" | "odds" | "finalists" | "grand" | "auction" | "closing"`; `tvScene(phase: Phase): TvSceneName` (`setup|draw_open|draw_closed|checkin` → `entrance`; `tasting|qualif_betting|final_voting|final_betting` → `odds`; `qualif_revealed` → `finalists`; `grand_reveal` → `grand`; `auction` → `auction`; `closed` → `closing`); `showsSponsorChrome(scene: TvSceneName): boolean` (false em `finalists` e `grand`, spec §6.11); `<TvShell>` client (assina `useEventChannel(code)`, Wake Lock, `useSponsors`, renderiza a cena e o chrome); `<ConnectTv>` (um botão, chama `connectTvAction`). O `page.tsx` usa `tvStatus` (Task 4): `unbound` → `<ConnectTv>`; `connected` → `<TvShell>`. Os placeholders das cenas e o `TvSceneProps` vêm da Task 2b: **W1 não cria nem edita nada em `scenes/**`**, só importa.

- [x] Step 1: RED — `should map every phase to a scene`; `should hide the sponsor chrome during the two reveals`; `should show the sponsor chrome in every other scene`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar o puro, depois shell/chrome. Carrossel ouro por `goldAt` com um `setInterval` de 1 s sobre o relógio (não um índice próprio), respeitando `prefers-reduced-motion` (sem transição, troca seca).
- [x] Step 4: `npx vitest run tests/ui tests/game` PASS. Commit.

### Task 12: Cena `entrance` — QR real, selo da entrada e "já entraram" — W2

**Files:** Create `lib/ui/tv/entrance-view.ts`, `tests/ui/tv-entrance-view.test.ts`, `app/tv/[code]/scenes/entrance/entrance-scene.tsx`, `app/tv/[code]/scenes/entrance/qr.tsx`, `app/tv/[code]/scenes/entrance/entrance.module.css`; Modify `.env.example`.

Artboard: `npm run artboard -- "TV · QR de entrada"`. Textos: "FAMILY BATTLE", "Natal 2026", "A ENTRADA É UM OFERECIMENTO DE", "TODO MUNDO PRO CELULAR", "Aponte a câmera pro QR", "sem câmera? use o código", "JÁ ENTRARAM".

**Produces:** `entryUrl(origin: string, code: string): string` (`${origin}/e/${code}`, sem barra dupla); `joinedLine(joined: number, total: number): string` ("{joined} de {total}"); `rosterMarks(roster: readonly { name: string; role: string; hasPin: boolean }[]): { name: string; mark: "✓" | "" }[]` (admin fora da lista, ordem por nome). A lista vem de `event_roster(p_code)` (função `security definer` já granted pra `anon`, devolve `name`, `role`, `has_pin`); o QR é SVG gerado no servidor com `qrcode` (`toString(url, { type: "svg", margin: 0 })`); a origem vem de `NEXT_PUBLIC_SITE_URL` quando definida, senão dos headers `x-forwarded-proto`/`host`.

- [x] Step 1: RED — `should build the entry url from the origin and the code`; `should not double the slash when the origin ends with one`; `should mark who already created a pin`; `should leave the admin out of the roster`; `should format the joined counter`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar o puro, depois a cena (QR em SVG, selo do sponsor `entrance` embaixo do QR, código de 4 letras gigante).
- [x] Step 4: `npx vitest run tests/ui` PASS. Commit.

### Task 13: Cena `odds` — pote, turbinada, bônus de coragem e top 3 — W2

**Files:** Create `lib/ui/tv/odds-view.ts`, `tests/ui/tv-odds-view.test.ts`, `app/tv/[code]/scenes/odds/odds-scene.tsx`, `app/tv/[code]/scenes/odds/odds.module.css`.

Artboard: `npm run artboard -- "TV · Odds ao vivo"`. Textos: "AO VIVO · Apostas da classificatória", "Pote da batalha", "Apostas fecham em", "ODD TURBINADA", "BÔNUS DE CORAGEM +{pct}%", "Quem aposta cedo ganha mais na odd travada", "próxima turbinada a qualquer momento".

**Produces:** `tvTopOptions(market: OddsMarket, n?: number): { rank: number; number: number | null; odd: string }[]` (top 3 por odd, desempate pelo número da degustação); `potLine(pot: { potCents: number } | null): string` ("R$ 90" / "—"); `countdown(closesAtMs: number, nowMs: number): string` ("4:32", nunca negativo); `waitingLabel(phase: Phase): string | null` (em `tasting` e `final_voting` a cena mostra a espera em vez da janela: "Questionário em andamento" / "Voto da final em andamento"). Reusa `useOdds` (que já repolla a 3 s enquanto a janela está aberta, pra turbinada aparecer com ≤3 s de atraso), `useClosing` pro pote e `courageBonusPct` de `lib/game/odds.ts`.

- [x] Step 1: RED — `should pick the three best odds of a market`; `should break a tie by the tasting number`; `should format the pot in reais`; `should count down to zero and stop there`; `should label the waiting phases instead of a betting window`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar o puro, depois a cena.
- [x] Step 4: `npx vitest run tests/ui` PASS. Commit.

### Task 14: Cena `finalists` — fim da classificatória — W3

**Files:** Create `lib/ui/tv/finalists-view.ts`, `tests/ui/tv-finalists-view.test.ts`, `app/tv/[code]/scenes/finalists/finalists-scene.tsx`, `app/tv/[code]/scenes/finalists/finalists.module.css`.

Artboard: `npm run artboard -- "TV · Revelação dos finalistas"`. Textos: "FIM DA CLASSIFICATÓRIA", "Pote R$ 90", "1º R$ 80", "2º R$ 10 (inscrição de volta)", "APOSTAS DA CLASSIFICATÓRIA PAGAS", "Próximo: voto da final, depois as apostas".

**Produces:** `finalistsHeadline(step: number): string` (sub-passos do canvas, por `revealView("qualif_revealed", step)` que **já existe** em `lib/ui/reveal-view.ts` — não escrever outro); `finalistCards(results: readonly ResultRow[]): { label: string; number: number | null; score: string }[]` (só `rank` 1 e 2, rótulos "FINALISTA 1"/"FINALISTA 2"); `potLines(pot): string[]` (as três linhas do artboard, de `splitPot`). Sem suspense revelado antes da hora: com `revealStep` 0 os cartões saem borrados/ocultos, aparecendo no passo "Finalistas".

- [x] Step 1: RED — `should hide the finalists on the suspense step`; `should show both finalists with their scores on the finalists step`; `should announce the paid bets on the last step`; `should render the pot as three lines`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: `npx vitest run tests/ui` PASS. Commit.

### Task 15: Cena `grand` — grande final, pódio e quem fez cada prato — W3

**Files:** Create `lib/ui/tv/grand-view.ts`, `tests/ui/tv-grand-view.test.ts`, `app/tv/[code]/scenes/grand/grand-scene.tsx`, `app/tv/[code]/scenes/grand/grand.module.css`.

Artboard: `npm run artboard -- "TV · Grande revelação"`. Textos: "GRANDE FINAL", "PÓDIO", "QUEM FEZ CADA PRATO", "Diferença de {n} votos", "LAVADA", "Apostas do duelo pagas".

A cota **Master** tem uma chamada própria aqui ("A grande revelação é oferecida por…", regras de negócio § Patrocinadores): é uma linha única no alto da cena, escolhida por `masterForMoment(masters, momentIndexForPhase("grand_reveal"))` (Task 10) — **não** é o chrome de faixa/carrossel, que segue escondido nesta cena.

**Produces:** `grandSponsorLine(master: Sponsor | null): string | null` ("A grande revelação é oferecida por Padaria da Vó"; sem master pago, null); `duelCards(results): { kicker: string; number: number | null; votes: number }[]`; `marginLabel(diff: number): string | null` ("LAVADA" a partir da margem larga do `lib/game/final.ts`; abaixo disso, null); `podiumRows(results, pot, coins): { pos: number; name: string; number: number | null; dessert: string | null; money: string; coins: string }[]` (1º/2º da final e 3º da classificatória; dinheiro só pro 1º e 2º, por `splitPot`; moedas 500/300/150); `authorRows(results): { number: number | null; name: string; dessert: string | null }[]` (só no último sub-passo). Sub-passos por `revealView("grand_reveal", step)`.

- [x] Step 1: RED — `should credit the master sponsor of the grand reveal`; `should omit the sponsor line without a paid master`; `should keep the champion hidden on the suspense step`; `should label a wide margin as a landslide`; `should not label a narrow margin`; `should pay money only to the first two of the podium`; `should reveal the authors only on the last step`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: `npx vitest run tests/ui` PASS. Commit.

**Nota de implementação (Tasks 14–15, 19/10):** o `ResultRow` do plano não tinha os dados que o artboard mostra, então o coordenador estendeu `readReveal` (TDD, `tests/server/read/reads.test.ts`): `score` (nota da classificatória, `results.score`), `votes` (votos do duelo por prato, agregados pela conexão de service porque `final_votes` é `read_own` e a TV não lê a tabela), `authorName` e `dessert` (de `dish_secrets` + roster e `dishes.dessert_name`; nulos antes de `grand_reveal`, pela policy `read_secrets`). `duelCards` ficou `duelCards(results, step)` — esconder o campeão no suspense exige o sub-passo.

### Task 16: Cena `auction` — martelo, revendas e "A seguir" — W4

**Files:** Create `lib/ui/tv/auction-view.ts`, `tests/ui/tv-auction-view.test.ts`, `app/tv/[code]/scenes/auction/auction-scene.tsx`, `app/tv/[code]/scenes/auction/auction.module.css`.

Artboard: `npm run artboard -- "TV · Leilão"`. Textos: "LEILÃO AO VIVO · todos os presentes são mistério · lance mínimo 10, incremento 5", "presente {pos} de {total}", "Ninguém sabe o que tem dentro.", "Nem o leiloeiro.", "lance inicial", "MAIS RICOS AGORA", "VENDAS E REVENDAS", "A seguir:".

**Produces:** `blockPosition(counts: AuctionRead["counts"]): string` ("presente 7 de 24"); `salesFeed(sales: readonly AuctionSale[], resales: AuctionRead["resales"], limit?: number): { item: string; tag: "VENDA" | "REVENDA" | "CASA" | null; buyer: string; price: string }[]` (uma lista só, intercalada por tempo, `tag: "CASA"` quando `toAdmin`); `upcomingLabels(upcoming: AuctionRead["upcoming"]): string[]` ("Presente nº 8"); `richestRows(ranking: readonly RankingRow[], n?: number)`. Reusa `useAuction` e `useSponsors`. **Sem animação** nesta cena: "VENDIDO!" e "SEM LANCE..." são dos celulares (R12) e a TV só mostra o estado.

- [x] Step 1: RED — `should describe the position of the gift on the block`; `should merge sales and resales newest first`; `should tag a sale to the admin as a house sale`; `should label the next gifts in the queue`; `should cap the richest list`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: `npx vitest run tests/ui` PASS. Commit.

### Task 17: Cena `closing` — ranking de diversão, troféus e saldo final — W5

**Files:** Create `lib/ui/tv/closing-view.ts`, `tests/ui/tv-closing-view.test.ts`, `app/tv/[code]/scenes/closing/closing-scene.tsx`, `app/tv/[code]/scenes/closing/closing.module.css`.

Artboard: `npm run artboard -- "TV · Encerramento"`. Textos: "Ranking de diversão", "MAIS RICO", "MAIS POBRE", "PRESENTE MAIS CARO", "TROFÉUS OFICIAIS · PRÊMIOS DOS PATROCINADORES", "SALDO FINAL DE TODO MUNDO", e o subtítulo "Natal 2026 · leilão encerrado · {n} presentes vendidos · {m} revendas".

**Produces:** `closingSubtitle(counts: ClosingRead["counts"]): string` (com plural correto de presente/revenda); `giftLine(topGift: ClosingRead["topGift"]): string` ("120 moedas · Tia Lu · era um kit de canetas"; sem registro, só "120 moedas · Tia Lu"); `awardLines(awards: readonly AwardRow[]): { title: string; winner: string; why: string }[]` (`why` = motivo oficial + " · oferecido por {sponsor}" quando houver patrocinador; vencedor nulo ⇒ "Ninguém levou"); `balanceRows(balances): { name: string; coins: string }[]`.

- [x] Step 1: RED — `should pluralize the sold gifts and the resales`; `should describe the most expensive gift with and without a registered name`; `should credit the sponsor of a trophy`; `should say nobody won when a trophy has no winner`; `should format the final balances`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: `npx vitest run tests/ui` PASS. Commit.

### Task 18: Admin — aba "Patrocinadores" e configuração dos troféus — W6

**Files:** Create `lib/ui/sponsors-view.ts`, `tests/ui/sponsors-view.test.ts`, `app/e/[code]/admin/cadastros/sponsors/sponsors-manager.tsx`, `app/e/[code]/admin/cadastros/sponsors/award-config.tsx`, `app/e/[code]/admin/cadastros/sponsors/sponsors.module.css`; Modify a lista de abas de `app/e/[code]/admin/cadastros/` (uma aba nova, no padrão da aba "Presentes").

**Produces:** `TIER_LABELS: Record<SponsorTier, string>` ("Entrada", "Master", "Ouro", "Prata"); `tierHint(tier: SponsorTier): string` (onde aquela cota aparece, no texto das regras de negócio); `tierSlots(tier: SponsorTier, current: number): { full: boolean; hint: string }` (entrada é exclusiva: 1 por evento); `sponsorsSummaryLine(all: readonly Sponsor[]): string` ("4 patrocinadores · 3 pagos"); `awardTitle(kind: AwardKind): string`. A UI usa `buttonState` + `<ButtonSpinner>` nos botões de ação (criar, pagar, remover), `<PhotoInput>` (Task 20) pro logo, e um `<select>` de patrocinador + campo de prêmio por troféu.

- [x] Step 1: RED — `should label every tier`; `should mark the entrance tier as full with one sponsor`; `should keep the other tiers open`; `should summarize how many sponsors are paid`; `should title the three trophies`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar.
- [x] Step 4: `npx vitest run tests/ui` PASS. Commit.

### Task 19: "Oferecimento master" no celular e home reativa ao canal — W7

**Files:** Create `lib/ui/master-moment.ts`, `tests/ui/master-moment.test.ts`, `app/_ui/master-offering.tsx`, `app/_ui/master-offering.module.css`, `app/e/[code]/home/home-live.tsx`; Modify `app/e/[code]/template.tsx`, `app/e/[code]/home/page.tsx`.

Artboard: `npm run artboard -- "Celular · Oferecimento master"`. Textos: "PATROCÍNIO MASTER", "Pular · {segundos}", "Oferecimento: …".

**Produces:** `MASTER_SECONDS = 5`; `SILENT_PHASES: readonly Phase[] = ["qualif_betting", "final_betting"]`; `shouldShowMaster(input: { phase: Phase; lastSeenPhase: Phase | null; hasMaster: boolean }): boolean` (mostra ao entrar e a cada troca de fase; **nunca** quando a fase nova é de aposta — o bônus de coragem do 1º minuto vale mais que o anúncio); `masterCountdown(startedAtMs: number, nowMs: number): number` (5→0). O overlay monta no `template.tsx` que já existe (herdado por toda rota de `/e/[code]`), guarda a última fase vista em `sessionStorage` e escolhe o patrocinador por `masterForMoment(masters, momentIndexForPhase(phase))` (Task 10). **Dívida antiga:** `home-live.tsx` é um client wrapper fino que assina `useEventChannel` e chama `router.refresh()` — hoje a home é Server Component e não acompanha a troca de fase.

- [x] Step 1: RED — `should show the master card on the first visit`; `should show it again when the phase changes`; `should stay silent when the new phase opens a betting window`; `should stay silent when there is no paid master`; `should count down from five to zero`.
- [x] Step 2: FAIL.
- [x] Step 3: implementar (overlay com botão "Pular", fecha sozinho, respeita `prefers-reduced-motion`).
- [x] Step 4: `npx vitest run tests/ui` PASS. Commit.

### Task 20: `<PhotoInput>` nas três superfícies de foto — W7

**Files:** Create `app/_ui/photo-input.tsx`, `app/_ui/photo-input.module.css`; Modify `app/e/[code]/vitrine/**` (foto do presente aberto, ao lado do campo de nome que já salva sozinho), `app/e/[code]/sorteio/**` (foto da sobremesa do cozinheiro).

**Produces:** `<PhotoInput onUploaded={(path) => void}>` — escolhe arquivo, valida com `isAcceptedImage`, redimensiona por canvas com `fitWithin` (Task 6), exporta JPEG 0,82, faz PUT na URL assinada vinda de `requestUploadAction` e chama a action de persistência. Estados por `buttonState`: "Escolher foto" → "Enviando…" → "Foto enviada ✓"; erro de validação vira mensagem no lugar, sem `alert`. O campo de nome do presente (autosave de 800 ms, `lib/ui/name-autosaver.ts`) **não** muda.

- [x] Step 1: Verificar que `tests/ui/image-file.test.ts` (Task 6) já cobre a parte pura; esta task não tem lógica nova testável fora do navegador — o gate é o `typecheck` e o teste à mão no navegador (Task 24, item 6).
- [x] Step 2: implementar o componente e ligar nas duas telas (a terceira, o logo, é da Task 18).
- [x] Step 3: `npx vitest run tests/ui` verde (sem regressão) + `npm run typecheck`. Commit.

**Decisão de implementação (Task 20, 19/10):** a foto da sobremesa **não** fica no sorteio — o prato só nasce em `draw_closed`, e o sorteio só existe em `draw_open`. Ficou num card da home do cozinheiro (`app/e/[code]/home/dish-photo.tsx`), com o id vindo de `MeRead.ownDishId` (service, keyed pelo auth_uid, sem esperar o check-in).

### Task 21: Fluidez em `final` — Onda 3

**Files:** Create `app/e/[code]/final/loading.tsx`; Modify `app/e/[code]/final/final-view.tsx`.

Padrão já estabelecido (PR #8): `loading.tsx` **próprio** da rota (sem ele a rota cai no `app/e/[code]/loading.tsx`, que é o skeleton da *home* e mostra a forma errada), CTA por `buttonState` + `<ButtonSpinner>`, gate de carregamento em `isPending` com `<Skeleton>`. **Não** criar `template.tsx` por rota — o `<PageTransition>` já é herdado.

- [x] Step 1: RED — se o rótulo/estado do CTA merecer um módulo puro (`lib/ui/final-cta.ts`), teste primeiro, no padrão de `apostas-cta.ts`.
- [x] Step 2: FAIL → implementar → PASS.
- [x] Step 3: `npx vitest run tests/ui` PASS. Commit.

### Task 22: Fluidez em `admin` — Onda 3

**Files:** Create `app/e/[code]/admin/loading.tsx`, `app/e/[code]/admin/cadastros/loading.tsx`, `app/e/[code]/admin/participantes/loading.tsx`; Modify `advance-button.tsx`, `checkin-list.tsx`, `day-panel.tsx`, `pool-form.tsx`, `rename-modal.tsx`, `row-actions.tsx`, `switch-person-link.tsx`.

Referências já feitas no repo: `auctioneer/sell-form.tsx`, `auctioneer/sale-confirm.tsx`, `cadastros/gifts-manager.tsx`. **Filtro e toggle de estado local não é botão de ação:** não leva `ButtonSpinner` nem `aria-busy` (no repo `aria-busy` significa o `pending` do `useTransition`, isto é, ação em voo).

- [x] Step 1: RED pros rótulos derivados que virarem módulo puro.
- [x] Step 2: FAIL → implementar os 7 componentes + 3 `loading.tsx` → PASS.
- [x] Step 3: `npx vitest run tests/ui` PASS. Commit (um por frente: `loading.tsx`, dia, cadastros, participantes).

### Task 23: Fluidez em `entry` — investigação primeiro — Onda 3

**Files:** nenhum, até a investigação terminar.

`entry` tem 9 arquivos e **nenhum** `useTransition` — é o fluxo de cadastro em passos (`entry-flow.tsx` + `welcome/name/pin/signup/confirm-step`), onde o `loading.tsx` de rota pode nem se aplicar. Despachar às cegas aqui repetiria o erro que aconteceu com a carteira.

- [x] Step 1: investigação **read-only**: mapear onde há espera de verdade (server action do PIN, criação de participante), o que o usuário vê hoje nesse intervalo, e se o gap é `loading.tsx`, estado de botão ou nenhum dos dois.
**Achado do Step 1 (W11, 19/10):** não existe rota `entry` — `EntryFlow` é renderizado pela própria `app/e/[code]/page.tsx` quando o aparelho não tem participante, então um `loading.tsx` próprio quebraria o skeleton da home (fica de fora). Duplo envio já está protegido nos dois pontos. O gap real é **feedback de espera**: (1) cadastro — o "Continuar" só fica `disabled`, sem spinner (encaixa direto no padrão, sem módulo novo); (2) PIN — depois do último dígito o envio é automático (`setTimeout` 250 ms + `useRef`) e não há sinal nenhum até o redirect. Opções levadas ao usuário: (i) só o cadastro; (ii) cadastro + indicador leve no PIN (`useState inFlight` espelhando o `useRef`, sem mexer no debounce); (iii) refator do PIN com módulo puro.

- [x] Step 2: escrever o achado no ROADMAP e **só então** decidir o escopo com o usuário (pode ser "nada a fazer").
- [x] Step 3: se houver escopo, implementar no padrão das Tasks 21/22. Commit.

### Task 24: Fecho — verificação, documentação e PR

**Files:** Modify `docs/superpowers/ROADMAP.md`, `docs/superpowers/DECISOES.md`, `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md`, `AGENTS.md`.

- [x] Step 1: `npm run db:reset` do zero (confere que a `0013` aplica e o bucket nasce) + `npm run seed`.
- [x] Step 2: `npm run test:run && npm run lint && npm run typecheck`, depois `npm run build` com o `dev` desligado. Nenhum teste da baseline (681) pode ficar vermelho.
- [ ] Step 3: teste à mão com `npm run dev:mock`, TV aberta em 1920×1080 noutra janela, percorrendo as fases pelo painel: as 6 cenas trocam sozinhas pelo canal; o carrossel ouro gira a 6 s; a faixa prata aparece em tudo menos nas duas revelações; o QR abre o cadastro no celular; o "Oferecimento master" aparece na troca de fase e **não** ao entrar em `qualif_betting`/`final_betting`; o encerramento mostra troféus, ranking de diversão e o pote em reais.
- [ ] Step 4: fotos à mão — logo (admin), presente aberto (comprador), sobremesa (cozinheiro); conferir que aparecem na TV e que o bucket não serve nada sem URL assinada.
- [x] Step 5: D14–D17 no `DECISOES.md`; nota do spec §2.2 corrigida (a TV do MVP não pareia); ROADMAP (Plano 7 feito, histórico, ensaio no Plano 8, fotos fora das pendências, dívidas da TV / `splitPot` / home-reativa riscadas); nota do AGENTS.md sobre `npm run artboard`.
- [ ] Step 6: revisão independente da branch inteira (contexto novo), corrigir Critical/Important com TDD, e abrir o PR.
