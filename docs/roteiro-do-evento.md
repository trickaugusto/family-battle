# Roteiro do Family Battle — Natal 2026

Guia do organizador, do lançamento até o fim do almoço do dia 25. Cada passo diz **o que você faz**, **onde no app** e **o que a família vê**.

---

## Antes do lançamento (até 02/12)

1. **Criar o evento de verdade em produção.** Uma vez só, no terminal:
   ```bash
   npm run event:create:prod -- --family "Família ..." --event "Natal 2026" --code XXXX --admin Patrick
   ADMIN_PIN=<6 dígitos> npm run admin:pin:prod -- --event XXXX
   ```
   O código tem 4 letras e fica no link `family-battle.vercel.app/e/XXXX`.
2. **Entrar como admin** pelo link, tocando em "Patrick" e digitando o PIN.
3. **Cadastrar os pools** em Cadastros: sobremesas e ingredientes secretos. O mínimo é 1,5 vez o número de cozinheiros (15 de cada pra 10 cozinheiros), e pelo menos 4 ingredientes. Todas as sobremesas devem ter o mesmo nível de dificuldade. Não repita como ingrediente um sabor que já é o principal de uma sobremesa, e confira alergias.
4. **Criar o grupo de WhatsApp dos cozinheiros** (opcional, mas recomendado). Ali vão as regras do sorteio, o prazo de inscrição e as dúvidas.

## Lançamento — 03/12

5. **Mandar o link no grupo da família**, pedindo pra abrir no navegador do celular, e não dentro do WhatsApp.
   - **Quem vai cozinhar** se cadastra já, escolhendo "Vou cozinhar", e paga R$10 pelo Pix que o app mostra. O comprovante vai pra você no WhatsApp.
   - **Quem só vai comer** pode se cadastrar agora ou só no dia, pelo QR da TV. Quem entra depois recebe na hora os bônus coletivos que já foram pagos, então não sai perdendo.
6. **Avisar o prazo da inscrição de cozinheiro.** Ela fecha quando você libera o sorteio. Quem não pagou até lá vira "só come e vota" automaticamente.

## Inscrições e patrocínio (03/12 → liberação do sorteio)

7. **Conferir os pagamentos** em Participantes: marque "Pago" em quem mandou comprovante.
8. **Patrocinadores** (Cadastros → Patrocinadores): cadastre nome, logo, slogan e cota, e marque **Pago** quando receber. Patrocinador que não está marcado como pago não aparece em lugar nenhum.

   | Cota | Preço | Vagas | Onde aparece |
   | --- | --- | --- | --- |
   | Entrada | R$ 50 | 1 | Selo embaixo do QR na TV |
   | Master | R$ 20 | 2 | Tela cheia no celular e na TV a cada troca de fase |
   | Ouro | R$ 10 | até 4 | Carrossel na TV |
   | Prata | R$ 5 | até 6 | Faixa no rodapé da TV |

9. **Troféus** (mesma tela, seção "Troféus oficiais"): pra cada troféu, escolha quem banca e qual é o prêmio. Quem só banca um troféu entra como Prata com "Pago" marcado, pra o nome aparecer no encerramento.
10. **Presentes do leilão** (Cadastros → Presentes): cadastre a quantidade, de 20 a 30, e use "Gerar valores aleatoriamente" pros lances iniciais. Dá pra fazer isso até o dia.

## Sorteio — umas 3 semanas antes (~04/12)

11. **Liberar o sorteio** no painel. A inscrição de cozinheiro fecha nessa hora.
12. **Cada cozinheiro sorteia no próprio celular** a sobremesa e o ingrediente secreto, e pode rodar de novo uma vez só. Só a própria pessoa vê o resultado.
13. **Acompanhar no painel** quem já sorteou. Cobre os atrasados no grupo dos cozinheiros.
14. **Fechar o sorteio** quando todos tiverem sorteado.

## Semana do Natal

15. **Lembrete no grupo:** data, horário e "tragam o prato pronto". Peça pra quem cozinha não contar o que sorteou pra ninguém.
16. **Ensaio rápido** (opcional): abrir a TV em `family-battle.vercel.app/tv/XXXX` no computador que vai na TV e conferir que o QR e os patrocinadores aparecem.

