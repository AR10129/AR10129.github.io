'use strict';
/* contact email */
const EMAIL = 'ayushi.big.0.energy@gmail.com';
/* public Web3Forms key for the postcard form; if empty, the form falls back to email */
const POSTCARD_KEY = '8ed48561-5f5f-4fa5-bab5-7ffb4e987f3a';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- sound: everything is synthesised, and only ever follows a press or drag ---------- */
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let soundOn = store.get('sound') !== 'off', ac, out, hiss;
function audio() {
  if (!soundOn) return null;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC(); out = ac.createGain(); out.gain.value = .5; out.connect(ac.destination);
    hiss = ac.createBuffer(1, ac.sampleRate * .1, ac.sampleRate);
    const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
function tick(at = 0, vol = .2, freq = 2600, len = .018) {
  if (!audio()) return;
  const t = ac.currentTime + at, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.6;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .05, len + .01);
}
function tone(freq, { at = 0, vol = .15, len = .2, type = 'sine', to } = {}) {
  if (!audio()) return;
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
}
/* a voice: one buzzy note bent up and down, shaped by two moving resonances ("mee" to "ow"), then a short purr */
function meow() {
  if (!audio()) return;
  const t = ac.currentTime + .01, k = .92 + Math.random() * .26, len = .66 + Math.random() * .12;
  const o = ac.createOscillator(), env = ac.createGain(), wob = ac.createOscillator(), depth = ac.createGain();
  const bend = (p, pts) => pts.forEach(([at, v], i) => i ? p.exponentialRampToValueAtTime(v, t + at * len) : p.setValueAtTime(v, t));
  o.type = 'sawtooth'; bend(o.frequency, [[0, 470 * k], [.22, 760 * k], [.5, 690 * k], [1, 390 * k]]);
  wob.frequency.value = 6.5; depth.gain.value = 9; wob.connect(depth).connect(o.frequency);
  for (const [pts, q, vol] of [[[[0, 420], [.4, 1000], [1, 520]], 4, 1], [[[0, 2500], [.4, 1700], [1, 950]], 7, .75]]) {
    const f = ac.createBiquadFilter(), v = ac.createGain(); f.type = 'bandpass'; f.Q.value = q; bend(f.frequency, pts); v.gain.value = vol; o.connect(f).connect(v).connect(env);
  }
  env.gain.setValueAtTime(.0001, t); env.gain.exponentialRampToValueAtTime(.7, t + .07); env.gain.setValueAtTime(.7, t + len * .5); env.gain.exponentialRampToValueAtTime(.0001, t + len);
  env.connect(out);
  for (const x of [o, wob]) { x.start(t); x.stop(t + len + .02); }
  for (let i = 0; i < 18; i++) tick(len + .12 + i * .042, 1.5 * Math.sin((i + 1) / 19 * Math.PI), 300, .04);
}
const sfx = {
  key: () => { tick(0, .5, 1500, .03); tone(170, { vol: .22, len: .05, to: 90 }); },
  up: () => tick(0, .16, 3200, .015),
  flips: ms => { for (let t = 0; t < ms; t += 24 + Math.random() * 22) tick(t / 1000, .05 + Math.random() * .07, 2200 + Math.random() * 1800, .012); },
  clink: () => { tick(0, .4, 3400, .02); tone(1250, { vol: .07, len: .07 }); },
  meow,
  eat: () => { tone(520, { vol: .12, len: .08, type: 'triangle' }); tone(780, { at: .07, vol: .12, len: .12, type: 'triangle' }); },
  over: () => [440, 330, 247].forEach((f, i) => tone(f, { at: i * .13, vol: .13, len: .2, type: 'triangle' })),
  stamp: () => { tone(120, { vol: .5, len: .12, to: 55 }); tick(0, .6, 700, .05); tick(.16, .12, 2400, .03); }
};

const sw = $('#sound');
sw.setAttribute('aria-checked', soundOn);
sw.onclick = () => { if (soundOn) sfx.key(); soundOn = !soundOn; sw.setAttribute('aria-checked', soundOn); store.set('sound', soundOn ? 'on' : 'off'); if (soundOn) sfx.key(); };

