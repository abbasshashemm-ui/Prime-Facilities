// Header behaviour, shared by every page: dark over a navy hero, compact once scrolled,
// a copper marker under the section in view, and the full-screen menu on phones.
(() => {
  const H = document.documentElement, top = document.querySelector('.top'), nav = document.getElementById('nav');
  if (!top || !nav) return;
  const mb = top.querySelector('.menu'), ind = nav.querySelector('.ind');
  const dark = document.querySelector('[data-dk-hero]');
  let raf = 0;
  const paint = () => {
    raf = 0;
    const y = scrollY, hh = top.offsetHeight;
    top.classList.toggle('scrolled', y > 24);
    // a hero marked "shrink" pulls away from the edges as soon as you scroll, so the header turns light with it
    top.classList.toggle('on-dk', !!dark && dark.getBoundingClientRect().bottom > hh * .6 && (dark.dataset.dkHero !== 'shrink' || y < 8 || H.classList.contains('mopen')));
    H.style.setProperty('--hh', hh + 'px');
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
