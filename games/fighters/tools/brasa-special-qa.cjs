const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {observeDrawing} = require('./ending-qa.cjs');

// Stop the automatic clock while stepping the production match. Phaser continues drawing.
async function traceCast(attacker, direction, variant, stance) {
  const m = window.__fighters.match;
  const step = Object.getPrototypeOf(m).step.bind(m);
  m.step = () => {};
  m.startRound();
  m.phase = 'fight';
  const slot = m.fighters.findIndex(f => f.char === attacker);
  const caster = m.fighters[slot], defender = m.fighters[1-slot];
  caster.x = 480 - 144 * direction;
  defender.x = 480 + 144 * direction;
  const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));
  const canvas = document.querySelector('#stage canvas');
  const scene = canvas.getContext('2d');
  const capture = () => canvas.toDataURL('image/webp', .94).split(',')[1];
  function coreVisible(shot) {
    const {left,top,zoom} = window.__fighters.camera;
    const x = Math.round((shot.x + shot.dir * 9 - left) * zoom);
    const y = Math.round((430 - shot.y - top) * zoom);
    const [r,g,b] = scene.getImageData(x,y,1,1).data;
    return attacker === 'brasa' ? r >= 249 && g >= 249 && Math.abs(b - 219) < 10
      : Math.abs(r - 241) < 8 && g >= 249 && b >= 249;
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
  const visible = [], speeds = new Set();
  let release, drawing, first, last, contact, crossing, approach, launchTailPixels, heightChanged = false;
  for (let i = 0; i < 88; i++) {
    const input = i === 0 ? {crouch:variant === 'low', jump:variant === 'air', attack:'special'} : {};
    const evade = {crouch:stance === 'crouch' || stance === 'guard', block:stance === 'guard',
      jump:stance === 'jump' && i === (attacker === 'brasa' ? 39 : 31)};
    step(slot === 0 ? [input,evade] : [evade,input]);
    const shot = m.shots[0];
    if (shot) {
      if (!first) {
        first = {x:shot.x, y:shot.y, feet:caster.y, crouch:caster.crouch};
        await nextPaint();
        drawing = window.fighterDrawings[attacker];
        release = capture();
        visible.push(coreVisible(shot));
        if (attacker === 'brasa') launchTailPixels = tailPixelsBehindPalm(shot);
      }
      if (last) speeds.add((shot.x-last.x)*direction);
      last = {x:shot.x,y:shot.y};
      heightChanged ||= shot.y !== first.y || shot.dir !== direction;
      if (visible.length === 1 && Math.abs(shot.x - first.x) >= 70) {
        await nextPaint();
        visible.push(coreVisible(shot));
      }
      if (!approach && stance === 'crouch' && (defender.x - shot.x) * direction <= 75) {
        await nextPaint();
        approach = capture();
      }
      if (!crossing && (defender.x - shot.x) * direction < 30) {
        await nextPaint();
        crossing = capture();
      }
    }
    if (!contact && m.impacts.length) {
      contact = {x:m.impacts[0].x, y:m.impacts[0].y, feet:defender.y, blocked:m.impacts[0].blocked};
      await nextPaint();
      crossing = capture();
    }
  }
  delete m.step;
  return {attacker,direction,variant,stance,first,last,heightChanged,speeds:[...speeds],visible,launchTailPixels,drawing,contact,hp:defender.hp,release,crossing,approach};
}

