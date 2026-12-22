// Kosmos strony: gwiazdy, w których kursor jest obiektywem (ostro przy nim, dalej rozmycie), i bursztynowy horyzont Ziemi.
"use strict";
window.Space = (() => {
  const make = (gl, type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const program = (gl, vs, fs) => { const p = gl.createProgram(); gl.attachShader(p, make(gl, gl.VERTEX_SHADER, vs)); gl.attachShader(p, make(gl, gl.FRAGMENT_SHADER, fs)); gl.linkProgram(p); return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null; };
  const context = c => c.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: "low-power" });

  function stars(c) {
    const gl = context(c); if (!gl) return null;
    const p = program(gl, `
      attribute vec4 a; uniform vec2 r; uniform vec3 f; uniform float d, t; varying float v, s;
      void main(){
        float near = 1. - smoothstep(f.z * .25, f.z, distance(a.xy, f.xy));      // 1 = w ostrości obiektywu
        float blur = (1. - near) * (.25 + a.z * a.z * 1.9);
        float size = 1.1 + a.z * 1.9;
        float px = (size + blur * 9.) * d;
        gl_Position = vec4(a.x / r.x * 2. - 1., 1. - a.y / r.y * 2., 0., 1.);
        gl_PointSize = px;
        float tw = .82 + .18 * sin(t * (.5 + a.w) + a.w * 40.);
        v = (.34 + a.z * .66) * tw * mix(1., .05 + .1 / (1. + blur * 5.), min(1., blur * 1.6)) * (1. + near * .5);
        s = a.w;
      }`, `
      precision mediump float; varying float v, s;
      void main(){ float l = length(gl_PointCoord - .5) * 2.; float k = smoothstep(1., .55, l) * v;
        vec3 c = mix(vec3(1., .97, .92), s > .86 ? vec3(1., .72, .32) : vec3(.86, .91, 1.), .55); gl_FragColor = vec4(c * k, k); }`);
    if (!p) return null;
    gl.useProgram(p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const u = n => gl.getUniformLocation(p, n), uR = u("r"), uF = u("f"), uD = u("d"), uT = u("t");
    const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); const at = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 4, gl.FLOAT, false, 0, 0);
    let W, H, D, n = 0, A, B;                                     // A = to, co rysuję; B = miejsce i prędkość
    const lens = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, on: false };
    function size() {
      const w = innerWidth, h = innerHeight; if (w === W && Math.abs(h - H) < 130) return;      // pasek adresu w telefonie nie przebudowuje nieba
      W = w; H = h; D = Math.min(devicePixelRatio || 1, 2); c.width = W * D; c.height = H * D; gl.viewport(0, 0, c.width, c.height);
      n = Math.min(950, Math.round(W * H / 1500)); A = new Float32Array(n * 4); B = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) { B[i * 4] = Math.random() * W; B[i * 4 + 1] = Math.random() * H; A[i * 4 + 2] = Math.pow(Math.random(), 2.2); A[i * 4 + 3] = Math.random(); }
      gl.bufferData(gl.ARRAY_BUFFER, A, gl.DYNAMIC_DRAW); if (!lens.on) { lens.x = lens.tx = W * .5; lens.y = lens.ty = H * .4; }
    }
    let lastY = scrollY;
    function draw(t, still) {
      const dy = scrollY - lastY; lastY = scrollY;
      if (!lens.on) { lens.tx = W * (.5 + .34 * Math.sin(t * .23)); lens.ty = H * (.42 + .26 * Math.sin(t * .31 + 1)); }
      const ox = lens.x, oy = lens.y; lens.x += (lens.tx - lens.x) * .09; lens.y += (lens.ty - lens.y) * .09;
      const mx = lens.on ? lens.x - ox : 0, my = lens.on ? lens.y - oy : 0, R = Math.min(300, W * .42);
      for (let i = 0; i < n; i++) {
        const j = i * 4, z = A[j + 2]; let x = B[j], y = B[j + 1];
        if (!still) {
          const ex = x - lens.x, ey = y - lens.y, q = Math.max(0, 1 - Math.hypot(ex, ey) / R);
          if (q > 0) { B[j + 2] += (mx - ey * .012 * Math.min(1, Math.hypot(mx, my) * .2)) * q * .06 * (.3 + z); B[j + 3] += (my + ex * .012 * Math.min(1, Math.hypot(mx, my) * .2)) * q * .06 * (.3 + z); }
          B[j + 2] *= .955; B[j + 3] *= .955;
          x += B[j + 2] + .03 + z * .1; y += B[j + 3] - dy * (.02 + z * .16);
          const w = W + 40, h = H + 40; x = ((x + 20) % w + w) % w - 20; y = ((y + 20) % h + h) % h - 20;      // zawijanie z resztą: szybkie przewinięcie nie zbija gwiazd w pas
          B[j] = x; B[j + 1] = y;
        }
        A[j] = x; A[j + 1] = y;
      }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, A); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uR, W, H); gl.uniform3f(uF, lens.x, lens.y, R * 1.25); gl.uniform1f(uD, D); gl.uniform1f(uT, t); gl.drawArrays(gl.POINTS, 0, n);
    }
    size();
    return { size, draw, point: (x, y) => { lens.on = true; lens.tx = x; lens.ty = y; }, leave: () => { lens.on = false; } };
  }

  function earth(c) {
    const gl = context(c); if (!gl) { c.classList.add("flat"); return null; }
    const p = program(gl, "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }", `
      #ifdef GL_FRAGMENT_PRECISION_HIGH
      precision highp float;
      #else
      precision mediump float;
      #endif
      uniform vec2 r; uniform float t, l, m;
      float h(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fb(vec2 p){ return n(p) * .55 + n(p * 2.1 + 7.) * .3 + n(p * 4.3 + 3.) * .15; }
      void main(){
        vec2 q = vec2(gl_FragCoord.x - r.x * .5, r.y - gl_FragCoord.y) / m;            // px strony, y w dół
        float w = r.x / m, R = max(1500., w * 2.3), y0 = r.y / m * l;
        float d = distance(q, vec2(0., y0 + R)) - R;                                    // > 0 nad Ziemią
        float side = 1. - .42 * smoothstep(0., .62, abs(q.x) / w);
        vec3 amber = vec3(1., .62, .2), hot = vec3(1., .86, .56);
        vec3 col = vec3(0.); float al = 0.;
        float up = max(d, 0.), dn = max(-d, 0.);
        vec3 glow = hot * exp(-up * .62) * .95 + amber * (exp(-up / 15.) * .46 + exp(-up / 74.) * .17);
        float body = smoothstep(1., -1., d);
        vec3 ground = vec3(.016, .014, .016) + amber * (exp(-dn / 34.) * .3 + exp(-dn / 150.) * .085) + hot * exp(-dn * .5) * .6;
        float k = 1. + dn * .011; vec2 g = vec2(q.x / k + t * 1.6, log(k) * 330.);      // powierzchnia uciekająca ku horyzontowi
        float land = smoothstep(.5, .72, fb(g * vec2(.011, .03))) ;
        vec2 c1 = floor(g * vec2(.42, 1.1)), f1 = fract(g * vec2(.42, 1.1)) - .5;
        float s1 = h(c1), on = step(.8, s1) * smoothstep(.5, .1, length(f1)) * (.45 + .55 * h(c1 + 9.));
        ground += vec3(1., .66, .3) * on * land * .62 * smoothstep(4., 60., dn) * (1. - .5 * smoothstep(200., 420., dn));
        ground += amber * land * .035 * smoothstep(0., 80., dn);
        col = mix(glow * side, ground * mix(side, 1., .3), body); al = body;
        col += (h(gl_FragCoord.xy) - .5) / 255.;
        gl_FragColor = vec4(max(col, 0.), al);
      }`);
    if (!p) return null;
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const at = gl.getAttribLocation(p, "a"); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(p, n), uR = u("r"), uT = u("t"), uL = u("l"), uM = u("m"); let D = 1;
    function size() { D = Math.min(devicePixelRatio || 1, 1.5); const w = Math.round(c.clientWidth * D), h = Math.round(c.clientHeight * D); if (w && (c.width !== w || c.height !== h)) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); } }
    size();
    return { el: c, size, draw(t) { if (!c.clientWidth) return; gl.uniform2f(uR, c.width, c.height); gl.uniform1f(uT, t); gl.uniform1f(uL, +c.dataset.line); gl.uniform1f(uM, D); gl.drawArrays(gl.TRIANGLES, 0, 3); } };
  }
  return { stars, earth };
})();
