'use strict';
// The sign from the shop door: painted once on a canvas, then hung into the scene as a sheet that light and gravity bend.
const Sign = (() => {
  const W = 1200, H = 1010, NAIL = [600, 62], CLOCK = [936, 716, 212];
  const CREAM = '#fff3da', RED = '#cf2a1b', INK = '#2b1216';

  function paint() {
    const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = W; c.height = H;
    const card = (inset, r) => { g.beginPath(); g.roundRect(64 + inset, 232 + inset, 1072 - inset * 2, 566 - inset * 2, r); };
    const disc = r => { g.beginPath(); g.arc(CLOCK[0], CLOCK[1], r, 0, TAU); };

    // Cord, held by a suction cup, as on any shop door.
    g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [w, color] of [[15, '#5b2a1c'], [9, '#e9c79a'], [3, '#fff0d0']]) { g.lineWidth = w; g.strokeStyle = color; g.beginPath(); g.moveTo(232, 292); g.lineTo(...NAIL); g.lineTo(968, 292); g.stroke(); }
    const cup = g.createRadialGradient(NAIL[0] - 16, NAIL[1] - 18, 4, NAIL[0], NAIL[1], 58);
    cup.addColorStop(0, 'rgba(255,255,255,.95)'); cup.addColorStop(.35, 'rgba(255,214,190,.62)'); cup.addColorStop(.8, 'rgba(214,92,70,.58)'); cup.addColorStop(1, 'rgba(255,240,225,.85)');
    g.fillStyle = cup; g.beginPath(); g.arc(...NAIL, 56, 0, TAU); g.fill();
    g.fillStyle = RED; g.beginPath(); g.arc(...NAIL, 17, 0, TAU); g.fill();

    // Card, with the clock sticking out of its lower corner.
    g.fillStyle = CREAM; card(0, 54); g.fill(); disc(CLOCK[2] + 26); g.fill();
    g.strokeStyle = RED; g.lineWidth = 11; card(25, 34); g.stroke();
    g.fillStyle = CREAM; disc(CLOCK[2] + 26); g.fill();
    g.strokeStyle = RED; g.lineWidth = 24; disc(CLOCK[2] - 8); g.stroke();
    g.fillStyle = INK;
    for (let k = 0; k < 12; k++) { g.save(); g.translate(CLOCK[0], CLOCK[1]); g.rotate(k * TAU / 12); g.fillRect(k % 3 ? -4 : -8, -CLOCK[2] + 18, k % 3 ? 8 : 16, k % 3 ? 22 : 38); g.restore(); }

    // Eyelets.
    for (const x of [232, 968]) { g.fillStyle = '#c99a4a'; g.beginPath(); g.arc(x, 296, 21, 0, TAU); g.fill(); g.fillStyle = '#4a2417'; g.beginPath(); g.arc(x, 296, 11, 0, TAU); g.fill(); }
    g.lineWidth = 9; g.strokeStyle = '#e9c79a'; for (const [x, dx] of [[232, 9], [968, -9]]) { g.beginPath(); g.moveTo(x, 296); g.lineTo(x + dx * 1.6, 281); g.stroke(); }

    // Lettering, with a slightly shifted second print like on old enamel signs.
    const write = (text, x, y, size) => { g.font = `${size}px Shrikhand`; g.fillStyle = 'rgba(43,18,22,.16)'; g.fillText(text, x + 7, y + 8); g.fillStyle = RED; g.fillText(text, x, y); };
    g.textBaseline = 'alphabetic';
    g.font = '100px Shrikhand';
    const size = Math.min(192, 100 * 880 / g.measureText('Bin gleich').width, 100 * 566 / g.measureText('zurück').width);
    write('Bin gleich', 128, 494, size); write('zurück', 128, 700, size);

    // A little wear, so it does not look printed yesterday.
    const r = random(3); g.globalCompositeOperation = 'source-atop';
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < .5 ? 'rgba(120,70,40,.05)' : 'rgba(255,255,255,.07)'; g.beginPath(); g.arc(r() * W, 200 + r() * (H - 200), 1 + r() * r() * 16, 0, TAU); g.fill(); }
    return c;
  }

  // Place on screen (x, y from -1 to 1) and width as a share of the screen. swing: radians around the suction cup.
  function hang(view, aspect, { x, y, width, swing = 0, yaw = 0, pitch = 0 }) {
    const D = 5, size = 2 * D * Math.tan(view.fov / 2) * aspect * width, h = size * H / W, { up } = Renderer.axes(view);
    const rot = Scene.twist(Scene.twist(Scene.spun([1, 0, 0], pitch), Scene.spun([0, 1, 0], yaw)), Scene.spun([0, 0, 1], swing));
    const m = Camera.pin(view, Camera.ahead(view, aspect, x, y, D), size, rot), top = .5 - NAIL[1] / H;
    for (let i = 0; i < 3; i++) { m[4 + i] *= H / W; m[12 + i] += up[i] * h * top - m[4 + i] * top; }     // turn around the cup, not the middle
    return m;
  }
  const clock = (long, short) => ({ uFace: [CLOCK[0] / W, CLOCK[1] / H, CLOCK[2], 1], uSheetSize: [W, H], uSignHands: [long, short] });

  return { paint, hang, clock, ratio: H / W };
})();
