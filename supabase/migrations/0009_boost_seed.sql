-- Semente das turbinadas, gerada no servidor ao abrir a janela de apostas
-- (crypto.randomInt) e passada ao `planBoosts`. Guardá-la deixa a sequência de
-- turbinadas reproduzível. bet_windows já tem grant de select amplo e policy
-- pública (0004/0005); a coluna segue a mesma leitura.
alter table bet_windows add column boost_seed bigint;
