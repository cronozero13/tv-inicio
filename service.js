/*
 * Inicio — servicio que corre dentro de TizenBrew en la TV.
 * Basado en dayltan-sudo/samsung-tv-launcher (MIT).
 *
 * IMPORTANTE: este código corre dentro del servicio de TizenBrew, que no tiene
 * protección contra errores. Un error sin atrapar aquí botaría TizenBrew entero,
 * así que TODO callback pasa por safe() y el servidor nunca se levanta dos veces.
 *
 * Escrito en ES5. Solo escucha en 127.0.0.1 (no es visible desde la red).
 *
 *   GET  /apps          -> apps fijas resueltas + otras apps de la tienda instaladas
 *   POST /launch/<id>   -> abre esa app (solo si está instalada)
 *   GET  /icon/<id>     -> ícono oficial de la app, leído desde la TV
 */
var http = require('http');
var fs = require('fs');

var PORT = 8099;
var TV_API = { host: '127.0.0.1', port: 8001 };
var ORIGINS = ['http://127.0.0.1:8081', 'http://localhost:8081'];

var PINNED = [
  { key: 'gfn',     name: 'GeForce NOW', ids: ['3202102023078'] },
  { key: 'netflix', name: 'Netflix',     ids: ['3201907018807', '11101200001'] },
  { key: 'disney',  name: 'Disney+',     ids: ['3201901017640', '3202204027038', '3202009021709'] },
  { key: 'youtube', name: 'YouTube',     ids: ['111299001912'] },
  { key: 'spotify', name: 'Spotify',     ids: ['3201606009684'] },
  { key: 'prime',   name: 'Prime Video', ids: ['3201910019365', '3201512006785'] },
  { key: 'max',     name: 'HBO Max',     ids: ['3202301029760', '3201601007230'] },
  { key: 'appletv', name: 'Apple TV',    ids: ['3201807016597'] }
];

function noop() {}
function safe(fn) {
  return function () {
    try { return fn.apply(this, arguments); } catch (e) { try { console.log('[inicio] ' + (e && e.message)); } catch (x) {} }
  };
}

var hasTizen = false;
try { hasTizen = (typeof tizen !== 'undefined') && !!tizen && !!tizen.application; } catch (e) {}

function send(req, res, code, body) {
  try {
    var origin = (req.headers && req.headers.origin) || '';
    res.writeHead(code, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': ORIGINS.indexOf(origin) === -1 ? ORIGINS[0] : origin,
      'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(JSON.stringify(body));
  } catch (e) {}
}

function tvApi(method, path, cb) {
  var done = false;
  var finish = safe(function (a, b, c) { if (done) return; done = true; cb(a, b, c); });
  try {
    var r = http.request({ host: TV_API.host, port: TV_API.port, method: method, path: path, timeout: 4000 }, safe(function (resp) {
      var text = '';
      resp.on('error', noop);
      resp.on('data', safe(function (c) { text += c; }));
      resp.on('end', safe(function () {
        var json = null;
        try { json = JSON.parse(text); } catch (e) {}
        finish(null, resp.statusCode, json);
      }));
    }));
    r.on('error', safe(function (e) { finish(e); }));
    r.on('timeout', safe(function () { try { r.destroy(); } catch (e) {} finish(new Error('timeout')); }));
    r.end();
  } catch (e) { finish(e); }
}

function installedApps(cb) {
  if (!hasTizen || !tizen.application.getAppsInfo) return cb(null);
  var done = false;
  var finish = safe(function (v) { if (done) return; done = true; cb(v); });
  try {
    tizen.application.getAppsInfo(safe(function (list) {
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var a = list[i];
        // Las apps de la tienda tienen IDs numéricos largos; así quedan fuera las del sistema.
        if (a && /^\d{10,}$/.test(String(a.id))) out.push({ id: String(a.id), name: String(a.name || a.id) });
      }
      finish(out);
    }), safe(function () { finish(null); }));
  } catch (e) { finish(null); }
  setTimeout(function () { finish(null); }, 5000);
}

function probe(appId, cb) {
  tvApi('GET', '/api/v2/applications/' + encodeURIComponent(appId), function (e, code) { cb(!e && code === 200); });
}