// Use the displayed pixels to measure clearance per column across the whole pass.
// The pause overlay is outside the canvas. It fixes the camera while we advance the match.
async function traceDuck(attacker, direction) {
  const m = window.__fighters.match;
  m.startRound(); m.phase = 'fight';
  const slot = m.fighters.findIndex(f => f.char === attacker);
  const caster = m.fighters[slot], defender = m.fighters[1-slot];
  caster.x = 480 - 144 * direction; defender.x = 480 + 144 * direction;
  const step = (attack = {}) => {
    const defend = {crouch:true};
    m.step(slot === 0 ? [attack,defend] : [defend,attack]);
  };
  const paint = () => new Promise(resolve => requestAnimationFrame(resolve));
  for (let i = 0; i < 8; i++) { step(); await paint(); }
  const canvas = document.querySelector('#stage canvas'), ctx = canvas.getContext('2d');
  const {bounds} = await window.endingPixels(defender.char);
  const x = Math.floor(bounds.left), y = Math.floor(bounds.top) - 65;
  const w = Math.ceil(bounds.right) - x, h = Math.ceil(bounds.bottom) - y;
  const pixels = () => ctx.getImageData(x,y,w,h).data;
  const different = (a,b,k) => Math.max(Math.abs(a[k]-b[k]), Math.abs(a[k+1]-b[k+1]), Math.abs(a[k+2]-b[k+2])) >= 12;
  const settled = pixels(), realX = defender.x;
  defender.x += 1400; await paint();
  const background = pixels();
  defender.x = realX; await paint();
  const tops = Array(w).fill(h);
  for (let col = 0; col < w; col++) {
    for (let row = 0; row < h; row++) {
      if (different(settled,background,4*(row*w+col))) { tops[col] = row; break; }
    }
  }
  let minClearance = Infinity, sampledFrames = 0, crossed = false, screenshot;
  for (let i = 0; i < 110; i++) {
    step(i === 0 ? {attack:'special'} : {});
    const shot = m.shots[0];
    if (!shot) continue;
    const distance = (shot.x - defender.x) * direction;
    if (distance > 120) { crossed = true; break; }
    if (distance < -100) continue;
    await paint();
    const scene = pixels();
    // Compare at the same simulation tick, so ambient animation and the
    // fighter's own drawing cannot be mistaken for projectile pixels.
    const shots = m.shots;
    m.shots = []; await paint();
    const withoutShot = pixels();
    m.shots = shots; await paint();
    let clearance = Infinity;
    for (let col = 0; col < w; col++) {
      if (tops[col] === h) continue;
      for (let row = h-1; row >= 0; row--) {
        if (different(scene,withoutShot,4*(row*w+col))) {
          clearance = Math.min(clearance, tops[col]-row-1);
          break;
        }
      }
    }
    if (Number.isFinite(clearance)) {
      sampledFrames++;
      if (clearance < minClearance) {
        minClearance = clearance;
        screenshot = canvas.toDataURL('image/webp',.95).split(',')[1];
      }
    }
  }
  return {attacker,defender:defender.char,direction,hp:defender.hp,crossed,sampledFrames,minClearance,screenshot};
}

// Keep the ordinary keyboard / pointer handlers and simulation clock. Only replace CPU decisions.
function prepareInputCase(variant) {
  const m = window.__fighters.match;
  m.startRound();
  m.phase = 'fight';
  const step = Object.getPrototypeOf(m).step.bind(m);
  window.castGesture = {};
  m.step = ([player]) => {
    step([player,{crouch:variant === 'low'}]);
    if (m.shots.length && window.castGesture.y === undefined) {
      window.castGesture.y = m.shots[0].y;
      window.castGesture.low = m.fighters[0].crouch;
      window.castGesture.feet = m.fighters[0].y;
    }
    window.castGesture.crossed = m.fighters[1].hp < 100 || m.shots[0]?.x > m.fighters[1].x + 60;
    window.castGesture.hp = m.fighters[1].hp;
  };
}

async function inputCase({send,evaluate,wait,key},variant,device) {
  await evaluate('(' + prepareInputCase.toString() + ')(' + JSON.stringify(variant) + ')');
  const vertical = variant === 'air' ? 'up' : variant === 'low' ? 'down' : null;
  if (device === 'keyboard') {
    const directionKey = vertical === 'up' ? 'KeyW' : 'KeyS';
    if (vertical) await key(directionKey);
    await key('KeyE');
    await wait('__fighters.match.fighters[0].move === "special"');
    await key('KeyE','keyUp');
    if (vertical) await key(directionKey,'keyUp');
  } else {
    const buttons = vertical ? [vertical,'special'] : ['special'];
    const points = await evaluate(JSON.stringify(buttons) + `.map((name,i) => {
      const b = document.querySelector('[data-control="' + name + '"]').getBoundingClientRect();
      return {x:b.x+b.width/2, y:b.y+b.height/2, id:i+1};
    })`);
    if (vertical) await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points.slice(0,1)});
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:points});
    await wait('__fighters.match.fighters[0].move === "special"');
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await wait('window.castGesture.crossed');
  return evaluate('window.castGesture');
}

