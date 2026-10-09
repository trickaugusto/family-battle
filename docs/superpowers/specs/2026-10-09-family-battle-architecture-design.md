# Family Battle — Arquitetura do MVP (Natal 2026)

Oct 9, 2026 · Spec de arquitetura

Referências:

- Regras de negócio: [`Family Battle — Regras de Negócio.md`](../../../Family%20Battle%20—%20Regras%20de%20Negócio.md)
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
- **TanStack Query** no cliente pra leitura e invalidação via Realtime
- **Vitest** (unidade e integração) e **Playwright** (E2E)

### Princípios

1. **O servidor é a autoridade.** Sorteio, odds, saldo, notas, pagamentos e sigilo são decididos no servidor. O cliente só exibe.
2. **O cliente nunca escreve no banco.** Não existe policy de INSERT/UPDATE/DELETE pra `anon` nem `authenticated`. Toda escrita passa por server action.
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

- Ao abrir o app, cada aparelho cria uma **sessão anônima do Supabase Auth**, o que dá um `auth.uid()` estável no aparelho.
- **Entrar:**
  1. Código do evento (4 letras, preenchido pelo QR).
  2. Escolha do nome na lista feita pelo admin.
  3. PIN: na primeira entrada a pessoa cria o PIN; nas seguintes, digita.
  4. A server action confere o PIN (hash bcrypt/argon2) e grava `devices(auth_uid → participant_id)`.
- Um participante pode ter vários devices (troca de celular). O vínculo antigo continua válido.
- **Limite de tentativas:** 5 PINs errados bloqueiam o participante por 10 minutos (`pin_fails`, `pin_locked_until`). O admin pode resetar o PIN, e o participante cria um novo na próxima entrada.
- **Admin:** mesmo fluxo, com PIN de 6 dígitos. O papel `admin` é marcado direto no banco (seed). Toda server action de admin confere o papel no servidor.
- **TV:** a rota `/tv/[code]` mostra um código curto de pareamento. O admin confirma no celular, e o device da TV vira `kind = 'tv'`, só leitura.

### 2.3 Leitura (RLS)

Toda tabela tem RLS ligada. A leitura pressupõe um device vinculado ao evento. Tabelas secretas ficam **separadas** das públicas, pra que um `select` errado de coluna não vaze nada.

| Dado | Quem lê |
| --- | --- |
| Sobremesa sorteada (`draws`, `desserts`) | O próprio cozinheiro e o admin. Os demais veem só a contagem do pool via `pool_count()` |
| Mapa prato → cozinheiro/sobremesa (`dish_secrets`) | Admin; todos a partir de `grand_reveal` |
| Votos (`ratings`, `final_votes`) | Só o próprio votante, pra exibir "já votou". Nenhuma agregação é exposta antes da revelação |
| Bilhetes (`bets`) | Só o dono |
| Totais por opção (`market_options`) | Todos, porque é a base das odds públicas |
| Turbinadas (`boosts`) | Todos, mas só linhas com `starts_at <= now()` |
| Saldo e extrato (`wallets`, `coin_ledger`) | Só o dono. O ranking final sai por função, liberada em `closed` |
| Itens mistério (`auction_item_secrets`) | Admin; todos quando o item não é mistério ou já foi vendido |
| `pin_hash` | Ninguém. A coluna fica fora do grant de `select` |

Fotos ficam num **bucket privado** do Storage, e o servidor gera URLs assinadas de curta duração só pra quem pode ver.

### 2.4 Integridade das moedas

- `wallets.balance integer CHECK (balance >= 0)`
- `coin_ledger` só recebe inserções, e todo movimento de saldo grava uma linha nele na mesma transação.
- Invariante testada: `wallets.balance = sum(coin_ledger.amount)` por participante.
- Não existe transferência entre pessoas, nem compra de moedas.

## 3. Modelo de dados

Convenções: tudo pertence a um evento, direto (`event_id`) ou via `game_id`. Moedas são `integer`. Odd é `numeric(8,4)`. Pagamento é `floor(stake × odd)`. 🔒 marca uma tabela sem leitura pública.

