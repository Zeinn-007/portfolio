// Liquid-glass hero: WebGL metaball "glass" that follows the pointer, stretches with
// speed, merges and splits, and refracts a giant name + blueprint grid behind it.
// Click / tap sends a ripple through the scene and flings off droplets that flow back.
// No library. Falls back to the CSS light blobs when WebGL is unavailable.

const MAX_BLOBS = 10;
const MAX_RIPPLES = 4;

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform float uDpr;
uniform sampler2D uTex;
uniform vec3 uB[${MAX_BLOBS}];
uniform int uN;
uniform vec2 uVel;
uniform vec3 uR[${MAX_RIPPLES}];
uniform vec2 uM;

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
    d = smin(d, length(q) - b.z, 70.0 * uDpr);
  }
  return d;
}

vec3 tex(vec2 p) { return texture2D(uTex, clamp(p / uRes, 0.001, 0.999)).rgb; }

void main() {
  vec2 p = gl_FragCoord.xy;

  // Ripples: expanding rings that bend everything they pass
  vec2 disp = vec2(0.0);
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    float age = uTime - uR[i].z;
    if (age > 0.0 && age < 2.4) {
      vec2 dv = p - uR[i].xy;
      float dist = length(dv) + 0.001;
      float ring = dist - age * 520.0 * uDpr;
      float w = exp(-ring * ring / (2.0 * pow(46.0 * uDpr, 2.0))) * (1.0 - age / 2.4);
      disp += (dv / dist) * sin(ring * 0.06 / uDpr) * w * 16.0 * uDpr;
    }
  }

  vec2 bp = p + disp;
  float d = field(bp);
  vec2 e = vec2(1.5 * uDpr, 0.0);
  vec2 g = vec2(field(bp + e.xy) - field(bp - e.xy), field(bp + e.yx) - field(bp - e.yx));
  vec2 n = normalize(g + 1e-6);

  // Scene behind the glass + a soft blue light that follows the pointer
  vec3 glow = vec3(0.18, 0.42, 1.0) * 0.12 * exp(-length(p - uM) / (420.0 * uDpr));
  vec3 bg = tex(bp) + glow;

  // Contact shadow outside the glass
  float sd = field(bp + vec2(-10.0, 16.0) * uDpr);
  bg *= 1.0 - 0.45 * smoothstep(48.0 * uDpr, -8.0 * uDpr, sd) * step(0.0, d);

  // Inside: refraction with a curved bevel and chromatic split
  float t = -d;
  float bevel = 1.0 - smoothstep(0.0, 44.0 * uDpr, t);
  float lens = bevel * bevel;
  vec2 off = -n * lens * 52.0 * uDpr;
  vec3 inner;
  inner.r = tex(bp + off * 1.00).r;
  inner.g = tex(bp + off * 1.14).g;
  inner.b = tex(bp + off * 1.30).b;
  inner = inner * 1.08 + vec3(0.10, 0.24, 0.80) * 0.025 + glow * 0.8;

  vec3 N = normalize(vec3(n * lens * 1.5, 1.0));
  vec3 L = normalize(vec3(-0.5, 0.65, 0.75));
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(N, H), 0.0), 90.0) * 1.3;
  float rim = pow(bevel, 5.0) * 0.55;
  float edgeHi = smoothstep(0.55, 1.0, bevel) * max(dot(n, normalize(vec2(-0.6, 0.8))), 0.0) * 0.7;
  float edgeLo = smoothstep(0.55, 1.0, bevel) * max(dot(n, normalize(vec2(0.6, -0.8))), 0.0) * 0.35;
  inner += vec3(0.55, 0.72, 1.0) * rim + vec3(1.0) * (spec + edgeHi) + vec3(0.12, 0.37, 1.0) * edgeLo;

  float a = smoothstep(1.0 * uDpr, -1.0 * uDpr, d);
  vec3 col = mix(bg, inner, a);
  col *= 1.0 - 0.35 * exp(-abs(d) / (1.1 * uDpr));
  gl_FragColor = vec4(col, 1.0);
}
`;

interface Blob { x: number; y: number; vx: number; vy: number; r: number; tr: number; life: number; kind: 'main' | 'orbit' | 'drop'; seed: number }

export function initGlass(hero: HTMLElement): boolean {
  const canvas = document.createElement('canvas');
  canvas.className = 'glass';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) return false;

  const compile = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader');
    return s;
  };
  let prog: WebGLProgram;
  try {
    prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error('link');
  } catch (err) {
    console.warn('Liquid glass disabled:', err);
    return false;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = { res: U('uRes'), time: U('uTime'), dpr: U('uDpr'), tex: U('uTex'), b: U('uB'), n: U('uN'), vel: U('uVel'), r: U('uR'), m: U('uM') };

  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.uniform1i(u.tex, 0);

  hero.prepend(canvas);
  hero.classList.add('gl');

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const coarse = matchMedia('(pointer: coarse)').matches;
  let W = 0, H = 0, dpr = 1;

  /** Paint the scene the glass refracts: blueprint grid, giant name, labels. */
  const paint = () => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const x = c.getContext('2d')!;
    x.fillStyle = '#0A0A0A';
    x.fillRect(0, 0, W, H);
    const lg = x.createRadialGradient(W * 0.78, 0, 0, W * 0.78, 0, Math.max(W, H) * 0.5);
    lg.addColorStop(0, 'rgba(47,107,255,0.13)');
    lg.addColorStop(1, 'rgba(47,107,255,0)');
    x.fillStyle = lg;
    x.fillRect(0, 0, W, H);
    const step = 48 * dpr;
    x.lineWidth = 1;
    for (let gx = (W / 2) % step; gx < W; gx += step) {
      x.strokeStyle = Math.round((gx - W / 2) / step) % 5 === 0 ? '#1f1f1f' : '#141414';
      x.beginPath(); x.moveTo(gx + 0.5, 0); x.lineTo(gx + 0.5, H); x.stroke();
    }
    for (let gy = (H / 2) % step; gy < H; gy += step) {
      x.strokeStyle = Math.round((gy - H / 2) / step) % 5 === 0 ? '#1f1f1f' : '#141414';
      x.beginPath(); x.moveTo(0, gy + 0.5); x.lineTo(W, gy + 0.5); x.stroke();
    }
    // Name
    const fs = Math.min(W * (W < H ? 0.26 : 0.2), H * 0.3);
    x.fillStyle = '#F2F2F0';
    x.textBaseline = 'alphabetic';
    x.font = `400 ${fs}px Inter, system-ui, sans-serif`;
    (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${-0.055 * fs}px`;
    const w1 = x.measureText('zein').width, w2 = x.measureText('nagdy').width;
    const total = Math.max(w1, w2 + fs * 0.45);
    const left = (W - total) / 2;
    const base = H / 2 - fs * 0.05;
    x.fillText('zein', left, base);
    x.fillText('nagdy', left + fs * 0.45, base + fs * 0.86);
    x.fillStyle = '#3B7BFF';
    x.shadowColor = '#3B7BFF'; x.shadowBlur = 18 * dpr;
    x.beginPath(); x.arc(left + fs * 0.45 + w2 + fs * 0.08, base + fs * 0.86 - fs * 0.62, fs * 0.045, 0, Math.PI * 2); x.fill();
    x.shadowBlur = 0;
    // Serif accent + technical labels
    x.font = `italic 400 ${fs * 0.22}px "Instrument Serif", Georgia, serif`;
    (x as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = '0px';
    x.fillStyle = '#6FA0FF';
    x.fillText('builds things that move', left + fs * 0.05, base - fs * 0.86);
    x.font = `400 ${11 * dpr}px "JetBrains Mono", monospace`;
    x.fillStyle = '#5c5c5a';
    x.fillText('MECHATRONICS ENGINEERING · TMU', left + fs * 0.05, base + fs * 0.86 + fs * 0.32);
    x.fillText('43°39\'28" N  79°22\'44" W', W - 230 * dpr, H - (W < H ? 110 : 70) * dpr);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
  };

  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, coarse ? 1.25 : 1.6);
    W = Math.round(hero.clientWidth * dpr);
    H = Math.round(hero.clientHeight * dpr);
    canvas.width = W; canvas.height = H;
    gl.viewport(0, 0, W, H);
    paint();
  };

  // Blobs (pixel coords, y up)
  const blobs: Blob[] = [];
  const main: Blob = { x: 0, y: 0, vx: 0, vy: 0, r: 0, tr: 0, life: 1, kind: 'main', seed: 0 };
  blobs.push(main);
  for (let i = 0; i < 4; i++) blobs.push({ x: 0, y: 0, vx: 0, vy: 0, r: 0, tr: 0, life: 1, kind: 'orbit', seed: i * 1.7 + 0.4 });
  const ripples: [number, number, number][] = Array.from({ length: MAX_RIPPLES }, () => [0, 0, -99]);
  let rippleIdx = 0;

  let mx = 0, my = 0, hasPointer = false, idleT = 0;
  const place = () => {
    const s = Math.min(W, H);
    main.tr = s * (coarse ? 0.17 : 0.14);
    main.x = W * 0.5; main.y = H * 0.5; main.r = main.tr;
    blobs.filter((b) => b.kind === 'orbit').forEach((b, i) => { b.tr = s * (0.035 + i * 0.012); b.r = b.tr; });
    mx = W * 0.5; my = H * 0.5;
  };

  const toLocal = (e: PointerEvent) => {
    const r = hero.getBoundingClientRect();
    return [(e.clientX - r.left) * dpr, (r.bottom - e.clientY) * dpr] as const;
  };
  hero.addEventListener('pointermove', (e) => {
    [mx, my] = toLocal(e);
    hasPointer = true; idleT = 0;
  });
  hero.addEventListener('pointerleave', () => (hasPointer = false));
  hero.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('a, button')) return;
    const [px, py] = toLocal(e);
    mx = px; my = py; hasPointer = true; idleT = 0;
    ripples[rippleIdx] = [px, py, now];
    rippleIdx = (rippleIdx + 1) % MAX_RIPPLES;
    // Fling off droplets
    const drops = blobs.filter((b) => b.kind === 'drop');
    const n = Math.min(3, MAX_BLOBS - blobs.length + drops.length);
    for (let i = 0; i < n; i++) {
      if (blobs.length >= MAX_BLOBS) blobs.splice(blobs.findIndex((b) => b.kind === 'drop'), 1);
      const a = Math.random() * Math.PI * 2;
      const sp = (14 + Math.random() * 12) * dpr;
      blobs.push({ x: main.x, y: main.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: main.tr * 0.42, tr: main.tr * 0.42, life: 1, kind: 'drop', seed: Math.random() * 9 });
    }
    main.r = main.tr * 0.78; // squash on split
  });

  let now = 0, last = performance.now(), visible = true;
  new IntersectionObserver(([en]) => (visible = en.isIntersecting)).observe(hero);

  const bArr = new Float32Array(MAX_BLOBS * 3);
  const rArr = new Float32Array(MAX_RIPPLES * 3);

  const step = (dt: number) => {
    idleT += dt;
    // Idle: the glass drifts on a slow figure-eight until the visitor moves
    let tx = mx, ty = my;
    if (!hasPointer || idleT > 4) {
      tx = W * 0.5 + Math.sin(now * 0.45) * W * 0.22;
      ty = H * 0.5 + Math.sin(now * 0.9) * H * 0.14;
    }
    // Underdamped spring: the glass overshoots a little and wobbles like liquid
    const K = 70, C = 11;
    main.vx += ((tx - main.x) * K - main.vx * C) * dt;
    main.vy += ((ty - main.y) * K - main.vy * C) * dt;
    main.x += main.vx * dt;
    main.y += main.vy * dt;
    main.r += (main.tr - main.r) * Math.min(1, dt * 4);
    const vel = [main.vx / 60 / dpr, main.vy / 60 / dpr];

    for (const b of blobs) {
      if (b.kind === 'orbit') {
        const ang = now * (0.35 + b.seed * 0.08) + b.seed * 2.3;
        const rad = main.tr * (1.05 + Math.sin(now * 0.7 + b.seed) * 0.45);
        const ox = main.x + Math.cos(ang) * rad, oy = main.y + Math.sin(ang * 1.3) * rad * 0.8;
        b.x += (ox - b.x) * Math.min(1, dt * (1.2 + b.seed * 0.3));
        b.y += (oy - b.y) * Math.min(1, dt * (1.2 + b.seed * 0.3));
      } else if (b.kind === 'drop') {
        b.life -= dt * 0.28;
        b.vx *= Math.pow(0.05, dt); b.vy *= Math.pow(0.05, dt);
        const pull = (1 - b.life) * 3;
        b.vx += (main.x - b.x) * pull * dt * 0.08;
        b.vy += (main.y - b.y) * pull * dt * 0.08;
        b.x += b.vx * dt * 60; b.y += b.vy * dt * 60;
        b.r = b.tr * Math.max(0, Math.min(1, b.life * 1.6));
      }
    }
    for (let i = blobs.length - 1; i >= 0; i--) if (blobs[i].kind === 'drop' && blobs[i].life <= 0) blobs.splice(i, 1);
    return vel;
  };

  const draw = (vel: number[]) => {
    blobs.forEach((b, i) => { bArr[i * 3] = b.x; bArr[i * 3 + 1] = b.y; bArr[i * 3 + 2] = b.r; });
    ripples.forEach((r, i) => { rArr[i * 3] = r[0]; rArr[i * 3 + 1] = r[1]; rArr[i * 3 + 2] = r[2]; });
    gl.uniform2f(u.res, W, H);
    gl.uniform1f(u.time, now);
    gl.uniform1f(u.dpr, dpr);
    gl.uniform3fv(u.b, bArr);
    gl.uniform1i(u.n, blobs.length);
    gl.uniform2f(u.vel, vel[0], vel[1]);
    gl.uniform3fv(u.r, rArr);
    gl.uniform2f(u.m, hasPointer ? mx : main.x, hasPointer ? my : main.y);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  const start = () => {
    resize();
    place();
    if (reduced) {
      // One still frame: the glass sits over the name, no motion.
      blobs.filter((b) => b.kind === 'orbit').forEach((b, i) => { b.x = main.x + (i - 1.5) * main.tr * 0.9; b.y = main.y - main.tr * (1.1 + (i % 2) * 0.3); });
      draw([0, 0]);
      addEventListener('resize', () => { resize(); place(); draw([0, 0]); });
      return;
    }
    let rt = 0;
    addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(() => { resize(); place(); }, 150); });
    const loop = (t: number) => {
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      if (visible && !document.hidden) {
        now += dt;
        draw(step(dt));
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };

  // Draw the name with the real fonts, not a fallback.
  Promise.all([
    document.fonts.load('400 100px Inter'),
    document.fonts.load('italic 400 40px "Instrument Serif"'),
    document.fonts.load('400 11px "JetBrains Mono"'),
  ]).catch(() => {}).finally(start);

  gl.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); hero.classList.remove('gl'); canvas.remove(); });
  return true;
}
