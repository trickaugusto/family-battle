# Family Battle — Revisão geral antes de começar

Oct 13, 2026 · Revisão das regras de negócio, do spec de arquitetura e do canvas de design, já com as mudanças da reunião (ainda sem commit).

O que foi lido: `Family Battle — Regras de Negócio.md`, `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md`, as 20 telas do canvas "Family Battle — Natal 2026" e a thread "Revisão dos tópicos da reunião".

Resumo: a base está sólida e dá pra começar pelo `lib/game` (odds, notas, liquidação, pote) já. Antes de escrever a máquina de fases e as telas, há **6 decisões suas** e **7 lacunas no spec** que mudam o modelo de dados ou o fluxo. Os riscos do dia são quase todos de login/sessão no celular e do admin como ponto único de falha.

---

## Decisões tomadas (13/10)

- D1: sim, o nome da sobremesa aparece em cada prato na degustação.
- D2: vota antes, depois abre o mercado de apostas (na classificatória e na final).
- D3: o trick é o admin e não cozinha.
- D4: aceito; não dá pra bloquear quem mora junto.
- D5: em aberto (explicação enviada na thread).
- D6: sim, quem não pagou até liberar o sorteio vira só come e vota.
- R1 (PIN esquecido): aceito; o admin reseta o PIN pela tela de participantes (o PIN fica com hash no banco, então não dá pra consultar).
- R4 (admin): risco aceito; manter um 2º aparelho logado como admin.
- R2 (limite de logins anônimos): subir o limite no painel do Supabase antes do ensaio.

## 1. Decisões que só você pode tomar

| # | Pergunta | Opções | Recomendo |
| --- | --- | --- | --- |
| D1 | Mostrar o nome da sobremesa de cada prato na degustação ("#3 · Pudim de leite")? | Sim / Não | **Sim** |
| D2 | Em que ordem vêm voto e aposta? | Votar antes de apostar / Apostar antes de votar (como está) | **Votar antes** |
| D3 | Você é o admin e não cozinha? | Sim / Outra pessoa é admin | **Sim** |
| D4 | Quem mora junto sabe o prato um do outro. Aceitar? | Aceitar / Bloquear voto e aposta entre "mesma casa" | **Aceitar** |
| D5 | A vitrine permite mandar moedas disfarçado (vender um item qualquer por 300). Aceitar? | Aceitar / Teto de preço na revenda | **Aceitar** |
| D6 | Cozinheiro que não pagou até liberar o sorteio | Vira "só come e vota" / Fica e paga depois | **Vira só come e vota** |

Não bloqueiam o código, mas ficam pendentes: preço de cada cota de patrocínio, destino do dinheiro dos patrocínios e a data/horário do evento (noite do 24 ou almoço do 25).

### Por que cada uma importa

**D1 — "Fez jus à sobremesa sorteada?" não tem como ser respondido hoje.** Pelo spec, ninguém além do cozinheiro e do admin sabe qual sobremesa cada prato deveria ser até a grande revelação (`dish_secrets`), e a tela do questionário não mostra o nome. Com a regra de interpretação livre ("pudim de pistache vale como pudim"), a família não consegue julgar um critério que vale 20% da nota. Mostrar o nome da sobremesa não revela o cozinheiro, porque o sorteio foi secreto. Impacto: uma leitura pública `dish_id → nome da sobremesa` a partir de `tasting`, e o nome no topo de cada prato no questionário.

**D2 — Apostar antes de votar incentiva votar na própria aposta.** Na final isso é forte: quem apostou no #3 no Duelo vai votar no #3, e o Duelo vira profecia autorrealizável. Se a votação vier primeiro, o voto é dado sem nada em jogo, e a aposta depois continua sem informação nova (o voto é secreto). Bônus prático: o questionário pode abrir junto com a degustação, e cada um dá nota enquanto come, em vez de lembrar de 9 sobremesas depois de 10 minutos de apostas. Fluxo proposto:
- Classificatória: degustação + questionário juntos → fecha o questionário → apostas (10 min) → revelação.
- Final: voto (curto) → apostas da final (5 min) → grande revelação.