/* ---------- flip-dot display ---------- */
const COLS = 108, ROWS = 28, FLIP = 190;
const INK = ['#f6f6f4', '#1f2024', '#f0522f', '#f7bd3b', '#3fa66b', '#f2a596', '#cdd0d5'];
const canvas = $('#board'), g = canvas.getContext('2d');
const dots = Array.from({ length: COLS * ROWS }, () => ({ now: 0, from: 0, to: 0, t: 0, busy: false }));
const FONT = Object.fromEntries(`0 3e5149453e|1 427f40|2 4261514946|3 2141454b31|4 1814127f10|5 2745454539|6 3c4a494930|7 0171090503|8 3649494936|9 064949291e|? 0201510906|a 2054545478|b 7f48444438|c 3844444420|d 384444487f|e 3854545418|f 087e090102|g 0c5252523e|h 7f08040478|i 447d40|j 2040443d|k 7f102844|l 417f40|m 7c04180478|n 7c08040478|o 3844444438|p 7c14141408|q 081414187c|r 7c08040408|s 4854545420|t 043f444020|u 3c4040207c|v 1c2040201c|w 3c4030403c|x 4428102844|y 0c5050503c|z 4464544c44|A 7e1111117e|I 417f41|, 5030|' 03|+ 08083e0808|! 5f|. 6060|& 3649552250`
  .split('|').map(s => [s[0], s.slice(2).match(/../g).map(h => parseInt(h, 16))]));
FONT[' '] = [0, 0];

