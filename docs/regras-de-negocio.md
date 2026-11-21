# Family Battle — Regras de Negócio

Oct 8, 2026 · @Patrick Augusto de Oliveira

## Visão geral

O Family Battle é um hub de jogos em família. O MVP é o Natal de 2026, com dois jogos ligados por uma economia de moedas: a **batalha de sobremesas** e o **leilão**.

- Na batalha, cozinheiros sorteiam uma sobremesa, a família prova às cegas, vota e aposta. O campeão leva o pote em dinheiro real, e o 2º lugar recebe a inscrição de volta.
- Durante a batalha, todos ganham e perdem moedas (falsas), que depois são gastas no leilão de itens baratos.
- Tudo acontece no mesmo dia. O app roda no celular de cada um e numa TV com o placar ao vivo.

## Papéis

Quatro papéis cobrem o evento. O organizador é o único que sabe quem fez cada prato, por isso fica fora da votação e das apostas da batalha.

| Papel | Cozinha | Vota | Aposta | Leilão | Observações |
| --- | --- | --- | --- | --- | --- |
| Organizador (admin) | Não | Não | Não | Sim | Cadastra os pools (sobremesas e ingredientes) e os itens, faz o check-in, monta a mesa às cegas, é mestre de cerimônias e leiloeiro. No Natal 2026 é o Patrick, que não cozinha |
| Cozinheiro | Sim | Sim, menos no próprio prato | Sim, inclusive no próprio prato na classificatória | Sim | Na final, se for finalista, não vota nem aposta |
| Não-cozinheiro | Não | Sim | Sim | Sim | Pessoas que só comem e participam |
| Desistente | Não | Sim | Sim | Sim | Cozinheiro que saiu depois do sorteio; o prato dele não existe na batalha |

## Inscrição e prêmio

Cada cozinheiro paga R$10. A batalha tem duas etapas, a classificatória e a final, e só os 2 finalistas recebem dinheiro: o 2º lugar recebe de volta o valor da própria inscrição, e todo o resto do pote vai pro campeão. Com 8 a 10 cozinheiros, o pote fica entre R$80 e R$100, e o campeão leva de R$70 a R$90.

- O pagamento é por Pix, fora do app. O app só registra quem pagou.
- A inscrição fecha antes do sorteio. Cozinheiro que não pagou até o admin liberar o sorteio vira "só come e vota" e não sorteia.
- Só cozinheiros pagam. Quem só come e vota participa de graça.
- Público adulto, sem crianças nesta edição.

| Posição | Quem é | Parte do pote |
| --- | --- | --- |
| 1º | Vencedor da final | O pote menos R$10 |
| 2º | Perdedor da final | R$10 (a própria inscrição de volta) |
| 3º em diante | Demais cozinheiros | Nada |

Quem virou "só come e vota" por não pagar não entra no pote.

**Desistência:** quem desiste depois do sorteio não recebe o valor de volta, e o dinheiro fica no pote (ou seja, vai pro campeão). O admin marca a pessoa como desistente, e ela continua no evento votando e apostando. Cozinheiro cujo prato não chega no dia fica igual a um desistente.

## Entrada no app

Não existe e-mail, senha nem SMS. Cada pessoa entra com o próprio nome e um PIN.

- O admin cadastra a lista de nomes (únicos) antes do evento. Quem não está na lista pede pro admin adicionar.
- Pra entrar: QR code da TV ou link do evento (o código já vem preenchido; sem câmera, digita o código de 4 letras) → toca no próprio nome → confirma "Você é a Tia Lu?" → cria um PIN de 4 números, digitado duas vezes. Nas próximas vezes, só digita o PIN.
- O celular fica lembrado. Se perder a sessão ou trocar de aparelho, entra de novo com o mesmo PIN.
- Esqueceu o PIN: o admin reseta na tela de participantes, e a pessoa cria um novo.
- **Trocar de pessoa:** um mesmo celular pode ser usado por mais de uma pessoa (casal, a vó no celular do neto), uma de cada vez. O botão "Trocar de pessoa" sai da conta atual e volta pra lista de nomes.
- Ao divulgar o link, pedir pra abrir no navegador do celular, e não dentro do WhatsApp ou Instagram.

