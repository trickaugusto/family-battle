# Family Battle — Regras de Negócio

Oct 8, 2026 · @Patrick Augusto de Oliveira

## Visão geral

O Family Battle é um hub de jogos em família. O MVP é o Natal de 2026, com dois jogos ligados por uma economia de moedas: a **batalha de sobremesas** e o **leilão**.

- Na batalha, cozinheiros sorteiam uma sobremesa, a família prova às cegas, aposta e vota. O vencedor leva o pote em dinheiro real.
- Durante a batalha, todos ganham e perdem moedas (falsas), que depois são gastas no leilão de itens baratos.
- Tudo acontece no mesmo dia. O app roda no celular de cada um e numa TV com o placar ao vivo.

## Papéis

Quatro papéis cobrem o evento. O organizador é o único que sabe quem fez cada prato, por isso fica fora da votação e das apostas da batalha.

| Papel | Cozinha | Vota | Aposta | Leilão | Observações |
| --- | --- | --- | --- | --- | --- |
| Organizador (admin) | Não | Não | Não | Sim | Cadastra o pool e os itens, faz o check-in, monta a mesa às cegas, é mestre de cerimônias e leiloeiro |
| Cozinheiro | Sim | Sim, menos no próprio prato | Sim, inclusive no próprio prato na classificatória | Sim | Na final, se for finalista, não vota nem aposta |
| Não-cozinheiro | Não | Sim | Sim | Sim | Pessoas que só comem e participam |
| Desistente | Não | Sim | Sim | Sim | Cozinheiro que saiu depois do sorteio; o prato dele não existe na batalha |

## Inscrição e prêmio

Cada cozinheiro paga R$10, e o pote é dividido em 60% / 30% / 10% entre os três primeiros. Com 8 a 10 cozinheiros, o pote fica entre R$80 e R$100.

- O pagamento é por Pix, fora do app. O app só registra quem pagou.
- A inscrição fecha antes do sorteio.
- Só cozinheiros pagam. Quem só come e vota participa de graça.
- Público adulto, sem crianças nesta edição.

| Posição | Quem é | Parte do pote |
| --- | --- | --- |
| 1º | Vencedor da final | 60% |
| 2º | Perdedor da final | 30% |
| 3º | 3º lugar da classificatória | 10% |

**Desistência:** quem desiste depois do sorteio não recebe o valor de volta, e o dinheiro fica no pote. O admin marca a pessoa como desistente, e ela continua no evento votando e apostando.

## Sorteio das sobremesas

Cada cozinheiro sorteia em segredo, pelo celular, uma sobremesa do pool cadastrado pelo admin, cerca de 3 semanas antes do evento. O sigilo é o que garante a degustação às cegas.

**Pool**

- Cadastrado só pelo admin.
- Cada sobremesa tem nome, receita sugerida (link ou texto) e foto de referência opcional.
- Todas do mesmo nível de dificuldade, para ninguém pegar algo muito mais fácil que os outros.
- Tamanho mínimo: 1,5 vez o número de cozinheiros (15 itens para 10 cozinheiros).

**Regras do sorteio**

- O admin libera o sorteio, e cada um sorteia quando quiser.
- Cada pessoa vê só a própria sobremesa e o botão de receita sugerida.
- Sem repetição: a sobremesa sorteada sai do pool.
- 1 re-roll por pessoa. A sobremesa descartada volta pro pool, e não dá pra voltar atrás.
- A receita é só sugestão. A interpretação é livre (um pudim de pistache vale como pudim), e a família julga no critério "fez jus ao sorteado".
- Sem ingrediente surpresa nesta edição.

## Fluxo do evento

No dia, o evento segue onze passos, da chegada dos pratos ao leilão. As apostas de cada fase sempre fecham antes da votação.

1. **Check-in:** o admin confirma no app quais pratos chegaram. Prato ausente sai da batalha.
2. **Numeração:** o app sorteia os números da degustação só entre os pratos confirmados, e só o admin vê quem é qual.
3. **Mesa às cegas:** o admin monta os pratos numerados na cozinha e leva pra sala.
4. **Degustação** de todos os pratos.
5. **Apostas da classificatória:** janela de cerca de 10 minutos, com odds ao vivo na TV.
6. **Questionário de notas** da classificatória.
7. **Revelação dos 2 finalistas** (só os números) e pagamento das apostas da fase.
8. **Apostas da final:** janela de cerca de 5 minutos.
9. **Voto da final:** "Qual você prefere?", sem nova degustação.
10. **Grande revelação:** vencedor, pagamento das apostas e quem fez cada prato.
11. **Leilão:** o admin clica em "Iniciar leilão" e todos recebem o bônus de moedas.

## Votação

