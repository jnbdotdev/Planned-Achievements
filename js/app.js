// Planned Achievements
// Tudo roda dentro desta função para nada vazar para o escopo global.
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const money = v => fmt.format(v);
  const pctFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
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

  const MONTHS = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const MAX_TIERS = 6;
  const STORE_KEY = 'planned-achievements:v2';
  const EXPORT_KEY = 'planned-achievements:lastExport';

  // ─────────────────────────────────────────────────────────
  // Números digitados
  // ─────────────────────────────────────────────────────────

  // Aceita 1500, 1.500, 1500,50 e 1.500,50. Com ponto e sem vírgula, só trata como
  // milhar se o formato for de milhar mesmo (1.500); senão é decimal (1500.5).
  function parsePrice(s) {
    s = String(s ?? '').replace(/R\$|\s/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return Number(s);
  }
  const priceToInput = v => (v === null || v === undefined || v === '') ? '' : String(v).replace('.', ',');
  const toNum = raw => { const n = parsePrice(raw); return raw !== undefined && raw !== null && String(raw).trim() && isFinite(n) ? n : null; };
  const optMoney = raw => { const n = toNum(raw); return n !== null && n >= 0 ? n : null; };

  // ─────────────────────────────────────────────────────────
  // Ajustes: valores padrão vêm de data.js e são validados aqui
  // ─────────────────────────────────────────────────────────

  // Retorna { settings, errors }. Um bloco inválido volta para o padrão e gera um aviso.
  function sanitizeSettings(raw) {
    const d = clone(DEFAULT_SETTINGS);
    const errors = [];
    if (!raw || typeof raw !== 'object') return { settings: d, errors };
    const out = clone(d);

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
      out.budget.overrides = {};
      if (b.overrides && typeof b.overrides === 'object') {
        Object.entries(b.overrides).forEach(([k, v]) => {
          if (/^\d{4}-(0[1-9]|1[0-2])$/.test(k) && num(v) !== undefined && num(v) !== null) out.budget.overrides[k] = Number(v);
        });
      }
    }
    if (raw.storeLocally !== undefined) out.storeLocally = !!raw.storeLocally;
    return { settings: out, errors };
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
      status: 'planejado', paid: null, paidAt: null, keepMain: false
    }))
  });

  let state = seed();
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
  const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

  // Orçamento do mês, sem o acúmulo (ele é calculado no painel, mês a mês).
  const monthKey = (y, m) => `${y}-${String(m).padStart(2, '0')}`;
  function budgetFor(y, m) {
    const b = ST().budget;
    const o = b.overrides[monthKey(y, m)];
    return o !== undefined ? o : b.monthly;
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
      state = { categories: r.categories, items: r.items, settings: r.settings };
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
    if (i.status === 'comprado' && i.paid !== null) {
      const d = i.price - i.paid;
      const cls = d > 0 ? 'save' : d < 0 ? 'over' : '';
      return `<span class="i-price num"><b>${money(i.paid)}</b><small class="${cls}">previsto ${money(i.price)}</small></span>`;
    }
    return `<span class="i-price num${i.status === 'descartado' ? ' struck' : ''}"><b>${money(i.price)}</b></span>`;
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

  function renderBackup() {
    const el = $('dirty');
    const n = state.items.length;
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
            <div class="money"><span>R$</span><input data-b="min" value="${esc(o.min)}" inputmode="decimal" placeholder="mínimo" aria-label="Valor mínimo em ${esc(g.title)}" autocomplete="off"></div>
            <div class="money"><span>R$</span><input data-b="max" value="${esc(o.max)}" inputmode="decimal" placeholder="máximo" aria-label="Valor máximo em ${esc(g.title)}" autocomplete="off"></div>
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

  function renderAgenda() {
    const pend = state.items.filter(i => PENDING.has(i.status) && (agendaSecondary || !isSecondary(i)));
    const secCount = state.items.filter(i => PENDING.has(i.status) && isSecondary(i)).length;
    $('agendaTotal').textContent = money(sum(pend));
    const next = pend.filter(i => !isOverdue(i)).sort(SORTS.prazo)[0];
    $('agendaMeta').textContent = pend.length
      ? `${countLabel(pend.length)} a comprar${next ? ` · próximo prazo: ${prazoLabel(next)}` : ''}`
      : 'Nada pendente.';
    $('agendaScope').innerHTML = secCount
      ? `${agendaSecondary ? 'Inclui' : 'Sem'} ${secCount === 1 ? 'o item secundário' : `os ${secCount} itens secundários`}. <button type="button" class="link" id="agendaSecBtn">${agendaSecondary ? 'Mostrar só principais' : 'Incluir secundários'}</button>`
      : '';

    const byUrg = (a, b) => (a.half || 3) - (b.half || 3) || URG_RANK[a.urgency] - URG_RANK[b.urgency] || b.price - a.price;
    const groups = [];
    const late = pend.filter(isOverdue).sort(SORTS.prazo);
    if (late.length) groups.push({ key: 'a:late', title: 'Atrasados', desc: 'O prazo já passou. Compre, adie ou descarte.', color: 'var(--u-alta)', items: late, late: true });

    const rest = pend.filter(i => !isOverdue(i));
    const years = [...new Set(rest.map(i => i.year))].sort((a, b) => a - b);
    years.forEach(y => {
      for (let m = 1; m <= 12; m++) {
        const its = rest.filter(i => i.year === y && i.month === m).sort(byUrg);
        if (!its.length) continue;
        const halves = [1, 2, null].map(h => ({ h, s: sum(its.filter(i => (i.half || null) === h)) })).filter(x => x.s);
        const parts = halves.map(x => `${x.h ? x.h + 'ª quinzena' : 'sem quinzena'}: ${money(x.s)}`);
        const b = budgetFor(y, m);
        if (b !== null) parts.push(`orçamento ${money(b)}`);
        groups.push({ key: `a:${monthKey(y, m)}`, title: `${MONTHS[m - 1]} de ${y}`, desc: parts.join(' · '), color: 'var(--accent)', items: its, over: b !== null && sum(its) > b });
      }
      const yOnly = rest.filter(i => i.year === y && !i.month).sort(byUrg);
      if (yOnly.length) groups.push({ key: `a:${y}-00`, title: `${y} · sem mês definido`, desc: 'Defina o mês para entrar no orçamento mensal.', color: 'var(--muted)', items: yOnly });
    });

    const el = $('agenda');
    if (!state.items.length) { el.innerHTML = `<div class="empty"><p>A lista está vazia. Adicione um item ou importe um JSON.</p></div>`; return; }
    if (!groups.length) { el.innerHTML = `<div class="empty"><p>Nenhum item pendente${agendaSecondary ? '' : ' entre os principais'}.</p></div>`; return; }
    el.innerHTML = groups.map((g, idx) => {
      const closed = collapsed.has(g.key);
      return `<section class="group${closed ? ' closed' : ''}${g.late ? ' late' : ''}" data-key="${esc(g.key)}" style="--c:${g.color}">
        <div class="g-headrow">
          <button type="button" class="g-head" aria-expanded="${!closed}" aria-controls="ab${idx}">
            <span class="dot"></span>
            <span class="g-title">${esc(g.title)}<small>${esc(g.desc)}</small></span>
            <span class="g-sum num"><b class="${g.over ? 'over' : ''}">${money(sum(g.items))}</b><small>${countLabel(g.items.length)}</small></span>
            ${chevIcon}
          </button>
        </div>
        <div class="g-body" id="ab${idx}"><div class="g-inner"><ul>${g.items.map(i => itemHTML(i, 'agenda')).join('')}</ul></div></div>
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
    const live = list.filter(i => i.status !== 'descartado');
    const ofYear = live.filter(i => i.year === y);
    const bought = live.filter(i => i.status === 'comprado' && paidYear(i) === y);
    const pending = ofYear.filter(i => PENDING.has(i.status));
    const saved = bought.reduce((s, i) => s + Math.max(i.price - i.paid, 0), 0);
    const over = bought.reduce((s, i) => s + Math.max(i.paid - i.price, 0), 0);
    const b = ST().budget;
    let carry = 0;
    const months = [];
    for (let m = 1; m <= 12; m++) {
      const pend = sum(pending.filter(i => i.month === m));
      const spent = sumPaid(bought.filter(i => paidMonth(i) === m));
      const base = budgetFor(y, m);
      const budget = base === null ? null : base + (b.carryOver ? carry : 0);
      const balance = budget === null ? null : budget - spent - pend;
      carry = budget === null ? 0 : Math.max(balance, 0);
      const late = pending.filter(i => i.month === m && isOverdue(i)).length;
      months.push({ m, pend, spent, budget, balance, carried: b.carryOver && base !== null && budget !== base ? budget - base : 0, late });
    }
    const noMonth = sum(pending.filter(i => !i.month));
    const doneCount = ofYear.filter(i => i.status === 'comprado').length;
    const monthBudgets = months.map(x => budgetFor(y, x.m));
    const annual = b.annual !== null ? b.annual : (monthBudgets.every(v => v !== null) ? monthBudgets.reduce((s, v) => s + v, 0) : null);
    return {
      planned: sum(ofYear), spent: sumPaid(bought), pending: sum(pending), saved, over, months, noMonth,
      doneCount, total: ofYear.length, annual, annualIsSum: b.annual === null && annual !== null,
      bought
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
    </section>`;

    // Orçamento anual
    if (r.annual !== null) {
      const used = r.spent + r.pending;
      const left = r.annual - used;
      html += `<section class="card">
        <p class="eyebrow">Orçamento de ${panelYear}${r.annualIsSum ? ' (soma dos meses)' : ''}</p>
        <div class="budget-line">
          <span class="num big">${money(r.annual)}</span>
          <span class="num ${left < 0 ? 'over' : 'save'}">${left < 0 ? 'faltam ' + money(-left) : 'sobram ' + money(left)}</span>
        </div>
        <div class="mbar wide">${barSegs(r.spent, r.pending, r.annual, Math.max(used, r.annual))}</div>
        <p class="stat-n">Gasto ${money(r.spent)} + a pagar ${money(r.pending)}, incluindo os itens sem mês.</p>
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
      ${hasBudget ? '' : '<p class="stat-n">Defina um orçamento mensal na aba Ajustes para ver o saldo de cada mês.</p>'}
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
      ? (used ? '' : '—')
      : x.balance < 0 ? `<small class="over">${money(-x.balance)} acima</small>` : `<small>sobra ${money(x.balance)}</small>`;
    const carried = x.carried ? ` title="Inclui ${money(x.carried)} que sobrou do mês anterior"` : '';
    return `<li class="mrow${x.late ? ' has-late' : ''}"${carried}>
      <span class="m-name">${MONTHS_SHORT[x.m - 1]}${x.late ? '<i title="Itens atrasados"></i>' : ''}</span>
      <div class="mbar">${barSegs(x.spent, x.pend, x.budget, scale)}</div>
      <span class="m-val num"><b>${used ? money(used) : '—'}</b>${x.budget !== null ? `<small>de ${money(x.budget)}</small>` : ''}${note && x.budget !== null ? note : ''}</span>
    </li>`;
  }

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
  const moneyInput = (attr, val, ph = '') => `<div class="money"><span>R$</span><input ${attr} inputmode="decimal" autocomplete="off" value="${esc(priceToInput(val))}" placeholder="${ph}"></div>`;
  const toggle = (attr, on, label) => `<label class="switch"><input type="checkbox" ${attr}${on ? ' checked' : ''}><span class="track"><span class="thumb"></span></span><span class="sr">${label}</span></label>`;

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
               : `<div class="money"><span>R$</span><input data-tier-min inputmode="decimal" autocomplete="off" value="${esc(priceToInput(t.min))}" aria-label="Valor inicial da faixa ${esc(t.key)}"></div>`}
        <span class="tier-count num">${countLabel(count)}</span>
        <button type="button" class="x-btn" data-tier-del aria-label="Remover faixa ${esc(t.key)}"${s.tiers.length <= 2 ? ' disabled' : ''}>×</button>
      </li>`;
    }).join('');

    const ov = Object.entries(s.budget.overrides).sort(([a], [b]) => a.localeCompare(b));
    const ovRows = ov.map(([k, v]) => `<li class="ov-row" data-month="${k}">
        <input type="month" data-ov-month value="${k}" aria-label="Mês da exceção">
        ${moneyInput('data-ov-val aria-label="Orçamento do mês"', v)}
        <button type="button" class="x-btn" data-ov-del aria-label="Remover exceção">×</button>
      </li>`).join('');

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
        'Tudo opcional. Sem orçamento, o painel mostra só o que foi previsto e gasto.',
        setRow('Por mês', 'Vale para todo mês que não tiver exceção.', moneyInput('data-set="budget.monthly"', s.budget.monthly, 'sem limite')) +
        setRow('Por ano', 'Teto do ano. Cobre também os itens sem mês. Vazio: soma dos meses.', moneyInput('data-set="budget.annual"', s.budget.annual, 'sem limite')) +
        setRow('Sobra acumula', 'O que sobrar de um mês passa para o seguinte.', toggle('data-set="budget.carryOver"', s.budget.carryOver, 'Sobra acumula')) +
        `<div class="sub-block"><p class="lbl">Exceções por mês</p>
          ${ov.length ? `<ul class="ov-list">${ovRows}</ul>` : '<p class="set-preview">Nenhuma. Use para meses com mais ou menos dinheiro, como o do 13º.</p>'}
          <button type="button" class="ghost small" data-ov-add>Adicionar exceção</button></div>`),

      settingsCard('dados', 'Dados neste aparelho',
        'A lista pode ficar guardada no navegador deste aparelho, para abrir já preenchida e funcionar sem internet. O JSON exportado continua sendo o backup.',
        setRow('Guardar neste aparelho', canStore ? '' : 'Este navegador não permite guardar dados (navegação privada?).', toggle(`data-set="storeLocally"${canStore ? '' : ' disabled'}`, s.storeLocally && canStore, 'Guardar neste aparelho')),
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
        if (v === null || v < 0) { setErr(sec, 'Informe um valor, como 100 ou 150,00.'); return; }
        const msg = validateTiers(s.tiers, v);
        if (msg) { setErr(sec, `Com esse limite as faixas ficam inválidas: ${msg} Ajuste as faixas antes.`); return; }
        s.secondaryLimit = v;
        t.value = priceToInput(v);
      } else if (path === 'budget.monthly' || path === 'budget.annual') {
        const raw = t.value.trim();
        const v = raw ? toNum(raw) : null;
        if (raw && (v === null || v < 0)) { setErr(sec, 'Informe um valor, como 800 ou 1.500,00, ou deixe vazio.'); return; }
        s.budget[path.split('.')[1]] = v;
      } else if (path === 'budget.carryOver') {
        s.budget.carryOver = t.checked;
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

    if (t.matches('[data-ov-month], [data-ov-val]')) {
      const rows = [...$('settings').querySelectorAll('.ov-row')];
      const next = {};
      for (const row of rows) {
        const k = row.querySelector('[data-ov-month]').value;
        const v = toNum(row.querySelector('[data-ov-val]').value);
        if (!/^\d{4}-\d{2}$/.test(k)) { setErr('orcamento', 'Escolha o mês de cada exceção.'); return; }
        if (v === null || v < 0) { setErr('orcamento', 'Informe o valor de cada exceção.'); return; }
        if (next[k] !== undefined) { setErr('orcamento', 'Há duas exceções para o mesmo mês.'); return; }
        next[k] = v;
      }
      s.budget.overrides = next;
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
    if (e.target.closest('[data-ov-add]')) {
      let y = ST().baseYear, m = 12;
      while (s.budget.overrides[monthKey(y, m)] !== undefined && m > 1) m--;
      s.budget.overrides[monthKey(y, m)] = s.budget.monthly || 0;
      afterSettings('orcamento', { rerenderSettings: true });
      const rows = $('settings').querySelectorAll('.ov-row');
      const row = [...rows].find(r => r.dataset.month === monthKey(y, m));
      if (row) row.querySelector('[data-ov-val]').focus();
      return;
    }
    const ovDel = e.target.closest('[data-ov-del]');
    if (ovDel) {
      delete s.budget.overrides[ovDel.closest('.ov-row').dataset.month];
      afterSettings('orcamento', { rerenderSettings: true });
    }
  }

  // ─────────────────────────────────────────────────────────
  // Abas principais
  // ─────────────────────────────────────────────────────────

  const TABS = ['itens', 'agenda', 'painel', 'ajustes'];
  function renderTab() {
    if (tab === 'itens') renderItens();
    else if (tab === 'agenda') renderAgenda();
    else if (tab === 'painel') renderPanel();
    else renderSettings();
    renderBackup();
  }
  function setTab(t, { push = true } = {}) {
    if (!TABS.includes(t)) t = 'itens';
    tab = t;
    document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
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

  function refreshUrgencyOpts() {
    const checked = (document.querySelector('input[name="urg"]:checked') || {}).value || 'media';
    $('urgOpts').innerHTML = URG_KEYS.map(k => `<label style="--c: ${URG_COLOR[k]}"><input type="radio" name="urg" value="${k}"${k === checked ? ' checked' : ''}><span><i></i>${esc(urgLabel(k))}</span></label>`).join('');
  }
  $('statusOpts').innerHTML = STATUS.map(s => `<label style="--c: ${s.color}"><input type="radio" name="status" value="${s.key}"><span><i></i>${s.label}</span></label>`).join('');
  fMonth.innerHTML = '<option value="">Mês</option>' + MONTHS.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('');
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
  }
  $('statusOpts').addEventListener('change', updateStatusUI);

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
    updatePriceHints();
    updateStatusUI();
    openSheet($('itemSheet'), item ? $('itemSheet') : fName);
  }

  $('itemForm').addEventListener('submit', e => {
    e.preventDefault();
    const err = (msg, el) => { $('formErr').textContent = msg; if (el) el.focus(); };
    const name = fName.value.trim();
    if (!name) return err('Dê um nome ao item.', fName);
    const price = parsePrice(fPrice.value);
    if (!isFinite(price) || price < 0) return err('Informe um preço, como 450 ou 1.200,50.', fPrice);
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
    ensureCategory(category);

    const data = { name, price, category, urgency, year, month, half, status, paid, paidAt, keepMain };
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

  // Versão 2: prazo, status, compra e ajustes. tier e secondary vão só para leitura.
  function exportPayload() {
    return {
      app: 'planned-achievements',
      version: 2,
      exportedAt: new Date().toISOString(),
      total: sum(state.items.filter(i => !isSecondary(i) && i.status !== 'descartado')),
      settings: clone(ST()),
      categories: usedCategories(),
      items: state.items.map(i => {
        const t = tierOf(i);
        return {
          id: i.id, name: i.name, price: i.price, category: i.category, urgency: i.urgency,
          year: i.year, month: i.month, half: i.half, status: i.status,
          paid: i.paid, paidAt: i.paidAt, keepMain: i.keepMain,
          tier: t ? t.key : null, secondary: isSecondary(i)
        };
      })
    };
  }
  const exportText = () => JSON.stringify(exportPayload(), null, 2);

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
      return { id, name, price, category, urgency: normUrg(raw.urgency ?? raw.urgencia), year, month, half, status, paid, paidAt, keepMain: !!raw.keepMain };
    }).filter(Boolean);
    if (arr.length && !items.length) throw new Error('Nenhum item válido no arquivo. Cada item precisa de nome e preço.');
    const categories = [];
    const fromFile = data && Array.isArray(data.categories) ? data.categories.map(String) : [];
    fromFile.forEach(c => { if (items.some(i => i.category === c) && !categories.includes(c)) categories.push(c); });
    items.forEach(i => { if (!categories.includes(i.category)) categories.push(i.category); });
    if (fromStorage) settings.storeLocally = true;
    return { categories, items, settings, skipped: arr.length - items.length, noYear, settingsErrors: errors, hadSettings: !!hasSettings };
  }

  function updateDataNote() {
    $('dataNote').textContent = ST().storeLocally && canStore
      ? (dirty ? 'A lista está guardada neste aparelho, mas há mudanças sem backup. Exporte o JSON.' : 'A lista está guardada neste aparelho. O JSON exportado é o backup.')
      : (dirty ? 'Você tem alterações não exportadas. Sem exportar, elas somem ao fechar a página.' : 'A página não está guardando nada no aparelho: depois de editar, exporte o JSON.');
  }
  $('menuBtn').addEventListener('click', () => { updateDataNote(); openSheet($('dataSheet')); });

  function afterExport(msg) {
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
      state = { categories: r.categories, items: r.items, settings: r.settings };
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
    const sec = e.target.closest('.group');
    if (sec && e.target.closest('.g-head')) { setClosed(sec, !sec.classList.contains('closed')); return; }
    const item = e.target.closest('.item');
    if (item) openItem(item.dataset.id);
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

  loadStored();
  refreshUrgencyOpts();
  syncFilterControls();
  setTab(location.hash.slice(1) || 'itens', { push: false });
})();
