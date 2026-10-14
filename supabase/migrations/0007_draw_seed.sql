-- Semente do sorteio, pra reproduzir o resultado a partir dela. O servidor
-- gera com crypto.randomInt(0, 2^32) e passa pro createRng (lib/game/rng.ts).
-- draws já existe desde a 0002 e a RLS foi ligada na 0004; sem policy de
-- select (0005), continua invisível pro cliente. Só a coluna é adicionada.
alter table draws add column seed bigint;
