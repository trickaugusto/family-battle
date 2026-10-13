-- Fundação: leilão, patrocínio e troféus (seções 3.4 e 3.5 do spec).

-- Enums -----------------------------------------------------------------

create type auction_status as enum ('queued', 'on_block', 'sold', 'unsold', 'removed');
create type sponsor_tier as enum ('entrance', 'master', 'gold', 'silver');
create type award_kind as enum ('best_palate', 'best_bettor', 'fair_judge');

-- Leilão ----------------------------------------------------------------

create table auction_items (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  number integer not null,
  queue_pos integer not null,
  start_bid integer not null default 10 check (start_bid >= 10),
  status auction_status not null default 'queued',
  pass_count integer not null default 0,
  buyer_id uuid references participants (id) on delete set null,
  price integer,
  owner_id uuid references participants (id) on delete set null,
  opened_name text,
  opened_photo_path text,
  opened_at timestamptz,
  listed_price integer check (listed_price is null or listed_price >= 10),
  unique (game_id, number)
);

create table resales (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references auction_items (id) on delete cascade,
  seller_id uuid not null references participants (id) on delete cascade,
  buyer_id uuid not null references participants (id) on delete cascade,
  price integer not null check (price >= 10),
  idempotency_key text,
  created_at timestamptz not null default now()
);

-- Patrocínio ------------------------------------------------------------

create table sponsors (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  name text not null,
  slogan text,
  logo_path text,
  tier sponsor_tier not null,
  price_cents integer,
  paid boolean not null default false
);

-- Cota de entrada é exclusiva: no máximo 1 por evento.
create unique index sponsors_entrance_unique
  on sponsors (event_id)
  where tier = 'entrance';

-- Troféus ---------------------------------------------------------------

create table awards (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  kind award_kind not null,
  sponsor_id uuid references sponsors (id) on delete set null,
  prize_text text,
  winner_id uuid references participants (id) on delete set null,
  tiebreak_seed bigint,
  unique (game_id, kind)
);

create index auction_items_game_idx on auction_items (game_id);
create index sponsors_event_idx on sponsors (event_id);