const blank = () => new Uint8Array(COLS * ROWS);
const width = (s, k = 1) => ([...s].reduce((w, c) => w + FONT[c].length + 1, 0) - 1) * k;
function put(f, x, y, c) { if (x >= 0 && y >= 0 && x < COLS && y < ROWS) f[y * COLS + x] = c; }
function write(f, s, x, y, c = 1, k = 1) {
  for (const ch of s) { for (const col of FONT[ch]) { for (let r = 0; r < 7; r++) if (col >> r & 1) for (let i = 0; i < k * k; i++) put(f, x + i % k, y + r * k + (i / k | 0), c); x += k; } x += k; }
}
const centred = (f, s, y, c, k = 1) => write(f, s, Math.round((COLS - width(s, k)) / 2), y, c, k);
function picture(f, rows, x, y) { rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') put(f, x + i, y + j, +c); })); }

const GIRL = [
  '...........1111111...........',
  '.......11111111111111........',
  '......1111111111111111.......',
  '.....111111111111111111......',
  '....11111111111111111111.....',
  '....11111111111111111111.1...',
  '.1.111111.....11111111111....',
  '.1111111.......11.11111111...',
  '.1111111.......11..1111111...',
  '..11111........111..111111...',
  '...111..1111....1111.11111...',
  '..1111.1............1.11111..',
  '.111111111111..111111111111..',
  '1111111.111.1111.111.1111111.',
  '1111..1..11.1..1.11..1..1111.',
  '1111..1.....1..1.....1..111..',
  '.1111..11111....11111..111..1',
  '.11111.55....11....55.11111.1',
  '1111111..............1111111.',
  '1111111....1....1....1111111.',
  '11111111....1111....11111111.',
  '..1111111..........11111111..',
  '.111111111........111111111..',
  '.11111111166....66111111111..',
  '..111111226666666622111111...',
  '....11222226666662222111.....',
  '..222222222266662222222222...',
  '.22222222222222222222222222..'
];
const HELLO = [
  '..........111................111...1111......',
  '.........11.1...............11.1...1.11......',
  '........11..1..............11..1..11.11......',
  '........11.11..............11.11..1..11......',
  '........1..1...............1..11..1..1.......',
  '.......11.11..............11..1..11.11.......',
  '.......1111...............11.11..1..1........',
  '.......111................1..1...1.11........',
  '......111.111.....11.....11.1...11.1....111..',
  '......1111111....1111....1111...111...1111111',
  '.....1111...1...11..1....111....111...11...11',
  '.....111...11...1..11...111....111...11....11',
  '....111....11..11.11....11.....11...11.....11',
  '...1111....1...1111....111....11....11.....11',
  '..1111....11...111....111....111...111....11.',
  '.11.11....11..1111..111.1...11.1..11.11..111.',
  '11..1.....11111.11111...1111...1111..111111..'
];
const eyes = (row, c) => row.slice(0, 8) + c + row.slice(11, 17) + c + row.slice(20);
const BLINK = GIRL.map((r, i) => i === 13 ? eyes(r, '...') : i === 14 ? eyes(r, '111') : r);
const hello = face => { const f = blank(); picture(f, face, 12, 0); picture(f, HELLO, 51, 6); return f; };
const two = (a, b) => { const f = blank(); centred(f, a, 5, 1); centred(f, b, 16, 2); return f; };
function flip(i, to, t, ms = FLIP) { const d = dots[i]; d.ms = ms; d.from = d.now; d.to = to; d.t = t; d.busy = true; wake(); }
function show(frame, label, { quiet = false, ox = 0 } = {}) {
  canvas.setAttribute('aria-label', 'Flip-dot display: ' + label);
  const t = performance.now(); let last = 0;
  frame.forEach((c, i) => {
    const d = dots[i]; if ((d.busy ? d.to : d.now) === c) return;
    const wait = calm ? 0 : Math.abs(i % COLS - ox) * 4.5 + (i / COLS | 0) * 3 + Math.random() * 40;
    last = Math.max(last, wait); flip(i, c, t + wait);
  });
  if (!quiet && last) sfx.flips(last);
}

let pitch = 10, raf = 0;
function fit() { const w = canvas.clientWidth, r = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(w * r); canvas.height = Math.round(w * r * ROWS / COLS); pitch = canvas.width / COLS; wake(); }
function wake() { if (!raf) raf = requestAnimationFrame(paint); }
function paint(t) {
  raf = 0; let busy = false;
  g.clearRect(0, 0, canvas.width, canvas.height);
  const R = pitch * .43;
  for (let i = 0; i < dots.length; i++) {
    const d = dots[i], x = (i % COLS + .5) * pitch, y = ((i / COLS | 0) + .5) * pitch;
    let sx = 1, c = d.now;
    if (d.busy) {
      const p = calm ? 1 : Math.min(1, Math.max(0, (t - d.t) / d.ms));
      if (p >= 1) { c = d.now = d.to; d.busy = false; } else { busy = true; sx = Math.max(.08, Math.abs(Math.cos(p * Math.PI))); c = d.now = p < .5 ? d.from : d.to; }
    }
    g.fillStyle = c ? '#1b1c1f38' : '#1b1c1f1f';
    g.beginPath(); g.ellipse(x, y + R * .16, R * sx, R, 0, 0, 7); g.fill();
    g.fillStyle = INK[c];
    g.beginPath(); g.ellipse(x, y, R * sx, R, 0, 0, 7); g.fill();
  }
  if (busy) wake();
}
new ResizeObserver(fit).observe(canvas);

/* keys */
let tour = [], mode = 'hello';
const stopTour = () => { tour.forEach(clearTimeout); tour = []; };
const SHOW = {
  hello: o => show(hello(GIRL), 'a girl with shoulder-length hair and glasses, next to a handwritten hello', o),
  do: o => show(two('i build', 'ai + backend'), 'I build AI and backend', o),
  open: o => show(two('open to', 'ai + software roles'), 'Open to AI and software roles', o),
  play: () => snake.start(),
  draw: o => { const f = blank(); centred(f, 'draw here!', 10, 2); show(f, 'draw here. Drag to draw', o); }
};
const TIPS = {
  draw: 'Drag across the dots to draw.',
  play: matchMedia('(hover: hover)').matches ? 'The snake follows your cursor over the board. Arrow keys work too.' : 'Drag your finger on the board. The snake follows it.'
};

/* snake, played on the dots two at a time; it wraps around the edges */
const snake = (() => {
  const W = COLS / 2, H = ROWS / 2, DIRS = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  let body, dir, next, food, score, timer, target, on = false;
  const has = (x, y) => body.some(b => b[0] === x && b[1] === y);
  const wrap = (x, y) => [(x + W) % W, (y + H) % H];
  const back = d => d[0] === -dir[0] && d[1] === -dir[1];
  const place = () => { do food = [Math.floor(Math.random() * W), Math.floor(Math.random() * H)]; while (has(...food)); };
  const seen = () => { const b = canvas.getBoundingClientRect(); return !document.hidden && b.bottom > 0 && b.top < innerHeight; };
  function draw() {
    const f = blank(), dab = ([x, y], c) => { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) put(f, x * 2 + a, y * 2 + b, c); };
    dab(food, 2); body.forEach((b, i) => dab(b, i ? 4 : 1));
    const t = performance.now(); f.forEach((c, i) => { const d = dots[i]; if ((d.busy ? d.to : d.now) !== c) flip(i, c, t, 90); });
  }
  function steer() {
    if (next) { if (!back(next)) dir = next; next = null; return; }
    if (!target) return;
    const [hx, hy] = body[0], dx = target[0] - hx, dy = target[1] - hy, a = [Math.sign(dx), 0], b = [0, Math.sign(dy)];
    const wish = (Math.abs(dx) >= Math.abs(dy) ? [a, b] : [b, a]).concat([dir, [dir[1], dir[0]], [-dir[1], -dir[0]]]);
    dir = wish.find(d => (d[0] || d[1]) && !back(d) && !has(...wrap(hx + d[0], hy + d[1]))) || dir;
  }
  function step() {
    timer = setTimeout(step, Math.max(75, 135 - score * 3));
    if (!seen()) return;
    steer();
    const head = wrap(body[0][0] + dir[0], body[0][1] + dir[1]), eats = head[0] === food[0] && head[1] === food[1];
    if (!eats) body.pop();
    if (has(...head)) return over();
    body.unshift(head);
    if (eats) { score++; sfx.eat(); cat.cheer(); place(); }
    draw();
  }
  function over() { stop(); sfx.over(); const f = blank(); centred(f, 'score ' + score, 5, 1); centred(f, 'try again?', 16, 2); show(f, `game over, score ${score}. Press Play snake to try again`, { quiet: true, ox: 54 }); $('#tip').textContent = 'Tap the board to try again.'; }
  function stop() { on = false; clearTimeout(timer); }
  function start() {
    stop(); on = true; score = 0; dir = [1, 0]; next = target = null; body = [9, 8, 7, 6].map(x => [x, 7]); place();
    const f = blank(); centred(f, 'catch the', 5, 1); centred(f, 'red dots', 16, 2); show(f, 'a game of snake. Catch the red dots', { ox: 75 });
    timer = setTimeout(() => { draw(); step(); }, 1500);
  }
  addEventListener('keydown', e => { if (!on) return; if (e.key === 'Escape') { $('[data-show=hello]').click(); return; } if (DIRS[e.key] && seen()) { e.preventDefault(); target = null; next = DIRS[e.key]; } });
  return { start, stop, aim: ([x, y]) => { target = [x >> 1, y >> 1]; }, get on() { return on; } };
})();

