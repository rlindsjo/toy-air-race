// Flies the game in headless Chrome with the built-in autopilot and checks the rules.
// Setup once: cd tests && npm install      Run: npm test
// RECORD=1 npm test records the reference flights again: only after a deliberate change to how the game plays.
// Uses the Chrome already on this computer. Needs no internet.
import {chromium} from 'playwright-core';
import http from 'node:http';
import {readFile, writeFile, mkdir} from 'node:fs/promises';
import {extname, join, normalize} from 'node:path';
import {fileURLToPath} from 'node:url';
import {FLIGHTS, fly as flight} from './flights.js';
import {differences} from './compare.js';

const root = fileURLToPath(new URL('..', import.meta.url)), shots = fileURLToPath(new URL('./shots/', import.meta.url));
const type = {'.html': 'text/html', '.js': 'text/javascript', '.glb': 'model/gltf-binary', '.json': 'application/json', '.png': 'image/png', '.css': 'text/css', '.woff2': 'font/woff2'};
const server = http.createServer(async (q, a) => {
  try { const p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)), f = join(root, p == '/' ? 'index.html' : p); const body = await readFile(f); a.writeHead(200, {'content-type': type[extname(f)] || 'application/octet-stream'}); a.end(body); }
  catch { a.writeHead(404); a.end(); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']});
let failed = 0;
const check = (name, ok, info = '') => { if (!ok) failed++; console.log(`${ok ? 'ok  ' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`); };

async function open(options) {
  const page = await (await browser.newContext(options)).newPage(), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => { window.__test = 1; localStorage.setItem('tar-track', 'race'); }); // __test stops the draw loop: the test steps the game itself. The checks are made on the Island race.
  await page.goto(url); await page.waitForFunction(() => window.__g, null, {timeout: 60000}); return {page, errors};
}
// flies a whole course. ai: true = autopilot, 'boost' = holding boost, 'straight' = ignoring the swirls
const fly = (page, practice, ai) => page.evaluate(([practice, ai]) => { const g = __g; g.start(practice); for (let n = 0; g.s.mode != 'end' && n < 90 * 150; n++) g.step(1 / 90, ai); return {...g.s, gates: g.gates.length}; }, [practice, ai]);

