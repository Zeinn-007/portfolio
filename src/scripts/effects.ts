// Per-section interactive effects that sit on top of the shared WebGL stage.
//   • Experience: oscilloscope trace; hovering a row fires a PWM burst.
//   • Works index: CAD section-cut preview that follows the cursor.
//   • Garage: wireframe build-up when the stage changes.
//   • Works showcase: oval tilts toward the cursor.
//   • Contact: the steel highlight on the arches follows the cursor.
//   • Machinery: floating builds open their project in the index.

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;

/* ── Oscilloscope ── */
function scope() {
  const wrap = document.querySelector<HTMLElement>('.scope-wrap');
  const cv = wrap?.querySelector<HTMLCanvasElement>('.scope');
  if (!wrap || !cv) return;
  const ctx = cv.getContext('2d')!;
  const rows = [...wrap.querySelectorAll<HTMLElement>('.tl li')];
  const amp = rows.map(() => 0);
  let hover = -1, visible = false, t = 0, last = performance.now(), dpr = 1;
  rows.forEach((r, i) => {
    r.addEventListener('pointerenter', () => (hover = i));
    r.addEventListener('pointerleave', () => { if (hover === i) hover = -1; });
  });
  const size = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = wrap.clientWidth * dpr; cv.height = wrap.clientHeight * dpr;
  };
  size();
  addEventListener('resize', size);
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(wrap);

  // PWM square wave with soft edges, travelling left→right
  const pwm = (x: number, duty: number) => {
    const ph = ((x % 1) + 1) % 1;
    return ph < duty ? 1 : -1;
  };
  const draw = () => {
    const W = cv.width / dpr, H = cv.height / dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const wrapTop = wrap.getBoundingClientRect().top;
    rows.forEach((r, i) => {
      const rr = r.getBoundingClientRect();
      const cy = rr.bottom - wrapTop - 11;
      const a = amp[i];
      ctx.beginPath();
      for (let x = 0; x <= W; x += 3) {
        const idle = Math.sin(x * 0.02 + t * 1.6 + i) * 1.4 + Math.sin(x * 0.067 - t * 2.3) * 0.8;
        const sq = pwm(x / 46 - t * 1.2, 0.35 + 0.25 * Math.sin(t * 0.8 + i));
        const env = Math.sin((x / W) * Math.PI);
        const y = cy + idle * 0.6 * (1 - a) - sq * a * 7 * env;
        x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
      }
      ctx.lineWidth = 1 + a * 0.5;
      ctx.strokeStyle = a > 0.02 ? `rgba(59,123,255,${0.18 + a * 0.7})` : 'rgba(255,255,255,0.07)';
      ctx.shadowColor = '#3B7BFF';
      ctx.shadowBlur = a * 14;
      ctx.stroke();
      ctx.shadowBlur = 0;
    });
  };
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (visible && !document.hidden) {
      t += dt;
      amp.forEach((a, i) => (amp[i] += ((i === hover ? 1 : 0) - a) * Math.min(1, dt * 6)));
      draw();
    }
    requestAnimationFrame(loop);
  };
  if (reduced) { draw(); addEventListener('resize', draw); }
  else requestAnimationFrame(loop);
}

/* ── Section-cut preview ── */
function sectionCut() {
  const cut = document.querySelector<HTMLElement>('.cut');
  if (!cut || !fine) return;
  const base = cut.querySelector<HTMLImageElement>('.cut-base')!;
  const slice = cut.querySelector<HTMLImageElement>('.cut-slice')!;
  const meta = cut.querySelector<HTMLElement>('.cut-meta')!;
  let x = 0, y = 0, cx = 0, cy = 0, raf = 0, active: HTMLElement | null = null;
  const move = () => {
    cx += (x - cx) * (reduced ? 1 : 0.18);
    cy += (y - cy) * (reduced ? 1 : 0.18);
    cut.style.transform = `translate3d(${cx + 24}px, ${cy - cut.offsetHeight / 2}px, 0)`;
    raf = Math.abs(x - cx) + Math.abs(y - cy) > 0.3 ? requestAnimationFrame(move) : 0;
  };
  document.querySelectorAll<HTMLElement>('.prow').forEach((row) => {
    const src = row.dataset.img;
    if (!src) return;
    row.addEventListener('pointerenter', (e) => {
      active = row;
      base.src = slice.src = src;
      cut.classList.toggle('sketch', row.dataset.style === 'sketch');
      meta.textContent = row.dataset.label ?? '';
      x = cx = e.clientX; y = cy = e.clientY;
      move();
      cut.classList.add('on');
    });
    row.addEventListener('pointermove', (e) => {
      x = e.clientX; y = e.clientY;
      const r = row.getBoundingClientRect();
      cut.style.setProperty('--x', `${10 + ((e.clientX - r.left) / r.width) * 80}%`);
      if (!raf) raf = requestAnimationFrame(move);
    });
    row.addEventListener('pointerleave', () => { if (active === row) cut.classList.remove('on'); });
  });
  addEventListener('scroll', () => cut.classList.remove('on'), { passive: true });
}

