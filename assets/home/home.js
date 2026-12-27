(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#161618', ACCENT = '#b8480f', TAU = Math.PI * 2;

  // Seeded so every visit looks the same.
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const r = rng(11);

  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  let W, H, narrow, N, dots, stars, box;
  let mouse = null, shape = null, lastY = scrollY, warp = 0;

  // Pre-rendered digits are much cheaper than fillText for every particle.
  const sprite = (ch, color) => {
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d');
    x.fillStyle = color; x.font = '28px ui-monospace,monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(ch, 16, 17);
    return c;
  };
  const glyphs = [[sprite('0', INK), sprite('1', INK)], [sprite('0', ACCENT), sprite('1', ACCENT)]];

  // 3D rotation (spin about y, tilt about x) with a depth value in 0..1.
  const rotate = (x, y, z, spin, tilt) => {
    const c = Math.cos(spin), s = Math.sin(spin), x1 = x * c - z * s, z1 = x * s + z * c;
    const tc = Math.cos(tilt), ts = Math.sin(tilt);
    return [x1, y * tc - z1 * ts, (y * ts + z1 * tc + 1) / 2];
  };

  // Each shape maps particle i at time t to [x, y, alpha, size, hot] in units of the stage radius.
  const shapes = {
    // A globe of dots and digit "continents" with a tilted orbit.
    globe: (i, t) => {
      const ring = N * .22 | 0;
      if (i < ring) {
        const a = dots[i].u * TAU + t * (i ? .08 : .6), d = 1.28 + (dots[i].v - .5) * (i ? .08 : 0);
        const x = Math.cos(a) * d, y = Math.sin(a) * d * .3;
        const behind = Math.sin(a) < 0 && Math.hypot(x, y) < 1;
        return [x * .95 - y * .31, x * .31 + y * .95, behind ? 0 : .7, i ? 2 : 11, true];
      }
      const n = N - ring, k = i - ring, py = 1 - 2 * (k + .5) / n, q = Math.sqrt(1 - py * py), a = k * 2.39996;
      const px = Math.cos(a) * q, pz = Math.sin(a) * q;
      const land = Math.sin(3.1 * px + 1.7) + Math.sin(4.3 * py + 2.9 * pz) + Math.sin(3.7 * pz - 2.2 * px) > .55;
      const [x, y, d] = rotate(px, py, pz, t * .14, .35);
      return land ? [x, y, .15 + d * .8, 7 + d * 6, false] : [x, y, .08 + d * .3, 2, false];
    },

    // Publications: an open book whose pages keep turning.
    book: (i, t) => {
      const page = i % 4, cols = 18, rows = Math.ceil(N / 4 / cols), k = i / 4 | 0;
      const u = (k % cols + .5) / cols, v = (k / cols | 0) / (rows - 1) * 2 - 1;
      // Pages 0 and 1 lie still; 2 and 3 flip from right to left.
      const turn = page < 2 ? page * Math.PI : ((t * .28 + (page - 2) * .5) % 1) * Math.PI;
      const lift = Math.sin(u * Math.PI) * .1 + u * Math.sin(turn) * .12;
      const x = Math.cos(turn) * u * 1.25, z = Math.sin(turn) * u * 1.25 + lift;
      const row = k / cols | 0;
      const edge = row === 0 || row === rows - 1 || k % cols === cols - 1 || (page < 2 && k % cols === 0);
      const text = row % 3 === 1 && u > .08 && u < .9 && Math.sin(k * 12.9898) > -.8;
      // The bow of the paper is what makes it read as an open book.
      const y = v * .78 - Math.sin(u * Math.PI * .85) * .2 - z * .45 + .15;
      return [x, y, edge ? .85 : text ? .65 : .05, text && k % 7 === 0 ? 7 : 2.6, page > 1 && edge];
    },

    // Timeline: a double helix; the orange band follows your progress through it.
    helix: (i, t, progress) => {
      const strand = i % 2, k = (i / 2 | 0) / (N / 2), rung = i % 9 === 0;
      const y = k * 2.6 - 1.3, a = k * TAU * 2.2 + t * .5 + strand * Math.PI;
      const w = rung ? dots[i].u * 2 - 1 : 1;
      const [x, , d] = rotate(Math.cos(a) * .55 * w, 0, Math.sin(a) * .55 * w, 0, 0);
      const now = Math.abs(k - progress) < .05;
      return [x, y, .15 + d * .75, now ? 9 : i % 7 ? 2.2 : 8, now];
    },

    // Projects: a car on the road with AR markers floating past.
    car: (i, t) => {
      const u = dots[i].u, v = dots[i].v, part = i / N;
      const drive = still ? 0 : Math.sin(t * 7) * .006;
      if (part < .42) {
        const [x, y] = along(body, i / (N * .42));
        return [x, y + drive + (v - .5) * .015, .85, i % 6 ? 2.4 : 8, false];
      }
      if (part < .64) {
        const wheel = i % 2 ? .66 : -.66, spoke = i % 3 === 0;
        const d = spoke ? v * .24 : .24, a = spoke ? (i % 5) * TAU / 5 + t * 6 : u * TAU + t * 6;
        return [wheel + Math.cos(a) * d, .36 + Math.sin(a) * d, .8, 2.4, false];
      }
      if (part < .84) return [((u * 3.4 - t * 1.4) % 3.4 + 3.4) % 3.4 - 1.7, .63 + v * v * .3, .2 + v * .4, v > .8 ? 7 : 2, false];
      const m = i % 3, cx = ((m * 1.15 - t * .35) % 3.45 + 3.45) % 3.45 - 1.7, cy = -.78 + m * .09;
      const a = u * TAU, d = i % 4 ? .15 : v * .06;
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(0, 1 - Math.abs(cx) / 1.6), 2.4, true];
    },

    // Reviews: the total, written in dots, inside two orbits.
    number: (i, t) => {
      if (i < numberDots.length) {
        const p = numberDots[i];
        return [p[0] + Math.sin(t * 2 + i) * .006, p[1] + Math.cos(t * 2 + i) * .006, .9, i % 4 ? 3.6 : 9, false];
      }
      const second = i % 2, a = dots[i].u * TAU + t * (second ? .2 : -.14), d = 1.15 + second * .16 + dots[i].v * .05;
      const x = Math.cos(a) * d, y = Math.sin(a) * d * .42, c = second ? .9 : -.9;
      return [x * Math.cos(c * .4) - y * Math.sin(c * .4), x * Math.sin(c * .4) + y * Math.cos(c * .4), .55, 2, !second];
    }
  };

  // Car outline as a polyline, sampled evenly by length.
  const body = [[-1.15, .36], [-1.18, .08], [-.98, -.04], [-.66, -.08], [-.36, -.42], [.3, -.42], [.66, -.08], [1.1, .02], [1.2, .2], [1.16, .36],
    [.94, .36], [.86, .14], [.66, .06], [.46, .14], [.38, .36], [-.38, .36], [-.46, .14], [-.66, .06], [-.86, .14], [-.94, .36], [-1.15, .36],
    [-.98, -.04], [-.66, -.08], [.66, -.08], [.02, -.09], [.02, -.42]];
  const lengths = body.slice(1).map((p, i) => Math.hypot(p[0] - body[i][0], p[1] - body[i][1]));
  const total = lengths.reduce((a, b) => a + b);
  const along = (line, f) => {
    let d = f * total, i = 0;
    while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++];
    const k = d / lengths[i];
    return [line[i][0] + (line[i + 1][0] - line[i][0]) * k, line[i][1] + (line[i + 1][1] - line[i][1]) * k];
  };

  // Rasterise the review total and keep the filled pixels as dot targets.
  let numberDots = [];
  const sampleNumber = text => {
    const c = document.createElement('canvas'); c.width = 300; c.height = 200;
    const x = c.getContext('2d');
    x.font = 'bold 170px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 150, 108);
    const data = x.getImageData(0, 0, 300, 200).data, hits = [];
    for (let py = 0; py < 200; py += 5) for (let px = 0; px < 300; px += 5) {
      if (data[(py * 300 + px) * 4 + 3] > 128) hits.push([(px - 150) / 135, (py - 105) / 135]);
    }
    return hits.slice(0, N * .7 | 0);
  };

  const sections = [...document.querySelectorAll('[data-shape]')];
  const current = () => sections.reduce((a, s) => s.getBoundingClientRect().top < H * .55 ? s : a, sections[0]);

  // Where the shape sits: right of the text on wide screens, top or centre on phones.
  const stage = () => {
    if (!narrow) {
      const left = Math.max(24, (W - 1152) / 2) + 670;
      const space = W - left;
      return { x: left + space / 2, y: H / 2 + 20, r: Math.min(space * .37, H * .36), a: 1 };
    }
    const hero = shape === 'globe';
    return { x: W / 2, y: hero ? H * .27 : H / 2, r: W * (hero ? .3 : .38), a: hero ? 1 : .22 };
  };

  const frame = time => {
    const t = still ? 0 : time / 1000;
    const section = current();
    if (section.dataset.shape !== shape) {
      const first = shape === null;
      shape = section.dataset.shape;
      // Burst apart, then let the springs pull everything into the new shape.
      if (!still && !first) for (const d of dots) {
        const a = Math.random() * TAU, f = 4 + Math.random() * 16;
        d.vx += Math.cos(a) * f; d.vy += Math.sin(a) * f;
      }
    }
    const rect = section.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (H * .5 - rect.top) / rect.height));
    const goal = stage();
    for (const k of ['x', 'y', 'r', 'a']) box[k] = still ? goal[k] : box[k] + (goal[k] - box[k]) * .07;

    // Stars stretch into streaks while scrolling.
    warp = still ? 0 : warp * .9 + (scrollY - lastY) * .1;
    lastY = scrollY;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = INK;
    for (const s of stars) {
      const x = (s.x * W + t * s.z * 4) % W, y = ((s.y * H - scrollY * s.z * .15) % H + H) % H;
      ctx.globalAlpha = .08 + s.z * .22;
      ctx.fillRect(x, y, s.z * 2, s.z * 2 + Math.min(Math.abs(warp) * s.z * 3, 90));
    }

    for (let i = 0; i < N; i++) {
      const d = dots[i], [sx, sy, alpha, size, hot] = shapes[shape](i, t, progress);
      let tx = box.x + sx * box.r, ty = box.y + sy * box.r;
      if (mouse) {
        const dx = d.x - mouse.x, dy = d.y - mouse.y, m = Math.hypot(dx, dy);
        if (m < 90 && m > 0) { d.vx += dx / m * (90 - m) * .05; d.vy += dy / m * (90 - m) * .05; }
      }
      if (still) { d.x = tx; d.y = ty; d.alpha = alpha; }
      else {
        d.vx = (d.vx + (tx - d.x) * d.k) * .82; d.vy = (d.vy + (ty - d.y) * d.k) * .82;
        d.x += d.vx; d.y += d.vy;
        d.alpha += (alpha - d.alpha) * .08;
      }
      ctx.globalAlpha = d.alpha * box.a;
      const s = size * Math.min(1, box.r / 200 + .25);
      if (size > 6 && i) ctx.drawImage(glyphs[hot ? 1 : 0][d.ch], d.x - s / 2 - 1, d.y - s / 2 - 1, s + 3, s + 3);
      else {
        ctx.fillStyle = hot ? ACCENT : INK;
        if (size > 6) { ctx.beginPath(); ctx.arc(d.x, d.y, s / 2, 0, TAU); ctx.fill(); }
        else ctx.fillRect(d.x, d.y, s, s);
      }
    }
    ctx.globalAlpha = 1;
  };

  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; narrow = W < 1000;
    canvas.width = W * ratio; canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    N = narrow ? 900 : 1600;
    const sr = rng(7);
    stars = Array.from({ length: Math.round(W * H / 7000) }, () => ({ x: sr(), y: sr(), z: .2 + sr() * .8 }));
    // Particles start scattered and assemble on load.
    dots = Array.from({ length: N }, () => ({ x: r() * W, y: r() * H, vx: 0, vy: 0, alpha: 0, u: r(), v: r(), k: .012 + r() * .03, ch: r() < .5 ? 0 : 1 }));
    numberDots = sampleNumber(document.querySelector('[data-number]')?.dataset.number || '');
    shape = null; shape = current().dataset.shape;
    box = stage();
  };

  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth !== width) { width = innerWidth; resize(); }
    else if (innerHeight !== H) { H = innerHeight; canvas.height = H * Math.min(devicePixelRatio || 1, 2); ctx.setTransform(canvas.width / W, 0, 0, canvas.width / W, 0, 0); }
    if (still) frame(0);
  });
  addEventListener('pointermove', e => { mouse = e.pointerType === 'mouse' ? { x: e.clientX, y: e.clientY } : null; });
  document.documentElement.addEventListener('pointerleave', () => { mouse = null; });
  resize();
  if (still) { frame(0); addEventListener('scroll', () => frame(0), { passive: true }); }
  else requestAnimationFrame(function loop(time) { frame(time); requestAnimationFrame(loop); });

  // Fade sections in on scroll.
  document.documentElement.classList.add('js');
  const seen = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); seen.unobserve(e.target); }
  }));
  document.querySelectorAll('.reveal').forEach(el => seen.observe(el));

  // Timeline filter.
  const buttons = document.querySelectorAll('.filters button');
  buttons.forEach(b => b.addEventListener('click', () => {
    buttons.forEach(o => o.setAttribute('aria-pressed', o === b));
    document.querySelectorAll('.timeline li').forEach(li => {
      li.hidden = b.dataset.f !== 'all' && li.dataset.type !== b.dataset.f;
    });
  }));

  // YouTube is only contacted after a click.
  document.querySelectorAll('.yt').forEach(b => b.addEventListener('click', () => {
    const f = document.createElement('iframe');
    f.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.id)}?autoplay=1`;
    f.allow = 'autoplay; fullscreen; picture-in-picture';
    f.title = b.getAttribute('aria-label');
    b.replaceWith(f);
  }));
})();
