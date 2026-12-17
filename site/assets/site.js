// Search over every page (search.json), the menu on a narrow screen, and
// the "on this page" list following the reading position.
(function () {
  var script = document.currentScript;
  var root = (script && script.getAttribute('data-root')) || '';
  var top = document.querySelector('header.top');
  var menu = document.querySelector('.menu');
  if (menu) menu.addEventListener('click', function () {
    var open = top.classList.toggle('open');
    menu.setAttribute('aria-expanded', open ? 'true' : 'false');
  });

  var input = document.querySelector('.search input');
  var box = document.querySelector('.search .results');
  var index = null;
  var sel = -1;
  function load() {
    if (index) return Promise.resolve(index);
    return fetch(root + 'search.json').then(function (r) { return r.json(); }).then(function (j) { index = j; return j; });
  }
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function search(q) {
    var words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    var hits = [];
    index.forEach(function (p) {
      var t = p.t.toLowerCase(), meta = (p.s + ' ' + p.k + ' ' + p.h).toLowerCase(), x = p.x.toLowerCase();
      var score = 0;
      for (var i = 0; i < words.length; i++) {
        var w = words[i];
        var s = (t.indexOf(w) >= 0 ? 10 : 0) + (meta.indexOf(w) >= 0 ? 4 : 0) + (x.indexOf(w) >= 0 ? 1 : 0);
        if (!s) return;
        score += s;
      }
      hits.push({ p: p, score: score });
    });
    return hits.sort(function (a, b) { return b.score - a.score; }).slice(0, 12);
  }
  function show(hits, q) {
    sel = -1;
    if (!q) { box.hidden = true; return; }
    box.innerHTML = hits.length
      ? hits.map(function (h) { return '<a href="' + root + h.p.u + '"><span class="r-t">' + esc(h.p.t) + '</span><span class="r-s">' + esc(h.p.s) + '</span></a>'; }).join('')
      : '<div class="none">Nothing found for “' + esc(q) + '”.</div>';
    box.hidden = false;
  }
  if (input && box) {
    input.addEventListener('focus', load);
    input.addEventListener('input', function () {
      var q = input.value.trim();
      load().then(function () { show(search(q), q); });
    });
    input.addEventListener('keydown', function (e) {
      var links = box.querySelectorAll('a');
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        if (!links.length) return;
        e.preventDefault();
        sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
        links.forEach(function (a, i) { a.classList.toggle('on', i === sel); });
      } else if (e.key === 'Enter') {
        var a = links[sel >= 0 ? sel : 0];
        if (a) location.href = a.getAttribute('href');
      } else if (e.key === 'Escape') {
        box.hidden = true; input.blur();
      }
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('.search')) box.hidden = true; });
    document.addEventListener('keydown', function (e) {
      if (e.key === '/' && document.activeElement !== input) { e.preventDefault(); input.focus(); }
    });
  }

  // on this page
  var toc = document.querySelectorAll('nav.toc a');
  if (toc.length && 'IntersectionObserver' in window) {
    var map = {};
    toc.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var obs = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          toc.forEach(function (a) { a.classList.remove('on'); });
          var a = map[en.target.id];
          if (a) a.classList.add('on');
        }
      });
    }, { rootMargin: '-80px 0px -70% 0px' });
    Object.keys(map).forEach(function (id) { var h = document.getElementById(id); if (h) obs.observe(h); });
  }
})();
