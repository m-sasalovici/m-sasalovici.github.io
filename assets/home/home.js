(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '22,22,24', ACCENT = '184,72,15';
  const TAU = Math.PI * 2;

  // Seeded so every visit (and every paper thumbnail) looks the same.
  const rng = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const fit = canvas => {
    const d = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * d; canvas.height = h * d;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx, w, h };
  };

  // Run draw(t) only while the canvas is on screen.
  const animate = (canvas, draw) => {
    let id = 0;
    const loop = t => { draw(t / 1000); id = requestAnimationFrame(loop); };
    new IntersectionObserver(([e]) => {
      cancelAnimationFrame(id);
      if (e.isIntersecting && !still) id = requestAnimationFrame(loop);
    }).observe(canvas);
  };

  // Background star field with gentle drift and scroll parallax.
  const sky = document.getElementById('sky');
  let s, stars;
  const drawSky = t => {
    s.ctx.clearRect(0, 0, s.w, s.h);
    for (const p of stars) {
      const x = (p.x * s.w + t * p.z * 4) % s.w;
      const y = ((p.y * s.h - scrollY * p.z * .15) % s.h + s.h) % s.h;
      s.ctx.fillStyle = `rgba(${INK},${.08 + p.z * .22})`;
      s.ctx.fillRect(x, y, p.z * 2, p.z * 2);
    }
  };
  const setupSky = () => {
    s = fit(sky);
    const r = rng(7);
    stars = Array.from({ length: Math.round(s.w * s.h / 6000) }, () => ({ x: r(), y: r(), z: .2 + r() * .8 }));
    drawSky(0);
  };
  animate(sky, drawSky);

  // Hero: a globe of dots, zeros and ones that assembles from scatter.
  const globe = document.getElementById('globe');
  const r = rng(11);
  const N = 1100;
  const points = Array.from({ length: N }, (_, i) => {
    const y = 1 - 2 * (i + .5) / N, q = Math.sqrt(1 - y * y), a = i * 2.39996;
    const x = Math.cos(a) * q, z = Math.sin(a) * q;
    // Smooth pseudo-noise clusters the digits into "continents".
    const land = Math.sin(3.1 * x + 1.7) + Math.sin(4.3 * y + 2.9 * z) + Math.sin(3.7 * z - 2.2 * x) > .55;
    return { x, y, z, land, ch: r() < .5 ? '0' : '1', sx: (r() - .5) * 3, sy: (r() - .5) * 3 };
  });
  const ring = Array.from({ length: 420 }, () => ({ a: r() * TAU, d: 1.28 + (r() - .5) * .07 }));
  let g, mouse = null, start = null;
  const drawGlobe = t => {
    start ??= t;
    const k = still ? 1 : Math.min((t - start) / 2.4, 1), ease = 1 - (1 - k) ** 3;
    const { ctx, w, h } = g, R = w * .36, spin = t * .12;
    const c = Math.cos(spin), sn = Math.sin(spin), tc = Math.cos(.35), ts = Math.sin(.35);
    ctx.clearRect(0, 0, w, h);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const p of points) {
      const x = p.x * c - p.z * sn, z0 = p.x * sn + p.z * c;
      const y = p.y * tc - z0 * ts, z = p.y * ts + z0 * tc;
      let px = w / 2 + (x * ease + p.sx * (1 - ease)) * R;
      let py = h / 2 + (y * ease + p.sy * (1 - ease)) * R;
      if (mouse) {
        const dx = px - mouse.x, dy = py - mouse.y, d = Math.hypot(dx, dy);
        if (d < 70 && d > 0) { px += dx / d * (70 - d) * .35; py += dy / d * (70 - d) * .35; }
      }
      const depth = (z + 1) / 2;
      ctx.fillStyle = `rgba(${INK},${(p.land ? .15 + depth * .8 : .06 + depth * .25)})`;
      if (p.land) {
        ctx.font = `${7 + depth * 5}px ui-monospace,monospace`;
        ctx.fillText(p.ch, px, py);
      } else ctx.fillRect(px, py, 1.6, 1.6);
    }
    // Tilted orbit with one bright traveller.
    const orbit = (a, d) => {
      const x = Math.cos(a) * d * R, y = Math.sin(a) * d * R * .3;
      return [w / 2 + x * .95 - y * .31, h / 2 + x * .31 + y * .95];
    };
    ctx.fillStyle = `rgba(${ACCENT},${.55 * ease})`;
    for (const p of ring) {
      const a = p.a + t * .05;
      // Hide the part of the orbit that passes behind the globe.
      const [x, y] = orbit(a, p.d);
      if (Math.sin(a) > 0 || Math.hypot(x - w / 2, y - h / 2) > R) ctx.fillRect(x, y, 1.7, 1.7);
    }
    const [x, y] = orbit(t * .5 + 1, 1.28);
    ctx.fillStyle = `rgb(${ACCENT})`;
    ctx.beginPath(); ctx.arc(x, y, 5, 0, TAU); ctx.fill();
  };
  globe.addEventListener('pointermove', e => { mouse = { x: e.offsetX, y: e.offsetY }; });
  globe.addEventListener('pointerleave', () => { mouse = null; });
  const setupGlobe = () => { g = fit(globe); drawGlobe(still ? 0 : performance.now() / 1000); };
  animate(globe, drawGlobe);

  // Placeholder art for papers without media: dots circling on seeded orbits.
  const arts = [...document.querySelectorAll('canvas.art')].map(canvas => {
    const r = rng(+canvas.dataset.seed * 997);
    const tilt = r() * 2 - 1, flat = .25 + r() * .45;
    const dots = Array.from({ length: 320 }, (_, i) => ({ a: r() * TAU, d: .15 + (i % 4) * .2 + r() * .05, hot: i % 4 === +canvas.dataset.seed % 4 }));
    let c;
    const draw = t => {
      const { ctx, w, h } = c;
      ctx.clearRect(0, 0, w, h);
      for (const p of dots) {
        const a = p.a + t * .15 / p.d;
        const x = Math.cos(a) * p.d * w * .55, y = Math.sin(a) * p.d * w * .55 * flat;
        ctx.fillStyle = p.hot ? `rgba(${ACCENT},.8)` : `rgba(${INK},.5)`;
        ctx.fillRect(w / 2 + x * Math.cos(tilt * .5) - y * Math.sin(tilt * .5), h / 2 + x * Math.sin(tilt * .5) + y * Math.cos(tilt * .5), 1.8, 1.8);
      }
    };
    animate(canvas, draw);
    return () => { c = fit(canvas); draw(still ? 0 : performance.now() / 1000); };
  });

  const resize = () => { setupSky(); setupGlobe(); arts.forEach(f => f()); };
  let width = innerWidth;
  addEventListener('resize', () => { if (innerWidth !== width) { width = innerWidth; resize(); } });
  resize();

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
