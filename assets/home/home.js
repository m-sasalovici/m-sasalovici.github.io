(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '#161618', ACCENT = '#b8480f', TAU = Math.PI * 2;

  // Seeded so every visit looks the same.
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const r = rng(11);

  const canvas = document.getElementById('sky');
  const ctx = canvas.getContext('2d');
  let W, H, narrow, N, dots, stars;
  let shape = null, fade = 0;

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
    // Hero: a passenger wearing an AR headset, breathing, with markers in view.
    passenger: (i, t) => {
      const breath = still ? 0 : Math.sin(t * 1.4);
      if (i < figure.length) {
        const p = figure[i];
        // The chest swells and the head rises a little with each breath.
        const chest = Math.max(0, 1 - Math.hypot(p.x + .3, p.y - .45) / .65);
        const lift = -.022 * breath * Math.min(1, Math.max(0, (.9 - p.y) / .7));
        const x = p.x + (p.x + .42) * chest * .07 * breath;
        if (p.gear) return [x, p.y + lift, .95, 2.6, true];
        return [x, p.y + lift, p.edge ? .8 : .28, p.digit ? 7 : p.edge ? 2.4 : 1.8, false];
      }
      const k = i - figure.length, m = k % 3, u = dots[i].u * TAU, v = dots[i].v;
      const cx = [.72, 1.02, .8][m], cy = [-.72, -.36, -.02][m] + (still ? 0 : Math.sin(t * .7 + m * 2) * .025);
      if (k < 150) {
        const d = k % 3 ? [.11, .09, .075][m] : v * .035;
        return [cx + Math.cos(u) * d, cy + Math.sin(u) * d, .75, 2, true];
      }
      // A faint line of sight from the headset to each marker.
      if (k < 210) return [.2 + (cx - .34) * v, -.45 + (cy + .45) * v, .3 * v, 1.6, true];
      return [0, 0, 0, 1, false];
    },

    // Publications: an open book whose pages keep turning.
    book: (i, t) => {
      const page = i % 4, cols = 18, rows = Math.ceil(N / 4 / cols), k = i / 4 | 0;
      const u = (k % cols + .5) / cols, v = (k / cols | 0) / (rows - 1) * 2 - 1;
      // Pages 0 and 1 lie still; 2 and 3 flip from right to left.
      const turn = page < 2 ? page * Math.PI : ((t * .08 + (page - 2) * .5) % 1) * Math.PI;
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
      const y = k * 2.6 - 1.3, a = k * TAU * 2.2 + t * .15 + strand * Math.PI;
      const w = rung ? dots[i].u * 2 - 1 : 1;
      const [x, , d] = rotate(Math.cos(a) * .55 * w, 0, Math.sin(a) * .55 * w, 0, 0);
      const now = Math.abs(k - progress) < .05;
      return [x, y, .15 + d * .75, now ? 9 : i % 7 ? 2.2 : 8, now];
    },

    // Projects: a car on the road with AR markers floating past.
    car: (i, t) => {
      const u = dots[i].u, v = dots[i].v, part = i / N;
      const drive = still ? 0 : Math.sin(t * 2) * .004;
      if (part < .42) {
        const [x, y] = along(body, i / (N * .42));
        return [x, y + drive + (v - .5) * .015, .85, i % 6 ? 2.4 : 8, false];
      }
      if (part < .64) {
        const wheel = i % 2 ? .66 : -.66, spoke = i % 3 === 0;
        const d = spoke ? v * .24 : .24, a = spoke ? (i % 5) * TAU / 5 + t * 1.5 : u * TAU + t * 1.5;
        return [wheel + Math.cos(a) * d, .36 + Math.sin(a) * d, .8, 2.4, false];
      }
      if (part < .84) return [((u * 3.4 - t * .3) % 3.4 + 3.4) % 3.4 - 1.7, .63 + v * v * .3, .2 + v * .4, v > .8 ? 7 : 2, false];
      const m = i % 3, cx = ((m * 1.15 - t * .1) % 3.45 + 3.45) % 3.45 - 1.7, cy = -.78 + m * .09;
      const a = u * TAU, d = i % 4 ? .15 : v * .06;
      return [cx + Math.cos(a) * d, cy + Math.sin(a) * d, Math.max(0, 1 - Math.abs(cx) / 1.6), 2.4, true];
    },

    // Reviews: the total, written in dots, inside two orbits.
    number: (i, t) => {
      if (i < numberDots.length) {
        const p = numberDots[i];
        return [p[0] + Math.sin(t * .6 + i) * .004, p[1] + Math.cos(t * .6 + i) * .004, .9, i % 4 ? 3.6 : 9, false];
      }
      const second = i % 2, a = dots[i].u * TAU + t * (second ? .05 : -.035), d = 1.15 + second * .16 + dots[i].v * .05;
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

  // Draw a seated passenger in profile on a hidden canvas and turn it into dot targets.
  const figure = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 240;
    const x = c.getContext('2d');
    x.setTransform(100, 0, 0, 100, 120, 120);
    const path = (color, d) => { x.fillStyle = color; x.fill(new Path2D(d)); };
    // Seat back, then head and body facing right.
    path('#0f0', 'M-.98 -.2 Q-.82 -.32 -.74 -.16 L-.5 1.1 L-.76 1.1 Z');
    path('#000', 'M-.2 -.86 C.12 -.86 .28 -.66 .27 -.46 L.36 -.28 Q.36 -.24 .28 -.23 L.27 -.1 Q.25 0 .1 -.02 L0 -.03 L.03 .14 C.3 .22 .4 .48 .34 .72 L.72 .8 Q.86 .84 .84 .96 L.8 1.1 L-.55 1.1 C-.68 .7 -.66 .28 -.34 .13 L-.32 -.1 C-.5 -.2 -.58 -.4 -.54 -.56 C-.5 -.76 -.38 -.86 -.2 -.86 Z');
    // Headset: visor over the eyes and its strap.
    path('#f00', 'M.06 -.6 L.33 -.59 Q.4 -.57 .4 -.48 L.39 -.39 Q.37 -.33 .28 -.34 L.07 -.36 Z');
    path('#f00', 'M-.54 -.57 L.08 -.56 L.08 -.47 L-.55 -.48 Z');
    const data = x.getImageData(0, 0, 240, 240).data;
    const at = (px, py) => {
      const o = (py * 240 + px) * 4;
      return data[o + 3] < 128 ? 0 : data[o] > 128 ? 2 : data[o + 1] > 128 ? 3 : 1;
    };
    const out = [], fr = rng(5);
    for (let py = 4; py < 236; py += 3) for (let px = 4; px < 236; px += 3) {
      const v = at(px, py);
      if (!v) continue;
      const edge = at(px - 3, py) !== v || at(px + 3, py) !== v || at(px, py - 3) !== v || at(px, py + 3) !== v;
      if (v === 1 && !edge && fr() > .4) continue;
      if (v === 3 && fr() > .35) continue;
      out.push({ x: (px - 120) / 100, y: (py - 120) / 100, edge, gear: v === 2, digit: v === 1 && !edge && fr() > .82 });
    }
    return out;
  })();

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
    const hero = shape === 'passenger';
    if (narrow) return { x: W / 2, y: H * .27, r: Math.min(W * .34, H * .19), a: hero ? 1 : 0 };
    const left = Math.max(24, (W - 1152) / 2) + 670;
    const space = W - left;
    return hero
      ? { x: left + space / 2, y: H / 2 + 20, r: Math.min(space * .34, H * .3), a: 1 }
      : { x: left + space / 2, y: H * .5, r: Math.min(space * .2, 110), a: .45 };
  };

  const frame = time => {
    const t = still ? 0 : time / 1000;
    const section = current();
    // Fade the old shape out, swap, fade the new one in. Nothing flies across the page.
    const changing = section.dataset.shape !== shape;
    fade = still ? 1 : changing ? fade - .06 : Math.min(1, fade + .03);
    const swap = changing && (still || fade <= 0);
    if (swap) { shape = section.dataset.shape; fade = still ? 1 : 0; }
    const rect = section.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, (H * .5 - rect.top) / rect.height));
    const box = stage();

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = INK;
    for (const s of stars) {
      ctx.globalAlpha = .05 + s.z * .14;
      ctx.fillRect(s.x * W, ((s.y * H - scrollY * s.z * .08) % H + H) % H, s.z * 1.8, s.z * 1.8);
    }

    const scale = Math.min(1, box.r / 260 + .25);
    for (let i = 0; i < N; i++) {
      const d = dots[i], [sx, sy, alpha, size, hot] = shapes[shape](i, t, progress);
      const tx = box.x + sx * box.r, ty = box.y + sy * box.r;
      if (still || swap || d.x === undefined) { d.x = tx; d.y = ty; }
      else { d.x += (tx - d.x) * .12; d.y += (ty - d.y) * .12; }
      ctx.globalAlpha = alpha * box.a * Math.max(0, fade);
      const s = size * scale;
      if (size > 6) ctx.drawImage(glyphs[hot ? 1 : 0][d.ch], d.x - s / 2 - 1, d.y - s / 2 - 1, s + 3, s + 3);
      else {
        ctx.fillStyle = hot ? ACCENT : INK;
        ctx.fillRect(d.x, d.y, s, s);
      }
    }
    ctx.globalAlpha = 1;
  };

  const resize = () => {
    const ratio = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight; narrow = W < 1000;
    canvas.width = W * ratio; canvas.height = H * ratio;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    N = 1400;
    const sr = rng(7);
    stars = Array.from({ length: Math.round(W * H / 14000) }, () => ({ x: sr(), y: sr(), z: .2 + sr() * .8 }));
    // The figure needs one dot per sample point, plus its markers.
    N = Math.max(N, figure.length + 210);
    dots = Array.from({ length: N }, () => ({ u: r(), v: r(), ch: r() < .5 ? 0 : 1 }));
    numberDots = sampleNumber(document.querySelector('[data-number]')?.dataset.number || '');
    shape = current().dataset.shape;
  };

  let width = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth !== width) { width = innerWidth; resize(); }
    else if (innerHeight !== H) { H = innerHeight; canvas.height = H * Math.min(devicePixelRatio || 1, 2); ctx.setTransform(canvas.width / W, 0, 0, canvas.width / W, 0, 0); }
    if (still) frame(0);
  });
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
