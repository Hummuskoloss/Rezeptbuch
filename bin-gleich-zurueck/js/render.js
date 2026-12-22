'use strict';
// Draws one frame: light tables -> gas disk texture -> hole, disk and sky -> objects -> glow -> screen.
class Renderer {
  static NONE = new Float32Array(32);
  constructor(canvas) {
    const G = this.G = createGL(canvas);
    if (!G) throw new Error('no-webgl2');
    this.canvas = canvas;
    this.frame = 0;
    const S = Shaders, p = this.p = {};
    p.noise = G.program('noise', S.SCREEN, S.NOISE);
    p.sky = G.program('sky', S.SCREEN, S.SKY);
    p.wake = G.program('wake', S.SCREEN, S.WAKE);
    p.disk = G.program('disk', S.SCREEN, S.DISK);
    p.hole = G.program('hole', S.SCREEN, S.HOLE);
    p.mesh = G.program('mesh', S.MESH_VS, S.MESH);
    p.sprite = G.program('sprite', S.SPRITE_VS, S.SPRITE);
    p.ribbon = G.program('ribbon', S.RIBBON_VS, S.RIBBON);
    p.down = G.program('down', S.SCREEN, S.DOWN);
    p.up = G.program('up', S.SCREEN, S.UP);
    p.finish = G.program('finish', S.SCREEN, S.FINISH);
  }

  // Setting up takes a moment on slow devices, so it runs in steps and reports progress from 0 to 1.
  async boot(progress, skySize = 1024) {
    const { G, p } = this, { gl } = G, all = G.programs, rest = () => new Promise(r => setTimeout(r, 0));
    while (!all.every(q => q.ready())) { progress(.5 * all.filter(q => q.ready()).length / all.length); await new Promise(r => setTimeout(r, 30)); }
    for (const q of all) { q.finish(); progress(.5); }
    const R8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], R32 = [gl.R32F, gl.RED, gl.FLOAT];

    this.noise = G.target(512, 512, R8, { min: gl.LINEAR_MIPMAP_LINEAR, wrapS: gl.REPEAT, wrapT: gl.REPEAT });
    G.into(this.noise); p.noise.use({}); G.cover();
    gl.bindTexture(gl.TEXTURE_2D, this.noise.tex); gl.generateMipmap(gl.TEXTURE_2D);
    progress(.55); await rest();