## Sorteio das sobremesas

Cada cozinheiro sorteia em segredo, pelo celular, uma sobremesa e um ingrediente secreto, dos pools cadastrados pelo admin, cerca de 3 semanas antes do evento. O sigilo é o que garante a degustação às cegas.

**Pool**

- Cadastrado só pelo admin.
- Cada sobremesa tem nome, receita sugerida (link ou texto) e foto de referência opcional.
- Todas do mesmo nível de dificuldade, para ninguém pegar algo muito mais fácil que os outros.
- Tamanho mínimo: 1,5 vez o número de cozinheiros (15 itens para 10 cozinheiros).

**Pool de ingredientes secretos**

- Cadastrado só pelo admin, só com o nome (ex: gengibre, café, maracujá).
- Ingredientes que dá pra sentir no sabor e que combinam com doce.
- Evitar ingrediente que já é o sabor principal de uma sobremesa do pool (ex: "Mousse de maracujá" e "maracujá") e conferir alergias da família.
- Tamanho mínimo: 1,5 vez o número de cozinheiros, e no mínimo 4 (pras opções do palpite).

**Regras do sorteio**

- O admin libera o sorteio, e cada um sorteia quando quiser.
- Cada pessoa vê só a própria sobremesa, o próprio ingrediente e o botão de receita sugerida.
- Sem repetição: a sobremesa e o ingrediente sorteados saem dos pools.
- 1 re-roll por pessoa, que pode ser usado na sobremesa ou no ingrediente. O item descartado volta pro pool, e não dá pra voltar atrás.
- O ingrediente tem que estar no prato e ser perceptível; a forma de usar é livre.
- A receita é só sugestão. A interpretação é livre (um pudim de pistache vale como pudim), e a família julga no critério "fez jus ao sorteado".

## Fluxo do evento

No dia, o evento segue dez passos, da chegada dos pratos ao leilão. Em cada fase, a votação fecha antes de as apostas abrirem: assim ninguém vota pensando na própria aposta.

1. **Check-in:** o admin confirma no app quais pratos chegaram. Prato ausente sai da batalha.
2. **Numeração:** o app sorteia os números da degustação só entre os pratos confirmados, e só o admin vê quem é qual.
3. **Mesa às cegas:** o admin monta os pratos numerados na cozinha e leva pra sala.
4. **Degustação e questionário:** todos provam e já dão as notas no celular, prato a prato.
5. **Apostas da classificatória:** o questionário fecha e abre uma janela de cerca de 10 minutos, com odds ao vivo na TV.
6. **Revelação dos 2 finalistas** (só os números) e pagamento das apostas da fase.
7. **Voto da final:** "Qual você prefere?", sem nova degustação.
8. **Apostas da final:** o voto fecha e abre uma janela de cerca de 5 minutos.
9. **Grande revelação:** vencedor, pagamento das apostas e quem fez cada prato.
10. **Leilão:** o admin clica em "Iniciar leilão" e todos recebem o bônus de moedas.

O admin avança cada passo no celular. Antes de avançar, o app mostra o que está pendente ("3 pessoas ainda não responderam") e pede confirmação, porque não dá pra voltar.

## Votação

A classificatória usa um questionário de 4 perguntas por prato, escala de 1 a 5, mais um palpite do ingrediente secreto. A final é um voto direto entre os 2 finalistas.

Na degustação, cada prato aparece com o número e o nome da sobremesa sorteada ("#3 · Pudim de leite"), pra família poder julgar se fez jus. A própria pergunta repete o nome ("Parece com a sobremesa sorteada (Pudim de leite)?"). O cozinheiro continua secreto.

**Classificatória: questionário por prato**

| Pergunta | Peso |
| --- | --- |
| Quão gostoso está? | 40% |
| Quão bonito / bem apresentado? | 15% |
| Quão criativo / surpreendente? | 15% |
| Parece com a sobremesa sorteada (nome do prato)? | 20% |
| Ingrediente secreto: % da família que acertou o palpite | 10% |

