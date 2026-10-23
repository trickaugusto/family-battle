# Family Battle — Arquitetura do MVP (Natal 2026)

Oct 9, 2026 · Spec de arquitetura

Referências:

- Regras de negócio: [`docs/regras-de-negocio.md`](../../regras-de-negocio.md)
- Design das telas: canvas "Family Battle — Natal 2026" (claude.ai/artifact/TzshKueLfvoGoRXP44xu8w), com 18 artboards de celular, admin, TV e entrada

## 1. Visão geral

Um único app web com três superfícies:

| Superfície | Rota | Dispositivo |
| --- | --- | --- |
| Participante | `/e/[code]` | Celular de cada pessoa |
| Admin (organizador, leiloeiro) | `/e/[code]/admin` | Celular do admin |
| TV | `/tv/[code]` | Navegador da TV da sala (1920×1080), só leitura |

Nada é nativo. A TV é só uma rota do mesmo front aberta no navegador dela.

Escala: cerca de 15 pessoas e 1 evento por ano. Simplicidade e correção valem mais que escalabilidade.

### Stack

- **Next.js (App Router, TypeScript)**, hospedado na Vercel
- **Supabase**: Postgres, Auth anônima, Realtime e Storage
- **Drizzle ORM + postgres.js** pras transações no servidor
- **TanStack Query** no cliente, lendo pelo servidor (route handlers) e invalidado por avisos do Supabase Realtime (Broadcast)
- **Vitest** (unidade e integração) e **Playwright** (E2E)

### Princípios

1. **O servidor é a autoridade.** Sorteio, odds, saldo, notas, pagamentos e sigilo são decididos no servidor. O cliente só exibe.
2. **O cliente nunca fala direto com o banco.** Toda escrita passa por server action e toda leitura por route handler. Não existe policy de INSERT/UPDATE/DELETE pra `anon` nem `authenticated`. A única conexão do navegador com o Supabase é o canal de avisos do Realtime, que não carrega dados.
3. **Lógica de jogo em TypeScript puro** (`lib/game`), sem I/O e com testes unitários. O SQL garante atomicidade e sigilo, não regra de negócio.
4. **O relógio é dado, não processo.** Janelas e turbinadas são timestamps gravados no banco. Não existe worker, cron nem processo sempre ligado.

## 2. Segurança

### 2.1 Escrita

- Toda mutação é uma **server action** que:
  1. identifica o device pela sessão do Supabase Auth (cookie) e resolve o participante;
  2. valida papel, fase e regras;
  3. abre uma transação Postgres pela conexão direta, só no servidor;
  4. trava as linhas envolvidas com `SELECT … FOR UPDATE`;
  5. aplica a lógica de `lib/game` e grava.
- A string de conexão direta e a service key existem só em variáveis de ambiente do servidor. O browser recebe apenas a URL do Supabase e a anon key.
- **Idempotência:** toda ação que gasta ou ganha moedas recebe uma `idempotency_key` gerada no cliente. A primeira execução grava o resultado em `action_keys`, e repetições devolvem o mesmo resultado sem efeito novo.

### 2.2 Identidade

O fluxo segue o design: QR ou código → nome → PIN.

- Não há e-mail, senha nem SMS. Todo device é um usuário anônimo do Supabase Auth, e a identidade no evento vem do nome + PIN.
- A **sessão anônima é criada no servidor** (route handler com `@supabase/ssr`), que devolve o cookie por `Set-Cookie`, httpOnly e de longa duração. Isso dá um `auth.uid()` estável no aparelho e evita o corte de 7 dias do Safari para armazenamento gravado por JavaScript.
- O token da sessão nunca chega ao JavaScript do navegador. O `middleware.ts` renova o token e reescreve o cookie pelo servidor. Como as leituras também passam pelo servidor (seção 5), o navegador não precisa do token pra nada.
- **Entrar:**
  1. Código do evento: 4 letras, sem O, I e L. O QR leva pra `/e/[code]`, que já tem o código. A rota `/` tem o campo pra digitar.
  2. Escolha do nome na lista feita pelo admin (nomes únicos por evento), com confirmação "Você é a Tia Lu?".
  3. PIN: na primeira entrada a pessoa cria o PIN, digitado duas vezes; nas seguintes, digita uma vez.
  4. A server action confere o PIN (hash bcrypt/argon2) e grava `devices(auth_uid → participant_id)`.
