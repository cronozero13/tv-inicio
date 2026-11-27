/*
 * Inicio — servicio que corre dentro de TizenBrew en la TV.
 * Basado en dayltan-sudo/samsung-tv-launcher (MIT).
 *
 * Escrito en ES5 a propósito: algunos Tizen traen un Node.js antiguo.
 * Solo escucha en 127.0.0.1 (no es visible desde otros equipos de la red).
 *
 *   GET  /apps          -> apps fijas resueltas + otras apps de la tienda instaladas
 *   POST /launch/<id>   -> abre esa app (solo si está instalada)
 *   POST /exit          -> intenta cerrar TizenBrew para volver al inicio de Samsung
 */
var http = require('http');
var fs = require('fs');

var PORT = 8099;
var TV_API = { host: '127.0.0.1', port: 8001 };
var ORIGINS = ['http://127.0.0.1:8081', 'http://localhost:8081'];

// Apps fijas del launcher. Varios IDs por app porque Samsung los cambia según
// el año y la región; gana el primero que la TV reconoce.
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

var hasTizen = (typeof tizen !== 'undefined') && tizen && tizen.application;

function send(req, res, code, body) {
  var origin = req.headers.origin || '';
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': ORIGINS.indexOf(origin) === -1 ? ORIGINS[0] : origin,
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type'
  });
  res.end(JSON.stringify(body));
}

function tvApi(method, path, cb) {
  var r = http.request({ host: TV_API.host, port: TV_API.port, method: method, path: path, timeout: 4000 }, function (resp) {
    var text = '';
    resp.on('data', function (c) { text += c; });
    resp.on('end', function () {
      var json = null;
      try { json = JSON.parse(text); } catch (e) {}
      cb(null, resp.statusCode, json);
    });
  });
  r.on('error', function (e) { cb(e); });
  r.on('timeout', function () { r.destroy(); cb(new Error('timeout')); });
  r.end();
}

// Lista de apps instaladas según Tizen (si el servicio tiene acceso a la API).
function installedApps(cb) {
  if (!hasTizen || !tizen.application.getAppsInfo) return cb(null);
  try {
    tizen.application.getAppsInfo(function (list) {
      var out = [];
      for (var i = 0; i < list.length; i++) {
        var a = list[i];
        // Las apps de la tienda Samsung tienen IDs numéricos largos;
        // así dejamos fuera las apps internas del sistema.
        if (a.show !== false && /^\d{10,}$/.test(String(a.id))) {
          out.push({ id: String(a.id), name: a.name });
        }
      }
      cb(out);
    }, function () { cb(null); });
  } catch (e) { cb(null); }
}

function probe(appId, cb) {
  tvApi('GET', '/api/v2/applications/' + encodeURIComponent(appId), function (e, code) {
    cb(!e && code === 200);
  });
}

function resolvePinned(installed, cb) {
  var out = {}, pending = PINNED.length;
  var set = null;
  if (installed) {
    set = {};
    for (var i = 0; i < installed.length; i++) set[installed[i].id] = true;
  }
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

var known = {}; // ids que el launcher puede abrir (rellenado por /apps)

function remember(pinned, extra) {
  known = {};
  for (var k in pinned) if (pinned[k].appId) known[pinned[k].appId] = true;
  for (var i = 0; i < extra.length; i++) known[extra[i].id] = true;
}

function launch(appId, cb) {
  if (hasTizen) {
    try {
      tizen.application.launch(appId, function () { cb(null); }, function () { launchRest(appId, cb); });
      return;
    } catch (e) { /* sigue con el plan B */ }
  }
  launchRest(appId, cb);
}

function launchRest(appId, cb) {
  tvApi('POST', '/api/v2/applications/' + encodeURIComponent(appId), function (e, code) {
    if (e) return cb('No se pudo hablar con la TV');
    if (code === 200) return cb(null);
    if (code === 404) return cb('La app no está instalada');
    cb('La TV no abrió la app (' + code + ')');
  });
}

function exitTizenBrew(cb) {
  if (!hasTizen || !tizen.application.getAppsContext) return cb('sin acceso');
  try {
    tizen.application.getAppsContext(function (ctxs) {
      for (var i = 0; i < ctxs.length; i++) {
        if (/TizenBrewStandalone$/.test(ctxs[i].appId)) {
          try { tizen.application.kill(ctxs[i].id, function () { cb(null); }, function (e) { cb(String(e && e.message || e)); }); }
          catch (e) { cb(String(e && e.message || e)); }
          return;
        }
      }
      cb('no encontrado');
    }, function (e) { cb(String(e && e.message || e)); });
  } catch (e) { cb(String(e && e.message || e)); }
}

var server = http.createServer(function (req, res) {
  var url = req.url.split('?')[0];
  if (req.method === 'OPTIONS') return send(req, res, 200, {});

  if (req.method === 'GET' && url === '/apps') {
    return installedApps(function (installed) {
      resolvePinned(installed, function (pinned) {
        var pinnedIds = {};
        PINNED.forEach(function (a) { a.ids.forEach(function (id) { pinnedIds[id] = true; }); });
        var extra = (installed || []).filter(function (a) { return !pinnedIds[a.id]; });
        extra.sort(function (a, b) { return a.name.localeCompare(b.name); });
        remember(pinned, extra);
        send(req, res, 200, { pinned: pinned, extra: extra, tizen: !!hasTizen });
      });
    });
  }

  var m = /^\/launch\/([^\/]+)$/.exec(url);
  if (req.method === 'POST' && m) {
    var appId = decodeURIComponent(m[1]);
    if (!known[appId]) return send(req, res, 403, { ok: false, error: 'Esa app no está en el launcher' });
    return launch(appId, function (err) {
      send(req, res, 200, err ? { ok: false, error: err } : { ok: true });
    });
  }

  // Ícono oficial de una app, leído desde la propia TV (no se guarda ningún logo en el repo).
  var ic = /^\/icon\/(\d{6,})$/.exec(url);
  if (req.method === 'GET' && ic) {
    var path = null;
    try { path = String(tizen.application.getAppInfo(ic[1]).iconPath || '').replace(/^file:\/\//, ''); } catch (e) {}
    if (!path) return send(req, res, 404, { ok: false });
    return fs.readFile(path, function (err, buf) {
      if (err) return send(req, res, 404, { ok: false });
      var type = /\.jpe?g$/i.test(path) ? 'image/jpeg' : (/\.svg$/i.test(path) ? 'image/svg+xml' : 'image/png');
      res.writeHead(200, { 'Content-Type': type, 'Access-Control-Allow-Origin': '*', 'Cache-Control': 'max-age=86400' });
      res.end(buf);
    });
  }

  if (req.method === 'POST' && url === '/exit') {
    return exitTizenBrew(function (err) {
      send(req, res, 200, err ? { ok: false, error: err } : { ok: true });
    });
  }

  send(req, res, 404, { ok: false, error: 'ruta desconocida' });
});

server.listen(PORT, '127.0.0.1');
