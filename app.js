// The breathing clock, the sound player, and the one screen that ties them together.
const ease = p => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, p)))) / 2;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
// lungs: 0 empty, 1 full
const lungOf = (s, p) => s.k === 'hold' ? 1 : s.k === 'in' ? mix(s.a ?? 0, s.b ?? 1, ease(p)) : s.k === 'out' ? mix(s.a ?? 1, s.b ?? 0, ease(p)) : 0;

/* ---------- sound ---------- */
const Snd = {
  ac: null, out: null, bus: null,
  // 'playback' makes iPhone treat us like a music app, so sound plays even with the bell on silent. 'auto' hands that back.
  mode(type) { try { if (navigator.audioSession) navigator.audioSession.type = type; } catch (e) {} },
  wake() { // must run inside a tap
    this.mode('playback');
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ac = new AC();
      const c = this.ac.createDynamicsCompressor();
      this.out = this.ac.createGain(); this.out.gain.value = .8;
      this.out.connect(c); c.connect(this.ac.destination);
    }
    this.ac.resume();
  },
  cut() { // fade the last phase out so phases never pile up
    if (!this.bus) return;
    const b = this.bus, t = this.ac.currentTime;
    b.g.gain.setTargetAtTime(0, t, .12);
    b.n.forEach(o => { try { o.stop(t + 1); } catch (e) {} });
    this.bus = null;
  },
  phase(fn, k, d, seg = {}) {
    if (!this.ac) return;
    this.cut();
    const g = this.ac.createGain(); let dest = this.out;
    // alternate nostril: the sound leans to the side you are breathing through
    if (seg.side && this.ac.createStereoPanner) { const p = this.ac.createStereoPanner(); p.pan.value = seg.side === 'L' ? -.75 : .75; p.connect(dest); dest = p; }
    g.connect(dest);
    this.bus = { g, n: [] };
    d = Math.min(d, 240);
    fn(k, d, (f0, f1, t, v, o = {}) => {
      this.tone(f0, f1, t, v, o);
      // phone speakers cannot play very low notes, so low ones get quiet higher copies
      if (Math.max(f0, f1) < 200) for (const [m, q] of [[2, .4], [4, .14]]) this.tone(f0 * m, f1 * m, t, v * q, { ...o, type: 'sine', lp: null });
    }, { seg });
  },
  // one note: starts at f0, glides to f1 over dur seconds
  tone(f0, f1, dur, vol, o = {}) {
    const a = this.ac, t = a.currentTime + (o.at || 0), os = a.createOscillator(), g = a.createGain();
    os.type = o.type || 'sine';
    os.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) os.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const atk = Math.min(o.atk ?? .25, dur / 2), rel = Math.min(o.rel ?? .5, dur / 2);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + atk);
    if (o.pluck) g.gain.exponentialRampToValueAtTime(.0004, t + dur);
    else { g.gain.setValueAtTime(vol, t + dur - rel); g.gain.linearRampToValueAtTime(0, t + dur); }
    let last = os;
    for (const [x, y] of o.lp || []) { // a filter that opens or closes over the note
      const q = a.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = .7;
      q.frequency.setValueAtTime(x, t); q.frequency.linearRampToValueAtTime(y, t + dur); last.connect(q); last = q;
    }
    last.connect(g); g.connect(this.bus.g);
    os.start(t); os.stop(t + dur + .05); this.bus.n.push(os);
  },
};

