'use strict';
// The seven chapters: how much time passes at home, what the universe looks like, what flies around.
// Progress runs from 0 to 7, one step per chapter. The sky starts bright and young and ends in complete darkness.
const Eras = (() => {
  // log10 of the years that have passed at home when a chapter begins; the last value is the end of everything.
  const LOG_YEARS = [-3.35, 0, 2, 4, 8, 13, 40, 100];

  const list = [
    {
      name: 'Kurz weg', span: 'Tage',
      sky: ['#c9604f', .85, '#ee9a7c', .95, '#fff2da', 1.2, '#ffc09a', .7], stars: 1, gain: 1,
      ramp: ['#0a3d49', .4, '#1c9290', .8, '#8fe3cc', 1.1, '#f4ffee', 1.6, '#ffffff', 2.4], heat: .74, glow: 1.2, dense: 5,
      wake: ['#fff0c8', 2.4], pearl: '#ffc21a', rim: ['#fff4dc', 1.1], key: ['#fff1dc', 1.5], ambient: ['#e79a86', .55], spark: ['#ffe9b8', 2],
      danger: ['#ff4a2f', 2],
      kinds: ['rock', 'rock', 'satellite'],
    },
    {
      name: 'Ein Leben lang', span: 'Jahre',
      sky: ['#2f86b8', .8, '#7cc0d8', .95, '#fffaf0', 1.25, '#bfe9f2', .5], stars: .95, gain: 1,
      ramp: ['#5a1435', .5, '#d8365c', .95, '#ff9a7e', 1.15, '#ffeccb', 1.6, '#ffffff', 2.4], heat: .74, glow: 1.15, dense: 5,
      wake: ['#ffffff', 2], pearl: '#ffd21f', rim: ['#ffffff', 1.1], key: ['#fffaf0', 1.6], ambient: ['#7fb9d4', .6], spark: ['#fff3d0', 2],
      danger: ['#ff3b6a', 2],
      kinds: ['gnome', 'fridge', 'parcel', 'washer', 'rock'],
    },
    {
      name: 'Geschichte', span: 'Jahrhunderte',
      sky: ['#7a4a1c', .8, '#c78a3a', .9, '#ffe9b0', 1.1, '#e8a24a', .6], stars: .9, gain: 1,
      ramp: ['#0c1450', .6, '#2540b8', 1, '#6f9bf0', 1.2, '#e8f1ff', 1.6, '#ffffff', 2.4], heat: .74, glow: 1.15, dense: 5,
      wake: ['#ffe6a8', 2.2], pearl: '#ff5a3c', rim: ['#ffe7b4', 1.2], key: ['#ffe9c2', 1.5], ambient: ['#b98444', .5], spark: ['#ffe0a0', 2],
      danger: ['#ff5a1f', 2.4],
      kinds: ['column', 'pyramid', 'rock', 'column'], arcs: .18,
    },
    {
      name: 'Nach den Menschen', span: 'Jahrmillionen',
      sky: ['#3b1458', .9, '#8a2f8c', .95, '#ffa9c9', .95, '#f0609a', .8], stars: .8, gain: 1,
      ramp: ['#123a1c', .5, '#3f9a3a', .9, '#b5e34a', 1.1, '#fbffc0', 1.6, '#ffffff', 2.4], heat: .73, glow: 1.15, dense: 5,
      wake: ['#d9ff8a', 2.2], pearl: '#36d9ff', rim: ['#ffd0f0', 1.2], key: ['#ffe6f2', 1.3], ambient: ['#8a4a9a', .55], spark: ['#eaffb0', 2],
      danger: ['#ff2e9a', 2.4],
      kinds: ['bell', 'bell', 'crystal', 'rock'], arcs: .12,
    },
    {
      name: 'Die Sonne schließt', span: 'Jahrmilliarden',
      sky: ['#3a0a10', .75, '#a3261c', .95, '#ff9a4a', 1.1, '#ff5a2a', .9], stars: .6, gain: .95,
      ramp: ['#4a0a18', .6, '#e0341e', 1.1, '#ff9a3a', 1.4, '#fff0b8', 2, '#ffffff', 3], heat: .76, glow: 1.35, dense: 5,
      wake: ['#fff3c4', 2.4], pearl: '#8ff0ff', rim: ['#ffb27a', 1.3], key: ['#ffd9a8', 1.3], ambient: ['#6a2020', .6], spark: ['#ffd9a0', 2.4],
      danger: ['#6ff0ff', 2],
      kinds: ['planet', 'planet', 'rock'], arcs: .22,
    },
    {
      name: 'Letztes Licht', span: 'Es wird dunkel',
      sky: ['#04070f', .5, '#0d1a33', .5, '#35507a', .35, '#1a2f55', .3], stars: .1, gain: .7,
      ramp: ['#081425', .4, '#24507c', .6, '#7fb4d8', .8, '#e6f6ff', 1.2, '#ffffff', 2], heat: .66, glow: .8, dense: 4,
      wake: ['#cfeaff', 2], pearl: '#ffe9a8', rim: ['#a9d4ff', .9], key: ['#cfe3ff', .55], ambient: ['#0e1a30', .7], spark: ['#d8efff', 2],
      danger: ['#b48cff', 2.2],
      kinds: ['deadStar', 'crystal', 'deadStar'], arcs: .16,
    },
    {
      name: 'Das Loch verdampft', span: 'Fast vorbei',
      sky: ['#000000', 0, '#050308', .3, '#1a1220', .3, '#120a14', .2], stars: 0, gain: .5,
      ramp: ['#1c1006', .4, '#6a4418', .6, '#d8a860', .9, '#fff6e0', 1.5, '#ffffff', 2.6], heat: .66, glow: .85, dense: 3.2,
      wake: ['#fff6e6', 2.4], pearl: '#ffd98a', rim: ['#fff0d8', 1.1], key: ['#fff4e4', .8], ambient: ['#1a1410', .8], spark: ['#fff2dc', 2.6],
      danger: ['#ff5a3c', 2.4],
      kinds: ['shard', 'shard', 'deadStar'], arcs: .2,
    },
  ];

  // Unpack the colour lists once: hex and strength pairs to linear light.
  const pairs = a => { const out = []; for (let i = 0; i < a.length; i += 2) out.push(rgb(a[i], a[i + 1])); return out; };
  for (const e of list) {
    e.look = { sky: pairs(e.sky), ramp: pairs(e.ramp) };
    for (const k of ['wake', 'rim', 'key', 'ambient', 'spark', 'danger']) e.look[k] = rgb(e[k][0], e[k][1]);
    e.look.pearl = rgb(e.pearl);
  }

  // Colours and strengths between two chapters, for soft changes.
  function blend(a, b, t) {
    const A = list[a], B = list[b], m = k => mix3(A.look[k], B.look[k], t), n = k => mix(A[k], B[k], t);
    return {
      sky: A.look.sky.map((c, i) => mix3(c, B.look.sky[i], t)), ramp: A.look.ramp.map((c, i) => mix3(c, B.look.ramp[i], t)),
      wake: m('wake'), rim: m('rim'), key: m('key'), ambient: m('ambient'), spark: m('spark'), danger: m('danger'), pearl: m('pearl'),
      stars: n('stars'), gain: n('gain'), heat: n('heat'), glow: n('glow'), dense: n('dense'),
    };
  }

  const logYears = p => { const i = clamp(Math.floor(p), 0, 6); return mix(LOG_YEARS[i], LOG_YEARS[i + 1], p - i); };
  const progressAt = log => { let i = 0; while (i < 6 && LOG_YEARS[i + 1] <= log) i++; return i + clamp((log - LOG_YEARS[i]) / (LOG_YEARS[i + 1] - LOG_YEARS[i])); };

  // ---- time in words ----
  const count = (n, one, many) => `${n.toLocaleString('de-DE')} ${n === 1 ? one : many}`;
  const short = x => (x < 10 ? Math.round(x * 10) / 10 : Math.round(x)).toLocaleString('de-DE');
  const raised = n => String(n).replace(/\d/g, d => '⁰¹²³⁴⁵⁶⁷⁸⁹'[d]);
  // log = log10 of years. long: written out for sentences, otherwise compact for the clock.
  function words(log, long = false) {
    const y = Math.pow(10, Math.min(log, 18)) * (1 + 1e-9), days = y * 365.25;
    if (days < 1) return count(Math.max(1, Math.floor(days * 24)), 'Stunde', 'Stunden');
    if (days < 14) return count(Math.floor(days), 'Tag', 'Tage');
    if (days < 61) return count(Math.floor(days / 7), 'Woche', 'Wochen');
    if (y < 1) return count(Math.floor(days / 30.44), 'Monat', 'Monate');
    if (y < 1e4) return count(Math.floor(y), 'Jahr', 'Jahre');
    if (y < 1e6) return `${(Math.floor(y / 1000) * 1000).toLocaleString('de-DE')} Jahre`;
    for (const [size, abbr, one, many] of [[1e6, 'Mio.', 'Million', 'Millionen'], [1e9, 'Mrd.', 'Milliarde', 'Milliarden'], [1e12, 'Bio.', 'Billion', 'Billionen']]) {
      if (y < size * 1000) { const v = y / size, s = short(v); return long ? `${s} ${s === '1' ? one : many} Jahre` : `${s} ${abbr} Jahre`; }
    }
    return `10${raised(Math.floor(log + 1e-9))} Jahre`;
  }
  // The date on a note: "nach 3 Tagen" reads better than a running total.
  function stamp(log) {
    return 'nach ' + words(log, true).replace(/Tage$/, 'Tagen').replace(/Monate$/, 'Monaten').replace(/Jahre$/, 'Jahren');
  }
  // How long an own trip took: 107 -> "1 Minute 47 Sekunden".
  function trip(seconds) {
    const s = Math.floor(seconds), m = s / 60 | 0, r = s % 60;
    return [m ? count(m, 'Minute', 'Minuten') : '', r || !m ? count(r, 'Sekunde', 'Sekunden') : ''].filter(Boolean).join(' ');
  }
  const clock = seconds => `${seconds / 60 | 0}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

  return { list, blend, logYears, progressAt, words, stamp, trip, clock, LOG_YEARS };
})();
