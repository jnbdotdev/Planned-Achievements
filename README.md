# Planned Achievements

Uma lista das coisas que quero comprar, organizada para ajudar a decidir o que vem primeiro e quanto tudo isso soma.

Cada item tem nome, preço, categoria e urgência. A página mostra a mesma lista de três jeitos:

- **Categoria:** quanto vai para casa, roupa, computador e assim por diante.
- **Urgência:** o que precisa sair logo e o que pode esperar.
- **Tier:** os itens agrupados por faixa de preço (S, A, B e C). A faixa é calculada pelo preço, você não precisa escolher.

## Como usar

Toque num item para editar nome, preço, categoria ou urgência, ou em **Adicionar** para incluir um novo. Dá para criar categorias novas no próprio formulário.

Abaixo das abas ficam a busca, a ordenação e o filtro de valores, que valem para a lista toda. Cada bloco também tem os seus, no ícone de ajustes ao lado do título.

## Onde ficam os seus dados

A página não salva nada sozinha, nem no navegador nem em servidor. Depois de mexer na lista, abra o menu (☰) e exporte o JSON. Da próxima vez, em qualquer aparelho, é só abrir o menu, importar esse arquivo e continuar de onde parou.

Enquanto houver alguma mudança não exportada, aparece um aviso no topo da página.

Vale guardar o JSON numa pasta sincronizada, como Google Drive ou iCloud, para ter a mesma lista no celular e no computador.

## Publicar no GitHub Pages

1. Suba os arquivos deste repositório para o GitHub.
2. Em **Settings → Pages**, escolha a branch `main` e a pasta `/ (root)`.
3. Depois de um ou dois minutos o endereço aparece nessa mesma tela, algo como `https://seu-usuario.github.io/planned-achievements/`.

Também funciona abrindo o `index.html` direto no computador, sem instalar nada.

## Mudar a lista inicial ou as faixas de preço

As duas coisas ficam em `js/data.js`.

A lista inicial é o que aparece quando a página abre sem nenhum JSON importado. Para começar vazio, deixe `items: []`. Num repositório público essa lista fica visível para qualquer pessoa, então vale pensar no que deixar ali.

As faixas dos tiers são só um valor mínimo para cada letra. Mudou o valor, ajuste também o texto que aparece no bloco.

## Arquivos

- `index.html`: a estrutura da página.
- `css/styles.css`: cores, tamanhos e o layout de celular e desktop.
- `js/data.js`: lista inicial e faixas de preço.
- `js/app.js`: tudo o que a página faz.

## Licença

MIT. Veja o arquivo [LICENSE](LICENSE).
