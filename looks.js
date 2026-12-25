// The two styles. Each one is a picture drawn from the same breathing state S.
const SF = '-apple-system,BlinkMacSystemFont,"SF Pro Display",system-ui,"Segoe UI Variable Display","Segoe UI",sans-serif';
const LOOKS = [
  { id: 'grid', name: 'Grid', doneTitle: 'The grid is still.',
    // a red ball on a wire floor: the floor lifts as you breathe in and sinks as you breathe out, a hold sends one ripple outward
    draw(g, W, H, S) {
      const bg = '#D3CCC7', ink = '#151312', red = '#F0431C';
      g.fillStyle = bg; g.fillRect(0, 0, W, H);
      const A = S.screen === 'done' ? 0 : mix(-.44, .95, S.lung), rho = S.still ? S.hp * 1.7 : -9;
      const T = .86, ct = Math.cos(T), st = Math.sin(T), cy = H * .56, f = W * 1.5, sg = A < 0 ? .13 : .085;
      const z = (u, v) => { const r2 = u * u + v * v, r = Math.sqrt(r2); return A * Math.exp(-r2 / sg) + (rho > 0 ? .1 * Math.sin(Math.min(1, rho) * Math.PI / 2) * Math.exp(-((r - rho) ** 2) / .006) : 0); };
      const pr = (u, v, h) => { const d = 2.6 + v * ct - h * st, s = f / d; return [W / 2 + u * s, cy - (v * st + h * ct) * s, s]; };
      const nu = 32, nv = 32, U = 1.2, V = 1.15, row = v => { const o = []; for (let i = 0; i <= nu; i++) { const u = (i / nu * 2 - 1) * U; o.push(pr(u, v, z(u, v))); } return o; };
      g.lineWidth = .9; g.strokeStyle = ink; g.lineJoin = 'round';
      let a = row(V);
      const ball = () => { const h = z(0, 0) + .085, [x, y, s] = pr(0, 0, h); g.fillStyle = red; g.beginPath(); g.arc(x, y, s * .085, 0, 7); g.fill(); };
      for (let j = 1; j <= nv; j++) {
        const v = V - j / nv * 2 * V, b = row(v);
        for (let i = 0; i < nu; i++) {
          // the front strip inks itself in as the session goes: solid squares are time done
          const strip = j === nv - 3 && (i - 8) / 16 < S.through && i >= 8 && i < 24;
          g.fillStyle = strip ? ink : bg; g.beginPath(); g.moveTo(a[i][0], a[i][1]); g.lineTo(a[i + 1][0], a[i + 1][1]); g.lineTo(b[i + 1][0], b[i + 1][1]); g.lineTo(b[i][0], b[i][1]); g.closePath(); g.fill(); g.stroke();
        }
        a = b;
        if (j === nv / 2 + 5) ball();
      }
    } },
  { id: 'signal', name: 'Signal', ios: 1, doneTitle: 'Done',
    // a big number that gets heavier as the lungs fill, over one bar cut to scale
    draw(g, W, H, S, s) {
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      if (S.k === 'prep' || S.k === 'done') return;
      const wt = S.k === 'hold' ? 900 : s.open ? 400 : 400 + 500 * S.lung, txt = S.count;
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `${Math.round(wt)} ${W * (txt.length > 2 ? .3 : .56)}px ${SF}`; g.fillText(txt, W / 2, H * .46);
      const cyc = s.cyc, len = d => isFinite(d) ? d : 1, tot = cyc.reduce((a, c) => a + len(c[1]), 0), x = 24, w = W - 48, y = H * .71, h = 8;
      const pos = (cyc.slice(0, s.ci).reduce((a, c) => a + len(c[1]), 0) + S.p * len(s.d)) / tot * w;
      let acc = 0; g.font = `600 13px ${SF}`;
      cyc.forEach(([k, dur], j) => {
        const d = len(dur), sx = x + acc / tot * w, sw = d / tot * w - (j < cyc.length - 1 ? 4 : 0); acc += d;
        g.fillStyle = 'rgba(255,255,255,.2)'; g.beginPath(); g.roundRect(sx, y, sw, h, 4); g.fill();
        const open = !isFinite(dur), fill = open ? sw * .2 : clamp(pos - (sx - x), 0, sw), fx = open ? sx + sw * .8 * S.hp : sx;
        if (fill > 0) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(fx, y, Math.max(fill, h), h, 4); g.fill(); }
        g.fillStyle = j === s.ci ? '#fff' : 'rgba(235,235,245,.6)';
        const label = open ? 'Until you need to breathe' : { in: 'In', hold: 'Hold', out: 'Out', empty: 'Hold' }[k] + (dur % 1 || sw < 44 ? '' : ' ' + dur);
        if (sw >= 26) g.fillText(label, sx + sw / 2, y + h + 22);
      });
    } },
];
