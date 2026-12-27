/* Fondo: polvo de estrellas y campo gravitatorio alrededor de la foto.
   Los puntos se mueven en la tarjeta gráfica (WebGL), no en el procesador. */
(function () {
  /* ── Ajustes ── */
  var FIELD = {
    orbit: 9000,       // puntos girando alrededor de la foto
    reach: 3.1,        // tamaño del campo (veces el radio de la foto)
    speed: 1,          // velocidad de giro
    dust: 1700,        // polvo en el resto de la página (en 1920x1080)
    shape: 3800,       // puntos que forman las figuras (avión, gráficas, birrete)
    shapeScatter: 0.018, // qué tan sueltos quedan (más = figura más difusa)
    mouseRadius: 110,  // alcance del mouse
    mousePush: 22,     // cuánto aparta los puntos de la foto (px)
    shapePush: 9       // cuánto mueve los puntos de las figuras (px)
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
    'attribute vec4 c;',  // posición en las gráficas (xy) y en la montaña (zw)
    'uniform float uShapePush, uFly;',
    'uniform vec2 uMountSize;',
    'uniform vec2 uMount;',
    'uniform float uMix, uTilt;',
    'uniform vec2 uPlane;',
    'uniform float uMorph, uSize;',
    'uniform vec2 uShape;',
    'uniform float uOrbit, uTime, uSpin, uScroll, uDpr, uBoost, uCalm, uLight, uPush, uRadius, uR, uOut;',
    'uniform vec2 uView, uCenter, uMouse;',
    'uniform vec3 uColors[4];',
    'varying vec4 vColor;',
    'void main() {',
    '  vec2 p; float alpha; float red = 0.0;',
    '  if (uOrbit > 2.5) {',  // la frase: a.xy = lugar del punto en el texto · a.zw = de dónde sale
    '    float ph = fract(a.z * 37.7 + a.w * 91.3);',
    '    float t = smoothstep(0.0, 1.0, clamp(uMorph * 2.3 - ph * 0.7, 0.0, 1.0));',
    '    vec2 goal = uShape + a.xy;',
    '    p = mix(a.zw * uView, goal, t);',
    '    p += vec2(cos(ph * 40.0 + t * 5.0), sin(ph * 40.0 + t * 5.0)) * sin(t * 3.14159) * (20.0 + 70.0 * fract(ph * 7.0));',
    '    vec2 off = p - uMouse; float md = length(off);',
    '    if (md < uRadius && md > 1.0) { float f = 1.0 - md / uRadius; p += off / md * f * f * uShapePush; }',
    '    alpha = smoothstep(0.0, 0.3, uMorph) * (0.55 + 0.45 * ph) * uBoost;',
    '  } else if (uOrbit > 1.5) {',
        '    float ph = fract(a.x * 37.7 + a.y * 91.3);',
        '    float t = smoothstep(0.0, 1.0, clamp(uMorph * 1.5 - ph * 0.5, 0.0, 1.0));',
        '    float k = smoothstep(0.0, 1.0, clamp(uMix * 1.6 - ph * 0.6, 0.0, 1.0));',
    '    float k2 = smoothstep(0.0, 1.0, clamp((uMix - 1.0) * 1.6 - ph * 0.6, 0.0, 1.0));',
        '    float cs = cos(uTilt), sn = sin(uTilt);',
        '    vec2 plane = uPlane + vec2(a.z * cs - a.w * sn, a.z * sn + a.w * cs) * uSize;',
        '    red = step(2.0, c.z);',
    '    vec2 goal = mix(mix(plane, uShape + c.xy * uSize, k), uMount + vec2(c.z - 4.0 * red, c.w) * uMountSize, k2);',
        '    float swirl = sin(k * 3.14159) + sin(k2 * 3.14159);',
        '    goal += vec2(cos(ph * 40.0 + k * 4.0), sin(ph * 40.0 + k * 4.0)) * swirl * (30.0 + 90.0 * fract(ph * 7.0));',
        '    goal += vec2(sin(uTime * 0.0011 + ph * 40.0), cos(uTime * 0.0009 + ph * 55.0)) * 2.0 * uCalm;',
        '    p = mix(a.xy * uView, goal, t);',
        '    vec2 off = p - uMouse; float md = length(off);',
    '    if (md < uRadius && md > 1.0) { float f = 1.0 - md / uRadius; p += off / md * f * f * uShapePush; }',
    '    alpha = t * (0.45 + 0.4 * ph) * mix(0.9, 0.8, uLight) * (uView.x < 860.0 ? 0.5 : 1.0);',
    '  } else if (uOrbit > 0.5) {',
    '    float ang = a.y + uSpin * a.z;',
    '    float rad = uR + 5.0 + a.x * (uOut - uR) * (1.0 + uBoost * 0.05) + sin(uTime * 0.0009 + a.w) * 5.0;',
    // al bajar: el anillo se abre en un disco inclinado y luego sus puntos se esparcen (y se rearman al subir)
        '    float ph = fract(a.w * 0.159 + a.x * 7.31);',
        '    float f = smoothstep(0.0, 1.0, clamp(uFly * 1.12 - ph * 0.12, 0.0, 1.0));',
        '    float s1 = smoothstep(0.0, 0.4, f), s2 = smoothstep(0.62, 1.0, f);',
        '    float turn = ang + s1 * 1.6, tilt = -0.22 * s1;',
        '    vec2 q = vec2(cos(turn), sin(turn) * mix(1.0, 0.24, s1)) * rad * mix(1.0, 1.75, s1);',
        '    q = vec2(q.x * cos(tilt) - q.y * sin(tilt), q.x * sin(tilt) + q.y * cos(tilt));',
        '    p = mix(uCenter, uView * 0.5, s1) + q;',
        '    p = mix(p, vec2(fract(ph * 13.7 + a.y * 3.1), fract(a.x * 57.3 + a.y * 1.7)) * uView, s2);',
    '    vec2 away = p - uMouse; float dist = length(away);',
    '    if (dist < uRadius && dist > 1.0) { float f = 1.0 - dist / uRadius; p += away / dist * f * f * uPush; }',
    '    alpha = (1.0 - a.x * 0.8) * (0.8 + 0.2 * sin(uTime * 0.002 + a.w * 3.0)) * mix(1.0, 0.9, s1) * (1.0 - s2);',
    '  } else {',
    '    float z = a.z;',
    '    vec2 drift = vec2(0.02 + z * 0.07, -(0.01 + z * 0.04)) * uTime * 0.06 * uCalm;',
    '    p = mod(a.xy * uView + drift - vec2(0.0, uScroll * (0.05 + z * 0.2) * uCalm), uView);',
    '    alpha = (0.3 + z * 0.7) * (0.75 + 0.25 * sin(uTime * 0.0012 + a.w)) * mix(0.65, 0.55, uLight);',
    '  }',
    '  int c = int(b.y);',
    '  vec3 color = c == 0 ? uColors[0] : c == 1 ? uColors[1] : c == 2 ? uColors[2] : uColors[3];',
    '  if (red > 0.5) { float k2r = clamp(uMix - 1.0, 0.0, 1.0); color = mix(color, vec3(0.9, 0.22, 0.27), k2r); alpha = min(1.0, alpha * (1.0 + 0.4 * k2r)); }',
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
  var boost = 0, spin = 0, last = 0, fly = 0;

  /* ── Figuras: un mismo grupo de puntos forma el avión y luego las gráficas ── */
  function inside(poly, x, y) {
    var hit = false;
    for (var i = 0, k = poly.length - 1; i < poly.length; k = i++) {
      var a = poly[i], c = poly[k];
      if ((a[1] > y) !== (c[1] > y) && x < (c[0] - a[0]) * (y - a[1]) / (c[1] - a[1]) + a[0]) hit = !hit;
    }
    return hit;
  }
  function onEdge(poly) { // punto al azar sobre el contorno, repartido por longitud
    var len = poly.map(function (a, i) { var c = poly[(i + 1) % poly.length]; return Math.hypot(c[0] - a[0], c[1] - a[1]); });
    var r = Math.random() * len.reduce(function (s, v) { return s + v; }, 0), i = 0;
    while (r > len[i]) r -= len[i++];
    var a = poly[i], c = poly[(i + 1) % poly.length], t = r / len[i];
    return [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];
  }
  function fill(poly) {
    var xs = poly.map(function (p) { return p[0]; }), ys = poly.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs), y0 = Math.min.apply(null, ys);
    var w = Math.max.apply(null, xs) - x0, h = Math.max.apply(null, ys) - y0, x, y;
    do { x = x0 + Math.random() * w; y = y0 + Math.random() * h; } while (!inside(poly, x, y));
    return [x, y];
  }
  function shapeOf(poly, edge) { return Math.random() < edge ? onEdge(poly) : fill(poly); }
  function oval(cx, cy, rx, ry) {
    var a = Math.random() * Math.PI * 2, r = Math.random() < 0.6 ? 1 : Math.sqrt(Math.random());
    return [cx + Math.cos(a) * rx * r, cy + Math.sin(a) * ry * r];
  }

  // Avión de perfil, nariz a la derecha (la inclinación del despegue se aplica al dibujar)
  var BODY = [[-.97,-.07],[-.7,-.095],[.76,-.095],[.9,-.065],[1,.005],[.93,.06],[.78,.088],[-.45,.088],[-.72,.05],[-.97,-.035]];
  var FIN = [[-.7,-.095],[-.9,-.47],[-.77,-.47],[-.46,-.095]];
  var STAB = [[-.7,-.015],[-.99,.075],[-.88,.085],[-.56,.01]];
  var WING = [[.14,.035],[-.33,.35],[-.21,.355],[.38,.05]];
  var FARWING = [[-.02,-.095],[-.24,-.21],[-.17,-.215],[.14,-.095]];
  var SHARKLET = [[-.33,.35],[-.43,.25],[-.39,.245],[-.27,.35]];
  function planePoint() { // devuelve [x, y, color]
    var r = Math.random(), c = null, p;
    if (r < 0.40) p = shapeOf(BODY, 0.65);
    else if (r < 0.54) p = shapeOf(FIN, 0.55);
    else if (r < 0.68) p = shapeOf(WING, 0.55);
    else if (r < 0.73) p = shapeOf(STAB, 0.6);
    else if (r < 0.76) p = shapeOf(FARWING, 0.6);
    else if (r < 0.78) p = shapeOf(SHARKLET, 0.7);
    else if (r < 0.87) { p = oval(.14, .21, .15, .068); c = 2; }        // turbina
    else if (r < 0.90) { p = oval(.33, .15, .09, .045); c = 2; }        // turbina del fondo
    else if (r < 0.95) p = [-.54 + Math.floor(Math.random() * 26) * .048, -.022]; // ventanas
    else { var t = Math.pow(Math.random(), 1.5); p = [-.98 - t * .8, .02 + (Math.random() - .5) * (.06 + t * .22)]; } // estela
    return [p[0], p[1], c === null ? pickColor() : c];
  }

  // Gráficas: barras y puntos que suben
  var BARS = [[-.72, .32], [-.3, .52], [.12, .76], [.54, 1.05]].map(function (b) {
    return [[b[0], .82 - b[1]], [b[0] + .27, .82 - b[1]], [b[0] + .27, .82], [b[0], .82]];
  });
  var DOTS = [[-.14, -.02], [.08, -.2], [.3, -.26], [.48, -.52], [.68, -.6], [.9, -.9]];
  function chartPoint() {
    var r = Math.random();
    if (r < 0.06) return [-.86 + Math.random() * 1.78, .86];             // eje
    if (r < 0.23) { var d = DOTS[Math.floor(Math.random() * DOTS.length)]; return oval(d[0], d[1], .05, .05); }
    if (r < 0.31) { var i = Math.floor(Math.random() * (DOTS.length - 1)), t = Math.random(); // línea que los une
      return [DOTS[i][0] + (DOTS[i + 1][0] - DOTS[i][0]) * t, DOTS[i][1] + (DOTS[i + 1][1] - DOTS[i][1]) * t]; }
    return shapeOf(BARS[Math.floor(Math.pow(Math.random(), 0.7) * 4)], 0.7);
  }

  // Montaña con la ruta hasta la bandera. Sumar 4 a x marca un punto como rojo.
  var MOUNT = [[-1,.28],[-.88,.08],[-.8,.18],[-.66,-.12],[-.57,.04],[-.5,-.03],[-.36,.2],[-.22,.02],[-.14,.1],[0,-.08],[.1,.06],[.24,-.1],[.34,-.02],[.44,-.24],[.56,-.6],[.65,-.26],[.7,-.16],[.76,-.3],[.86,-.02],[.92,-.1],[1,.14]];
  var FACETS = [[[.56,-.6],[.49,.08]],[[.49,.08],[.54,.4]],[[.76,-.3],[.71,.14]],[[-.66,-.12],[-.6,.28]],[[.24,-.1],[.17,.3]],[[0,-.08],[-.05,.3]],[[-.88,.08],[-.84,.36]]];
  var ROUTE = [[-.82,.33],[-.62,.3],[-.38,.34],[-.14,.25],[.08,.27],[.28,.16],[.45,.1],[.54,-.08],[.5,-.22],[.58,-.36],[.56,-.6]];
  var FLAG = [[.56,-.88],[.62,-.81],[.56,-.73]];
  function along(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
  function onRidge() { // punto al azar sobre la cresta, repartido por longitud
    var len = [], total = 0, i;
    for (i = 0; i < MOUNT.length - 1; i++) { len.push(Math.hypot(MOUNT[i + 1][0] - MOUNT[i][0], MOUNT[i + 1][1] - MOUNT[i][1])); total += len[i]; }
    var r = Math.random() * total;
    for (i = 0; r > len[i]; i++) r -= len[i];
    return along(MOUNT[i], MOUNT[i + 1], r / len[i]);
  }
  function mountPoint() {
    var r = Math.random(), t = Math.random(), i, p;
    if (r < 0.58) { p = onRidge(); return p; }
    if (r < 0.70) { i = Math.floor(Math.random() * FACETS.length); return along(FACETS[i][0], FACETS[i][1], t); }
    if (r < 0.80) return fill(MOUNT.concat([[1,.4],[-1,.4]]));
    if (r < 0.87) { i = Math.floor(Math.random() * ROUTE.length); p = oval(ROUTE[i][0], ROUTE[i][1], .007, .022); }
    else if (r < 0.92) { i = Math.floor(Math.random() * (ROUTE.length - 1)); p = along(ROUTE[i], ROUTE[i + 1], (Math.floor(t * 5) + 0.25 + Math.random() * 0.4) / 5); } // línea punteada
    else if (r < 0.94) p = [.56, -.6 - .28 * t];
    else p = fill(FLAG);
    return [p[0] + 4, p[1]];
  }

  var shapeBuf, nShape = 0;
  var fig = { m: 0, mix: 0 }; // m: qué tan formada está · mix: 0 avión, 1 gráficas, 2 montaña

  function spawnShapes() {
    nShape = W < 860 ? Math.round(FIELD.shape * 0.5) : FIELD.shape;
    var data = [], j = function () { return (Math.random() + Math.random() - 1) * FIELD.shapeScatter * 2; };
    for (var i = 0; i < nShape; i++) {
      var p = planePoint(), c = chartPoint(), g = mountPoint();
      data.push(Math.random(), Math.random(), p[0] + j() * 0.6, p[1] + j() * 0.6,
        0.8 + Math.pow(Math.random(), 2) * 1.4, p[2], c[0] + j(), c[1] + j(), g[0] + j() * 0.12, g[1] + j() * 0.4);
    }
    upload(shapeBuf, data);
  }

  function drawShapes(dt) {
    var rect = function (id) { return document.getElementById(id).getBoundingClientRect(); };
    var seen = function (b) { return Math.max(0, Math.min(b.bottom, H * 0.75) - Math.max(b.top, H * 0.25)); };
    var viva = rect('exp-viva'), end = rect('contact');
    var seenBy = [seen(viva), seen(rect('exp-lcg')) + seen(rect('exp-femsa')), seen(end)];
    var best = Math.max.apply(null, seenBy), target = seenBy.indexOf(best);
    var on = best > 90 ? 1 : 0;
    if (fig.m < 0.05 && on) fig.mix = target; // si apenas aparece, no viene transformándose
    fig.m += (on - fig.m) * Math.min(1, 0.03 * dt);
    if (on) fig.mix += (target - fig.mix) * Math.min(1, 0.028 * dt);
    if (fig.m < 0.01) return;

    var small = W < 860;
    var size = Math.min(W * (small ? 0.4 : 0.22), H * 0.42);
    var x = W * (small ? 0.55 : 0.78), y = H * 0.52;
    // el despegue: sube y levanta la nariz conforme se baja por la experiencia
    var run = Math.max(0, Math.min(1, (H * 0.75 - viva.top) / (viva.height + H * 0.25)));

    gl.uniform1f(U.uMorph, fig.m);
    gl.uniform1f(U.uMix, fig.mix);
    gl.uniform1f(U.uSize, size);
    gl.uniform1f(U.uTilt, -(0.2 + run * 0.22));
    gl.uniform2f(U.uPlane, x + (run - 0.5) * size * 0.45, y - (run - 0.45) * size * 0.9);
    gl.uniform2f(U.uShape, x, y);
    // el birrete va arriba a la derecha del título de Educación y se mueve con él
    // la montaña cruza la página de lado a lado, detrás del cierre, y se mueve con ella
    var mountHigh = H * (small ? 0.24 : 0.36);
    gl.uniform2f(U.uMount, W * 0.5, end.bottom - mountHigh * 0.44);
    gl.uniform2f(U.uMountSize, W * 0.5, mountHigh);
    gl.uniform1f(U.uShapePush, FIELD.shapePush);
    gl.enableVertexAttribArray(loc.c);
    gl.bindBuffer(gl.ARRAY_BUFFER, shapeBuf);
    gl.vertexAttribPointer(loc.a, 4, gl.FLOAT, false, 40, 0);
    gl.vertexAttribPointer(loc.b, 2, gl.FLOAT, false, 40, 16);
    gl.vertexAttribPointer(loc.c, 4, gl.FLOAT, false, 40, 24);
    gl.drawArrays(gl.POINTS, 0, nShape);
    gl.disableVertexAttribArray(loc.c);
  }

  /* ── Frase que se arma con puntos (debajo de "Cómo los construyo") ── */
  var line = document.getElementById('build-line');
  var textBuf, nText = 0, textKey = '', build = 0;

  function spawnText() {
    var box = line.getBoundingClientRect(), style = getComputedStyle(line);
    var cv = document.createElement('canvas'), x = cv.getContext('2d');
    cv.width = Math.ceil(box.width); cv.height = Math.ceil(box.height);
    x.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
    if ('letterSpacing' in x) x.letterSpacing = style.letterSpacing;
    x.textBaseline = 'middle';
    var node = line.firstChild, words = /\S+/g, m, range = document.createRange();
    while ((m = words.exec(node.textContent))) { // cada palabra donde la puso el navegador
      range.setStart(node, m.index); range.setEnd(node, m.index + m[0].length);
      var r = range.getBoundingClientRect();
      x.fillText(m[0], r.left - box.left, r.top - box.top + r.height / 2);
    }
    var px = x.getImageData(0, 0, cv.width, cv.height).data, spots = [], i, k;
    for (i = 0; i < cv.width * cv.height; i++) if (px[i * 4 + 3] > 128) spots.push(i);
    nText = Math.min(spots.length, W < 860 ? 2200 : 4000);
    var data = [];
    for (i = 0; i < nText; i++) {
      k = i + Math.floor(Math.random() * (spots.length - i));
      var s = spots[k]; spots[k] = spots[i];
      data.push(s % cv.width + Math.random() - 0.5, Math.floor(s / cv.width) + Math.random() - 0.5,
        Math.random(), Math.random(), 1.2 + Math.random() * 0.7, Math.random() < 0.6 ? 0 : 3);
    }
    upload(textBuf, data);
  }

  function drawText(dt) {
    var box = line.getBoundingClientRect();
    var visible = box.top < H * 0.92 && box.bottom > 64;
    build = visible ? Math.min(1, build + dt / 200) : 0; // unos 3 segundos; se vuelve a armar al regresar
    var solid = Math.max(0, Math.min(1, (build - 0.84) / 0.16));
    line.style.opacity = solid; // al final aparecen las letras y los puntos se apagan
    if (!build) return;
    var key = line.textContent + '|' + Math.round(box.width);
    if (key !== textKey) { textKey = key; spawnText(); }
    gl.uniform1f(U.uOrbit, 3);
    gl.uniform1f(U.uMorph, build);
    gl.uniform1f(U.uBoost, 1 - solid * 0.8);
    gl.uniform2f(U.uShape, box.left, box.top);
    gl.uniform1f(U.uShapePush, FIELD.shapePush);
    draw(textBuf, nText);
  }

  function pickColor() { var p = Math.random(); return p < 0.5 ? 0 : p < 0.72 ? 1 : p < 0.84 ? 2 : 3; }

  function init() {
    var prog = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
      var sh = gl.createShader(s[0]);
      gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(prog, sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh));
    });
    gl.linkProgram(prog); gl.useProgram(prog);
    ['uFly', 'uMount', 'uMountSize', 'uShapePush', 'uMix', 'uTilt', 'uPlane', 'uMorph', 'uSize', 'uShape', 'uOrbit', 'uTime', 'uSpin', 'uScroll', 'uDpr', 'uBoost', 'uCalm', 'uLight', 'uPush', 'uRadius', 'uR', 'uOut', 'uView', 'uCenter', 'uMouse', 'uColors']
      .forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    loc.a = gl.getAttribLocation(prog, 'a'); loc.b = gl.getAttribLocation(prog, 'b'); loc.c = gl.getAttribLocation(prog, 'c');
    gl.enableVertexAttribArray(loc.a); gl.enableVertexAttribArray(loc.b);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    orbitBuf = gl.createBuffer(); dustBuf = gl.createBuffer();
    shapeBuf = gl.createBuffer();
    textBuf = gl.createBuffer(); textKey = '';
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
    spawnShapes();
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
    var R = box.width / 2, cx = box.left + R, cy = box.top + R, out = R * (W < 860 ? 1.9 : FIELD.reach); // en celular, más pegado a la foto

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

    fly += (Math.min(1, window.scrollY / (H * 1.35)) - fly) * Math.min(1, 0.09 * dt);
    gl.uniform1f(U.uFly, fly);
    if (fly < 0.995) { gl.uniform1f(U.uOrbit, 1); draw(orbitBuf, nOrbit); }
    gl.uniform1f(U.uOrbit, 0); draw(dustBuf, nDust);
    gl.uniform1f(U.uOrbit, 2); drawShapes(dt);
    drawText(dt);
    requestAnimationFrame(loop);
  }

  resize();
  init();
  if (document.fonts) document.fonts.ready.then(function () { textKey = ''; });
  window.addEventListener('resize', function () {
    var oldW = W;
    resize();
    textKey = '';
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
