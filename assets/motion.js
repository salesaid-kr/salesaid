// Scroll motion for the home page (no external library, no data sent anywhere).
// - Hero: staggered fade-up on load. The bottom consult bar is never animated.
// - Sections: content rises in when the section top passes the middle of the screen.
// - Hero / intro photos: gentle parallax.
// Fails open: if the page re-renders a node, the new node simply shows without animation.
// Off for prefers-reduced-motion and for ?static (screenshots).
(function () {
  'use strict';
  if (/[?&]static\b/.test(location.search)) return;
  if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var EASE = 'cubic-bezier(.22,1,.36,1)';
  var css = '.sa-rv{opacity:0;transform:translate3d(0,48px,0);transition:opacity 1.2s ' + EASE + ',transform 1.4s ' + EASE + ';will-change:opacity,transform}' +
    '.sa-rv.sa-rl{transform:translate3d(-56px,0,0)}.sa-rv.sa-rr{transform:translate3d(56px,0,0)}.sa-rv.sa-rz{transform:scale(.94)}' +
    '@media (max-width:768px){.sa-rv.sa-rl,.sa-rv.sa-rr{transform:translate3d(0,40px,0)}}' +
    '.sa-rv.sa-in{opacity:1;transform:none}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var seen = new WeakSet(), io = null, px = [];
  function mark(el, i, kind) {
    if (seen.has(el)) return; seen.add(el);
    el.classList.add('sa-rv'); if (kind) el.classList.add(kind);
    el.style.transitionDelay = Math.min(i, 8) * 0.11 + 's';
  }
  // sc-if / sc-for wrappers do not draw boxes: look through them to the real items.
  function kidsOf(el) { var out = []; Array.prototype.forEach.call(el.children, function (k) { if (k.tagName.indexOf('-') > 0 || getComputedStyle(k).display === 'contents') out.push.apply(out, kidsOf(k)); else if (k.getBoundingClientRect().height > 0) out.push(k); }); return out; }
  // Inline styles are normalised by the page renderer, so match on computed style.
  function grids(root) { return Array.prototype.filter.call(root.querySelectorAll('div'), function (d) { var c = getComputedStyle(d); return c.display === 'grid' || (c.display === 'flex' && c.flexWrap === 'wrap'); }); }
  function photos(root) { return Array.prototype.filter.call(root.querySelectorAll('div'), function (d) { var c = getComputedStyle(d); return c.backgroundImage !== 'none' && c.aspectRatio !== 'auto' && d.getBoundingClientRect().width > 300; }); }
  function clipped(el) { for (var p = el.parentElement; p; p = p.parentElement) if (getComputedStyle(p).overflow === 'hidden') return true; return false; }
  function show(list) { list.forEach(function (el) { el.classList.add('sa-in'); }); }
  function hero(sec) {
    var items = [];
    sec.querySelectorAll('h1 > span, h1 ~ p, h1 ~ div, h1 ~ sc-if > p').forEach(function (e) { items.push(e); });
    var tags = sec.querySelector('h1') && sec.querySelector('h1').previousElementSibling; if (tags) items.unshift(tags);
    var grid = grids(sec)[0], right = grid && grid.children[1];
    if (right) kidsOf(right).forEach(function (c) { items.push(c); });
    items.forEach(function (el, i) { mark(el, i, right && right.contains(el) ? 'sa-rr' : ''); });
    requestAnimationFrame(function () { requestAnimationFrame(function () { show(items); }); });
    if (right) photos(right).forEach(function (p) { px.push([p, 0.06]); });
  }
  function section(sec) {
    var t = [];
    sec.querySelectorAll('h2').forEach(function (h) { var p = h.previousElementSibling; if (p && !p.matches('h2')) t.push(p); t.push(h); var n = h.nextElementSibling; while (n && n.tagName === 'P') { t.push(n); n = n.nextElementSibling; } });
    grids(sec).forEach(function (g) {
      if (g.closest('.sa-quick') || t.some(function (x) { return x !== g && x.contains(g); })) return;
      var kids = kidsOf(g), text = kids.filter(function (k) { return k.querySelector('h2'); });
      if (kids.length === 2 && text.length === 1) { var o = kids[0] === text[0] ? 1 : 0; mark(kids[o], 1, o ? 'sa-rr' : 'sa-rl'); t.push(kids[o]); return; }
      kids.forEach(function (k) { if (!text.includes(k) && !t.includes(k)) t.push(k); });
    });
    if (!t.length) t = Array.prototype.slice.call(sec.children);
    t.forEach(function (el, i) { mark(el, i, ''); });
    sec.__saT = t;
    photos(sec).forEach(function (p) { if (!clipped(p)) px.push([p, 0.05]); });
    if (io) io.observe(sec); else show(t);
  }
  function sweep() {
    var mid = innerHeight * 0.5, end = scrollY + innerHeight >= document.documentElement.scrollHeight - 4;
    document.querySelectorAll('section').forEach(function (s) { if (s.__saT && (end || s.getBoundingClientRect().top < mid)) { show(s.__saT); if (io) io.unobserve(s); } });
  }
  function scan() {
    document.querySelectorAll('section').forEach(function (s, i) {
      if (s.__saDone) return; s.__saDone = true;
      if (s.querySelector('h1')) hero(s); else section(s);
    });
    sweep();
  }
  if ('IntersectionObserver' in window) io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { show(e.target.__saT || []); io.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -50% 0px' });
  var ticking = false;
  function onScroll() {
    sweep(); if (ticking) return; ticking = true;
    requestAnimationFrame(function () {
      ticking = false; sweep();
      var vh = innerHeight;
      px = px.filter(function (p) { return p[0].isConnected; });
      px.forEach(function (p) { var r = p[0].getBoundingClientRect(); if (r.bottom < 0 || r.top > vh) return; var d = (r.top + r.height / 2 - vh / 2) * -p[1]; p[0].style.translate = '0 ' + d.toFixed(1) + 'px'; });
    });
  }
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  // The page renders after load and on route changes (#home, #products/...): pick up new sections.
  var mo = new MutationObserver(function () { clearTimeout(mo.t); mo.t = setTimeout(function () { scan(); onScroll(); }, 60); });
  function start() { scan(); onScroll(); mo.observe(document.body, { childList: true, subtree: true }); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 50); }); else setTimeout(start, 50);
})();
