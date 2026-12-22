'use strict';
// A thin layer over WebGL2: programs that know their uniforms, textures, render targets.
function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  const canFloat = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const parallel = gl.getExtension('KHR_parallel_shader_compile');
  const HDR = canFloat ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE];
  const programs = [];

  const put = {
    [gl.FLOAT]: (l, v) => typeof v === 'number' ? gl.uniform1f(l, v) : gl.uniform1fv(l, v),
    [gl.FLOAT_VEC2]: (l, v) => gl.uniform2fv(l, v),
    [gl.FLOAT_VEC3]: (l, v) => gl.uniform3fv(l, v),
    [gl.FLOAT_VEC4]: (l, v) => gl.uniform4fv(l, v),
    [gl.INT]: (l, v) => gl.uniform1i(l, v),
    [gl.SAMPLER_2D]: (l, v, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.tex || v); gl.uniform1i(l, unit); },
    [gl.SAMPLER_CUBE]: (l, v, unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_CUBE_MAP, v.tex || v); gl.uniform1i(l, unit); },
  };

  // Compiling starts at once for every program and is checked later, so drivers can work in parallel.
  function program(name, vs, fs) {
    const id = gl.createProgram(), parts = [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].map(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(id, s);
      return s;
    });
    ['aPos', 'aNormal', 'aColor'].forEach((a, i) => gl.bindAttribLocation(id, i, a));
    gl.linkProgram(id);
    const p = { name, id, uniforms: null, ready: () => !parallel || gl.getProgramParameter(id, parallel.COMPLETION_STATUS_KHR) };
    p.finish = () => {
      if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(`${name}: ${gl.getProgramInfoLog(id)} ${parts.map(s => gl.getShaderInfoLog(s)).join(' ')}`);
      p.uniforms = {};
      let unit = 0;
      for (let i = 0; i < gl.getProgramParameter(id, gl.ACTIVE_UNIFORMS); i++) {
        const info = gl.getActiveUniform(id, i), sampler = info.type === gl.SAMPLER_2D || info.type === gl.SAMPLER_CUBE;
        p.uniforms[info.name.replace('[0]', '')] = { at: gl.getUniformLocation(id, info.name), put: put[info.type], unit: sampler ? unit++ : 0 };
      }
    };
    p.use = values => {
      gl.useProgram(id);
      for (const set of Array.isArray(values) ? values : [values]) for (const key in set) {
        const u = p.uniforms[key];
        if (u && u.put) u.put(u.at, set[key], u.unit);
      }
      return p;
    };
    programs.push(p);
    return p;
  }

  function texture(w, h, [internal, format, type], { filter = gl.LINEAR, min = filter, wrapS = gl.CLAMP_TO_EDGE, wrapT = gl.CLAMP_TO_EDGE, data = null, sharp = false } = {}) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, internal, w, h, 0, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapS);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapT);
    if (sharp && aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return { tex, w, h, internal, format, type };
  }

  function target(w, h, format = HDR, options = {}) {
    const t = texture(w, h, format, options);
    t.fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
    if (options.depth) {
      t.rb = gl.createRenderbuffer();
      gl.bindRenderbuffer(gl.RENDERBUFFER, t.rb);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, t.rb);
    }
    return t;
  }

  function free(t) {
    if (!t) return;
    gl.deleteTexture(t.tex);
    if (t.fbo) gl.deleteFramebuffer(t.fbo);
    if (t.rb) gl.deleteRenderbuffer(t.rb);
  }

  function into(t, w = t.w, h = t.h) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo || t : null);
    gl.viewport(0, 0, w, h);
  }

  const none = gl.createVertexArray();
  function cover() {                               // one triangle that covers the whole target
    gl.bindVertexArray(none);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  return { gl, HDR, canFloat, programs, program, texture, target, free, into, cover };
}
