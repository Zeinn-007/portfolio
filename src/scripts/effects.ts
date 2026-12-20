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
      ctx.strokeStyle = a > 0.02 ? `rgba(255,196,0,${0.2 + a * 0.75})` : 'rgba(255,255,255,0.2)';
      ctx.shadowColor = '#FFC400';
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

/* ── Garage: wireframe build-up when the stage changes ── */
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
        // The image is 62% of the frame, centred: map its 0–100% onto 19–81% of the frame
        const pct = eased * 100;
        fig.style.setProperty("--p", `${pct}%`);
        scan.style.setProperty("--sx", `${19 + eased * 62}%`);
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

/* ── Contact: live robot arm. Moves on its own along a slow path (no cursor interaction).
   Joint limits keep it from folding through itself or dipping into its platform. ── */
function robotArm() {
  const cv = document.querySelector<HTMLCanvasElement>('.arm');
  if (!cv) return;
  const ctx = cv.getContext('2d')!;
  const AMBER = '#FFC400', LINE = 'rgba(255,255,255,.9)', FAINT = 'rgba(255,255,255,.35)';
  let W = 0, H = 0, dpr = 1;
  let bx = 0, by = 0, L1 = 0, L2 = 0, L3 = 0;
  const size = () => {
    const r = cv.getBoundingClientRect();
    W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    bx = W * 0.42; by = H * 0.83;
    L1 = H * 0.31; L2 = H * 0.25; L3 = H * 0.07;
  };

  // Tip target follows a slow idle path; the arm runs on its own, with no cursor input
  let tx = 0, ty = 0, grip = 1, t = 0;
  const trail: [number, number][] = [];

  const ELBOW_MIN = (38 * Math.PI) / 180; // links never fold closer than this: no self-collision
  const WRIST_MAX = (55 * Math.PI) / 180; // tool may turn at most this far from the forearm
  const solve = (gx: number, gy: number) => {
    const jw = H * 0.05;
    const floor = by - jw * 2.6; // nothing may dip below this line: the platform and base stay clear
    const reach = L1 + L2 + L3 - 2;
    const dmin = Math.sqrt(L1 * L1 + L2 * L2 - 2 * L1 * L2 * Math.cos(ELBOW_MIN)), dmax = L1 + L2 - 1;
    let goalY = Math.min(gy, floor);
    let out = null as null | { ex: number; ey: number; wX: number; wY: number; s1: number; s2: number; a: number; tip: [number, number] };
    for (let tries = 0; tries < 24; tries++, goalY -= 8) {
      let dx = gx - bx, dy = goalY - by;
      const dist = Math.hypot(dx, dy);
      if (dist > reach) { dx *= reach / dist; dy *= reach / dist; }
      const tipX = bx + dx, tipY = by + dy;
      let a = Math.atan2(dy, dx); // tool aims along the line from the base to the goal
      let res = null as typeof out;
      for (let pass = 0; pass < 3; pass++) {
        let wx = tipX - Math.cos(a) * L3 - bx, wy = tipY - Math.sin(a) * L3 - by;
        let d = Math.hypot(wx, wy) || 1;
        if (d < dmin) { wx *= dmin / d; wy *= dmin / d; d = dmin; }
        if (d > dmax) { wx *= dmax / d; wy *= dmax / d; d = dmax; }
        const base = Math.atan2(wy, wx);
        const k = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))));
        // Two elbow solutions: take whichever keeps the elbow higher
        const sa = base - k, sb = base + k;
        const s1 = Math.sin(sa) < Math.sin(sb) ? sa : sb;
        const ex = bx + Math.cos(s1) * L1, ey = by + Math.sin(s1) * L1;
        const wX = bx + wx, wY = by + wy;
        const s2 = Math.atan2(wY - ey, wX - ex);
        // Limit the wrist bend, then re-solve with the corrected tool angle
        let rel = Math.atan2(Math.sin(a - s2), Math.cos(a - s2));
        if (Math.abs(rel) > WRIST_MAX) { a = s2 + Math.sign(rel) * WRIST_MAX; rel = Math.sign(rel) * WRIST_MAX; if (pass < 2) continue; }
        res = { ex, ey, wX, wY, s1, s2, a, tip: [wX + Math.cos(a) * L3, wY + Math.sin(a) * L3] };
        break;
      }
      if (!res) continue;
      // Accept only if every joint and the tool tip stay above the platform
      if (res.ey < floor && res.wY < floor && res.tip[1] < floor) { out = res; break; }
      out = res;
    }
    return out!;
  };

  const deg = (r: number) => String(Math.round(((r * 180) / Math.PI + 360) % 360)).padStart(3, '0');

  const link = (x1: number, y1: number, x2: number, y2: number, w: number) => {
    const a = Math.atan2(y2 - y1, x2 - x1), len = Math.hypot(x2 - x1, y2 - y1);
    ctx.save(); ctx.translate(x1, y1); ctx.rotate(a);
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.roundRect(-w / 2, -w / 2, len + w, w, w / 2); ctx.stroke();
    ctx.strokeStyle = FAINT; ctx.setLineDash([10, 4, 2, 4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-w * 0.2, 0); ctx.lineTo(len + w * 0.2, 0); ctx.stroke();
    ctx.setLineDash([]); ctx.restore();
  };
  const joint = (x: number, y: number, r: number) => {
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.4;
    ctx.fillStyle = '#1C4F9C';
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(x, y, r * 0.38, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = FAINT; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x - r * 1.5, y); ctx.lineTo(x + r * 1.5, y); ctx.moveTo(x, y - r * 1.5); ctx.lineTo(x, y + r * 1.5); ctx.stroke();
  };
  const angleTag = (x: number, y: number, from: number, to: number, label: string, r: number) => {
    ctx.strokeStyle = FAINT; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(x, y, r, Math.min(from, to), Math.max(from, to)); ctx.stroke();
    ctx.fillStyle = 'rgba(228,236,248,.85)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(label, x + r + 6, y - 6);
  };

  const draw = () => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const k = solve(tx, ty);
    const jw = H * 0.05;
    // Mounting plate with hatching
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.4;
    ctx.strokeRect(bx - jw * 2.2, by + jw * 0.6, jw * 4.4, jw * 0.7);
    ctx.save(); ctx.beginPath(); ctx.rect(bx - jw * 2.2, by + jw * 0.6, jw * 4.4, jw * 0.7); ctx.clip();
    ctx.strokeStyle = FAINT; ctx.lineWidth = 1;
    for (let i = -10; i < 30; i++) { ctx.beginPath(); ctx.moveTo(bx - jw * 2.2 + i * 8, by + jw * 1.4); ctx.lineTo(bx - jw * 2.2 + i * 8 + 10, by + jw * 0.5); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = LINE; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(bx - jw, by + jw * 0.6); ctx.lineTo(bx - jw * 0.7, by); ctx.lineTo(bx + jw * 0.7, by); ctx.lineTo(bx + jw, by + jw * 0.6); ctx.stroke();

    // Trail of the tip
    if (trail.length > 1) {
      ctx.lineWidth = 1;
      for (let i = 1; i < trail.length; i++) {
        ctx.strokeStyle = `rgba(255,255,255,${(i / trail.length) * 0.35})`;
        ctx.beginPath(); ctx.moveTo(trail[i - 1][0], trail[i - 1][1]); ctx.lineTo(trail[i][0], trail[i][1]); ctx.stroke();
      }
    }
    // Links and joints
    link(bx, by, k.ex, k.ey, jw * 0.9);
    link(k.ex, k.ey, k.wX, k.wY, jw * 0.72);
    angleTag(bx, by, Math.PI, k.s1, `θ1 ${deg(-k.s1)}°`, jw * 1.7);
    angleTag(k.ex, k.ey, k.s1, k.s2, `θ2 ${deg(k.s2 - k.s1)}°`, jw * 1.3);
    angleTag(k.wX, k.wY, k.s2, k.a, `θ3 ${deg(k.a - k.s2)}°`, jw * 1.0);
    joint(bx, by, jw * 0.62);
    joint(k.ex, k.ey, jw * 0.52);
    joint(k.wX, k.wY, jw * 0.42);
    // Gripper (amber, glowing): two jaws that open and close
    ctx.save(); ctx.translate(k.wX, k.wY); ctx.rotate(k.a);
    ctx.shadowColor = 'rgba(255,196,0,.8)'; ctx.shadowBlur = 12;
    ctx.strokeStyle = AMBER; ctx.lineWidth = 2;
    const open = (0.25 + 0.75 * grip) * jw * 0.6;
    ctx.beginPath();
    ctx.moveTo(jw * 0.3, 0); ctx.lineTo(L3 * 0.45, 0);
    ctx.moveTo(L3 * 0.45, -open); ctx.lineTo(L3 * 0.45, open);
    ctx.moveTo(L3 * 0.45, -open); ctx.lineTo(L3, -open * 0.55);
    ctx.moveTo(L3 * 0.45, open); ctx.lineTo(L3, open * 0.55);
    ctx.stroke();
    ctx.restore();
    // Target reticle and the line of reach
    const gx = tx, gy = ty;
    ctx.strokeStyle = 'rgba(255,196,0,.55)'; ctx.lineWidth = 1; ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.moveTo(k.tip[0], k.tip[1]); ctx.lineTo(gx, gy); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = AMBER; ctx.shadowColor = 'rgba(255,196,0,.7)'; ctx.shadowBlur = 8;
    ctx.beginPath(); ctx.arc(gx, gy, 7, 0, Math.PI * 2); ctx.moveTo(gx - 12, gy); ctx.lineTo(gx - 4, gy); ctx.moveTo(gx + 4, gy); ctx.lineTo(gx + 12, gy); ctx.moveTo(gx, gy - 12); ctx.lineTo(gx, gy - 4); ctx.moveTo(gx, gy + 4); ctx.lineTo(gx, gy + 12); ctx.stroke();
    ctx.shadowBlur = 0;
    // Readout
    ctx.fillStyle = 'rgba(228,236,248,.85)';
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillText(`TIP  X ${String(Math.round(k.tip[0])).padStart(4, '0')}  Y ${String(Math.round(H - k.tip[1])).padStart(4, '0')}`, bx - jw * 2.2, by + jw * 2.2);
    trail.push([k.tip[0], k.tip[1]]);
    if (trail.length > 70) trail.shift();
  };

  // Idle path: a slow, smooth figure through the workspace
  const idle = (time: number): [number, number] => [
    bx + Math.sin(time * 0.37) * (L1 + L2) * 0.55 + Math.sin(time * 0.91) * 18,
    by - (L1 + L2) * 0.62 + Math.sin(time * 0.53 + 1) * (L1 + L2) * 0.28,
  ];

  let visible = false, last = performance.now();
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(cv);
  const loop = (now: number) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (visible && !document.hidden) {
      t += dt;
      const [ix, iy] = idle(t);
      const e = 1 - Math.pow(0.05, dt);
      tx += (ix - tx) * e; ty += (iy - ty) * e;
      // The gripper slowly opens and closes on its own
      grip = 0.55 + 0.45 * Math.sin(t * 0.9);
      draw();
    }
    requestAnimationFrame(loop);
  };
  const start = () => {
    size();
    [tx, ty] = idle(0);
    draw();
    addEventListener('resize', () => { size(); draw(); });
    if (!reduced) requestAnimationFrame(loop);
  };
  document.fonts.load('10px "JetBrains Mono"').catch(() => {}).finally(start);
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

