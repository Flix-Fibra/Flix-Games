const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {observeDrawing} = require('./ending-qa.cjs');

// Stop the automatic clock while stepping the production match. Phaser continues drawing.
async function traceCast(direction, low, stance) {
  const m = window.__fighters.match;
  const step = Object.getPrototypeOf(m).step.bind(m);
  m.step = () => {};
  m.startRound();
  m.phase = 'fight';
  const [brasa,nilo] = m.fighters;
  brasa.x = 480 - 144 * direction;
  nilo.x = 480 + 144 * direction;
  const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));
  const canvas = document.querySelector('#stage canvas');
  const scene = canvas.getContext('2d');
  const capture = () => canvas.toDataURL('image/webp', .94).split(',')[1];
  function coreVisible(shot) {
    const {left,top,zoom} = window.__fighters.camera;
    const x = Math.round((shot.x + shot.dir * 9 - left) * zoom);
    const y = Math.round((430 - shot.y - top) * zoom);
    const [r,g,b] = scene.getImageData(x,y,1,1).data;
    return r >= 249 && g >= 249 && Math.abs(b - 219) < 10;
  }
  function tailPixelsBehindPalm(shot) {
    const {left,top,zoom} = window.__fighters.camera;
    // Inspect the segment over the forearms, excluding the core and the fingers.
    const x = Math.round((shot.x - (shot.dir === 1 ? 54 : -23) - left) * zoom);
    const y = Math.round((430 - shot.y - 17 - top) * zoom);
    const pixels = scene.getImageData(x,y,Math.round(31*zoom),Math.round(34*zoom)).data;
    let count = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const [r,g,b] = pixels.subarray(i,i+3);
      if ((r === 243 && g === 83 && b === 39) || (r === 255 && g === 188 && b === 64)) count++;
    }
    return count;
  }
  const visible = [];
  let release, drawing, first, last, contact, crossing, approach, launchTailPixels, heightChanged = false;
  for (let i = 0; i < 88; i++) {
    const input = i === 0 ? {crouch:low, attack:'special'} : {};
    step([input, {crouch:stance === 'crouch', jump:stance === 'jump' && i === 39}]);
    const shot = m.shots[0];
    if (shot) {
      if (!first) {
        first = {x:shot.x, y:shot.y, crouch:brasa.crouch};
        await nextPaint();
        drawing = window.fighterDrawings.brasa;
        release = capture();
        visible.push(coreVisible(shot));
        launchTailPixels = tailPixelsBehindPalm(shot);
      }
      last = {x:shot.x,y:shot.y};
      heightChanged ||= shot.y !== first.y || shot.dir !== direction;
      if (visible.length === 1 && Math.abs(shot.x - first.x) >= 70) {
        await nextPaint();
        visible.push(coreVisible(shot));
      }
      if (!approach && stance === 'crouch' && (nilo.x - shot.x) * direction <= 75) {
        await nextPaint();
        approach = capture();
      }
      if (!crossing && (nilo.x - shot.x) * direction < 30) {
        await nextPaint();
        crossing = capture();
      }
    }
    if (!contact && m.impacts.length) {
      contact = {x:m.impacts[0].x, y:m.impacts[0].y};
      await nextPaint();
      crossing = capture();
    }
  }
  delete m.step;
  return {direction,low,stance,first,last,heightChanged,visible,launchTailPixels,drawing,contact,hp:nilo.hp,release,crossing,approach};
}

// Keep the ordinary keyboard / pointer handlers and simulation clock. Only replace CPU decisions.
function prepareInputCase() {
  const m = window.__fighters.match;
  m.startRound();
  m.phase = 'fight';
  const step = Object.getPrototypeOf(m).step.bind(m);
  window.castGesture = {};
  m.step = ([player]) => {
    step([player,{crouch:true}]);
    if (m.shots.length && window.castGesture.y === undefined) {
      window.castGesture.y = m.shots[0].y;
      window.castGesture.low = m.fighters[0].crouch;
    }
    window.castGesture.crossed = m.fighters[1].hp < 100 || m.shots[0]?.x > m.fighters[1].x + 60;
    window.castGesture.hp = m.fighters[1].hp;
  };
}