A classificatória usa um questionário de 4 perguntas por prato, escala de 1 a 5. A final é um voto direto entre os 2 finalistas.

**Classificatória: questionário por prato**

| Pergunta | Peso |
| --- | --- |
| Quão gostoso está? | 40% |
| Quão bonito / bem apresentado? | 20% |
| Quão criativo / surpreendente? | 20% |
| Fez jus à sobremesa sorteada? | 20% |

Cálculo:

1. A nota de cada pessoa para o prato é a média ponderada das 4 respostas.
2. Para cada prato, descarta a maior e a menor dessas notas.
3. A nota final é a média das notas que sobraram.

Regras:

- Votação secreta, sem parciais durante a votação.
- Ninguém vota no próprio prato.
- Pode votar e apostar no mesmo prato.
- Empate no 2º lugar (vaga na final): maior média em "gostoso"; se persistir, sorteio do app.

**Final: voto direto**

- Pergunta única: "Qual dos dois você prefere?"
- Sem nova degustação. Se sobrou sobremesa dos finalistas, fica na mesa.
- Os 2 finalistas não votam.
- A nota da classificatória não conta na final.
- Empate: vence o prato com maior nota na classificatória.

## Apostas

As apostas usam odd travada, como nas casas de aposta: o bilhete paga a odd do momento em que foi feito. O app é a banca, e são 6 mercados, 4 na classificatória e 2 na final.

**Mercados**

| Fase | Mercado | O que vence | Vagas |
| --- | --- | --- | --- |
| Classificatória | Vai pra final | Um dos 2 primeiros nas notas | 2 |
| Classificatória | Líder | 1º nas notas | 1 |
| Classificatória | Lanterna | Último nas notas | 1 |
| Classificatória | Mais polêmico | Prato com as notas mais divididas (maior variação entre as notas) | 1 |
| Final | Duelo | Vencedor da final | 1 |
| Final | Lavada ou apertada | Apertada = diferença de até 2 votos; lavada = mais que isso | 1 |

O admin pode ligar ou desligar mercados por evento. Ficaram de fora "mais bonito" (óbvio demais) e "mais gostoso" (igual ao líder).

**Cálculo da odd**

Cada mercado tem a sua própria odd por opção, recalculada a cada aposta:

```latex
\text{odd} = \frac{\text{total apostado no mercado} \div \text{vagas}}{\text{total apostado naquela opção}}
```

- A própria aposta entra na conta antes de travar. Quem aposta pesado derruba a própria odd.
- Semente de 10 moedas por opção, pra odd nascer igual pra todos.
- Odd mínima 1,1x e máxima 10x (15x durante uma turbinada).
- Quem perde, perde as moedas pro app. Quem ganha, recebe do app.
- Odds visíveis até o fim da janela. A TV mostra o top 3 de cada mercado e a turbinada da vez.

**Regras da aposta**

- 1 opção por mercado por pessoa. Não pode trocar nem cancelar.
- Aposta mínima de 10 moedas e máxima de 100 por aposta.
- Pagamento arredondado pra baixo, em moedas inteiras.
- Na classificatória, o cozinheiro pode apostar no próprio prato, em qualquer mercado (inclusive Lanterna).
- Finalistas não apostam na final.
- O admin não aposta na batalha.

**Bônus de coragem (tempo)**

Quem aposta cedo ganha um bônus sobre a odd, contado desde a abertura da janela: +30% no 1º minuto, +20% no 2º e +10% no 3º.

**Odd turbinada (aleatório)**

De tempos em tempos, o app sorteia um mercado e um prato e aumenta a odd em 50% por 30 segundos, com alerta na TV. Vale nas duas fases.

**Comissão de torcida**

Na final, cada finalista recebe 10% do total apostado nele no duelo, pago pelo app, ganhando ou perdendo.

## Economia de moedas

A moeda se chama só "moedas" e vale apenas dentro do evento. Há dois caminhos pra chegar rico no leilão: cozinhar bem ou apostar bem.

| Momento | Quem recebe | Moedas |
| --- | --- | --- |
| Início do evento | Todos | +100 |
| Organizar | Admin | +50 |
| Cozinhar (prato confirmado no check-in) | Cozinheiros | +50 |
| Responder o questionário | Quem votou | +20 |
| Pódio da batalha | 1º / 2º / 3º | +500 / +300 / +150 |
| Acertar uma aposta | Quem acertou | Valor apostado × odd travada |
| Comissão de torcida | Finalistas | 10% do apostado neles no duelo |
| Iniciar leilão | Todos | +100 |

Sem contar as apostas, quem só votou chega no leilão com 220 moedas, o admin com 250, um cozinheiro com 270 e o campeão com 770. Uma aposta de 100 a 10x rende até 1.000.

