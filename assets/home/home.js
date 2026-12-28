(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INK = '22,22,24', ACCENT = '29,68,151', TAU = Math.PI * 2;
  const ink = a => `rgba(${INK},${a})`, accent = a => `rgba(${ACCENT},${a})`;
  const clamp = v => Math.min(1, Math.max(0, v));
  const ease = v => { v = clamp(v); return v * v * (3 - 2 * v); };

  const fit = canvas => {
    const d = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    canvas.width = w * d; canvas.height = h * d;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(d, 0, 0, d, 0, 0);
    return { ctx, w, h };
  };

  // Quiet star field with slight scroll parallax.
  const sky = document.getElementById('sky');
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const stars = Array.from({ length: 110 }, () => ({ x: rand(), y: rand(), z: .2 + rand() * .8 }));
  let s;
  const drawSky = () => {
    s.ctx.clearRect(0, 0, s.w, s.h);
    for (const p of stars) {
      s.ctx.fillStyle = ink(.05 + p.z * .14);
      s.ctx.fillRect(p.x * s.w, ((p.y * s.h - scrollY * p.z * .08) % s.h + s.h) % s.h, p.z * 1.8, p.z * 1.8);
    }
  };

  // The hero figure is drawn in a 600 x 540 coordinate space.
  const figure = document.getElementById('figure');
  let f, ctx;

  // Lines made of round dots.
  const dotted = (path, color, size = 2.4, gap = 6, offset = 0) => {
    const px = 600 / f.w; // drawing units per screen pixel: small figures keep visible, separate dots
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(size, 1.3 * px); ctx.lineCap = 'round';
    ctx.setLineDash([.01, Math.max(gap, 2.8 * px)]); ctx.lineDashOffset = offset;
    ctx.stroke(path);
    ctx.setLineDash([]);
  };
  const disc = (x, y, r, color) => { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); };
  const circle = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  const text = (t, x, y, color, size = 13, align = 'left') => {
    if (f.w < 300) return; // unreadable at phone size
    ctx.fillStyle = color; ctx.font = `500 ${Math.max(size, 10 * 600 / f.w)}px Inter,-apple-system,"Segoe UI",sans-serif`;
    ctx.textAlign = align; ctx.fillText(t, x, y);
  };

  const head = new Path2D('M172 305C170 272 122 255 112 198C102 128 150 82 214 82C276 82 312 122 312 176L314 190C318 204 334 222 338 232Q340 241 326 242L317 244Q320 256 311 261Q318 268 309 274Q314 300 290 306Q268 310 246 301C243 320 246 336 254 346');
  const back = new Path2D('M172 305C174 332 162 346 128 360C78 382 54 430 48 505');
  const chest = new Path2D('M254 346C292 362 318 392 324 442C326 466 326 486 328 505');
  const strap = new Path2D('M114 182C160 170 215 170 268 178M114 200C160 189 215 188 268 196');
  const visor = new Path2D('M268 168C296 160 330 162 344 174C354 186 354 208 344 218C334 226 320 220 308 220C292 221 276 224 268 214C262 204 262 180 268 168Z');

  const person = breath => {
    ctx.save();
    ctx.translate(0, -breath * 2);
    dotted(head, ink(.8), 2.6, 5.5);
    dotted(strap, ink(.35), 2, 5);
    ctx.fillStyle = accent(.1); ctx.fill(visor);
    dotted(visor, accent(1), 3, 5);
    ctx.restore();
    // Shoulders widen very slightly with each breath.
    ctx.save();
    ctx.translate(200, 505); ctx.scale(1 + breath * .012, 1 + breath * .018); ctx.translate(-200, -505);
    dotted(back, ink(.8), 2.6, 5.5);
    dotted(chest, ink(.8), 2.6, 5.5);
    ctx.restore();
  };

  // A hand reaching out; `pinch` moves thumb and index finger together.
  const hand = pinch => {
    const open = (1 - pinch) * 17;
    const p = new Path2D();
    p.moveTo(318, 492); p.bezierCurveTo(350, 478, 372, 452, 398, 428);          // forearm, lower edge
    p.moveTo(312, 444); p.bezierCurveTo(338, 438, 362, 414, 384, 400);          // forearm, upper edge
    p.bezierCurveTo(402, 374, 428, 356 - open, 462, 374 - open + pinch * 3);    // index finger
    p.moveTo(398, 428); p.bezierCurveTo(424, 424, 448, 410 + open, 462, 380 + open - pinch * 3); // thumb
    p.moveTo(408, 379); p.bezierCurveTo(436, 372, 448, 386, 438, 396);          // curled fingers
    p.moveTo(414, 396); p.bezierCurveTo(436, 394, 440, 408, 426, 414);
    dotted(p, ink(.8), 2.6, 5.5);
  };

  const targets = [{ x: 468, y: 92, r: 26 }, { x: 538, y: 214, r: 31 }, { x: 440, y: 284, r: 22 }];
  const STEP = 2.8;

  const selecting = (t, alpha) => {
    ctx.globalAlpha = alpha;
    const i = Math.floor(t / STEP) % 3, k = t % STEP;
    const from = targets[(i + 2) % 3], to = targets[i], m = ease(k / .8);
    const gx = from.x + (to.x - from.x) * m, gy = from.y + (to.y - from.y) * m;
    const pinch = ease((k - 1.15) / .3) * (1 - ease((k - 2.1) / .4));
    const chosen = ease((k - 1.4) / .25) * (1 - ease((k - 2.4) / .4));

    for (const [j, o] of targets.entries()) {
      const on = j === i ? chosen : 0, y = o.y + Math.sin(t * .8 + j * 2) * 3;
      disc(o.x, y, o.r, on ? accent(on * .18) : ink(.03));
      dotted(circle(o.x, y, o.r), on > .5 ? accent(.9) : ink(.45), 2.4, 6, -t * 4);
      disc(o.x, y, 4 + on * 3, on > .5 ? accent(1) : ink(.55));
    }
    const gaze = new Path2D(); gaze.moveTo(354, 194); gaze.lineTo(gx, gy);
    dotted(gaze, accent(.55), 2, 9, -t * 26);
    // Cursor closes in while the eyes rest on a target.
    const dwell = ease((k - .7) / .5);
    ctx.lineWidth = 1.5; ctx.strokeStyle = accent(.9);
    ctx.beginPath(); ctx.arc(gx, gy, to.r + 16 - dwell * 9, 0, TAU); ctx.stroke();
    // Ripples from the pinch and from the selected target.
    const ripple = (k - 1.4) / .9;
    if (ripple > 0 && ripple < 1) {
      dotted(circle(gx, gy, to.r + ripple * 34), accent(1 - ripple), 2.4, 7);
      dotted(circle(462, 377, 8 + ripple * 24), accent(1 - ripple), 2.2, 6);
    }
    hand(pinch);
    text('Gaze + pinch selection', 420, 526, ink(.6 * alpha), 14, 'center');
    ctx.globalAlpha = 1;
  };

  // Signals: where each is measured on the body, its row, and its waveform.
  const pulse = x => { const p = ((x % 1) + 1) % 1; return Math.exp(-(((p - .5) * 22) ** 2)) - .25 * Math.exp(-(((p - .58) * 30) ** 2)); };
  const signals = [
    { name: 'EEG', from: [186, 88], y: 52, wave: x => Math.sin(x * 31) * 5 + Math.sin(x * 67) * 3 + Math.sin(x * 13) * 4 },
    { name: 'Eye tracking', from: [332, 186], y: 138, hot: true, wave: x => (Math.floor(Math.sin(x * 7) * 2.2 + Math.sin(x * 2.3) * 2) / 4) * 16 },
    { name: 'Head motion', from: [214, 104], y: 224, wave: x => (Math.sin(x * 5) + Math.sin(x * 8.3) * .5) * 11 },
    { name: 'Heart rate', from: [268, 402], y: 324, hot: true, wave: x => -pulse(x * 1.3) * 30 },
    { name: 'Skin conductance', from: [298, 470], y: 424, wave: x => (Math.sin(x * 2.1) + Math.sin(x * 3.7) * .4) * 12 }
  ];

  const sensing = (t, alpha) => {
    ctx.globalAlpha = alpha;
    for (let j = 0; j < 3; j++) {
      const k = (t * .35 + j / 3) % 1, arc = new Path2D();
      arc.arc(214, 190, 118 + k * 52, Math.PI * .75, Math.PI * 1.6);
      dotted(arc, ink(.35 * (1 - k)), 2, 8);
    }
    signals.forEach((g, j) => {
      const [x, y] = g.from, color = g.hot ? accent : ink;
      const lead = new Path2D(); lead.moveTo(x, y); lead.bezierCurveTo(x + 50, y, 350, g.y, 388, g.y);
      dotted(lead, color(.3), 1.8, 7, -t * 18);
      disc(x, y, 4.5, color(1));
      dotted(circle(x, y, 9 + ((t * .7 + j * .25) % 1) * 9), color(1 - ((t * .7 + j * .25) % 1)), 1.8, 5);
      const line = new Path2D();
      for (let px = 0; px <= 192; px += 2) {
        const v = g.y + g.wave((px / 192) + t * .22 + j);
        px ? line.lineTo(392 + px, v) : line.moveTo(392 + px, v);
      }
      dotted(line, color(.85), 2.2, 4);
      text(g.name, 392, g.y - 30, ink(.55 * alpha));
    });
    text('Multimodal sensing', 420, 526, ink(.6 * alpha), 14, 'center');
    ctx.globalAlpha = 1;
  };

  // The two scenes take turns; the person stays.
  const SELECT = STEP * 3, SENSE = 8, FADE = .7;
  const drawFigure = t => {
    ctx = f.ctx;
    ctx.clearRect(0, 0, f.w, f.h);
    ctx.save();
    const k = Math.min(f.w / 600, f.h / 540);
    ctx.translate((f.w - 600 * k) / 2, (f.h - 540 * k) / 2); ctx.scale(k, k);
    person(Math.sin(t * 1.3));
    const c = t % (SELECT + SENSE);
    if (c < SELECT) selecting(c, ease(c / FADE) * ease((SELECT - c) / FADE));
    else sensing(c - SELECT, ease((c - SELECT) / FADE) * ease((SELECT + SENSE - c) / FADE));
    ctx.restore();
  };

  // Animate only while the figure is on screen.
  let visible = true;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(figure);
  const resize = () => { s = fit(sky); f = fit(figure); drawSky(); drawFigure(still ? 1.9 : performance.now() / 1000); };
  addEventListener('resize', resize);
  addEventListener('scroll', drawSky, { passive: true });
  resize();
  if (!still) requestAnimationFrame(function loop(time) { if (visible) drawFigure(time / 1000); requestAnimationFrame(loop); });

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

  // Phone menu, and a mark on the link of the section being read.
  const menu = document.querySelector('.menu'), links = [...document.querySelectorAll('.nav nav a')];
  const setMenu = open => menu.setAttribute('aria-expanded', open);
  menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e => { if (e.target.closest('.nav a') || !e.target.closest('.nav')) setMenu(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { setMenu(false); menu.focus(); } });
  const spy = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.setAttribute('aria-current', a.hash === '#' + e.target.id ? 'location' : 'false'));
  }), { rootMargin: '-30% 0px -69% 0px' });
  document.querySelectorAll('main > section').forEach(s => spy.observe(s));

  // A playing video opens its row up, so the player is large enough to watch.
  document.querySelectorAll('.pub video').forEach(v => v.addEventListener('play', () => v.closest('.pub').classList.add('playing')));

  // Everything that leaves the page opens in a new tab; section links and the email link do not.
  document.querySelectorAll('main a[href]:not([href^="#"]):not([href^="mailto:"])').forEach(a => { a.target = '_blank'; a.relList.add('noopener'); });

  // Back to the small row: pause a local video, or swap the YouTube player for its thumbnail.
  document.querySelectorAll('.min').forEach(m => {
    const pub = m.closest('.pub'), video = pub.querySelector('video'), yt = pub.querySelector('.yt');
    m.addEventListener('click', () => {
      video?.pause();
      pub.querySelector('iframe')?.replaceWith(yt);
      pub.classList.remove('playing');
      (video || yt).focus({ preventScroll: true });
      pub.scrollIntoView({ block: 'nearest' });
    });
  });

  // YouTube is only contacted after a click; the row then opens up for the player.
  document.querySelectorAll('.yt').forEach(b => b.addEventListener('click', () => {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.id)}?autoplay=1`;
    frame.allow = 'autoplay; fullscreen; picture-in-picture';
    frame.title = b.getAttribute('aria-label');
    b.closest('.pub')?.classList.add('playing');
    b.replaceWith(frame);
  }));
})();
