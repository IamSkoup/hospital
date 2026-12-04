import '@fontsource-variable/manrope';
import '@fontsource-variable/roboto-condensed';
import './style.css';
import * as T from 'three';
import { Soundscape } from './audio';
import { Cinema, type Sequence } from './cinema';
import { height, route } from './landscape';
import { floor } from './props';
import { stageProps, wildlife } from './stage';
import { fresh, lines, names, type Line, type Speaker } from './story';
import { View, type ViewMode } from './view';

const canvas = document.querySelector<HTMLCanvasElement>('#world')!;
const game = document.querySelector<HTMLDivElement>('#game')!;
game.innerHTML = `
<div id="shade"></div>
<div id="graphics-status" role="status" hidden>Восстанавливаем графику…</div>
<section id="menu" aria-labelledby="title">
  <div class="brand">Капаневская больница №46</div>
  <h1 id="title">Ночной<br>приём</h1>
  <div class="buttons">
    <button id="start">Начать историю</button><button id="free" hidden>Свободный режим</button>
    <button id="back" hidden>Продолжить</button><button id="home" hidden>Главное меню</button>
  </div>
  <div class="settings"><button id="mute" aria-pressed="false">Звук включён</button><button id="quality">Графика: средняя</button></div>
  <p>WASD · мышь или стрелки · Shift — бег · E — действие · F — фонарь</p>
</section>
<div id="hud" hidden>
  <div class="objectives"><div id="objective"></div><small id="detail"></small></div>
  <div id="guide" hidden><span>↑</span><small></small></div>
  <span id="cross"></span>
  <div id="hint" hidden></div>
  <div id="notice" role="status" hidden></div>
  <div id="health" hidden>Здоровье <meter min="0" max="100" value="100"></meter></div>
</div>
<div id="subtitle" aria-live="polite" hidden><b></b><div></div><small>Пробел — далее</small></div>
<div id="qte" hidden><div>Перехвати метлу</div><button id="grab" aria-label="Перехватить метлу">E</button><progress max="2" value="2"></progress></div>
<div id="fail" role="alert" hidden><strong>Задание провалено</strong><span></span></div>
<div id="case" aria-label="Медицинский чемоданчик" hidden><i></i><b>+</b></div>`;

const get = <T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const menu=get('menu'), title=get('title'), hud=get('hud'), sub=get('subtitle');
const failPanel=get('fail'), qtePanel=get('qte'), guide=get('guide'), hint=get('hint');
const notice=get('notice'), meters=get('health').querySelector('meter')!;
const objective=get('objective'), detail=get('detail');
function saved(key:string) { try { return localStorage.getItem('hospital-night.'+key)==='1'; } catch { return false; } }
function save(key:string,value:boolean) { try { localStorage.setItem('hospital-night.'+key,value?'1':'0'); } catch {} }
function caption(line?:Line) {
  sub.hidden=!line;
  if(!line)return;
  sub.querySelector('b')!.textContent=names[line.who];
  sub.querySelector('div')!.textContent=line.text;
}

type Spot = [number,number];
// The original track bends through both fence openings.
const trail:Spot[]=[[.08,4.78],[3.1,4.66],[7.08,3.46],[8.1,-.9],[11.72,-6.6],[11.76,-9.9],...route.slice(4,-2).map(([x,z]):Spot=>[x,z]),
  [98,-93.5],[101.9,-95.45],[102.16,-98.65]];
const exitRoute:Spot[]=[...trail.slice().reverse(),[.04,2.59]];
let retreat=exitRoute;
const distance=(p:T.Vector3,[x,z]:Spot)=>Math.hypot(p.x-x,p.z-z);
function measure(track:Spot[]) {
  let length=0;
  return track.map(([x,z],i)=>{
    if(i)length+=Math.hypot(x-track[i-1][0],z-track[i-1][1]);
    return {x,z,length};
  });
}
const there=measure(trail);
let back=measure(retreat);
type Track=ReturnType<typeof measure>;
function onTrack(track:Track, amount:number):Spot {
  const next=track.findIndex(p=>p.length>=amount);
  if(next===0)return [track[0].x,track[0].z];
  const b=track[next<0?track.length-1:next], a=track[next<0?track.length-2:next-1];
  const t=T.MathUtils.clamp((amount-a.length)/(b.length-a.length),0,1);
  return [T.MathUtils.lerp(a.x,b.x,t),T.MathUtils.lerp(a.z,b.z,t)];
}
function projection(track:Track,p:T.Vector3,index:number) {
  const a=track[index-1],b=track[index],dx=b.x-a.x,dz=b.z-a.z, length=b.length-a.length;
  const t=T.MathUtils.clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(length*length),0,1);
  return {along:a.length+t*length,off:Math.hypot(p.x-a.x-dx*t,p.z-a.z-dz*t)};
}

