'use strict';
// GLSL sources. Angles in the disk plane are measured from the direction of the camera; +x is right, y is up.
const Shaders = (() => {
  const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube;
#define PI 3.14159265359
#define TAU 6.28318530718
`;
  const R0 = 1.7, R1 = 13;                         // radii covered by the disk texture

  const SCREEN = `${HEAD}
out vec2 vUv;
void main() { vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); vUv = p; gl_Position = vec4(p * 2. - 1., 0., 1.); }`;

  const HASH = `
uvec3 pcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v;
}
vec3 hash(ivec3 p) { return vec3(pcg(uvec3(p))) / 4294967295.; }
`;

  // ---- textures that are drawn once -------------------------------------------------------------------------------

  // Four seamless noise fields: soft clouds, ridges, a second set of clouds, fine grain.
  const NOISE = `${HEAD}${HASH}
in vec2 vUv; out vec4 o;
float grad(vec2 p, int period, int seed) {
  ivec2 i = ivec2(floor(p)); vec2 f = p - vec2(i), w = f * f * f * (f * (f * 6. - 15.) + 10.);
  vec4 v;
  for (int k = 0; k < 4; k++) {
    ivec2 c = ivec2(k & 1, k >> 1);
    vec2 g = hash(ivec3((i + c) % period, seed)).xy * TAU;
    v[k] = dot(vec2(cos(g.x), sin(g.x)), f - vec2(c));
  }
  return mix(mix(v.x, v.y, w.x), mix(v.z, v.w, w.x), w.y) * 1.5;
}
float fbm(vec2 p, int period, int seed, bool ridged) {
  float a = .5, s = 0., n = 0.;
  for (int k = 0; k < 6; k++) {
    float v = grad(p * float(period), period, seed + k);
    s += a * (ridged ? 1. - abs(v) * 2. : v); n += a; a *= .52; period *= 2;
  }
  return s / n;
}
void main() {
  o = vec4(.5 + .8 * fbm(vUv, 4, 1, false), clamp(fbm(vUv, 4, 11, true) * .8 + .15, 0., 1.), .5 + .8 * fbm(vUv, 8, 23, false), .5 + .9 * fbm(vUv, 32, 37, false));
}`;

  // One face of the sky: r clouds, g light on the clouds, b dust lanes, a unresolved stars of the galaxy band.
  const SKY = `${HEAD}${HASH}
in vec2 vUv; out vec4 o;
uniform vec3 uFaceX, uFaceY, uFaceZ;
float grad(vec3 p) {
  ivec3 i = ivec3(floor(p)); vec3 f = p - vec3(i), w = f * f * f * (f * (f * 6. - 15.) + 10.);
  float v[8];
  for (int k = 0; k < 8; k++) { ivec3 c = ivec3(k & 1, (k >> 1) & 1, k >> 2); v[k] = dot(hash(i + c) * 2. - 1., f - vec3(c)); }
  return mix(mix(mix(v[0], v[1], w.x), mix(v[2], v[3], w.x), w.y), mix(mix(v[4], v[5], w.x), mix(v[6], v[7], w.x), w.y), w.z);
}
float fbm(vec3 p, int n) { float a = .5, s = 0.; for (int k = 0; k < n; k++) { s += a * grad(p); p = p * 2.03 + 17.3; a *= .52; } return s; }
float ridge(vec3 p, int n) { float a = .5, s = 0., w = 1.; for (int k = 0; k < n; k++) { float v = 1. - abs(grad(p)) * 2.2; v *= v; s += a * v * w; w = clamp(v * 1.6, 0., 1.); p = p * 2.07 + 9.1; a *= .5; } return s; }
float billow(vec3 p) {                              // rounded cloud heads: inverted ridges on a soft base
  float a = .5, s = 0.; for (int k = 0; k < 6; k++) { s += a * (1. - abs(grad(p)) * 1.9); p = p * 2.05 + 11.7; a *= .5; } return s;
}
void main() {
  vec3 d = normalize(uFaceZ + (vUv.x * 2. - 1.) * uFaceX + (vUv.y * 2. - 1.) * uFaceY);
  vec3 w = vec3(fbm(d * 1.2 + 3., 4), fbm(d * 1.2 + 41., 4), fbm(d * 1.2 + 77., 4));
  vec3 q = d * 1.25 + w * 1.35, sun = normalize(vec3(-.45, .8, .35)) * .085;
  float big = smoothstep(-.30, .42, fbm(d * .95 + w * .9 + 30., 4));
  float c0 = billow(q), c1 = billow(q + sun);
  float cloud = smoothstep(.42, .95, c0 * (.62 + .62 * big));
  float lit = clamp(.5 + (c0 - c1) * 3.4, 0., 1.);  // brighter where the cloud thins towards the light
  float fil = ridge(d * 2.1 + w * 2.4 + 5., 6);
  float dust = smoothstep(.05, .50, fbm(d * 2.2 - w * 1.8 + 23., 6) + .12 * (1. - big));
  vec3 axis = normalize(vec3(.34, .87, -.36));
  float lat = dot(d, axis) + w.x * .2;
  float band = exp(-lat * lat * 26.) * (.55 + .9 * smoothstep(-.3, .5, fbm(d * 3.1 + w + 60., 5)));
  o = vec4(cloud, clamp(lit * .62 + fil * fil * .75 * cloud, 0., 1.), dust, clamp(band, 0., 1.));
}`;

  // ---- the gas disk as a texture: x = angle, y = radius ------------------------------------------------------------

  // Light and dark trails that the ship, the rocks and explosions leave in the gas. They are carried along and fade.
  const WAKE = `${HEAD}