**Palpite do ingrediente:** "Qual foi o ingrediente secreto deste prato?", com 4 opções embaralhadas: a certa mais 3 sorteadas entre todos os ingredientes cadastrados, inclusive os de outros pratos. É obrigatório, como as outras perguntas. Quem acerta ganha +10 moedas por prato, creditadas juntas na revelação dos finalistas, sem dizer em qual prato acertou.

Cálculo:

1. A nota de cada pessoa para o prato é a média ponderada das 4 perguntas de 1 a 5.
2. Para cada prato, descarta a maior e a menor dessas notas, e tira a média das que sobraram.
3. A parte do ingrediente vira nota de 1 a 5: `1 + 4 × (acertos ÷ palpites)`. Ninguém acertou = 1; todos acertaram = 5.
4. A nota final é 90% a média do passo 2 e 10% a nota do passo 3.

O peso é leve de propósito: se tem ingrediente secreto, tem que dar pra sentir, mas um prato muito gostoso não perde a vaga só porque o ingrediente ficou sutil.

Regras:

- Votação secreta, sem parciais durante a votação.
- Ninguém vota no próprio prato. O próprio prato some da lista do questionário, sem marcação, pra ninguém descobrir olhando a tela do outro.
- Questionário incompleto: as notas dos pratos respondidos contam. O +20 só vem com todos os pratos respondidos.
- Pode votar e apostar no mesmo prato.
- Empate em qualquer posição (1º, vaga na final, 3º, último): maior média em "gostoso"; se persistir, sorteio do app.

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
| Classificatória | Líder | 1º nas notas | 1 |
| Classificatória | Vice | 2º nas notas | 1 |
| Classificatória | Lanterna | Último nas notas | 1 |
| Classificatória | Mais polêmico | Entre os pratos do 3º ao penúltimo lugar, o de notas mais divididas (maior variação) | 1 |
| Final | Duelo | Vencedor da final | 1 |
| Final | Lavada ou apertada | Apertada = diferença de até 2 votos; lavada = mais que isso | 1 |

**Mercados exclusivos:** na classificatória, cada prato vence no máximo 1 mercado. Líder, Vice e Lanterna são posições diferentes, e o Polêmico só considera quem não ficou em nenhuma delas. Assim um acerto nunca paga em dobro. Todos os pratos aparecem como opção em todos os mercados; quem aposta no Polêmico num prato que acaba em 1º perde a aposta. Com menos de 5 pratos, o Polêmico desliga sozinho.

Os 2 finalistas continuam sendo o Líder e o Vice. A final segue com Duelo e Lavada ou apertada, que medem coisas diferentes (quem ganha e por quanto).

O admin pode ligar ou desligar mercados por evento. Ficaram de fora "mais bonito" (óbvio demais) e "mais gostoso" (igual ao líder).

**Cálculo da odd**

Cada mercado tem a sua própria odd por opção, recalculada a cada aposta:

```latex
\text{odd} = \frac{\text{total apostado no mercado} \div \text{vagas}}{\text{total apostado naquela opção}}
```

- A odd que aparece na tela é a odd que trava (D23): o bilhete paga valor apostado × odd exibida. A própria aposta não muda a própria odd; ela entra no pote e mexe na odd dos próximos.
- Pote inicial sorteado entre 60 e 120 moedas por opção, pra uma aposta só não jogar o mercado pro extremo.
- A odd oscila entre −10% e +10% em intervalos de 5 a 15 s, com viés pro meio: a partir de 4x oscila entre −10% e +3%, e até 1,6x entre −3% e +10%.
- Odd mínima 1,1x e máxima 6x (9x durante uma turbinada).
- Quem perde, perde as moedas pro app. Quem ganha, recebe do app.
- Odds visíveis até o fim da janela. A TV mostra o top 3 de cada mercado e a turbinada da vez.

**Regras da aposta**

