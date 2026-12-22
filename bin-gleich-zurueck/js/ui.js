'use strict';
// Everything made of text and buttons: clock, notes, menus, fridge. The picture itself is drawn elsewhere.
const UI = (() => {
  const $ = id => document.getElementById(id);
  const make = (tag, cls = '', ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; };
  const RAISED = '⁰¹²³⁴⁵⁶⁷⁸⁹';
  // 10⁴⁰ with real raised digits, because most fonts lack the small ones.
  function rich(text) {
    const out = document.createDocumentFragment();
    for (const part of text.split(/([⁰¹²³⁴⁵⁶⁷⁸⁹]+)/)) if (part) out.append(RAISED.includes(part[0]) ? make('sup', '', part.replace(/./g, d => RAISED.indexOf(d))) : part);
    return out;
  }
  const set = (el, text) => { if (el.shown !== text) { el.shown = text; el.replaceChildren(rich(text)); } };

  // ---- notes ----
  const OFFICIAL = new Set(['post', 'bib', 'haus', 'museum', 'kult', 'sonne', 'nachruf']);
  function card(n) {
    const a = make('article', `note ${n.from}`), official = OFFICIAL.has(n.from), date = n.stamp[0].toUpperCase() + n.stamp.slice(1);
    if (official) a.append(make('header', '', Notes.senders[n.from]));
    a.append(make('p', '', n.text), make('footer', '', rich(official ? date : `${Notes.senders[n.from]}, ${n.stamp}`)));
    a.style.setProperty('--tilt', `${(((n.id * 37) % 11) - 5) * .62}deg`);
    return a;
  }
  let shown = null, timer = 0;
  function mail(n, seconds = 5.2, big = false) {
    clearTimeout(timer);
    if (shown) dismiss(shown);
    shown = card(n); $('mail').className = big ? 'big' : ''; $('mail').append(shown);
    if (seconds) timer = setTimeout(() => clearMail(), seconds * 1000);
  }
  function dismiss(el) { el.classList.add('leave'); setTimeout(() => el.remove(), 480); }
  function clearMail() { clearTimeout(timer); if (shown) dismiss(shown); shown = null; }

  // ---- the clock in the shadow ----
  const CELL = { 1: .52, 4: .79 };
  let tight = false;                                 // little room in the shadow: only the number that matters
  function place({ x, y, r }) {
    const s = document.documentElement.style;
    if (tight !== r < 66) { tight = r < 66; $('clock').classList.toggle('tight', tight); $('unit').shown = null; }
    s.setProperty('--x', `${x.toFixed(1)}px`); s.setProperty('--y', `${y.toFixed(1)}px`); s.setProperty('--r', `${r.toFixed(1)}px`);
  }
  function clock(own, log, rate) {
    set($('own'), `Du: ${Eras.clock(own)}`);
    const [number, ...unit] = Eras.words(log).split(' '), el = $('years');
    if (el.shown !== number) {
      el.shown = number;
      const [base, power] = number.split(/(?=[⁰¹²³⁴⁵⁶⁷⁸⁹])(.*)/); let wide = (power || '').length * .42;
      // Digits stand in cells of fixed width, so the number does not wobble while it runs.
      const cells = [...base].map(c => { const w = CELL[c] || (/\d/.test(c) ? .73 : .3); wide += w; if (!/\d/.test(c)) return c; const i = make('i', '', c); i.style.width = `${w}em`; return i; });
      el.replaceChildren(...cells); if (power) el.append(rich(power));
      el.style.setProperty('--size', clamp(1.5 / wide, .28, .64).toFixed(3));
    }
    set($('unit'), tight ? unit.join(' ') : `${unit.join(' ')} zu Hause`);
    set($('rate'), rate === null ? '' : `+${Eras.words(rate)}/s`);
  }
  function lights(n) {
    [...$('lights').children].forEach((e, i) => e.classList.toggle('gone', i >= n));
    $('lights').setAttribute('aria-label', n === 1 ? '1 Schutzlicht' : `${Math.max(0, n)} Schutzlichter`);
  }

  // ---- short texts over the picture ----
  function word(text, x, y) {
    const e = make('span', '', text); e.style.left = `${clamp(x, 60, innerWidth - 60)}px`; e.style.top = `${clamp(y, 40, innerHeight - 40)}px`;
    $('words').append(e); setTimeout(() => e.remove(), 1000);
  }
  let chapterTimer = 0;
  function chapter(name, span, seconds = 3.4) {
    clearTimeout(chapterTimer); const e = $('chapter');
    if (!name) { e.classList.remove('on'); return; }
    e.replaceChildren(name, make('small', '', span)); e.classList.add('on');
    chapterTimer = setTimeout(() => e.classList.remove('on'), seconds * 1000);
  }
  function hint(kind, title = '', text = '') {
    const e = $('hint');
    if (!kind) { e.className = ''; return; }
    e.replaceChildren(make('span', 'thumb'), make('p', '', make('b', '', title), text)); e.className = `on ${kind}`;
  }

  // ---- menus ----
  let mode = 'boot';
  function show(next) {
    mode = next; document.body.dataset.mode = next;
    $('paused').hidden = next !== 'pause'; $('over').hidden = next !== 'over'; $('finale').hidden = next !== 'finale';
    if (next !== 'over') $('over').classList.remove('in');
    if (next === 'title') focus($('start')); if (next === 'pause') focus($('resume'));
  }
  const focus = el => el.focus({ preventScroll: true, focusVisible: false });
  function progress(x) { $('boot-hand').style.transform = `rotate(${x * 360}deg)`; }
  function sorry(text) { $('boot').querySelector('svg').remove(); $('boot-text').className = 'sorry'; $('boot-text').textContent = text; }
  function counts(n) { for (const e of document.querySelectorAll('.count')) e.textContent = `${n}/${Notes.list.length}`; }
  function sound(on) { for (const e of document.querySelectorAll('[data-do="sound"]')) e.textContent = on ? 'Ton: an' : 'Ton: aus'; }

  // The bill after a trip: two times that do not fit together.
  function over({ own, log, last, record, again, done }) {
    const big = text => make('b', '', rich(text));
    $('away').replaceChildren('Du warst', big(Eras.trip(own)), 'weg.');
    $('home').replaceChildren('Zu Hause sind', big(Eras.words(log, true)), 'vergangen.');
    $('record').textContent = record; $('record').hidden = !record;
    $('last').replaceChildren(...(last ? [card(last)] : []));
    $('again').textContent = again;
    $('over').classList.toggle('done', !!done); show('over'); $('over').scrollTop = 0;
    settle(); $('over').classList.add('in');
  }
  // The last note appears only where nobody has to scroll for it.
  function settle() { const o = $('over'); o.classList.remove('tight'); o.classList.toggle('tight', o.scrollHeight > o.clientHeight + 1); }
  addEventListener('resize', () => { if (mode === 'over') settle(); });
  const readyAgain = () => focus($('again'));

  function fridge(seen) {
    const shelf = $('shelf'), n = seen.size, all = Notes.list.length;
    $('fridge-count').textContent = n === 0 ? 'Noch ganz leer. Die Post kommt unterwegs.' : n === all ? `Alle ${all} Zettel. Mehr Post gibt es in diesem Universum nicht.` : `${n} von ${all} Zetteln`;
    shelf.replaceChildren();
    let missing = 0;
    Eras.list.forEach((era, i) => {
      const mine = Notes.list.filter(q => !q.last && Math.min(6, Math.floor(q.p)) === i), have = mine.filter(q => seen.has(q.id));
      if (!have.length) { missing += mine.length; return; }
      shelf.append(make('h3', '', era.name, make('span', '', `, ${have.length} von ${mine.length}`)));
      group(have);
    });
    const last = Notes.list.filter(q => q.last && seen.has(q.id));
    if (last.length) { shelf.append(make('h3', '', 'Danach')); group(last); }
    if (missing && n) shelf.append(make('p', 'empty', `${missing} weitere Zettel warten in späteren Zeiten.`));
    function group(notes) {
      if (!notes.length) return;
      const g = make('div', 'group');
      for (const q of notes) { const s = make('div', 'slot', card(q)); s.style.setProperty('--magnet', ['#cf2a1b', '#2f62ad', '#e2a83a', '#3f8f5f', '#e0719a'][q.id % 5]); g.append(s); }
      shelf.append(g);
    }
    $('fridge').showModal(); shelf.scrollTop = 0;
  }

  // Lines of the finale, one at a time.
  function line(text, cls = '') {
    const f = $('finale');
    for (const e of f.children) { e.classList.remove('on'); setTimeout(() => e.remove(), 900); }
    if (!text) return;
    const e = make('p', `line ${cls}`, rich(text)); f.append(e);
    void e.offsetWidth; e.classList.add('on');
  }

  return { $, make, mail, clearMail, place, clock, lights, word, chapter, hint, show, progress, sorry, counts, sound, over, readyAgain, fridge, line, get mode() { return mode; } };
})();
