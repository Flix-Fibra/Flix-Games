const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {observeDrawing} = require('./ending-qa.cjs');

// Stop the automatic clock while stepping the production match. Phaser continues drawing.
async function traceCast(attacker, direction, variant, stance, baseline) {
  const m = window.__fighters.match;
  const step = Object.getPrototypeOf(m).step.bind(m);
  m.step = () => {};
  m.startRound();
  m.phase = 'fight';
  const slot = m.fighters.findIndex(f => f.char === attacker);
  const caster = m.fighters[slot], defender = m.fighters[1-slot];
  caster.x = 480 - 144 * direction;
  defender.x = 480 + 144 * direction;
  caster.energy = 100;
  const advance = (input,evade) => step(slot === 0 ? [input,evade] : [evade,input]);
  if (variant === 'air') {
    for (let i = 0; i < 12; i++) advance({jump:i === 0},{});
  }
  const nextPaint = () => new Promise(resolve => requestAnimationFrame(resolve));
  const canvas = document.querySelector('#stage canvas');
  const scene = canvas.getContext('2d');
  const capture = () => canvas.toDataURL('image/webp', .94).split(',')[1];
  const releaseAsset = attacker === 'brasa' ? 'phoenix' : 'kamui-spear';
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
  function textureOnPath(shot) {
    const {left,top,zoom} = window.__fighters.camera;
    const x = (shot.x-left)*zoom, y = (430-shot.y-top)*zoom;
    const render = window.specialDraws.findLast(draw => draw.asset === releaseAsset);
    return !!render && render.facing === direction && render.left <= x+4 && render.right >= x-4 && render.top <= y+4 && render.bottom >= y-4;
  }
  const visible = [], speeds = new Set(), ceremony = [];
  const fromCaster = () => {
    const draw = window.specialDraws.findLast(d => d.asset === releaseAsset);
    if (!draw) throw Error('Missing artwork: ' + releaseAsset);
    const {left,zoom} = window.__fighters.camera;
    const ends = [draw.left, draw.right].map(x => ((x / zoom + left) - caster.x) * direction);
    return {rear:Math.min(...ends), front:Math.max(...ends), frame:draw.frame};
  };
  let beforeRelease;
  let frozenSteps = 0, movedDuringFreeze = false, jumped = false;
  let release, drawing, first, last, contact, crossing, approach, approachDrawing, launchTailPixels, heightChanged = false;
  for (let i = 0; i < 172; i++) {
    const input = i === 0 ? {crouch:variant === 'low', attack:'special'} : {};
    const approaching = m.shots[0] && (defender.x-m.shots[0].x)*direction <= 141;
    const evade = {crouch:stance === 'crouch' || stance === 'guard', block:stance === 'guard',
      jump:stance === 'jump' && !jumped && !!approaching};
    jumped ||= evade.jump;
    const signature = () => [m.tick,m.timer,caster.x,caster.y,defender.x,defender.y,defender.energy,defender.hp].join(',');
    const wasPresenting = m.presenting, before = wasPresenting && signature();
    advance(input,evade);
    if (!baseline && wasPresenting && caster.age === 47) {
      window.specialDraws.length = 0;
      await nextPaint();
      beforeRelease = fromCaster();
    }
    if (wasPresenting) {
      frozenSteps++;
      movedDuringFreeze ||= before !== signature();
      if (direction === 1 && variant === 'normal' && stance === 'stand' && [4,10,18,29,41,48].includes(caster.age)) {
        window.specialDraws.length = 0;
        await nextPaint();
        ceremony.push({age:caster.age,drawing:window.fighterDrawings[attacker],
          effect:window.specialDraws.at(-1),image:capture()});
      }
    }
    const shot = m.shots[0];
    if (shot) {
      if (!first) {
        first = {x:shot.x, y:shot.y, feet:caster.y, crouch:caster.crouch,delay:shot.launchDelay};
        window.specialDraws.length = 0;
        window.qaPaintOrder = [];
        await nextPaint();
        drawing = window.fighterDrawings[attacker];
        release = capture();
        if (!baseline) first.art = {held:beforeRelease, flight:fromCaster()};
        visible.push(baseline ? coreVisible(shot) : textureOnPath(shot));
        first.depthOrder = window.qaPaintOrder.slice();
        delete window.qaPaintOrder;
        if (attacker === 'brasa' && baseline) launchTailPixels = tailPixelsBehindPalm(shot);
      }
      if (last) speeds.add(Number(((shot.x-last.x)*direction).toFixed(3)));
      last = {x:shot.x,y:shot.y};
      heightChanged ||= shot.y !== first.y || shot.dir !== direction;
      if (visible.length === 1 && Math.abs(shot.x - first.x) >= 70) {
        window.specialDraws.length = 0;
        await nextPaint();
        visible.push(baseline ? coreVisible(shot) : textureOnPath(shot));
        if (ceremony.length) ceremony.push({age:caster.age,drawing:window.fighterDrawings[attacker],effect:window.specialDraws.at(-1),image:capture()});
      }
      if (!approach && stance === 'crouch' && (defender.x - shot.x) * direction <= 75) {
        await nextPaint();
        approach = capture();
        approachDrawing = window.fighterDrawings[defender.char];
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
  return {attacker,direction,variant,stance,first,last,heightChanged,speeds:[...speeds],visible,launchTailPixels,drawing,approachDrawing,contact,hp:defender.hp,release,crossing,approach,ceremony,frozenSteps,movedDuringFreeze};
}

// Use the displayed pixels to measure clearance per column across the whole pass.
// The pause overlay is outside the canvas. It fixes the camera while we advance the match.
async function traceDuck(attacker, direction) {
  const m = window.__fighters.match;
  m.startRound(); m.phase = 'fight';
  const slot = m.fighters.findIndex(f => f.char === attacker);
  const caster = m.fighters[slot], defender = m.fighters[1-slot];
  caster.energy = 100;
  caster.x = 480 - 144 * direction; defender.x = 480 + 144 * direction;
  const step = (attack = {}, defend = {crouch:true}) => m.step(slot === 0 ? [attack,defend] : [defend,attack]);
  const paint = () => new Promise(resolve => requestAnimationFrame(resolve));
  const canvas = document.querySelector('#stage canvas'), ctx = canvas.getContext('2d');
  const atlas = await fetch('./art/'+defender.char+'/clips/atlas.json').then(r => r.json());
  const frames = new Map();
  for (const sheet of atlas.textures) for (const cel of sheet.frames) {
    const f = cel.frame;
    frames.set(['clips/'+sheet.image, f.x,f.y,f.w,f.h].join(':'), cel);
  }
  const drawing = () => frames.get(window.fighterDrawings[defender.char]);
  const mask = document.createElement('canvas');
  mask.width = canvas.width; mask.height = canvas.height;
  const ink = mask.getContext('2d', {willReadFrequently:true});
  const {left,top,zoom} = window.__fighters.camera;
  const cx = Math.round((defender.x-left)*zoom), floor = Math.round((430-top)*zoom);
  const x = cx-128, y = floor-240, w = 256, h = 242;
  const pixels = () => ctx.getImageData(x,y,w,h).data;
  const different = (a,b,k) => Math.max(Math.abs(a[k]-b[k]), Math.abs(a[k+1]-b[k+1]), Math.abs(a[k+2]-b[k+2])) >= 12;
  const strip = document.createElement('canvas');
  strip.width = w*4; strip.height = h+28;
  const sheet = strip.getContext('2d');
  sheet.fillStyle = '#1a2432'; sheet.fillRect(0,0,strip.width,strip.height);
  function recordPose(index, label) {
    const cel = drawing();
    const size = window.copyFighterDrawing(defender.char, ink);
    sheet.drawImage(canvas,x,y,w,h,w*index,0,w,h);
    sheet.font = 'bold 15px system-ui'; sheet.fillStyle = 'white'; sheet.textAlign = 'center';
    sheet.fillText(label,w*(index+.5),h+20);
    return {frame:cel.filename, source:[cel.frame.w,cel.frame.h], anchor:Math.round(cel.pivot.x*cel.sourceSize.w),
      world:[size.width,size.height].map(n => Math.round(n/zoom*100)/100)};
  }
  // Let any previous gait settle before taking the standing guard reference.
  for (let i = 0; i < 8; i++) { step({}, {block:true}); await paint(); }
  const guard = recordPose(0,'Guarda em pé');
  for (let i = 0; i < 8; i++) { step(); await paint(); }
  const before = recordPose(1,'Guarda agachada');
  const heldDrawing = window.fighterDrawings[defender.char];
  const poseSequence = [before.frame];
  let crossingPose, minClearance = Infinity, sampledFrames = 0, crossed = false, screenshot;
  for (let i = 0; i < 180; i++) {
    step(i === 0 ? {attack:'special'} : {});
    const shot = m.shots[0];
    if (!shot) continue;
    const distance = (shot.x - defender.x) * direction;
    if (distance > 192) { crossed = true; break; }
    if (distance < -140 || distance > 155) continue;
    await paint();
    if (drawing().filename !== poseSequence.at(-1)) poseSequence.push(drawing().filename);
    if (!crossingPose && distance >= -6) crossingPose = recordPose(2,'Passagem do especial');
    ink.clearRect(0,0,mask.width,mask.height);
    window.copyFighterDrawing(defender.char, ink);
    const silhouette = ink.getImageData(x,y,w,h).data;
    // Compare the two projectile layers at this same tick. Hide the fighter
    // only in the compositor so changing pose cannot contaminate either layer.
    window.qaHiddenFighter = defender.char;
    const shots = m.shots;
    let projectile, background;
    try {
      await paint(); projectile = pixels();
      m.shots = []; await paint(); background = pixels();
    } finally {
      m.shots = shots; delete window.qaHiddenFighter; await paint();
    }
    let clearance = Infinity;
    for (let col = 0; col < w; col++) {
      let row = 0;
      while (row < h && silhouette[4*(row*w+col)+3] < 24) row++;
      if (row === h) continue;
      for (let bottom = h-1; bottom >= 0; bottom--) {
        if (different(projectile,background,4*(bottom*w+col))) {
          clearance = Math.min(clearance,row-bottom-1); break;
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
  await paint();
  const after = recordPose(3,'Depois da passagem');
  if (after.frame !== poseSequence.at(-1)) poseSequence.push(after.frame);
  const poseStrip = strip.toDataURL('image/webp',.96).split(',')[1];
  return {attacker,defender:defender.char,direction,hp:defender.hp,crossed,sampledFrames,minClearance,
    poses:{guard,before,crossing:crossingPose,after},poseSequence,heldDrawing,poseStrip,screenshot};
}

function pointBlank(attacker, low, evade) {
  const m = window.__fighters.match;
  m.startRound(); m.phase = 'fight';
  const slot = m.fighters.findIndex(f => f.char === attacker);
  const [caster,defender] = [m.fighters[slot],m.fighters[1-slot]];
  const step = (a={},b={}) => m.step(slot === 0 ? [a,b] : [b,a]);
  caster.x = 410; defender.x = 522;
  const initialMeter = caster.energy;
  caster.energy = 99;
  step({attack:'special'});
  const rejected = !caster.move && !m.presenting;
  caster.energy = 100;
  step({crouch:low,attack:'special'});
  const meterAfterCast = caster.energy;
  for (let i = 0; i < 48; i++) step();
  const launch = m.shots[0];
  if (!launch) throw Error('Point-blank cast failed to release: '+attacker);
  const origin = launch.x, delays = [], heights = [];
  let safe = true;
  for (let i = 0; i < 14; i++) {
    step({},evade ? low ? {jump:i === 1} : {crouch:true} : {});
    delays.push(launch.launchDelay);
    heights.push(defender.y);
    safe &&= defender.hp === 100 && launch.life === 125 && launch.x > origin;
  }
  for (let i = 0; i < 16; i++) step({},evade && !low ? {crouch:true} : {});
  return {attacker,low,evade,initialMeter,rejected,meterAfterCast,delays,heights,safe,hp:defender.hp};
}

// Keep the ordinary keyboard / pointer handlers and simulation clock. Only replace CPU decisions.
function prepareInputCase(variant) {
  const m = window.__fighters.match;
  m.startRound();
  m.phase = 'fight';
  m.fighters[0].energy = 100;
  const step = Object.getPrototypeOf(m).step.bind(m);
  window.castGesture = {};
  m.step = ([player]) => {
    step([player,{crouch:variant !== 'normal'}]);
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

async function evadeOnRelease({send,evaluate,wait,key},device,attacker) {
  const defender = attacker === 'brasa' ? 'nilo' : 'brasa';
  await evaluate(`(() => {
    document.getElementById('back').click();
    document.querySelector('[data-character="${defender}"]').click();
    document.getElementById('start').click();
    const m = __fighters.match, [player,cpu] = m.fighters;
    player.x = 520; cpu.x = 408; cpu.energy = 100;
    player.facing = -1; cpu.facing = 1; m.phase = 'fight';
    let first = true; window.qaReaction = {duringGrace:false,done:false};
    const advance = m.step.bind(m);
    m.step = ([input]) => {
      advance([input, first ? {attack:'special',crouch:true} : {}]);
      first = false;
      if (m.shots[0]?.launchDelay && player.y > 0) qaReaction.duringGrace = true;
      if ((m.shots[0]?.launchDelay === 0 && m.shots[0].life < 125 && m.shots[0].x > player.x + 60) || player.hp < 100) {
        qaReaction.done = true; qaReaction.hp = player.hp;
      }
    };
  })()`);
  await wait('__fighters.match.presenting && __fighters.match.fighters[1].age >= 6');
  if (device === 'keyboard') {
    await key('ArrowUp'); await key('ArrowUp','keyUp');
  } else {
    const point = await evaluate(`(() => {
      const r = document.querySelector('[data-control=up]').getBoundingClientRect();
      return {x:r.x+r.width/2,y:r.y+r.height/2,id:1};
    })()`);
    await send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]});
    await send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  }
  await wait('qaReaction.done');
  return {device,attacker,...await evaluate('qaReaction')};
}

async function recordSpecial(attacker) {
  document.getElementById('back').click();
  document.querySelector('[data-character='+attacker+']').click();
  document.getElementById('start').click();
  const m = window.__fighters.match;
  const advance = Object.getPrototypeOf(m).step.bind(m);
  const [caster,defender] = m.fighters;
  caster.x = 315; caster.energy = 100; defender.x = 710;
  m.phase = 'fight';
  const canvas = document.querySelector('#stage canvas');
  const stream = canvas.captureStream(60);
  const recorder = new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:3200000});
  const chunks = [];
  const video = new Promise((resolve,reject) => {
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = e => reject(e.error);
    recorder.onstop = () => {
      stream.getTracks().forEach(track => track.stop());
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob(chunks,{type:recorder.mimeType}));
    };
  });
  let frame = 0, tail = 0;
  m.step = () => {
    advance([++frame === 14 ? {attack:'special'} : {},{}]);
    if (defender.hp < 100) tail++;
    if (tail === 25 || frame > 185) { delete m.step; recorder.stop(); }
  };
  recorder.start();
  return await video;
}

module.exports = async function checkSpecial({send,evaluate,wait,key,output,errors,url,baseline}) {
  await send('Page.addScriptToEvaluateOnNewDocument',{source:'(' + observeDrawing.toString() + ')()'});
  await send('Page.navigate',{url});
  await wait('window.__fighters && window.fighterDrawings?.brasa && window.fighterDrawings?.nilo');
  await evaluate('document.querySelector("[data-character=brasa]").click(); document.getElementById("start").click()');
  const cases = [], ducks = [], gestures = [], closeRange = [], reactions = [];
  const attackers = baseline ? ['brasa'] : ['brasa','nilo'];
  const variants = baseline ? ['normal','low'] : ['normal','low','air'];
  const names = {};
  for (const attacker of attackers) {
    const atlas = await evaluate("fetch('./art/"+attacker+"/clips/atlas.json').then(r=>r.json())");
    names[attacker] = new Map(atlas.textures.flatMap(page => page.frames.map(({frame:f,filename}) =>
      [['clips/'+page.image,f.x,f.y,f.w,f.h].join(':'),filename])));
    for (const direction of [1,-1]) {
      for (const variant of variants) {
        const stances = variant === 'air' ? ['stand','jump'] : ['stand','crouch','jump','guard'];
        for (const stance of stances) {
          const args = [attacker,direction,variant,stance,baseline].map(x => JSON.stringify(x)).join(',');
          const {release,crossing,approach,ceremony,...r} = await evaluate('(' + traceCast.toString() + ')(' + args + ')');
          const name = [attacker,direction > 0 ? 'direita' : 'esquerda',variant,stance].join('-');
          const images = stance === 'crouch' ? {release,approach,crossing} : {release,crossing};
          for (const [stage,frame] of Object.entries(images)) {
            assert.ok(frame, name + ' ' + stage);
            fs.writeFileSync(path.join(output,name + '-' + stage + '.webp'),Buffer.from(frame,'base64'));
          }
          r.ceremony = ceremony.map(({image,...cel},index) => {
            fs.writeFileSync(path.join(output,'cerimonia-'+attacker+'-'+(index+1)+'.webp'),Buffer.from(image,'base64'));
            return {...cel,pose:names[attacker].get(cel.drawing)};
          });
          r.releasePose = names[attacker].get(r.drawing);
          cases.push(r);
        }
      }
    }
  }
  await evaluate('document.getElementById("pause-button").click()');
  if (!baseline) for (const attacker of attackers) for (const low of [false,true]) for (const evade of [false,true]) {
    const args = [attacker,low,evade].map(x => JSON.stringify(x)).join(',');
    closeRange.push(await evaluate('('+pointBlank.toString()+')('+args+')'));
  }
  for (const attacker of ['brasa','nilo']) {
    for (const direction of [1,-1]) {
      const {screenshot,poseStrip,...r} = await evaluate('(' + traceDuck.toString() + ')(' + JSON.stringify(attacker) + ',' + direction + ')');
      if (screenshot) fs.writeFileSync(path.join(output,'esquiva-'+r.defender+'-'+direction+'.webp'),Buffer.from(screenshot,'base64'));
      if (r.defender === 'nilo') fs.writeFileSync(path.join(output,'postura-nilo-'+direction+'.webp'),Buffer.from(poseStrip,'base64'));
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
      if (!baseline) reactions.push(await evadeOnRelease({send,evaluate,wait,key},device,attacker));
    }
  }
  if (!baseline) {
    await send('Emulation.setDeviceMetricsOverride',{width:1280,height:800,deviceScaleFactor:1,mobile:false});
    for (const attacker of attackers) {
      const clip = await evaluate('('+recordSpecial.toString()+')('+JSON.stringify(attacker)+')');
      fs.writeFileSync(path.join(output,'especial-'+attacker+'.webm'),Buffer.from(clip,'base64'));
    }
  }
  const build = await evaluate("document.querySelector('script[type=module]').getAttribute('src')");
  fs.writeFileSync(path.join(output,'special.json'),JSON.stringify({build,cases,ducks,gestures,closeRange,reactions,errors},null,2));
  assert.deepEqual(errors,[]);
  for (const r of reactions) {
    assert.ok(r.duringGrace && r.hp === 100,r.attacker+'/'+r.device+' buffered a jump during presentation');
  }
  for (const r of closeRange) {
    const label = JSON.stringify([r.attacker,r.low,r.evade]);
    assert.equal(r.initialMeter,50,label+' initial meter');
    assert.equal(r.rejected,true,label+' rejects 99%');
    assert.equal(r.meterAfterCast,0,label+' consumes full bar');
    assert.deepEqual(r.delays,Array.from({length:14},(_,i)=>13-i),label+' 14 active steps');
    assert.ok(r.safe,label+' outward launch and no damage during reaction');
    if (r.evade && r.low) assert.ok(r.heights.at(-1) > 80,label+' can jump during release');
    assert.equal(r.hp,r.evade ? 100 : 68,label+' point-blank damage');
  }
  for (const r of cases) {
    const label = [r.attacker,r.variant,r.stance,r.direction].join('/');
    assert.ok(!r.heightChanged && (r.last.x - r.first.x) * r.direction > 0,label+' horizontal trajectory');
    assert.deepEqual(r.speeds,baseline ? [6] : [r.attacker === 'brasa' ? 6.027 : 3,6],label+' distance per tick');
    assert.deepEqual(r.visible,[true,true],label+' actual projectile art at launch and in flight');
    if (baseline && r.attacker === 'brasa') assert.ok(r.launchTailPixels > 100,label+' launch trail');
    if (!baseline) {
      assert.equal(r.first.delay,14,label+' release grace');
      assert.equal(r.frozenSteps,48,label+' cinematic duration');
      assert.equal(r.movedDuringFreeze,false,label+' frozen world');
      const texture = r.attacker === 'brasa' ? 'phoenix' : 'kamui-spear';
      const layer = r.first.depthOrder.indexOf(texture);
      assert.ok(layer > r.first.depthOrder.indexOf(r.attacker) && r.first.depthOrder.includes(r.attacker),label+' projectile in front of caster');
      const {held, flight} = r.first.art;
      assert.equal(held.frame,flight.frame,label+' holds the wing or blade drawing through release');
      assert.ok(held.rear > 20 && held.front > 130,label+' grip or tail attached to extended hand, art ahead of torso');
      assert.ok(Math.abs(held.front-flight.front) < 2 && Math.abs(held.rear-flight.rear) < 2,label+' continuous handoff');
      if (r.ceremony.length) {
        assert.equal(r.ceremony.length,7,label+' cinematic panels');
        assert.deepEqual(r.ceremony.slice(0,6).map(f=>f.pose),
          ['special/01','special/02','special/03','special/04','special/05','special/06'],label+' cast poses');
        assert.ok(r.ceremony.slice(0,5).some(f=>f.effect),label+' effect forming in hands');
      }
      assert.equal(r.releasePose,{normal:'special/06',low:'special/13',air:'special/20'}[r.variant],label+' release pose');
    }
    assert.equal(r.first.crouch,r.variant === 'low' && !baseline,label+' crouch');
    assert.equal(r.first.feet > 0,r.variant === 'air',label+' elevation at release');
    const connects = r.variant === 'air' ? r.stance === 'jump' :
      r.stance === 'stand' || (r.variant === 'low' && !baseline && ['crouch','guard'].includes(r.stance));
    const hp = connects ? (r.stance === 'guard' ? 99 : baseline ? 84 : 68) : 100;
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
      if (r.defender === 'nilo') {
        const held = {frame:'crouch/02', source:[107,166], anchor:38, world:[88.81,137.78]};
        assert.match(r.poses.guard.frame,/^guard\//,'The standing reference must show a guard drawing');
        assert.deepEqual(r.poses.before,held,'Nilo must use the original held crouch');
        assert.deepEqual(r.poses.after,held,'Nilo must return to the same drawing after the projectile');
        assert.equal(r.poses.crossing?.frame,'crouch/03','Nilo must tuck under the passing fire');
        assert.deepEqual(r.poseSequence,['crouch/02','crouch/04','crouch/03','crouch/04','crouch/02'],
          'The tucked guard must lower and rise through the intermediate drawing');
        const low = cases.find(c => c.attacker === 'brasa' && c.variant === 'low' && c.stance === 'crouch' && c.direction === r.direction);
        assert.equal(low.approachDrawing,r.heldDrawing,'Nilo must hold the original drawing as low fire approaches');
      }
      assert.ok(r.crossed && r.hp === 100,'High special should clear a ducking fighter: '+JSON.stringify(r));
      assert.ok(r.sampledFrames > 5 && r.minClearance > 0,'Expected visible space above the fighter: '+JSON.stringify(r));
    }
  }
  for (const g of gestures) {
    const cast = cases.find(r=>r.attacker === g.attacker && r.variant === g.variant);
    assert.equal(g.low,cast.first.crouch);
    assert.equal(g.feet > 0,g.variant === 'air');
    assert.ok(Math.abs((g.y-g.feet)-(cast.first.y-cast.first.feet)) < .01, g.attacker+'/'+g.variant+' release anchor');
    assert.equal(g.hp, g.variant === 'air' || (baseline && g.variant === 'low') ? 100 : baseline ? 84 : 68);
  }
  console.log('Verified '+cases.length+' special scenarios, '+ducks.length+' crouch passes and '+gestures.length+' input combinations.', {build,ducks});
};