### 3.1 Hub e identidade

| Tabela | Campos principais |
| --- | --- |
| `families` | id, name |
| `members` | id, family_id, name |
| `events` | id, family_id, name, `code` (4 letras, único), `phase`, `config jsonb` (valores de moedas, limites de aposta, mercados ligados, duração das janelas), created_at |
| `participants` | id, event_id, member_id, `role` (admin, cook, guest), `cook_status` (active, withdrawn, nulo pra não-cozinheiro), `paid`, 🔒`pin_hash`, `pin_fails`, `pin_locked_until` |
| `devices` | `auth_uid` (pk), event_id, participant_id (nulo pra TV), `kind` (participant, tv), created_at |
| `games` | id, event_id, `type` (battle, auction), status, config jsonb |

O hub é enxuto: as tabelas já têm o formato família → evento → jogo, mas no MVP existe uma só família, sem telas de gestão de família. O PIN é por participante do evento, e cada edição começa do zero.

### 3.2 Batalha

| Tabela | Campos |
| --- | --- |
| 🔒`desserts` | id, game_id, name, recipe_url, recipe_text, photo_path, `status` (available, drawn) |
| 🔒`draws` | id, participant_id, dessert_id, is_reroll, discarded_at |
| `dishes` | id, game_id, `tasting_number` (nulo até a numeração), `checkin` (pending, confirmed, absent) |
| 🔒`dish_secrets` | dish_id, cook_id, dessert_id |
| 🔒`ratings` | id, game_id, voter_id, dish_id, tasty, looks, creative, faithful (1–5), `unique(voter_id, dish_id)` |
| 🔒`final_votes` | game_id, voter_id, dish_id, `unique(game_id, voter_id)` |
| `results` | game_id, dish_id, stage, score, rank, tasty_avg, tiebreak_seed. Gravada só nas revelações |

### 3.3 Apostas

| Tabela | Campos |
| --- | --- |
| `bet_windows` | id, game_id, stage (qualif, final), opens_at, closes_at |
| `markets` | id, game_id, stage, `kind` (to_final, leader, lantern, controversial, duel, margin), slots, enabled, settled_at |
| `market_options` | id, market_id, dish_id **ou** key (`tight`, `blowout`), `staked_total` (inicia em 10, a semente), `real_staked` (sem semente) |
| 🔒`bets` | id, market_id, option_id, participant_id, stake, `locked_odd`, bonus_pct, boosted, payout (nulo até a liquidação), idempotency_key, `unique(market_id, participant_id)` |
| `boosts` | id, market_id, option_id, starts_at, ends_at |

### 3.4 Leilão

| Tabela | Campos |
| --- | --- |
| `auction_items` | id, game_id, `queue_pos`, start_bid, is_mystery, `status` (queued, on_block, sold, unsold, removed), pass_count, buyer_id, price |
| 🔒`auction_item_secrets` | item_id, name, photo_path |

### 3.5 Carteira e controle

| Tabela | Campos |
| --- | --- |
| `wallets` | participant_id (pk), event_id, balance |
| `coin_ledger` | id, participant_id, amount (±), `reason` (start, organize, cook, vote, podium, bet_stake, bet_win, commission, auction_bonus, auction_buy), ref_type, ref_id, created_at |
| 🔒`action_keys` | idempotency_key (pk), participant_id, result jsonb, created_at |

## 4. Fases do evento

```
setup → draw_open → draw_closed → checkin → tasting
  → qualif_betting → qualif_voting → qualif_revealed
  → final_betting → final_voting → grand_reveal
  → auction → closed
```

- A máquina só avança, sempre pelo botão "próximo passo" do painel do admin.
- Cada transição é uma server action com **pré-condições** (exibidas no painel quando não satisfeitas) e **efeitos** aplicados na mesma transação.
- As regras de transição vivem em `lib/game/phases.ts`: dado o estado, a função devolve as pendências e os efeitos.

