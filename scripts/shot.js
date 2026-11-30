'use strict';

/**
 * 개발용 스크린샷 — node scripts/shot.js <path> <width> <height> <name> [js]
 * 로컬 정적 서버 + 헤드리스 Chrome으로 한 장면을 캡처한다. (검증 산출물은 screenshots/ 로)
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { createServer } = require('./serve');

const PORT = 9466;
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/workspace/.cache/puppeteer/chrome/_unz/chrome-linux64/chrome',
  '/workspace/.cache/puppeteer/chrome/linux-131.0.6778.204/chrome-linux64/chrome',
].filter(Boolean);
const LIB_PATH = [
  '/workspace/.tools/chrome-libs/usr/lib/x86_64-linux-gnu',
  '/workspace/.cache/chrome-libs/usr/lib/x86_64-linux-gnu',
].join(':');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function httpJson(url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => {
        try { resolve(JSON.parse(d)); } catch (e) { reject(new Error(d.slice(0, 100))); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  const [p = '/', w = '1920', h = '1200', name = 'shot', js = ''] = process.argv.slice(2);
  const server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chrome = CHROME_CANDIDATES.find((c) => fs.existsSync(c));
  if (!chrome) throw new Error('Chrome 없음');
  const userDir = fs.mkdtempSync('/tmp/vp-shot-');
  const child = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--hide-scrollbars', '--mute-audio', '--no-first-run', `--user-data-dir=${userDir}`,
    `--remote-debugging-port=${PORT}`, 'about:blank'],
  { env: { ...process.env, LD_LIBRARY_PATH: LIB_PATH }, stdio: ['ignore', 'ignore', 'pipe'] });
  const logs = [];
  child.stderr.on('data', (c) => logs.push(c.toString()));

  let version = null;
  for (let i = 0; i < 80 && !version; i += 1) {
    try { version = await httpJson(`http://127.0.0.1:${PORT}/json/version`); } catch (e) { await sleep(300); }
  }
  if (!version) throw new Error('devtools 연결 실패');
  const target = await httpJson(`http://127.0.0.1:${PORT}/json/new?about:blank`, 'PUT');
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res, { once: true }); ws.addEventListener('error', rej, { once: true }); });
  let id = 0;
  const pending = new Map();
  const errs = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); if (m.error) p.reject(new Error(JSON.stringify(m.error))); else p.resolve(m.result); return; }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push((m.params.args || []).map((a) => a.value || a.description || '').join(' '));
    if (m.method === 'Runtime.exceptionThrown') errs.push('EXC ' + m.params.exceptionDetails.text);
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => { const i = (id += 1); pending.set(i, { resolve, reject }); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
    return r.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: Number(w), height: Number(h), deviceScaleFactor: Number(w) > 900 ? 1 : 2, mobile: Number(w) < 500, screenWidth: Number(w), screenHeight: Number(h),
  });
  await send('Page.navigate', { url: base + p });
  for (let i = 0; i < 60; i += 1) {
    const state = await evaluate('document.readyState');
    if (state === 'complete') break;
    await sleep(150);
  }
  await sleep(1400);
  if (js) {
    const val = await evaluate(js);
    if (val !== undefined) console.log('eval:', JSON.stringify(val).slice(0, 4000));
    await sleep(1000);
  }
  let shot = null;
  for (let i = 0; i < 4 && !shot; i += 1) {
    try {
      shot = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    } catch (e) {
      await sleep(700);
    }
  }
  if (!shot) throw new Error('스크린샷 캐처 실패');
  const data = shot.data;
  const out = path.join(__dirname, '..', 'screenshots', `dev-${name}.png`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, Buffer.from(data, 'base64'));
  const cardUrl = await evaluate('window.__cardUrl || ""').catch(() => '');
  if (cardUrl && cardUrl.startsWith('data:image/png;base64,')) {
    const cardOut = path.join(__dirname, '..', 'screenshots', `dev-${name}-card.png`);
    fs.writeFileSync(cardOut, Buffer.from(cardUrl.split(',')[1], 'base64'));
    console.log(cardOut);
  }
  console.log(out, errs.length ? 'ERR: ' + errs.join(' | ') : '');
  child.kill('SIGKILL');
  server.close();
}

main().catch((e) => { console.error(e.message); process.exit(1); });
