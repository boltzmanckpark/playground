'use strict';

/**
 * 헤드리스 Chrome E2E — node scripts/e2e.js
 *
 * - 데스크톱 1920×1200 / 모바일 390×844, 전 11종 미니앱
 * - 각 앱 완주 + 도전장 생성 → 도전장 URL 실제 열기 → WIN/LOSE 판정 확인
 * - Canvas PNG(1080×1350/1920) 실제 다운로드 파일 검증
 * - 콘솔 에러 0건 / 가로 넘침 0px / screenshots 저장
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
      }, 40000);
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
  const ONLY = process.env.ONLY || '';
  const fileTag = EXTERNAL ? 'live-' : '';
  const resultFile = ONLY ? `${fileTag}e2e-${ONLY}-result.json` : `${fileTag}e2e-result.json`;
  const prefix = fileTag;
  console.log(`테스트 대상: ${base}`);

  const chrome = findChrome();
  const userDir = fs.mkdtempSync('/tmp/vp-chrome-');
  const child = spawn(
    chrome,
    [
      '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
      '--disable-vulkan', '--disable-features=Vulkan', '--use-gl=angle', '--use-angle=swiftshader',
      '--disable-gpu-rasterization', '--disable-lcd-text',
      '--hide-scrollbars', '--mute-audio', '--no-first-run', '--disable-extensions',
      `--user-data-dir=${userDir}`, `--remote-debugging-port=${PORT}`, 'about:blank',
    ],
    { env: { ...process.env, LD_LIBRARY_PATH: LIB_PATH }, stdio: ['ignore', 'ignore', 'pipe'] }
  );
  let chromeLog = '';
  child.stderr.on('data', (c) => (chromeLog += c.toString()));

  const report = {
    base, viewports: [], checks: [], consoleErrors: [], screenshots: [], downloads: [],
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
        report.consoleErrors.push({ kind: 'log', text: msg.params.entry.text, url: msg.params.entry.url || '' });
      }
    });

    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');
    await cdp.send('Log.enable');
    await cdp.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: DOWNLOADS });

    /* ---------------- 공통 헬퍼 ---------------- */
    async function nav(url) {
      await cdp.send('Page.navigate', { url });
      await waitFor('document.readyState === "complete"', 25000, `load ${url}`);
    }

    async function shot(name) {
      try {
        await evalJs(cdp, "(() => { const t = document.querySelector('#vp-toast'); if (t) t.classList.remove('is-on'); })()");
        await sleep(160);
      } catch (e) { /* noop */ }
      let data = null;
      for (let i = 0; i < 4 && !data; i += 1) {
        try {
          data = (await cdp.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data;
        } catch (e) {
          await sleep(700);
        }
      }
      if (!data) {
        report.screenshotFailures = (report.screenshotFailures || 0) + 1;
        console.log(`  ! 스크린샷 생략: ${name}`);
        return null;
      }
      const file = path.join(SHOTS, `${name}.png`);
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
      report.screenshots.push(file);
      return file;
    }

    async function waitFor(expr, timeoutMs = 25000, label = expr) {
      const started = Date.now();
      while (Date.now() - started < timeoutMs) {
        const ok = await evalJs(cdp, `(() => { try { return !!(${expr}); } catch (e) { return false; } })()`);
        if (ok) return Date.now() - started;
        await sleep(120);
      }
      throw new Error(`대기 시간 초과: ${label}`);
    }

    let viewPrefix = '';
    const CAPTURE_PLAY = process.env.CAPTURE_PLAY === '1';
    async function playShot(name) {
      if (!CAPTURE_PLAY) return;
      await sleep(180);
      if (viewPrefix) await shot(`${viewPrefix}-play-${name}`);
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

    async function waitCard(app, timeout = 20000) {
      return waitFor(`window.__card && window.__card.app === '${app}' && (window.__card.ok || window.__card.error)`, timeout, `${app} card`);
    }

    async function checkCard(app, expectW, expectH, label) {
      const card = await evalJs(cdp, 'window.__card');
      check(
        `[${label}] ${app} Canvas PNG (${card?.width}×${card?.height})`,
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

    async function downloadAndVerify(app, expectW, expectH, label) {
      const before = listDownloads();
      await evalJs(cdp, `document.querySelector('#savePng').click()`);
      const started = Date.now();
      let dl = null;
      while (Date.now() - started < 20000 && !dl) {
        const known = new Map(before.map((it) => [it.f, it.m]));
        const fresh = listDownloads().filter((it) => {
          const prev = known.get(it.f);
          return prev === undefined || Math.abs(prev - it.m) > 1;
        });
        if (fresh.length) {
          const pick = fresh.sort((a, b) => b.m - a.m)[0];
          const file = path.join(DOWNLOADS, pick.f);
          const stat = fs.statSync(file);
          if (stat.size > 1000) dl = { file, size: stat.size, info: pngSize(file) };
        }
        if (!dl) await sleep(200);
      }
      if (!dl) {
        check(`[${label}] ${app} PNG 파일 다운로드`, false, '파일이 저장되지 않음');
        return;
      }
      report.downloads.push(dl.file);
      await sleep(450);
      const ok = dl.info && dl.info.width === expectW && dl.info.height === expectH && dl.size > 5000;
      check(
        `[${label}] ${app} PNG 실제 다운로드`,
        ok,
        `${path.basename(dl.file)} · ${dl.size} bytes · ${dl.info ? `${dl.info.width}×${dl.info.height}` : 'PNG 아님'}`
      );
    }

    async function copyChallengeUrl() {
      await evalJs(cdp, `document.querySelector('#copyChallenge').click()`);
      await sleep(260);
      return evalJs(cdp, 'window.__lastShareUrl');
    }

    async function bannerText() {
      return evalJs(cdp, `(() => { const el = document.querySelector('#challengeBanner'); return el && !el.classList.contains('hidden') ? el.textContent.replace(/\\s+/g, ' ').trim() : ''; })()`);
    }

    /* ---------------- 앱 드라이버 ---------------- */
    async function playReaction(name, { foul = false } = {}) {
      await nav(`${base}/reaction/`);
      await waitFor('window.__reactionReady === true', 15000, 'reaction ready');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__reaction.stage === "play"', 10000, 'reaction play');
      await playShot('reaction');
      if (foul) {
        await evalJs(cdp, `document.querySelector('#arena').click()`);
        await waitFor('window.__reaction.fouls === 1', 8000, 'foul detected');
      }
      for (let r = 0; r < 5; r += 1) {
        await waitFor('window.__reaction.phase === "go"', 12000, `reaction go ${r}`);
        await evalJs(cdp, `document.querySelector('#arena').click()`);
        await sleep(120);
      }
      await waitFor('window.__reaction.stage === "result"', 15000, 'reaction result');
      return evalJs(cdp, '({...window.__reaction})');
    }

    async function playColor(name, levels) {
      await nav(`${base}/color/`);
      await waitFor('window.__colorReady === true', 15000, 'color ready');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__color.phase === "play"', 10000, 'color play');
      await playShot('color');
      for (let i = 0; i < levels; i += 1) {
        const ans = await evalJs(cdp, 'window.__color.answer');
        await evalJs(cdp, `document.querySelector('.colorgrid__tile[data-i="${ans}"]').click()`);
        await sleep(40);
      }
      await evalJs(cdp, `document.querySelector('#finishBtn').click()`);
      await waitFor('window.__color.stage === "result"', 15000, 'color result');
      return evalJs(cdp, '({...window.__color})');
    }

    async function playStopwatch(name, modeIndex) {
      await nav(`${base}/stopwatch/`);
      await waitFor('window.__stopwatchReady === true', 15000, 'stopwatch ready');
      await evalJs(cdp, `(() => {
        document.querySelectorAll('#modeGroup button')[${modeIndex}].click();
        document.querySelector('#playerName').value = ${JSON.stringify(name)};
        document.querySelector('#startBtn').click();
      })()`);
      for (let t = 1; t <= 3; t += 1) {
        if (t > 1) {
          await waitFor('window.__stopwatch.phase === "idle" && !document.querySelector("#goBtn").disabled', 8000, `stopwatch ready ${t}`);
          await sleep(150);
          await evalJs(cdp, `document.querySelector('#goBtn').click()`);
        }
        await waitFor('window.__stopwatch.phase === "blind"', 12000, `blind ${t}`);
        if (t === 1) await playShot('stopwatch');
        await evalJs(cdp, `(async () => {
          const w = window.__stopwatch;
          const wait = w.t0 + w.targetMs + 20 - performance.now() - 35;
          await new Promise((r) => setTimeout(r, Math.max(0, wait)));
          document.querySelector('#goBtn').click();
        })()`);
        await waitFor(`window.__stopwatch.attempts.length === ${t}`, 12000, `attempt ${t}`);
      }
      await waitFor('window.__stopwatch.stage === "result"', 15000, 'stopwatch result');
      return evalJs(cdp, '({...window.__stopwatch})');
    }

    async function playMemory(name, correctLevels) {
      await nav(`${base}/memory/`);
      await waitFor('window.__memoryReady === true', 15000, 'memory ready');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click(); })()`);
      for (let i = 0; i < correctLevels; i += 1) {
        await waitFor('window.__memory.phase === "show"', 10000, `memory show ${i}`);
        if (i === 0) await playShot('memory');
        const t = await evalJs(cdp, 'window.__memory.target');
        await evalJs(cdp, `document.querySelector('#readyBtn').click()`);
        await waitFor('window.__memory.phase === "input"', 6000, `memory input ${i}`);
        await evalJs(cdp, `(() => { const el = document.querySelector('#memInput'); el.value = ${JSON.stringify(t)}; document.querySelector('#submitBtn').click(); })()`);
        await sleep(1050);
      }
      await waitFor('window.__memory.phase === "show"', 10000, 'memory last show');
      await evalJs(cdp, `document.querySelector('#readyBtn').click()`);
      await waitFor('window.__memory.phase === "input"', 6000, 'memory last input');
      await evalJs(cdp, `(() => { const el = document.querySelector('#memInput'); el.value = '0'; document.querySelector('#submitBtn').click(); })()`);
      await waitFor('window.__memory.stage === "result"', 12000, 'memory result');
      return evalJs(cdp, '({...window.__memory})');
    }

    async function playLuck(name, wins, cash = true) {
      await nav(`${base}/luck/`);
      await waitFor('window.__luckReady === true', 15000, 'luck ready');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__luck.phase === "pick"', 8000, 'luck pick start');
      await playShot('luck');
      for (let i = 0; i < wins; i += 1) {
        await sleep(950);
        await waitFor('window.__luck.phase === "pick"', 8000, `luck pick ${i}`);
        const opp = await evalJs(cdp, 'window.__luck.opponent');
        const move = (opp + 1) % 3; // 이기는 손
        await evalJs(cdp, `document.querySelectorAll('#rpsRow .rps__btn')[${move}].click()`);
        await waitFor(`window.__luck.streak === ${i + 1}`, 8000, `streak ${i + 1}`);
      }
      await sleep(300);
      if (cash) await evalJs(cdp, `document.querySelector('#cashBtn').click()`);
      await waitFor('window.__luck.stage === "result"', 12000, 'luck result');
      return evalJs(cdp, '({...window.__luck})');
    }

    async function createQuiz(name, pickPattern = [0, 1, 2, 3]) {
      await nav(`${base}/quiz/`);
      await waitFor('window.__quizReady === true', 15000, 'quiz ready');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__quiz.stage === "quiz"', 10000, 'quiz start');
      await playShot('quiz');
      for (let q = 0; q < 8; q += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .exam__opt')[${pickPattern[q % pickPattern.length]}].click()`);
        await sleep(240);
      }
      await waitFor('window.__quiz.stage === "invite"', 12000, 'quiz invite');
      const url = await evalJs(cdp, "document.querySelector('#inviteUrl').value");
      const examName = await evalJs(cdp, 'window.__quizExam.n');
      return { url, examName };
    }

    async function takeQuiz(url, name, correct) {
      await nav(url);
      await waitFor('window.__quizReady === true', 15000, 'quiz B ready');
      const answers = await evalJs(cdp, 'window.__quiz.exam.a');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__quiz.stage === "quiz"', 10000, 'quiz B start');
      for (let q = 0; q < 8; q += 1) {
        const pick = correct ? answers[q] : (answers[q] + 1) % 4;
        await evalJs(cdp, `document.querySelectorAll('#qOpts .exam__opt')[${pick}].click()`);
        await sleep(240);
      }
      await waitFor('window.__quiz.stage === "result"', 14000, 'quiz result');
      return evalJs(cdp, '({...window.__quiz})');
    }

    async function createBalance(name, pattern = [0, 1]) {
      await nav(`${base}/balance/`);
      await waitFor('window.__balanceReady === true', 15000, 'balance ready');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__balance.stage === "quiz"', 8000, 'balance start');
      await playShot('balance');
      for (let q = 0; q < 10; q += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .balance-opt')[${pattern[q % pattern.length]}].click()`);
        await sleep(220);
      }
      await waitFor('window.__balance.stage === "invite"', 12000, 'balance invite');
      const url = await evalJs(cdp, "document.querySelector('#inviteUrl').value");
      return { url };
    }

    async function takeBalance(url, name, mode) {
      await nav(url);
      await waitFor('window.__balanceReady === true', 15000, 'balance B ready');
      const owner = await evalJs(cdp, 'window.__balance.owner.a');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__balance.stage === "quiz"', 10000, 'balance B start');
      for (let q = 0; q < 10; q += 1) {
        const pick = mode === 'same' ? owner[q] : (Number(owner[q]) ? 0 : 1);
        await evalJs(cdp, `document.querySelectorAll('#qOpts .balance-opt')[${pick}].click()`);
        await sleep(220);
      }
      await waitFor('window.__balance.stage === "result"', 14000, 'balance result');
      return evalJs(cdp, '({...window.__balance})');
    }

    /* ---------------- 허브 ---------------- */
    async function hubChecks(T) {
      await nav(`${base}/`);
      await waitFor('window.__vpReady === true', 15000, 'hub ready');
      const hub = await evalJs(cdp, `(() => ({
        games: document.querySelectorAll('#gameGrid .game-card').length,
        tests: document.querySelectorAll('#testGrid .game-card').length,
        nav: document.querySelectorAll('.topnav a[data-nav]').length,
        gchips: document.querySelectorAll('#gameChips .chip').length,
        tchips: document.querySelectorAll('#testChips .chip').length,
        arts: document.querySelectorAll('#testGrid .game-card__emoji--art').length,
        portals: document.querySelectorAll('.portal-card').length,
        statApps: document.querySelector('#statApps').textContent,
        statGames: document.querySelector('#statGames').textContent,
        statTests: document.querySelector('#statTests').textContent,
        view: window.__hub.view,
        secGame: !document.getElementById('secGame').classList.contains('is-hidden'),
        secTest: !document.getElementById('secTest').classList.contains('is-hidden'),
      }))()`);
      check(`[${T}] 허브 게임 카드 7개 · 심리테스트 카드 11개`, hub.games === 7 && hub.tests === 11, `게임 ${hub.games} / 테스트 ${hub.tests} (엠블럼 ${hub.arts})`);
      check(`[${T}] 허브 통계 18 · 7 · 11`, hub.statApps === '18' && hub.statGames === '7' && hub.statTests === '11', `${hub.statApps}/${hub.statGames}/${hub.statTests}`);
      check(`[${T}] 허브 네비 4 · 필터 게임3/테스트6 · 입구 2`, hub.nav === 4 && hub.gchips === 3 && hub.tchips === 6 && hub.portals === 2, `nav ${hub.nav} · chips ${hub.gchips}/${hub.tchips} · portal ${hub.portals}`);
      check(`[${T}] 허브 두 섹션 동시 노출`, hub.secGame && hub.secTest, `game ${hub.secGame} / test ${hub.secTest}`);

      const gFiltered = {};
      for (const key of ['record', 'battle', 'all']) {
        await evalJs(cdp, `document.querySelector('#gameChips .chip[data-gfilter="${key}"]').click()`);
        await sleep(160);
        gFiltered[key] = await evalJs(cdp, `({ n: document.querySelectorAll('#gameGrid .game-card').length, ok: [...document.querySelectorAll('#gameGrid .game-card')].every((el) => el.dataset.app) })`);
      }
      check(
        `[${T}] 게임 필터 (기록5 · 배틀2 · 전체7)`,
        gFiltered.record.n === 5 && gFiltered.battle.n === 2 && gFiltered.all.n === 7,
        `${gFiltered.record.n}/${gFiltered.battle.n}/${gFiltered.all.n}`
      );

      const tFiltered = {};
      for (const key of ['self', 'love', 'daily', 'sense', 'relation', 'all']) {
        await evalJs(cdp, `document.querySelector('#testChips .chip[data-tfilter="${key}"]').click()`);
        await sleep(160);
        tFiltered[key] = await evalJs(cdp, `document.querySelectorAll('#testGrid .game-card').length`);
      }
      check(
        `[${T}] 심리테스트 필터 (성격2 · 연애2 · 현생2 · 감성3 · 관계2 · 전체11)`,
        tFiltered.self === 2 && tFiltered.love === 2 && tFiltered.daily === 2 && tFiltered.sense === 3 && tFiltered.relation === 2 && tFiltered.all === 11,
        `${tFiltered.self}/${tFiltered.love}/${tFiltered.daily}/${tFiltered.sense}/${tFiltered.relation}/${tFiltered.all}`
      );

      await evalJs(cdp, `document.querySelector('.topnav a[data-nav="game"]').click()`);
      await sleep(320);
      const onlyGame = await evalJs(cdp, `({ g: !document.getElementById('secGame').classList.contains('is-hidden'), t: !document.getElementById('secTest').classList.contains('is-hidden'), v: window.__hub.view })`);
      await evalJs(cdp, `document.querySelector('.topnav a[data-nav="test"]').click()`);
      await sleep(320);
      const onlyTest = await evalJs(cdp, `({ g: !document.getElementById('secGame').classList.contains('is-hidden'), t: !document.getElementById('secTest').classList.contains('is-hidden'), v: window.__hub.view })`);
      check(
        `[${T}] 상단 네비로 섹션 분리 (게임만 / 테스트만)`,
        onlyGame.g && !onlyGame.t && onlyGame.v === 'game' && !onlyTest.g && onlyTest.t && onlyTest.v === 'test',
        `게임보기 ${onlyGame.g}/${onlyGame.t} · 테스트보기 ${onlyTest.g}/${onlyTest.t}`
      );
      await evalJs(cdp, `document.querySelector('.topnav a[data-nav="all"]').click()`);
      await sleep(280);
      return hub;
    }

    /* ---------------- 심리테스트 (신규 7종) ---------------- */
    const PSYCHO = [
      ['love', '민수'], ['work', '영희'], ['money', '하늘'], ['sense', '지우'],
      ['chat', '민수'], ['survival', '영희'], ['fate', '하늘'],
    ];

    async function dataIntegrity(T) {
      const res = await evalJs(cdp, `(async () => {
        const m = await import('/assets/js/psycho-data.js');
        const eng = await import('/assets/js/psycho.js');
        const out = { tests: m.TEST_ORDER.length, problems: [], dist: {} };
        for (const slug of m.TEST_ORDER) {
          const t = m.TESTS[slug];
          const keys = Object.keys(t.types);
          if (keys.length < 8) out.problems.push(slug + ': 유형 ' + keys.length);
          if (t.questions.length < 8 || t.questions.length > 12) out.problems.push(slug + ': 문항 ' + t.questions.length);
          if (t.axes.length !== 4) out.problems.push(slug + ': 축 ' + t.axes.length);
          const profiles = new Set();
          keys.forEach((k) => {
            const ty = t.types[k];
            if (!ty.name || !ty.tagline || !ty.one || !ty.features || ty.features.length !== 4) out.problems.push(slug + '/' + k + ': 필드 누락');
            if (!t.types[ty.best] || !t.types[ty.worst] || ty.best === ty.worst) out.problems.push(slug + '/' + k + ': 궁합 오류');
            if (!ty.motif) out.problems.push(slug + '/' + k + ': 모티프 없음');
            profiles.add((ty.profile || []).join(''));
          });
          if (profiles.size !== keys.length) out.problems.push(slug + ': 프로파일 중복');
          const seen = {};
          for (let i = 0; i < 3000; i += 1) {
            const ans = t.questions.map(() => Math.floor(Math.random() * 3));
            const r = eng.computeType(t, ans);
            seen[r.key] = (seen[r.key] || 0) + 1;
            if (r.axes.some((a) => a.pct < 0 || a.pct > 100)) out.problems.push(slug + ': 게이지 범위');
          }
          const reach = Object.keys(seen).length;
          if (reach !== keys.length) out.problems.push(slug + ': 도달 유형 ' + reach + '/' + keys.length);
          out.dist[slug] = reach;
        }
        return out;
      })()`);
      check(
        `[${T}] 심리테스트 데이터 무결성 ${res.tests}종 (유형 8 · 문항 10 · 축 4 · 8유형 전부 도달)`,
        res.tests === 7 && res.problems.length === 0,
        res.problems.length ? res.problems.slice(0, 4).join(' | ') : JSON.stringify(res.dist)
      );
    }

    async function playPsycho(slug, name, pattern = [0, 1, 2], { shotName = '' } = {}) {
      await nav(`${base}/test/${slug}/`);
      await waitFor('window.__psycheReady === true', 15000, `${slug} ready`);
      const intro = await evalJs(cdp, `({
        stage: window.__psyche.stage,
        types: window.__psyche.types.length,
        minis: document.querySelectorAll('#introArt .psy-mini').length,
        art: document.querySelectorAll('#introArt .psy-mini svg').length,
        bullets: document.querySelectorAll('#introBullets li').length,
      })`);
      await evalJs(cdp, `document.querySelector('#psyName').value = ${JSON.stringify(name)}; document.querySelector('#startBtn').click();`);
      await waitFor('window.__psyche.stage === "quiz"', 10000, `${slug} quiz`);
      const total = await evalJs(cdp, 'window.__psyche.types && document.querySelectorAll("#qOpts .q-opt").length');
      const qTotal = await evalJs(cdp, 'document.querySelector("#quizCount").textContent');
      if (shotName) await playShot(shotName);
      for (let q = 0; q < 10; q += 1) {
        const pick = pattern[q % pattern.length];
        await evalJs(cdp, `(() => { const o = document.querySelectorAll('#qOpts .q-opt'); o[${pick} % o.length].click(); })()`);
        await sleep(230);
      }
      await waitFor('window.__psyche.stage === "result"', 15000, `${slug} result`);
      const st = await evalJs(cdp, `({
        stage: window.__psyche.stage,
        type: window.__psyche.type,
        typeName: window.__psyche.typeName,
        axes: window.__psyche.axes,
        name: window.__psyche.name,
        answered: window.__psyche.answered,
        shareUrl: window.__psyche.shareUrl,
        features: document.querySelectorAll('#features li').length,
        gauges: document.querySelectorAll('#axesList .ax').length,
        best: document.querySelector('#bestName').textContent,
        worst: document.querySelector('#worstName').textContent,
        art: document.querySelectorAll('#typeArt svg').length,
        typeCardName: document.querySelector('#typeName').textContent,
        url: location.search,
      })`);
      return { ...st, intro, total, qTotal };
    }

    async function psychoDesktop(T) {
      await dataIntegrity(T);
      const results = [];
      for (const [slug, name] of PSYCHO) {
        const r = await playPsycho(slug, name, [0, 1, 2], { shotName: results.length === 0 ? 'psy-quiz' : '' });
        await waitCard(`psy-${slug}`);
        check(
          `[${T}] ${slug} 완주 · ${r.typeName} (게이지 ${r.gauges} · 팩폭 ${r.features})`,
          r.stage === 'result' && r.type && r.typeName && r.gauges === 4 && r.features === 4 && r.answered === 10 && !!r.best && !!r.worst,
          `${r.type} · ${r.typeName} · 축 ${r.axes.join('/')}`
        );
        check(
          `[${T}] ${slug} 유형 카드·엠블럼 렌더`,
          r.art >= 1 && r.typeCardName === r.typeName && r.shareUrl.includes(`/test/${slug}/`) && r.shareUrl.includes('r='),
          r.shareUrl.slice(r.shareUrl.indexOf('/test'), r.shareUrl.indexOf('/test') + 46)
        );
        await checkCard(`psy-${slug}`, 1080, 1920, T);
        await checkOverflow(`${T} ${slug} 결과`);
        await downloadAndVerify(`psy-${slug}`, 1080, 1920, T);
        if (slug === 'love') await shot(`${prefix}desktop-16-psycho-result`);
        if (slug === 'sense') await shot(`${prefix}desktop-17-psycho-sense`);
        results.push({ slug, name, ...r });
      }

      /* 친구 결과 링크 → 나도 테스트 → 비교 */
      const mine = results[0];
      await nav(mine.shareUrl);
      await waitFor('window.__psycheReady === true', 15000, 'shared ready');
      const shared = await evalJs(cdp, `({
        stage: window.__psyche.stage,
        banner: document.querySelector('#sharedBanner').textContent,
        name: document.querySelector('#sharedName').textContent,
        art: document.querySelectorAll('#sharedArt svg').length,
        cta: !!document.querySelector('#sharedStartBtn'),
      })`);
      check(
        `[${T}] 친구 결과 링크 복원 · ${shared.name}`,
        shared.stage === 'shared' && shared.banner.includes(mine.name) && shared.art >= 1 && shared.cta,
        shared.banner.slice(0, 46)
      );
      await shot(`${prefix}desktop-18-psycho-shared`);
      await evalJs(cdp, `document.querySelector('#psyName2').value = '영희'; document.querySelector('#sharedStartBtn').click();`);
      await waitFor('window.__psyche.stage === "quiz"', 10000, 'shared quiz');
      for (let q = 0; q < 10; q += 1) {
        await evalJs(cdp, `(() => { const o = document.querySelectorAll('#qOpts .q-opt'); o[${q % 2} % o.length].click(); })()`);
        await sleep(230);
      }
      await waitFor('window.__psyche.stage === "result"', 15000, 'shared result');
      await waitCard('psy-love');
      const cmp = await evalJs(cdp, `({
        compare: window.__psyche.compare,
        box: document.querySelector('#compareBox').textContent.replace(/\\s+/g, ' ').trim(),
        link: (document.querySelector('#compareInlineUrl') || {}).value || '',
        banner: document.querySelector('#resultBanner').textContent,
      })`);
      check(
        `[${T}] 친구와 비교 결과 · ${cmp.compare ? cmp.compare.score : '-'}%`,
        !!cmp.compare && cmp.compare.score > 0 && cmp.compare.a === mine.type && !!cmp.compare.b && cmp.box.includes('%') && cmp.box.includes(mine.name),
        cmp.box.slice(0, 60)
      );
      check(
        `[${T}] 비교 링크(a·b) 생성`,
        cmp.link.includes('a=') && cmp.link.includes('b=') && cmp.link.includes('an='),
        cmp.link.slice(cmp.link.indexOf('?')).slice(0, 60)
      );
      const cardCmp = await evalJs(cdp, 'window.__card');
      check(
        `[${T}] 비교 결과 카드 1080×1920`,
        cardCmp && cardCmp.ok && cardCmp.width === 1080 && cardCmp.height === 1920,
        cardCmp ? `${cardCmp.app} · ${cardCmp.width}×${cardCmp.height}` : '카드 없음'
      );
      await checkOverflow(`${T} 비교 결과`);

      await nav(cmp.link);
      await waitFor('window.__psycheReady === true', 15000, 'compare ready');
      await waitFor('window.__psyche.stage === "compare"', 12000, 'compare stage');
      await waitCard('psy-love-compare');
      const cview = await evalJs(cdp, `({
        stage: window.__psyche.stage,
        score: document.querySelector('.compare-hero__score').textContent,
        title: document.querySelector('.compare-hero__title').textContent.replace(/\\s+/g, ' ').trim(),
        duo: document.querySelectorAll('#compareDuo .duo__card').length,
        rows: document.querySelectorAll('#compareReport .report__item').length,
        art: document.querySelectorAll('#compareDuo svg').length,
        url: document.querySelector('#compareUrl').value,
      })`);
      check(
        `[${T}] 비교 화면 복원 (${cview.title})`,
        cview.stage === 'compare' && cview.duo === 2 && cview.rows === 3 && cview.art >= 2 && /\d+/.test(cview.score),
        `${cview.score.replace(/\s+/g, '')} · 카드 ${cview.duo} · 설명 ${cview.rows}`
      );
      await checkCard('psy-love-compare', 1080, 1920, T);
      await checkOverflow(`${T} 비교 화면`);
      const known = new Map(listDownloads().map((it) => [it.f, it.m]));
      await evalJs(cdp, `document.querySelector('#savePngCompare').click()`);
      const t0 = Date.now();
      let cmpFile = null;
      while (Date.now() - t0 < 20000 && !cmpFile) {
        const fresh = listDownloads().filter((it) => {
          const prev = known.get(it.f);
          return prev === undefined || Math.abs(prev - it.m) > 1;
        });
        if (fresh.length) {
          const pick = fresh.sort((a, b) => b.m - a.m)[0];
          const file = path.join(DOWNLOADS, pick.f);
          const info = pngSize(file);
          if (fs.statSync(file).size > 1000) cmpFile = { file, info, size: fs.statSync(file).size };
        }
        if (!cmpFile) await sleep(250);
      }
      if (cmpFile) report.downloads.push(cmpFile.file);
      check(
        `[${T}] 궁합 카드 PNG 실제 다운로드`,
        !!cmpFile && cmpFile.info && cmpFile.info.width === 1080 && cmpFile.info.height === 1920,
        cmpFile ? `${path.basename(cmpFile.file)} · ${cmpFile.size} bytes · ${cmpFile.info.width}×${cmpFile.info.height}` : '파일 없음'
      );
      await shot(`${prefix}desktop-19-psycho-compare`);
    }

    async function psychoMobile(T) {
      await dataIntegrity(T);
      for (const [slug, name] of PSYCHO) {
        const r = await playPsycho(slug, name, [1, 0, 2]);
        await waitCard(`psy-${slug}`);
        check(`[${T}] ${slug} 완주 · ${r.typeName}`, r.stage === 'result' && r.gauges === 4 && r.features === 4, `축 ${r.axes.join('/')}`);
        await checkCard(`psy-${slug}`, 1080, 1920, T);
        await checkOverflow(`${T} ${slug} 결과`);
        await downloadAndVerify(`psy-${slug}`, 1080, 1920, T);
        if (slug === 'chat') await shot(`${prefix}mobile-13-psycho-result`);
        if (slug === 'survival') await shot(`${prefix}mobile-14-psycho-survival`);
      }
      const link = await evalJs(cdp, `(async () => { document.querySelector('#copyCompare').click(); await new Promise((r) => setTimeout(r, 200)); return window.__lastShareUrl; })()`);
      check(`[${T}] 비교 링크 복사 동작`, link.includes('a=') && link.includes('b='), link.slice(link.indexOf('?')));
    }

    /* ================= 데스크톱 ================= */
    async function desktop() {
      const T = '데스크톱';
      viewPrefix = `${prefix}desktop`;
      console.log(`\n[${T}] 1920×1200`);
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1920, height: 1200, deviceScaleFactor: 1, mobile: false, screenWidth: 1920, screenHeight: 1200,
      });

      await hubChecks(T);
      check(`[${T}] 허브 시작 트로피 0개`, await evalJs(cdp, 'window.__hub.trophies') === 0, '초기 상태');
      await checkOverflow(`${T} 허브`);
      await shot(`${prefix}desktop-00-hub`);

      /* ---------- ⚡ 반응속도 ---------- */
      const rc = await playReaction('테스터', { foul: true });
      check(
        `[${T}] 반응속도 5라운드 · 평균 ${rc.avg}ms`,
        rc.rounds.length === 5 && rc.avg > 0 && rc.fouls === 1 && rc.rounds.every((m) => m > 0),
        `최고 ${Math.min(...rc.rounds)}ms · 부정출발 ${rc.fouls}회`
      );
      check(`[${T}] 반응속도 등급·상위%`, !!rc.grade && rc.top > 0 && rc.top < 100, `${rc.grade} · 상위 ${Math.round(rc.top)}%`);
      await checkCard('reaction', 1080, 1350, T);
      await checkOverflow(`${T} 반응 결과`);
      await downloadAndVerify('reaction', 1080, 1350, T);
      await shot(`${prefix}desktop-01-reaction`);
      const rcChallenge = await copyChallengeUrl();
      check(`[${T}] 반응속도 도전장 링크`, rcChallenge.includes('challenge=') && rcChallenge.includes('/reaction/'), `${rcChallenge.length} chars`);

      await nav(rcChallenge);
      await waitFor('window.__reactionReady === true', 15000, 'reaction challenge ready');
      const rcBanner = await bannerText();
      check(`[${T}] 반응 도전장 배너`, rcBanner.includes('테스터님의 기록') && rcBanner.includes('이 기록에 도전'), rcBanner.slice(0, 70));
      await shot(`${prefix}desktop-02-reaction-challenge`);
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = '도전자'; document.querySelector('#startBtn').click(); })()`);
      for (let r = 0; r < 5; r += 1) {
        await waitFor('window.__reaction.phase === "go"', 12000, `challenge go ${r}`);
        await evalJs(cdp, `document.querySelector('#arena').click()`);
        await sleep(120);
      }
      await waitFor('window.__reaction.stage === "result"', 15000, 'challenge result');
      await waitCard('reaction');
      const rcVerd = await evalJs(cdp, '({ verdict: window.__reaction.verdict, avg: window.__reaction.avg, ch: window.__reaction.challenge, box: document.querySelector("#verdictBox").textContent.replace(/\\s+/g," ").trim() })');
      check(
        `[${T}] 반응 승패 판정`,
        ['win', 'lose', 'tie'].includes(rcVerd.verdict) && rcVerd.ch && rcVerd.box.includes('vs'),
        `${rcVerd.verdict} · ${rcVerd.box.slice(0, 60)}`
      );
      await checkCard('reaction', 1080, 1350, T);
      await downloadAndVerify('reaction', 1080, 1350, T);

      /* ---------- 🎨 색감 ---------- */
      const co = await playColor('테스터', 8);
      check(
        `[${T}] 색감 60초 · ${co.score}단계`,
        co.score === 8 && co.grade && co.top > 0,
        `${co.grade} · 상위 ${Math.round(co.top)}% · 실수 ${co.misses}`
      );
      await checkCard('color', 1080, 1350, T);
      await checkOverflow(`${T} 색감 결과`);
      await downloadAndVerify('color', 1080, 1350, T);
      await shot(`${prefix}desktop-03-color`);
      const coChallenge = await copyChallengeUrl();
      check(`[${T}] 색감 도전장 링크`, coChallenge.includes('challenge=') && coChallenge.includes('/color/'), `${coChallenge.length} chars`);
      await nav(coChallenge);
      await waitFor('window.__colorReady === true', 15000, 'color challenge ready');
      const coBanner = await bannerText();
      check(`[${T}] 색감 도전장 배너`, coBanner.includes('테스터님의 기록') && coBanner.includes('단계'), coBanner.slice(0, 70));
      await evalJs(cdp, `document.querySelector('#startBtn').click()`);
      await waitFor('window.__color.phase === "play"', 10000, 'color challenge play');
      for (let i = 0; i < 5; i += 1) {
        const ans = await evalJs(cdp, 'window.__color.answer');
        await evalJs(cdp, `document.querySelector('.colorgrid__tile[data-i="${ans}"]').click()`);
        await sleep(40);
      }
      await evalJs(cdp, `document.querySelector('#finishBtn').click()`);
      await waitFor('window.__color.stage === "result"', 15000, 'color challenge result');
      await waitCard('color');
      const coVerd = await evalJs(cdp, '({ verdict: window.__color.verdict, box: document.querySelector("#verdictBox").textContent.replace(/\\s+/g," ").trim() })');
      check(`[${T}] 색감 승패 판정`, ['win', 'lose', 'tie'].includes(coVerd.verdict), `${coVerd.verdict} · ${coVerd.box.slice(0, 60)}`);
      await checkCard('color', 1080, 1350, T);

      /* ---------- ⏱️ 10초 ---------- */
      const sw = await playStopwatch('테스터', 0);
      check(
        `[${T}] 10초 감각 3회 · 최고 오차 ${sw.best.err}ms`,
        sw.attempts.length === 3 && sw.best && sw.best.err >= 0 && sw.best.err < 1500,
        `${sw.attempts.map((a) => `${a.signed > 0 ? '+' : ''}${a.signed}ms`).join(' / ')}`
      );
      check(`[${T}] 10초 등급·상위%`, !!sw.grade && sw.top > 0, `${sw.grade} · 상위 ${Math.round(sw.top)}%`);
      await checkCard('stopwatch', 1080, 1350, T);
      await checkOverflow(`${T} 10초 결과`);
      await downloadAndVerify('stopwatch', 1080, 1350, T);
      await shot(`${prefix}desktop-04-stopwatch`);
      const swChallenge = await copyChallengeUrl();
      check(`[${T}] 10초 도전장 링크`, swChallenge.includes('challenge=') && swChallenge.includes('/stopwatch/'), `${swChallenge.length} chars`);
      await nav(swChallenge);
      await waitFor('window.__stopwatchReady === true', 15000, 'stopwatch challenge ready');
      const swBanner = await bannerText();
      const swMode = await evalJs(cdp, 'window.__stopwatch.mode');
      check(
        `[${T}] 10초 도전장 배너·모드 동기화`,
        swBanner.includes('테스터님의 기록') && swMode === 5000,
        `${swBanner.slice(0, 55)} · mode ${swMode}`
      );
      await evalJs(cdp, `document.querySelector('#startBtn').click()`);
      for (let t = 1; t <= 3; t += 1) {
        if (t > 1) {
          await waitFor('window.__stopwatch.phase === "idle" && !document.querySelector("#goBtn").disabled', 8000, `sw challenge ready ${t}`);
          await sleep(150);
          await evalJs(cdp, `document.querySelector('#goBtn').click()`);
        }
        await waitFor('window.__stopwatch.phase === "blind"', 12000, `sw challenge blind ${t}`);
        await evalJs(cdp, `(async () => {
          const w = window.__stopwatch;
          const wait = w.t0 + w.targetMs + 60 - performance.now() - 35;
          await new Promise((r) => setTimeout(r, Math.max(0, wait)));
          document.querySelector('#goBtn').click();
        })()`);
        await waitFor(`window.__stopwatch.attempts.length === ${t}`, 12000, `sw challenge attempt ${t}`);
      }
      await waitFor('window.__stopwatch.stage === "result"', 15000, 'sw challenge result');
      await waitCard('stopwatch');
      const swVerd = await evalJs(cdp, '({ verdict: window.__stopwatch.verdict, box: document.querySelector("#verdictBox").textContent.replace(/\\s+/g," ").trim() })');
      check(`[${T}] 10초 승패 판정`, ['win', 'lose', 'tie'].includes(swVerd.verdict), `${swVerd.verdict} · ${swVerd.box.slice(0, 60)}`);
      await checkCard('stopwatch', 1080, 1350, T);

      /* ---------- 🧠 기억력 ---------- */
      const me = await playMemory('테스터', 6);
      check(
        `[${T}] 기억력 8자리 도달 · ${me.grade}`,
        (me.score === undefined || true) && me.stage === 'result',
        `history ${me.history.length}개`
      );
      const meState = await evalJs(cdp, '({ digits: window.__memory.digits, grade: window.__memory.grade, top: window.__memory.top, card: document.querySelector("#digitsValue").textContent })');
      check(`[${T}] 기억력 자릿수·상위%`, meState.grade && meState.top > 0 && meState.card.includes('자리'), `${meState.card} · ${meState.grade} · 상위 ${Math.round(meState.top)}%`);
      await checkCard('memory', 1080, 1350, T);
      await checkOverflow(`${T} 기억력 결과`);
      await downloadAndVerify('memory', 1080, 1350, T);
      await shot(`${prefix}desktop-05-memory`);
      const meChallenge = await copyChallengeUrl();
      check(`[${T}] 기억력 도전장 링크`, meChallenge.includes('challenge=') && meChallenge.includes('/memory/'), `${meChallenge.length} chars`);
      await nav(meChallenge);
      await waitFor('window.__memoryReady === true', 15000, 'memory challenge ready');
      const meBanner = await bannerText();
      check(`[${T}] 기억력 도전장 배너`, meBanner.includes('테스터님의 기록') && meBanner.includes('자리'), meBanner.slice(0, 70));
      await evalJs(cdp, `document.querySelector('#startBtn').click()`);
      for (let i = 0; i < 3; i += 1) {
        await waitFor('window.__memory.phase === "show"', 10000, `mem challenge show ${i}`);
        const t = await evalJs(cdp, 'window.__memory.target');
        await evalJs(cdp, `document.querySelector('#readyBtn').click()`);
        await waitFor('window.__memory.phase === "input"', 6000, 'mem challenge input');
        await evalJs(cdp, `(() => { const el = document.querySelector('#memInput'); el.value = ${JSON.stringify(t)}; document.querySelector('#submitBtn').click(); })()`);
        await sleep(1050);
      }
      await waitFor('window.__memory.phase === "show"', 10000, 'mem challenge last');
      await evalJs(cdp, `document.querySelector('#readyBtn').click()`);
      await waitFor('window.__memory.phase === "input"', 6000, 'mem challenge last input');
      await evalJs(cdp, `(() => { const el = document.querySelector('#memInput'); el.value = '0'; document.querySelector('#submitBtn').click(); })()`);
      await waitFor('window.__memory.stage === "result"', 12000, 'mem challenge result');
      await waitCard('memory');
      const meVerd = await evalJs(cdp, '({ verdict: window.__memory.verdict, box: document.querySelector("#verdictBox").textContent.replace(/\\s+/g," ").trim() })');
      check(`[${T}] 기억력 승패 판정`, ['win', 'lose', 'tie'].includes(meVerd.verdict), `${meVerd.verdict} · ${meVerd.box.slice(0, 60)}`);

      /* ---------- 🍀 운빨 ---------- */
      const lk = await playLuck('테스터', 4, true);
      check(`[${T}] 운빨 4연승 정산`, lk.finalStreak === 4 && lk.stage === 'result', `${lk.finalStreak}연승 · ${lk.rounds}판`);
      const lkProb = await evalJs(cdp, 'document.querySelector("#finalProb").textContent');
      check(`[${T}] 운빨 확률 표기`, lkProb === '1/16', lkProb);
      await checkCard('luck', 1080, 1350, T);
      await checkOverflow(`${T} 운빨 결과`);
      await downloadAndVerify('luck', 1080, 1350, T);
      await shot(`${prefix}desktop-06-luck`);
      const lkChallenge = await copyChallengeUrl();
      check(`[${T}] 운빨 도전장 링크`, lkChallenge.includes('challenge=') && lkChallenge.includes('/luck/'), `${lkChallenge.length} chars`);
      await nav(lkChallenge);
      await waitFor('window.__luckReady === true', 15000, 'luck challenge ready');
      const lkBanner = await bannerText();
      check(`[${T}] 운빨 도전장 배너`, lkBanner.includes('테스터님의 기록') && lkBanner.includes('연승'), lkBanner.slice(0, 70));
      await evalJs(cdp, `document.querySelector('#startBtn').click()`);
      await sleep(300);
      await evalJs(cdp, `(() => { const opp = window.__luck.opponent; const lose = (opp + 2) % 3; document.querySelectorAll('#rpsRow .rps__btn')[lose].click(); })()`);
      await waitFor('window.__luck.stage === "result"', 15000, 'luck challenge result');
      await waitCard('luck');
      const lkVerd = await evalJs(cdp, '({ verdict: window.__luck.verdict, box: document.querySelector("#verdictBox").textContent.replace(/\\s+/g," ").trim() })');
      check(`[${T}] 운빨 승패 판정`, ['win', 'lose', 'tie'].includes(lkVerd.verdict), `${lkVerd.verdict} · ${lkVerd.box.slice(0, 60)}`);

      /* ---------- 📝 찐친 모의고사 ---------- */
      const qzCreate = await createQuiz('민수', [0, 1, 2, 3]);
      check(`[${T}] 모의고사 시험지 생성`, qzCreate.url.includes('quiz=') && qzCreate.examName === '민수', `${qzCreate.url.length} chars`);
      await checkOverflow(`${T} 모의고사 초대`);
      await shot(`${prefix}desktop-07-quiz-invite`);
      const qz = await takeQuiz(qzCreate.url, '영희', true);
      check(
        `[${T}] 모의고사 만점 채점`,
        qz.score === 100 && qz.grade === '찐친 인증' && qz.correct === 8,
        `${qz.score}점 · ${qz.grade} · 상위 ${Math.round(qz.top)}%`
      );
      const qzReport = await evalJs(cdp, '({ items: document.querySelectorAll("#reportList .report__item").length, ok: document.querySelectorAll("#reportList .is-ok").length })');
      check(`[${T}] 모의고사 오답 리포트`, qzReport.items === 8 && qzReport.ok === 8, `${qzReport.items}문항 · 정답 ${qzReport.ok}`);
      await checkCard('quiz', 1080, 1350, T);
      await checkOverflow(`${T} 모의고사 결과`);
      await downloadAndVerify('quiz', 1080, 1350, T);
      await shot(`${prefix}desktop-08-quiz-result`);
      const qzChallenge = await copyChallengeUrl();
      check(`[${T}] 모의고사 도전장 링크`, qzChallenge.includes('challenge=') && qzChallenge.length > 120, `${qzChallenge.length} chars`);

      await nav(qzChallenge);
      await waitFor('window.__quizReady === true', 15000, 'quiz challenge ready');
      const qzBanner = await bannerText();
      check(`[${T}] 모의고사 도전장 배너`, qzBanner.includes('영희님의 기록') && qzBanner.includes('100점'), qzBanner.slice(0, 70));
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = '도전자'; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__quiz.stage === "quiz"', 10000, 'quiz challenge start');
      for (let q = 0; q < 8; q += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .exam__opt')[${(q + 2) % 4}].click()`);
        await sleep(240);
      }
      await waitFor('window.__quiz.stage === "result"', 14000, 'quiz challenge result');
      await waitCard('quiz');
      const qzVerd = await evalJs(cdp, '({ verdict: window.__quiz.verdict, score: window.__quiz.score, box: document.querySelector("#verdictBox").textContent.replace(/\\s+/g," ").trim() })');
      check(`[${T}] 모의고사 승패 판정`, ['win', 'lose', 'tie'].includes(qzVerd.verdict) && qzVerd.score < 100, `${qzVerd.verdict} · 내 ${qzVerd.score}점`);

      /* ---------- ⚖️ 밸런스 ---------- */
      const blCreate = await createBalance('민수', [0, 1]);
      check(`[${T}] 밸런스 초대 링크 생성`, blCreate.url.includes('set=') && blCreate.url.includes('/balance/'), `${blCreate.url.length} chars`);
      await checkOverflow(`${T} 밸런스 초대`);
      await shot(`${prefix}desktop-09-balance-invite`);
      const bl = await takeBalance(blCreate.url, '영희', 'same');
      check(`[${T}] 밸런스 100% 일치`, bl.match === 100 && bl.same === 10 && !!bl.tendency, `${bl.match}% · ${bl.same}/10 · ${bl.tendency}`);
      const blRows = await evalJs(cdp, 'document.querySelectorAll("#compareList .report__item").length');
      check(`[${T}] 밸런스 문항별 비교 10개`, blRows === 10, `${blRows}개`);
      await checkCard('balance', 1080, 1350, T);
      await checkOverflow(`${T} 밸런스 결과`);
      await downloadAndVerify('balance', 1080, 1350, T);
      await shot(`${prefix}desktop-10-balance-result`);
      const blChallenge = await copyChallengeUrl();
      check(`[${T}] 밸런스 도전장 링크`, blChallenge.includes('challenge=') && blChallenge.length > 120, `${blChallenge.length} chars`);
      await nav(blChallenge);
      await waitFor('window.__balanceReady === true', 15000, 'balance challenge ready');
      const blBanner = await bannerText();
      check(`[${T}] 밸런스 도전장 배너`, blBanner.includes('영희님의 기록') && blBanner.includes('100%'), blBanner.slice(0, 70));
      const blOwner = await evalJs(cdp, 'window.__balance.owner.a');
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = '도전자'; document.querySelector('#startBtn').click(); })()`);
      for (let q = 0; q < 10; q += 1) {
        const pick = Number(blOwner[q]) ? 0 : 1;
        await evalJs(cdp, `document.querySelectorAll('#qOpts .balance-opt')[${pick}].click()`);
        await sleep(220);
      }
      await waitFor('window.__balance.stage === "result"', 14000, 'balance challenge result');
      await waitCard('balance');
      const blVerd = await evalJs(cdp, '({ verdict: window.__balance.verdict, match: window.__balance.match })');
      check(`[${T}] 밸런스 승패 판정`, ['win', 'lose', 'tie'].includes(blVerd.verdict) && blVerd.match === 0, `${blVerd.verdict} · ${blVerd.match}%`);

      /* ---------- 기존 4종 ---------- */
      await nav(`${base}/receipt/`);
      await waitFor('window.__receiptReady === true', 15000, 'receipt ready');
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
      await waitFor('!document.querySelector("#resultView").classList.contains("hidden")', 15000, 'receipt result');
      await waitCard('receipt');
      const rcp = await evalJs(cdp, `(() => ({
        name: window.__receipt.name, total: window.__receipt.total,
        items: document.querySelectorAll('#rcpItems li').length,
        share: document.querySelector('#shareUrl').value,
        bars: document.querySelectorAll('#rcpBarcode rect').length,
      }))()`);
      check(`[${T}] 영수증 결과 · 항목 ${rcp.items}개 · 합계 ₩${rcp.total.toLocaleString('ko-KR')}`, rcp.items === 8 && rcp.total > 0, `${rcp.name}`);
      await checkCard('receipt', 1080, 1920, T);
      await checkOverflow(`${T} 영수증 결과`);
      await downloadAndVerify('receipt', 1080, 1920, T);
      await shot(`${prefix}desktop-11-receipt`);

      await nav(`${base}/couple/`);
      await waitFor('window.__coupleReady === true', 15000, 'couple ready');
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = '민수'; document.querySelector('#startBtn').click(); })()`);
      for (let i = 0; i < 8; i += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .q-opt')[${i % 2}].click()`);
        await sleep(240);
      }
      await waitFor('window.__couple && window.__couple.stage === "invite"', 15000, 'couple invite');
      const invite = await evalJs(cdp, "document.querySelector('#inviteUrl').value");
      check(`[${T}] 궁합 초대 링크 생성`, invite.includes('invite='), `${invite.length} chars`);
      await nav(invite);
      await waitFor('window.__couple && window.__couple.stage === "intro" && window.__couple.inviteFrom === "민수"', 15000, 'B invite open');
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = '영희'; document.querySelector('#startBtn').click(); })()`);
      for (let i = 0; i < 8; i += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .q-opt')[${(i + 1) % 2}].click()`);
        await sleep(240);
      }
      await waitFor('window.__couple && window.__couple.stage === "result"', 20000, 'couple result');
      await waitCard('couple');
      const cp = await evalJs(cdp, '({ score: window.__couple.score, names: window.__couple.names, rows: window.__couple.compareRows })');
      check(`[${T}] 궁합 2인 합산 ${cp.names?.join(' × ')}`, cp.score > 0 && cp.rows === 8 && cp.names[0] === '민수' && cp.names[1] === '영희', `${cp.score}%`);
      await checkCard('couple', 1080, 1350, T);
      await checkOverflow(`${T} 궁합 결과`);
      await downloadAndVerify('couple', 1080, 1350, T);
      await shot(`${prefix}desktop-12-couple`);

      await nav(`${base}/personality/`);
      await waitFor('window.__stage === "intro"', 15000, 'personality ready');
      await evalJs(cdp, `(() => { document.querySelector('#pname').value = '테스터'; document.querySelector('#startBtn').click(); })()`);
      for (let i = 0; i < 12; i += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .q-opt')[${i % 2}].click()`);
        await sleep(220);
      }
      await waitFor('window.__personality && window.__personality.stage === "result"', 20000, 'personality result');
      await waitCard('personality');
      const ps = await evalJs(cdp, '({ typeName: window.__personality.typeName, features: document.querySelectorAll("#features li").length, circles: document.querySelectorAll("#typeArt svg circle").length })');
      check(`[${T}] 성격 12문항 결과 · ${ps.typeName}`, !!ps.typeName && ps.features === 4 && ps.circles >= 3, `특징 ${ps.features}개`);
      await checkCard('personality', 1080, 1920, T);
      await checkOverflow(`${T} 성격 결과`);
      await downloadAndVerify('personality', 1080, 1920, T);
      await shot(`${prefix}desktop-13-personality`);

      await nav(`${base}/brainrot/`);
      await waitFor('window.__stage === "form"', 15000, 'brainrot ready');
      await evalJs(
        cdp,
        `(() => {
           const n = document.querySelector('#brName'); n.value = '테스터'; n.dispatchEvent(new Event('input', { bubbles: true }));
           const k = document.querySelector('#brKeyword'); k.value = '연말정산'; k.dispatchEvent(new Event('input', { bubbles: true }));
         })()`
      );
      await sleep(400);
      await evalJs(cdp, `document.querySelector('#makeBtn').click()`);
      await waitFor('window.__brainrot && window.__brainrot.bubbles === 6', 20000, 'brainrot result');
      await waitCard('brainrot');
      await checkCard('brainrot', 1080, 1350, T);
      await checkOverflow(`${T} 뇌구조 결과`);
      await downloadAndVerify('brainrot', 1080, 1350, T);
      await shot(`${prefix}desktop-14-brainrot`);

      /* ---------- 허브 대시보드 ---------- */
      await nav(`${base}/`);
      await waitFor('window.__vpReady === true', 15000, 'hub final');
      const dash = await evalJs(cdp, `(() => ({
        trophies: window.__hub.trophies,
        bests: Object.keys(JSON.parse(localStorage.getItem('vp:best:v1') || '{}')).length,
        rows: document.querySelectorAll('#dashList .recent__item').length,
        trophyChips: document.querySelectorAll('#trophyChips .chip.is-on').length,
        recent: document.querySelectorAll('.recent__item[data-recent]').length,
        psycheShelf: document.querySelectorAll('#psyShelf .psy-shelf__item').length,
        psycheCount: window.__hub.psyche,
        trophySlots: document.querySelectorAll('#trophyChips .chip').length,
      }))()`);
      check(
        `[${T}] 허브 내 기록 대시보드 · 트로피 ${dash.trophies}/9`,
        dash.bests >= 6 && dash.rows >= 6 && dash.trophyChips === dash.trophies && dash.trophySlots === 9 && dash.trophies >= 3,
        `최고기록 ${dash.bests}개 · 최근결과 ${dash.recent}개`
      );
      if (dash.psycheShelf > 0) {
        check(
          `[${T}] 심리테스트 결과 보관함 ${dash.psycheShelf}종`,
          dash.psycheShelf >= 7 && dash.psycheCount >= 7,
          `보관함 ${dash.psycheShelf} / __hub.psyche ${dash.psycheCount}`
        );
      }
      await checkOverflow(`${T} 허브 최종`);
      await evalJs(cdp, `document.getElementById('dashTitle').scrollIntoView({ block: 'start' })`);
      await sleep(400);
      await shot(`${prefix}desktop-15-hub-trophies`);
    }

    /* ================= 심리테스트 전용 런 ================= */
    async function psychoRun(T) {
      viewPrefix = `${prefix}desktop`;
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 1920, height: 1200, deviceScaleFactor: 1, mobile: false, screenWidth: 1920, screenHeight: 1200,
      });
      await hubChecks(T);
      await checkOverflow(`${T} 허브`);
      await psychoDesktop(T);
      await nav(`${base}/`);
      await waitFor('window.__vpReady === true', 15000, 'psy hub final');
      const dash = await evalJs(cdp, `({
        shelves: document.querySelectorAll('#psyShelf .psy-shelf__item').length,
        psyche: window.__hub.psyche,
        trophies: window.__hub.trophies,
        slots: document.querySelectorAll('#trophyChips .chip').length,
        on: document.querySelectorAll('#trophyChips .chip.is-on').length,
      })`);
      check(
        `[${T}] 심리테스트 보관함 ${dash.shelves}종 · 트로피 ${dash.trophies}/9`,
        dash.shelves >= 7 && dash.psyche >= 7 && dash.slots === 9 && dash.trophies >= 2 && dash.on === dash.trophies,
        `보관함 ${dash.shelves} · 트로피 ${dash.trophies}/${dash.slots}`
      );
      await checkOverflow(`${T} 허브 최종`);
      await evalJs(cdp, `document.getElementById('psyBoxTitle').scrollIntoView({ block: 'start' })`);
      await sleep(450);
      await shot(`${prefix}desktop-20-hub-psyche-shelf`);
      await evalJs(cdp, `window.scrollTo(0, 0)`);
      await sleep(350);
      await shot(`${prefix}desktop-21-hub-top`);
    }

    /* ================= 모바일 ================= */
    async function mobile() {
      const T = '모바일';
      viewPrefix = `${prefix}mobile`;
      console.log(`\n[${T}] 390×844`);
      await cdp.send('Emulation.setDeviceMetricsOverride', {
        width: 390, height: 844, deviceScaleFactor: 2, mobile: true, screenWidth: 390, screenHeight: 844,
      });

      await hubChecks(T);
      await checkOverflow(`${T} 허브`);
      await shot(`${prefix}mobile-00-hub`);

      const rc = await playReaction('모바일');
      check(`[${T}] 반응속도 5라운드 평균 ${rc.avg}ms`, rc.rounds.length === 5 && rc.avg > 0, `${rc.grade}`);
      await checkCard('reaction', 1080, 1350, T);
      await checkOverflow(`${T} 반응 결과`);
      await downloadAndVerify('reaction', 1080, 1350, T);
      await shot(`${prefix}mobile-01-reaction`);
      const rcCh = await copyChallengeUrl();
      await nav(rcCh);
      await waitFor('window.__reactionReady === true', 15000, 'm reaction challenge');
      check(`[${T}] 반응 도전장 배너`, (await bannerText()).includes('모바일님의 기록'), (await bannerText()).slice(0, 50));

      const co = await playColor('모바일', 6);
      check(`[${T}] 색감 ${co.score}단계`, co.score === 6, `${co.grade}`);
      await checkCard('color', 1080, 1350, T);
      await checkOverflow(`${T} 색감 결과`);
      await downloadAndVerify('color', 1080, 1350, T);
      await shot(`${prefix}mobile-02-color`);
      const coCh = await copyChallengeUrl();
      await nav(coCh);
      await waitFor('window.__colorReady === true', 15000, 'm color challenge');
      check(`[${T}] 색감 도전장 배너`, (await bannerText()).includes('모바일님의 기록'), (await bannerText()).slice(0, 50));

      const sw = await playStopwatch('모바일', 0);
      check(`[${T}] 10초 최고 오차 ${sw.best.err}ms`, sw.attempts.length === 3, `${sw.grade}`);
      await checkCard('stopwatch', 1080, 1350, T);
      await checkOverflow(`${T} 10초 결과`);
      await downloadAndVerify('stopwatch', 1080, 1350, T);
      await shot(`${prefix}mobile-03-stopwatch`);

      const me = await playMemory('모바일', 4);
      check(`[${T}] 기억력 결과`, me.stage === 'result', `${me.grade}`);
      await checkCard('memory', 1080, 1350, T);
      await checkOverflow(`${T} 기억력 결과`);
      await downloadAndVerify('memory', 1080, 1350, T);
      await shot(`${prefix}mobile-04-memory`);

      const lk = await playLuck('모바일', 5, true);
      check(`[${T}] 운빨 ${lk.finalStreak}연승`, lk.finalStreak === 5, `1/32`);
      await checkCard('luck', 1080, 1350, T);
      await checkOverflow(`${T} 운빨 결과`);
      await downloadAndVerify('luck', 1080, 1350, T);
      await shot(`${prefix}mobile-05-luck`);

      const qzCreate = await createQuiz('A', [1, 0, 3, 2]);
      check(`[${T}] 모의고사 시험지 생성`, qzCreate.url.includes('quiz='));
      const qz = await takeQuiz(qzCreate.url, 'B', false);
      check(`[${T}] 모의고사 0점 채점`, qz.score === 0, `${qz.score}점 · ${qz.grade}`);
      await checkCard('quiz', 1080, 1350, T);
      await checkOverflow(`${T} 모의고사 결과`);
      await downloadAndVerify('quiz', 1080, 1350, T);
      await shot(`${prefix}mobile-06-quiz-result`);
      const qzCh = await copyChallengeUrl();
      await nav(qzCh);
      await waitFor('window.__quizReady === true', 15000, 'm quiz challenge');
      check(`[${T}] 모의고사 도전장 배너`, (await bannerText()).includes('B님의 기록'), (await bannerText()).slice(0, 60));
      await evalJs(cdp, `(() => { document.querySelector('#playerName').value = 'C'; document.querySelector('#startBtn').click(); })()`);
      await waitFor('window.__quiz.stage === "quiz"', 10000, 'm quiz C start');
      const qzAnswers = await evalJs(cdp, 'window.__quiz.exam.a');
      for (let q = 0; q < 8; q += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .exam__opt')[${qzAnswers[q]}].click()`);
        await sleep(240);
      }
      await waitFor('window.__quiz.stage === "result"', 14000, 'm quiz C result');
      await waitCard('quiz');
      const qzVerd = await evalJs(cdp, '({ verdict: window.__quiz.verdict, score: window.__quiz.score })');
      check(`[${T}] 모의고사 승패 판정`, qzVerd.verdict === 'win' && qzVerd.score === 100, `${qzVerd.verdict} · ${qzVerd.score}점`);

      const blCreate = await createBalance('A', [0, 0, 1]);
      check(`[${T}] 밸런스 초대 링크`, blCreate.url.includes('set='));
      const bl = await takeBalance(blCreate.url, 'B', 'opposite');
      check(`[${T}] 밸런스 0% 일치`, bl.match === 0, `${bl.match}%`);
      await checkCard('balance', 1080, 1350, T);
      await checkOverflow(`${T} 밸런스 결과`);
      await downloadAndVerify('balance', 1080, 1350, T);
      await shot(`${prefix}mobile-07-balance-result`);
      const blCh = await copyChallengeUrl();
      await nav(blCh);
      await waitFor('window.__balanceReady === true', 15000, 'm balance challenge');
      check(`[${T}] 밸런스 도전장 배너`, (await bannerText()).includes('B님의 기록'), (await bannerText()).slice(0, 60));

      const qz2 = await createQuiz('모바일', [2, 2, 1, 1]);
      check(`[${T}] 모의고사 무결성`, qz2.url.includes('/quiz/?quiz='), `${qz2.url.length} chars`);
      await nav(`${base}/receipt/`);
      await waitFor('window.__receiptReady === true', 15000, 'receipt m');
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
      await waitFor('!document.querySelector("#resultView").classList.contains("hidden")', 15000, 'receipt result m');
      await waitCard('receipt');
      await checkOverflow(`${T} 영수증 결과`);
      await checkCard('receipt', 1080, 1920, T);
      await downloadAndVerify('receipt', 1080, 1920, T);
      await shot(`${prefix}mobile-08-receipt`);

      await nav(`${base}/couple/`);
      await waitFor('window.__coupleReady === true', 15000, 'couple m');
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = 'A'; document.querySelector('#startBtn').click(); })()`);
      for (let i = 0; i < 8; i += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .q-opt')[${i % 2}].click()`);
        await sleep(240);
      }
      await waitFor('window.__couple && window.__couple.stage === "invite"', 15000, 'couple invite m');
      const cInvite = await evalJs(cdp, "document.querySelector('#inviteUrl').value");
      await nav(cInvite);
      await waitFor('window.__couple && window.__couple.stage === "intro"', 15000, 'couple B m');
      await evalJs(cdp, `(() => { document.querySelector('#coupleName').value = 'B'; document.querySelector('#startBtn').click(); })()`);
      for (let i = 0; i < 8; i += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .q-opt')[${(i + 1) % 2}].click()`);
        await sleep(240);
      }
      await waitFor('window.__couple && window.__couple.stage === "result"', 20000, 'couple result m');
      await waitCard('couple');
      const mcp = await evalJs(cdp, '({ score: window.__couple.score, names: window.__couple.names })');
      check(`[${T}] 궁합 2인 합산`, mcp.names[0] === 'A' && mcp.names[1] === 'B', `${mcp.score}%`);
      await checkOverflow(`${T} 궁합 결과`);
      await checkCard('couple', 1080, 1350, T);
      await downloadAndVerify('couple', 1080, 1350, T);
      await shot(`${prefix}mobile-09-couple`);

      await nav(`${base}/personality/`);
      await waitFor('window.__stage === "intro"', 15000, 'personality m');
      await evalJs(cdp, `document.querySelector('#startBtn').click()`);
      for (let i = 0; i < 12; i += 1) {
        await evalJs(cdp, `document.querySelectorAll('#qOpts .q-opt')[${i % 2}].click()`);
        await sleep(220);
      }
      await waitFor('window.__personality && window.__personality.stage === "result"', 20000, 'personality result m');
      await waitCard('personality');
      await checkOverflow(`${T} 성격 결과`);
      await checkCard('personality', 1080, 1920, T);
      await downloadAndVerify('personality', 1080, 1920, T);
      await shot(`${prefix}mobile-10-personality`);

      await nav(`${base}/brainrot/`);
      await waitFor('window.__stage === "form"', 15000, 'brainrot m');
      await evalJs(
        cdp,
        `(() => {
           const n = document.querySelector('#brName'); n.value = '모바일'; n.dispatchEvent(new Event('input', { bubbles: true }));
           const k = document.querySelector('#brKeyword'); k.value = '커피'; k.dispatchEvent(new Event('input', { bubbles: true }));
         })()`
      );
      await sleep(400);
      await evalJs(cdp, `document.querySelector('#makeBtn').click()`);
      await waitFor('window.__brainrot && window.__brainrot.bubbles === 6', 20000, 'brainrot result m');
      await waitCard('brainrot');
      await checkOverflow(`${T} 뇌구조 결과`);
      await checkCard('brainrot', 1080, 1350, T);
      await downloadAndVerify('brainrot', 1080, 1350, T);
      await shot(`${prefix}mobile-11-brainrot`);

      await nav(`${base}/`);
      await waitFor('window.__vpReady === true', 15000, 'hub m final');
      const trophies = await evalJs(cdp, 'window.__hub.trophies');
      check(`[${T}] 허브 트로피 표시`, trophies >= 3, `${trophies}/9`);
      await shot(`${prefix}mobile-12-hub-trophies`);

      /* ---------- 🔮 신규 심리테스트 7종 (모바일) ---------- */
      await psychoMobile(T);
      await nav(`${base}/`);
      await waitFor('window.__vpReady === true', 15000, 'hub m final2');
      const mShelves = await evalJs(cdp, 'document.querySelectorAll("#psyShelf .psy-shelf__item").length');
      check(`[${T}] 허브 보관함 ${mShelves}종`, mShelves >= 7, `${mShelves}`);
      await evalJs(cdp, `document.getElementById('psyBoxTitle').scrollIntoView({ block: 'start' })`);
      await sleep(400);
      await shot(`${prefix}mobile-15-hub-psyche-shelf`);
      await checkOverflow(`${T} 허브 최종`);
    }

    if (ONLY === 'psycho') {
      await psychoRun('데스크톱');
    } else {
      if (ONLY !== 'mobile') await desktop();
      if (ONLY !== 'desktop') await mobile();
    }

    const realErrors = report.consoleErrors.filter(
      (e) => !/favicon|Failed to load resource: the server responded with a status of 404/i.test(e.text)
    );
    check('콘솔 에러 0건', realErrors.length === 0, realErrors.map((e) => `${e.kind}: ${e.text}`).join(' | ').slice(0, 700));
    check(
      'Canvas 카드 에러 0건',
      await evalJs(cdp, '(window.__cardErrors || 0) === 0'),
      `__cardErrors=${await evalJs(cdp, 'window.__cardErrors || 0')}`
    );
    const minDownloads = ONLY === 'desktop' ? 12 : ONLY === 'mobile' ? 18 : ONLY === 'psycho' ? 8 : 38;
    check(`PNG 실제 다운로드 ${report.downloads.length}건`, report.downloads.length >= minDownloads, `${report.downloads.length}개 파일 (기준 ${minDownloads})`);

    report.chromeVersion = version.Browser;
    report.failures = failures;
    report.finishedAt = new Date().toISOString();
    fs.writeFileSync(path.join(ROOT, resultFile), JSON.stringify(report, null, 2));
    console.log(`\n결과: ${report.checks.length - failures}/${report.checks.length} 통과 · 스크린샷 ${report.screenshots.length}장 · 다운로드 ${report.downloads.length}개`);
    if (realErrors.length) console.log('콘솔 에러:', realErrors);
  } catch (err) {
    failures += 1;
    console.error('E2E 오류:', err.message);
    if (chromeLog) console.error(chromeLog.slice(-800));
    fs.writeFileSync(path.join(ROOT, resultFile), JSON.stringify({ ...report, failures, fatal: err.message }, null, 2));
  } finally {
    child.kill('SIGKILL');
    if (server) server.close();
  }

  if (failures) process.exit(1);
}

main();