type Phase='menu'|'opening'|'qte'|'hut'|'escort'|'search'|'found'|'escape'|'ending'|'done'|'free'|'fail';
let view:View;
try { view=new View(canvas); }
catch (error) {
  console.error(error);
  title.textContent='WebGL 2 недоступен';
  get('start').hidden=true;
  throw error;
}
const world=fresh();
const stage=stageProps(view.scene), beasts=wildlife(view.scene);
const waypoint = new T.Mesh(new T.OctahedronGeometry(.16),new T.MeshBasicMaterial({color:0xf5be65}));
view.scene.add(waypoint);
const pointLamp = new T.PointLight(0xd8ad66,0,10,2);
view.scene.add(pointLamp);
let audio:Soundscape|undefined;
let phase:Phase='menu', paused=false, completed=saved('complete'), muted=saved('mute'), quality=1;
let qteTime=0, failureTime=0, retry:()=>void=()=>{}, guideIndex=1, offTime=0, stillTime=0,
  lastMove=new T.Vector3(), inspected=0, health=100, invincible=0, noticeTime=0,
  eggTime=0, activeEgg:Line|undefined;
let cursor:Spot|undefined;
const cinema=new Cinema(view,stage,world,()=>audio,caption);

function sound(){
  if(!audio){
    audio=new Soundscape((who:Speaker)=>{
      if(who==='k')return view.camera.position.clone().addScaledVector(view.direction,1);
      const rig=view.cast.rig[who];
      return rig.root.position.clone().add(new T.Vector3(0,rig.anchor,0));
    });
  }
  audio.enable();
  audio.configure({voice:muted?0:.92,effects:muted?0:.66,music:muted?0:.44});
  return audio;
}

function mode(m:ViewMode) {
  view.setMode(m);
  document.body.dataset.mode=m;
  const play=m==='play';
  hud.hidden=!play;
  if(!play){hint.hidden=true; cursor=undefined;waypoint.visible=false;pointLamp.intensity=0;}
}
function setPhase(value:Phase,m:ViewMode) {
  phase=value; mode(m); document.body.dataset.phase=value;
}
function lock(){
  if(document.pointerLockElement!==canvas) {
    const pending=canvas.requestPointerLock?.();
    if(pending)void pending.catch(()=>{});
  }
}
function unlock(){if(document.pointerLockElement)document.exitPointerLock();}
function alertText(text:string, seconds=3.1) {
  notice.textContent=text;notice.hidden=false;noticeTime=seconds;
}
function goal(text:string, more=''){
  objective.textContent=text;detail.textContent=more;
}
function newSequence(name:Phase, scene:Sequence, after:()=>void) {
  setPhase(name,'cut');menu.hidden=true;cinema.start(scene,after);
}
function stand(person:'d'|'l',point:Spot,face:Spot,run=0){
  cinema.put(person,...point);cinema.face(person,...face);
  cinema.action(person,{speed:run,hold:person==='l'&&stage.tool.visible});
}

