'use strict';
// Light paths around a black hole (Schwarzschild geometry, lengths in Schwarzschild radii).
//
// A light ray stays in one plane through the centre. In that plane u = 1/r obeys u'' = -u + 1.5 u^2, where ' is the
// derivative by the angle phi. For each view angle alpha (0 = straight at the hole) one row of the table holds u along
// the ray that leaves the camera at that angle. The shaders then only look up where a ray meets the disk or the sky,
// so the exact picture costs a few texture reads per pixel instead of a march through curved space.
const Lens = (() => {
  const ROWS = 384, COLS = 192, PHI_MAX = 3.3 * Math.PI, DPHI = PHI_MAX / (COLS - 1);
  const SUB = 2, CAP = 1.3;                       // integration steps per column; value held once a ray has fallen in
  const INV_W = Math.ceil(TAU / DPHI) + 2, INV_H = 96, R_MIN = 1.05, R_MAX = 16;
  const u = new Float32Array(ROWS * COLS), escape = new Float32Array(ROWS), alpha = new Float32Array(ROWS);
  const inverse = new Float32Array(INV_W * INV_H);
  const state = { critical: 0, rc: 0, mass: 1 };

  // Rays closer to the hole than this angle never come out again.
  const criticalAngle = rc => {
    const a = Math.asin(Math.min(1, Math.sqrt(27) / 2 * Math.sqrt(1 - 1 / rc) / rc));
    return rc > 1.5 ? a : Math.PI - a;
  };

  // Rows are packed closely around the critical angle, where light circles the hole and the picture changes fastest.
  function build(rc) {
    const ac = criticalAngle(rc), u0 = 1 / rc, h = DPHI / SUB, hh = h * h;
    for (let i = 0; i < ROWS; i++) {
      const s = 2 * (i + .5) / ROWS - 1;
      const a = s < 0 ? ac * (1 + s * s * s) : ac + (Math.PI - ac) * s * s * s;
      alpha[i] = a;
      let prev = u0, v = u0 * Math.sqrt(1 - u0) / Math.tan(a);
      const f0 = u0 * (1.5 * u0 - 1);
      let cur = u0 + v * h + .5 * hh * f0 + hh * h / 6 * v * (3 * u0 - 1);
      let out = -1, held = false, k = i * COLS;
      u[k++] = u0;
      for (let j = 1; j < COLS; j++) {
        for (let n = 0; n < SUB; n++) {
          if (n || j > 1) {
            if (!held) {
              const next = out < 0 ? 2 * cur - prev + hh * cur * (1.5 * cur - 1) : 2 * cur - prev;
              prev = cur; cur = next;
            }
          }
          if (cur >= CAP) { cur = CAP; held = true; }
          else if (cur <= -2) { cur = -2; held = true; }
          if (cur < 0 && out < 0) out = ((j - 1) * SUB + n) * h + h * prev / (prev - cur);
        }
        u[k++] = cur;
      }
      escape[i] = out < 0 ? PHI_MAX : out;
    }
    state.critical = ac;
  }

  // The other way round: under which angle does the camera see a point at radius R whose direction from the centre is
  // psi away from the camera's? psi beyond pi gives the second image, whose light came round the far side.
  function invert(mass) {
    for (let j = 0; j < INV_W; j++) {
      let i = ROWS - 1;
      for (let k = INV_H - 1; k >= 0; k--) {
        const want = mass / mix(R_MIN, R_MAX, k / (INV_H - 1));
        if (j === 0) { inverse[k * INV_W] = want > 1 / state.rc ? 0 : Math.PI; continue; }
        while (i > 0 && u[i * COLS + j] < want) i--;
        const lo = u[i * COLS + j], hi = i < ROWS - 1 ? u[(i + 1) * COLS + j] : lo;
        const t = lo > hi ? clamp((want - hi) / (lo - hi)) : 0;
        inverse[k * INV_W + j] = i < ROWS - 1 ? mix(alpha[i + 1], alpha[i], t) : alpha[i];
      }
    }
  }

  // cameraRadius and all radii in the game share one unit; mass scales the hole within it (1 = one unit of radius).
  function update(cameraRadius, mass) {
    const rc = Math.max(1.0005, cameraRadius / mass);
    if (Math.abs(rc - state.rc) < 1e-5 * rc && mass === state.mass) return false;
    state.rc = rc; state.mass = mass;
    build(rc); invert(mass);
    return true;
  }

  function seenAt(R, psi) {
    const x = clamp(psi / DPHI, 0, INV_W - 1.001), y = clamp((R - R_MIN) / (R_MAX - R_MIN)) * (INV_H - 1.001);
    const i = x | 0, j = y | 0, fx = x - i, fy = y - j, at = (a, b) => inverse[b * INV_W + a];
    return mix(mix(at(i, j), at(i + 1, j), fx), mix(at(i, j + 1), at(i + 1, j + 1), fx), fy);
  }

  return { ROWS, COLS, DPHI, PHI_MAX, INV_W, INV_H, R_MIN, R_MAX, u, escape, alpha, inverse, state, update, seenAt, criticalAngle };
})();
