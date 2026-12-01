// Planned Achievements
// Tudo roda dentro desta função para nada vazar para o escopo global.
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Moeda e formato dos números vêm dos ajustes (menu ☰). Os formatadores são refeitos
  // em applyLocale() quando a pessoa troca; até lá, real no formato brasileiro.
  let LOC = { locale: 'pt-BR', currency: 'BRL', digits: 2, dec: ',', group: '.', sym: 'R$' };
  let fmtMoney, fmtNum, fmtCompact, pctFmt;
  function buildFormats() {
    const { locale, currency } = LOC;
    fmtMoney = new Intl.NumberFormat(locale, { style: 'currency', currency });
    LOC.digits = fmtMoney.resolvedOptions().maximumFractionDigits;
    fmtNum = new Intl.NumberFormat(locale, { minimumFractionDigits: LOC.digits, maximumFractionDigits: LOC.digits });
    fmtCompact = new Intl.NumberFormat(locale, { style: 'currency', currency, notation: 'compact', maximumFractionDigits: 1 });
    pctFmt = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    const parts = new Intl.NumberFormat(locale).formatToParts(12345.6);
    LOC.dec = (parts.find(p => p.type === 'decimal') || { value: ',' }).value;
    LOC.group = (parts.find(p => p.type === 'group') || { value: '' }).value;
    LOC.sym = (fmtMoney.formatToParts(0).find(p => p.type === 'currency') || { value: currency }).value;
  }
  buildFormats();
  // Com "ocultar valores" ligado, todo valor vira bolinhas; o símbolo continua para dar contexto.
  let hidden = false;
  const HIDDEN = '•••••';
  const money = v => hidden ? `${LOC.sym} ${HIDDEN}` : fmtMoney.format(v);
  const ex = v => fmtNum.format(v); // exemplo de valor nas mensagens, no formato escolhido

  // ── Idioma ──
  // t('chave', { nome: 'x' }) devolve o texto do idioma atual, trocando {nome} pelos valores.
  // Por enquanto só existe português; o seletor de idioma chega com a tradução (etapa 2).
  let LANG = 'pt';
  function t(key, vars) {
    const dict = (typeof I18N !== 'undefined' && (I18N[LANG] || I18N.pt)) || {};
    let s = dict[key] ?? (I18N.pt && I18N.pt[key]) ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? `{${k}}`));
    return s;
  }
  // Aplica as traduções nos textos fixos do index.html.
  function applyStaticText() {
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    ['placeholder', 'aria-label', 'title'].forEach(at => {
      const ds = 'i18n' + at.split('-').map(w => w[0].toUpperCase() + w.slice(1)).join('');
      document.querySelectorAll(`[data-i18n-${at}]`).forEach(el => el.setAttribute(at, t(el.dataset[ds])));
    });
  }
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = o => JSON.parse(JSON.stringify(o));
  const sum = list => list.reduce((s, i) => s + i.price, 0);
  const sumPaid = list => list.reduce((s, i) => s + (i.paid || 0), 0);
  const countLabel = n => n === 1 ? '1 item' : `${n} itens`;
  const $ = id => document.getElementById(id);

  // ─────────────────────────────────────────────────────────
  // Constantes
  // ─────────────────────────────────────────────────────────

  // Cores das categorias, na ordem em que cada categoria aparece pela primeira vez.
  const PALETTE = ['#4263EB', '#0CA678', '#F08C00', '#D6336C', '#7048E8', '#1098AD', '#E8590C', '#5C940D'];
  const URG_KEYS = ['alta', 'media', 'baixa'];
  const URG_COLOR = { alta: 'var(--u-alta)', media: 'var(--u-media)', baixa: 'var(--u-baixa)' };
  const URG_RANK = { alta: 0, media: 1, baixa: 2 };

  const STATUS = [
    { key: 'planejado', label: 'Planejado', color: 'var(--muted)' },
    { key: 'aprovado', label: 'Aprovado', color: 'var(--accent)' },
    { key: 'adiado', label: 'Adiado', color: 'var(--u-media)' },
    { key: 'comprado', label: 'Comprado', color: 'var(--u-baixa)' },
    { key: 'descartado', label: 'Descartado', color: 'var(--u-alta)' }
  ];
  const STATUS_MAP = Object.fromEntries(STATUS.map(s => [s.key, s]));
  const PENDING = new Set(['planejado', 'aprovado', 'adiado']); // ainda vão ser comprados
  const DEFAULT_STATUS_FILTER = ['planejado', 'aprovado', 'adiado', 'comprado'];
  // Filtro das visões (agenda, painel, finanças, despesas): quais pendentes contam.
  const PLAN_VIEW = ['aprovado', 'planejado', 'adiado'];
  const TABS_ALL = ['itens', 'agenda', 'painel', 'financas', 'despesas', 'ajustes'];
  // Moedas e formatos de número do menu. O símbolo e a posição dele saem do Intl:
  // dólar no formato brasileiro vira "US$ 1.234,56"; no americano, "$1,234.56".
  const CURRENCIES = [
    ['BRL', 'Real'], ['USD', 'Dólar americano'], ['EUR', 'Euro'], ['GBP', 'Libra esterlina'],
    ['CAD', 'Dólar canadense'], ['AUD', 'Dólar australiano'], ['MXN', 'Peso mexicano'], ['ARS', 'Peso argentino'],
    ['CLP', 'Peso chileno'], ['COP', 'Peso colombiano'], ['CNY', 'Yuan chinês'], ['JPY', 'Iene']
  ];
  const NUMBER_FORMATS = [
    ['pt-BR', 'Brasil'], ['pt-PT', 'Portugal'], ['en-US', 'Estados Unidos'], ['en-GB', 'Reino Unido'],
    ['es-ES', 'Espanha'], ['es-MX', 'México'], ['de-DE', 'Alemanha'], ['fr-FR', 'França'], ['zh-CN', 'China'], ['ja-JP', 'Japão']
  ];

  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MAX_TIERS = 6;

  // Formas de pagamento de um item. "À vista" é a ausência de parcelamento (payment: null).
  // firstOffset é o padrão de quando cai a 1ª parcela: 1 = mês seguinte à compra.
  const PAY_METHODS = [
    { key: 'cartao', label: 'Cartão de crédito', n: 10, firstOffset: 1 },
    { key: 'financiamento', label: 'Financiamento', n: 24, firstOffset: 1 },
    { key: 'carne', label: 'Carnê ou crediário', n: 10, firstOffset: 1 },
    { key: 'outro', label: 'Outro parcelamento', n: 6, firstOffset: 1 }
  ];
  const PAY_MAP = Object.fromEntries(PAY_METHODS.map(p => [p.key, p]));

  // Tipos de despesa da aba Finanças. `shape` decide quais campos o tipo usa:
  // mensal (todo mês, com início e fim opcionais), parcelas (N meses a partir de um)
  // e mes (um mês só).
  const FIN_KINDS = [
    { key: 'gasto', label: 'Gastos do dia a dia', one: 'Gasto do dia a dia', shape: 'dia', hint: 'Mercado, combustível, restaurante, farmácia. O que já saiu do bolso, com a data.' },
    { key: 'fixo', label: 'Custos fixos', one: 'Custo fixo', shape: 'mensal', hint: 'Aluguel, condomínio, escola, IPTU. Valor que não muda.' },
    { key: 'recorrente', label: 'Débitos recorrentes', one: 'Débito recorrente', shape: 'mensal', hint: 'Contas que se repetem: luz, internet, celular, academia, IPVA.' },
    { key: 'assinatura', label: 'Assinaturas', one: 'Assinatura', shape: 'mensal', hint: 'Streaming, apps, serviços. Mensais ou anuais.' },
    { key: 'parcelamento', label: 'Parcelamentos em andamento', one: 'Parcelamento', shape: 'parcelas', hint: 'Compras já feitas que ainda têm parcelas a pagar.' },
    { key: 'extra', label: 'Débitos extraordinários', one: 'Débito extraordinário', shape: 'mes', hint: 'IPVA, IPTU, matrícula, um conserto. Cai num mês só.' },
    { key: 'divida', label: 'Dívidas', one: 'Dívida', shape: 'mes', hint: 'Um valor a acertar num mês específico.' }
  ];
  const FIN_MAP = Object.fromEntries(FIN_KINDS.map(k => [k.key, k]));

  // Categorias de despesa que já vêm prontas. A pessoa pode renomear, apagar e criar outras.
  const CAT_COLORS = ['#4263EB', '#0CA678', '#F08C00', '#D6336C', '#7048E8', '#1098AD', '#E8590C', '#5C940D', '#AE3EC9', '#1C7ED6', '#C2255C', '#868E96'];
  const DEFAULT_EXP_CATS = [
    ['moradia', 'Moradia'], ['contas', 'Contas da casa'], ['mercado', 'Mercado'], ['refeicoes', 'Refeições fora'],
    ['transporte', 'Transporte'], ['saude', 'Saúde'], ['educacao', 'Educação'], ['lazer', 'Lazer'],
    ['assinaturas', 'Assinaturas'], ['compras', 'Compras'], ['dividas', 'Dívidas e empréstimos'], ['outros', 'Outros']
  ].map(([id, name], i) => ({ id: 'cat-' + id, name, color: CAT_COLORS[i % CAT_COLORS.length] }));
  // Sugestão de categoria quando a despesa é criada (ou migrada de uma versão sem categorias).
  const KIND_CAT = { assinatura: 'cat-assinaturas', divida: 'cat-dividas', parcelamento: 'cat-compras' };

  // Exceções do orçamento. As que têm `calc` recebem B (salário bruto, ou o líquido
  // se o bruto não foi informado) e r (líquido ÷ bruto). Usar a proporção do próprio
  // holerite evita manter tabela de INSS e IR, que muda todo ano; o preço disso é
  // ser uma estimativa, e por isso a pessoa sempre pode trocar o valor.
  const EXC_PRESETS = {
    '13-1': { label: '13º salário, 1ª parcela', month: 11, mode: 'soma', calc: (B) => B * 0.5,
      note: 'Metade do bruto. A 1ª parcela não tem desconto.' },
    '13-2': { label: '13º salário, 2ª parcela', month: 12, mode: 'soma', calc: (B, r) => Math.max(B * r - B * 0.5, 0),
      note: 'O restante, já com INSS e IR, estimado pela proporção entre o seu líquido e o seu bruto.' },
    'ferias': { label: 'Férias (terço adicional)', month: null, mode: 'soma', calc: (B, r) => B / 3 * r,
      note: 'O salário dos dias de férias só é adiantado; o dinheiro extra de verdade é o terço.' },
    'abono': { label: 'Venda de 10 dias de férias', month: null, mode: 'soma', calc: (B) => B * 4 / 9,
      note: '10 dias de salário mais o terço sobre eles. Não tem desconto de INSS nem de IR.' },
    'plr': { label: 'PLR ou bônus', month: null, mode: 'soma', calc: null, note: '' },
    'ir': { label: 'Restituição do IR', month: null, mode: 'soma', calc: null, note: '' },
    'extra': { label: 'Outro valor extra', month: null, mode: 'soma', calc: null, note: '' },
    'fixo': { label: 'Orçamento fixo do mês', month: null, mode: 'define', calc: null,
      note: 'Substitui o orçamento normal deste mês.' }
  };
  const EXC_ORDER = ['13-1', '13-2', 'ferias', 'abono', 'plr', 'ir', 'extra', 'fixo'];
  const STORE_KEY = 'planned-achievements:v2';
  const EXPORT_KEY = 'planned-achievements:lastExport';

  // ─────────────────────────────────────────────────────────
  // Números digitados
  // ─────────────────────────────────────────────────────────

  // Aceita 1500, 1.500, 1500,50 e 1.500,50. Com ponto e sem vírgula, só trata como
  // milhar se o formato for de milhar mesmo (1.500); senão é decimal (1500.5).
  // Lê um valor digitado ou colado no formato escolhido (1.234,56 ou 1,234.56 ou 1 234,56).
  // Se só aparecer o outro separador, tenta entender: "1,99" vira 1,99 mesmo no formato
  // americano, a não ser que pareça milhar ("1,500").
  function parsePrice(s) {
    s = String(s ?? '').replace(/[^\d.,-]/g, '');
    if (!s) return NaN;
    const dec = LOC.dec, other = dec === ',' ? '.' : ',';
    if (s.includes(dec)) s = s.split(other).join('').replace(dec, '.');
    else if (new RegExp(`^-?\\d{1,3}(\\${other}\\d{3})+$`).test(s)) s = s.split(other).join('');
    else if (other === ',') s = s.replace(',', '.');
    return Number(s);
  }
  // Campo de dinheiro: "6.000,00". Campo de porcentagem: "1,99".
  const priceToInput = v => (v === null || v === undefined || v === '') ? '' : fmtNum.format(v);
  const pctToInput = v => (v === null || v === undefined || v === '') ? '' : String(v).replace('.', LOC.dec);

  // Máscara dos campos de dinheiro: os dígitos entram pela direita, como numa
  // maquininha. Digitar 1, 5, 0, 0 dá 0,01 → 0,15 → 1,50 → 15,00. Aplicar a máscara
  // num valor já formatado não muda nada, então colar "1.500,00" também funciona.
  function maskMoney(el) {
    const neg = el.value.includes('-'); // só o saldo aceita negativo; os outros campos recusam na validação
    const digits = el.value.replace(/\D/g, '').replace(/^0+/, '');
    if (!digits) { el.value = neg ? '-' : ''; return; }
    const k = LOC.digits; // casas decimais da moeda (iene e peso chileno não têm)
    const d = digits.padStart(k + 1, '0');
    const int = Number(d.slice(0, d.length - k)).toLocaleString(LOC.locale);
    el.value = (neg ? '-' : '') + (k ? `${int}${LOC.dec}${d.slice(-k)}` : int);
  }
  // Na fase de captura, para a máscara rodar antes de qualquer outro tratamento do campo.
  document.addEventListener('input', e => { if (e.target.matches && e.target.matches('.money input')) maskMoney(e.target); }, true);
  document.addEventListener('paste', e => {
    const el = e.target;
    if (!el.matches || !el.matches('.money input')) return;
    const n = parsePrice((e.clipboardData || window.clipboardData).getData('text'));
    if (!isFinite(n)) return;
    e.preventDefault();
    el.value = priceToInput(n);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, true);
  const toNum = raw => { const n = parsePrice(raw); return raw !== undefined && raw !== null && String(raw).trim() && isFinite(n) ? n : null; };
  const optMoney = raw => { const n = toNum(raw); return n !== null && n >= 0 ? n : null; };
  const round2 = v => Math.round(v * 100) / 100;

  // Meses como 'AAAA-MM'. Comparar essas strings já dá a ordem certa.
  const monthKey = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
  const isMonthKey = k => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(k || ''));
  const splitKey = k => ({ y: Number(k.slice(0, 4)), m: Number(k.slice(5, 7)) });
  function addMonths(y, m, k) {
    const t = y * 12 + (m - 1) + k;
    return { y: Math.floor(t / 12), m: (t % 12) + 1 };
  }
  const keyPlus = (key, k) => { const { y, m } = splitKey(key); const r = addMonths(y, m, k); return monthKey(r.y, r.m); };
  const keyLabel = key => { const { y, m } = splitKey(key); return `${MONTHS_SHORT[m - 1]} ${y}`; };

  // Taxa mensal em fração. Ao ano vira ao mês pela equivalência composta.
  const monthlyRate = p => {
    const r = (p && p.rate) ? p.rate / 100 : 0;
    return p && p.rateUnit === 'aa' ? Math.pow(1 + r, 1 / 12) - 1 : r;
  };
  // Parcela fixa (tabela Price). Sem juros, é só a divisão.
  function installment(pv, n, i) {
    if (n <= 0) return 0;
    if (!i) return round2(pv / n);
    return round2(pv * i / (1 - Math.pow(1 + i, -n)));
  }

  // ─────────────────────────────────────────────────────────
  // Ajustes: valores padrão vêm de data.js e são validados aqui
  // ─────────────────────────────────────────────────────────

  // Retorna { settings, errors }. Um bloco inválido volta para o padrão e gera um aviso.
  function sanitizeSettings(raw) {
    const d = clone(DEFAULT_SETTINGS);
    const errors = [];
    if (!raw || typeof raw !== 'object') return { settings: d, errors };
    const out = clone(d);

    if (Array.isArray(raw.viewPending)) out.viewPending = PLAN_VIEW.filter(k => raw.viewPending.includes(k));
    if (['auto', 'light', 'dark'].includes(raw.theme)) out.theme = raw.theme;
    if (CURRENCIES.some(c => c[0] === raw.currency)) out.currency = raw.currency;
    if (NUMBER_FORMATS.some(f => f[0] === raw.numberFormat)) out.numberFormat = raw.numberFormat;
    if (['normal', 'grande', 'maior'].includes(raw.textSize)) out.textSize = raw.textSize;
    if (['confortavel', 'compacta'].includes(raw.density)) out.density = raw.density;
    if (raw.hideValues !== undefined) out.hideValues = !!raw.hideValues;
    const msd = Number(raw.monthStartDay);
    if (Number.isInteger(msd) && msd >= 1 && msd <= 28) out.monthStartDay = msd;
    if ([6, 12, 24].includes(Number(raw.agendaMonths))) out.agendaMonths = Number(raw.agendaMonths);
    const cd = Number(raw.closeDays);
    if (Number.isInteger(cd) && cd >= 0 && cd <= 20) out.closeDays = cd;
    if (TABS_ALL.includes(raw.startTab)) out.startTab = raw.startTab;
    if ([0, 7, 15, 30].includes(Number(raw.backupReminderDays))) out.backupReminderDays = Number(raw.backupReminderDays);
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(raw.lastBackupAt || ''))) out.lastBackupAt = raw.lastBackupAt;
    const y = Number(raw.baseYear);
    if (raw.baseYear !== undefined) {
      if (Number.isInteger(y) && y >= 2000 && y <= 2100) out.baseYear = y; else errors.push('ano base');
    }
    if (raw.secondaryLimit !== undefined) {
      const v = Number(raw.secondaryLimit);
      if (isFinite(v) && v >= 0) out.secondaryLimit = v; else errors.push('limite dos secundários');
    }
    if (raw.tiers !== undefined) {
      const msg = validateTiers(raw.tiers, out.secondaryLimit);
      if (!msg) out.tiers = raw.tiers.map((t, i, a) => ({ key: String(t.key).trim(), min: i === a.length - 1 ? null : Number(t.min) }));
      else errors.push('faixas de preço');
    }
    if (raw.urgency && typeof raw.urgency === 'object') {
      URG_KEYS.forEach(k => {
        const u = raw.urgency[k];
        if (u && String(u.label || '').trim()) out.urgency[k] = { label: String(u.label).trim().slice(0, 24), desc: String(u.desc || '').trim().slice(0, 140) };
      });
    }
    if (raw.budget && typeof raw.budget === 'object') {
      const b = raw.budget;
      const num = v => (v === null || v === undefined || v === '') ? null : (isFinite(Number(v)) && Number(v) >= 0 ? Number(v) : undefined);
      const m = num(b.monthly), a = num(b.annual);
      if (m !== undefined) out.budget.monthly = m; else errors.push('orçamento mensal');
      if (a !== undefined) out.budget.annual = a; else errors.push('orçamento anual');
      out.budget.carryOver = !!b.carryOver;
      out.budget.source = ['financas', 'liquido'].includes(b.source) ? b.source : 'manual';
      const sh = Number(b.share);
      out.budget.share = b.share !== undefined && isFinite(sh) && sh >= 0 && sh <= 100 ? sh : 100;
      out.budget.exceptions = [];
      // Versão 2 guardava { '2027-12': 2500 }: cada uma vira uma exceção que define o mês.
      if (b.overrides && typeof b.overrides === 'object' && !Array.isArray(b.overrides)) {
        Object.entries(b.overrides).forEach(([k, v]) => {
          if (isMonthKey(k) && num(v) !== undefined && num(v) !== null) out.budget.exceptions.push({ id: uid(), type: 'fixo', month: k, value: Number(v), auto: false });
        });
      }
      if (Array.isArray(b.exceptions)) b.exceptions.forEach(e => { const x = cleanException(e); if (x) out.budget.exceptions.push(x); });
    }
    if (raw.storeLocally !== undefined) out.storeLocally = !!raw.storeLocally;
    return { settings: out, errors };
  }

  function cleanException(e) {
    if (!e || typeof e !== 'object' || !isMonthKey(e.month)) return null;
    const type = EXC_PRESETS[e.type] ? e.type : 'extra';
    const v = Number(e.value);
    const value = e.value !== null && e.value !== undefined && isFinite(v) && v >= 0 ? v : null;
    const auto = !!e.auto && !!EXC_PRESETS[type].calc;
    if (value === null && !auto) return null;
    return { id: e.id ? String(e.id) : uid(), type, month: e.month, value, auto };
  }

  // null quando estiver tudo certo; senão, a frase do erro.
  function validateTiers(tiers, limit) {
    if (!Array.isArray(tiers) || tiers.length < 2) return 'Use pelo menos duas faixas.';
    if (tiers.length > MAX_TIERS) return `Use no máximo ${MAX_TIERS} faixas.`;
    const keys = tiers.map(t => String(t && t.key || '').trim());
    if (keys.some(k => !k)) return 'Toda faixa precisa de um nome.';
    if (keys.some(k => k.length > 12)) return 'Use nomes curtos, de até 12 letras.';
    if (new Set(keys.map(k => k.toLowerCase())).size !== keys.length) return 'Duas faixas estão com o mesmo nome.';
    const mins = tiers.slice(0, -1).map(t => (t_isBlank(t.min) || t.min === '') ? NaN : Number(t.min));
    if (mins.some(m => !isFinite(m))) return 'Preencha o valor inicial de cada faixa.';
    for (let i = 0; i < mins.length; i++) {
      if (mins[i] <= limit) return `Cada faixa precisa começar acima do limite dos secundários (${money(limit)}).`;
      if (i > 0 && mins[i] >= mins[i - 1]) return 'As faixas precisam ir da mais cara para a mais barata, sem valores repetidos.';
    }
    return null;
  }
  function t_isBlank(v) { return v === null || v === undefined || Number.isNaN(v); }

  // ─────────────────────────────────────────────────────────
  // Estado
  // ─────────────────────────────────────────────────────────

  const seed = () => ({
    categories: [...INITIAL_LIST.categories],
    settings: clone(DEFAULT_SETTINGS),
    items: INITIAL_LIST.items.map(([name, price, c, urgency, year, month]) => ({
      id: uid(), name, price, category: INITIAL_LIST.categories[c], urgency,
      year: year || DEFAULT_SETTINGS.baseYear, month: month || null, half: null,
      status: 'planejado', paid: null, paidAt: null, keepMain: false, payment: null
    }))
  });

  // payFrequency: 'mensal' (cai tudo numa quinzena, a payHalf) ou 'quinzenal' (netHalves[0]
  // na 1ª, netHalves[1] na 2ª). netSalary fica sempre com o total do mês.
  // banks/cards: contas e cartões. paid: { idDaConta: 'AAAA-MM-DD' } com a data do pagamento.
  // cleared: { origem: 'AAAA-MM' } até onde as contas arquivadas já foram excluídas.
  // billsFrom: mês em que o acompanhamento de contas começou. cleanup: o aviso de exclusão.
  const blankFinance = () => ({
    grossSalary: null, netSalary: null, payFrequency: 'mensal', payHalf: 2, netHalves: [null, null], entries: [],
    banks: [], cards: [], paid: {}, cleared: {}, billsFrom: null, cleanup: { snoozeUntil: null, never: false },
    categories: DEFAULT_EXP_CATS.map(c => ({ ...c })),
    balance: { byBank: {}, other: null, updatedAt: null },
    overrides: {} // { 'AAAA-MM': { idDaDespesa: valorSóNesteMês } }
  });
  let state = seed();
  state.finance = blankFinance();
  let tab = 'itens';
  let view = 'lista';
  let dirty = false;        // há mudança sem backup (JSON exportado)?
  let shownTotal = 0;
  const collapsed = new Set(); // chaves dos blocos fechados
  const ST = () => state.settings;

  // ─────────────────────────────────────────────────────────
  // Regras de negócio
  // ─────────────────────────────────────────────────────────

  const isSecondary = i => i.price < ST().secondaryLimit && !i.keepMain;
  const tierOf = i => {
    if (isSecondary(i)) return null;
    const t = ST().tiers;
    return t.find(x => x.min === null || i.price >= x.min) || t[t.length - 1];
  };
  // Cor da faixa pela posição: a mais cara é a mais forte.
  const tierColor = idx => {
    const n = ST().tiers.length;
    const pct = n === 1 ? 100 : Math.round(100 - (idx / (n - 1)) * 70);
    return `color-mix(in srgb, var(--accent) ${pct}%, var(--surface))`;
  };
  const tierIndex = t => ST().tiers.indexOf(t);
  const tierLow = idx => { const t = ST().tiers; return idx === t.length - 1 ? ST().secondaryLimit : t[idx].min; };
  function tierDesc(idx) {
    const low = tierLow(idx);
    if (idx === 0) return `${money(low)} ou mais.`;
    return `De ${money(low)} a menos de ${money(ST().tiers[idx - 1].min)}.`;
  }
  const secondaryDesc = () => `Abaixo de ${money(ST().secondaryLimit)}. Ficam fora dos totais principais.`;
  const urgLabel = k => (ST().urgency[k] || ST().urgency.media).label;
  const urgDesc = k => (ST().urgency[k] || ST().urgency.media).desc;

  // Prazo: ano obrigatório, mês e quinzena opcionais.
  const prazoKey = i => i.year * 1000 + (i.month || 13) * 10 + (i.half || 3);
  function prazoLabel(i, long = false) {
    if (!i.month) return String(i.year);
    const m = long ? `${MONTHS[i.month - 1]} de ${i.year}` : `${MONTHS_SHORT[i.month - 1]} ${i.year}`;
    return i.half ? `${m} · ${i.half}ª quinz.` : m;
  }
  function prazoEnd(i) {
    if (!i.month) return new Date(i.year, 11, 31, 23, 59, 59);
    if (i.half === 1) return new Date(i.year, i.month - 1, 15, 23, 59, 59);
    return new Date(i.year, i.month, 0, 23, 59, 59); // último dia do mês
  }
  const isOverdue = i => PENDING.has(i.status) && prazoEnd(i) < new Date();
  // Comprado sempre conta: o dinheiro já saiu. Pendente conta se o status estiver
  // marcado no filtro "Considerar" (só aprovados, aprovados e planejados...).
  const viewing = i => PENDING.has(i.status) && ST().viewPending.includes(i.status);
  const considered = i => i.status === 'comprado' || viewing(i);
  const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

  // ── Exceções do orçamento ──
  function excCalc(type) {
    const p = EXC_PRESETS[type];
    const f = state.finance;
    if (!p || !p.calc) return null;
    const net = netMonthly();
    const B = f.grossSalary !== null ? f.grossSalary : net;
    if (B === null) return null;
    const r = f.grossSalary && net !== null ? net / f.grossSalary : 1;
    return round2(p.calc(B, r));
  }
  const excValue = e => (e.auto && excCalc(e.type) !== null ? excCalc(e.type) : (e.value || 0));
  const excIn = key => ST().budget.exceptions.filter(e => e.month === key);

  // ── Finanças: quanto entra e sai em cada mês ──
  function netMonthly(f = state.finance) {
    if (f.payFrequency === 'quinzenal') {
      const [a, b] = f.netHalves;
      return a === null && b === null ? null : round2((a || 0) + (b || 0));
    }
    return f.netSalary;
  }
  // Quanto do líquido cai em cada quinzena: [1ª, 2ª].
  function netHalves(f = state.finance) {
    if (f.payFrequency === 'quinzenal') return [f.netHalves[0] || 0, f.netHalves[1] || 0];
    const n = f.netSalary || 0;
    return f.payHalf === 1 ? [n, 0] : [0, n];
  }

  const monthsBetween = (a, b) => { const x = splitKey(a), z = splitKey(b); return (z.y * 12 + z.m) - (x.y * 12 + x.m); };
  // Um valor pago a partir de `start`, à vista (n = 1) ou em n parcelas com juros ao mês.
  function scheduled(start, total, n, rate, key) {
    const idx = monthsBetween(start, key);
    if (!n || n <= 1) return idx === 0 ? total : 0;
    return idx >= 0 && idx < n ? installment(total, n, (rate || 0) / 100) : 0;
  }

  // Quanto uma despesa tira do bolso num mês. Um ajuste daquele mês (overrides) vale só
  // para ele: os outros meses continuam com o valor normal da despesa.
  //
  // Mês financeiro: com o início no dia S (ajuste do menu), o "mês" K vai do dia S de K até
  // a véspera do dia S de K+1. Uma conta que vence antes do dia S pertence ao mês anterior.
  // Com S = 1, mês financeiro e mês do calendário são a mesma coisa.
  function entryAmountIn(e, key) {
    const base = cycleBase(e, key);
    if (!base) return 0;
    const o = state.finance.overrides[key];
    return o && o[e.id] !== undefined ? o[e.id] : base;
  }
  const isAdjusted = (e, key) => { const o = state.finance.overrides[key]; return !!(o && o[e.id] !== undefined && cycleBase(e, key)); };
  const startDay = () => ST().monthStartDay || 1;
  // Dia do mês em que a conta vence: o do cartão, o da compra, o da quinzena ou, sem
  // quinzena, o próprio início do mês financeiro (assim ela fica no mês em que foi lançada).
  function entryDay(e, calKey) {
    const { y, m } = splitKey(calKey);
    const c = cardById(e.cardId);
    if (c) return Math.min(c.dueDay, lastDay(y, m));
    if (FIN_MAP[e.kind].shape === 'dia') return Number(e.date.slice(8, 10));
    if (e.half === 1) return 15;
    if (e.half === 2) return lastDay(y, m);
    return startDay();
  }
  function cycleBase(e, key) {
    const S = startDay();
    if (S === 1) return baseAmountIn(e, key);
    const next = keyPlus(key, 1);
    return round2((entryDay(e, key) >= S ? baseAmountIn(e, key) : 0) + (entryDay(e, next) < S ? baseAmountIn(e, next) : 0));
  }
  // Valor de um mês do calendário (contas a pagar, faturas e projeção do saldo trabalham com
  // datas reais). O ajuste do mês financeiro em que a conta cai continua valendo.
  function calAmountIn(e, calKey) {
    const base = baseAmountIn(e, calKey);
    if (!base) return 0;
    const cyc = entryDay(e, calKey) >= startDay() ? calKey : keyPlus(calKey, -1);
    const o = state.finance.overrides[cyc];
    return o && o[e.id] !== undefined ? o[e.id] : base;
  }
  const cycleOfDate = iso => (Number(iso.slice(8, 10)) >= startDay() ? iso.slice(0, 7) : keyPlus(iso.slice(0, 7), -1));
  const cycleStartISO = key => { const { y, m } = splitKey(key); return `${key}-${String(Math.min(startDay(), lastDay(y, m))).padStart(2, '0')}`; };
  // "5/mar a 4/abr", para mostrar ao lado do nome do mês quando o início não é o dia 1.
  function cycleRange(key) {
    if (startDay() === 1) return '';
    const a = cycleStartISO(key), z = addDaysISO(cycleStartISO(keyPlus(key, 1)), -1);
    const lab = iso => `${Number(iso.slice(8, 10))}/${MONTHS_SHORT[Number(iso.slice(5, 7)) - 1]}`;
    return `${lab(a)} a ${lab(z)}`;
  }
  // Mês financeiro em que um pagamento de compra do plano cai.
  function flowCycle(fl) {
    if (!fl.key || startDay() === 1) return fl.key;
    const i = fl.item;
    const { y, m } = splitKey(fl.key);
    const c = i.payment && cardById(i.payment.cardId);
    let d;
    if (fl.parcel && c) d = Math.min(c.dueDay, lastDay(y, m));
    else if (fl.first && fl.bought && i.paidAt) d = Number(i.paidAt.slice(8, 10));
    else d = i.half === 1 ? 15 : i.half === 2 ? lastDay(y, m) : startDay();
    return d >= startDay() ? fl.key : keyPlus(fl.key, -1);
  }
  // Mês financeiro do prazo de um item pendente (para agrupar na agenda).
  function itemCycle(i) {
    const k = monthKey(i.year, i.month);
    if (startDay() === 1) return k;
    const { y, m } = splitKey(k);
    const d = i.half === 1 ? 15 : i.half === 2 ? lastDay(y, m) : startDay();
    return d >= startDay() ? k : keyPlus(k, -1);
  }
  function baseAmountIn(e, key) {
    const shape = FIN_MAP[e.kind].shape;
    if (shape === 'dia') return chargeKey(e) === key ? e.amount : 0;
    if (shape === 'mes') return scheduled(e.month, e.amount, e.n, e.rate, key);
    if (shape === 'parcelas') return e.start <= key && key <= keyPlus(e.start, e.count - 1) ? e.amount : 0;
    if (e.freq === 'anual') {
      // A parcela de um ano pode cair no começo do seguinte (dezembro em 3×), então
      // olha também os anos anteriores que ainda podem ter parcela aqui.
      const { y } = splitKey(key);
      let total = 0;
      for (let yy = y - Math.ceil((e.n || 1) / 12); yy <= y; yy++) {
        const first = monthKey(yy, e.payMonth);
        if (e.start && first < e.start) continue;
        if (e.end && first > e.end) continue;
        total += scheduled(first, e.amount, e.n, e.rate, key);
      }
      return total;
    }
    return (!e.start || e.start <= key) && (!e.end || key <= e.end) ? e.amount : 0;
  }
  const entryYear = (e, y) => { let t = 0; for (let m = 1; m <= 12; m++) t += entryAmountIn(e, monthKey(y, m)); return round2(t); };
  // Custo total de um pagamento com juros (para mostrar quanto de juros a despesa tem).
  const entryInterest = e => (e.n > 1 && e.rate ? Math.max(round2(installment(e.amount, e.n, e.rate / 100) * e.n - e.amount), 0) : 0);

  function financeMonth(y, m) {
    const key = monthKey(y, m);
    const f = state.finance;
    const byKind = {};
    FIN_KINDS.forEach(k => { byKind[k.key] = 0; });
    f.entries.forEach(e => { byKind[e.kind] += entryAmountIn(e, key); });
    const out = round2(Object.values(byKind).reduce((a, b) => a + b, 0));
    const extras = excIn(key).filter(e => EXC_PRESETS[e.type].mode === 'soma').reduce((a, e) => a + excValue(e), 0);
    const net = netMonthly();
    const income = net !== null ? net + extras : (extras || null);
    return { key, net, halves: netHalves(), extras, income, out, byKind, balance: income === null ? null : round2(income - out) };
  }

  // ── Bancos, cartões e contas a pagar ──
  const cardById = id => (id && state.finance.cards.find(c => c.id === id)) || null;
  const bankById = id => (id && state.finance.banks.find(b => b.id === id)) || null;
  const cardName = c => { const b = bankById(c.bankId); return b ? `${c.name} (${b.name})` : c.name; };
  const halfOfDay = d => (d <= 15 ? 1 : 2);
  // Quinzena em que uma despesa vence: a do vencimento do cartão, se tiver, senão a escolhida.
  const entryHalf = e => {
    const c = cardById(e.cardId);
    if (c) return halfOfDay(c.dueDay);
    if (FIN_MAP[e.kind].shape === 'dia') return halfOfDay(Number(e.date.slice(8, 10)));
    return e.half || null;
  };
  // A fatura fecha 7 dias antes do vencimento: o que foi comprado até o fechamento entra
  // na fatura do mês; depois disso, na do mês seguinte.
  // Dias entre o fechamento e o vencimento: o do cartão, se definido; senão, o padrão do menu.
  const closeDaysOf = c => (c && c.closeDays !== null && c.closeDays !== undefined ? c.closeDays : ST().closeDays);
  function cardChargeKey(c, dateISO) {
    const k = dateISO.slice(0, 7);
    const closing = addDaysISO(dueISO(k, { day: c.dueDay }), -closeDaysOf(c));
    return dateISO <= closing ? k : keyPlus(k, 1);
  }
  // Mês em que um gasto do dia a dia pesa: o da fatura, no cartão; senão, o da data.
  const chargeKey = e => { const c = cardById(e.cardId); return c ? cardChargeKey(c, e.date) : e.date.slice(0, 7); };
  const lastDay = (y, m) => new Date(y, m, 0).getDate();
  // Vencimento num mês: o dia do cartão; sem cartão, dia 15 para a 1ª quinzena e o
  // último dia do mês para a 2ª ou quando a quinzena não foi definida.
  function dueISO(key, { day = null, half = null } = {}) {
    const { y, m } = splitKey(key);
    const d = day ? Math.min(day, lastDay(y, m)) : half === 1 ? 15 : lastDay(y, m);
    return `${key}-${String(d).padStart(2, '0')}`;
  }
  const todayKey = () => todayISO().slice(0, 7);
  const addDaysISO = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
  const daysBetween = (a, b) => Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5);
  const dateBR = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

  // "3/10" para o que é parcelado.
  function parcelNote(e, key) {
    const shape = FIN_MAP[e.kind].shape;
    if (shape === 'parcelas') return `${monthsBetween(e.start, key) + 1}/${e.count}`;
    if (shape === 'mes' && e.n > 1) return `${monthsBetween(e.month, key) + 1}/${e.n}`;
    if (e.freq === 'anual' && e.n > 1) {
      const { y } = splitKey(key);
      for (let yy = y - Math.ceil(e.n / 12); yy <= y; yy++) {
        const idx = monthsBetween(monthKey(yy, e.payMonth), key);
        if (idx >= 0 && idx < e.n) return `${idx + 1}/${e.n}`;
      }
    }
    return '';
  }

  // Contas acompanhadas: a fatura de cada cartão (tudo o que está vinculado a ele no mês)
  // e, fora de cartão, parcelamentos, dívidas, extraordinários e despesas anuais. Contas
  // mensais fora de cartão (aluguel, luz) ficam só no orçamento, sem marcar pagamento.
  const tracked = e => !cardById(e.cardId) && FIN_MAP[e.kind].shape !== 'dia' && (FIN_MAP[e.kind].shape !== 'mensal' || e.freq === 'anual');
  // Conta recorrente sem início definido só vira cobrança a partir do mês em que foi
  // cadastrada; sem isso, uma assinatura nova já nasceria com a fatura passada atrasada.
  const billable = (e, due) => !(e.since && FIN_MAP[e.kind].shape === 'mensal' && !e.start && due < e.since);
  function cardLines(c, key) {
    const lines = [];
    const due = dueISO(key, { day: c.dueDay });
    state.finance.entries.filter(e => e.cardId === c.id && billable(e, due)).forEach(e => {
      const v = calAmountIn(e, key);
      if (v) lines.push({ name: e.name, amount: v, note: parcelNote(e, key) });
    });
    // Fatura é conta de verdade: só entra o que já foi comprado.
    state.items.filter(i => i.payment && i.payment.cardId === c.id && i.status === 'comprado').forEach(i => {
      itemFlows(i).filter(fl => fl.key === key && fl.parcel).forEach(fl => lines.push({ name: i.name, amount: fl.amount, note: `${fl.parcel}/${i.payment.n}`, plan: true }));
    });
    return lines;
  }
  function billsFor(key) {
    const f = state.finance;
    const out = [];
    f.cards.forEach(c => {
      const lines = cardLines(c, key);
      if (lines.length) out.push({ id: `card:${c.id}:${key}`, src: 'card:' + c.id, key, kind: 'fatura', title: `Fatura ${cardName(c)}`, due: dueISO(key, { day: c.dueDay }), amount: round2(lines.reduce((a, l) => a + l.amount, 0)), lines, note: '' });
    });
    // Parcela de compra feita fora do cartão (carnê, financiamento) também é conta a pagar.
    state.items.filter(i => i.status === 'comprado' && i.payment && !cardById(i.payment.cardId)).forEach(i => {
      itemFlows(i).filter(fl => fl.key === key && fl.parcel && !fl.first).forEach(fl => out.push({
        id: `item:${i.id}:${key}`, src: 'item:' + i.id, key, kind: 'compra', title: i.name,
        due: dueISO(key, { half: i.half || null }), amount: fl.amount, lines: [], note: `${fl.parcel}/${i.payment.n}`
      }));
    });
    f.entries.filter(e => tracked(e) && billable(e, dueISO(key, { half: e.half }))).forEach(e => {
      const v = calAmountIn(e, key);
      if (v) out.push({ id: `${e.id}:${key}`, src: e.id, key, kind: e.kind, title: e.name, due: dueISO(key, { half: e.half }), amount: round2(v), lines: [], note: parcelNote(e, key) });
    });
    return out;
  }
  // Do mês em que o acompanhamento começou até o mês que vem. Contas antes de `billsFrom`
  // não aparecem: sem isso, uma assinatura antiga no cartão viraria dezenas de faturas atrasadas.
  function allBills() {
    const f = state.finance;
    const today = todayISO();
    const to = keyPlus(todayKey(), 1);
    const list = [];
    for (let k = f.billsFrom || todayKey(); k <= to; k = keyPlus(k, 1)) list.push(...billsFor(k));
    return list.filter(b => !(f.cleared[b.src] && b.key <= f.cleared[b.src])).map(b => {
      const paidAt = f.paid[b.id] || null;
      const past = b.due < today;
      b.paidAt = paidAt;
      b.status = paidAt ? (past ? 'arquivada' : 'paga') : (past ? 'atrasada' : 'aberta');
      b.archivedAt = b.status === 'arquivada' ? (paidAt > b.due ? paidAt : b.due) : null;
      return b;
    });
  }

  // Arquivadas há mais de um mês. Cada origem (um cartão, uma dívida) anda em ordem e para
  // na primeira conta que não pode sair: se a de janeiro ainda está atrasada, a de fevereiro
  // espera. Assim a linha de corte (`cleared`) nunca esconde uma conta pendente.
  function cleanable() {
    const limit = addDaysISO(todayISO(), -30);
    const bySrc = {};
    allBills().forEach(b => { (bySrc[b.src] = bySrc[b.src] || []).push(b); });
    const out = [];
    Object.values(bySrc).forEach(list => {
      list.sort((a, z) => a.key.localeCompare(z.key));
      for (const b of list) { if (b.status === 'arquivada' && b.archivedAt <= limit) out.push(b); else break; }
    });
    return out;
  }
  function entryLastKey(e) {
    const shape = FIN_MAP[e.kind].shape;
    if (shape === 'dia') return null; // gastos são histórico: ficam para os gráficos
    if (shape === 'mes') return keyPlus(e.month, (e.n || 1) - 1);
    if (shape === 'parcelas') return keyPlus(e.start, e.count - 1);
    if (e.freq !== 'anual') return e.end || null;
    return null; // anual repete; sai só se a pessoa excluir
  }
  function runCleanup() {
    const f = state.finance;
    const list = cleanable();
    list.forEach(b => {
      delete f.paid[b.id];
      if (!f.cleared[b.src] || f.cleared[b.src] < b.key) f.cleared[b.src] = b.key;
    });
    // Despesas com fim, já pagas e arquivadas por inteiro, saem da lista de vez.
    const before = f.entries.length;
    f.entries = f.entries.filter(e => {
      const last = entryLastKey(e);
      if (!last) return true;
      const cut = cardById(e.cardId) ? f.cleared['card:' + e.cardId] : f.cleared[e.id];
      return !(cut && last <= cut);
    });
    return { bills: list.length, entries: before - f.entries.length };
  }

  // ── Quinzenas: o que entra e sai em cada metade do mês ──
  // A 1ª quinzena começa com o que sobrou do mês anterior: quem recebe no fim do mês
  // paga as contas do dia 10 com esse dinheiro. `res` é o resultado do próprio mês, sem
  // essa sobra. Sem quinzena definida, a conta só pesa no fim do mês.
  function quinzenaMonth(y, m, carry = 0) {
    const key = monthKey(y, m);
    const f = state.finance;
    const fm = financeMonth(y, m);
    const [in1, in2] = netHalves();
    const extrasHalf = f.payFrequency === 'quinzenal' ? 2 : f.payHalf;
    const out = { 1: 0, 2: 0, 0: 0 };
    f.entries.forEach(e => { const v = entryAmountIn(e, key); if (v) out[entryHalf(e) || 0] += v; });
    const plan = { 1: 0, 2: 0, 0: 0 };
    state.items.filter(i => !isSecondary(i) && considered(i)).forEach(i => itemFlows(i).filter(fl => fl.cycle === key).forEach(fl => {
      let h = 0;
      const c = i.payment && cardById(i.payment.cardId);
      if (fl.parcel && c) h = halfOfDay(c.dueDay);
      else if (fl.first && fl.bought && i.paidAt) h = halfOfDay(Number(i.paidAt.slice(8, 10)));
      else if (fl.first && !fl.bought) h = i.half || 0;
      plan[h] += fl.amount;
    }));
    const inc = { 1: in1 + (extrasHalf === 1 ? fm.extras : 0), 2: in2 + (extrasHalf === 2 ? fm.extras : 0) };
    const s1 = round2(carry + inc[1] - out[1] - plan[1]);
    const res = round2(inc[1] + inc[2] - out[1] - out[2] - out[0] - plan[1] - plan[2] - plan[0]);
    return { key, inc, out, plan, carry, s1, res, hasNet: fm.net !== null };
  }

  // O que conta como dívida para o modo "% do líquido após dívidas".
  const DEBT_KINDS = ['divida', 'parcelamento'];
  const debtsIn = f => round2(DEBT_KINDS.reduce((a, k) => a + (f.byKind[k] || 0), 0));

  // Orçamento das compras no mês, antes de descontar parcelas e de somar o acúmulo.
  function monthBudgetBase(y, m) {
    const b = ST().budget;
    const key = monthKey(y, m);
    const exc = excIn(key);
    const fixed = exc.find(e => EXC_PRESETS[e.type].mode === 'define');
    if (fixed) return excValue(fixed);
    if (b.source === 'financas') {
      const f = financeMonth(y, m);
      if (f.balance === null) return null;
      return f.balance > 0 ? round2(f.balance * b.share / 100) : f.balance;
    }
    if (b.source === 'liquido') {
      // Líquido (com os extras do mês) menos dívidas e parcelamentos; as outras contas ficam de fora.
      const f = financeMonth(y, m);
      if (f.income === null) return null;
      const left = round2(f.income - debtsIn(f));
      return left > 0 ? round2(left * b.share / 100) : left;
    }
    const extras = exc.reduce((a, e) => a + excValue(e), 0);
    if (b.monthly === null) return extras ? extras : null;
    return b.monthly + extras;
  }

  // ── Pagamentos de cada item, mês a mês ──
  // Item comprado parte da data da compra e do valor pago; pendente, do prazo e do preço.
  // `first` marca o que cai no próprio mês da compra (conta como compra daquele mês).
  // O resto são parcelas, que descontam do orçamento dos meses seguintes.
  function itemFlows(i) {
    if (i.status === 'descartado') return [];
    const bought = i.status === 'comprado';
    const principal = bought ? i.paid : i.price;
    let key;
    if (bought) key = i.paidAt ? i.paidAt.slice(0, 7) : null;
    else key = i.month ? monthKey(i.year, i.month) : null;
    if (!key || !principal) return key ? [] : [{ key: null, cycle: null, amount: principal, first: true, bought, item: i }];
    const p = i.payment;
    if (!p) { const fl = { key, amount: principal, first: true, bought, item: i }; fl.cycle = flowCycle(fl); return [fl]; }
    const down = Math.min(p.down || 0, principal);
    const pmt = installment(principal - down, p.n, monthlyRate(p));
    const out = [];
    if (down) out.push({ key, amount: down, first: true, bought, item: i, down: true });
    for (let k = 0; k < p.n; k++) {
      const at = p.firstOffset + k;
      out.push({ key: keyPlus(key, at), amount: pmt, first: at === 0, bought, item: i, parcel: k + 1 });
    }
    out.forEach(fl => { fl.cycle = flowCycle(fl); });
    return out;
  }
  function payInfo(i, principal = i.status === 'comprado' ? i.paid : i.price) {
    const p = i.payment;
    if (!p || !principal) return null;
    const down = Math.min(p.down || 0, principal);
    const pmt = installment(principal - down, p.n, monthlyRate(p));
    const total = round2(down + pmt * p.n);
    return { pmt, total, interest: Math.max(round2(total - principal), 0), down, n: p.n };
  }

  // ─────────────────────────────────────────────────────────
  // Guardar no aparelho
  // ─────────────────────────────────────────────────────────

  function storageOk() { try { localStorage.setItem('pa:test', '1'); localStorage.removeItem('pa:test'); return true; } catch (_) { return false; } }
  const canStore = storageOk();

  function persist() {
    if (!canStore) return;
    try {
      if (ST().storeLocally) localStorage.setItem(STORE_KEY, JSON.stringify({ ...exportPayload(), dirty }));
      else localStorage.removeItem(STORE_KEY);
    } catch (_) { /* cota cheia ou navegação privada: segue só com o JSON */ }
  }

  function loadStored() {
    if (!canStore) return false;
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      const r = normalize(data, true);
      state = { categories: r.categories, items: r.items, settings: r.settings, finance: r.finance || blankFinance() };
      dirty = !!data.dirty;
      return true;
    } catch (_) { return false; }
  }

  function markChanged() { dirty = true; persist(); renderBackup(); }

  // ─────────────────────────────────────────────────────────
  // Filtros e ordenação (aba Itens)
  // ─────────────────────────────────────────────────────────

  const filters = { q: '', min: '', max: '', sort: 'price-desc', scope: 'principais', statuses: new Set(DEFAULT_STATUS_FILTER) };
  const blockOpts = new Map();
  const blankOpts = () => ({ q: '', min: '', max: '', sort: '', open: false });
  const getOpts = key => blockOpts.get(key) || blankOpts();
  const setOpts = (key, patch) => { const o = { ...getOpts(key), ...patch }; blockOpts.set(key, o); return o; };

  const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const cmpName = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
  const SORTS = {
    'price-desc': (a, b) => b.price - a.price || cmpName(a, b),
    'price-asc': (a, b) => a.price - b.price || cmpName(a, b),
    'urg-desc': (a, b) => URG_RANK[a.urgency] - URG_RANK[b.urgency] || b.price - a.price || cmpName(a, b),
    'urg-asc': (a, b) => URG_RANK[b.urgency] - URG_RANK[a.urgency] || b.price - a.price || cmpName(a, b),
    'prazo': (a, b) => prazoKey(a) - prazoKey(b) || URG_RANK[a.urgency] - URG_RANK[b.urgency] || b.price - a.price,
    'name-asc': cmpName,
    'name-desc': (a, b) => cmpName(b, a)
  };
  const SORT_OPTIONS = [
    ['price-desc', 'Maior preço primeiro'], ['price-asc', 'Menor preço primeiro'],
    ['urg-desc', 'Mais urgente primeiro'], ['urg-asc', 'Menos urgente primeiro'],
    ['prazo', 'Prazo mais próximo'],
    ['name-asc', 'Nome de A a Z'], ['name-desc', 'Nome de Z a A']
  ];

  const inScope = (i, scope = filters.scope) =>
    scope === 'todos' ? true : scope === 'secundarios' ? isSecondary(i) : !isSecondary(i);
  const statusDefault = () => filters.statuses.size === DEFAULT_STATUS_FILTER.length && DEFAULT_STATUS_FILTER.every(s => filters.statuses.has(s));
  const isFiltering = f => !!(f.q.trim() || toNum(f.min) !== null || toNum(f.max) !== null);
  const globalFiltering = () => isFiltering(filters) || filters.scope !== 'principais' || !statusDefault();
  const blockCustom = o => isFiltering(o) || !!o.sort;

  function matcher(f, withGlobal) {
    const words = norm(f.q).split(/\s+/).filter(Boolean);
    const min = toNum(f.min), max = toNum(f.max);
    return i => {
      if (withGlobal && (!inScope(i) || !filters.statuses.has(i.status))) return false;
      if (min !== null && i.price < min) return false;
      if (max !== null && i.price > max) return false;
      if (!words.length) return true;
      const n = norm(i.name + ' ' + i.category);
      return words.every(w => n.includes(w));
    };
  }

  const catColor = c => { const i = state.categories.indexOf(c); return PALETTE[(i < 0 ? 0 : i) % PALETTE.length]; };
  const ensureCategory = c => { if (!state.categories.includes(c)) state.categories.push(c); };
  const usedCategories = () => state.categories.filter(c => state.items.some(i => i.category === c));

  function groupKeyFor(item) {
    if (view === 'lista') return 'l:all';
    if (view === 'categoria') return 'c:' + item.category;
    if (view === 'urgencia') return 'u:' + item.urgency;
    const t = tierOf(item);
    return t ? 't:' + t.key : 't:__sec';
  }

  function buildGroups() {
    const base = state.items.filter(matcher(filters, true));
    let groups;
    if (view === 'lista') {
      groups = [{ key: 'l:all', title: 'Todos os itens', desc: '', color: 'var(--accent)', base }];
    } else if (view === 'categoria') {
      const fullTotal = c => sum(base.filter(i => i.category === c));
      groups = state.categories
        .map(c => ({ key: 'c:' + c, title: c, desc: '', color: catColor(c), base: base.filter(i => i.category === c), full: fullTotal(c) }))
        .filter(g => g.base.length)
        .sort((a, b) => b.full - a.full);
    } else if (view === 'urgencia') {
      groups = URG_KEYS.map(k => ({ key: 'u:' + k, title: `Urgência ${urgLabel(k).toLowerCase()}`, desc: urgDesc(k), color: URG_COLOR[k], base: base.filter(i => i.urgency === k) }));
    } else {
      groups = ST().tiers.map((t, idx) => ({ key: 't:' + t.key, title: 'Tier ' + t.key, desc: tierDesc(idx), color: tierColor(idx), base: base.filter(i => tierOf(i) === t) }));
      if (filters.scope !== 'principais') {
        groups.push({ key: 't:__sec', title: 'Secundários', desc: secondaryDesc(), color: 'var(--muted)', base: base.filter(isSecondary) });
      }
      if (filters.scope === 'secundarios') groups = groups.filter(g => g.key === 't:__sec');
    }
    groups.forEach(g => {
      const o = getOpts(g.key);
      g.opts = o;
      g.items = g.base.filter(matcher(o, false)).sort(SORTS[o.sort || filters.sort]);
    });
    return { groups, base };
  }

  // ─────────────────────────────────────────────────────────
  // Desenho dos itens e blocos
  // ─────────────────────────────────────────────────────────

  const chip = (label, color, cls = '') => `<span class="chip${cls ? ' ' + cls : ''}"><i style="background:${color}"></i>${esc(label)}</span>`;

  function itemChips(i, ctx) {
    const out = [];
    if (isOverdue(i)) out.push(chip('Atrasado', 'var(--u-alta)', 'warn'));
    if (ctx !== 'agenda') out.push(chip(prazoLabel(i), 'var(--muted)'));
    else if (i.half) out.push(chip(`${i.half}ª quinzena`, 'var(--muted)'));
    if (i.status !== 'planejado') out.push(chip(STATUS_MAP[i.status].label, STATUS_MAP[i.status].color));
    if (ctx !== 'urgencia') out.push(chip(`Urgência ${urgLabel(i.urgency).toLowerCase()}`, URG_COLOR[i.urgency]));
    if (ctx !== 'categoria') out.push(chip(i.category, catColor(i.category)));
    if (ctx !== 'tier') {
      const t = tierOf(i);
      out.push(t ? chip('Tier ' + t.key, tierColor(tierIndex(t))) : chip('Secundário', 'var(--muted)'));
    }
    return out.join('');
  }

  function priceHTML(i) {
    const pi = i.status !== 'descartado' ? payInfo(i) : null;
    const parc = pi ? `<small>${pi.down ? 'entrada + ' : ''}${pi.n}× de ${money(pi.pmt)}</small>` : '';
    if (i.status === 'comprado' && i.paid !== null) {
      const d = i.price - i.paid;
      const cls = d > 0 ? 'save' : d < 0 ? 'over' : '';
      return `<span class="i-price num"><b>${money(i.paid)}</b><small class="${cls}">previsto ${money(i.price)}</small>${parc}</span>`;
    }
    return `<span class="i-price num${i.status === 'descartado' ? ' struck' : ''}"><b>${money(i.price)}</b>${parc}</span>`;
  }

  function itemHTML(i, ctx) {
    return `<li><button type="button" class="item${i.status === 'descartado' ? ' faded' : ''}" data-id="${esc(i.id)}">
      <span class="i-main"><span class="i-name">${esc(i.name)}</span><span class="i-tags">${itemChips(i, ctx)}</span></span>
      ${priceHTML(i)}
    </button></li>`;
  }

  function animateTotal(to) {
    const totalEl = $('total');
    const from = shownTotal;
    shownTotal = to;
    if (reduceMotion || from === to) { totalEl.textContent = money(to); return; }
    const start = performance.now(), dur = 650;
    const step = now => {
      if (shownTotal !== to) return; // o total mudou de novo no meio da animação
      const p = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      totalEl.textContent = money(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(step); else totalEl.textContent = money(to);
    };
    requestAnimationFrame(step);
  }

  // Quantos dias desde o último backup, ou null se nunca houve.
  const backupAge = () => (ST().lastBackupAt ? daysBetween(ST().lastBackupAt, todayISO()) : null);
  function backupDue() {
    const lim = ST().backupReminderDays;
    const hasData = state.items.length || state.finance.entries.length || netMonthly() !== null;
    if (!lim || !hasData) return false;
    const age = backupAge();
    return age === null || age >= lim;
  }

  function renderBackup() {
    const el = $('dirty');
    const n = state.items.length;
    if (backupDue()) {
      const age = backupAge();
      el.className = 'backup show remind';
      el.innerHTML = `${age === null ? 'Você ainda não fez nenhum backup.' : `O último backup foi há ${age} dias.`} <button type="button" class="link inline" data-backup-now>Exportar agora</button>`;
      return;
    }
    if (!dirty || !n) { el.className = 'backup'; el.textContent = ''; return; }
    el.className = 'backup show';
    el.textContent = ST().storeLocally && canStore
      ? 'Salvo neste aparelho. Exporte o JSON para ter um backup.'
      : 'Alterações não exportadas. Sem exportar, elas somem ao fechar a página.';
  }

  function renderHeader(base) {
    const n = state.items.length;
    const scoped = state.items.filter(i => inScope(i) && filters.statuses.has(i.status));
    const sec = state.items.filter(i => isSecondary(i) && filters.statuses.has(i.status));
    let text;
    if (!n) text = 'Nenhum item ainda';
    else if (isFiltering(filters)) text = `${base.length} de ${countLabel(scoped.length)} nos filtros`;
    else {
      const cats = new Set(base.map(i => i.category)).size;
      text = `${countLabel(base.length)} em ${cats} ${cats === 1 ? 'categoria' : 'categorias'}`;
    }
    if (n && filters.scope === 'principais' && sec.length) text += ` · fora do total: ${countLabel(sec.length)} secundário${sec.length > 1 ? 's' : ''} (${money(sum(sec))})`;
    $('meta').textContent = text;
    animateTotal(sum(base));
  }

  function renderBar(groups) {
    const barEl = $('bar');
    const segs = groups.map((g, idx) => ({ g, idx, s: sum(g.base) })).filter(x => x.s > 0);
    const useGroups = view !== 'lista';
    const list = useGroups ? segs : [];
    // Se os blocos continuam os mesmos, só ajusta as larguras. Recriar a barra a cada
    // tecla digitada na busca faria ela crescer do zero toda vez.
    const current = [...barEl.children].map(el => el.dataset.key).join('|');
    const next = list.map(x => x.g.key).join('|');
    barEl.hidden = !useGroups;
    if (current !== next) barEl.innerHTML = list.map(x => `<span data-key="${esc(x.g.key)}" style="background:${x.g.color}"></span>`).join('');
    const els = [...barEl.children];
    const apply = () => list.forEach((x, k) => {
      els[k].dataset.target = 'g' + x.idx;
      els[k].title = `${x.g.title}: ${money(x.s)}`;
      els[k].style.flexGrow = x.s;
    });
    if (current !== next) requestAnimationFrame(() => requestAnimationFrame(apply)); else apply();
  }

  const sliderIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h8M15 6h2M3 14h2M9 14h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="13" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="7" cy="14" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  const searchIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M13.2 13.2 17 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
  const chevIcon = '<svg class="chev" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function sumHTML(g, T) {
    const s = sum(g.items);
    const pct = T ? pctFmt.format(s / T * 100) + '%' : '0%';
    const count = isFiltering(g.opts) ? `${g.items.length} de ${countLabel(g.base.length)}` : countLabel(g.items.length);
    return `<b>${money(s)}</b><small>${count}${g.key === 'l:all' ? '' : ', ' + pct}</small>`;
  }
  function listHTML(g, ctx) {
    if (g.items.length) return g.items.map(i => itemHTML(i, ctx)).join('');
    return `<li class="empty-row">${isFiltering(g.opts) ? 'Nenhum item corresponde aos filtros deste bloco.' : 'Nenhum item aqui.'}</li>`;
  }

  function groupHTML(g, idx, T) {
    const o = g.opts;
    const closed = collapsed.has(g.key);
    const sortOpts = [['', 'Seguir ordem geral'], ...SORT_OPTIONS]
      .map(([v, l]) => `<option value="${v}"${o.sort === v ? ' selected' : ''}>${l}</option>`).join('');
    return `<section class="group${closed ? ' closed' : ''}" id="g${idx}" data-key="${esc(g.key)}" style="--c:${g.color}">
      <div class="g-headrow">
        <button type="button" class="g-head" aria-expanded="${!closed}" aria-controls="gb${idx}">
          <span class="dot"></span>
          <span class="g-title">${esc(g.title)}${g.desc ? `<small>${esc(g.desc)}</small>` : ''}</span>
          <span class="g-sum num">${sumHTML(g, T)}</span>
          ${chevIcon}
        </button>
        <button type="button" class="g-tool${blockCustom(o) ? ' has' : ''}" aria-expanded="${o.open && !closed}" aria-controls="gp${idx}" aria-label="Buscar e filtrar em ${esc(g.title)}" title="Buscar e filtrar neste bloco">${sliderIcon}</button>
      </div>
      <div class="g-body" id="gb${idx}"><div class="g-inner">
        <div class="collapse-panel${o.open ? ' open' : ''}" id="gp${idx}"><div><div class="b-fields">
          <div class="search">${searchIcon}<input type="search" data-b="q" value="${esc(o.q)}" placeholder="Buscar neste bloco" aria-label="Buscar em ${esc(g.title)}" autocomplete="off"></div>
          <div class="select"><select data-b="sort" aria-label="Ordenar ${esc(g.title)}">${sortOpts}</select></div>
          <div class="range">
            <div class="money"><span>${LOC.sym}</span><input data-b="min" value="${esc(o.min)}" inputmode="numeric" placeholder="mínimo" aria-label="Valor mínimo em ${esc(g.title)}" autocomplete="off"></div>
            <div class="money"><span>${LOC.sym}</span><input data-b="max" value="${esc(o.max)}" inputmode="numeric" placeholder="máximo" aria-label="Valor máximo em ${esc(g.title)}" autocomplete="off"></div>
          </div>
          <button type="button" class="link" data-bclear${blockCustom(o) ? '' : ' hidden'}>Limpar filtros do bloco</button>
        </div></div></div>
        <ul>${listHTML(g, view)}</ul>
      </div></div>
    </section>`;
  }

  let lastGroups = [];
  function renderGroups(groups, base, swap) {
    const groupsEl = $('groups');
    const T = sum(base);
    if (!state.items.length) {
      groupsEl.innerHTML = `<div class="empty"><p>A lista está vazia. Adicione um item ou importe um JSON.</p><button type="button" class="ghost" data-action="import">Importar JSON</button></div>`;
    } else if (!base.length) {
      groupsEl.innerHTML = `<div class="empty"><p>Nenhum item com esses filtros.</p><button type="button" class="ghost" data-action="clear">Limpar filtros</button></div>`;
    } else {
      groupsEl.innerHTML = groups.map((g, idx) => groupHTML(g, idx, T)).join('');
    }
    if (swap && !reduceMotion) { groupsEl.classList.remove('swap'); void groupsEl.offsetWidth; groupsEl.classList.add('swap'); }
  }

  const anyBlockFilter = () => [...blockOpts.values()].some(blockCustom);
  function renderListHead() {
    $('clearAll').hidden = !(globalFiltering() || anyBlockFilter());
    $('filterBadge').hidden = !(toNum(filters.min) !== null || toNum(filters.max) !== null || filters.scope !== 'principais' || !statusDefault());
    const keys = lastGroups.map(g => g.key);
    const allClosed = keys.length > 0 && keys.every(k => collapsed.has(k));
    $('toggleAll').textContent = allClosed ? 'Expandir tudo' : 'Recolher tudo';
    $('toggleAll').hidden = keys.length < 2 || !$('groups').querySelector('.group');
  }

  function renderItens({ swap = false, focusId = null } = {}) {
    const { groups, base } = buildGroups();
    lastGroups = groups;
    renderHeader(base);
    renderBar(groups);
    renderGroups(groups, base, swap);
    renderListHead();
    if (focusId) {
      const el = $('groups').querySelector(`[data-id="${CSS.escape(focusId)}"]`);
      if (el) {
        el.classList.add('flash');
        setTimeout(() => el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' }), 200);
      }
      return !!el;
    }
    return true;
  }

  function sectionFor(key) { return [...$('groups').querySelectorAll('.group')].find(s => s.dataset.key === key); }

  // Redesenha um bloco só. Redesenhar a lista inteira tiraria o foco do campo
  // em que a pessoa está digitando dentro do bloco.
  function updateGroup(key) {
    const { groups, base } = buildGroups();
    lastGroups = groups;
    const g = groups.find(x => x.key === key);
    const sec = sectionFor(key);
    if (!g || !sec) { renderItens(); return; }
    sec.querySelector('.g-sum').innerHTML = sumHTML(g, sum(base));
    sec.querySelector('ul').innerHTML = listHTML(g, view);
    sec.querySelector('.g-tool').classList.toggle('has', blockCustom(g.opts));
    sec.querySelector('[data-bclear]').hidden = !blockCustom(g.opts);
    renderListHead();
  }

  function setView(v) {
    if (v === view) return;
    view = v;
    const tabs = [...document.querySelectorAll('#seg button')];
    tabs.forEach((b, i) => {
      const on = b.dataset.view === v;
      b.setAttribute('aria-selected', on);
      if (on) $('seg').style.setProperty('--i', i);
    });
    renderItens({ swap: true });
  }

  // ─────────────────────────────────────────────────────────
  // Agenda: o que falta comprar, por mês e quinzena
  // ─────────────────────────────────────────────────────────

  let agendaSecondary = false;
  const pencilIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 14.5V16h1.5l8.4-8.4-1.5-1.5L4 14.5Zm11-8.1a1 1 0 0 0 0-1.4l-1-1a1 1 0 0 0-1.4 0l-.9.9 2.4 2.4.9-.9Z" fill="currentColor"/></svg>';
  const agendaOpened = new Set(); // meses sem compra que a pessoa abriu

  // O que um item pendente tira do bolso no próprio mês: o preço, ou só a entrada
  // e a 1ª parcela quando ela cai no mesmo mês.
  const monthCost = i => itemFlows(i).filter(f => f.first).reduce((a, f) => a + f.amount, 0);
  const monthCostSum = list => round2(list.reduce((a, i) => a + monthCost(i), 0));

  // Contas de um mês, para a agenda: faturas agrupadas por cartão e gastos do dia a dia somados.
  // Parcelas de compras do plano (aprovadas, planejadas, adiadas conforme o filtro, ou já
  // compradas) que caem neste mês. Entram em "Compras" e na fatura do cartão da compra.
  function planParcelsIn(key) {
    const out = [];
    state.items.filter(i => !isSecondary(i) && considered(i) && i.payment).forEach(i => {
      itemFlows(i).filter(fl => fl.cycle === key && !fl.first).forEach(fl => {
        out.push({ item: i, v: fl.amount, parcel: fl.parcel, n: i.payment.n, card: cardById(i.payment.cardId) });
      });
    });
    return out;
  }

  // Parcela de compra já feita é conta a pagar; de compra ainda não feita, é compra.
  function parcelSplit(key) {
    const pp = planParcelsIn(key);
    const sumOf = list => round2(list.reduce((a, p) => a + p.v, 0));
    return { pend: sumOf(pp.filter(p => p.item.status !== 'comprado')), bought: sumOf(pp.filter(p => p.item.status === 'comprado')) };
  }



  // ── Extrato do mês ──
  // A história do mês em ordem: com quanto começa, cada entrada e saída no dia em que
  // acontece (com o saldo depois dela) e com quanto termina. Com saldo informado, os
  // números são os mesmos da projeção; sem saldo, mostra só o que entra e sai.
  function monthStatement(key, pj, mo, cost) {
    let events, begin = null, beginNote = '', partial = null;
    if (pj) {
      events = pj.events;
      begin = pj.begin;
      const since = state.finance.balance.updatedAt;
      if (cycleOfDate(since) === key) { partial = since; beginNote = `saldo informado em ${dateBR(since)}`; }
      else beginNote = 'o que fica do mês anterior';
    } else {
      let run = 0;
      events = [...monthEvents(key), ...monthEvents(keyPlus(key, 1))]
        .filter(e => cycleOfDate(e.date) === key)
        .sort((x, z) => x.date.localeCompare(z.date) || z.v - x.v)
        .map(e => { run += e.v; return { ...e, after: round2(run) }; });
    }
    // Uma linha por fatura: o que cai no mesmo cartão no mesmo dia vira "Fatura X".
    const rows = [];
    events.forEach(e => {
      const last = rows[rows.length - 1];
      if (e.card && last && last.card && last.card.id === e.card.id && last.date === e.date) {
        last.v = round2(last.v + e.v); last.after = e.after; last.parts.push(e);
        return;
      }
      rows.push(e.card ? { date: e.date, v: e.v, after: e.after, card: e.card, label: `Fatura ${e.card.name}`, parts: [e], type: 'conta' } : { ...e });
    });
    const inSum = round2(events.filter(e => e.v > 0).reduce((a, e) => a + e.v, 0));
    const outSum = round2(-events.filter(e => e.v < 0).reduce((a, e) => a + e.v, 0));
    const lowest = pj && events.length ? events.reduce((m, e) => (e.after < m.after ? e : m), { after: begin, date: null }) : null;
    return {
      key, rows, begin, beginNote, partial, inSum, outSum,
      end: pj ? pj.end : round2(inSum - outSum), hasBalance: !!pj,
      lowest: lowest && lowest.date && lowest.after < Math.min(begin, pj.end) ? lowest : null,
      budget: mo.budget, free: mo.budget !== null ? round2(mo.budget - mo.spent - cost) : null, carried: mo.carried
    };
  }

  function statementHTML(st) {
    const sign = v => (v > 0 ? '+' : '−') + money(Math.abs(v));
    const ddmm = iso => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
    const typeLabel = { in: 'entra', conta: 'conta', compra: 'compra' };
    const row = r => {
      const sub = r.parts
        ? r.parts.map(p => `${esc(p.label)}${p.note && p.note.startsWith('parcela') ? ` ${p.note.replace('parcela ', '')}` : ''}`).join(', ')
        : esc(r.note || '');
      return `<li class="st-ev ${r.v > 0 ? 'in' : 'out'}${r.type === 'compra' ? ' buy' : ''}">
        <span class="st-date num">${ddmm(r.date)}</span>
        <span class="st-desc">${esc(r.label)}<small>${r.v > 0 ? 'entrada' : typeLabel[r.type] || 'saída'}${sub ? ` · ${sub}` : ''}</small></span>
        <span class="st-val num">${sign(r.v)}</span>
        ${st.hasBalance ? `<b class="st-bal num${r.after < 0 ? ' over' : ''}">${money(r.after)}</b>` : ''}
      </li>`;
    };
    // Começa com e Termina com ficam nas pontas da lista; aqui, só o total que entra e sai.
    const summary = `<div class="st-sum${st.hasBalance ? ' two' : ' three'}">
        <div><dt>Entra no mês</dt><dd class="num save">+${money(st.inSum)}</dd></div>
        <div><dt>Sai no mês</dt><dd class="num debit">−${money(st.outSum)}</dd></div>
        ${st.hasBalance ? '' : `<div><dt>Sobra</dt><dd class="num${st.end < 0 ? ' over' : ''}">${money(st.end)}</dd></div>`}
      </div>`;
    return `<div class="stmt">
      <p class="lbl m-sec">Extrato do mês</p>
      ${summary}
      ${st.partial ? `<p class="st-note">Do dia ${dateBR(st.partial).slice(0, 5)} em diante: o que aconteceu antes já está no saldo.</p>` : ''}
      <ol class="st-list${st.hasBalance ? '' : ' no-bal'}">
        ${st.hasBalance ? `<li class="st-edge"><span class="st-date num">${ddmm(st.partial || cycleStartISO(st.key))}</span><span class="st-desc">Começa com<small>${st.beginNote}</small></span><span class="st-val"></span><b class="st-bal num">${money(st.begin)}</b></li>` : ''}
        ${st.rows.length ? st.rows.map(row).join('') : '<li class="st-empty">Nenhuma entrada ou saída neste mês.</li>'}
        ${st.hasBalance ? `<li class="st-edge"><span class="st-date num">${ddmm(addDaysISO(cycleStartISO(keyPlus(st.key, 1)), -1))}</span><span class="st-desc">Termina com<small>saldo previsto</small></span><span class="st-val"></span><b class="st-bal num${st.end < 0 ? ' over' : ''}">${money(st.end)}</b></li>` : ''}
      </ol>
      ${st.lowest ? `<p class="st-note${st.lowest.after < 0 ? ' over' : ''}">Momento mais apertado: ${dateBR(st.lowest.date).slice(0, 5)}, com ${money(st.lowest.after)}${st.lowest.after < 0 ? ', antes de o dinheiro entrar' : ''}.</p>` : ''}
      ${!st.hasBalance ? '<p class="st-note">Informe o saldo atual em Finanças para ver com quanto você começa e termina cada mês.</p>' : ''}
      ${st.budget !== null ? `<p class="st-budget">Orçamento das compras: <b class="num">${money(st.budget)}</b>${st.carried ? ` (com ${money(st.carried)} que sobraram de meses anteriores)` : ''}. ${st.free >= 0 ? `Ainda livre: <b class="num save">${money(st.free)}</b>.` : `Acima em <b class="num over">${money(-st.free)}</b>.`}</p>` : ''}
    </div>`;
  }

  function renderAgenda() {
    requestAnimationFrame(syncAgendaToggle);
    const pend = state.items.filter(i => viewing(i) && (agendaSecondary || !isSecondary(i)));
    const secCount = state.items.filter(i => viewing(i) && isSecondary(i)).length;
    $('agendaTotal').textContent = money(sum(pend));
    const next = pend.filter(i => !isOverdue(i)).sort(SORTS.prazo)[0];
    $('agendaMeta').textContent = pend.length
      ? `${countLabel(pend.length)} a comprar${next ? ` · próximo prazo: ${prazoLabel(next)}` : ''}`
      : (state.items.some(i => PENDING.has(i.status)) ? 'Nada pendente com esse filtro.' : 'Nada pendente.');
    $('agendaScope').innerHTML = secCount
      ? `${agendaSecondary ? 'Inclui' : 'Sem'} ${secCount === 1 ? 'o item secundário' : `os ${secCount} itens secundários`}. <button type="button" class="link" id="agendaSecBtn">${agendaSecondary ? 'Mostrar só principais' : 'Incluir secundários'}</button>`
      : '';

    const byUrg = (a, b) => (a.half || 3) - (b.half || 3) || URG_RANK[a.urgency] - URG_RANK[b.urgency] || b.price - a.price;
    const groups = [];
    const late = pend.filter(isOverdue).sort(SORTS.prazo);
    if (late.length) groups.push({ key: 'a:late', title: 'Atrasados', desc: 'O prazo já passou. Compre, adie ou descarte.', color: 'var(--u-alta)', items: late, late: true });

    const rest = pend.filter(i => !isOverdue(i));
    const mainItems = state.items.filter(i => !isSecondary(i));
    const fin = state.finance;
    const hasMoney = netMonthly() !== null || fin.entries.length > 0;
    // Todos os meses, do atual até 12 meses à frente (ou até a última compra com mês, se
    // for depois): assim dá para ver quanto dinheiro sobra mesmo onde não há compra.
    const now = cycleOfDate(todayISO()); // mês financeiro de hoje
    const lastItem = rest.filter(i => i.month).map(itemCycle).sort().pop();
    let until = keyPlus(now, ST().agendaMonths - 1);
    if (lastItem && lastItem > until) until = lastItem;
    const firstKey = [now, ...rest.filter(i => i.month).map(itemCycle)].sort()[0];
    const proj = projectBalance(until);
    const years = {};
    const yearOf = y => (years[y] = years[y] || computeYear(y, mainItems));
    const beforePay = netMonthly() !== null && fin.payFrequency === 'mensal' && fin.payHalf === 2;
    const yOnlyDone = new Set();
    const pushYearOnly = y => {
      if (yOnlyDone.has(y)) return;
      yOnlyDone.add(y);
      const yOnly = rest.filter(i => i.year === y && !i.month).sort(byUrg);
      if (yOnly.length) groups.push({ key: `a:${y}-00`, title: `${y} · sem mês definido`, desc: 'Defina o mês para entrar no orçamento mensal.', color: 'var(--muted)', items: yOnly });
    };

    for (let key = firstKey; key <= until; key = keyPlus(key, 1)) {
      const { y, m } = splitKey(key);
      const its = rest.filter(i => i.month && itemCycle(i) === key).sort(byUrg);
      if (!its.length && !hasMoney) { if (m === 12) pushYearOnly(y); continue; }
      const mo = yearOf(y).months[m - 1];
      const fm = financeMonth(y, m);
      const pj = proj && proj.months[key];
      const cost = monthCostSum(its);
      const full = round2(sum(its));
      const ps = parcelSplit(key);

      // Resumo curto do cabeçalho: o dinheiro do mês pela melhor informação disponível.
      const after = fm.balance !== null ? round2(fm.balance - mo.spent - mo.pend - mo.parcels) : null;
      const low = pj ? (pj.end < 0 || pj.mid < 0) : after !== null ? after < 0 : false;
      const tight = pj && pj.mid < 0 && pj.end >= 0 ? 'aperto na 1ª quinzena' : '';
      const g = {
        key: `a:${key}`, title: `${MONTHS[m - 1]} de ${y}`, range: cycleRange(key), stmt: monthStatement(key, pj, mo, cost), color: its.length ? 'var(--accent)' : 'var(--muted)', items: its, low,
        parcels: planParcelsIn(key).filter(p => p.item.status !== 'comprado')
      };
      // Os três números ficam sempre no mesmo lugar, em todo mês: compras, contas e saldo.
      g.metrics = [
        // Saídas em vermelho; "acima do orçamento" vira texto, já que a cor não distingue mais.
        { label: 'Compras', v: round2(cost + ps.pend),
          note: mo.budget !== null && cost > mo.budget - mo.spent ? 'acima do orçamento'
            : ps.pend ? `inclui ${money(ps.pend)} de parcelas` : (full !== round2(cost) ? `${money(round2(full - cost))} fica para os próximos meses` : ''),
          cls: cost + ps.pend ? `debit${mo.budget !== null && cost > mo.budget - mo.spent ? ' over-note' : ''}` : 'zero' },
        { label: 'Contas', v: round2(fm.out + ps.bought), cls: fm.out + ps.bought ? 'debit' : 'zero',
          note: [ps.bought ? `inclui ${money(ps.bought)} de compras feitas` : '', state.finance.overrides[key] && Object.keys(state.finance.overrides[key]).length ? 'com ajustes' : ''].filter(Boolean).join(', ') },
        pj ? { label: 'Saldo', tip: 'Saldo previsto no fim do mês, a partir do saldo atual', v: pj.end, cls: pj.end < 0 ? 'over' : '' }
          : after !== null ? { label: 'Sobra', tip: 'Sobra do mês depois das contas e das compras', v: after, cls: after < 0 ? 'over' : '' }
          : { label: 'Saldo', tip: 'Informe o salário e o saldo atual em Finanças', v: null }
      ];
      g.desc = its.length ? countLabel(its.length) : g.parcels.length ? `${g.parcels.length === 1 ? '1 parcela' : `${g.parcels.length} parcelas`} de compras` : 'sem compras';
      g.warn = tight;
      g.cost = cost;
      g.over = mo.budget !== null && cost > mo.budget - mo.spent;
      if (!its.length && !g.parcels.length) g.empty = true;
      g.color = g.empty ? 'var(--muted)' : 'var(--accent)';
      groups.push(g);
      if (m === 12) pushYearOnly(y);
    }
    // Anos fora do período mostrado que só têm itens sem mês.
    [...new Set(rest.filter(i => !i.month).map(i => i.year))].sort((a, b) => a - b).forEach(pushYearOnly);

    const el = $('agenda');
    if (!state.items.length && !hasMoney) { el.innerHTML = `<div class="empty"><p>A lista está vazia. Adicione um item ou importe um JSON.</p></div>`; return; }
    if (!groups.length) { el.innerHTML = `<div class="empty"><p>Nenhum item pendente${agendaSecondary ? '' : ' entre os principais'}.</p></div>`; return; }
    el.innerHTML = groups.map((g, idx) => {
      // Mês sem compra começa recolhido: os números do mês já aparecem no bloco.
      const closed = g.empty ? !agendaOpened.has(g.key) : collapsed.has(g.key);
      const parcel = g.cost !== undefined && round2(g.cost) !== round2(sum(g.items));
      return `<section class="group${closed ? ' closed' : ''}${g.late ? ' late' : ''}${g.empty ? ' empty-month' : ''}" data-key="${esc(g.key)}"${g.empty ? ' data-empty' : ''} style="--c:${g.color}">
        <div class="g-headrow">
          <button type="button" class="g-head" aria-expanded="${!closed}" aria-controls="ab${idx}">
            <span class="dot"></span>
            <span class="g-title">${esc(g.title)}<small>${g.range ? `${g.range} · ` : ''}${esc(g.desc)}${g.warn ? `<span class="warn-tag">${g.warn}</span>` : ''}</small></span>
            ${g.metrics ? '' : `<span class="g-sum num"><b class="${g.over ? 'over' : ''}">${money(g.cost !== undefined ? g.cost : sum(g.items))}</b>${parcel ? '<small>no mês</small>' : ''}</span>`}
            ${chevIcon}
          </button>
          ${g.metrics ? `<button type="button" class="g-tool" data-plan-month="${esc(g.key.slice(2))}" aria-label="Planejar ${esc(g.title)}" title="Planejar o mês">${pencilIcon}</button>` : ''}
        </div>
        ${g.metrics ? `<dl class="m-metrics">${g.metrics.map(x => `<div${x.tip ? ` title="${x.tip}"` : ''}><dt>${x.label}</dt><dd class="num ${x.cls || ''}">${x.v === null ? '—' : money(x.v)}${x.note ? `<small>${x.note}</small>` : ''}</dd></div>`).join('')}</dl>` : ''}
        <div class="g-body" id="ab${idx}"><div class="g-inner">
          ${g.items.length ? `<p class="lbl m-sec">A comprar neste mês</p><ul>${g.items.map(i => itemHTML(i, 'agenda')).join('')}</ul>` : ''}
          ${g.stmt ? statementHTML(g.stmt) : ''}
        </div></div>
      </section>`;
    }).join('');
  }

  // ─────────────────────────────────────────────────────────
  // Painel
  // ─────────────────────────────────────────────────────────

  let panelYear = null;
  const paidYear = i => i.paidAt ? Number(i.paidAt.slice(0, 4)) : null;
  const paidMonth = i => i.paidAt ? Number(i.paidAt.slice(5, 7)) : null;

  function panelYears() {
    const ys = new Set([ST().baseYear]);
    state.items.forEach(i => { ys.add(i.year); if (paidYear(i)) ys.add(paidYear(i)); });
    return [...ys].sort((a, b) => a - b);
  }

  function computeYear(y, list) {
    const live = list.filter(considered);
    const ofYear = live.filter(i => i.year === y);
    const bought = live.filter(i => i.status === 'comprado' && paidYear(i) === y);
    const pending = ofYear.filter(viewing);
    const saved = bought.reduce((s, i) => s + Math.max(i.price - i.paid, 0), 0);
    const over = bought.reduce((s, i) => s + Math.max(i.paid - i.price, 0), 0);
    // Parcelas de compras de outros anos também caem aqui, por isso o fluxo usa a lista toda.
    const flows = live.flatMap(itemFlows);
    const b = ST().budget;
    let carry = 0;
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const key = monthKey(y, m);
      const here = flows.filter(f => f.cycle === key);
      const pend = round2(here.filter(f => f.first && !f.bought).reduce((a, f) => a + f.amount, 0));
      const spent = round2(here.filter(f => f.first && f.bought).reduce((a, f) => a + f.amount, 0));
      const parcels = round2(here.filter(f => !f.first).reduce((a, f) => a + f.amount, 0));
      const base = monthBudgetBase(y, m);
      const carried = b.carryOver && base !== null ? carry : 0;
      const budget = base === null ? null : round2(base + carried - parcels);
      const balance = budget === null ? null : round2(budget - spent - pend);
      carry = budget === null ? 0 : Math.max(balance, 0);
      const late = pending.filter(i => i.month === m && isOverdue(i)).length;
      months.push({ m, key, pend, spent, parcels, base, budget, balance, carried, late });
    }
    const noMonth = sum(pending.filter(i => !i.month));
    const doneCount = ofYear.filter(i => i.status === 'comprado').length;
    const bases = months.map(x => x.base);
    const annual = b.annual !== null ? b.annual : (bases.every(v => v !== null) ? round2(bases.reduce((s, v) => s + v, 0)) : null);
    const cash = round2(months.reduce((a, x) => a + x.spent + x.pend + x.parcels, 0));
    const interest = round2([...pending, ...bought].reduce((a, i) => { const pi = payInfo(i); return a + (pi ? pi.interest : 0); }, 0));
    return {
      planned: sum(ofYear), spent: sumPaid(bought), pending: sum(pending), saved, over, months, noMonth,
      doneCount, total: ofYear.length, annual, annualIsSum: b.annual === null && annual !== null,
      bought, cash, interest, parcels: round2(months.reduce((a, x) => a + x.parcels, 0))
    };
  }

  const stat = (label, value, note = '', cls = '') =>
    `<div class="stat ${cls}"><p class="eyebrow">${label}</p><p class="stat-v num">${value}</p>${note ? `<p class="stat-n">${note}</p>` : ''}</div>`;

  function renderPanel() {
    const years = panelYears();
    if (panelYear === null || !years.includes(panelYear)) panelYear = years.includes(ST().baseYear) ? ST().baseYear : years[years.length - 1];
    $('panelYear').innerHTML = years.map(y => `<option value="${y}"${y === panelYear ? ' selected' : ''}>${y}</option>`).join('');
    const el = $('panel');
    if (!state.items.length) { el.innerHTML = `<div class="empty"><p>O painel aparece quando a lista tiver itens.</p></div>`; return; }

    const main = state.items.filter(i => !isSecondary(i));
    const sec = state.items.filter(isSecondary);
    const r = computeYear(panelYear, main);
    const rs = computeYear(panelYear, sec);
    const pctDone = r.total ? Math.round(r.doneCount / r.total * 100) : 0;

    // Resumo do ano
    let html = `<section class="card">
      <div class="stats">
        ${stat('Previsto no ano', money(r.planned), `${countLabel(r.total)} com prazo em ${panelYear}`)}
        ${stat('Falta pagar', money(r.pending), r.noMonth ? `${money(r.noMonth)} ainda sem mês` : 'todos com mês definido')}
        ${stat('Já gasto', money(r.spent), `em compras feitas em ${panelYear}`)}
        ${stat('Economizado', money(r.saved), r.over ? `pago a mais: ${money(r.over)}` : 'nada pago acima do previsto', r.saved >= r.over ? 'good' : 'bad')}
      </div>
      <div class="progress" role="img" aria-label="${pctDone}% dos itens do ano comprados"><span style="width:${pctDone}%"></span></div>
      <p class="progress-l">${r.doneCount} de ${countLabel(r.total)} do plano de ${panelYear} comprados (${pctDone}%)</p>
      ${r.parcels ? `<p class="progress-l">${money(r.parcels)} em parcelas de compras caem em ${panelYear}${r.interest ? `, e as compras parceladas do ano somam ${money(r.interest)} de juros` : ''}.</p>` : ''}
    </section>`;

    // Orçamento anual
    if (r.annual !== null) {
      const used = r.cash + r.noMonth;
      const left = r.annual - used;
      html += `<section class="card">
        <p class="eyebrow">Orçamento de ${panelYear}${r.annualIsSum ? ' (soma dos meses)' : ''}</p>
        <div class="budget-line">
          <span class="num big">${money(r.annual)}</span>
          <span class="num ${left < 0 ? 'over' : 'save'}">${left < 0 ? 'faltam ' + money(-left) : 'sobram ' + money(left)}</span>
        </div>
        <div class="mbar wide">${barSegs(r.cash - r.months.reduce((a, x) => a + x.pend, 0), r.months.reduce((a, x) => a + x.pend, 0) + r.noMonth, r.annual, Math.max(used, r.annual))}</div>
        <p class="stat-n">O que sai do bolso em ${panelYear}: compras, parcelas que caem no ano e itens ainda sem mês.${r.interest ? ` Inclui ${money(r.interest)} de juros.` : ''}</p>
      </section>`;
    }

    // Mês a mês
    const scale = Math.max(1, ...r.months.map(x => Math.max(x.spent + x.pend, x.budget || 0)));
    const hasBudget = r.months.some(x => x.budget !== null);
    html += `<section class="card">
      <div class="card-head"><p class="eyebrow">Mês a mês</p>
        <p class="legend"><span><i class="lg-spent"></i>gasto</span><span><i class="lg-pend"></i>a pagar</span>${hasBudget ? '<span><i class="lg-budget"></i>orçamento</span>' : ''}</p></div>
      <ol class="months">${r.months.map(x => monthRow(panelYear, x, scale)).join('')}
        ${r.noMonth ? `<li class="mrow nomonth"><span class="m-name">Sem mês</span><div class="mbar">${barSegs(0, r.noMonth, null, scale)}</div><span class="m-val num"><b>${money(r.noMonth)}</b><small>a pagar no ano</small></span></li>` : ''}
      </ol>
      ${hasBudget ? '' : '<p class="stat-n">Defina um orçamento na aba Ajustes (valor fixo ou a sobra das finanças) para ver o saldo de cada mês.</p>'}
      ${r.parcels && hasBudget ? '<p class="stat-n">Parcelas de compras já saem do orçamento do mês em que caem.</p>' : ''}
    </section>`;

    // Economia por item
    const diffs = r.bought.map(i => ({ i, d: i.price - i.paid })).filter(x => x.d !== 0).sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
    html += `<section class="card">
      <p class="eyebrow">Previsto × pago</p>
      ${r.bought.length ? `<ul class="diffs">${diffs.slice(0, 10).map(({ i, d }) => `<li><span class="d-name">${esc(i.name)}<small>previsto ${money(i.price)} · pago ${money(i.paid)}</small></span><span class="num ${d > 0 ? 'save' : 'over'}">${money(Math.abs(d))}<small>${pctFmt.format(Math.abs(d) / (i.price || 1) * 100)}% ${d > 0 ? 'a menos' : 'a mais'}</small></span></li>`).join('')}</ul>
        ${diffs.length ? '' : '<p class="stat-n">Tudo o que foi comprado saiu pelo preço previsto.</p>'}
        <p class="diff-total">Saldo: <b class="num ${r.saved - r.over >= 0 ? 'save' : 'over'}">${r.saved - r.over >= 0 ? 'economia de ' : 'gasto extra de '}${money(Math.abs(r.saved - r.over))}</b></p>`
      : '<p class="stat-n">Nenhuma compra registrada neste ano. Marque um item como Comprado para ver a comparação.</p>'}
    </section>`;

    // Secundários, à parte
    if (sec.length) {
      html += `<section class="card muted-card">
        <p class="eyebrow">Secundários (fora dos números acima)</p>
        <div class="stats three">
          ${stat('Previsto', money(rs.planned), countLabel(rs.total))}
          ${stat('A pagar', money(rs.pending))}
          ${stat('Gasto', money(rs.spent))}
        </div>
      </section>`;
    }
    el.innerHTML = html;
  }

  // Barra de um mês: gasto (cheio) + a pagar (claro), com marcador do orçamento.
  function barSegs(spent, pend, budget, scale) {
    const w = v => `${Math.max(0, v) / scale * 100}%`;
    return `<span class="seg-spent" style="width:${w(spent)}"></span><span class="seg-pend" style="width:${w(pend)}"></span>${budget !== null && budget !== undefined ? `<span class="mark" style="left:${w(budget)}"></span>` : ''}`;
  }

  function monthRow(y, x, scale) {
    const used = x.spent + x.pend;
    const note = x.budget === null
      ? ''
      : x.balance < 0 ? `<small class="over">${money(-x.balance)} acima</small>` : `<small>sobra ${money(x.balance)}</small>`;
    const tips = [];
    if (x.carried) tips.push(`inclui ${money(x.carried)} que sobrou do mês anterior`);
    if (x.parcels) tips.push(`já descontadas ${money(x.parcels)} de parcelas`);
    return `<li class="mrow${x.late ? ' has-late' : ''}"${tips.length ? ` title="Orçamento ${tips.join(' e ')}"` : ''}>
      <span class="m-name">${MONTHS_SHORT[x.m - 1]}${x.late ? '<i title="Itens atrasados"></i>' : ''}</span>
      <div class="mbar">${barSegs(x.spent, x.pend, x.budget, scale)}</div>
      <span class="m-val num"><b>${used ? money(used) : '—'}</b>${x.budget !== null ? `<small>de ${money(x.budget)}</small>` : ''}${note}${x.parcels ? `<small class="parcel-note">parcelas ${money(x.parcels)}</small>` : ''}</span>
    </li>`;
  }

  // ─────────────────────────────────────────────────────────
  // Finanças: salário, despesas e quanto sobra em cada mês
  // ─────────────────────────────────────────────────────────

  let finYear = null;

  function finYears() {
    const ys = new Set(panelYears());
    ys.add(ST().baseYear + 1);
    state.finance.entries.forEach(e => { const k = e.month || e.start; if (k) ys.add(splitKey(k).y); });
    return [...ys].sort((a, b) => a - b);
  }

  // Texto de período de uma despesa.
  const splitText = e => {
    if (!e.n || e.n <= 1) return '';
    const pmt = installment(e.amount, e.n, (e.rate || 0) / 100);
    return `, em ${e.n}× de ${money(pmt)}${e.rate ? ` (${pctFmt.format(e.rate)}% a.m.)` : ''}`;
  };
  function entryWhen(e) {
    const shape = FIN_MAP[e.kind].shape;
    if (shape === 'dia') { const c = cardById(e.cardId); return `${dateBR(e.date)}${c ? `, na fatura de ${keyLabel(chargeKey(e))}` : ''}`; }
    if (shape === 'mes') return e.n > 1 ? `de ${keyLabel(e.month)} a ${keyLabel(keyPlus(e.month, e.n - 1))}${splitText(e)}` : keyLabel(e.month);
    if (shape === 'parcelas') {
      const last = keyPlus(e.start, e.count - 1);
      return e.count === 1 ? `última parcela em ${keyLabel(e.start)}` : `${e.count} parcelas, de ${keyLabel(e.start)} a ${keyLabel(last)}`;
    }
    const range = e.start && e.end ? ` de ${keyLabel(e.start)} a ${keyLabel(e.end)}` : e.start ? ` desde ${keyLabel(e.start)}` : e.end ? ` até ${keyLabel(e.end)}` : '';
    if (e.freq === 'anual') return `todo ano em ${MONTHS[e.payMonth - 1].toLowerCase()}${splitText(e)}${range}`;
    return range ? range.trim() : 'todo mês';
  }
  function entryAmountLabel(e) {
    const shape = FIN_MAP[e.kind].shape;
    if (shape === 'dia') return money(e.amount);
    if (shape === 'parcelas') return `${money(e.amount)}/parcela`;
    if (shape === 'mes') return money(e.amount);
    return `${money(e.amount)}/${e.freq === 'anual' ? 'ano' : 'mês'}`;
  }

  // Compras do plano com parcelas: aparecem nas finanças, mas se editam pelo item.
  function planParcelEntries() {
    return state.items.filter(i => !isSecondary(i) && i.payment && considered(i)).map(i => {
      const flows = itemFlows(i).filter(f => f.parcel && f.key);
      if (!flows.length) return null;
      const pi = payInfo(i);
      return { item: i, pmt: pi.pmt, n: pi.n, from: flows[0].key, to: flows[flows.length - 1].key };
    }).filter(Boolean);
  }

  // ── Saldo atual e projeção ──
  // O saldo informado é o ponto de partida. Tudo o que acontece depois da data em que ele
  // foi atualizado (salário, contas, faturas, gastos, compras do plano) entra na projeção;
  // o que aconteceu antes já está dentro do saldo.
  function balanceTotal(f = state.finance) {
    const b = f.balance;
    const parts = f.banks.map(k => b.byBank[k.id]).concat([b.other]).filter(v => v !== null && v !== undefined);
    return parts.length ? round2(parts.reduce((a, v) => a + v, 0)) : null;
  }

  // Tudo o que entra e sai num mês, com a data em que acontece. Sem dia certo, a 1ª
  // quinzena vale dia 15 e a 2ª (ou sem quinzena) o último dia do mês.
  function monthEvents(key) {
    const f = state.finance;
    const { y, m } = splitKey(key);
    const day = d => `${key}-${String(Math.min(d, lastDay(y, m))).padStart(2, '0')}`;
    const halfDay = h => day(h === 1 ? 15 : 31);
    const ev = [];
    const [a, b] = netHalves();
    if (netMonthly() !== null) {
      if (startDay() > 1) {
        // Com o mês financeiro começando no dia do salário, o salário entra nesse dia;
        // a 2ª parte (quinzenal) entra 15 dias depois.
        const st = cycleStartISO(key);
        if (a + b && f.payFrequency !== 'quinzenal') ev.push({ date: st, v: a + b, label: 'Salário', type: 'in' });
        else { if (a) ev.push({ date: st, v: a, label: 'Salário, 1ª parte', type: 'in' }); if (b) ev.push({ date: addDaysISO(st, 15), v: b, label: 'Salário, 2ª parte', type: 'in' }); }
      } else {
        const two = a && b;
        if (a) ev.push({ date: halfDay(1), v: a, label: two ? 'Salário, 1ª quinzena' : 'Salário', type: 'in' });
        if (b) ev.push({ date: halfDay(2), v: b, label: two ? 'Salário, 2ª quinzena' : 'Salário', type: 'in' });
      }
    }
    const fm = financeMonth(y, m);
    if (fm.extras) {
      const names = excIn(key).filter(x => EXC_PRESETS[x.type].mode === 'soma').map(x => EXC_PRESETS[x.type].label).join(', ');
      ev.push({ date: halfDay(f.payFrequency === 'quinzenal' ? 2 : f.payHalf), v: fm.extras, label: names || 'Extras do mês', type: 'in' });
    }
    f.entries.forEach(e => {
      const v = calAmountIn(e, key);
      if (!v) return;
      const c = cardById(e.cardId);
      const date = c ? day(c.dueDay) : FIN_MAP[e.kind].shape === 'dia' ? e.date : halfDay(e.half || 2);
      const bill = c ? `card:${c.id}:${key}` : tracked(e) ? `${e.id}:${key}` : null;
      const pn = parcelNote(e, key);
      ev.push({ date, v: -v, label: e.name, bill, type: 'conta', card: c, note: pn ? `parcela ${pn}` : FIN_MAP[e.kind].one });
    });
    state.items.filter(i => !isSecondary(i) && considered(i)).forEach(i => itemFlows(i).filter(fl => fl.key === key).forEach(fl => {
      const c = i.payment && cardById(i.payment.cardId);
      let date = halfDay(2), bill = null;
      if (fl.parcel && c) { date = day(c.dueDay); if (i.status === 'comprado') bill = `card:${c.id}:${key}`; }
      else if (fl.parcel && !fl.first && i.status === 'comprado') { date = halfDay(i.half || 2); bill = `item:${i.id}:${key}`; }
      else if (fl.first && fl.bought && i.paidAt) date = i.paidAt;
      else if (fl.first && !fl.bought) date = halfDay(i.half || 2);
      // Parcela de compra já feita é conta; o resto é compra do plano.
      const isConta = i.status === 'comprado' && !fl.first;
      ev.push({ date, v: -fl.amount, label: i.name, bill, type: isConta ? 'conta' : 'compra', card: c,
        note: fl.parcel ? `parcela ${fl.parcel}/${i.payment.n}` : (fl.down ? 'entrada' : STATUS_MAP[i.status].label.toLowerCase()) });
    }));
    return ev;
  }

  // Saldo dia a dia, do dia do saldo até o fim de `untilKey`. Retorna o saldo no meio e
  // no fim de cada mês e o ponto mais baixo. null se não houver saldo informado.
  function projectBalance(untilKey) {
    const f = state.finance;
    const start = balanceTotal();
    const since = f.balance.updatedAt;
    if (start === null || !since) return null;
    const paidBefore = id => id && f.paid[id] && f.paid[id] <= since;
    // Todos os movimentos com data, do mês do saldo até um mês depois do último pedido.
    const ev = [];
    for (let k = since.slice(0, 7); k <= keyPlus(untilKey, 1); k = keyPlus(k, 1)) ev.push(...monthEvents(k));
    const list = ev.filter(e => e.date > since && !paidBefore(e.bill)).sort((x, z) => x.date.localeCompare(z.date));
    let run = start, low = { v: start, date: since }, p = 0;
    const months = {};
    // Cada mês (financeiro) fecha na véspera do início do seguinte; o "meio" é 15 dias depois do início.
    let bucket = null;
    const advance = limit => {
      while (p < list.length && list[p].date < limit) {
        run += list[p].v;
        if (run < low.v) low = { v: round2(run), date: list[p].date };
        bucket.push({ ...list[p], after: round2(run) });
        p++;
      }
    };
    for (let k = cycleOfDate(since); k <= untilKey; k = keyPlus(k, 1)) {
      const begin = round2(run);
      bucket = [];
      advance(addDaysISO(cycleStartISO(k), 15));
      const mid = round2(run);
      advance(cycleStartISO(keyPlus(k, 1)));
      months[k] = { mid, end: round2(run), begin, events: bucket };
    }
    return { start, since, months, low };
  }

  function balanceSVG(points) {
    const W = Math.round(Math.min(Math.max(($('finance').clientWidth || 640) - 36, 300), 820));
    const H = W < 480 ? 180 : 210, L = 62, R = 14, T = 14, B = 28;
    const vals = points.map(p => p.v);
    const hi = Math.max(0, ...vals), lo = Math.min(0, ...vals);
    const span = (hi - lo) || 1;
    const x = i => L + 8 + i * (W - L - R - 16) / Math.max(points.length - 1, 1);
    const y = v => T + (H - T - B) * (1 - (v - lo) / span);
    const path = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
    const ticks = [hi, (hi + lo) / 2, lo].map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="ch-grid"/><text x="${L - 8}" y="${y(v) + 4}" class="ch-ylab">${v < 0 ? '−' : ''}${compact(Math.abs(v))}</text>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Saldo projetado no fim de cada mês">
      ${ticks}
      ${lo < 0 ? `<line x1="${L}" x2="${W - R}" y1="${y(0)}" y2="${y(0)}" class="ch-zero"/>` : ''}
      <path d="${path}" class="ch-bal"/>
      ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.v)}" r="${p.short ? 3.5 : 2.5}" class="ch-bal-pt${p.v < 0 ? ' neg' : ''}"><title>${p.label}: ${money(p.v)}</title></circle>
        ${p.short ? `<text x="${x(i)}" y="${H - 8}" class="ch-xlab">${p.short}</text>` : ''}`).join('')}
    </svg>`;
  }

  // Conta no vermelho: o teclado numérico do celular não tem sinal de menos, daí o botão ±.
  const balInput = (attr, val) => `<div class="bal-field">${moneyInput(attr, val, 'não informado')}<button type="button" class="sign-btn" data-bal-sign aria-label="Trocar o sinal (saldo negativo)" title="Saldo negativo">±</button></div>`;

  function balanceCardHTML() {
    const f = state.finance;
    const total = balanceTotal();
    const since = f.balance.updatedAt;
    const rows = f.banks.length
      ? f.banks.map(b => setRow(b.name, 'Saldo em conta neste banco.', balInput(`data-bal-bank="${esc(b.id)}"`, f.balance.byBank[b.id] ?? null))).join('') +
        setRow('Fora dos bancos', 'Dinheiro em espécie, carteiras digitais, outra conta.', balInput('data-bal-other', f.balance.other))
      : setRow('Saldo em conta', 'Somando as contas que você usa no dia a dia.', balInput('data-bal-other', f.balance.other));
    let proj = '';
    if (total !== null && since) {
      const now = cycleOfDate(todayISO());
      const until = keyPlus(now, 11);
      const p = projectBalance(until);
      const thisEnd = p.months[now] ? p.months[now].end : total;
      const keys = Object.keys(p.months).filter(k => k >= now).slice(0, 12);
      const lowMonth = cycleOfDate(p.low.date);
      // Meio e fim de cada mês: só o fim esconderia o aperto de quem paga contas antes do salário.
      const points = keys.flatMap(k => [
        { v: p.months[k].mid, short: '', label: `Dia 15 de ${keyLabel(k)}` },
        { v: p.months[k].end, short: MONTHS_SHORT[splitKey(k).m - 1], label: `Fim de ${keyLabel(k)}` }
      ]);
      const stale = daysBetween(since, todayISO());
      proj = `<div class="stats mt-s">
          ${stat('Saldo agora', money(total), `informado em ${dateBR(since)}`, total < 0 ? 'bad' : '')}
          ${stat(`Fim de ${keyLabel(now)}`, money(thisEnd), 'com o que ainda falta acontecer no mês', thisEnd < 0 ? 'bad' : '')}
          ${stat('Ponto mais baixo', money(p.low.v), p.low.date > since ? `em ${dateBR(p.low.date)}, nos próximos 12 meses` : 'é o saldo de hoje', p.low.v < 0 ? 'bad' : '')}
          ${stat(`Fim de ${keyLabel(until)}`, money(p.months[until].end), 'se tudo sair como planejado', p.months[until].end < 0 ? 'bad' : 'good')}
        </div>
        ${p.low.v < 0 ? `<p class="bal-warn">O saldo fica negativo em ${keyLabel(lowMonth)}. Vale adiar alguma compra ou rever as contas daquele mês.</p>` : ''}
        ${points.length > 2 ? `<p class="lbl mt">Saldo projetado, quinzena a quinzena</p>${balanceSVG(points)}` : ''}
        ${stale > 30 ? `<p class="bal-warn soft">O saldo foi informado há ${stale} dias. Atualize para a projeção continuar realista.</p>` : ''}`;
    }
    return `<section class="card set-card" data-fin-card="saldo">
      <div class="card-head"><h3>Saldo atual</h3>${total !== null ? `<button type="button" class="link small" data-bal-today>Confirmar hoje</button>` : ''}</div>
      <p class="set-desc">Quanto você tem agora. Daqui para frente o app soma o que entra e desconta o que sai (contas, faturas, gastos e compras do plano) para mostrar como o saldo fica nos próximos meses. Atualize de vez em quando: é o que mantém a projeção perto da realidade.</p>
      ${rows}
      ${total !== null && f.banks.length ? `<p class="set-preview">Total: <b>${money(total)}</b></p>` : ''}
      <p class="err" data-bal-err role="alert"></p>
      ${proj}
    </section>`;
  }

  let finView = 'mes';
  let billTab = null;

  function billsCardHTML() {
    const bills = allBills();
    const soon = keyPlus(todayKey(), 1);
    const groups = {
      aberta: bills.filter(b => (b.status === 'aberta' || b.status === 'paga') && b.key <= soon).sort((a, z) => a.due.localeCompare(z.due)),
      atrasada: bills.filter(b => b.status === 'atrasada').sort((a, z) => a.due.localeCompare(z.due)),
      arquivada: bills.filter(b => b.status === 'arquivada').sort((a, z) => z.due.localeCompare(a.due))
    };
    if (!billTab) billTab = groups.atrasada.length ? 'atrasada' : 'aberta';
    const tracking = state.finance.cards.length || state.finance.entries.some(tracked) || state.items.some(i => i.status === 'comprado' && i.payment);
    if (!tracking) return '';
    const today = todayISO();
    const row = b => {
      const lines = b.lines.length ? b.lines.map(l => `${l.name}${l.note ? ' ' + l.note : ''}`) : [];
      const sub = [];
      if (b.status === 'atrasada') sub.push(`<span class="over">venceu há ${daysBetween(b.due, today)} dia${daysBetween(b.due, today) === 1 ? '' : 's'}</span>`);
      else sub.push(`vence ${dateBR(b.due)}`);
      if (b.paidAt) sub.push(`paga em ${dateBR(b.paidAt)}`);
      if (lines.length) sub.push(esc(lines.slice(0, 3).join(', ') + (lines.length > 3 ? ` e mais ${lines.length - 3}` : '')));
      return `<li class="bill ${b.status}">
        <div class="b-main"><span class="b-title">${esc(b.title)}${b.note ? ` <em class="tag">${b.note}</em>` : ''}</span><small>${sub.join(' · ')}</small></div>
        <div class="b-side"><b class="num">${money(b.amount)}</b>
          <button type="button" class="pay-btn${b.paidAt ? ' done' : ''}" data-pay="${esc(b.id)}" aria-pressed="${!!b.paidAt}">${b.paidAt ? 'Desfazer' : 'Paga'}</button></div>
      </li>`;
    };
    const list = groups[billTab];
    const empty = { aberta: 'Nada a vencer neste mês nem no próximo.', atrasada: 'Nenhuma conta atrasada.', arquivada: 'Nenhuma conta arquivada.' }[billTab];
    const old = billTab === 'arquivada' ? cleanable().length : 0;
    const total = round2(list.reduce((a, b) => a + (b.paidAt && billTab !== 'arquivada' ? 0 : b.amount), 0));
    return `<section class="card" id="billsCard">
      <div class="card-head"><p class="eyebrow">Contas a pagar</p>${list.length && billTab !== 'arquivada' ? `<p class="legend num">${money(total)}${billTab === 'aberta' ? ' a pagar' : ' em atraso'}</p>` : ''}</div>
      <div class="mini-seg bill-tabs mt-s" role="tablist" aria-label="Contas">
        ${[['aberta', 'A vencer'], ['atrasada', 'Atrasadas'], ['arquivada', 'Arquivadas']].map(([k, l]) => `<button type="button" role="tab" data-bill-tab="${k}" aria-checked="${billTab === k}" aria-selected="${billTab === k}">${l}${groups[k].length ? ` <span class="count${k === 'atrasada' ? ' bad' : ''}">${groups[k].length}</span>` : ''}</button>`).join('')}
      </div>
      ${list.length ? `<ul class="bill-list">${list.map(row).join('')}</ul>` : `<p class="stat-n">${empty}</p>`}
      ${old ? `<button type="button" class="ghost small" data-clean-now>Excluir as arquivadas há mais de um mês (${old})</button>` : ''}
      <p class="stat-n">Entram aqui as faturas dos cartões e, fora deles, parcelamentos, dívidas, extraordinários, despesas anuais e parcelas de compras já feitas, a partir de ${keyLabel(state.finance.billsFrom || todayKey())}. Conta paga que já venceu é arquivada sozinha; a que venceu sem pagamento fica como atrasada.</p>
    </section>`;
  }

  // Parcelas futuras ligadas ao cartão: o que já está comprometido do limite.
  function cardCommitted(c) {
    const from = keyPlus(todayKey(), 1);
    let t = 0;
    for (let k = from, i = 0; i < 72; i++, k = keyPlus(k, 1)) {
      state.finance.entries.filter(e => e.cardId === c.id && !(FIN_MAP[e.kind].shape === 'mensal' && e.freq !== 'anual')).forEach(e => { t += calAmountIn(e, k); });
      state.items.filter(i2 => i2.payment && i2.payment.cardId === c.id && considered(i2)).forEach(i2 => itemFlows(i2).forEach(fl => { if (fl.key === k && fl.parcel) t += fl.amount; }));
    }
    return round2(t);
  }

  function banksCardHTML() {
    const f = state.finance;
    const now = todayKey();
    const cardRow = c => {
      const lines = cardLines(c, now);
      // Prévia da fatura: contas do cartão, compras já feitas e as do plano que o filtro considera.
      const planned = planParcelsIn(now).filter(p => p.card && p.card.id === c.id && p.item.status !== 'comprado');
      const bill = round2(lines.reduce((a, l) => a + l.amount, 0) + planned.reduce((a, p) => a + p.v, 0));
      const comm = cardCommitted(c);
      return `<li><button type="button" class="fin-row" data-card-id="${esc(c.id)}">
        <span class="fr-main"><span class="fr-name">${esc(c.name)}</span><small>vence dia ${c.dueDay}, ${halfOfDay(c.dueDay)}ª quinzena${comm ? ` · ${money(comm)} em parcelas futuras${c.limit ? ` de ${money(c.limit)} de limite` : ''}` : (c.limit ? ` · limite ${money(c.limit)}` : '')}</small></span>
        <span class="fr-val num"><b>${money(bill)}</b><small>fatura de ${keyLabel(now)}</small></span>
      </button></li>`;
    };
    const noBank = f.cards.filter(c => !bankById(c.bankId));
    const blocks = f.banks.map(b => {
      const cards = f.cards.filter(c => c.bankId === b.id);
      return `<div class="fin-kind"><div class="fk-head"><button type="button" class="bank-name" data-bank-id="${esc(b.id)}">${esc(b.name)}</button><button type="button" class="link small" data-acct-add="card" data-bank="${esc(b.id)}">Adicionar cartão</button></div>
        ${cards.length ? `<ul class="fin-list">${cards.map(cardRow).join('')}</ul>` : '<p class="stat-n">Nenhum cartão neste banco.</p>'}</div>`;
    }).join('') + (noBank.length ? `<div class="fin-kind"><div class="fk-head"><p class="lbl">Sem banco</p></div><ul class="fin-list">${noBank.map(cardRow).join('')}</ul></div>` : '');
    return `<section class="card">
      <div class="card-head"><p class="eyebrow">Bancos e cartões</p><button type="button" class="ghost small no-mt" data-acct-add="bank">Adicionar banco</button></div>
      ${blocks || '<p class="stat-n">Cadastre os bancos e os cartões de cada um. Depois, vincule despesas, parcelamentos e compras do plano a um cartão: tudo vira uma fatura por mês, com vencimento no dia do cartão.</p>'}
    </section>`;
  }

  // Quem mexe nas finanças chama renderFinance(); ela redesenha a aba que estiver aberta.
  function renderFinance() { if (tab === 'despesas') renderExpenses(); else renderFinanceTab(); }

  function renderFinanceTab() {
    const f = state.finance;
    const years = finYears();
    if (finYear === null || !years.includes(finYear)) finYear = years.includes(ST().baseYear) ? ST().baseYear : years[0];
    $('finYear').innerHTML = years.map(y => `<option value="${y}"${y === finYear ? ' selected' : ''}>${y}</option>`).join('');
    const b = ST().budget;
    const net = netMonthly();
    const ratio = f.grossSalary && net !== null ? net / f.grossSalary : null;
    const quinz = f.payFrequency === 'quinzenal';
    const seg = (attr, opts, cur, label) => `<div class="mini-seg" role="radiogroup" aria-label="${label}">${opts.map(([v, l]) => `<button type="button" role="radio" ${attr}="${v}" aria-checked="${String(cur) === String(v)}">${l}</button>`).join('')}</div>`;

    let html = balanceCardHTML() + `<section class="card set-card" data-fin-card="salario">
      <div class="card-head"><h3>Salário</h3></div>
      <p class="set-desc">O líquido é o que cai na conta. O bruto serve para o app estimar 13º e férias nas exceções do orçamento.</p>
      ${setRow('Bruto', 'Por mês, antes dos descontos.', moneyInput('data-fin="grossSalary"', f.grossSalary, 'não informado'))}
      ${setRow('Como recebe', quinz ? 'Uma parte em cada quinzena, como adiantamento e saldo.' : 'Tudo de uma vez, uma vez por mês.', seg('data-pay-freq', [['mensal', 'Mensal'], ['quinzenal', 'Quinzenal']], f.payFrequency, 'Como recebe o salário'))}
      ${quinz
        ? setRow('Líquido na 1ª quinzena', 'Do dia 1 ao 15.', moneyInput('data-fin-half="0"', f.netHalves[0], 'não informado')) +
          setRow('Líquido na 2ª quinzena', 'Do dia 16 ao fim do mês.', moneyInput('data-fin-half="1"', f.netHalves[1], 'não informado'))
        : setRow('Líquido', 'O que cai na conta no mês.', moneyInput('data-fin="netSalary"', f.netSalary, 'não informado')) +
          setRow('Cai na', 'Em que parte do mês o dinheiro entra.', seg('data-pay-half', [[1, '1ª quinzena'], [2, '2ª quinzena']], f.payHalf, 'Quinzena do pagamento'))}
      <p class="set-preview">${[
        quinz && net !== null ? `${money(net)} de líquido por mês.` : '',
        ratio !== null ? `Você recebe ${pctFmt.format(ratio * 100)}% do bruto, proporção usada para estimar os descontos do 13º e das férias.` : 'Com bruto e líquido, o app estima os descontos do 13º e das férias.'
      ].filter(Boolean).join(' ')}</p>
      <p class="err" data-fin-err role="alert"></p>
    </section>`;

    // Resumo do ano
    const months = [];
    for (let m = 1; m <= 12; m++) months.push(financeMonth(finYear, m));
    const plan = computeYear(finYear, state.items.filter(i => !isSecondary(i)));
    const hasIncome = months.some(x => x.income !== null);
    const inSum = months.reduce((a, x) => a + (x.income || 0), 0);
    const outSum = months.reduce((a, x) => a + x.out, 0);
    html += `<section class="card">
      <div class="stats">
        ${stat('Entra no ano', hasIncome ? money(inSum) : '—', hasIncome ? `salário e extras de ${finYear}` : 'preencha o salário líquido')}
        ${stat('Sai no ano', money(outSum), `<button type="button" class="link inline" data-go-tab="despesas">ver na aba Despesas</button>`)}
        ${stat('Sobra no ano', hasIncome ? money(inSum - outSum) : '—', 'antes das compras do plano', hasIncome ? (inSum - outSum >= 0 ? 'good' : 'bad') : '')}
        ${stat('Parcelas do plano', money(plan.parcels), plan.parcels ? `de compras parceladas, em ${finYear}` : 'nenhuma compra parcelada no ano')}
      </div>
      <p class="fin-source">${b.source !== 'manual'
        ? `O orçamento das compras sai daqui: ${pctFmt.format(b.share)}% ${b.source === 'liquido' ? 'do líquido depois das dívidas e parcelamentos' : 'da sobra'} de cada mês, menos as parcelas do plano. No mês a mês, "compras" já vem com as parcelas descontadas. Dá para mudar em Ajustes.`
        : `O orçamento das compras está como valor fixo. <button type="button" class="link inline" data-fin-source>Usar a sobra daqui</button>`}</p>
    </section>`;

    // Contas a pagar
    html += billsCardHTML();

    // Bancos e cartões
    html += banksCardHTML();

    // Mês a mês, inteiro ou dividido em quinzenas
    const scale = Math.max(1, ...months.map(x => Math.max(x.income || 0, x.out)));
    // A divisão em quinzenas parte do dia 1; com outro início de mês, fica só a visão por mês.
    if (startDay() > 1) finView = 'mes';
    const viewSeg = startDay() > 1
      ? `<span class="legend">mês do dia ${startDay()} ao dia ${startDay() - 1}</span>`
      : `<div class="mini-seg" role="radiogroup" aria-label="Ver o mês a mês"><button type="button" role="radio" data-fin-view="mes" aria-checked="${finView === 'mes'}">Mês</button><button type="button" role="radio" data-fin-view="quinzena" aria-checked="${finView === 'quinzena'}">Quinzenas</button></div>`;
    if (finView === 'quinzena') {
      // A sobra que abre cada mês é o resultado do mês anterior (dezembro do ano anterior, para janeiro).
      let carry = Math.max(quinzenaMonth(finYear - 1, 12).res, 0);
      const proj = projectBalance(monthKey(finYear, 12));
      const rows = months.map((x, idx) => {
        const key = monthKey(finYear, idx + 1);
        const pm = proj && proj.months[key];
        // Com saldo informado, o caixa vem da projeção: é o dinheiro de verdade, não uma estimativa.
        const q = quinzenaMonth(finYear, idx + 1, pm ? 0 : carry);
        if (pm) { q.s1 = pm.mid; q.real = true; q.end = pm.end; q.carry = 0; }
        carry = Math.max(q.res, 0);
        const io = h => `<span class="q-io num">${h === 1 && q.carry ? `<span class="carry">${money(q.carry)} do mês anterior</span>` : ''}<span class="in">+${money(q.inc[h])}</span><span class="out">−${money(q.out[h] + q.plan[h])}</span></span>`;
        const loose = q.out[0] + q.plan[0];
        return `<li class="q-row clickable${q.s1 < 0 ? ' q-warn' : ''}" data-plan-month="${monthKey(finYear, idx + 1)}">
          <span class="m-name">${MONTHS_SHORT[idx]}</span>
          <div class="q-lines">
            <div class="q-line"><span class="q-h">1ª</span>${io(1)}<b class="num ${q.s1 < 0 ? 'over' : ''}" title="Em caixa no fim da 1ª quinzena">${money(q.s1)}</b></div>
            <div class="q-line"><span class="q-h">2ª</span>${io(2)}<b class="num ${q.res < 0 ? 'over' : ''}" title="Resultado do mês">${money(q.res)}</b></div>
            ${q.real ? `<p class="q-note">Saldo projetado: <b class="num ${q.end < 0 ? 'over' : ''}">${money(q.end)}</b> no fim do mês.</p>` : ''}
            ${loose ? `<p class="q-note">Sem quinzena definida: ${money(loose)}.</p>` : ''}
            ${q.s1 < 0 ? `<p class="q-note over">${q.real ? 'O saldo fica negativo' : `Falta ${money(-q.s1)}`} na 1ª quinzena.</p>` : ''}</div>
        </li>`;
      }).join('');
      html += `<section class="card">
        <div class="card-head"><p class="eyebrow">Mês a mês</p>${viewSeg}</div>
        <p class="stat-n">O que entra e sai em cada quinzena, contando despesas e compras do plano. Na 1ª, o valor à direita é o que fica em caixa: a partir do mês do saldo atual, é o saldo projetado; antes dele, a sobra do mês anterior. Na 2ª, é a sobra do mês. Faturas caem na quinzena do vencimento do cartão.</p>
        <ol class="months qmonths">${rows}</ol>
      </section>`;
    } else {
      html += `<section class="card">
      <div class="card-head"><p class="eyebrow">Mês a mês</p>${viewSeg}</div>
      <p class="legend leg-row"><span><i class="lg-in"></i>entra</span><span><i class="lg-out"></i>sai</span><span class="leg-hint">toque num mês para planejar ajustes só nele</span></p>
      <ol class="months">${(() => { const pj = projectBalance(monthKey(finYear, 12)); return months.map((x, idx) => {
        const pm = plan.months[idx];
        const bal = pj && pj.months[monthKey(finYear, idx + 1)];
        const forPlan = (b.source !== 'manual' && pm.budget !== null ? `<small>compras ${money(pm.budget)}</small>` : '')
          + (pm.parcels ? `<small class="parcel-note">parcelas ${money(pm.parcels)}</small>` : '');
        const tips = [];
        if (x.net !== null) tips.push(`salário: ${money(x.halves[0])} na 1ª quinzena e ${money(x.halves[1])} na 2ª`);
        if (x.extras) tips.push(`extras do mês: ${money(x.extras)}`);
        const extras = tips.length ? ` title="${tips.join('; ')}"` : '';
        return `<li class="mrow fin clickable" data-plan-month="${monthKey(finYear, idx + 1)}"${extras}>
          <span class="m-name">${MONTHS_SHORT[idx]}${x.extras ? '<i class="plus" title="Mês com extra"></i>' : ''}</span>
          <div class="fbars"><span class="fb-in" style="width:${(x.income || 0) / scale * 100}%"></span><span class="fb-out" style="width:${x.out / scale * 100}%"></span></div>
          <span class="m-val num"><b class="${x.balance !== null && x.balance < 0 ? 'over' : ''}">${x.balance === null ? money(-x.out) : money(x.balance)}</b><small>${x.balance === null ? 'só saídas' : 'sobra'}</small>${forPlan}${bal ? `<small class="${bal.end < 0 ? 'over' : 'bal-note'}">saldo ${money(bal.end)}</small>` : ''}</span>
        </li>`;
      }).join(''); })()}</ol>
    </section>`;
    }
    $('finance').innerHTML = html;
  }

  // ── Formulário de despesa ──
  let editingEntry = null;
  $('eKind').innerHTML = FIN_KINDS.map(k => `<option value="${k.key}">${k.one}</option>`).join('');

  let eFreq = 'mensal';
  $('eAnnMonth').innerHTML = MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');

  function fillCardSelect(sel, selected, emptyLabel) {
    const cards = state.finance.cards;
    sel.innerHTML = `<option value="">${emptyLabel}</option>` + cards.map(c => `<option value="${esc(c.id)}">${esc(cardName(c))}</option>`).join('');
    sel.value = selected && cards.some(c => c.id === selected) ? selected : '';
  }
  // Com cartão, a quinzena vem do vencimento dele e o campo só informa.
  function syncEntryCard() {
    const c = cardById($('eCard').value);
    $('eHalf').disabled = !!c;
    if (c) $('eHalf').value = String(halfOfDay(c.dueDay));
  }
  $('eCard').addEventListener('change', () => { syncEntryCard(); updateEntryHint(); });

  function fillCatSelect(selected) {
    const cats = state.finance.categories;
    $('eCat').innerHTML = '<option value="">Sem categoria</option>' + cats.map(c => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('') + '<option value="__new">Nova categoria…</option>';
    $('eCat').value = selected && cats.some(c => c.id === selected) ? selected : '';
    $('eNewCat').hidden = true;
    $('eNewCat').value = '';
  }
  $('eCat').addEventListener('change', () => {
    $('eNewCat').hidden = $('eCat').value !== '__new';
    if (!$('eNewCat').hidden) $('eNewCat').focus();
  });

  function syncEntryShape() {
    const k = FIN_MAP[$('eKind').value];
    $('eHalfBox').hidden = k.shape === 'dia';
    $('eName').placeholder = k.shape === 'dia' ? 'Ex.: Mercado do mês' : 'Ex.: Aluguel';
    document.querySelectorAll('#finForm [data-shape]').forEach(el => { el.hidden = el.dataset.shape !== k.shape; });
    const annual = k.shape === 'mensal' && eFreq === 'anual';
    document.querySelectorAll('#eFreq button').forEach(b => b.setAttribute('aria-checked', b.dataset.freq === eFreq));
    $('eAnnBox').hidden = !annual;
    $('eSplitBox').hidden = !(annual || k.shape === 'mes');
    $('eRate').closest('.field').hidden = !(Number($('eN').value) > 1);
    $('eKindHint').textContent = k.hint;
    $('eAmountLbl').textContent = k.shape === 'dia' ? 'Valor' : k.shape === 'parcelas' ? 'Valor da parcela' : k.shape === 'mes' ? 'Valor total' : annual ? 'Valor por ano' : 'Valor por mês';
    $('eMonthLbl').textContent = Number($('eN').value) > 1 ? 'Mês da 1ª parcela' : 'Mês';
    $('eRangeHint').textContent = annual
      ? 'Sem datas, repete todo ano. Use o fim para algo que você vai cancelar.'
      : 'Sem datas, vale para todos os meses. Só o início ou só o fim também serve.';
    updateEntryHint();
  }
  function updateEntryHint() {
    const k = FIN_MAP[$('eKind').value];
    const v = toNum($('eAmount').value);
    const n = Number($('eN').value) || 1;
    const rate = toNum($('eRate').value) || 0;
    let t = '';
    if (k.shape === 'dia') {
      const c = cardById($('eCard').value), d = $('eDate').value;
      if (c && /^\d{4}-\d{2}-\d{2}$/.test(d)) t = `Entra na fatura de ${keyLabel(cardChargeKey(c, d))}, que vence dia ${c.dueDay}. A fatura fecha ${closeDaysOf(c)} dias antes do vencimento.`;
    } else if (k.shape === 'parcelas') {
      const c = Number($('eCount').value), st = $('ePStart').value;
      if (v !== null && Number.isInteger(c) && c >= 1) t = `Ainda faltam ${money(round2(v * c))}`;
      if (t && isMonthKey(st)) t += `. Última parcela em ${keyLabel(keyPlus(st, c - 1))}.`;
      else if (t) t += '.';
    } else if (v !== null) {
      const annual = k.shape === 'mensal' && eFreq === 'anual';
      if (k.shape === 'mensal' && !annual) t = `${money(round2(v * 12))} por ano.`;
      else if (n > 1) {
        const pmt = installment(v, n, rate / 100);
        const total = round2(pmt * n);
        const first = annual ? MONTHS[Number($('eAnnMonth').value) - 1].toLowerCase() : (isMonthKey($('eMonth').value) ? keyLabel($('eMonth').value) : '');
        t = `${n}× de ${money(pmt)}${first ? `, a partir de ${first}` : ''}. Total ${money(total)}${total > v ? `, sendo ${money(round2(total - v))} de juros` : ', sem juros'}.`;
        if (annual && n > 12) t += ' Com mais de 12 parcelas, a de um ano se soma à do ano seguinte.';
      } else if (annual) t = `Equivale a ${money(round2(v / 12))} por mês, mas sai inteiro em ${MONTHS[Number($('eAnnMonth').value) - 1].toLowerCase()}.`;
    }
    $('eHint').textContent = t;
  }
  $('eFreq').addEventListener('click', ev => {
    const b = ev.target.closest('[data-freq]');
    if (!b) return;
    eFreq = b.dataset.freq;
    syncEntryShape();
  });
  ['eN'].forEach(id => $(id).addEventListener('input', syncEntryShape));
  ['eRate', 'eMonth'].forEach(id => $(id).addEventListener('input', updateEntryHint));
  $('eAnnMonth').addEventListener('change', updateEntryHint);
  $('eDate').addEventListener('input', updateEntryHint);
  $('eKind').addEventListener('change', () => {
    const sug = KIND_CAT[$('eKind').value];
    if (!$('eCat').value && sug && catById(sug)) $('eCat').value = sug;
    syncEntryShape();
  });
  ['eAmount', 'eCount', 'ePStart'].forEach(id => $(id).addEventListener('input', updateEntryHint));

  function openEntry(id, kind) {
    const e = id ? state.finance.entries.find(x => x.id === id) : null;
    editingEntry = e;
    $('finTitle').textContent = e ? 'Editar despesa' : 'Nova despesa';
    $('finSave').textContent = e ? 'Salvar alterações' : 'Adicionar';
    $('finDel').hidden = !e;
    disarmFin();
    $('finErr').textContent = '';
    $('eKind').value = e ? e.kind : (kind || 'fixo');
    if ($('eKind').value === 'gasto') { $('finTitle').textContent = e ? 'Editar gasto' : 'Registrar gasto'; $('finSave').textContent = e ? 'Salvar alterações' : 'Registrar'; }
    $('eName').value = e ? e.name : '';
    $('eAmount').value = e ? priceToInput(e.amount) : '';
    const shape = FIN_MAP[$('eKind').value].shape;
    const next = (() => { const d = new Date(); return monthKey(d.getFullYear(), d.getMonth() + 1); })();
    $('eStart').value = e && shape === 'mensal' && e.start ? e.start : '';
    $('eEnd').value = e && shape === 'mensal' && e.end ? e.end : '';
    $('ePStart').value = e && shape === 'parcelas' ? e.start : next;
    $('eCount').value = e && shape === 'parcelas' ? e.count : '';
    $('eMonth').value = e && shape === 'mes' ? e.month : monthKey(finYear || ST().baseYear, 1);
    eFreq = e && e.freq === 'anual' ? 'anual' : 'mensal';
    $('eDate').value = e && e.date ? e.date : todayISO();
    fillCatSelect(e ? e.catId : (KIND_CAT[$('eKind').value] && catById(KIND_CAT[$('eKind').value]) ? KIND_CAT[$('eKind').value] : (expCat && catById(expCat) ? expCat : null)));
    fillCardSelect($('eCard'), e ? e.cardId : null, state.finance.cards.length ? 'Débito, boleto ou Pix' : 'Sem cartão cadastrado');
    $('eHalf').value = e && e.half ? String(e.half) : '';
    syncEntryCard();
    $('eAnnMonth').value = String(e && e.payMonth ? e.payMonth : 1);
    $('eN').value = e && e.n > 1 ? e.n : '';
    $('eRate').value = e && e.rate ? pctToInput(e.rate) : '';
    syncEntryShape();
    openSheet($('finSheet'), e ? $('finSheet') : $('eName'));
  }

  $('finForm').addEventListener('submit', ev => {
    ev.preventDefault();
    const err = (msg, el) => { $('finErr').textContent = msg; if (el) el.focus(); };
    const kind = $('eKind').value;
    const shape = FIN_MAP[kind].shape;
    const name = $('eName').value.trim();
    if (!name) return err('Dê um nome à despesa.', $('eName'));
    const amount = toNum($('eAmount').value);
    if (amount === null || amount <= 0) return err(`Informe o valor, como ${ex(89.9)} ou ${ex(1200)}.`, $('eAmount'));
    const x = { kind, name, amount, freq: 'mensal', start: null, end: null, month: null, count: null, payMonth: null, n: 1, rate: 0, date: null, catId: null };
    if ($('eCat').value === '__new') {
      const cname = $('eNewCat').value.trim();
      if (!cname) return err('Dê um nome à nova categoria.', $('eNewCat'));
      const found = state.finance.categories.find(c => c.name.toLocaleLowerCase('pt-BR') === cname.toLocaleLowerCase('pt-BR'));
      if (found) x.catId = found.id;
      else {
        const used = new Set(state.finance.categories.map(c => c.color));
        const nc = { id: uid(), name: cname.slice(0, 40), color: CAT_COLORS.find(c => !used.has(c)) || CAT_COLORS[0] };
        state.finance.categories.push(nc);
        x.catId = nc.id;
      }
    } else x.catId = $('eCat').value || null;
    const readSplit = () => {
      const nRaw = $('eN').value.trim();
      const n = nRaw ? Number(nRaw) : 1;
      if (!Number.isInteger(n) || n < 1 || n > 60) return 'Informe de 1 a 60 parcelas (1 é à vista).';
      const rate = n > 1 && $('eRate').value.trim() ? toNum($('eRate').value) : 0;
      if (rate === null || rate < 0 || rate > 100) return `Informe os juros em % ao mês, como ${pctFmt.format(1.5)}. Sem juros, deixe vazio.`;
      x.n = n; x.rate = n > 1 ? rate : 0;
      return null;
    };
    if (shape === 'dia') {
      const d = $('eDate').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return err('Informe a data do gasto.', $('eDate'));
      x.date = d;
    } else if (shape === 'mensal') {
      const st = $('eStart').value, en = $('eEnd').value;
      if (st && !isMonthKey(st)) return err('O início precisa ser um mês, como 2027-03.', $('eStart'));
      if (en && !isMonthKey(en)) return err('O fim precisa ser um mês, como 2027-12.', $('eEnd'));
      if (st && en && en < st) return err('O fim não pode vir antes do início.', $('eEnd'));
      x.start = st || null; x.end = en || null;
      if (eFreq === 'anual') {
        x.freq = 'anual';
        x.payMonth = Number($('eAnnMonth').value);
        const msg = readSplit();
        if (msg) return err(msg, $('eN'));
      }
    } else if (shape === 'parcelas') {
      const st = $('ePStart').value, c = Number($('eCount').value);
      if (!isMonthKey(st)) return err('Escolha o mês da próxima parcela.', $('ePStart'));
      if (!Number.isInteger(c) || c < 1 || c > 420) return err('Informe quantas parcelas faltam.', $('eCount'));
      x.start = st; x.count = c;
    } else {
      const mo = $('eMonth').value;
      if (!isMonthKey(mo)) return err('Escolha o mês.', $('eMonth'));
      x.month = mo;
      const msg = readSplit();
      if (msg) return err(msg, $('eN'));
    }
    x.cardId = $('eCard').value || null;
    x.half = x.cardId || shape === 'dia' ? null : ($('eHalf').value ? Number($('eHalf').value) : null);
    if (editingEntry) Object.assign(editingEntry, x);
    else state.finance.entries.push({ id: uid(), since: todayISO(), ...x });
    const wasNew = !editingEntry;
    markChanged();
    closeSheet();
    renderFinance();
    toast(shape === 'dia' ? (wasNew ? 'Gasto registrado' : 'Gasto atualizado') : (wasNew ? 'Despesa adicionada' : 'Despesa atualizada'));
  });

  let finArm;
  function disarmFin() { clearTimeout(finArm); $('finDel').classList.remove('armed'); $('finDel').textContent = 'Excluir'; }
  $('finDel').addEventListener('click', () => {
    const btn = $('finDel');
    if (!btn.classList.contains('armed')) { btn.classList.add('armed'); btn.textContent = 'Confirmar'; finArm = setTimeout(disarmFin, 3000); return; }
    disarmFin();
    state.finance.entries = state.finance.entries.filter(x => x !== editingEntry);
    forgetSource(editingEntry.id);
    Object.values(state.finance.overrides).forEach(o => { delete o[editingEntry.id]; });
    markChanged();
    closeSheet();
    renderFinance();
    toast('Despesa excluída');
  });

  // Quando algo some (despesa, cartão), os registros de pagamento dele vão junto.
  function forgetSource(src) {
    const f = state.finance;
    Object.keys(f.paid).forEach(k => { if (k.startsWith(src + ':')) delete f.paid[k]; });
    delete f.cleared[src];
  }

  let acctMode = 'bank', editingAcct = null;
  function openAcct(mode, id, bankId) {
    const f = state.finance;
    acctMode = mode;
    editingAcct = id ? (mode === 'bank' ? bankById(id) : cardById(id)) : null;
    const isCard = mode === 'card';
    if (isCard && !f.banks.length && !editingAcct) { toast('Cadastre um banco antes do cartão'); openAcct('bank'); return; }
    $('acctTitle').textContent = `${editingAcct ? 'Editar' : 'Novo'} ${isCard ? 'cartão' : 'banco'}`;
    $('acctSave').textContent = editingAcct ? 'Salvar alterações' : 'Adicionar';
    $('acctDel').hidden = !editingAcct;
    disarmAcct();
    $('acctErr').textContent = '';
    document.querySelector('#acctForm [data-acct="card"]').hidden = !isCard;
    $('aNameLbl').textContent = isCard ? 'Nome do cartão' : 'Nome do banco';
    $('aName').placeholder = isCard ? 'Ex.: Roxinho, Black, Platinum' : 'Ex.: Nubank, Itaú, Inter';
    $('aName').value = editingAcct ? editingAcct.name : '';
    if (isCard) {
      $('aBank').innerHTML = f.banks.map(b => `<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('');
      $('aBank').value = editingAcct ? (editingAcct.bankId || f.banks[0].id) : (bankId || f.banks[0].id);
      $('aDue').value = editingAcct ? editingAcct.dueDay : '';
      $('aLimit').value = editingAcct && editingAcct.limit !== null ? priceToInput(editingAcct.limit) : '';
      $('aClose').value = editingAcct && editingAcct.closeDays !== null && editingAcct.closeDays !== undefined ? editingAcct.closeDays : '';
      $('aClose').placeholder = `padrão: ${ST().closeDays}`;
      updateAcctHint();
    }
    openSheet($('acctSheet'), editingAcct ? $('acctSheet') : $('aName'));
  }
  function updateAcctHint() {
    const d = Number($('aDue').value);
    const cRaw = $('aClose').value.trim();
    const cd = cRaw === '' ? ST().closeDays : Number(cRaw);
    $('aHint').textContent = Number.isInteger(d) && d >= 1 && d <= 31
      ? `A fatura vence todo dia ${d}${d > 28 ? ' (ou no último dia, nos meses mais curtos)' : ''}, na ${halfOfDay(d)}ª quinzena, e fecha ${cd} dia${cd === 1 ? '' : 's'} antes${cRaw === '' ? ' (padrão do menu)' : ''}.`
      : 'O dia do vencimento decide em que quinzena a fatura cai.';
  }
  $('aDue').addEventListener('input', updateAcctHint);
  $('aClose').addEventListener('input', updateAcctHint);

  $('acctForm').addEventListener('submit', ev => {
    ev.preventDefault();
    const f = state.finance;
    const err = (msg, el) => { $('acctErr').textContent = msg; if (el) el.focus(); };
    const name = $('aName').value.trim();
    if (!name) return err(acctMode === 'card' ? 'Dê um nome ao cartão.' : 'Dê um nome ao banco.', $('aName'));
    if (acctMode === 'bank') {
      if (editingAcct) editingAcct.name = name;
      else f.banks.push({ id: uid(), name });
    } else {
      const day = Number($('aDue').value);
      if (!Number.isInteger(day) || day < 1 || day > 31) return err('Informe o dia do vencimento, de 1 a 31.', $('aDue'));
      const raw = $('aLimit').value.trim();
      const limit = raw ? toNum(raw) : null;
      if (raw && (limit === null || limit < 0)) return err('Informe o limite ou deixe vazio.', $('aLimit'));
      const cRaw = $('aClose').value.trim();
      const closeDays = cRaw === '' ? null : Number(cRaw);
      if (closeDays !== null && (!Number.isInteger(closeDays) || closeDays < 0 || closeDays > 20)) return err('O fechamento precisa ser de 0 a 20 dias antes do vencimento, ou vazio para usar o padrão.', $('aClose'));
      const data = { name, bankId: $('aBank').value || null, dueDay: day, limit, closeDays };
      if (editingAcct) Object.assign(editingAcct, data);
      else f.cards.push({ id: uid(), ...data });
    }
    const wasNew = !editingAcct;
    markChanged();
    closeSheet();
    renderFinance();
    toast(`${acctMode === 'card' ? 'Cartão' : 'Banco'} ${wasNew ? 'adicionado' : 'atualizado'}`);
  });

  let acctArm;
  function disarmAcct() { clearTimeout(acctArm); $('acctDel').classList.remove('armed'); $('acctDel').textContent = 'Excluir'; }
  function removeCard(c) {
    const f = state.finance;
    f.cards = f.cards.filter(x => x !== c);
    f.entries.forEach(e => { if (e.cardId === c.id) e.cardId = null; });
    state.items.forEach(i => { if (i.payment && i.payment.cardId === c.id) i.payment.cardId = null; });
    forgetSource('card:' + c.id);
  }
  $('acctDel').addEventListener('click', () => {
    const btn = $('acctDel');
    const f = state.finance;
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed');
      const n = acctMode === 'bank' ? f.cards.filter(c => c.bankId === editingAcct.id).length : 0;
      btn.textContent = n ? `Excluir com ${n} cartão${n > 1 ? 'ões' : ''}` : 'Confirmar';
      acctArm = setTimeout(disarmAcct, 4000);
      return;
    }
    disarmAcct();
    if (acctMode === 'bank') {
      f.cards.filter(c => c.bankId === editingAcct.id).forEach(removeCard);
      // O dinheiro do banco não some: o saldo dele passa para "fora dos bancos".
      const moved = f.balance.byBank[editingAcct.id];
      if (moved !== undefined && moved !== null) f.balance.other = round2((f.balance.other || 0) + moved);
      delete f.balance.byBank[editingAcct.id];
      f.banks = f.banks.filter(b => b !== editingAcct);
    } else removeCard(editingAcct);
    markChanged();
    closeSheet();
    renderFinance();
    toast(acctMode === 'bank' ? 'Banco excluído. O que estava nos cartões dele ficou sem cartão.' : 'Cartão excluído. O que estava nele ficou sem cartão.');
  });

  // ── Exclusão das contas arquivadas ──
  function doCleanup() {
    const r = runCleanup();
    state.finance.cleanup.snoozeUntil = null;
    markChanged();
    closeSheet();
    if (tab === 'financas') renderFinance();
    toast(r.bills ? `${r.bills} conta${r.bills > 1 ? 's' : ''} arquivada${r.bills > 1 ? 's' : ''} excluída${r.bills > 1 ? 's' : ''}${r.entries ? `, e ${r.entries} despesa${r.entries > 1 ? 's' : ''} que já tinha${r.entries > 1 ? 'm' : ''} terminado` : ''}` : 'Nada para excluir');
  }
  // Na abertura do app: se há arquivadas há mais de um mês, pergunta o que fazer.
  function checkCleanup() {
    const c = state.finance.cleanup;
    if (c.never) return;
    if (c.snoozeUntil && todayISO() < c.snoozeUntil) return;
    const n = cleanable().length;
    if (!n) return;
    $('cleanText').textContent = `${n === 1 ? 'Há 1 conta paga e arquivada' : `Há ${n} contas pagas e arquivadas`} há mais de um mês. O que você quer fazer?`;
    $('cleanLaterNote').textContent = `Pergunto de novo em ${dateBR(addDaysISO(todayISO(), 15))}.`;
    openSheet($('cleanSheet'));
  }
  $('cleanNow').addEventListener('click', doCleanup);
  $('cleanLater').addEventListener('click', () => {
    state.finance.cleanup.snoozeUntil = addDaysISO(todayISO(), 15);
    markChanged();
    closeSheet();
    toast(`Combinado. Pergunto de novo em ${dateBR(state.finance.cleanup.snoozeUntil)}.`);
  });
  $('cleanNever').addEventListener('click', () => {
    state.finance.cleanup.never = true;
    markChanged();
    closeSheet();
    toast('Aviso desligado. Dá para religar em Ajustes.');
  });

  function onMoneyClick(e) {
    const go = e.target.closest('[data-go-tab]');
    if (go) { setTab(go.dataset.goTab); return; }
    const pt = e.target.closest('[data-chart-month]');
    if (pt) { const m = Number(pt.dataset.chartMonth); expPeriod = expPeriod === m ? 0 : m; renderExpenses(); return; }
    const cf = e.target.closest('[data-cat-filter]');
    if (cf) { const id = cf.dataset.catFilter; expCat = expCat === id ? null : id; showAllGastos = false; renderExpenses(); return; }
    if (e.target.closest('[data-gastos-all]')) { showAllGastos = !showAllGastos; renderExpenses(); return; }
    if (e.target.closest('[data-cat-add]')) {
      const used = new Set(state.finance.categories.map(c => c.color));
      const color = CAT_COLORS.find(c => !used.has(c)) || CAT_COLORS[state.finance.categories.length % CAT_COLORS.length];
      const c = { id: uid(), name: 'Nova categoria', color };
      state.finance.categories.push(c);
      markChanged();
      renderExpenses();
      const input = $('expenses').querySelector(`[data-cat="${c.id}"] [data-cat-name]`);
      if (input) { input.focus(); input.select(); }
      return;
    }
    const del = e.target.closest('[data-cat-del]');
    if (del) {
      const id = del.closest('[data-cat]').dataset.cat;
      const n = state.finance.entries.filter(x => x.catId === id).length;
      if (n && !confirm(`${n} despesa${n > 1 ? 's ficam' : ' fica'} sem categoria. Apagar a categoria?`)) return;
      state.finance.categories = state.finance.categories.filter(c => c.id !== id);
      state.finance.entries.forEach(x => { if (x.catId === id) x.catId = null; });
      if (expCat === id) expCat = null;
      markChanged();
      renderExpenses();
      return;
    }
    onFinanceClick(e);
  }
  $('finance').addEventListener('click', onMoneyClick);
  $('pane-despesas').addEventListener('click', onMoneyClick);
  $('pane-despesas').addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-exp-plan]')) { expWithPlan = t.checked; renderExpenses(); return; }
    if (t.matches('[data-exp-period]')) { expPeriod = Number(t.value); renderExpenses(); return; }
    const row = t.closest('[data-cat]');
    if (!row) return;
    const c = catById(row.dataset.cat);
    if (!c) return;
    if (t.matches('[data-cat-name]')) {
      const name = t.value.trim();
      if (!name) { t.value = c.name; return; }
      c.name = name.slice(0, 40);
    } else if (t.matches('[data-cat-color]')) c.color = t.value;
    markChanged();
    renderExpenses();
  });
  // A cor muda na hora enquanto a pessoa arrasta no seletor.
  $('pane-despesas').addEventListener('input', e => {
    if (e.target.matches('[data-cat-color]')) e.target.closest('.cat-color').style.background = e.target.value;
  });
  $('expYear').addEventListener('change', e => { finYear = Number(e.target.value); expPeriod = 0; renderExpenses(); });

  function onFinanceClick(e) {
    const pm = e.target.closest('[data-plan-month]');
    if (pm) { openPlan(pm.dataset.planMonth); return; }
    const add = e.target.closest('[data-fin-add]');
    if (add) { openEntry(null, add.dataset.finAdd || null); return; }
    const row = e.target.closest('[data-fin-id]');
    if (row) { openEntry(row.dataset.finId); return; }
    const it = e.target.closest('[data-item]');
    if (it) { openItem(it.dataset.item); return; }
    const payBtn = e.target.closest('[data-pay]');
    if (payBtn) {
      const f = state.finance;
      const id = payBtn.dataset.pay;
      if (f.paid[id]) { delete f.paid[id]; toast('Pagamento desfeito'); }
      else { f.paid[id] = todayISO(); toast('Marcada como paga'); }
      markChanged();
      renderFinance();
      return;
    }
    const tabBtn = e.target.closest('[data-bill-tab]');
    if (tabBtn) { billTab = tabBtn.dataset.billTab; renderFinance(); return; }
    if (e.target.closest('[data-clean-now]')) { doCleanup(); return; }
    const viewBtn = e.target.closest('[data-fin-view]');
    if (viewBtn) { finView = viewBtn.dataset.finView; renderFinance(); return; }
    const acctAdd = e.target.closest('[data-acct-add]');
    if (acctAdd) { openAcct(acctAdd.dataset.acctAdd, null, acctAdd.dataset.bank || null); return; }
    const cardRow = e.target.closest('[data-card-id]');
    if (cardRow) { openAcct('card', cardRow.dataset.cardId); return; }
    const bankRow = e.target.closest('[data-bank-id]');
    if (bankRow) { openAcct('bank', bankRow.dataset.bankId); return; }
    const freqBtn = e.target.closest('[data-pay-freq]');
    if (freqBtn) {
      const f = state.finance;
      const to = freqBtn.dataset.payFreq;
      if (f.payFrequency === to) return;
      // Ao trocar, o total do mês continua o mesmo: dividido ao meio, ou somado de volta.
      if (to === 'quinzenal' && f.netHalves[0] === null && f.netHalves[1] === null && f.netSalary !== null) {
        const half = round2(f.netSalary / 2);
        f.netHalves = [half, round2(f.netSalary - half)];
      }
      f.payFrequency = to;
      f.netSalary = netMonthly();
      markChanged();
      renderFinance();
      if (to === 'quinzenal' && f.netSalary !== null) toast('Dividi o líquido ao meio. Ajuste com os valores do seu holerite.');
      return;
    }
    const halfBtn = e.target.closest('[data-pay-half]');
    if (halfBtn) {
      state.finance.payHalf = Number(halfBtn.dataset.payHalf) === 1 ? 1 : 2;
      markChanged();
      renderFinance();
      return;
    }
    const sign = e.target.closest('[data-bal-sign]');
    if (sign) {
      const input = sign.parentElement.querySelector('input');
      if (!input.value) return;
      input.value = input.value.startsWith('-') ? input.value.slice(1) : '-' + input.value;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      return;
    }
    if (e.target.closest('[data-bal-today]')) {
      state.finance.balance.updatedAt = todayISO();
      markChanged();
      renderFinance();
      toast('Saldo confirmado com a data de hoje');
      return;
    }
    if (e.target.closest('[data-fin-source]')) {
      ST().budget.source = 'financas';
      markChanged();
      renderFinance();
      toast(`Orçamento das compras: ${pctFmt.format(ST().budget.share)}% da sobra de cada mês`);
    }
  }

  $('finance').addEventListener('change', e => {
    const t = e.target;
    if (!t.dataset.fin && t.dataset.finHalf === undefined) return;
    const raw = t.value.trim();
    const v = raw ? toNum(raw) : null;
    const errEl = $('finance').querySelector('[data-fin-err]');
    if (raw && (v === null || v < 0)) { errEl.textContent = `Informe um valor, como ${ex(5200)} ou ${ex(4380.55)}, ou deixe vazio.`; return; }
    errEl.textContent = '';
    const f = state.finance;
    if (t.dataset.fin) f[t.dataset.fin] = v;
    else { f.netHalves[Number(t.dataset.finHalf)] = v; f.netSalary = netMonthly(); }
    markChanged();
    renderFinance();
    const net = netMonthly();
    if (f.grossSalary !== null && net !== null && net > f.grossSalary) toast('O líquido ficou maior que o bruto. Confira os valores.');
  });
  $('finYear').addEventListener('change', e => { finYear = Number(e.target.value); renderFinance(); });
  $('finance').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.balBank === undefined && t.dataset.balOther === undefined) return;
    const raw = t.value.trim();
    const v = raw ? toNum(raw) : null;
    if (raw && v === null) { $('finance').querySelector('[data-bal-err]').textContent = `Informe o saldo, como ${ex(3250)}.`; return; }
    const b = state.finance.balance;
    if (t.dataset.balBank !== undefined) b.byBank[t.dataset.balBank] = v; else b.other = v;
    b.updatedAt = todayISO();
    markChanged();
    renderFinance();
  });


  // ─────────────────────────────────────────────────────────
  // Despesas: gastos, categorias e gráficos
  // ─────────────────────────────────────────────────────────

  const catById = id => (id && state.finance.categories.find(c => c.id === id)) || null;
  const NO_CAT = { id: '', name: 'Sem categoria', color: '#ADB5BD' };
  const PLAN_CAT = { id: '__plan', name: 'Compras do plano', color: 'var(--accent)' };
  const catOf = e => catById(e.catId) || NO_CAT;

  let expPeriod = 0;          // 0 = ano todo; 1–12 = um mês
  let expWithPlan = false;    // incluir compras do plano nos gráficos
  let expCat = null;          // categoria filtrando as listas (id, '' para sem categoria)
  let showAllGastos = false;

  // Compras do plano (o que sai do bolso no mês: compra à vista, entrada ou parcela).
  function planOut(key) {
    let t = 0;
    state.items.filter(i => !isSecondary(i) && considered(i))
      .forEach(i => itemFlows(i).forEach(fl => { if (fl.cycle === key) t += fl.amount; }));
    return round2(t);
  }

  // Valor por categoria num conjunto de meses.
  function byCategory(keys) {
    const map = new Map();
    const add = (cat, v) => { if (!v) return; const x = map.get(cat.id) || { cat, v: 0 }; x.v += v; map.set(cat.id, x); };
    state.finance.entries.forEach(e => { const c = catOf(e); keys.forEach(k => add(c, entryAmountIn(e, k))); });
    if (expWithPlan) keys.forEach(k => add(PLAN_CAT, planOut(k)));
    return [...map.values()].map(x => ({ ...x, v: round2(x.v) })).sort((a, z) => z.v - a.v);
  }

  const compact = v => hidden ? '•••' : fmtCompact.format(v);

  // Linha do tempo: despesas por mês e, se o salário estiver preenchido, o que entra.
  function timelineSVG(outs, ins) {
    // O desenho usa a largura real do cartão, para o texto sair no tamanho certo no celular.
    const W = Math.round(Math.min(Math.max(($('expenses').clientWidth || 640) - 36, 300), 820));
    const H = W < 480 ? 210 : 240, L = 62, R = 14, T = 18, B = 30;
    const max = Math.max(1, ...outs, ...ins.filter(v => v !== null));
    const step = Math.pow(10, Math.floor(Math.log10(max)));
    const top = Math.ceil(max / step) * step;
    const x = i => L + 8 + i * (W - L - R - 16) / 11;
    const y = v => T + (H - T - B) * (1 - v / top);
    const grid = [0, .25, .5, .75, 1].map(f => `<line x1="${L}" x2="${W - R}" y1="${y(top * f)}" y2="${y(top * f)}" class="ch-grid"/><text x="${L - 8}" y="${y(top * f) + 4}" class="ch-ylab">${compact(top * f)}</text>`).join('');
    const path = vals => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const area = `${path(outs)} L${x(11)},${y(0)} L${x(0)},${y(0)} Z`;
    const hasIn = ins.some(v => v !== null);
    const labels = MONTHS_SHORT.map((m, i) => `<text x="${x(i)}" y="${H - 8}" class="ch-xlab${expPeriod === i + 1 ? ' on' : ''}">${m}</text>`).join('');
    const dots = outs.map((v, i) => `<g class="ch-pt${expPeriod === i + 1 ? ' on' : ''}" data-chart-month="${i + 1}" tabindex="0" role="button" aria-label="${MONTHS[i]}: ${money(v)}">
        <rect x="${x(i) - (W - L) / 24}" y="${T}" width="${(W - L) / 12}" height="${H - T - B}" class="ch-hit"/>
        <circle cx="${x(i)}" cy="${y(v)}" r="${expPeriod === i + 1 ? 6 : 4}"/>
        ${expPeriod === i + 1 ? `<text x="${Math.min(Math.max(x(i), L + 40), W - R - 40)}" y="${Math.max(y(v) - 12, T + 10)}" class="ch-val">${money(v)}</text>` : ''}
      </g>`).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Despesas por mês">
      ${grid}
      <path d="${area}" class="ch-area"/>
      ${hasIn ? `<path d="${path(ins.map(v => v || 0))}" class="ch-in"/>` : ''}
      <path d="${path(outs)}" class="ch-out"/>
      ${dots}${labels}
    </svg>`;
  }

  // Rosca por categoria: cada fatia é um círculo com traço tracejado no tamanho da fatia.
  function donutSVG(rows, total) {
    const r = 70, C = 2 * Math.PI * r;
    let acc = 0;
    const segs = rows.map(x => {
      const len = total ? x.v / total * C : 0;
      const seg = `<circle r="${r}" cx="100" cy="100" fill="none" stroke="${x.cat.color}" stroke-width="26"
        stroke-dasharray="${Math.max(len - 1.5, 0.01)} ${C}" stroke-dashoffset="${-acc}" transform="rotate(-90 100 100)"
        class="dn-seg${expCat !== null && expCat !== x.cat.id ? ' dim' : ''}" data-cat-filter="${esc(x.cat.id)}"><title>${esc(x.cat.name)}: ${money(x.v)}</title></circle>`;
      acc += len;
      return seg;
    }).join('');
    return `<svg class="donut" viewBox="0 0 200 200" role="img" aria-label="Despesas por categoria">
      <circle r="${r}" cx="100" cy="100" fill="none" class="dn-track" stroke-width="26"/>
      ${segs}
      <text x="100" y="96" class="dn-total">${compact(total)}</text>
      <text x="100" y="116" class="dn-sub">${expPeriod ? MONTHS[expPeriod - 1] : 'no ano'}</text>
    </svg>`;
  }

  function renderExpenses() {
    const f = state.finance;
    const years = finYears();
    if (finYear === null || !years.includes(finYear)) finYear = years.includes(ST().baseYear) ? ST().baseYear : years[0];
    $('expYear').innerHTML = years.map(y => `<option value="${y}"${y === finYear ? ' selected' : ''}>${y}</option>`).join('');
    const keys = MONTHS.map((_, i) => monthKey(finYear, i + 1));
    const months = keys.map((k, i) => financeMonth(finYear, i + 1));
    const outs = keys.map((k, i) => round2(months[i].out + (expWithPlan ? planOut(k) : 0)));
    const ins = months.map(x => x.income);
    const matches = e => expCat === null || (catOf(e).id === expCat);
    let html = '';

    // ── Gráficos ──
    const periodKeys = expPeriod ? [keys[expPeriod - 1]] : keys;
    const cats = byCategory(periodKeys);
    const catTotal = round2(cats.reduce((a, x) => a + x.v, 0));
    const yearOut = round2(outs.reduce((a, v) => a + v, 0));
    const peak = outs.indexOf(Math.max(...outs));
    if (yearOut) {
      html += `<section class="card">
        <div class="card-head"><p class="eyebrow">Linha do tempo</p>
          <p class="legend"><span><i class="lg-out"></i>despesas</span>${ins.some(v => v !== null) ? '<span><i class="lg-in"></i>entradas</span>' : ''}</p></div>
        ${timelineSVG(outs, ins)}
        <p class="stat-n">${money(yearOut)} em ${finYear}, média de ${money(round2(yearOut / 12))} por mês. O mês mais caro é ${MONTHS[peak].toLowerCase()}, com ${money(outs[peak])}. Toque num mês para ver as categorias dele.</p>
        <label class="check mt-s"><input type="checkbox" data-exp-plan ${expWithPlan ? 'checked' : ''}><span>Incluir compras do plano nos gráficos</span></label>
      </section>`;
      html += `<section class="card">
        <div class="card-head"><p class="eyebrow">Por categoria</p>
          <div class="select small-select"><select data-exp-period aria-label="Período">${['Ano todo', ...MONTHS].map((m, i) => `<option value="${i}"${expPeriod === i ? ' selected' : ''}>${m}</option>`).join('')}</select></div></div>
        ${cats.length ? `<div class="cat-chart">
          ${donutSVG(cats, catTotal)}
          <ul class="cat-legend">${cats.map(x => `<li><button type="button" class="cl-row${expCat === x.cat.id ? ' on' : ''}${expCat !== null && expCat !== x.cat.id ? ' dim' : ''}" data-cat-filter="${esc(x.cat.id)}">
            <i style="background:${x.cat.color}"></i><span class="cl-name">${esc(x.cat.name)}</span>
            <span class="cl-val num"><b>${money(x.v)}</b><small>${pctFmt.format(catTotal ? x.v / catTotal * 100 : 0)}%</small></span>
          </button></li>`).join('')}</ul>
        </div>
        <p class="stat-n">Toque numa categoria para filtrar as listas abaixo.</p>` : `<p class="stat-n">Nada lançado em ${expPeriod ? MONTHS[expPeriod - 1].toLowerCase() + ' de ' : ''}${finYear}.</p>`}
      </section>`;
    }

    if (expCat !== null) {
      const c = expCat === '' ? NO_CAT : expCat === PLAN_CAT.id ? PLAN_CAT : catById(expCat) || NO_CAT;
      html += `<p class="filter-pill">Filtrando por <b>${esc(c.name)}</b> <button type="button" class="link inline" data-cat-filter="${esc(expCat)}">Limpar</button></p>`;
    }

    // ── Gastos do dia a dia ──
    const gastos = f.entries.filter(e => e.kind === 'gasto' && e.date.slice(0, 4) === String(finYear) && matches(e))
      .sort((a, z) => z.date.localeCompare(a.date));
    const shown = showAllGastos ? gastos : gastos.slice(0, 15);
    let lastMonth = '';
    const gRows = shown.map(e => {
      const mk = e.date.slice(0, 7);
      const head = mk !== lastMonth ? `<li class="g-month">${MONTHS[Number(mk.slice(5)) - 1]} <span class="num">${money(round2(gastos.filter(x => x.date.slice(0, 7) === mk).reduce((a, x) => a + x.amount, 0)))}</span></li>` : '';
      lastMonth = mk;
      const c = catOf(e), card = cardById(e.cardId);
      return `${head}<li><button type="button" class="fin-row" data-fin-id="${esc(e.id)}">
        <span class="fr-main"><span class="fr-name">${esc(e.name)}</span><small><i class="cat-dot" style="background:${c.color}"></i>${esc(c.name)} · ${dateBR(e.date).slice(0, 5)}${card ? ` · ${esc(card.name)}` : ''}</small></span>
        <span class="fr-val num"><b>${money(e.amount)}</b></span>
      </button></li>`;
    }).join('');
    html += `<section class="card">
      <div class="card-head"><p class="eyebrow">Gastos do dia a dia</p><button type="button" class="link small" data-fin-add="gasto">Registrar</button></div>
      ${gastos.length ? `<ul class="fin-list">${gRows}</ul>
        ${gastos.length > 15 ? `<button type="button" class="link small" data-gastos-all>${showAllGastos ? 'Mostrar só os recentes' : `Mostrar todos (${gastos.length})`}</button>` : ''}`
        : `<p class="stat-n">${expCat !== null ? 'Nenhum gasto nesta categoria.' : `Nenhum gasto registrado em ${finYear}. Use para o que já saiu do bolso: mercado, combustível, farmácia.`}</p>`}
    </section>`;

    // ── Resumo das despesas do ano ──
    const yearOf = e => entryYear(e, finYear);
    const list = f.entries.filter(matches);
    const totals = FIN_KINDS.map(k => ({ k, v: round2(list.filter(e => e.kind === k.key).reduce((a, e) => a + yearOf(e), 0)) }));
    const yearTotal = round2(totals.reduce((a, x) => a + x.v, 0));
    const plan = computeYear(finYear, state.items.filter(i => !isSecondary(i)));
    if (list.length) {
      const refKey = (() => { const d = new Date(); return d.getFullYear() === finYear ? monthKey(finYear, d.getMonth() + 1) : monthKey(finYear, 1); })();
      const shapeOf = e => FIN_MAP[e.kind].shape;
      const monthlyNow = round2(list.filter(e => shapeOf(e) === 'mensal' && e.freq !== 'anual').reduce((a, e) => a + entryAmountIn(e, refKey), 0));
      const daily = round2(list.filter(e => shapeOf(e) === 'dia').reduce((a, e) => a + yearOf(e), 0));
      const other = round2(yearTotal - daily - list.filter(e => shapeOf(e) === 'mensal' && e.freq !== 'anual').reduce((a, e) => a + yearOf(e), 0));
      const top = list.map(e => ({ e, v: yearOf(e) })).filter(x => x.v > 0).sort((a, z) => z.v - a.v).slice(0, 5);
      const maxKind = Math.max(1, ...totals.map(x => x.v));
      html += `<section class="card">
        <p class="eyebrow">Resumo das despesas em ${finYear}</p>
        <div class="stats mt-s">
          ${stat('Total no ano', money(yearTotal), `média de ${money(round2(yearTotal / 12))} por mês`)}
          ${stat('Fixo todo mês', money(monthlyNow), `contas mensais em ${keyLabel(refKey)}`)}
          ${stat('Dia a dia', money(daily), 'gastos registrados no ano')}
          ${stat('Anuais e pontuais', money(other), 'anuais, parcelamentos, extraordinários e dívidas')}
        </div>
        <ul class="kind-bars">${totals.filter(x => x.v > 0).sort((a, z) => z.v - a.v).map(x => `<li>
          <span class="kb-name">${x.k.label}</span>
          <span class="kb-bar"><span style="width:${x.v / maxKind * 100}%"></span></span>
          <span class="kb-val num"><b>${money(x.v)}</b><small>${pctFmt.format(yearTotal ? x.v / yearTotal * 100 : 0)}%</small></span>
        </li>`).join('')}</ul>
        ${top.length ? `<p class="lbl mt">Maiores no ano</p><ol class="top-list">${top.map(x => `<li><span>${esc(x.e.name)}<small>${FIN_MAP[x.e.kind].one} · ${esc(catOf(x.e).name)}</small></span><b class="num">${money(x.v)}</b></li>`).join('')}</ol>` : ''}
        ${plan.parcels && expCat === null ? `<p class="stat-n">As parcelas de compras do plano (${money(plan.parcels)} em ${finYear}) ficam fora deste resumo: elas saem do orçamento das compras.</p>` : ''}
      </section>`;
    }

    // ── Despesas por tipo (os gastos do dia a dia já têm a lista deles) ──
    const plans = expCat === null ? planParcelEntries() : [];
    const kindBlock = k => {
      if (k.key === 'gasto') return '';
      const rows = list.filter(e => e.kind === k.key).sort((a, z) => yearOf(z) - yearOf(a) || z.amount - a.amount);
      const extra = k.key === 'parcelamento' ? plans : [];
      if (!rows.length && !extra.length) return '';
      const kt = totals.find(x => x.k === k).v;
      return `<div class="fin-kind"><div class="fk-head"><p class="lbl">${k.label}${kt ? ` <span class="fk-total num">${money(kt)} em ${finYear}</span>` : ''}</p><button type="button" class="link small" data-fin-add="${k.key}">Adicionar</button></div><ul class="fin-list">${
        rows.map(e => {
          const y = yearOf(e), juros = entryInterest(e), c = catOf(e);
          const adjN = Object.entries(f.overrides).filter(([k, o]) => o[e.id] !== undefined && k.startsWith(String(finYear))).length;
          return `<li><button type="button" class="fin-row${y ? '' : ' off'}" data-fin-id="${esc(e.id)}">
            <span class="fr-main"><span class="fr-name">${esc(e.name)}</span><small><i class="cat-dot" style="background:${c.color}"></i>${esc(c.name)} · ${esc(entryWhen(e))}${cardById(e.cardId) ? ` · ${esc(cardById(e.cardId).name)}` : e.half ? ` · ${e.half}ª quinzena` : ''}</small></span>
            <span class="fr-val num"><b>${entryAmountLabel(e)}</b><small>${y ? `${money(y)} em ${finYear}` : `nada em ${finYear}`}</small>${juros ? `<small>${money(juros)} de juros</small>` : ''}${adjN ? `<small class="adj-note">ajustada em ${adjN} ${adjN === 1 ? 'mês' : 'meses'}</small>` : ''}</span>
          </button></li>`;
        }).join('') + extra.map(p => `<li><button type="button" class="fin-row plan" data-item="${esc(p.item.id)}">
          <span class="fr-main"><span class="fr-name">${esc(p.item.name)} <em class="tag">do plano</em></span><small>${p.n} parcelas, de ${keyLabel(p.from)} a ${keyLabel(p.to)}</small></span>
          <span class="fr-val num"><b>${money(p.pmt)}/parcela</b><small>fora do total</small></span>
        </button></li>`).join('')}</ul></div>`;
    };
    const blocks = FIN_KINDS.map(kindBlock).join('');
    const empty = FIN_KINDS.filter(k => k.key !== 'gasto' && !f.entries.some(e => e.kind === k.key) && !(k.key === 'parcelamento' && plans.length));
    html += `<section class="card">
      <div class="card-head"><p class="eyebrow">Contas e compromissos</p><button type="button" class="ghost small no-mt" data-fin-add="">Adicionar</button></div>
      ${blocks || `<p class="stat-n">${expCat !== null ? 'Nenhuma conta nesta categoria.' : 'Nenhuma conta cadastrada. Comece pelas que se repetem todo mês: aluguel, luz, internet e assinaturas.'}</p>`}
      ${empty.length && blocks && expCat === null ? `<div class="preset-chips mt">${empty.map(k => `<button type="button" class="fchip" data-fin-add="${k.key}">+ ${k.one}</button>`).join('')}</div>` : ''}
    </section>`;

    // ── Categorias ──
    const catYear = new Map(byCategory(keys).map(x => [x.cat.id, x.v]));
    html += `<section class="card set-card">
      <div class="card-head"><p class="eyebrow">Categorias</p><button type="button" class="link small" data-cat-add>Nova categoria</button></div>
      <ul class="cat-manage">${f.categories.map(c => `<li data-cat="${esc(c.id)}">
        <label class="cat-color" style="background:${c.color}" title="Mudar a cor"><input type="color" value="${c.color}" data-cat-color aria-label="Cor de ${esc(c.name)}"></label>
        <input type="text" value="${esc(c.name)}" data-cat-name aria-label="Nome da categoria" autocomplete="off">
        <span class="num cm-val">${catYear.get(c.id) ? money(catYear.get(c.id)) : ''}</span>
        <button type="button" class="x-btn" data-cat-del aria-label="Apagar ${esc(c.name)}">×</button>
      </li>`).join('')}</ul>
      <p class="stat-n">Apagar uma categoria deixa as despesas dela como "Sem categoria".</p>
    </section>`;

    $('expenses').innerHTML = html;
  }

  // ─────────────────────────────────────────────────────────
  // Planejar um mês: ajustes que valem só para aquele mês
  // ─────────────────────────────────────────────────────────

  let plan = null; // { key, values: { idDaDespesa: valor }, moves: { idDoItem: 'AAAA-MM' } }

  // Roda `fn` como se o rascunho já estivesse salvo e devolve tudo como estava.
  function withDraft(fn) {
    const f = state.finance;
    const saved = f.overrides[plan.key];
    const moved = [];
    f.overrides[plan.key] = { ...plan.values };
    Object.entries(plan.moves).forEach(([id, k]) => {
      const it = state.items.find(i => i.id === id);
      if (!it) return;
      moved.push([it, it.year, it.month]);
      const t = splitKey(k);
      it.year = t.y; it.month = t.m;
    });
    try { return fn(); } finally {
      if (saved) f.overrides[plan.key] = saved; else delete f.overrides[plan.key];
      moved.forEach(([it, y, m]) => { it.year = y; it.month = m; });
    }
  }

  // Os números do mês para o resumo do painel.
  function planNumbers(key) {
    const { y, m } = splitKey(key);
    const fm = financeMonth(y, m);
    const mo = computeYear(y, state.items.filter(i => !isSecondary(i))).months[m - 1];
    const cur = cycleOfDate(todayISO());
    const until = keyPlus(cur, 11) > key ? keyPlus(cur, 11) : key;
    const pj = projectBalance(until);
    return {
      contas: round2(fm.out + parcelSplit(key).bought), // igual à agenda: parcela de compra feita é conta
      compras: round2(mo.spent + mo.pend + parcelSplit(key).pend),
      sobra: fm.balance !== null ? round2(fm.balance - mo.spent - mo.pend - mo.parcels) : null,
      saldo: pj && pj.months[key] ? pj.months[key].end : null,
      saldoFim: pj && pj.months[until] ? pj.months[until].end : null,
      until,
      livre: mo.budget !== null ? round2(mo.budget - mo.spent - mo.pend) : null,
      budget: mo.budget
    };
  }

  function renderPlanSum() {
    const before = planNumbers(plan.key);
    const now = withDraft(() => planNumbers(plan.key));
    const delta = (a, b, invert) => {
      if (a === null || b === null) return '';
      const d = round2(b - a);
      if (!d) return '';
      const good = invert ? d < 0 : d > 0;
      return `<small class="${good ? 'save' : 'over'}">${d > 0 ? '+' : '−'}${money(Math.abs(d))}</small>`;
    };
    const cell = (label, v, d, cls = '') => `<div><dt>${label}</dt><dd class="num ${cls}">${v === null ? '—' : money(v)}${d}</dd></div>`;
    $('planSum').innerHTML = `<dl class="m-metrics plan-metrics">
        ${cell('Contas', now.contas, delta(before.contas, now.contas, true), now.contas ? 'debit' : 'zero')}
        ${cell('Compras', now.compras, delta(before.compras, now.compras, true), now.compras ? 'debit' : 'zero')}
        ${now.saldo !== null
          ? cell('Saldo', now.saldo, delta(before.saldo, now.saldo), now.saldo < 0 ? 'over' : '')
          : cell('Sobra', now.sobra, delta(before.sobra, now.sobra), now.sobra !== null && now.sobra < 0 ? 'over' : '')}
      </dl>
      ${now.livre !== null ? `<p class="plan-line">Orçamento das compras: ${money(now.budget)}. ${now.livre >= 0 ? `<b class="save">Ainda livre: ${money(now.livre)}</b>` : `<b class="over">Acima em ${money(-now.livre)}</b>`}</p>` : ''}
      ${now.saldoFim !== null && plan.key !== now.until ? `<p class="plan-line">Saldo previsto no fim de ${keyLabel(now.until)}: <b class="${now.saldoFim < 0 ? 'over' : ''}">${money(now.saldoFim)}</b>${delta(before.saldoFim, now.saldoFim)}</p>` : ''}`;
  }

  function renderPlanBody() {
    const key = plan.key;
    const f = state.finance;
    const rows = f.entries.filter(e => e.kind !== 'gasto' && cycleBase(e, key) > 0)
      .sort((a, z) => cycleBase(z, key) - cycleBase(a, key));
    const daily = round2(f.entries.filter(e => e.kind === 'gasto').reduce((a, e) => a + entryAmountIn(e, key), 0));
    const { y, m } = splitKey(key);
    const its = state.items.filter(i => viewing(i) && !isSecondary(i) && i.year === y && i.month === m);
    const months = [];
    for (let k = todayKey(), n = 0; n < 18; n++, k = keyPlus(k, 1)) months.push(k);
    const entryRow = e => {
      const base = cycleBase(e, key);
      const v = plan.values[e.id];
      const adj = v !== undefined;
      const card = cardById(e.cardId);
      return `<li class="pl-row${adj ? ' adj' : ''}" data-plan-entry="${esc(e.id)}">
        <div class="pl-main"><span class="pl-name">${esc(e.name)}</span>
          <small>${FIN_MAP[e.kind].one}${card ? ` · ${esc(card.name)}` : ''}<span class="pl-normal"${adj ? '' : ' hidden'}> · normal ${money(base)}</span></small></div>
        <div class="pl-ctrl">
          <div class="money"><span>${LOC.sym}</span><input inputmode="numeric" autocomplete="off" data-plan-val value="${esc(priceToInput(adj ? v : base))}" aria-label="Valor de ${esc(e.name)} em ${keyLabel(key)}"></div>
          <div class="pl-btns">
            <button type="button" class="link small" data-plan-skip>Pular</button>
            <button type="button" class="link small" data-plan-normal${adj ? '' : ' hidden'}>Normal</button>
          </div>
        </div>
      </li>`;
    };
    const itemRow = i => `<li class="pl-row" data-plan-item="${esc(i.id)}">
        <div class="pl-main"><span class="pl-name">${esc(i.name)}</span><small>${STATUS_MAP[i.status].label}${i.payment ? ` · ${payInfo(i).n}× de ${money(payInfo(i).pmt)}` : ''}</small></div>
        <div class="pl-ctrl">
          <b class="num">${money(monthCost(i))}</b>
          <div class="select small-select"><select data-plan-move aria-label="Mover ${esc(i.name)} para outro mês">
            ${months.map(k => `<option value="${k}"${(plan.moves[i.id] || key) === k ? ' selected' : ''}>${k === key ? 'Manter neste mês' : `Mover para ${keyLabel(k)}`}</option>`).join('')}
          </select></div>
        </div>
      </li>`;
    $('planBody').innerHTML = `
      <p class="lbl mt">Contas do mês</p>
      ${rows.length ? `<ul class="plan-list">${rows.map(entryRow).join('')}</ul>` : '<p class="stat-n">Nenhuma conta neste mês.</p>'}
      ${daily ? `<p class="plan-line">Gastos do dia a dia já registrados: <b>${money(daily)}</b>. Esses são reais e não entram no ajuste.</p>` : ''}
      <p class="lbl mt">Compras do plano</p>
      ${its.length ? `<ul class="plan-list">${its.map(itemRow).join('')}</ul><p class="stat-n">Mover uma compra muda o prazo do item.</p>` : '<p class="stat-n">Nenhuma compra marcada para este mês.</p>'}`;
  }

  function openPlan(key) {
    const o = state.finance.overrides[key] || {};
    plan = { key, values: { ...o }, moves: {} };
    $('planTitle').textContent = `Planejar ${MONTHS[splitKey(key).m - 1].toLowerCase()} de ${splitKey(key).y}`;
    renderPlanSum();
    renderPlanBody();
    openSheet($('planSheet'));
  }

  $('planBody').addEventListener('input', e => {
    const row = e.target.closest('[data-plan-entry]');
    if (!row || !e.target.matches('[data-plan-val]')) return;
    const ent = state.finance.entries.find(x => x.id === row.dataset.planEntry);
    const v = toNum(e.target.value);
    const base = cycleBase(ent, plan.key);
    if (v === null || Math.abs(v - base) < 0.005) delete plan.values[ent.id]; else plan.values[ent.id] = Math.max(v, 0);
    // Atualiza só a linha: redesenhar a lista aqui engoliria o clique no próximo botão.
    const adj = plan.values[ent.id] !== undefined;
    row.classList.toggle('adj', adj);
    row.querySelector('.pl-normal').hidden = !adj;
    row.querySelector('[data-plan-normal]').hidden = !adj;
    renderPlanSum();
  });
  $('planBody').addEventListener('change', e => {
    const row = e.target.closest('[data-plan-item]');
    if (!row || !e.target.matches('[data-plan-move]')) return;
    if (e.target.value === plan.key) delete plan.moves[row.dataset.planItem]; else plan.moves[row.dataset.planItem] = e.target.value;
    renderPlanSum();
  });
  $('planBody').addEventListener('click', e => {
    const row = e.target.closest('[data-plan-entry]');
    if (!row) return;
    const id = row.dataset.planEntry;
    const input = row.querySelector('[data-plan-val]');
    const ent = state.finance.entries.find(x => x.id === id);
    if (e.target.closest('[data-plan-skip]')) { plan.values[id] = 0; input.value = ''; }
    else if (e.target.closest('[data-plan-normal]')) { delete plan.values[id]; input.value = priceToInput(cycleBase(ent, plan.key)); }
    else return;
    const adj = plan.values[id] !== undefined;
    if (adj && plan.values[id] === 0) input.value = '0,00';
    row.classList.toggle('adj', adj);
    row.querySelector('.pl-normal').hidden = !adj;
    row.querySelector('[data-plan-normal]').hidden = !adj;
    renderPlanSum();
  });
  $('planReset').addEventListener('click', () => { plan.values = {}; plan.moves = {}; renderPlanBody(); renderPlanSum(); });
  $('planSave').addEventListener('click', () => {
    const f = state.finance;
    if (Object.keys(plan.values).length) f.overrides[plan.key] = { ...plan.values }; else delete f.overrides[plan.key];
    let moved = 0;
    Object.entries(plan.moves).forEach(([id, k]) => {
      const it = state.items.find(i => i.id === id);
      if (!it) return;
      const t = splitKey(k);
      it.year = t.y; it.month = t.m;
      moved++;
    });
    const n = Object.keys(plan.values).length;
    markChanged();
    closeSheet();
    renderTab();
    toast(n || moved ? `${keyLabel(plan.key)}: ${[n ? `${n} conta${n > 1 ? 's' : ''} ajustada${n > 1 ? 's' : ''}` : '', moved ? `${moved} compra${moved > 1 ? 's' : ''} movida${moved > 1 ? 's' : ''}` : ''].filter(Boolean).join(' e ')}` : `${keyLabel(plan.key)} sem ajustes`);
  });

  // ─────────────────────────────────────────────────────────
  // Ajustes
  // ─────────────────────────────────────────────────────────

  function settingsCard(id, title, desc, body, { reset = true } = {}) {
    return `<section class="card set-card" data-sec="${id}">
      <div class="card-head"><h3>${title}</h3>${reset ? `<button type="button" class="link" data-reset="${id}">Restaurar padrão</button>` : ''}</div>
      <p class="set-desc">${desc}</p>
      ${body}
      <p class="err" data-err="${id}" role="alert"></p>
    </section>`;
  }
  const setRow = (label, hint, control) => `<div class="set-row"><div class="set-l"><span>${label}</span>${hint ? `<small>${hint}</small>` : ''}</div><div class="set-c">${control}</div></div>`;
  const moneyInput = (attr, val, ph = '') => `<div class="money"><span>${LOC.sym}</span><input ${attr} inputmode="numeric" autocomplete="off" value="${esc(priceToInput(val))}" placeholder="${ph}"></div>`;
  const toggle = (attr, on, label) => `<label class="switch"><input type="checkbox" ${attr}${on ? ' checked' : ''}><span class="track"><span class="thumb"></span></span><span class="sr">${label}</span></label>`;

  function sharePreview() {
    const y = ST().baseYear;
    const f = financeMonth(y, 1);
    if (f.net === null) return 'Preencha o salário líquido na aba Finanças para o orçamento sair das finanças.';
    const base = monthBudgetBase(y, 1);
    if (ST().budget.source === 'liquido') {
      const d = debtsIn(f);
      return `Em janeiro de ${y}: líquido de ${money(f.income)}${d ? `, menos ${money(d)} de dívidas e parcelamentos` : ', sem dívidas no mês'}. ${money(base)} para as compras.`;
    }
    return `Em janeiro de ${y}: sobra de ${money(f.balance)}, ${money(base)} para as compras.`;
  }

  // Uma linha por exceção. O cálculo aparece como sugestão: quem decide é a pessoa.
  function excRows() {
    const list = [...ST().budget.exceptions].sort((a, b) => a.month.localeCompare(b.month) || EXC_ORDER.indexOf(a.type) - EXC_ORDER.indexOf(b.type));
    return list.map(e => {
      const p = EXC_PRESETS[e.type];
      const calc = excCalc(e.type);
      const shown = e.auto && calc !== null ? calc : e.value;
      return `<li class="exc-row" data-exc="${esc(e.id)}">
        <div class="exc-top"><span class="exc-name">${p.label}${p.mode === 'define' ? '' : ' <small>soma ao mês</small>'}</span>
          <button type="button" class="x-btn" data-exc-del aria-label="Remover ${esc(p.label)}">×</button></div>
        <div class="exc-fields">
          <input type="month" data-exc-month value="${e.month}" aria-label="Mês">
          ${moneyInput(`data-exc-val aria-label="Valor de ${esc(p.label)}"`, shown, p.calc ? 'calculado' : '0,00')}
        </div>
        <p class="exc-hint">${excHint(e)}</p>
      </li>`;
    }).join('');
  }
  function excHint(e) {
    const p = EXC_PRESETS[e.type];
    if (!p.calc) return esc(p.note || (e.value ? 'Valor informado por você.' : 'Digite o valor que espera receber.'));
    const calc = excCalc(e.type);
    if (calc === null) return `${esc(p.note)} Preencha o salário na aba Finanças para o app calcular.`;
    if (e.auto) return `Calculado pelo app: ${money(calc)}. ${esc(p.note)} Se o valor real for outro, é só digitar.`;
    return `Você ajustou o valor. O cálculo dá ${money(calc)}. <button type="button" class="link inline" data-exc-auto>Usar o calculado</button>`;
  }

  function renderSettings() {
    const s = ST();
    const secItems = state.items.filter(isSecondary);
    const tierRows = s.tiers.map((t, idx) => {
      const last = idx === s.tiers.length - 1;
      const count = state.items.filter(i => tierOf(i) === t).length;
      return `<li class="tier-row" data-idx="${idx}">
        <span class="dot" style="background:${tierColor(idx)}"></span>
        <input data-tier-key value="${esc(t.key)}" aria-label="Nome da faixa ${idx + 1}" maxlength="12">
        ${last ? `<span class="tier-fixed">a partir de ${money(s.secondaryLimit)}<small>o limite dos secundários</small></span>`
               : `<div class="money"><span>${LOC.sym}</span><input data-tier-min inputmode="numeric" autocomplete="off" value="${esc(priceToInput(t.min))}" aria-label="Valor inicial da faixa ${esc(t.key)}"></div>`}
        <span class="tier-count num">${countLabel(count)}</span>
        <button type="button" class="x-btn" data-tier-del aria-label="Remover faixa ${esc(t.key)}"${s.tiers.length <= 2 ? ' disabled' : ''}>×</button>
      </li>`;
    }).join('');

    const b = s.budget;
    $('settings').innerHTML = [
      settingsCard('plano', 'Plano', 'Todo item precisa de um ano. O ano base é o que aparece sugerido.',
        setRow('Ano base', 'Usado em itens novos e em listas antigas importadas sem prazo.',
          `<input type="number" data-set="baseYear" min="2000" max="2100" step="1" value="${s.baseYear}" inputmode="numeric">`)),

      settingsCard('secundarios', 'Itens secundários',
        'Compras pequenas ficam separadas para não banalizar o plano. Elas não entram nos totais, nos tiers nem nos números principais do painel.',
        setRow('Limite', 'Abaixo deste valor previsto o item vira secundário.', moneyInput('data-set="secondaryLimit"', s.secondaryLimit)) +
        `<p class="set-preview">Hoje: ${secItems.length ? `${countLabel(secItems.length)} abaixo do limite, somando ${money(sum(secItems))}.` : 'nenhum item abaixo do limite.'}</p>`),

      settingsCard('faixas', 'Faixas de preço',
        'Os tiers dos itens principais, da mais cara para a mais barata. Cada faixa vai do valor dela até a faixa de cima.',
        `<ol class="tier-list">${tierRows}</ol>
         <button type="button" class="ghost small" data-tier-add${s.tiers.length >= MAX_TIERS ? ' disabled' : ''}>Adicionar faixa</button>`),

      settingsCard('urgencia', 'Urgência', 'Os nomes e as descrições dos três níveis.',
        URG_KEYS.map(k => setRow(`<span class="dot inline" style="background:${URG_COLOR[k]}"></span>Nível ${k === 'alta' ? 'mais alto' : k === 'media' ? 'do meio' : 'mais baixo'}`, '',
          `<div class="stack"><input data-urg="${k}" data-part="label" value="${esc(s.urgency[k].label)}" maxlength="24" aria-label="Nome"><input data-urg="${k}" data-part="desc" value="${esc(s.urgency[k].desc)}" maxlength="140" placeholder="Descrição" aria-label="Descrição"></div>`)).join('')),

      settingsCard('orcamento', 'Orçamento',
        'Tudo opcional. Sem orçamento, o painel mostra só o que foi previsto e gasto. Parcelas de compras saem do orçamento dos meses em que caem.',
        setRow('De onde vem', {
            manual: 'Um valor fixo, igual todo mês.',
            liquido: 'Uma parte do salário líquido (com os extras do mês) depois de pagar dívidas e parcelamentos. As outras contas não são descontadas antes.',
            financas: 'Uma parte da sobra do mês na aba Finanças: líquido e extras menos todas as despesas.'
          }[b.source],
          `<div class="mini-seg seg-3" role="radiogroup" aria-label="De onde vem o orçamento">
            <button type="button" role="radio" data-source="manual" aria-checked="${b.source === 'manual'}">Valor fixo</button>
            <button type="button" role="radio" data-source="liquido" aria-checked="${b.source === 'liquido'}">% do líquido</button>
            <button type="button" role="radio" data-source="financas" aria-checked="${b.source === 'financas'}">% da sobra</button>
          </div>`) +
        (b.source === 'manual'
          ? setRow('Por mês', 'Vale para todo mês que não tiver exceção.', moneyInput('data-set="budget.monthly"', b.monthly, 'sem limite'))
          : setRow(b.source === 'liquido' ? 'Porcentagem' : 'Parte da sobra',
              b.source === 'liquido' ? 'Quanto do líquido, já sem as dívidas, vai para as compras.' : 'Quanto da sobra de cada mês vai para as compras. O resto fica livre.',
              `<div class="pct"><input data-set="budget.share" inputmode="decimal" autocomplete="off" value="${esc(pctToInput(b.share))}" aria-label="Porcentagem da sobra"><span>%</span></div>`) +
            `<p class="set-preview" data-share-preview>${sharePreview()}</p>`) +
        setRow('Por ano', 'Teto do ano. Cobre também os itens sem mês. Vazio: soma dos meses.', moneyInput('data-set="budget.annual"', b.annual, 'sem limite')) +
        setRow('Sobra acumula', 'O que sobrar de um mês passa para o seguinte.', toggle('data-set="budget.carryOver"', b.carryOver, 'Sobra acumula')) +
        `<div class="sub-block"><p class="lbl">Exceções por mês</p>
          ${b.exceptions.length ? `<ul class="exc-list">${excRows()}</ul>` : '<p class="set-preview">Nenhuma. Use para meses com dinheiro a mais ou a menos.</p>'}
          <p class="lbl add-lbl">Adicionar</p>
          <div class="preset-chips">${EXC_ORDER.map(k => `<button type="button" class="fchip" data-exc-add="${k}">${EXC_PRESETS[k].label}</button>`).join('')}</div>
        </div>`),

      settingsCard('dados', 'Dados neste aparelho',
        'A lista pode ficar guardada no navegador deste aparelho, para abrir já preenchida e funcionar sem internet. O JSON exportado continua sendo o backup.',
        setRow('Guardar neste aparelho', canStore ? '' : 'Este navegador não permite guardar dados (navegação privada?).', toggle(`data-set="storeLocally"${canStore ? '' : ' disabled'}`, s.storeLocally && canStore, 'Guardar neste aparelho')) +
        setRow('Avisar sobre contas arquivadas', 'Ao abrir o app, pergunta se quer excluir as contas pagas e arquivadas há mais de um mês.', toggle('data-set="cleanupAsk"', !state.finance.cleanup.never, 'Avisar sobre contas arquivadas')),
        { reset: false })
    ].join('');
  }

  function setErr(sec, msg) {
    const el = $('settings').querySelector(`[data-err="${sec}"]`);
    if (el) el.textContent = msg || '';
  }

  // Aplica uma mudança de ajuste e redesenha o que depende dela (menos a própria
  // aba de ajustes, para não tirar o foco de quem está digitando).
  function afterSettings(sec, { rerenderSettings = false } = {}) {
    setErr(sec, '');
    markChanged();
    refreshUrgencyOpts();
    if (rerenderSettings) renderSettings(); else updateSettingsPreviews();
  }

  function updateSettingsPreviews() {
    const sec = state.items.filter(isSecondary);
    const p = $('settings').querySelector('[data-sec="secundarios"] .set-preview');
    if (p) p.textContent = `Hoje: ${sec.length ? `${countLabel(sec.length)} abaixo do limite, somando ${money(sum(sec))}.` : 'nenhum item abaixo do limite.'}`;
    $('settings').querySelectorAll('.tier-row').forEach(row => {
      const t = ST().tiers[Number(row.dataset.idx)];
      if (t) row.querySelector('.tier-count').textContent = countLabel(state.items.filter(i => tierOf(i) === t).length);
    });
    const fixed = $('settings').querySelector('.tier-fixed');
    if (fixed) fixed.firstChild.textContent = `a partir de ${money(ST().secondaryLimit)}`;
  }

  function readTiersFromDOM() {
    return [...$('settings').querySelectorAll('.tier-row')].map((row, idx, all) => {
      const key = row.querySelector('[data-tier-key]').value.trim();
      const minEl = row.querySelector('[data-tier-min]');
      return { key, min: idx === all.length - 1 ? null : (minEl ? toNum(minEl.value) : null) };
    });
  }

  function onSettingsChange(e) {
    const t = e.target;
    const s = ST();
    const card = t.closest('[data-sec]');
    const sec = card && card.dataset.sec;

    if (t.dataset.set) {
      const path = t.dataset.set;
      if (path === 'baseYear') {
        const y = Number(t.value);
        if (!Number.isInteger(y) || y < 2000 || y > 2100) { setErr(sec, 'Use um ano entre 2000 e 2100.'); return; }
        s.baseYear = y; panelYear = null;
      } else if (path === 'secondaryLimit') {
        const v = toNum(t.value);
        if (v === null || v < 0) { setErr(sec, `Informe um valor, como ${ex(100)} ou ${ex(150)}.`); return; }
        const msg = validateTiers(s.tiers, v);
        if (msg) { setErr(sec, `Com esse limite as faixas ficam inválidas: ${msg} Ajuste as faixas antes.`); return; }
        s.secondaryLimit = v;
        t.value = priceToInput(v);
      } else if (path === 'budget.monthly' || path === 'budget.annual') {
        const raw = t.value.trim();
        const v = raw ? toNum(raw) : null;
        if (raw && (v === null || v < 0)) { setErr(sec, `Informe um valor, como ${ex(800)} ou ${ex(1500)}, ou deixe vazio.`); return; }
        s.budget[path.split('.')[1]] = v;
      } else if (path === 'budget.share') {
        const v = toNum(t.value);
        if (v === null || v < 0 || v > 100) { setErr(sec, 'Use uma porcentagem de 0 a 100.'); return; }
        s.budget.share = v;
        const pv = $('settings').querySelector('[data-share-preview]');
        if (pv) pv.textContent = sharePreview();
      } else if (path === 'budget.carryOver') {
        s.budget.carryOver = t.checked;
      } else if (path === 'cleanupAsk') {
        state.finance.cleanup.never = !t.checked;
        if (t.checked) state.finance.cleanup.snoozeUntil = null;
      } else if (path === 'storeLocally') {
        s.storeLocally = t.checked;
        persist();
        toast(t.checked ? 'A lista fica guardada neste aparelho' : 'Cópia deste aparelho apagada. Use o JSON.');
      }
      afterSettings(sec);
      return;
    }

    if (t.matches('[data-tier-key], [data-tier-min]')) {
      const tiers = readTiersFromDOM();
      const msg = validateTiers(tiers, s.secondaryLimit);
      if (msg) { setErr('faixas', msg); return; }
      s.tiers = tiers;
      afterSettings('faixas');
      return;
    }

    if (t.dataset.urg) {
      const k = t.dataset.urg;
      if (t.dataset.part === 'label') {
        const v = t.value.trim();
        if (!v) { setErr('urgencia', 'O nome do nível não pode ficar vazio.'); return; }
        s.urgency[k].label = v;
      } else s.urgency[k].desc = t.value.trim();
      afterSettings('urgencia');
      return;
    }

    const excRow = t.closest('.exc-row');
    if (excRow) {
      const ex = s.budget.exceptions.find(x => x.id === excRow.dataset.exc);
      if (!ex) return;
      if (t.matches('[data-exc-month]')) {
        if (!isMonthKey(t.value)) { setErr('orcamento', 'Escolha o mês da exceção.'); return; }
        const clash = EXC_PRESETS[ex.type].mode === 'define' && s.budget.exceptions.some(x => x !== ex && x.month === t.value && EXC_PRESETS[x.type].mode === 'define');
        if (clash) { setErr('orcamento', 'Já existe um orçamento fixo para esse mês.'); return; }
        ex.month = t.value;
      } else if (t.matches('[data-exc-val]')) {
        const v = toNum(t.value);
        if (v === null || v < 0) { setErr('orcamento', `Informe o valor da exceção, como ${ex(1500)} ou ${ex(2300.5)}.`); return; }
        const calc = excCalc(ex.type);
        ex.value = v;
        ex.auto = calc !== null && Math.abs(calc - v) < 0.005;
        excRow.querySelector('.exc-hint').innerHTML = excHint(ex);
      }
      afterSettings('orcamento');
    }
  }

  function onSettingsClick(e) {
    const s = ST();
    const reset = e.target.closest('[data-reset]');
    if (reset) {
      const d = clone(DEFAULT_SETTINGS);
      const sec = reset.dataset.reset;
      if (sec === 'plano') s.baseYear = d.baseYear;
      if (sec === 'secundarios') {
        if (validateTiers(s.tiers, d.secondaryLimit)) { setErr(sec, 'As faixas atuais não combinam com o limite padrão. Restaure as faixas primeiro.'); return; }
        s.secondaryLimit = d.secondaryLimit;
      }
      if (sec === 'faixas') {
        if (validateTiers(d.tiers, s.secondaryLimit)) { setErr(sec, `As faixas padrão não cabem com o limite de secundários atual (${money(s.secondaryLimit)}).`); return; }
        s.tiers = d.tiers;
      }
      if (sec === 'urgencia') s.urgency = d.urgency;
      if (sec === 'orcamento') s.budget = d.budget;
      afterSettings(sec, { rerenderSettings: true });
      toast('Padrão restaurado');
      return;
    }
    if (e.target.closest('[data-tier-add]')) {
      if (s.tiers.length >= MAX_TIERS) return;
      // Nova faixa entra acima da mais barata, com um valor que mantém a ordem.
      const t = s.tiers;
      const below = t.length > 1 ? (t[t.length - 2].min) : null;
      const low = s.secondaryLimit;
      let min = below ? Math.round((below + low) / 2) : low * 2 || 100;
      if (min <= low) min = low + 1;
      if (below && min >= below) { setErr('faixas', 'Não cabe outra faixa entre as duas mais baratas. Ajuste os valores primeiro.'); return; }
      const used = new Set(t.map(x => x.key.toLowerCase()));
      const name = ['D', 'E', 'F', 'G', 'H', 'Nova'].find(n => !used.has(n.toLowerCase())) || 'Nova';
      t.splice(t.length - 1, 0, { key: name, min });
      afterSettings('faixas', { rerenderSettings: true });
      return;
    }
    const del = e.target.closest('[data-tier-del]');
    if (del) {
      if (s.tiers.length <= 2) return;
      const idx = Number(del.closest('.tier-row').dataset.idx);
      const next = s.tiers.filter((_, i) => i !== idx);
      next[next.length - 1] = { ...next[next.length - 1], min: null };
      const msg = validateTiers(next, s.secondaryLimit);
      if (msg) { setErr('faixas', msg); return; }
      s.tiers = next;
      afterSettings('faixas', { rerenderSettings: true });
      return;
    }
    const src = e.target.closest('[data-source]');
    if (src) {
      if (s.budget.source === src.dataset.source) return;
      s.budget.source = src.dataset.source;
      afterSettings('orcamento', { rerenderSettings: true });
      return;
    }
    const add = e.target.closest('[data-exc-add]');
    if (add) {
      const type = add.dataset.excAdd;
      const p = EXC_PRESETS[type];
      const y = s.baseYear;
      // Mês sugerido: o do próprio tipo (13º em nov e dez) ou o primeiro mês livre do ano base.
      let m = p.month || 1;
      if (!p.month) while (m < 12 && s.budget.exceptions.some(x => x.type === type && x.month === monthKey(y, m))) m++;
      if (p.mode === 'define') while (m < 12 && s.budget.exceptions.some(x => x.month === monthKey(y, m) && EXC_PRESETS[x.type].mode === 'define')) m++;
      const calc = excCalc(type);
      const ex = { id: uid(), type, month: monthKey(y, m), value: calc !== null ? calc : (p.mode === 'define' ? (s.budget.monthly || 0) : 0), auto: calc !== null };
      s.budget.exceptions.push(ex);
      afterSettings('orcamento', { rerenderSettings: true });
      const row = $('settings').querySelector(`.exc-row[data-exc="${ex.id}"]`);
      if (row) row.querySelector(p.month ? '[data-exc-val]' : '[data-exc-month]').focus();
      toast(calc !== null ? `${p.label}: ${money(calc)}, calculado pelo app` : `${p.label} adicionado`);
      return;
    }
    const autoBtn = e.target.closest('[data-exc-auto]');
    if (autoBtn) {
      const ex = s.budget.exceptions.find(x => x.id === autoBtn.closest('.exc-row').dataset.exc);
      if (ex) { ex.auto = true; ex.value = excCalc(ex.type); }
      afterSettings('orcamento', { rerenderSettings: true });
      return;
    }
    const excDel = e.target.closest('[data-exc-del]');
    if (excDel) {
      const id = excDel.closest('.exc-row').dataset.exc;
      s.budget.exceptions = s.budget.exceptions.filter(x => x.id !== id);
      afterSettings('orcamento', { rerenderSettings: true });
    }
  }

  // ─────────────────────────────────────────────────────────
  // Abas principais
  // ─────────────────────────────────────────────────────────

  const TABS = ['itens', 'agenda', 'painel', 'financas', 'despesas', 'ajustes'];
  function renderPlanFilters() {
    const on = ST().viewPending;
    const count = k => state.items.filter(i => i.status === k).length;
    const only = on.length === 1 && on[0] === 'aprovado';
    const html = `<span class="pf-lbl">Considerar</span>
      ${PLAN_VIEW.map(k => `<button type="button" class="fchip" data-plan-view="${k}" aria-pressed="${on.includes(k)}" style="--c:${STATUS_MAP[k].color}"><i></i>${STATUS_MAP[k].label}s <span class="num pf-n">${count(k)}</span></button>`).join('')}
      <span class="pf-note">${!on.length ? 'Só o que já foi comprado.' : only ? 'Só o que já foi aprovado e o que foi comprado.' : 'Compras feitas sempre entram.'}</span>`;
    document.querySelectorAll('[data-plan-filter]').forEach(el => { el.innerHTML = html; });
  }
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-plan-view]');
    if (!b) return;
    const s = ST();
    const k = b.dataset.planView;
    s.viewPending = s.viewPending.includes(k) ? s.viewPending.filter(x => x !== k) : PLAN_VIEW.filter(x => x === k || s.viewPending.includes(x));
    persist();
    renderTab();
  });

  function renderTab() {
    if (tab === 'agenda' || tab === 'painel' || tab === 'financas' || tab === 'despesas') renderPlanFilters();
    if (tab === 'itens') renderItens();
    else if (tab === 'agenda') renderAgenda();
    else if (tab === 'painel') renderPanel();
    else if (tab === 'financas') renderFinanceTab();
    else if (tab === 'despesas') renderExpenses();
    else renderSettings();
    renderBackup();
  }
  function setTab(t, { push = true } = {}) {
    if (!TABS.includes(t)) t = 'itens';
    tab = t;
    document.querySelectorAll('#tabs button').forEach(b => {
      b.setAttribute('aria-selected', b.dataset.tab === t);
      if (b.dataset.tab === t && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    });
    TABS.forEach(k => { $('pane-' + k).hidden = k !== t; });
    $('addBtn').hidden = !(t === 'itens' || t === 'agenda');
    if (push && location.hash.slice(1) !== t) history.replaceState(null, '', t === 'itens' ? location.pathname + location.search : '#' + t);
    renderTab();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
  $('tabs').addEventListener('click', e => { const b = e.target.closest('button[data-tab]'); if (b) setTab(b.dataset.tab); });
  window.addEventListener('hashchange', () => setTab(location.hash.slice(1) || 'itens', { push: false }));

  // ─────────────────────────────────────────────────────────
  // Avisos e painéis que sobem de baixo
  // ─────────────────────────────────────────────────────────

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  let openSheetEl = null, returnFocus = null;
  function openSheet(el, focusEl) {
    returnFocus = document.activeElement;
    openSheetEl = el;
    $('scrim').classList.add('open');
    el.classList.add('open');
    document.body.style.overflow = 'hidden';
    setTimeout(() => (focusEl || el).focus({ preventScroll: true }), 60);
  }
  function closeSheet() {
    if (!openSheetEl) return;
    openSheetEl.classList.remove('open');
    $('scrim').classList.remove('open');
    document.body.style.overflow = '';
    openSheetEl = null;
    if (returnFocus && document.contains(returnFocus)) returnFocus.focus({ preventScroll: true });
  }
  $('scrim').addEventListener('click', closeSheet);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

  // ─────────────────────────────────────────────────────────
  // Edição e criação de item
  // ─────────────────────────────────────────────────────────

  let editing = null; // cópia do item como estava ao abrir (para a regra do "adiado")
  const fName = $('fName'), fPrice = $('fPrice'), fCat = $('fCat'), fNewCat = $('fNewCat');
  const fYear = $('fYear'), fMonth = $('fMonth'), fHalf = $('fHalf');
  const fPaid = $('fPaid'), fPaidAt = $('fPaidAt'), fKeepMain = $('fKeepMain');
  const fPayMethod = $('fPayMethod'), fPayN = $('fPayN'), fPayRate = $('fPayRate'), fPayUnit = $('fPayUnit');
  const fPayDown = $('fPayDown'), fPayFirst = $('fPayFirst');

  function refreshUrgencyOpts() {
    const checked = (document.querySelector('input[name="urg"]:checked') || {}).value || 'media';
    $('urgOpts').innerHTML = URG_KEYS.map(k => `<label style="--c: ${URG_COLOR[k]}"><input type="radio" name="urg" value="${k}"${k === checked ? ' checked' : ''}><span><i></i>${esc(urgLabel(k))}</span></label>`).join('');
  }
  $('statusOpts').innerHTML = STATUS.map(s => `<label style="--c: ${s.color}"><input type="radio" name="status" value="${s.key}"><span><i></i>${s.label}</span></label>`).join('');
  fMonth.innerHTML = '<option value="">Mês</option>' + MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
  fPayMethod.innerHTML = '<option value="">À vista</option>' + PAY_METHODS.map(p => `<option value="${p.key}">${p.label}</option>`).join('');
  $('sortAll').innerHTML = SORT_OPTIONS.map(([v, l]) => `<option value="${v}">${l}</option>`).join('');
  $('statusFilter').innerHTML = STATUS.map(s => `<button type="button" class="fchip" data-status="${s.key}" aria-pressed="${filters.statuses.has(s.key)}" style="--c:${s.color}"><i></i>${s.label}</button>`).join('');

  function fillYears(selected) {
    const base = ST().baseYear;
    const now = new Date().getFullYear();
    const from = Math.min(base, now) - 1, to = Math.max(base, now) + 5;
    const ys = [];
    for (let y = from; y <= to; y++) ys.push(y);
    if (selected && !ys.includes(selected)) ys.push(selected);
    ys.sort((a, b) => a - b);
    fYear.innerHTML = ys.map(y => `<option value="${y}">${y}</option>`).join('');
    fYear.value = String(selected || base);
  }
  function syncHalf() {
    fHalf.disabled = !fMonth.value;
    if (!fMonth.value) fHalf.value = '';
  }
  fMonth.addEventListener('change', syncHalf);

  const currentStatus = () => (document.querySelector('input[name="status"]:checked') || {}).value || 'planejado';

  function updatePriceHints() {
    const p = parsePrice(fPrice.value);
    const keepRow = $('keepMainRow');
    if (!isFinite(p) || p < 0) { $('tierHint').textContent = ''; keepRow.hidden = true; return; }
    const below = p < ST().secondaryLimit;
    keepRow.hidden = !below;
    if (below && !fKeepMain.checked) {
      $('tierHint').textContent = `Abaixo de ${money(ST().secondaryLimit)}: vira item secundário e fica fora dos totais principais.`;
    } else {
      const t = tierOf({ price: p, keepMain: true });
      $('tierHint').textContent = `Entra no Tier ${t.key}. ${tierDesc(tierIndex(t))}`;
    }
    updateDiffHint();
  }
  fPrice.addEventListener('input', updatePriceHints);
  fKeepMain.addEventListener('change', updatePriceHints);

  function updateDiffHint() {
    const el = $('diffHint');
    const p = parsePrice(fPrice.value), paid = parsePrice(fPaid.value);
    if (currentStatus() !== 'comprado' || !isFinite(p) || !isFinite(paid)) { el.textContent = ''; el.className = 'hint diff'; return; }
    const d = p - paid;
    const pct = p ? ` (${pctFmt.format(Math.abs(d) / p * 100)}%)` : '';
    el.textContent = d > 0 ? `Economizou ${money(d)}${pct} em relação ao previsto.` : d < 0 ? `Pagou ${money(-d)}${pct} a mais que o previsto.` : 'Pagou exatamente o previsto.';
    el.className = 'hint diff ' + (d > 0 ? 'save' : d < 0 ? 'over' : '');
  }
  fPaid.addEventListener('input', updateDiffHint);

  function updateStatusUI() {
    const st = currentStatus();
    const purchase = $('purchase');
    purchase.hidden = st !== 'comprado';
    if (st === 'comprado' && !fPaidAt.value) fPaidAt.value = todayISO();
    if (st === 'comprado' && !fPaid.value && fPrice.value) fPaid.value = fPrice.value;
    const hints = {
      planejado: '', aprovado: 'Decidido: vai ser comprado no prazo.',
      adiado: editing ? `Escolha um prazo depois de ${prazoLabel(editing)}.` : 'Escolha o novo prazo acima.',
      comprado: 'Informe quanto pagou e quando.',
      descartado: 'Sai da agenda e do painel, mas continua na lista para consulta.'
    };
    $('statusHint').textContent = hints[st];
    updateDiffHint();
    updatePayHint();
  }
  $('statusOpts').addEventListener('change', updateStatusUI);

  // Lê o pagamento do formulário. Retorna { payment } ou { error, el }.
  function readPayment(principal) {
    const method = fPayMethod.value;
    if (!method) return { payment: null };
    const n = Number(fPayN.value);
    if (!Number.isInteger(n) || n < 2 || n > 420) return { error: 'Informe o número de parcelas (de 2 a 420).', el: fPayN };
    const rate = fPayRate.value.trim() ? toNum(fPayRate.value) : 0;
    if (rate === null || rate < 0 || rate > 100) return { error: `Informe os juros em %, como ${pctFmt.format(1.99)}. Sem juros, deixe vazio.`, el: fPayRate };
    const down = fPayDown.value.trim() ? toNum(fPayDown.value) : 0;
    if (down === null || down < 0) return { error: 'Informe a entrada, ou deixe vazio.', el: fPayDown };
    if (isFinite(principal) && down >= principal) return { error: 'A entrada precisa ser menor que o valor da compra.', el: fPayDown };
    return { payment: { method, n, rate, rateUnit: fPayUnit.value === 'aa' ? 'aa' : 'am', down, firstOffset: fPayFirst.value === '0' ? 0 : 1, cardId: method === 'cartao' ? ($('fPayCard').value || null) : null } };
  }

  function updatePayHint() {
    const box = $('payBox'), hint = $('payHint');
    box.hidden = !fPayMethod.value;
    $('payCardBox').hidden = fPayMethod.value !== 'cartao' || !state.finance.cards.length;
    if (!fPayMethod.value) { hint.textContent = ''; return; }
    const bought = currentStatus() === 'comprado';
    const principal = parsePrice(bought && fPaid.value ? fPaid.value : fPrice.value);
    const r = readPayment(principal);
    if (!isFinite(principal) || principal <= 0) { hint.textContent = 'Informe o preço para ver o valor das parcelas.'; return; }
    if (r.error) { hint.textContent = r.error; return; }
    const pi = payInfo({ payment: r.payment }, principal);
    let when = '';
    const startKey = bought ? (fPaidAt.value || '').slice(0, 7) : (fMonth.value ? monthKey(Number(fYear.value), Number(fMonth.value)) : '');
    if (isMonthKey(startKey)) {
      const a = keyPlus(startKey, r.payment.firstOffset), z = keyPlus(startKey, r.payment.firstOffset + r.payment.n - 1);
      when = ` Parcelas de ${keyLabel(a)} a ${keyLabel(z)}.`;
    } else if (!bought) when = ' Escolha o mês do prazo: as parcelas contam a partir dele.';
    const head = pi.down ? `Entrada de ${money(pi.down)} + ${pi.n}× de ${money(pi.pmt)}.` : `${pi.n}× de ${money(pi.pmt)}.`;
    hint.textContent = `${head} Total ${money(pi.total)}${pi.interest ? `, sendo ${money(pi.interest)} de juros` : ', sem juros'}.${when}`;
  }

  fPayMethod.addEventListener('change', () => {
    const m = PAY_MAP[fPayMethod.value];
    if (m && !fPayN.value) fPayN.value = m.n;
    if (m) fPayFirst.value = String(m.firstOffset);
    updatePayHint();
    if (m) setTimeout(() => fPayN.focus({ preventScroll: true }), 40);
  });
  [fPayN, fPayRate, fPayUnit, fPayDown, fPayFirst, fPrice, fPaid, fPaidAt, fYear, fMonth].forEach(el => {
    el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', updatePayHint);
  });

  function fillCategories(selected) {
    const opts = state.categories.map(c => `<option value="${esc(c)}">${esc(c)}</option>`);
    opts.push('<option value="__new">Nova categoria…</option>');
    fCat.innerHTML = opts.join('');
    fCat.value = selected && state.categories.includes(selected) ? selected : (state.categories[0] || '__new');
    toggleNewCat();
  }
  function toggleNewCat() {
    const isNew = fCat.value === '__new';
    fNewCat.hidden = !isNew;
    if (!isNew) fNewCat.value = '';
  }
  fCat.addEventListener('change', () => { toggleNewCat(); if (!fNewCat.hidden) fNewCat.focus(); });

  function openItem(id) {
    const item = id ? state.items.find(i => i.id === id) : null;
    editing = item ? { ...item } : null;
    $('itemTitle').textContent = item ? 'Editar item' : 'Novo item';
    $('saveBtn').textContent = item ? 'Salvar alterações' : 'Adicionar item';
    $('delBtn').hidden = !item;
    disarm();
    $('formErr').textContent = '';
    fName.value = item ? item.name : '';
    fPrice.value = item ? priceToInput(item.price) : '';
    fKeepMain.checked = item ? !!item.keepMain : false;
    fillYears(item ? item.year : ST().baseYear);
    fMonth.value = item && item.month ? String(item.month) : '';
    fHalf.value = item && item.half ? String(item.half) : '';
    syncHalf();
    fillCategories(item ? item.category : null);
    refreshUrgencyOpts();
    const urg = item ? item.urgency : 'media';
    document.querySelectorAll('input[name="urg"]').forEach(r => { r.checked = r.value === urg; });
    const st = item ? item.status : 'planejado';
    document.querySelectorAll('input[name="status"]').forEach(r => { r.checked = r.value === st; });
    fPaid.value = item && item.paid !== null ? priceToInput(item.paid) : '';
    fPaidAt.value = item && item.paidAt ? item.paidAt : '';
    const pay = item && item.payment;
    fPayMethod.value = pay ? pay.method : '';
    fPayN.value = pay ? pay.n : '';
    fPayRate.value = pay && pay.rate ? pctToInput(pay.rate) : '';
    fPayUnit.value = pay ? pay.rateUnit : 'am';
    fPayDown.value = pay && pay.down ? priceToInput(pay.down) : '';
    fPayFirst.value = pay ? String(pay.firstOffset) : '1';
    fillCardSelect($('fPayCard'), pay ? pay.cardId : null, 'Sem vincular a um cartão');
    updatePriceHints();
    updateStatusUI();
    updatePayHint();
    openSheet($('itemSheet'), item ? $('itemSheet') : fName);
  }

  $('itemForm').addEventListener('submit', e => {
    e.preventDefault();
    const err = (msg, el) => { $('formErr').textContent = msg; if (el) el.focus(); };
    const name = fName.value.trim();
    if (!name) return err('Dê um nome ao item.', fName);
    const price = parsePrice(fPrice.value);
    if (!isFinite(price) || price < 0) return err(`Informe um preço, como ${ex(450)} ou ${ex(1200.5)}.`, fPrice);
    const year = Number(fYear.value);
    if (!Number.isInteger(year)) return err('Escolha o ano do prazo.', fYear);
    const month = fMonth.value ? Number(fMonth.value) : null;
    const half = month && fHalf.value ? Number(fHalf.value) : null;
    let category = fCat.value;
    if (category === '__new') {
      category = fNewCat.value.trim();
      if (!category) return err('Dê um nome à nova categoria.', fNewCat);
      const existing = state.categories.find(c => c.toLocaleLowerCase('pt-BR') === category.toLocaleLowerCase('pt-BR'));
      if (existing) category = existing;
    }
    const urgency = (document.querySelector('input[name="urg"]:checked') || {}).value || 'media';
    const status = currentStatus();
    const keepMain = price < ST().secondaryLimit && fKeepMain.checked;

    // Adiar significa mudar o prazo para depois do que estava.
    if (status === 'adiado' && editing) {
      const changedToAdiado = editing.status !== 'adiado';
      const prazoChanged = prazoKey({ year, month, half }) !== prazoKey(editing);
      if ((changedToAdiado || prazoChanged) && prazoKey({ year, month, half }) <= prazoKey(editing)) {
        return err(`Para adiar, escolha um prazo depois de ${prazoLabel(editing)}.`, fMonth);
      }
    }
    let paid = null, paidAt = null;
    if (status === 'comprado') {
      paid = parsePrice(fPaid.value);
      if (!isFinite(paid) || paid < 0) return err('Informe quanto pagou.', fPaid);
      paidAt = fPaidAt.value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(paidAt)) return err('Informe a data da compra.', fPaidAt);
    }
    const pr = readPayment(status === 'comprado' ? paid : price);
    if (pr.error) return err(pr.error, pr.el);
    const payment = status === 'descartado' ? (editing ? editing.payment || null : null) : pr.payment;
    if (payment && PENDING.has(status) && !month) return err('Para parcelar, escolha o mês do prazo: as parcelas contam a partir dele.', fMonth);
    ensureCategory(category);

    const data = { name, price, category, urgency, year, month, half, status, paid, paidAt, keepMain, payment };
    let id = editing && editing.id;
    if (id) Object.assign(state.items.find(i => i.id === id), data);
    else { id = uid(); state.items.push({ id, ...data }); }
    markChanged();
    const item = state.items.find(i => i.id === id);
    collapsed.delete(groupKeyFor(item));
    const wasNew = !editing;
    closeSheet();
    const msg = wasNew ? 'Item adicionado' : 'Alterações salvas';
    if (tab === 'itens') {
      const visible = renderItens({ focusId: id });
      toast(visible ? msg : `${msg}. Ele está oculto pelos filtros atuais.`);
    } else { renderTab(); toast(msg); }
  });

  let armTimer;
  function disarm() {
    clearTimeout(armTimer);
    $('delBtn').classList.remove('armed');
    $('delBtn').textContent = 'Excluir';
  }
  $('delBtn').addEventListener('click', () => {
    const btn = $('delBtn');
    // Primeiro toque arma, o segundo exclui. Depois de 3 s sem confirmar, desarma.
    if (!btn.classList.contains('armed')) {
      btn.classList.add('armed');
      btn.textContent = 'Confirmar';
      armTimer = setTimeout(disarm, 3000);
      return;
    }
    disarm();
    state.items = state.items.filter(i => i.id !== editing.id);
    markChanged();
    closeSheet();
    renderTab();
    toast('Item excluído');
  });

  // ─────────────────────────────────────────────────────────
  // Exportar e importar
  // ─────────────────────────────────────────────────────────

  // Versão 3: prazo, status, compra, pagamento, finanças e ajustes. tier e secondary vão só para leitura.
  function exportPayload() {
    return {
      app: 'planned-achievements',
      version: 3,
      exportedAt: new Date().toISOString(),
      total: sum(state.items.filter(i => !isSecondary(i) && i.status !== 'descartado')),
      settings: { ...clone(ST()), budget: { ...clone(ST().budget), exceptions: ST().budget.exceptions.map(e => ({ ...e, value: round2(excValue(e)) })) } },
      finance: clone(state.finance),
      categories: usedCategories(),
      items: state.items.map(i => {
        const t = tierOf(i);
        return {
          id: i.id, name: i.name, price: i.price, category: i.category, urgency: i.urgency,
          year: i.year, month: i.month, half: i.half, status: i.status,
          paid: i.paid, paidAt: i.paidAt, keepMain: i.keepMain, payment: i.payment || null,
          tier: t ? t.key : null, secondary: isSecondary(i)
        };
      })
    };
  }
  const exportText = () => JSON.stringify(exportPayload(), null, 2);

  function cleanPayment(p) {
    if (!p || typeof p !== 'object' || !PAY_MAP[p.method]) return null;
    const n = Number(p.n);
    if (!Number.isInteger(n) || n < 2 || n > 420) return null;
    const rate = Number(p.rate), down = Number(p.down);
    return {
      method: p.method, n,
      rate: isFinite(rate) && rate >= 0 && rate <= 100 ? rate : 0,
      rateUnit: p.rateUnit === 'aa' ? 'aa' : 'am',
      down: isFinite(down) && down > 0 ? down : 0,
      firstOffset: Number(p.firstOffset) === 0 ? 0 : 1,
      cardId: p.method === 'cartao' && p.cardId ? String(p.cardId) : null
    };
  }

  function cleanFinance(f) {
    const out = blankFinance();
    const m = v => (v === null || v === undefined || v === '' || !isFinite(Number(v)) || Number(v) < 0) ? null : Number(v);
    out.grossSalary = m(f.grossSalary);
    out.netSalary = m(f.netSalary);
    out.payFrequency = f.payFrequency === 'quinzenal' ? 'quinzenal' : 'mensal';
    out.payHalf = Number(f.payHalf) === 1 ? 1 : 2;
    out.netHalves = Array.isArray(f.netHalves) ? [m(f.netHalves[0]), m(f.netHalves[1])] : [null, null];
    if (out.payFrequency === 'quinzenal') out.netSalary = netMonthly(out);
    if (Array.isArray(f.banks)) f.banks.forEach(b => {
      const name = String(b && b.name || '').trim();
      if (name) out.banks.push({ id: b.id ? String(b.id) : uid(), name: name.slice(0, 40) });
    });
    if (Array.isArray(f.cards)) f.cards.forEach(c => {
      const name = String(c && c.name || '').trim();
      const day = Number(c && c.dueDay);
      if (!name || !Number.isInteger(day) || day < 1 || day > 31) return;
      const cd = Number(c.closeDays);
      out.cards.push({ id: c.id ? String(c.id) : uid(), name: name.slice(0, 40), bankId: out.banks.some(b => b.id === c.bankId) ? c.bankId : null, dueDay: day, limit: m(c.limit),
        closeDays: c.closeDays !== null && c.closeDays !== undefined && Number.isInteger(cd) && cd >= 0 && cd <= 20 ? cd : null });
    });
    const cardIds = new Set(out.cards.map(c => c.id));
    // Arquivos sem categorias ganham as padrão, e as despesas recebem uma sugestão pelo tipo.
    const migrating = !Array.isArray(f.categories);
    out.categories = migrating ? DEFAULT_EXP_CATS.map(c => ({ ...c })) : f.categories.filter(c => c && String(c.name || '').trim()).map((c, i) => ({
      id: c.id ? String(c.id) : uid(), name: String(c.name).trim().slice(0, 40), color: /^#[0-9a-fA-F]{6}$/.test(c.color) ? c.color : CAT_COLORS[i % CAT_COLORS.length]
    }));
    const catIds = new Set(out.categories.map(c => c.id));
    if (f.paid && typeof f.paid === 'object') Object.entries(f.paid).forEach(([k, v]) => { if (/^\d{4}-\d{2}-\d{2}$/.test(String(v))) out.paid[k] = v; });
    if (f.cleared && typeof f.cleared === 'object') Object.entries(f.cleared).forEach(([k, v]) => { if (isMonthKey(v)) out.cleared[k] = v; });
    out.billsFrom = isMonthKey(f.billsFrom) ? f.billsFrom : null;
    if (f.overrides && typeof f.overrides === 'object') Object.entries(f.overrides).forEach(([k, map]) => {
      if (!isMonthKey(k) || !map || typeof map !== 'object') return;
      Object.entries(map).forEach(([id, v]) => {
        const n = Number(v);
        if (isFinite(n) && n >= 0) (out.overrides[k] = out.overrides[k] || {})[id] = n;
      });
    });
    if (f.balance && typeof f.balance === 'object') {
      const bal = f.balance;
      const num = v => (v === null || v === undefined || v === '' || !isFinite(Number(v))) ? null : Number(v); // saldo pode ser negativo
      if (bal.byBank && typeof bal.byBank === 'object') Object.entries(bal.byBank).forEach(([k, v]) => { if (out.banks.some(b => b.id === k) && num(v) !== null) out.balance.byBank[k] = num(v); });
      out.balance.other = num(bal.other);
      out.balance.updatedAt = /^\d{4}-\d{2}-\d{2}$/.test(String(bal.updatedAt || '')) ? bal.updatedAt : null;
    }
    if (f.cleanup && typeof f.cleanup === 'object') out.cleanup = { snoozeUntil: /^\d{4}-\d{2}-\d{2}$/.test(String(f.cleanup.snoozeUntil)) ? f.cleanup.snoozeUntil : null, never: !!f.cleanup.never };
    if (Array.isArray(f.entries)) f.entries.forEach(e => {
      if (!e || !FIN_MAP[e.kind]) return;
      const name = String(e.name || '').trim();
      const amount = m(e.amount);
      if (!name || amount === null) return;
      const shape = FIN_MAP[e.kind].shape;
      const x = { id: e.id ? String(e.id) : uid(), kind: e.kind, name: name.slice(0, 80), amount, freq: 'mensal', start: null, end: null, month: null, count: null, payMonth: null, n: 1, rate: 0,
        half: Number(e.half) === 1 ? 1 : Number(e.half) === 2 ? 2 : null, cardId: cardIds.has(e.cardId) ? e.cardId : null,
        since: /^\d{4}-\d{2}-\d{2}$/.test(String(e.since || '')) ? e.since : null,
        date: null, catId: catIds.has(e.catId) ? e.catId : (migrating ? (KIND_CAT[e.kind] || null) : null) };
      const n = Number(e.n), rate = Number(e.rate);
      const split = () => { x.n = Number.isInteger(n) && n >= 1 && n <= 60 ? n : 1; x.rate = x.n > 1 && isFinite(rate) && rate > 0 && rate <= 100 ? rate : 0; };
      if (shape === 'dia') { if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.date || ''))) return; x.date = e.date; }
      else if (shape === 'mes') { if (!isMonthKey(e.month)) return; x.month = e.month; split(); }
      else if (shape === 'parcelas') {
        const c = Number(e.count);
        if (!isMonthKey(e.start) || !Number.isInteger(c) || c < 1) return;
        x.start = e.start; x.count = c;
      } else {
        x.start = isMonthKey(e.start) ? e.start : null;
        x.end = isMonthKey(e.end) ? e.end : null;
        if (x.start && x.end && x.end < x.start) x.end = null;
        const pm = Number(e.payMonth);
        if (e.freq === 'anual' && Number.isInteger(pm) && pm >= 1 && pm <= 12) { x.freq = 'anual'; x.payMonth = pm; split(); }
      }
      out.entries.push(x);
    });
    return out;
  }

  function normUrg(v) {
    const s = norm(v || '').trim();
    if (s.startsWith('alt') || s === 'high') return 'alta';
    if (s.startsWith('baix') || s === 'low') return 'baixa';
    return 'media';
  }
  function normStatus(v) {
    const s = norm(v || '').trim();
    return STATUS_MAP[s] ? s : 'planejado';
  }

  // Aceita o JSON exportado por aqui (versões 1 e 2) ou só uma lista de itens.
  // Campos em português também passam. Itens sem nome ou preço são ignorados.
  // Itens sem ano recebem o ano base (a versão 1 não tinha prazo).
  function normalize(data, fromStorage = false) {
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : null);
    if (!arr) throw new Error('O arquivo não tem uma lista "items". Use um JSON exportado por esta página.');
    const hasSettings = data && !Array.isArray(data) && data.settings;
    const { settings, errors } = hasSettings ? sanitizeSettings(data.settings) : { settings: clone(ST()), errors: [] };
    const seen = new Set();
    let noYear = 0;
    const items = arr.map(raw => {
      if (!raw || typeof raw !== 'object') return null;
      const name = String(raw.name ?? raw.nome ?? '').trim();
      const price = typeof raw.price === 'number' ? raw.price : parsePrice(raw.price ?? raw.preco ?? '');
      if (!name || !isFinite(price) || price < 0) return null;
      const category = String(raw.category ?? raw.categoria ?? '').trim() || 'Sem categoria';
      let id = raw.id ? String(raw.id) : uid();
      if (seen.has(id)) id = uid();
      seen.add(id);
      let year = Number(raw.year ?? raw.ano);
      if (!Number.isInteger(year) || year < 2000 || year > 2100) { year = settings.baseYear; noYear++; }
      let month = Number(raw.month ?? raw.mes);
      month = Number.isInteger(month) && month >= 1 && month <= 12 ? month : null;
      let half = Number(raw.half ?? raw.quinzena);
      half = month && (half === 1 || half === 2) ? half : null;
      const status = normStatus(raw.status);
      let paid = null, paidAt = null;
      if (status === 'comprado') {
        paid = typeof raw.paid === 'number' && raw.paid >= 0 ? raw.paid : (isFinite(parsePrice(raw.paid)) ? parsePrice(raw.paid) : price);
        paidAt = /^\d{4}-\d{2}-\d{2}$/.test(String(raw.paidAt || '')) ? raw.paidAt
          : `${year}-${String(month || 1).padStart(2, '0')}-01`;
      }
      return { id, name, price, category, urgency: normUrg(raw.urgency ?? raw.urgencia), year, month, half, status, paid, paidAt, keepMain: !!raw.keepMain, payment: cleanPayment(raw.payment) };
    }).filter(Boolean);
    if (arr.length && !items.length) throw new Error('Nenhum item válido no arquivo. Cada item precisa de nome e preço.');
    const categories = [];
    const fromFile = data && Array.isArray(data.categories) ? data.categories.map(String) : [];
    fromFile.forEach(c => { if (items.some(i => i.category === c) && !categories.includes(c)) categories.push(c); });
    items.forEach(i => { if (!categories.includes(i.category)) categories.push(i.category); });
    if (fromStorage) settings.storeLocally = true;
    const hasFinance = !!(data && !Array.isArray(data) && data.finance && typeof data.finance === 'object');
    const finance = hasFinance ? cleanFinance(data.finance) : null;
    return { categories, items, settings, finance, hasFinance, skipped: arr.length - items.length, noYear, settingsErrors: errors, hadSettings: !!hasSettings };
  }

  function updateDataNote() {
    $('dataNote').textContent = ST().storeLocally && canStore
      ? (dirty ? 'A lista está guardada neste aparelho, mas há mudanças sem backup. Exporte o JSON.' : 'A lista está guardada neste aparelho. O JSON exportado é o backup.')
      : (dirty ? 'Você tem alterações não exportadas. Sem exportar, elas somem ao fechar a página.' : 'A página não está guardando nada no aparelho: depois de editar, exporte o JSON.');
  }
  // ── Aparência e região ──
  // Tema: 'auto' tira o atributo e deixa o CSS seguir o sistema; claro e escuro fixam.
  function applyTheme() {
    const t = ST().theme;
    const root = document.documentElement;
    root.dataset.size = ST().textSize;
    root.dataset.density = ST().density;
    hidden = !!ST().hideValues;
    root.classList.toggle('values-hidden', hidden);
    $('eyeBtn').setAttribute('aria-pressed', hidden);
    $('eyeBtn').setAttribute('aria-label', hidden ? 'Mostrar valores' : 'Ocultar valores');
    $('eyeBtn').title = hidden ? 'Mostrar valores' : 'Ocultar valores';
    if (t === 'auto') delete root.dataset.theme; else root.dataset.theme = t;
    const dark = t === 'dark' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = dark ? '#0E131D' : '#F3F5F8'; });
  }
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);

  // Moeda e formato: refaz os formatadores e troca o símbolo e o "0,00" dos campos fixos.
  function applyLocale() {
    LOC.locale = ST().numberFormat;
    LOC.currency = ST().currency;
    buildFormats();
    document.querySelectorAll('.money > span').forEach(sp => { sp.textContent = LOC.sym; });
    document.querySelectorAll('.money input').forEach(inp => { if (/^0[.,]?0*$/.test(inp.placeholder)) inp.placeholder = fmtNum.format(0); });
    document.documentElement.lang = 'pt-BR'; // o idioma do texto continua português
  }

  function renderMenuPrefs() {
    const s = ST();
    const sample = new Intl.NumberFormat(s.numberFormat, { style: 'currency', currency: s.currency }).format(1234.56);
    $('menuPrefs').innerHTML = `
      <p class="lbl menu-lbl">Aparência</p>
      <div class="menu-row"><span>Tema</span>
        <div class="mini-seg seg-3" role="radiogroup" aria-label="Tema">${[['auto', 'Automático'], ['light', 'Claro'], ['dark', 'Escuro']].map(([k, l]) => `<button type="button" role="radio" data-pref-theme="${k}" aria-checked="${s.theme === k}">${l}</button>`).join('')}</div>
      </div>
      <div class="menu-row"><span>Tamanho do texto</span>
        <div class="mini-seg seg-3" role="radiogroup" aria-label="Tamanho do texto">${[['normal', 'Normal'], ['grande', 'Grande'], ['maior', 'Maior']].map(([k, l]) => `<button type="button" role="radio" data-pref="textSize" data-val="${k}" aria-checked="${s.textSize === k}">${l}</button>`).join('')}</div>
      </div>
      <div class="menu-row"><span>Densidade</span>
        <div class="mini-seg" role="radiogroup" aria-label="Densidade">${[['confortavel', 'Confortável'], ['compacta', 'Compacta']].map(([k, l]) => `<button type="button" role="radio" data-pref="density" data-val="${k}" aria-checked="${s.density === k}">${l}</button>`).join('')}</div>
      </div>
      <div class="menu-row"><span>Ocultar valores<small>Troca os números por bolinhas. Também pelo olho no topo.</small></span>
        ${toggle('data-pref-toggle="hideValues"', s.hideValues, 'Ocultar valores')}
      </div>
      <p class="lbl menu-lbl">Região</p>
      <div class="menu-row"><label for="prefCurrency">Moeda</label>
        <div class="select"><select id="prefCurrency">${CURRENCIES.map(([k, l]) => `<option value="${k}"${s.currency === k ? ' selected' : ''}>${l} (${k})</option>`).join('')}</select></div>
      </div>
      <div class="menu-row"><label for="prefFormat">Formato dos números</label>
        <div class="select"><select id="prefFormat">${NUMBER_FORMATS.map(([k, l]) => `<option value="${k}"${s.numberFormat === k ? ' selected' : ''}>${l}: ${esc(new Intl.NumberFormat(k, { style: 'currency', currency: s.currency }).format(1234.56))}</option>`).join('')}</select></div>
      </div>
      <p class="note menu-sample">Valores vão aparecer assim: <b class="num">${esc(sample)}</b>. Trocar a moeda muda só o símbolo: os valores salvos não são convertidos.</p>
      <p class="lbl menu-lbl">Planejamento</p>
      <div class="menu-row"><label for="prefStartDay">Mês financeiro começa no dia<small>Use o dia do salário: o mês vai desse dia até a véspera dele no mês seguinte.</small></label>
        <div class="select"><select id="prefStartDay" data-pref-select="monthStartDay">${Array.from({ length: 28 }, (_, i) => i + 1).map(d => `<option value="${d}"${s.monthStartDay === d ? ' selected' : ''}>${d === 1 ? 'Dia 1 (mês do calendário)' : `Dia ${d}`}</option>`).join('')}</select></div>
      </div>
      <div class="menu-row"><label for="prefHorizon">Meses na agenda</label>
        <div class="select"><select id="prefHorizon" data-pref-select="agendaMonths">${[6, 12, 24].map(n => `<option value="${n}"${s.agendaMonths === n ? ' selected' : ''}>${n} meses</option>`).join('')}</select></div>
      </div>
      <div class="menu-row"><label for="prefClose">Fechamento da fatura<small>Padrão para os cartões. Cada cartão pode ter o seu.</small></label>
        <div class="select"><select id="prefClose" data-pref-select="closeDays">${Array.from({ length: 21 }, (_, i) => i).map(d => `<option value="${d}"${s.closeDays === d ? ' selected' : ''}>${d === 0 ? 'No dia do vencimento' : `${d} dia${d > 1 ? 's' : ''} antes`}</option>`).join('')}</select></div>
      </div>
      <div class="menu-row"><label for="prefStartTab">Abrir o app em</label>
        <div class="select"><select id="prefStartTab" data-pref-select="startTab">${TABS_ALL.map(t => `<option value="${t}"${s.startTab === t ? ' selected' : ''}>${$('tabs').querySelector(`[data-tab="${t}"]`).textContent}</option>`).join('')}</select></div>
      </div>
      <p class="lbl menu-lbl">Backup</p>
      <div class="menu-row"><label for="prefBackup">Lembrete de backup<small>${backupAge() === null ? 'Nenhum backup feito ainda.' : `Último backup: ${dateBR(ST().lastBackupAt)}.`}</small></label>
        <div class="select"><select id="prefBackup" data-pref-select="backupReminderDays">${[[0, 'Desligado'], [7, 'A cada 7 dias'], [15, 'A cada 15 dias'], [30, 'A cada 30 dias']].map(([v, l]) => `<option value="${v}"${s.backupReminderDays === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
      </div>`;
  }
  $('menuPrefs').addEventListener('click', e => {
    const b = e.target.closest('[data-pref-theme]');
    const p = e.target.closest('[data-pref]');
    if (b) ST().theme = b.dataset.prefTheme;
    else if (p) ST()[p.dataset.pref] = p.dataset.val;
    else return;
    persist();
    applyTheme();
    renderMenuPrefs();
    if (p) renderTab();
  });
  $('menuPrefs').addEventListener('change', e => {
    const t = e.target;
    if (t.id === 'prefCurrency') ST().currency = t.value;
    else if (t.id === 'prefFormat') ST().numberFormat = t.value;
    else if (t.dataset.prefSelect) ST()[t.dataset.prefSelect] = t.dataset.prefSelect === 'startTab' ? t.value : Number(t.value);
    else if (t.dataset.prefToggle) { ST()[t.dataset.prefToggle] = t.checked; persist(); applyTheme(); renderTab(); return; }
    else return;
    persist();
    applyLocale();
    renderMenuPrefs();
    renderBackup();
    renderTab();
  });

  $('menuBtn').addEventListener('click', () => { updateDataNote(); renderMenuPrefs(); openSheet($('dataSheet')); });
  $('eyeBtn').addEventListener('click', () => {
    ST().hideValues = !ST().hideValues;
    persist();
    applyTheme();
    renderTab();
    toast(ST().hideValues ? 'Valores ocultos' : 'Valores à mostra');
  });
  $('dirty').addEventListener('click', e => {
    if (!e.target.closest('[data-backup-now]')) return;
    updateDataNote(); renderMenuPrefs(); openSheet($('dataSheet'));
  });

  function afterExport(msg) {
    ST().lastBackupAt = todayISO();
    dirty = false;
    persist();
    renderBackup();
    closeSheet();
    toast(msg);
  }

  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([exportText()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `planned-achievements-${todayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    afterExport('JSON exportado');
  });

  $('copyBtn').addEventListener('click', async () => {
    const text = exportText();
    let ok = false;
    // A API de clipboard falha fora de HTTPS e em alguns navegadores; aí vai pelo jeito antigo.
    try { await navigator.clipboard.writeText(text); ok = true; } catch (_) {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
      ta.remove();
    }
    if (ok) afterExport('JSON copiado');
    else toast('Não deu para copiar. Use “Exportar arquivo JSON”.');
  });

  const openImport = () => $('fileInput').click();
  $('importBtn').addEventListener('click', openImport);
  document.addEventListener('click', e => { if (e.target.closest('[data-action="import"]')) openImport(); });

  $('fileInput').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      let data;
      try { data = JSON.parse(text); } catch (_) { throw new Error('Esse arquivo não é um JSON válido.'); }
      const r = normalize(data);
      r.settings.storeLocally = ST().storeLocally; // preferência do aparelho, não do arquivo
      // Arquivos antigos não têm finanças: aí as do aparelho continuam valendo.
      state = { categories: r.categories, items: r.items, settings: r.settings, finance: r.hasFinance ? r.finance : state.finance };
      applyTheme();
      applyLocale();
      if (!state.finance.billsFrom) state.finance.billsFrom = todayKey();
      collapsed.clear();
      blockOpts.clear();
      dirty = false;
      panelYear = null;
      persist();
      closeSheet();
      renderTab();
      const parts = [`Lista importada: ${countLabel(r.items.length)}`];
      if (r.skipped) parts.push(`${r.skipped} ignorado(s)`);
      if (r.noYear) parts.push(`${r.noYear} sem prazo receberam ${r.settings.baseYear}`);
      if (r.settingsErrors.length) parts.push(`ajustes inválidos voltaram ao padrão (${r.settingsErrors.join(', ')})`);
      if (!r.hasFinance && (netMonthly() !== null || state.finance.entries.length)) parts.push('o arquivo não tinha finanças, as deste aparelho foram mantidas');
      toast(parts.join('. '));
    } catch (err) {
      toast(err.message);
    }
  });

  // ─────────────────────────────────────────────────────────
  // Cliques e digitação
  // ─────────────────────────────────────────────────────────

  function setClosed(sec, closed) {
    const key = sec.dataset.key;
    sec.classList.toggle('closed', closed);
    sec.querySelector('.g-head').setAttribute('aria-expanded', !closed);
    const tool = sec.querySelector('.g-tool');
    if (tool) tool.setAttribute('aria-expanded', !closed && getOpts(key).open);
    closed ? collapsed.add(key) : collapsed.delete(key);
  }

  function syncFilterControls() {
    document.querySelectorAll('#scopeSeg button').forEach(b => b.setAttribute('aria-checked', b.dataset.scope === filters.scope));
    document.querySelectorAll('#statusFilter .fchip').forEach(b => b.setAttribute('aria-pressed', filters.statuses.has(b.dataset.status)));
  }

  function clearAllFilters() {
    filters.q = filters.min = filters.max = '';
    filters.scope = 'principais';
    filters.statuses = new Set(DEFAULT_STATUS_FILTER);
    $('qAll').value = $('minAll').value = $('maxAll').value = '';
    syncFilterControls();
    blockOpts.forEach((o, k) => blockOpts.set(k, { ...blankOpts(), open: o.open }));
    renderItens();
  }

  $('groups').addEventListener('click', e => {
    if (e.target.closest('[data-action="clear"]')) { clearAllFilters(); return; }
    const sec = e.target.closest('.group');
    if (!sec) return;
    const key = sec.dataset.key;
    if (e.target.closest('.g-head')) { setClosed(sec, !sec.classList.contains('closed')); renderListHead(); return; }
    const tool = e.target.closest('.g-tool');
    if (tool) {
      const wasClosed = sec.classList.contains('closed');
      const open = wasClosed ? true : !getOpts(key).open;
      setOpts(key, { open });
      sec.querySelector('.collapse-panel').classList.toggle('open', open);
      setClosed(sec, false);
      renderListHead();
      if (open) setTimeout(() => sec.querySelector('[data-b="q"]').focus({ preventScroll: true }), 80);
      return;
    }
    if (e.target.closest('[data-bclear]')) {
      setOpts(key, { q: '', min: '', max: '', sort: '' });
      sec.querySelectorAll('[data-b]').forEach(el => { el.value = ''; });
      updateGroup(key);
      return;
    }
    const item = e.target.closest('.item');
    if (item) openItem(item.dataset.id);
  });

  $('agenda').addEventListener('click', e => {
    const pb = e.target.closest('[data-plan-month]');
    if (pb) { openPlan(pb.dataset.planMonth); return; }
    const sec = e.target.closest('.group');

    if (sec && e.target.closest('.g-head')) {
      setAgendaClosed(sec, !sec.classList.contains('closed'));
      syncAgendaToggle();
      return;
    }
    const item = e.target.closest('.item');
    if (item) openItem(item.dataset.id);
  });
  // Recolher ou expandir todos os meses da agenda. Meses sem compra guardam o estado em
  // agendaOpened (começam fechados); os demais, em collapsed (começam abertos).
  function setAgendaClosed(sec, closed) {
    const key = sec.dataset.key;
    if (sec.dataset.empty !== undefined) closed ? agendaOpened.delete(key) : agendaOpened.add(key);
    else closed ? collapsed.add(key) : collapsed.delete(key);
    sec.classList.toggle('closed', closed);
    sec.querySelector('.g-head').setAttribute('aria-expanded', !closed);
  }
  function syncAgendaToggle() {
    const secs = [...$('agenda').querySelectorAll('.group')];
    const btn = $('agendaToggleAll');
    btn.hidden = secs.length < 2;
    btn.textContent = secs.length && secs.every(s => s.classList.contains('closed')) ? 'Expandir tudo' : 'Recolher tudo';
  }
  $('agendaToggleAll').addEventListener('click', () => {
    const secs = [...$('agenda').querySelectorAll('.group')];
    const allClosed = secs.every(s => s.classList.contains('closed'));
    secs.forEach(s => setAgendaClosed(s, !allClosed));
    syncAgendaToggle();
  });

  $('agendaScope').addEventListener('click', e => {
    if (e.target.closest('#agendaSecBtn')) { agendaSecondary = !agendaSecondary; renderAgenda(); }
  });

  const onBlockField = e => {
    const field = e.target.dataset && e.target.dataset.b;
    if (!field) return;
    const key = e.target.closest('.group').dataset.key;
    setOpts(key, { [field]: e.target.value });
    updateGroup(key);
  };
  $('groups').addEventListener('input', onBlockField);
  $('groups').addEventListener('change', e => { if (e.target.tagName === 'SELECT') onBlockField(e); });

  // Busca, ordenação e filtros gerais
  $('qAll').addEventListener('input', e => { filters.q = e.target.value; renderItens(); });
  $('minAll').addEventListener('input', e => { filters.min = e.target.value; renderItens(); });
  $('maxAll').addEventListener('input', e => { filters.max = e.target.value; renderItens(); });
  $('sortAll').addEventListener('change', e => { filters.sort = e.target.value; renderItens(); });
  $('filterBtn').addEventListener('click', () => {
    const open = $('filterPanel').classList.toggle('open');
    $('filterBtn').setAttribute('aria-expanded', open);
  });
  $('scopeSeg').addEventListener('click', e => {
    const b = e.target.closest('button[data-scope]');
    if (!b) return;
    filters.scope = b.dataset.scope;
    syncFilterControls();
    renderItens({ swap: true });
  });
  $('statusFilter').addEventListener('click', e => {
    const b = e.target.closest('.fchip');
    if (!b) return;
    const s = b.dataset.status;
    if (filters.statuses.has(s)) filters.statuses.delete(s); else filters.statuses.add(s);
    syncFilterControls();
    renderItens();
  });
  $('clearAll').addEventListener('click', clearAllFilters);
  $('toggleAll').addEventListener('click', () => {
    const secs = [...$('groups').querySelectorAll('.group')];
    const allClosed = secs.every(sec => sec.classList.contains('closed'));
    secs.forEach(sec => setClosed(sec, !allClosed));
    renderListHead();
  });

  $('bar').addEventListener('click', e => {
    const seg = e.target.closest('span[data-target]');
    if (!seg) return;
    const g = $(seg.dataset.target);
    if (g) g.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  $('seg').addEventListener('click', e => { const b = e.target.closest('button[data-view]'); if (b) setView(b.dataset.view); });
  $('panelYear').addEventListener('change', e => { panelYear = Number(e.target.value); renderPanel(); });
  $('settings').addEventListener('change', onSettingsChange);
  $('settings').addEventListener('click', onSettingsClick);
  $('addBtn').addEventListener('click', () => openItem(null));

  // Sem guardar no aparelho, pede confirmação antes de fechar com edição pendente.
  window.addEventListener('beforeunload', e => {
    if (dirty && !(ST().storeLocally && canStore)) { e.preventDefault(); e.returnValue = ''; }
  });

  // ─────────────────────────────────────────────────────────
  // App instalável e offline
  // ─────────────────────────────────────────────────────────

  let installEvent = null;
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    installEvent = e;
    $('installBtn').hidden = false;
  });
  $('installBtn').addEventListener('click', async () => {
    if (!installEvent) return;
    installEvent.prompt();
    await installEvent.userChoice.catch(() => null);
    installEvent = null;
    $('installBtn').hidden = true;
    closeSheet();
  });
  window.addEventListener('appinstalled', () => { $('installBtn').hidden = true; toast('App instalado'); });
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  $('iosTip').hidden = !(/iphone|ipad|ipod/i.test(navigator.userAgent) && !standalone);

  // O service worker só funciona em HTTPS (GitHub Pages) ou em localhost.
  const secureHost = location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname);
  if ('serviceWorker' in navigator && secureHost) {
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }

  // ─────────────────────────────────────────────────────────
  // Início
  // ─────────────────────────────────────────────────────────

  applyStaticText();
  loadStored();
  applyTheme();
  applyLocale();
  if (!state.finance.billsFrom) { state.finance.billsFrom = todayKey(); persist(); }
  refreshUrgencyOpts();
  syncFilterControls();
  setTab(location.hash.slice(1) || ST().startTab || 'agenda', { push: false });
  setTimeout(checkCleanup, 600);
})();
