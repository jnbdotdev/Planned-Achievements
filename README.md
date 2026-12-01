# Planned Achievements

Planejamento de grandes compras. Cada item tem preço previsto, prazo, urgência, status e forma de pagamento. A página mostra quanto tudo soma, o que precisa ser comprado em cada mês, quanto já saiu do bolso e quanto foi economizado em relação ao previsto. Com o salário e as despesas preenchidos, ela também diz quanto sobra por mês para as compras.

Compras pequenas (abaixo de R$ 100, por padrão) viram **itens secundários**: ficam separadas dos totais para não banalizar o plano.

## Abas

- **Itens:** a lista inteira, numa lista geral ou agrupada por categoria, urgência ou tier (faixa de preço). Busca, ordenação (preço, urgência, prazo, nome) e filtros por status, valor e principais/secundários.
- **Agenda:** todos os meses, cada um com um lápis para planejar ajustes só nele, e o botão Recolher tudo / Expandir tudo no topo, do atual até 12 meses à frente (ou até a última compra com mês). Todo mês mostra três números, sempre no mesmo lugar: **compras** (o que sai no mês com as compras do plano, incluindo as parcelas de compras de meses anteriores, que também entram na fatura do cartão escolhido), **contas** (despesas do mês) e **saldo** (o saldo previsto no fim do mês; sem saldo atual informado, a sobra do mês). Meses sem compras aparecem recolhidos; ao abrir, mostram a lista de contas. Quando o dinheiro fica negativo antes do salário, o mês avisa "aperto na 1ª quinzena". O botão **i** abre o detalhe: o que entra, contas, compras, parcelas, sobra, saldo no dia 15 e no fim do mês, orçamento e quanto ainda está livre. Itens com o prazo vencido aparecem primeiro, em **Atrasados**, e itens só com o ano ficam em "sem mês definido".
- **Painel:** previsto no ano, quanto falta pagar, quanto já foi gasto, quanto foi economizado ou pago a mais, o orçamento mês a mês e a comparação previsto × pago de cada compra. Os secundários aparecem à parte.
- **Finanças:** a visão geral do dinheiro: salário, quanto entra, sai e sobra no ano, contas a pagar, bancos e cartões e o mês a mês (inteiro ou por quinzena).
- **Despesas:** os gastos e as contas em detalhe: linha do tempo, gasto por categoria, gastos do dia a dia, resumo do ano e categorias.
- **Ajustes:** ano base, limite dos secundários, faixas de preço, nomes da urgência, orçamento e se a lista fica guardada no aparelho.

## Cada item

| Campo | Obrigatório | Observação |
|---|---|---|
| Nome, preço previsto, categoria, urgência | sim | |
| Prazo: ano | sim | Planejamento sem data vira lista de desejos. |
| Prazo: mês e quinzena | não | A quinzena só existe com mês. Sem mês, o item não entra no orçamento mensal, só no anual. |
| Status | sim | Planejado, Aprovado, Adiado, Comprado ou Descartado. Adiar exige um prazo posterior ao atual. |
| Valor pago e data da compra | se Comprado | A diferença para o previsto é calculada, não guardada. |
| Manter como principal | não | Só aparece para itens abaixo do limite dos secundários. |
| Pagamento | não | À vista, cartão, financiamento, carnê ou outro parcelamento, com número de parcelas, juros (ao mês ou ao ano), entrada e quando cai a 1ª parcela. Parcelar exige o mês do prazo. |

Tier e "secundário" também são calculados: saem do preço previsto e dos ajustes.

## Menu (☰)

**Aparência**
- **Tema:** automático (segue o celular), claro ou escuro.
- **Tamanho do texto:** normal, grande ou maior. O app inteiro acompanha.
- **Densidade:** confortável ou compacta. A compacta tira respiro e, no computador, cabe mais meses por linha na agenda.
- **Ocultar valores:** troca todos os números por bolinhas, para abrir o app em público. Também pelo botão de olho no topo.

**Região**
- **Moeda:** real, dólar, euro, libra, peso e outras. Trocar a moeda muda só o símbolo; os valores salvos não são convertidos.
- **Formato dos números:** separadores e posição do símbolo de cada país. Dólar no formato brasileiro aparece como US$ 1.234,56; no americano, $1,234.56. Os campos de valor seguem o formato escolhido.

