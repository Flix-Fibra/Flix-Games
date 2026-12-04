// Run browser-qa.cjs against either preview. Use QA_GAIT=verify on the candidate
// and QA_GAIT=baseline on the old build. Set QA_URL and separate QA_OUTPUT folders.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { observeDrawing } = require('./ending-qa.cjs');

function prepareWalk() {
  document.querySelector('[data-character=brasa]').click();
  document.querySelector('#start').click();
  const match = window.__fighters.match;
  const [brasa, nilo] = match.fighters;
  const simulate = match.step.bind(match);
  // Run one actual simulation tick per sample while Chrome keeps rendering.
  match.step = () => {};
  match.phase = 'fight';
  match.timer = 5900;
  brasa.x = 275;
  nilo.x = 685;
  const card = document.createElement('canvas');
  card.width = 380;
  card.height = 225;
  const ctx = card.getContext('2d');
  window.walkSample = async direction => {
    simulate([{move:direction, block:direction < 0}, {}]);
    // Constant midpoint isolates motion of the fighter from camera panning.
    nilo.x = 960 - brasa.x;
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    const camera = window.__fighters.camera;
    const {bounds} = await window.endingPixels('brasa');
    ctx.drawImage(document.querySelector('#stage canvas'),155,217,380,225,0,0,380,225);
    return {
      direction, x:brasa.x, left:camera.left + bounds.left / camera.zoom,
      drawing:window.fighterDrawings.brasa, picture:card.toDataURL('image/webp',.93).split(',')[1],
    };
  };
}

function measure(samples, direction) {
  let moving = 0, frozen = 0;
  const drawings = new Set();
  for (let i = 1; i < samples.length; i++) {
    const previous = samples[i-1], current = samples[i];
    if (previous.direction !== direction || current.direction !== direction) continue;
    if ((current.x - previous.x) * direction < 1) continue;
    moving++;
    drawings.add(previous.drawing);
    drawings.add(current.drawing);
    if (previous.drawing === current.drawing && Math.abs(current.left - previous.left) < .35) frozen++;
  }
  return {distinctDrawings:drawings.size, movingSteps:moving, stalledDrawings:frozen};
}

module.exports = async function checkGait({send, evaluate, wait, output, errors, url, baseline}) {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(${observeDrawing.toString()})()`});
  await send('Page.navigate',{url});
  await wait('window.__fighters && window.fighterDrawings?.brasa && window.endingPixels');
  const build = await evaluate("document.querySelector('script[type=module][src]').getAttribute('src')");
  await evaluate(`(${prepareWalk.toString()})()`);
  for (let i = 0; i < 8; i++) await evaluate('walkSample(0)');
  const directions = [...Array(8).fill(0),...Array(37).fill(1),...Array(8).fill(0),...Array(64).fill(-1),...Array(8).fill(0)];
  const folder = path.join(output,'gait-frames');
  fs.mkdirSync(folder,{recursive:true});
  const samples = [];
  for (const [i, direction] of directions.entries()) {
    const {picture, ...sample} = await evaluate(`walkSample(${direction})`);
    samples.push(sample);
    if (i % 2 === 0) {
      fs.writeFileSync(path.join(folder,String(i).padStart(3,'0')+'.webp'),Buffer.from(picture,'base64'));
    }
  }
  const walk = measure(samples,1), retreat = measure(samples,-1);
  assert.equal(walk.movingSteps,36);
  assert.equal(retreat.movingSteps,63);
  for (const result of [walk, retreat]) {
    if (!baseline) {
      assert.equal(result.distinctDrawings,8);
      assert.equal(result.stalledDrawings,0);
    }
  }
  assert.deepEqual(errors,[]);
  fs.writeFileSync(path.join(output,'gait-report.json'),JSON.stringify({build,walk,retreat,samples,errors},null,2));
  console.log(build, {walk,retreat});
};
