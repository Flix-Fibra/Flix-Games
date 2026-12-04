// Run through browser-qa.cjs with QA_MOVEMENT_ONLY=1 against the local preview.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

// This recorder samples the rendered canvas on animation frames. Inputs always come
// through Chrome's keyboard/touch pipeline, including its real pointer capture.
function recordMovement(direction) {
  window.movementRecording?.stop();
  const trace = [], pictures = new Map();
  const canvas = document.querySelector('#stage canvas');
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 1800000});
  const video = new Promise((resolve, reject) => {
    const chunks = [];
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = e => reject(e.error);
    recorder.onstop = () => {
      for (const track of stream.getTracks()) track.stop();
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob(chunks, {type: recorder.mimeType}));
    };
  });
  let lastTick = -1, frameId, airborne = false, walkingAt = null;
  const picture = (label, s) => {
    if (pictures.has(label)) return;
    const cell = document.createElement('canvas');
    cell.width = 400; cell.height = 352;
    const ctx = cell.getContext('2d');
    const middle = ((s.x + s.cpuX) / 2 - s.camera.left) * s.camera.zoom;
    const cropWidth = 480 * cell.width / cell.height;
    const x = Math.max(0, Math.min(canvas.width - cropWidth, middle - cropWidth / 2));
    ctx.drawImage(canvas, x, 30, cropWidth, 480, 0, 0, cell.width, cell.height);
    pictures.set(label, cell);
  };
  function frame() {
    const m = window.__fighters.match;
    const [p, c] = m.fighters;
    if (m.phase === 'fight' && m.tick !== lastTick) {
      if (recorder.state === 'inactive') recorder.start();
      const camera = window.__fighters.camera;
      const s = { tick: m.tick, x: p.x, y: p.y, vy: p.vy, facing: p.facing, dash: p.dash,
        walking: p.walking, stun: p.stun, cpuX: c.x, cpuY: c.y, cpuCrouch: c.crouch,
        cpuMove: c.move, cpuFacing: c.facing, cpuWalking: c.walking,
        camera: camera ? {left: camera.left, top: camera.top, width: camera.width, zoom: camera.zoom} : {left: 0, top: 0, width: 960, zoom: 1} };
      trace.push(s);
      lastTick = m.tick;
      if (!airborne && p.walking && p.y === 0) {
        walkingAt ??= m.tick;
        const step = Math.floor((m.tick - walkingAt) / 4);
        if (step < 4) picture('Passo ' + (step + 1), s);
      }
      if (p.y > 0) {
        airborne = true;
        if (p.vy > 0 && p.y > 45) picture('Subida', s);
        if ((p.x - c.x) * direction >= 0) picture('Troca de lado', s);
        if (p.vy < 0 && p.y < 135) picture('Descida', s);
      } else if (airborne) picture('Pouso', s);
    }
    frameId = requestAnimationFrame(frame);
  }
  frame();
  window.movementRecording = {
    trace, pictures, video, stop() {
      cancelAnimationFrame(frameId);
      if (recorder.state === 'recording') recorder.stop();
    },
    sheet() {
      const labels = [...pictures.keys()];
      const sheet = document.createElement('canvas');
      const columns = Math.min(4, labels.length);
      sheet.width = 400 * columns; sheet.height = 384 * Math.ceil(labels.length / columns);
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#101623'; ctx.fillRect(0, 0, sheet.width, sheet.height);
      labels.forEach((label, n) => {
        const x = n % columns * 400, y = Math.floor(n / columns) * 384;
        ctx.drawImage(pictures.get(label), x, y);
        ctx.font = '17px sans-serif'; ctx.fillStyle = '#ffffff';
        ctx.fillText(label, x + 12, y + 375);
      });
      return sheet.toDataURL('image/webp', .89).split(',')[1];
    }
  };
}

