// Scroll reveals
const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach((el) => io.observe(el));

// Videos: use media/<name>.mp4 (or .webm / .mov) if it exists, play only while on screen.
// iPhone Safari loads nothing past the metadata until play() and never fires loadeddata before that, so
// the file is found with a HEAD request, play() is what starts the loading, and the poster (media/posters/)
// stands in until the first frame. If autoplay is refused (Low Power Mode), the poster stays and a tap plays.
const EXT = ['mp4', 'webm', 'mov'];
const findClip = async (name) => {
  for (const e of EXT) { const u = `media/${name}.${e}`; try { if ((await fetch(u, { method: 'HEAD' })).ok) return u; } catch {} }
  return null;
};
const clips = new Set();
document.querySelectorAll('video[data-clip]').forEach(async (v) => {
  const src = await findClip(v.dataset.clip);
  if (!src) { const f = v.closest('[data-optional]'); if (f) f.hidden = true; return; }
  const show = () => v.classList.add('ok');
  // a portrait phone frame takes the clip's own shape, so nothing is cropped
  const screen = v.closest('.phone:not(.land) .screen');
  v.addEventListener('loadedmetadata', () => { v._ready = true; if (v.poster) show(); if (screen && v.videoWidth) screen.style.setProperty('--ar', `${v.videoWidth} / ${v.videoHeight}`); });
  v.addEventListener('loadeddata', show); v.addEventListener('playing', show);
  v._on = false; v._blocked = false;
  v._start = () => v.play().then(() => { v._blocked = false; if (!v._on) v.pause(); }).catch(() => { v._blocked = true; if (v.poster) show(); });
  if (!v.closest('.cine')) v.addEventListener('click', () => { if (v.paused) v._start(); });
  v.src = src; clips.add(v);
  new IntersectionObserver((es) => es.forEach((e) => { v._on = e.isIntersecting; v._on ? v._start() : v.pause(); }), { threshold: 0.3 }).observe(v);
});
// Low Power Mode on iPhone refuses every autoplay, muted or not, until the person taps the page. A play()
// inside a tap unlocks that video for good, so the first tap anywhere unlocks them all: the ones on screen
// keep playing, the rest pause again at once and start by themselves when scrolled to.
const unlock = () => {
  const stuck = [...clips].filter((v) => v._blocked);
  if (!stuck.length) return;
  stuck.forEach((v) => v._start());
  removeEventListener('touchend', unlock, true); removeEventListener('click', unlock, true);
};
addEventListener('touchend', unlock, true); addEventListener('click', unlock, true);

// A step list beside a clip (data-clip-steps="<clip>", each step's start in seconds in data-t): the step the
// clip is showing lights up, and tapping a step plays the clip from there.
document.querySelectorAll('[data-clip-steps]').forEach((ol) => {
  const v = document.querySelector(`video[data-clip="${ol.dataset.clipSteps}"]`), steps = [...ol.querySelectorAll('li[data-t]')];
  if (!v || !steps.length) return;
  const T = steps.map((li) => +li.dataset.t);
  let cur = -1;
  const sync = () => {
    let k = 0; for (let i = 0; i < T.length; i++) if (v.currentTime >= T[i]) k = i;
    if (k !== cur) { steps[cur]?.classList.remove('on'); steps[k].classList.add('on'); cur = k; }
  };
  // timeupdate comes only a few times a second: follow the frames while it plays
  const tick = () => { sync(); if (!v.paused) requestAnimationFrame(tick); };
  v.addEventListener('play', () => requestAnimationFrame(tick));
  v.addEventListener('timeupdate', sync);
  v.addEventListener('loadeddata', () => {
    ol.classList.add('live');
    steps.forEach((li, i) => {
      li.tabIndex = 0;
      const go = () => { v.currentTime = T[i]; sync(); v.play().catch(() => {}); };
      li.addEventListener('click', go);
      li.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }, { once: true });
});

// Gentle 3D tilt on frames following the pointer
if (matchMedia('(pointer: fine)').matches) document.querySelectorAll('[data-tilt]').forEach((el) => {
  el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5; el.style.transform = `perspective(900px) rotateY(${x * 12}deg) rotateX(${-y * 10}deg)`; });
  el.addEventListener('pointerleave', () => { el.style.transform = ''; });
});