in vec2 vUv; out vec4 o;
uniform sampler2D uPrev; uniform float uDrift, uShear, uKeep;
uniform vec4 uStroke[8]; uniform vec4 uInk[8];
void main() {
  float r = mix(${R0.toFixed(2)}, ${R1.toFixed(2)}, vUv.y), k = pow(3. / r, 1.5);
  vec2 from = vUv + vec2(uDrift + uShear * (k - .35), 0.);
  vec4 v = texture(uPrev, from) * uKeep;
  for (int i = 0; i < 8; i++) {                    // short strokes: angle and radius of both ends
    if (uInk[i].w <= 0.) continue;
    vec2 a = uStroke[i].xy, b = uStroke[i].zw, p = vec2(vUv.x * TAU, r);
    p.x = a.x + (fract((p.x - a.x) / TAU + .5) - .5) * TAU;
    a.x *= r; b.x *= r; p.x *= r;
    vec2 ab = b - a; float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0., 1.), d = length(p - a - ab * t) / uInk[i].w;
    v.rgb += uInk[i].rgb * exp(-d * d);
  }
  o = min(v, vec4(4.));
}`;

  const DISK = `${HEAD}
in vec2 vUv; out vec4 o;
uniform sampler2D uNoise, uWake;
uniform float uTime, uSpin, uRough;
uniform vec2 uEdge;
uniform vec4 uRing[4];                              // shock waves: angle, radius, age, strength
const float T = 14., SHEAR = .11;
vec2 gas(float a, float r, float jump) {
  a += jump;
  vec4 w = texture(uNoise, vec2(a, r * .031 + jump)) - .5;
  float q = r + w.r * 1.9 + w.b * .7;                // slow waves bend the rings a little
  float cloud = texture(uNoise, vec2(a * 2. + w.b * .12, q * .075)).b;
  float hair = texture(uNoise, vec2(a, q * .43 + .2)).g;
  float silk = texture(uNoise, vec2(a * 2. + .5, q * 1.27)).g;
  float knots = texture(uNoise, vec2(a * 6. + w.r * .4, q * .21)).r;
  float body = .3 + .9 * smoothstep(.25, .72, cloud);
  float d = body * (hair * hair * 1.15 + silk * .55 - .12) * (.55 + .9 * smoothstep(.3, .7, knots));
  return vec2(max(d, 0.), cloud * .45 + hair * .4 + knots * .15);
}
void main() {
  float r = mix(${R0.toFixed(2)}, ${R1.toFixed(2)}, vUv.y), k = pow(3. / r, 1.5) - .35, push = 0., flash = 0.;
  for (int i = 0; i < 4; i++) {
    if (uRing[i].w <= 0.) continue;
    float da = (fract(vUv.x - uRing[i].x / TAU + .5) - .5) * TAU, rm = (r + uRing[i].y) * .5;
    float d = length(vec2(da * rm, r - uRing[i].y)), w = (d - uRing[i].z * 5.) / (.25 + uRing[i].z * .7);
    float f = uRing[i].w * exp(-w * w) * exp(-uRing[i].z * 2.6);
    push += f * .5; flash += f;
  }
  // Inner gas orbits faster and would wind the pattern up without end, so two copies take turns.
  float t = uTime / T; vec2 ph = fract(vec2(t, t + .5));
  float a = vUv.x + uSpin;
  vec2 g0 = gas(a + k * SHEAR * (ph.x - .5) * T / TAU, r + push, .137 * floor(t));
  vec2 g1 = gas(a + k * SHEAR * (ph.y - .5) * T / TAU, r + push, .137 * floor(t + .5) + .41);
  vec2 g = mix(g0, g1, abs(ph.x * 2. - 1.));
  float rings = .45 + .95 * smoothstep(.25, .75, texture(uNoise, vec2(.31, r * .16)).r) + .5 * (texture(uNoise, vec2(.77, r * .9)).a - .5);
  float ragged = (g.y - .5) * uRough;
  float inner = smoothstep(uEdge.x - .35, uEdge.x + .75, r + ragged * .8), outer = 1. - smoothstep(uEdge.y - 4.2, uEdge.y, r + ragged * 5.);
  vec4 wake = texture(uWake, vUv);
  float dens = g.x * rings * inner * outer * exp(-wake.g * 1.4);
  o = vec4(dens * (1. + push * 2.), g.y, wake.r * mix(.35, 1., inner * outer) + flash, wake.b);
}`;

  // ---- light bending -----------------------------------------------------------------------------------------------

  const CAMERA = `