module.exports = async function checkSpecial({send,evaluate,wait,key,output,errors,url,baseline}) {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'(' + observeDrawing.toString() + ')()'});
  await send('Page.navigate',{url});
  await wait('window.__fighters && window.fighterDrawings?.brasa && window.fighterDrawings?.nilo');
  await evaluate('document.querySelector("[data-character=brasa]").click(); document.getElementById("start").click()');
  const cases = [];
  for (const direction of [1,-1]) {
    for (const low of [false,true]) {
      for (const stance of ['stand','crouch','jump']) {
        const {release,crossing,approach,...r} = await evaluate('(' + traceCast.toString() + ')(' + [direction,low,JSON.stringify(stance)].join(',') + ')');
        const name = [direction > 0 ? 'direita' : 'esquerda',low ? 'baixo' : 'normal',stance].join('-');
        const images = stance === 'crouch' ? {release,approach,crossing} : {release,crossing};
        for (const [stage,frame] of Object.entries(images)) {
          assert.ok(frame, name + ' ' + stage);
          fs.writeFileSync(path.join(output,name + '-' + stage + '.webp'),Buffer.from(frame,'base64'));
        }
        cases.push(r);
      }
    }
  }
  const gestures = {};
  await evaluate('(' + prepareInputCase.toString() + ')()');
  await key('KeyS'); await key('KeyE');
  await wait('__fighters.match.fighters[0].move === "special"');
  await key('KeyE','keyUp'); await key('KeyS','keyUp');
  await wait('window.castGesture.crossed');
  gestures.keyboard = await evaluate('window.castGesture');
  await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
  await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
  await evaluate('(' + prepareInputCase.toString() + ')()');
  const [down, special] = await evaluate(`['down','special'].map((name,i) => {
    const b = document.querySelector('[data-control="' + name + '"]').getBoundingClientRect();
    return {x:b.x+b.width/2, y:b.y+b.height/2, id:i+1};
  })`);
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[down]});
  await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[down,special]});
  await wait('__fighters.match.fighters[0].move === "special"');
  await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await wait('window.castGesture.crossed');
  gestures.touch = await evaluate('window.castGesture');
  const build = await evaluate("document.querySelector('script[type=module]').getAttribute('src')");
  fs.writeFileSync(path.join(output,'special.json'),JSON.stringify({build,cases,gestures,errors},null,2));
  assert.deepEqual(errors,[]);
  const high = cases.find(r => !r.low).first.y;
  const low = cases.find(r => r.low).first.y;
  for (const r of cases) {
    assert.ok(!r.heightChanged && (r.last.x - r.first.x) * r.direction > 0);
    assert.deepEqual(r.visible,[true,true], 'Drawn flame core should follow the simulated height');
    assert.ok(baseline ? r.launchTailPixels > 100 : r.launchTailPixels === 0, 'Tail pixels over forearms: ' + r.launchTailPixels);
    assert.equal(r.first.y,r.low ? low : high);
    assert.equal(r.first.crouch, r.low && !baseline);
    const hits = r.stance === 'stand' || (r.stance === 'crouch' && !baseline);
    assert.equal(r.hp, hits ? 84 : 100);
  }
  assert.ok(baseline ? low === high : low < high);
  assert.equal(cases.find(r => r.low).drawing === cases.find(r => !r.low).drawing, baseline);
  for (const gesture of Object.values(gestures)) {
    assert.equal(gesture.y,low);
    assert.equal(gesture.hp,baseline ? 100 : 84);
  }
  console.log('Validated 12 Brasa fireball scenarios, keyboard and two-finger touch.', {high, low, build});
};
