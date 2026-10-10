import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { lessons, dirs, cols, solved, parse, affected, apply, inverse, clone, split, build, faceSolved } from './core.mjs';

const $ = id => document.getElementById(id);
const cache = Object.fromEntries(Object.keys(lessons).map(k => [k, build(k)]));
for (const [key, lesson] of Object.entries(cache)) {
  if (!faceSolved(lesson.states.at(-1))) throw new Error(`Invalid ${key} lesson`);
}
const methodInfo = {
  CFOP: ['BUILD LAYER BY LAYER', 'https://jperm.net/3x3/cfop'],
  Roux: ['THINK IN BLOCKS', 'https://tutorial.rouxers.com/beginners/cmll.html'],
  ZZ: ['ORIENT FIRST. BUILD SECOND.', 'https://cube.rider.biz/zz.php?v=beginner'],
  Record: ['A WORLD-RECORD CASE STUDY', 'https://reco.nz/solve/14240']
};
let mode = 'learn', method = 'CFOP', stage = 0, index = 0, playing = false;
let freeState = solved(), history = [], scrambleState = null, startTime = null, finishTime = null;
let animator, cubeMeshes = [], busy = false, transition = null, generation = 0;
const viewport = $('viewport'), studio = viewport.closest('.studio');
const colors = { W: '#f3f3ef', Y: '#f8d52d', G: '#13ad71', B: '#247dec', R: '#ed4f47', O: '#ff922c' };
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
camera.position.set(6.3, 5, 7.5);
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
} catch (error) {
  $('loading').textContent = '3D rendering is unavailable in this browser. Enable hardware acceleration or try Chrome, Firefox or Safari.';
  $('loading').setAttribute('role', 'alert');
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
viewport.append(renderer.domElement);
renderer.domElement.setAttribute('aria-label', 'Interactive 3D cube');
renderer.domElement.setAttribute('role', 'img');
$('loading').hidden = true;
renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault(); stop(); $('loading').hidden = false;
  $('loading').textContent = 'The 3D view paused. Reload this page to restore it.';
});
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = .085;
controls.enablePan = false;
controls.minDistance = 6;
controls.maxDistance = 17;
controls.minPolarAngle = .01;
controls.maxPolarAngle = Math.PI - .01;
controls.target.set(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xf1f5ff, 0x414450, 2.5));
const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
keyLight.position.set(4, 8, 6); keyLight.castShadow = true;
keyLight.shadow.mapSize.set(1024, 1024);
keyLight.shadow.camera.left = -6; keyLight.shadow.camera.right = 6;
keyLight.shadow.camera.top = 6; keyLight.shadow.camera.bottom = -6;
keyLight.shadow.bias = -.001;
scene.add(keyLight);
const rim = new THREE.DirectionalLight(0xb1d1ff, 2); rim.position.set(-5, 2, -4); scene.add(rim);
// No opaque ground plane: the underside must remain visible when orbiting.
const bodyGeometry = new RoundedBoxGeometry(.968, .968, .968, 3, .075);
const stickerGeometry = new RoundedBoxGeometry(.818, .818, .012, 2, .045);
const bodyMaterial = new THREE.MeshStandardMaterial({ color: 0x12161b, roughness: .36, metalness: .12 });
const dimMaterial = new THREE.MeshStandardMaterial({ color: 0x424b53, roughness: .55 });
const materials = {}, labelMaterials = {};
for (const [letter, color] of Object.entries(colors)) {
  materials[letter] = new THREE.MeshStandardMaterial({ color, roughness: .31, metalness: .03 });
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d'); ctx.fillStyle = color; ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#15202b'; ctx.font = '600 53px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(letter, 64, 66);
  const texture = new THREE.CanvasTexture(canvas); texture.colorSpace = THREE.SRGBColorSpace;
  labelMaterials[letter] = new THREE.MeshStandardMaterial({ map: texture, roughness: .4 });
}
for (const c of solved()) {
  const group = new THREE.Group(), body = new THREE.Mesh(bodyGeometry, bodyMaterial);
  body.castShadow = true; body.receiveShadow = true; group.add(body);
  const stickers = c.s.map(s => { const mesh = new THREE.Mesh(stickerGeometry, materials[s.c]); group.add(mesh); return mesh; });
  scene.add(group); cubeMeshes.push({ group, stickers });
}
function currentState() { return mode === 'learn' ? cache[method].states[index] : freeState; }
function isTarget(c) {
  const final = cache[method].states.at(-1).find(q => q.home.every((v, i) => v === c.home[i]));
  const [x,y,z] = final.p, target = lessons[method].stages[stage][3];
  return { cross: y === -1 && Math.abs(x)+Math.abs(z) === 1, fr:x===1&&z===1&&y<=0, fl:x===-1&&z===1&&y<=0,
    br:x===1&&z===-1&&y<=0, bl:x===-1&&z===-1&&y<=0, top:y===1, lower:y<1,
    left:x===-1&&y<=0, right:x===1&&y<=0, corners:y===1&&x!==0&&z!==0,
    lse:Math.abs(x)+Math.abs(y)+Math.abs(z)===2&&!(Math.abs(x)===1&&y<=0), line:Math.abs(x)+Math.abs(y)+Math.abs(z)===2 }[target];
}
function syncCube() {
  currentState().forEach((c,i) => {
    const {group,stickers} = cubeMeshes[i]; scene.attach(group); group.position.fromArray(c.p); group.quaternion.identity();
    c.s.forEach((s,j) => {
      const mesh = stickers[j], normal = new THREE.Vector3(...s.n);
      mesh.position.copy(normal).multiplyScalar(.492);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),normal);
      mesh.material = mode==='learn' && $('focus').checked && !isTarget(c) ? dimMaterial : ($('labels').checked ? labelMaterials : materials)[s.c];
    });
  });
}
function stop() {
  playing=false; generation++;
  if (transition) { const pending=transition; transition=null; scene.remove(pending.pivot); pending.resolve(false); }
  busy=false; syncCube();
}
function animateMove(token) {
  if (busy) return Promise.resolve(false);
  busy=true;
  const m=parse(token), pivot=new THREE.Group(); scene.add(pivot);
  currentState().forEach((c,i)=>{if(affected(c.p,m))pivot.attach(cubeMeshes[i].group);});
  const duration = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : mode==='free' ? 200 : +$('speed').value;
  return new Promise(resolve => { transition={m,pivot,start:performance.now(),duration,resolve}; });
}
function tick(now) {
  animator=requestAnimationFrame(tick);
  if (transition) {
    const tr=transition,t=Math.min(1,(now-tr.start)/tr.duration),ease=t*t*(3-2*t);
    tr.pivot.rotation.set(0,0,0);tr.pivot.rotation[['x','y','z'][tr.m.axis]]=tr.m.angle*ease;
    if(t===1){cubeMeshes.forEach(c=>{if(c.group.parent===tr.pivot)scene.attach(c.group);});scene.remove(tr.pivot);transition=null;busy=false;tr.resolve(true);}
  }
  if(mode==='free'&&startTime!==null){const total=(finishTime??now)-startTime;$('timer').textContent=`${Math.floor(total/60000)}:${((total%60000)/1000).toFixed(1).padStart(4,'0')}`;}
  if(!document.hidden){controls.update();renderer.render(scene,camera);}
}
function resize(){const w=viewport.clientWidth,h=viewport.clientHeight;if(w&&h){renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}}
new ResizeObserver(resize).observe(viewport);
function view(name) {
  const p={front:[6.3,5,7.5],back:[-6.3,5,-7.5],top:[0,11,.01],bottom:[0,-11,.01]};
  camera.position.fromArray(p[name]||p.front);controls.target.set(0,0,0);controls.update();
}
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
$('reset-camera').onclick=()=>view('front');
$('fullscreen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await studio.requestFullscreen();}catch{$('status').textContent='Full screen is unavailable in this browser; you can still rotate and zoom.';}};
document.addEventListener('fullscreenchange',()=>{$('fullscreen').textContent=document.fullscreenElement?'Exit full screen':'Full screen';resize();});
if(!studio.requestFullscreen)$('fullscreen').hidden=true;
$('labels').onchange=$('focus').onchange=()=>{stop();update();};
function startIndex(){return cache[method].offsets[stage];}
function endIndex(){return cache[method].offsets[stage+1]??cache[method].moves.length;}
function describe(token){const name={R:'Right face',L:'Left face',U:'Top face',D:'Bottom face',F:'Front face',B:'Back face',M:'Middle slice',r:'Right two layers'};return `${name[token[0]]||'Cube rotation'} · ${token.includes('2')?'half-turn':token.includes("'")?'anticlockwise':'clockwise'}`;}
function update() {
  syncCube();
  if(mode==='free'){$('scene-label').textContent='FREE PLAY / 3 × 3';$('turns').textContent=history.length;$('undo').disabled=!history.length||busy;return;}
  const lesson=lessons[method],from=startIndex(),end=endIndex(),finished=index===end;
  $('method-summary').textContent=methodInfo[method][0];$('stage-count').textContent=`${stage+1} / ${lesson.stages.length}`;
  $('scene-label').textContent=`${method==='Record'?'RECORD STUDY':method} / ${lesson.stages[stage][0].split(' · ')[0].toUpperCase()}`;
  $('goal').textContent=lesson.stages[stage][1];$('move-caption').textContent=finished?'STAGE COMPLETE':'NEXT TURN';
  $('current-move').textContent=finished?'✓':cache[method].moves[index];
  $('move-description').textContent=finished?(index===cache[method].moves.length?'Solved. Every piece is in place.':'Take a look around before moving on.'):describe(cache[method].moves[index]);
  $('turn-count').textContent=`${index-from} / ${end-from} turns`;
  $('seek').max=end-from;$('seek').value=index-from;
  $('prev').disabled=index===from||busy;$('next').disabled=finished||busy;
  $('play').textContent=playing?'Pause':finished?'Replay stage':'Play stage';
  $('next-stage').disabled=stage===lesson.stages.length-1;
  $('status').textContent=finished?(index===cache[method].moves.length?'Complete! Try another method or explore Free play.':'Stage complete. Inspect the target, then continue.') : '';
  $('algorithm').replaceChildren(...cache[method].moves.slice(from,end).map((token,i)=>{
    const b=document.createElement('button');b.textContent=token;b.className=i+from<index?'done':i+from===index?'current':'';
    b.setAttribute('aria-label',`Jump to before turn ${i+1}: ${describe(token)}`);if(i+from===index)b.setAttribute('aria-current','step');
    b.onclick=()=>{stop();index=from+i;update();};return b;
  }));
}
function changeMethod(key) {
  stop();method=key;stage=0;index=0;
  $('stage').replaceChildren(...lessons[key].stages.map((s,i)=>new Option(`${i+1}. ${s[0]}`,i)));
  document.querySelectorAll('[data-method]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.method===key));
  $('setup').textContent=lessons[key].scramble||[...cache[key].moves].reverse().map(inverse).join(' ');
  $('provenance').textContent=lessons[key].caption;
  $('source').href=methodInfo[key][1];$('source').textContent=key==='Record'?'Published reconstruction ↗':'Method reference ↗';
  view('front');update();
}
function changeStage(n){stop();stage=n;index=startIndex();$('stage').value=stage;update();}
async function nextTurn(){if(busy||mode!=='learn'||index===endIndex())return;const gen=generation;const promise=animateMove(cache[method].moves[index]);$('prev').disabled=$('next').disabled=true;
  const success=await promise;if(!success||gen!==generation)return;index++;update();if(playing&&index<endIndex())nextTurn();else{playing=false;update();}}
for(const [key,l] of Object.entries(lessons)){const b=document.createElement('button');b.textContent=key==='Record'?'Record · 2.51 s':l.label;b.dataset.method=key;b.onclick=()=>changeMethod(key);$('methods').append(b);}
$('stage').onchange=e=>changeStage(+e.target.value);
$('prev').onclick=()=>{stop();index=Math.max(startIndex(),index-1);update();};
$('next').onclick=()=>{playing=false;nextTurn();};
$('play').onclick=()=>{if(playing){playing=false;$('play').textContent='Play stage';return;}playing=true;if(busy){$('play').textContent='Pause';return;}if(index===endIndex()){index=startIndex();syncCube();}update();nextTurn();};
$('restart').onclick=()=>changeStage(stage);$('next-stage').onclick=()=>changeStage(stage+1);
$('seek').oninput=()=>{stop();index=startIndex()+Number($('seek').value);update();};
function changeMode(next){stop();mode=next;const learn=next==='learn';$('lesson-panel').hidden=!learn;$('practice-panel').hidden=learn;$('methods').hidden=!learn;$('focus-wrap').hidden=!learn;
  $('learn-mode').classList.toggle('selected',learn);$('free-mode').classList.toggle('selected',!learn);$('learn-mode').setAttribute('aria-pressed',learn);$('free-mode').setAttribute('aria-pressed',!learn);update();}
$('learn-mode').onclick=()=>changeMode('learn');$('free-mode').onclick=()=>changeMode('free');
function resetFree(scrambled){stop();freeState=solved();history=[];startTime=finishTime=null;$('timer').textContent='0:00.0';
  if(scrambled){const seq=[];let previous='';const faces=['R','L','U','D','F','B'];for(let i=0;i<20;i++){let f;do{f=faces[Math.floor(Math.random()*6)];}while(f===previous);previous=f;const token=f+['',"'",'2'][Math.floor(Math.random()*3)];seq.push(token);apply(freeState,token);}scrambleState=clone(freeState);$('scramble-sequence').textContent=seq.join(' ');$('practice-status').textContent='Ready. The timer starts with your first turn.';}
  else{scrambleState=null;$('scramble-sequence').textContent='No scramble yet.';$('practice-status').textContent='Solved cube. Experiment with the face buttons.';}update();}
$('scramble').onclick=()=>resetFree(true);$('solve-reset').onclick=()=>resetFree(false);
async function freeTurn(token,undo=false){if(mode!=='free'||busy||finishTime!==null)return;const gen=generation;if(startTime===null&&scrambleState&&!undo)startTime=performance.now();const result=await animateMove(token);if(!result||gen!==generation)return;apply(freeState,token);if(undo)history.pop();else history.push(token);update();if(scrambleState&&faceSolved(freeState)){finishTime=performance.now();$('undo').disabled=true;$('practice-status').textContent=`Solved in ${history.length} turns! Scramble again for another round.`;}else $('practice-status').textContent=describe(token);}
for(const f of ['R','L','U','D','F','B','M'])for(const suffix of ['',"'",'2']){const b=document.createElement('button');b.textContent=f+suffix;b.setAttribute('aria-label',describe(f+suffix));b.onclick=()=>freeTurn(f+suffix);$('turn-grid').append(b);}
$('undo').onclick=()=>{if(history.length)freeTurn(inverse(history.at(-1)),true);};
document.addEventListener('keydown',e=>{if(mode!=='free'||e.ctrlKey||e.metaKey||e.altKey||['INPUT','SELECT','TEXTAREA','BUTTON'].includes(document.activeElement?.tagName))return;const key=e.key.toUpperCase();if('RLUDFBM'.includes(key)&&key.length===1){e.preventDefault();freeTurn(key+(e.shiftKey?"'":''));}});
changeMethod('CFOP');resize();requestAnimationFrame(tick);