- 1 opção por mercado por pessoa. Não pode trocar nem cancelar.
- Se a odd caiu entre a pessoa ver e confirmar (outra aposta entrou ou o bônus de coragem mudou de faixa), o app mostra a odd nova e pede confirmação de novo.
- Aposta mínima de 10 moedas e máxima de 100 por aposta.
- Pagamento arredondado pra baixo, em moedas inteiras.
- Na classificatória, o cozinheiro pode apostar no próprio prato, em qualquer mercado (inclusive Lanterna). É intencional: quem sabe que o prato deu errado pode ganhar com isso.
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
| Acertar o ingrediente secreto | Quem acertou | +10 por prato |
| Pódio da batalha | 1º / 2º / 3º | +500 / +300 / +150 |
| Acertar uma aposta | Quem acertou | Valor apostado × odd travada |
| Comissão de torcida | Finalistas | 10% do apostado neles no duelo |
| Iniciar leilão | Todos | +100 |

Sem contar as apostas, quem só votou chega no leilão com 220 moedas, o admin com 250, um cozinheiro com 270 e o campeão com 770. Uma aposta de 100 a 6x rende até 600.

- As moedas zeram no fim do evento e não passam pro próximo ano.
- Não existe botão de enviar moedas. A única forma de moeda passar de uma pessoa pra outra é a compra de um presente na vitrine de revenda. Como o preço é livre, dá pra usar a vitrine pra passar moedas pra alguém, e isso é aceito: vale a boa-fé da família.
- Dinheiro real e moedas nunca se misturam: não dá pra comprar moedas.
- Os valores são uma primeira calibragem e podem ser ajustados pelo admin.
- Quem o admin adiciona no meio do evento recebe na hora os bônus coletivos que já foram pagos (+100 do início e, se o leilão já começou, +100 do leilão).

## Leilão

O leilão é ao vivo, na gritaria, como antes. A diferença é que o leiloeiro registra cada venda no app, que debita as moedas do comprador.

**Itens**

- Cerca de 20 a 30 itens baratos (canetas, cadernos, brinquedos).
- **Todos os presentes são mistério.** Ninguém sabe o que tem dentro, nem o leiloeiro na hora de leiloar.
- O admin cadastra só a quantidade de presentes e o lance inicial de cada um. Sem nome nem foto. Dá pra cadastrar em qualquer momento antes do leilão; durante o leilão, só adicionar.
- O lance inicial pode ser sorteado ("Gerar valores aleatoriamente", um valor por presente) e ajustado com −/+. Pra não quebrar a economia, fica entre 10 e 15% do saldo de quem só votou (hoje 10 a 30), em passos de 5.
- Na TV e no app, cada item aparece como "Presente nº N".
- A ordem é sorteada pelo app.
- **Registro do que ganhou (opcional, cortável se faltar tempo):** depois de abrir o presente, o comprador pode registrar no app o que era, com nome e foto opcional. O registro aparece no encerramento da TV e é a base da revenda entre participantes.

**Lances**

- Lance mínimo de 10 moedas e incremento mínimo de 5.
- No "vendido!", o leiloeiro escolhe no app quem levou e por quanto.
- Se o comprador não tiver saldo, o app bloqueia e o item vai pro segundo maior lance.
- Cada lance é individual: vaquinha não é permitida.
- O admin dá lances normalmente. Quando ele ganha um item, a venda aparece destacada na TV.
- Item sem lance vai pro fim da fila. Se ninguém quiser de novo, sai do leilão.

**Vitrine de revenda**

Quem tem um presente já aberto pode revendê-lo pra outra pessoa, pagando em moedas.

- O dono coloca o presente na vitrine e define o preço (mínimo 10 moedas). Pra anunciar, precisa registrar o que é (nome obrigatório, foto opcional).
- O dono pode mudar o preço ou tirar da vitrine a qualquer momento, enquanto ninguém comprou.
- Quem tocar primeiro em "Comprar" e confirmar leva. As moedas saem do comprador direto pro vendedor, e o presente muda de dono no app. A entrega é em mão.
- O comprador precisa ter saldo; o dono não compra o próprio presente.
- Um presente revendido pode ser revendido de novo pelo novo dono.
- A vitrine abre com a primeira venda do leilão e fecha no encerramento. O admin pode comprar e vender normalmente.
- A TV mostra cada revenda ("Tia Ana comprou a caneca do Pedro por 80").
- Durante o leilão, a TV mostra ao vivo quem está mais rico.