$$('.key').forEach((k, n) => {
  k.addEventListener('pointerdown', () => sfx.key());
  k.addEventListener('pointerup', () => sfx.up());
  k.addEventListener('click', e => {
    if (!e.detail) sfx.key();
    stopTour(); mode = k.dataset.show;
    canvas.style.touchAction = mode === 'draw' || mode === 'play' ? 'none' : ''; // let fingers draw in any direction, otherwise keep scrolling
    snake.stop(); $('#tip').textContent = TIPS[mode] || '';
    SHOW[mode]({ ox: Math.round((n + .5) * COLS / 5) });
    if (mode === 'hello') blink();
  });
});
function blink() { for (const [ms, face] of [[1900, BLINK], [2150, GIRL], [2900, BLINK], [3120, GIRL]]) tour.push(setTimeout(() => { const t = performance.now(); hello(face).forEach((c, i) => { const d = dots[i]; if ((d.busy ? d.to : d.now) !== c) flip(i, c, t, 90); }); }, ms)); }

/* draw on the display, or just ruffle the dots */
let pen = null, first = true;
const cell = e => { const b = canvas.getBoundingClientRect(); return [Math.floor((e.clientX - b.left) / b.width * COLS), Math.floor((e.clientY - b.top) / b.height * ROWS)]; };
function stroke([x0, y0], [x1, y1]) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), t = performance.now(); let hit = 0;
  for (let s = 0; s <= n; s++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [-1, 0], [0, -1]]) {
    const x = Math.round(x0 + (x1 - x0) * s / n) + a, y = Math.round(y0 + (y1 - y0) * s / n) + b;
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
    const i = y * COLS + x, d = dots[i]; if ((d.busy ? d.to : d.now) !== pen.c) { flip(i, pen.c, t); hit++; }
  }
  if (hit) tick(0, .16, 2300 + Math.random() * 1200, .014);
}
canvas.addEventListener('pointerdown', e => {
  if (mode === 'play') { if (snake.on) { snake.aim(cell(e)); try { canvas.setPointerCapture(e.pointerId); } catch {} } else { $('#tip').textContent = TIPS.play; snake.start(); } return; }
  stopTour();
  if (mode === 'draw' && first) { first = false; show(blank(), 'your drawing', { quiet: true }); dots.forEach(d => { if (d.busy) d.t = performance.now(); }); }
  pen = { c: 1 + Math.floor(Math.random() * 4), at: cell(e) };
  try { canvas.setPointerCapture(e.pointerId); } catch {}
  stroke(pen.at, pen.at);
});
$('[data-show=draw]').addEventListener('click', () => first = true);
let ruffled = -1;
canvas.addEventListener('pointermove', e => {
  const at = cell(e);
  if (mode === 'play') { if (snake.on) snake.aim(at); return; }
  if (pen) { stroke(pen.at, at); pen.at = at; return; }
  const id = at[1] * COLS + at[0]; if (calm || id === ruffled) return; ruffled = id;
  const t = performance.now();
  for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) {
    const X = at[0] + x, Y = at[1] + y, r = Math.hypot(x, y); if (r > 2.3 || X < 0 || Y < 0 || X >= COLS || Y >= ROWS) continue;
    const i = Y * COLS + X; if (!dots[i].busy) flip(i, dots[i].now, t + r * 35);
  }
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, () => pen = null);