module.exports = async function checkSpecial({send,evaluate,wait,key,output,errors,url,baseline}) {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'(' + observeDrawing.toString() + ')()'});
  await send('Page.navigate',{url});
  await wait('window.__fighters && window.fighterDrawings?.brasa && window.fighterDrawings?.nilo');
  await evaluate('document.querySelector("[data-character=brasa]").click(); document.getElementById("start").click()');
  const cases = [], ducks = [], gestures = [];
  const attackers = baseline ? ['brasa'] : ['brasa','nilo'];
  const variants = baseline ? ['normal','low'] : ['normal','low','air'];
  for (const attacker of attackers) {
    for (const direction of [1,-1]) {
      for (const variant of variants) {
        const stances = variant === 'air' ? ['stand','jump'] : ['stand','crouch','jump','guard'];
        for (const stance of stances) {
          const args = [attacker,direction,variant,stance].map(x => JSON.stringify(x)).join(',');
          const {release,crossing,approach,...r} = await evaluate('(' + traceCast.toString() + ')(' + args + ')');
          const name = [attacker,direction > 0 ? 'direita' : 'esquerda',variant,stance].join('-');
          const images = stance === 'crouch' ? {release,approach,crossing} : {release,crossing};
          for (const [stage,frame] of Object.entries(images)) {
            assert.ok(frame, name + ' ' + stage);
            fs.writeFileSync(path.join(output,name + '-' + stage + '.webp'),Buffer.from(frame,'base64'));
          }
          cases.push(r);
        }
      }
    }
  }
  await evaluate('document.getElementById("pause-button").click()');
  for (const attacker of ['brasa','nilo']) {
    for (const direction of [1,-1]) {
      const {screenshot,...r} = await evaluate('(' + traceDuck.toString() + ')(' + JSON.stringify(attacker) + ',' + direction + ')');
      if (screenshot) fs.writeFileSync(path.join(output,'esquiva-'+r.defender+'-'+direction+'.webp'),Buffer.from(screenshot,'base64'));
      ducks.push(r);
    }
  }
  await evaluate('document.getElementById("resume").click()');
  for (const device of ['keyboard','touch']) {
    if (device === 'touch') {
      await send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
      await send('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
    }
    for (const attacker of attackers) {
      await evaluate('document.getElementById("back").click(); document.querySelector("[data-character='+attacker+']").click(); document.getElementById("start").click()');
      for (const variant of variants) {
        const metrics = await inputCase({send,evaluate,wait,key},variant,device);
        gestures.push({attacker,variant,device,...metrics});
      }
    }
  }
  const build = await evaluate("document.querySelector('script[type=module]').getAttribute('src')");
  fs.writeFileSync(path.join(output,'special.json'),JSON.stringify({build,cases,ducks,gestures,errors},null,2));
  assert.deepEqual(errors,[]);
  for (const r of cases) {
    const label = [r.attacker,r.variant,r.stance,r.direction].join('/');
    assert.ok(!r.heightChanged && (r.last.x - r.first.x) * r.direction > 0,label+' horizontal trajectory');
    assert.deepEqual(r.speeds,[6],label+' distance per tick');
    assert.deepEqual(r.visible,[true,true],label+' projectile core on the simulated path');
    if (r.attacker === 'brasa') assert.ok(baseline ? r.launchTailPixels > 100 : r.launchTailPixels === 0, label+' launch trail');
    assert.equal(r.first.crouch,r.variant === 'low' && !baseline,label+' crouch');
    assert.equal(r.first.feet > 0,r.variant === 'air',label+' elevation at release');
    const connects = r.variant === 'air' ? r.stance === 'jump' :
      r.stance === 'stand' || (r.variant === 'low' && !baseline && ['crouch','guard'].includes(r.stance));
    const hp = connects ? (r.stance === 'guard' ? 99 : 84) : 100;
    assert.equal(r.hp,hp,label+' defender HP');
    if (connects && r.variant === 'air') assert.ok(r.contact.feet > 0,label+' airborne contact');
  }
  for (const attacker of attackers) {
    const casts = cases.filter(r => r.attacker === attacker && r.direction === 1 && r.stance === 'stand');
    const [normal,low,air] = casts;
    assert.ok(baseline ? low.first.y === normal.first.y : low.first.y < normal.first.y);
    if (air) assert.ok(air.first.y > normal.first.y);
    assert.equal(new Set(casts.map(r=>r.drawing)).size,baseline ? 1 : variants.length,attacker+' distinct release drawings');
  }
  if (!baseline) {
    for (const r of ducks) {
      assert.ok(r.crossed && r.hp === 100,'High special should clear a ducking fighter: '+JSON.stringify(r));
      assert.ok(r.sampledFrames > 5 && r.minClearance > 0,'Expected visible space above the fighter: '+JSON.stringify(r));
    }
  }
  for (const g of gestures) {
    const cast = cases.find(r=>r.attacker === g.attacker && r.variant === g.variant);
    assert.equal(g.low,cast.first.crouch);
    assert.equal(g.feet > 0,g.variant === 'air');
    assert.ok(Math.abs((g.y-g.feet)-(cast.first.y-cast.first.feet)) < .01, g.attacker+'/'+g.variant+' release anchor');
    assert.equal(g.hp, g.variant === 'air' || (baseline && g.variant === 'low') ? 100 : 84);
  }
  console.log('Verified '+cases.length+' special scenarios, '+ducks.length+' crouch passes and '+gestures.length+' input combinations.', {build,ducks});
};
