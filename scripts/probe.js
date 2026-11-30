'use strict';

/**
 * 빠른 점검용 프로브 — node scripts/probe.js
 * 11개 페이지를 모바일 390×844로 열어 로드 오류·콘솔 에러·가로 넘침·ready 플래그만 본다.
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { createServer } = require('./serve');

const PORT = 9455;
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/workspace/.cache/puppeteer/chrome/_unz/chrome-linux64/chrome',
  '/workspace/.cache/puppeteer/chrome/linux-131.0.6778.204/chrome-linux64/chrome',
].filter(Boolean);
const LIB_PATH = [
  '/workspace/.tools/chrome-libs/usr/lib/x86_64-linux-gnu',
  '/workspace/.cache/chrome-libs/usr/lib/x86_64-linux-gnu',
].join(':');

function findChrome() {
  for (const c of CHROME_CANDIDATES) if (fs.existsSync(c)) return c;
  throw new Error('Chrome 없음');
}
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

const PAGES = [
  ['/', 'window.__vpReady === true'],
  ['/reaction/', 'window.__reactionReady === true'],
  ['/color/', 'window.__colorReady === true'],
  ['/stopwatch/', 'window.__stopwatchReady === true'],
  ['/memory/', 'window.__memoryReady === true'],
  ['/luck/', 'window.__luckReady === true'],
  ['/quiz/', 'window.__quizReady === true'],
  ['/balance/', 'window.__balanceReady === true'],
  ['/couple/', 'window.__coupleReady === true'],
  ['/receipt/', 'window.__receiptReady === true'],
  ['/personality/', 'window.__stage === "intro"'],
  ['/brainrot/', 'window.__stage === "form"'],
  ['/test/love/', 'window.__psycheReady === true'],
  ['/test/work/', 'window.__psycheReady === true'],
  ['/test/money/', 'window.__psycheReady === true'],
  ['/test/sense/', 'window.__psycheReady === true'],
  ['/test/chat/', 'window.__psycheReady === true'],
  ['/test/survival/', 'window.__psycheReady === true'],
  ['/test/fate/', 'window.__psycheReady === true'],
];

async function main() {
  const server = createServer();
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const chrome = findChrome();
  const userDir = fs.mkdtempSync('/tmp/vp-probe-');
  const child = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--hide-scrollbars', '--mute-audio', '--no-first-run', `--user-data-dir=${userDir}`,
    `--remote-debugging-port=${PORT}`, 'about:blank'],
  { env: { ...process.env, LD_LIBRARY_PATH: LIB_PATH }, stdio: ['ignore', 'ignore', 'pipe'] });
  let clog = '';
  child.stderr.on('data', (c) => (clog += c.toString()));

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
  const logs = [];
  const nets = [];
  ws.addEventListener('message', (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id)(m.result); pending.delete(m.id); return; }
    if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') logs.push((m.params.args || []).map((a) => a.value || a.description || '').join(' '));
    if (m.method === 'Runtime.exceptionThrown') logs.push('EXC ' + m.params.exceptionDetails.text + ' ' + (m.params.exceptionDetails.exception?.description || ''));
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') logs.push('LOG ' + m.params.entry.text);
    if (m.method === 'Network.loadingFailed') nets.push(m.params.errorText + ' ' + (m.params.blockedReason || ''));
  });
  const send = (method, params = {}) => new Promise((resolve) => { const i = (id += 1); pending.set(i, resolve); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' ' + JSON.stringify(r.exceptionDetails.exception || {}));
    return r.result.value;
  };

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844 });

  for (const [p, flag] of PAGES) {
    logs.length = 0;
    nets.length = 0;
    await send('Page.navigate', { url: base + p });
    let ok = false;
    for (let i = 0; i < 60; i += 1) {
      await sleep(200);
      try { ok = await evaluate(`(() => { try { return !!(${flag}); } catch (e) { return false; } })()`); } catch (e) { ok = false; }
      if (ok) break;
    }
    const layout = await evaluate(`(() => {
      const bad = [...document.querySelectorAll('body *')].filter((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        if (getComputedStyle(el).position === 'fixed') return false;
        if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') return false;
        let p = el.parentElement;
        while (p && p !== document.body) { const ox = getComputedStyle(p).overflowX; if (ox && ox !== 'visible') return false; p = p.parentElement; }
        return r.right > innerWidth + 1.5 || r.left < -1.5;
      }).slice(0, 5).map((el) => el.tagName.toLowerCase() + '.' + String(el.className || '').split(' ')[0]);
      return { sw: document.documentElement.scrollWidth, iw: innerWidth, bad };
    })()`).catch((e) => ({ err: e.message }));
    console.log(`${ok ? '✓' : '✗'} ${p.padEnd(14)} ready=${ok} overflow=${layout.sw}/${layout.iw} ${layout.bad && layout.bad.length ? 'BAD:' + layout.bad.join(',') : ''} ${logs.length ? 'ERR:' + logs.join(' | ').slice(0, 260) : ''} ${nets.length ? 'NET:' + nets.join(',') : ''}`);
  }

  child.kill('SIGKILL');
  server.close();
  if (clog) console.log('chrome log tail:', clog.slice(-400));
}

main().catch((e) => {
  console.error('probe 실패', e.message);
  process.exit(1);
});
