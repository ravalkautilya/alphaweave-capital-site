/* Market charts: candles, volume, indicator lines, buy and sell arrows, an account value pane,
   a price scale on the right, dates below and a crosshair. Draws only the data it is given. */
(() => {
  'use strict';
  const NS = 'http://www.w3.org/2000/svg', MONTHS = 'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
  const UP = '#0b8a75', DOWN = '#c22f3d', INK = '#1c2b33', SOFT = '#5b6b75', BLUE = '#2f6fde', PLUM = '#a24bbd', ORANGE = '#d9541e';
  const day = iso => `${MONTHS[+iso.slice(5, 7) - 1]} ${+iso.slice(8)}, ${iso.slice(0, 4)}`;
  const num = (n, d = 2) => n.toLocaleString('en-US', {minimumFractionDigits: d, maximumFractionDigits: d});
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text !== undefined) e.textContent = text; if (cls) e.className = cls; return e; };

  function ticks(low, high, wanted) {
    const rough = (high - low) / wanted || 1, power = 10 ** Math.floor(Math.log10(rough));
    const step = [1, 2, 2.5, 5, 10].map(m => m * power).find(s => s >= rough * .999), out = [];
    for (let n = Math.ceil(low / step - 1e-9); n <= high / step + 1e-9; n++) out.push(n * step);
    return out;
  }

  class MarketChart {
    constructor(host, {ranges = [], label = ''} = {}) {
      this.hover = null; this.range = 0;
      this.box = el('div', undefined, 'mk');
      this.head = el('div', undefined, 'mk-head'); this.read = el('p', undefined, 'mk-read'); this.tools = el('div', undefined, 'mk-tools');
      ranges.forEach(([name, bars], i) => {
        const b = el('button', name); b.type = 'button'; b.setAttribute('aria-pressed', String(!i));
        b.addEventListener('click', () => { this.range = bars; this.tools.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); this.draw(); });
        this.tools.append(b);
        if (!i) this.range = bars;
      });
      this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('role', 'img'); this.svg.setAttribute('tabindex', '0'); this.label = label;
      this.head.append(this.read, this.tools); this.box.append(this.head, this.svg); host.replaceChildren(this.box);
      this.svg.addEventListener('pointermove', e => this.point(e)); this.svg.addEventListener('pointerdown', e => this.point(e));
      this.svg.addEventListener('pointerleave', () => { this.hover = null; this.draw(); });
      this.svg.addEventListener('keydown', e => {
        const move = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (!move || !this.data) return;
        e.preventDefault(); this.hover = Math.max(this.from, Math.min(this.to, (this.hover ?? this.to) + move)); this.draw();
      });
      new ResizeObserver(() => { const w = this.box.clientWidth; if (w !== this.width) { this.width = w; this.draw(); } }).observe(this.box);
    }
    set(data) { this.data = data; this.hover = null; this.draw(); }
    point(e) {
      if (!this.step) return;
      const x = e.clientX - this.svg.getBoundingClientRect().left;
      const at = Math.max(this.from, Math.min(this.to, this.from + Math.floor(x / this.step)));
      if (at !== this.hover) { this.hover = at; this.draw(); }
    }
    draw() {
      const d = this.data, width = Math.floor(this.svg.getBoundingClientRect().width); if (!d || width < 120) return;
      const small = width < 560, axis = small ? 56 : 58, right = width - axis, svg = this.svg, last = d.end ?? d.dates.length - 1;
      const bars = Math.min(this.range || d.dates.length, last + 1), from = this.from = last + 1 - bars, to = this.to = last;
      const step = this.step = right / bars, x = i => (i - from + .5) * step;
      const priceH = d.compact ? 250 : small ? 250 : 320, valueH = d.value ? (small ? 110 : 130) : 0, gap = d.value ? 30 : 0, height = priceH + gap + valueH + 24;
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`); svg.style.height = height + 'px'; svg.replaceChildren();
      const add = (tag, attrs, text) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text !== undefined) n.textContent = text; svg.append(n); return n; };
      const seen = d.dates.map((_, i) => i).slice(from, to + 1);
      let low = Infinity, high = -Infinity;
      seen.forEach(i => { low = Math.min(low, d.low[i]); high = Math.max(high, d.high[i]); d.lines.forEach(l => { if (l.values[i] != null) { low = Math.min(low, l.values[i]); high = Math.max(high, l.values[i]); } }); });
      const volH = priceH * .17, pad = (high - low) * .07 || 1, top = 8, floor = priceH - volH - 6;
      low -= pad; high += pad;
      const y = v => top + (high - v) / (high - low) * (floor - top);
      const tagAt = (v, py, color) => { add('rect', {x: right + 1, y: py - 9, width: axis - 1, height: 18, rx: 2, fill: color}); add('text', {x: right + 5, y: py + 4, class: 'mk-tag'}, v); };
      // Scales first, then the marks on top.
      const taken = [y(d.close[to])];
      ticks(low, high, small ? 4 : 6).forEach(t => { const py = y(t); if (py < top + 4 || py > floor) return; add('line', {x1: 0, x2: right, y1: py, y2: py, class: 'mk-grid'}); if (taken.every(p => Math.abs(p - py) > 14)) add('text', {x: right + 6, y: py + 4}, num(t, t % 1 ? 1 : 0)); });
      const months = seen.filter(i => i > from && d.dates[i].slice(0, 7) !== d.dates[i - 1].slice(0, 7)), every = Math.ceil(months.length / (width / 62));
      months.forEach((i, n) => {
        add('line', {x1: x(i) - step / 2, x2: x(i) - step / 2, y1: 0, y2: height - 20, class: 'mk-grid'});
        if (n % every || x(i) > right - 20) return;
        const m = MONTHS[+d.dates[i].slice(5, 7) - 1];
        add('text', {x: x(i) - step / 2, y: height - 5, 'text-anchor': 'middle'}, m === 'Jan' ? d.dates[i].slice(0, 4) : m);
      });
      const most = Math.max(...seen.map(i => d.volume[i])), body = Math.max(1, Math.min(11, step * .68));
      seen.forEach(i => {
        const rise = d.close[i] >= d.open[i], color = rise ? UP : DOWN, h = d.volume[i] / most * volH;
        add('rect', {x: x(i) - body / 2, y: priceH - h, width: body, height: h, fill: color, opacity: .28});
        add('line', {x1: x(i), x2: x(i), y1: y(d.high[i]), y2: y(d.low[i]), stroke: color, 'stroke-width': Math.min(1.25, Math.max(.7, step * .2))});
        const a = y(Math.max(d.open[i], d.close[i])), b = y(Math.min(d.open[i], d.close[i]));
        add('rect', {x: x(i) - body / 2, y: a, width: body, height: Math.max(1, b - a), fill: color});
      });
      add('text', {x: 4, y: priceH - volH + 2, class: 'mk-note'}, 'Volume');
      const path = (values, yy) => { let out = '', pen = false; seen.forEach(i => { if (values[i] == null) { pen = false; return; } out += `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${yy(values[i]).toFixed(1)}`; pen = true; }); return out; };
      d.lines.forEach(l => add('path', {d: path(l.values, y), fill: 'none', stroke: l.color, 'stroke-width': 1.75, 'stroke-linejoin': 'round'}));
      const size = small ? 5 : 6;
      (d.marks || []).filter(m => m.at >= from && m.at <= to).forEach(m => {
        const up = m.side === 'buy', my = up ? y(d.low[m.at]) + 5 : y(d.high[m.at]) - 5, s = up ? 1 : -1;
        add('path', {d: `M${x(m.at)} ${my}l${-size} ${s * size * 1.7}h${size * 2}z`, fill: m.stop ? ORANGE : up ? UP : DOWN, stroke: '#fff', 'stroke-width': 1, 'paint-order': 'stroke', class: 'mk-arrow'});
      });
      tagAt(num(d.close[to]), y(d.close[to]), d.close[to] >= d.open[to] ? UP : DOWN);
      add('path', {d: `M0 ${priceH}H${right}V0`, fill: 'none', class: 'mk-axis'});
      if (d.value) {
        const base = priceH + gap, end = base + valueH, rows = d.value.lines;
        let lo = Infinity, hi = -Infinity; rows.forEach(r => seen.forEach(i => { lo = Math.min(lo, r.values[i]); hi = Math.max(hi, r.values[i]); }));
        const p = (hi - lo) * .1 || 1; lo -= p; hi += p;
        const vy = v => base + (hi - v) / (hi - lo) * valueH;
        const tags = rows.map(r => [vy(r.values[to]), r]).sort((a, b) => a[0] - b[0]);
        tags.forEach((t, i) => { if (i) t[0] = Math.max(t[0], tags[i - 1][0] + 19); });
        if (tags.length && tags.at(-1)[0] > end - 9) { tags.at(-1)[0] = end - 9; for (let i = tags.length - 2; i >= 0; i--) tags[i][0] = Math.min(tags[i][0], tags[i + 1][0] - 19); }
        ticks(lo, hi, 3).forEach(t => { const py = vy(t); add('line', {x1: 0, x2: right, y1: py, y2: py, class: 'mk-grid'}); if (tags.every(g => Math.abs(g[0] - py) > 15)) add('text', {x: right + 6, y: py + 4}, '$' + num(t, 0)); });
        add('text', {x: 4, y: base - 9, class: 'mk-title'}, d.value.title);
        rows.forEach(r => add('path', {d: path(r.values, vy), fill: 'none', stroke: r.color, 'stroke-width': 2, 'stroke-dasharray': r.dash || 'none', 'stroke-linejoin': 'round'}));
        tags.forEach(([py, r]) => tagAt('$' + num(r.values[to], 0), py, r.color));
        add('path', {d: `M0 ${end}H${right}V${base}`, fill: 'none', class: 'mk-axis'});
      }
      const at = this.hover ?? to;
      if (this.hover !== null) {
        add('line', {x1: x(at), x2: x(at), y1: 0, y2: height - 20, class: 'mk-cross'});
        const text = day(d.dates[at]), w = text.length * 6.4 + 12, left = Math.max(0, Math.min(right - w, x(at) - w / 2));
        add('rect', {x: left, y: height - 19, width: w, height: 18, rx: 2, fill: INK}); add('text', {x: left + 6, y: height - 6, class: 'mk-tag'}, text);
      }
      const parts = [el('b', `${d.name}  ${day(d.dates[at])}`), el('span', `Open ${num(d.open[at])}  High ${num(d.high[at])}  Low ${num(d.low[at])}  Close ${num(d.close[at])}`), el('span', `Volume ${num(d.volume[at], 1)}M`)];
      d.lines.filter(l => l.name).forEach(l => { const s = el('span', `${l.name} ${l.values[at] == null ? 'not ready yet' : num(l.values[at])}`); s.style.color = l.color; parts.push(s); });
      (d.value?.lines || []).forEach(l => { const s = el('span', `${l.name} $${num(l.values[at], 0)}`); s.style.color = l.color; parts.push(s); });
      const here = (d.marks || []).filter(m => m.at === at).map(m => m.text).join(' ');
      if (this.hover !== null && here) parts.push(el('strong', here));
      this.read.replaceChildren(...parts);
      svg.setAttribute('aria-label', `${this.label || d.name + ' price chart'}, ${day(d.dates[from])} to ${day(d.dates[to])}. Use the left and right arrow keys to read each day.`);
    }
  }

  const load = url => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); });
  const near = (node, act) => { const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); act(); } }, {rootMargin: '600px'}); io.observe(node); };
  const failed = node => e => { console.error(e); node.textContent = 'The chart could not load. Please refresh the page.'; };
  const press = (buttons, on) => buttons.forEach(b => b.setAttribute('aria-pressed', String(b === on)));
  const mean = (v, n) => v.map((_, i) => i < n - 1 ? null : v.slice(i - n + 1, i + 1).reduce((a, b) => a + b) / n);

  const fillTable = (body, rows) => body.replaceChildren(...rows.reverse().map(([date, stock, action, shares, price, share, why]) => {
    const tr = el('tr');
    [date, stock, action, num(shares, 0), '$' + num(price), num(share * 100, 0) + '%', why].forEach(text => tr.append(el('td', text)));
    return tr;
  }));

  // The recorded AI change: the same strategy with and without the stop the AI proposed.
  document.querySelectorAll('[data-ai-stop]').forEach(root => near(root, () => load('assets/boeing-ai-stop.json').then(file => {
    const host = root.querySelector('[data-chart]'), list = root.querySelector('[data-trades]'), said = root.querySelector('[data-said]'), table = root.querySelector('[data-trade-table]');
    const chart = new MarketChart(host, {label: 'Boeing daily candles with the strategy’s buys and sells'});
    const dates = [...root.querySelectorAll('[data-window]')], runs = [...root.querySelectorAll('[data-run]')], play = root.querySelector('[data-play]');
    let when = 'unseen', run = 'stop', timer = null, end = null;
    const show = () => {
      const w = file.windows[when], mine = w.runs[run], stop = end ?? w.dates.length - 1;
      const marks = mine.marks.map(([at, side, price, shares, why]) => ({at, side, shares, price, share: side === 'buy' ? shares * price / mine.value[at] : 0, stop: why === 'stop', text:
        side === 'buy' ? `Bought ${shares} shares at $${num(price)} at the close, above the 20-day average.` :
          why === 'stop' ? `Sold ${shares} shares at $${num(price)}: the AI’s 5% stop.` : `Sold ${shares} shares at $${num(price)} at the close, below the 20-day average.`}));
      const values = [{name: 'Without the stop', color: SOFT, values: w.runs.now.value, dash: run === 'stop' ? '5 4' : ''}];
      if (run === 'stop') values.push({name: 'With the AI’s stop', color: BLUE, values: w.runs.stop.value});
      chart.set({name: 'Boeing (BA)', ...w, end: stop, lines: [{name: '20-day average', color: PLUM, values: w.average}], marks: marks.filter(m => m.at <= stop), value: {title: 'Account value, from $10,000', lines: values}});
      for (const name of ['now', 'stop']) for (const key of ['return_pct', 'worst_fall_pct', 'trades'])
        root.querySelector(`[data-${name}-${key.replaceAll('_', '-')}]`).textContent = key === 'trades' ? w.runs[name].trades : key === 'return_pct' ? `${w.runs[name].return_pct < 0 ? '−' : '+'}${num(Math.abs(w.runs[name].return_pct))}%` : `−${num(w.runs[name].worst_fall_pct)}%`;
      said.textContent = when === 'unseen' ? 'On prices the AI was never given results for, its stop lost less. It still lost money, and 8 trades are too few to be sure.' : 'On the earlier prices the stop did slightly worse. That is why the change had to be tested on other dates too.';
      if (table) fillTable(table, marks.filter(m => m.at <= stop).map(m => [day(w.dates[m.at]), 'BA', m.side === 'buy' ? 'Bought' : 'Sold', m.shares, m.price, m.share, m.side === 'buy' ? 'Closed above the 20-day average' : m.stop ? 'The AI’s 5% stop' : 'Closed below the 20-day average']));
      if (list) list.replaceChildren(...marks.filter(m => m.at <= stop).slice(-3).reverse().map(m => { const li = el('li'); li.append(el('b', day(w.dates[m.at])), ' ' + m.text); return li; }));
    };
    const halt = () => { clearInterval(timer); timer = null; if (play) play.textContent = 'Play it day by day'; };
    dates.forEach(b => b.addEventListener('click', () => { halt(); end = null; when = b.dataset.window; press(dates, b); show(); }));
    runs.forEach(b => b.addEventListener('click', () => { run = b.dataset.run; press(runs, b); show(); }));
    play?.addEventListener('click', () => {
      if (timer) { halt(); return; }
      const total = file.windows[when].dates.length - 1;
      if (end === null || end >= total) end = 20;
      play.textContent = 'Pause';
      timer = setInterval(() => { end++; if (end >= total) { end = null; halt(); } show(); }, when === 'unseen' ? 160 : 60);
    });
    show();
  }).catch(failed(root.querySelector('[data-chart]')))));

  // The same run, small: kept-back dates, with the AI's stop.
  document.querySelectorAll('[data-ai-mini]').forEach(root => load('assets/boeing-ai-stop.json').then(file => {
    const w = file.windows.unseen, {stop, now} = w.runs;
    new MarketChart(root, {label: 'Boeing with the AI’s 5% stop'}).set({name: 'Boeing (BA)', compact: true, ...w, lines: [{name: '20-day average', color: PLUM, values: w.average}],
      marks: stop.marks.map(([at, side, price, shares, why]) => ({at, side, stop: why === 'stop', text: `${side === 'buy' ? 'Bought' : why === 'stop' ? 'AI’s stop: sold' : 'Sold'} ${shares} shares at $${num(price)}.`})),
      value: {title: 'Account value, from $10,000', lines: [{name: 'Without the stop', color: SOFT, dash: '5 4', values: now.value}, {name: 'With the AI’s stop', color: BLUE, values: stop.value}]}});
  }).catch(failed(root)));

  // One stock with bands, volume and dates.
  document.querySelectorAll('[data-stock-chart]').forEach(root => load('assets/prices-2026.json').then(file => {
    const rows = file.prices[root.dataset.stockChart], col = n => rows.map(r => r[n]), close = col(3), mid = mean(close, 20);
    const wide = close.map((_, i) => i < 19 ? null : Math.sqrt(close.slice(i - 19, i + 1).reduce((a, b) => a + (b - mid[i]) ** 2, 0) / 20) * 2);
    new MarketChart(root, {ranges: [['3 months', 63], ['6 months', 126], ['1 year', 251]]}).set({name: root.dataset.name, compact: true, dates: file.dates, open: col(0), high: col(1), low: col(2), close, volume: col(4),
      lines: [{name: '20-day average', color: BLUE, values: mid}, {color: PLUM, values: mid.map((m, i) => m === null ? null : m + wide[i])}, {name: 'Lower band', color: PLUM, values: mid.map((m, i) => m === null ? null : m - wide[i])}]});
  }).catch(failed(root)));

  // Try it: fixed rules on past prices, worked out in the browser. No AI takes part.
  const RULES = {
    trend20: {make: c => { const m = mean(c, 20); return {lines: [{name: '20-day average', color: BLUE, values: m}], hold: i => m[i] !== null && c[i] > m[i]}; }},
    trend50: {make: c => { const m = mean(c, 50); return {lines: [{name: '50-day average', color: BLUE, values: m}], hold: i => m[i] !== null && c[i] > m[i]}; }},
    bands: {make: c => {
      const m = mean(c, 20), sd = c.map((_, i) => i < 19 ? null : 2 * Math.sqrt(c.slice(i - 19, i + 1).reduce((a, b) => a + (b - m[i]) ** 2, 0) / 20)), low = m.map((v, i) => v === null ? null : v - sd[i]);
      return {lines: [{name: '20-day average', color: BLUE, values: m}, {name: 'Lower band', color: PLUM, values: low}], hold: (i, held) => m[i] !== null && (held ? c[i] < m[i] : c[i] < low[i])};
    }},
    hold: {make: () => ({lines: [], hold: () => true})}
  };
  const WHY = {trend20: ['Closed above the 20-day average', 'Closed below the 20-day average'], trend50: ['Closed above the 50-day average', 'Closed below the 50-day average'],
    bands: ['Closed below the lower band', 'Closed back at the 20-day average'], hold: ['Bought on the first day and kept', '']};

  function simulate(file, names, rule, cap, stop) {
    const first = file.dates.findIndex(d => d >= '2026-01-01'), made = {}, held = {}, trades = [], value = file.dates.map(() => null), invested = [];
    let cash = 100000, costs = 0;
    const size = Math.min(cap, 1 / names.length), price = (n, i, k = 3) => file.prices[n][i][k];
    names.forEach(n => { made[n] = RULES[rule].make(file.prices[n].map(r => r[3])); });
    const worth = i => cash + names.reduce((t, n) => t + (held[n] ? held[n].shares * price(n, i) : 0), 0);
    const sell = (n, i, at, why, stopped) => { const {shares} = held[n], fee = shares * at * .0005; cash += shares * at - fee; costs += fee; delete held[n]; trades.push({i, n, side: 'sell', shares, price: at, share: 0, why, stop: stopped}); };
    for (let i = first; i < file.dates.length; i++) {
      const out = new Set();
      names.forEach(n => {
        if (!held[n]) return;
        const line = held[n].price * (1 - stop);
        if (stop && i > held[n].i && price(n, i, 2) <= line) { sell(n, i, Math.min(line, price(n, i, 0)), `Fell ${stop * 100}% below the buy price`, true); out.add(n); }
        else if (!made[n].hold(i, true)) sell(n, i, price(n, i), WHY[rule][1]);
      });
      names.forEach(n => {
        if (held[n] || out.has(n) || !made[n].hold(i, false)) return;
        if (rule === 'hold' && trades.some(t => t.n === n)) return;
        const at = price(n, i), total = worth(i), shares = Math.floor(Math.min(total * size, cash / 1.0005) / at); if (shares < 1) return;
        cash -= shares * at * 1.0005; costs += shares * at * .0005; held[n] = {shares, price: at, i};
        trades.push({i, n, side: 'buy', shares, price: at, share: shares * at / total, why: WHY[rule][0]});
      });
      value[i] = worth(i); invested.push(1 - cash / value[i]);
    }
    let peak = 0, fall = 0; value.forEach(v => { if (v === null) return; peak = Math.max(peak, v); fall = Math.min(fall, v / peak - 1); });
    return {first, value, trades, costs, fall, made, cash: 1 - invested.reduce((a, b) => a + b) / invested.length, end: value.at(-1)};
  }

  document.querySelectorAll('[data-try-rule]').forEach(root => near(root, () => load('assets/prices-2026.json').then(file => {
    const pick = s => root.querySelector(s), stocks = [...root.querySelectorAll('[data-stock]')], tabs = pick('[data-tabs]');
    const chart = new MarketChart(pick('[data-chart]'), {label: 'Daily candles with the rule’s buys and sells', ranges: [['6 months', 126], ['3 months', 63], ['All of 2026', 251]]});
    let shown = null;
    const update = () => {
      const names = stocks.filter(b => b.getAttribute('aria-pressed') === 'true').map(b => b.dataset.stock);
      if (!names.includes(shown)) shown = names[0];
      const rule = pick('[data-rule]').value, cap = +pick('[data-cap]').value, stop = +pick('[data-stop]').value;
      const r = simulate(file, names, rule, cap, stop), kept = simulate(file, names, 'hold', cap, 0), i0 = r.first, rows = file.prices[shown], col = n => rows.slice(i0).map(x => x[n]);
      tabs.replaceChildren(...(names.length > 1 ? names : []).map(n => { const b = el('button', n); b.type = 'button'; b.setAttribute('aria-pressed', String(n === shown)); b.addEventListener('click', () => { shown = n; update(); }); return b; }));
      tabs.parentElement.hidden = names.length < 2;
      const lines = [{name: 'Your rule', color: BLUE, values: r.value.slice(i0)}]; if (rule !== 'hold') lines.unshift({name: 'Bought and kept', color: SOFT, dash: '5 4', values: kept.value.slice(i0)});
      chart.set({name: shown, dates: file.dates.slice(i0), open: col(0), high: col(1), low: col(2), close: col(3), volume: col(4), lines: r.made[shown].lines.map(l => ({...l, values: l.values.slice(i0)})),
        marks: r.trades.filter(t => t.n === shown).map(t => ({at: t.i - i0, side: t.side, stop: t.stop, text: `${t.side === 'buy' ? 'Bought' : 'Sold'} ${num(t.shares, 0)} shares at $${num(t.price)}. ${t.why}.`})),
        value: {title: 'Whole account, from $100,000', lines}});
      const put = (k, v) => { pick(`[data-out=${k}]`).textContent = v; }, money = v => '$' + num(v, 0);
      put('end', money(r.end)); put('kept', money(kept.end)); put('fall', `−${num(-r.fall * 100, 1)}%`); put('cash', num(r.cash * 100, 0) + '%'); put('trades', num(r.trades.length, 0)); put('costs', money(r.costs));
      const gap = r.end - kept.end;
      put('said', rule === 'hold' ? `Buying on the first day and keeping the shares ended 2026 at ${money(r.end)}.` : Math.abs(gap) < 1 ? 'The rule and simply keeping the shares ended level.' : `The rule ended 2026 ${money(Math.abs(gap))} ${gap > 0 ? 'ahead of' : 'behind'} buying the same stocks and keeping them.${gap > 0 ? ' One year is not proof that it works.' : ''}`);
      fillTable(pick('[data-trade-table]'), r.trades.map(t => [day(file.dates[t.i]), t.n, t.side === 'buy' ? 'Bought' : 'Sold', t.shares, t.price, t.share, t.why]));
    };
    stocks.forEach(b => b.addEventListener('click', () => {
      const on = b.getAttribute('aria-pressed') === 'true';
      if (on && stocks.filter(x => x.getAttribute('aria-pressed') === 'true').length === 1) return;
      b.setAttribute('aria-pressed', String(!on)); update();
    }));
    root.querySelectorAll('select').forEach(s => s.addEventListener('change', update));
    update();
  }).catch(failed(root.querySelector('[data-chart]')))));
})();
