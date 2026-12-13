// Service and privacy pages: language switch and contact links.
const H = document.documentElement;
const CFG = window.PF_CFG || { phone: '', wa: '' };

// language: both languages are in the page; html[lang] picks which one shows
const langBtn = document.getElementById('lang');
// photo descriptions: English in alt, Arabic in data-alt-ar
const alts = [...document.querySelectorAll('img[data-alt-ar]')];
alts.forEach(i => { i.dataset.altEn = i.alt; });
const setAlts = l => alts.forEach(i => { i.alt = l === 'ar' ? i.dataset.altAr : i.dataset.altEn; });
setAlts(H.lang);
function setLang(l) {
  H.lang = l; H.dir = l === 'ar' ? 'rtl' : 'ltr';
  setAlts(l);
  document.title = l === 'ar' ? H.dataset.titleAr : H.dataset.titleEn;
  try { localStorage.setItem('pf-lang', l); } catch (e) {}
  if (window.__pfNav) window.__pfNav.refresh();
}
if (langBtn) langBtn.addEventListener('click', () => setLang(H.lang === 'ar' ? 'en' : 'ar'));

// phone and WhatsApp
document.querySelectorAll('[data-phone]').forEach(e => { e.textContent = CFG.phone || '+961 XX XXX XXX'; });
document.querySelectorAll('[data-tel]').forEach(a => { if (CFG.phone) a.href = 'tel:' + CFG.phone.replace(/\s/g, ''); });
document.querySelectorAll('[data-wa]').forEach(a => { if (CFG.wa) { a.href = 'https://wa.me/' + CFG.wa; a.target = '_blank'; a.rel = 'noopener'; } });