/* ---------- the cat ---------- */
const cat = (() => {
  const el = $('#cat'), pupils = $('.pupils'); let nap, calmDown;
  const rest = () => { el.classList.remove('sleep'); clearTimeout(nap); nap = setTimeout(() => el.classList.add('sleep'), 14000); };
  const look = (x, y) => { const b = el.getBoundingClientRect(), dx = x - (b.left + b.width * .36), dy = y - (b.top + b.height * .32), d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 160); pupils.setAttribute('transform', `translate(${(dx / d * 4 * k).toFixed(2)} ${(dy / d * 2.4 * k).toFixed(2)})`); };
  const jump = () => { rest(); el.classList.remove('jump'); void el.offsetWidth; el.classList.add('jump'); };
  addEventListener('pointermove', e => { look(e.clientX, e.clientY); rest(); }, { passive: true });
  const cheer = () => { rest(); el.classList.add('happy'); clearTimeout(calmDown); calmDown = setTimeout(() => el.classList.remove('happy'), 1300); };
  el.onclick = () => { sfx.meow(); jump(); cheer(); el.classList.remove('meow'); void el.getBoundingClientRect(); el.classList.add('meow'); };
  if (!calm) setInterval(() => { el.classList.add('blink'); setTimeout(() => el.classList.remove('blink'), 140); }, 4300);
  rest();
  return { cheer };
})();

/* ---------- buttons, details, screenshots ---------- */
$$('.btn').forEach(b => b.addEventListener('pointerdown', () => sfx.key()));
$$('summary').forEach(s => s.addEventListener('click', () => sfx.clink()));
if (!calm) $$('.shot').forEach(s => {
  s.addEventListener('pointermove', e => { if (e.pointerType !== 'mouse') return; const b = s.getBoundingClientRect(); s.style.setProperty('--y', ((e.clientX - b.left) / b.width - .5) * 14 + 'deg'); s.style.setProperty('--x', (.5 - (e.clientY - b.top) / b.height) * 10 + 'deg'); });
  s.addEventListener('pointerleave', () => { s.style.setProperty('--x', '0deg'); s.style.setProperty('--y', '0deg'); });
});

