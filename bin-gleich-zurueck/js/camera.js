'use strict';
// Where the camera stands in each part of the game, for any window shape, and how to get from one place to the next.
const Camera = (() => {
  const deg = Math.PI / 180;
  // a: width / height of the window. rc: distance from the hole. elev: degrees above the disk, negative = below it.
  // x, y: where the hole appears on screen, -1 to 1. back: turned away from the hole. thick: thickness of the gas.
  const PLACES = {
    title: [
      { a: .46, rc: 19, elev: 13, fov: 76, x: .06, y: -.02, roll: -14, back: 0, thick: .032 },
      { a: .95, rc: 18, elev: 12, fov: 62, x: .16, y: .02, roll: -10, back: 0, thick: .032 },
      { a: 1.6, rc: 17, elev: 11, fov: 50, x: .40, y: .04, roll: -9, back: 0, thick: .03 },
    ],
    play: [
      { a: .46, rc: 17.2, elev: -52, fov: 78, x: 0, y: -.29, roll: 0, back: 0, thick: .045 },
      { a: .9, rc: 15.5, elev: -40, fov: 70, x: 0, y: -.36, roll: 0, back: 0, thick: .045 },
      { a: 1.55, rc: 15, elev: -36, fov: 62, x: 0, y: -.42, roll: 0, back: 0, thick: .045 },
    ],
    // After the fall: just outside the hole, looking back at a universe that has shrunk to a disc of light.
    // Above the text in tall windows, beside it from 5:4 on, as in the style sheet.
    lost: [
      { a: .46, rc: 1.0035, elev: -30, fov: 76, x: 0, y: .66, roll: 24, back: 180, thick: .045 },
      { a: .9, rc: 1.0035, elev: -30, fov: 62, x: 0, y: .63, roll: 24, back: 180, thick: .045 },
      { a: 1.249, rc: 1.0035, elev: -30, fov: 56, x: 0, y: .62, roll: 24, back: 180, thick: .045 },
      { a: 1.25, rc: 1.0035, elev: -30, fov: 40, x: -.52, y: 0, roll: 24, back: 180, thick: .045 },
    ],
    // The empty white room at the end of time.
    room: [
      { a: .46, rc: 14, elev: -8, fov: 60, x: 0, y: 0, roll: 0, back: 0, thick: .045 },
      { a: 1.55, rc: 14, elev: -8, fov: 44, x: 0, y: 0, roll: 0, back: 0, thick: .045 },
    ],
  };
  const KEYS = ['elev', 'fov', 'x', 'y', 'roll', 'back', 'thick'];

  function between(p, q, t) {
    const out = { rc: 1 + Math.exp(mix(Math.log(p.rc - 1), Math.log(q.rc - 1), t)) };    // equal steps near the hole look equal
    for (const k of KEYS) out[k] = mix(p[k], q[k], t);
    return out;
  }
  function place(name, aspect) {
    const list = PLACES[name]; let i = 0;
    while (i < list.length - 2 && list[i + 1].a < aspect) i++;
    return between(list[i], list[i + 1], clamp((aspect - list[i].a) / (list[i + 1].a - list[i].a)));
  }
  // In the units of the renderer.
  const view = p => ({ rc: p.rc, elev: p.elev * deg, fov: p.fov * deg, roll: p.roll * deg, back: p.back * deg, shift: [p.x, p.y] });

  // Position in front of the camera: x, y on screen (-1 to 1) at the given distance.
  function ahead(v, aspect, x, y, distance) {
    const { out, fwd, right, up } = Renderer.axes(v), ty = Math.tan(v.fov / 2) * distance;
    return [0, 1, 2].map(i => out[i] * v.rc + fwd[i] * distance + right[i] * (x - v.shift[0]) * ty * aspect + up[i] * (y - v.shift[1]) * ty);
  }
  // Matrix for a model that is pinned to the camera; rot as in Scene.spun, in camera directions.
  function pin(v, P, size, rot) {
    const { fwd, right, up } = Renderer.axes(v), m = new Float32Array(16);
    for (let k = 0; k < 3; k++) for (let i = 0; i < 3; i++) m[k * 4 + i] = (right[i] * rot[k][0] + up[i] * rot[k][1] - fwd[i] * rot[k][2]) * size;
    m.set([...P, 1], 12);
    return m;
  }

  // Centre and radius of the shadow on screen, in pixels: a perfect circle, because the camera looks straight at it.
  function shadow(v, mass, w, h) {
    const r = Math.tan(Math.min(1.4, Lens.criticalAngle(Math.max(1.02, v.rc / mass)))) / Math.tan(v.fov / 2) * h / 2;
    return { x: (v.shift[0] + 1) / 2 * w, y: (1 - v.shift[1]) / 2 * h, r };
  }
  // Where a point of the disk appears on screen, bent light included.
  function project(v, aspect, az, R, y = 0) {
    const { out, fwd, right, up } = Renderer.axes(v), P = [Math.sin(az) * R, y, Math.cos(az) * R], l = Math.hypot(...P), c = dot(P, out) / l;
    const t = norm(P.map((p, i) => p / l - out[i] * c)), a = Lens.seenAt(l, Math.acos(clamp(c, -1, 1))), d = out.map((o, i) => -Math.cos(a) * o + Math.sin(a) * t[i]);
    const z = Math.max(.05, dot(d, fwd)), ty = Math.tan(v.fov / 2);
    return [dot(d, right) / z / ty / aspect + v.shift[0], dot(d, up) / z / ty + v.shift[1]];
  }
  return { place, between, view, ahead, pin, shadow, project };
})();
