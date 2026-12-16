const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const OPENSKY_URL = 'https://opensky-network.org/api/states/all';
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon'
};

function send(res, status, body, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': contentType, 'Cache-Control': 'no-store' });
  res.end(body);
}

async function proxyOpenSky(req, res, requestUrl) {
  const upstream = new URL(OPENSKY_URL);
  requestUrl.searchParams.forEach((value, key) => {
    if (['lamin', 'lomin', 'lamax', 'lomax'].includes(key)) upstream.searchParams.set(key, value);
  });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch(upstream, { signal: controller.signal, headers: { Accept: 'application/json', 'User-Agent': 'FlightPulse/1.0 live telemetry dashboard' } });
    const payload = await response.text();
    res.writeHead(response.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(payload);
  } catch (error) {
    send(res, 502, JSON.stringify({ error: 'OpenSky request failed', detail: error.name === 'AbortError' ? 'Upstream request timed out' : error.message }), 'application/json; charset=utf-8');
  } finally {
    clearTimeout(timeout);
  }
}

function serveStatic(res, requestPath) {
  const relative = requestPath === '/' ? 'index.html' : requestPath.replace(/^\/+/, '');
  const filePath = path.resolve(ROOT, relative);
  if (!filePath.startsWith(ROOT + path.sep) || filePath.includes(`${path.sep}.git${path.sep}`)) return send(res, 403, 'Forbidden');
  fs.stat(filePath, (statError, stats) => {
    if (statError || !stats.isFile()) return send(res, 404, 'Not found');
    const extension = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[extension] || 'application/octet-stream', 'Cache-Control': extension === '.html' ? 'no-store' : 'public, max-age=300' });
    fs.createReadStream(filePath).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const requestUrl = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  if (req.method === 'GET' && requestUrl.pathname === '/api/opensky') return proxyOpenSky(req, res, requestUrl);
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
  return serveStatic(res, requestUrl.pathname);
});

server.listen(PORT, '0.0.0.0', () => console.log(`FlightPulse listening on http://0.0.0.0:${PORT}`));