- Um participante pode ter vários devices (troca de celular). O vínculo antigo continua válido.
- **Trocar de pessoa:** um device aponta pra um participante por vez. A server action `switchPerson` apaga a linha do device em `devices`, e o app volta pra lista de nomes. Assim um casal ou a vó usam o mesmo celular, um de cada vez.
- O PIN fica só como hash; ninguém, nem o admin, consegue lê-lo. O caminho pra quem esqueceu é o reset.
- **Limite de tentativas:** 5 PINs errados bloqueiam o participante por 10 minutos (`pin_fails`, `pin_locked_until`). O admin pode resetar o PIN, e o participante cria um novo na próxima entrada.
- **Admin:** mesmo fluxo, com PIN de 6 dígitos. O papel `admin` é marcado direto no banco (seed). Toda server action de admin confere o papel no servidor.
- **TV:** ~~a rota `/tv/[code]` mostra um código curto de pareamento~~ **(revisto no Plano 7, D14):** a TV é um PC no HDMI e **não pareia**. Abrir `/tv/[code]` e tocar em "Conectar esta TV" cria o device `kind = 'tv'` com `participant_id` nulo, só leitura; a RLS já esconde dado pessoal porque não há participante.

### 2.3 Leitura (RLS)

Toda tabela tem RLS ligada. As leituras são feitas pelo servidor com o cliente Supabase **da sessão da pessoa** (não com a service key), então a RLS vale do mesmo jeito: é a segunda camada de proteção, depois da checagem do route handler. A leitura pressupõe um device vinculado ao evento. Tabelas secretas ficam **separadas** das públicas, pra que um `select` errado de coluna não vaze nada.

| Dado | Quem lê |
| --- | --- |
| Sobremesa e ingrediente sorteados (`draws`, `desserts`, `ingredients`) | O próprio cozinheiro e o admin. Os demais veem só a contagem dos pools via `pool_count()` |
| Opções do palpite (`dish_guess_options`) | Todos, a partir de `tasting`. A resposta certa fica só em `dish_secrets` |
| Nome da sobremesa de cada prato (`dishes.dessert_name`) | Todos, a partir de `tasting`. Não revela o cozinheiro |
| Mapa prato → cozinheiro/sobremesa/ingrediente (`dish_secrets`) | Admin; todos a partir de `grand_reveal` |
| Votos (`ratings`, `final_votes`) | Só o próprio votante, pra exibir "já votou". Nenhuma agregação é exposta antes da revelação |
| Bilhetes (`bets`) | Só o dono |
| Totais por opção (`market_options`) | Todos, porque é a base das odds públicas |
| Turbinadas (`boosts`) | Todos, mas só linhas com `starts_at <= now()` |
| Saldo e extrato (`wallets`, `coin_ledger`) | Só o dono. O ranking de saldos sai pela função `balance_ranking()`, liberada a partir de `auction` (TV do leilão e encerramento) |
| Registro do presente aberto (`auction_items.opened_name`, `opened_photo_path`) | Todos, depois que o comprador registra |
| `pin_hash` | Ninguém. A coluna fica fora do grant de `select` |

Fotos ficam num **bucket privado** do Storage, e o servidor gera URLs assinadas de curta duração só pra quem pode ver.

### 2.4 Integridade das moedas

- `wallets.balance integer CHECK (balance >= 0)`
- `coin_ledger` só recebe inserções, e todo movimento de saldo grava uma linha nele na mesma transação.
- Invariante testada: `wallets.balance = sum(coin_ledger.amount)` por participante.
- Não existe transferência livre entre pessoas, nem compra de moedas. A única transferência é a compra na vitrine de revenda (6.9), que grava `resale_buy` no comprador e `resale_sell` no vendedor na mesma transação.

## 3. Modelo de dados