// Animated water background: layered sine waves that drift with scroll
const cv = document.getElementById('waves'), cx = cv.getContext('2d');
let W, H, t = 0;
const fit = () => { const d = Math.min(devicePixelRatio || 1, 2); W = cv.width = innerWidth * d; H = cv.height = innerHeight * d; };
addEventListener('resize', fit); fit();
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
function draw() {
  t += 0.006; cx.clearRect(0, 0, W, H);
  const g = cx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b1a1f'); g.addColorStop(1, '#0e2e36'); cx.fillStyle = g; cx.fillRect(0, 0, W, H);
  const sy = scrollY / (document.body.scrollHeight - innerHeight || 1);
  for (let k = 0; k < 5; k++) {
    cx.beginPath(); const base = H * (0.55 + k * 0.1 - sy * 0.18);
    for (let x = 0; x <= W; x += 12) { const y = base + Math.sin(x * 0.0035 + t * (1 + k * 0.3) + k) * H * 0.02 + Math.sin(x * 0.011 - t * 1.4 + k * 2) * H * 0.008; x ? cx.lineTo(x, y) : cx.moveTo(x, y); }
    cx.lineTo(W, H); cx.lineTo(0, H); cx.closePath(); cx.fillStyle = `rgba(42,157,143,${0.05 + k * 0.025})`; cx.fill();
  }
  if (!still) requestAnimationFrame(draw);
}
draw();