**Planejamento**
- **Mês financeiro:** o dia em que o mês começa. Com o dia 20, por exemplo, "março" vai de 20/mar a 19/abr: o salário que cai no dia 20 paga as contas que vencem até o dia 19 seguinte. Agenda, finanças, orçamento e gráficos passam a contar por esse mês, e cada mês mostra o período ao lado do nome. Contas a pagar e faturas continuam com as datas reais. A visão por quinzena só existe com o mês começando no dia 1.
- **Meses na agenda:** 6, 12 ou 24.
- **Fechamento da fatura:** quantos dias antes do vencimento a fatura fecha. É o padrão; cada cartão pode ter o seu no cadastro.
- **Abrir o app em:** a aba que aparece primeiro. O padrão é a Agenda.

**Backup**
- **Lembrete de backup:** a cada 7, 15 ou 30 dias, ou desligado. Quando passa do prazo, aparece um aviso no topo com o atalho para exportar.

**Dados:** exportar, copiar e importar o JSON. As escolhas acima vão junto no arquivo.

## Idiomas

Os textos estão sendo levados para `js/i18n.js`, um dicionário por idioma, para o app poder ser traduzido. Os textos fixos da página já saem de lá; os montados pelo `app.js` vêm a seguir. Depois disso entram o inglês e o espanhol, com o seletor no menu, e por fim o chinês simplificado.

## Aprovado × planejado

Agenda, Painel, Finanças e Despesas têm no topo o filtro **Considerar**, com Aprovados, Planejados e Adiados. Ele decide quais compras ainda não feitas entram nos números: totais, orçamento do mês, parcelas, quinzenas e gráficos. Com só Aprovados marcado, a página mostra o que já está decidido; marcando Planejados também, mostra o cenário com tudo o que está em estudo. Compras feitas sempre entram, e a escolha vale para as quatro abas e fica guardada.

As faturas dos cartões, em Contas a pagar, só trazem compras do plano já marcadas como Compradas: um item aprovado ainda não é uma conta.

## Finanças

**Saldo atual.** Quanto você tem agora, por banco ou num valor só, com o botão ± para conta no vermelho. A partir da data em que o saldo foi informado, o app soma o que entra e desconta o que sai (salário, contas, faturas, gastos e compras do plano, conforme o filtro Considerar), cada coisa no dia em que acontece. Daí saem o saldo no fim do mês, o ponto mais baixo dos próximos 12 meses (com aviso se ficar negativo) e um gráfico quinzena a quinzena. O mês a mês e a visão por quinzena passam a mostrar o saldo projetado em vez de estimativas. O que aconteceu até a data do saldo, e as contas marcadas como pagas até ela, já estão dentro dele. Quando o saldo tem mais de 30 dias, o app sugere atualizar; "Confirmar hoje" renova a data sem mudar o valor.

**Salário.** O bruto é sempre mensal e serve para estimar 13º e férias. O líquido pode ser:

- **Mensal:** um valor só, e você diz se ele cai na 1ª ou na 2ª quinzena. Com o salário na 2ª, a agenda avisa quando uma compra está marcada para antes dele.
- **Quinzenal:** um valor para cada quinzena, como adiantamento e saldo. O total do mês é a soma dos dois.

**Despesas.** Gastos do dia a dia, custos fixos, débitos recorrentes, assinaturas, parcelamentos em andamento, débitos extraordinários e dívidas. Tudo fica na aba Despesas, e cada despesa pode ter uma categoria.

- Fixos, recorrentes e assinaturas podem ser **mensais** ou **anuais**. As anuais têm o mês em que você paga e podem ser parceladas, com ou sem juros. Um IPVA de dezembro em 3× cai em dezembro, janeiro e fevereiro.
- Extraordinários e dívidas caem num mês só, mas também aceitam parcelas.
- Cada despesa mostra quanto custa no ano escolhido, e cada tipo mostra o total.

**Gastos do dia a dia.** O que já saiu do bolso, com data: mercado, combustível, farmácia. Fora do cartão, o gasto pesa no mês e na quinzena da data. No cartão, entra na fatura: a fatura fecha 7 dias antes do vencimento, então uma compra feita depois do fechamento vai para a fatura do mês seguinte.