uniform vec3 uCh, uFwd, uRight, uUp;               // direction of the camera from the centre, and its axes
uniform float uRc, uMass; uniform vec2 uTan, uShift;
`;

  const TABLE = `
uniform sampler2D uLut, uEscape; uniform float uCritical, uRcMass;
const float ROWS = ${Lens.ROWS}., COLS = ${Lens.COLS}., DPHI = ${Lens.DPHI.toFixed(8)};
float rowOf(float a) {
  bool falls = a < uCritical;
  float s = falls ? .5 - .5 * pow(max(1. - a / uCritical, 0.), 1. / 3.) : .5 + .5 * pow(max((a - uCritical) / (PI - uCritical), 0.), 1. / 3.);
  float y = s * ROWS - .5;
  return falls ? clamp(y, 0., ROWS * .5 - 1.001) : clamp(y, ROWS * .5, ROWS - 1.001);
}
float uAt(float y, float phi) {
  float x = clamp(phi / DPHI, 0., COLS - 1.001);
  ivec2 i = ivec2(x, y); vec2 f = vec2(x, y) - vec2(i); ivec2 e = ivec2(1, 0);
  return mix(mix(texelFetch(uLut, i, 0).r, texelFetch(uLut, i + e.xy, 0).r, f.x), mix(texelFetch(uLut, i + e.yx, 0).r, texelFetch(uLut, i + e.xx, 0).r, f.x), f.y);
}
float escapeAt(float y) { int i = int(y); return mix(texelFetch(uEscape, ivec2(i, 0), 0).r, texelFetch(uEscape, ivec2(i + 1, 0), 0).r, fract(y)); }
`;

  const SKY_COLOR = `
uniform samplerCube uSky;
uniform vec3 uSkyBase, uSkyA, uSkyB, uSkyC; uniform float uStars, uSkyGain; uniform vec2 uSkyTurn;
uniform vec4 uGalaxy;                               // direction and size of the neighbour galaxy
vec3 galaxy(vec3 s) {
  vec3 g = uGalaxy.xyz, side = normalize(cross(g, vec3(.25, 1., .1))), top = cross(side, g);
  float c = dot(s, g); if (c < .2) return vec3(0.);
  vec2 q = vec2(dot(s, side), dot(s, top)) / (c * uGalaxy.w), p = vec2(q.x * .86 + q.y * .5, (q.y * .86 - q.x * .5) * 2.1);   // seen at a slant
  float r = length(p); if (r > 1.7) return vec3(0.);
  float a = atan(p.y, p.x), arms = .5 + .5 * cos(2. * (a + 4.4 * log(r + .06))), lanes = .5 + .5 * cos(2. * (a + 4.4 * log(r + .06)) + 1.1), fine = .5 + .5 * cos(7. * (a + 3.9 * log(r + .05)) + 1.);
  float fade = smoothstep(1.7, .3, r), body = exp(-r * 2.7) * (.22 + 1.2 * arms * arms + .35 * fine * arms) * (1. - .55 * lanes * lanes * smoothstep(.08, .3, r)), core = exp(-r * 13.) * 5. + exp(-r * 5.) * .7;
  vec3 col = mix(vec3(1.5, .92, .58), vec3(.55, .8, 1.7), smoothstep(.08, .8, r)) * body * 1.7 + vec3(1.6, 1.15, .75) * core;
  for (int k = 0; k < 2; k++) {                     // its brightest stars
    vec2 w = q * (k == 0 ? 34. : 71.); vec3 h = hash(ivec3(floor(w), 7 + k)); w = fract(w) - .5 - (h.xy - .5) * .7;
    col += mix(vec3(1.4, 1., .8), vec3(.7, .9, 1.5), h.x) * step(.72, h.z) * exp(-dot(w, w) * 90.) * (.25 + 1.6 * arms) * exp(-r * 1.4) * 2.4;
  }
  return col * fade;
}
vec3 starLayer(vec3 d, float foot, float cells, float radius, float share) {
  vec3 p = d * cells; ivec3 c = ivec3(floor(p));
  vec3 h = hash(c), k = hash(c + 91);
  if (h.x > share) return vec3(0.);
  vec3 at = normalize(vec3(c) + .5 + (k - .5) * .7);
  float size = max(radius * (.5 + k.x), foot * .75), dist = length(d - at) / size;
  float alive = smoothstep(h.y - .03, h.y + .03, uStars * 1.06 - .03);
  float power = pow(k.y, 5.) * 5. + .25;
  vec3 tint = mix(vec3(1., .72, .5), vec3(.62, .78, 1.), smoothstep(.2, .8, k.z));
  return tint * power * alive * exp(-dist * dist) * min(1., radius * radius * 1.4 / (size * size));
}
vec3 skyColor(vec3 s, float foot) {
  vec3 other = uGalaxy.w > 0. ? galaxy(s) : vec3(0.);
  s.xz = mat2(uSkyTurn.x, -uSkyTurn.y, uSkyTurn.y, uSkyTurn.x) * s.xz;
  vec4 n = texture(uSky, s);
  // Cloud colour runs from its shadow side (A) to its lit side (B); C glows where light shines through thin gas.
  vec3 cloud = mix(uSkyA, uSkyB, smoothstep(.18, .95, n.g));
  vec3 col = mix(uSkyBase, cloud, smoothstep(.0, .9, n.r));
  col += uSkyC * pow(n.r * (1. - n.r) * 4., 2.) * n.g * .55;
  col = mix(col, uSkyBase * .32, n.b * (.30 + .5 * n.a));
  col += (uSkyB + uSkyC) * n.a * n.a * .22 * uStars * (1. - .7 * n.b);
  col *= uSkyGain;
  vec3 st = starLayer(s, foot, 17., .0019, .16) * 1.6 + starLayer(s, foot, 47., .00085, .10 + .5 * n.a) * .8 + starLayer(s, foot, 120., .0005, .05 + .75 * n.a * n.a) * .5;
  col += st * (1. - .7 * n.b) * 2.2;
  return col + other * (1. - .75 * n.b) * smoothstep(0., .12, uGalaxy.w);
}
`;

  // The hole itself: for each pixel, where does its light come from? Sky, disk (up to three times around), or nowhere.
  const HOLE = `${HEAD}${HASH}${CAMERA}${TABLE}${SKY_COLOR}