Convenções: tudo pertence a um evento, direto (`event_id`) ou via `game_id`. Moedas são `integer`. Odd é `numeric(8,4)`. Pagamento é `floor(stake × odd)`. 🔒 marca uma tabela sem leitura pública.

### 3.1 Hub e identidade

| Tabela | Campos principais |
| --- | --- |
| `families` | id, name |
| `members` | id, family_id, name (único na família) |
| `events` | id, family_id, name, `code` (4 letras, único), `phase`, `reveal_step` (int, passo de suspense dentro das revelações), `config jsonb` (valores de moedas, limites de aposta, mercados ligados, duração das janelas), created_at |
| `participants` | id, event_id, member_id, `role` (admin, cook, guest), `cook_status` (active, withdrawn, nulo pra não-cozinheiro), `paid`, 🔒`pin_hash`, `pin_fails`, `pin_locked_until` |
| `devices` | `auth_uid` (pk), event_id, participant_id (nulo pra TV), `kind` (participant, tv), created_at |
| `games` | id, event_id, `type` (battle, auction), status, config jsonb |

O hub é enxuto: as tabelas já têm o formato família → evento → jogo, mas no MVP existe uma só família, sem telas de gestão de família. O PIN é por participante do evento, e cada edição começa do zero.

### 3.2 Batalha

| Tabela | Campos |
| --- | --- |
| 🔒`desserts` | id, game_id, name, recipe_url, recipe_text, photo_path, `status` (available, drawn) |
| 🔒`ingredients` | id, game_id, name, `status` (available, drawn) |
| 🔒`draws` | id, participant_id, `kind` (dessert, ingredient), dessert_id **ou** ingredient_id, is_reroll, discarded_at |
| `dishes` | id, game_id, `tasting_number` e `dessert_name` (nulos até a numeração), `checkin` (pending, confirmed, absent) |
| 🔒`dish_secrets` | dish_id, cook_id, dessert_id, ingredient_id |
| `dish_guess_options` | dish_id, position (1–4), ingredient_name. Geradas na numeração, iguais pra todos |
| 🔒`ratings` | id, game_id, voter_id, dish_id, tasty, looks, creative, faithful (1–5), `ingredient_guess` (position 1–4), `unique(voter_id, dish_id)` |
| 🔒`final_votes` | game_id, voter_id, dish_id, `unique(game_id, voter_id)` |
| `results` | game_id, dish_id, stage, score, rank, tasty_avg, tiebreak_seed. Gravada só nas revelações |

### 3.3 Apostas

| Tabela | Campos |
| --- | --- |
| `bet_windows` | id, game_id, stage (qualif, final), opens_at, closes_at |
| `markets` | id, game_id, stage, `kind` (leader, runner_up, lantern, controversial, duel, margin), slots (sempre 1 no MVP), enabled, settled_at |
| `market_options` | id, market_id, dish_id **ou** key (`tight`, `blowout`), `staked_total` (inicia em 10, a semente), `real_staked` (sem semente) |
| 🔒`bets` | id, market_id, option_id, participant_id, stake, `locked_odd`, bonus_pct, boosted, payout (nulo até a liquidação), idempotency_key, `unique(market_id, participant_id)` |
| `boosts` | id, market_id, option_id, starts_at, ends_at |

### 3.4 Leilão

| Tabela | Campos |
| --- | --- |
| `auction_items` | id, game_id, `number` (Presente nº N), `queue_pos` (sorteada), start_bid, `status` (queued, on_block, sold, unsold, removed), pass_count, buyer_id, price, `owner_id` (dono atual; começa = buyer_id), opened_name, opened_photo_path, opened_at, `listed_price` (nulo = fora da vitrine) |
| `resales` | id, item_id, seller_id, buyer_id, price, idempotency_key, created_at |

Todos os presentes são mistério: não existe nome nem foto no cadastro. `opened_*` é preenchido pelo comprador depois de abrir (opcional).

### 3.5 Patrocinadores e troféus