module.exports = async function movementQa({send, evaluate, key, output, errors}) {
  const scenarios = [
    { name: 'brasa-wasd-direita', character: 'brasa', direction: 1, input: 'wasd' },
    { name: 'nilo-setas-esquerda', character: 'nilo', direction: -1, input: 'arrows' },
    { name: 'brasa-dois-toques-esquerda', character: 'brasa', direction: -1, input: 'twoTouch' },
    { name: 'nilo-arrasto-direita', character: 'nilo', direction: 1, input: 'drag' },
    { name: 'brasa-partida-normal', character: 'brasa', direction: 1, input: 'wasd', fromSpawn: true },
  ];
  const report = { browser: (await send('Browser.getVersion', {}, undefined)).product, scenarios: [] };
  const buttonCenter = async (control, id) => ({
    ...await evaluate(`(() => {
      const r = document.querySelector('[data-control="${control}"]').getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`), id
  });
  const touch = (type, touchPoints) => send('Input.dispatchTouchEvent', {type, touchPoints});
  const until = (predicate, limit = 5000) => evaluate(`new Promise(resolve => {
    const deadline = performance.now() + ${limit};
    function frame() {
      if (${predicate}) resolve(true);
      else if (performance.now() >= deadline) resolve(false);
      else requestAnimationFrame(frame);
    }
    frame();
  })`);
  async function startRound(character, mobile, opening) {
    await send('Emulation.setTouchEmulationEnabled', {enabled: mobile, maxTouchPoints: 3});
    await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 844 : 1280,
      height: mobile ? 390 : 800, deviceScaleFactor: 1, mobile });
    await evaluate(`(() => {
      if (__fighters.mode === 'play') document.getElementById('pause-button').click();
      if (__fighters.mode === 'pause') document.getElementById('back').click();
      document.querySelector('[data-character="${character}"]').click();
      document.getElementById('difficulty').value = 'normal';
      document.getElementById('start').click();
    })()`);
    if (opening) {
      // Mirror the same opening. Hold the initial special meter empty and cover
      // the short approach with a dodge cooldown so an escape isn't scored as a
      // failed jump. Movement and attacks remain active. The fromSpawn run uses
      // the ordinary match with no setup or changes to either fighter.
      await evaluate(`(() => {
        const m = __fighters.match, [p,c] = m.fighters;
        p.x = ${opening.playerX}; c.x = ${opening.cpuX};
        p.facing = Math.sign(c.x - p.x); c.facing = -p.facing;
        c.energy = 0; c.dodgeCooldown = 65; m.phaseTime = 1;
      })()`);
    }
  }
  for (const s of scenarios) {
    const mobile = s.input === 'twoTouch' || s.input === 'drag';
    const x = s.direction === 1 ? 280 : 680;
    await startRound(s.character, mobile, s.fromSpawn ? null : {playerX: x, cpuX: x + s.direction * 260});
    const side = s.direction === 1 ? 'right' : 'left';
    const directionKey = s.input === 'arrows' ? (s.direction === 1 ? 'ArrowRight' : 'ArrowLeft')
      : (s.direction === 1 ? 'KeyD' : 'KeyA');
    const jumpKey = s.input === 'arrows' ? 'ArrowUp' : 'KeyW';
    const lateral = mobile && await buttonCenter(side, 1), up = mobile && await buttonCenter('up', 2);
    await evaluate(`(${recordMovement.toString()})(${s.direction})`);
    assert.ok(await until("__fighters.match.phase === 'fight'"), 'round starts');
    if (mobile) await touch('touchStart', [lateral]);
    else await key(directionKey);
    const inRange = await until(`(() => {
      const [p,c] = __fighters.match.fighters;
      const gap = (c.x - p.x) * ${s.direction};
      return gap <= 120 && gap > 0 && p.y === 0 && !p.stun && !p.move && !__fighters.match.freeze;
    })()`);
    const launch = await evaluate('__fighters.match.fighters.map(f => ({x:f.x,y:f.y,hp:f.hp,move:f.move}))');
    if (s.input === 'twoTouch') await touch('touchStart', [lateral, up]);
    else if (s.input === 'drag') await touch('touchMove', [{...lateral, y: lateral.y - 31}]);
    else await key(jumpKey);
    const didJump = await until('movementRecording.trace.some(f => f.y > 10)', 1400);
    if (mobile && didJump) {
      await until('movementRecording.trace.some(f => f.y > 175)', 1000);
      const r = await send('Page.captureScreenshot', {format: 'png'});
      fs.writeFileSync(path.join(output, s.name + '-tela.png'), Buffer.from(r.data, 'base64'));
    }
    if (mobile) await touch('touchEnd', []);
    else { await key(jumpKey, 'keyUp'); await key(directionKey, 'keyUp'); }
    if (didJump && await until("movementRecording.pictures.has('Pouso')", 2300)) {
      const tick = await evaluate('__fighters.match.tick');
      await until('__fighters.match.tick >= ' + (tick + 10) + ' && !__fighters.match.fighters[0].stun');
    }
    await evaluate('movementRecording.stop()');
    const video = await evaluate('movementRecording.video');
    fs.writeFileSync(path.join(output, s.name + '.webm'), Buffer.from(video, 'base64'));
    const trace = await evaluate('movementRecording.trace');
    const images = await evaluate('[...movementRecording.pictures.keys()]');
    if (images.length) {
      const data = await evaluate('movementRecording.sheet()');
      fs.writeFileSync(path.join(output, s.name + '.webp'), Buffer.from(data, 'base64'));
    }
    const firstAir = trace.findIndex(f => f.y > 0);
    const air = firstAir < 0 ? [] : trace.slice(firstAir);
    const landingIndex = air.findIndex(f => f.y === 0);
    const flight = landingIndex < 0 ? air : air.slice(0, landingIndex);
    const landing = air[landingIndex];
    // A CPU counter-hit can keep the fighter in hitstun through touchdown.
    const actionableLanding = landing && air.slice(landingIndex).find(f => !f.stun && f.y === 0);
    const cross = flight.find(f => (f.x - f.cpuX) * s.direction >= 0);
    const cpuActed = trace.some(f => f.cpuWalking || f.cpuMove);
    const headline = {
      ...s, launch, images, peak: Math.max(0, ...flight.map(f => f.y)),
      crossingHeight: cross ? Math.round(cross.y - cross.cpuY) : null,
      airborneTravel: landing && Math.round((landing.x - air[0].x) * s.direction),
      landingGap: landing && Math.round((landing.x - landing.cpuX) * s.direction),
      landingFacing: landing?.facing, recoveredFacing: actionableLanding?.facing, cpuActed
    };
    const checks = {
      walked: trace.some(f => f.walking), approached: inRange, tookOff: didJump,
      roseAndFell: flight.some(f => f.vy > 0) && flight.some(f => f.vy < 0),
      clearedHead: !!cross && cross.y - cross.cpuY >= (cross.cpuCrouch ? 108 : s.character === 'brasa' ? 207 : 184) - 10,
      landedAcross: !!landing && headline.landingGap >= 40 && headline.airborneTravel >= 100,
      facedOpponent: actionableLanding?.facing === -s.direction,
      normalCpuActive: cpuActed,
    };
    report.scenarios.push({...headline, checks});
    fs.writeFileSync(path.join(output, s.name + '.json'), JSON.stringify({ ...headline, checks, trace }, null, 2));
    console.log(s.name, JSON.stringify(checks));
  }
  const mobility = await require('./dash-camera-qa.cjs')({
    send, evaluate, key, touch, buttonCenter, until, startRound, output,
    record: direction => evaluate(`(${recordMovement.toString()})(${direction})`),
  });
  report.dashes = mobility.dashes;
  report.camera = mobility.camera;
  report.errors = errors;
  fs.writeFileSync(path.join(output, 'movement-report.json'), JSON.stringify(report, null, 2));
  assert.deepEqual(errors, []);
  for (const s of [...report.scenarios, ...report.dashes, ...report.camera]) {
    for (const [label, ok] of Object.entries(s.checks)) assert.ok(ok, s.name + ' / ' + label);
  }
};