**Categorias.** Já vêm algumas prontas (moradia, mercado, transporte, saúde, lazer e outras) e dá para renomear, mudar a cor, apagar e criar novas, inclusive direto no formulário da despesa. Apagar uma categoria deixa as despesas dela como "Sem categoria".

**Gráficos.** A linha do tempo mostra as despesas de cada mês do ano, com o que entra como referência. Tocar num mês mostra as categorias daquele mês no gráfico de rosca. Tocar numa categoria filtra as listas da aba. As compras do plano podem entrar nos gráficos, numa categoria própria.

**Resumo das despesas.** Total do ano, média por mês, quanto é fixo todo mês, quanto foi de gastos do dia a dia e quanto é anual, parcela ou pontual. Mostra também o peso de cada tipo e as cinco maiores despesas do ano. As parcelas de compras do plano ficam fora desse total, porque saem do orçamento das compras.

**Valores.** Nos campos de dinheiro os centavos entram sozinhos: digitar 1, 5, 0, 0, 0, 0 dá R$ 1.500,00, como numa maquininha. Todo valor aparece com duas casas.

**Quinzenas.** Toda despesa pode ter a quinzena do vencimento. Na visão "Quinzenas" do mês a mês aparece, para cada metade do mês, o que entra, o que sai (despesas e compras do plano) e o que fica. A 1ª quinzena começa com o que sobrou do mês anterior, porque quem recebe no fim do mês paga as contas do começo do mês seguinte com esse dinheiro. O app avisa quando falta dinheiro na 1ª.

**Bancos e cartões.** Cadastre os bancos e os cartões de cada um, com o dia do vencimento e, se quiser, o limite. Despesas, parcelamentos, dívidas e compras parceladas do plano podem ser vinculados a um cartão. Tudo o que cai num cartão no mês vira uma fatura, que vence no dia dele. Para cada cartão o app mostra a fatura do mês e quanto do limite já está comprometido com parcelas futuras.

## Planejar um mês

Para fazer o mês caber no orçamento sem mexer no resto do ano, toque no lápis de um mês na Agenda, ou no próprio mês no "Mês a mês" de Finanças. Abre o painel **Planejar o mês**:

- Cada conta do mês aparece com o valor daquele mês. Dá para digitar outro valor (luz mais alta no inverno, menos lazer em março), tocar em **Pular** para zerar só ali ou em **Normal** para voltar ao valor de sempre.
- Cada compra do plano marcada para o mês pode ser movida para outro mês. Isso muda o prazo do item.
- No topo, contas, compras e saldo se atualizam enquanto você mexe, com a diferença em relação ao plano atual, quanto ainda está livre no orçamento e como fica o saldo no fim do período.

Nada muda até tocar em **Salvar**. Os ajustes valem só para aquele mês: os outros continuam com o valor normal da despesa. Meses ajustados mostram "com ajustes" na Agenda, e a despesa mostra em quantos meses foi ajustada na aba Despesas. Gastos do dia a dia são reais e ficam de fora do ajuste.

## Contas a pagar

Faturas dos cartões e, fora deles, parcelamentos, dívidas, extraordinários e despesas anuais aparecem em **Contas a pagar**, separadas em a vencer, atrasadas e arquivadas. Contas mensais fora de cartão, como aluguel e luz, ficam só no orçamento.

- Conta marcada como paga é **arquivada** sozinha quando o vencimento passa.
- Conta que venceu sem estar marcada fica **atrasada**.
- O acompanhamento começa no mês em que esta versão foi aberta pela primeira vez, e uma conta recorrente nova só gera cobrança a partir do cadastro. Sem isso, uma assinatura antiga já nasceria com meses de atraso.

Ao abrir, se houver contas arquivadas há mais de um mês, o app pergunta o que fazer: **excluir** as arquivadas, **adiar** a pergunta por 15 dias ou **não mostrar mais** o aviso. A exclusão apaga o registro de pagamento dessas contas, e parcelamentos e dívidas que já terminaram saem da lista. Despesas que continuam, como uma assinatura, ficam. As contas de uma mesma origem saem em ordem: se a fatura de janeiro de um cartão ainda está atrasada, a de fevereiro espera. O aviso pode ser religado em **Ajustes → Dados neste aparelho**, e a exclusão também pode ser feita à mão na aba Arquivadas.