Isso inverte a regra "as apostas sempre fecham antes da votação" e muda a ordem das fases no spec (seção 4).

**D3 — O canvas mostra o Patrick cozinhando.** O check-in do admin tem "Patrick · Tiramisù", e a lista de participantes tem o Patrick como organizador. Pela regra, o admin vê o mapa prato → cozinheiro, então não pode cozinhar. Se você quiser cozinhar, outra pessoa precisa ser o admin no dia (check-in, numeração, leiloeiro).

**D4 — Casais e quem mora junto sabem o prato um do outro.** A degustação às cegas não protege contra isso. O descarte da maior e da menor nota amortece o efeito de um voto, mas não de uma aposta com informação privilegiada. Bloquear exigiria cadastrar "casas" e esconder pratos; pra uma brincadeira de família, aceitar parece o certo.

**D5 — A vitrine contradiz "vaquinha não é permitida".** Como o preço é livre, A pode anunciar qualquer presente barato por 300 e B compra, o que é uma transferência de moedas. Dá pra limitar (ex.: no máximo 2× o valor pago no leilão), mas isso tira graça da revenda. Se aceitar, vale tirar a frase "não existe envio livre" do tom de proibição e assumir que a vitrine é o jeito.

**D6 — O painel do admin diz "Quem não pagou sai da batalha", mas as regras não dizem isso.** O spec também não checa `paid` na transição pra `draw_open`. Precisa de uma regra pra quando o admin liberar o sorteio com alguém sem pagar.

---

## 2. Bloqueia o início: lacunas no spec

Coisas que precisam estar no spec antes de escrever schema, fases e telas. Pra cada uma, já deixo o padrão que eu seguiria se você não disser nada.

**B1. Trocar de pessoa no mesmo celular.** `devices.auth_uid` é chave primária e aponta pra um participante só. Casal que divide celular, ou a vó votando no celular do neto, não tem como sair e entrar como outra pessoa. Padrão: botão "Trocar de pessoa" que desfaz o vínculo do device e volta pro "Quem é você?".

**B2. Desempate em todas as posições.** As regras só definem empate no 2º lugar. Mas empate no 1º (mercado Líder), no 3º (10% do pote em dinheiro) e no último (Lanterna) também decidem moedas e dinheiro. Padrão: a mesma regra pra qualquer posição: nota final → média de "gostoso" → sorteio com semente gravada.

**B3. Revelação em etapas é controlada por quem?** O spec diz que a TV é só leitura, mas o canvas põe botões na TV ("Revelar finalistas", "Revelar campeão", "Revelar quem fez cada prato"). A fase `grand_reveal` é uma só, e o design tem 3 momentos de suspense. Padrão: campo `reveal_step` no evento, avançado por botões no celular do admin; a TV só acompanha.

**B4. Participante adicionado no meio do evento.** O +100 de início sai na transição pra `checkin` e o +100 do leilão na transição pra `auction`, uma vez só. Quem o admin adiciona depois ("Não tá na lista? Pede pro organizador") fica sem carteira ou sem bônus. Padrão: ao criar participante, creditar os bônus de fases já passadas que valem pra todos (início, leilão).

**B5. Ranking de saldo ao vivo na TV do leilão.** A TV do leilão mostra "Mais ricos agora", mas pelo spec o saldo é só do dono e o ranking só sai em `closed`. Padrão: função de ranking pública a partir de `auction`.

**B6. Painel do admin no dia do evento.** O canvas cobre o pré-evento (3 etapas), o check-in e o leiloeiro. Falta o controle das 13 fases: "fechar apostas agora", progresso do questionário ("11 de 14 responderam"), botões de revelação, abrir leilão, encerrar. É a tela mais usada no dia.