function resolvePinned(installed, cb) {
  var out = {}, pending = PINNED.length, set = null;
  if (installed) { set = {}; for (var i = 0; i < installed.length; i++) set[installed[i].id] = true; }
  PINNED.forEach(function (app) {
    var i = 0;
    (function next() {
      if (i >= app.ids.length) {
        out[app.key] = { name: app.name, appId: null, found: false };
        if (--pending === 0) cb(out);
        return;
      }
      var id = app.ids[i++];
      if (set) {
        if (set[id]) { out[app.key] = { name: app.name, appId: id, found: true }; if (--pending === 0) cb(out); }
        else next();
        return;
      }
      probe(id, function (ok) {
        if (ok) { out[app.key] = { name: app.name, appId: id, found: true }; if (--pending === 0) cb(out); }
        else next();
      });
    })();
  });
}

var known = {};
function remember(pinned, extra) {
  known = {};
  for (var k in pinned) if (pinned[k].appId) known[pinned[k].appId] = true;
  for (var i = 0; i < extra.length; i++) known[extra[i].id] = true;
}

function launch(appId, cb) {
  var done = false;
  var finish = safe(function (err) { if (done) return; done = true; cb(err); });
  // Primero la API REST de la TV (probada en esta TV); si falla, la API de Tizen.
  launchRest(appId, function (err) {
    if (!err || !hasTizen) return finish(err);
    try {
      tizen.application.launch(appId, safe(function () { finish(null); }), safe(function () { finish(err); }));
    } catch (e) { finish(err); }
  });
}

function launchRest(appId, cb) {
  tvApi('POST', '/api/v2/applications/' + encodeURIComponent(appId), function (e, code) {
    if (e) return cb('No se pudo hablar con la TV');
    if (code === 200) return cb(null);
    if (code === 404) return cb('La app no está instalada');
    cb('La TV no abrió la app (' + code + ')');
  });
}

var handler = safe(function (req, res) {
  req.on('error', noop); res.on('error', noop);
  var url = String(req.url || '').split('?')[0];
  if (req.method === 'OPTIONS') return send(req, res, 200, {});

  if (req.method === 'GET' && url === '/apps') {
    return installedApps(function (installed) {
      // Las apps fijas se confirman con la API REST de la TV (probado en Tizen 9);
      // la lista de Tizen puede venir incompleta dentro de TizenBrew.
      resolvePinned(null, safe(function (pinned) {
        var pinnedIds = {};
        PINNED.forEach(function (a) { a.ids.forEach(function (id) { pinnedIds[id] = true; }); });
        var extra = (installed || []).filter(function (a) { return !pinnedIds[a.id]; });
        extra.sort(function (a, b) { return a.name < b.name ? -1 : (a.name > b.name ? 1 : 0); });
        remember(pinned, extra);
        send(req, res, 200, { pinned: pinned, extra: extra, tizen: !!hasTizen });
      }));
    });
  }

  var m = /^\/launch\/([^\/]+)$/.exec(url);
  if (req.method === 'POST' && m) {
    var appId = decodeURIComponent(m[1]);
    if (!known[appId]) return send(req, res, 403, { ok: false, error: 'Esa app no está en el launcher' });
    return launch(appId, function (err) { send(req, res, 200, err ? { ok: false, error: err } : { ok: true }); });
  }

  var ic = /^\/icon\/(\d{6,})$/.exec(url);
  if (req.method === 'GET' && ic) {
    var path = null;
    try { path = String(tizen.application.getAppInfo(ic[1]).iconPath || '').replace(/^file:\/\//, ''); } catch (e) {}
    if (!path) return send(req, res, 404, { ok: false });
    return fs.readFile(path, safe(function (err, buf) {
      if (err) return send(req, res, 404, { ok: false });
      var type = /\.jpe?g$/i.test(path) ? 'image/jpeg' : (/\.svg$/i.test(path) ? 'image/svg+xml' : 'image/png');
      try {
        res.writeHead(200, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'max-age=86400' });
        res.end(buf);
      } catch (e) {}
    }));
  }

  // Salir: no se cierra TizenBrew a la fuerza (podría dañar su servicio); la página pide usar 🏠.
  if (req.method === 'POST' && url === '/exit') return send(req, res, 200, { ok: false, error: 'usa Home' });

  send(req, res, 404, { ok: false, error: 'ruta desconocida' });
});

// Un solo servidor aunque TizenBrew arranque este servicio varias veces.
safe(function () {
  var prev = http.__inicioServer;
  var server = http.createServer(handler);
  server.on('error', noop);
  server.on('clientError', function (e, socket) { try { socket.destroy(); } catch (x) {} });
  http.__inicioServer = server;
  var started = false;
  var start = safe(function () { if (started) return; started = true; server.listen(PORT, '127.0.0.1'); });
  if (prev) {
    try { prev.close(start); } catch (e) { start(); }
    setTimeout(start, 1500); // por si la conexión anterior tarda en cerrarse
  } else {
    start();
  }
})();
