'use strict';

/**
 * 헤드리스 Chrome E2E — node scripts/e2e.js
 *
 * - 데스크톱 1920×1200 / 모바일 390×844
 * - 4개 앱 모두 입력 → 결과 완주, 2인 초대 링크 → B 참여 → 합산 확인
 * - Canvas PNG(1080 계열) 실제 다운로드 파일 검증
 * - 콘솔 에러 0건 / 가로 넘침 0px / screenshots 저장
 *
 * 외부 패키지 없이 Chrome DevTools Protocol만 사용한다.
 */

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const http = require('http');
const { createServer } = require('./serve');

const ROOT = path.join(__dirname, '..');
const SHOTS = path.join(ROOT, 'screenshots');
const DOWNLOADS = path.join(ROOT, 'screenshots', 'downloads');
const PORT = 9444;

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
  throw new Error('Chrome 실행 파일을 찾지 못했습니다. CHROME_PATH를 지정해 주세요.');
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function httpJson(url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = http.request(url, { method }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(new Error(`JSON 아님: ${data.slice(0, 120)}`));
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function waitForChrome() {
  for (let i = 0; i < 80; i += 1) {
    try {
      return await httpJson(`http://127.0.0.1:${PORT}/json/version`);
    } catch (e) {
      await sleep(300);
    }
  }
  throw new Error('Chrome DevTools에 연결하지 못했습니다.');
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.listeners = [];
    ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(`${msg.error.message} (${msg.error.code})`));
        else resolve(msg.result);
        return;
      }
      for (const listener of this.listeners) listener(msg);
    });
  }

  send(method, params = {}) {
    const id = (this.id += 1);
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) {
          this.pending.delete(id);
          reject(new Error(`CDP 타임아웃: ${method}`));
        }
      }, 30000);
    });
  }

  on(listener) {
    this.listeners.push(listener);
  }
}

async function connect(url) {
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => {
    ws.addEventListener('open', resolve, { once: true });
    ws.addEventListener('error', () => reject(new Error('WebSocket 연결 실패')), { once: true });
  });
  return new CDP(ws);
}

async function evalJs(cdp, expression) {
  const result = await cdp.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (result.exceptionDetails) {
    throw new Error(`JS 예외: ${result.exceptionDetails.text} ${JSON.stringify(result.exceptionDetails.exception || {})}`);
  }
  return result.result.value;
}

async function shot(cdp, name) {
  try {
    await evalJs(cdp, "(() => { const t = document.querySelector('#vp-toast'); if (t) t.classList.remove('is-on'); })()");
    await sleep(160);
  } catch (e) { /* noop */ }
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
  const file = path.join(SHOTS, `${name}.png`);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  return { file, size: fs.statSync(file).size };
}

async function waitFor(cdp, expression, timeoutMs = 25000, label = expression) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const ok = await evalJs(cdp, `(() => { try { return !!(${expression}); } catch (e) { return false; } })()`);
    if (ok) return Date.now() - started;
    await sleep(250);
  }
  throw new Error(`대기 시간 초과: ${label}`);
}

const OVERFLOW_JS = `(() => {
  const doc = document.documentElement;
  const clipped = (el) => {
    let p = el.parentElement;
    while (p && p !== document.body) {
      const ox = getComputedStyle(p).overflowX;
      if (ox && ox !== 'visible') return true;
      p = p.parentElement;
    }
    return false;
  };
  const bad = [...document.querySelectorAll('body *')]
    .filter((el) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      if (getComputedStyle(el).position === 'fixed') return false;
      if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') return false;
      if (clipped(el)) return false;
      return r.right > window.innerWidth + 1.5 || r.left < -1.5;
    })
    .slice(0, 6)
    .map((el) => el.tagName.toLowerCase() + '.' + String(el.className || '').split(' ')[0]);
  return { scrollWidth: doc.scrollWidth, innerWidth: window.innerWidth, bad };
})()`;