**B7. Opções erradas do palpite do ingrediente.** "O certo mais 3 sorteados do pool" é ambíguo. Se os errados vierem só de ingredientes não sorteados, qualquer opção que seja ingrediente de outro prato denuncia a certa. Padrão: errados sorteados entre **todos** os ingredientes cadastrados (inclusive os de outros pratos), menos o certo.

---

## 3. Simulação do dia

Passei o evento do começo ao fim com 12 pessoas (9 cozinheiros, 2 só comem, 1 admin), 1 desistente e 1 prato que não chega.

| Momento | O que acontece | Problema encontrado |
| --- | --- | --- |
| Início de dezembro | Admin cadastra pessoas, marca Pix, libera o sorteio. Cozinheiros entram pelo link do WhatsApp, criam PIN e sorteiam | D6 (quem não pagou). O pool do mock tem "Mousse de maracujá" e ingrediente "Maracujá": dá pra sortear um ingrediente que já é o sabor do prato (ver detalhes) |
| 3 semanas paradas | Cozinheiros abrem o app pra ver a receita | Supabase Free pausa depois de 7 dias sem uso (R3). iPhone pode apagar a sessão (R1) |
| Chegada | TV mostra o QR; só-come entram pela primeira vez; cozinheiros já estão logados (ou não, por causa do R1) | A TV do QR só aparece em `setup`/`draw_open`/`checkin`; no dia a fase é `draw_closed`, que não está na lista. O selo da cota Entrada fica pouco tempo na tela (R10) |
| Check-in | Admin marca 7 pratos que chegaram, 1 ausente, 1 desistente | Regra clara. Só deixar explícito que o cozinheiro do prato ausente fica igual ao desistente (dinheiro no pote, vota em tudo) |
| Numeração e mesa | App sorteia #1–#7, admin monta a mesa | OK |
| Degustação | Todos provam | Com o fluxo atual o celular fica parado aqui. Ver D2 |
| Apostas (10 min) | TV com odds, bônus de coragem, turbinadas | Tela cheia do patrocinador Master aparece na troca de fase e come segundos do bônus de +30% do 1º minuto (R8). Turbinada de 30s pode ser vista com até 15s de atraso (R7). A odd muda entre ver e confirmar (R6) |
| Questionário | 6 notas por pessoa (7 pratos menos o próprio), 4 critérios + palpite | D1 ("fez jus" sem saber a sobremesa). A tela marca o próprio prato como "SEU": quem olha por cima do ombro descobre quem fez qual |
| Revelação dos finalistas | #3 e #6 na final; mercados pagos; +10 por palpite certo | Empate em 1º, 3º ou último sem regra (B2). A carteira lista "ingrediente certo" por prato, o que revela o ingrediente de cada número antes da grande revelação |
| Final | Apostas (5 min), depois voto | D2: quem apostou vota na própria aposta |
| Grande revelação | Campeão, pódio, pote, quem fez cada prato | Quem aperta os 3 passos (B3) |
| Leilão | 24 presentes, leiloeiro registra cada venda, vitrine abre | Ranking ao vivo (B5). D5. O admin depende de 1 celular (R4) |
| Encerramento | Troféus, ranking, moedas zeram | Troféus têm 2 ajustes de cálculo (ver detalhes) |

Duração estimada: degustação e notas 40–50 min, apostas e revelação 20 min, final 15 min, leilão de 24 presentes 45–60 min. Umas 2h30 a 3h no total.

Conferi também a economia com uma simulação de 2.000 rodadas do mercado Líder (8 pratos, 13 apostadores): a banca fica em média com +180 moedas por mercado, então os bônus e as turbinadas não inflacionam o leilão. Uma aposta de 100 no favorito no 1º minuto trava em ~2,0x; a mesma aos 4 minutos, ~1,55x. O bônus de coragem funciona como incentivo.

---

## 4. Usuário, login e QR code

