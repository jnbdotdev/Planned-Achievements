# Planned Achievements

Planejamento de grandes compras. Cada item tem preço previsto, prazo, urgência e status. A página mostra quanto tudo soma, o que precisa ser comprado em cada mês, quanto já saiu do bolso e quanto foi economizado em relação ao previsto.

Compras pequenas (abaixo de R$ 100, por padrão) viram **itens secundários**: ficam separadas dos totais para não banalizar o plano.

## Abas

- **Itens:** a lista inteira, numa lista geral ou agrupada por categoria, urgência ou tier (faixa de preço). Busca, ordenação (preço, urgência, prazo, nome) e filtros por status, valor e principais/secundários.
- **Agenda:** o que falta comprar, por mês e quinzena, com o orçamento de cada mês. Itens com o prazo vencido aparecem primeiro, em **Atrasados**. Itens só com o ano ficam em "sem mês definido".
- **Painel:** previsto no ano, quanto falta pagar, quanto já foi gasto, quanto foi economizado ou pago a mais, o orçamento mês a mês e a comparação previsto × pago de cada compra. Os secundários aparecem à parte.
- **Ajustes:** ano base, limite dos secundários, faixas de preço, nomes da urgência, orçamento (mensal, anual, exceções por mês e sobra acumulada) e se a lista fica guardada no aparelho.

## Cada item

| Campo | Obrigatório | Observação |
|---|---|---|
| Nome, preço previsto, categoria, urgência | sim | |
| Prazo: ano | sim | Planejamento sem data vira lista de desejos. |
| Prazo: mês e quinzena | não | A quinzena só existe com mês. Sem mês, o item não entra no orçamento mensal, só no anual. |
| Status | sim | Planejado, Aprovado, Adiado, Comprado ou Descartado. Adiar exige um prazo posterior ao atual. |
| Valor pago e data da compra | se Comprado | A diferença para o previsto é calculada, não guardada. |
| Manter como principal | não | Só aparece para itens abaixo do limite dos secundários. |

Tier e "secundário" também são calculados: saem do preço previsto e dos ajustes.

## Onde ficam os seus dados

Por padrão, a lista fica guardada no navegador do próprio aparelho, para abrir já preenchida e funcionar sem internet. Dá para desligar isso em **Ajustes → Dados neste aparelho**.

O JSON exportado pelo menu (☰) é o **backup** e o jeito de levar a lista para outro aparelho. Ele leva os itens e os seus ajustes. Enquanto houver mudança sem backup, aparece um aviso no topo.

A importação aceita também os arquivos da versão anterior (sem prazo e sem status): os itens recebem o ano base e o status Planejado.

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
- `manifest.webmanifest` e `sw.js`: instalação como app e modo offline.
- `assets/`: os ícones.

## Licença

MIT. Veja o arquivo [LICENSE](LICENSE).