in vec2 vUv; out vec4 o;
uniform sampler2D uDisk, uRamp;
uniform float uThick, uDense, uGlow, uDoppler, uHeat, uFrame, uHawking, uDial;
uniform vec4 uHands;                               // angle and tail of the long hand, angle and tail of the short one
uniform vec3 uWakeColor;
// A hand is a comet that runs along the rim. e: 0 = centre of the shadow, 1 = its rim. px: size of a pixel in e.
float comet(float e, float ang, float at, float tail, float px, vec2 hand) {
  float lag = fract((at - ang) / TAU), w = max(hand.y, px * .8), across = (e - hand.x) / w;
  float d = length(vec2((fract(lag + .5) - .5) * TAU * e, e - hand.x)) / (w * 2.2);
  return exp(-across * across * (1. + 5. * lag)) * exp(-lag * TAU / tail) * hand.y / w * 1.5 + 2.4 * exp(-d * d);
}
vec3 shadow(float e, float ang, float px) {
  vec3 c = vec3(1.5, .72, .3) * uHawking * (.12 + 1.4 * pow(e, 5.)) + vec3(1.) * max(uHawking - 1.5, 0.);
  if (uDial <= 0.) return c;
  float k = ang / TAU * 12., i = floor(k + .5), main_ = mod(i, 3.) < .5 ? 1. : 0.;
  float across = abs(k - i) / 12. * TAU * e, w = mix(.006, .012, main_), soft = max(px, .002);
  float tick = (1. - smoothstep(w, w + soft * 1.4, across)) * smoothstep(-soft, soft, e - mix(.86, .81, main_)) * smoothstep(-soft, soft, .905 - e);
  float light = tick * mix(.35, .75, main_) + comet(e, ang, uHands.x, uHands.y, px, vec2(.955, .013)) + comet(e, ang, uHands.z, uHands.w, px, vec2(.858, .012)) * .8;
  return c + mix(vec3(1., .93, .8), uWakeColor, .35) * light * uDial;
}
const float RA = ${R0.toFixed(2)}, RB = ${R1.toFixed(2)};
void main() {
  vec2 q = vUv * 2. - 1.;
  vec3 d = normalize(uFwd + (q.x - uShift.x) * uTan.x * uRight + (q.y - uShift.y) * uTan.y * uUp);
  float ca = -dot(d, uCh); vec3 tv = d + uCh * ca; float sa = length(tv); vec3 t = tv / max(sa, 1e-6);
  float a = atan(sa, ca), fa = fwidth(a), y = rowOf(a);
  bool falls = a < uCritical;
  float out1 = smoothstep(-.5, 1.2, (a - uCritical) / max(fa, 1e-6));   // soft rim of the shadow

  float far = falls ? PI : escapeAt(y);
  vec3 s = cos(far) * uCh + sin(far) * t;
  vec3 back = skyColor(s, length(fwidth(s)) * .5) * out1;
  if (falls && uDial + uHawking > 0.) back += shadow(a / uCritical, atan(dot(t, uRight), dot(t, uUp)), fa / uCritical) * (1. - out1);

  // Height above the disk along the ray is A cos(phi - pm); the disk is a thin wedge around zero height.
  float A = length(vec2(uCh.y, t.y)), pm = atan(t.y, uCh.y);
  float p0 = mod(pm + PI * .5, PI);
  float half_ = asin(min(uThick / max(A, 1e-4), 1.));
  float b = sa * uRcMass / sqrt(1. - 1. / uRcMass);                      // impact parameter, sets the Doppler shift
  float ny = cross(uCh, t).y, cam = sqrt(1. - 1. / uRcMass);
  float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 5.588 * uFrame, vec2(.06711056, .00583715))));

  vec3 sum = vec3(0.); float clear = 1.;
  for (int k = 0; k < 3; k++) {
    float pk = p0 + float(k) * PI, um = uAt(y, pk) / uMass, rk = 1. / max(um, .02);
    vec3 n = cos(pk) * uCh + sin(pk) * t; float flat_ = max(dot(n.xz, n.xz), 1e-5);
    vec3 nx = dFdx(n), ny_ = dFdy(n);
    vec2 gx = vec2((n.z * nx.x - n.x * nx.z) / flat_ / TAU, dFdx(rk) / (RB - RA)), gy = vec2((n.z * ny_.x - n.x * ny_.z) / flat_ / TAU, dFdy(rk) / (RB - RA));
    float pa = max(pk - half_, 0.), pb = pk + half_;
    if (clear < .02 || pa > far && !falls || rk > RB * 1.6 || rk < RA * .5) continue;
    float thin = 1. / (1. + 14. * dot(abs(vec2(gx.y, gy.y)), vec2(1.)) * float(k));   // higher images are thinner than a pixel
    float ua = uAt(y, pa) / uMass, ub = uAt(y, pb) / uMass;
    float edge = smoothstep(.42, .12, A); int N = k == 0 ? 8 + int(8. * edge) : 3;
    float density = 0., heat = 0., glow = 0., weight = 0.;
    for (int j = 0; j < N; j++) {
      float f = (float(j) + .5 + (dither - .5) * mix(.35, 1., edge)) / float(N), phi = mix(pa, pb, f);
      float u = f < .5 ? mix(ua, um, f * 2.) : mix(um, ub, f * 2. - 1.);
      if (u < 1. / RB || u > 1. / RA) continue;
      float h = A * cos(phi - pm) / uThick;
      vec3 p = cos(phi) * uCh + sin(phi) * t;
      vec2 uv = vec2(atan(p.x, p.z) / TAU + h * .012, (1. / u - RA) / (RB - RA) + h * .008);
      vec4 g = textureGrad(uDisk, uv, gx, gy);
      float v = exp(-h * h * 2.6), w = g.r * v;
      density += w; heat += w * g.g; glow += g.b * exp(-h * h * 1.6); weight += v;
    }
    if (weight <= 0.) continue;
    density /= max(weight, .6); heat = density > 1e-4 ? heat / (density * max(weight, .6)) : .5; glow /= max(weight, .6);
    float slant = min(1. / max(A, .001), 4.5);
    float om = sqrt(.5 * uMass / (rk * rk * rk));
    float g = sqrt(max(1. - 1.5 * uMass / rk, .02)) / max(1. - om * b * uMass * ny, .05) / cam;
    float beam = pow(g, uDoppler * 3.2); beam = beam > 1.25 ? 1.25 + .55 * (1. - exp(-(beam - 1.25) / .55)) : beam;
    float temp = uHeat * pow(3. / max(rk, 2.2), .72) * pow(g, uDoppler * 1.1) + (heat - .5) * .42;
    vec3 hue = texture(uRamp, vec2(clamp(temp, .01, .99), .5)).rgb;
    float tau = density * uDense * slant;
    float stop_ = 1. - exp(-tau);
    vec3 em = hue * beam * uGlow * (.35 + 1.25 * density) * mix(1., 1.3, smoothstep(5., 2.8, rk));
    sum += clear * thin * (em * stop_ + uWakeColor * glow * (.35 + .65 * density) * min(slant, 2.2));
    clear *= mix(1., exp(-tau * 1.15), thin);
  }
  o = vec4(sum + back * clear, 1.);
}`;

  // ---- things in the scene ------------------------------------------------------------------------------------------

  // Every corner of every model is moved to where its light arrives, so objects bend around the hole like the disk does.
  // image 0 is the direct view; image 1 is the faint second one whose light took the way round the far side.
  const BEND = `${CAMERA}
