import * as T from 'three';
import { loadPatch } from './puppet.ts';
import sound from './foley.m4a?url';

const el = (id:string) => document.getElementById(id)!;
const status = el('status');
const canvas = document.querySelector('canvas')!;
const wren = 'Wren • centre of gravity', head = '01 • head turn';
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = T.MathUtils.clamp;
async function open() {
  const renderer = new T.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.65));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(21,1,.1,80);
  const {root,part,pose} = await loadPatch('portrait');
  scene.add(root);
  // Extra depth beyond the film gate for tall screens.
  const wall = new T.Mesh(new T.BoxGeometry(30,30,.1),new T.MeshStandardMaterial({color:'#132426'}));
  wall.position.z=-4.62;
  scene.add(wall);
  const apron = new T.Mesh(new T.BoxGeometry(15,7,.18),new T.MeshStandardMaterial({color:'#482a20'}));
  apron.position.set(0,-5.86,5.49);
  scene.add(apron);
  scene.background = new T.Color('#132323');
  scene.add(new T.HemisphereLight(0xfff3e7,0xc69778,1.54));
  function light(color:number, intensity:number,x:number,y:number,z:number){
    const l = new T.DirectionalLight(color,intensity);
    l.position.set(x,y,z);
    scene.add(l);
    return l;
  }
  const key = light(0xffead4,1.82,-4,5,4);
  key.castShadow = true;
  Object.assign(key.shadow.camera,{left:-6,right:6,top:5,bottom:-5,near:.2,far:20});
  key.shadow.mapSize.set(1536,1536);
  key.shadow.normalBias = .009;
  key.shadow.bias = -.00013;
  light(0xffb571,2.7,-4,2,-3);
  light(0x92caff,1.66,3,3,-4);
  const lamp = new T.PointLight(0xffab51,6.7,5);
  lamp.position.set(-3.4,.52,.43);
  scene.add(lamp);
  const ray = new T.Raycaster(), uv = new T.Vector2();
  let phase: 'finish'|'ready'|'throw'|'again' = reduced.matches ? 'ready' : 'finish';
  let close = false, start = performance.now(), wind = -5, attention = -5;
  const audio = new Audio(sound);
  // The film's action and its sound share a clock, even after a background tab.
  let hiddenAt = 0, resumeSound = false;
  document.addEventListener('visibilitychange', () => {
    if(document.hidden) {
      hiddenAt=performance.now();
      resumeSound=!audio.paused;
      audio.pause();
    } else if(hiddenAt) {
      const elapsed=performance.now()-hiddenAt;
      start+=elapsed;
      wind+=elapsed/1000;
      attention+=elapsed/1000;
      if(resumeSound)audio.play().catch(()=>{});
      hiddenAt=0;
    }
  });
  audio.preload = 'auto';
  function play(t:number) {
    audio.currentTime = t;
    audio.play().catch(()=>{});
  }
  function ui() {
    const ready = phase === 'ready';
    el('actions').hidden = !ready && phase !== 'again';
    el('again').hidden = phase !== 'again';
    el('wind').hidden = el('drop').hidden = !ready || close;
    el('look').hidden = !ready;
    el('look').textContent = close ? 'Back to the bench' : 'Look closer';
    status.textContent = ready && !close ? 'Tap the bird or slide it into the hatch.' : '';
    canvas.dataset.scene = phase;
    canvas.style.cursor = 'default';
  }
  function resize() {
    cam.aspect = canvas.clientWidth / canvas.clientHeight;
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);
  }
  new ResizeObserver(resize).observe(canvas);
  resize();
  const bird = part(wren), hatch = part('Open trapdoor');
  const table = new T.Plane(new T.Vector3(0,1,0),2.144), cursor=new T.Vector3();
  const plane = new T.Plane(new T.Vector3(0,1,0),1.604);
  let drag: {x:number;y:number;id:number;moving:boolean;over:boolean} | null = null;
  const hand = new T.Vector3();
  function point(e:PointerEvent) {
    const b = canvas.getBoundingClientRect();
    uv.set((e.clientX-b.left)*2/b.width-1,1-2*(e.clientY-b.top)/b.height);
    ray.setFromCamera(uv,cam);
  }
  function hit() {
    if(close) return 'face';
    if(ray.intersectObject(bird).length) return 'bird';
    if(ray.intersectObject(hatch).length || (ray.ray.intersectPlane(table, cursor) && Math.abs(cursor.x-3.216)<1.14 && Math.abs(cursor.z-2.688)<1.11)) return 'hole';
    if(ray.intersectObject(part(head)).length) return 'face';
    return '';
  }
  function toggle() {
    if (phase !== 'ready') return;
    drag = null;
    close = !close;
    attention = performance.now()/1000;
    ui();
  }
  function chirp() {
    if (phase !== 'ready' || close) return;
    wind = performance.now()/1000;
    if(reduced.matches)status.textContent='The wren whistles twice.';
    play(24/12);
  }
  let thrownByHand = false;
  function drop(dragged=false) {
    if (phase !== 'ready' || close) return;
    drag = null;
    phase = 'throw';
    thrownByHand = dragged;
    const frame = dragged ? 59 : 41;
    start = performance.now()-1000*frame/12;
    play(frame/12);
    ui();
  }
  el('look').onclick = toggle;
  el('wind').onclick = chirp;
  el('drop').onclick = () => drop();
  el('again').onclick = () => {
    phase = reduced.matches ? 'ready' : 'finish';
    start = performance.now();
    wind = attention = -5;
    if (!reduced.matches) play(0);
    ui();
  };
  canvas.onpointerdown = e => {
    if(!e.isPrimary || e.button!==0 || phase!=='ready')return;
    point(e);
    const what = hit();
    if (what==='face') toggle();
    else if (what==='hole') drop();
    else if (what==='bird'){
      drag = {x:e.clientX,y:e.clientY,id:e.pointerId,moving:false,over:false};
      canvas.setPointerCapture(e.pointerId);
    }
  };
  canvas.onpointermove = e => {
    if(phase!=='ready'||!e.isPrimary)return;
    point(e);
    if(!drag){
      canvas.style.cursor = hit() ? 'pointer' : 'default';
      return;
    }
    if(!drag.moving && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<7)return;
    drag.moving = true;
    ray.ray.intersectPlane(plane,hand);
    hand.x = clamp(hand.x,-1.1,4.2);
    hand.z = clamp(hand.z,2.28,3.3);
    drag.over = hand.x>2.13;
    canvas.style.cursor = 'grabbing';
    status.textContent = drag.over ? 'Release to drop.' : 'Slide right to the hatch.';
  };
  canvas.onpointerup = e => {
    if(drag?.id!==e.pointerId)return;
    const {moving,over}=drag;
    drag=null;
    ui();
    if(over)drop(true);
    else if(!moving)chirp();
  };
  canvas.onpointercancel = canvas.onlostpointercapture = () => {if(drag){drag=null;ui();}};
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      drag=null;
      if(close)toggle();
      ui();
    }
  });
  function frame(now:number) {
    const t=now/1000;
    const f=Math.floor((now-start)*.012);
    if(phase==='finish' && f>=41){phase='ready';ui();}
    if(phase==='throw' && f>=178){phase='again';ui();}
    const act = phase==='throw'||phase==='again';
    const rec = act ? Math.min(177,f) : phase==='finish' ? f : 40;
    const sceneFrame = reduced.matches && act ? (f<60 ? 58 : f<77 ? 70 : f<98 ? 89 : f<146 ? 109 : 177) : rec;
    pose(sceneFrame);
    if (act && thrownByHand && sceneFrame>=59 && sceneFrame<64) {
      // Continue from the release point, keeping both wings inside the opening.
      const pull = (64-sceneFrame)/5;
      bird.position.x = T.MathUtils.lerp(3.216,clamp(hand.x,2.83,3.58),pull);
      bird.position.y = T.MathUtils.lerp(-2.688,-hand.z,pull*.67);
    }
    const portrait = close || (act && sceneFrame>=68 && sceneFrame<153);
    const last = act && sceneFrame>=153;
    const pitch = portrait ? 0 : last ? .298 : .239;
    const center = portrait ? new T.Vector3(-.22,.205,.46) : last ? new T.Vector3(.19,-1.35,2.74) : new T.Vector3(.78,-.659,1.3);
    const width = portrait ? Math.max(4.12,4.18*cam.aspect) : last ? Math.max(4.37,3.18*cam.aspect) : Math.max(7.46,6.33*cam.aspect);
    cam.position.copy(center).add(new T.Vector3(0,16*Math.sin(pitch),16*Math.cos(pitch)));
    cam.lookAt(center);
    cam.fov = T.MathUtils.radToDeg(2*Math.atan(width/32/cam.aspect));
    cam.updateProjectionMatrix();
    if(phase==='ready'){
      if(close)pose(109,true);
      const h=part(head);
      const cycle=t-wind;
      const b=part('PATCH • bust');
      const watching=close || (!drag && cycle>2 && (t-attention<2 || (t-start/1000)%10>6));
      const yaw=drag?.moving ? clamp(hand.x*.165,0,.64) : watching ? .064 : .13;
      h.rotation.z=yaw;
      h.rotation.x=watching ? -.037-pitch*.94 : .179;
      h.rotation.y=watching ? .081 : -.05;
      if(!reduced.matches){
        b.position.z+=.018*Math.sin(t*2.27);
        const blink=Math.min(1,Math.abs((t-start/1000)%5.43-3.81)*9);
        for(const [i,name] of ['Near eye','Far eye'].entries()){
          const eye=part(name);
          const dx = watching ? uv.x*.033 : 0;
          eye.position.set((2*i-1)*.506+dx,-.914+(2*i-1)*.31*dx,-.023+(watching ? uv.y*.022 : -.022));
          eye.scale.z=Math.max(.056,blink);
        }
        if(cycle<1.32){
          const wave=Math.sin(cycle*9)**2;
          for(const name of ['Wind-up | wing','Wind-up | wing.001'])part(name).rotation.y=.09+1.27*wave;
          part('Wren | neck').rotation.y=-.1-.25*wave;
          part('Pricked ear').rotation.y+=.12*wave;
        }
      }
      if(drag?.moving)bird.position.set(hand.x,-hand.z,-1.49);
      if(!audio.paused && audio.currentTime>3.43)audio.pause();
    }
    renderer.render(scene,cam);
    requestAnimationFrame(frame);
  }
  ui();
  frame(start);
  el('poster').hidden = true;
}
open().catch(error=>{
  console.error(error);
  status.textContent='The 3D workshop could not open. You can still watch the film.';
});
