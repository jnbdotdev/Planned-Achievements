// Lista que aparece quando a página abre e nenhum JSON foi importado ainda.
// Fica vazia de propósito: os itens de verdade vivem só no JSON exportado,
// fora do repositório. Se quiser uma lista de exemplo, preencha assim:
//   categories: ['Casa'],
//   items: [['Sofá', 2400, 0, 'media']]   // [nome, preço, posição da categoria, urgência]
// Urgência pode ser 'alta', 'media' ou 'baixa'.
const INITIAL_LIST = {
  categories: [],
  items: []
};

// Faixas de preço da aba Tier. O item entra na primeira faixa cujo mínimo ele alcança,
// então mantenha da mais cara para a mais barata. Ao mudar um valor, ajuste o texto também.
const PRICE_TIERS = [
  { key: 'S', min: 1500, desc: 'R$ 1.500 ou mais. As âncoras do orçamento.', color: 'var(--t-s)' },
  { key: 'A', min: 500, desc: 'De R$ 500 a R$ 1.499.', color: 'var(--t-a)' },
  { key: 'B', min: 300, desc: 'De R$ 300 a R$ 499.', color: 'var(--t-b)' },
  { key: 'C', min: 0, desc: 'Abaixo de R$ 300.', color: 'var(--t-c)' }
];