uniform sampler2D uInverse; uniform float uImage;
const float DPHI = ${Lens.DPHI.toFixed(8)}, INV_W = ${Lens.INV_W}., INV_H = ${Lens.INV_H}., R_MIN = ${Lens.R_MIN.toFixed(2)}, R_MAX = ${Lens.R_MAX.toFixed(1)};
float seen(float R, float psi) {
  vec2 q = vec2(clamp(psi / DPHI, 0., INV_W - 1.001), clamp((R - R_MIN) / (R_MAX - R_MIN), 0., 1.) * (INV_H - 1.001));
  ivec2 i = ivec2(q), e = ivec2(1, 0); vec2 f = fract(q);
  return mix(mix(texelFetch(uInverse, i, 0).r, texelFetch(uInverse, i + e.xy, 0).r, f.x), mix(texelFetch(uInverse, i + e.yx, 0).r, texelFetch(uInverse, i + e.xx, 0).r, f.x), f.y);
}
out vec4 vRay;
vec4 bend(vec3 P) {
  float R = length(P); vec3 n = P / R; float c = dot(n, uCh);
  vec3 tv = n - uCh * c; float st = length(tv); vec3 t = tv / max(st, 1e-5);
  float psi = atan(st, c), a = seen(R, uImage > .5 ? TAU - psi : psi);
  vec3 d = -cos(a) * uCh + sin(a) * (uImage > .5 ? -t : t);
  vec3 f = P - uCh * uRc; float dist = length(f);
  if (uImage < .5) d = normalize(mix(f / dist, d, smoothstep(1.5, 4., dist)));   // close to the camera light runs straight
  vRay = vec4(d, uImage > .5 ? -1. : c);
  float z = dot(d, uFwd), depth = uImage > .5 ? .97 : clamp(dist / 40., 0., .95);
  return vec4(vec2(dot(d, uRight), dot(d, uUp)) / uTan + uShift * z, (depth * 2. - 1.) * z, z);
}
vec3 place(float az, float R, float y) { return vec3(sin(az) * R, y, cos(az) * R); }
`;

  // Nothing behind the hole can shine through its shadow. Straight edges between bent corners would, so they are cut here.
  const SHADOW = `