| Tabela | Campos |
| --- | --- |
| `sponsors` | id, event_id, name, slogan, logo_path, `tier` (entrance, master, gold, silver), price_cents, paid. Só `paid = true` é lido por não-admin |
| `awards` | id, game_id, `kind` (best_palate, best_bettor, fair_judge), sponsor_id (opcional), prize_text, winner_id, tiebreak_seed. `winner_id` legível por todos só em `closed` |

Pagamento dos patrocínios é em dinheiro, fora do app. A cota `entrance` é exclusiva: no máximo 1 por evento (constraint). Nas demais pode haver vários sponsors. Ouro gira no carrossel (6s cada); Master entra em rodízio por momento: cada troca de fase e cada chamada da TV usa o próximo master pago, em ordem.

### 3.6 Carteira e controle

| Tabela | Campos |
| --- | --- |
| `wallets` | participant_id (pk), event_id, balance |
| `coin_ledger` | id, participant_id, amount (±), `reason` (start, organize, cook, vote, podium, bet_stake, bet_win, commission, ingredient_hit, auction_bonus, auction_buy, resale_buy, resale_sell), ref_type, ref_id, created_at |
| 🔒`action_keys` | idempotency_key (pk), participant_id, result jsonb, created_at |

## 4. Fases do evento

```
setup → draw_open → draw_closed → checkin → tasting
  → qualif_betting → qualif_revealed
  → final_voting → final_betting → grand_reveal
  → auction → closed
```

Em cada fase a votação fecha antes de as apostas abrirem. O questionário da classificatória fica aberto durante `tasting`; o voto da final, durante `final_voting`.

- A máquina só avança, sempre pelo botão "próximo passo" do painel do admin. Como não há volta, o botão mostra as pendências (ex.: "3 pessoas ainda não responderam") e pede confirmação.
- Dentro de `qualif_revealed` e `grand_reveal`, o admin avança `events.reveal_step` pelo celular (ex.: "E o campeão é…" → campeão → quem fez cada prato). A TV só acompanha; ela não tem botões.
- Cada transição é uma server action com **pré-condições** (exibidas no painel quando não satisfeitas) e **efeitos** aplicados na mesma transação.
- As regras de transição vivem em `lib/game/phases.ts`: dado o estado, a função devolve as pendências e os efeitos.

| Transição para | Pré-condições | Efeitos |
| --- | --- | --- |
| `draw_open` | Pool de sobremesas e de ingredientes ≥ 1,5 × cozinheiros ativos e pagos; ≥ 4 ingredientes | Cozinheiro com `paid = false` vira `guest` |
| `draw_closed` | Todo cozinheiro ativo tem sobremesa e ingrediente | Cria `dishes` e `dish_secrets` |
| `checkin` | — | +100 pra todos, +50 pro admin |
| `tasting` | ≥ 3 pratos confirmados | Sorteia `tasting_number` só entre confirmados; copia `dessert_name`; gera `dish_guess_options` (o ingrediente certo mais 3 sorteados entre **todos** os ingredientes do jogo, inclusive os de outros pratos, embaralhados); +50 por prato confirmado; pratos ausentes saem. Abre o questionário |
| `qualif_betting` | — (confirmação com quantos responderam) | Fecha o questionário; cria a janela (padrão 10 min), mercados ligados com semente (controversial desligado se houver menos de 5 pratos) e turbinadas pré-sorteadas |
| `qualif_revealed` | `now() >= closes_at` (o admin pode "fechar agora", que grava `closes_at = now()`) | Calcula notas, finalistas e 3º lugar; liquida os 4 mercados; credita `ingredient_hit`; grava `results` |
| `final_voting` | — | Abre o voto da final |
| `final_betting` | — (confirmação com quantos votaram) | Fecha o voto; janela (padrão 5 min), mercados duel e margin e turbinadas |
| `grand_reveal` | Janela fechada | Resolve o duelo; liquida duel e margin; comissão de torcida; pódio (+500/+300/+150); divisão do pote; libera `dish_secrets` |
| `auction` | — | +100 pra todos |
| `closed` | — | Calcula os troféus (`awards.ts`) e libera o ranking final e os vencedores |

