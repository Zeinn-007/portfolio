// One fixed WebGL "stage" behind the whole page, so every section shares the same
// lit blueprint grid. It also draws:
//   • the hero's liquid glass (follows the pointer, merges/splits, refracts the name),
//     which melts away as you scroll out of the hero;
//   • ripples when you click the hero;
//   • a magnetic field: grid lines bend toward the cursor, strongest in About.
// All maths is in CSS pixels, y down, page coordinates unless noted.

const MAX_BLOBS = 10;
const MAX_RIPPLES = 4;

const VERT = `attribute vec2 aPos; void main() { gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FRAG = `
precision highp float;
uniform vec2 uRes;      // device px
uniform float uDpr;
uniform float uScroll;
uniform float uTime;
uniform vec2 uHero;     // hero size, css px
uniform sampler2D uTex; // name layer (hero only)
uniform vec3 uB[${MAX_BLOBS}];
uniform int uN;
uniform vec2 uVel;
uniform vec3 uR[${MAX_RIPPLES}];
uniform vec2 uM;        // pointer, viewport css px
uniform float uMag;     // magnetic strength 0..1
uniform float uLight;   // pointer light strength

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float field(vec2 p) {
  float d = 1e5;
  for (int i = 0; i < ${MAX_BLOBS}; i++) {
    if (i >= uN) break;
    vec3 b = uB[i];
    vec2 q = p - b.xy;
    if (i == 0) {
      float s = length(uVel);
      if (s > 0.01) {
        vec2 dir = uVel / s;
        float st = 1.0 + min(s * 0.035, 0.9);
        q = vec2(dot(q, dir) / st, dot(q, vec2(-dir.y, dir.x)) * sqrt(st));
      }
    }
    d = smin(d, length(q) - b.z, 70.0);
  }
  return d;
}

float gridLine(vec2 p, float stepPx, float w) {
  vec2 g = abs(fract(p / stepPx + 0.5) - 0.5) * stepPx;
  return 1.0 - smoothstep(0.0, w, min(g.x, g.y));
}

vec3 scene(vec2 pg) {
  vec2 vc = pg - vec2(0.0, uScroll);
  vec2 mp = uM + vec2(0.0, uScroll);
  // Magnetic field: pull the grid toward the cursor, with a slight swirl
  vec2 dm = mp - pg;
  float f = uMag * exp(-dot(dm, dm) / (2.0 * 170.0 * 170.0));
  vec2 gq = pg + dm * f * 0.5 + vec2(-dm.y, dm.x) * f * 0.18;
  vec2 gp = gq - vec2(uHero.x * 0.5, 0.0);
  float minor = gridLine(gp, 48.0, 1.0);
  float major = gridLine(gp, 240.0, 1.0);
  vec3 col = vec3(0.039);
  col += vec3(0.045) * minor + vec3(0.04) * major;
  col += vec3(0.12, 0.32, 1.0) * (minor + major) * f * 0.9;
  // Lighting: blue wash at the top of the page + a soft light that follows the pointer
  col += vec3(0.18, 0.42, 1.0) * 0.13 * exp(-length(pg - vec2(uHero.x * 0.78, 0.0)) / (uHero.x * 0.5));
  col += vec3(0.18, 0.42, 1.0) * uLight * exp(-length(vc - uM) / 420.0);
  // Name layer
  if (pg.y < uHero.y) {
    vec4 t = texture2D(uTex, pg / uHero);
    col = mix(col, t.rgb, t.a);
  }
  return col;
}