/* ── Garage wireframe build-up ── */
function wireframe() {
  const scan = document.querySelector<HTMLElement>('.scan');
  if (!scan) return;
  let anim = 0;
  addEventListener('garage-stage', (e) => {
    const fig = document.querySelector<HTMLElement>(`.gimg[data-stage="${(e as CustomEvent).detail}"]`);
    if (!fig || reduced || !fig.querySelector('.edge')) return;
    cancelAnimationFrame(anim);
    document.querySelectorAll('.gimg.build').forEach((g) => g.classList.remove('build'));
    fig.classList.add('build');
    fig.style.setProperty('--p', '0%');
    scan.classList.remove('on');
    const t0 = performance.now(), hold = 380, sweep = 900;
    const tick = (now: number) => {
      const t = now - t0;
      if (t > hold) {
        const p = Math.min(1, (t - hold) / sweep);
        const eased = 1 - Math.pow(1 - p, 3);
        // The image is 74% of the frame, centred: map its 0–100% onto 13–87% of the frame
        const pct = eased * 100;
        fig.style.setProperty("--p", `${pct}%`);
        scan.style.setProperty("--sx", `${13 + eased * 74}%`);
        scan.classList.toggle('on', p < 1);
        if (p >= 1) { fig.classList.remove('build'); return; }
      }
      anim = requestAnimationFrame(tick);
    };
    anim = requestAnimationFrame(tick);
  });
}

/* ── Showcase tilt ── */
function tilt() {
  const pin = document.querySelector<HTMLElement>('.show-pin');
  const oval = pin?.querySelector<HTMLElement>('.oval');
  if (!pin || !oval || !fine || reduced) return;
  pin.addEventListener('pointermove', (e) => {
    const r = oval.getBoundingClientRect();
    const nx = (e.clientX - (r.left + r.width / 2)) / r.width;
    const ny = (e.clientY - (r.top + r.height / 2)) / r.height;
    oval.style.transform = `perspective(1100px) rotateY(${nx * 10}deg) rotateX(${-ny * 8}deg)`;
  });
  pin.addEventListener('pointerleave', () => (oval.style.transform = ''));
}

/* ── Contact arches: highlight follows the cursor ── */
function archLight() {
  const sec = document.querySelector<HTMLElement>('.contact');
  const grad = document.getElementById('steel');
  if (!sec || !grad || !fine || reduced) return;
  let target = 0, cur = 0, raf = 0;
  const step = () => {
    cur += (target - cur) * 0.12;
    grad.setAttribute('gradientTransform', `translate(${cur.toFixed(3)} 0)`);
    raf = Math.abs(target - cur) > 0.001 ? requestAnimationFrame(step) : 0;
  };
  sec.addEventListener('pointermove', (e) => {
    const svg = sec.querySelector('.arches')!.getBoundingClientRect();
    target = Math.max(-0.4, Math.min(0.4, (e.clientX - (svg.left + svg.width / 2)) / svg.width));
    if (!raf) raf = requestAnimationFrame(step);
  });
  sec.addEventListener('pointerleave', () => { target = 0; if (!raf) raf = requestAnimationFrame(step); });
}

/* ── Floating builds open their project ── */
function floatLinks() {
  document.querySelectorAll<HTMLAnchorElement>('[data-open]').forEach((a) =>
    a.addEventListener('click', () => {
      const row = document.querySelector<HTMLButtonElement>(`#${a.dataset.open} .prow`);
      if (row && row.getAttribute('aria-expanded') !== 'true') row.click();
    }),
  );
}

scope();
sectionCut();
wireframe();
tilt();
archLight();
floatLinks();
