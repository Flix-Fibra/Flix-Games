// Run the dedicated renderer audit with QA_NILO_PRESETS=1 through browser-qa.cjs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const labels = require('../animation-presets.json');
const { observeDrawing } = require('./ending-qa.cjs');

function preparePoseReview(character) {
  document.querySelector('[data-character="' + character + '"]').click();
  document.getElementById('start').click();
  const match = window.__fighters.match;
  const [f, rival] = match.fighters;
  const neutral = {...f, y:0, vy:0, walking:false, block:false, hp:100};
  // Set animation inputs deterministically; simulation/result behavior runs in the other browser suites.
  // The page still uses the production Arena scene, camera, renderer, texture manager and installed atlas.
  let ending;
  match.step = () => {};
  match.endingFor = target => target === f ? ending : undefined;
  match.timer = 4200;
  const drawn = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  window.renderFighterPose = async (spec, facing) => {
    const baseX = facing === 1 ? 395 : 565;
    rival.x = facing === 1 ? 680 : 280;
    rival.facing = -facing;
    ending = undefined;
    match.phase = 'fight';
    Object.assign(f, neutral, {x:baseX, facing}, spec.prepare);
    match.tick += 11;
    await drawn();
    Object.assign(f, spec.state);
    if (spec.distance) f.x += spec.distance * facing;
    if (spec.dash) f.dashDir = spec.dash * facing;
    if (spec.intro !== undefined) {
      match.phase = 'intro';
      match.phaseTime = Math.round(180 * (1 - spec.intro));
    }
    if (spec.ending) ending = {kind:spec.ending,age:58,groundedAge:58};
    match.tick += spec.ticks || 3;
    await drawn();
    const cel = await window.endingPixels(character);
    if (!cel) throw Error('No fighter draw reached the canvas');
    const canvas = document.querySelector('#stage canvas');
    const {left,right,bottom,top} = cel.bounds;
    // Copy game pixels directly at their actual resolution.
    const w=270, h=237;
    const x=Math.max(0,Math.min(canvas.width-w, Math.round((left+right-w)/2)));
    const y=Math.max(0,Math.min(canvas.height-h, Math.round((top+bottom-h)/2)));
    const review=document.createElement('canvas');
    review.width=w; review.height=h;
    review.getContext('2d').drawImage(canvas,x,y,w,h,0,0,w,h);
    return {drawing:window.fighterDrawings[character],facing:cel.facing,bounds:cel.bounds,
      picture:review.toDataURL('image/png').split(',')[1]};
  };
}

const poses = [
  {name:'intro',intro:.38}, {name:'idle'},
  {name:'walk',distance:14,state:{walking:true}},
  {name:'retreat',distance:-13,state:{walking:true,block:true}},
  {name:'dash-forward',dash:1,state:{dash:6}}, {name:'dash-back',dash:-1,state:{dash:6}},
  {name:'jump',state:{y:70,vy:5}}, {name:'land',prepare:{y:28,vy:-12},state:{y:0,vy:0}},
  {name:'guard',state:{block:true}}, {name:'crouch',state:{crouch:true}}, {name:'dodge',state:{dodge:8}},
  {name:'hit',state:{stun:7}}, {name:'jab',frame:'03',state:{move:'punch',age:5}},
  {name:'kick',frame:'03',state:{move:'kick',age:10}},
  {name:'low',frame:'03',state:{move:'low',age:11,crouch:true}},
  {name:'air-strike',frame:'03',state:{move:'air',age:6,y:74}},
  {name:'special',frame:'03',state:{move:'special',age:24}},
  {name:'ko',state:{hp:0},ending:'ko'}, {name:'win',ending:'win'},
  {name:'loss',ending:'loss'}, {name:'draw',ending:'draw'},
];

async function reviewSheet(evaluate, captures) {
  const images = captures.map(({name,picture}) => ({label:labels[name], src:'data:image/png;base64,'+picture}));
  const data = await evaluate(`(async () => {
    const cells = ${JSON.stringify(images)};
    const sheet = document.createElement('canvas');
    const cw=270, ch=263, cols=4;
    sheet.width=cols*cw; sheet.height=ch*Math.ceil(cells.length/cols);
    const ctx=sheet.getContext('2d');
    ctx.fillStyle='#162238'; ctx.fillRect(0,0,sheet.width,sheet.height);
    for(const [i,{src,label}] of cells.entries()) {
      const im=new Image(); im.src=src; await im.decode();
      const x=(i%cols)*cw,y=Math.floor(i/cols)*ch;
      ctx.drawImage(im,x,y);
      ctx.fillStyle='#f7f9fa';ctx.font='bold 15px sans-serif';ctx.fillText(label,x+8,y+255);
    }
    return sheet.toDataURL('image/webp',.91).split(',')[1];
  })()`);
  return Buffer.from(data,'base64');
}

module.exports = async function checkPresets({send, evaluate, wait, output, errors, url, character = 'nilo'}) {
  assert.deepEqual(poses.map(p => p.name).sort(), Object.keys(labels).sort());
  await send('Page.addScriptToEvaluateOnNewDocument',{source:`(${observeDrawing.toString()})()`});
  await send('Page.navigate',{url});
  await wait('window.endingPixels && window.__fighters && window.fighterDrawings.nilo');
  await evaluate(`(${preparePoseReview.toString()})(${JSON.stringify(character)})`);
  const atlas = await evaluate("fetch('./art/" + character + "/clips/atlas.json').then(r=>r.json())");
  const records = [];
  for (const side of [1,-1]) {
    const captures = [];
    for (const spec of poses) {
      const draw = await evaluate(`renderFighterPose(${JSON.stringify(spec)},${side})`);
      const [file,...rect] = draw.drawing.split(':');
      assert.equal(file,'clips/'+spec.name+'.webp','Wrong texture for '+spec.name);
      const page = atlas.textures.find(texture => texture.image === spec.name+'.webp');
      const used = page.frames.find(({frame}) => [frame.x,frame.y,frame.w,frame.h].join(':') === rect.join(':'));
      assert.ok(used,'Canvas selected an unknown atlas rectangle: '+draw.drawing);
      const contact = spec.name === 'special' && character === 'brasa' ? '04' : spec.frame;
      if (contact) assert.equal(used.filename,spec.name+'/'+contact,'Contact drawing');
      if (spec.name === 'ko') assert.equal(used.filename,page.frames.at(-1).filename,'Grounded KO rest');
      assert.equal(draw.facing,side,'Drawing faces expected direction');
      const b=draw.bounds;
      assert.ok(b.left>=0 && b.right<=960 && b.top>=0 && b.bottom<=540,'Pose clipped by canvas: '+spec.name);
      captures.push({name:spec.name,picture:draw.picture});
      records.push({preset:spec.name,frame:used.filename,facing:side,rect:rect.map(Number),bounds:b});
    }
    const sheet = await reviewSheet(evaluate,captures);
    fs.writeFileSync(path.join(output,side===1?'poses-direita.webp':'poses-esquerda.webp'),sheet);
  }
  assert.deepEqual(errors,[]);
  const report = {character, browser:(await send('Browser.getVersion')).product,
    build:await evaluate("document.querySelector('script[type=module][src]').getAttribute('src')"), records,errors};
  fs.writeFileSync(path.join(output,'presets-report.json'), JSON.stringify(report,null,2));
  console.log(records.length + ' canvas drawings verified across ' + poses.length + ' animation presets');
};