/* ---------- analytics events ---------- */
function track(path, title) { try { window.goatcounter?.count?.({ path, title, event: true }); } catch {} }
$$('.project').forEach(p => {
  const name = p.querySelector('[data-name]').dataset.name;
  p.querySelectorAll('a').forEach(a => {
    const demo = 'video' in a.dataset;
    if (demo || a.textContent.includes('Try it live')) a.addEventListener('click', () => track(`${demo ? 'demo' : 'live'}-${name.toLowerCase()}`, `${demo ? 'Watch demo' : 'Try it live'}: ${name}`));
  });
});

/* ---------- demo videos: each file loads only once someone presses play ---------- */
(() => {
  const box = $('#cinema'), screen = $('#screen');
  const clear = () => { screen.querySelector('video')?.pause(); screen.replaceChildren(); };
  $$('[data-video]').forEach(a => a.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey || !box.showModal) return;
    e.preventDefault();
    const { name } = a.dataset, file = name.toLowerCase(), v = document.createElement('video');
    v.src = `videos/${file}.mp4`; v.poster = `images/${file}.webp`;
    v.controls = v.autoplay = v.playsInline = true;
    v.setAttribute('aria-label', name + ' demo video');
    $('#film').textContent = name; $('#yt').href = a.href;
    clear(); screen.append(v); box.showModal();
  }));
  $('#shut').addEventListener('click', () => box.close());
  box.addEventListener('click', e => { if (e.target !== box) return; const b = box.getBoundingClientRect(); if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) box.close(); });
  box.addEventListener('close', () => { if (!box.open) clear(); });
})();

/* ---------- contribution map: stays hidden if unavailable ---------- */
async function showYear() {
  try {
    const r = await fetch('https://github-contributions-api.jogruber.de/v4/AR10129?y=last');
    if (!r.ok) return;
    const { total, contributions: days } = await r.json(), map = $('#year-map'), note = $('#day-note');
    const at = d => new Date(d.date + 'T00:00'), count = n => `${n.toLocaleString('en')} ${n === 1 ? 'contribution' : 'contributions'}`;
    const weeks = []; let week;
    for (const d of days) {
      const date = at(d);
      if (!week || date.getDay() === 0) weeks.push(week = document.createElement('div'));
      week.className = 'week';
      const dot = document.createElement('i');
      dot.className = 'l' + d.level; dot.style.gridRow = date.getDay() + 1;
      dot.dataset.note = `${d.count ? count(d.count) : 'No contributions'} on ${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' })}`;
      if (date.getDate() === 1) { const b = document.createElement('b'); b.textContent = date.toLocaleDateString('en-GB', { month: 'short' }).slice(0, 3); week.append(b); }
      week.append(dot);
    }
    const sum = count(total.lastYear) + ' in the last year';
    map.replaceChildren(...weeks.slice(-53)); map.setAttribute('aria-label', 'GitHub contribution map: ' + sum); note.textContent = sum;
    map.addEventListener('pointerover', e => { if (e.target.dataset.note) note.textContent = e.target.dataset.note; });
    map.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') note.textContent = sum; });
    $('#activity').hidden = false;
  } catch {}
}
showYear();

/* ---------- visit count: stays hidden if unavailable ---------- */
async function showVisits() {
  try {
    const r = await fetch('https://ayushi.goatcounter.com/counter/%2F.json');
    const n = r.ok && Number((await r.json()).count.replace(/\D/g, ''));
    if (n) { $('#foot').textContent = `${n.toLocaleString('en')} ${n === 1 ? 'visit' : 'visits'} so far`; $('#foot').hidden = false; }
  } catch {}
}
showVisits();

