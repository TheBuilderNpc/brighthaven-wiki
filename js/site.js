// Brighthaven Wiki: settings, search, hover cards, sortable + filterable tables, material picker, theme. Works from disk, no server needed.
(function () {
  var W = window.WIKI || [], root = document.documentElement;
  var by = {}; W.forEach(function (p) { by[p[1]] = p; }); // [title, page, kind, picture, summary, other words]
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function plain(s) { return s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, ''); }

  // ---- theme
  var tb = document.getElementById('theme');
  function show() { tb.textContent = root.dataset.theme === 'dark' ? 'Light theme' : 'Dark theme'; tb.setAttribute('aria-label', 'Switch to the ' + tb.textContent.toLowerCase()); }
  if (tb) { show(); tb.onclick = function () { root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark'; try { localStorage.setItem('bh-theme', root.dataset.theme); } catch (e) { } show(); }; }

  // ---- the two settings about gear that comes in many materials ("forged gear"): grouped on one line (on unless switched off), hidden (off unless switched on)
  var runs = [], boxes = document.querySelectorAll('input[data-set]');
  function grouped() { return !root.dataset.each; }
  function hidden() { return !!root.dataset.noforged; }
  function settings() {
    boxes.forEach(function (b) { b.checked = b.dataset.set === 'group' ? grouped() : hidden(); if (b.dataset.set === 'group') b.disabled = hidden(); });
    runs.forEach(function (f) { f(); });
  }
  boxes.forEach(function (b) {
    b.onchange = function () {
      if (b.dataset.set === 'group') { if (b.checked) delete root.dataset.each; else root.dataset.each = '1'; } else if (b.checked) root.dataset.noforged = '1'; else delete root.dataset.noforged;
      try { localStorage.setItem('bh-group', grouped() ? '1' : '0'); localStorage.setItem('bh-hide', hidden() ? '1' : '0'); } catch (e) { }
      settings();
    };
  });
  function counts(r) { var k = ' ' + r.className + ' ', ver = k.indexOf(' ver ') >= 0, grp = k.indexOf(' grp ') >= 0; return !(ver || grp) || !hidden() && (ver ? !grouped() : grouped()); }
  var set = document.getElementById('settings');
  if (set) { document.addEventListener('click', function (e) { if (set.open && !e.target.closest('#settings')) set.open = false; }); set.onkeydown = function (e) { if (e.key === 'Escape') { set.open = false; set.querySelector('summary').focus(); } }; }

  var mb = document.getElementById('menu'), side = document.getElementById('side');
  if (mb) mb.onclick = function () { mb.setAttribute('aria-expanded', side.classList.toggle('on')); };

  // ---- search
  var inp = document.getElementById('q'), hits = document.getElementById('hits'), at = -1;
  var keys = W.map(function (p) { return [plain(p[0]), plain(p[5] || ''), plain(p[4] || '')]; });
  function find(q) {
    q = plain(q.trim()); if (!q) return [];
    var words = q.split(/\s+/), out = [];
    for (var i = 0; i < W.length; i++) {
      var t = keys[i][0], s = t === q ? 100 : t.indexOf(q) === 0 ? 80 - t.length * .2 : (' ' + t).indexOf(' ' + q) >= 0 ? 62 - t.length * .2 : t.indexOf(q) >= 0 ? 45 - t.length * .2 : -1;
      if (s < 0) {
        var inT = 0, all = true;
        for (var k = 0; k < words.length; k++) { if (t.indexOf(words[k]) >= 0) inT++; else if (keys[i][1].indexOf(words[k]) < 0 && keys[i][2].indexOf(words[k]) < 0) { all = false; break; } }
        if (!all) continue; s = 8 + inT * 9;
      }
      out.push([s, i]);
    }
    out.sort(function (a, b) { return b[0] - a[0]; });
    var res = [], had = {};
    for (var j = 0; j < out.length && res.length < 14; j++) {
      var p = W[out[j][1]], base = p[6] && by[p[6]];
      if (base && hidden() && out[j][0] < 100) continue; // hidden: only by its full name
      if (base && grouped() && out[j][0] < 62) p = base; // "sword" finds Forged Sword once, "copper" still finds the Copper Sword
      if (had[p[1]]) continue; had[p[1]] = 1; res.push(p);
    }
    return res;
  }
  function draw() {
    var r = find(inp.value); at = -1;
    hits.innerHTML = r.length ? r.map(function (p) { return '<a href="' + p[1] + '.html">' + (p[3] ? '<img src="img/' + p[3] + '" alt="">' : '<i></i>') + '<span><b>' + esc(p[0]) + '</b><span class="what">' + esc(p[4] || '') + '</span></span><span>' + esc(p[2]) + '</span></a>'; }).join('')
      : '<p>Nothing found for "' + esc(inp.value) + '". Try a shorter word.</p>';
    hits.classList.toggle('on', !!inp.value.trim());
  }
  if (inp) {
    inp.oninput = draw; inp.onfocus = function () { if (inp.value.trim()) draw(); };
    inp.onkeydown = function (e) {
      var a = hits.querySelectorAll('a');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (!a.length) return; if (at >= 0) a[at].classList.remove('at'); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length; a[at].classList.add('at'); a[at].scrollIntoView({ block: 'nearest' }); }
      else if (e.key === 'Enter') { e.preventDefault(); var go = a[Math.max(0, at)]; if (go) location.href = go.href; }
      else if (e.key === 'Escape') { hits.classList.remove('on'); inp.blur(); }
    };
    document.addEventListener('click', function (e) { if (!e.target.closest('.find')) hits.classList.remove('on'); });
    document.addEventListener('keydown', function (e) { if (e.key === '/' && !/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); inp.focus(); } });
  }

  // ---- hover cards
  var card, wait, canHover = window.matchMedia && matchMedia('(hover:hover)').matches;
  function off() { clearTimeout(wait); if (card) { card.remove(); card = null; } }
  if (canHover) {
    document.addEventListener('mouseover', function (e) {
      var a = e.target.closest && e.target.closest('.sheet a[href], .nb a[href]'); if (!a || a.closest('.gal,.tiles,.steps,.toc')) return;
      var key = decodeURIComponent((a.getAttribute('href') || '').split('#')[0].replace(/\.html$/, '')), p = by[key]; if (!p || key === document.body.dataset.page) return;
      off();
      wait = setTimeout(function () {
        card = document.createElement('div'); card.className = 'tipcard';
        card.innerHTML = (p[3] ? '<img src="img/' + p[3] + '" alt="">' : '<span></span>') + '<div><b>' + esc(p[0]) + '</b><span>' + esc(p[2]) + '</span></div>' + (p[4] ? '<p>' + esc(p[4]) + '</p>' : '');
        document.body.appendChild(card);
        var r = a.getBoundingClientRect(), w = card.offsetWidth, h = card.offsetHeight, y = r.bottom + 8; if (y + h > innerHeight) y = r.top - h - 8;
        card.style.left = Math.max(8, Math.min(innerWidth - w - 16, r.left)) + scrollX + 'px'; card.style.top = y + scrollY + 'px';
      }, 280);
    });
    document.addEventListener('mouseout', function (e) { if (e.target.closest && e.target.closest('a')) off(); });
    addEventListener('scroll', off, { passive: true });
  }

  // ---- sortable tables: a cell's data-v wins over its text
  function val(td) { if (!td) return ''; var v = td.dataset.v !== undefined ? td.dataset.v : td.textContent.trim(); var n = parseFloat(String(v).replace(/[,%×+]/g, '')); return isNaN(n) || !/^[\s×+~]*-?[\d.,]/.test(v) ? plain(String(v)) : n; }
  document.querySelectorAll('table.sort').forEach(function (t) {
    var ths = t.tHead ? t.tHead.rows[0].cells : [];
    Array.prototype.forEach.call(ths, function (th, c) {
      if (th.hasAttribute('data-no')) return;
      th.tabIndex = 0; th.insertAdjacentHTML('beforeend', '<span class="ar" aria-hidden="true">↕</span>');
      function go() {
        var dir = th.dataset.dir === 'a' ? -1 : 1; Array.prototype.forEach.call(ths, function (o) { delete o.dataset.dir; o.removeAttribute('aria-sort'); var s = o.querySelector('.ar'); if (s) s.textContent = '↕'; });
        th.dataset.dir = dir > 0 ? 'a' : 'd'; th.setAttribute('aria-sort', dir > 0 ? 'ascending' : 'descending'); th.querySelector('.ar').textContent = dir > 0 ? '▲' : '▼';
        var b = t.tBodies[0], rows = Array.prototype.slice.call(b.rows);
        rows.map(function (r, i) { return [val(r.cells[c]), i, r]; }).sort(function (x, y) {
          if (x[0] === y[0]) return x[1] - y[1]; if (x[0] === '') return 1; if (y[0] === '') return -1;
          if (typeof x[0] !== typeof y[0]) return typeof x[0] === 'number' ? -1 : 1; return (x[0] < y[0] ? -1 : 1) * dir;
        }).forEach(function (x) { b.appendChild(x[2]); });
      }
      th.onclick = go; th.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } };
    });
  });

  // ---- filters above list tables: <div class="tools" data-for="id"> with an input and selects (data-col)
  document.querySelectorAll('.tools[data-for]').forEach(function (bar) {
    var t = document.getElementById(bar.dataset.for), rows = Array.prototype.slice.call(t.tBodies[0].rows), cnt = bar.querySelector('.cnt'), text = bar.querySelector('input'), sel = bar.querySelectorAll('select');
    function run() {
      var q = plain(text ? text.value : ''), n = 0, all = 0;
      rows.forEach(function (r) {
        var on = counts(r), ok = on && (!q || plain(r.textContent + ' ' + (r.dataset.w || '')).indexOf(q) >= 0); if (on) all++;
        sel.forEach(function (s) { if (ok && s.value) ok = (' ' + (r.dataset[s.dataset.col] || '') + ' ').indexOf(' ' + s.value + ' ') >= 0; });
        r.hidden = !ok; if (ok) n++;
      });
      if (cnt) cnt.textContent = n + ' of ' + all;
    }
    runs.push(run);
    if (text) text.oninput = run; sel.forEach(function (s) { s.onchange = run; }); run();
  });
  settings();

  // ---- material picker in an item's infobox
  document.querySelectorAll('select.pick').forEach(function (s) {
    s.onchange = function () {
      var o = s.options[s.selectedIndex], box = s.closest('.box'), im = box.querySelector('.pic img'); if (o.dataset.img && im) im.src = 'img/' + o.dataset.img;
      var f = box.querySelector('.figrows'); if (f && o.dataset.rows) f.innerHTML = JSON.parse(o.dataset.rows).map(function (r) { return '<dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd>'; }).join('');
    };
  });
})();