function pngSize(file) {
  const buf = fs.readFileSync(file);
  if (buf.length < 24 || buf[0] !== 0x89 || buf[1] !== 0x50) return null;
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20), bytes: buf.length };
}

function listDownloads() {
  try {
    return fs
      .readdirSync(DOWNLOADS)
      .filter((f) => f.endsWith('.png'))
      .map((f) => {
        const st = fs.statSync(path.join(DOWNLOADS, f));
        return { f, m: st.mtimeMs, size: st.size };
      });
  } catch (e) {
    return [];
  }
}

async function waitForDownload(before, timeout = 20000) {
  const started = Date.now();
  const known = new Map(before.map((it) => [it.f, it.m]));
  while (Date.now() - started < timeout) {
    const fresh = listDownloads().filter((it) => {
      const prev = known.get(it.f);
      return prev === undefined || Math.abs(prev - it.m) > 1;
    });
    if (fresh.length) {
      const pick = fresh.sort((a, b) => b.m - a.m)[0];
      const file = path.join(DOWNLOADS, pick.f);
      const stat = fs.statSync(file);
      if (stat.size > 1000) return { file, size: stat.size, info: pngSize(file) };
    }
    await sleep(250);
  }
  return null;
}

async function main() {
  fs.mkdirSync(SHOTS, { recursive: true });
  fs.rmSync(DOWNLOADS, { recursive: true, force: true });
  fs.mkdirSync(DOWNLOADS, { recursive: true });

  const EXTERNAL = process.env.BASE_URL || '';
  let server = null;
  let base = EXTERNAL;
  if (!base) {
    server = createServer();
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
  }
  const prefix = EXTERNAL ? 'live-' : '';
  console.log(`테스트 대상: ${base}`);

  const chrome = findChrome();
  const userDir = fs.mkdtempSync('/tmp/vp-chrome-');
  const child = spawn(
    chrome,
    [
      '--headless=new',
      '--no-sandbox',
      '--disable-gpu',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--mute-audio',
      '--no-first-run',
      '--disable-extensions',
      `--user-data-dir=${userDir}`,
      `--remote-debugging-port=${PORT}`,
      'about:blank',
    ],
    { env: { ...process.env, LD_LIBRARY_PATH: LIB_PATH }, stdio: ['ignore', 'ignore', 'pipe'] }
  );
  let chromeLog = '';
  child.stderr.on('data', (c) => (chromeLog += c.toString()));

  const report = {
    base,
    viewports: [],
    checks: [],
    consoleErrors: [],
    screenshots: [],
    downloads: [],
    startedAt: new Date().toISOString(),
  };
  let failures = 0;

  const check = (name, ok, detail) => {
    report.checks.push({ name, ok: !!ok, detail });
    if (!ok) failures += 1;
    console.log(`${ok ? '  ✓' : '  ✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  };

  try {
    const version = await waitForChrome();
    const target = await httpJson(`http://127.0.0.1:${PORT}/json/new?about:blank`, 'PUT');
    const cdp = await connect(target.webSocketDebuggerUrl);

    cdp.on((msg) => {
      if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
        report.consoleErrors.push({
          kind: 'console.error',
          text: (msg.params.args || []).map((a) => a.value || a.description || '').join(' '),
        });
      }
      if (msg.method === 'Runtime.exceptionThrown') {
        report.consoleErrors.push({
          kind: 'exception',
          text: msg.params.exceptionDetails.text + ' ' + (msg.params.exceptionDetails.exception?.description || ''),
        });
      }
      if (msg.method === 'Log.entryAdded' && msg.params.entry.level === 'error') {
        report.consoleErrors.push({ kind: 'log', text: msg.params.entry.text });
      }
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DOWNLOADS });

    async function nav(url) {
      await cdp.send('Page.navigate', { url });
      await waitFor(cdp, 'document.readyState === "complete"', 25000, `load ${url}`);
    }

    async function waitCard(app) {
      return waitFor(cdp, `window.__card && window.__card.app === '${app}' && (window.__card.ok || window.__card.error)`, 20000, `${app} card`);
    }

    async function checkCard(app, expectW, expectH, label) {
      const card = await evalJs(cdp, 'window.__card');
      check(
        `[${label}] ${app} Canvas PNG dataURL (${card?.width}×${card?.height})`,
        card && card.ok && card.dataUrlLength > 5000 && card.errors === 0,
        card ? `${card.dataUrlLength} chars · ${card.bytes} bytes · errors ${card.errors}` : '카드 없음'
      );
      check(
        `[${label}] ${app} 카드 해상도 ${expectW}×${expectH}`,
        card && card.width === expectW && card.height === expectH,
        card ? `${card.width}×${card.height}` : '-'
      );
      return card;
    }

    async function checkOverflow(label) {
      const layout = await evalJs(cdp, OVERFLOW_JS);
      check(
        `[${label}] 가로 넘침 0px`,
        layout.scrollWidth <= layout.innerWidth + 1 && layout.bad.length === 0,
        `scrollWidth ${layout.scrollWidth} / innerWidth ${layout.innerWidth}${layout.bad.length ? ` · ${layout.bad.join(',')}` : ''}`
      );
      return layout;
    }

    async function downloadAndVerify(app, tag, label, expectW, expectH) {
      const before = listDownloads();
      await evalJs(cdp, `document.querySelector('#savePng').click()`);
      const dl = await waitForDownload(before, 20000);
      if (!dl) {
        check(`[${label}] ${app} PNG 파일 다운로드`, false, '파일이 저장되지 않음');
        return;
      }
      report.downloads.push(dl.file);
      const ok = dl.info && dl.info.width === expectW && dl.info.height === expectH && dl.size > 5000;
      check(
        `[${label}] ${app} PNG 실제 다운로드`,
        ok,
        `${path.basename(dl.file)} · ${dl.size} bytes · ${dl.info ? `${dl.info.width}×${dl.info.height}` : 'PNG 아님'}`
      );
    }

    async function answerQuiz(count, opts) {
      for (let i = 0; i < count; i += 1) {
        const pick = opts[i % opts.length];
        await evalJs(cdp, `(() => { const b = document.querySelectorAll('#qOpts .q-opt')[${pick}]; if (b) b.click(); })()`);
        await sleep(240);
      }
    }

    /* ---------------- 데스크톱 ---------------- */
    async function desktop() {
      const tag = `${prefix}desktop`;
      const T = '데스크톱';
      console.log(`\n[${T}] 1920×1200`);
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1920, height: 1200, deviceScaleFactor: 1, mobile: false, screenWidth: 1920, screenHeight: 1200,
      });

      // 01 허브
      await nav(`${base}/`);
      await waitFor(cdp, 'window.__vpReady === true', 15000, 'hub ready');
      const hub = await evalJs(cdp, `(() => ({
        cards: document.querySelectorAll('.game-card').length,
        recent: document.querySelectorAll('.recent__item').length,
        empty: !!document.querySelector('.empty'),
        nav: document.querySelectorAll('.topnav a').length,
        hot: document.querySelectorAll('.badge--hot').length,
        newbie: document.querySelectorAll('.badge--new').length,
      }))()`);
      check(`[${T}] 허브 콘텐츠 카드 ${hub.cards}개`, hub.cards === 4, `HOT ${hub.hot} / NEW ${hub.newbie} / 최근 ${hub.recent}`);
      check(`[${T}] 허브 빠른 전환 네비 ${hub.nav}개`, hub.nav === 4);
      await checkOverflow(`${T} 허브`);
      let png = await shot(cdp, `${tag}-00-hub`);
      report.screenshots.push(png.file);

      // 02 영수증
      await nav(`${base}/receipt/`);
      await waitFor(cdp, 'window.__receiptReady === true', 15000, 'receipt ready');
      await checkOverflow(`${T} 영수증 입력`);
      const sliders = await evalJs(cdp, 'document.querySelectorAll("#sliders input[type=range]").length');
      check(`[${T}] 영수증 항목 슬라이더 ${sliders}개`, sliders === 8);
      await evalJs(
        cdp,
        `(() => {
           document.querySelector('#nickname').value = '테스터';
           const vals = [70, 55, 82, 30, 60, 76, 42, 26];
           document.querySelectorAll('#sliders input[type=range]').forEach((el, i) => {
             el.value = vals[i]; el.dispatchEvent(new Event('input', { bubbles: true }));
           });
           document.querySelector('#makeReceipt').click();
         })()`
      );
      await waitFor(cdp, 'window.__receiptReady === true && !document.querySelector("#resultView").classList.contains("hidden")', 15000, 'receipt result');
      await waitCard('receipt');
      const rcp = await evalJs(cdp, `(() => ({
        name: window.__receipt.name,
        total: window.__receipt.total,
        items: document.querySelectorAll('#rcpItems li').length,
        verdict: document.querySelector('#rcpVerdict').textContent,
        coupon: document.querySelector('#rcpCoupon').textContent,
        share: document.querySelector('#shareUrl').value,
        bars: document.querySelectorAll('#rcpBarcode rect').length,
      }))()`);
      check(
        `[${T}] 영수증 결과 · 항목 ${rcp.items}개 · 합계 ₩${rcp.total.toLocaleString('ko-KR')}`,
        rcp.items === 8 && rcp.total > 0 && rcp.name === '테스터',
        `${rcp.verdict.slice(0, 40)}…`
      );
      check(`[${T}] 영수증 총평·쿠폰·바코드`, rcp.verdict.length > 10 && rcp.coupon.length > 2 && rcp.bars > 20, `${rcp.coupon} / 바 ${rcp.bars}개`);
      await checkCard('receipt', 1080, 1920, T);
      await checkOverflow(`${T} 영수증 결과`);
      await downloadAndVerify('receipt', tag, T, 1080, 1920);
      png = await shot(cdp, `${tag}-01-receipt`);
      report.screenshots.push(png.file);

      // 영수증 공유 링크 복원
      await nav(rcp.share);
      await waitFor(cdp, '!document.querySelector("#resultView").classList.contains("hidden")', 15000, 'receipt restore');
      const rcp2 = await evalJs(cdp, '({ total: window.__receipt.total, name: window.__receipt.name, shared: !document.querySelector("#sharedBanner").classList.contains("hidden") })');
      check(`[${T}] 영수증 공유 링크 복원`, rcp2.total === rcp.total && rcp2.name === '테스터', `₩${rcp2.total.toLocaleString('ko-KR')}`);

      // 03 궁합 (A 답변 → 초대 링크 → B 참여)
      await nav(`${base}/couple/`);
      await waitFor(cdp, 'window.__coupleReady === true', 15000, 'couple ready');
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = '민수'; document.querySelector('#startBtn').click(); })()`);
      await answerQuiz(8, [0, 1]);
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "invite"', 15000, 'couple invite');
      const invite = await evalJs(cdp, `(() => ({
        url: document.querySelector('#inviteUrl').value,
        len: window.__couple.inviteUrl.length,
        back: document.querySelector('#virtualBtn') ? true : false,
      }))()`);
      check(`[${T}] 궁합 초대 링크 생성`, invite.url.includes('invite=') && invite.len > 40, `${invite.len} chars`);
      await checkOverflow(`${T} 궁합 초대`);
      png = await shot(cdp, `${tag}-02-couple-invite`);
      report.screenshots.push(png.file);

      // B 참여 (초대 URL을 실제로 열어서)
      await nav(invite.url);
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "intro" && window.__couple.inviteFrom === "민수"', 15000, 'B invite open');
      const bIntro = await evalJs(cdp, '({ title: document.querySelector("#inviteBannerTitle").textContent, desc: document.querySelector("#inviteBannerDesc").textContent })');
      check(`[${T}] B가 초대 링크 열람`, bIntro.title.includes('민수'), bIntro.title);
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = '영희'; document.querySelector('#startBtn').click(); })()`);
      await answerQuiz(8, [1, 0]);
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "result"', 20000, 'couple result');
      await waitCard('couple');
      const cp = await evalJs(cdp, `(() => ({
        score: window.__couple.score,
        band: window.__couple.band,
        names: window.__couple.names,
        rows: window.__couple.compareRows,
        matches: window.__couple.matches,
        virtual: window.__couple.virtual,
        chem: window.__couple.chem,
        conflict: window.__couple.conflict,
        date: window.__couple.date,
        ring: document.querySelector('#scoreRing').style.getPropertyValue('--pct'),
        share: document.querySelector('#shareUrl').value,
        tableA: document.querySelectorAll('.cmp__who').length,
      }))()`);
      check(
        `[${T}] 2인 합산 결과 · ${cp.names.join(' × ')}`,
        cp.score > 0 && cp.score <= 99 && cp.names[0] === '민수' && cp.names[1] === '영희' && cp.virtual === false,
        `${cp.score}% · ${cp.band} · ${cp.matches}/8 일치`
      );
      check(
        `[${T}] 1:1 비교 ${cp.rows}문항 · 케미/갈등/데이트`,
        cp.rows === 8 && cp.tableA === 16 && cp.chem.length > 10 && cp.conflict.length > 10 && cp.date.length > 3,
        `케미 “${cp.chem.slice(0, 26)}…”`
      );
      check(`[${T}] 점수 링 점유율 반영`, Number(cp.ring) === cp.score, `${cp.ring}%`);
      await checkCard('couple', 1080, 1350, T);
      await checkOverflow(`${T} 궁합 결과`);
      await downloadAndVerify('couple', tag, T, 1080, 1350);
      png = await shot(cdp, `${tag}-03-couple-result`);
      report.screenshots.push(png.file);

      // 궁합 결과 링크 복원
      await nav(cp.share);
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "result"', 15000, 'couple restore');
      const cp2 = await evalJs(cdp, '({ score: window.__couple.score, names: window.__couple.names, shared: !document.querySelector("#resultBanner").classList.contains("hidden") })');
      check(`[${T}] 궁합 결과 링크 복원`, cp2.score === cp.score && cp2.shared === true, `${cp2.names.join(' × ')} · ${cp2.score}%`);

      // 가상 상대 모드
      await nav(`${base}/couple/`);
      await waitFor(cdp, 'window.__coupleReady === true', 15000, 'couple ready 2');
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = '솔로'; document.querySelector('#startBtn').click(); })()`);
      await answerQuiz(8, [0, 1]);
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "invite"', 15000, 'invite 2');
      await evalJs(cdp, 'document.querySelector("#virtualBtn").click()');
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "result" && window.__couple.virtual === true', 15000, 'virtual result');
      const virt = await evalJs(cdp, '({ score: window.__couple.score, names: window.__couple.names, banner: document.querySelector("#resultBanner").textContent })');
      check(`[${T}] 가상 상대로 바로 결과`, virt.score > 0 && virt.names[1] !== '솔로' && virt.banner.length > 5, `${virt.names.join(' × ')} · ${virt.score}%`);
      await waitCard('couple');

      // 04 성격
      await nav(`${base}/personality/`);
      await waitFor(cdp, 'window.__stage === "intro"', 15000, 'personality ready');
      await evalJs(cdp, `(() => { document.querySelector('#pname').value = '테스터'; document.querySelector('#startBtn').click(); })()`);
      await answerQuiz(12, [0, 1, 0]);
      await waitFor(cdp, 'window.__personality && window.__personality.stage === "result"', 20000, 'personality result');
      await waitCard('personality');
      const ps = await evalJs(cdp, `(() => ({
        type: window.__personality.type,
        typeName: window.__personality.typeName,
        features: document.querySelectorAll('#features li').length,
        cards: document.querySelectorAll('#typeArt svg circle').length,
        best: window.__personality.best,
        worst: window.__personality.worst,
        bestName: document.querySelector('#bestName').textContent,
        quote: document.querySelector('#typeOne').textContent,
        share: document.querySelector('#shareUrl').value,
        progress: document.querySelector('#qFill').style.width,
      }))()`);
      check(
        `[${T}] 성격 12문항 결과 · ${ps.typeName}`,
        !!ps.type && ps.features === 4 && ps.quote.length > 10 && ps.best !== ps.worst,
        `특징 ${ps.features}개 · 궁합 ${ps.bestName}`
      );
      check(`[${T}] 유형 SVG 일러스트 렌더`, ps.cards >= 3, `${ps.cards}개 도형`);
      await checkCard('personality', 1080, 1920, T);
      await checkOverflow(`${T} 성격 결과`);
      await downloadAndVerify('personality', tag, T, 1080, 1920);
      png = await shot(cdp, `${tag}-04-personality`);
      report.screenshots.push(png.file);

      await nav(ps.share);
      await waitFor(cdp, 'window.__personality && window.__personality.stage === "result"', 15000, 'personality restore');
      const ps2 = await evalJs(cdp, '({ type: window.__personality.type, shared: !document.querySelector("#resultBanner").classList.contains("hidden") })');
      check(`[${T}] 성격 결과 링크 복원`, ps2.type === ps.type && ps2.shared === true, ps2.type);

      // 05 뇌구조
      await nav(`${base}/brainrot/`);
      await waitFor(cdp, 'window.__stage === "form"', 15000, 'brainrot ready');
      await evalJs(
        cdp,
        `(() => {
           const n = document.querySelector('#brName'); n.value = '테스터'; n.dispatchEvent(new Event('input', { bubbles: true }));
           const k = document.querySelector('#brKeyword'); k.value = '연말정산'; k.dispatchEvent(new Event('input', { bubbles: true }));
         })()`
      );
      await sleep(500);
      const prev = await evalJs(cdp, '({ circles: document.querySelectorAll("#previewSvg circle").length, texts: document.querySelectorAll("#previewSvg text").length })');
      check(`[${T}] 실시간 뇌구조 미리보기`, prev.circles >= 7, `버블 ${prev.circles}개 · 텍스트 ${prev.texts}개`);
      await evalJs(cdp, 'document.querySelector("#makeBtn").click()');
      await waitFor(cdp, 'window.__brainrot && window.__brainrot.bubbles === 6', 20000, 'brainrot result');
      await waitCard('brainrot');
      const br = await evalJs(cdp, `(() => ({
        keyword: window.__brainrot.keyword,
        bubbles: window.__brainrot.bubbles,
        circles: document.querySelectorAll('#brainSvg circle').length,
        life: window.__brainrot.life,
        fate: window.__brainrot.fate,
        item: window.__brainrot.item,
        title: document.querySelector('#brainTitle').textContent,
        share: window.__brainrot.shareUrl,
        seed: window.__brainrot.seed,
      }))()`);
      check(
        `[${T}] 뇌구조 · 버블 ${br.bubbles}개 + 중앙`,
        br.bubbles === 6 && br.circles >= 14 && br.keyword === '연말정산',
        `${br.title} · ${br.life}`
      );
      check(
        `[${T}] 전생·운명·행운템 생성`,
        br.life.length > 4 && br.fate.length > 8 && br.item.length > 1,
        `${br.fate.slice(0, 30)}… / ${br.item}`
      );
      await checkCard('brainrot', 1080, 1350, T);
      await checkOverflow(`${T} 뇌구조 결과`);
      await downloadAndVerify('brainrot', tag, T, 1080, 1350);
      png = await shot(cdp, `${tag}-05-brainrot`);
      report.screenshots.push(png.file);

      // 문구 직접 고치기
      await evalJs(cdp, 'document.querySelector("#editToggle").click()');
      await evalJs(
        cdp,
        `(() => {
           const el = document.querySelector('#ed-b0');
           el.value = '친구 놀리기';
           el.dispatchEvent(new Event('input', { bubbles: true }));
         })()`
      );
      await sleep(700);
      const edited = await evalJs(cdp, `(() => ({
        text: document.querySelector('#brainSvg text').textContent,
        stored: window.__brainrot.shareUrl.length,
        panel: !document.querySelector('#editPanel').classList.contains('hidden'),
      }))()`);
      check(`[${T}] 문구 직접 수정 반영`, edited.panel && edited.text.includes('친구 놀리기'), edited.text.slice(0, 40));

      // 다시 뽑기
      const seedBefore = await evalJs(cdp, 'window.__brainrot.seed');
      await evalJs(cdp, 'document.querySelector("#rerollBtn").click()');
      await sleep(900);
      const seedAfter = await evalJs(cdp, 'window.__brainrot.seed');
      check(`[${T}] 다른 조합 다시 뽑기`, seedAfter === seedBefore + 1, `seed ${seedBefore} → ${seedAfter}`);

    }

    /* ---------------- 모바일 ---------------- */
    async function mobile() {
      const tag = `${prefix}mobile`;
      const T = '모바일';
      console.log(`\n[${T}] 390×844`);
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
      });

      await nav(`${base}/`);
      await waitFor(cdp, 'window.__vpReady === true', 15000, 'hub ready m');
      const hub = await evalJs(cdp, '({ cards: document.querySelectorAll(".game-card").length, navScroll: document.querySelector(".topnav").scrollWidth })');
      check(`[${T}] 허브 카드 ${hub.cards}개`, hub.cards === 4);
      await checkOverflow(`${T} 허브`);
      let png = await shot(cdp, `${tag}-00-hub`);
      report.screenshots.push(png.file);

      // 영수증
      await nav(`${base}/receipt/`);
      await waitFor(cdp, 'window.__receiptReady === true', 15000, 'receipt m');
      await evalJs(
        cdp,
        `(() => {
           document.querySelector('#nickname').value = '모바일';
           document.querySelectorAll('#sliders input[type=range]').forEach((el, i) => {
             el.value = 40 + i * 6; el.dispatchEvent(new Event('input', { bubbles: true }));
           });
           document.querySelector('#makeReceipt').click();
         })()`
      );
      await waitFor(cdp, '!document.querySelector("#resultView").classList.contains("hidden")', 15000, 'receipt result m');
      await waitCard('receipt');
      await checkOverflow(`${T} 영수증 결과`);
      await checkCard('receipt', 1080, 1920, T);
      await downloadAndVerify('receipt', tag, T, 1080, 1920);
      png = await shot(cdp, `${tag}-01-receipt`);
      report.screenshots.push(png.file);

      // 궁합 A → B
      await nav(`${base}/couple/`);
      await waitFor(cdp, 'window.__coupleReady === true', 15000, 'couple m');
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = 'A'; document.querySelector('#startBtn').click(); })()`);
      await answerQuiz(8, [0, 1]);
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "invite"', 15000, 'invite m');
      const inviteUrl = await evalJs(cdp, 'document.querySelector("#inviteUrl").value');
      await checkOverflow(`${T} 궁합 초대`);
      png = await shot(cdp, `${tag}-02-couple-invite`);
      report.screenshots.push(png.file);

      await nav(inviteUrl);
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "intro"', 15000, 'invite open m');
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = 'B'; document.querySelector('#startBtn').click(); })()`);
      await answerQuiz(8, [1, 0]);
      await waitFor(cdp, 'window.__couple && window.__couple.stage === "result"', 20000, 'result m');
      await waitCard('couple');
      const mcp = await evalJs(cdp, '({ score: window.__couple.score, names: window.__couple.names, rows: window.__couple.compareRows })');
      check(`[${T}] 궁합 2인 합산`, mcp.names[0] === 'A' && mcp.names[1] === 'B' && mcp.rows === 8, `${mcp.score}%`);
      await checkOverflow(`${T} 궁합 결과`);
      await checkCard('couple', 1080, 1350, T);
      await downloadAndVerify('couple', tag, T, 1080, 1350);
      png = await shot(cdp, `${tag}-03-couple-result`);
      report.screenshots.push(png.file);

      // 성격
      await nav(`${base}/personality/`);
      await waitFor(cdp, 'window.__stage === "intro"', 15000, 'personality m');
      await evalJs(cdp, 'document.querySelector("#startBtn").click()');
      await answerQuiz(12, [0, 1]);
      await waitFor(cdp, 'window.__personality && window.__personality.stage === "result"', 20000, 'personality result m');
      await waitCard('personality');
      const mps = await evalJs(cdp, '({ type: window.__personality.type, features: document.querySelectorAll("#features li").length })');
      check(`[${T}] 성격 결과 ${mps.type}`, !!mps.type && mps.features === 4);
      await checkOverflow(`${T} 성격 결과`);
      await checkCard('personality', 1080, 1920, T);
      await downloadAndVerify('personality', tag, T, 1080, 1920);
      png = await shot(cdp, `${tag}-04-personality`);
      report.screenshots.push(png.file);

      // 뇌구조
      await nav(`${base}/brainrot/`);
      await waitFor(cdp, 'window.__stage === "form"', 15000, 'brainrot m');
      await evalJs(
        cdp,
        `(() => {
           const n = document.querySelector('#brName'); n.value = '모바일'; n.dispatchEvent(new Event('input', { bubbles: true }));
           const k = document.querySelector('#brKeyword'); k.value = '커피'; k.dispatchEvent(new Event('input', { bubbles: true }));
         })()`
      );
      await sleep(400);
      await evalJs(cdp, 'document.querySelector("#makeBtn").click()');
      await waitFor(cdp, 'window.__brainrot && window.__brainrot.bubbles === 6', 20000, 'brainrot result m');
      await waitCard('brainrot');
      await checkOverflow(`${T} 뇌구조 결과`);
      await checkCard('brainrot', 1080, 1350, T);
      await downloadAndVerify('brainrot', tag, T, 1080, 1350);
      png = await shot(cdp, `${tag}-05-brainrot`);
      report.screenshots.push(png.file);

      const mbr = await evalJs(cdp, '({ keyword: window.__brainrot.keyword, life: window.__brainrot.life })');
      check(`[${T}] 뇌구조 키워드 반영`, mbr.keyword === '커피' && mbr.life.length > 3, mbr.keyword);
    }

    await desktop();
    await mobile();

    const realErrors = report.consoleErrors.filter(
      (e) => !/favicon|Failed to load resource: the server responded with a status of 404/i.test(e.text)
    );
    check('콘솔 에러 0건', realErrors.length === 0, realErrors.map((e) => `${e.kind}: ${e.text}`).join(' | ').slice(0, 400));
    check(
      'Canvas 카드 에러 0건',
      await evalJs(cdp, '(window.__cardErrors || 0) === 0'),
      `__cardErrors=${await evalJs(cdp, 'window.__cardErrors || 0')}`
    );

    report.chromeVersion = version.Browser;
    report.failures = failures;
    report.finishedAt = new Date().toISOString();
    fs.writeFileSync(
      path.join(ROOT, EXTERNAL ? 'e2e-live-result.json' : 'e2e-result.json'),
      JSON.stringify(report, null, 2)
    );
    console.log(`\n결과: ${report.checks.length - failures}/${report.checks.length} 통과 · 스크린샷 ${report.screenshots.length}장 · 다운로드 ${report.downloads.length}개`);
    if (realErrors.length) console.log('콘솔 에러:', realErrors);
  } catch (err) {
    failures += 1;
    console.error('E2E 오류:', err.message);
    if (chromeLog) console.error(chromeLog.slice(-1200));
    fs.writeFileSync(
      path.join(ROOT, EXTERNAL ? 'e2e-live-result.json' : 'e2e-result.json'),
      JSON.stringify({ ...report, failures, fatal: err.message }, null, 2)
    );
  } finally {
    child.kill('SIGKILL');
    if (server) server.close();
  }

  if (failures) process.exit(1);
}

main();