/* ---------- voice: Nicole's recorded lines, played through the same sound system so the first tap unlocks them ---------- */
const VOICES = [{ id: 'nicole' }, { id: 'off' }]; // off until someone turns it on
const CLIPS = 'ready begin safety in out hold empty sip inL outR inR outL tipin tipout rest round1 round2 round3 round4 round5 round6 last twenty thirty forty openhold bigin letgo halfway doingwell done1 done2 done3'.split(' ');
const Voice = {
  buf: {}, playing: [], until: 0, loaded: false,
  // the files download when the app opens; the first tap turns them into playable sound
  bytes: CLIPS.map(c => fetch('voice/' + c + '.mp3').then(r => r.arrayBuffer()).catch(() => null)),
  load() { // after Snd.wake()
    this.ready ||= Promise.all(this.bytes.map((p, i) => p.then(b => b && Snd.ac.decodeAudioData(b)).then(b => { this.buf[CLIPS[i]] = b; }).catch(() => {}))).then(() => { this.loaded = true; });
  },
  // lines play one after another, never on top of each other
  say(keys) {
    if (!Snd.ac || app.voice.id === 'off') return;
    if (!this.loaded) return void this.ready?.then(() => app.screen !== 'home' && this.say(keys)); // first session: wait for the clips
    if (!Object.values(this.buf).some(Boolean)) return this.sayEl(keys);
    let t = Math.max(Snd.ac.currentTime, this.until);
    if (t - Snd.ac.currentTime > 2.5) return; // she is too far behind, so skip this line
    for (const key of keys) {
      const b = this.buf[key]; if (!b) continue;
      const n = Snd.ac.createBufferSource(); n.buffer = b; n.connect(Snd.out); n.start(t); this.playing.push(n);
      n.onended = () => { this.playing = this.playing.filter(x => x !== n); };
      t += b.duration + .15;
    }
    this.until = t;
  },
  // fallback if the page is not allowed to download its own clips: plain audio players, one after another
  sayEl(keys) {
    const next = () => { const k = this.q.shift(); if (!k) return void (this.el = null); const a = this.el = new Audio('voice/' + k + '.mp3'); a.onended = a.onerror = next; a.play().catch(next); };
    this.q = this.q.concat(keys).slice(-3); if (!this.el) next();
  },
  q: [], el: null,
  stop() { this.playing.forEach(n => { try { n.stop(); } catch (e) {} }); this.playing = []; this.until = 0; this.q = []; this.el?.pause(); this.el = null; },
};
// which lines belong to a step. She talks through the first three breaths, then leaves it to the sounds, apart from rounds, rests, halfway and holds you tap out of.
function linesFor(s, prev) {
  const t = app.tech, out = [];
  if (s.k === 'prep') return t.safe ? ['ready', 'safety'] : ['ready', 'begin'];
  if (s.r && s.r !== prev.r) out.push(s.r === s.rs ? 'last' : 'round' + s.r);
  if (s.fast) { if (!prev.fast) out.push({ 20: 'twenty', 30: 'thirty', 40: 'forty' }[s.of]); return out; }
  if (s.cyc === REST) { if (prev.cyc !== REST) out.push('rest'); return out; }
  if (s.open) return ['openhold'];
  if (s.r) { if (s.k === 'in') out.push('bigin'); if (s.k === 'out') out.push('letgo'); return out; }
  if (s.ci === 0 && s.of >= 10) { if (s.n === Math.ceil(s.of / 2) + 1) return ['halfway']; if (s.n === Math.round(s.of * .75) + 1) return ['doingwell']; }
  if (s.n <= 3 || s.of <= 5) out.push(s.a ? 'sip' : s.side ? s.k + s.side : s.tip ? 'tip' + s.k : s.k);
  return out;
}

// ask the phone not to lock during a session (it may refuse)
let lock = null, wantAwake = false;
async function awake(on) {
  wantAwake = on;
  try {
    if (on && !lock) { lock = await navigator.wakeLock?.request('screen') || null; lock?.addEventListener('release', () => { lock = null; }); }
    if (!wantAwake && lock) { const l = lock; lock = null; await l.release(); }
  } catch (e) { lock = null; }
}

/* ---------- the app ---------- */
const el = document.getElementById('app'), cv = el.querySelector('canvas'), g = cv.getContext('2d');
const F = Object.fromEntries([...el.querySelectorAll('[data-f]')].map(n => [n.dataset.f, n]));
const set = (f, v) => { if (F[f].textContent !== v) F[f].textContent = v; };
const saved = k => { try { return localStorage.getItem('breathe-' + k); } catch (e) {} };
const LEVELS = TECH.find(t => t.levels).levels;
const app = { level: LEVELS.find(v => v.id === saved('level')) || LEVELS[0], screen: 'home', look: LOOKS.find(l => l.id === saved('style')) || LOOKS[0], sound: SOUNDS.find(s => s.id === saved('sound')) || SOUNDS[0], voice: VOICES.find(v => v.id === saved('voice')) || VOICES[1], list: [], i: 0, t0: 0, force: null, held: 0, S: {} };

// a choice is one small box: it shows the current pick, opens to show the rest, and closes around the new one
const bar = (label, key, arr) => `<div class="seg" role="group" aria-label="${label}"><span class="mark"></span>${arr.map(o => `<button data-${key}="${o.id}"><b>${o.name}</b></button>`).join('')}<button class="plus" aria-label="Show choices" aria-expanded="false"></button></div>`;
const seg = (label, key, arr) => `<div class="line"><h2>${label}</h2>${bar(label, key, arr)}</div>`;
// the menu: six words, each opens to its ways to breathe
document.getElementById('words').innerHTML = [...new Set(TECH.map(t => t.cat))].map(c => `<section><button class="w" aria-expanded="false">${c.split(' ')[0]}</button><div class="sub"><div>${TECH.filter(t => t.cat === c).map(t =>
  `<button class="t" data-go="${t.id}"><b>${t.name}</b><span>${t.sub}</span><i>${t.len}</i></button>${t.levels ? bar('Wim Hof level', 'level', t.levels) : ''}`).join('')}</div></div></section>`).join('');
