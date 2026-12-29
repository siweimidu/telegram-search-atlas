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

  const state = {
    filter: 'all',
    query: '',
    sort: 'mau'
  };

  const TIER_LABELS = { head: '头部', core: '中坚', sprout: '新芽', hidden: '未公开' };
  const TIER_ORDER = ['head', 'core', 'sprout', 'hidden'];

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
    return n == null ? '未公开' : wanNumber(n) + ' 万';
  }

  function wanMark(n) {
    if (n == null) return '<strong class="dash">未公开</strong>';
    return '<strong>' + esc(wanNumber(n)) + '<small>万</small></strong>';
  }

  function cleanStat(v) {
    v = v == null ? '' : String(v);
    return (v === '' || v === '未公开') ? '—' : v;
  }

  function statValue(v) {
    v = cleanStat(v);
    if (v === '—') return '<strong class="dash">—</strong>';
    const compact = v.length >= 8 ? ' compact' : '';
    return '<strong class="' + compact.trim() + '">' + esc(v) + '</strong>';
  }

  function searchText(s) {
    return [s.name, s.handle, s.aliases, s.line, s.note].join(' ').toLowerCase();
  }

  function metricNumber(s, key) {
    if (key === 'mau') return s.monthly_users;
    if (!s.nums) return null;
    if (key === 'invite') return s.nums.direct;
    if (key === 'passive') {
      if (s.slug === 'soso' || s.slug === 'soso') { /* raw number stays in data */ }
      return s.nums.passive;
    }
    return null;
  }

  function sortSites(arr) {
    const copy = arr.slice();
    const byName = function (a, b) { return a.name.localeCompare(b.name, 'zh-Hans-CN'); };
    if (state.sort === 'name') {
      copy.sort(byName);
    } else {
      copy.sort(function (a, b) {
        const av = metricNumber(a, state.sort);
        const bv = metricNumber(b, state.sort);
        if (av == null && bv == null) return a.rank - b.rank;
        if (av == null) return 1;
        if (bv == null) return -1;
        if (bv !== av) return bv - av;
        return a.rank - b.rank;
      });
    }
    return copy;
  }

  function tierLabel(t) { return TIER_LABELS[t] || '未公开'; }

  function siteFilter(s) {
    if (state.filter !== 'all' && s.tier !== state.filter) return false;
    if (state.query) {
      const q = state.query.trim().toLowerCase();
      if (q && searchText(s).indexOf(q) === -1) return false;
    }
    return true;
  }

  function renderFilters() {
    const counts = { all: sites.length, head: 0, core: 0, sprout: 0, hidden: 0 };
    sites.forEach(function (s) { counts[s.tier] += 1; });
    const order = ['all'].concat(TIER_ORDER);
    const labels = { all: '全部', head: '头部', core: '中坚', sprout: '新芽', hidden: '未公开' };
    const box = $('#filters');
    if (!box) return;
    box.innerHTML = order.map(function (key) {
      return '<button type="button" class="chip" role="tab" data-filter="' + key + '" aria-selected="' + (state.filter === key ? 'true' : 'false') + '">'
        + labels[key] + '<span>' + counts[key] + '</span></button>';
    }).join('');
    $$('#filters .chip').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.filter = btn.getAttribute('data-filter');
        render();
      });
    });
  }

  function entryCard(s) {
    const compact = function (v) {
      v = cleanStat(v);
      return v === '—' ? '<strong class="dash">—</strong>' : statValue(v);
    };
    const tier = tierLabel(s.tier);
    return '<a class="entry-card" data-tier="' + esc(s.tier) + '" href="' + esc(s.url) + '" target="_blank" rel="noopener" aria-label="' + esc(s.name + ' 打开 Telegram 机器人') + '">'
      + '<div class="entry-top"><span class="entry-rank">' + String(s.rank).padStart(2, '0') + '</span><span class="entry-tier">' + tier + '</span></div>'
      + '<div class="entry-main"><img class="entry-icon" src="' + esc(s.icon) + '" alt="' + esc(s.name) + '" loading="lazy" width="58" height="58"><div class="entry-title"><h3>' + esc(s.name) + '</h3><p>' + esc(s.handle) + '</p></div></div>'
      + '<p class="entry-line">' + esc(s.line) + '</p>'
      + '<div class="entry-stats">'
      + '<div><span>月活</span>' + wanMark(s.monthly_users) + '</div>'
      + '<div><span>直邀</span>' + compact(s.stats.direct) + '</div>'
      + '<div><span>月被动</span>' + compact(s.stats.passive) + '</div>'
      + '</div>'
      + '<div class="entry-foot"><span>t.me 公开页</span><span class="entry-go">打开机器人 <i aria-hidden="true">↗</i></span></div>'
      + '</a>';
  }

  function featureLead(s) {
    return '<a class="feature-card feature-lead" href="' + esc(s.url) + '" target="_blank" rel="noopener">'
      + '<span class="feature-mark" aria-hidden="true">0' + s.rank + '</span>'
      + '<div class="feature-top"><span class="feature-rank">RANK ' + String(s.rank).padStart(2, '0') + '</span><span class="feature-tier">' + tierLabel(s.tier) + '</span></div>'
      + '<div class="feature-main"><img class="feature-icon" src="' + esc(s.icon) + '" alt="' + esc(s.name) + '" width="92" height="92"><div class="feature-title"><h3>' + esc(s.name) + '</h3><p>' + esc(s.handle) + '</p></div></div>'
      + '<p class="feature-line">' + esc(s.line) + '</p>'
      + '<div class="feature-detail"><span>直邀 <b>' + esc(cleanStat(s.stats.direct)) + '</b></span><span>群搜 <b>' + esc(cleanStat(s.stats.group)) + '</b></span><span>置信 <b>' + esc(s.stats.confidence || '—') + '</b></span></div>'
      + '<div class="feature-stats"><div class="feature-num"><strong>' + esc(wanNumber(s.monthly_users)) + '</strong><small>万月活</small><span>APPROX</span></div><span class="feature-go">打开机器人 <i aria-hidden="true">↗</i></span></div>'
      + '</a>';
  }

  function featureSmall(s) {
    return '<a class="feature-card" href="' + esc(s.url) + '" target="_blank" rel="noopener">'
      + '<span class="feature-mark" aria-hidden="true">0' + s.rank + '</span>'
      + '<div class="feature-top"><span class="feature-rank">RANK ' + String(s.rank).padStart(2, '0') + '</span><span class="feature-tier">' + tierLabel(s.tier) + '</span></div>'
      + '<div class="feature-main"><img class="feature-icon" src="' + esc(s.icon) + '" alt="' + esc(s.name) + '" width="70" height="70"><div class="feature-title"><h3>' + esc(s.name) + '</h3><p>' + esc(s.handle) + '</p></div></div>'
      + '<p class="feature-line">' + esc(s.line) + '</p>'
      + '<div class="feature-stats"><div class="feature-num"><strong>' + esc(wanNumber(s.monthly_users)) + '</strong><small>万月活</small></div><span class="feature-go">打开 <i aria-hidden="true">↗</i></span></div>'
      + '</a>';
  }

  function renderFeatured(list, showFeatured) {
    const box = $('#featured');
    if (!box) return;
    if (!showFeatured || list.length < 3) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = featureLead(list[0]) + featureSmall(list[1]) + featureSmall(list[2]);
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
      if (state.filter !== 'all' || state.query || state.sort !== 'mau') el.classList.add('is-filtered');
    });
  }

  function renderMeta(list, totalCount, featuredShown) {
    const result = $('#result-text');
    if (result) {
      if (state.query) result.textContent = '找到 ' + list.length + ' 个入口';
      else if (state.filter === 'all') result.textContent = (featuredShown ? '前三名已置顶 其余 ' + list.length + ' 个入口' : totalCount + ' 个入口');
      else result.textContent = tierLabel(state.filter) + ' ' + list.length + ' 个入口';
    }
  }

  function render() {
    $$('#filters .chip').forEach(function (btn) {
      btn.setAttribute('aria-selected', btn.getAttribute('data-filter') === state.filter ? 'true' : 'false');
    });
    const filtered = sortSites(sites.filter(siteFilter));
    const isDefault = state.filter === 'all' && !state.query && state.sort === 'mau';
    const showFeatured = isDefault && filtered.length >= 3;
    const lead = showFeatured ? filtered.slice(0, 3) : [];
    const gridList = showFeatured ? filtered.slice(3) : filtered;
    renderFeatured(lead, showFeatured);
    renderGrid(gridList);
    renderMeta(gridList, filtered.length, showFeatured);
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
        + '<img class="rank-icon" src="' + esc(s.icon) + '" alt="' + esc(s.name) + '" loading="lazy" width="36" height="36">'
        + '<span class="rank-name">' + esc(s.name) + '</span>'
        + '<div class="rank-track" aria-hidden="true"><div class="rank-fill" data-w="' + pct.toFixed(1) + '%" style="--d:' + (i * 70) + 'ms"></div></div>'
        + '<span class="rank-value">' + esc(wanNumber(s.monthly_users)) + '<small>万</small></span>'
        + '</div>';
    }).join('');
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(function () {
        $$('.rank-fill', box).forEach(function (el) {
          el.style.width = el.getAttribute('data-w') || '0%';
        });
      });
    });
  }

  function renderTiers() {
    const counts = { head: 0, core: 0, sprout: 0, hidden: 0 };
    sites.forEach(function (s) { counts[s.tier] += 1; });
    const map = { head: 'tier-head', core: 'tier-core', sprout: 'tier-sprout', hidden: 'tier-hidden' };
    Object.keys(map).forEach(function (k) {
      const el = document.getElementById(map[k]);
      if (el) el.textContent = String(counts[k]);
    });
    $$('.tier-row').forEach(function (el) { el.classList.add('in'); });
  }

  function updateHeroStats() {
    const known = sites.filter(function (s) { return s.monthly_users != null; }).length;
    const total = $('#stat-total'); if (total) total.textContent = String(sites.length);
    const k = $('#stat-known'); if (k) k.textContent = String(known);
    const orb = $('#orb-count'); if (orb) orb.textContent = String(sites.length);
  }

  function buildOrbit() {
    const nodes = $('#orbit-nodes');
    if (!nodes) return;
    const ordered = sites.slice().sort(function (a, b) {
      if (a.monthly_users == null && b.monthly_users == null) return a.rank - b.rank;
      if (a.monthly_users == null) return 1;
      if (b.monthly_users == null) return -1;
      return b.monthly_users - a.monthly_users;
    });
    const rings = [
      { cls: 'outer', count: 12, radius: 42.5, size: 48, offset: -90 },
      { cls: 'mid', count: 11, radius: 30, size: 44, offset: -75 },
      { cls: 'inner', count: 8, radius: 18.5, size: 36, offset: -90 }
    ];
    let idx = 0;
    let html = '';
    rings.forEach(function (ring, r) {
      for (let i = 0; i < ring.count && idx < ordered.length; i++, idx++) {
        const s = ordered[idx];
        const angle = (ring.offset + (360 / ring.count) * i) * Math.PI / 180;
        const x = (Math.cos(angle) * ring.radius).toFixed(2);
        const y = (Math.sin(angle) * ring.radius).toFixed(2);
        const label = s.name + ' · ' + (s.monthly_users == null ? '月活未公开' : '月活约 ' + wanText(s.monthly_users));
        html += '<a class="orb-node" data-ring="' + r + '" href="' + esc(s.url) + '" target="_blank" rel="noopener"'
          + ' style="--s:' + ring.size + 'px;left:calc(50% + ' + x + '%);top:calc(50% + ' + y + '%);transform:scale(1)"'
          + ' data-name="' + esc(s.name) + '" data-wan="' + esc(s.monthly_users == null ? '月活未公开' : '约 ' + wanText(s.monthly_users)) + '"'
          + ' aria-label="' + esc(label) + '" title="' + esc(label) + '">'
          + '<img src="' + esc(s.icon) + '" alt="" loading="lazy" width="' + ring.size + '" height="' + ring.size + '"></a>';
      }
    });
    nodes.innerHTML = html;
    const readout = $('#orb-readout');
    const reset = function () {
      if (readout) readout.innerHTML = '<span>悬停或聚焦头像 查看入口</span>';
    };
    $$('.orb-node', nodes).forEach(function (node) {
      const show = function () {
        if (readout) readout.innerHTML = '<b>' + esc(node.getAttribute('data-name')) + '</b><em>' + esc(node.getAttribute('data-wan')) + '</em>';
      };
      node.addEventListener('mouseenter', show);
      node.addEventListener('focus', show);
      node.addEventListener('mouseleave', reset);
      node.addEventListener('blur', reset);
    });
  }

  function setupOrbitTilt() {
    const stage = $('#orbit-stage');
    const obs = $('#observatory');
    if (!stage || !obs || reduceMotion) return;
    let raf = null;
    let tx = 0, ty = 0;
    obs.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      const r = obs.getBoundingClientRect();
      const nx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      const ny = ((e.clientY - r.top) / r.height - 0.5) * 2;
      tx = (-ny * 4.5);
      ty = (nx * 6);
      if (!raf) {
        raf = window.requestAnimationFrame(function () {
          stage.style.setProperty('--rx', tx.toFixed(2) + 'deg');
          stage.style.setProperty('--ry', ty.toFixed(2) + 'deg');
          raf = null;
        });
      }
    });
    obs.addEventListener('pointerleave', function () {
      stage.style.setProperty('--rx', '0deg');
      stage.style.setProperty('--ry', '0deg');
    });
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
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    els.forEach(function (el) {
      if (el.classList.contains('hero') || el.closest('.hero')) {
        window.requestAnimationFrame(function () { el.classList.add('in'); });
      } else {
        io.observe(el);
      }
    });
  }

  function setupHeader() {
    const header = $('.site-header');
    if (!header) return;
    const onScroll = function () {
      header.classList.toggle('scrolled', window.scrollY > 10);
    };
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
        renderFilters();
        const chipAll = $('#filters .chip[data-filter="all"]');
        if (chipAll) chipAll.click();
      });
    }
  }

  function mergeStats(stats, history) {
    if (stats && stats.items) {
      sites.forEach(function (s) {
        const item = stats.items[s.slug];
        if (!item) return;
        if (item.monthly_users != null) {
          s.monthly_users = item.monthly_users;
        } else if (s.monthly_users == null) {
          s.monthly_users = null;
        }
        s.approx_wan = s.monthly_users == null ? null : Math.round(s.monthly_users / 10000);
      });
    }
    // re-rank overall by current monthly active, unknown stay at the end
    sites.sort(function (a, b) {
      if (a.monthly_users == null && b.monthly_users == null) return a.name.localeCompare(b.name, 'zh-Hans-CN');
      if (a.monthly_users == null) return 1;
      if (b.monthly_users == null) return -1;
      if (b.monthly_users !== a.monthly_users) return b.monthly_users - a.monthly_users;
      return a.name.localeCompare(b.name, 'zh-Hans-CN');
    });
    sites.forEach(function (s, i) { s.rank = i + 1; });

    if (stats) {
      const last = $('#last-update');
      if (last) {
        const d = stats.as_of || '';
        last.textContent = d ? String(d).replace(/-/g, '.') : '—';
      }
    }
    if (history && Array.isArray(history.days)) {
      const hd = $('#history-days');
      if (hd) hd.textContent = String(history.days.length);
    }
  }

  function applyAll() {
    renderFilters();
    buildOrbit();
    updateHeroStats();
    renderTiers();
    renderRanking();
    render();
  }

  // First paint uses the seated snapshot from data/bots.js.
  mergeStats(null, null);
  applyAll();
  setupReveal();
  setupHeader();
  setupControls();
  setupOrbitTilt();

  // Then hydrate with the daily-updated files when served over HTTP(S).
  const loadJson = function (url) {
    return fetch(url, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  };
  Promise.all([loadJson('data/stats.json').catch(function () { return null; }), loadJson('data/history.json').catch(function () { return null; })])
    .then(function (pair) {
      if (!pair[0] && !pair[1]) return;
      mergeStats(pair[0], pair[1]);
      applyAll();
    });

  // Re-render the ranking bars after the reveal state changes if the section is far below the fold.
  window.addEventListener('load', function () {
    // The orbit nodes are links; keep keyboard focus order natural and avoid trapping.
    const nav = $('.site-nav');
    if (nav) nav.addEventListener('keydown', function (e) { if (e.key === 'Escape') nav.blur(); });
  });
})();
