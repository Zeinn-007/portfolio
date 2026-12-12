// swap: quick cross-fade when a panel's content changes.
const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function swapIn(el: Element) {
  if (reduced()) return;
  el.animate(
    [
      { opacity: 0, transform: 'translateY(6px)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' },
  );
}