void main() {
  vec2 c = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) / uDpr;
  vec2 p = c + vec2(0.0, uScroll);

  vec2 disp = vec2(0.0);
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    float age = uTime - uR[i].z;
    if (age > 0.0 && age < 2.4) {
      vec2 dv = p - uR[i].xy;
      float dist = length(dv) + 0.001;
      float ring = dist - age * 520.0;
      float w = exp(-ring * ring / (2.0 * 46.0 * 46.0)) * (1.0 - age / 2.4);
      disp += (dv / dist) * sin(ring * 0.06) * w * 16.0;
    }
  }
  vec2 bp = p + disp;

  if (uN == 0) { gl_FragColor = vec4(scene(bp), 1.0); return; }

  float d = field(bp);
  vec2 e = vec2(1.0, 0.0);
  vec2 g = vec2(field(bp + e.xy) - field(bp - e.xy), field(bp + e.yx) - field(bp - e.yx));
  vec2 n = normalize(g + 1e-6);
  vec3 bg = scene(bp);
  if (d > 60.0) { gl_FragColor = vec4(bg, 1.0); return; }

  float sd = field(bp + vec2(-10.0, -16.0));
  bg *= 1.0 - 0.45 * smoothstep(48.0, -8.0, sd) * step(0.0, d);

  float bevel = 1.0 - smoothstep(0.0, 44.0, -d);
  float lens = bevel * bevel;
  vec2 off = -n * lens * 52.0;
  vec3 inner = vec3(scene(bp + off).r, scene(bp + off * 1.14).g, scene(bp + off * 1.3).b);
  inner = inner * 1.08 + vec3(0.10, 0.24, 0.80) * 0.025;

  vec3 N = normalize(vec3(n * lens * 1.5, 1.0));
  vec3 H = normalize(normalize(vec3(-0.5, -0.65, 0.75)) + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(N, H), 0.0), 90.0) * 1.3;
  float rim = pow(bevel, 5.0) * 0.55;
  float edgeHi = smoothstep(0.55, 1.0, bevel) * max(dot(n, normalize(vec2(-0.6, -0.8))), 0.0) * 0.7;
  float edgeLo = smoothstep(0.55, 1.0, bevel) * max(dot(n, normalize(vec2(0.6, 0.8))), 0.0) * 0.35;
  inner += vec3(0.55, 0.72, 1.0) * rim + vec3(1.0) * (spec + edgeHi) + vec3(0.12, 0.37, 1.0) * edgeLo;

  float a = smoothstep(1.0 / uDpr, -1.0 / uDpr, d);
  vec3 col = mix(bg, inner, a);
  col *= 1.0 - 0.35 * exp(-abs(d) * uDpr / 1.1);
  gl_FragColor = vec4(col, 1.0);
}
`;

interface Blob { x: number; y: number; vx: number; vy: number; r: number; tr: number; life: number; kind: 'main' | 'orbit' | 'drop'; seed: number }

export function initStage(hero: HTMLElement, about: HTMLElement | null): boolean {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage-gl';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return false;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  const prog = gl.createProgram()!;
  try {
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
  } catch (err) {
    console.warn('WebGL stage disabled:', err);
    return false;
  }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    res: U('uRes'), dpr: U('uDpr'), scroll: U('uScroll'), time: U('uTime'), hero: U('uHero'), tex: U('uTex'),
    b: U('uB'), n: U('uN'), vel: U('uVel'), r: U('uR'), m: U('uM'), mag: U('uMag'), light: U('uLight'),
  };
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  gl.uniform1i(u.tex, 0);

  document.body.prepend(canvas);
  document.documentElement.classList.add('gl');
  hero.classList.add('gl');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  let dpr = 1, VW = 0, VH = 0, HW = 0, HH = 0;

  /** The name layer the glass refracts (transparent, hero-sized). */
  const paint = () => {
    const c = document.createElement('canvas');
    const td = Math.min(devicePixelRatio || 1, 2);
    c.width = Math.round(HW * td); c.height = Math.round(HH * td);
    const x = c.getContext('2d')!;
    x.scale(td, td);
    const ls = (v: string) => ((x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = v);
    const fs = Math.min(HW * (HW < HH ? 0.26 : 0.2), HH * 0.3);
    x.fillStyle = '#F2F2F0';
    x.font = `400 ${fs}px Inter, system-ui, sans-serif`;
    ls(`${-0.055 * fs}px`);
    const w1 = x.measureText('zein').width, w2 = x.measureText('nagdy').width;
    const left = (HW - Math.max(w1, w2 + fs * 0.45)) / 2;
    const base = HH / 2 - fs * 0.05;
    x.fillText('zein', left, base);
    x.fillText('nagdy', left + fs * 0.45, base + fs * 0.86);
    x.fillStyle = '#3B7BFF';
    x.shadowColor = '#3B7BFF'; x.shadowBlur = 18;
    x.beginPath(); x.arc(left + fs * 0.45 + w2 + fs * 0.08, base + fs * 0.24, fs * 0.045, 0, Math.PI * 2); x.fill();
    x.shadowBlur = 0;
    ls('0px');
    x.font = `italic 400 ${fs * 0.22}px "Instrument Serif", Georgia, serif`;
    x.fillStyle = '#6FA0FF';
    x.fillText('builds things that move', left + fs * 0.05, base - fs * 0.86);
    x.font = '400 11px "JetBrains Mono", monospace';
    x.fillStyle = '#6a6a67';
    x.fillText('MECHATRONICS ENGINEERING · TMU', left + fs * 0.05, base + fs * 1.18);
    x.fillText('43°39\'28" N  79°22\'44" W', HW - 230, HH - (HW < HH ? 110 : 70));
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  };

  const blobs: Blob[] = [];
  const main: Blob = { x: 0, y: 0, vx: 0, vy: 0, r: 0, tr: 0, life: 1, kind: 'main', seed: 0 };
  blobs.push(main);
  for (let i = 0; i < 4; i++) blobs.push({ x: 0, y: 0, vx: 0, vy: 0, r: 0, tr: 0, life: 1, kind: 'orbit', seed: i * 1.7 + 0.4 });
  const ripples: [number, number, number][] = Array.from({ length: MAX_RIPPLES }, () => [0, 0, -99]);
  let rippleIdx = 0;

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.5);
    VW = innerWidth; VH = innerHeight;
    canvas.width = Math.round(VW * dpr); canvas.height = Math.round(VH * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    HW = hero.offsetWidth; HH = hero.offsetHeight;
    const s = Math.min(HW, HH);
    main.tr = s * (coarse ? 0.17 : 0.14);
    blobs.filter((b) => b.kind === 'orbit').forEach((b, i) => (b.tr = s * (0.035 + i * 0.012)));
    if (!main.x) {
      main.x = HW / 2; main.y = HH / 2; main.r = main.tr;
      blobs.forEach((b) => { if (b.kind === 'orbit') { b.x = main.x; b.y = main.y; b.r = b.tr; } });
    }
    paint();
    dirty = 2;
  };

  // Pointer (viewport coords) + smoothed copy for the light and magnet
  let mx = innerWidth / 2, my = innerHeight / 2, sx = mx, sy = my, pointerIn = false, lastMove = -99;
  let dirty = 2;
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; pointerIn = true; lastMove = now; dirty = 2; }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => (pointerIn = false));
  addEventListener('scroll', () => (dirty = 2), { passive: true });
  hero.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('a, button')) return;
    const px = e.clientX, py = e.clientY + scrollY;
    mx = e.clientX; my = e.clientY; pointerIn = true; lastMove = now;
    ripples[rippleIdx] = [px, py, now];
    rippleIdx = (rippleIdx + 1) % MAX_RIPPLES;
    if (reduced) return;
    for (let i = 0; i < 3; i++) {
      if (blobs.length >= MAX_BLOBS) blobs.splice(blobs.findIndex((b) => b.kind === 'drop'), 1);
      const a = Math.random() * Math.PI * 2, sp = 14 + Math.random() * 12;
      blobs.push({ x: main.x, y: main.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: main.tr * 0.42, tr: main.tr * 0.42, life: 1, kind: 'drop', seed: Math.random() * 9 });
    }
    main.r = main.tr * 0.78;
  });

  let now = 0, last = performance.now(), mag = 0.25, vel: [number, number] = [0, 0];

  const step = (dt: number) => {
    const sc = scrollY;
    const heroP = Math.min(1, sc / Math.max(1, HH * 0.85));
    // Target: the pointer while it is over the hero, else a slow figure-eight
    let tx = mx, ty = my + sc;
    if (!pointerIn || ty > HH || now - lastMove > 4) {
      tx = HW * 0.5 + Math.sin(now * 0.45) * HW * 0.22;
      ty = HH * 0.5 + Math.sin(now * 0.9) * HH * 0.14;
    }
    ty += heroP * HH * 0.35; // drips down as the hero leaves
    const K = 70, C = 11;
    main.vx += ((tx - main.x) * K - main.vx * C) * dt;
    main.vy += ((ty - main.y) * K - main.vy * C) * dt;
    main.x += main.vx * dt; main.y += main.vy * dt;
    const melt = Math.pow(1 - heroP, 1.5);
    main.r += (main.tr * melt - main.r) * Math.min(1, dt * 6);
    vel = [main.vx / 60, main.vy / 60];
    for (const b of blobs) {
      if (b.kind === 'orbit') {
        const ang = now * (0.35 + b.seed * 0.08) + b.seed * 2.3;
        const rad = main.tr * (1.05 + Math.sin(now * 0.7 + b.seed) * 0.45);
        const kk = Math.min(1, dt * (1.2 + b.seed * 0.3));
        b.x += (main.x + Math.cos(ang) * rad - b.x) * kk;
        b.y += (main.y + Math.sin(ang * 1.3) * rad * 0.8 - b.y) * kk;
        b.r = b.tr * melt;
      } else if (b.kind === 'drop') {
        b.life -= dt * 0.28;
        b.vx *= Math.pow(0.05, dt); b.vy *= Math.pow(0.05, dt);
        const pull = (1 - b.life) * 3;
        b.vx += (main.x - b.x) * pull * dt * 0.08;
        b.vy += (main.y - b.y) * pull * dt * 0.08;
        b.x += b.vx * dt * 60; b.y += b.vy * dt * 60;
        b.r = b.tr * Math.max(0, Math.min(1, b.life * 1.6)) * melt;
      }
    }
    for (let i = blobs.length - 1; i >= 0; i--) if (blobs[i].kind === 'drop' && blobs[i].life <= 0) blobs.splice(i, 1);
  };

  const bArr = new Float32Array(MAX_BLOBS * 3), rArr = new Float32Array(MAX_RIPPLES * 3);
  const draw = () => {
    const sc = scrollY;
    const showGlass = sc < HH * 0.95;
    blobs.forEach((b, i) => { bArr[i * 3] = b.x; bArr[i * 3 + 1] = b.y; bArr[i * 3 + 2] = b.r; });
    ripples.forEach((r, i) => { rArr[i * 3] = r[0]; rArr[i * 3 + 1] = r[1]; rArr[i * 3 + 2] = r[2]; });
    gl.uniform2f(u.res, canvas.width, canvas.height);
    gl.uniform1f(u.dpr, dpr);
    gl.uniform1f(u.scroll, sc);
    gl.uniform1f(u.time, now);
    gl.uniform2f(u.hero, HW, HH);
    gl.uniform3fv(u.b, bArr);
    gl.uniform1i(u.n, showGlass ? blobs.length : 0);
    gl.uniform2f(u.vel, vel[0], vel[1]);
    gl.uniform3fv(u.r, rArr);
    gl.uniform2f(u.m, sx, sy);
    gl.uniform1f(u.mag, coarse ? 0 : mag);
    gl.uniform1f(u.light, pointerIn && !coarse ? 0.1 : 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  /** Magnet strength: full while About is centred in view, gentle elsewhere. */
  const magTarget = () => {
    if (!about) return 0.25;
    const r = about.getBoundingClientRect();
    const mid = (r.top + r.bottom) / 2 - innerHeight / 2;
    return 0.25 + 0.75 * Math.max(0, 1 - Math.abs(mid) / (innerHeight * 0.8));
  };

  const start = () => {
    resize();
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(resize, 150); });
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (!document.hidden) {
        const heroVisible = scrollY < HH;
        const k = reduced ? 1 : 1 - Math.pow(0.002, dt);
        sx += (mx - sx) * k; sy += (my - sy) * k;
        mag += (magTarget() - mag) * (reduced ? 1 : Math.min(1, dt * 3));
        const settling = Math.abs(mx - sx) + Math.abs(my - sy) > 0.5;
        if (reduced) {
          if (dirty > 0) { draw(); dirty--; }
        } else if (heroVisible || settling || dirty > 0) {
          now += dt;
          if (heroVisible) step(dt);
          draw();
          if (dirty > 0) dirty--;
        } else {
          now += dt;
        }
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };

  Promise.all([
    document.fonts.load('400 100px Inter'),
    document.fonts.load('italic 400 40px "Instrument Serif"'),
    document.fonts.load('400 11px "JetBrains Mono"'),
  ]).catch(() => {}).finally(start);

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    canvas.remove();
    document.documentElement.classList.remove('gl');
    hero.classList.remove('gl');
  });
  return true;
}
