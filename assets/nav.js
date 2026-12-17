// Header behaviour, shared by every page: dark over any navy section, light over light ones, compact once scrolled,
// a marker under the section in view, and the full-screen menu on phones.
(() => {
  const H = document.documentElement, top = document.querySelector('.top'), nav = document.getElementById('nav');
  if (!top || !nav) return;
  const mb = top.querySelector('.menu'), ind = nav.querySelector('.ind');
  const DARK = '[data-dk-hero], .dk, .ctb, .ftr';
  // what sits just under the header, in the middle of the page
  const onDark = hh => {
    const els = document.elementsFromPoint(innerWidth / 2, hh + 2);
    const el = els.find(e => !top.contains(e) && !(nav.contains(e)));
    return !!(el && el.closest(DARK));
  };
  // Runs at most once a frame while scrolling. Everything is read first and written after, so the browser never has to
  // lay the page out twice in one frame, and nothing is written unless it changed: a new --hh on <html> restyles the whole page.
  const shrinkHero = !!document.querySelector('[data-dk-hero=shrink]');
  let raf = 0, lastHh = -1;
  const paint = () => {
    raf = 0;
    const y = scrollY, hh = top.offsetHeight, open = H.classList.contains('mopen');
    // the header takes on whatever is behind it: navy sections (heroes, .dk bands, the contact block, the footer) turn it dark
    const dk = open || onDark(hh);
    top.classList.toggle('scrolled', y > 24);
    top.classList.toggle('on-dk', dk);
    // at the very top of a hero that runs up under the header, the header is clear: the hero shows through it
    top.classList.toggle('clear', y < 8 && !open && shrinkHero);
    if (hh !== lastHh) { lastHh = hh; H.style.setProperty('--hh', hh + 'px'); }
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
  addEventListener('resize', () => { if (!raf) raf = requestAnimationFrame(paint); moveInd(); });
  paint();

  // section marker: only for links to sections on this page
  const links = [...nav.querySelectorAll('.nl')].filter(a => { const h = a.getAttribute('href') || ''; return h[0] === '#' && document.getElementById(h.slice(1)); });
  let cur = null;
  function moveInd() {
    if (!ind) return;
    links.forEach(a => a.classList.toggle('cur', a === cur));
    if (!cur || getComputedStyle(ind).display === 'none') { ind.classList.remove('on'); return; }
    const nr = nav.getBoundingClientRect(), r = cur.getBoundingClientRect();
    ind.style.setProperty('--x', (r.left - nr.left) + 'px');
    ind.style.setProperty('--w', r.width + 'px');
    ind.classList.add('on');
  }
  if (links.length && 'IntersectionObserver' in window) {
    const seen = new Map();
    const io = new IntersectionObserver(es => {
      es.forEach(e => seen.set(e.target.id, e.isIntersecting));
      const hit = links.find(a => seen.get(a.getAttribute('href').slice(1)));
      if ((hit || null) !== cur) { cur = hit || null; moveInd(); }
    }, { rootMargin: '-40% 0px -55% 0px' });
    links.forEach(a => io.observe(document.getElementById(a.getAttribute('href').slice(1))));
  }
  window.__pfNav = { refresh: () => { paint(); moveInd(); } };

  // phone menu
  if (!mb) return;
  const set = o => {
    mb.setAttribute('aria-expanded', String(o));
    nav.classList.toggle('open', o);
    H.classList.toggle('mopen', o);
    if (o) paint();
  };
  mb.addEventListener('click', () => set(mb.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', e => { if (e.target.closest('a')) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); mb.focus(); } });
  matchMedia('(min-width: 901px)').addEventListener('change', e => { if (e.matches) set(false); });
})();

// Phones: a slim action bar at the bottom of the screen, in thumb reach, once the page's own buttons have scrolled away.
// It copies the first copper button on the page (WhatsApp on the home page, "Request this service" on service pages)
// and adds a call button. It steps aside over the contact block, the footer, any form in view, while typing and with the menu open.
// Built once the page's own scripts have set the WhatsApp and phone links, so the copies start with the same links.
document.addEventListener('DOMContentLoaded', () => {
  const H = document.documentElement, src = document.querySelector('main .btn.cu');
  if (!src || !('IntersectionObserver' in window)) return;
  const tel = document.querySelector('main [data-tel]');
  const bar = document.createElement('div');
  bar.className = 'sbar';
  bar.setAttribute('aria-hidden', 'true');
  const go = src.cloneNode(true);
  go.removeAttribute('id'); go.classList.remove('lg', 'r', 'rv', 'in');
  go.tabIndex = -1;
  bar.appendChild(go);
  if (tel) {
    const c = document.createElement('a');
    c.className = 'btn gh sbc'; c.href = tel.getAttribute('href') || '#contact'; c.tabIndex = -1; c.setAttribute('data-tel', '');
    if (tel.target) { c.target = tel.target; c.rel = tel.rel; }
    c.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/></svg><span class="sr"><span data-l="en">Call</span><span data-l="ar" lang="ar">اتصل</span></span>';
    bar.appendChild(c);
  }
  document.body.appendChild(bar);
  // the bar is a shortcut for touch: hidden from screen readers and the keyboard, which already have the page's own buttons
  let srcSeen = true, blocks = new Set(), typing = false;
  const sync = () => {
    const on = !srcSeen && !blocks.size && !typing && !H.classList.contains('mopen');
    bar.classList.toggle('on', on);
    H.classList.toggle('sbar-on', on);
  };
  new IntersectionObserver(es => { srcSeen = es[0].isIntersecting || es[0].boundingClientRect.top > 0; sync(); }).observe(src);
  const bio = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? blocks.add(e.target) : blocks.delete(e.target)); sync(); }, { rootMargin: '0px 0px -10% 0px' });
  document.querySelectorAll('.ctb, .ftr, main form').forEach(el => bio.observe(el));
  document.addEventListener('focusin', e => { typing = !!e.target.closest('input, select, textarea'); sync(); });
  document.addEventListener('focusout', () => { typing = false; setTimeout(sync, 0); });
  new MutationObserver(sync).observe(H, { attributes: true, attributeFilter: ['class'] });
});
