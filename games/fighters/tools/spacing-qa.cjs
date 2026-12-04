// Drive the production simulation and let Phaser paint each step on the actual canvas.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const { observeDrawing } = require('./ending-qa.cjs');

async function measureFight(character, direction, record) {
  const m = window.__fighters.match, advance = Object.getPrototypeOf(m).step.bind(m);
  m.step = () => {};
  const slot = m.fighters.findIndex(f => f.char === character);
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const canvas = document.querySelector('#stage canvas');
  function setup(distance, corner = false) {
    m.startRound(); m.phase = 'fight';
    const p = m.fighters[slot], o = m.fighters[1-slot];
    o.x = corner ? (direction > 0 ? 1072 : -112) : 480 + direction * 150;
    p.x = o.x - direction * distance;
    p.facing = direction; o.facing = -direction;
    return [p,o];
  }
  async function step(input = {}) {
    advance(slot === 0 ? [input,{}] : [{},input]);
    await nextFrame();
  }

  const free = [];
  for (const sign of [1,-1]) {
    const [p] = setup(360), origin = p.x;
    advance(slot === 0 ? [{dash:direction*sign},{}] : [{},{dash:direction*sign}]);
    for (let i = 1; i < 12; i++) advance([{},{}]);
    free.push(Math.abs(p.x - origin));
  }

  const [p,o] = setup(280), rivalStart = o.x;
  await nextFrame();
  const chunks = [], stream = record ? canvas.captureStream(60) : null;
  const recorder = stream && new MediaRecorder(stream, {mimeType:'video/webm;codecs=vp8'});
  if (recorder) { recorder.ondataavailable = e => chunks.push(e.data); recorder.start(); }
  const walking = new Set(), retreating = new Set();
  let minimumGap = Infinity;
  const gap = () => Math.abs(o.x - p.x);
  for (let i = 0; i < 72; i++) {
    await step({move:direction});
    minimumGap = Math.min(minimumGap,gap());
    const drawing = window.fighterDrawings[character];
    if (drawing?.startsWith('clips/walk.webp:')) walking.add(drawing);
  }
  const standing = gap(), stopped = !p.walking, stationaryRival = o.x === rivalStart;
  const still = record ? canvas.toDataURL('image/webp',.93).split(',')[1] : null;
  let hp = o.hp;
  for (let i = 0; i < 35; i++) await step(i === 0 ? {attack:'punch'} : {});
  const jabHit = o.hp < hp;
  for (let i = 0; i < 42; i++) {
    await step({move:-direction,block:true});
    const drawing = window.fighterDrawings[character];
    if (drawing?.startsWith('clips/retreat.webp:')) retreating.add(drawing);
  }
  const beforeDash = o.x;
  for (let i = 0; i < 16; i++) {
    await step(i === 0 ? {dash:direction} : {});
    minimumGap = Math.min(minimumGap,gap());
  }
  const stoppedDash = gap(), rivalAfterDash = o.x;
  hp = o.hp;
  for (let i = 0; i < 35; i++) await step(i === 0 ? {attack:'kick'} : {});
  const kickHit = o.hp < hp;
  let video = null;
  if (recorder) {
    const stopped = new Promise(resolve => { recorder.onstop = resolve; });
    recorder.stop(); await stopped; stream.getTracks().forEach(track => track.stop());
    video = await new Promise(resolve => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(new Blob(chunks,{type:'video/webm'}));
    });
  }
  const [wallP,wallO] = setup(150,true), wall = wallO.x;
  for (let i = 0; i < 18; i++) await step(i === 0 ? {dash:direction} : {});
  return { character, direction, free, minimumGap, standing, stopped, stationaryRival,
    stoppedDash, rivalStayedOnDash:beforeDash === rivalAfterDash,
    jabHit, kickHit, wallGap:Math.abs(wallO.x-wallP.x), wallStayed:wallO.x===wall,
    walkDrawings:walking.size, retreatDrawings:retreating.size, still, video };
}

module.exports = async function checkSpacing({send, evaluate, wait, output, errors, url}) {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'(' + observeDrawing.toString() + ')()'});
  await send('Page.navigate',{url});
  await wait('window.__fighters && window.fighterDrawings?.brasa && window.fighterDrawings?.nilo');
  await evaluate("document.getElementById('start').click()");
  const cases = [];
  for (const character of ['brasa','nilo']) {
    for (const direction of [1,-1]) {
      const record = character === 'brasa' && direction === 1;
      const {still, video, ...r} = await evaluate('(' + measureFight.toString() + ')(' + JSON.stringify(character) + ',' + direction + ',' + record + ')');
      if (record) {
        fs.writeFileSync(path.join(output,'distancia.webp'),Buffer.from(still,'base64'));
        fs.writeFileSync(path.join(output,'passada-e-distancia.webm'),Buffer.from(video,'base64'));
      }
      cases.push(r);
    }
  }
  const build = await evaluate("document.querySelector('script[type=module]').getAttribute('src')");
  fs.writeFileSync(path.join(output,'spacing.json'),JSON.stringify({build,cases,errors},null,2));
  assert.deepEqual(errors,[]);
  for (const r of cases) {
    assert.ok(Math.abs(r.free[0]-152)<.01 && Math.abs(r.free[1]-124.64)<.01);
    assert.ok(r.standing===112 && r.minimumGap>=111.99 && r.stopped && r.stationaryRival);
    assert.ok(r.stoppedDash===112 && r.rivalStayedOnDash && r.wallGap===112 && r.wallStayed);
    assert.ok(r.jabHit && r.kickHit && r.walkDrawings>=6 && r.retreatDrawings>=6);
  }
  console.log('Four spacing scenarios passed, including both orientations and both fighters.');
};
