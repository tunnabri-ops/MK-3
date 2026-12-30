'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const core = require('./core');

const index = fs.readFileSync(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');

const routes = {
  '/api/audit': b => core.auditPage(b.html || '', { keyword: b.keyword }),
  '/api/headline': b => core.scoreHeadline(b.text || ''),
  '/api/subject': b => core.scoreSubject(b.text || ''),
  '/api/utm': b => ({ url: core.utmBuild(b.url, b) }),
  '/api/utm-audit': b => core.utmAudit(b.url),
  '/api/ab-size': b => core.abSampleSize(b),
  '/api/ab-result': b => core.abResult(b),
  '/api/funnel': b => core.funnel(b),
  '/api/plan': b => ({ markdown: core.campaignPlan(b) }),
};

const server = http.createServer((req, res) => {
  const send = (code, type, body) => { res.writeHead(code, { 'Content-Type': type }); res.end(body); };
  if (req.method === 'GET' && req.url === '/') return send(200, 'text/html; charset=utf-8', index);
  if (req.method === 'POST' && routes[req.url]) {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 2_000_000) req.destroy(); });
    req.on('end', () => {
      try { send(200, 'application/json', JSON.stringify(routes[req.url](JSON.parse(body || '{}')))); }
      catch (e) { send(400, 'application/json', JSON.stringify({ error: String(e.message || e) })); }
    });
    return;
  }
  send(404, 'text/plain', 'Not found');
});

if (require.main === module) {
  const port = Number(process.env.PORT || 4319);
  server.listen(port, '127.0.0.1', () => console.log(`MK-3 studio at http://127.0.0.1:${port}`));
}
module.exports = server;
