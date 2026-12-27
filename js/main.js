/* THEME */
const themeBtn = document.getElementById('theme-btn');
function applyTheme(light) {
  document.body.classList.toggle('light', light);
  themeBtn.setAttribute('aria-checked', light);
}
applyTheme(localStorage.getItem('mg-theme') === 'light');
themeBtn.addEventListener('click', () => {
  const next = !document.body.classList.contains('light');
  applyTheme(next);
  localStorage.setItem('mg-theme', next ? 'light' : 'dark');
});

/* LANGUAGE TOGGLE */
const langBtn = document.getElementById('lang-btn');
const langMenu = document.querySelector('.lang-menu');
const langOptions = langMenu.querySelectorAll('[data-lang]');
const i18n = document.querySelectorAll('[data-es]');
i18n.forEach(el => { el.dataset.en = el.innerHTML; });
let currentLang = localStorage.getItem('mg-lang') === 'es' ? 'es' : 'en';

const titleText = el => currentLang === 'es' ? el.dataset.textEs : el.dataset.text;

function applyLang(lang) {
  currentLang = lang;
  document.documentElement.lang = lang;
  document.getElementById('lang-code').textContent = lang === 'en' ? 'US' : 'MX';
  document.getElementById('lang-current').textContent = lang === 'en' ? 'English' : 'Español';
  langOptions.forEach(o => o.setAttribute('aria-checked', o.dataset.lang === lang));
  localStorage.setItem('mg-lang', lang);
  i18n.forEach(el => { el.innerHTML = lang === 'es' ? el.dataset.es : el.dataset.en; });
  document.querySelectorAll('h2.typewriter').forEach(el => {
    if (!el.textContent) return;
    clearInterval(el.timer);
    el.textContent = titleText(el);
    el.classList.add('done');
  });
}

applyLang(currentLang);
function openLangMenu(open) {
  langMenu.classList.toggle('open', open);
  langBtn.setAttribute('aria-expanded', open);
}
langBtn.addEventListener('click', () => openLangMenu(!langMenu.classList.contains('open')));
langOptions.forEach(o => o.addEventListener('click', () => { applyLang(o.dataset.lang); openLangMenu(false); }));
document.addEventListener('click', e => { if (!langMenu.contains(e.target)) openLangMenu(false); });
document.addEventListener('keydown', e => { if (e.key === 'Escape') openLangMenu(false); });

/* PROGRESS */
const bar = document.getElementById('progress-bar');
window.addEventListener('scroll', () => {
  const t = window.scrollY, h = document.documentElement.scrollHeight - window.innerHeight;
  bar.style.width = (t / h * 100) + '%';
});

/* TYPING */
const titles = {
  en: ['Efficiency & Performance Coordinator', 'BI Architecture & Analytics', 'AI & Automation'],
  es: ['Coordinador de Eficiencia y Desempeño', 'Arquitectura de BI y Analítica', 'IA y Automatización'],
};
let ti = 0, ci = 0, del = false;
const typedEl = document.getElementById('typed');
function type() {
  const cur = titles[currentLang][ti];
  typedEl.textContent = del ? cur.substring(0, ci - 1) : cur.substring(0, ci + 1);
  del ? ci-- : ci++;
  if (!del && ci === cur.length) { del = true; setTimeout(type, 2400); return; }
  if (del && ci === 0) { del = false; ti = (ti + 1) % titles.en.length; }
  setTimeout(type, del ? 40 : 70);
}
type();

/* REVEAL */
const revObs = new IntersectionObserver(entries => {
  entries.forEach(e => { if (e.isIntersecting) e.target.classList.add('vis'); });
}, { threshold: 0.06 });
document.querySelectorAll('.reveal, .tl-item').forEach(el => revObs.observe(el));
document.querySelectorAll('.tl-item').forEach((el, i) => { el.style.transitionDelay = (i * 0.1) + 's'; });

/* TYPEWRITER H2 */
const twObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target;
            let i = 0;
    el.textContent = '';
    el.timer = setInterval(() => {
      const text = titleText(el);
      el.textContent = text.substring(0, i + 1);
      i++;
      if (i >= text.length) {
        clearInterval(el.timer);
        el.classList.add('done');
      }
    }, 45);
    twObs.unobserve(el);
  });
}, { threshold: 0.5 });
document.querySelectorAll('h2.typewriter').forEach(el => twObs.observe(el));

/* SKILL BARS */
const sbObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) { e.target.style.width = e.target.dataset.w + '%'; sbObs.unobserve(e.target); }
  });
}, { threshold: 0.3 });
document.querySelectorAll('.sb-fill').forEach(el => sbObs.observe(el));

/* COUNTERS */
const ctrObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    const el = e.target, target = +el.dataset.count, suffix = el.dataset.suffix || '';
    const fmt = el.dataset.format;
    let cur = 0; const step = target / 100;
    const formatVal = v => {
      if (fmt === 'money') {
        if (v < 1000) return '$' + Math.floor(v) + 'K';
        return '$' + (v / 1000).toFixed(1) + 'M';
      }
      return Math.floor(v).toLocaleString('en-US') + suffix;
    };
    const t = setInterval(() => {
      cur += step;
      if (cur >= target) { el.textContent = fmt === 'money' ? '$1.1M' : target.toLocaleString('en-US') + suffix; clearInterval(t); }
      else el.textContent = formatVal(cur);
    }, 28);
    ctrObs.unobserve(el);
  });
}, { threshold: 0.5 });
document.querySelectorAll('[data-count]').forEach(el => ctrObs.observe(el));

/* SIDE DOTS */
const dots = document.querySelectorAll('.sdot');
const sects = document.querySelectorAll('section');
const dotObs = new IntersectionObserver(entries => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      dots.forEach(d => d.classList.remove('active'));
      const d = document.querySelector(`.sdot[data-s="${e.target.id}"]`);
      if (d) d.classList.add('active');
    }
  });
}, { threshold: 0.4 });
sects.forEach(s => dotObs.observe(s));
dots.forEach(d => d.addEventListener('click', () =>
  document.getElementById(d.dataset.s).scrollIntoView({ behavior: 'smooth' })
));