**R1. iPhone pode esquecer o login.** O Safari apaga armazenamento gravado por JavaScript depois de 7 dias sem visitar o site. Entre o sorteio (começo de dezembro) e o Natal são umas 3 semanas, então muitos iPhones vão chegar deslogados e todo mundo vai precisar do PIN, que foi criado semanas antes. Mitigação:
- criar a sessão no servidor e devolver o cookie por `Set-Cookie` (httpOnly, longo), que não sofre esse corte, em vez de criar a sessão anônima no navegador;
- pedir o PIN duas vezes na criação (hoje um erro de digitação cria um PIN que a pessoa não sabe);
- tela "Anote seu PIN" e, no dia, o admin com um botão rápido de resetar PIN.

**R2. Limite de logins anônimos do Supabase por IP.** O Supabase limita criação de usuário anônimo por IP (o padrão é baixo, na casa de 30 por hora). No dia, todo mundo no Wi-Fi da casa sai pelo mesmo IP. Subir esse limite no painel do Supabase antes do ensaio. Vale confirmar o valor atual no painel.

**R3. Supabase Free pausa no meio de dezembro.** O checklist fala em despausar antes do evento, mas a pausa pode acontecer entre o sorteio e o Natal, quando os cozinheiros querem rever a receita. Opções: um ping diário (ex.: GitHub Action) ou plano pago só em dezembro.

**R4. O celular do admin é ponto único de falha.** Check-in, fases e leiloeiro dependem dele. Se a bateria acaba ou o PIN trava (5 erros = 10 min bloqueado, e ninguém reseta o PIN do admin), o evento para. Mitigação: admin logado num segundo aparelho (notebook) desde o começo, carregador por perto, e um procedimento escrito de reset do PIN do admin pelo painel do Supabase.

**R5. Escolha de nome errada.** Na primeira entrada, quem toca num nome e cria o PIN vira aquela pessoa. Um toque errado "rouba" o nome de outro, que depois só consegue entrar com reset do admin. Mitigação: confirmação "Você é a Tia Lu?" antes de criar o PIN, e na lista do admin mostrar quantos aparelhos cada pessoa tem.

**QR code**
- O QR deve conter só a URL `https://<domínio>/e/K7QX`. Sem segredo no QR: qualquer um com foto do QR consegue escolher um nome ainda não usado, o que é aceitável em família.
- O código é "4 letras" no spec e "K7QX" no design. Usar só letras e tirar as que confundem (O, I, L) facilita digitar quando a câmera não lê.
- Falta a rota `/` com o campo do código, pra quem digita o endereço em vez de ler o QR. Como `/e/[code]` já tem o código, o passo "Código do evento" só faz sentido nessa rota.
- Link aberto dentro do WhatsApp ou Instagram (navegador interno) guarda a sessão separada do navegador normal. Ao divulgar o link, pedir pra abrir no navegador.
- QR na TV: grande, com margem branca, e testar a leitura com a luz da sala (reflexo na tela atrapalha).
- Manter tela acesa (Wake Lock) na TV e durante as janelas de aposta no celular.

**Outras situações de usuário**
- Vó ou alguém sem celular: com B1 resolvido, vota no celular de outra pessoa trocando de usuário.
- Nomes repetidos ("Tia Ana" × 2): exigir nome único no cadastro.
- Pareamento da TV: o spec descreve, mas não há tela no canvas pra TV mostrar o código nem pro admin confirmar.

---

## 5. Riscos de regra de negócio e de produto

**R6. A odd muda entre ver e confirmar.** No 1º minuto todo mundo aposta junto, e a odd travada pode sair bem menor que a mostrada, inclusive porque o bônus cai de +30% pra +20% na virada do minuto. A vitrine já resolve isso com `expected_price`. Fazer o mesmo na aposta: o cliente manda a odd que viu; se a do servidor for menor, devolve a nova pra reconfirmar.

