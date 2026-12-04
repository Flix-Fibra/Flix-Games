// Set QA_ENDINGS=baseline on the previous build, or QA_ENDINGS=verify on the candidate.
// Both modes drive the same final hit/clock and the real transition into the next round.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function observeDrawing() {
  // Phaser loads its atlases with XHR and gives <img> a temporary blob URL.
  // Follow that URL to the real texture without adding hooks to the shipped game.
  const blobs = new WeakMap(), images = new Map();
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function(method,url,...args) {
    this.addEventListener('readystatechange', () => {
      if (this.readyState === 4 && this.responseType === 'blob' && this.response) blobs.set(this.response,String(url));
    });
    return Reflect.apply(open,this,[method,url,...args]);
  };
  const createUrl = URL.createObjectURL;
  URL.createObjectURL = function(blob) {
    const alias = Reflect.apply(createUrl,this,[blob]);
    if (blobs.has(blob)) images.set(alias,blobs.get(blob));
    return alias;
  };
  const native = CanvasRenderingContext2D.prototype.drawImage;
  const sources = {};
  window.fighterDrawings = {};
  window.specialDraws = [];
  // Replay the exact atlas draw and transform on a transparent comparison canvas.
  window.copyFighterDrawing = (character, ctx) => {
    const cel = sources[character];
    ctx.save();
    ctx.setTransform(cel.matrix);
    ctx.drawImage(cel.image, ...cel.rect, ...cel.destination);
    ctx.restore();
    return {width:Math.hypot(cel.matrix.a,cel.matrix.b)*cel.destination[2],
      height:Math.hypot(cel.matrix.c,cel.matrix.d)*cel.destination[3]};
  };
  window.endingPixels = async character => {
    const cel = sources[character];
    if (!cel) return null;
    const [sx,sy,w,h] = cel.rect;
    const source = document.createElement('canvas'); source.width = w; source.height = h;
    const ctx = source.getContext('2d');
    ctx.drawImage(cel.image,sx,sy,w,h,0,0,w,h);
    const data = ctx.getImageData(0,0,w,h).data;
    const digest = await crypto.subtle.digest('SHA-256',data);
    const hash = [...new Uint8Array(digest)].map(n => n.toString(16).padStart(2,'0')).join('');
    // Measure the visible silhouette, excluding transparent sprite padding.
    // Use the transform captured during the real draw (camera + facing + scale).
    let left=w, right=0, top=h, bottom=0;
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      if (data[(y*w+x)*4+3] < 24) continue;
      left=Math.min(left,x); right=Math.max(right,x+1); top=Math.min(top,y); bottom=Math.max(bottom,y+1);
    }
    const [dx,dy,dw,dh] = cel.destination;
    const points = [left,right].flatMap(x => [top,bottom].map(y =>
      cel.matrix.transformPoint({x:dx+x*dw/w, y:dy+y*dh/h})));
    const bounds = {left:Math.min(...points.map(p=>p.x)), right:Math.max(...points.map(p=>p.x)),
      top:Math.min(...points.map(p=>p.y)), bottom:Math.max(...points.map(p=>p.y))};
    return {hash,bounds,facing:Math.sign(cel.matrix.a)};
  };
  CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
    const src = image.currentSrc || image.src || '';
    const url = images.get(src) || src;
    const special = /\/art\/specials\/(phoenix|kamui-spear)\.webp/.exec(url);
    if (special && this.canvas.parentElement?.closest('#stage')) {
      window.qaPaintOrder?.push(special[1]);
      const matrix = this.getTransform();
      const [x,y,w,h] = args.slice(-4);
      const a = matrix.transformPoint({x,y}), b = matrix.transformPoint({x:x+w,y:y+h});
      window.specialDraws.push({asset:special[1],frame:args[0],facing:Math.sign(matrix.a),
        left:Math.min(a.x,b.x),right:Math.max(a.x,b.x),top:Math.min(a.y,b.y),bottom:Math.max(a.y,b.y)});
      if (window.specialDraws.length > 32) window.specialDraws.shift();
    }
    const match = /\/art\/(brasa|nilo)\/((?:clips\/)?[^/?]+)/.exec(url);
    if (match && this.canvas.parentElement?.closest('#stage')) {
      const rect = args.slice(0,4);
      const fingers = match[1] === 'nilo' && rect[2] === 14 && rect[3] === 12;
      window.qaPaintOrder?.push(fingers ? 'right-fingers' : match[1]);
      if (!fingers) {
        window.fighterDrawings[match[1]] = [match[2], ...rect].join(':');
        sources[match[1]] = {image,rect,destination:args.slice(4),matrix:this.getTransform()};
      }
      if (window.qaHiddenFighter === match[1]) return;
    }
    return Reflect.apply(native, this, [image, ...args]);
  };
}

