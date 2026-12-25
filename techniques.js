// Every breathing technique, as data. A step is [kind, seconds, extras].
// Kinds: in, hold (lungs full), out, empty (lungs empty). Extras: word, tip, side (L or R ear), a/b (how full the lungs start and end, 0 to 1).
const SAFE = 'Sit or lie down. Never in water or while driving. Stop if you feel faint.';
// one group of steps; the Signal style draws a group as one bar
const grp = (out, steps, x = {}) => steps.forEach(([k, d, y], ci) => out.push({ k, d, ...x, ...y, cyc: steps, ci }));
const reps = (n, steps) => out => { for (let i = 1; i <= n; i++) grp(out, steps, { n: i, of: n }); };
const REST = [['in', 2.5, { word: 'Rest, in' }], ['out', 2.5, { word: 'Rest, out' }]];

const TECH = [
  { cat: 'Calm', id: 'long', name: 'Long exhale', sub: 'In 4, out 6', len: '5 minutes', build: reps(30, [['in', 4], ['out', 6]]) },
  { cat: 'Calm', id: 'coherent', name: 'Coherent breathing', sub: 'In 5.5, out 5.5', len: '5 minutes', build: reps(27, [['in', 5.5], ['out', 5.5]]) },
  { cat: 'Calm', id: 'sigh', name: 'Double-inhale sigh', sub: 'In 2.5, sip 1, out 6.5', len: '3 minutes',
    build: reps(18, [['in', 2.5, { b: .8 }], ['in', 1, { a: .8, word: 'Sip more' }], ['out', 6.5]]) },
  { cat: 'Sleep', id: '478', name: '4-7-8', sub: 'In 4, hold 7, out 8', len: '4 breaths', build: reps(4, [['in', 4], ['hold', 7], ['out', 8]]) },
  { cat: 'Sleep', id: 'two', name: 'Two-to-one', sub: 'In 4, out 8', len: '5 minutes', build: reps(25, [['in', 4], ['out', 8]]) },
  { cat: 'Focus', id: 'box', name: 'Box breathing', sub: 'In 4, hold 4, out 4, hold 4', len: '4 minutes', build: reps(15, [['in', 4], ['hold', 4], ['out', 4], ['empty', 4]]) },
  { cat: 'Focus', id: 'triangle', name: 'Triangle', sub: 'In 4, hold 4, out 4', len: '4 minutes', build: reps(20, [['in', 4], ['hold', 4], ['out', 4]]) },
  { cat: 'Focus', id: 'equal', name: 'Equal breathing', sub: 'In 4, out 4', len: '4 minutes', build: reps(30, [['in', 4], ['out', 4]]) },
  { cat: 'Energy', id: 'wim', name: 'Wim Hof', sub: '20 breaths, then hold', len: '2 rounds', safe: 1,
    // levels change rounds and breaths only. The empty hold always ends when you tap, so no level asks you to hold longer.
    levels: [
      { id: 'beginner', name: 'Beginner', rounds: 2, breaths: 20 },
      { id: 'intermediate', name: 'Intermediate', rounds: 3, breaths: 30 },
      { id: 'advanced', name: 'Advanced', rounds: 4, breaths: 40 },
    ],
    build(out, { rounds: rs, breaths: of }) {
      for (let r = 1; r <= rs; r++) {
        for (let n = 1; n <= of; n++) grp(out, [['in', 1.6], ['out', 1.4]], { n, of, r, rs, fast: 1 });
        grp(out, [['empty', Infinity, { open: 1 }]], { r, rs }); // lasts until you tap
        grp(out, [['in', 3], ['hold', 15], ['out', 3]], { r, rs });
      }
    } },
  { cat: 'Energy', id: 'bellows', name: 'Bellows breath', sub: 'Quick breaths, one a second', len: '3 rounds', safe: 1,
    build(out) {
      for (let r = 1; r <= 3; r++) {
        for (let n = 1; n <= 20; n++) grp(out, [['in', .5], ['out', .5]], { n, of: 20, r, rs: 3, fast: 1 });
        for (let n = 0; n < 4; n++) grp(out, REST, { r, rs: 3 });
      }
    } },
  { cat: 'Body', id: 'parts', name: 'Three-part breath', sub: 'In 6, out 6', len: '4 minutes',
    build: reps(20, [['in', 6, { tip: 'Fill your belly, then ribs, then chest' }], ['out', 6, { tip: 'Empty your chest, then ribs, then belly' }]]) },
  { cat: 'Body', id: 'nostril', name: 'Alternate nostril', sub: 'In 4 one side, out 4 the other', len: '4 minutes', note: 'Close one nostril with a finger and swap sides when the words say so.',
    build: reps(15, [['in', 4, { side: 'L', word: 'In, left' }], ['out', 4, { side: 'R', word: 'Out, right' }], ['in', 4, { side: 'R', word: 'In, right' }], ['out', 4, { side: 'L', word: 'Out, left' }]]) },
  { cat: 'Hold training', id: 'ladder', name: 'Hold ladder', sub: 'Hold 30, rests get shorter', len: '6 holds', safe: 1,
    build(out) {
      [6, 6, 5, 4, 3, 2].forEach((breaths, j) => {
        for (let n = 0; n < breaths; n++) grp(out, REST, { r: j + 1, rs: 6 });
        grp(out, [['in', 3, { word: 'Fill up' }], ['hold', 30], ['out', 4]], { r: j + 1, rs: 6 });
      });
    } },
];
// the settle-in is long enough for the voice to finish her opening lines
const build = (t, level = t.levels?.[0]) => { const out = [{ k: 'prep', d: t.safe ? 11 : 4 }]; t.build(out, level); return out; };

// self-check: every technique builds, every step has a length, and only Wim Hof has an open-ended hold
console.assert(TECH.every(t => { const l = build(t); return l.length > 4 && l.every(s => s.d > 0 && (s.k === 'prep' || s.cyc)) && l.some(s => s.open) === (t.id === 'wim'); }), 'a technique list is wrong');
console.assert(TECH.find(t => t.id === 'wim').levels.every(v => build(TECH.find(t => t.id === 'wim'), v).filter(s => s.open).length === v.rounds), 'a Wim Hof level has the wrong number of rounds');