in vec4 vRay; uniform vec3 uCh; uniform float uCritical;
bool swallowed() { return vRay.w < 0. && dot(normalize(vRay.xyz), -uCh) > cos(uCritical); }
`;

  const MESH_VS = `${HEAD}${BEND}
in vec3 aPos; in vec3 aNormal; in vec4 aColor;
uniform mat4 uModel; uniform float uPulse, uPull;
out vec3 vN, vP, vL; out vec4 vC;
void main() {
  vec3 p = aPos;
  if (uPulse != 0.) { float k = smoothstep(.75, -.25, p.y); p.xz *= 1. + uPulse * k; p.y *= 1. - uPulse * .45; }
  vec4 w = uModel * vec4(p, 1.);
  if (uPull > 0.) {                                 // free fall: the near side falls faster, so things are drawn out like dough
    float R = length(w.xyz), f = pow(max(pow(R, 1.5) - uPull, 1.06), 2. / 3.), turn = 1.9 * (1. / f - 1. / R);
    vec3 middle = normalize(uModel[3].xyz), n = normalize(middle + (w.xyz / R - middle) * pow(R / f, .62));   // keeps some width, or it would be lost from sight
    w.xyz = n * f; w.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * w.xz;
  }
  vP = w.xyz; vN = mat3(uModel) * aNormal; vC = aColor; vL = aPos;
  gl_Position = bend(vP);
}`;

  const MESH = `${HEAD}${SHADOW}