try {
  await mkdir(shots, {recursive: true});
  const {page, errors} = await open({viewport: {width: 1000, height: 640}});
  let s = await fly(page, false, true);
  check('race can be flown without penalties', s.mode == 'end' && s.pen == 0 && s.clean == s.gates, `${s.time.toFixed(1)} s, ${s.clean} of ${s.gates} clean`);
  const fast = await fly(page, false, 'boost');
  check('boost is faster', fast.mode == 'end' && fast.pen == 0 && fast.time < s.time - 3, `${fast.time.toFixed(1)} s`);
  const straight = await fly(page, false, 'straight');
  check('following the swirls beats flying straight', straight.pen == 0 && s.time < straight.time - .7, `${s.time.toFixed(1)} s against ${straight.time.toFixed(1)} s`);
  check('balls and streaks are counted', s.balls > 100 && s.bonus > 0 && s.best > 0, `${s.balls} balls, ${s.bonus} bonuses, ${s.best} points`);
  s = await fly(page, true, true); check('practice can be completed', s.mode == 'end' && s.clean == s.gates);

  s = await page.evaluate(() => {
    const g = __g; g.start(false); for (let k = 0; g.s.next < 1 && k < 9000; k++) g.step(1 / 90, true);
    const before = g.can('loop'); g.trick('loop'); let held = 0; for (let k = 0; g.P.trick && k < 400; k++) { g.step(1 / 90, true); if (g.can('loop') || g.can('roll')) held++; }
    const same = g.s.next == 1, locked = !g.can('loop') && !g.can('roll'); g.trick('roll'); g.step(1 / 90, true); const refused = !g.P.trick;
    for (let k = 0; g.s.next < 2 && k < 900; k++) g.step(1 / 90, true); return {before, held, same, locked, refused, after: g.can('loop')};
  });
  check('one trick per gate, unlocked by the next gate', s.before && !s.held && s.same && s.locked && s.refused && s.after, JSON.stringify(s));

  s = await page.evaluate(() => { const g = __g; g.start(false); while (g.s.mode != 'race') g.step(1 / 90, true); const p = g.gates[0].pylons[0]; g.P.reset(p.x, 7, p.z - 20, 0); for (let i = 0; !p.hit && i < 90; i++) g.step(1 / 90, false); return {hit: p.hit, pen: g.s.pen}; });
  check('hitting a pylon costs 2 s', s.hit && s.pen == 2, `+${s.pen} s`);

  s = await page.evaluate(() => { const g = __g; g.start(false); for (let k = 0; !(g.gates[g.s.next].t == 'loop' && g.zone() == 'early') && k < 9000; k++) g.step(1 / 90, true); const n = g.s.next, pen = g.s.pen; for (let i = 0; g.s.next == n && i < 300; i++) g.step(1 / 90, false); return {next: g.s.next - n, pen: g.s.pen - pen}; });
  check('flying past a LOOP sign without looping costs 3 s', s.next == 1 && s.pen == 3, `+${s.pen} s`);
  for (const dir of [-1, 1]) {
    s = await page.evaluate(dir => { const g = __g; g.start(false); for (let k = 0; !(g.gates[g.s.next].t == 'roll' && g.zone() == 'early') && k < 9000; k++) g.step(1 / 90, true);
      const n = g.s.next, balls = g.s.balls; g.trick('roll', dir); for (let k = 0; g.s.next == n && k < 900; k++) g.step(1 / 90, true); return {got: g.s.balls - balls}; }, dir);
    check(`rolling ${dir < 0 ? 'left' : 'right'} collects the pink balls`, s.got >= 10, `${s.got} balls`);
  }
  s = await page.evaluate(() => { const g = __g; g.start(false); for (let k = 0; g.s.streak < 5 && k < 9000; k++) g.step(1 / 90, true); const had = g.s.streak, balls = g.s.balls;
    g.P.x += 12; for (let i = 0; i < 90; i++) g.step(1 / 90, false); return {had, now: g.s.streak, missed: g.s.balls == balls}; });
  check('missing a ball ends the streak', s.had == 5 && s.now == 0 && s.missed, JSON.stringify(s));
  s = await page.evaluate(() => { const g = __g; g.start(false); while (g.s.mode != 'race') g.step(1 / 90, true);
    const fly = y => { for (let i = 0; i < 90; i++) { g.P.y = y; g.P.pitch = 0; g.step(1 / 90, false); } return g.spray.flying; };
    const high = fly(12), low = fly(2.5); g.draw(); return {high, low, later: fly(12)}; });
  check('flying low throws up spray', s.high == 0 && s.low > 40 && s.later == 0, JSON.stringify(s));
  check('no script errors on desktop', !errors.length, errors.join('; '));

  const flown = {};
  for (const [name, plan] of Object.entries(FLIGHTS)) flown[name] = await (await open({viewport: {width: 400, height: 300}})).page.evaluate(`(${flight})(__g, ${JSON.stringify(plan)})`);
  const golden = new URL('./golden.json', import.meta.url);
  if (process.env.RECORD) await writeFile(golden, JSON.stringify(flown) + '\n');
  const changed = differences(JSON.parse(await readFile(golden)), flown);
  check('flies exactly as recorded', !changed, changed);

  s = await page.evaluate(() => { const g = __g, q = g.plane.obj.rotation; g.start(false); for (let i = 0; i < 90 * 14; i++) g.step(1 / 90, true); const before = q.y; g.start(false); g.step(1 / 90); return {before: +before.toFixed(2), x: q.x, y: q.y, z: q.z}; });
  check('the plane faces the first gate during the countdown', Math.abs(s.before) > .2 && !s.x && !s.y && !s.z, JSON.stringify(s));

  s = await page.evaluate(() => { const g = __g; g.start(false); const from = g.P.z; g.step(1 / 90); const moving = g.P.z > from; while (g.s.mode == 'count') g.step(1 / 90); return {from, moving, at: +g.P.z.toFixed(1), x: g.P.x, time: g.s.time}; });
  check('the countdown is a 3 s running start', s.from == -120 && s.moving && Math.abs(s.at + 30) < 1 && s.x == 0 && s.time < .1, JSON.stringify(s));

  const k = page.keyboard;
  const press = async (...held) => { for (const c of held) await k.down(c); await k.press('f'); const r = await page.evaluate(() => { __g.step(1 / 90); return __g.P.trick ? `${__g.P.trick.kind} ${__g.P.trick.dir}` : 'none'; }); for (const c of held) await k.up(c); return r; };
  const got = {};
  for (const [name, ...held] of [['alone'], ['left', 'ArrowLeft'], ['right', 'KeyD'], ['up', 'ArrowUp']]) { await page.evaluate(() => { __g.start(false); while (__g.s.mode != 'race') __g.step(1 / 90, true); }); got[name] = await press(...held); }
  check('away from signs, F with an arrow rolls or loops', got.alone == 'none' && got.left == 'roll -1' && got.right == 'roll 1' && got.up.startsWith('loop'), JSON.stringify(got));
  const flip = () => page.evaluate(() => { __g.start(false); while (__g.s.mode != 'race') __g.step(1 / 90, true); document.getElementById('invert').click(); });
  await flip(); const flipped = await press('ArrowDown'); await flip(); // and back again
  check('with "Push up to dive", the arrow that raises the nose loops', flipped.startsWith('loop'), flipped);
  await page.evaluate(() => { __g.start(false); while (__g.s.mode != 'race') __g.step(1 / 90, true); });
  await k.down('ArrowDown'); await k.press('f'); await k.up('ArrowDown');
  s = await page.evaluate(() => { let low = 99; for (let i = 0; i < 200 && !(__g.P.extraPitch < -3.1); i++) { __g.step(1 / 90); if (__g.P.trick) low = Math.min(low, __g.P.y); } __g.draw(); return {down: !!__g.P.trick?.down, low: Math.round(low)}; });
  await page.screenshot({path: shots + 'inverted-loop.png'});
  check('F with nose down loops downwards', s.down && s.low < 14, JSON.stringify(s));
  for (const kind of ['loop', 'roll']) {
    await page.evaluate(kind => { const g = __g; g.start(false); for (let i = 0; !(g.gates[g.s.next].t == kind && g.zone() == 'now') && i < 9000; i++) g.step(1 / 90, true); }, kind);
    await press(kind == 'loop' ? 'ArrowUp' : 'ArrowRight');
    s = await page.evaluate(() => { const g = __g, n = g.s.next, t = g.s.tricks; for (let i = 0; g.s.next == n && i < 900; i++) g.step(1 / 90); return g.s.tricks - t; });
    check(`F and an arrow at a ${kind.toUpperCase()} sign does that trick`, s == 1);
  }

  const names = [];
  for (let i = 0; i < 7; i++) {
    await page.evaluate(() => { __g.start(false); document.getElementById('to-menu').click(); });
    await page.click('#plane-next'); await page.waitForFunction(() => !document.getElementById('play').disabled, null, {timeout: 60000});
    names.push(await page.evaluate(() => { for (let k = 0; k < 200; k++) __g.step(1 / 90); __g.draw(); return document.getElementById('plane-name').textContent; }));
  }
  check('all seven planes can be chosen and flown', new Set(names).size == 7 && !errors.length, names.join(', ') + errors.join('; '));
  await page.click('#plane-next'); await page.waitForFunction(() => !document.getElementById('play').disabled);
  await page.reload(); await page.waitForFunction(() => window.__g, null, {timeout: 60000});
  s = await page.textContent('#plane-name'); check('the chosen plane is remembered', s == 'P-51B Mustang', s);

  // a track added to the list shows up on the menu, can be flown, and keeps its own best score
  const extra = await (await browser.newContext()).newPage(), oops = []; extra.on('pageerror', e => oops.push(e.message));
  await extra.route('**/data/tracks/index.js', r => r.fulfill({contentType: 'text/javascript', body: "import race from './race.js';\nimport practice from './practice.js';\nexport const TRACKS = [race, practice, {...race, id: 'short', name: 'Short race', gates: race.gates.slice(0, 3)}];\nexport const track = id => TRACKS.find(t => t.id == id);\n"}));
  await extra.addInitScript(() => { window.__test = 1; });
  await extra.goto(url); await extra.waitForFunction(() => window.__g && !document.getElementById('play').disabled, null, {timeout: 60000});
  await extra.click('#tracks [data-id=short]'); const picked = await extra.textContent('#tracks [aria-pressed=true] b'); await extra.click('#play');
  s = await extra.evaluate(() => { const g = __g; for (let n = 0; g.s.mode != 'end' && n < 9000; n++) g.step(1 / 90, true); return {mode: g.s.mode, gates: g.gates.length, best: +localStorage.getItem('tar-best-score-short'), main: localStorage.getItem('tar-best-score')}; });
  check('a track added to the list can be picked and flown', picked == 'Short race' && s.mode == 'end' && s.gates == 3 && s.best > 0 && s.main === null && !oops.length, JSON.stringify(s) + oops.join('; '));
  // a new player starts on the first race, and can step through them all
  const fresh = await (await browser.newContext()).newPage(); await fresh.addInitScript(() => { window.__test = 1; });
  await fresh.goto(url); await fresh.waitForFunction(() => window.__g && !document.getElementById('play').disabled, null, {timeout: 60000});
  const listed = await fresh.$$eval('.track b', all => all.map(e => e.textContent)), sizes = await fresh.$$eval('.track small', all => all.map(e => e.textContent)), sections = await fresh.$$eval('#tracks h3', all => all.map(e => e.textContent));
  check('the menu lists the races, easiest first', listed.join() == 'Lagoon cruise,Long reef,Harbour hop,Island race,Grand circuit,Slalom sprint,Air circus,Aerobatics,Quick hands,Island marathon', listed.join());
  check('each race says how many gates and tricks it has', sizes[0] == '8 gates · no tricks' && sizes[3] == '18 gates · 3 tricks' && sizes[9] == '40 gates · 9 tricks', sizes.join(' | '));
  check('the tracks are under their sections', sections.join() == 'Easy,Medium,Tricks,Hard', sections.join());
  for (const [width, height] of [[390, 780], [844, 390], [667, 375], [1300, 800]]) {
    await fresh.setViewportSize({width, height}); await fresh.click('.track[data-id=marathon]');
    s = await fresh.evaluate(() => { const box = q => document.querySelector(q).getBoundingClientRect(), inside = q => { const b = box(q); return b.top >= 0 && b.bottom <= innerHeight && b.left >= 0 && b.right <= innerWidth; };
      return {fits: inside('#play') && inside('#learn') && inside('#b-settings') && inside('#plane-next'), list: Math.round(box('#views').height), picked: document.querySelector('.track[aria-pressed=true]').dataset.id}; });
    check(`the menu fits ${width}x${height}`, s.fits && s.list >= 110 && s.picked == 'marathon', JSON.stringify(s));
    await fresh.screenshot({path: shots + `menu-${width}.png`});
  }
  await fresh.click('#b-help'); const helped = await fresh.isVisible('#help') && !await fresh.isVisible('#tracks'); await fresh.click('#b-help');
  check('how to play opens in place of the list, and closes', helped && await fresh.isVisible('#tracks'));


  s = await page.evaluate(async () => {
    const manifest = await (await fetch(document.querySelector('link[rel=manifest]').href)).json();
    const icons = [...manifest.icons.map(i => i.src), ...[...document.querySelectorAll('link[rel$=icon]')].map(l => l.href)];
    return {start: manifest.start_url, missing: (await Promise.all(icons.map(async i => (await fetch(i)).ok ? '' : i))).join('')};
  });
  check('it can be added to the Home Screen', s.start == './' && !s.missing, JSON.stringify(s));

  const hint = async (standalone, app = false) => { const p = await (await browser.newContext({viewport: {width: 390, height: 780}, hasTouch: true, isMobile: true})).newPage();
    await p.addInitScript(([v, app]) => { window.__test = 1; if (app) window.Capacitor = {}; if (v !== null) Object.defineProperty(navigator, 'standalone', {get: () => v}); }, [standalone, app]);
    await p.goto(url); await p.waitForFunction(() => window.__g, null, {timeout: 60000}); if (standalone === false && !app) await p.screenshot({path: shots + 'iphone-menu.png'}); return p.isVisible('#m-install'); };
  s = {safari: await hint(false), installed: await hint(true), other: await hint(null), app: await hint(false, true)};
  check('only iPhone Safari is told about the Home Screen', s.safari && !s.installed && !s.other && !s.app, JSON.stringify(s));

  { const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
    const p = await (await browser.newContext({userAgent, viewport: {width: 390, height: 700}, hasTouch: true, isMobile: true})).newPage();
    await p.addInitScript(() => { window.__test = 1; Object.defineProperty(navigator, 'standalone', {get: () => false}); });
    await p.goto(url); await p.waitForFunction(() => window.__g, null, {timeout: 60000});
    const see = async () => `${+await p.isVisible('#n-turn')}${+await p.isVisible('#n-save')}${+await p.isVisible('#n-ok')}`;
    const turn = async (width, height) => { await p.setViewportSize({width, height}); await p.waitForTimeout(100); return see(); };
    const upright = await see(); await p.screenshot({path: shots + 'iphone-upright.png'});
    const sideways = await turn(750, 340); await p.screenshot({path: shots + 'iphone-sideways.png'});
    await p.click('#n-ok'); const gone = !await p.isVisible('#notice');
    await p.click('#play'); await turn(390, 700); const held = await p.evaluate(() => { const t = __g.s.time; for (let i = 0; i < 600; i++) __g.step(1 / 90, true); return __g.s.mode == 'pause' && __g.s.time == t; });
    const again = await turn(750, 340);
    check('an iPhone browser asks to be turned sideways, and waits', upright == '110' && sideways == '011' && gone && held && again == '000' && await p.isVisible('#go-on'), JSON.stringify({upright, sideways, gone, held, again})); }

  { const userAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
    const p = await (await browser.newContext({userAgent, viewport: {width: 390, height: 700}, hasTouch: true, isMobile: true})).newPage();
    await p.addInitScript(() => { window.__test = 1; window.Capacitor = {}; Object.defineProperty(navigator, 'standalone', {get: () => false}); });
    await p.goto(url); await p.waitForFunction(() => window.__g, null, {timeout: 60000});
    const turn = await p.isVisible('#n-turn'), save = await p.isVisible('#n-save'); await p.setViewportSize({width: 750, height: 340}); await p.waitForTimeout(100);
    check('the iPhone app asks to be turned sideways, and nothing else', turn && !save && !await p.isVisible('#notice'), JSON.stringify({turn, save})); }

  const mine = await (await browser.newContext()).newPage();
  await mine.addInitScript(() => { window.__test = 1; localStorage.setItem('tar-draft', JSON.stringify({id: 'draft', kind: 'race', name: 'My draft', medals: {gold: 3, silver: 2, bronze: 1}, gates: [{t: 'gate', d: 110, a: 0}, {t: 'finish', d: 90, a: 10, via: [[.5, 6, 0]]}]})); });
  await mine.goto(url + '?draft'); await mine.waitForFunction(() => window.__g && !document.getElementById('play').disabled, null, {timeout: 60000});
  const drafted = await mine.textContent('#tracks [aria-pressed=true] b'); await mine.click('#play'); s = await mine.evaluate(() => { const g = __g; for (let n = 0; g.s.mode != 'end' && n < 9000; n++) g.step(1 / 90, true); return {mode: g.s.mode, gates: g.gates.length, }; });
  check('a draft from the editor can be flown', s.mode == 'end' && s.gates == 2 && drafted == 'My draft', JSON.stringify(s));

  const editor = await (await browser.newContext({viewport: {width: 1300, height: 800}})).newPage(), broke = []; editor.on('pageerror', e => broke.push(e.message));
  await editor.goto(url + 'tools/editor/index.html'); await editor.waitForFunction(() => window.__editor, null, {timeout: 60000});
  const count = () => editor.evaluate(() => __editor.state.track.gates.length), before = await count();
  await editor.click('#add'); await editor.selectOption('#t', 'loop'); const added = await count(), made = await editor.evaluate(() => __editor.state.track.gates[__editor.state.sel]);
  await editor.click('#undo'); await editor.click('#undo');
  check('the editor adds, changes and undoes a gate', added == before + 1 && made.t == 'loop' && made.y == 15 && await count() == before && !broke.length, JSON.stringify(made) + broke.join('; '));
  // draw a wobbly line to the third gate, then smooth it
  await editor.click('#gates li:nth-child(3)'); await editor.click('#draw');
  const spots = await editor.evaluate(async () => { const m = await import('./map.js'), gates = __editor.state.gates, a = gates[1], b = gates[2], box = document.getElementById('map').getBoundingClientRect();
    return Array.from({length: 30}, (_, k) => { const t = k / 29, wob = (k % 2 ? 3 : -3) + 8 * Math.sin(t * Math.PI), [x, y] = m.toScreen({x: a.x + (b.x - a.x) * t + b.rx * wob, z: a.z + (b.z - a.z) * t + b.rz * wob}); return [x + box.left, y + box.top]; }); });
  await editor.mouse.move(...spots[0]); await editor.mouse.down(); for (const p of spots) await editor.mouse.move(...p); await editor.mouse.up();
  const bumps = () => editor.evaluate(() => { const v = __editor.state.track.gates[2].via ?? []; const all = [0, ...v.map(p => p[1]), 0]; return {n: v.length, rough: all.slice(1, -1).reduce((s, r, i) => s + Math.abs(all[i] - 2 * r + all[i + 2]), 0), side: Math.max(...v.map(p => Math.abs(p[1])))}; });
  const drawn = await bumps(); await editor.click('#smooth'); const smoothed = await bumps();
  check('a drawn line becomes points, and smoothing evens them out', drawn.n == 7 && drawn.side > 4 && smoothed.rough < drawn.rough && !broke.length, JSON.stringify({drawn, smoothed}) + broke.join('; '));
  await editor.selectOption('#open', 'race'); await editor.waitForSelector('#splits tr[data-gate="17"]');
  s = await editor.evaluate(() => ({times: document.getElementById('times').textContent, problems: document.getElementById('problems').textContent, rows: document.querySelectorAll('#splits tr[data-gate]').length}));
  check('the editor times the ways through', /Shortest way/.test(s.times) && s.rows == 18 && !s.problems && !broke.length, JSON.stringify(s) + broke.join('; '));
  await editor.screenshot({path: shots + 'editor.png'});

  const outside = [], alone = await (await browser.newContext()).newPage(); alone.on('request', r => { if (!r.url().startsWith(url) && /^https?:/.test(r.url())) outside.push(r.url()); });
  await alone.addInitScript(() => { window.__test = 1; }); await alone.goto(url); await alone.waitForFunction(() => window.__g, null, {timeout: 60000});
  check('the game loads nothing from other servers', !outside.length && await alone.evaluate(async () => (await document.fonts.load('600 20px Fredoka')).length > 0), outside.join());

  // the app's haptics plugin, stood in for by one that writes down what it is asked
  const hand = await (await browser.newContext()).newPage();
  await hand.addInitScript(() => { window.__test = 1; localStorage.setItem('tar-track', 'race'); window.felt = []; window.Capacitor = {Plugins: {Haptics: {impact: o => felt.push(o.style), notification: o => felt.push(o.type)}}}; });
  await hand.goto(url); await hand.waitForFunction(() => window.__g && !document.getElementById('play').disabled, null, {timeout: 60000});
  s = await hand.evaluate(() => { const g = __g; g.start(false); while (g.s.mode != 'race') g.step(1 / 90, true);
    const fly = y => { felt.length = 0; for (let i = 0; i < 90; i++) { g.P.y = y; g.P.pitch = 0; g.step(1 / 90, false); } return felt.length; };
    const high = fly(12), low = fly(2.5); felt.length = 0; const p = g.gates[0].pylons[0]; g.P.reset(p.x, 7, p.z - 20, 0); for (let i = 0; !p.hit && i < 90; i++) g.step(1 / 90, false);
    const hit = felt.join(); document.getElementById('vibrate').click(); return {high, low, hit, off: fly(2.5), shown: !document.getElementById('vibrate-row').hidden}; });
  check('hits are felt in the app, flying low is not', s.high == 0 && s.low == 0 && s.hit == 'HEAVY,ERROR' && s.off == 0 && s.shown, JSON.stringify(s));
  check('the browser has no vibration setting', await page.evaluate(() => document.getElementById('vibrate-row').hidden));

  const splash = async broken => { const p = await (await browser.newContext()).newPage();
    await p.addInitScript(() => { window.__test = 1; window.hidden = []; window.Capacitor = {Plugins: {SplashScreen: {hide: () => { window.hiddenAt = performance.now(); hidden.push(!!window.__g && !document.getElementById('menu').hidden); }}}}; });
    if (broken) await p.route('**/src/game.js', r => r.abort());
    await p.goto(url); await p.waitForFunction(() => window.hidden.length, null, {timeout: 60000}); return p.evaluate(() => [hidden.join(), Math.round(hiddenAt)]); };
  s = {ready: await splash(false), failed: await splash(true)};
  check('the splash screen goes when the menu is up, or when the game cannot start', s.ready[0] == 'true' && s.ready[1] >= 1500 && s.failed[0] == 'false', JSON.stringify(s));

  const soft = await (await browser.newContext()).newPage(); await soft.addInitScript(() => { window.__test = 1; localStorage.setItem('tar-track', 'race'); localStorage.setItem('tar-best-score', '1234'); });
  await soft.goto(url); await soft.waitForFunction(() => window.__g && !document.getElementById('play').disabled, null, {timeout: 60000});
  await soft.click('#b-settings'); await soft.click('#easy'); const line = await soft.textContent('#m-best'); await soft.click('#play');
  s = await soft.evaluate(() => { const g = __g; for (let n = 0; g.s.mode != 'end' && n < 18000; n++) g.step(1 / 90, true); return {mode: g.s.mode, result: document.getElementById('e-list').textContent, normal: localStorage.getItem('tar-best-score'), easy: +localStorage.getItem('tar-best-score-easy')}; });
  check('Easy mode keeps its own best score', !line.includes('1,234') && s.mode == 'end' && s.result.includes('ModeEasy') && s.normal == '1234' && s.easy > 0, JSON.stringify({line, ...s, result: undefined}));

  // boosting with Space over the finish line must not press "Race again"
  const keys = await (await browser.newContext()).newPage(); await keys.addInitScript(() => { window.__test = 1; });
  await keys.goto(url); await keys.waitForFunction(() => window.__g && !document.getElementById('play').disabled, null, {timeout: 60000});
  const flyHome = () => keys.evaluate(() => { const g = __g; for (let n = 0; g.s.mode != 'end' && n < 18000; n++) g.step(1 / 90, true); return g.s.mode; });
  const mode = () => keys.evaluate(() => __g.s.mode);
  await keys.click('#play'); await keys.keyboard.down('Space'); await flyHome(); await keys.keyboard.down('Space'); await keys.keyboard.down('Space'); await keys.keyboard.up('Space');
  const held = await mode(); await keys.keyboard.press('Space'); const tapped = await mode(); await keys.keyboard.press('Enter'); const entered = await mode();
  check('Space held or tapped on the result screen does not start a new race, Enter does', held == 'end' && tapped == 'end' && entered == 'count', JSON.stringify({held, tapped, entered}));

  const spooky = await (await browser.newContext()).newPage(), boo = []; spooky.on('pageerror', e => boo.push(e.message)); await spooky.addInitScript(() => { window.__test = 1; });
  await spooky.goto(url); await spooky.waitForFunction(() => window.__g && !document.getElementById('play').disabled, null, {timeout: 60000});
  await spooky.click('#b-settings'); await spooky.click('#ghost'); await spooky.click('#play'); await spooky.waitForFunction(() => __g.ghostView.view, null, {timeout: 60000});
  s = await spooky.evaluate(() => { const g = __g; for (let n = 0; g.s.next < 2 && n < 9000; n++) g.step(1 / 90, true); const o = g.ghostView.view.obj, seen = o.visible, away = Math.round(o.position.distanceTo(g.plane.obj.position)); document.getElementById('to-menu').click(); g.step(1 / 90); return {seen, away, gone: !o.visible}; });
  check('the ghost plane flies ahead, and leaves with the race', s.seen && s.away > 8 && s.away < 32 && s.gone && !boo.length, JSON.stringify(s) + boo.join('; '));

  { const d = await open({viewport: {width: 1000, height: 640}}), q = d.page; await q.click('#learn');
    const to = cond => q.evaluate(cond => { const g = __g, is = new Function('g', 'return ' + cond); for (let i = 0; !is(g) && i < 90 * 90; i++) g.step(1 / 90, true); g.draw(); return is(g); }, cond);
    await to("g.gates[g.s.next].t == 'dive' && g.zone() == 'early'"); await q.screenshot({path: shots + 'dive-ahead.png'});
    const low = await to("g.P.extraPitch < -2.6"); await q.screenshot({path: shots + 'dive.png'});
    check('the DIVE sign is flown by looping down around its bar', low && await to("g.gates[g.s.next].t == 'roll'") && !d.broke?.length, ''); }
  const phone = await open({viewport: {width: 390, height: 780}, hasTouch: true, isMobile: true}), m = phone.page;
  await m.tap('#learn');
  s = await m.evaluate(() => { const g = __g; const goTo = () => { for (let k = 0; !(g.gates[g.s.next]?.t == 'loop' && g.zone() == 'early') && k < 12000; k++) g.step(1 / 90, true); g.step(1 / 90); };
    goTo(); const n = g.s.next; let again = false; for (let i = 0; i < 90 * 7; i++) { g.step(1 / 90); again ||= /Try again/.test(document.getElementById('say').textContent); } const stayed = g.s.next == n, pen = g.s.pen; goTo(); g.draw(); return {again, stayed, pen}; });
  check('a mistake in practice means another try', s.again && s.stayed && s.pen == 0, JSON.stringify(s));
  await m.screenshot({path: shots + 'phone-loop.png'});
  const label = await m.textContent('#b-trick'), prompt = await m.textContent('#task');
  await m.evaluate(() => { const pad = document.getElementById('pad'); pad.setPointerCapture = () => {}; for (const [type, y] of [['pointerdown', 600], ['pointermove', 550]]) pad.dispatchEvent(new PointerEvent(type, {pointerId: 7, clientX: 100, clientY: y, bubbles: true})); });
  await m.tap('#b-trick', {force: true}); await m.evaluate(() => document.getElementById('pad').dispatchEvent(new PointerEvent('pointerup', {pointerId: 7, bubbles: true}))); s = await m.evaluate(() => { const t = __g.s.tricks; for (let i = 0; i < 400; i++) __g.step(1 / 90); return __g.s.tricks - t; });
  check('the Trick button names and does the trick at a sign', label == 'Loop' && /Stick up/.test(prompt) && s == 1, `${label}, ${prompt}, ${s}`);
  const stick = {};
  for (const [name, dx, dy] of [['neutral', 0, 0], ['left', -50, 0], ['up', 0, -50], ['down', 0, 50]]) {
    await m.evaluate(() => { __g.start(false); while (__g.s.mode != 'race') __g.step(1 / 90, true); __g.P.y = 25; });
    stick[name] = await m.evaluate(([dx, dy]) => { const pad = document.getElementById('pad'), at = (type, x, y) => pad.dispatchEvent(new PointerEvent(type, {pointerId: 7, clientX: x, clientY: y, bubbles: true}));
      pad.setPointerCapture = () => {}; at('pointerdown', 100, 600); at('pointermove', 100 + dx, 600 + dy);
      const b = document.getElementById('b-trick'); b.setPointerCapture = () => {}; b.dispatchEvent(new PointerEvent('pointerdown', {pointerId: 8})); __g.step(1 / 90);
      const r = __g.P.trick ? `${__g.P.trick.kind} ${__g.P.trick.dir}` : 'none'; at('pointerup', 100, 600); return r; }, [dx, dy]);
  }
  check('away from signs, the stick picks the trick', stick.neutral == 'roll 1' && stick.left == 'roll -1' && stick.up == 'loop 1' && stick.down == 'loop -1', JSON.stringify(stick));
  s = await m.evaluate(() => { const pad = document.getElementById('pad'), at = (type, pointerId, x) => pad.dispatchEvent(new PointerEvent(type, {pointerId, clientX: x, clientY: 600, bubbles: true}));
    pad.setPointerCapture = () => {}; __g.start(false); while (__g.s.mode != 'race') __g.step(1 / 90, true);
    const steer = () => { const h = __g.P.h; for (let i = 0; i < 45; i++) __g.step(1 / 90); return Math.sign(+(__g.P.h - h).toFixed(1)); };
    at('pointerdown', 7, 100); at('pointermove', 7, 150); const first = steer(); // and its lift is never reported
    at('pointerdown', 9, 100); at('pointermove', 9, 50); const next = steer(); at('pointerup', 9, 50); steer(); return {first, next, after: steer()}; });
  check('a touch that never lifts does not leave the stick stuck', s.first == -1 && s.next == 1 && s.after == 0, JSON.stringify(s));
  // a notch and home bar, as on an iPhone held sideways
  await m.setViewportSize({width: 780, height: 360});
  s = await m.evaluate(() => { const style = document.documentElement.style; style.setProperty('--sl', '50px'); style.setProperty('--sr', '50px'); style.setProperty('--sb', '21px'); __g.start(false); __g.draw();
    const box = id => document.getElementById(id).getBoundingClientRect(); return {left: box('time').left, right: innerWidth - box('b-boost').right, bottom: innerHeight - box('b-boost').bottom}; });
  check('controls stay clear of the notch and home bar', s.left >= 50 && s.right >= 50 && s.bottom >= 21, JSON.stringify(s));
  await m.screenshot({path: shots + 'phone-notch.png'});
  await m.evaluate(() => { __g.start(false); while (__g.s.mode != 'race') __g.step(1 / 90, true); window.touches = []; for (const t of ['touchstart', 'touchend']) addEventListener(t, e => touches.push(e.defaultPrevented)); window.presses = 0; document.getElementById('b-boost').addEventListener('pointerdown', () => presses++); });
  await m.tap('#b-boost'); s = await m.evaluate(() => ({touches, presses}));
  check('a touch on the controls cannot start iOS gestures, and still presses', s.touches.length >= 2 && s.touches.every(Boolean) && s.presses == 1, JSON.stringify(s));
  await m.evaluate(() => { __g.start(false); while (__g.s.mode != 'race') __g.step(1 / 90, true); });
  const fingers = await m.context().newCDPSession(m), thumb = {x: 90, y: 270, id: 1}, button = await m.locator('#b-pause').boundingBox();
  const other = {x: button.x + button.width / 2, y: button.y + button.height / 2, id: 2}, send = (type, touchPoints) => fingers.send('Input.dispatchTouchEvent', {type, touchPoints});
  await send('touchStart', [thumb]); await send('touchStart', [thumb, other]); await send('touchEnd', [thumb]); await send('touchEnd', []);
  check('pause works while the other thumb is steering', await m.isVisible('#pause') && button.width >= 60, `${button.width} px`);
  check('no script errors on phone', !phone.errors.length, phone.errors.join('; '));

  await page.evaluate(() => { const g = __g; g.start(false); for (let k = 0; !(g.s.next == 4) && k < 9000; k++) g.step(1 / 90, true); for (let i = 0; i < 40; i++) g.step(1 / 90, true); g.draw(); }); await page.screenshot({path: shots + 'desktop-race.png'});
} finally { await browser.close(); server.close(); }
console.log(failed ? `\n${failed} failed` : '\nAll passed. Pictures are in tests/shots.'); process.exitCode = failed ? 1 : 0;