**Encerramento**

A TV mostra um ranking de diversão: quem terminou mais rico, quem terminou mais pobre e o presente mais caro (com o que era, se o comprador registrou). Depois disso, as moedas zeram.

## Patrocinadores e troféus

Por brincadeira, o evento tem patrocinadores (negócios ou "marcas" da família) que aparecem na TV e no celular. Cada patrocínio é pago em dinheiro real, fora do app, como a inscrição. O app só registra quem pagou.

**Cotas** (da mais cara pra mais barata)

| Cota | Vagas | Onde aparece | Preço |
| --- | --- | --- | --- |
| Entrada | 1, exclusiva | Selo embaixo do QR code de entrada na TV ("A entrada é um oferecimento de…"), visto por todo mundo ao chegar. A cota mais cara | R$ 50 |
| Master | Mais de 1, em rodízio | Tela cheia no celular ao entrar e a cada troca de fase ("Oferecimento: …"); chamada na TV na grande revelação ("A grande revelação é oferecida por…") | R$ 20 |
| Ouro | Mais de 1, em carrossel | Carrossel lateral na TV, com logo grande e slogan, mais tempo na tela | R$ 10 |
| Prata | Sem limite | Logo pequeno na faixa de rodapé da TV, passando o tempo todo | R$ 5 |

- **Rodízio:** com mais de um patrocinador na mesma cota, cada um aparece por vez. No Ouro, o carrossel troca a cada poucos segundos. No Master, cada momento (entrada, troca de fase, grande revelação) é de um patrocinador, em rodízio.
- Quanto mais visível e exclusivo o espaço, mais caro.
- O admin cadastra cada patrocinador com nome, logo, slogan e cota, e marca quando pagou. Só patrocinador pago aparece.
- A faixa e o carrossel aparecem em todas as cenas da TV, menos nos momentos de revelação, que ficam limpos.
- A tela cheia do Master no celular não aparece quando a fase nova é de apostas, pra não comer o bônus de coragem do 1º minuto.
- **Vagas recomendadas** (o app não trava, o admin respeita na venda): Master **2**, Ouro **até 4**, Prata **até 6**. No Master, os 7 momentos do dia (check-in, degustação, finalistas, voto da final, grande revelação, leilão, encerramento) se dividem 3/4 com 2 patrocinadores; com 3, a divisão fica 3/3/1. No Ouro, o carrossel troca a cada 6 s, então 4 voltam a cada 24 s. Na Prata, até 6 nomes ainda dá pra ler na faixa.
- Com tudo vendido: R$ 50 + 2×20 + 4×10 + 6×5 = R$ 160.
- O dinheiro dos patrocínios vai pro organizador, que decide o uso depois.

**Troféus oficiais**

Cada troféu pode ser bancado por um patrocinador, com um prêmio físico. Bancar um troféu é independente de comprar uma cota, mas no app o "oferecido por" só aparece se quem banca estiver cadastrado como patrocinador **e marcado como pago**: quem só banca o troféu entra como Prata, com o pago marcado (o logo no rodapé vem de brinde). Qualquer participante pode ganhar, menos o admin (que não vota nem aposta).

| Troféu | Quem ganha | Desempate |
| --- | --- | --- |
| Paladar de ouro | Mais acertos no palpite do ingrediente secreto | Sorteio do app |
| Rei ou rainha da aposta | Maior lucro líquido nas apostas da batalha (prêmios recebidos − moedas apostadas). Precisa ter feito ao menos 1 aposta | Sorteio do app |
| Jurado justo | Notas mais próximas da média do questionário de cada prato (menor diferença média, sem contar o ingrediente). Precisa ter respondido o questionário inteiro | Sorteio do app |

- Os vencedores aparecem na TV no encerramento: "Paladar de ouro, oferecido por Padaria da Vó: Tia Ana".
- Brindes extras de patrocinadores podem existir, mas ficam fora do app.