in vec3 vN, vP, vL; in vec4 vC; out vec4 o;
uniform vec3 uEye, uKeyDir, uKey, uAmbient, uHoleLight, uRim; uniform vec4 uTint; uniform float uGhost, uSheet; uniform sampler2D uPicture;
uniform vec4 uFace; uniform vec2 uSheetSize, uSignHands;    // clock on the door sign: centre, radius, strength; sheet size; two angles
float hand(vec2 p, float ang, float len, float w) {
  p = vec2(p.x * cos(ang) - p.y * sin(ang), p.x * sin(ang) + p.y * cos(ang));
  float d = length(p - vec2(0., clamp(p.y, -len * .22, len))) - w * mix(1.25, .55, clamp(p.y / len, 0., 1.)), e = fwidth(d);
  return 1. - smoothstep(-e, e, d);
}
float wavy(vec3 p) { return sin(p.x + 1.7 * sin(p.y * 1.3 + p.z)) * sin(p.y * 1.1 + 1.5 * sin(p.z * 1.2 - p.x)) * sin(p.z * 1.2 + 1.3 * sin(p.x * 1.1 + p.y)); }
void main() {
  if (swallowed()) discard;
  vec3 v = normalize(uEye - vP), n = normalize(vN); float back = dot(n, v);
  if (back < 0.) n = -n;
  float fr = pow(1. - abs(back), 3.);
  if (uGhost > .5) {                                // jellyfish: bright rim, clear inside
    float body = .34 + .55 * fr + .3 * smoothstep(.22, 0., abs(back)), veins = .5 + .5 * cos(atan(vL.x, vL.z) * 8.);
    vec3 c = uTint.rgb * (.45 + 1.7 * fr + .35 * veins * smoothstep(.8, .1, vL.y)) + uKey * .12;
    o = vec4(c * body, body * .8) * uTint.a; return;
  }
  vec3 base = vC.rgb; float gloss = clamp(vC.a, 0., 1.), self = max(vC.a - 1., 0.), cover = 1.;
  if (uSheet > .5) { vec4 t = texture(uPicture, back < 0. ? vec2(1. - vC.r, vC.g) : vC.rg); base = pow(t.rgb / max(t.a, .001), vec3(2.2)); cover = t.a; gloss = .75; self = 0.; if (cover < .02) discard;
    if (back > 0. && uFace.w > 0.) {
      vec2 p = (vC.rg - uFace.xy) * uSheetSize * vec2(1., -1.) / uFace.z; vec3 ink = vec3(.045, .02, .03);
      base = mix(base, ink, max(hand(p, uSignHands.y, .46, .055), hand(p, uSignHands.x, .74, .04))); base = mix(base, vec3(.62, .03, .015), 1. - smoothstep(.07, .09, length(p)));
    }
    base = mix(base, vec3(.55, .42, .3), back < 0. ? .6 : 0.); }
  if (vC.a > 4.5) {                                 // cooling crust with glowing cracks
    float w = wavy(vL * 3.1) + .55 * wavy(vL * 6.3 + 4.) + .3 * wavy(vL * 13. + 9.), line = abs(w);
    gloss = .15; self = 1.5 * smoothstep(.085, .0, line) + .25 * smoothstep(.34, .0, line);
    base = mix(vec3(.035, .022, .03), vec3(.13, .07, .07), smoothstep(-.4, .5, wavy(vL * 9.)));
    base = mix(base, mix(vec3(1., .12, .015), vec3(1., .55, .12), smoothstep(.06, .0, line)), smoothstep(.2, .02, line));
  }
  base *= uTint.rgb;
  vec3 in_ = normalize(-vP);
  float key = dot(n, uKeyDir) * .5 + .5, low = max(dot(n, in_) * .65 + .35, 0.), shine = mix(10., 90., gloss);
  vec3 c = base * (uAmbient + uKey * key * key + uHoleLight * low * low);
  c += gloss * gloss * 1.3 * (uKey * pow(max(dot(n, normalize(uKeyDir + v)), 0.), shine) + uHoleLight * pow(max(dot(n, normalize(in_ + v)), 0.), shine * .5));
  if (uSheet > .5) c = base * (vec3(1.02, .98, .92) + .30 * uKey * key * key) + gloss * gloss * .5 * uKey * pow(max(dot(n, normalize(uKeyDir + v)), 0.), 60.);
  c += uRim * fr * (.2 + .8 * gloss);
  c = mix(c, base * self * 3.2, clamp(self * 2., 0., 1.));
  c = mix(c, vec3(2.6), uTint.a);
  o = vec4(c * cover, cover);
}`;

  // Small round things and lights: always face the camera, or lie along the direction of flight when stretched.
  const SPRITE_VS = `${HEAD}${BEND}
layout(location = 0) in vec4 iAt; layout(location = 1) in vec4 iColor; layout(location = 2) in vec4 iKind;
out vec2 vQ; out vec4 vColor; flat out vec2 vKind;
void main() {
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
  vec3 P = place(iAt.x, iAt.y, iAt.z), view = normalize(uCh * uRc - P), ax = uRight, ay = uUp;
  if (iKind.z > 1.) { ax = vec3(cos(iAt.x), 0., -sin(iAt.x)); ax = normalize(ax * cos(iKind.y) + P / length(P) * sin(iKind.y)); ay = normalize(cross(view, ax)); }
  else { float c = cos(iKind.y), s = sin(iKind.y); ax = uRight * c + uUp * s; ay = uUp * c - uRight * s; }
  float front = dot(P, uCh) / length(P), size = iAt.w;
  if (front < 0.) size = min(size, length(P) * sqrt(1. - front * front) * .5 / max(iKind.z, 1.));
  if (uImage > .5 && (front > .45 || size > .45)) size = 0.;
  P += (ax * q.x * max(iKind.z, 1.) + ay * q.y) * size;
  vQ = q; vColor = iColor; vKind = iKind.xw;
  gl_Position = bend(P);
}`;

  const SPRITE = `${HEAD}${SHADOW}
in vec2 vQ; in vec4 vColor; flat in vec2 vKind; out vec4 o;
uniform vec3 uKey, uHoleLight;
void main() {
  float r2 = dot(vQ, vQ), r = sqrt(r2); if (r2 > 1. || swallowed()) discard;
  float soft = pow(1. - r2, 3.);
  int kind = int(vKind.x + .5);
  if (kind == 0) { o = vec4(vColor.rgb * (soft + pow(soft, 6.) * 1.5), 0.) * vColor.a; }             // light
  else if (kind == 1) {                                                                               // pearl
    const float B = .46; float e = r / B;
    vec3 n = vec3(vQ / B, sqrt(max(1. - e * e, 0.)));
    float up = n.y * .5 + .5, hi = pow(max(dot(n, normalize(vec3(-.4, .65, .75))), 0.), 24.);
    vec3 c = vColor.rgb * (.42 + .85 * up * up) + vColor.rgb * vColor.rgb * pow(1. - n.z, 2.) * .8 + hi * 1.6 + uHoleLight * vColor.rgb * (1. - up) * .35;
    float body = 1. - smoothstep(.93, 1.05, e), halo = pow(max(1. - r, 0.), 1.6);
    float ring = exp(-pow(max(r - B, 0.) * 13., 2.)) * .62;
    o = vec4(c * body, body) + vec4(vColor.rgb * halo * .30 * vColor.a, max(halo * .3, ring)) * (1. - body);
  }
  else if (kind == 2) { float a = 1. - smoothstep(.0, .13, abs(r - .84)); o = vec4(vColor.rgb * a, a * .3) * vColor.a; }   // ring
  else if (kind == 3) { float a = soft * vColor.a; o = vec4(vColor.rgb * a, a); }                     // smoke
  else {                                                                                              // star with rays
    vec2 q = abs(vQ); float ray = exp(-q.y * 26.) * pow(1. - q.x, 3.) + exp(-q.x * 26.) * pow(1. - q.y, 3.);
    o = vec4(vColor.rgb * (ray + pow(soft, 5.) * 1.6), 0.) * vColor.a;
  }
}`;

  // Ribbons: trail, lightning, tentacles. Both edges are worked out in advance.
  const RIBBON_VS = `${HEAD}${BEND}
