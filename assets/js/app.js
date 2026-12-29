(function () {
  'use strict';

  const baseData = window.SEARCH_ATLAS;
  if (!baseData || !Array.isArray(baseData.sites)) return;

  const sites = baseData.sites.map(function (s) {
    const copy = JSON.parse(JSON.stringify(s));
    copy._initialMau = copy.monthly_users;
    return copy;
  });

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TIER_LABELS = { head: '头部', core: '中坚', sprout: '新芽', hidden: '未公开' };
  const TIER_ORDER = ['head', 'core', 'sprout', 'hidden'];

  const state = { filter: 'all', query: '', sort: 'mau' };

  const $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  const $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function wanNumber(n) {
    if (n == null) return '—';
    if (n < 100000) {
      const v = n / 10000;
      return (Math.round(v * 10) / 10).toString().replace(/\.0$/, '');
    }
    return Math.round(n / 10000).toLocaleString('en-US');
  }

  function wanText(n) {
    return n == null ? '未公开' : '约 ' + wanNumber(n) + ' 万';
  }

  function wanMark(n) {
    if (n == null) return '<strong class="dash">未公开</strong>';
    return '<strong>' + esc(wanNumber(n)) + '<small>万</small></strong>';
  }

  function cleanStat(v) {
    v = v == null ? '' : String(v);
    return (v === '' || v === '未公开') ? '—' : v;
  }

  function statMark(v) {
    v = cleanStat(v);
    if (v === '—') return '<strong class="dash">—</strong>';
    const cls = v.length >= 8 ? ' class="compact"' : '';
    return '<strong' + cls + '>' + esc(v) + '</strong>';
  }

  function searchText(s) {
    return [s.name, s.handle, s.aliases, s.line, s.note].join(' ').toLowerCase();
  }

  function sortValue(s, key) {
    if (key === 'mau') return s.monthly_users;
    if (key === 'invite') return s.nums ? s.nums.direct : null;
    if (key === 'passive') return s.nums ? s.nums.passive : null;
    return null;
  }

  function sortSites(arr) {
    const copy = arr.slice();
    if (state.sort === 'name') {
      copy.sort(function (a, b) { return a.name.localeCompare(b.name, 'zh-Hans-CN'); });
      return copy;
    }
    copy.sort(function (a, b) {
      const av = sortValue(a, state.sort);
      const bv = sortValue(b, state.sort);
      if (av == null && bv == null) return a.rank - b.rank;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (bv !== av) return bv - av;
      return a.rank - b.rank;
    });
    return copy;
  }

  function filterPass(s) {
    if (state.filter !== 'all' && s.tier !== state.filter) return false;
    if (state.query) {
      const q = state.query.trim().toLowerCase();
      if (q && searchText(s).indexOf(q) === -1) return false;
    }
    return true;
  }

  function renderSnapshot() {
    const box = $('#snapshot-list');
    if (!box) return;
    const top = sites.filter(function (s) { return s.monthly_users != null; })
      .slice().sort(function (a, b) { return b.monthly_users - a.monthly_users; }).slice(0, 3);
    box.innerHTML = top.map(function (s, i) {
      return '<a class="snap-row" href="' + esc(s.url) + '" target="_blank" rel="noopener" aria-label="' + esc(s.name + ' 打开 Telegram 机器人') + '">'
        + '<span class="snap-idx">' + String(i + 1).padStart(2, '0') + '</span>'
        + '<img class="snap-icon" src="' + esc(s.icon) + '" alt="" width="38" height="38">'
        + '<span class="snap-name"><b>' + esc(s.name) + '</b><span>' + esc(s.handle) + ' · ' + esc(tierLabel(s.tier)) + '</span></span>'
        + '<span class="snap-value">' + esc(wanNumber(s.monthly_users)) + '<small>万</small></span></a>';
    }).join('');
  }

  function tierLabel(t) { return TIER_LABELS[t] || '未公开'; }

  function renderFilters() {
    const counts = { all: sites.length, head: 0, core: 0, sprout: 0, hidden: 0 };
    sites.forEach(function (s) { counts[s.tier] += 1; });
    const order = ['all'].concat(TIER_ORDER);
    const labels = { all: '全部', head: '头部', core: '中坚', sprout: '新芽', hidden: '未公开' };
    const box = $('#filters');
    if (!box) return;
    box.innerHTML = order.map(function (key) {
      return '<button type="button" class="chip" role="tab" data-filter="' + key + '" aria-selected="' + (state.filter === key ? 'true' : 'false') + '">' + labels[key] + '<span>' + counts[key] + '</span></button>';
    }).join('');
    $$('#filters .chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.filter = btn.getAttribute('data-filter');
        updateChipState();
        render();
      });
    });
  }

  function updateChipState() {
    $$('#filters .chip').forEach(function (btn) {
      btn.setAttribute('aria-selected', btn.getAttribute('data-filter') === state.filter ? 'true' : 'false');
    });
  }

  function entryCard(s) {
    return '<a class="entry-card" data-tier="' + esc(s.tier) + '" href="' + esc(s.url) + '" target="_blank" rel="noopener" aria-label="' + esc(s.name + ' 打开 Telegram 机器人') + '">'
      + '<div class="entry-top"><span class="entry-rank">' + String(s.rank).padStart(2, '0') + '</span><span class="entry-tier">' + tierLabel(s.tier) + '</span><span class="entry-arrow" aria-hidden="true">↗</span></div>'
      + '<div class="entry-main"><img class="entry-icon" src="' + esc(s.icon) + '" alt="" loading="lazy" width="48" height="48"><div class="entry-title"><h3>' + esc(s.name) + '</h3><p>' + esc(s.handle) + '</p></div></div>'
      + '<p class="entry-line">' + esc(s.line) + '</p>'
      + '<div class="entry-stats">'
      + '<div><span>月活</span>' + wanMark(s.monthly_users) + '</div>'
      + '<div><span>直邀</span>' + statMark(s.stats.direct) + '</div>'
      + '<div><span>月被动</span>' + statMark(s.stats.passive) + '</div>'
      + '</div>'
      + '<span class="entry-go" aria-hidden="true">↗</span>'
      + '</a>';
  }

  function renderGrid(list) {
    const grid = $('#grid');
    const empty = $('#empty');
    if (!grid || !empty) return;
    if (!list.length) {
      grid.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    grid.innerHTML = list.map(entryCard).join('');
    $$('.entry-card', grid).forEach(function (el, i) {
      el.style.setProperty('--i', String(Math.min(i, 10)));
      el.classList.add('is-filtered');
    });
  }

  function renderMeta(count) {
    const el = $('#result-text');
    if (!el) return;
    if (state.query) el.textContent = '找到 ' + count + ' 个入口';
    else if (state.filter === 'all') el.textContent = count + ' 个入口';
    else el.textContent = tierLabel(state.filter) + ' ' + count + ' 个入口';
  }

  function render() {
    updateChipState();
    const list = sortSites(sites.filter(filterPass));
    renderGrid(list);
    renderMeta(list.length);
  }

  function renderRanking() {
    const box = $('#ranking');
    if (!box) return;
    const ranked = sites.filter(function (s) { return s.monthly_users != null; })
      .slice().sort(function (a, b) { return b.monthly_users - a.monthly_users; }).slice(0, 8);
    if (!ranked.length) { box.innerHTML = ''; return; }
    const max = ranked[0].monthly_users || 1;
    box.innerHTML = ranked.map(function (s, i) {
      const pct = Math.max(3, (s.monthly_users / max) * 100);
      return '<div class="rank-row">'
        + '<span class="rank-idx">' + String(i + 1).padStart(2, '0') + '</span>'
        + '<img class="rank-icon" src="' + esc(s.icon) + '" alt="" loading="lazy" width="30" height="30">'
        + '<span class="rank-name">' + esc(s.name) + '</span>'
        + '<span class="rank-track" aria-hidden="true"><span class="rank-fill" data-w="' + pct.toFixed(1) + '%" style="--d:' + (i * 58) + 'ms"></span></span>'
        + '<span class="rank-value">' + esc(wanNumber(s.monthly_users)) + '<small>万</small></span>'
        + '</div>';
    }).join('');
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        $$('.rank-fill', box).forEach(function (el) { el.style.width = el.getAttribute('data-w') || '0%'; });
      });
    });
  }

  function renderTiers() {
    const counts = { head: 0, core: 0, sprout: 0, hidden: 0 };
    sites.forEach(function (s) { counts[s.tier] += 1; });
    ['head', 'core', 'sprout', 'hidden'].forEach(function (k) {
      const el = document.getElementById('tier-' + k);
      if (el) el.textContent = String(counts[k]);
    });
  }

  function updateHeroStats() {
    const total = $('#stat-total'); if (total) total.textContent = String(sites.length);
    const known = sites.filter(function (s) { return s.monthly_users != null; }).length;
    const el = $('#stat-known'); if (el) el.textContent = String(known);
  }

  function mergeStats(stats, history) {
    if (stats && stats.items) {
      sites.forEach(function (s) {
        const item = stats.items[s.slug];
        if (!item) return;
        if (item.monthly_users != null) s.monthly_users = item.monthly_users;
        if (item.delta != null) s._delta = item.delta;
      });
    }
    sites.sort(function (a, b) {
      if (a.monthly_users == null && b.monthly_users == null) return a.name.localeCompare(b.name, 'zh-Hans-CN');
      if (a.monthly_users == null) return 1;
      if (b.monthly_users == null) return -1;
      if (b.monthly_users !== a.monthly_users) return b.monthly_users - a.monthly_users;
      return a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
    sites.forEach(function (s, i) { s.rank = i + 1; });
    if (stats) {
      const d = stats.as_of ? String(stats.as_of).replace(/-/g, '.') : '—';
      const dateEls = [$('#snap-date'), $('#last-update')];
      dateEls.forEach(function (el) { if (el) el.textContent = d; });
    }
    if (history && Array.isArray(history.days)) {
      const hd = $('#history-days');
      if (hd) hd.textContent = String(history.days.length);
    }
  }

  function setupReveal() {
    const els = $$('.reveal');
    if (!('IntersectionObserver' in window) || reduceMotion) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    const io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.05 });
    els.forEach(function (el) {
      if (el.closest('.hero')) {
        window.requestAnimationFrame(function () { el.classList.add('in'); });
      } else {
        io.observe(el);
      }
    });
  }

  function setupHeader() {
    const header = $('.site-header');
    if (!header) return;
    const onScroll = function () { header.classList.toggle('scrolled', window.scrollY > 10); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  function setupControls() {
    const search = $('#search');
    if (search) {
      search.addEventListener('input', function () {
        state.query = search.value || '';
        render();
      });
    }
    const sort = $('#sort');
    if (sort) {
      sort.addEventListener('change', function () {
        state.sort = sort.value;
        render();
      });
    }
    const reset = $('#reset-filters');
    if (reset) {
      reset.addEventListener('click', function () {
        state.filter = 'all'; state.query = ''; state.sort = 'mau';
        if (search) search.value = '';
        if (sort) sort.value = 'mau';
        updateChipState();
        render();
      });
    }
  }

  function setupMagnetic() {
    if (reduceMotion) return;
    $$('.magnetic').forEach(function (btn) {
      btn.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        const r = btn.getBoundingClientRect();
        const x = Math.max(-4, Math.min(4, ((e.clientX - r.left) / r.width - 0.5) * 8));
        const y = Math.max(-3, Math.min(3, ((e.clientY - r.top) / r.height - 0.5) * 6));
        btn.style.transform = 'translate(' + x.toFixed(2) + 'px,' + y.toFixed(2) + 'px)';
      });
      btn.addEventListener('pointerleave', function () { btn.style.transform = ''; });
    });
  }

  function applyAll() {
    renderSnapshot();
    renderFilters();
    renderTiers();
    updateHeroStats();
    renderRanking();
    render();
  }

  mergeStats(null, null);
  applyAll();
  setupReveal();
  setupHeader();
  setupControls();
  setupMagnetic();

  const loadJson = function (url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  };
  Promise.all([
    loadJson('data/stats.json').catch(function () { return null; }),
    loadJson('data/history.json').catch(function () { return null; })
  ]).then(function (pair) {
    if (!pair[0] && !pair[1]) return;
    mergeStats(pair[0], pair[1]);
    applyAll();
  });
})();
