// Local Chromium/Edge smoke test, no npm dependency. CHROME_PATH can override Windows default.
const { spawn } = require('node:child_process');
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), assert = require('node:assert/strict');
const output = process.env.QA_OUTPUT || path.resolve(__dirname, '../qa-local');
fs.mkdirSync(output, { recursive: true });
const chrome = spawn(process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  ['--headless=new','--disable-gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding','--remote-debugging-pipe',
    '--user-data-dir=' + fs.mkdtempSync(path.join(os.tmpdir(), 'fighters-qa-')), 'about:blank'],
  { stdio: ['ignore','ignore','ignore','pipe','pipe'], windowsHide: true });
let sequence = 0, buffer = '', session; const pending = new Map(), errors = [], results = [];
chrome.on('error', e => { console.error(e); process.exit(1); });
chrome.stdio[4].on('data', bytes => {
  buffer += bytes.toString(); let end;
  while ((end = buffer.indexOf('\0')) >= 0) {
    const msg = JSON.parse(buffer.slice(0, end)); buffer = buffer.slice(end + 1);
    if (msg.id) { pending.get(msg.id)?.(msg); pending.delete(msg.id); }
    else if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    else if (msg.method === 'Network.responseReceived' && msg.params.response.status >= 400 && !msg.params.response.url.endsWith('favicon.ico')) errors.push(msg.params.response.url);
  }
});
function send(method, params = {}, sessionId = session) {
  return new Promise((resolve, reject) => { const id = ++sequence; const timeout = setTimeout(() => reject(Error('CDP timeout: ' + method)), 15000);
    pending.set(id, msg => { clearTimeout(timeout); msg.error ? reject(Error(msg.error.message)) : resolve(msg.result); });
    chrome.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + '\0'); });
}
async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value;
}
const delay = ms => new Promise(r => setTimeout(r, ms));
async function wait(expression) { for (let i = 0; i < 100; i++) { if (await evaluate(expression)) return; await delay(100); } throw Error('Timeout: ' + expression + '\n' + JSON.stringify(errors) + '\n' + await evaluate('document.body.innerText.slice(0,1800)')); }
async function shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(path.join(output, name + '.png'), Buffer.from(r.data, 'base64')); }
async function key(code, type = 'keyDown') { await send('Input.dispatchKeyEvent', { type, code, key: code === 'Space' ? ' ' : code.replace('Key','').toLowerCase() }); }
async function tap(code) { await key(code); await delay(45); await key(code, 'keyUp'); }
async function check(label, expr) { assert.ok(await evaluate(expr), label + ' ' + JSON.stringify(await evaluate('__fighters?.snapshot()'))); results.push(label); }
async function run() {
  const target = await send('Target.createTarget', { url: 'about:blank' }, undefined);
  session = (await send('Target.attachToTarget', { targetId: target.targetId, flatten: true }, undefined)).sessionId;
  await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  const url = (process.env.QA_URL || 'http://127.0.0.1:5188/') + '?debug';
  if (process.env.QA_TRAINING === '1') {
    await send('Page.navigate',{url:url.split('?')[0]});
    await wait("document.querySelector('.training-link') && document.querySelector('canvas')");
    assert.equal(await evaluate("!window.__fighters && !document.querySelector('.training-panel')"),true);
    await evaluate("document.querySelector('.training-link').click()");
    await wait("window.__fighters && document.querySelector('.training-panel') && document.querySelector('canvas')");
    const choose = selector => evaluate('document.querySelector('+JSON.stringify(selector)+').click()');
    await choose('[data-posture=idle]');
    for (const rule of ['immortalPlayer','immortalCpu','fullSpecial','unlimitedTime']) await choose('[name='+rule+']');
    await choose('#start'); await wait("__fighters.match.phase === 'fight' && __fighters.match.roundFightTicks > 30");
    assert.equal(await evaluate("document.querySelector('#timer').textContent"),'∞');
    const still = await evaluate('__fighters.match.fighters[1].x');
    await tap('KeyE'); await wait('__fighters.match.shots.length > 0');
    await wait('__fighters.match.impacts.length > 0');
    assert.deepEqual(await evaluate('[__fighters.match.fighters[0].energy,__fighters.match.fighters[1].hp]'),[100,100]);
    assert.ok(await evaluate('__fighters.match.fighters[1].x') > still,'dummy reacts to impact');
    await choose('[data-posture=crouch]'); await wait('__fighters.match.fighters[1].crouch');
    await choose('[data-posture=guard]'); await wait('__fighters.match.fighters[1].block');
    await evaluate("document.querySelector('.training-panel').scrollIntoView({block:'end'})");
    await shot('treino-local');
    await choose('[name=unlimitedTime]'); await wait("document.querySelector('#timer').textContent !== '∞'");
    await choose('[data-posture=normal]'); await wait('__fighters.match.fighters[1].walking');
    await tap('KeyR'); await wait("__fighters.match.phase === 'intro' && __fighters.match.fighters[0].energy === 100");
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
    assert.equal(await evaluate('document.documentElement.scrollWidth <= innerWidth'),true);
    await choose('.training-link'); await wait("document.querySelector('.training-link') && !location.search.includes('debug')");
    assert.equal(await evaluate("!window.__fighters && !document.querySelector('.training-panel')"),true);
    assert.deepEqual(errors,[]); console.log('Local training verified: entry, controls, projectile hit, dummy poses, timer, restart, mobile width and exit.');
    return;
  }
  const presetCharacter = process.env.QA_PRESETS || (process.env.QA_NILO_PRESETS === '1' && 'nilo');
  if (process.env.QA_BRASA_SPECIAL) {
    await require('./brasa-special-qa.cjs')({send, evaluate, wait, key, output, errors, url, baseline:process.env.QA_BRASA_SPECIAL === 'baseline'});
    return;
  }
  if (process.env.QA_GAIT) {
    await require('./gait-qa.cjs')({send, evaluate, wait, output, errors, url, baseline: process.env.QA_GAIT === 'baseline'});
    return;
  }
  if (process.env.QA_SPACING === '1') {
    await require('./spacing-qa.cjs')({send, evaluate, wait, output, errors, url});
    return;
  }
  if (presetCharacter) {
    assert.ok(['brasa','nilo'].includes(presetCharacter));
    await require('./nilo-presets-qa.cjs')({send, evaluate, wait, output, errors, url, character:presetCharacter});
    return;
  }
  await send('Page.navigate', {url});
  if (process.env.QA_ENDINGS) {
    await wait('window.__fighters && document.querySelector("canvas")');
    await require('./ending-qa.cjs')({send, evaluate, shot, key, output, errors, baseline: process.env.QA_ENDINGS === 'baseline'});
    return;
  }
  if (process.env.QA_MOVEMENT_ONLY === '1') {
    await wait('window.__fighters && document.querySelector("canvas")');
    await require('./movement-qa.cjs')({send, evaluate, key, output, errors});
    return;
  }
  await wait('window.__fighters && document.querySelector("canvas")'); await delay(400); await shot('01-menu');
  await evaluate('document.querySelector("[data-character=brasa]").click()');
  await wait('document.querySelector("[data-poster=brasa]:not([hidden]) img")?.naturalWidth > 0');
  await shot('01-mural-brasa');
  await evaluate('document.querySelector("[data-character=nilo]").click()');
  await check('Mural follows selected fighter', 'document.querySelector("[data-poster=nilo]:not([hidden]) img")?.naturalWidth > 0 && document.querySelector("[data-poster=brasa]").hidden');
  await check('Canvas renderer', '__fighters.renderer === 1');
  await evaluate('document.querySelector("[data-character=brasa]").click()');
  await evaluate(`window.entrySamples=[];document.getElementById("start").click();
    const record=()=>{
      const m=__fighters.match;
      if(m.phase!=='intro')return;
      if(m.tick >= entrySamples.length*5) {
        const thumb=document.createElement('canvas'); thumb.width=640; thumb.height=360;
        thumb.getContext('2d').drawImage(document.querySelector('#stage canvas'),0,0,640,360);
        entrySamples.push({tick:m.tick,image:thumb.toDataURL('image/webp',.85).split(',')[1]});
      }
      requestAnimationFrame(record);
    };requestAnimationFrame(record);`);

  for (const label of ['3', '2', '1', 'FIGHT!']) {
    await wait('document.querySelector("#callout").textContent === ' + JSON.stringify(label));
    if (label === '2') await shot('00-entrada');
    if (label === 'FIGHT!') await shot('00-fight');
  }
  results.push('3, 2, 1 followed by FIGHT on live round');
  const introSamples = await evaluate('window.entrySamples');
  assert.ok(introSamples.length > 15, 'captured opening motion');
  const entryDir = path.join(output, 'entry-frames');
  fs.mkdirSync(entryDir, {recursive:true});
  for (const frame of introSamples) {
    fs.writeFileSync(path.join(entryDir, String(frame.tick).padStart(3,'0')+'.webp'), Buffer.from(frame.image,'base64'));
  }

  const x = await evaluate('__fighters.match.fighters[0].x'); await key('KeyA'); await delay(150); await check('Holding A retreats in guard', '__fighters.match.fighters[0].block'); await key('KeyA', 'keyUp');
  assert.ok(await evaluate('__fighters.match.fighters[0].x') < x); results.push('Keyboard movement');
  await delay(200); await check('Keyboard neutral releases guard', '!__fighters.match.fighters[0].block');
  // Fixed setup isolates input-to-combat assertions from CPU variability; production uses same simulation.
  await evaluate(`__fighters.match.startRound();__fighters.match.phase='fight';__fighters.match.timer=5820;__fighters.match.fighters[0].x=400;__fighters.match.fighters[1].x=512;__fighters.match.fighters[1].stun=90`);
  await tap('KeyQ'); await wait('__fighters.match.fighters[1].hp < 100'); await check('Keyboard attack damages CPU', '__fighters.match.fighters[1].hp < 100'); await shot('02-combate');
  async function positionRivals() {
    await evaluate(`__fighters.match.startRound();__fighters.match.phase='fight';__fighters.match.timer=5800;
      __fighters.match.fighters[0].x=400;__fighters.match.fighters[1].x=512;__fighters.match.fighters[1].stun=60`);
  }
  // The higher arc carries Brasa's foot over a standing opponent on ascent.
  // Time this hit on the descent, as the player would on a jump-in.
  async function waitForDescent() {
    const descending = await evaluate(`new Promise(resolve => {
      const deadline = performance.now() + 2000;
      function frame() {
        const p = __fighters.match.fighters[0];
        if (p.y > 0 && p.vy < -4) resolve(true);
        else if (performance.now() > deadline) resolve(false);
        else requestAnimationFrame(frame);
      }
      frame();
    })`);
    assert.ok(descending, 'jump reaches its falling phase');
  }
  await positionRivals(); await key('ArrowDown'); await delay(50); await tap('KeyZ');
  await wait("__fighters.match.impacts.some(hit=>hit.move==='low')"); await shot('08-rasteira'); await key('ArrowDown','keyUp');
  results.push('Arrow down and Z land a low attack');
  await positionRivals(); await evaluate('__fighters.match.fighters[1].x = 660');
  await key('KeyD'); await key('KeyW'); await waitForDescent(); await tap('KeyZ');
  await wait("__fighters.match.impacts.some(hit=>hit.move==='air')"); await shot('09-aereo');
  await key('KeyD','keyUp'); await key('KeyW','keyUp'); results.push('Diagonal jump attack hits during flight');
  await positionRivals(); await tap('KeyX'); await delay(100);
  await check('Half meter cannot start a special', "__fighters.match.fighters[0].move !== 'special' && !__fighters.match.shots.length && document.querySelector('[data-control=special]').getAttribute('aria-disabled') === 'true'");
  await evaluate('__fighters.match.fighters[0].energy=100');
  await wait("document.querySelector('[data-control=special]').getAttribute('aria-disabled') === 'false' && document.getElementById('energy0').parentElement.getAttribute('aria-valuenow') === '100'");
  await tap('KeyX'); await wait("__fighters.match.impacts.some(hit=>hit.move==='special')");
  results.push('X fires the special');
  await tap('Escape'); const timer = await evaluate('__fighters.match.timer'); await delay(350);
  assert.equal(await evaluate('__fighters.match.timer'), timer); results.push('Pause freezes simulation'); await shot('03-pausa');
  await evaluate('document.getElementById("resume").click()'); await tap('KeyR'); await wait('__fighters.match.phase === "fight"');
  await check('Restart resets health and wins', '__fighters.match.fighters.every(f=>f.hp===100 && f.wins===0)');
  await evaluate('window.dispatchEvent(new Event("blur"))'); await check('Focus loss pauses', '__fighters.mode === "pause"');
  await evaluate('document.getElementById("back").click(); document.querySelector("[data-character=brasa]").click(); document.getElementById("start").click()');
  await check('Brasa selectable', '__fighters.match.fighters[0].char === "brasa"'); await wait('__fighters.match.phase === "fight"');
  await evaluate('__fighters.match.fighters[0].wins=1; __fighters.match.fighters[1].hp=1; __fighters.match.timer=1');
  await wait('__fighters.mode === "result"'); await check('Match victory and result HUD', 'document.getElementById("result-title").textContent === "VITÓRIA!"'); await shot('04-vitoria');
  await evaluate('document.getElementById("rematch").click()'); await check('Rematch starts clean', '__fighters.match.fighters[0].wins === 0 && __fighters.match.round === 1');
  await send('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 3});
  await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
  await delay(200); await check('Narrow layout has no horizontal overflow', 'document.documentElement.scrollWidth <= innerWidth'); await shot('05-estreito');
  await send('Emulation.setDeviceMetricsOverride', { width: 844, height: 390, deviceScaleFactor: 1, mobile: true });
  await wait('__fighters.match.phase === "fight"');
  await evaluate('__fighters.match.fighters[0].x=180; __fighters.match.fighters[0].energy=100; __fighters.match.fighters[1].x=750; __fighters.match.fighters[1].stun=800');
  const buttonPoint = async (name, id) => ({...await evaluate('(()=>{const r=document.querySelector(\'[data-control="'+name+'"]\').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()'), id});
  const right = await buttonPoint('right', 1), special = await buttonPoint('special', 2);
  const touch = (type, touchPoints) => send('Input.dispatchTouchEvent', {type,touchPoints});
  await touch('touchStart',[right]); await delay(170);
  await check('Touch movement', '__fighters.match.fighters[0].x > 180');
  await touch('touchStart',[right,special]); await delay(90);
  await check('Second finger triggers special while moving', '__fighters.match.fighters[0].move === "special"');
  await touch('touchEnd',[]); await wait('__fighters.match.shots.length > 0');
  await shot('06-especial-mobile');
  await wait('__fighters.match.fighters[0].block'); results.push('Touch release restores guard');
  const strike = await buttonPoint('strike', 3), up = await buttonPoint('up', 1), down = await buttonPoint('down', 1);
  await positionRivals();
  await touch('touchStart',[down]); await touch('touchStart',[down,strike]); await touch('touchEnd',[]);
  await wait("__fighters.match.impacts.some(hit=>hit.move==='low')"); results.push('Touch crouching attack hits');
  await positionRivals();
  await touch('touchStart',[up]); await waitForDescent();
  await touch('touchStart',[up,strike]); await touch('touchEnd',[]);
  await wait("__fighters.match.impacts.some(hit=>hit.move==='air')"); results.push('Touch jumping attack hits');
  await positionRivals();
  await evaluate('__fighters.match.fighters[0].x=400;__fighters.match.fighters[1].x=512;__fighters.match.fighters[1].stun=150');
  await touch('touchStart',[strike]); await touch('touchEnd',[]);
  await touch('touchStart',[strike]); await touch('touchEnd',[]);
  await wait('__fighters.match.fighters[0].combo >= 2');
  results.push('Two touch strikes chain jab and kick');
  await tap('Escape'); await evaluate('document.getElementById("back").click();document.querySelector(\'[data-character="nilo"]\').click();document.getElementById("start").click()');
  await wait('__fighters.match.phase === "fight"');
  await evaluate('__fighters.match.fighters[0].x=250;__fighters.match.fighters[0].energy=100;__fighters.match.fighters[1].x=850;__fighters.match.fighters[1].stun=900');
  await delay(520); await tap('KeyE'); await wait('__fighters.match.shots.length > 0'); await shot('07-nilo-especial');
  await send('Emulation.setTouchEmulationEnabled', {enabled: false});
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
  await evaluate('document.getElementById("pause-button").click()');
  if (await evaluate('__fighters.mode === "pause"')) await evaluate('document.getElementById("resume").click()');
  const measure = async rate => {
    await send('Emulation.setCPUThrottlingRate', { rate });
    return evaluate('new Promise(resolve=>{const times=[];let prev=performance.now();function frame(t){times.push(t-prev);prev=t;if(times.length<300)requestAnimationFrame(frame);else{times.shift();times.sort((a,b)=>a-b);resolve({samples:times.length,medianMs:times[Math.floor(times.length*.5)],p95Ms:times[Math.floor(times.length*.95)],fps:__fighters.fps})}}requestAnimationFrame(frame)})');
  };
  const perf = { normal: await measure(1), cpu4x: await measure(4) };
  assert.deepEqual(errors, []); results.push('No runtime errors or missing assets');
  const report = { browser: await send('Browser.getVersion', {}, undefined), results, perf, errors };
  fs.writeFileSync(path.join(output, 'report.json'), JSON.stringify(report, null, 2)); console.log(JSON.stringify(report, null, 2));
}
run().catch(e => { console.error(e); process.exitCode = 1; }).finally(() => { chrome.kill(); });
