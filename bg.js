/* Inicio — fondos animados (dibujados en canvas, 100% originales).
 * Se dibujan a media resolución y se escalan: se ven bien y la TV no sufre. */
(function () {
  'use strict';

  var SCALE = 0.5;
  var canvas, ctx, W = 0, H = 0, scene = null, running = true, last = 0, t0 = 0, raf = 0;
  var layers = {}; // capas estáticas pre-dibujadas por escena

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function offscreen(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function vgrad(c, y0, y1, stops) {
    var g = c.createLinearGradient(0, y0, 0, y1);
    for (var i = 0; i < stops.length; i++) g.addColorStop(stops[i][0], stops[i][1]);
    return g;
  }
  function glow(c, x, y, r, color) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function ridge(c, base, amp, seed, color, step) {
    c.fillStyle = color; c.beginPath(); c.moveTo(0, H);
    for (var x = 0; x <= W + step; x += step) {
      var y = base - amp * (0.55 * Math.sin(x * 0.006 + seed) + 0.3 * Math.sin(x * 0.017 + seed * 2.3) + 0.15 * Math.sin(x * 0.041 + seed * 5.1));
      c.lineTo(x, y);
    }
    c.lineTo(W, H); c.closePath(); c.fill();
  }
  function makeStars(n, maxY) {
    var s = [];
    for (var i = 0; i < n; i++) s.push({ x: rnd(0, W), y: rnd(0, maxY), r: rnd(0.3, 1.3), p: rnd(0, 6.28), sp: rnd(0.6, 2) });
    return s;
  }
  function drawStars(c, stars, t, alpha) {
    for (var i = 0; i < stars.length; i++) {
      var s = stars[i];
      c.globalAlpha = alpha * (0.45 + 0.55 * Math.sin(t * s.sp + s.p) * 0.5 + 0.275);
      c.fillStyle = '#fff'; c.fillRect(s.x, s.y, s.r, s.r);
    }
    c.globalAlpha = 1;
  }
  // estrella fugaz ocasional
  function shooting(st, c, t, every, maxY) {
    if (!st.sh || t > st.sh.end + every) st.sh = { x: rnd(W * 0.2, W), y: rnd(0, maxY * 0.6), start: t, end: t + 1.1, vx: -rnd(260, 380), vy: rnd(90, 150) };
    var k = (t - st.sh.start) / (st.sh.end - st.sh.start);
    if (k < 0 || k > 1) return;
    var x = st.sh.x + st.sh.vx * k, y = st.sh.y + st.sh.vy * k;
    var g = c.createLinearGradient(x, y, x - st.sh.vx * 0.25, y - st.sh.vy * 0.25);
    g.addColorStop(0, 'rgba(255,255,255,' + (1 - k) + ')'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.strokeStyle = g; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x - st.sh.vx * 0.25, y - st.sh.vy * 0.25); c.stroke();
  }

  var SCENES = {
    /* ---------------- NORMALES ---------------- */
    mesh: {
      name: 'Degradado', tag: 'Normal', chip: 'linear-gradient(135deg,#5e5ce6,#00c7be 55%,#ff378c)',
      init: function () {},
      draw: function (c, t) {
        c.fillStyle = '#080914'; c.fillRect(0, 0, W, H);
        var R = Math.max(W, H);
        c.globalCompositeOperation = 'lighter';
        glow(c, W * (0.25 + 0.15 * Math.sin(t * 0.07)), H * (0.2 + 0.15 * Math.cos(t * 0.05)), R * 0.55, 'rgba(94,92,230,.55)');
        glow(c, W * (0.8 + 0.12 * Math.cos(t * 0.06)), H * (0.3 + 0.2 * Math.sin(t * 0.08)), R * 0.5, 'rgba(0,199,190,.38)');
        glow(c, W * (0.55 + 0.2 * Math.sin(t * 0.045)), H * (0.95 + 0.1 * Math.cos(t * 0.07)), R * 0.55, 'rgba(255,55,140,.35)');
        glow(c, W * (0.1 + 0.1 * Math.cos(t * 0.05)), H * 0.9, R * 0.35, 'rgba(255,159,10,.18)');
        c.globalCompositeOperation = 'source-over';
      }
    },

    aurora: {
      name: 'Aurora boreal', tag: 'Normal', chip: 'linear-gradient(160deg,#03101f,#0b3b3a 50%,#39ff9c 80%,#7a3cff)',
      init: function (st) {
        st.stars = makeStars(220, H * 0.8);
        var c = offscreen(W, H), x = c.getContext('2d');
        x.fillStyle = vgrad(x, 0, H, [[0, '#020611'], [0.6, '#06162a'], [1, '#0a1f2e']]); x.fillRect(0, 0, W, H);
        layers.auroraBg = c;
        var f = offscreen(W, H), y = f.getContext('2d');
        ridge.call(null, y, H * 0.86, H * 0.08, 1.3, '#040b14', 6);
        ridge.call(null, y, H * 0.93, H * 0.05, 4.1, '#02060b', 6);
        layers.auroraFg = f;
      },
      draw: function (c, t, st) {
        c.drawImage(layers.auroraBg, 0, 0);
        drawStars(c, st.stars, t, 0.8);
        c.globalCompositeOperation = 'lighter';
        var bands = [['rgba(57,255,156,', 0.32, 0], ['rgba(0,210,255,', 0.22, 1.7], ['rgba(140,80,255,', 0.2, 3.4]];
        for (var b = 0; b < bands.length; b++) {
          var col = bands[b][0], a = bands[b][1], ph = bands[b][2];
          c.beginPath();
          var pts = [];
          for (var x = -20; x <= W + 20; x += 12) {
            var y = H * (0.28 + b * 0.05) + Math.sin(x * 0.0045 + t * 0.25 + ph) * H * 0.09 + Math.sin(x * 0.012 - t * 0.18 + ph) * H * 0.035;
            pts.push([x, y]);
          }
          c.moveTo(pts[0][0], pts[0][1]);
          for (var i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
          for (i = pts.length - 1; i >= 0; i--) c.lineTo(pts[i][0], pts[i][1] + H * (0.22 + 0.06 * Math.sin(t * 0.3 + i * 0.2 + ph)));
          c.closePath();
          var g = c.createLinearGradient(0, H * 0.15, 0, H * 0.65);
          g.addColorStop(0, col + '0)'); g.addColorStop(0.35, col + a + ')'); g.addColorStop(1, col + '0)');
          c.fillStyle = g; c.fill();
        }
        c.globalCompositeOperation = 'source-over';
        c.drawImage(layers.auroraFg, 0, 0);
      }
    },

    galaxy: {
      name: 'Galaxia', tag: 'Normal', chip: 'radial-gradient(circle at 60% 40%,#7b3cff,#1b0b3a 45%,#02010a)',
      init: function (st) {
        st.stars = [];
        for (var i = 0; i < 520; i++) st.stars.push({ x: rnd(-W, W), y: rnd(-H, H), z: rnd(0.15, 1), p: rnd(0, 6.28) });
        var c = offscreen(W, H), x = c.getContext('2d');
        x.fillStyle = '#03020b'; x.fillRect(0, 0, W, H);
        glow(x, W * 0.62, H * 0.38, W * 0.45, 'rgba(123,60,255,.32)');
        glow(x, W * 0.35, H * 0.62, W * 0.35, 'rgba(255,60,160,.18)');
        glow(x, W * 0.8, H * 0.7, W * 0.3, 'rgba(0,180,255,.16)');
        layers.galaxyBg = c;
      },
      draw: function (c, t, st) {
        c.drawImage(layers.galaxyBg, 0, 0);
        var cx = W / 2, cy = H / 2, rot = t * 0.012, cs = Math.cos(rot), sn = Math.sin(rot);
        for (var i = 0; i < st.stars.length; i++) {
          var s = st.stars[i];
          var x = s.x * cs - s.y * sn, y = s.x * sn + s.y * cs;
          c.globalAlpha = s.z * (0.6 + 0.4 * Math.sin(t * 1.5 + s.p));
          c.fillStyle = s.z > 0.85 ? '#cfe3ff' : '#fff';
          var r = s.z * 1.6; c.fillRect(cx + x, cy + y, r, r);
        }
        c.globalAlpha = 1;
        shooting(st, c, t, 5, H);
      }
    },

    ocean: {
      name: 'Océano de noche', tag: 'Normal', chip: 'linear-gradient(180deg,#0b1430,#18305e 55%,#0a1a33)',
      init: function (st) {
        st.stars = makeStars(160, H * 0.5);
        var c = offscreen(W, H), x = c.getContext('2d');
        x.fillStyle = vgrad(x, 0, H * 0.6, [[0, '#050a1c'], [1, '#1d3566']]); x.fillRect(0, 0, W, H);
        glow(x, W * 0.7, H * 0.25, H * 0.35, 'rgba(200,220,255,.25)');
        x.fillStyle = '#f4f1e6'; x.beginPath(); x.arc(W * 0.7, H * 0.25, H * 0.06, 0, 6.29); x.fill();
        layers.oceanBg = c;
      },
      draw: function (c, t, st) {
        c.drawImage(layers.oceanBg, 0, 0);
        drawStars(c, st.stars, t, 0.7);
        var cols = ['#0e2148', '#0b1a3a', '#08142d', '#050d1f'];
        for (var k = 0; k < 4; k++) {
          var base = H * (0.58 + k * 0.1);
          c.fillStyle = cols[k]; c.beginPath(); c.moveTo(0, H);
          for (var x = 0; x <= W + 10; x += 10) c.lineTo(x, base + Math.sin(x * (0.012 - k * 0.002) + t * (0.6 + k * 0.25) + k) * (4 + k * 3));
          c.lineTo(W, H); c.fill();
        }
        // reflejo de la luna
        c.globalCompositeOperation = 'lighter';
        for (var i = 0; i < 26; i++) {
          var y = H * 0.6 + i * H * 0.014;
          var w = (8 + i * 2.2) * (0.6 + 0.4 * Math.sin(t * 2 + i));
          c.fillStyle = 'rgba(220,230,255,' + (0.18 - i * 0.006) + ')';
          c.fillRect(W * 0.7 - w / 2 + Math.sin(t + i) * 4, y, w, 1.6);
        }
        c.globalCompositeOperation = 'source-over';
      }
    },

    /* ---------------- ESTILO ANIME ---------------- */
    sakura: {
      name: 'Sakura al atardecer', tag: 'Anime', chip: 'linear-gradient(180deg,#5b3a8a,#ff7aa2 55%,#ffc48a)',
      init: function (st) {
        var c = offscreen(W, H), x = c.getContext('2d');
        x.fillStyle = vgrad(x, 0, H, [[0, '#3a2a6b'], [0.45, '#c7608e'], [0.72, '#ff9f8a'], [1, '#ffd3a0']]); x.fillRect(0, 0, W, H);
        glow(x, W * 0.5, H * 0.7, H * 0.55, 'rgba(255,230,170,.55)');
        x.fillStyle = 'rgba(255,245,220,.95)'; x.beginPath(); x.arc(W * 0.5, H * 0.7, H * 0.09, 0, 6.29); x.fill();
        ridge(x, H * 0.74, H * 0.10, 2.0, 'rgba(120,70,130,.75)', 6);
        ridge(x, H * 0.82, H * 0.08, 5.0, 'rgba(80,40,95,.9)', 6);
        ridge(x, H * 0.92, H * 0.05, 8.0, '#2a1533', 6);
        // rama de cerezo en la esquina
        x.strokeStyle = '#2a1533'; x.lineCap = 'round';
        var br = [[W * 1.02, H * 0.02, W * 0.78, H * 0.12, 9], [W * 0.88, H * 0.075, W * 0.8, H * 0.22, 5], [W * 0.82, H * 0.11, W * 0.66, H * 0.16, 4]];
        br.forEach(function (b) { x.lineWidth = b[4]; x.beginPath(); x.moveTo(b[0], b[1]); x.quadraticCurveTo((b[0] + b[2]) / 2, b[1] - 10, b[2], b[3]); x.stroke(); });
        for (var i = 0; i < 90; i++) {
          var px = rnd(W * 0.62, W), py = rnd(0, H * 0.26);
          x.fillStyle = 'rgba(255,' + Math.round(rnd(170, 205)) + ',' + Math.round(rnd(200, 225)) + ',' + rnd(0.6, 0.95) + ')';
          x.beginPath(); x.arc(px, py, rnd(3, 7), 0, 6.29); x.fill();
        }
        layers.sakuraBg = c;
        st.p = [];
        for (i = 0; i < 70; i++) st.p.push({ x: rnd(0, W), y: rnd(-H, H), s: rnd(2.5, 5.5), v: rnd(18, 40), sw: rnd(0.5, 1.6), ph: rnd(0, 6.28), r: rnd(0, 6.28) });
      },
      draw: function (c, t, st, dt) {
        c.drawImage(layers.sakuraBg, 0, 0);
        for (var i = 0; i < st.p.length; i++) {
          var p = st.p[i];
          p.y += p.v * dt; p.x -= p.v * 0.6 * dt; p.r += dt * p.sw;
          if (p.y > H + 10 || p.x < -10) { p.y = rnd(-40, -5); p.x = rnd(W * 0.2, W * 1.2); }
          var x = p.x + Math.sin(t * p.sw + p.ph) * 14;
          c.save(); c.translate(x, p.y); c.rotate(p.r); c.scale(1, 0.55 + 0.45 * Math.sin(t * 2 + p.ph));
          c.fillStyle = 'rgba(255,190,215,.9)'; c.beginPath(); c.ellipse(0, 0, p.s, p.s * 0.62, 0, 0, 6.29); c.fill();
          c.restore();
        }
      }
    },

    tokyo: {
      name: 'Tokio de noche', tag: 'Anime', chip: 'linear-gradient(180deg,#0d0b2a,#3b1a5e 60%,#ff2e88 90%,#00e5ff)',
      init: function (st) {
        var c = offscreen(W, H), x = c.getContext('2d');
        x.fillStyle = vgrad(x, 0, H, [[0, '#07061a'], [0.55, '#2a1450'], [0.85, '#5a1f62'], [1, '#12081f']]); x.fillRect(0, 0, W, H);
        glow(x, W * 0.2, H * 0.18, H * 0.2, 'rgba(255,230,255,.18)');
        x.fillStyle = 'rgba(255,240,250,.9)'; x.beginPath(); x.arc(W * 0.2, H * 0.18, H * 0.045, 0, 6.29); x.fill();
        st.windows = []; st.neon = [];
        var rows = [[0.55, '#1a1036', 0.35], [0.68, '#120a28', 0.55], [0.8, '#0a0618', 0.8]];
        rows.forEach(function (r, li) {
          var xx = -10;
          while (xx < W) {
            var bw = rnd(28, 70) * (1 + li * 0.3), bh = rnd(H * 0.15, H * 0.45) * (1.2 - li * 0.2), top = H * r[0] - bh + H * 0.25;
            x.fillStyle = r[1]; x.fillRect(xx, top, bw, H - top);
            if (Math.random() < 0.25) { x.fillRect(xx + bw * 0.45, top - 14, 2, 14); }
            for (var wy = top + 6; wy < H - 6; wy += 7 + li * 2) for (var wx = xx + 4; wx < xx + bw - 4; wx += 6 + li * 2) {
              if (Math.random() < r[2] * 0.5) {
                var warm = Math.random() < 0.7;
                x.fillStyle = warm ? 'rgba(255,214,140,' + rnd(0.35, 0.8) + ')' : 'rgba(140,220,255,' + rnd(0.3, 0.7) + ')';
                x.fillRect(wx, wy, 2 + li, 3 + li);
                if (Math.random() < 0.03) st.windows.push([wx, wy, 2 + li, 3 + li]);
              }
            }
            if (li > 0 && Math.random() < 0.28) st.neon.push({ x: xx + rnd(4, bw - 14), y: top + rnd(10, 40), w: rnd(8, 16), h: rnd(18, 34), c: ['#ff2e88', '#00e5ff', '#ffe600', '#a855ff'][Math.floor(rnd(0, 4))], ph: rnd(0, 6) });
            xx += bw + rnd(-4, 6);
          }
        });
        layers.tokyoBg = c;
        st.rain = [];
        for (var i = 0; i < 160; i++) st.rain.push({ x: rnd(0, W), y: rnd(0, H), l: rnd(8, 18), v: rnd(380, 560) });
      },
      draw: function (c, t, st, dt) {
        c.drawImage(layers.tokyoBg, 0, 0);
        for (var i = 0; i < st.windows.length; i++) {
          var w = st.windows[i];
          if (Math.sin(t * 0.7 + i * 3.1) > 0.6) { c.fillStyle = 'rgba(10,6,24,.9)'; c.fillRect(w[0], w[1], w[2], w[3]); }
        }
        c.globalCompositeOperation = 'lighter';
        for (i = 0; i < st.neon.length; i++) {
          var n = st.neon[i], on = Math.sin(t * 3 + n.ph) > -0.85 ? 1 : 0.25;
          c.globalAlpha = 0.35 * on; glow(c, n.x + n.w / 2, n.y + n.h / 2, n.h * 1.4, n.c);
          c.globalAlpha = 0.95 * on; c.fillStyle = n.c; c.fillRect(n.x, n.y, n.w, n.h);
        }
        c.globalAlpha = 1;
        c.strokeStyle = 'rgba(170,200,255,.28)'; c.lineWidth = 1; c.beginPath();
        for (i = 0; i < st.rain.length; i++) {
          var r = st.rain[i]; r.y += r.v * dt; r.x -= r.v * 0.12 * dt;
          if (r.y > H) { r.y = -r.l; r.x = rnd(0, W * 1.1); }
          c.moveTo(r.x, r.y); c.lineTo(r.x - r.l * 0.12, r.y + r.l);
        }
        c.stroke();
        c.globalCompositeOperation = 'source-over';
      }
    },

    lofi: {
      name: 'Cielo lo-fi', tag: 'Anime', chip: 'linear-gradient(180deg,#0c1446,#3a3a9a 45%,#e06a8c 75%,#ffb36b)',
      init: function (st) {
        st.stars = makeStars(180, H * 0.45);
        var c = offscreen(W, H), x = c.getContext('2d');
        x.fillStyle = vgrad(x, 0, H, [[0, '#0a1240'], [0.38, '#33358f'], [0.66, '#c45e8f'], [0.85, '#ff9c6b'], [1, '#ffd08a']]); x.fillRect(0, 0, W, H);
        glow(x, W * 0.5, H * 0.95, H * 0.6, 'rgba(255,200,140,.35)');
        layers.lofiBg = c;
        // nubes grandes y suaves
        st.clouds = [];
        for (var k = 0; k < 4; k++) {
          var cw = Math.round(W * rnd(0.35, 0.55)), ch = Math.round(H * 0.22), cc = offscreen(cw, ch), cx = cc.getContext('2d');
          for (var i = 0; i < 26; i++) {
            var px = rnd(cw * 0.1, cw * 0.9), py = rnd(ch * 0.35, ch * 0.75), r = rnd(ch * 0.15, ch * 0.32);
            var g = cx.createRadialGradient(px, py - r * 0.3, 0, px, py, r);
            g.addColorStop(0, 'rgba(255,214,226,.55)'); g.addColorStop(0.6, 'rgba(214,140,190,.32)'); g.addColorStop(1, 'rgba(120,80,160,0)');
            cx.fillStyle = g; cx.beginPath(); cx.arc(px, py, r, 0, 6.29); cx.fill();
          }
          st.clouds.push({ img: cc, x: rnd(-W * 0.3, W), y: H * rnd(0.42, 0.62), v: rnd(4, 9) });
        }
        // primer plano: cerro, poste y cables
        var f = offscreen(W, H), y = f.getContext('2d');
        ridge(y, H * 0.9, H * 0.05, 3.3, '#1a1030', 5);
        y.fillStyle = '#120a22'; y.fillRect(W * 0.82, H * 0.35, 5, H * 0.6);
        y.fillRect(W * 0.8, H * 0.38, W * 0.05, 3); y.fillRect(W * 0.805, H * 0.42, W * 0.04, 3);
        y.strokeStyle = '#120a22'; y.lineWidth = 1.4;
        [[0.381, 0.12], [0.383, 0.2], [0.421, 0.28]].forEach(function (wv) {
          y.beginPath(); y.moveTo(W * 0.82, H * wv[0]); y.quadraticCurveTo(W * 0.4, H * (wv[0] + wv[1]), -10, H * (wv[0] + 0.02)); y.stroke();
        });
        layers.lofiFg = f;
      },
      draw: function (c, t, st, dt) {
        c.drawImage(layers.lofiBg, 0, 0);
        drawStars(c, st.stars, t, 0.85);
        shooting(st, c, t, 7, H * 0.5);
        for (var i = 0; i < st.clouds.length; i++) {
          var cl = st.clouds[i]; cl.x += cl.v * dt;
          if (cl.x > W) cl.x = -cl.img.width;
          c.drawImage(cl.img, cl.x, cl.y);
        }
        c.drawImage(layers.lofiFg, 0, 0);
      }
    }
  };

  var ORDER = ['mesh', 'aurora', 'galaxy', 'ocean', 'sakura', 'tokyo', 'lofi'];

  function resize() {
    W = Math.round(window.innerWidth * SCALE); H = Math.round(window.innerHeight * SCALE);
    canvas.width = W; canvas.height = H;
    if (scene) { scene.st = {}; SCENES[scene.id].init(scene.st); }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!running || !scene) return;
    var dt = Math.min(0.1, (now - last) / 1000 || 0.016);
    if (dt < 1 / 40 && BG.saver) return; // modo ahorro: ~30 fps
    last = now;
    SCENES[scene.id].draw(ctx, (now - t0) / 1000, scene.st, dt);
  }

  var BG = {
    saver: true,
    list: function () { return ORDER.map(function (id) { return { id: id, name: SCENES[id].name, tag: SCENES[id].tag, chip: SCENES[id].chip }; }); },
    start: function (el) {
      canvas = el; ctx = canvas.getContext('2d');
      window.addEventListener('resize', resize);
      document.addEventListener('visibilitychange', function () { running = !document.hidden; });
      t0 = performance.now();
      raf = requestAnimationFrame(frame);
    },
    set: function (id) {
      if (!SCENES[id]) id = 'mesh';
      scene = { id: id, st: {} };
      resize();
      SCENES[id].draw(ctx, 0, scene.st, 0.016);
    },
    pause: function (p) { running = !p; if (p && scene) SCENES[scene.id].draw(ctx, 0, scene.st, 0); }
  };
  window.BG = BG;
})();
