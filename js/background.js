/* Fondo: polvo de estrellas y campo gravitatorio alrededor de la foto.
   Los puntos se mueven en la tarjeta gráfica (WebGL), no en el procesador. */
(function () {
  /* ── Ajustes ── */
  var FIELD = {
    orbit: 9000,       // puntos girando alrededor de la foto
    reach: 3.1,        // tamaño del campo (veces el radio de la foto)
    speed: 1,          // velocidad de giro
    dust: 1100,        // polvo en el resto de la página (en 1920x1080)
    mouseRadius: 110,  // alcance del mouse
    mousePush: 22      // cuánto aparta los puntos (px)
  };
  var PALETTE = {
    dark:  [77,143,255, 124,92,191, 45,184,122, 200,210,255],
    light: [26,95,212,  96,64,170,  26,122,74,  30,40,80]
  };

  var canvas = document.getElementById('bg-canvas');
  var photo = document.querySelector('.photo-wrap');
  var gl = canvas.getContext('webgl', { antialias: false, alpha: true });
  if (!gl) return; // sin WebGL la página se ve igual, solo sin partículas
  var calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0.25 : 1;

  var VERT = [
    'precision highp float;',
    'attribute vec4 a;',  // órbita: distancia, ángulo, giro, fase · polvo: x, y, profundidad, fase
    'attribute vec2 b;',  // tamaño, color
    'uniform float uOrbit, uTime, uSpin, uScroll, uDpr, uBoost, uCalm, uLight, uPush, uRadius, uR, uOut;',
    'uniform vec2 uView, uCenter, uMouse;',
    'uniform vec3 uColors[4];',
    'varying vec4 vColor;',
    'void main() {',
    '  vec2 p; float alpha;',
    '  if (uOrbit > 0.5) {',
    '    float ang = a.y + uSpin * a.z;',
    '    float rad = uR + 5.0 + a.x * (uOut - uR) * (1.0 + uBoost * 0.05) + sin(uTime * 0.0009 + a.w) * 5.0;',
    '    p = uCenter + vec2(cos(ang), sin(ang)) * rad;',
    '    vec2 away = p - uMouse; float dist = length(away);',
    '    if (dist < uRadius && dist > 1.0) { float f = 1.0 - dist / uRadius; p += away / dist * f * f * uPush; }',
    '    alpha = (1.0 - a.x * 0.8) * (0.8 + 0.2 * sin(uTime * 0.002 + a.w * 3.0));',
    '  } else {',
    '    float z = a.z;',
    '    vec2 drift = vec2(0.02 + z * 0.07, -(0.01 + z * 0.04)) * uTime * 0.06 * uCalm;',
    '    p = mod(a.xy * uView + drift - vec2(0.0, uScroll * (0.05 + z * 0.2) * uCalm), uView);',
    '    alpha = (0.3 + z * 0.7) * (0.75 + 0.25 * sin(uTime * 0.0012 + a.w)) * mix(0.65, 0.55, uLight);',
    '  }',
    '  int c = int(b.y);',
    '  vec3 color = c == 0 ? uColors[0] : c == 1 ? uColors[1] : c == 2 ? uColors[2] : uColors[3];',
    '  vColor = vec4(color * alpha, alpha);',
    '  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);',
    '  gl_PointSize = max(1.0, b.x * uDpr * 1.15);',
    '}'
  ].join('\n');
  var FRAG = [
    'precision mediump float;',
    'varying vec4 vColor;',
    'void main() {',
    '  if (length(gl_PointCoord - 0.5) > 0.55) discard;', // puntos redondos
    '  gl_FragColor = vColor;',
    '}'
  ].join('\n');

  var W = 0, H = 0, dpr = 1, U = {}, loc = {}, orbitBuf, dustBuf, nOrbit = 0, nDust = 0;
  var mouse = { x: -9999, y: -9999 }, soft = { x: -9999, y: -9999 };
  var boost = 0, spin = 0, last = 0;

  function pickColor() { var p = Math.random(); return p < 0.5 ? 0 : p < 0.72 ? 1 : p < 0.84 ? 2 : 3; }

  function init() {
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    });
    gl.linkProgram(prog); gl.useProgram(prog);
    ['uOrbit', 'uTime', 'uSpin', 'uScroll', 'uDpr', 'uBoost', 'uCalm', 'uLight', 'uPush', 'uRadius', 'uR', 'uOut', 'uView', 'uCenter', 'uMouse', 'uColors']
      .forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    loc.a = gl.getAttribLocation(prog, 'a'); loc.b = gl.getAttribLocation(prog, 'b');
    gl.enableVertexAttribArray(loc.a); gl.enableVertexAttribArray(loc.b);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    orbitBuf = gl.createBuffer(); dustBuf = gl.createBuffer();
    spawn();
  }

  function upload(buf, data) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  }

  function spawn() {
    var i, data = [];
    nOrbit = W < 860 ? Math.round(FIELD.orbit * 0.4) : FIELD.orbit;
    for (i = 0; i < nOrbit; i++) {
      // más densas en un anillo cercano a la foto y se van desvaneciendo
      var d = Math.min(1, Math.abs((Math.random() + Math.random() + Math.random()) / 1.5 - 0.72));
      data.push(d, Math.random() * Math.PI * 2,
        (0.0009 + Math.random() * 0.0009) / (0.45 + d * 1.4), // las cercanas giran más rápido
        Math.random() * Math.PI * 2,
        0.7 + Math.pow(Math.random(), 3) * 1.6, pickColor());
    }
    upload(orbitBuf, data);
    nDust = Math.round(FIELD.dust * Math.max(0.35, Math.min(1.4, W * H / (1920 * 1080))));
    data = [];
    for (i = 0; i < nDust; i++) {
      var z = Math.random();
      data.push(Math.random(), Math.random(), z, Math.random() * Math.PI * 2, 0.6 + z * z * 1.4, pickColor());
    }
    upload(dustBuf, data);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  function draw(buf, count) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.vertexAttribPointer(loc.a, 4, gl.FLOAT, false, 24, 0);
    gl.vertexAttribPointer(loc.b, 2, gl.FLOAT, false, 24, 16);
    gl.drawArrays(gl.POINTS, 0, count);
  }

  function loop(time) {
    var dt = Math.min(3, last ? (time - last) / 16.7 : 1); // misma velocidad en cualquier pantalla
    last = time;
    var light = document.body.classList.contains('light');
    var box = photo.getBoundingClientRect();
    var R = box.width / 2, cx = box.left + R, cy = box.top + R, out = R * FIELD.reach;

    var near = Math.max(0, 1 - Math.hypot(mouse.x - cx, mouse.y - cy) / out);
    boost += (near - boost) * 0.03;
    spin += dt * FIELD.speed * calm * (1 + boost * 0.8);
    if (soft.x < -999 || mouse.x < -999) { soft.x = mouse.x; soft.y = mouse.y; }
    else { soft.x += (mouse.x - soft.x) * 0.12; soft.y += (mouse.y - soft.y) * 0.12; } // el mouse se sigue con suavidad

    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform3fv(U.uColors, (light ? PALETTE.light : PALETTE.dark).map(function (v) { return v / 255; }));
    gl.uniform2f(U.uView, W, H);
    gl.uniform2f(U.uCenter, cx, cy);
    gl.uniform2f(U.uMouse, soft.x, soft.y);
    gl.uniform1f(U.uTime, time);
    gl.uniform1f(U.uSpin, spin);
    gl.uniform1f(U.uScroll, window.scrollY);
    gl.uniform1f(U.uDpr, dpr);
    gl.uniform1f(U.uBoost, boost);
    gl.uniform1f(U.uCalm, calm);
    gl.uniform1f(U.uLight, light ? 1 : 0);
    gl.uniform1f(U.uPush, FIELD.mousePush);
    gl.uniform1f(U.uRadius, FIELD.mouseRadius);
    gl.uniform1f(U.uR, R);
    gl.uniform1f(U.uOut, out);

    if (cy + out + 60 > 0 && cy - out - 60 < H) { gl.uniform1f(U.uOrbit, 1); draw(orbitBuf, nOrbit); }
    gl.uniform1f(U.uOrbit, 0); draw(dustBuf, nDust);
    requestAnimationFrame(loop);
  }

  resize();
  init();
  window.addEventListener('resize', function () {
    var oldW = W;
    resize();
    if (W !== oldW) spawn(); // en celular la altura cambia al hacer scroll
  });
  window.addEventListener('pointermove', function (e) { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  function forget() { mouse.x = mouse.y = -9999; }
  document.documentElement.addEventListener('pointerleave', forget);
  window.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch') forget(); });
  window.addEventListener('pointercancel', forget);
  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); });
  canvas.addEventListener('webglcontextrestored', init);
  requestAnimationFrame(loop);
})();