function reset() {
  cinema.clear(); activeEgg=undefined;eggTime=0;
  Object.assign(world,fresh());
  paused=false;qtePanel.hidden=true;failPanel.hidden=true;menu.hidden=true;
  notice.hidden=true;hint.hidden=true;guide.hidden=true;get('case').hidden=true;get('health').hidden=true;
  view.flash=false;view.land.glass.visible=true;view.land.breakableFloor.visible=true;
  stage.furniture.rotation.z=0;stage.gardenLamp.intensity=0;stage.fragments.visible=false;
  for(const prop of [stage.tool,stage.broom,stage.stick,stage.torch,stage.med])prop.visible=false;
  for(const bin of stage.bins){bin.open=false;bin.lid.rotation.x=0;}
  for(const animal of beasts){animal.animal.visible=false;animal.alert=0;}
  for(const who of ['l','d','z'] as const){cinema.hide(who);cinema.action(who);}
  view.cast.rig.d.root.scale.setScalar(.755);view.cast.rig.z.eyes.visible=false;
  document.body.classList.remove('failed');
}
function showMenu(finished=false){
  reset();unlock();
  world.time=finished?10.4:1.3; world.weather=finished?'Ясно':'Дождь';
  setPhase(finished?'done':'menu','menu');menu.hidden=false;
  title.innerHTML=finished?'До<br>рассвета':'Ночной<br>приём';
  get('start').textContent=finished?'Пройти ещё раз':'Начать историю';
  get('start').hidden=false;get('free').hidden=!completed;
  get('back').hidden=true;get('home').hidden=true;
  soundIfReady(finished?'credits':'menu');
}
function soundIfReady(cue:Parameters<Soundscape['setCue']>[0]){audio?.setCue(cue);}
function start(){
  reset();sound(); lock();
  newSequence('opening',cinema.opening(),()=>{
    setPhase('qte','cut');
    cinema.shot([.32,1.55,6.22],[.28,1.06,4.96]);
    qteTime=2;qtePanel.hidden=false;
  });
}
function broom(hit:boolean){
  if(phase!=='qte'||paused)return;
  qtePanel.hidden=true;
  newSequence('hut',cinema.afterBroom(hit),escort);
}
function escort(){
  setPhase('escort','play');
  guideIndex=1;offTime=0;stage.tool.visible=true;
  world.time=1.85;world.weather='Дождь';world.props.door=true;
  view.teleport(...trail[0],-Math.PI/2);
  view.flash=true;
  stand('l',[.12,4.1],trail[1]);stand('d',[-.2,4.83],trail[1]);
  soundIfReady('chase');goal('Проведи Лёху и Диму к огороду','Держись тропы. Следующая точка отмечена впереди.');
}
function search(){
  setPhase('search','play');
  inspected=0;
  for(const bin of stage.bins){bin.open=false;bin.lid.rotation.x=0;}
  stage.med.visible=false;stage.gardenLamp.intensity=0;
  cinema.put('z',103.77,-101.05);cinema.face('z',107,-107);cinema.action('z',{lie:true});
  view.cast.rig.z.eyes.visible=false;
  stand('l',[102.1,-99.53],[108,-107]);stand('d',[101.32,-99.18],[108,-107]);
  goal('Найди медицинский чемоданчик','Открой ящики в огороде. E — обыскать.');
  soundIfReady('night');
}
function daylight(){
  completed=true;save('complete',true);showMenu(true);
}
function takeCase(){
  get('case').hidden=false;
  const start:Spot=[view.hero.x,view.hero.z];
  retreat=[start,...exitRoute];back=measure(retreat);
  newSequence('found',cinema.found(),beginEscape);
}
function beginEscape(){
  setPhase('escape','play');
  world.props.door=true;stage.gardenLamp.intensity=82;
  stage.med.visible=false;
  stage.med.removeFromParent();view.scene.add(stage.med);
  view.teleport(...retreat[0],Math.atan2(retreat[0][0]-retreat[1][0],retreat[0][1]-retreat[1][1]));
  view.flash=true;
  cinema.action('z',{lie:true});view.cast.rig.z.eyes.visible=false;
  guideIndex=1;stillTime=0;offTime=0;lastMove.copy(view.hero);
  stand('l',onTrack(back,3.35),retreat[1],4);stand('d',onTrack(back,4.35),retreat[1],4);
  soundIfReady('chase');goal('Беги за Лёхой и Димой','Не отставай. Shift — бег.');
}
function fail(reason:string,restart:()=>void){
  retry=restart; failureTime=2.35;
  setPhase('fail','cut'); cinema.clear();audio?.tts.stop();view.keys.clear();
  audio?.event('growl');failPanel.querySelector('span')!.textContent=reason;failPanel.hidden=false;
  document.body.classList.add('failed');
}
function freeSpawn(){
  setPhase('free','play');menu.hidden=true;get('health').hidden=false;
  world.time=11.2;world.weather='Ясно';world.props.door=true;view.flash=false;
  view.teleport(.12,6.4,0);
  cinema.put('l',1.66,6.98);cinema.put('d',2.85,8.44);
  cinema.face('l',0,6.4);cinema.face('d',0,6.4);
  cinema.put('z',106.7,-102.15);cinema.action('z',{lie:true});
  health=100;invincible=1.6;meters.value=health;
  for (const animal of beasts) {
    animal.animal.position.set(animal.x,height(animal.x,animal.z),animal.z);
    animal.animal.visible=true;animal.alert=0;
  }
  stage.med.visible=true;stage.med.position.set(-1.9,1.1,-2.45);stage.gardenLamp.intensity=0;
  goal('Свободный режим','Исследуй лес и окрестности. В лесу водятся звери.');
  soundIfReady('trail');
}
function resume(){
  paused=false;menu.hidden=true;lock();sound();
  mode(['escort','search','escape','free'].includes(phase)?'play':'cut');
  audio?.enable();
}
function pause(){
  if(['done','menu','fail'].includes(phase))return;
  paused=true;mode('pause');unlock();
  qtePanel.hidden=true; title.textContent='Пауза';
  menu.hidden=false;get('start').hidden=true;get('free').hidden=true;
  get('back').hidden=false;get('home').hidden=false;
  if(audio)void audio.ctx.suspend().catch(()=>{});
}