## No dia — 25/12, almoço

### Chegada
17. **Ligar a TV** em `/tv/XXXX` e tocar "Conectar esta TV" uma vez. A TV mostra o QR, o código e a lista "Já entraram".
18. **Quem chega aponta a câmera pro QR** e entra com o nome e o PIN. Quem ainda não tem conta toca em "Cadastre-se".
19. **Avançar pra Check-in** no painel. Todo mundo ganha +100 moedas e você ganha +50. A tela cheia do Master aparece aqui.

### Mesa às cegas
20. **Check-in dos pratos:** marque "chegou" ou "ausente" em cada prato. Prato ausente sai da batalha.
21. **Sortear a numeração:** o app numera os pratos confirmados, e só você vê qual número é de quem.
22. **Montar a mesa na cozinha** com os números e levar pra sala.

### Degustação
23. **Começar a degustação:** cada cozinheiro confirmado ganha +50. Todo mundo prova e dá nota no celular, prato a prato: gostoso, bonito, criativo, fez jus e o palpite do ingrediente. Quem termina tudo ganha +20.
24. **Acompanhar no painel** quantos já responderam. Quando avançar, o app avisa quem falta.

### Apostas da classificatória (~10 min)
25. **Abrir as apostas.** A TV mostra as odds ao vivo, o bônus de coragem (+30% no 1º minuto) e as turbinadas. Cada pessoa aposta de 10 a 100 moedas por mercado: líder, vice, lanterna e mais polêmico. A odd que aparece na tela é a que trava.
26. **Fechar as apostas** quando o tempo acabar, ou antes, no "Fechar apostas agora".

### Revelação dos finalistas
27. **Revelar os finalistas** passo a passo pelo painel. A TV faz o suspense e mostra só os números. As apostas da classificatória são pagas e os acertos do ingrediente são creditados.

### Final
28. **Voto da final:** "Qual você prefere?", entre os 2 finalistas. Os finalistas não votam.
29. **Apostas da final** (~5 min): duelo e margem. O bônus de coragem é mais curto aqui.
30. **Grande revelação:** você revela o campeão, o pódio (+500, +300 e +150 moedas) e quem fez cada prato. Cada finalista ganha 10% do que apostaram nele. A TV anuncia o Master da revelação.
31. **Prêmio em dinheiro:** o campeão leva o pote menos R$10, e o 2º lugar recebe os R$10 de volta, pago por você em mãos ou por Pix.

### Leilão
32. **Explicar a dinâmica.** O painel mostra um cartão com os lembretes:
    - todo mundo recebe +100 moedas, e o saldo aparece no app;
    - os presentes são mistério, nem o leiloeiro sabe o que tem dentro;
    - o lance é no grito, e o leiloeiro registra no app quem levou e por quanto;
    - depois de abrir, dá pra pôr o presente na vitrine, com foto e o preço que quiser, e revender;
    - as moedas zeram no fim.
33. **Iniciar o leilão.** A fila de presentes é sorteada, e a TV mostra o presente no martelo, os mais ricos e as últimas transações.
34. **Leiloar:** pra cada presente, "Vendido!", com quem levou e o preço, ou "Sem lance". O app bloqueia quem não tem saldo.
35. **Vitrine:** quem abriu um presente pode registrar o que era e revender. A TV mostra as revendas.

### Encerramento
36. **Encerrar o leilão e o evento.** A TV mostra o mais rico, o mais pobre, o presente mais caro, os troféus com os patrocinadores e o saldo final de todo mundo.
37. **Entregar os prêmios físicos** dos troféus.

---

## Atalhos úteis
- **Painel do admin:** o botão "Painel" aparece em qualquer tela quando você está logado como admin.
- **Esqueceu o PIN:** você reseta em Participantes, e a pessoa cria um novo.
- **Celular compartilhado:** "Trocar de pessoa" sai da conta e volta pra lista de nomes.
- **Quem chega atrasado:** entra pelo QR e recebe os bônus que já foram pagos.