- As moedas zeram no fim do evento e não passam pro próximo ano.
- Não é permitido transferir moedas entre pessoas.
- Dinheiro real e moedas nunca se misturam: não dá pra comprar moedas.
- Os valores são uma primeira calibragem e podem ser ajustados pelo admin.

## Leilão

O leilão é ao vivo, na gritaria, como antes. A diferença é que o leiloeiro registra cada venda no app, que debita as moedas do comprador.

**Itens**

- Cerca de 20 a 30 itens baratos (canetas, cadernos, brinquedos).
- Cadastro com nome, foto opcional e lance inicial.
- Itens marcados como "mistério" aparecem só como um presente na TV até serem vendidos.
- A ordem é definida pelo leiloeiro, intercalando itens bons e "micos".

**Lances**

- Lance mínimo de 10 moedas e incremento mínimo de 5.
- No "vendido!", o leiloeiro escolhe no app quem levou e por quanto.
- Se o comprador não tiver saldo, o app bloqueia e o item vai pro segundo maior lance.
- Cada lance é individual: vaquinha não é permitida.
- O admin dá lances normalmente. Quando ele ganha um item, a venda aparece destacada na TV.
- Item sem lance vai pro fim da fila. Se ninguém quiser de novo, sai do leilão.

**Encerramento**

A TV mostra um ranking de diversão: quem terminou mais rico, quem terminou mais pobre e o item mais caro. Depois disso, as moedas zeram.

## Casos de borda e decisões descartadas

Estes são os cenários que o app precisa tratar e as alternativas que foram discutidas e rejeitadas, pra não voltarem à mesa.

**Casos de borda**

| Situação | Regra |
| --- | --- |
| Cozinheiro desiste depois do sorteio | Não devolve a inscrição; o prato sai da batalha; a pessoa vota e aposta como não-cozinheiro |
| Prato não chega no dia | O admin não confirma no check-in; o prato não recebe número e não entra em mercado nenhum |
| Empate no 2º lugar da classificatória | Maior média em "gostoso"; se persistir, sorteio do app |
| Empate na final | Vence a maior nota da classificatória |
| Comprador sem saldo no leilão | O app bloqueia e o item vai pro segundo maior lance |
| Item sem lance | Vai pro fim da fila; sem lance de novo, sai |
| Manipulação (apostar numa zebra e votar nela) | Mitigada por voto secreto, descarte das notas extremas, questionário com vários critérios e odds visíveis na TV |

**Decisões descartadas**

| Ideia | Por que saiu |
| --- | --- |
| Odd flutuante (apostas mútuas, paga a odd final) | O apostador não sabe quanto vai ganhar; a família conhece o modelo de casa de aposta |
| "Voto neutralizado" (nota não conta no prato em que apostou) | Puniria o prato favorito, julgado só por quem gostou menos dele |
| Júri separado que não aposta | Todo mundo quer votar e apostar; as proteções acima bastam |
| Final com nova degustação | Exigiria porção extra de cada sobremesa |
| Fechamento às cegas das odds | Esconderia o multiplicador, que é o que dá vontade de apostar |
| Mercado "mais bonito" | A aparência é visível pra todos; o favorito seria óbvio |
| Micos pagos com moedas | Não combina com o grupo |
| Ingrediente surpresa | Fica pra uma edição futura |
| Moedas acumulando entre eventos | O evento é anual; cada edição começa do zero |

## Modelo do hub e próximos passos

O hub organiza família, eventos e jogos, com uma carteira de moedas por pessoa em cada evento. A batalha e o leilão são os dois primeiros tipos de jogo.

| Entidade | O que guarda |
| --- | --- |
| Família | Membros e eventos |
| Evento | Data, participantes, jogos e configuração de moedas (ex: Natal 2026) |
| Jogo | Tipo (batalha, leilão) e regras configuráveis |
| Carteira | Saldo e histórico de moedas de cada pessoa no evento |
| Sobremesa (pool) | Nome, receita sugerida, foto, nível de dificuldade |
| Prato | Cozinheiro, sobremesa sorteada, número da degustação, status do check-in |
| Mercado e aposta | Tipo, opções, odds, bilhetes com odd travada |
| Item do leilão | Nome, foto, lance inicial, mistério ou não, comprador e valor |

Os mercados de aposta usam uma fórmula genérica, então novos mercados entram como configuração.

**Próximos passos**

- [ ] Desenhar as telas: celular (sorteio, apostas, questionário, carteira) e TV (odds ao vivo, revelação, leilão)
- [ ] Levar este documento pro Claude Code e implementar o MVP
- [ ] Cadastrar o pool de sobremesas e os itens do leilão
- [ ] Liberar a inscrição e o sorteio no começo de dezembro
