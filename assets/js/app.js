(function () {
  'use strict';

  const baseData = window.SEARCH_ATLAS;
  if (!baseData || !Array.isArray(baseData.sites)) return;

  const sites = baseData.sites.map(function (s) {
    return JSON.parse(JSON.stringify(s));
  });

  const reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TIERS = ['head', 'core', 'sprout', 'hidden'];
  const TIER_LABELS = { head: '头部', core: '中坚', sprout: '新芽', hidden: '未公开' };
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
      return (Math.round((n / 10000) * 10) / 10).toString().replace(/\.0$/, '');
    }
    return Math.round(n / 10000).toLocaleString('en-US');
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
    return '<strong' + (v.length >= 8 ? ' class="compact"' : '') + '>' + esc(v) + '</strong>';
  }

  function tierCounts() {
    const counts = { all: sites.length, head: 0, core: 0, sprout: 0, hidden: 0 };
    sites.forEach(function (s) { counts[s.tier] += 1; });
    return counts;
  }

  function computeCover() {
    const top = sites.filter(function (s) { return s.monthly_users != null; })
      .slice().sort(function (a, b) { return b.monthly_users - a.monthly_users; }).slice(0, 3);
    top.forEach(function (s, i) {
      const n = i + 1;
      const name = $('#cover-name-' + n);
      const val = $('#cover-wan-' + n);
      const img = $('#cover-icon-' + n);
      if (name) name.textContent = s.name;
      if (val) val.textContent = '约 ' + wanNumber(s.monthly_users) + ' 万月活';
      if (img) { img.src = s.icon; img.alt = s.name; }
    });
  }

  function setText(id, value) {
    const el = document.getElementById(id);
    if (el) el.textContent = String(value);
  }

  function renderCounts() {
    const c = tierCounts();
    const known = sites.filter(function (s) { return s.monthly_users != null; }).length;
    setText('rc-total', c.all); setText('rc-known', known);
    setText('rc-head', c.head); setText('rc-core', c.core); setText('rc-sprout', c.sprout); setText('rc-hidden', c.hidden);
    setText('fig-total', c.all); setText('fig-known', known); setText('fig-head', c.head); setText('fig-hidden', c.hidden);
    setText('rail-total', c.all); setText('rail-known', known); setText('rail-head', c.head);
    setText('rail-core', c.core); setText('rail-sprout', c.sprout); setText('rail-hidden', c.hidden);
  }

  function renderFilters() {
    const counts = tierCounts();
    const order = ['all'].concat(TIERS);
    const labels = { all: '全部', head: '头部', core: '中坚', sprout: '新芽', hidden: '未公开' };
    const box = $('#filters');
    if (!box) return;
    box.innerHTML = order.map(function (key) {
      return '<button type="button" class="chip" role="tab" data-filter="' + key + '" aria-selected="' + (state.filter === key ? 'true' : 'false') + '">' + labels[key] + '<span>' + counts[key] + '</span></button>';
    }).join('');
    $$('#filters .chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.filter = btn.getAttribute('data-filter');
        syncChips();
        renderGrid();
      });
    });
  }

  function syncChips() {
    $$('#filters .chip').forEach(function (btn) {
      btn.setAttribute('aria-selected', btn.getAttribute('data-filter') === state.filter ? 'true' : 'false');
    });
  }

  function sortValue(s, key) {
    if (key === 'mau') return s.monthly_users;
    if (key === 'invite') return s.nums ? s.nums.direct : null;
    if (key === 'passive') return s.nums ? s.nums.passive : null;
    return null;
  }

  function listSites() {
    const q = state.query.trim().toLowerCase();
    const list = sites.filter(function (s) {
      if (state.filter !== 'all' && s.tier !== state.filter) return false;
      if (!q) return true;
      return [s.name, s.handle, s.aliases, s.line, s.note].join(' ').toLowerCase().indexOf(q) !== -1;
    });
    if (state.sort === 'name') {
      list.sort(function (a, b) { return a.name.localeCompare(b.name, 'zh-Hans-CN'); });
    } else {
      list.sort(function (a, b) {
        const av = sortValue(a, state.sort), bv = sortValue(b, state.sort);
        if (av == null && bv == null) return a.rank - b.rank;
        if (av == null) return 1;
        if (bv == null) return -1;
        if (bv !== av) return bv - av;
        return a.rank - b.rank;
      });
    }
    return list;
  }

  function entryCard(s) {
    const bits = [String(s.line || '').replace(/[。.]+$/, '') + '。'];
    const rules = [];
    if (s.stats.l2 && s.stats.l2 !== '—' && s.stats.l2 !== '未公开') rules.push('二级邀请 ' + s.stats.l2);
    if (s.stats.l1 && s.stats.l1 !== '—' && s.stats.l1 !== '未公开') rules.push('一级搜索 ' + s.stats.l1);
    if (s.stats.l2s && s.stats.l2s !== '—' && s.stats.l2s !== '未公开') rules.push('二级搜索 ' + s.stats.l2s);
    if (s.stats.group && s.stats.group !== '—' && s.stats.group !== '未公开') rules.push('群内搜索 ' + s.stats.group);
    const cap = s.stats.cap || '';
    if (cap && cap !== '—' && cap !== '未公开' && /[\$\d提现满仅抵实际按]/.test(cap)) rules.push(cap.charAt(0) === '$' ? '封顶 ' + cap : cap);
    if (rules.length) bits.push(rules.join(' · ') + '。');
    const detail = bits.join('');
    return '<a class="entry-card" data-tier="' + esc(s.tier) + '" href="' + esc(s.url) + '" target="_blank" rel="noopener" aria-label="' + esc(s.name + ' 打开 Telegram 机器人') + '">'
      + '<div class="entry-top"><span class="entry-rank">' + String(s.rank).padStart(2, '0') + '</span><span class="entry-tier">' + (TIER_LABELS[s.tier] || '未公开') + '</span><span class="entry-arrow" aria-hidden="true">↗</span></div>'
      + '<div class="entry-main"><img class="entry-icon" src="' + esc(s.icon) + '" alt="" loading="eager" decoding="async" width="56" height="56" onerror="this.onerror=null;this.classList.add(\'icon-fallback\')"><div class="entry-title"><h3>' + esc(s.name) + '</h3><p>' + esc(s.handle) + '</p></div></div>'
      + '<p class="entry-line">' + esc(detail) + '</p>'
      + '<div class="entry-stats"><div><span>月活</span>' + wanMark(s.monthly_users) + '</div><div><span>直邀</span>' + statMark(s.stats.direct) + '</div><div><span>月被动</span>' + statMark(s.stats.passive) + '</div></div>'
      + '</a>';
  }

  function renderGrid() {
    const list = listSites();
    const grid = $('#grid'), empty = $('#empty'), meta = $('#result-text');
    if (!grid || !empty) return;
    if (!list.length) {
      grid.innerHTML = '';
      empty.hidden = false;
    } else {
      empty.hidden = true;
      grid.innerHTML = list.map(entryCard).join('');
      $$('.entry-card', grid).forEach(function (el, i) {
        el.style.setProperty('--i', String(Math.min(i, 9)));
        el.classList.add('is-filtered');
      });
    }
    if (meta) {
      if (state.query) meta.textContent = '找到 ' + list.length + ' 个入口';
      else if (state.filter === 'all') meta.textContent = list.length + ' 个入口';
      else meta.textContent = (TIER_LABELS[state.filter] || '') + ' ' + list.length + ' 个入口';
    }
  }

  function renderBars() {
    const box = $('#atlas-bars');
    if (!box) return;
    const ranked = sites.filter(function (s) { return s.monthly_users != null; })
      .slice().sort(function (a, b) { return b.monthly_users - a.monthly_users; }).slice(0, 8);
    const max = ranked.length ? ranked[0].monthly_users || 1 : 1;
    box.innerHTML = ranked.map(function (s, i) {
      const pct = Math.max(3, (s.monthly_users / max) * 100);
      return '<div class="bar-row">'
        + '<span class="bar-name">' + esc(s.name) + '</span>'
        + '<span class="bar-track" aria-hidden="true"><span class="bar-fill" data-w="' + pct.toFixed(1) + '%" style="--d:' + (i * 55) + 'ms"></span></span>'
        + '<span class="bar-value">' + esc(wanNumber(s.monthly_users)) + '<small>万</small></span>'
        + '</div>';
    }).join('');
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        $$('.bar-fill', box).forEach(function (el) { el.style.width = el.getAttribute('data-w') || '0%'; });
      });
    });
  }

  function mergeStats(stats, history) {
    if (stats && stats.items) {
      sites.forEach(function (s) {
        const item = stats.items[s.slug];
        if (item && item.monthly_users != null) s.monthly_users = item.monthly_users;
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
    if (stats && stats.as_of) {
      const d = String(stats.as_of).replace(/-/g, '.');
      setText('last-update', d);
      const issue = $('.issue-no');
      if (issue) issue.innerHTML = 'NO. 01<br>' + esc(d);
      const footDate = $('#cover-date');
      if (footDate) footDate.textContent = d;
    }
    if (history && Array.isArray(history.days)) setText('history-days', history.days.length);
  }

  function applyAll() {
    computeCover();
    renderCounts();
    renderFilters();
    syncChips();
    renderGrid();
    renderBars();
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
      if (el.closest('.cover')) window.requestAnimationFrame(function () { el.classList.add('in'); });
      else io.observe(el);
    });
  }

  function setupControls() {
    const search = $('#search');
    if (search) search.addEventListener('input', function () { state.query = search.value || ''; renderGrid(); });
    const sort = $('#sort');
    if (sort) sort.addEventListener('change', function () { state.sort = sort.value; renderGrid(); });
    const reset = $('#reset-filters');
    if (reset) reset.addEventListener('click', function () {
      state.filter = 'all'; state.query = ''; state.sort = 'mau';
      if (search) search.value = '';
      if (sort) sort.value = 'mau';
      syncChips();
      renderGrid();
    });
  }

  function setupProgress() {
    const bar = $('#readingBar');
    if (!bar) return;
    const upd = function () {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      bar.style.width = (max > 0 ? Math.min(100, Math.max(0, (y / max) * 100)) : 0) + '%';
    };
    window.addEventListener('scroll', upd, { passive: true });
    window.addEventListener('resize', upd);
    upd();
  }

  mergeStats(null, null);
  applyAll();
  setupReveal();
  setupControls();
  setupProgress();
  ['keydown', 'pointerdown'].forEach(function (ev) {
    // no-op hooks kept out of the way; controls are native buttons/links
  });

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