    const sky = this.sky = gl.createTexture(), fbo = gl.createFramebuffer();
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, sky);
    gl.texStorage2D(gl.TEXTURE_CUBE_MAP, Math.log2(skySize) + 1, gl.RGBA8, skySize, skySize);
    gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    const faces = [[1, 0, 0, 0, 0, -1, 0, -1, 0], [-1, 0, 0, 0, 0, 1, 0, -1, 0], [0, 1, 0, 1, 0, 0, 0, 0, 1], [0, -1, 0, 1, 0, 0, 0, 0, -1], [0, 0, 1, 1, 0, 0, 0, -1, 0], [0, 0, -1, -1, 0, 0, 0, -1, 0]];
    for (let i = 0; i < 6; i++) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + i, sky, 0);
      gl.viewport(0, 0, skySize, skySize);
      const f = faces[i];
      p.sky.use({ uFaceZ: f.slice(0, 3), uFaceX: f.slice(3, 6), uFaceY: f.slice(6) }); G.cover();
      gl.flush();
      progress(.55 + .07 * (i + 1)); await rest();
    }
    gl.deleteFramebuffer(fbo);
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, sky); gl.generateMipmap(gl.TEXTURE_CUBE_MAP);

    const near = { filter: gl.NEAREST };
    this.lut = G.texture(Lens.COLS, Lens.ROWS, R32, near);
    this.escape = G.texture(Lens.ROWS, 1, R32, near);
    this.inverse = G.texture(Lens.INV_W, Lens.INV_H, R32, near);
    this.ramp = G.texture(64, 1, [gl.RGBA16F, gl.RGBA, gl.FLOAT]);
    this.wake = [0, 1].map(() => G.target(512, 160, G.HDR, { wrapS: gl.REPEAT }));
    this.disk = G.target(1024, 576, G.HDR, { wrapS: gl.REPEAT, min: gl.LINEAR_MIPMAP_LINEAR, sharp: true });
    for (const t of this.wake) { G.into(t); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    this.buffers();
    progress(1);
  }

  buffers() {
    const { gl } = this.G;
    this.meshes = {};
    for (const name in Meshes.build) {
      const s = Meshes.build[name](), vao = gl.createVertexArray(), attr = (i, data, n) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0);
      };
      gl.bindVertexArray(vao);
      attr(0, s.pos, 3); attr(1, s.nor, 3); attr(2, s.col, 4);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(s.idx), gl.STATIC_DRAW);
      this.meshes[name] = { vao, count: s.idx.length };
    }
    const stream = (floats, sizes, each) => {
      const vao = gl.createVertexArray(), vbo = gl.createBuffer(), stride = sizes.reduce((a, b) => a + b) * 4;
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vbo); gl.bufferData(gl.ARRAY_BUFFER, floats * 4, gl.DYNAMIC_DRAW);
      let at = 0;
      sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, at); if (each) gl.vertexAttribDivisor(i, 1); at += n * 4; });
      return { vao, vbo };
    };
    this.spriteData = stream(Scene.SPRITES * 12, [4, 4, 4], true);
    this.ribbonData = stream(Scene.RIBBON * 8, [4, 4], false);
    gl.bindVertexArray(null);
  }

  // Models first, then everything that glows. Runs twice: direct view and the second image around the hole.
  objects(scene, cam, light) {
    const { G, p } = this, { gl } = G;
    const send = (b, data, n) => { gl.bindBuffer(gl.ARRAY_BUFFER, b.vbo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n); };
    send(this.spriteData, scene.sprites, scene.nSprites * 12); send(this.ribbonData, scene.ribbon, scene.nRibbon * 8);
    const eye = cam.uCh.map(v => v * cam.uRc), key = norm(cam.uCh.map((v, i) => v * .55 - cam.uRight[i] * .4 + cam.uUp[i] * .72));
    const shared = { ...cam, uInverse: this.inverse, uCritical: Lens.state.critical, uEye: eye, uKeyDir: key, uKey: light.key, uAmbient: light.ambient, uHoleLight: light.hole, uRim: light.rim, uPicture: this.picture || this.noise };
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    for (const image of [1, 0]) {
      const solid = scene.models.filter(m => !m.ghost), clear = scene.models.filter(m => m.ghost);
      const draw = m => {
        const mesh = this.meshes[m.mesh];
        p.mesh.use({ uTint: m.tint, uGhost: m.ghost ? 1 : 0, uSheet: m.sheet ? 1 : 0, uPulse: m.pulse || 0, uPull: m.pull || 0, ...m.sheet });
        gl.uniformMatrix4fv(p.mesh.uniforms.uModel.at, false, m.m);
        gl.bindVertexArray(mesh.vao); gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
      };
      gl.depthMask(true); p.mesh.use({ ...shared, uImage: image }); solid.forEach(draw);
      gl.depthMask(false);
      if (scene.nRibbon) { p.ribbon.use({ ...shared, uImage: image }); gl.bindVertexArray(this.ribbonData.vao); gl.drawArrays(gl.TRIANGLES, 0, scene.nRibbon); }
      p.mesh.use({ ...shared, uImage: image }); clear.forEach(draw);
      if (scene.nSprites) { p.sprite.use({ ...shared, uImage: image }); gl.bindVertexArray(this.spriteData.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, scene.nSprites); }
    }
    gl.depthMask(true); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
  }

  resize(width, height, scale) {
    const w = Math.max(2, Math.round(width * scale)), h = Math.max(2, Math.round(height * scale));
    if (this.canvas.width !== width || this.canvas.height !== height) { this.canvas.width = width; this.canvas.height = height; }
    if (this.scene && this.scene.w === w && this.scene.h === h) return;
    const { G } = this;
    G.free(this.scene); (this.glow || []).forEach(G.free);
    this.scene = G.target(w, h, G.HDR, { depth: true });
    this.glow = [];
    for (let i = 0, x = w, y = h; i < 6 && Math.min(x, y) > 8; i++) { x = x + 1 >> 1; y = y + 1 >> 1; this.glow.push(G.target(x, y)); }
  }

  // The one picture that is not made of light: the door sign.
  setPicture(canvas) {
    const { gl } = this.G, tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    this.picture = { tex };
  }

  setRamp(stops) {
    const { gl } = this.G, data = new Float32Array(64 * 4);
    for (let i = 0; i < 64; i++) {
      const x = i / 63 * (stops.length - 1), k = Math.min(stops.length - 2, x | 0), c = mix3(stops[k], stops[k + 1], smooth(0, 1, x - k));
      data.set([...c, 1], i * 4);
    }
    gl.bindTexture(gl.TEXTURE_2D, this.ramp.tex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 1, gl.RGBA, gl.FLOAT, data);
  }

  // view: { rc, elev, roll, back, fov, shift: [x, y], mass, turn, spin, time, look: palette and strengths, galaxy, finish }
  draw(view, dt, scene = null) {
    this.aim(view); this.trails(view, dt, scene); this.gas(view, scene); this.image(view, scene);
  }

  // Light tables and camera.
  aim(view) {
    const { G } = this, { gl } = G;
    const up = (t, w, h, data) => { gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RED, gl.FLOAT, data); };
    if (Lens.update(view.rc, view.mass)) {
      up(this.lut, Lens.COLS, Lens.ROWS, Lens.u); up(this.escape, Lens.ROWS, 1, Lens.escape); up(this.inverse, Lens.INV_W, Lens.INV_H, Lens.inverse);
    }
    const { out, fwd, right, up: top } = Renderer.axes(view), ty = Math.tan(view.fov / 2), aspect = this.scene.w / this.scene.h;
    this.cam = { uCh: out, uFwd: fwd, uRight: right, uUp: top, uRc: view.rc, uMass: view.mass, uTan: [ty * aspect, ty], uShift: view.shift };
  }

  // Directions of the camera: out = from the hole to the camera, fwd = where it looks. back turns it away from the hole.
  static axes(view) {
    const ce = Math.cos(view.elev), se = Math.sin(view.elev), cr = Math.cos(view.roll || 0), sr = Math.sin(view.roll || 0), cb = Math.cos(view.back || 0), sb = Math.sin(view.back || 0);
    const out = [0, se, ce], right0 = [1, 0, 0], above = [0, ce, -se];
    const fwd = out.map((v, i) => -v * cb + above[i] * sb), up0 = above.map((v, i) => v * cb + out[i] * sb);
    return { out, fwd, right: right0.map((v, i) => v * cr + up0[i] * sr), up: up0.map((v, i) => v * cr - right0[i] * sr) };
  }

  // Marks that ship and obstacles leave in the gas; each frame builds on the one before.
  trails(view, dt, scene) {
    const { G, p } = this, { gl } = G;
    gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    const [from, to] = this.wake;
    G.into(to);
    p.wake.use({ uPrev: from, uDrift: view.drift * dt / TAU, uShear: .11 * dt / TAU, uKeep: Math.exp(-dt * .55), uStroke: scene ? scene.strokes : Renderer.NONE, uInk: scene ? scene.inks : Renderer.NONE });
    G.cover();
    this.wake.reverse();
  }

  // The disk as a flat texture: angle across, radius down.
  gas(view, scene) {
    const { G, p } = this, { gl } = G;
    G.into(this.disk);
    p.disk.use({ uNoise: this.noise, uWake: this.wake[0], uTime: view.time, uSpin: view.spin / TAU, uRough: .9, uEdge: view.edge || [2.9, 12], uRing: scene ? scene.rings : Renderer.NONE.subarray(0, 16) });
    G.cover();
    gl.bindTexture(gl.TEXTURE_2D, this.disk.tex); gl.generateMipmap(gl.TEXTURE_2D);
  }

  image(view, scene) {
    const { G, p, cam } = this, { gl } = G, look = view.look, frame = this.frame = (this.frame + 1) % 64;
    G.into(this.scene);
    p.hole.use([cam, look, { uLut: this.lut, uEscape: this.escape, uCritical: Lens.state.critical, uRcMass: Lens.state.rc, uSky: this.sky, uDisk: this.disk, uRamp: this.ramp, uSkyTurn: [Math.cos(view.turn), Math.sin(view.turn)], uFrame: frame, uGalaxy: view.galaxy || [0, 0, 0, 0] }]);
    G.cover();

    if (scene) this.objects(scene, cam, view.light);

    // Glow: shrink step by step, then add the steps back together from small to large.
    let src = this.scene;
    this.glow.forEach((t, i) => { G.into(t); p.down.use({ uTex: src, uPx: [1 / src.w, 1 / src.h], uFirst: i ? 0 : 1 }); G.cover(); src = t; });
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.glow.length - 1; i > 0; i--) { const s = this.glow[i], t = this.glow[i - 1]; G.into(t); p.up.use({ uTex: s, uPx: [1 / s.w, 1 / s.h], uGain: .85 }); G.cover(); }
    gl.disable(gl.BLEND);

    G.into(null, this.canvas.width, this.canvas.height);
    p.finish.use([{ uScene: this.scene, uBloom: this.glow[0], uPx: [1 / this.scene.w, 1 / this.scene.h], uBloomGain: .07, uFringe: .0, uFrame: frame, uWhite: 0, uDark: 0, uExposure: 1, uTint: [1, 1, 1] }, view.finish || {}]);
    G.cover();
  }
}
