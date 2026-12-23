#!/usr/bin/env node
// Drives the real site in headless Chrome. Needs Node 22+ and Chrome, no packages. Usage is in SKILL.md.
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SELF = fileURLToPath(import.meta.url);
const SITE = path.resolve(path.dirname(SELF), '../../..');
const argv = process.argv.slice(2);
let run = 'default';
const at = argv.indexOf('--run');
if (at >= 0) run = argv.splice(at, 2)[1];
if (!/^[\w-]+$/.test(run || '')) die('--run needs a name made of letters, digits, - or _');
const TMP = path.join(os.tmpdir(), 'verify-joshbrading-' + run);
const STATE = path.join(TMP, 'state.json');
const [cmd, ...args] = argv;
const wait = ms => new Promise(r => setTimeout(r, ms));
function die(m) { console.error('ERROR ' + m); process.exit(1); }

// ---------- server and browser, one background process per run ----------
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
// GitHub Pages is case-sensitive and serves /cge for cge.html. Windows is not, so compare names exactly.
function resolve(url) {
  let p = decodeURIComponent(url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const exact = f => {
    let dir = SITE;
    for (const part of f.split('/').filter(Boolean)) {
      if (part.startsWith('.') || !fs.existsSync(dir) || !fs.statSync(dir).isDirectory() || !fs.readdirSync(dir).includes(part)) return null;
      dir = path.join(dir, part);
    }
    return fs.statSync(dir).isFile() ? dir : null;
  };
  return exact(p) || exact(p + '.html');
}
function chromePath() {
  const list = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'];
  return list.find(f => f && fs.existsSync(f)) || die('Chrome not found. Set CHROME to its path.');
}
async function daemon(evidence) {
  let chrome;
  const stop = async () => { chrome?.kill(); await wait(500); process.exit(0); };
  const srv = http.createServer((q, r) => {
    r.setHeader('X-Verify-Run', run);
    if (q.url === '/__stop' && q.method === 'POST') { r.end('stopping'); return void stop(); }
    const f = resolve(q.url);
    if (!f) { r.writeHead(404); return r.end('not found'); }
    const n = fs.statSync(f).size, h = { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Accept-Ranges': 'bytes', 'Cache-Control': 'no-store' };
    const m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
    const a = m ? +m[1] : 0, b = m && m[2] ? Math.min(+m[2], n - 1) : n - 1;
    if (m) h['Content-Range'] = `bytes ${a}-${b}/${n}`;
    r.writeHead(m ? 206 : 200, { ...h, 'Content-Length': b - a + 1 });
    fs.createReadStream(f, { start: a, end: b }).on('error', () => r.destroy()).pipe(r);
  });
  await new Promise(r => srv.listen(0, '127.0.0.1', r));
  const profile = path.join(TMP, 'profile');
  chrome = spawn(chromePath(), ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--window-size=1440,900', '--no-first-run', 'about:blank'], { stdio: 'ignore' });
  let port;
  for (let i = 0; i < 100 && !port; i++) { await wait(150); try { port = +fs.readFileSync(path.join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]; } catch {} }
  if (!port) { console.log('Chrome did not open a debug port'); return stop(); }
  let page;
  for (let i = 0; i < 40 && !page; i++) { page = (await targets(port)).find(t => t.type === 'page'); if (!page) await wait(100); }
  const s = { run, site: SITE, pid: process.pid, base: `http://localhost:${srv.address().port}`, chromePort: port, target: page.id, width: 1440, height: 900, evidence };
  fs.writeFileSync(STATE + '.tmp', JSON.stringify(s, null, 1)); fs.renameSync(STATE + '.tmp', STATE);
  setTimeout(stop, 30 * 60e3); // a forgotten run ends by itself
}
const targets = async port => (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const state = () => { try { return JSON.parse(fs.readFileSync(STATE, 'utf8')); } catch { return null; } };
const owned = async s => { try { return (await fetch(s.base + '/', { signal: AbortSignal.timeout(3000) })).headers.get('x-verify-run') === run; } catch { return false; } };

async function launch() {
  const old = state();
  if (old && await owned(old)) die(`run "${run}" is already up at ${old.base}. Use it, stop it, or pass --run <other-name>.`);
  fs.rmSync(TMP, { recursive: true, force: true }); fs.mkdirSync(TMP, { recursive: true });
  const evidence = process.env.VERIFY_EVIDENCE || path.join(path.dirname(SELF), 'evidence', new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '-' + run);
  fs.mkdirSync(evidence, { recursive: true });
  const log = fs.openSync(path.join(TMP, 'log.txt'), 'a');
  spawn(process.execPath, [SELF, '_daemon', evidence, '--run', run], { detached: true, windowsHide: true, stdio: ['ignore', log, log] }).unref();
  for (let i = 0; i < 120; i++) { await wait(200); const s = state(); if (s && await owned(s)) { console.log(`READY ${s.base}\nevidence ${s.evidence}`); return; } }
  die('not ready after 24s: ' + fs.readFileSync(path.join(TMP, 'log.txt'), 'utf8'));
}
async function doctor() {
  let bad = 0; const say = (ok, m) => { if (!ok) bad++; console.log((ok ? 'OK   ' : 'FAIL ') + m); };
  say(+process.versions.node.split('.')[0] >= 22, 'node ' + process.version);
  const s = state(); say(!!s, 'state file ' + STATE);
  if (s) {
    say(await owned(s), `server ${s.base} belongs to run "${run}"`);
    say(s.site === SITE, 'serves this checkout: ' + s.site);
    let same = false; try { same = await (await fetch(s.base + '/index.html')).text() === fs.readFileSync(path.join(SITE, 'index.html'), 'utf8'); } catch {}
    say(same, 'served index.html equals the file on disk');
    let t = []; try { t = await targets(s.chromePort); } catch {}
    say(t.some(x => x.id === s.target), `Chrome on debug port ${s.chromePort} has our tab`);
    say(fs.existsSync(s.evidence), 'evidence folder ' + s.evidence);
  }
  process.exitCode = bad ? 1 : 0;
}
async function stop() {
  const s = state();
  if (s && await owned(s)) {
    try { await (await fetch(s.base + '/__stop', { method: 'POST' })).text(); } catch {}
    for (let i = 0; i < 25 && await owned(s); i++) await wait(200);
    if (await owned(s)) die(`server still answers at ${s.base} (pid ${s.pid})`);
  }
  for (let i = 0; i < 20 && fs.existsSync(TMP); i++) { try { fs.rmSync(TMP, { recursive: true, force: true }); } catch { await wait(300); } }
  if (fs.existsSync(TMP)) die('could not remove ' + TMP);
  console.log('STOPPED ' + (s ? 'evidence kept in ' + s.evidence : 'nothing was running'));
}

// ---------- driving ----------
async function connect(url) {
  const ws = new WebSocket(url); await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(Error('cannot connect to the tab')); });
  let id = 0; const w = {};
  ws.onmessage = e => { const m = JSON.parse(e.data); if (w[m.id]) { const [ok, no] = w[m.id]; delete w[m.id]; m.error ? no(Error(m.error.message)) : ok(m.result); } };
  return { send: (method, params = {}) => new Promise((r, j) => { w[++id] = [r, j]; ws.send(JSON.stringify({ id, method, params })); }), close: () => ws.close() };
}
async function evalIn(c, expression) {
  const r = await c.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
  return r.result.value;
}
async function open() {
  const s = state(); if (!s || !await owned(s)) die(`run "${run}" is not up. Run launch first.`);
  const t = (await targets(s.chromePort)).find(x => x.id === s.target) || die('our tab is gone. Run stop, then launch.');
  const c = await connect(t.webSocketDebuggerUrl);
  const d = { s, c, ev: x => evalIn(c, x), close: c.close };
  d.size = async (width, height = 900) => {
    await c.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    s.width = width; s.height = height; fs.writeFileSync(STATE, JSON.stringify(s, null, 1)); await wait(150);
  };
  d.settle = async () => {
    for (let i = 0; i < 60; i++) { await wait(150); try { if (await d.ev("document.readyState==='complete'&&location.href!=='about:blank'")) break; } catch {} }
    await wait(200);
  };
  d.goto = async p => { await c.send('Page.navigate', { url: s.base + '/' + p.replace(/^\//, '') }); await d.settle(); };
  // Where the tab was sent, even when the other site shows an error page.
  d.url = async () => { const h = await c.send('Page.getNavigationHistory'); return h.entries[h.currentIndex].url; };
  d.path = async () => (await d.url()).replace(s.base, '');
  d.nodes = async () => (await c.send('Accessibility.getFullAXTree')).nodes.filter(n => !n.ignored && n.role && n.backendDOMNodeId)
    .map(n => ({ role: n.role.value, name: (n.name?.value || '').replace(/\s+/g, ' ').trim(), id: n.backendDOMNodeId }));
  // A real mouse click on the one element with this role and accessible name (exact, or its start).
  d.click = async (role, name) => {
    const all = (await d.nodes()).filter(n => n.role === role);
    let hit = all.filter(n => n.name === name); if (!hit.length) hit = all.filter(n => n.name.startsWith(name));
    if (!hit.length) throw Error(`no visible ${role} named "${name}"`);
    if (hit.length > 1) throw Error(`${hit.length} elements match ${role} "${name}"`);
    await c.send('DOM.scrollIntoViewIfNeeded', { backendNodeId: hit[0].id }); await wait(150);
    const q = (await c.send('DOM.getContentQuads', { backendNodeId: hit[0].id })).quads[0];
    const x = (q[0] + q[4]) / 2, y = (q[1] + q[5]) / 2;
    await c.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    for (const type of ['mousePressed', 'mouseReleased']) await c.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    await wait(300); await d.settle();
  };
  d.snap = async name => {
    const f = path.join(s.evidence, name);
    fs.writeFileSync(f + '.png', Buffer.from((await c.send('Page.captureScreenshot')).data, 'base64'));
    fs.writeFileSync(f + '.aria.txt', `${await d.url()}  ${s.width}x${s.height}\n` + (await d.nodes()).filter(n => n.name && !['StaticText', 'InlineTextBox'].includes(n.role)).map(n => `${n.role} "${n.name}"`).join('\n') + '\n');
    return f + '.png';
  };
  await c.send('Page.enable'); await c.send('Page.bringToFront'); await d.size(s.width, s.height);
  return d;
}

// ---------- journeys, one per file in features/ ----------
const NAV = [['Programming', '/index.html'], ['3D Work', '/art.html'], ['Links', '/links.html'], ['Contact', '/contact.html']];
const CARDS = [["Dillo's Dilemma", 'dillos-dilemma'], ['Custom Game Engine', 'cge'], ['Excitebike in C', 'excitebike'], ['Drop King', 'drop-king'], ['rtrnBOT', 'rtrnbot'],
  ['3D Game Engine', '3d-game-engine'], ['Plants Vs Zombies 68k', 'pvz'], ['2D Game Engine', '2d-game-engine']];
const VIDEOS = { 'dillos-dilemma': 6, excitebike: 1, pvz: 1, '2d-game-engine': 1, '3d-game-engine': 2, rtrnbot: 2 };
const EMBEDS = { cge: ['vJ92zvjNq-Y'], 'drop-king': ['sqRsdHZEHvI', 'qdJR4XWQBN8'] };
const ART = 17;
const SCREENS = [['small-phone', 360, 640], ['phone', 390, 844], ['phone-landscape', 844, 390], ['tablet', 820, 1180], ['tablet-landscape', 1180, 820], ['old-4x3', 1024, 768],
  ['laptop', 1440, 900], ['desktop', 1920, 1080], ['tall-monitor', 1080, 1920], ['ultrawide', 2560, 1080], ['ultrawide-large', 3440, 1440]];
// Just either side of each width where style.css changes the layout.
const EDGES = [767, 768, 1100, 1101, 1250, 1251, 1699, 1700, 1921].map(w => ['edge-' + w, w, 900]);
const sitePages = () => fs.readdirSync(SITE).filter(f => f.endsWith('.html') && !fs.readFileSync(path.join(SITE, f), 'utf8').includes('http-equiv="refresh"'));
// Runs in the page: content past the window edge, text blocks on top of each other, and text squeezed into a sliver.
const layoutProblems = `(()=>{const W=document.documentElement.clientWidth,out=[],say=e=>(e.textContent||e.getAttribute('src')||'').trim().slice(0,30);
const all=[...document.querySelectorAll('main,main *')].filter(e=>!(e.closest('pre')&&e.tagName!=='PRE')&&!e.closest('svg'));
for(const e of all){const r=e.getBoundingClientRect();if(r.width&&(r.right>W+1||r.left<-1)){out.push('off the edge: '+e.tagName+' '+say(e));break}}
if(document.documentElement.scrollWidth>W)out.push('page scrolls sideways');
const text=[...document.querySelectorAll('h1,h2,h3,p,li,.button,.card div,nav a,video,iframe,main img')].filter(e=>{const r=e.getBoundingClientRect();return r.width>1&&r.height>1&&!(e.tagName==='IMG'&&e.closest('.card'))});
const R=text.map(e=>e.getBoundingClientRect());
outer:for(let i=0;i<text.length;i++)for(let j=i+1;j<text.length;j++){if(text[i].contains(text[j])||text[j].contains(text[i]))continue;const a=R[i],b=R[j];
if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2){out.push('overlap: '+say(text[i])+' / '+say(text[j]));break outer}}
for(const e of text){const r=e.getBoundingClientRect(),s=say(e);if(s.length>12&&r.width<90&&/^(P|LI|H.)$/.test(e.tagName)){out.push('squeezed to '+Math.round(r.width)+'px: '+s);break}}
return out})()`;
const brokenImages = `(async()=>{for(const i of document.images){i.scrollIntoView();for(let n=0;n<40&&!(i.complete&&i.naturalWidth);n++)await new Promise(r=>setTimeout(r,50))}scrollTo(0,0);return [...document.images].filter(i=>!i.naturalWidth).map(i=>i.getAttribute('src'))})()`;

const journeys = {
  async projects(d, ok) {
    await d.size(1440);
    for (const [name, page] of CARDS) {
      await d.goto('');
      if (page === 'dillos-dilemma') { await d.snap('projects-home'); const b = await d.ev(brokenImages); ok(!b.length, 'home images load', b.join()); const n = await d.ev("document.querySelectorAll('.card').length"); ok(n === CARDS.length + 1, `home shows ${CARDS.length + 1} cards`, n); }
      await d.click('link', name);
      const p = await d.path(), h = await d.ev("document.querySelector('h1')?.textContent||''"), b = await d.ev(brokenImages);
      ok(p === `/${page}.html` && h && !b.length, `card "${name}" opens /${page}.html, with its heading and images`, `${p} "${h}" broken: ${b.join() || 'none'}`);
      if (page === 'dillos-dilemma') await d.snap('projects-opened');
    }
    await d.goto(''); await d.click('link', 'Plants Vs Stroggs');
    ok((await d.url()).startsWith('https://github.com/JoshBrading/Q2-Plants-Vs-Stroggs'), 'card "Plants Vs Stroggs" goes to its GitHub page', await d.url());
    await d.goto('3d-tower-defense'); ok(await d.ev("document.querySelector('h1')?.textContent") === '3D Tower Defense', '/3d-tower-defense opens by address');
  },
  async navigation(d, ok) {
    await d.size(1440);
    for (const [name, want] of NAV) { await d.goto('pvz'); await d.click('link', name); ok(await d.path() === want, `sidebar "${name}" opens ${want}`, await d.path()); }
    await d.goto('pvz'); await d.click('link', 'Josh Brading'); ok(await d.path() === '/index.html', 'the photo opens the home page', await d.path());
    await d.size(390, 844);
    for (const [name, want] of NAV) {
      await d.goto('pvz');
      const hidden = !(await d.nodes()).some(n => n.role === 'link' && n.name === name);
      await d.click('checkbox', 'Menu');
      if (name === 'Programming') await d.snap('navigation-menu-open');
      await d.click('link', name);
      ok(hidden && await d.path() === want, `phone: "${name}" is hidden until Menu, then opens ${want}`, `hidden first: ${hidden}, ${await d.path()}`);
    }
    await d.goto('pvz'); await d.click('checkbox', 'Menu'); await d.click('checkbox', 'Menu');
    ok(!(await d.nodes()).some(n => n.role === 'link' && n.name === 'Contact'), 'phone: a second press on Menu closes it');
    await d.size(1440);
    for (const old of ['programming', 'fiea']) { await d.goto(old); await wait(500); await d.settle(); ok(await d.path() === '/index.html', `old address /${old} lands on the home page`, await d.path()); }
    await d.snap('navigation-redirected');
  },
  async videos(d, ok) {
    await d.size(1440);
    for (const [page, count] of Object.entries(VIDEOS)) {
      await d.goto(page);
      const n = await d.ev("document.querySelectorAll('video').length"); ok(n === count, `${page} has ${count} video(s)`, n);
      for (let i = 0; i < n; i++) {
        const r = await d.ev(`(async()=>{const v=document.querySelectorAll('video')[${i}],w=ms=>new Promise(r=>setTimeout(r,ms));v.scrollIntoView({block:'center'});for(let k=0;k<30&&!(v.currentTime>0);k++)await w(200);const a=v.currentTime;await w(700);return{src:v.getAttribute('src'),a,b:v.currentTime,paused:v.paused,muted:v.muted,err:v.error?.message}})()`);
        ok(r.b !== r.a && !r.paused && r.muted && !r.err, `${r.src} plays by itself, muted`, JSON.stringify(r));
        if (!i) await d.snap('videos-' + page);
      }
    }
    for (const [page, ids] of Object.entries(EMBEDS)) {
      await d.goto(page);
      for (const [i, id] of ids.entries()) {
        await d.ev(`document.querySelector('iframe[src*="${id}"]')?.scrollIntoView({block:'center'})`);
        let r = 'no player frame';
        for (let k = 0; k < 15; k++) {
          await wait(1000);
          const t = (await targets(d.s.chromePort)).find(x => x.type === 'iframe' && x.url.includes('/embed/' + id)); if (!t) continue;
          const f = await connect(t.webSocketDebuggerUrl);
          try { r = await evalIn(f, `(()=>{const v=document.querySelector('video');return v?{t:v.currentTime,paused:v.paused,muted:v.muted}:'no video: '+document.body.innerText.slice(0,80)})()`); } catch (e) { r = e.message; } finally { f.close(); }
          if (r?.t > 0 && !r.paused) break;
        }
        ok(r?.t > 0 && !r.paused && r.muted, `YouTube ${id} on ${page} plays by itself, muted`, JSON.stringify(r));
        await d.snap(`videos-${page}-${i + 1}`);
      }
    }
  },
  async art(d, ok) {
    await d.size(1440); await d.goto(''); await d.click('link', '3D Work');
    const b = await d.ev(brokenImages), n = await d.ev("document.querySelectorAll('.gallery a').length");
    ok(n === ART && !b.length, `gallery shows ${ART} images`, `${n}, broken: ${b.join() || 'none'}`); await d.snap('art-gallery');
    const names = await d.ev("[...document.querySelectorAll('.gallery img')].map(i=>i.alt)");
    for (const name of names) {
      await d.goto('art'); const thumb = await d.ev(`[...document.querySelectorAll('.gallery img')].find(i=>i.alt===${JSON.stringify(name)}).width`);
      await d.click('link', name);
      const w = await d.ev('document.images[0]?.naturalWidth||0'); ok(/^\/img\/art-/.test(await d.path()) && w > thumb, `"${name}" opens the larger image`, `${await d.path()} ${w}px wide`);
    }
    await d.snap('art-full-image');
  },
  async links(d, ok) {
    await d.size(1440);
    await d.goto('links'); await d.snap('links-page');
    await d.click('link', 'Home Page'); ok(await d.path() === '/index.html', 'Links: "Home Page" opens the home page', await d.path());
    for (const page of ['links', 'contact', '']) for (const [name, want] of [['LinkedIn', 'www.linkedin.com'], ['GitHub', 'github.com']]) {
      await d.goto(page);
      const href = await d.ev(`[...document.querySelectorAll('main a')].find(a=>(a.getAttribute('aria-label')||a.textContent).startsWith('${name}')&&/joshbrading\\/$/i.test(a.href))?.href`);
      await d.click('link', name);
      ok(href && new URL(await d.url()).host === want, `${page || 'home'}: "${name}" goes to ${want}`, `${href} -> ${new URL(await d.url()).host}`);
    }
    await d.goto('contact'); await d.snap('contact-page');
    const m = await d.ev("[...document.querySelectorAll('main a')].find(a=>a.textContent.trim()==='Contact')?.getAttribute('href')");
    ok(/^mailto:[^@\s]+@[^@\s]+$/.test(m || ''), 'Contact button is an email link', m);
  },
  async layout(d, ok) {
    for (const page of sitePages()) {
      await d.goto(page); const bad = [];
      for (const [name, W, H] of [...SCREENS, ...EDGES]) {
        await d.size(W, H); const o = await d.ev(layoutProblems);
        if (o.length) { bad.push(`${name}: ${o.join('; ')}`); await d.snap(`layout-FAIL-${page.replace('.html', '')}-${name}`); }
      }
      ok(!bad.length, `${page} fits ${SCREENS.length} screens and ${EDGES.length} edge widths`, bad.join(' | '));
    }
    await d.goto('links');
    for (const [, W, H] of SCREENS) {
      if (H < 400) continue; // taller than the window there, so it scrolls
      await d.size(W, H);
      const g = await d.ev("(()=>{const a=document.querySelector('main').getBoundingClientRect(),e=document.documentElement;return[a.left,e.clientWidth-a.right,a.top,innerHeight-a.bottom].map(Math.round)})()");
      ok(Math.abs(g[0] - g[1]) <= 1 && Math.abs(g[2] - g[3]) <= 1, `links page is centered at ${W}x${H}`, 'left, right, top, bottom ' + g);
    }
    for (const [W, name] of [[390, 'phone'], [1440, 'laptop']]) { await d.size(W); await d.goto(''); await d.snap('layout-home-' + name); }
  },
};
async function check(names) {
  if (names[0] === 'all') names = Object.keys(journeys);
  if (!names.length || names.some(n => !journeys[n])) die('check needs: all, ' + Object.keys(journeys).join(', '));
  const d = await open(); let failed = 0;
  for (const n of names) {
    const lines = []; const t = Date.now();
    const ok = (pass, what, detail = '') => { if (!pass) failed++; const l = `${pass ? 'PASS' : 'FAIL'} ${n}: ${what}${detail !== '' ? '  [' + detail + ']' : ''}`; lines.push(l); console.log(l); };
    try { await journeys[n](d, ok); } catch (e) { ok(false, 'journey stopped: ' + e.message); try { await d.snap(n + '-stopped'); } catch {} }
    fs.writeFileSync(path.join(d.s.evidence, n + '.txt'), lines.join('\n') + '\n'); console.log(`     ${n} took ${Math.round((Date.now() - t) / 1000)}s`);
  }
  await d.size(1440); d.close(); console.log(`${failed ? 'FAILED ' + failed : 'ALL PASSED'}  evidence ${d.s.evidence}`); process.exitCode = failed ? 1 : 0;
}
// Picture sheets: every page, top to bottom, cut into slices and laid side by side, one set of files per screen.
async function sheet(names) {
  const list = !names.length || names[0] === 'all' ? SCREENS : SCREENS.filter(s => names.includes(s[0]));
  if (!list.length) die('sheet needs: all, ' + SCREENS.map(s => s[0]).join(', '));
  const d = await open();
  try {
    await d.c.send('Emulation.setScrollbarsHidden', { hidden: true }); // it vanishes in long captures and shifts the page
    for (const [name, W, H] of list) {
      const tile = W < 500 ? 300 : W < 1500 ? 600 : 800, tall = 1050, perFile = Math.floor(2400 / tile) * 2, tiles = [];
      await d.size(W, H);
      for (const page of sitePages()) {
        await d.goto(page); await d.ev(brokenImages); if (await d.ev("!!document.querySelector('iframe')")) await wait(2500);
        const full = await d.ev('Math.max(innerHeight,document.documentElement.scrollHeight)'), step = tall * W / tile;
        for (let y = 0; y < full; y += step) {
          const s = await d.c.send('Page.captureScreenshot', { format: 'jpeg', quality: 85, captureBeyondViewport: true, clip: { x: 0, y, width: W, height: Math.min(step, full - y), scale: tile / W } });
          tiles.push(`<div><b>${page}${y ? ' (continued)' : ''}</b><img src="data:image/jpeg;base64,${s.data}"></div>`);
        }
      }
      for (let i = 0; i < tiles.length; i += perFile) {
        const file = path.join(d.s.evidence, `sheet-${name}-${i / perFile + 1}.png`), n = Math.floor(2400 / tile);
        await d.goto('links'); await d.size(n * (tile + 8), 900);
        await d.ev(`(async()=>{document.head.innerHTML='';document.body.className='';document.body.innerHTML='<style>body{margin:0;background:#c33;display:grid;grid-template-columns:repeat(${n},${tile}px);gap:8px;align-items:start;font:14px sans-serif;color:#fff}img{display:block}</style>'+${JSON.stringify(tiles.slice(i, i + perFile).join(''))};await Promise.all([...document.images].map(i=>i.decode()))})()`);
        const h = await d.ev('document.body.scrollHeight');
        fs.writeFileSync(file, Buffer.from((await d.c.send('Page.captureScreenshot', { captureBeyondViewport: true, clip: { x: 0, y: 0, width: n * (tile + 8), height: h, scale: 1 } })).data, 'base64'));
        console.log(file); await d.size(W, H);
      }
    }
    await d.size(1440); await d.goto('');
  } catch (e) { console.error('ERROR ' + e.message); process.exitCode = 1; } finally { d.close(); }
}
// Every journey and every sheet, four browsers at a time, each its own run, into one evidence folder.
async function full() {
  const dir = path.join(path.dirname(SELF), 'evidence', new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-') + '-full');
  const jobs = [['check', 'layout'], ['check', 'videos'], ['sheet', 'phone', 'laptop', 'tall-monitor'], ['sheet', 'small-phone', 'desktop', 'old-4x3'],
    ['sheet', 'phone-landscape', 'tablet-landscape', 'ultrawide'], ['sheet', 'tablet', 'ultrawide-large'], ['check', 'art'], ['check', 'navigation'], ['check', 'projects'], ['check', 'links']];
  const call = (...a) => new Promise(r => { let out = ''; const p = spawn(process.execPath, [SELF, ...a], { env: { ...process.env, VERIFY_EVIDENCE: dir }, windowsHide: true });
    p.stdout.on('data', x => out += x); p.stderr.on('data', x => out += x); p.on('close', code => r({ code, out })); });
  let failed = 0, next = 0;
  await Promise.all([1, 2, 3, 4].map(async () => {
    while (next < jobs.length) {
      const i = next++, name = `full-${process.pid}-${i}`;
      let r = await call('launch', '--run', name); if (!r.code) r = await call(...jobs[i], '--run', name);
      const s = await call('stop', '--run', name); const bad = r.code || s.code; if (bad) failed++;
      console.log(`${bad ? 'FAIL' : 'PASS'} ${jobs[i].join(' ')}` + (bad ? '\n' + (r.out + (s.code ? s.out : '')).split('\n').filter(l => /^(FAIL|ERROR)/.test(l)).join('\n') : ''));
    }
  }));
  console.log(`${failed ? 'FAILED ' + failed : 'ALL PASSED'}  evidence ${dir}`); process.exitCode = failed ? 1 : 0;
}
async function one(f) { const d = await open(); try { await f(d); } catch (e) { console.error('ERROR ' + e.message); process.exitCode = 1; } finally { d.close(); } }

const commands = {
  launch, doctor, stop, _daemon: () => daemon(args[0]), check: () => check(args), sheet: () => sheet(args), full,
  goto: () => one(async d => { if (args[1]) await d.size(+args[1], +(args[2] || 900)); await d.goto(args[0] || ''); console.log(await d.url()); }),
  click: () => one(async d => { await d.click(args[0], args[1]); console.log(await d.url()); }),
  snap: () => one(async d => console.log(await d.snap(args[0] || 'snap'))),
  aria: () => one(async d => console.log((await d.nodes()).filter(n => n.name && !['StaticText', 'InlineTextBox'].includes(n.role)).map(n => `${n.role} "${n.name}"`).join('\n'))),
};
if (!commands[cmd]) die('commands: launch, doctor, check, sheet, full, goto, click, snap, aria, stop');
await commands[cmd]();
