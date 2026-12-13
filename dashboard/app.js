// Token Radar — the dashboard. Static page, no network: it reads window.RADAR
// (data.js, written by main.ts from the same board) and renders the board, a
// detail view per protocol, filters, and the already-trading comparison.
//
// Views live in the hash, so each one has an address:
//   #                        the board
//   #p=<slug>               one protocol's detail view
//   #cat=<category>&list=watchlist&q=...   the board, filtered
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D || !D.rows) {
    document.getElementById('view').innerHTML = '<p class="empty">No radar data loaded.</p>';
    return;
  }
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  var money = function (n) {
    if (n == null) return '—';
    var a = Math.abs(n);
    if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (a >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + n;
  };
  var pct = function (n) {
    if (n == null) return '<span>—</span>';
    var cls = n > 0 ? 'up' : n < 0 ? 'down' : '';
    var sign = n > 0 ? '+' : '';
    return '<span class="' + cls + '">' + sign + n.toFixed(1) + '%</span>';
  };
  var ageFmt = function (d) { return d == null ? '—' : d + 'd'; };
  var listLabel = function (l) {
    return l === 'watchlist' ? 'Watchlist' : l === 'early' ? 'Early' : 'Above floor';
  };

  // ---- hash state ---------------------------------------------------------
  function readHash() {
    var out = {};
    var h = location.hash.replace(/^#/, '');
    if (!h) return out;
    h.split('&').forEach(function (pair) {
      var i = pair.indexOf('=');
      if (i < 0) return;
      out[decodeURIComponent(pair.slice(0, i))] = decodeURIComponent(pair.slice(i + 1));
    });
    return out;
  }
  function writeHash(state) {
    var parts = [];
    ['q', 'cat', 'chain', 'list', 'sort', 'p'].forEach(function (k) {
      if (state[k]) parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(state[k]));
    });
    var next = parts.length ? '#' + parts.join('&') : '#';
    if (location.hash !== next) history.replaceState(null, '', next);
  }

  // ---- controls -----------------------------------------------------------
  var cats = [];
  var chainCount = {};
  D.rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { chainCount[c] = (chainCount[c] || 0) + 1; });
  });
  cats.sort();
  var chains = Object.keys(chainCount).sort(function (a, b) { return chainCount[b] - chainCount[a]; }).slice(0, 24);
  function fill(sel, items, allLabel) {
    var html = '<option value="">' + esc(allLabel) + '</option>';
    items.forEach(function (v) { html += '<option value="' + esc(v) + '">' + esc(v) + '</option>'; });
    sel.innerHTML = html;
  }
  fill($('cat'), cats, 'All categories');
  fill($('chain'), chains, 'All chains');

  var state = readHash();
  $('q').value = state.q || '';
  $('cat').value = state.cat || '';
  $('chain').value = state.chain || '';
  $('list').value = state.list || '';
  $('sort').value = state.sort || 'rank';
  ['q', 'cat', 'chain', 'list', 'sort'].forEach(function (id) {
    $(id).addEventListener(id === 'q' ? 'input' : 'change', function () {
      state = currentState();
      writeHash(state);
      render();
    });
  });
  function currentState() {
    return {
      q: $('q').value.trim(),
      cat: $('cat').value,
      chain: $('chain').value,
      list: $('list').value,
      sort: $('sort').value,
      p: state.p || ''
    };
  }

  // ---- header stats -------------------------------------------------------
  var totalImplied = D.rows.reduce(function (n, r) { return n + r.implied_value_usd; }, 0);
  var growths = D.rows.map(function (r) { return r.change_7d; }).filter(function (n) { return n != null; }).sort(function (a, b) { return a - b; });
  var medianGrowth = growths.length ? growths[Math.floor(growths.length / 2)] : null;
  $('asof').textContent = D.as_of;
  $('stats').innerHTML =
    stat('Board rows', D.board_size) +
    stat('Watchlist', D.watchlist_size) +
    stat('Total implied', money(totalImplied)) +
    stat('Top implied', money(D.rows[0].implied_value_usd)) +
    stat('Median 7d growth', medianGrowth == null ? '—' : (medianGrowth > 0 ? '+' : '') + medianGrowth.toFixed(1) + '%');
  function stat(label, value) {
    return '<div><dt>' + esc(label) + '</dt><dd>' + esc(value) + '</dd></div>';
  }

  // ---- board --------------------------------------------------------------
  function filteredRows() {
    var q = (state.q || '').toLowerCase();
    var rows = D.rows.filter(function (r) {
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.toLowerCase().indexOf(q) < 0) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (state.list && r.list !== state.list) return false;
      return true;
    });
    var s = state.sort || 'rank';
    rows = rows.slice();
    if (s === 'tvl') rows.sort(function (a, b) { return b.tvl_usd - a.tvl_usd; });
    else if (s === 'growth') rows.sort(function (a, b) { return (b.change_7d == null ? -1e9 : b.change_7d) - (a.change_7d == null ? -1e9 : a.change_7d); });
    else if (s === 'age') rows.sort(function (a, b) { return (b.age_days == null ? -1 : b.age_days) - (a.age_days == null ? -1 : a.age_days); });
    else rows.sort(function (a, b) { return a.rank - b.rank; });
    return rows;
  }
  function boardHtml(rows) {
    if (!rows.length) return '<p class="empty">No protocol matches these filters. Clear the search or pick another category.</p>';
    var top = D.rows[0].implied_value_usd;
    var html = '<table><caption>Ranked board <span>— ' + rows.length + ' of ' + D.board_size +
      ' rows &middot; click a row for its detail view and farm plan</span></caption><thead><tr>' +
      '<th class="rank">#</th><th>Protocol</th><th>Category</th><th>Chains</th>' +
      '<th class="num">TVL</th><th class="num">7d</th><th class="num">Age</th><th class="num">Implied value</th></tr></thead><tbody>';
    rows.forEach(function (r) {
      var w = Math.max(2, Math.round((r.implied_value_usd / top) * 100));
      html += '<tr data-slug="' + esc(r.slug) + '">' +
        '<td class="rank' + (r.rank <= 3 ? ' top3' : '') + '">' + r.rank + '</td>' +
        '<td class="name"><b>' + esc(r.name) + '</b><small>' + esc(r.slug) + '</small>' +
        '<span class="badge' + (r.list === 'watchlist' ? ' watch' : '') + '">' + esc(listLabel(r.list)) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc(r.chains.slice(0, 3).join(', ') + (r.chains.length > 3 ? ' +' + (r.chains.length - 3) : '')) + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + ageFmt(r.age_days) + '</td>' +
        '<td class="num">' + money(r.implied_value_usd) + '<span class="bar"><i style="width:' + w + '%"></i></span></td></tr>';
    });
    return html + '</tbody></table>';
  }

  // ---- detail -------------------------------------------------------------
  function detailHtml(r) {
    var m = D.model;
    var base = r.tvl_usd * m.base_multiple;
    var steps = r.farm_steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var caveat = r.list === 'above-floor'
      ? '<p class="note">Above the floor, off the watchlist: this protocol records no token and passes the same exclusion rule as the watchlist, but the sealed snapshot carries no parent-protocol field — confirm it is not a wrapped or staked product of a token that already trades before farming it.</p>'
      : '<p class="note">On the house watchlist: TVL at or above the $50M floor, records no token, and passes the exclusion rule for wrapped, staked and bridged products.</p>';
    if (r.list === 'early') {
      caveat = '<p class="note">Early find: below the $50M watchlist floor, records no token, and passes the same exclusion rule as the watchlist. Smaller TVL means a smaller implied value — and an earlier entry.</p>';
    }
    return '<article class="detail"><a class="back" href="#">&larr; Back to the board</a>' +
      '<h2>' + esc(r.name) + '</h2>' +
      '<p class="sub">#' + r.rank + ' &middot; ' + esc(r.slug) + ' &middot; ' + esc(listLabel(r.list)) + ' &middot; ' + esc(r.category || 'uncategorised') + ' &middot; ' + esc(r.chains.join(', ') || 'no chain listed') + '</p>' +
      '<dl class="grid">' +
      cell('Implied value', money(r.implied_value_usd)) +
      cell('TVL', money(r.tvl_usd)) +
      cell('7-day growth', r.change_7d == null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') +
      cell('Age', (r.age_days == null ? 'unknown' : r.age_days + ' days') + ' <small>tracked since ' + esc(r.listed_at || '—') + '</small>') +
      '</dl>' +
      '<h3>How the value is worked out</h3>' +
      '<p class="math">TVL ' + money(r.tvl_usd) + ' &times; ' + m.base_multiple + ' = <b>' + money(base) + '</b> base<br>' +
      'growth &times;' + r.growth_multiplier.toFixed(2) + ' &nbsp;&middot;&nbsp; maturity &times;' + r.maturity_multiplier.toFixed(2) +
      ' &nbsp;&middot;&nbsp; chains &times;' + r.chain_multiplier.toFixed(2) + ' &nbsp;=&nbsp; <b>' + money(r.implied_value_usd) + '</b> implied</p>' +
      '<h3>Farm plan — six steps, each with its cost and time</h3>' +
      '<ol class="steps">' + steps + '</ol>' +
      caveat +
      '<p class="note" style="background:#f0ede3;border-color:var(--line)">The snapshot records no token for this protocol; that is not proof it has none. Implied value is this entry\u2019s own claim, not a price and not a prediction that a token is issued.</p>' +
      '</article>';
  }
  function cell(label, value) {
    return '<div class="cell"><dt>' + esc(label) + '</dt><dd>' + value + '</dd></div>';
  }

  // ---- live comparison + method -------------------------------------------
  $('live').innerHTML = '<table><caption>Already trading — not ranked <span>— the largest live-token protocols by market cap, for scale</span></caption>' +
    '<thead><tr><th>Protocol</th><th>Category</th><th>Chains</th><th class="num">TVL</th><th class="num">Market cap</th><th class="num">7d</th></tr></thead><tbody>' +
    D.live.map(function (p) {
      return '<tr><td class="name"><b>' + esc(p.name) + '</b><small>' + esc(p.slug) + '</small></td><td>' + esc(p.category || '—') + '</td><td>' +
        esc(p.chains.slice(0, 3).join(', ')) + '</td><td class="num">' + money(p.tvl_usd) + '</td><td class="num">' + money(p.mcap_usd) +
        '</td><td class="num">' + pct(p.change_7d) + '</td></tr>';
    }).join('') + '</tbody></table>';
  $('method').innerHTML = '<h2>Method — model radar-2</h2>' +
    '<p>Implied value = TVL &times; <code>0.30</code> &times; growth &times; maturity &times; chains. ' +
    'Growth is the 7-day TVL change clamped to &minus;40%..+150%, weighted 0.75. Maturity is 0.50 + up to 0.50 for 1,460 days tracked without a token (unknown age counts as 365 days). ' +
    'Chains adds 0.015 per chain, up to 8. One formula scores every protocol; no name is special-cased.</p>' +
    '<p>Board: ' + D.watchlist_size + ' watchlist rows at or above the $' + (D.floor_usd / 1e6) + 'M floor, ' + D.early_size +
    ' early rows below it, ' + D.above_floor_size + ' above the floor but off the watchlist — ' + D.board_size +
    ' rows in all, every one recording no token in the sealed snapshot of ' + esc(D.as_of) + ' (DefiLlama protocols API). ' +
    'Wrapped, staked, bridged and exchange products are excluded by the house rule; the snapshot carries no parent-protocol field, so “records no token” is the claim, never “has no token”.</p>' +
    '<p>Farm plans are generic on-chain steps derived from each protocol\u2019s category, chains, TVL and age, with a cost and a time on every step. They are not financial advice: a token may never be issued, and an airdrop may never come.</p>';

  // ---- render ---------------------------------------------------------------
  function render() {
    var view = $('view');
    if (state.p) {
      var found = null;
      D.rows.forEach(function (r) { if (r.slug === state.p) found = r; });
      view.innerHTML = found ? detailHtml(found) : '<p class="empty">No protocol with that slug is on the board. <a href="#">Back to the board</a></p>';
      window.scrollTo(0, 0);
      return;
    }
    var rows = filteredRows();
    $('count').textContent = rows.length + ' / ' + D.board_size + ' shown';
    view.innerHTML = boardHtml(rows);
    view.querySelectorAll('tr[data-slug]').forEach(function (tr) {
      tr.addEventListener('click', function () {
        state = currentState();
        state.p = tr.getAttribute('data-slug');
        writeHash(state);
        render();
      });
    });
  }
  window.addEventListener('hashchange', function () {
    state = readHash();
    $('q').value = state.q || '';
    $('cat').value = state.cat || '';
    $('chain').value = state.chain || '';
    $('list').value = state.list || '';
    $('sort').value = state.sort || 'rank';
    render();
  });
  render();
})();