| Transição para | Pré-condições | Efeitos |
| --- | --- | --- |
| `draw_open` | Pool ≥ 1,5 × cozinheiros ativos | — |
| `draw_closed` | Todo cozinheiro ativo tem sobremesa | Cria `dishes` e `dish_secrets` |
| `checkin` | — | +100 pra todos, +50 pro admin |
| `tasting` | ≥ 3 pratos confirmados | Sorteia `tasting_number` só entre confirmados; +50 por prato confirmado; pratos ausentes saem |
| `qualif_betting` | — | Cria a janela (padrão 10 min), mercados ligados com semente e turbinadas pré-sorteadas |
| `qualif_voting` | `now() >= closes_at` (o admin pode "fechar agora", que grava `closes_at = now()`) | — |
| `qualif_revealed` | — | Calcula notas, finalistas e 3º lugar; liquida os 4 mercados; grava `results` |
| `final_betting` | — | Janela (padrão 5 min), mercados duel e margin e turbinadas |
| `final_voting` | Janela fechada | — |
| `grand_reveal` | — | Resolve o duelo; liquida duel e margin; comissão de torcida; pódio (+500/+300/+150); divisão do pote; libera `dish_secrets` |
| `auction` | — | +100 pra todos |
| `closed` | — | Libera o ranking final |

Questionário: responder todos os pratos (menos o próprio) credita +20, uma vez, por idempotência.

## 5. Tempo real

- Um canal Supabase Realtime por evento. Os clientes assinam `postgres_changes`, que respeita a RLS, nas tabelas `events`, `bet_windows`, `market_options`, `boosts`, `results`, `dishes`, `auction_items` e `wallets`. Cada evento recebido invalida a query correspondente no TanStack Query.
- **Relógio:** cada carga de página recebe `server_now`, e o cliente guarda o offset. Os cronômetros são calculados localmente a partir de `closes_at`, mas a validação é sempre pelo `now()` do servidor.
- **Reconexão:** ao reconectar o socket ou ao voltar a aba ficar visível, o cliente refaz todas as queries ativas.
- **Turbinada:** como `boosts` só aparece quando `starts_at <= now()`, o cliente reconsulta `boosts` em cada `starts_at` conhecido e também a cada 15s durante janelas abertas, porque o `postgres_changes` não dispara quando o tempo passa.

## 6. Regras de cálculo (`lib/game`)

### 6.1 Odds (`odds.ts`)

```
base   = ((total_mercado + stake) / vagas) / (total_opção + stake)
bônus  = +30% (min 0–1) · +20% (1–2) · +10% (2–3) · 0 depois, contado desde opens_at
odd    = base × (1 + bônus) × (1,5 se turbinada ativa na opção)
odd    = clamp(odd, 1,1, 10)   — teto 15 se turbinada ativa
```

Os totais incluem a semente de 10 por opção. A odd exibida antes de apostar usa `stake = 0` (sem a própria aposta); a odd travada usa o stake real.

### 6.2 Apostar (`placeBet`)

1. Valida:
   - device vinculado e fase de apostas;
   - `now() < closes_at`;
   - o apostador não é admin;
   - num mercado da final, o apostador não é finalista;
   - `10 ≤ stake ≤ 100`, `stake ≤ saldo` e sem aposta prévia no mercado.

   Desistentes apostam normalmente; só o prato deles não existe.
2. `SELECT … FOR UPDATE` no mercado e na carteira.
3. Calcula a odd pela fórmula do 6.1.
4. Insere o bilhete, atualiza `staked_total` e `real_staked`, debita a carteira e grava `bet_stake` no ledger.

### 6.3 Notas da classificatória (`scoring.ts`)

1. A nota do votante para um prato é `0,4·gostoso + 0,2·bonito + 0,2·criativo + 0,2·fez jus`.
2. Por prato: com **3 ou mais** notas, descarta a maior e a menor; com menos de 3, usa todas.
3. A nota final é a média das notas restantes.
4. Ranking decrescente. Desempate na 2ª vaga: maior média de "gostoso", depois sorteio com `crypto.randomInt`, com a semente gravada em `results.tiebreak_seed`.

### 6.4 Liquidação