function inspect(){
  if(phase==='qte'){broom(true);return;}
  if(view.mode!=='play')return;
  const hero=view.hero;
  if(phase==='search'){
    const bin=stage.bins.find(b=>!b.open&&distance(hero,[b.x,b.z])<1.75);
    if(!bin)return;
    bin.open=true;inspected++;audio?.effect('item');
    if(inspected<stage.bins.length){alertText(bin.empty);return;}
    stage.med.position.set(bin.x,height(bin.x,bin.z)+.05,bin.z);stage.med.visible=true;
    alertText('Медицинский чемоданчик найден.');
    takeCase();return;
  }
  if(phase==='free'){
    const egg=stage.eggs.find(b=>distance(hero,[b.x,b.z])<1.8);
    if(egg){
      activeEgg=lines[egg.line]; caption(activeEgg);
      eggTime=(audio?.tts.duration(activeEgg)??3)+.3;
      audio?.tts.play(activeEgg);
      if(egg.line==='egg-1')audio?.knock(0);else audio?.effect('hint');
      return;
    }
    if(distance(hero,[0,3.77])<1.68){world.props.door=!world.props.door;audio?.effect('door');}
  }
}

function hunt(dt:number){
  invincible=Math.max(0,invincible-dt);
  const hero=view.hero;
  for(const a of beasts){
    const p=a.animal.position, toHero=distance(hero,[p.x,p.z]);
    const detect=a.boar?8.2:5.4;
    a.alert=toHero<detect?4:Math.max(0,a.alert-dt);
    const phaseTime=world.seconds*.7+a.phase;
    const x=a.alert?hero.x:a.x+Math.cos(phaseTime*.27)*4,
      z=a.alert?hero.z:a.z+Math.sin(phaseTime*.27)*4;
    const delta=Math.atan2(x-p.x,z-p.z), stride=(a.alert?(a.boar?5:4.15):1.22)*dt;
    const nextX=p.x+Math.sin(delta)*stride,nextZ=p.z+Math.cos(delta)*stride;
    if(Math.hypot(x-p.x,z-p.z)>.23){
      if(!view.land.blocked(nextX,p.y,p.z,true,.13))p.x=nextX;
      if(!view.land.blocked(p.x,p.y,nextZ,true,.13))p.z=nextZ;
    }
    if(distance(p,[a.x,a.z])>29)a.alert=0;
    p.y=height(p.x,p.z);a.animal.rotation.y=delta;
    for(let i=0;i<a.legs.length;i++)a.legs[i].rotation.x=Math.sin(world.seconds*(a.alert?14:5)+i*Math.PI)*.47;
    a.tail.rotation.y=Math.sin(world.seconds*5)*.21;
    if(toHero<1.04&&Math.abs(hero.y-p.y)<1.24&&invincible<=0){
      health=Math.max(0,health-(a.boar?40:30));meters.value=health;invincible=1.25;
      audio?.event('fall');
      if(!health){fail(a.boar?'Тебя настиг кабан.':'Тебя настигла лиса.',freeSpawn);return;}
      alertText(a.boar?'Кабан атакует!':'Лиса атакует!',1.2);
    }
  }
}
function updateObjective(dt:number){
  cursor=undefined;hint.hidden=true;
  const h=view.hero;
  if(phase==='escort'||phase==='escape'){
    const fleeing=phase==='escape', points=fleeing?retreat:trail, track=fleeing?back:there;
    const current=projection(track,h,guideIndex);
    const old=Math.max(1,guideIndex-1);
    const off=Math.min(current.off,projection(track,h,old).off);
    offTime=off>(fleeing?10.5:3.55)?offTime+dt:Math.max(0,offTime-dt*2);
    if(fleeing){
      if(h.distanceToSquared(lastMove)>.35){stillTime=0;lastMove.copy(h);}else stillTime+=dt;
      if(stillTime>5.1||offTime>3.3){
        view.cast.rig.z.eyes.visible=true;cinema.action('z');
        fail('Ты задержался. Зира снова проснулась.',beginEscape);return;
      }
      if(stillTime>2.4)detail.textContent='Зира ворочается. Беги!';
      else detail.textContent='Не отставай. Shift — бег.';
    } else if(offTime>1.15){
      fail('Зира услышала вас',escort);return;
    }
    cursor=points[guideIndex];
    const dist=distance(h,cursor);
    if(dist<(guideIndex<points.length-1?2.45:1.38)){
      if(guideIndex<points.length-1)guideIndex++;
      else if(fleeing){get('case').hidden=true;newSequence('ending',cinema.finale(),daylight);return;}
      else {search();return;}
    }
    const progress=projection(track,h,guideIndex).along;
    const next=onTrack(track,progress+(fleeing?8:2));
    const posL=onTrack(track,progress+(fleeing?3.5:-1.65));
    const posD=onTrack(track,progress+(fleeing?4.8:-2.9));
    if(!fleeing&&progress<3.3){posL[0]-=.37;posD[0]+=.45;}
    const walking=h.distanceToSquared(lastEscort)>0.00006;lastEscort.copy(h);
    stand('l',posL,next,walking?fleeing?5.4:2.8:0);stand('d',posD,next,walking?fleeing?5.4:2.8:0);
    if(!fleeing)detail.textContent=offTime>.28?'Вернись на тропу.':'Держись тропы. Следующая точка отмечена впереди.';
    return;
  }
  if(phase==='search'){
    const pending=stage.bins.filter(bin=>!bin.open).sort((a,b)=>distance(h,[a.x,a.z])-distance(h,[b.x,b.z]));
    if(pending.length){
      const b=pending[0]; cursor=[b.x,b.z];
      if(distance(h,cursor)<1.75){hint.hidden=false;hint.textContent='E · Открыть — '+b.name;}
    }
    detail.textContent='Обыскано '+inspected+' из '+stage.bins.length+' · E — открыть ящик';
    return;
  }
  if(phase==='free'){
    const near=stage.eggs.find(b=>distance(h,[b.x,b.z])<1.8);
    if(near){hint.hidden=false;hint.textContent='E · '+near.name;}
    else if(distance(h,[0,3.77])<1.68){hint.hidden=false;hint.textContent='E · '+(world.props.door?'Закрыть':'Открыть')+' дверь';}
    hunt(dt);
  }
}
const lastEscort=new T.Vector3();
function updateGuide(){
  waypoint.visible=!!cursor&&view.mode==='play';
  guide.hidden=!waypoint.visible;
  pointLamp.intensity=0;
  if(!cursor||!waypoint.visible)return;
  const [x,z]=cursor,p=view.hero;
  const d=Math.hypot(x-p.x,z-p.z);
  waypoint.position.set(x,floor(x,z,0)+.51+Math.sin(view.time*3.9)*.11,z);
  waypoint.rotation.y=view.time*.9;
  pointLamp.position.copy(waypoint.position);
  pointLamp.intensity=phase==='search'?2:5;
  const bearing=Math.atan2(-(x-p.x),-(z-p.z));
  guide.querySelector<HTMLElement>('span')!.style.transform='rotate('+((view.yaw-bearing)*180/Math.PI)+'deg)';
  guide.querySelector('small')!.textContent=Math.ceil(d)+' м';
}

