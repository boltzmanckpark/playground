'use strict';

/**
 * 정적 파일 서버 (로컬 E2E·미리보기용)
 * 외부 의존성 없음. 디렉터리 요청은 index.html로 응답한다.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
};

function safeJoin(root, urlPath) {
  const decoded = decodeURIComponent(urlPath.split('?')[0].split('#')[0]);
  const target = path.normalize(path.join(root, decoded));
  if (!target.startsWith(root)) return null;
  return target;
}

function createServer() {
  return http.createServer((req, res) => {
    let filePath = safeJoin(ROOT, req.url || '/');
    if (!filePath) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    const respond = (target) => {
      fs.stat(target, (err, stat) => {
        if (err) {
          res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end('<h1>404</h1><p>페이지를 찾지 못했습니다.</p>');
          return;
        }
        if (stat.isDirectory()) {
          respond(path.join(target, 'index.html'));
          return;
        }
        const ext = path.extname(target).toLowerCase();
        res.writeHead(200, {
          'Content-Type': MIME[ext] || 'application/octet-stream',
          'Cache-Control': 'no-cache',
        });
        fs.createReadStream(target).pipe(res);
      });
    };

    // cleanUrls 흉내: /receipt → /receipt/index.html, /foo → /foo.html
    fs.stat(filePath, (err, stat) => {
      if (!err) {
        respond(filePath);
        return;
      }
      if (fs.existsSync(`${filePath}.html`)) {
        respond(`${filePath}.html`);
        return;
      }
      if (fs.existsSync(path.join(filePath, 'index.html'))) {
        respond(path.join(filePath, 'index.html'));
        return;
      }
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end('<h1>404</h1><p>페이지를 찾지 못했습니다.</p>');
    });
  });
}

module.exports = { createServer, ROOT };

if (require.main === module) {
  const port = Number(process.env.PORT) || 4173;
  createServer().listen(port, '0.0.0.0', () => {
    console.log(`viral-playground: http://localhost:${port}`);
  });
}
