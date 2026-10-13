-- Seed do evento Natal 2026. Aplicado por `supabase db reset`.
-- O PIN do admin é criado no fluxo de identidade (plano 3); aqui fica nulo.

with fam as (
  insert into families (name) values ('Família Oliveira')
  returning id
),
mem as (
  insert into members (family_id, name)
  select id, 'Patrick' from fam
  returning id, family_id
),
ev as (
  insert into events (family_id, name, code, phase, config)
  select
    fam.id,
    'Natal 2026',
    'NTAU',
    'setup',
    jsonb_build_object(
      'coins', jsonb_build_object(
        'start', 100,
        'organize', 50,
        'cook', 50,
        'vote', 20,
        'ingredient_hit', 10,
        'podium', jsonb_build_array(500, 300, 150),
        'auction_bonus', 100
      ),
      'bet', jsonb_build_object(
        'min_stake', 10,
        'max_stake', 100,
        'min_odd', 1.1,
        'max_odd', 10,
        'boosted_max_odd', 15,
        'seed', 10
      ),
      'windows', jsonb_build_object('qualif_seconds', 600, 'final_seconds', 300),
      'markets', jsonb_build_array('leader', 'runner_up', 'lantern', 'controversial', 'duel', 'margin')
    )
  from fam
  returning id
),
battle as (
  insert into games (event_id, type) select id, 'battle' from ev
  returning id
),
auction as (
  insert into games (event_id, type) select id, 'auction' from ev
  returning id
),
admin as (
  insert into participants (event_id, member_id, role)
  select ev.id, mem.id, 'admin' from ev, mem
  returning id, event_id
)
insert into wallets (participant_id, event_id, balance)
select admin.id, admin.event_id, 0 from admin;