Questionário: responder todos os pratos (menos o próprio) credita +20, uma vez, por idempotência. Notas de um questionário incompleto contam. O próprio prato não aparece na lista (sem marcação "SEU"). Os +10 por palpite certo do ingrediente são creditados em `qualif_revealed`, numa linha `ingredient_hit` só por pessoa (ex.: +30), sem `ref_id` de prato, pra não revelar o ingrediente de cada número antes da grande revelação.

**Participante criado no meio do evento:** a server action de criação credita na hora os bônus coletivos já pagos (`start` se a fase já passou de `checkin`, `auction_bonus` se já está em `auction`), com as mesmas linhas no ledger.

## 5. Tempo real

O modelo é **aviso + recarga**: o websocket só avisa o que mudou, e cada cliente busca a versão nova pelo servidor. Nenhum dado passa pelo canal.

- **Canal:** um canal Supabase Realtime **Broadcast** por evento (`event:{code}`), público, assinado com a anon key. A Vercel não segura websocket; quem segura é o Supabase. Celular e TV se conectam direto nele.
- **Emissão:** depois do commit de cada server action, o servidor manda um aviso pela API HTTP de Broadcast do Supabase (sem abrir socket), com só o tópico do que mudou. Ex.: `{ "t": "bets" }`. Tópicos:

| Tópico | Quando | O cliente recarrega |
| --- | --- | --- |
| `phase` | Mudança de `events.phase` ou `reveal_step` | **Todas** as queries (dado liberado por fase não gera outro evento) |
| `bets` | Aposta feita | Odds e totais dos mercados; contador de apostas do admin |
| `wallet` | Qualquer lançamento no ledger | A própria carteira (o servidor responde só com a dela) |
| `votes` | Questionário ou voto da final enviado | Contadores do admin ("11 de 14") |
| `people` | Participante criado, entrou ou trocou de pessoa | Lista "já entraram" da TV e lista do admin |
| `auction` | Venda, item sem lance, registro do presente, vitrine | Fila do leilão, vitrine, vendas e ranking de saldos |
| `sponsors` | Patrocinador cadastrado ou pago | Patrocínios da TV e do celular |

- **Leitura:** route handlers em `app/api/...` resolvem o participante pelo cookie e leem com o cliente da sessão (RLS ativa). Contadores e rankings saem de funções SQL (`vote_progress()`, `balance_ranking()`), chamadas pelo servidor.
- **Aviso perdido não quebra nada:** ao reconectar o socket ou ao voltar a aba ficar visível, o cliente refaz todas as queries ativas. O aviso só adianta a recarga.
- **Relógio:** cada carga de página recebe `server_now`, e o cliente guarda o offset. Os cronômetros são calculados localmente a partir de `closes_at`, mas a validação é sempre pelo `now()` do servidor.
- **Turbinada:** nada muda no banco quando o tempo passa, então não há aviso. O cliente (celular e TV) reconsulta as turbinadas a cada 3s enquanto uma janela de apostas está aberta. Com ~15 pessoas o custo é desprezível, e a turbinada de 30s aparece com no máximo 3s de atraso.
- **Tela acesa:** a TV e o celular durante as janelas de aposta pedem Wake Lock.
- **Limites:** o plano Free do Realtime cobre com folga ~20 conexões e algumas mensagens por segundo.

## 6. Regras de cálculo (`lib/game`)

### 6.1 Odds (`odds.ts`)

```
base   = ((total_mercado + stake) / vagas) / (total_opção + stake)
bônus  = +30% (min 0–1) · +20% (1–2) · +10% (2–3) · 0 depois, contado desde opens_at
odd    = base × (1 + bônus) × (1,5 se turbinada ativa na opção)
odd    = clamp(odd, 1,1, 10)   — teto 15 se turbinada ativa
```

Os totais incluem a semente de 10 por opção. Na lista de opções a odd exibida usa `stake = 0`; no bilhete, a odd mostrada já usa o stake escolhido e o bônus do momento.

### 6.2 Apostar (`placeBet`)

O cliente manda `option_id`, `stake`, `expected_odd` (a odd que o bilhete mostrava) e `idempotency_key`.

