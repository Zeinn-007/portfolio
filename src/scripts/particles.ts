// Hero name that is real, smooth type at rest, but made of very fine particles underneath
// (one per pixel on desktop), so moving ones read as a continuous material, not dots.
// Near the cursor the particles are pushed away and darken from white to black ink; wherever
// one has left its place the type is cut away under it. They spring back and the type closes
// up seamlessly. A click sends a push outward. Once everything is settled and the cursor has
// stayed off the name for 2 seconds, the name and its amber dot glow and fade twice, then rest white.
// Uses the same type layout as the WebGL name layer in stage.ts.

export function initParticles(hero: HTMLElement): void {
  if (hero.dataset.effect !== 'particles') return;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;

  const canvas = document.createElement('canvas');
  canvas.className = 'hero-particles';
  canvas.setAttribute('aria-hidden', 'true');
  hero.prepend(canvas);
  const ctx = canvas.getContext('2d')!;
  const type = document.createElement('canvas'); // the name as real, anti-aliased text
  const amber = document.createElement('canvas'); // the same name in amber, for the glow pulse

  let W = 0, H = 0, dpr = 1, n = 0, dot = { dotX: 0, dotY: 0, dotR: 0 };
  let hx = new Float32Array(0), hy = hx, x = hx, y = hx, vx = hx, vy = hx;
  let rest = new Uint8Array(0); // 1 = exactly home and still

  let mx = -9999, my = -9999, over = false, burst = 0, bxp = 0, byp = 0;
  const GAP = coarse ? 2 : 1;
  const DOT = coarse ? 2.2 : 1.6; // loose particles overlap so a moving mass reads as solid
  const R = coarse ? 55 : 70; // reach of the cursor's push (it fades out by 1.6 R)
  const LOOSE = 1.0; // px a particle must move before it shows as a particle
  const SHADES = 10;
  const ink = Array.from({ length: SHADES }, (_, k) => { const v = Math.round(255 - 255 * (k / (SHADES - 1))); return `rgb(${v},${v},${Math.min(255, v + 6)})`; });

  const build = () => {
    W = hero.offsetWidth; H = hero.offsetHeight;
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    canvas.style.width = `${W}px`; canvas.style.height = `${H}px`;

    const fs = Math.min(W * (W < H ? 0.26 : 0.2), H * 0.3);
    const paintName = (c: CanvasRenderingContext2D) => {
      c.font = `400 ${fs}px Inter, system-ui, sans-serif`;
      (c as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-0.055 * fs}px`;
      const w1 = c.measureText('zein').width, w2 = c.measureText('nagdy').width;
      const left = (W - Math.max(w1, w2 + fs * 0.45)) / 2;
      const base = H / 2 - fs * 0.05;
      c.fillText('zein', left, base);
      c.fillText('nagdy', left + fs * 0.45, base + fs * 0.86);
      return { dotX: left + fs * 0.45 + w2 + fs * 0.08, dotY: base + fs * 0.24, dotR: fs * 0.045 };
    };
    for (const [cv, col] of [[type, '#EEF1F4'], [amber, '#FFC400']] as const) {
      cv.width = canvas.width; cv.height = canvas.height;
      const c = cv.getContext('2d')!;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = col;
      const { dotX, dotY, dotR } = (dot = paintName(c));
      // The amber dot after the name: not made of particles, but it glows with the name
      c.fillStyle = '#FFC400';
      c.shadowColor = '#FFC400'; c.shadowBlur = 18;
      c.beginPath(); c.arc(dotX, dotY, dotR, 0, Math.PI * 2); c.fill();
      c.shadowBlur = 0;
    }

    // Particle homes: every inked cell of the same text, anti-aliased fringe included
    const off = document.createElement('canvas');
    off.width = W; off.height = H;
    const o = off.getContext('2d', { willReadFrequently: true })!;
    o.fillStyle = '#fff';
    paintName(o);
    const data = o.getImageData(0, 0, W, H).data;
    const homes: number[] = [];
    for (let py = 0; py < H; py += GAP) for (let px = 0; px < W; px += GAP) {
      let a = 0;
      for (let oy = 0; oy < GAP && py + oy < H; oy++) for (let ox = 0; ox < GAP && px + ox < W; ox++) a = Math.max(a, data[((py + oy) * W + px + ox) * 4 + 3]);
      if (a > 0) homes.push(px + GAP / 2, py + GAP / 2);
    }
    n = homes.length / 2;
    hx = new Float32Array(n); hy = new Float32Array(n);
    x = new Float32Array(n); y = new Float32Array(n);
    vx = new Float32Array(n); vy = new Float32Array(n);
    rest = new Uint8Array(n).fill(1);
    loose.length = 0;
    for (let i = 0; i < n; i++) { hx[i] = x[i] = homes[i * 2]; hy[i] = y[i] = homes[i * 2 + 1]; }
  };

  hero.addEventListener('pointermove', (e) => {
    const r = hero.getBoundingClientRect();
    mx = e.clientX - r.left; my = e.clientY - r.top; over = true;
  }, { passive: true });
  hero.addEventListener('pointerleave', () => { over = false; });
  hero.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('a, button')) return;
    const r = hero.getBoundingClientRect();
    if (pulsing) return; // the name is frozen while it glows
    bxp = e.clientX - r.left; byp = e.clientY - r.top; burst = 1;
  });

  const loose: number[] = [];
  let glow = 0; // 0..1 amber glow strength

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (glow > 0.002) {
      // Amber pulse: a soft halo plus a light amber wash over the white type
      ctx.save();
      ctx.shadowColor = `rgba(255,196,0,${0.85 * glow})`;
      ctx.shadowBlur = 34 * glow * dpr;
      ctx.drawImage(type, 0, 0);
      ctx.restore();
      ctx.globalAlpha = 0.55 * glow;
      ctx.drawImage(amber, 0, 0);
      ctx.globalAlpha = 1;
      // The dot is small, so it gets its own halo to pulse as visibly as the name
      const cx = dot.dotX * dpr, cy = dot.dotY * dpr, rr = dot.dotR * dpr * (3 + 4 * glow);
      const g = ctx.createRadialGradient(cx, cy, dot.dotR * dpr * 0.6, cx, cy, rr);
      g.addColorStop(0, `rgba(255,210,60,${0.75 * glow})`);
      g.addColorStop(1, 'rgba(255,196,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, rr, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.drawImage(type, 0, 0);
    }
    if (!loose.length) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // Cut the type away wherever a particle has left its place…
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    for (const i of loose) ctx.rect(hx[i] - GAP / 2 - 0.75, hy[i] - GAP / 2 - 0.75, GAP + 1.5, GAP + 1.5);
    ctx.fill();
    // …and draw it where it is now, white near home, black ink when flung far
    ctx.globalCompositeOperation = 'source-over';
    const groups: number[][] = Array.from({ length: SHADES }, () => []);
    for (const i of loose) {
      const d = Math.hypot(x[i] - hx[i], y[i] - hy[i]);
      groups[Math.max(0, Math.min(SHADES - 1, Math.floor(((d - LOOSE) / 34) * SHADES)))].push(i);
    }
    groups.forEach((g, k) => {
      if (!g.length) return;
      ctx.fillStyle = ink[k];
      ctx.beginPath();
      for (const i of g) ctx.rect(x[i] - DOT / 2, y[i] - DOT / 2, DOT, DOT);
      ctx.fill();
    });
  };

  let last = performance.now(), visible = true, calm = 0, pulseT = 0, pulsing = false, played = false, wasDrawn = false;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);

  const loop = (t: number) => {
    const dt = Math.min(0.033, (t - last) / 1000);
    last = t;
    if (visible && !document.hidden && !reduced) {
      const R2 = R * R, reach = R2 * 2.56; // push ends cleanly at 1.6R
      const br = burst > 0 ? (1 - burst) * 520 : -1;
      let touched = false;
      loose.length = 0;
      for (let i = 0; i < n; i++) {
        let px = x[i], py = y[i];
        const cx = px - mx, cy = py - my;
        const d2 = cx * cx + cy * cy;
        const inReach = over && !pulsing && d2 < reach; // no push while the name glows
        // Particles sitting at home, out of reach, need no work this frame
        if (rest[i] && !inReach && br < 0) continue;
        let ax = (hx[i] - px) * 95 - vx[i] * 15;
        let ay = (hy[i] - py) * 95 - vy[i] * 15;
        if (inReach) {
          touched = true;
          const d = Math.sqrt(d2) + 0.001;
          const k = 1 - d2 / reach;
          const f = k * k * 16000;
          ax += (cx / d) * f; ay += (cy / d) * f;
        }
        if (br >= 0) {
          const bx = px - bxp, by = py - byp;
          const d = Math.sqrt(bx * bx + by * by) + 0.001;
          const w = Math.exp(-((d - br) ** 2) / (2 * 30 * 30)) * 5200 * burst;
          ax += (bx / d) * w; ay += (by / d) * w;
        }
        vx[i] += ax * dt; vy[i] += ay * dt;
        px += vx[i] * dt; py += vy[i] * dt;
        const ox = px - hx[i], oy = py - hy[i];
        if (!inReach && ox * ox + oy * oy < 0.01 && vx[i] * vx[i] + vy[i] * vy[i] < 0.5) {
          px = hx[i]; py = hy[i]; vx[i] = vy[i] = 0; rest[i] = 1; // settled exactly home
        } else {
          rest[i] = 0;
          if (ox * ox + oy * oy > LOOSE * LOOSE) loose.push(i);
        }
        x[i] = px; y[i] = py;
      }
      if (burst > 0) burst = Math.max(0, burst - dt * 1.4);

      // Glow pulse: after 2 s with everything home and the cursor off the name, the name and dot
      // glow and fade twice. Once started, the two pulses always play to the end (the cursor
      // cannot stop them); a new pair needs the name disturbed and then left alone again.
      const settled = !loose.length && !touched && burst === 0;
      calm = settled ? calm + dt : 0;
      if (!settled && !pulsing) played = false; // a push during the pulses does not queue another pair
      if (!pulsing && !played && calm > 2) { pulsing = true; pulseT = 0; }
      let glowT = 0;
      if (pulsing) {
        pulseT += dt;
        if (pulseT < 4.4) glowT = Math.sin(((pulseT % 2.2) / 2.2) * Math.PI);
        else { pulsing = false; played = true; }
      }
      glow += (glowT - glow) * Math.min(1, dt * (glowT > glow ? 6 : 10));

      const active = loose.length > 0 || touched || burst > 0 || glow > 0.002;
      if (active) { draw(); wasDrawn = true; } else if (wasDrawn) { draw(); wasDrawn = false; }
    }
    requestAnimationFrame(loop);
  };

  const start = () => {
    build();
    draw();
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => { build(); draw(); }, 150); });
    requestAnimationFrame(loop);
  };
  document.fonts.load('400 100px Inter').catch(() => {}).finally(start);
}