## Orçamento e parcelas

O orçamento das compras pode vir de três lugares:

- **Valor fixo:** o mesmo valor todo mês.
- **% do líquido:** uma porcentagem do salário líquido (com os extras do mês) depois de pagar dívidas e parcelamentos. As outras contas não são descontadas antes.
- **% da sobra:** uma porcentagem do que sobra depois de todas as despesas: contas, assinaturas, gastos, dívidas.

Exemplo com líquido de R$ 6.200,00, aluguel de R$ 2.000,00, R$ 800,00 de dívidas no mês e 50%: pelo líquido, o orçamento é (6.200 − 800) × 50% = R$ 2.700,00; pela sobra, (6.200 − 2.800) × 50% = R$ 1.700,00.

Uma compra parcelada não pesa inteira no mês da compra. No mês dela entram só a entrada e, se for o caso, a 1ª parcela. As outras parcelas saem do orçamento dos meses em que caem. O valor da parcela segue a tabela Price, a mesma de financiamentos e cartões com juros.

As **exceções por mês** cobrem os meses diferentes. Algumas o app calcula sozinho a partir do salário:

- **13º, 1ª parcela** (novembro): metade do bruto, sem descontos.
- **13º, 2ª parcela** (dezembro): o restante, já com descontos.
- **Férias**: o terço adicional, que é o dinheiro a mais de verdade.
- **Venda de 10 dias de férias**: 10 dias de salário mais o terço sobre eles, sem INSS e sem IR.

Os descontos são estimados pela proporção entre o seu líquido e o seu bruto. É uma aproximação: se o holerite vier diferente, digite o valor real. A exceção passa a usar o seu número, e dá para voltar ao calculado a qualquer momento. PLR, restituição do IR e outros extras são digitados à mão. "Orçamento fixo do mês" substitui o orçamento daquele mês.

## Onde ficam os seus dados

Por padrão, a lista fica guardada no navegador do próprio aparelho, para abrir já preenchida e funcionar sem internet. Dá para desligar isso em **Ajustes → Dados neste aparelho**.

O JSON exportado pelo menu (☰) é o **backup** e o jeito de levar a lista para outro aparelho. Ele leva os itens, as finanças e os seus ajustes. Enquanto houver mudança sem backup, aparece um aviso no topo.

A importação aceita também os arquivos das versões anteriores. Itens sem prazo recebem o ano base e o status Planejado. As exceções antigas do orçamento viram "Orçamento fixo do mês". Se o arquivo não tiver finanças, as que já estão no aparelho continuam.

## Instalar como app (offline)

Publicada no GitHub Pages (HTTPS), a página pode ser instalada:

- **Android / Chrome:** menu ☰ → **Instalar o app** (ou o aviso do próprio Chrome).
- **iPhone / Safari:** Compartilhar → **Adicionar à Tela de Início**.

Depois de aberta uma vez com internet, ela funciona sem conexão. Ao publicar uma versão nova, mude `VERSION` em `sw.js`: é isso que faz os aparelhos baixarem os arquivos novos.

Abrindo o `index.html` direto do computador (sem servidor) tudo funciona, menos o modo offline.

## Publicar no GitHub Pages

1. Suba os arquivos deste repositório para o GitHub.
2. Em **Settings → Pages**, escolha a branch `main` e a pasta `/ (root)`.
3. Depois de um ou dois minutos o endereço aparece nessa mesma tela.

A página abre vazia de propósito. A lista de verdade fica no seu aparelho e no seu JSON, fora do repositório, que no GitHub Pages costuma ser público. Não suba o JSON exportado junto com o projeto.

## Arquivos

- `index.html`: a estrutura da página.
- `css/styles.css`: cores, tamanhos e o layout de celular e desktop.
- `js/data.js`: valores padrão dos ajustes (e a lista inicial, vazia).
- `js/app.js`: tudo o que a página faz.
- `js/i18n.js`: os textos da interface, por idioma.
- `manifest.webmanifest` e `sw.js`: instalação como app e modo offline.
- `assets/`: os ícones.

## Licença

Todos os direitos reservados. O código está público para consulta, mas copiar, modificar, redistribuir ou usar comercialmente depende de autorização do autor. Veja o arquivo [LICENSE](LICENSE).
