-- Fundação: hub, identidade e carteira.
-- Fonte da verdade do schema. O Drizzle (lib/db/schema) espelha estas tabelas.

-- Enums -----------------------------------------------------------------

create type event_phase as enum (
  'setup', 'draw_open', 'draw_closed', 'checkin', 'tasting',
  'qualif_betting', 'qualif_revealed', 'final_voting', 'final_betting',
  'grand_reveal', 'auction', 'closed'
);

create type participant_role as enum ('admin', 'cook', 'guest');
create type cook_status as enum ('active', 'withdrawn');
create type device_kind as enum ('participant', 'tv');
create type game_type as enum ('battle', 'auction');

create type ledger_reason as enum (
  'start', 'organize', 'cook', 'vote', 'podium', 'bet_stake', 'bet_win',
  'commission', 'ingredient_hit', 'auction_bonus', 'auction_buy',
  'resale_buy', 'resale_sell'
);

-- Hub -------------------------------------------------------------------

create table families (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);

create table members (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families (id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (family_id, name)
);

create table events (
  id uuid primary key default gen_random_uuid(),
  family_id uuid not null references families (id) on delete cascade,
  name text not null,
  code text not null unique check (code ~ '^[A-HJKMNP-Z]{4}$'),
  phase event_phase not null default 'setup',
  reveal_step integer not null default 0,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table games (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  type game_type not null,
  status text not null default 'pending',
  config jsonb not null default '{}'::jsonb,
  unique (event_id, type)
);

-- Identidade ------------------------------------------------------------

create table participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references events (id) on delete cascade,
  member_id uuid not null references members (id) on delete cascade,
  role participant_role not null,
  cook_status cook_status,
  paid boolean not null default false,
  pin_hash text,
  pin_fails integer not null default 0,
  pin_locked_until timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, member_id)
);

create table devices (
  auth_uid uuid primary key,
  event_id uuid not null references events (id) on delete cascade,
  participant_id uuid references participants (id) on delete set null,
  kind device_kind not null default 'participant',
  created_at timestamptz not null default now()
);

-- Carteira --------------------------------------------------------------

create table wallets (
  participant_id uuid primary key references participants (id) on delete cascade,
  event_id uuid not null references events (id) on delete cascade,
  balance integer not null default 0 check (balance >= 0)
);

create table coin_ledger (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references participants (id) on delete cascade,
  amount integer not null,
  reason ledger_reason not null,
  ref_type text,
  ref_id uuid,
  created_at timestamptz not null default now()
);

create table action_keys (
  idempotency_key text primary key,
  participant_id uuid references participants (id) on delete cascade,
  result jsonb,
  created_at timestamptz not null default now()
);

-- Índices úteis ---------------------------------------------------------

create index coin_ledger_participant_idx on coin_ledger (participant_id);
create index participants_event_idx on participants (event_id);
create index games_event_idx on games (event_id);
