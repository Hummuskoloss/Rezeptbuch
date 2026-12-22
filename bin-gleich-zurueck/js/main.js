'use strict';
// Runs the game: title, flight, the fall, and the end of everything.
const Game = (() => {
  const canvas = UI.$('view'), reduced = matchMedia('(prefers-reduced-motion: reduce)'), coarse = matchMedia('(pointer: coarse)');

  // ---- what is remembered between visits ----
  const STORE = 'bin-gleich-zurueck', saved = { best: 0, fastest: 0, trips: 0, sound: true }, seen = new Set();
  function load(data) { for (const k in saved) if (typeof data?.[k] === typeof saved[k]) saved[k] = data[k]; for (const id of data?.seen || []) if (Notes.list[id]) seen.add(id); }
  const memory = () => ({ ...saved, seen: [...seen] });
  function save() { try { localStorage.setItem(STORE, JSON.stringify(memory())); } catch { /* private windows may refuse */ } }

  let R, W = 1, H = 1, aspect = 1, scene = new Scene(), world = new World();
  let own = 0, crashes = 0, lastNote = null;        // own time of earlier attempts on this journey, crashes in a row
  let spin = 0, time = 0, moved = 0, last = 0, stale = true;
  const hand = { long: 0, short: .3, speed: .3 }, fx = { fringe: 0, white: 0, dark: 0, freeze: 0, exposure: 1, dial: .6 };
  const look = { from: 0, to: 0, t: 1, now: Eras.blend(0, 0, 0) };
  const sign = { swing: .16, speed: 0, fall: -1, gone: -1, m: null, at: null };

  // ---- camera travel between named places ----
  const way = { a: 'title', b: 'title', t: 1, seconds: 1, late: false };
  const spot = q => typeof q === 'string' ? Camera.place(q, aspect) : q;
  function go(name, seconds, late = false) { Object.assign(way, { a: way.t >= 1 ? way.b : pose(), b: name, t: 0, seconds: reduced.matches ? Math.min(seconds, .8) : seconds, late }); }
  function pose() {
    const t = clamp(way.t), a = spot(way.a), b = spot(way.b), s = t * t * t * (t * (t * 6 - 15) + 10), p = Camera.between(a, b, s);
    // On the way into the hole the camera turns around only after everything ahead has gone dark.
    if (way.late) { const k = smooth(.36, 1, t); for (const q of ['back', 'roll', 'y']) p[q] = mix(a[q], b[q], k); p.rc = 1 + Math.exp(mix(Math.log(a.rc - 1), Math.log(b.rc - 1), Math.pow(t, 1.6))); }
    return p;
  }

  // ---- picture quality follows the speed of the device ----
  const quality = { scale: 1, best: 1, sum: 0, n: 0, before: 0, useless: 0, calm: 0, locked: false };
  function fit() {
    const box = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    W = Math.max(1, box.width); H = Math.max(1, box.height); aspect = W / H;
    const w = Math.round(W * dpr), h = Math.round(H * dpr), budget = coarse.matches ? 1.0e6 : 1.9e6;
    quality.best = Math.min(1, Math.sqrt(budget / (w * h))); quality.scale = Math.min(quality.scale, quality.best);
    if (R?.disk) R.resize(w, h, quality.scale);
    // The sign gets the room above the plate with the button; in tall windows it shares it with the hole.
    const plate = document.querySelector('#title .plate').getBoundingClientRect(), wide = aspect > 1, middle = plate.width ? (plate.left + plate.width / 2) / W * 2 - 1 : -.5;
    const room = wide ? Math.max(H * .3, plate.top - H * .02) : H * .37, width = Math.min(wide ? plate.width * 1.02 : W * .88, room / Sign.ratio);
    sign.at = { x: wide ? middle : 0, y: 1 - (wide ? Math.max(H * .012, (room - width * Sign.ratio) * .55) + width * Sign.ratio / 2 : H * .035 + width * Sign.ratio / 2) / H * 2, width: width / W, yaw: wide ? .16 : .07, pitch: -.04 };
    stale = true;
  }
  function tune(dt) {
    if (quality.locked || document.hidden || dt > .4) return;
    quality.sum += dt; if (++quality.n < 40) return;
    const mean = quality.sum / quality.n; quality.sum = quality.n = 0;
    if (mean > .0205 && quality.scale > .34) {
      // Some devices are held at 30 frames whatever we draw; then a smaller picture would be for nothing.
      if (quality.before && mean > quality.before * .93) { if (++quality.useless > 1) { quality.scale = Math.min(quality.best, quality.scale / .74); quality.locked = true; fit(); return; } } else quality.useless = 0;
      quality.before = mean; quality.calm = 0; quality.scale = Math.max(.34, quality.scale * .86); fit();
    } else if (mean < .0172 && quality.scale < quality.best && ++quality.calm > 9) { quality.calm = 0; quality.before = 0; quality.scale = Math.min(quality.best, quality.scale * 1.1); fit(); }
  }

  // ---- trips ----
  function start(from = 0, fresh = true) {
    if (fresh) { own = 0; crashes = 0; }
    world = new World({ from, ease: Math.min(1, Math.max(0, crashes - 1) * .34), seen, flat: Math.sin(Math.abs(Camera.place('play', aspect).elev) * Math.PI / 180) + .02 });
    scene.reset(); lastNote = null; story = null;
    Object.assign(look, { from: world.era, to: world.era, t: 1, now: Eras.blend(world.era, world.era, 0) });
    const falls = sign.fall < 0 && UI.mode === 'title'; if (falls) sign.fall = 0;
    go('play', UI.mode === 'title' ? 3 : 2.4);
    UI.chapter(); UI.clearMail(); UI.show('launch'); UI.lights(3); tell(world);
    Sound.start(saved.sound); Sound.era(world.era); Sound.launch(falls);
    document.activeElement?.blur(); saved.trips++; save();
    lesson = saved.trips > 3 || from ? 9 : 0;
  }
  function home() { world = new World({ seen }); world.ghost = false; }

  // First steps, shown one after the other and only on the first trips.
  let lesson = 0, lessonLeft = 0;
  function teach(dt) {
    const by = coarse.matches ? 'Finger auf den Bildschirm.' : 'Leertaste oder Maustaste.';
    if (world.waiting) { if (lesson !== 1) { UI.hint('hold', 'Halten', `Schub weg vom Loch. ${by}`); if (lesson < 9) lesson = 1; } return; }
    if (lesson === 9) { UI.hint(); lesson = 10; }
    if (lesson > 9) return;
    lessonLeft -= dt;
    if (lesson === 1) { UI.hint('free', 'Loslassen', 'Das Loch zieht dich zu sich.'); lesson = 2; lessonLeft = 4; }
    else if (lesson === 2 && lessonLeft < 0) { UI.hint('plain', 'Kugeln sammeln', 'Allem anderen ausweichen. Drei Lichter schützen dich.'); lesson = 3; lessonLeft = 5; }
    else if (lesson === 3 && lessonLeft < 0) { UI.hint('plain', 'Trau dich näher ran', 'Direkt am Loch vergeht zu Hause die meiste Zeit.'); lesson = 4; lessonLeft = 5; }
    else if (lesson === 4 && lessonLeft < 0) { UI.hint(); lesson = 10; }
  }

  function react(e) {
    scene.react(e, world, look.now);
    const say = text => { const [x, y] = Camera.project(shot, aspect, scene.az, Math.max(1.6, world.R)); UI.word(text, (x + 1) / 2 * W, (1 - y) / 2 * H - 44); };
    switch (e.type) {
      case 'launch': Sound.thrust(true); break;
      case 'thrust': Sound.thrust(true); break;
      case 'coast': Sound.thrust(false); break;
      case 'era': Object.assign(look, { from: e.era - 1, to: e.era, t: 0 }); UI.chapter(Eras.list[e.era].name, Eras.list[e.era].span); Sound.era(e.era); fx.fringe = Math.max(fx.fringe, .5); crashes = 0; break;
      case 'note': lastNote = e.note; seen.add(e.note.id); UI.mail(e.note); UI.counts(seen.size); Sound.mail(e.note.from); break;
      case 'pearl': Sound.pearl(e.streak); break;
      case 'shield': UI.lights(world.shield); Sound.shield(); break;
      case 'dish': UI.lights(world.shield); Sound.dish(); say('Auflauf!'); break;
      case 'near': Sound.near(); say('Knapp!'); break;
      case 'hit': UI.lights(world.shield); Sound.hit(); fx.fringe = 1; fx.freeze = .07; say('Aua!'); buzz(40); break;
      case 'rescue': UI.lights(world.shield); Sound.rescue(); fx.fringe = 1; say('Notschub!'); buzz(60); break;
      case 'edge': Sound.edge(true); break;
      case 'clear': Sound.edge(false); break;
      case 'crash': Sound.crash(); fx.fringe = 1.4; fx.freeze = .12; buzz(120); lose(1.1); break;
      case 'fall': lose(.25); break;
      case 'end': finish(); break;
    }
  }
  const buzz = ms => { try { navigator.vibrate?.(ms); } catch { /* not everywhere */ } };

  // The fall: the ship is lost, the camera follows it down and looks back.
  let lost = 0;
  function lose(wait) {
    lost = wait; UI.show('fall'); UI.hint(); UI.chapter(); UI.clearMail(); Sound.thrust(false); Sound.edge(false);
    own += world.t; crashes++; record();
  }
  // Compares the trip with earlier ones; the first of its kind has nothing to be compared with.
  let news = '';
  function record() {
    const p = world.p, far = saved.best, quick = saved.fastest;
    saved.best = Math.max(far, p);
    news = !far ? '' : p > far + 1e-6 ? 'So weit bist du noch nie gekommen.' : `Dein Rekord: ${Eras.words(Eras.logYears(far), true)}`;
    if (p >= 7) {
      saved.fastest = quick ? Math.min(quick, own) : own;
      news = !quick ? '' : own < quick ? 'So schnell warst du noch nie am Ende der Zeit.' : `Dein schnellstes Ende der Zeit: ${Eras.trip(quick)}`;
    }
    save();
  }
  function bill(done = false) {
    const era = world.era;
    UI.over({ own, log: Eras.logYears(world.p), last: done ? Notes.list.at(-1) : lastNote, record: news, done, again: done ? 'Noch ein Universum' : era ? `Weiter: ${Eras.list[era].name}` : 'Noch mal' });
    UI.counts(seen.size); quiet = .9;
  }
  let quiet = 0;                                     // short pause before menus react, so a panicked key press starts nothing

  // ---- the end of everything ----
  let story = null;
  const polar = P => [Math.atan2(P[0], P[2]), Math.hypot(P[0], P[2]), P[1]];
  function finish() {
    own += world.t; record(); UI.show('finale'); UI.hint(); UI.chapter(); UI.clearMail(); Sound.thrust(false); Sound.edge(false); Sound.evaporate();
    const at = (t, run) => ({ t, run }), end = Notes.list.at(-1);
    story = { t: 0, room: false, ship: 0, dish: 0, glow: 0, bang: -1, steps: [
      at(3.3, () => { fx.white = 1; story.room = true; go('room', .01); Sound.hush(); }),
      at(4.6, () => UI.line('10¹⁰⁰ Jahre')), at(7.2, () => UI.line('Das Loch ist verdampft.')), at(10, () => UI.line('Es gibt nichts mehr.')), at(12.8, () => UI.line()),
      at(13.6, () => { UI.line('Nur dich.'); story.ship = .001; Sound.motif(); }), at(16.4, () => { UI.line('Und einen Auflauf.'); story.dish = .001; Sound.simmer(); }), at(19.6, () => UI.line()),
      at(20.6, () => { UI.line('Pling.', 'ding'); Sound.pling(); }), at(21.7, () => { UI.line(); story.glow = .001; Sound.kindle(); }),
      at(24.2, bang), at(27.4, () => UI.line('13,8 Milliarden Jahre später', 'light')),
      at(31, () => { UI.line(); lastNote = end; seen.add(end.id); save(); UI.counts(seen.size); UI.mail(end, 0, true); Sound.mail('kim'); }),
      at(36, () => { UI.clearMail(); world.p = 7; sign.gone = 0; bill(true); }),
    ] };
  }
  // A new universe, with a new hole in it. Same shop door.
  function bang() {
    story.room = false; story.bang = 0; fx.white = 1; fx.exposure = 9; home(); world.ghost = true; scene.reset();
    Object.assign(look, { from: 0, to: 0, t: 1, now: Eras.blend(0, 0, 0) }); Object.assign(way, { a: 'title', b: 'title', t: 1 }); Object.assign(sign, { fall: -1, gone: -1, swing: .5, speed: 0 });
    for (let i = 0; i < 9; i++) scene.burst(60, i * .7, 2.4, look.now.spark, { speed: 15, size: .12, life: 2.6, stretch: 2 });
    Sound.bang();
  }
  function play(dt) {                                // holding the button makes the end of time pass faster
    story.t += dt * (hold && story.t > 4 ? 3 : 1);
    while (story.steps.length && story.steps[0].t <= story.t) story.steps.shift().run();
    if (!story) return;
    if (story.ship) story.ship = Math.min(1, story.ship + dt * .9); if (story.dish) story.dish = Math.min(1, story.dish + dt * .7); if (story.glow) story.glow = Math.min(1, story.glow + dt * .42);
    if (story.bang >= 0) story.bang += dt;
  }
  // Nothing but white, a ship and dinner.
  function room(view) {
    const s = scene, v = view, wide = aspect > 1; s.models = []; s.nSprites = s.nRibbon = 0; s.strokes.fill(0); s.inks.fill(0); s.rings.fill(0);
    const glow = story.glow, hot = glow * glow, t = story.t, size = wide ? 1 : .62;
    const put = (mesh, x, y, k, S, rot, tint = [1, 1, 1, 0]) => {
      const grow = 1 - Math.pow(1 - k, 3), P = Camera.ahead(v, aspect, x, y + (1 - grow) * .25, 7);
      s.models.push({ mesh, m: Camera.pin(v, P, S * grow, rot), tint });
      const [az, r, h] = polar(Camera.ahead(v, aspect, x, y - .37 * (wide ? 1 : .55), 7.4)); s.sprite(3, az, r, h, .5 * S * grow, [0, 0, 0], .82 * grow * (1 - Math.min(1, glow * 3)), 0, 2.6);
      return P;
    };
    if (story.ship) put('rocket', wide ? -.30 : -.44, -.22 + .012 * Math.sin(t * 2), story.ship, .85 * size, Scene.twist(Scene.spun([1, 0, 0], .5), Scene.spun([0, 0, 1], .06 * Math.sin(t * 1.4))));
    if (story.dish) {
      const P = put('casserole', wide ? .27 : .38, -.24 + .05 * hot, story.dish, 1.05 * size, Scene.twist(Scene.spun([0, 1, 0], .5 + t * .35), Scene.spun([1, 0, 0], .62)), [1 + 26 * hot, 1 + 17 * hot, 1 + 8 * hot, 0]), [az, r, h] = polar(P);
      if (!glow) for (let i = 0; i < 9; i++) { const a = (t * .28 + i / 9) % 1; s.sprite(3, az + .05 * Math.sin(i * 9 + t * 1.3), r, h + .3 + a * 1.7 * size, (.14 + a * .34) * size, [1.1, 1.05, 1], .8 * Math.sin(a * Math.PI) * story.dish); }
      // The dish becomes the only light there is.
      else { s.sprite(0, az, r, h, 1 + glow * 3, [2.6, 1.5, .5], glow); s.sprite(0, az, r, h, .6 + hot * 9, [3, 2.3, 1.4], hot); s.sprite(4, az, r, h, 2 + hot * 9, [3, 2.6, 2], hot, t * .2); }
    }
    return s;
  }
  // Colours of the room: white, then dusk as soon as the dish lights up.
  function void_() {
    const k = smooth(0, .5, story.glow), sky = mix3([4.4, 4.4, 4.4], [.13, .02, .02], k), dim = 1 - .75 * k;
    return { sky: [sky, sky, sky, [0, 0, 0]], stars: 0, gain: 1, dense: 0, glow: 0, light: { key: [1.15 * dim, 1.1 * dim, 1.05 * dim], ambient: [.34 * dim, .34 * dim, .37 * dim], rim: [.1 + .9 * k, .1 + .5 * k, .1], hole: [0, 0, 0] } };
  }

  // ---- one frame ----
  let shot = Camera.view(Camera.place('title', 1.6));   // camera of the current frame, without shaking
  function tell(w) { UI.clock(own + (w.over ? 0 : w.t * (w.waiting ? 0 : 1)), Eras.logYears(w.p), w.waiting ? null : w.rate); }

  function advance(dt) {
    const mode = UI.mode;
    way.t += dt / way.seconds;
    if (mode === 'launch' && way.t > .82) { UI.show('play'); if (world.from) UI.chapter(Eras.list[world.era].name, Eras.list[world.era].span); }
    if (quiet > 0 && (quiet -= dt) <= 0) UI.readyAgain();
    if (fx.freeze > 0) { fx.freeze -= dt; dt *= .06; }

    const from = world.s, n = Math.max(1, Math.ceil(dt * 60 - .01));
    for (let i = 0; i < n; i++) { world.step(dt / n, mode === 'play' && hold); for (const e of world.events) react(e); }
    moved = world.s - from; spin += moved + (mode === 'over' || mode === 'fall' ? dt * .12 : 0); time += dt * world.scale;

    if (UI.mode === 'play') { tell(world); teach(dt); Sound.depth(World.pull(world.h), world.h, world.p); }
    if (UI.mode === 'fall' && lost > -9 && (lost -= dt) <= 0) {
      if (lost > -8) { lost = -10; go('lost', 4.2, true); Sound.fall(); }
    }
    if (UI.mode === 'fall' && way.b === 'lost' && way.t > .93) bill();
    if (story) play(dt);

    look.t = Math.min(1, look.t + dt / 5); if (look.t < 1 || look.stale) { look.now = Eras.blend(look.from, look.to, smooth(0, 1, look.t)); look.stale = look.t < 1; }
    const deep = world.waiting ? .3 : World.pull(world.h), speed = mode === 'fall' || mode === 'over' ? 3 : mode === 'title' || mode === 'launch' ? .25 : .1 + 1.15 * deep;
    hand.speed = ease(hand.speed, speed, 3, dt); hand.long = (hand.long + hand.speed * TAU * dt) % (TAU * 12); hand.short = hand.long / 12 + .3;
    fx.fringe = ease(fx.fringe, 0, 4.5, dt); fx.white = ease(fx.white, 0, story?.bang >= 0 ? 1.1 : 2.2, dt); fx.exposure = ease(fx.exposure, 1, 1.4, dt);
    fx.dial = ease(fx.dial, mode === 'title' ? .75 : mode === 'over' || mode === 'fall' || story ? 0 : 1, 3, dt);
    fx.dark = ease(fx.dark, mode === 'play' && world.edge && !world.over ? .16 : 0, 5, dt);
    if (sign.fall >= 0) sign.fall += dt / 2.7;
    if (sign.gone >= 0) sign.gone += dt / 1.2;
    sign.speed += (-sign.swing * 5.2 - sign.speed * .35) * dt; sign.swing += sign.speed * dt;
  }

  function paint(dt) {
    const p = pose(), mode = UI.mode, still = reduced.matches ? 0 : 1, inRoom = story?.room, L = look.now;
    // The camera breathes on the title and leans with the ship in flight.
    const lively = mode === 'title' || mode === 'over' && way.b !== 'lost' ? 1 : 0, flight = mode === 'play' || mode === 'pause' || mode === 'launch' ? smooth(.8, 1, way.t) : 0;
    p.elev += still * (lively * 1.5 * Math.sin(time * .23) + flight * (world.h - .6) * 3); p.roll += still * (lively * 1.2 * Math.sin(time * .17) - flight * world.v * 1.6);
    p.rc *= 1 - flight * .05 * (1 - clamp(world.h));
    if (story?.bang >= 0) { const k = Math.exp(-story.bang * 1.15); p.fov += k * 70; p.roll += k * 80; }
    if (story && !story.room && story.bang < 0) p.rc = mix(p.rc, 12, smooth(0, 3.2, story.t));
    const v = shot = Camera.view(p), shake = scene.shake * scene.shake * still;
    let mass = 1, warm = 0;
    if (world.p > 6 && !(story?.bang >= 0)) { mass = mix(1, .62, smooth(6, 7, world.p)); warm = .55 * smooth(6, 7, world.p); }
    if (story && story.bang < 0) { mass = inRoom ? .0006 : mix(mass, .02, Math.pow(clamp(story.t / 3.2), 2.2)); warm += Math.pow(clamp(story.t / 3.2), 3) * 9; }
    scene.eye = [0, Math.sin(v.elev) * v.rc, Math.cos(v.elev) * v.rc];
    if (['title', 'launch', 'play', 'pause'].includes(mode)) UI.place(Camera.shadow(v, Math.max(mass, .8), W, H));

    const S = inRoom ? void_() : L, view = {
      ...v, roll: v.roll + shake * .012 * Math.sin(time * 71), shift: [v.shift[0] + shake * .022 * Math.sin(time * 83), v.shift[1] + shake * .03 * Math.sin(time * 97 + 1)],
      mass, turn: .8 + spin * .09, spin, time, drift: dt > 0 ? moved / dt : 0,
      look: { uSkyBase: S.sky[0], uSkyA: S.sky[1], uSkyB: S.sky[2], uSkyC: S.sky[3], uStars: S.stars, uSkyGain: S.gain, uThick: p.thick, uDense: S.dense, uGlow: S.glow, uDoppler: .5, uHeat: L.heat, uWakeColor: inRoom ? [0, 0, 0] : L.wake, uHawking: inRoom ? 0 : warm, uDial: inRoom ? 0 : fx.dial, uHands: [hand.long % TAU, clamp(hand.speed * 1.5, .5, 5), hand.short % TAU, .5] },
      light: inRoom ? S.light : { key: L.key, ambient: L.ambient, rim: L.rim, hole: L.ramp[3].map(c => c * .8) },
      galaxy: neighbour(v),
      finish: { uFringe: still * (fx.fringe * .011 + (world.edge && !world.over ? .003 : 0)), uWhite: still ? fx.white : 0, uDark: fx.dark, uExposure: fx.exposure, uBloomGain: inRoom ? mix(.006, .07, smooth(0, .5, story.glow)) : .07 },
    };
    if (L !== R.shown) { R.setRamp(L.ramp); R.shown = L; }
    let things = null;
    if (inRoom) things = room(v);
    else if (v.rc > 2.2) { scene.build(world, dt, L, L.danger); hangSign(v); things = scene; }
    R.draw(view, dt, things);
  }

  function hangSign(v) {
    if (sign.fall >= 1 || sign.gone >= 1) return;
    let pull = 0;
    if (sign.fall < 0) sign.m = Sign.hang(v, aspect, { ...sign.at, y: sign.at.y + smooth(0, 1, sign.gone) * 1.6, swing: sign.swing });     // on the title it hangs in front of the camera ...
    else {                                           // ... then it stays behind and falls, slower towards the end so it can be seen
      const R0 = Math.hypot(sign.m[12], sign.m[13], sign.m[14]), R1 = mix(R0, 1.2, 1 - Math.pow(1 - sign.fall, 1.35) * (1 - .25 * sign.fall));
      pull = Math.pow(R0, 1.5) - Math.pow(R1, 1.5);
    }
    scene.models.push({ mesh: 'sheet', m: sign.m, tint: [1, 1, 1, 0], sheet: Sign.clock(hand.long, hand.short), pull });
  }

  // While the Sun closes down, the Andromeda galaxy moves in next door: first a speck, in the end half the sky.
  function neighbour(v) {
    const k = (world.p - 4.06) / .94; if (k <= 0 || k >= 1.25 || story) return null;
    const { fwd, right, up } = Renderer.axes(v), ty = Math.tan(v.fov / 2), wide = aspect > 1, x = ((wide ? .84 : .42) - v.shift[0]) * ty * aspect, y = ((wide ? .62 : .80) - v.shift[1]) * ty;
    return [...norm([0, 1, 2].map(i => fwd[i] + right[i] * x + up[i] * y)), (wide ? .62 : .5) * Math.pow(smooth(0, 1.05, k), 1.3) * smooth(1.25, 1.02, k) + .002];
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = clamp((now - last) / 1000, 0, .1), raw = (now - last) / 1000; last = now;
    if (!R?.disk || document.hidden) return;
    if (UI.mode === 'pause') { if (stale) { paint(0); stale = false; } return; }
    tune(raw); advance(dt); paint(dt); stale = false;
  }

  // ---- input ----
  let hold = false; const down = new Set();
  const press = (id, on) => { if (on) down.add(id); else down.delete(id); hold = down.size > 0; };
  const flying = () => ['play', 'launch', 'finale', 'fall'].includes(UI.mode);
  const KEYS = new Set([' ', 'Enter', 'ArrowUp', 'w', 'W']);
  function pause(on) {
    if (on && UI.mode === 'play') { UI.$('paused-text').textContent = `Zu Hause sind ${Eras.words(Eras.logYears(world.p), true)} vergangen. Die warten auch noch länger.`; UI.show('pause'); UI.clearMail(); Sound.pause(true); down.clear(); hold = false; }
    else if (!on && UI.mode === 'pause') { UI.show('play'); document.activeElement?.blur(); Sound.pause(false); }
  }
  const ACTIONS = {
    fridge: () => { UI.fridge(seen); Sound.fridge(true); },
    sound: () => { saved.sound = !saved.sound; UI.sound(saved.sound); Sound.start(saved.sound); save(); },
    fresh: () => start(0),
    copy: async button => {
      const text = `Ich war ${Eras.trip(own)} weg. Zu Hause sind ${Eras.words(Eras.logYears(world.p), true)} vergangen.\n„Bin gleich zurück“, ein Spiel über ein schwarzes Loch und einen Auflauf.${location.protocol === 'https:' && !window.claude ? `\n${location.href.split(/[?#]/)[0]}` : ''}`;
      try { await navigator.clipboard.writeText(text); button.textContent = 'Kopiert'; } catch { button.textContent = 'Geht hier nicht'; }
      setTimeout(() => { button.textContent = 'Kopieren'; }, 2200);
    },
  };
  function listen() {
    for (const t of ['pointerdown', 'keydown']) addEventListener(t, () => Sound.sleep(false), true);
    addEventListener('pointerdown', e => { if (e.button || e.target.closest('button, dialog, a')) return; if (flying()) { e.preventDefault(); press(e.pointerId, true); } });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, e => press(e.pointerId, false));
    canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
    addEventListener('contextmenu', e => { if (flying()) e.preventDefault(); });
    addEventListener('keydown', e => {
      if (UI.$('fridge').open || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') { e.preventDefault(); pause(UI.mode === 'play'); }
      else if (e.key === 'm' || e.key === 'M') ACTIONS.sound();
      else if (KEYS.has(e.key) && flying()) { e.preventDefault(); if (!e.repeat) press('key', true); }
      else if (KEYS.has(e.key) && (e.repeat || quiet > 0)) e.preventDefault();      // a held key must not start the next trip
    });
    addEventListener('keyup', e => { if (KEYS.has(e.key)) press('key', false); });
    addEventListener('blur', () => { down.clear(); hold = false; pause(true); Sound.sleep(true); }); addEventListener('focus', () => Sound.sleep(false));
    document.addEventListener('visibilitychange', () => { if (document.hidden) pause(true); Sound.sleep(document.hidden); });
    addEventListener('resize', fit); new ResizeObserver(fit).observe(canvas);
    UI.$('start').onclick = () => start(0);
    UI.$('pause').onclick = () => pause(true); UI.$('resume').onclick = () => pause(false);
    UI.$('again').onclick = () => { if (quiet <= 0) world.p >= 7 ? start(0) : start(world.era, false); };
    UI.$('shut').onclick = () => UI.$('fridge').close(); UI.$('fridge').addEventListener('close', () => Sound.fridge(false));
    UI.$('fridge').addEventListener('click', e => { if (e.target === UI.$('fridge')) UI.$('fridge').close(); });
    for (const b of document.querySelectorAll('[data-do]')) b.onclick = () => { if (quiet <= 0) ACTIONS[b.dataset.do](b); };
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); pause(true); R.disk = null; });
    canvas.addEventListener('webglcontextrestored', () => light());
  }

  // ---- boot ----
  async function light() {                          // builds everything the graphics card needs; again after it was reset
    R = new Renderer(canvas); Lens.state.rc = 0;
    await R.boot(UI.progress, Math.min(innerWidth, innerHeight) < 600 ? 512 : 1024);
    await Promise.race([document.fonts.load('100px Shrikhand', 'Bin gleich zurück'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
    R.setPicture(Sign.paint()); fit();
    for (const f of ['Kalam', 'Courier Prime', 'UnifrakturMaguntia', 'Reenie Beanie']) document.fonts.load(`20px "${f}"`).catch(() => {});      // so that no note appears in the wrong hand
  }
  async function boot(data) {
    try { load(JSON.parse(localStorage.getItem(STORE) || '{}')); } catch { /* nothing stored */ }
    load(data?.memory);
    UI.counts(seen.size); UI.sound(saved.sound);
    listen();
    try { await light(); } catch (e) {
      console.error(e);
      UI.sorry(e.message === 'no-webgl2' ? 'Dein Browser kann kein WebGL 2. Damit wird das schwarze Loch gezeichnet. Mit einem aktuellen Chrome, Firefox oder Safari klappt es.' : 'Die Grafik ließ sich nicht starten. Lade die Seite bitte neu.');
      return;
    }
    home(); requestAnimationFrame(t => { last = t; frame(t); }); UI.show('title');
  }

  const hot = window.claude?.hot;
  try { hot?.snapshot?.(() => ({ memory: memory() })); } catch { /* only inside claude.ai */ }
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);

  return { get world() { return world; }, get scene() { return scene; }, get renderer() { return R; }, get shot() { return shot; }, get hold() { return hold; }, get story() { return story; }, quality, look, fx, way, sign, seen, saved, start, advance, paint };
})();
