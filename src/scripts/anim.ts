// rise (fade cards up on scroll) and count (numbers count up when visible).

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function countUp(el: HTMLElement) {
  const text = el.dataset.final ?? el.textContent ?? '';
  el.dataset.final = text;
  const m = text.match(/^(\D*?)(\d+(?:\.\d+)?)(.*)$/s);
  if (!m || reduced) return;
  const [, pre, num, post] = m;
  const target = parseFloat(num);
  if (target === 0) return;
  const decimals = (num.split('.')[1] ?? '').length;
  const start = performance.now();
  const dur = 1100;
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = pre + (target * eased).toFixed(decimals) + post;
    if (t < 1) requestAnimationFrame(tick);
    else el.textContent = text;
  };
  requestAnimationFrame(tick);
}

const io = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      const el = e.target as HTMLElement;
      if (el.dataset.anim === 'rise') {
        el.classList.add('in');
        io.unobserve(el);
      } else if (el.dataset.anim === 'count') {
        countUp(el);
        io.unobserve(el);
      }
    }
  },
  { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
);

document.querySelectorAll<HTMLElement>('[data-anim="rise"], [data-anim="count"]').forEach((el) => io.observe(el));

/** Re-run count-up for numbers that just became visible (e.g. opened details). */
export function recount(root: ParentNode) {
  root.querySelectorAll<HTMLElement>('[data-anim="count"]').forEach((el) => {
    io.unobserve(el);
    io.observe(el);
  });
}