get<HTMLButtonElement>('start').onclick=start;
get<HTMLButtonElement>('free').onclick=()=>{reset();sound();lock();freeSpawn();};
get<HTMLButtonElement>('back').onclick=()=>{resume();if(phase==='qte')qtePanel.hidden=false;};
get<HTMLButtonElement>('home').onclick=()=>{audio?.enable();showMenu();};
get<HTMLButtonElement>('grab').onclick=()=>broom(true);
const muteButton=get<HTMLButtonElement>('mute');
function showMute(){muteButton.setAttribute('aria-pressed',String(muted));muteButton.textContent=muted?'Звук выключен':'Звук включён';}
muteButton.onclick=()=>{muted=!muted;save('mute',muted);showMute();sound();if(paused&&audio)void audio.ctx.suspend();};
const qualityNames=['низкая','средняя','высокая'];
function showQuality(actual:number){
  get('quality').textContent='Графика: '+qualityNames[quality]+(actual<quality?' · авто: '+qualityNames[actual]:'');
}
view.onQualityChange=showQuality;
get<HTMLButtonElement>('quality').onclick=()=>{
  quality=(quality+1)%3;view.setQuality(quality);showQuality(view.quality);
};
canvas.onclick=()=>{if(view.mode==='play'||view.mode==='cut'&&!paused)lock();};
document.addEventListener('mousemove',e=>{
  if(view.mode==='play'&&(document.pointerLockElement===canvas||e.buttons===1))view.lookBy(e.movementX,e.movementY);
});
window.addEventListener('keydown',event=>{
  const key=event.code;
  if((view.mode==='play'||view.mode==='cut')&&(key==='Space'||key.startsWith('Arrow')))event.preventDefault();
  if(key==='Escape'&&!event.repeat){
    if(paused){resume();if(phase==='qte')qtePanel.hidden=false;}else pause();
    return;
  }
  if(paused)return;
  if(key==='KeyE'&&!event.repeat)inspect();
  if(view.mode==='cut'&&key==='Space'&&!event.repeat)cinema.skipLine();
  if(view.mode==='cut'&&key==='KeyR'&&!event.repeat&&cinema.activeLine)audio?.tts.replay();
  if(view.mode==='play'){
    view.keys.add(key);
    if(key==='KeyF'&&!event.repeat)view.flash=!view.flash;
  }
});
window.addEventListener('keyup',event=>view.keys.delete(event.code));
window.addEventListener('blur',()=>view.keys.clear());
document.addEventListener('visibilitychange',()=>{
  prior=0;
  if(document.hidden&&(view.mode==='play'||view.mode==='cut'))pause();
});