/* ---------- magnets ---------- */
$$('.magnet').forEach(m => {
  let p = null, x = 0, y = 0;
  const fridge = $('#fridge');
  m.addEventListener('pointerdown', e => {
    const a = m.getBoundingClientRect(), b = fridge.getBoundingClientRect();
    p = { x: e.clientX - x, y: e.clientY - y, minX: x + b.left - a.left + 8, maxX: x + b.right - a.right - 8, minY: y + b.top - a.top + 8, maxY: y + b.bottom - a.bottom - 8 };
    try { m.setPointerCapture(e.pointerId); } catch {}
    m.classList.add('held'); if (e.pointerType === 'mouse') tick(0, .2, 1800, .02);
  });
  m.addEventListener('pointermove', e => { if (!p) return; x = Math.min(p.maxX, Math.max(p.minX, e.clientX - p.x)); y = Math.min(p.maxY, Math.max(p.minY, e.clientY - p.y)); m.style.setProperty('--dx', x + 'px'); m.style.setProperty('--dy', y + 'px'); });
  const drop = () => { if (!p) return; p = null; m.classList.remove('held'); m.style.setProperty('--r', (Math.random() * 12 - 6).toFixed(1) + 'deg'); sfx.clink(); };
  m.addEventListener('pointerup', drop); m.addEventListener('pointercancel', () => { p = null; m.classList.remove('held'); }); // cancelled means the finger was scrolling
  let wide = innerWidth; // phones fire resize when the address bar hides, so only a new width resets
  addEventListener('resize', () => { if (innerWidth === wide) return; wide = innerWidth; x = y = 0; m.style.setProperty('--dx', '0px'); m.style.setProperty('--dy', '0px'); });
});

/* ---------- postcard: sends the message, then stamps the card ---------- */
(() => {
  const card = $('#card'), message = $('#message'), from = $('#from'), reply = $('#reply'), status = $('#status');
  const post = $('button[form="card"]');
  const copy = async () => { try { await navigator.clipboard.writeText(EMAIL); return true; } catch { return false; } };
  $('#day').textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }).toUpperCase();
  $('#year').textContent = new Date().getFullYear();
  const stamp = () => { card.classList.remove('posted'); void card.offsetWidth; card.classList.add('posted'); setTimeout(() => sfx.stamp(), calm ? 0 : 170); };
  const ask = (text, field) => { status.textContent = text; field.focus(); };
  let busy = false, last = '';
  card.addEventListener('submit', async e => {
    e.preventDefault();
    if (busy) return;
    const text = message.value.trim(), name = from.value.trim(), email = reply.value.trim();
    if (!text) return ask('Write a line or two first.', message);
    if (!reply.validity.valid) return ask('That email address doesn’t look right. Fix it or leave it empty.', reply);
    const subject = 'A postcard' + (name ? ' from ' + name : '');
    const mailto = `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text + (name ? '\n\n' + name : ''))}`;
    if (!POSTCARD_KEY) {
      stamp(); status.textContent = 'Stamped. Your email app will open with the message, ready to send.';
      setTimeout(() => { const a = document.createElement('a'); a.href = mailto; document.body.append(a); a.click(); a.remove(); }, calm ? 0 : 1100);
      return;
    }
    const now = [text, name, email].join('\n');
    if (now === last) { status.textContent = 'This one is already posted. Thank you!'; return; }
    busy = true; post.setAttribute('aria-disabled', 'true'); card.classList.remove('posted'); status.textContent = 'Posting…';
    try {
      const body = { access_key: POSTCARD_KEY, subject, from_name: name || 'Portfolio postcard', name: name || 'No name given', message: text, botcheck: $('#botcheck').checked };
      if (email) body.email = email;
      const r = await fetch('https://api.web3forms.com/submit', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000) });
      if (!r.ok || !(await r.json()).success) throw 0;
      last = now; stamp(); track('postcard-sent', 'Postcard sent'); status.textContent = 'Posted! It’s on its way to my inbox. Thank you.';
    } catch {
      const a = document.createElement('a'); a.href = mailto; a.textContent = 'Send it from your email app';
      status.replaceChildren('That didn’t go through, but your message is still here. ', a, ' or try again.');
    }
    busy = false; post.removeAttribute('aria-disabled');
  });
  $('#copy').addEventListener('click', async () => { status.textContent = await copy() ? 'Email address copied.' : 'Couldn’t copy it. You can select the address on the card.'; });
})();

/* ---------- opening: say hello, run through the messages once, come back ---------- */
fit();
SHOW.hello({ quiet: true });
if (!calm) tour = [[3600, 'do'], [7600, 'open'], [11600, 'hello']].map(([ms, k]) => setTimeout(() => SHOW[k]({ quiet: true }), ms));
