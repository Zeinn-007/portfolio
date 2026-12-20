// Scroll + pointer motion for the single-page site. Only transform, opacity,
// colour and stroke-dashoffset change. Everything stops under reduced motion.

import { initStage } from './stage';
import './effects';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => [...r.querySelectorAll<T>(s)];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

/** 0 → 1 while a tall pinned section scrolls past its sticky inner. */
function pinProgress(el: HTMLElement) {
  const r = el.getBoundingClientRect();
  const span = r.height - innerHeight;
  return span <= 0 ? 0 : clamp(-r.top / span);
}

/* ── Rise on scroll + count-up ── */
function countUp(el: HTMLElement) {
  const text = el.dataset.final ?? el.textContent ?? '';
  el.dataset.final = text;
  const m = text.match(/^(\D*?)(\d+(?:\.\d+)?)(.*)$/s);
  if (!m || reduced) return;
  const [, pre, num, post] = m;
  const target = parseFloat(num);
  const dec = (num.split('.')[1] ?? '').length;
  const t0 = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, (now - t0) / 1100);
    el.textContent = pre + (target * (1 - Math.pow(1 - t, 3))).toFixed(dec) + post;
    if (t < 1) requestAnimationFrame(tick);
    else el.textContent = text;
  };
  requestAnimationFrame(tick);
}
const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting || (e.target as HTMLElement).offsetParent === null) continue;
      const el = e.target as HTMLElement;
      if (el.hasAttribute('data-rise')) el.classList.add('in');
      if (el.hasAttribute('data-count')) countUp(el);
      io.unobserve(el);
    }
  },
  { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
);
$('[data-rise], [data-count]').forEach((el) => io.observe(el));
window.addEventListener('recount', (e) => {
  $('[data-count]', (e as CustomEvent).detail).forEach((el) => { io.unobserve(el); io.observe(el); });
});

/* ── Nav: mark the section in view ── */
const navLinks = $('[data-nav]');
const navIO = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const id = e.target.id === 'garage' ? 'works' : e.target.id;
      navLinks.forEach((a) => {
        const on = a.dataset.nav === id;
        a.classList.toggle('on', on);
        if (on) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      });
    }
  },
  { rootMargin: '-45% 0px -50% 0px' },
);
$('[data-section]').forEach((s) => navIO.observe(s));

/* ── Page-wide WebGL stage (grid, light, magnet, hero glass); CSS light blobs only without WebGL ── */
const hero = document.querySelector<HTMLElement>('.hero');
const blobs = $('.blob');
const glassOn = hero ? initStage(hero, document.getElementById('about')) : false;
if (hero && blobs.length && !glassOn) {
  const conf = [
    { ax: 0.25, ay: 0.22, lag: 0.035, r: 0.16, sp: 0.00021 },
    { ax: 0.48, ay: 0.5, lag: 0.06, r: 0.1, sp: 0.00033 },
    { ax: 0.72, ay: 0.7, lag: 0.025, r: 0.14, sp: 0.00017 },
    { ax: 0.2, ay: 0.62, lag: 0.09, r: 0.08, sp: 0.00041 },
    { ax: 0.8, ay: 0.3, lag: 0.04, r: 0.12, sp: 0.00026 },
  ];
  const pos = conf.map((c) => ({ x: c.ax, y: c.ay }));
  let px = 0.5, py = 0.5, visible = true;
  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    px = (e.clientX - r.left) / r.width;
    py = (e.clientY - r.top) / r.height;
  });
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);
  const place = (t: number) => {
    const w = hero.clientWidth, h = hero.clientHeight;
    blobs.forEach((b, i) => {
      const c = conf[i];
      const tx = c.ax + Math.cos(t * c.sp + i) * c.r + (px - 0.5) * 0.35;
      const ty = c.ay + Math.sin(t * c.sp * 1.3 + i * 2) * c.r + (py - 0.5) * 0.35;
      pos[i].x += (tx - pos[i].x) * (reduced ? 1 : c.lag);
      pos[i].y += (ty - pos[i].y) * (reduced ? 1 : c.lag);
      b.style.transform = `translate3d(${pos[i].x * w - b.offsetWidth / 2}px, ${pos[i].y * h - b.offsetHeight / 2}px, 0)`;
    });
  };
  if (reduced) place(0);
  else {
    const loop = (t: number) => { if (visible) place(t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
}

/* ── Scroll-driven scenes ── */
if (!reduced) {
  const philo = document.querySelector<HTMLElement>('.philo');
  const words = $('.w');
  const mach = document.querySelector<HTMLElement>('.mach');
  const circles = $<SVGCircleElement>('.oc');
  const floats = $('.float');
  const marquee = document.querySelector<HTMLElement>('.marquee');
  const rows = $('.mrow');
  const show = document.querySelector<HTMLElement>('.show');
  const slides = $('[data-slide]');
  const caps = $('[data-cap]');
  const segs = $('[data-seg]');
  const contact = document.querySelector<HTMLElement>('.contact');
  const arches = $<SVGPathElement>('.arch');
  let lastSlide = 0, lastLit = -1, ticking = false, lastY = scrollY, skew = 0;

  const update = () => {
    ticking = false;
    const vh = innerHeight;

    if (philo) {
      const lit = Math.round(pinProgress(philo) * 1.15 * words.length);
      if (lit !== lastLit) {
        words.forEach((w, i) => w.classList.toggle('lit', i < lit));
        lastLit = lit;
      }
    }

    if (mach) {
      const p = pinProgress(mach);
      const r = mach.getBoundingClientRect();
      circles.forEach((c, i) => c.style.setProperty('--draw', String(1 - clamp(p * 3 - i * 0.25))));
      floats.forEach((f, i) => {
        const s = parseFloat(f.dataset.speed || '0');
        f.style.transform = `translate3d(0, ${(r.top + r.height / 2 - vh) * s * 0.25}px, 0)`;
        f.style.setProperty('--fo', String(clamp(p * 4 - 0.4 - i * 0.15)));
      });
    }

    // Marquee: scroll position slides the rows; scroll speed leans them (and they settle back)
    const v = scrollY - lastY;
    lastY = scrollY;
    skew += (clamp(v * 0.18, -9, 9) - skew) * 0.2;
    if (marquee) {
      const r = marquee.getBoundingClientRect();
      if (r.bottom > 0 && r.top < vh) {
        const off = (r.top - vh) * 0.6;
        rows.forEach((row) => {
          const dir = Number(row.dataset.dir);
          row.style.transform = `translate3d(${dir > 0 ? off - row.scrollWidth * 0.25 : -off - row.scrollWidth * 0.25}px, 0, 0) skewX(${(-skew * dir).toFixed(2)}deg)`;
        });
        if (Math.abs(skew) > 0.05) onScroll();
      }
    }

    if (show && slides.length) {
      const idx = Math.min(slides.length - 1, Math.floor(pinProgress(show) * slides.length));
      if (idx !== lastSlide) {
        [slides, caps, segs].forEach((set) => set.forEach((el, i) => el.classList.toggle('on', i === idx)));
        lastSlide = idx;
      }
    }

    if (contact) {
      const r = contact.getBoundingClientRect();
      const p = clamp((vh - r.top) / (vh * 0.9));
      arches.forEach((a, i) => a.style.setProperty('--arch', String(1400 * (1 - clamp(p * 1.3 - i * 0.2)))));
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();
}