1. Valida:
   - device vinculado e fase de apostas;
   - `now() < closes_at`;
   - o apostador não é admin;
   - num mercado da final, o apostador não é finalista;
   - `10 ≤ stake ≤ 100`, `stake ≤ saldo` e sem aposta prévia no mercado.

   Desistentes apostam normalmente; só o prato deles não existe.
2. `SELECT … FOR UPDATE` no mercado e na carteira.
3. Calcula a odd pela fórmula do 6.1. Se for menor que `expected_odd` (outra aposta entrou ou o bônus mudou de faixa), não grava nada e devolve a odd nova pro cliente pedir nova confirmação.
4. Insere o bilhete, atualiza `staked_total` e `real_staked`, debita a carteira e grava `bet_stake` no ledger.

### 6.3 Notas da classificatória (`scoring.ts`)

1. A nota do votante para um prato é `(0,40·gostoso + 0,15·bonito + 0,15·criativo + 0,20·fez jus) / 0,90`, na escala 1–5.
2. Por prato: com **3 ou mais** notas, descarta a maior e a menor; com menos de 3, usa todas. `média_questionário` = média das restantes.
3. `nota_ingrediente = 1 + 4 × (palpites certos ÷ palpites)`, sem descarte.
4. `nota_final = 0,9 × média_questionário + 0,1 × nota_ingrediente`.
5. Ranking decrescente. Desempate em **qualquer posição** (1º, 2º, 3º, último): maior média de "gostoso", depois sorteio com `crypto.randomInt`, com a semente gravada em `results.tiebreak_seed`. O ranking é sempre uma ordem total.

### 6.4 Liquidação

| Mercado | Vence |
| --- | --- |
| leader | 1º |
| runner_up | 2º |
| lantern | Último |
| controversial | Entre as posições 3 até n−1: maior desvio-padrão (populacional) das notas individuais do questionário, **sem** descarte. Empate → sorteio com semente gravada |
| duel | Mais votos na final; empate → maior nota da classificatória |
| margin | `tight` se a diferença for ≤ 2 votos; senão `blowout` |

Na classificatória os vencedores são exclusivos: nenhum prato vence mais de um mercado. Teste de propriedade em `settlement.ts` garante isso pra qualquer n ≥ 5.

Bilhete vencedor recebe `payout = floor(stake × locked_odd)` e uma linha `bet_win` no ledger. Bilhete perdedor recebe `payout = 0`, e as moedas ficam com a banca.

**Comissão de torcida:** cada finalista recebe `floor(0,10 × real_staked)` da opção dele no duelo, ganhando ou perdendo. A semente não conta.

### 6.5 Pote em dinheiro (`pot.ts`)

- `pote = R$10 × cozinheiros com paid = true`, incluindo desistentes.
- Divisão: o 2º (perdedor da final) recebe R$10, o valor da própria inscrição; o 1º (vencedor da final) recebe `pote − R$10`. Do 3º em diante ninguém recebe.
- Quem não pagou ("só come e vota") não entra no pote. O dinheiro dos desistentes fica no pote e vai pro 1º.
- Valores em centavos, sem arredondamento: o pote é sempre múltiplo de R$10.
- O app só exibe a divisão. O pagamento é por Pix, fora do app.

### 6.6 Sorteio de sobremesa e ingrediente (`draw.ts`)

- Sobremesa e ingrediente são sorteados do mesmo jeito, cada um no seu pool.
- Trava os itens `available` com `FOR UPDATE`, escolhe uma com `crypto.randomInt` e marca como `drawn`.
- **Re-roll** (1 por pessoa, na sobremesa **ou** no ingrediente): o item anterior volta a `available` e recebe `discarded_at`; o novo sorteio exclui a descartada. Não há volta.

### 6.7 Turbinadas (`boosts.ts`)

- Geradas ao abrir a janela: uma a cada ~90s (com jitter), cada uma com mercado e opção aleatórios entre os mercados ligados, duração de 30s.
- Nunca começam nos últimos 30s da janela.

### 6.8 Leilão (`auction.ts`)