## Casos de borda e decisões descartadas

Estes são os cenários que o app precisa tratar e as alternativas que foram discutidas e rejeitadas, pra não voltarem à mesa.

**Casos de borda**

| Situação | Regra |
| --- | --- |
| Cozinheiro desiste depois do sorteio | Não devolve a inscrição; o prato sai da batalha; a pessoa vota e aposta como não-cozinheiro |
| Prato não chega no dia | O admin não confirma no check-in; o prato não recebe número e não entra em mercado nenhum |
| Empate em qualquer posição da classificatória | Maior média em "gostoso"; se persistir, sorteio do app |
| Empate na final | Vence a maior nota da classificatória |
| Comprador sem saldo no leilão | O app bloqueia e o item vai pro segundo maior lance |
| Duas pessoas tocam em "Comprar" juntas na vitrine | Leva quem o servidor registrar primeiro; o outro vê "já foi vendido" e não perde moedas |
| Vendedor muda o preço enquanto alguém compra | A compra só vale pelo preço que o comprador confirmou; se mudou, o app pede nova confirmação |
| Item sem lance | Vai pro fim da fila; sem lance de novo, sai |
| Manipulação (apostar numa zebra e votar nela) | Mitigada pela votação antes das apostas, voto secreto, descarte das notas extremas e questionário com vários critérios |
| Quem mora junto sabe o prato do outro | Aceito; não tem como bloquear |
| Cozinheiro não pagou até liberar o sorteio | Vira "só come e vota" |
| Pessoa adicionada no meio do evento | Recebe os bônus coletivos já pagos |
| Duas pessoas no mesmo celular | Uma de cada vez, com "Trocar de pessoa" |
| Esqueceu o PIN | O admin reseta, e a pessoa cria outro |

**Decisões descartadas**

| Ideia | Por que saiu |
| --- | --- |
| Odd flutuante (apostas mútuas, paga a odd final) | O apostador não sabe quanto vai ganhar; a família conhece o modelo de casa de aposta |
| "Voto neutralizado" (nota não conta no prato em que apostou) | Puniria o prato favorito, julgado só por quem gostou menos dele |
| Júri separado que não aposta | Todo mundo quer votar e apostar; as proteções acima bastam |
| Final com nova degustação | Exigiria porção extra de cada sobremesa |
| Fechamento às cegas das odds | Esconderia o multiplicador, que é o que dá vontade de apostar |
| Apostar antes de votar | Incentivava votar na própria aposta, principalmente no Duelo |
| Login por e-mail ou senha | Desnecessário pra uma família; nome + PIN basta |
| Teto de preço na vitrine | A revenda perde a graça; vale a boa-fé |
| Mercado "Vai pra final" | Se sobrepunha ao Líder: o mesmo prato pagava em dois mercados. Virou Vice |
| Mercado "mais bonito" | A aparência é visível pra todos; o favorito seria óbvio |
| Micos pagos com moedas | Não combina com o grupo |
| Itens com nome e foto visíveis / intercalar bons e micos | Todos os presentes são mistério, nem o leiloeiro sabe o que são |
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
| Ingrediente secreto (pool) | Nome |
| Prato | Cozinheiro, sobremesa e ingrediente sorteados, número da degustação, status do check-in |
| Mercado e aposta | Tipo, opções, odds, bilhetes com odd travada |
| Patrocinador | Nome, logo, slogan, cota, preço e se pagou |
| Troféu | Tipo, patrocinador, prêmio físico e vencedor |
| Item do leilão | Número, lance inicial, comprador, valor, dono atual e preço na vitrine; nome e foto registrados pelo comprador depois de abrir (opcional) |

Os mercados de aposta usam uma fórmula genérica, então novos mercados entram como configuração.

**Próximos passos**

- [ ] Desenhar as telas: celular (sorteio, apostas, questionário, carteira) e TV (odds ao vivo, revelação, leilão)
- [ ] Levar este documento pro Claude Code e implementar o MVP
- [ ] Cadastrar o pool de sobremesas e os itens do leilão
- [ ] Liberar a inscrição e o sorteio no começo de dezembro
