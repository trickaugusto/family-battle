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
),
-- Convidados de teste (sem PIN): dá pra entrar à mão no fluxo de identidade.
guests_members as (
  insert into members (family_id, name)
  select fam.id, g.name
  from fam, (values ('Tia Lu'), ('Vô Zé'), ('Vó Nena')) as g(name)
  returning id, name
),
guests_participants as (
  insert into participants (event_id, member_id, role, cook_status, paid)
  select
    ev.id,
    gm.id,
    case when gm.name = 'Vó Nena' then 'guest'::participant_role else 'cook'::participant_role end,
    case when gm.name = 'Vó Nena' then null else 'active'::cook_status end,
    gm.name = 'Tia Lu'
  from ev, guests_members gm
  returning id, event_id
),
admin_wallet as (
  insert into wallets (participant_id, event_id, balance)
  select admin.id, admin.event_id, 0 from admin
  returning participant_id
)
insert into wallets (participant_id, event_id, balance)
select gp.id, gp.event_id, 0 from guests_participants gp;