- **Vender:** o admin escolhe o comprador e o preço. A transação trava a carteira e valida `preço ≥ max(start_bid, 10)` e `preço ≤ saldo`.
  - Saldo insuficiente → erro e nada é gravado; a UI do leiloeiro sugere escolher outro comprador (o segundo maior lance é dito em voz alta, não registrado).
  - Venda ok → débito `auction_buy` no ledger e `status = sold`. Venda pro admin é destacada na TV.
- **Sem lance:** `pass_count + 1` e o item vai pro fim da fila; com `pass_count = 2`, `status = removed`.
- O incremento mínimo de 5 é regra da gritaria, não do app.
- **Cadastro:** o admin informa a quantidade e o lance inicial único (padrão 10); o app cria os itens numerados e sorteia `queue_pos` com `crypto.randomInt`.
- **Registrar o que ganhou** (opcional, cortável; obrigatório pra revender): só o dono atual, com o item `sold`. Grava `opened_name` e, se houver, a foto. Upload direto do celular pra um bucket do Storage via URL de upload assinada gerada pelo servidor, com a imagem comprimida no cliente (lado maior 1280px, JPEG).

### 6.9 Vitrine de revenda (`resale.ts`)

- **Anunciar:** só o `owner_id`, com `opened_name` preenchido e fase `auction`. Grava `listed_price ≥ 10`. Mudar preço ou tirar (`listed_price = null`) é livre enquanto não vendeu.
- **Comprar:** o cliente manda `item_id`, o `expected_price` que o comprador viu e uma `idempotency_key`. A transação trava o item e as duas carteiras (sempre na ordem do `participant_id`, pra evitar deadlock) e valida:
  - `listed_price` não nulo e igual a `expected_price` (senão devolve o preço novo pra reconfirmar);
  - comprador ≠ dono e `listed_price ≤ saldo`.
- Efeitos: débito `resale_buy` no comprador, crédito `resale_sell` no vendedor, `owner_id = comprador`, `listed_price = null` e uma linha em `resales`.
- Quem perde a corrida recebe "já foi vendido" e nada é gravado.
- Não há teto de preço. Usar a vitrine pra passar moedas a alguém é aceito (decisão de 13/10).

### 6.10 Troféus (`awards.ts`)

Elegíveis: todos os participantes menos o admin. Empate em qualquer troféu → sorteio com `crypto.randomInt`, semente em `awards.tiebreak_seed`.

- **best_palate:** maior número de `ratings.ingredient_guess` certos.
- **best_bettor:** maior `sum(payout) − sum(stake)` nos bilhetes da batalha; exige ≥ 1 bilhete. Comissão de torcida não conta.
- **fair_judge:** menor média de `|nota do votante − média_questionário do prato|` (as duas sem o ingrediente, na escala 1–5); exige questionário completo.

**Patrocínio na UI:** a TV tem uma faixa de rodapé (prata) e um carrossel lateral (ouro) em todas as cenas, exceto revelações. A tela do QR de entrada (`/tv/[code]` em `setup`/`draw_open`/`draw_closed`/`checkin`) tem o selo do sponsor `entrance` embaixo do QR. O celular mostra o cartão do master em tela cheia, por alguns segundos e com botão de pular, ao entrar e a cada mudança de `events.phase`, **exceto** quando a fase nova é `qualif_betting` ou `final_betting` (o bônus de coragem do 1º minuto vale mais que o anúncio).

## 7. Estrutura do repositório