/* ── Hero drawing sheet: ruler marks + live cursor readout ── */
function sheet() {
  const sh = document.querySelector<HTMLElement>('.sheet');
  const hero = document.querySelector<HTMLElement>('.hero');
  if (!sh || !hero || !fine) return;
  const mx = sh.querySelector<HTMLElement>('.rx .rmark')!;
  const my = sh.querySelector<HTMLElement>('.ry .rmark')!;
  const rx = sh.querySelector<HTMLElement>('.rx')!;
  const ry = sh.querySelector<HTMLElement>('.ry')!;
  const cur = sh.querySelector<HTMLElement>('.tb-cur');
  const pad = (n: number) => String(Math.max(0, Math.round(n))).padStart(4, '0');
  let raf = 0, ex = 0, ey = 0;
  const paint = () => {
    raf = 0;
    const a = rx.getBoundingClientRect(), b = ry.getBoundingClientRect();
    mx.style.left = `${Math.min(a.width, Math.max(0, ex - a.left))}px`;
    my.style.top = `${Math.min(b.height, Math.max(0, ey - b.top))}px`;
    if (cur) cur.textContent = `X ${pad(ex - a.left)} · Y ${pad(ey - b.top)}`;
  };
  hero.addEventListener('pointermove', (e) => {
    ex = e.clientX; ey = e.clientY;
    sh.classList.add('live');
    if (!raf) raf = requestAnimationFrame(paint);
  });
  hero.addEventListener('pointerleave', () => sh.classList.remove('live'));
}

sheet();
scope();
wireframe();
tilt();
robotArm();
floatLinks();