**R7. Turbinada atrasada.** O spec diz que o cliente reconsulta "em cada `starts_at` conhecido", mas a RLS esconde turbinadas futuras, então o cliente não conhece nenhum. Sobra o polling de 15s pra uma turbinada de 30s: metade dela pode passar sem ninguém ver. Padrão: polling de 3–5s durante janelas abertas (custa pouco com 15 pessoas).

**R8. Tela cheia do Master na troca de fase.** Na abertura das apostas, a tela cheia aparece justo no minuto do bônus de +30%. Padrão: não mostrar o Master quando a fase nova é de aposta, ou mostrar o oferecimento só na TV nesse momento.

**R9. Cozinheiro pode apostar Lanterna no próprio prato.** É permitido de propósito, mas quem sabe que o prato deu errado aposta 100 com odd alta e leva até 1.000 moedas, mais que o pódio. Fica como brincadeira; só registrar que foi intencional.

**R10. A cota Entrada aparece pouco.** É a cota mais cara, mas a tela do QR só fica na TV na chegada, e boa parte da família já entrou semanas antes pelo link. Sugestão: um QR pequeno no canto de todas as cenas da TV (útil pra quem chega atrasado ou perde a sessão), sempre com o selo da Entrada.

**R11. Fase só avança e não tem volta.** Um toque errado em "próximo passo" fecha apostas ou revela finalistas antes da hora. Padrão: confirmação com o que está pendente ("3 pessoas ainda não responderam. Revelar mesmo assim?").

---

## 6. Detalhes

Ajustes pequenos, que dá pra resolver durante a implementação.

**Regras e cálculo**
- Questionário incompleto: as notas dos pratos respondidos contam? Padrão: contam; só o +20 exige tudo.
- Jurado justo compara a nota do votante (sem ingrediente) com a `nota_final` (com ingrediente). Comparar com a `média_questionário` do prato, que está na mesma escala.
- Paladar de ouro conta acertos absolutos, e cozinheiros palpitam em 1 prato a menos. Usar % de acerto, ou aceitar a pequena desvantagem.
- Pool: evitar ingrediente que já é o sabor de uma sobremesa do pool (Mousse de maracujá × Maracujá, Torta de limão × Limão-siciliano) e checar alergias (pistache, nozes).
- Desistência antes do sorteio: devolve os R$10? As regras só falam de depois do sorteio.
- Prato ausente no check-in: dizer explicitamente que o cozinheiro fica como desistente (dinheiro no pote, vota e aposta em tudo).
- Carteira: creditar os acertos do ingrediente como uma linha só ("+30, 3 acertos"), sem dizer qual prato, pra não revelar o ingrediente de cada número antes da hora.
- Questionário: esconder o próprio prato da lista em vez de marcar "SEU".
- Presentes: se todos são mistério e iguais por fora, número do presente e posição na fila podem ser a mesma coisa. Hoje há os dois ("1º na fila, nº 17").
- "As moedas zeram": não precisa gravar lançamentos de zeragem; a fase `closed` trava tudo.

**Documentos**
- Spec 6.4: o parágrafo sobre mercados exclusivos foi inserido no meio da tabela, e as linhas `duel` e `margin` ficaram soltas fora dela.
- Spec seção 6, fim: a lista de telas da TV com QR (`setup`/`draw_open`/`checkin`) não inclui `draw_closed`.
- Painel do admin no canvas ainda diz "24 itens · 4 mistério" (agora todos são mistério).
- O nome do arquivo de regras tem acento e travessão. O git dentro da VM vê o mesmo arquivo como "modificado" e "não rastreado" ao mesmo tempo (diferença de normalização Unicode do macOS). No Mac deve aparecer normal, mas renomear pra algo como `docs/regras-de-negocio.md` evita o problema e simplifica o link no spec.

**Telas que faltam no canvas**
- Painel do admin no dia do evento (B6).
- Pareamento da TV (TV e admin).
- TV durante degustação e questionário ("11 de 14 responderam").
- Celular em espera ("aguardando a revelação") e "Trocar de pessoa".