// Real-catch scenes: click to watch large with sound
const lb = document.querySelector('.lb'), lv = lb.querySelector('video');
const closeLb = () => { lb.hidden = true; lv.pause(); lv.removeAttribute('src'); };
document.querySelectorAll('.scene .cine').forEach((c) => c.addEventListener('click', () => {
  const v = c.querySelector('video'); if (!v._ready) return;
  lv.src = v.currentSrc || v.src; lv.muted = false; lb.hidden = false; lv.play().catch(() => { lv.muted = true; lv.play(); });
}));
lb.addEventListener('click', (e) => { if (e.target === lb || e.target.classList.contains('x')) closeLb(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') closeLb(); });

// Donations: put your link here (Ko-fi, Buy Me a Coffee, GitHub Sponsors, PayPal.me...). Leave all empty and the Support block stays hidden.
const DONATE = { url: "https://ko-fi.com/photodesignch", coffee: "", beer: "" };
(() => {
  const links = { coffee: DONATE.coffee || DONATE.url, beer: DONATE.beer || DONATE.url };
  if (!links.coffee && !links.beer) return;
  document.querySelectorAll('[data-donate-link]').forEach((a) => { const href = links[a.dataset.donateLink]; if (href) a.href = href; else a.hidden = true; });
  document.querySelectorAll('[data-donate], [data-donate-foot]').forEach((el) => { el.hidden = false; });
})();

// "Email me": the address is never in the page or readable in this file, so address harvesters find nothing.
// It is decoded only when a person presses the button; then the mail app opens and the address shows below
// the buttons for anyone without one. To change it, see "Links" in README.md.
const MAIL = '6770766e74787864717e7478745d7075787377327e7875';
document.querySelectorAll('[data-mail]').forEach((b) => b.addEventListener('click', (e) => {
  if (!e.isTrusted) return;
  const to = MAIL.match(/../g).map((h, i) => String.fromCharCode(parseInt(h, 16) ^ (23 + i % 7))).join('');
  const href = `mailto:${to}?subject=${encodeURIComponent('Riffle & Reef full version')}&body=${encodeURIComponent('Hi, I donated and would like the full version.\n\nName on the donation: ')}`;
  const line = b.closest('.support').querySelector('[data-mail-to]'), a = document.createElement('a');
  a.href = href; a.textContent = to;
  line.replaceChildren('If your mail app didn’t open, write to ', a, '.'); line.hidden = false;
  location.href = href;
}));

// ── Hero: a catch at Lake Toya, rendered frame by frame from the game. The fish is reeled in and held up,
// a viewfinder finds it, the shutter fires, and the frozen moment lifts out of the scene as an instant print
// with the catch written on its border in marker. Frame geometry below is in pixels of the rendered video.
(() => {
  const hero = document.getElementById('hero');
  if (!hero) return;
  const CUTS = {
    wide: { src: 'media/hero/catch-wide.mp4', poster: 'media/hero/first-wide.jpg', w: 1920, h: 960, snap: 3.6, crop: [550, 110, 1230, 770], fish: [1340, 287, 264, 549], pos: [0.6, 0.45] },
    tall: { src: 'media/hero/catch-tall.mp4', poster: 'media/hero/first-tall.jpg', w: 720, h: 1440, snap: 3.6, crop: [70, 370, 650, 876], fish: [436, 590, 205, 532], pos: [0.6, 0.4] },
  };
  const C = matchMedia('(max-aspect-ratio: 1/1)').matches ? CUTS.tall : CUTS.wide;
  const film = hero.querySelector('.film'), vid = hero.querySelector('.film-v'), still = hero.querySelector('.film-still');
  const flash = hero.querySelector('.flash'), bars = [...hero.querySelectorAll('.bars i')];
  const card = hero.querySelector('.instax'), shot = card.querySelector('.shot'), photo = shot.querySelector('img');
  const ink = card.querySelector('.ink'), replay = hero.querySelector('.replay');
  film.style.setProperty('--fx', C.pos[0] * 100 + '%'); film.style.setProperty('--fy', C.pos[1] * 100 + '%');

  // the caption is written one letter at a time: each letter gets its own start and stroke time
  const said = document.createElement('span'); said.className = 'sr'; said.textContent = [...ink.children].map((l) => l.textContent).join(', ');
  let inkT = 0;
  for (const line of [...ink.children]) {
    const text = line.textContent; line.textContent = ''; line.setAttribute('aria-hidden', 'true');
    for (const ch of text) {
      const i = document.createElement('i'); i.textContent = ch;
      if (ch === ' ') inkT += 0.07;
      else {
        const d = 0.045 + Math.random() * 0.035 + (/[A-Z0-9]/.test(ch) ? 0.025 : 0);
        i.style.setProperty('--d', inkT.toFixed(3) + 's'); i.style.setProperty('--t', d.toFixed(3) + 's'); inkT += d * 0.95;
      }
      line.append(i);
    }
    inkT += 0.25;   // the pen lifts and moves on
  }
  ink.append(said);

  // where a rectangle of the video frame lands on screen (object-fit: cover at C.pos)
  const toScreen = ([x, y, w, h]) => {
    const r = film.getBoundingClientRect(), s = Math.max(r.width / C.w, r.height / C.h);
    const ox = (r.width - C.w * s) * C.pos[0], oy = (r.height - C.h * s) * C.pos[1];
    return { x: r.left + ox + x * s, y: r.top + oy + y * s, w: w * s, h: h * s, fr: r };
  };

  let timers = [], raf = 0, mode = 'idle';
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));
  const reset = () => {
    timers.forEach(clearTimeout); timers = []; cancelAnimationFrame(raf);
    for (const el of [card, photo, flash, ...bars]) el.getAnimations().forEach((a) => a.cancel());
    hero.classList.remove('is-aim', 'is-print', 'is-ink', 'is-done', 'is-still');
    still.style.transition = ''; still.style.opacity = ''; replay.hidden = true;
  };

  // the print's photo and the frozen frame must be decoded before the shutter, or the print starts
  // out as an empty grey card for a few frames
  const ready = () => { for (const im of [photo, still]) im.decode?.().catch(() => {}); };

  const aim = () => {
    ready();
    const f = toScreen(C.fish), p = 0.3;
    film.style.setProperty('--vx', f.x - f.fr.left - f.w * p + 'px'); film.style.setProperty('--vy', f.y - f.fr.top - f.h * 0.12 + 'px');
    film.style.setProperty('--vw', f.w * (1 + 2 * p) + 'px'); film.style.setProperty('--vh', f.h * 1.24 + 'px');
    hero.classList.add('is-aim');
  };

  // shutter: the letterbox blinks shut, the frame freezes, the flash fires, the print lifts out
  const snap = () => {
    if (mode === 'print') return;
    mode = 'print'; cancelAnimationFrame(raf);
    hero.classList.remove('is-aim');
    for (const b of bars) { const h = getComputedStyle(b).height; b.animate([{ height: h }, { height: '50%', offset: 0.3 }, { height: '50%', offset: 0.5 }, { height: h }], { duration: 300, easing: 'ease-in-out' }); }
    later(95, () => {
      still.style.transition = 'none'; still.style.opacity = 1; vid.pause();
      flash.animate([{ opacity: 0.95 }, { opacity: 0 }], { duration: 800, easing: 'cubic-bezier(.2,.6,.3,1)' });
    });
    later(180, toPrint);
  };

  const toPrint = () => {
    const from = toScreen(C.crop);
    hero.classList.add('is-print');
    const keep = card.style.transform; card.style.transform = 'none';
    const r = card.getBoundingClientRect(), w = shot.getBoundingClientRect();
    card.style.transform = keep;
    const s = from.w / w.width, cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const tx = from.x - cx - s * (w.left - cx), ty = from.y - cy - s * (w.top - cy);
    const shadow = getComputedStyle(card).boxShadow;
    card.animate([
      { transform: `translate(${tx}px, ${ty}px) rotate(0deg) scale(${s})`, backgroundColor: 'rgba(245,242,234,0)', boxShadow: shadow.replace(/rgba?\([^)]*\)/g, 'rgba(0,0,0,0)') },
      { offset: 0.35, backgroundColor: 'rgba(245,242,234,1)' },
      { transform: 'translate(0px, 0px) rotate(-3deg) scale(1)', backgroundColor: 'rgba(245,242,234,1)', boxShadow: shadow },
    ], { duration: 1150, easing: 'cubic-bezier(.3,0,.12,1)' });
    // fresh from the flash, the print is pale and comes up to colour as it settles
    photo.animate([{ filter: 'brightness(1.7) contrast(.7) saturate(.35)' }, { filter: 'brightness(1.12) contrast(.92) saturate(.8)', offset: 0.45 }, { filter: getComputedStyle(photo).filter }], { duration: 2600, easing: 'ease-out' });
    later(1250, () => hero.classList.add('is-ink'));
    later(1250 + inkT * 1000 + 250, () => { hero.classList.add('is-done'); replay.hidden = false; mode = 'done'; });
  };

  // no video (Low Power Mode, data saver, a stalled network): cut to the held-up fish and take the shot
  const fromStill = () => {
    if (mode !== 'film' && mode !== 'wait') return;
    mode = 'still'; cancelAnimationFrame(raf); vid.pause();
    still.style.transition = 'opacity .5s'; still.style.opacity = 1;
    later(650, aim); later(1400, snap);
  };

  let lastData = 0;
  const fed = () => { lastData = performance.now(); };
  vid.addEventListener('progress', fed); vid.addEventListener('loadeddata', fed);

  const play = () => {
    reset(); mode = 'wait'; ready();
    if (navigator.connection?.saveData) return fromStill();
    vid.currentTime = 0;
    let aimed = false;
    const tick = () => {
      const t = vid.currentTime;
      if (!aimed && t >= C.snap - 0.8) { aimed = true; aim(); }
      if (t >= C.snap - 0.02 || vid.ended) return snap();
      raf = requestAnimationFrame(tick);
    };
    vid.play().then(() => { if (mode !== 'wait') return; mode = 'film'; raf = requestAnimationFrame(tick); }).catch(() => { mode = mode === 'wait' ? 'film' : mode; fromStill(); });
    // a slow phone network: keep waiting while bytes still arrive, give up after 3 s without any, or at 10 s
    const t0 = lastData = performance.now();
    const watch = () => {
      if (mode !== 'wait') return;
      const now = performance.now();
      if (now - lastData > 3000 || now - t0 > 10000) { mode = 'film'; fromStill(); } else later(250, watch);
    };
    later(3000, watch);
  };

  // the finished frame: print in place, caption written, nothing moving
  const settle = () => { reset(); mode = 'done'; still.style.transition = 'none'; still.style.opacity = 1; hero.classList.add('is-print', 'is-ink', 'is-done', 'is-still'); replay.hidden = false; };

  vid.muted = true; vid.poster = C.poster; vid.src = C.src;
  replay.addEventListener('click', play);
  const r = hero.getBoundingClientRect();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || r.bottom < innerHeight * 0.4 || r.top > innerHeight * 0.6) settle();
  else if (document.visibilityState === 'visible') play();
  else document.addEventListener('visibilitychange', function go() { if (document.visibilityState !== 'visible') return; document.removeEventListener('visibilitychange', go); play(); });
})();
