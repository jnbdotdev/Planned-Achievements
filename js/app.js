// Planned Achievements
// Tudo roda dentro desta função para nada vazar para o escopo global.
(() => {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fmt = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 0, maximumFractionDigits: 2 });
  const money = v => fmt.format(v);
  const pctFmt = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });
  const uid = () => Math.random().toString(36).slice(2, 10);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sum = list => list.reduce((s, i) => s + i.price, 0);
  const countLabel = n => n === 1 ? '1 item' : `${n} itens`;

  // Cores das categorias, na ordem em que cada categoria aparece pela primeira vez.
  const PALETTE = ['#4263EB', '#0CA678', '#F08C00', '#D6336C', '#7048E8', '#1098AD', '#E8590C', '#5C940D'];

  const URG = [
    { key: 'alta', label: 'Alta urgência', chip: 'Urgência alta', desc: 'Uso diário, reposição de desgaste, postura e proteção elétrica.', color: 'var(--u-alta)' },
    { key: 'media', label: 'Média urgência', chip: 'Urgência média', desc: 'Conforto em casa, mobilidade e organização.', color: 'var(--u-media)' },
    { key: 'baixa', label: 'Baixa urgência', chip: 'Urgência baixa', desc: 'Upgrades sem pressa, hobbies e lazer.', color: 'var(--u-baixa)' }
  ];
  const URG_MAP = Object.fromEntries(URG.map(u => [u.key, u]));

  // As faixas vêm de data.js. O tier nunca é salvo: sai sempre do preço.
  const TIERS = PRICE_TIERS;
  const tierOf = price => TIERS.find(t => price >= t.min) || TIERS[TIERS.length - 1];

  const seed = () => ({
    categories: [...INITIAL_LIST.categories],
    items: INITIAL_LIST.items.map(([name, price, c, urgency]) => ({
      id: uid(), name, price, category: INITIAL_LIST.categories[c], urgency
    }))
  });

  let state = seed();
  let view = 'categoria';
  let dirty = false; // há edição que ainda não foi exportada?
  let shownTotal = 0;
  const collapsed = new Set(); // chaves dos blocos fechados

  const $ = id => document.getElementById(id);
  const groupsEl = $('groups'), barEl = $('bar'), totalEl = $('total');

  const catColor = c => {
    const i = state.categories.indexOf(c);
    return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
  };
  const ensureCategory = c => { if (!state.categories.includes(c)) state.categories.push(c); };
  const usedCategories = () => state.categories.filter(c => state.items.some(i => i.category === c));

  function groupKeyFor(item) {
    if (view === 'categoria') return 'c:' + item.category;
    if (view === 'urgencia') return 'u:' + item.urgency;
    return 't:' + tierOf(item.price).key;
  }

  // Os filtros gerais valem para a página toda. Os de bloco ficam guardados pela chave do
  // bloco (ex.: 'c:Casa & Móveis' ou 'u:alta'), então cada aba tem os seus.
  const filters = { q: '', min: '', max: '', sort: 'price-desc' };
  const blockOpts = new Map();
  const blankOpts = () => ({ q: '', min: '', max: '', sort: '', open: false });
  const getOpts = key => blockOpts.get(key) || blankOpts();
  const setOpts = (key, patch) => { const o = { ...getOpts(key), ...patch }; blockOpts.set(key, o); return o; };

  const norm = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const cmpName = (a, b) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
  const SORTS = {
    'price-desc': (a, b) => b.price - a.price || cmpName(a, b),
    'price-asc': (a, b) => a.price - b.price || cmpName(a, b),
    'name-asc': cmpName,
    'name-desc': (a, b) => cmpName(b, a)
  };
  const SORT_OPTIONS = [['price-desc', 'Maior preço primeiro'], ['price-asc', 'Menor preço primeiro'], ['name-asc', 'Nome de A a Z'], ['name-desc', 'Nome de Z a A']];

  const toNum = raw => { const n = parsePrice(raw); return raw && String(raw).trim() && isFinite(n) ? n : null; };
  const isFiltering = f => !!(f.q.trim() || toNum(f.min) !== null || toNum(f.max) !== null);
  const blockCustom = o => isFiltering(o) || !!o.sort;

  function matcher(f) {
    const words = norm(f.q).split(/\s+/).filter(Boolean);
    const min = toNum(f.min), max = toNum(f.max);
    return i => {
      if (min !== null && i.price < min) return false;
      if (max !== null && i.price > max) return false;
      if (!words.length) return true;
      const n = norm(i.name);
      return words.every(w => n.includes(w));
    };
  }

  function buildGroups() {
    const base = state.items.filter(matcher(filters));
    let groups;
    if (view === 'categoria') {
      const fullTotal = c => sum(state.items.filter(i => i.category === c));
      groups = state.categories
        .map(c => ({ key: 'c:' + c, title: c, desc: '', color: catColor(c), base: base.filter(i => i.category === c), full: fullTotal(c) }))
        .filter(g => g.base.length)
        .sort((a, b) => b.full - a.full);
    } else if (view === 'urgencia') {
      groups = URG.map(u => ({ key: 'u:' + u.key, title: u.label, desc: u.desc, color: u.color, base: base.filter(i => i.urgency === u.key) }));
    } else {
      groups = TIERS.map(t => ({ key: 't:' + t.key, title: 'Tier ' + t.key, desc: t.desc, color: t.color, base: base.filter(i => tierOf(i.price).key === t.key) }));
    }
    groups.forEach(g => {
      const o = getOpts(g.key);
      g.opts = o;
      g.items = g.base.filter(matcher(o)).sort(SORTS[o.sort || filters.sort]);
    });
    return { groups, base };
  }

  const chip = (label, color) => `<span class="chip"><i style="background:${color}"></i>${esc(label)}</span>`;

  function itemHTML(i) {
    const u = URG_MAP[i.urgency] || URG_MAP.media;
    const t = tierOf(i.price);
    const chips = {
      categoria: [chip(u.chip, u.color), chip('Tier ' + t.key, t.color)],
      urgencia: [chip(i.category, catColor(i.category)), chip('Tier ' + t.key, t.color)],
      tier: [chip(i.category, catColor(i.category)), chip(u.chip, u.color)]
    }[view];
    return `<li><button type="button" class="item" data-id="${esc(i.id)}">
      <span class="i-main"><span class="i-name">${esc(i.name)}</span><span class="i-tags">${chips.join('')}</span></span>
      <span class="i-price num">${money(i.price)}</span>
    </button></li>`;
  }

  function animateTotal(to) {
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

  function renderHeader(base) {
    const n = state.items.length;
    const cats = usedCategories().length;
    $('meta').textContent = !n
      ? 'Nenhum item ainda'
      : isFiltering(filters)
      ? `${base.length} de ${countLabel(n)} nos filtros. Total da lista: ${money(sum(state.items))}`
      : `${countLabel(n)} em ${cats} ${cats === 1 ? 'categoria' : 'categorias'}`;
    $('dirty').classList.toggle('show', dirty);
    animateTotal(sum(base));
  }

  function renderBar(groups) {
    const segs = groups
      .map((g, idx) => ({ g, idx, s: sum(g.base) }))
      .filter(x => x.s > 0);
    // Se os blocos continuam os mesmos, só ajusta as larguras. Recriar a barra a cada
    // tecla digitada na busca faria ela crescer do zero toda vez.
    const current = [...barEl.children].map(el => el.dataset.key).join('|');
    const next = segs.map(x => x.g.key).join('|');
    if (current !== next) {
      barEl.innerHTML = segs.map(x => `<span data-key="${esc(x.g.key)}" style="background:${x.g.color}"></span>`).join('');
    }
    const els = [...barEl.children];
    const apply = () => segs.forEach((x, k) => {
      els[k].dataset.target = 'g' + x.idx;
      els[k].title = `${x.g.title}: ${money(x.s)}`;
      els[k].style.flexGrow = x.s;
    });
    if (current !== next) requestAnimationFrame(() => requestAnimationFrame(apply)); else apply();
  }

  const sliderIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h8M15 6h2M3 14h2M9 14h8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="13" cy="6" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="7" cy="14" r="2" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
  const searchIcon = '<svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="9" cy="9" r="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M13.2 13.2 17 17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

  function sumHTML(g, T) {
    const s = sum(g.items);
    const pct = T ? pctFmt.format(s / T * 100) + '%' : '0%';
    const count = isFiltering(g.opts) ? `${g.items.length} de ${countLabel(g.base.length)}` : countLabel(g.items.length);
    return `<b>${money(s)}</b><small>${count}, ${pct}</small>`;
  }
  function listHTML(g) {
    if (g.items.length) return g.items.map(itemHTML).join('');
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
          <svg class="chev" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 7.5l5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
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
        <ul>${listHTML(g)}</ul>
      </div></div>
    </section>`;
  }

  let lastGroups = [];
  function renderGroups(groups, base, swap) {
    const T = sum(base);
    if (!state.items.length) {
      groupsEl.innerHTML = `<div class="empty"><p>A lista está vazia. Adicione um item ou importe um JSON.</p><button type="button" class="ghost" data-action="import">Importar JSON</button></div>`;
    } else if (!base.length) {
      groupsEl.innerHTML = `<div class="empty"><p>Nenhum item encontrado com essa busca e esses valores.</p><button type="button" class="ghost" data-action="clear">Limpar filtros</button></div>`;
    } else {
      groupsEl.innerHTML = groups.map((g, idx) => groupHTML(g, idx, T)).join('');
    }
    if (swap && !reduceMotion) {
      groupsEl.classList.remove('swap');
      void groupsEl.offsetWidth;
      groupsEl.classList.add('swap');
    }
  }

  const anyBlockFilter = () => [...blockOpts.values()].some(blockCustom);
  function renderListHead() {
    $('clearAll').hidden = !(isFiltering(filters) || anyBlockFilter());
    $('rangeBadge').hidden = toNum(filters.min) === null && toNum(filters.max) === null;
    const keys = lastGroups.map(g => g.key);
    const allClosed = keys.length > 0 && keys.every(k => collapsed.has(k));
    $('toggleAll').textContent = allClosed ? 'Expandir tudo' : 'Recolher tudo';
    $('toggleAll').hidden = !keys.length || !$('groups').querySelector('.group');
  }

  function render({ swap = false, focusId = null } = {}) {
    const { groups, base } = buildGroups();
    lastGroups = groups;
    renderHeader(base);
    renderBar(groups);
    renderGroups(groups, base, swap);
    renderListHead();
    if (focusId) {
      const el = groupsEl.querySelector(`[data-id="${CSS.escape(focusId)}"]`);
      if (el) {
        el.classList.add('flash');
        setTimeout(() => el.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' }), 200);
      }
      return !!el;
    }
    return true;
  }

  function sectionFor(key) { return [...groupsEl.querySelectorAll('.group')].find(s => s.dataset.key === key); }

  // Redesenha um bloco só. Redesenhar a lista inteira tiraria o foco do campo
  // em que a pessoa está digitando dentro do bloco.
  function updateGroup(key) {
    const { groups, base } = buildGroups();
    lastGroups = groups;
    const g = groups.find(x => x.key === key);
    const sec = sectionFor(key);
    if (!g || !sec) { render(); return; }
    sec.querySelector('.g-sum').innerHTML = sumHTML(g, sum(base));
    sec.querySelector('ul').innerHTML = listHTML(g);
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
    render({ swap: true });
  }

  function markDirty() { dirty = true; }

  // Aviso rápido depois de salvar, exportar, importar...
  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2400);
  }

  // Painéis que sobem de baixo: edição de item e menu.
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

  // Edição e criação de item
  let editingId = null;
  const fName = $('fName'), fPrice = $('fPrice'), fCat = $('fCat'), fNewCat = $('fNewCat');

  // Aceita 1500, 1.500, 1500,50 e 1.500,50. Com ponto e sem vírgula, só trata como
  // milhar se o formato for de milhar mesmo (1.500); senão é decimal (1500.5).
  function parsePrice(s) {
    s = String(s).replace(/R\$|\s/g, '');
    if (!s) return NaN;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    return Number(s);
  }
  const priceToInput = v => String(v).replace('.', ',');

  function updateTierHint() {
    const p = parsePrice(fPrice.value);
    if (!isFinite(p) || p < 0) { $('tierHint').textContent = ''; return; }
    const t = tierOf(p);
    $('tierHint').textContent = `Entra no Tier ${t.key}. ${t.desc}`;
  }
  fPrice.addEventListener('input', updateTierHint);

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
    editingId = item ? item.id : null;
    $('itemTitle').textContent = item ? 'Editar item' : 'Novo item';
    $('saveBtn').textContent = item ? 'Salvar alterações' : 'Adicionar item';
    $('delBtn').hidden = !item;
    disarm();
    $('formErr').textContent = '';
    fName.value = item ? item.name : '';
    fPrice.value = item ? priceToInput(item.price) : '';
    fillCategories(item ? item.category : null);
    const urg = item ? item.urgency : 'media';
    document.querySelectorAll('input[name="urg"]').forEach(r => { r.checked = r.value === urg; });
    updateTierHint();
    openSheet($('itemSheet'), item ? $('itemSheet') : fName);
  }

  $('itemForm').addEventListener('submit', e => {
    e.preventDefault();
    const err = msg => { $('formErr').textContent = msg; };
    const name = fName.value.trim();
    if (!name) { err('Dê um nome ao item.'); fName.focus(); return; }
    const price = parsePrice(fPrice.value);
    if (!isFinite(price) || price < 0) { err('Informe um preço, como 450 ou 1.200,50.'); fPrice.focus(); return; }
    let category = fCat.value;
    if (category === '__new') {
      category = fNewCat.value.trim();
      if (!category) { err('Dê um nome à nova categoria.'); fNewCat.focus(); return; }
      const existing = state.categories.find(c => c.toLocaleLowerCase('pt-BR') === category.toLocaleLowerCase('pt-BR'));
      if (existing) category = existing;
    }
    const urgency = (document.querySelector('input[name="urg"]:checked') || {}).value || 'media';
    ensureCategory(category);

    let id = editingId;
    if (id) {
      Object.assign(state.items.find(i => i.id === id), { name, price, category, urgency });
    } else {
      id = uid();
      state.items.push({ id, name, price, category, urgency });
    }
    markDirty();
    collapsed.delete(groupKeyFor(state.items.find(i => i.id === id)));
    const wasNew = !editingId;
    closeSheet();
    const visible = render({ focusId: id });
    const msg = wasNew ? 'Item adicionado' : 'Alterações salvas';
    toast(visible ? msg : `${msg}. Ele está oculto pelos filtros atuais.`);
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
    state.items = state.items.filter(i => i.id !== editingId);
    markDirty();
    closeSheet();
    render();
    toast('Item excluído');
  });

  // Exportar e importar. O JSON leva o tier só para leitura; na importação ele é recalculado.
  function exportPayload() {
    return {
      app: 'planned-achievements',
      version: 1,
      exportedAt: new Date().toISOString(),
      total: sum(state.items),
      categories: usedCategories(),
      items: state.items.map(i => ({ id: i.id, name: i.name, price: i.price, category: i.category, urgency: i.urgency, tier: tierOf(i.price).key }))
    };
  }
  const exportText = () => JSON.stringify(exportPayload(), null, 2);

  function normUrg(v) {
    const s = String(v || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
    if (s.startsWith('alt') || s === 'high') return 'alta';
    if (s.startsWith('baix') || s === 'low') return 'baixa';
    return 'media';
  }

  // Aceita o JSON exportado por aqui ou só uma lista de itens. Campos em português
  // (nome, preco, categoria, urgencia) também passam. Itens sem nome ou preço são ignorados.
  function normalize(data) {
    const arr = Array.isArray(data) ? data : (data && Array.isArray(data.items) ? data.items : null);
    if (!arr) throw new Error('O arquivo não tem uma lista "items". Use um JSON exportado por esta página.');
    const seen = new Set();
    const items = arr.map(raw => {
      if (!raw || typeof raw !== 'object') return null;
      const name = String(raw.name ?? raw.nome ?? '').trim();
      const price = typeof raw.price === 'number' ? raw.price : parsePrice(raw.price ?? raw.preco ?? '');
      if (!name || !isFinite(price) || price < 0) return null;
      const category = String(raw.category ?? raw.categoria ?? '').trim() || 'Sem categoria';
      let id = raw.id ? String(raw.id) : uid();
      if (seen.has(id)) id = uid();
      seen.add(id);
      return { id, name, price, category, urgency: normUrg(raw.urgency ?? raw.urgencia) };
    }).filter(Boolean);
    if (arr.length && !items.length) throw new Error('Nenhum item válido no arquivo. Cada item precisa de nome e preço.');
    const categories = [];
    const fromFile = data && Array.isArray(data.categories) ? data.categories.map(String) : [];
    fromFile.forEach(c => { if (items.some(i => i.category === c) && !categories.includes(c)) categories.push(c); });
    items.forEach(i => { if (!categories.includes(i.category)) categories.push(i.category); });
    return { categories, items, skipped: arr.length - items.length };
  }

  function updateDataNote() {
    $('dataNote').textContent = dirty
      ? 'Você tem alterações não exportadas. A página não guarda nada sozinha.'
      : 'A página não guarda nada sozinha: depois de editar, exporte o JSON.';
  }
  $('menuBtn').addEventListener('click', () => { updateDataNote(); openSheet($('dataSheet')); });

  $('exportBtn').addEventListener('click', () => {
    const blob = new Blob([exportText()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `planned-achievements-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    dirty = false;
    renderHeader(state.items.filter(matcher(filters)));
    closeSheet();
    toast('JSON exportado');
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
    if (ok) { dirty = false; renderHeader(state.items.filter(matcher(filters))); closeSheet(); toast('JSON copiado'); }
    else toast('Não deu para copiar. Use “Exportar arquivo JSON”.');
  });

  const openImport = () => $('fileInput').click();
  $('importBtn').addEventListener('click', openImport);
  groupsEl.addEventListener('click', e => { if (e.target.closest('[data-action="import"]')) openImport(); });

  $('fileInput').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      let data;
      try { data = JSON.parse(text); } catch (_) { throw new Error('Esse arquivo não é um JSON válido.'); }
      const result = normalize(data);
      state = { categories: result.categories, items: result.items };
      collapsed.clear();
      blockOpts.clear();
      dirty = false;
      closeSheet();
      render({ swap: true });
      toast(result.skipped
        ? `Lista importada: ${countLabel(result.items.length)}, ${result.skipped} ignorado(s)`
        : `Lista importada: ${countLabel(result.items.length)}`);
    } catch (err) {
      toast(err.message);
    }
  });

  // Cliques e digitação dentro dos blocos
  function setClosed(sec, closed) {
    const key = sec.dataset.key;
    sec.classList.toggle('closed', closed);
    sec.querySelector('.g-head').setAttribute('aria-expanded', !closed);
    sec.querySelector('.g-tool').setAttribute('aria-expanded', !closed && getOpts(key).open);
    closed ? collapsed.add(key) : collapsed.delete(key);
  }

  function clearAllFilters() {
    filters.q = filters.min = filters.max = '';
    $('qAll').value = $('minAll').value = $('maxAll').value = '';
    blockOpts.forEach((o, k) => blockOpts.set(k, { ...blankOpts(), open: o.open }));
    render();
  }

  groupsEl.addEventListener('click', e => {
    if (e.target.closest('[data-action="clear"]')) { clearAllFilters(); return; }
    const sec = e.target.closest('.group');
    if (!sec) return;
    const key = sec.dataset.key;

    if (e.target.closest('.g-head')) {
      setClosed(sec, !sec.classList.contains('closed'));
      renderListHead();
      return;
    }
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

  const onBlockField = e => {
    const field = e.target.dataset && e.target.dataset.b;
    if (!field) return;
    const key = e.target.closest('.group').dataset.key;
    setOpts(key, { [field]: e.target.value });
    updateGroup(key);
  };
  groupsEl.addEventListener('input', onBlockField);
  groupsEl.addEventListener('change', e => { if (e.target.tagName === 'SELECT') onBlockField(e); });

  // Busca, ordenação e faixa de valores gerais
  $('qAll').addEventListener('input', e => { filters.q = e.target.value; render(); });
  $('minAll').addEventListener('input', e => { filters.min = e.target.value; render(); });
  $('maxAll').addEventListener('input', e => { filters.max = e.target.value; render(); });
  $('sortAll').addEventListener('change', e => { filters.sort = e.target.value; render(); });
  $('rangeBtn').addEventListener('click', () => {
    const open = $('rangePanel').classList.toggle('open');
    $('rangeBtn').setAttribute('aria-expanded', open);
    if (open) setTimeout(() => $('minAll').focus({ preventScroll: true }), 80);
  });
  $('clearAll').addEventListener('click', clearAllFilters);
  $('toggleAll').addEventListener('click', () => {
    const secs = [...groupsEl.querySelectorAll('.group')];
    const allClosed = secs.every(sec => sec.classList.contains('closed'));
    secs.forEach(sec => setClosed(sec, !allClosed));
    renderListHead();
  });

  barEl.addEventListener('click', e => {
    const seg = e.target.closest('span[data-target]');
    if (!seg) return;
    const g = $(seg.dataset.target);
    if (g) g.scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  $('seg').addEventListener('click', e => {
    const b = e.target.closest('button[data-view]');
    if (b) setView(b.dataset.view);
  });

  $('addBtn').addEventListener('click', () => openItem(null));

  // Nada fica salvo no navegador, então pede confirmação antes de fechar com edição pendente.
  window.addEventListener('beforeunload', e => {
    if (dirty) { e.preventDefault(); e.returnValue = ''; }
  });

  render();
})();