const sheet = document.getElementById('settings');
sheet.innerHTML = '<button class="close" data-settings>Close</button>' + seg('Style', 'style', LOOKS) + seg('Sound', 'sound', SOUNDS) + (navigator.audioSession ? '' : '<p class="note">On iPhone, turn the ring switch on to hear the sounds.</p>');
function openWord(w) { // tapping the open word closes it again
  const open = w.getAttribute('aria-expanded') !== 'true';
  el.querySelectorAll('.w').forEach(o => o.setAttribute('aria-expanded', o === w && open));
  document.getElementById('words').classList.toggle('has-open', open);
}

function paint() {
  el.className = 'stage ' + app.look.id + (app.look.ios ? ' ios' : '');
  el.querySelectorAll('[data-style]').forEach(b => b.setAttribute('aria-pressed', b.dataset.style === app.look.id));
  el.querySelectorAll('[data-sound]').forEach(b => b.setAttribute('aria-pressed', b.dataset.sound === app.sound.id));
  el.querySelector('[data-guide]').setAttribute('aria-checked', app.voice.id !== 'off');
  el.querySelectorAll('[data-level]').forEach(b => b.setAttribute('aria-pressed', b.dataset.level === app.level.id));
  const wim = el.querySelector('[data-go=wim]');
  wim.querySelector('span').textContent = app.level.breaths + ' breaths, then hold'; wim.querySelector('i').textContent = app.level.rounds + ' rounds';
  set('title', app.look.doneTitle);
  const page = app.look.id === 'grid' ? '#D3CCC7' : '#000000';
  document.querySelector('meta[name=theme-color]').content = page; document.documentElement.style.setProperty('--page', page); // no black strip around Grid on the home screen
  place();
}
function place() { // sizes each box, and moves Signal's white pill on the same spring as the box around it
  el.querySelectorAll('.seg').forEach(c => {
    const bs = [...c.querySelectorAll('b')].map(b => b.parentNode), text = bs.map(b => { const r = document.createRange(); r.selectNodeContents(b.firstChild); return Math.ceil(r.getBoundingClientRect().width); });
    // padding shrinks if it must, so an open box always fits the phone (90 = side margins plus the plus sign)
    const pad = Math.min(24, Math.floor((el.clientWidth - 90 - text.reduce((a, b) => a + b, 0)) / bs.length)), on = bs.findIndex(b => b.getAttribute('aria-pressed') === 'true');
    bs.forEach((b, i) => b.style.setProperty('--w', text[i] + pad + 'px'));
    const m = c.firstElementChild; m.style.width = text[on] + pad + 'px'; m.style.left = 3 + (c.classList.contains('open') ? text.slice(0, on).reduce((a, t) => a + t + pad, 0) : 0) + 'px';
  });
}
function openBox(c, on) { clearTimeout(c.wait); c.classList.toggle('open', on); c.querySelector('.plus').setAttribute('aria-expanded', on); place(); }
function tapBox(c, b) {
  if (!c.classList.contains('open')) return openBox(c, true);
  const picked = b && b.getAttribute('aria-pressed') === 'false' && choose(b);
  openBox(c, !!picked && !!app.look.ios);
  if (picked && app.look.ios) c.wait = setTimeout(() => openBox(c, false), 380); // let the pill arrive, then close around it
}
function choose(b) {
  for (const [key, arr, prop] of [['style', LOOKS, 'look'], ['sound', SOUNDS, 'sound'], ['level', LEVELS, 'level']]) if (b.dataset[key]) {
    app[prop] = arr.find(o => o.id === b.dataset[key]); try { localStorage.setItem('breathe-' + key, b.dataset[key]); } catch (e) {} paint(); return true;
  }
}
function size() {
  app.W = el.clientWidth; app.H = el.clientHeight; app.r = Math.min(devicePixelRatio || 1, 2);
  cv.width = Math.round(app.W * app.r); cv.height = Math.round(app.H * app.r);
}
const now = () => performance.now() / 1000;
function go(screen, id) {
  app.screen = el.dataset.screen = screen; awake(screen === 'run');
  if (screen === 'run') { app.tech = TECH.find(t => t.id === id); app.label = app.tech.name + (app.tech.levels ? ', ' + app.level.name.toLowerCase() : ''); app.list = build(app.tech, app.tech.levels && app.level); app.i = 0; app.held = 0; app.t0 = app.began = now(); cue(); }
  else { Snd.cut(); Voice.stop(); if (screen === 'home') Snd.mode('auto'); if (screen === 'done') Voice.say(['done' + (1 + Math.floor(Math.random() * 3))]); }
}
function cue() {
  const s = app.list[app.i];
  Voice.say(linesFor(s, app.list[app.i - 1] || {}));
  if (s.k === 'prep') return Snd.cut();
  // breaths faster than one a second (Bellows) get one sound per whole breath, so nothing ticks fast or piles up
  if (s.d < 1) { if (s.k === 'in') Snd.phase(app.sound.snd, 'in', s.d * 2, s); return; }
  Snd.phase(app.sound.snd, s.k, s.d, s);
}
function next(t) {
  const s = app.list[app.i];
  if (s.open) app.held = Math.max(app.held, t - app.t0);
  app.t0 = t; app.i++;
  if (app.i >= app.list.length) { app.sum = app.label + ', ' + mmss(t - app.began) + '.' + (app.held ? ' Longest hold ' + mmss(app.held) + '.' : ''); return go('done'); }
  cue();
}
el.addEventListener('click', e => {
  const b = e.target.closest('button'), box = e.target.closest('.seg');
  el.querySelectorAll('.seg.open').forEach(o => { if (o !== box) openBox(o, false); }); // a tap anywhere else closes it
  if (box) return tapBox(box, b);
  if (b?.dataset.go) { Snd.wake(); Voice.load(); return go('run', b.dataset.go); }
  if (b && 'end' in b.dataset) return go('home');
  if (b?.classList.contains('w')) return openWord(b);
  if (b && 'settings' in b.dataset) { sheet.hidden = !sheet.hidden; return; }
  if (b && 'guide' in b.dataset) { app.voice = VOICES.find(v => v !== app.voice); try { localStorage.setItem('breathe-voice', app.voice.id); } catch (e) {} return paint(); }
  if (app.screen === 'run' && app.list[app.i].open) next(now()); // the open hold ends when you tap
});
function frame(ms) {
  let t = ms / 1000;
  if (app.screen === 'home' || !app.W) return;
  if (app.force != null) app.t0 = t - app.force; // tests can freeze any moment
  let guard = 0;
  while (app.screen === 'run' && t - app.t0 >= app.list[app.i].d && guard++ < 9) next(app.t0 + app.list[app.i].d);
  const done = app.screen === 'done', s = done ? { k: 'done', d: 1 } : app.list[app.i], e = Math.max(0, t - app.t0), k = s.k, p = s.open ? 0 : clamp(e / s.d);
  const S = app.S = { screen: app.screen, k, e, p, lung: done || k === 'prep' ? 0 : lungOf(s, p), still: k === 'hold' || k === 'empty', hp: s.open ? (e % 30) / 30 : p, through: done ? 1 : app.i / app.list.length };
  S.count = done || k === 'prep' ? '' : s.open ? mmss(e) : s.fast ? String(s.n) : String(Math.max(1, Math.ceil(s.d - e)));
  if (!done) {
    set('word', s.word || { prep: 'Settle in', in: 'Breathe in', hold: 'Hold', out: 'Breathe out', empty: s.open ? 'Hold, empty' : 'Hold' }[k]);
    set('count', S.count);
    set('prog', k === 'prep' ? app.label : s.r ? 'Round ' + s.r + ' of ' + s.rs : 'Breath ' + s.n + ' of ' + s.of);
    set('tip', k === 'prep' ? (app.tech.safe ? SAFE : app.tech.note || 'Starting in ' + Math.ceil(s.d - e)) : s.open ? 'Tap anywhere when you need to breathe' : s.tip || '');
    el.dataset.k = k; el.dataset.open = s.open ? 1 : '';
  } else set('sum', app.sum);
  g.setTransform(app.r, 0, 0, app.r, 0, 0); app.look.draw(g, app.W, app.H, S, s);
}
new ResizeObserver(() => { size(); place(); }).observe(el);
document.fonts?.ready.then(place);
// leaving the app stops the session, because the clock cannot run in the background
document.addEventListener('visibilitychange', () => { if (document.hidden && app.screen === 'run') go('home'); });
paint();
requestAnimationFrame(function loop(t) { frame(t); requestAnimationFrame(loop); });
