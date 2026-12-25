// The two sound settings. Each has two layers: a tick on every second, and a tone that swells as you breathe in and fades as you breathe out.
// snd(kind, seconds, T, A): T plays a note (low notes get octave copies for phone speakers), A.seg is the current step.
const SOUNDS = (() => {
  const P = (...a) => Snd.tone(...a); // a plain note, without the octave copies
  // one tick per second. Breaths under two seconds get one tick per breath.
  // shortcut: a phase is capped at 240 s, so ticks stop 4 minutes into an open hold; loop them if holds get that long
  const ticks = (d, fn) => { const n = d < 2 ? 1 : Math.floor(d + .01); for (let s = 0; s < n; s++) fn(s, n); };
  const wood = (f, at, v) => { P(f, f * .96, .13, v, { at, atk: .003, pluck: 1 }); P(f * 2.4, f * 2.4, .05, v * .3, { at, atk: .002, pluck: 1 }); };
  const bell = (f, at, v, len) => { P(f, f, len, v, { at, atk: .006, pluck: 1 }); P(f * 2.76, f * 2.76, len * .4, v * .2, { at, atk: .004, pluck: 1 }); };
  // belly, ribs, chest
  const N = [130.8, 196, 329.6], V = [.2, .15, .13], ty = i => i ? 'sine' : 'triangle';
  return [
    { id: 'chord', name: 'Chord',
      snd(k, d, T, A) {
        // the second sip of a sigh keeps the chord and adds one higher note, instead of starting again from the bottom
        if (k === 'in' && A.seg.a) { N.forEach((f, i) => T(f, f, d, V[i] * .75, { atk: .12, rel: .1, type: ty(i) })); P(392, 392, d, .12, { atk: d * .6, rel: .1 }); }
        else if (k === 'in') N.forEach((f, i) => T(f, f, d * (1 - i * .24), V[i], { at: d * i * .24, atk: d * .34, rel: .1, type: ty(i) }));
        if (k === 'hold') N.forEach((f, i) => T(f, f, d, V[i] * .75, { atk: .15, type: ty(i) }));
        // the top note leaves first, then the middle, then the low, so only one thing changes at a time
        if (k === 'out') [2, 1, 0].forEach((i, j) => { const len = d * (j + 1) / 3, o = { atk: .15, rel: d / 3 * .95 }; P(N[i], N[i], len, V[i] * .8, o); if (!i) P(N[0] * 2, N[0] * 2, len, .06, o); });
        if (k === 'empty') T(65.4, 65.4, d, .16, { atk: 1.5, type: 'triangle' });
        ticks(d, s => wood({ in: 784, hold: 587.3, out: 392, empty: 293.7 }[k], s, k === 'empty' ? .12 : .26));
      } },
    { id: 'tide', name: 'Tide',
      snd(k, d, T, A) {
        // each breath moves to the next chord of a slow four-chord tune; the seconds climb a ladder of notes going in and step down going out
        const r = [130.8, 110, 87.3, 98][((A.seg.n || A.seg.r || 1) - 1) % 4], S = [523.3, 587.3, 659.3, 784, 880, 1046.5, 1174.7, 1318.5];
        const lp = { in: [300, 2000], hold: [2000, 1500], out: [1700, 260], empty: [320, 320] }[k], v = k === 'empty' ? .5 : 1;
        const o = { atk: k === 'in' ? d * .75 : .3, rel: k === 'out' ? d * .75 : .3, lp: [lp] };
        P(r * 2, r * 2, d, .11 * v, { ...o, type: 'sawtooth' }); P(r * 3, r * 3, d, .08 * v, { ...o, type: 'sawtooth' }); P(r * 2, r * 2, d, .1 * v, { ...o, lp: null });
        ticks(d, (s, n) => { const i = k === 'in' ? Math.min(s + (A.seg.a ? 3 : 0), 7) : k === 'out' ? clamp(n - 1 - s, 0, 7) : k === 'hold' ? 5 : 0; bell(S[i] / (k === 'empty' ? 2 : 1), s, k === 'empty' ? .08 : .17, .7); });
      } },
  ];
})();