layout(location = 0) in vec4 iAt; layout(location = 1) in vec4 iColor; out vec4 vColor; out float vEdge;
void main() { vColor = iColor; vEdge = iAt.w; gl_Position = bend(place(iAt.x, iAt.y, iAt.z)); }`;
  const RIBBON = `${HEAD}${SHADOW}
in vec4 vColor; in float vEdge; out vec4 o;
void main() { if (swallowed()) discard; float e = 1. - vEdge * vEdge; o = vColor * e * e; }`;

  // ---- after the scene ----------------------------------------------------------------------------------------------

  const DOWN = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uFirst;
vec3 at(float x, float y) { vec3 c = texture(uTex, vUv + vec2(x, y) * uPx).rgb; return c; }
void main() {
  vec3 a = at(-2., 2.), b = at(0., 2.), c = at(2., 2.), d = at(-2., 0.), e = at(0., 0.), f = at(2., 0.), g = at(-2., -2.), h = at(0., -2.), i = at(2., -2.);
  vec3 j = at(-1., 1.), k = at(1., 1.), l = at(-1., -1.), m = at(1., -1.);
  vec3 s = e * .125 + (a + c + g + i) * .03125 + (b + d + f + h) * .0625 + (j + k + l + m) * .125;
  if (uFirst > .5) { s = min(s, vec3(14.)); float br = max(s.r, max(s.g, s.b)); s *= smoothstep(.15, 1.3, br); }
  o = vec4(s, 1.);
}`;

  const UP = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uTex; uniform vec2 uPx; uniform float uGain;
void main() {
  vec3 s = texture(uTex, vUv).rgb * 4.;
  s += (texture(uTex, vUv + vec2(uPx.x, 0.)).rgb + texture(uTex, vUv - vec2(uPx.x, 0.)).rgb + texture(uTex, vUv + vec2(0., uPx.y)).rgb + texture(uTex, vUv - vec2(0., uPx.y)).rgb) * 2.;
  s += texture(uTex, vUv + uPx).rgb + texture(uTex, vUv - uPx).rgb + texture(uTex, vUv + vec2(uPx.x, -uPx.y)).rgb + texture(uTex, vUv + vec2(-uPx.x, uPx.y)).rgb;
  o = vec4(s / 16. * uGain, 1.);
}`;

  const FINISH = `${HEAD}
in vec2 vUv; out vec4 o; uniform sampler2D uScene, uBloom; uniform vec2 uPx;
uniform float uBloomGain, uFringe, uFrame, uWhite, uDark, uExposure; uniform vec3 uTint;
vec3 film(vec3 x) {                                 // ACES-like curve (fit by S. Hill)
  x = mat3(.59719, .076, .0284, .35458, .90834, .13383, .04823, .01566, .83777) * x;
  x = (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081);
  return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * x, 0., 1.);
}
void main() {
  vec2 out_ = vUv - .5; float r2 = dot(out_, out_);
  vec2 f = out_ * uFringe * (.3 + r2 * 3.);
  vec3 c = vec3(texture(uScene, vUv + f).r, texture(uScene, vUv).g, texture(uScene, vUv - f).b);
  c += texture(uBloom, vUv).rgb * uBloomGain;
  c *= uTint * uExposure * (1. - r2 * .55);
  c = film(c);
  c = mix(c, vec3(1.), uWhite) * (1. - uDark);
  c = pow(c, vec3(1. / 2.2));
  float grain = fract(52.9829189 * fract(dot(gl_FragCoord.xy + 7.31 * uFrame, vec2(.06711056, .00583715)))) - .5;
  o = vec4(c + grain * .012, 1.);
}`;

  return { SCREEN, NOISE, SKY, WAKE, DISK, HOLE, MESH_VS, MESH, SPRITE_VS, SPRITE, RIBBON_VS, RIBBON, DOWN, UP, FINISH, R0, R1 };
})();
