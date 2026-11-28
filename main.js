/* Inicio — launcher para TizenBrew (Samsung The Frame).
 * Todo el acceso a la TV pasa por el servicio del módulo en 127.0.0.1:8099. */
(function () {
  'use strict';

  // ---------- ajustes fáciles ----------
  var CONFIG = {
    nombre: '',          // p. ej. 'Harol' -> "Buenas noches, Harol"
    cineSegundos: 90     // tiempo sin tocar nada antes del modo cine
  };

  var SERVICE = 'http://127.0.0.1:8099';
  var ICONS_CDN = 'https://cdn.jsdelivr.net/npm/simple-icons@16.38.1/icons/';
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

  var SVG_FRAME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><rect x="2.5" y="4" width="19" height="15" rx="1.5"/><rect x="5.5" y="7" width="13" height="9" rx=".5"/><path d="M6.5 15l3.5-4 2.6 3 1.8-2 3.1 3"/></svg>';
  var SVG_HOME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M3.5 11.2L12 4l8.5 7.2"/><path d="M5.8 9.6V20h12.4V9.6"/><path d="M10 20v-5.2h4V20"/></svg>';

  // c1/c2: degradado de la tarjeta · glow: color de la luz ambiental · slug: logo de Simple Icons
  var MAIN = [
    { key: 'gfn', hero: true, c1: '#040800', c2: '#173000', glow: 'rgba(118,185,0,.62)', slug: 'nvidia', color: '#76b900' },
    { key: 'netflix', c1: '#060606', c2: '#2e0306', glow: 'rgba(229,9,20,.58)', slug: 'netflix', color: '#e50914', sub: 'Series y películas' },
    { key: 'disney', c1: '#050d3d', c2: '#1b4fd6', glow: 'rgba(70,120,255,.6)', tvIcon: true, wm: 'Disney<b style="color:#7fb2ff">+</b>', sub: 'Marvel · Star Wars' },
    { key: 'youtube', c1: '#0f0000', c2: '#3a0610', glow: 'rgba(255,0,51,.52)', slug: 'youtube', color: '#ff0033', sub: 'Premium' },
    { key: 'spotify', c1: '#040404', c2: '#0b3a1e', glow: 'rgba(30,215,96,.5)', slug: 'spotify', color: '#1ed760', sub: 'En tu Music Frame' }
  ];
  var ROW2 = [
    { key: 'prime', c1: '#00101d', c2: '#0b6aa6', glow: 'rgba(26,163,255,.55)', tvIcon: true, wm: 'prime <span style="font-weight:300">video</span>' },
    { key: 'max', c1: '#05041c', c2: '#3a1fb0', glow: 'rgba(120,90,255,.55)', slug: 'hbomax', color: '#ffffff' },
    { key: 'appletv', c1: '#000000', c2: '#2d2d33', glow: 'rgba(220,220,235,.35)', slug: 'appletv', color: '#ffffff' },
    { key: '_art', name: 'Modo Arte', sub: 'The Frame', c1: '#24160b', c2: '#7a4a22', glow: 'rgba(255,180,100,.5)', svg: SVG_FRAME, color: '#ffe2bf' },
    { key: '_home', name: 'Inicio Samsung', sub: 'Salir', c1: '#14161e', c2: '#3a4054', glow: 'rgba(200,210,255,.35)', svg: SVG_HOME, color: '#ffffff' }
  ];

  var settings = loadJSON('inicio.settings', { bg: 'lofi', sound: true, cine: true, blur: false });
  var state = { focusIdx: 0, pinned: {}, extra: [], demo: false, loaded: false, panel: false, cinema: false };
  var introEnd = Date.now() + 1600;

  function $(id) { return document.getElementById(id); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function load(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function save(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function loadJSON(k, def) { try { var v = JSON.parse(load(k)); if (v) { for (var p in def) if (!(p in v)) v[p] = def[p]; return v; } } catch (e) {} return def; }

  // ---------- reloj ----------
  function tick() {
    var d = new Date(), h = d.getHours();
    var hm = pad(h) + ':' + pad(d.getMinutes());
    var g = h >= 5 && h < 12 ? 'Buenos días' : (h >= 12 && h < 20 ? 'Buenas tardes' : 'Buenas noches');
    var dia = DIAS[d.getDay()];
    var fecha = dia.charAt(0).toUpperCase() + dia.slice(1) + ' ' + d.getDate() + ' de ' + MESES[d.getMonth()];
    $('clock').textContent = hm; $('cineClock').textContent = hm;
    $('greet').textContent = g + (CONFIG.nombre ? ', ' + CONFIG.nombre : '');
    $('introHi').textContent = g;
    $('date').textContent = fecha; $('cineDate').textContent = fecha;
  }

  // ---------- sonidos suaves (sintetizados) ----------
  var actx = null;
  function blip(freq, dur, vol) {
    if (!settings.sound) return;
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      var o = actx.createOscillator(), g = actx.createGain(), now = actx.currentTime;
      o.type = 'sine'; o.frequency.setValueAtTime(freq, now); o.frequency.exponentialRampToValueAtTime(freq * 0.7, now + dur);
      g.gain.setValueAtTime(vol, now); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g); g.connect(actx.destination); o.start(now); o.stop(now + dur + 0.02);
    } catch (e) {}
  }
  function sMove() { blip(1400, 0.05, 0.025); }
  function sOk() { blip(880, 0.12, 0.05); setTimeout(function () { blip(1320, 0.14, 0.04); }, 70); }

  // ---------- avisos ----------
  var toastTimer = null;
  function toast(msg, isErr, ms) {
    var t = $('toast'); t.textContent = msg; t.className = 'show' + (isErr ? ' err' : '');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.className = ''; }, ms || 3200);
  }

  // ---------- logos ----------
  function loadSvg(slug, cb) {
    var cached = load('si.' + slug);
    if (cached) return cb(cached);
    var x = new XMLHttpRequest();
    x.open('GET', ICONS_CDN + slug + '.svg', true); x.timeout = 8000;
    x.onload = function () {
      if (x.status === 200 && x.responseText.indexOf('<svg') !== -1) {
        var svg = x.responseText.replace('<svg ', '<svg fill="currentColor" ').replace(/<title>[\s\S]*?<\/title>/, '');
        save('si.' + slug, svg); cb(svg);
      } else cb(null);
    };
    x.onerror = x.ontimeout = function () { cb(null); };
    x.send();
  }

  function fillLogo(box, def, appId) {
    box.style.color = def.color || '#fff';
    var wm = function () { box.innerHTML = def.wm ? '<div class="wm">' + def.wm + '</div>' : ''; };
    if (def.svg) { box.innerHTML = def.svg; return; }
    if (def.tvIcon && appId && !state.demo) {
      var img = new Image();
      img.onload = function () { box.innerHTML = ''; box.appendChild(img); };
      img.onerror = function () { def.slug ? loadSvg(def.slug, function (s) { s ? (box.innerHTML = s) : wm(); }) : wm(); };
      img.src = SERVICE + '/icon/' + encodeURIComponent(appId);
      wm();
      return;
    }
    if (def.slug) { wm(); loadSvg(def.slug, function (s) { if (s) box.innerHTML = s; }); return; }
    wm();
  }

  // ---------- construir ----------
  var cards = [];
  function makeCard(def, opts, i) {
    var c = document.createElement('div');
    var app = state.pinned[def.key];
    var appId = def.appId || (app && app.appId);
    var name = def.name || (app && app.name) || def.key;
    c.className = 'card focusable' + (opts.hero ? ' hero' : '') + (opts.small ? ' small' : '') + (opts.row ? ' row' : '');
    c.style.setProperty('--c1', def.c1 || '#1b1d2a'); c.style.setProperty('--c2', def.c2 || '#10121c');
    c.style.setProperty('--shadow', def.glow || 'rgba(255,255,255,.2)'); c.style.setProperty('--i', i);
    c.dataset.key = def.key; c.dataset.glow = def.glow || 'rgba(140,150,255,.35)';
    if (appId) c.dataset.appId = appId;

    if (opts.hero) {
      c.innerHTML = '<div class="energy"><i></i><i></i><i></i><b></b></div>' +
        '<div class="logo"><span class="lg"></span><div class="title">GeForce <span>NOW</span></div>' +
        '<div class="tagline">Juega en la nube, directo en tu TV</div></div><div class="pill">▶&nbsp; Jugar</div>';
      fillLogo(c.querySelector('.lg'), def, appId);
    } else {
      c.innerHTML = '<div class="logo"></div><div class="meta"><div class="name">' + esc(name) + '</div>' +
        (def.sub ? '<div class="sub">' + esc(def.sub) + '</div>' : '') + '</div>';
      fillLogo(c.querySelector('.logo'), def, appId);
    }
    if (state.loaded && def.key.charAt(0) !== '_' && !appId) c.className += ' missing';
    c.addEventListener('click', function () { focusEl(c); activate(); });
    cards.push(c);
    return c;
  }

  function build() {
    cards = [];
    document.body.style.setProperty('--base', Math.max(0, introEnd - Date.now()) + 'ms');
    var main = $('main'), row2 = $('row2'), extra = $('extra'), n = 0;
    main.innerHTML = ''; row2.innerHTML = ''; extra.innerHTML = '';
    MAIN.forEach(function (d) { main.appendChild(makeCard(d, { hero: !!d.hero }, n++)); });
    ROW2.forEach(function (d) { row2.appendChild(makeCard(d, { small: true }, n++)); });
    state.extra.forEach(function (a) {
      var letter = esc((a.name || '?').charAt(0).toUpperCase());
      var c = makeCard({ key: 'x' + a.id, appId: a.id, name: a.name, c1: '#1a1c28', c2: '#2a2e44', glow: 'rgba(160,170,255,.35)' }, { small: true, row: true }, n++);
      var box = c.querySelector('.logo');
      box.innerHTML = '<div class="letter">' + letter + '</div>';
      if (!state.demo) {
        var img = new Image();
        img.onload = function () { box.innerHTML = ''; box.appendChild(img); };
        img.src = SERVICE + '/icon/' + encodeURIComponent(a.id);
      }
      extra.appendChild(c);
    });
    $('extraWrap').className = state.extra.length ? 'show' : '';
    var saved = load('inicio.focus'), target = cards[0];
    for (var i = 0; i < cards.length; i++) if (cards[i].dataset.key === saved) target = cards[i];
    focusEl(target, true);
  }

  // ---------- foco, luz ambiental y parallax ----------
  var current = null;
  function scope() {
    if (state.panel) return Array.prototype.slice.call(document.querySelectorAll('#panel .focusable'));
    return [$('custom')].concat(cards);
  }

  function focusEl(el, silent) {
    if (!el) return;
    if (current) current.classList.remove('focused');
    current = el;
    el.classList.remove('focused'); void el.offsetWidth; el.classList.add('focused');
    if (el.parentNode && el.parentNode.id === 'extra') ensureVisible(el);
    if (!state.panel) {
      var r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      var gl = $('glow');
      gl.style.transform = 'translate(' + cx + 'px,' + cy + 'px) scale(' + (el.classList.contains('hero') ? 1.25 : 1) + ')';
      gl.style.setProperty('--glow', el.dataset.glow || 'rgba(140,150,255,.35)');
      $('bg').style.transform = 'translate(' + (-(cx / window.innerWidth - 0.5) * 2.4) + 'vw,' + (-(cy / window.innerHeight - 0.5) * 2.4) + 'vh)';
      if (el.dataset.key && el.dataset.key !== '_custom') save('inicio.focus', el.dataset.key);
    }
    if (!silent) sMove();
  }

  function ensureVisible(c) {
    var strip = $('extra'), l = c.offsetLeft, r = l + c.offsetWidth;
    if (r > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = r - strip.clientWidth + 20;
    else if (l < strip.scrollLeft) strip.scrollLeft = Math.max(0, l - 20);
  }

  function move(dir) {
    var els = scope(); if (!current) return focusEl(els[0]);
    var a = current.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
    var best = null, bestScore = Infinity;
    els.forEach(function (el) {
      if (el === current) return;
      var b = el.getBoundingClientRect(), bx = b.left + b.width / 2, by = b.top + b.height / 2, main, cross;
      if (dir === 'left') { if (b.right > a.left + 2) return; main = ax - bx; cross = Math.abs(by - ay); }
      if (dir === 'right') { if (b.left < a.right - 2) return; main = bx - ax; cross = Math.abs(by - ay); }
      if (dir === 'up') { if (b.bottom > a.top + 2) return; main = ay - by; cross = Math.abs(bx - ax); }
      if (dir === 'down') { if (b.top < a.bottom - 2) return; main = by - ay; cross = Math.abs(bx - ax); }
      var s = main + cross * 2.2;
      if (s < bestScore) { bestScore = s; best = el; }
    });
    if (!best) return;
    var tilt = { left: ['0deg', '-5deg'], right: ['0deg', '5deg'], up: ['5deg', '0deg'], down: ['-5deg', '0deg'] }[dir];
    best.style.setProperty('--rx', tilt[0]); best.style.setProperty('--ry', tilt[1]);
    focusEl(best);
    setTimeout(function () { best.style.setProperty('--rx', '0deg'); best.style.setProperty('--ry', '0deg'); }, 280);
  }

  // ---------- acciones ----------
  function activate() {
    var el = current; if (!el) return;
    sOk();
    el.classList.add('pressed'); setTimeout(function () { el.classList.remove('pressed'); }, 130);
    if (el.dataset.action) return panelAction(el);
    var key = el.dataset.key;
    if (key === '_custom') return openPanel(true);
    if (key === '_home') return goHome();
    if (key === '_art') return artMode();
    var appId = el.dataset.appId, nameEl = el.querySelector('.name');
    var name = (state.pinned[key] && state.pinned[key].name) || (nameEl ? nameEl.textContent : 'la app');
    if (!appId) { toast(name + ' no está instalada. Búscala en la tienda Samsung.', true, 4200); return; }
    if (state.demo) { toast('Vista previa: aquí se abriría ' + name); return; }
    toast('Abriendo ' + name + '…', false, 2000);
    req('POST', '/launch/' + encodeURIComponent(appId), function (err, res) {
      if (err || !res || !res.ok) toast(name + ': ' + ((res && res.error) || 'no se pudo abrir'), true, 4500);
    });
  }

  // Modo Arte: habla directo con la app de arte de la TV (canal local ws://127.0.0.1:8001).
  // Para probar desde un computador: index.html?tv=IP_DE_LA_TV
  var TV_HOST = (function () {
    var m = /[?&]tv=([0-9.]+)/.exec(location.search);
    return m ? m[1] : '127.0.0.1';
  })();
  var artBusy = false;
  function artMode() {
    if (artBusy) return;
    if (state.demo && TV_HOST === '127.0.0.1') { toast('Vista previa: aquí la TV pasaría a modo Arte'); return; }
    var ws, done = false, sent = false, rid = 'inicio-' + Date.now();
    artBusy = true;
    toast('Pasando a modo Arte…', false, 2500);
    function finish(err) {
      if (done) return; done = true; artBusy = false;
      try { ws.close(); } catch (e) {}
      if (err) toast('Modo Arte: ' + err + '. Usa un toque corto al botón de encendido.', true, 5500);
    }
    function send() {
      if (sent) return; sent = true;
      ws.send(JSON.stringify({ method: 'ms.channel.emit', params: { event: 'art_app_request', to: 'host',
        data: JSON.stringify({ request: 'set_artmode_status', value: 'on', id: rid, request_id: rid }) } }));
    }
    var timer = setTimeout(function () { finish('la TV no respondió'); }, 8000);
    try {
      ws = new WebSocket('ws://' + TV_HOST + ':8001/api/v2/channels/com.samsung.art-app?name=' + btoa('Inicio TV'));
    } catch (e) { clearTimeout(timer); return finish('no se pudo conectar'); }
    ws.onerror = function () { clearTimeout(timer); finish('no se pudo conectar'); };
    ws.onmessage = function (ev) {
      var msg, inner;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg.event === 'ms.channel.ready') return send();
      if (msg.event === 'ms.channel.connect') return setTimeout(send, 600); // por si no llega "ready"
      if (msg.event === 'ms.channel.unauthorized') { clearTimeout(timer); return finish('la TV no dio permiso'); }
      if (msg.event !== 'd2d_service_message') return;
      try { inner = JSON.parse(msg.data); } catch (e) { return; }
      if (inner.event === 'error') { clearTimeout(timer); return finish('error ' + (inner.error_code || '')); }
      if (inner.event === 'art_mode_changed' || inner.event === 'set_artmode_status') { clearTimeout(timer); finish(null); }
    };
  }

  function goHome() {
    if (state.demo) { toast('Vista previa: aquí volverías al inicio de Samsung'); return; }
    req('POST', '/exit', function (err, res) {
      if (err || !res || !res.ok) toast('Presiona el botón 🏠 de tu control para ir al inicio de Samsung', false, 5000);
    });
  }

  // ---------- panel Personalizar ----------
  function buildPanel() {
    var list = $('bgList'); list.innerHTML = '';
    BG.list().forEach(function (b) {
      var o = document.createElement('div');
      o.className = 'opt focusable' + (settings.bg === b.id ? ' sel' : '');
      o.dataset.action = 'bg'; o.dataset.id = b.id;
      o.innerHTML = '<div class="chip" style="background:' + b.chip + '"></div><div class="on">' + esc(b.name) + '</div><div class="tg">' + esc(b.tag) + '</div>';
      o.addEventListener('click', function () { focusEl(o); activate(); });
      list.appendChild(o);
    });
    var tg = $('toggles'); tg.innerHTML = '';
    [['sound', 'Sonidos'], ['cine', 'Modo cine al estar inactivo'], ['blur', 'Vidrio esmerilado']].forEach(function (t) {
      var d = document.createElement('div');
      d.className = 'tgl focusable' + (settings[t[0]] ? ' on' : '');
      d.dataset.action = 'toggle'; d.dataset.id = t[0];
      d.innerHTML = '<span>' + t[1] + '</span><span class="sw"></span>';
      d.addEventListener('click', function () { focusEl(d); activate(); });
      tg.appendChild(d);
    });
    var cl = document.createElement('div');
    cl.className = 'tgl close focusable'; cl.dataset.action = 'close'; cl.textContent = 'Listo';
    cl.addEventListener('click', function () { focusEl(cl); activate(); });
    tg.appendChild(cl);
  }

  function openPanel(open) {
    state.panel = open;
    $('panel').className = open ? 'open' : '';
    document.body.classList.toggle('panelOpen', open);
    if (open) {
      buildPanel();
      var sel = document.querySelector('#bgList .sel') || document.querySelector('#panel .focusable');
      focusEl(sel, true);
    } else {
      focusEl($('custom'), true);
    }
  }

  function panelAction(el) {
    var id = el.dataset.id;
    if (el.dataset.action === 'bg') {
      settings.bg = id; BG.set(id);
      Array.prototype.forEach.call(document.querySelectorAll('#bgList .opt'), function (o) { o.classList.toggle('sel', o.dataset.id === id); });
    } else if (el.dataset.action === 'toggle') {
      settings[id] = !settings[id]; el.classList.toggle('on', settings[id]);
      applySettings();
    } else if (el.dataset.action === 'close') {
      return openPanel(false);
    }
    save('inicio.settings', JSON.stringify(settings));
  }

  function applySettings() {
    document.body.classList.toggle('blur', !!settings.blur);
  }

  // ---------- modo cine ----------
  var idleTimer = null;
  function poke() {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      if (settings.cine && !state.panel) { state.cinema = true; document.body.classList.add('cinema'); }
    }, CONFIG.cineSegundos * 1000);
  }

  // ---------- red ----------
  function req(method, path, cb) {
    var x = new XMLHttpRequest();
    x.open(method, SERVICE + path, true); x.timeout = 8000;
    x.onload = function () { var j = null; try { j = JSON.parse(x.responseText); } catch (e) {} cb(null, j); };
    x.onerror = function () { cb(new Error('red')); };
    x.ontimeout = function () { cb(new Error('timeout')); };
    x.send();
  }

  function demoData() {
    var p = {};
    ['gfn:GeForce NOW', 'netflix:Netflix', 'disney:Disney+', 'youtube:YouTube', 'spotify:Spotify', 'prime:Prime Video', 'max:HBO Max', 'appletv:Apple TV']
      .forEach(function (s) { var k = s.split(':'); p[k[0]] = { name: k[1], appId: 'demo', found: true }; });
    return { pinned: p, extra: [{ id: 'd1', name: 'Pluto TV' }, { id: 'd2', name: 'ViX' }, { id: 'd3', name: 'Samsung TV Plus' }] };
  }

  // ---------- teclas ----------
  document.addEventListener('keydown', function (e) {
    var k = e.key || '', c = e.keyCode;
    poke();
    if (state.cinema) { state.cinema = false; document.body.classList.remove('cinema'); e.preventDefault(); return; }
    if (k === 'ArrowLeft' || c === 37) { move('left'); e.preventDefault(); }
    else if (k === 'ArrowRight' || c === 39) { move('right'); e.preventDefault(); }
    else if (k === 'ArrowUp' || c === 38) { move('up'); e.preventDefault(); }
    else if (k === 'ArrowDown' || c === 40) { move('down'); e.preventDefault(); }
    else if (k === 'Enter' || c === 13) { activate(); e.preventDefault(); }
    else if (state.panel && (c === 10009 || k === 'Escape' || k === 'Backspace' || k === 'XF86Back')) { openPanel(false); e.preventDefault(); }
  });
  $('custom').addEventListener('click', function () { focusEl($('custom')); activate(); });

  // ---------- inicio ----------
  applySettings();
  tick(); setInterval(tick, 10000);
  BG.start($('bg')); BG.set(settings.bg);
  build();
  setTimeout(function () { $('intro').className = 'out'; }, 1600);
  setTimeout(function () { document.body.classList.add('introDone'); }, 3200);
  poke();

  var tries = 0;
  (function fetchApps() {
    req('GET', '/apps', function (err, data) {
      if (err || !data) {
        if (++tries < 4) return setTimeout(fetchApps, 1200);
        state.demo = true; $('demo').style.display = 'block'; data = demoData();
      }
      state.pinned = data.pinned || {}; state.extra = data.extra || []; state.loaded = true;
      build();
    });
  })();
})();
