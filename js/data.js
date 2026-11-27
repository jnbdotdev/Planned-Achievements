// Lista que aparece quando a página abre e nenhum JSON foi importado ainda.
// Cada item é [nome, preço, posição da categoria em `categories`, urgência].
// Urgência pode ser 'alta', 'media' ou 'baixa'.
// Quer que o app abra vazio? Deixe `items: []`.
const INITIAL_LIST = {
  categories: [
    'PC & Hardware',
    'Celular & Áudio/Música',
    'Casa & Móveis',
    'Vestuário & Acessórios',
    'Ergonomia & Periféricos',
    'Cuidados Pessoais & Lazer'
  ],
  items: [
    ['Placa de vídeo (9070, 9060 XT 16GB ou 5060 16GB)', 5000, 0, 'baixa'],
    ['Processador Ryzen 7 5600X3D', 2000, 0, 'baixa'],
    ['Placa-mãe ASUS TUF B550M-Plus', 700, 0, 'baixa'],
    ['Memória RAM 1x16GB', 600, 0, 'baixa'],
    ['Fonte PC 650W', 300, 0, 'baixa'],
    ['Water Cooler', 300, 0, 'baixa'],
    ['Pendrives 128GB', 300, 0, 'media'],
    ['Roteador Huawei', 200, 0, 'media'],
    ['Cabo de rede Cat6 Furukawa', 150, 0, 'alta'],
    ['Filtro de linha com DPS', 150, 0, 'alta'],
    ['Celular novo', 6000, 1, 'media'],
    ['Controlador MIDI teclado', 600, 1, 'baixa'],
    ['Microfone AKG P5S', 300, 1, 'baixa'],
    ['Sofá', 2400, 2, 'media'],
    ['Mesa de jantar 6 lugares', 1500, 2, 'media'],
    ['Jogo de talheres', 600, 2, 'media'],
    ['Estante de livros nova', 300, 2, 'media'],
    ['Pilhas recarregáveis Elgin', 100, 2, 'media'],
    ['Carregador de pilhas Elgin', 100, 2, 'media'],
    ['Pelo menos 3 pares de tênis para o dia a dia', 2000, 3, 'alta'],
    ['Camisetas', 700, 3, 'alta'],
    ['Blusas de frio', 600, 3, 'alta'],
    ['Calças', 400, 3, 'alta'],
    ['Pelo menos 5 cuecas novas da Lupo', 300, 3, 'alta'],
    ['Mochila nova', 200, 3, 'alta'],
    ['Cadeira de computador', 700, 4, 'alta'],
    ['Mesa de computador', 700, 4, 'alta'],
    ['Fone QCY H3S', 400, 4, 'media'],
    ['Headset', 300, 4, 'media'],
    ['2x Suporte de monitor articulado', 250, 4, 'media'],
    ['Perfumes', 600, 5, 'baixa'],
    ['Bebidas (Whisky, Hidromel, Licor)', 400, 5, 'baixa'],
    ['Kit de produto de cabelo Italian Color', 400, 5, 'alta'],
    ['Livros', 300, 5, 'baixa'],
    ['Gadgets para livros', 200, 5, 'baixa']
  ]
};

// Faixas de preço da aba Tier. O item entra na primeira faixa cujo mínimo ele alcança,
// então mantenha da mais cara para a mais barata. Ao mudar um valor, ajuste o texto também.
const PRICE_TIERS = [
  { key: 'S', min: 1500, desc: 'R$ 1.500 ou mais. As âncoras do orçamento.', color: 'var(--t-s)' },
  { key: 'A', min: 500, desc: 'De R$ 500 a R$ 1.499.', color: 'var(--t-a)' },
  { key: 'B', min: 300, desc: 'De R$ 300 a R$ 499.', color: 'var(--t-b)' },
  { key: 'C', min: 0, desc: 'Abaixo de R$ 300.', color: 'var(--t-c)' }
];
