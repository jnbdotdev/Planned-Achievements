// Lista que aparece quando a página abre pela primeira vez, sem dados guardados
// no aparelho e sem JSON importado. Fica vazia de propósito: os itens de verdade
// vivem no aparelho de cada pessoa e no JSON exportado, fora do repositório.
// Se quiser uma lista de exemplo, preencha assim:
//   categories: ['Casa'],
//   items: [['Sofá', 2400, 0, 'media', 2027, 3]]
//   // [nome, preço, posição da categoria, urgência, ano, mês (opcional)]
const INITIAL_LIST = {
  categories: [],
  items: []
};

// Valores padrão da aba Ajustes. Cada pessoa muda os seus pela própria página;
// o que ela escolher vai junto no JSON exportado. Alterar aqui só muda o ponto
// de partida de quem ainda não mexeu nos ajustes.
const DEFAULT_SETTINGS = {
  // Ano sugerido para itens novos e para itens importados sem prazo.
  baseYear: 2027,

  // Itens com preço previsto abaixo deste valor viram "secundários": ficam fora
  // dos totais principais, para o plano não se misturar com compras pequenas.
  secondaryLimit: 100,

  // Faixas de preço dos itens principais, da mais cara para a mais barata.
  // A última começa sempre no limite dos secundários, por isso não tem mínimo.
  tiers: [
    { key: 'S', min: 3000 },
    { key: 'A', min: 1000 },
    { key: 'B', min: 500 },
    { key: 'C', min: null }
  ],

  // Rótulos e descrições da urgência (a chave interna não muda).
  urgency: {
    alta: { label: 'Alta', desc: 'Precisa sair logo.' },
    media: { label: 'Média', desc: 'Importante, mas pode esperar um pouco.' },
    baixa: { label: 'Baixa', desc: 'Sem pressa.' }
  },

  // Orçamento das compras. Tudo opcional: null quer dizer "não definido".
  budget: {
    // 'manual': um valor fixo por mês.
    // 'liquido': o líquido do mês (com extras) menos dívidas e parcelamentos, vezes `share`.
    // 'financas': a sobra do mês na aba Finanças (líquido + extras - todas as despesas), vezes `share`.
    source: 'manual',
    monthly: null,      // valor padrão de todo mês (modo manual)
    share: 100,         // % que vai para as compras (modos 'liquido' e 'financas')
    annual: null,       // teto do ano (cobre também os itens só com o ano)
    carryOver: false,   // sobra de um mês passa para o seguinte

    // Exceções por mês, ex.: { type: '13-2', month: '2027-12', value: 2600, auto: true }.
    // Os tipos ficam em EXC_PRESETS, no app.js. Com auto: true o valor acompanha o
    // cálculo feito a partir do salário; ao digitar outro valor, auto vira false.
    exceptions: []
  },

  // Quais compras ainda não feitas entram na agenda, no painel, nas finanças e nos
  // gráficos: 'aprovado', 'planejado' e 'adiado'. Compras feitas sempre entram.
  viewPending: ['aprovado', 'planejado', 'adiado'],

  // Guarda a lista no navegador deste aparelho (o JSON continua sendo o backup).
  storeLocally: true
};