| Mercado | Vence |
| --- | --- |
| to_final | Os 2 primeiros |
| leader | 1º |
| lantern | Último |
| controversial | Maior desvio-padrão (populacional) das notas individuais, **sem** descarte |
| duel | Mais votos na final; empate → maior nota da classificatória |
| margin | `tight` se a diferença for ≤ 2 votos; senão `blowout` |

Bilhete vencedor recebe `payout = floor(stake × locked_odd)` e uma linha `bet_win` no ledger. Bilhete perdedor recebe `payout = 0`, e as moedas ficam com a banca.

**Comissão de torcida:** cada finalista recebe `floor(0,10 × real_staked)` da opção dele no duelo, ganhando ou perdendo. A semente não conta.

### 6.5 Pote em dinheiro (`pot.ts`)

- `pote = R$10 × cozinheiros com paid = true`, incluindo desistentes.
- Divisão: 60% pro 1º (vencedor da final), 30% pro 2º (perdedor da final) e 10% pro 3º (3º da classificatória).
- Valores em centavos, arredondados pra baixo. A sobra de centavos vai pro 1º.
- O app só exibe a divisão. O pagamento é por Pix, fora do app.

### 6.6 Sorteio de sobremesa (`draw.ts`)

- Trava as sobremesas `available` com `FOR UPDATE`, escolhe uma com `crypto.randomInt` e marca como `drawn`.
- **Re-roll** (1 por pessoa): a sobremesa anterior volta a `available` e recebe `discarded_at`; o novo sorteio exclui a descartada. Não há volta.

### 6.7 Turbinadas (`boosts.ts`)

- Geradas ao abrir a janela: uma a cada ~90s (com jitter), cada uma com mercado e opção aleatórios entre os mercados ligados, duração de 30s.
- Nunca começam nos últimos 30s da janela.

### 6.8 Leilão (`auction.ts`)

- **Vender:** o admin escolhe o comprador e o preço. A transação trava a carteira e valida `preço ≥ max(start_bid, 10)` e `preço ≤ saldo`.
  - Saldo insuficiente → erro e nada é gravado; a UI do leiloeiro sugere escolher outro comprador (o segundo maior lance é dito em voz alta, não registrado).
  - Venda ok → débito `auction_buy` no ledger e `status = sold`. Venda pro admin é destacada na TV.
- **Sem lance:** `pass_count + 1` e o item vai pro fim da fila; com `pass_count = 2`, `status = removed`.
- O incremento mínimo de 5 é regra da gritaria, não do app.

## 7. Estrutura do repositório

```
family-battle/
├─ app/
│  ├─ e/[code]/            # participante: entrar, início, sorteio, apostas, questionário, final, carteira
│  ├─ e/[code]/admin/      # painel, participantes, cadastro, check-in, leiloeiro
│  └─ tv/[code]/           # pareamento + uma tela que troca de cena conforme a fase
├─ lib/
│  ├─ game/                # TS puro: odds, scoring, settlement, pot, phases, draw, boosts, auction
│  ├─ server/              # server actions, transações (Drizzle), auth/device, idempotência
│  ├─ db/schema.ts         # schema Drizzle
│  └─ realtime/            # assinatura do canal + invalidação de queries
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

1. **`lib/game`, unitários, com TDD.** Cada regra do doc de negócio vira caso de teste: odd com semente, limites 1,1x / 10x / 15x, bônus por minuto, descarte de extremos (com 2, 3 e 10 notas), desempates, polêmico, margin, comissão, pote com arredondamento, transições de fase e pré-condições.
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
- [ ] Despausar o projeto Supabase Free (ele pausa depois de 7 dias sem uso) uns dias antes do evento.
- [ ] Ensaio completo com alguns celulares e a TV.
- [ ] Apagar o evento `TEST`; conferir pool de sobremesas (≥ 1,5 × cozinheiros) e itens do leilão.
- [ ] Senha do Wi-Fi à mão; o app funciona no 4G também.

## 10. Fora do MVP

Multi-família e telas de gestão de família, histórico entre edições, notificações push, PWA instalável, internacionalização, mercados novos além dos 6 do doc. A fórmula genérica já permite adicioná-los depois por configuração.