function captureEnding(s) {
  document.querySelector('[data-character="' + s.player + '"]').click();
  document.getElementById('start').click();
  const game = window.__fighters, m = game.match;
  const target = m.fighters[s.slot], rival = m.fighters[1 - s.slot];
  m.phase = 'fight'; m.timer = s.reason === 'ko' ? 4800 : 1;
  m.fighters[0].x = s.edge ? -108 : 409; m.fighters[1].x = s.edge ? -10 : 507;
  if (s.deciding) rival.wins = 1;
  if (s.reason === 'ko') {
    // The ordinary strike/hitstop/KO path resolves this prepared active frame.
    target.hp = 1; target.stun = 2;
    if (s.airborne) { target.y = 96; target.vy = 7; target.airVelocity = target.facing * 2; }
    rival.move = s.finisher || 'punch'; rival.age = rival.move === 'kick' ? 9 : 4;
  } else {
    target.hp = 42; rival.hp = s.reason === 'draw' ? 42 : 75;
    target.move = 'special'; target.age = 7; rival.dash = 5; rival.dashDir = rival.facing;
  }
  const canvas = document.querySelector('#stage canvas');
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {mimeType: 'video/webm;codecs=vp8', videoBitsPerSecond: 1500000});
  const chunks = [];
  const video = new Promise((resolve, reject) => {
    recorder.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
    recorder.onerror = e => reject(e.error);
    recorder.onstop = () => {
      stream.getTracks().forEach(track => track.stop());
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(',')[1]);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(new Blob(chunks, {type: recorder.mimeType}));
    };
  });
  const samples = [], cards = [], marks = [0, 9, 19, 34, 58, 95];
  let firstTick, lastTick, done = false, pixels, detail;
  const describe = f => {
    const ending = m.endingFor?.(f);
    return {char:f.char, x:f.x, y:f.y, hp:f.hp, move:f.move, dash:f.dash, block:f.block,
      crouch:f.crouch, dodge:f.dodge, walking:f.walking, stun:f.stun,
      ending:ending && {kind:ending.kind, age:ending.age, groundedAge:ending.groundedAge},
      drawing:window.fighterDrawings[f.char]};
  };
  function record() {
    if (m.phase === 'roundEnd' && m.tick !== lastTick) {
      firstTick ??= m.tick; lastTick = m.tick;
      const elapsed = m.tick - firstTick;
      samples.push({elapsed, fighters:m.fighters.map(describe), winner:m.winner,
        wins:m.fighters.map(f => f.wins), label:document.getElementById('callout').textContent});
      if (cards.length < marks.length && elapsed >= marks[cards.length]) {
        const card = document.createElement('canvas'); card.width = 480; card.height = 270;
        card.getContext('2d').drawImage(canvas,0,0,480,270);
        cards.push({elapsed, card});
      }
      if (elapsed >= 95 && !pixels) {
        pixels = Promise.all(m.fighters.map(f => window.endingPixels(f.char)));
        if (s.name.endsWith('ko-chao') || s.edge) {
          // Identical native-resolution crop on both builds. Includes the winner's
          // extended limb and the entire fallen body in the reported configuration.
          const crop = document.createElement('canvas'); crop.width = 480; crop.height = 260;
          crop.getContext('2d').drawImage(canvas,s.edge ? 0 : 235,190,480,260,0,0,480,260);
          detail = crop.toDataURL('image/png').split(',')[1];
        }
      }
    }
    if (firstTick !== undefined && m.phase !== 'roundEnd') {
      recorder.stop(); done = true;
    } else requestAnimationFrame(record);
  }
  const sheet = () => {
    const sheet = document.createElement('canvas'); sheet.width = 1440; sheet.height = 600;
    const g = sheet.getContext('2d');
    g.fillStyle = '#131723'; g.fillRect(0,0,sheet.width,sheet.height);
    cards.forEach(({elapsed,card}, i) => {
      const x = i % 3 * 480, y = Math.floor(i / 3) * 300;
      g.drawImage(card,x,y); g.font = '16px sans-serif'; g.fillStyle = 'white';
      g.fillText('Após o desfecho · ' + Math.round(elapsed / 60 * 1000) + ' ms', x + 12, y + 290);
    });
    return sheet.toDataURL('image/webp', .93).split(',')[1];
  };
  recorder.start();
  window.endCapture = {get done() {return done;}, get pixels() {return pixels;}, get detail() {return detail;}, samples, video, sheet};
  requestAnimationFrame(record);
}

