// Service and privacy pages: language switch, contact links, and the street model focused on this service.
const H = document.documentElement;
const CFG = window.PF_CFG || { phone: '', wa: '' };

// language: both languages are in the page; html[lang] picks which one shows
const langBtn = document.getElementById('lang');
function setLang(l) {
  H.lang = l; H.dir = l === 'ar' ? 'rtl' : 'ltr';
  document.title = l === 'ar' ? H.dataset.titleAr : H.dataset.titleEn;
  try { localStorage.setItem('pf-lang', l); } catch (e) {}
  if (window.__pfNav) window.__pfNav.refresh();
}
if (langBtn) langBtn.addEventListener('click', () => setLang(H.lang === 'ar' ? 'en' : 'ar'));

// phone and WhatsApp
document.querySelectorAll('[data-phone]').forEach(e => { e.textContent = CFG.phone || '+961 XX XXX XXX'; });
document.querySelectorAll('[data-tel]').forEach(a => { if (CFG.phone) a.href = 'tel:' + CFG.phone.replace(/\s/g, ''); });
document.querySelectorAll('[data-wa]').forEach(a => { if (CFG.wa) { a.href = 'https://wa.me/' + CFG.wa; a.target = '_blank'; a.rel = 'noopener'; } });

// the street model, framed on this service's part and drawn in copper
const stage = document.getElementById('stage');
const ok3d = stage && !(navigator.connection && navigator.connection.saveData) && (navigator.deviceMemory || 4) >= 2 && 'ResizeObserver' in window;
if (ok3d) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  import('/assets/scene.js').then(m => {
    const id = stage.dataset.part;
    const api = m.createScene(stage, { calm: true, focus: id, frame: () => ({ margin: .78, lift: 0 }), onLost: () => stage.classList.remove('is3d') });
    api.story(2, true);
    api.select(id);
    requestAnimationFrame(() => stage.classList.add('is3d'));
    void reduce;
  }).catch(() => {});
}