let prior=0;
let uiAt=0;
view.onContextChange=lost=>{
  prior=0;
  get('graphics-status').hidden=!lost;
  if(lost&&audio)void audio.ctx.suspend().catch(()=>{});
  if(!lost&&!paused)audio?.enable();
};
function frame(ms:number){
  requestAnimationFrame(frame);
  if(view.contextLost||document.hidden){prior=0;return;}
  const elapsed=prior?Math.max(0,(ms-prior)/1000):.016;
  const dt=Math.min(.1,elapsed);
  prior=ms;
  if(!paused){
    if(phase==='qte'){
      qteTime-=dt;
      qtePanel.querySelector('progress')!.value=Math.max(0,qteTime);
      if(qteTime<=0)broom(false);
    }else if(phase==='fail'){
      failureTime-=dt;
      if(failureTime<=0){failPanel.hidden=true;document.body.classList.remove('failed');retry();}
    }else cinema.step(Math.min(2,elapsed));
    if(noticeTime>0&&(noticeTime-=dt)<=0)notice.hidden=true;
    if(eggTime>0&&(eggTime-=dt)<=0){caption();activeEgg=undefined;}
    if(view.mode==='play')updateObjective(dt);
    const line=cinema.activeLine??activeEgg;
    const voice=audio?.tts.mouth()??0;
    for(const who of ['l','d','z'] as const){
      const actor=view.cast.rig[who];
      if(actor.root.visible)actor.pose(ms*.001,{...cinema.poses[who],talk:line?.who===who?voice:0});
    }
    for(const bin of stage.bins)bin.lid.rotation.x=T.MathUtils.lerp(bin.lid.rotation.x,bin.open?-1.47:0,Math.min(1,9*dt));
    stage.flame.scale.setScalar(.8+.22*Math.sin(ms*.02));
    if(ms>uiAt){updateGuide();uiAt=ms+44;}
  }
  view.update(ms,world);
  audio?.update(view.camera.position,view.direction,
    Math.abs(view.camera.position.x)<4&&Math.abs(view.camera.position.z)<3.73,world.weather,world.time);
}
view.onStep=surface=>audio?.step(surface);
showMute();showMenu();requestAnimationFrame(frame);