module.exports = async function checkEndings({send, evaluate, shot, key, output, errors, baseline}) {
  const scenarios = [
    {name:'nilo-ko-chao', player:'brasa', slot:1, reason:'ko', finisher:'kick'},
    {name:'nilo-ko-canto-esquerdo', player:'nilo', slot:0, reason:'ko', finisher:'kick', edge:true},
    {name:'brasa-ko-aereo', player:'brasa', slot:0, reason:'ko', airborne:true},
    {name:'nilo-ko-aereo', player:'brasa', slot:1, reason:'ko', airborne:true, deciding:true},
    {name:'brasa-ko-chao', player:'nilo', slot:1, reason:'ko'},
    {name:'brasa-tempo', player:'brasa', slot:0, reason:'loss', deciding:true},
    {name:'nilo-tempo', player:'brasa', slot:1, reason:'loss', deciding:true},
    {name:'empate-tempo', player:'nilo', slot:0, reason:'draw'},
  ];
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(${observeDrawing.toString()})()`});
  await send('Page.reload',{ignoreCache:true});
  await new Promise(resolve => setTimeout(resolve,350));
  await evaluate(`new Promise((resolve,reject) => {
    const deadline=performance.now()+10000;
    function ready() {
      if (window.__fighters?.fps > 0 && window.endingPixels && Object.keys(window.fighterDrawings).length === 2) resolve();
      else if (performance.now()>deadline) reject(Error('arena failed to load'));
      else requestAnimationFrame(ready);
    } ready();
  })`);
  const report = {browser:(await send('Browser.getVersion', {}, undefined)).product,
    build:await evaluate("document.querySelector('script[type=module]').getAttribute('src')"), baseline, cases:[]};
  const hasEndings = await evaluate("typeof __fighters.match.endingFor === 'function'");
  assert.equal(hasEndings,!baseline,'the selected run mode must match the build being served');
  let restDrawing;
  if (!baseline) {
    const atlas = require('../public/art/nilo/clips/atlas.json');
    const sheet = atlas.textures.find(t => t.image === 'ko.webp');
    const final = sheet.frames.at(-1);
    const {x, y, w, h} = final.frame;
    restDrawing = ['clips/' + sheet.image, x, y, w, h].join(':');
  }
  for (const s of scenarios) {
    await evaluate(`(() => {
      if(__fighters.mode === 'play') document.getElementById('pause-button').click();
      if(__fighters.mode === 'pause') document.getElementById('back').click();
      if(__fighters.mode === 'result') document.getElementById('select').click();
    })(); (${captureEnding.toString()})(${JSON.stringify(s)})`);
    // Confirm player inputs cannot turn the outcome pose back into a combat action.
    await key('KeyW'); await key('KeyQ'); await key('KeyQ','keyUp'); await key('KeyW','keyUp');
    await evaluate(`new Promise((resolve, reject) => {
      const deadline = performance.now() + 6500;
      function check() {
        if (endCapture.done) resolve();
        else if (performance.now() > deadline) reject(Error('Ending did not advance, phase=' + __fighters.match.phase));
        else requestAnimationFrame(check);
      }
      check();
    })`);
    const samples = await evaluate('endCapture.samples');
    const drawn = await evaluate('endCapture.pixels');
    const settledPixels = drawn.map(f => f?.hash), settledBounds = drawn.map(f => f?.bounds);
    const after = await evaluate(`(() => {
      const m=__fighters.match;
      return {mode:__fighters.mode, phase:m.phase, round:m.round, hp:m.fighters.map(f=>f.hp),
        title:document.getElementById('result-title').textContent, wins:m.fighters.map(f=>f.wins),
        hasEnding:m.fighters.some(f=>m.endingFor?.(f))};
    })()`);
    const sheet = await evaluate('endCapture.sheet()'), video = await evaluate('endCapture.video');
    fs.writeFileSync(path.join(output,s.name + '.webp'),Buffer.from(sheet,'base64'));
    fs.writeFileSync(path.join(output,s.name + '.webm'),Buffer.from(video,'base64'));
    if (s.name.endsWith('ko-chao') || s.edge) {
      const detail = await evaluate('endCapture.detail');
      const filename = s.name + '-detalhe.png';
      fs.writeFileSync(path.join(output,filename),Buffer.from(detail,'base64'));
      const before = path.resolve(process.env.QA_COMPARE_DIR || path.join(path.dirname(output),'v05-before'),filename);
      if (!baseline && fs.existsSync(before)) {
        const pair = [fs.readFileSync(before).toString('base64'),detail];
        const png = await evaluate(`(async () => {
          const sources = ${JSON.stringify(pair)};
          const panels = await Promise.all(sources.map(async data => {
            const img = new Image(); img.src = 'data:image/png;base64,' + data; await img.decode(); return img;
          }));
          const c = document.createElement('canvas'); c.width = 960; c.height = 292;
          const ctx = c.getContext('2d'); ctx.fillStyle = '#131723'; ctx.fillRect(0,0,960,292);
          for (const [i,img] of panels.entries()) {
            ctx.drawImage(img,i*480,0,480,260);
            ctx.fillStyle = 'white'; ctx.font = '17px sans-serif'; ctx.fillText(i ? 'Depois' : 'Antes',i*480+12,282);
          }
          return c.toDataURL('image/png').split(',')[1];
        })()`);
        fs.writeFileSync(path.join(output,s.name + '-comparativo.png'),Buffer.from(png,'base64'));
      }
    }
    if (s.deciding) await shot(s.name + '-resultado');
    const first = samples[0], last = samples.at(-1);
    const loser = last.fighters[s.slot].char, other = 1 - s.slot;
    const drawings = [0,1].map(i => [...new Set(samples.map(row => row.fighters[i].drawing).filter(Boolean))]);
    const checks = {
      observedBothSprites:drawings.every(frames => frames.length > 0),
      scoredOnce:samples.every(r => r.winner === (s.reason === 'draw' ? null : other)
        && r.wins[other] === (s.reason === 'draw' ? 0 : s.deciding ? 2 : 1) && r.wins[s.slot] === 0),
      airborneHit:!s.airborne || first.fighters[s.slot].y > 50,
      healthMatchesReason:s.reason === 'ko' ? last.fighters[s.slot].hp === 0 : last.fighters.every(f=>f.hp > 0),
      correctEndings:samples.every(r => r.fighters[s.slot].ending?.kind === s.reason &&
        r.fighters[other].ending?.kind === (s.reason === 'draw' ? 'draw' : 'win')),
      actionCleared:last.fighters.every(f=>!f.move && !f.dash && !f.walking && !f.dodge && !f.crouch && !f.block),
      grounded:last.fighters.every(f => f.y === 0),
      endingElapsed:last.fighters.every(f=>f.ending?.age >= 95 && f.ending.groundedAge >= 45),
      settledHealth:samples.every(r=>r.fighters.every((f,i)=>f.hp === first.fighters[i].hp)),
      resultAnnouncement:samples.some(r=>r.label === (s.reason === 'draw' ? 'EMPATE' : last.fighters[other].char.toUpperCase() + ' VENCE')),
      posesProgress:s.reason === 'draw' || drawings[s.slot].length >= (s.reason === 'ko' ? 3 : 2),
      winnerProgress:s.reason === 'draw' || drawings[other].length >= 2,
      correctTransition:s.deciding ? after.mode === 'result' && after.title === (other===0 ? 'VITÓRIA!' : 'A CPU VENCEU') :
        after.phase === 'intro' && after.round === 2 && after.hp.every(hp=>hp===100) && !after.hasEnding,
    };
    if (s.reason === 'ko' && loser === 'nilo') {
      // Final KO drawing of the current model: extended near leg and bent far knee.
      // Verify the actual draw from the KO settlement onwards, including a fall from a jump.
      const held = samples.filter(frame => frame.elapsed >= 95);
      checks.approvedNiloKoDrawing = held.length > 0 && held.every(frame =>
        frame.fighters[s.slot].drawing === restDrawing);
    }
    if (s.name === 'nilo-ko-chao') {
      const held = samples.filter(frame => frame.elapsed >= 95);
      checks.brasaRecoveredFromKick = held.every(frame => frame.fighters[other].drawing?.startsWith('clips/win.webp:'));
    }
    if (loser === 'nilo' && s.reason === 'ko' && !s.airborne) {
      const [a,b] = settledBounds;
      checks.feetClearOfWinner = !!a && !!b && (a.right < b.left || b.right < a.left);
    }
    if (s.edge) {
      const b = settledBounds[s.slot];
      checks.silhouetteInsideArena = !!b && b.left >= 0 && b.right <= 960 &&
        b.top >= 0 && b.bottom <= 540 && b.right - b.left > 100 && b.bottom - b.top > 25;
    }
    if (s.deciding) {
      await evaluate("document.getElementById('rematch').click()");
      checks.cleanRematch = await evaluate(`__fighters.mode === 'play' && __fighters.match.round === 1 &&
        __fighters.match.fighters.every(f => f.hp === 100 && f.wins === 0 && !__fighters.match.endingFor?.(f))`);
    }
    const result = {name:s.name, loser, checks, startHeight:first.fighters[s.slot].y,
      endHeight:last.fighters[s.slot].y, poses:drawings.map(d=>d.length), settledPixels, settledBounds, after};
    report.cases.push(result);
    fs.writeFileSync(path.join(output,s.name + '.json'),JSON.stringify({...result,drawings,samples},null,2));
    console.log(s.name,JSON.stringify(checks));
  }
  report.errors=errors;
  fs.writeFileSync(path.join(output,'ending-report.json'),JSON.stringify(report,null,2));
  assert.deepEqual(errors,[]);
  if (!baseline) for (const {name,checks} of report.cases) {
    for (const [check,pass] of Object.entries(checks)) assert.ok(pass,name + ' / ' + check);
  }
};

module.exports.observeDrawing = observeDrawing;
