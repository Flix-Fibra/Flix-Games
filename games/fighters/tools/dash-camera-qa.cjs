const fs = require('node:fs');
const path = require('node:path');

module.exports = async function checkDashAndCamera({
  send, evaluate, key, touch, buttonCenter, until, startRound, record, output
}) {
  const dashes = [], camera = [];
  async function screenshot(name) {
    const result = await send('Page.captureScreenshot', {format: 'png'});
    fs.writeFileSync(path.join(output, name + '.png'), Buffer.from(result.data, 'base64'));
  }
  async function finishRecording(name) {
    await evaluate('movementRecording.stop()');
    const data = await evaluate('movementRecording.video');
    fs.writeFileSync(path.join(output, name + '.webm'), Buffer.from(data, 'base64'));
    return evaluate('movementRecording.trace');
  }
  const tickNow = () => evaluate('__fighters.match.tick');
  const nextTicks = async count => until('__fighters.match.tick >= ' + ((await tickNow()) + count));
  for (const device of ['wasd', 'setas', 'toque']) {
    const selected = device === 'setas' ? 'nilo' : 'brasa';
    for (const direction of [-1, 1]) {
      const right = direction > 0, mobile = device === 'toque';
      const name = 'dash-' + device + (right ? '-direita' : '-esquerda');
      const code = device === 'setas' ? (right ? 'ArrowRight' : 'ArrowLeft') : (right ? 'KeyD' : 'KeyA');
      // Facing right gives one advance and one guarded retreat per device.
      await startRound(selected, mobile, {playerX: 480, cpuX: 780});
      const character = await evaluate('__fighters.match.fighters[0].char');
      const point = mobile && await buttonCenter(right ? 'right' : 'left', 1);
      const press = () => mobile ? touch('touchStart', [point]) : key(code);
      const release = () => mobile ? touch('touchEnd', []) : key(code, 'keyUp');
      await record(direction);
      await until("__fighters.match.phase === 'fight'");
      await press();
      const firstTick = await tickNow();
      await nextTicks(2);
      await release();
      await nextTicks(1);
      const before = await evaluate('__fighters.match.fighters[0].x');
      const secondTick = await tickNow();
      const firstTapped = await evaluate('movementRecording.trace.some(f => f.dash > 0)');
      await press();
      const started = await until('movementRecording.trace.some(f => f.dash > 0)', 600);
      await release();
      if (started) await until('__fighters.match.fighters[0].dash === 0');
      await nextTicks(3);
      const trace = await finishRecording(name);
      const steps = trace.filter(f => f.dash > 0);
      const maxSpeed = Math.max(0, ...trace.slice(1).map((f, i) =>
        (f.x - trace[i].x) * direction / (f.tick - trace[i].tick)));
      const distance = (trace.at(-1).x - before) * direction;
      const checks = {
        selectedFighter: character === selected,
        singleTapWalked: !firstTapped && trace.some(f => f.tick <= secondTick && f.walking),
        quickDoubleTap: secondTick - firstTick <= 12 && started,
        movedInDirection: distance > 50 && maxSpeed > 5,
        returnedToNeutral: steps.length > 0 && trace.at(-1).dash === 0,
      };
      const result = {name, character, firstTick, secondTick, distance, maxSpeed,
        sampledDashSteps: steps.length, checks};
      dashes.push(result);
      fs.writeFileSync(path.join(output, name + '.json'), JSON.stringify({...result, trace}, null, 2));
      console.log(name, JSON.stringify(checks));

      const airName = name.replace('dash-', 'dash-aereo-');
      await startRound(selected,mobile,{playerX:480,cpuX:811});
      await until("__fighters.match.phase === 'fight'");
      await evaluate(`(() => {
        const m = __fighters.match, advance = m.step.bind(m);
        window.airTrace = [];
        m.step = ([input]) => {
          const p = m.fighters[0], before = p.x;
          advance([input,{}]);
          airTrace.push({tick:m.tick,x:p.x,y:p.y,run:p.dash,used:p.airDashUsed,dx:p.x-before});
        };
      })()`);
      const jumpCode = device === 'setas' ? 'ArrowUp' : 'KeyW';
      const up = mobile && await buttonCenter('up',2);
      await record(direction);
      if (mobile) await touch('touchStart',[up]); else await key(jumpCode);
      await until('airTrace.some(s => s.y > 15)');
      if (mobile) await touch('touchEnd',[]); else await key(jumpCode,'keyUp');
      await press(); await nextTicks(1); await release(); await nextTicks(1); await press();
      const used = await until('airTrace.some(s => s.used && s.run > 0)',650);
      await release();
      await until('airTrace.some(s => s.used && s.run === 0)',650);
      await until('airTrace.at(-1)?.y === 0',1300);
      await finishRecording(airName);
      const samples = await evaluate('delete __fighters.match.step; airTrace');
      const first = samples.findIndex(s => s.used && s.run > 0);
      const burst = first < 0 ? [] : samples.slice(first,first+12);
      const travelled = burst.reduce((total,s) => total+s.dx*direction,0);
      const airChecks = {activatedInAir:used && burst[0].y>0,
        fullDistance:Math.abs(travelled-(right ? 152 : 124.64)) < .1,
        retainedJump:burst.length === 12 && burst.every(s=>s.y>0 && s.used),
        resetOnLanding:samples.at(-1).y===0 && !samples.at(-1).used};
      const airResult = {name:airName,character,travelled,checks:airChecks};
      dashes.push(airResult);
      fs.writeFileSync(path.join(output,airName+'.json'),JSON.stringify({...airResult,samples},null,2));
      console.log(airName, JSON.stringify(airChecks));
    }
  }
  for (const direction of [1, -1]) {
    const right = direction > 0;
    const name = 'camera-' + (right ? 'direita' : 'esquerda');
    // Approach the outer boundary through normal walking, while the live CPU
    // follows. The left run mirrors the same starting positions around x=480.
    const playerX = right ? 768 : 192, cpuX = right ? 192 : 768;
    await startRound('brasa', false, {playerX, cpuX});
    await record(direction);
    await until("__fighters.match.phase === 'fight'");
    await nextTicks(5);
    await screenshot(name + '-inicio');
    const baseline = await evaluate('({...__fighters.camera})');
    const code = right ? 'KeyD' : 'ArrowLeft';
    await key(code);
    const surpassed = await until('__fighters.match.fighters[0].x ' + (right ? '> 1024' : '< -64'), 6500);
    await key(code, 'keyUp');
    await nextTicks(6);
    await screenshot(name + '-extremo');
    const trace = await finishRecording(name);
    const last = trace.at(-1);
    const maxWidth = Math.max(...trace.map(f => f.camera.width));
    const center = c => c.left + c.width / 2;
    const pan = (center(last.camera) - center(baseline)) * direction;
    const margin = Math.min(...trace.flatMap(({camera: c, x, cpuX}) =>
      [x, cpuX].map(worldX => {
        const pixel = (worldX - c.left) * c.zoom;
        return Math.min(pixel, 960 - pixel);
      })));
    const checks = {
      passedOldWall: surpassed, followsPlayers: pan > 30,
      openedAtBoundary: maxWidth - baseline.width > 20,
      bothOnScreen: margin > 35, cpuFollowed: Math.abs(last.cpuX - cpuX) > 30,
    };
    const result = {name, playerX: last.x, rivalX: last.cpuX, baseline,
      finalCamera: last.camera, maxWidth, pan, minimumMarginPx: margin, checks};
    camera.push(result);
    fs.writeFileSync(path.join(output, name + '.json'), JSON.stringify({...result, trace}, null, 2));
    console.log(name, JSON.stringify(checks));
  }
  return {dashes, camera};
};
