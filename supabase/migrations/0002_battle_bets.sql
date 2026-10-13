-- Fundação: batalha e apostas (seções 3.2 e 3.3 do spec).

-- Enums -----------------------------------------------------------------

create type item_status as enum ('available', 'drawn');
create type draw_kind as enum ('dessert', 'ingredient');
create type checkin_status as enum ('pending', 'confirmed', 'absent');
create type bet_stage as enum ('qualif', 'final');
create type market_kind as enum (
  'leader', 'runner_up', 'lantern', 'controversial', 'duel', 'margin'
);
create type margin_key as enum ('tight', 'blowout');

-- Pools e sorteio -------------------------------------------------------

create table desserts (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  name text not null,
  recipe_url text,
  recipe_text text,
  photo_path text,
  status item_status not null default 'available'
);

create table ingredients (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  name text not null,
  status item_status not null default 'available'
);

create table draws (
  id uuid primary key default gen_random_uuid(),
  participant_id uuid not null references participants (id) on delete cascade,
  kind draw_kind not null,
  dessert_id uuid references desserts (id) on delete set null,
  ingredient_id uuid references ingredients (id) on delete set null,
  is_reroll boolean not null default false,
  discarded_at timestamptz,
  created_at timestamptz not null default now(),
  check (
    (kind = 'dessert' and dessert_id is not null and ingredient_id is null)
    or (kind = 'ingredient' and ingredient_id is not null and dessert_id is null)
  )
);

-- Pratos ----------------------------------------------------------------

create table dishes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  tasting_number integer,
  dessert_name text,
  checkin checkin_status not null default 'pending'
);

create table dish_secrets (
  dish_id uuid primary key references dishes (id) on delete cascade,
  cook_id uuid not null references participants (id) on delete cascade,
  dessert_id uuid not null references desserts (id) on delete cascade,
  ingredient_id uuid not null references ingredients (id) on delete cascade
);

create table dish_guess_options (
  id uuid primary key default gen_random_uuid(),
  dish_id uuid not null references dishes (id) on delete cascade,
  position smallint not null check (position between 1 and 4),
  ingredient_name text not null,
  unique (dish_id, position)
);

-- Votação ---------------------------------------------------------------

create table ratings (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  voter_id uuid not null references participants (id) on delete cascade,
  dish_id uuid not null references dishes (id) on delete cascade,
  tasty smallint not null check (tasty between 1 and 5),
  looks smallint not null check (looks between 1 and 5),
  creative smallint not null check (creative between 1 and 5),
  faithful smallint not null check (faithful between 1 and 5),
  ingredient_guess smallint not null check (ingredient_guess between 1 and 4),
  created_at timestamptz not null default now(),
  unique (voter_id, dish_id)
);

create table final_votes (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  voter_id uuid not null references participants (id) on delete cascade,
  dish_id uuid not null references dishes (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (game_id, voter_id)
);

create table results (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  dish_id uuid not null references dishes (id) on delete cascade,
  stage bet_stage not null,
  score numeric(8, 4),
  rank integer,
  tasty_avg numeric(8, 4),
  tiebreak_seed bigint,
  unique (game_id, dish_id, stage)
);

-- Apostas ---------------------------------------------------------------

create table bet_windows (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  stage bet_stage not null,
  opens_at timestamptz not null,
  closes_at timestamptz not null,
  unique (game_id, stage)
);

create table markets (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games (id) on delete cascade,
  stage bet_stage not null,
  kind market_kind not null,
  slots integer not null default 1,
  enabled boolean not null default true,
  settled_at timestamptz,
  unique (game_id, kind)
);

create table market_options (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references markets (id) on delete cascade,
  dish_id uuid references dishes (id) on delete cascade,
  key margin_key,
  staked_total integer not null default 10,
  real_staked integer not null default 0,
  check (
    (dish_id is not null and key is null) or (dish_id is null and key is not null)
  )
);

create table bets (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references markets (id) on delete cascade,
  option_id uuid not null references market_options (id) on delete cascade,
  participant_id uuid not null references participants (id) on delete cascade,
  stake integer not null check (stake between 10 and 100),
  locked_odd numeric(8, 4) not null,
  bonus_pct integer not null default 0,
  boosted boolean not null default false,
  payout integer,
  idempotency_key text,
  created_at timestamptz not null default now(),
  unique (market_id, participant_id)
);

create table boosts (
  id uuid primary key default gen_random_uuid(),
  market_id uuid not null references markets (id) on delete cascade,
  option_id uuid not null references market_options (id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null
);

create index desserts_game_idx on desserts (game_id);
create index ingredients_game_idx on ingredients (game_id);
create index dishes_game_idx on dishes (game_id);
create index ratings_dish_idx on ratings (dish_id);
create index market_options_market_idx on market_options (market_id);
create index bets_market_idx on bets (market_id);