```
family-battle/
├─ app/
│  ├─ page.tsx             # digitar o código do evento
│  ├─ e/[code]/            # participante: entrar, trocar de pessoa, início, sorteio, apostas, questionário, final, carteira, vitrine
│  ├─ e/[code]/admin/      # painel (pré-evento e dia do evento), participantes, cadastro, check-in, revelações, leiloeiro
│  ├─ tv/[code]/           # "Conectar esta TV" (D14) + uma tela que troca de cena conforme a fase
│  └─ api/                 # leituras (route handlers) por tópico: odds, carteira, leilão, contadores
├─ lib/
│  ├─ game/                # TS puro: odds, scoring, settlement, pot, phases, draw, boosts, auction
│  ├─ server/              # server actions, transações (Drizzle), auth/device, idempotência
│  ├─ db/schema.ts         # schema Drizzle
│  └─ realtime/            # canal de avisos (assinar no cliente, emitir no servidor) + invalidação de queries
├─ supabase/migrations/    # tabelas, RLS, grants, funções de leitura (pool_count, ranking)
├─ tests/
│  ├─ game/                # Vitest, unitários
│  ├─ rls/                 # integração contra Supabase local
│  └─ e2e/                 # Playwright
├─ scripts/rehearsal.ts    # evento TEST com pessoas falsas e modo acelerado
└─ docs/
```

As migrations SQL em `supabase/migrations` são a fonte da verdade do banco. O schema Drizzle espelha essas tabelas pra tipagem e queries.

## 8. Testes

Em ordem de prioridade:

1. **`lib/game`, unitários, com TDD.** Cada regra do doc de negócio vira caso de teste: odd com semente, limites 1,1x / 10x / 15x, bônus por minuto, descarte de extremos (com 2, 3 e 10 notas), desempates, polêmico, margin, comissão, divisão do pote (2º recebe R$10, 1º o resto), transições de fase e pré-condições.
2. **RLS, integração contra o Supabase local.** Um teste por linha da tabela 2.3, por exemplo: "cozinheiro A não lê o `draw` de B" e "ninguém lê `ratings` alheios".
   - Também testa que **`anon` e `authenticated` não conseguem INSERT/UPDATE/DELETE em nenhuma tabela** (o teste percorre todas as tabelas do schema).
3. **Concorrência:**
   - 20 apostas simultâneas no mesmo mercado mantêm `staked_total` exato e nenhum saldo negativo;
   - a mesma `idempotency_key` duas vezes gera um único efeito;
   - a invariante saldo = soma do ledger se mantém.
4. **E2E (Playwright):** caminho feliz do sorteio ao encerramento, com contextos de browser pra 3 participantes, admin e TV.

## 9. Deploy e ambientes

| Ambiente | Next | Supabase |
| --- | --- | --- |
| Dev e testes | `next dev` local | Supabase local (CLI + Docker): `supabase start` |
| Produção (ensaio e Natal) | Vercel Hobby, funções em **`gru1`** (São Paulo) | Projeto Free na nuvem em **`sa-east-1`** (São Paulo) |

- As migrations nascem localmente e vão pra nuvem com `supabase db push`.
- Conexão do servidor com o banco: pooler do Supavisor em modo transação (porta 6543), com `prepare: false` no postgres.js.
- Variáveis de ambiente:
  - **servidor:** `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`;
  - **cliente:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
- Ensaio: `scripts/rehearsal.ts` cria o evento `TEST` na produção com janelas de 1 minuto. O evento é apagado depois.

### Checklist de véspera

- [ ] Testar `/tv` no navegador da TV **cedo** (em novembro). Se engasgar, plano B: notebook no HDMI ou Chromecast espelhando uma aba.
- [ ] Supabase Free pausa depois de 7 dias sem uso, e entre o sorteio e o Natal passam ~3 semanas. Manter um ping diário (ex.: GitHub Action) de dezembro até o evento, e conferir que está ativo na véspera.
- [ ] Subir o limite de logins anônimos (padrão 30 por hora por IP; todo mundo no Wi-Fi da casa sai pelo mesmo IP) em Authentication > Rate Limits, pra uns 100.
- [ ] Testar a leitura do QR na TV com a luz da sala.
- [ ] Ensaio completo com alguns celulares e a TV.
- [ ] Apagar o evento `TEST`; conferir pool de sobremesas (≥ 1,5 × cozinheiros) e itens do leilão.
- [ ] Senha do Wi-Fi à mão; o app funciona no 4G também.

## 10. Fora do MVP

Multi-família e telas de gestão de família, histórico entre edições, notificações push, PWA instalável, internacionalização, mercados novos além dos 6 do doc. A fórmula genérica já permite adicioná-los depois por configuração.
