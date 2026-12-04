import '@fontsource-variable/manrope';
import '@fontsource-variable/roboto-condensed';
import './style.css';
import * as T from 'three';
import { Soundscape } from './audio';
import { height } from './landscape';
import { View,type ViewMode } from './view';
import { achievements,chapters,clues,conclusions,empty,endings,exterior,goals,interior,loft,names,objects,required,scenes,sides,visitDocument,type Ending,type Line,type Progress,type Speaker,type XYZ } from './story';

const q=<E extends HTMLElement=HTMLElement>(selector:string)=>document.querySelector<E>(selector)!;
const game=q('#game'),canvas=q<HTMLCanvasElement>('#world');
const esc=(x:unknown)=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]!);
const two=(n:number)=>String(n).padStart(2,'0');
const storage='kapani-hospital46-v1';
const read=<T>(key:string,fallback:T):T=>{
  try{const item=localStorage.getItem(storage+'.'+key);return item?JSON.parse(item):fallback;}catch{return fallback;}
};
const write=(key:string,state:unknown)=>{try{localStorage.setItem(storage+'.'+key,JSON.stringify(state));return true;}catch{return false;}};
const options={voice:.85,effects:.70,music:.53,subtitles:true,quality:1,sensitivity:1,...read('options',{})};
let unlocked:string[]=read('awards',[]);
let opened=read('chapter',0),hasSave=Boolean(read('progress',null));
let state=empty(),view:View,audio:Soundscape|undefined;
let mode:ViewMode='menu',parentMode:ViewMode='menu', playing=false, panelName='',journalTab=0;
let dialogue: {lines:Line[]; index:number; at:number; after?:()=>void; shot?:XYZ; cut?:'arrival'|'garden'|'commission'}|undefined;
let choices: {label:string; run:()=>void; tone?:string}[]=[];
let askReturn:Speaker='l', introAt=0, creditsAt=0, knockAt=0;
let carried='', target='', currentGoal='', lastHud=0, lastSave=0, weatherAt=0, tracked='';
let introSkipped=false, notified:string[]=[];
type Choice={label:string;run:()=>void;tone?:string};
const icons={
  mark:'<svg viewBox="0 0 42 42" aria-hidden="true"><rect x="1" y="1" width="40" height="40" rx="3" fill="none" stroke="currentColor"/><path d="M11 22h7v8h6v-8h7v-5h-7V9h-6v8h-7z" fill="currentColor"/><path d="M5 36h32" stroke="currentColor" opacity=".45"/></svg>',
  book:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h13v16H6a2 2 0 0 1-2-2V6a2 2 0 0 1 1-2Zm0 13h13M8 8h7m-7 4h5" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  bag:'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="7" width="14" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 13h14m-9 0v2h4v-2" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
  speaker:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10h4l5-4v12l-5-4H4zm13-1a4 4 0 0 1 0 6m2-8a7 7 0 0 1 0 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>',
  cross:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="1.5"/></svg>',
};
const btn=(command:string,text:string,cls='',disabled=false)=>'<button type="button" class="'+cls+'" data-cmd="'+esc(command)+'"'+(disabled?' disabled':'')+'>'+text+'</button>';
game.innerHTML=`
  <div id="shade"></div><div id="screen"></div>
  <div id="hud" hidden>
    <div class="objective"><div class="objective-label"><i></i><span id="chapter-name"></span></div><strong id="goal"></strong><small id="subgoal"></small></div>
    <div class="field"><span id="day"></span><span id="location"></span><span id="bearing"></span></div>
    <div id="reticle"></div><div id="markers" aria-hidden="true"></div>
    <div id="interaction"></div><div id="carry"></div>
    <div class="gamebar">${btn('journal',icons.book+'<kbd>Tab</kbd> Журнал')}${btn('inventory',icons.bag+'<kbd>I</kbd> Вещи')}${btn('pause','<kbd>Esc</kbd> Пауза')}</div>
    <div id="mouse-capture" hidden>${btn('capture','Захватить мышь','primary')}<small>Esc освобождает курсор</small></div>
  </div>
  <div id="speech" hidden></div><div id="toasts" aria-live="polite"></div><div id="chapter-card" hidden></div>
  <div id="modal" hidden></div>`;
const screen=q('#screen'),hud=q('#hud'),speech=q('#speech'),modal=q('#modal'),markers=q('#markers');
const capture=q('#mouse-capture');
const mouseLocked=()=>document.pointerLockElement===canvas;
const escapeLock=()=>{if(document.pointerLockElement)void document.exitPointerLock();};
function requestMouse(){
  if(mode!=='play'||mouseLocked())return;
  const unavailable=()=>{capture.querySelector('small')!.textContent='Браузер не захватил мышь. Нажми кнопку ещё раз.';};
  if(!canvas.requestPointerLock){unavailable();return;}
  try{void canvas.requestPointerLock()?.catch(unavailable);}catch{unavailable();}
}
function setMode(m:ViewMode){
  mode=m;view?.setMode(m);document.body.dataset.mode=m;hud.hidden=m!=='play';
  capture.hidden=m!=='play'||mouseLocked();
  if(m!=='play')escapeLock();
  else if(navigator.userActivation?.isActive)requestMouse();
  if(m!=='talk')speech.hidden=true;
}
function sound(){
  if(!audio&&view){
    try{
      audio=new Soundscape(who=>{const rig=view.cast.rig[who];return rig.root.position.clone().add(new T.Vector3(0,rig.anchor,0));});
      audio.configure(options);view.onStep=surface=>audio?.step(surface);
    }catch{toast('Аудиовыход недоступен. Субтитры включены.');options.subtitles=true;}
  }
  audio?.enable();return audio;
}
function save(quiet=true){
  if(!playing)return;
  state.pos=[view.hero.x,view.hero.y,view.hero.z];state.yaw=view.yaw;
  const ok=write('progress',state);
  hasSave=ok||hasSave;
  if(state.chapter<8||state.ending)opened=Math.max(opened,state.chapter);
  write('chapter',opened);
  if(!quiet)toast(ok?'Прогресс сохранён':'Не удалось сохранить прогресс', 'Сохранение');
  if(ok)window.dispatchEvent(new CustomEvent('kapani:hospital46:progress',{detail:{chapter:state.chapter+1,seconds:Math.round(state.seconds),achievements:[...unlocked],ending:state.ending}}));
}
function toast(text:string,kind='Журнал'){
  const node=document.createElement('div');node.className='toast';node.innerHTML='<i></i><div><small>'+esc(kind)+'</small><p>'+esc(text)+'</p></div>';q('#toasts').append(node);
  setTimeout(()=>node.remove(),4050);
}
function award(id:string){
  if(unlocked.includes(id))return;
  unlocked.push(id);write('awards',unlocked);toast(achievements[id],'Достижение');audio?.effect('hint');
}
const seen=(id:string)=>state.visited.includes(id);
const kept=(id:string)=>state.bag.includes(id);
const remembered=(id:string)=>state.choices.includes(id);
const remember=(id:string)=>{if(!remembered(id))state.choices.push(id);};
function learn(id:string,quiet=false){
  if(seen(id))return false;
  state.visited.push(id);
  if(!quiet&&objects[id])toast(objects[id].title,clues.includes(id)||id.startsWith('z')?'Улика':objects[id].note?'Документ':'Осмотрено');
  if(id==='barrel'||id==='oven')award(id);
  if(id==='foam')award('idea');if(id==='woods')award('forest');
  if(clues.every(seen))award('allClues');
  save();return true;
}
function finishSide(id:string){
  if(state.side.includes(id))return;
  state.side.push(id);
  const quest=sides.find(s=>s.id===id);
  if(quest)toast(quest.title,'Поручение выполнено');
  if(achievements[id])award(id);
  if(state.side.length>=8)award('resident');
  save();
}
function chapter(number:number){
  state.chapter=number;opened=Math.max(opened,number);
  if(number===1)award('arrival');if(number===2)award('tour');if(number===3)award('survived');
  if(number===4)award('up');if(number===6)award('meet');if(number===7)award('neighbour');
  const card=q('#chapter-card');
  card.innerHTML='<small>'+ (number===8?'ПОСЛЕ ТИТРОВ':'ГЛАВА '+two(number+1))+'</small><strong>'+esc(chapters[number])+'</strong>';
  card.hidden=false;card.classList.remove('animate');void card.offsetHeight;card.classList.add('animate');
  setTimeout(()=>{if(state.chapter===number)card.hidden=true;},3950);
  save();
}
function menu(){
  const continuing=hasSave;
  playing=false;dialogue=undefined;choices=[];setMode('menu');modal.hidden=true;audio?.tts.stop();audio?.setCue('menu');
  screen.innerHTML=`<main class="menu">
    <div class="topline"><div class="publisher">${icons.mark}<span>KapaniPride</span></div><button class="audio-toggle" data-cmd="menu-audio" aria-label="Звук">${icons.speaker}</button></div>
    <section class="titleblock">
      <div class="case"><i></i> ОБЪЕКТ Ш-01</div>
      <h1>Капаневская<br><span>больница №46</span></h1>
      <div class="subtitle">Первое поступление</div>
      <nav class="menu-nav" aria-label="Главное меню">
        ${continuing?btn('continue','Продолжить','primary'):btn('new','Новая игра','primary')}
        ${continuing?btn('new','Новая игра','navitem'):btn('continue','Продолжить','navitem',true)}
        ${btn('chapters','Выбор главы','navitem')}
        ${btn('free','Свободный режим','navitem')}
        <div class="menu-separator"></div>
        <div class="nav-minor">${btn('achievements','Достижения')}${btn('settings','Настройки')}${btn('about','Об игре')}</div>
      </nav>
    </section>
    <footer><span>© KapaniPride</span><span>КАПАНИ <i></i> ЛЕТНИЙ СЕЗОН</span></footer>
  </main>`;
}
function start(add?:Progress,skip=false){
  sound();state=add??empty();screen.innerHTML='';modal.hidden=true;playing=true;dialogue=undefined;
  carried='';target='';notified=[];tracked='';view.flash=false;view.restore(state);
  markerItems=[];markers.innerHTML='';lastSave=view.time;weatherAt=view.time;introSkipped=false;
  if(!add&&!skip){
    setMode('intro');introAt=view.time;sound()?.setCue('intro');
    screen.innerHTML=`<div class="intro"><small>KapaniPride</small><h2>Капаневская больница №46</h2><p>Глава 1. Первое поступление</p></div>${btn('skip','Пропустить <kbd>Esc</kbd>','skip')}`;
  }else {setMode('play');save();}
}
function finishIntro(){
  if(introSkipped||mode!=='intro')return;
  introSkipped=true;screen.innerHTML='';
  view.hero.set(.2,height(.2,19),19);view.yaw=0;
  audio?.tts.prefetch(scenes.first);play('intro',resume,[0,1.56,6.1]);save();
}
function resume(){
  dialogue=undefined;choices=[];speech.hidden=true;modal.hidden=true;audio?.tts.stop();
  if(playing)setMode('play');else menu();
}
function play(sceneName:string,after:()=>void=resume,shot?:XYZ,cut?:'arrival'|'garden'|'commission'){
  const lines=scenes[sceneName];
  if(!lines?.length){after();return;}
  sound();audio?.tts.prefetch(lines);
  choices=[];dialogue={lines,index:0,at:view.time,after,shot,cut};
  modal.hidden=true;screen.innerHTML='';setMode('talk');showLine();
}
function showLine(){
  const line=dialogue?.lines[dialogue.index];
  if(!line)return;
  audio?.tts.play(line);dialogue!.at=view.time;if(dialogue!.lines[dialogue!.index+2])audio?.tts.prefetch(dialogue!.lines.slice(dialogue!.index+2,dialogue!.index+5));
  speech.hidden=false;
  speech.innerHTML=`
    <div class="caption"><div class="speaker">${names[line.who]}</div>
    <p${options.subtitles?'':' hidden'}>${esc(line.text)}</p></div>
    <div class="dialogue-actions">${btn('repeat',icons.speaker+'<kbd>R</kbd> Повторить')}${btn('next','<kbd>Space</kbd> Далее')}</div>`;
  if(!options.subtitles){
    const caption=speech.querySelector('p')!;
    if(!audio)caption.hidden=false;
    else void audio.tts.available(line).then(ok=>{if(!ok)caption.hidden=false;});
  }
}
function nextLine(){
  if(!dialogue)return;
  dialogue.index++;
  if(dialogue.index>=dialogue.lines.length){
    const done=dialogue.after;dialogue=undefined;audio?.tts.stop();done?.();
  }else showLine();
}
function select(title:string,list:Choice[]){
  dialogue=undefined;audio?.tts.stop();setMode('talk');choices=list;speech.hidden=false;
  speech.innerHTML='<div class="choicebox"><div class="speaker">'+esc(title)+'</div><div class="options">'+list.map((c,i)=>btn('choice:'+i,'<kbd>'+two(i+1)+'</kbd><span>'+esc(c.label)+'</span>'+(c.tone?'<b>'+esc(c.tone)+'</b>':''),'choice')).join('')+'</div></div>';
}
const leave:Choice={label:'Закончить разговор',run:resume};
function discuss(who:Speaker){
  askReturn=who;
  if(who==='l'&&state.chapter===0&&!remembered('first')){
    play('first',()=>select('Кайон',[
      {label:'Разрешите представиться. Кайон.',tone:'Серьёзно',run:()=>reply('serious','l',1,()=>discuss('l'))},
      {label:'А без талона в больницу пускают?',tone:'Шутливо',run:()=>reply('joke','l',2,()=>discuss('l'))},
      {label:'Больница? У вас тут хотя бы лицензия есть?',tone:'Скептически',run:()=>reply('doubt','l',-1,()=>discuss('l'))}
    ]));return;
  }
  if(who==='z'&&state.chapter===5){ziraOptions();return;}
  const talks:Choice[]=[];
  if(who==='l'&&state.chapter<=2){
    const questions=[['place','Что это за место?'],['number','Почему именно больница №46?'],['built','Ты сам её построил?'],['inside','Что внутри?'],['aboutbarrel','Зачем здесь бочка?'],['aboutoven','Это тандыр?'],['aboutzira','Кто живёт за лесом?']];
    for(const [id,title] of questions)if(!remembered(id))talks.push({label:title,run:()=>{remember(id);save();play(id,()=>discuss(who));}});
    if(state.chapter===0)talks.unshift({label:'С чего начать осмотр?',run:()=>{chapter(1);play('exterior');}});
  }
  if(who==='z'&&state.chapter>=6&&!remembered('znoise'))talks.push({label:'Предложить заканчивать ремонт до заката',run:()=>reply('znoise','z',1,()=>discuss('z'))});
  if(who==='l'&&remembered('znoise')&&!remembered('diplomacy'))talks.push({label:'Согласовать тихий час с Зирой',run:()=>reply('diplomacy','l',1,()=>discuss('l'))});
  for(const s of sides){
    if(s.who!==who||state.chapter<s.from||state.side.includes(s.id)||!s.deps.length||!s.deps.every(seen))continue;
    talks.push({label:s.id==='bolt'?'Передать длинный болт':'Обсудить: «'+s.title+'»',run:()=>{
      if(s.id==='bolt'&&!kept('lostBolt')){toast('Возьми болт с земли или из места, где его оставил.');return;}
      if(s.id==='bolt'){state.bag=state.bag.filter(id=>id!=='lostBolt');state.props.lostBolt=true;}
      finishSide(s.id);play(s.done,()=>discuss(who));
    }});
  }
  if(who==='d'&&state.chapter>=1&&!remembered('noise'))talks.push({label:'Спросить о стуке у опушки',run:()=>reply('noise','d',1,()=>discuss('d'))});
  if(who==='l'&&state.chapter>=2&&!remembered('records'))talks.push({label:'Где хранятся бумаги?',run:()=>reply('records','l',1,()=>discuss('l'))});
  if(who==='l'&&state.chapter>=1&&!remembered('bolt'))talks.push({label:'Не нужна помощь с ремонтом?',run:()=>reply('bolt','l',1,()=>discuss('l'))});
  talks.push({label:'Поговорить о том, что происходит во дворе',run:()=>play(who==='l'?'freeL':who==='d'?'freeD':state.relation.z<-2?'zaccuse':'freeZ',()=>discuss(who))},leave);
  select(names[who],talks);
}
function reply(id:string,who:Speaker,relation:number,after:()=>void){
  remember(id);state.relation[who]=Math.max(-8,Math.min(8,state.relation[who]+relation));
  if(['serious','joke','doubt'].includes(id))remember('first');
  save();play(id,after);
}
function ziraOptions(){
  const list:[string,string,number][]=[['greet','Поздороваться',1],['zgarden','Спросить о её огороде',1],['zpotato','Рассказать о пропавшей картошке',1],['zseen','Спросить, что она видела на тропе',2],['znoise','Объяснить шум со стороны шалаша',1],['zstatement','Показать заявление',state.statement?.suspect==='Зира'?-1:1],['zaccuse','Обвинить Зиру в пропаже',-3]];
  const filtered=list.filter(([id])=>!remembered(id));
  select('Зира у забора',[...filtered.map(([id,label,score])=>({label,run:()=>reply(id,'z',score,()=>{
    if(id==='zpotato'||id==='zseen')learn('ziraTestimony',true);
    ziraOptions();
  })})),{label:state.relation.z<0?'Попросить разрешения осмотреть огород':'Пройти к огороду Зиры',run:()=>{
    chapter(6);play('invite',resume);
  }},leave]);
}
function advanceInspection(){
  const req=required[state.chapter];
  if(!req||state.chapter===4||!req.every(seen)){resume();return;}
  if(state.chapter===1){chapter(2);play('enter');}
  else if(state.chapter===2){chapter(3);play('upstairs');}
  else if(state.chapter===3){
    state.time=Math.max(state.time,18.05);chapter(4);
    play('missing',()=>select('Первая версия',[
      {label:'Проверим версию о лешем',tone:'Поддержать Лёху',run:()=>reply('theoryForest','l',2,resume)},
      {label:'Узнаем, что видела Зира',tone:'Поддержать Диму',run:()=>reply('theoryZira','d',2,resume)},
      {label:'Сначала соберём улики',tone:'Искать доказательства',run:()=>reply('theoryEvidence','d',1,resume)}
    ]));
  }else if(state.chapter===6){chapter(7);play('zfinish',resume);view.cast.put('z',5.65,10.75);}
}
function act(id:string){
  if(id.startsWith('@')){discuss(id.slice(1) as Speaker);return;}
  const f=objects[id];if(!f)return;
  if(id==='door'){
    state.props.door=!state.props.door;audio?.effect('door');save();
  }
  if(f.item){
    if(state.props[id]===true)return;
    const take=()=>{
      if(!kept(id))state.bag.push(id);
      carried=id;learn(id);audio?.effect('item');save();resume();
    };
    describe(id,[['take:'+id,'Взять в руки'],['close','Отойти']]);
    actions.set('take:'+id,take);return;
  }
  const firstLook=learn(id);
  if(f.action==='desk'&&state.chapter>=4&&state.chapter<=7){desk();return;}
  if(f.action==='lamp'){state.props.lamp=state.props.lamp===false;audio?.effect('item');save();toast(state.props.lamp?'Лампа включена':'Лампа выключена');return;}
  if(f.action==='seat'&&(!firstLook||!f.scene)){
    view.sit=!view.sit;
    if(view.sit){view.hero.set(f.pos[0],id==='loftSeat'?3.23:.14,f.pos[2]+.12);view.cast.rig.k.root.rotation.y=0;}
    toast(view.sit?'Присел. Нажми WASD, чтобы встать.':'Встал с табуретки');return;
  }
  if(f.action==='engineer'&&(!firstLook||!f.scene)){packing('engineer');return;}
  if(f.action==='vegetables'&&(!firstLook||!f.scene)){packing('veg');return;}
  if(f.action==='music'&&(!firstLook||!f.scene)){musicBox();return;}
  if(f.action==='diplomacy'){
    describe(id,[['notice','Закрепить расписание'],['close','Отойти']]);
    actions.set('notice',()=>{
      if(!remembered('diplomacy')){toast('Сначала согласуй расписание с обоими соседями.');return;}
      state.relation.z+=2;finishSide('diplomacy');play('diplomacyDone');
    });return;
  }
  if(f.action==='noise'){
    describe(id,[['tie','Привязать дощечку к бревну'],['close','Отойти']]);
    actions.set('tie',()=>{learn('quietSign',true);audio?.effect('item');toast('Вывеска больше не стучит');resume();});return;
  }
  if(f.action==='chest'){
    state.props.chest=!state.props.chest;audio?.effect('item');save();
    if(!state.props.chest){toast('Ящик закрыт');return;}
  }
  if(firstLook&&id==='secretBasket')award('six');
  if(firstLook&&f.scene)play(f.scene,advanceInspection,[f.pos[0],f.pos[1],f.pos[2]]);
  else if(f.note)describe(id,[['close','Убрать документ']]);
  else if(f.action!=='door'){
    if(required[state.chapter]?.includes(id)&&required[state.chapter].every(seen))advanceInspection();
    toast(f.desc,f.title);
  }else if(firstLook)advanceInspection();
}
const actions=new Map<string,()=>void>();
function showModal(title:string,html:string,klass='',eyebrow='Объект Ш-01'){
  if(mode==='play'||mode==='menu'||mode==='pause')parentMode=mode;
  setMode('panel');modal.hidden=false;
  modal.innerHTML='<section class="sheet '+klass+'" role="dialog" aria-modal="true" aria-label="'+esc(title)+'"><header><div><small>'+esc(eyebrow)+'</small><h2>'+esc(title)+'</h2></div>'+btn('close',icons.cross,'close')+'</header><div class="sheet-body">'+html+'</div></section>';
  modal.querySelector('button')?.focus({preventScroll:true});
}
function describe(id:string,commands:[string,string][]){
  panelName='inspect';
  showModal(objects[id].title,'<p class="document">'+esc(objects[id].desc)+'</p><div class="sheet-actions">'+commands.map(([cmd,label],i)=>btn(cmd,esc(label),i?'':'primary')).join('')+'</div>','narrow','Осмотр');
}
function drop(){
  if(!carried){toast('В руках ничего нет','Инвентарь');return;}
  const p=view.hero, item=carried;
  const x=p.x-Math.sin(view.yaw)*.83,z=p.z-Math.cos(view.yaw)*.83;
  if(view.land.blocked(x,p.y,z,!!state.props.door,.18)){toast('Перед тобой нет места, чтобы положить предмет.');return;}
  const y=p.y+.17;
  state.props[item]=[x,y,z];view.land.applyPosition(item,[x,y,z]);
  state.bag=state.bag.filter(id=>id!==item);carried='';audio?.effect('item');save();
}
function desk(){
  if(state.chapter===4){
    const count=clues.filter(seen).length;
    if(count<3){toast('Найди хотя бы три улики. Сейчас в журнале '+count+'.','Заявление');return;}
    if(!remembered('statementHelp')){
      remember('statementHelp');play('statement',statement,[3.9,.85,9.3]);return;
    }statement();return;
  }
  if(state.chapter===7){if(!remembered('commissionIntro')){remember('commissionIntro');view.cast.put('l',3.65,8.05);view.cast.put('d',2.24,9.58);
    view.cast.put('z',5.75,9.67);play('commission',commissionForm);}else commissionForm();return;}
  if(state.statement)showModal('Заявление',statementText()+'<div class="sheet-actions">'+btn('close','Закрыть','primary')+'</div>','narrow','Документ');
  else toast('Комиссия ещё не собралась.');
}
const evidenceFields=(ids:string[],summary='Отметь улики')=>'<fieldset><legend>'+summary+'</legend><div class="checkgrid">'+ids.map(id=>'<label class="check"><input type="checkbox" name="evidence" value="'+id+'"><span>'+esc(objects[id]?.title.replace('Улика · ','')??'Показания Зиры')+'</span></label>').join('')+'</div></fieldset>';
function statementText(){const s=state.statement;return s?'<div class="document"><p>'+esc(s.incident)+'</p><p>Версия: '+esc(s.suspect)+'</p><p>'+s.evidence.map(id=>esc(objects[id]?.title??id)).join(', ')+'</p><p>Подпись: Кайон</p></div>':'';}
function statement(){
  panelName='statement';parentMode='play';
  showModal('Заявление о пропаже','<form data-form="statement"><label class="field-label">Кого или что проверить<select name="suspect">'+['Неизвестный гражданин','Леший','Зира','Лес','Число 666','Ошибка при учёте картошки'].map(n=>'<option>'+n+'</option>').join('')+'</select></label>'+
  '<label class="field-label">Характер происшествия<select name="incident"><option>Пропажа картофеля</option><option>Перестановка хозяйственного имущества</option><option>Ошибка инвентаризации</option></select></label>'+
  evidenceFields(clues.filter(seen))+'<div class="sheet-actions"><button class="primary">Подписать заявление</button></div></form>','paper','Бланк Ш-01');
}
function commissionForm(){
  panelName='commission';parentMode='play';
  const ids=[...clues,'zlabel','zstone','secretBasket','ziraTestimony'].filter(seen);
  showModal('Великая картофельная комиссия','<form data-form="evidence">'+evidenceFields(ids,'Какие улики представить?')+'<div class="sheet-actions"><button class="primary">Сформулировать версию</button></div></form>','paper','Протокол');
}
function endingForm(ids:string[]){
  const available=conclusions(state,ids);
  select('Окончательная версия',[
    ...(available.includes('peace')?[{label:'Корзины случайно перепутали',run:()=>ending('peace')}]:[]),
    {label:'Оформить заявление на лес',run:()=>ending('forestEnd')},
    {label:'Обвинить Зиру в пропаже',run:()=>ending('scandal')},
    ...(available.includes('secretEnd')?[{label:'Предъявить потерянную корзину по делу №666',run:()=>ending('secretEnd')}]:[]),
    {label:'Пересмотреть представленные улики',run:commissionForm},leave,
  ]);
}
function ending(id:Ending){
  remember(id);
  if(id==='peace'){state.relation.z+=4;award('peace');award('detective');}
  if(id==='scandal')state.relation.z-=4;
  if(id==='secretEnd'){award('six');award('detective');}
  save();play(id,()=>play('finale',()=>{
    state.ending=id;remember('visitDocument');state.time=20.15;award('commission');award('complete');
    chapter(8);credits();
  }));
}
function credits(){
  setMode('credits');creditsAt=view.time;audio?.setCue('credits');
  screen.innerHTML='<div class="credit-block"><small>ДЕЛО РАССМОТРЕНО</small><h2>'+esc(endings[state.ending!])+'</h2><p>Капаневская больница №46<br>Первое поступление</p><p class="studio">Разработка и издание · KapaniPride</p>'+btn('creditsEnd','Продолжить в свободном режиме','primary')+'</div>';
}
const packs={
  engineer:{title:'Полка со схемой',items:['washer','bracket','latch'],slots:['Круг','Две метки','Паз'],done:'engineerDone'},
  veg:{title:'Стойка для корзин',items:['carrot','cabbage','spuds'],slots:['Черта','Круг','Точка'],done:'vegetablesDone'}
};
function packing(type:keyof typeof packs){
  panelName=type;const p=packs[type];
  if(state.side.includes(type)){toast('Всё уже на своих местах.');return;}
  const text=p.items.map((id,i)=>'<label class="field-label">'+esc(p.slots[i])+'<select name="slot'+i+'"><option value="">Выбери предмет</option>'+p.items.filter(kept).map(k=>'<option value="'+k+'">'+esc(objects[k].title)+'</option>').join('')+'</select></label>').join('');
  showModal(p.title,'<p>Вещи в инвентаре: '+p.items.filter(kept).length+' из 3.</p><form data-form="'+type+'">'+text+'<div class="sheet-actions"><button class="primary">Разложить</button></div></form>','narrow','Поручение');
}
function musicBox(){
  panelName='music';
  if(state.side.includes('music')){audio?.speaker();toast('Колонка играет найденную мелодию');return;}
  showModal('Музыкальная экспертиза','<p>На регуляторе три тона. Выставь их по порядку.</p><form data-form="music">'+[1,2,3].map((n)=>'<label class="field-label">Тон '+n+'<select name="slot'+n+'"><option>Низкий</option><option>Средний</option><option>Высокий</option></select></label>').join('')+'<div class="sheet-actions"><button class="primary">Включить колонку</button></div></form>','narrow','Поручение');
}
game.addEventListener('submit',event=>{
  const f=event.target as HTMLFormElement;if(!f.dataset.form)return;
  event.preventDefault();const data=new FormData(f),selected=data.getAll('evidence').map(String);
  switch(f.dataset.form){
    case 'statement':{
      if(!selected.length){toast('Добавь хотя бы одну улику.');return;}
      state.statement={suspect:String(data.get('suspect')),incident:String(data.get('incident')),evidence:selected};
      if(state.statement.suspect==='Зира')state.relation.z--;
      if(state.statement.suspect==='Леший'){award('report');state.relation.l++;}
      learn('statement',true);chapter(5);state.time=Math.max(state.time,19.1);save();
      view.cast.put('z',20.5,-19.5);play('appearance',resume,undefined,'arrival');return;
    }
    case 'evidence':
      if(!selected.length){toast('Выбери хотя бы одну улику для комиссии.');return;}
      modal.hidden=true;endingForm(selected);return;
    case 'engineer':case 'veg':{
      const type=f.dataset.form,p=packs[type];
      if(!p.items.every((id,i)=>data.get('slot'+i)===id&&kept(id))){toast('Сверь предметы с метками.');return;}
      const base=objects[type==='engineer'?'loftTools':'vegStand'].pos;
      p.items.forEach((id,i)=>{
        const pos:XYZ=[base[0]+(i-1)*.34,base[1]+.10,base[2]+.16];state.props[id]=pos;view.land.applyPosition(id,pos);
        state.bag=state.bag.filter(v=>v!==id);
        if(carried===id)carried='';
      });
      finishSide(type);play(p.done);return;
    }
    case 'music':{
      const ok=['Низкий','Высокий','Средний'].every((name,i)=>data.get('slot'+(i+1))===name);
      audio?.speaker(ok);
      if(ok){finishSide('music');play('musicDone');}else toast('Колонка сыграла две ноты и замолчала.');return;
    }
  }
});

function settings(){
  panelName='settings';
  const ranges=[['voice','Голоса'],['music','Музыка'],['effects','Окружение'],['sensitivity','Чувствительность мыши']] as const;
  showModal('Настройки','<div class="setting-list">'+ranges.map(([key,title])=>'<label class="setting"><span>'+title+'</span><input aria-label="'+title+'" type="range" min="'+(key==='sensitivity'?'.35':'0')+'" max="'+(key==='sensitivity'?'2':'1')+'" step=".01" data-setting="'+key+'" value="'+options[key]+'"><output>'+Math.round(options[key]*100)+'%</output></label>').join('')+
  '<label class="setting"><span>Субтитры</span><input aria-label="Субтитры" type="checkbox" data-setting="subtitles" '+(options.subtitles?'checked':'')+'></label>'+
  '<label class="setting"><span>Графика</span><select data-setting="quality" aria-label="Графика">'+['Низкая','Средняя','Высокая','Ультра'].map((name,i)=>'<option value="'+i+'"'+(i===options.quality?' selected':'')+'>'+name+'</option>').join('')+'</select></label></div>'+
  '<h3>Управление</h3><div class="key-list">'+[['WASD','Движение'],['Мышь / стрелки','Камера'],['Shift','Бег'],['Ctrl','Присесть'],['Space','Прыжок'],['E','Взаимодействие'],['F','Фонарик'],['Tab','Журнал'],['I','Инвентарь'],['G','Положить предмет'],['Esc','Пауза']].map(([key,title])=>'<span><kbd>'+key+'</kbd> '+title+'</span>').join('')+'</div>');
}
function showChapters(){
  panelName='chapters';
  showModal('Выбор главы','<div class="chapter-list">'+chapters.slice(0,8).map((name,i)=>btn('chapter:'+i,'<b>'+two(i+1)+'</b><span>'+esc(name)+'</span>'+(i>opened?'<small>Закрыто</small>':''),'chapter-link',i>opened)).join('')+'</div><p class="muted">Открытые главы доступны по мере прохождения. Переигрывание начинает новое прохождение с выбранной главы.</p>');
}
function showAwards(){
  panelName='achievements';
  showModal('Достижения','<p class="muted">Открыто '+unlocked.length+' из '+Object.keys(achievements).length+'</p><div class="award-list">'+Object.entries(achievements).map(([id,title])=>'<div class="award '+(unlocked.includes(id)?'reached':'')+'"><i>'+ (unlocked.includes(id)?'✓':'·')+'</i><span>'+esc(title)+'</span></div>').join('')+'</div>');
}
function journal(){
  panelName='journal';
  const sections=['Основной сюжет','Поручения','Улики','Документы','Персонажи','История шалаша'];
  let content='';
  if(journalTab===0)content='<div class="journal-lead"><small>Глава '+two(state.chapter+1)+'</small><h3>'+esc(chapters[state.chapter])+'</h3><p>'+esc(goals[state.chapter])+'</p></div>'+
    (required[state.chapter]??[]).map(id=>'<div class="entry"><span>'+(seen(id)?'✓':'○')+'</span>'+esc(objects[id].title)+'</div>').join('')+
    (state.chapter===8&&state.ending?'<p class="document">'+esc(endings[state.ending])+'</p>':'');
  if(journalTab===1)content=sides.filter(s=>s.from<=state.chapter).map(s=>'<article class="record"><div><h3>'+esc(s.title)+'</h3><p>'+esc(s.text)+'</p></div>'+
    (state.side.includes(s.id)?'<small>Выполнено</small>':btn('track:'+s.id,tracked===s.id?'Слежение включено':'Отслеживать'))+'</article>').join('')||'<p class="muted">Поручения откроются после знакомства с Лёхой.</p>';
  if(journalTab===2)content=[...clues,'zlabel','zstone','secretBasket','ziraTestimony'].filter(seen).map(id=>'<article class="record"><div><h3>'+esc(objects[id]?.title??'Показания Зиры')+'</h3><p>'+esc(objects[id]?.desc??'Зира видела Диму с корзиной около лесной дорожки.')+'</p></div></article>').join('')||'<p class="muted">Здесь появятся найденные улики.</p>';
  if(journalTab===3)content=Object.keys(objects).filter(id=>objects[id].note&&seen(id)).map(id=>'<article class="record"><div><h3>'+esc(objects[id].title)+'</h3><p>'+esc(objects[id].desc)+'</p></div></article>').join('')+
    (state.statement?'<h3>Заявление Кайона</h3>'+statementText():'')+(remembered('visitDocument')?'<p class="document">'+esc(visitDocument)+'</p>':'')||'<p class="muted">Здесь появятся найденные записи.</p>';
  if(journalTab===4){
    const characters=state.chapter>=5?['l','d','z'] as const:['l','d'] as const;
    const descriptions={l:'17 лет. Построил шалаш, чинит технику и заведует приёмом.',d:'9 лет. Помогает с постройкой и замечает детали, мимо которых проходят остальные.',z:'Соседка из леса. Выращивает овощи и внимательно следит за порядком у своей калитки.'};
    content='<article class="record"><div><h3>Кайон</h3><p>15 лет. Впервые пришёл на объект Ш-01.</p></div></article>'+characters.map(who=>'<article class="record"><div><h3>'+names[who]+'</h3><p>'+descriptions[who]+'</p></div><small>'+(state.relation[who]>2?'Расположен'+(who==='z'?'а':''):state.relation[who]<0?'Настороженно':'Нейтрально')+'</small></article>').join('');
  }
  if(journalTab===5)content='<p class="document">Объект Ш-01 вырос из старой ограды и новых сосновых досок. Внизу разместились мастерская и печка. Двор служит складом и местом для приёма посетителей.</p>'+
    (seen('loftBoards')?'<p class="document">Первый верхний этаж провис посередине и обрушился. Лёха и Дима собрали новую раму и восстановили площадку.</p>':'')+
    (seen('oldBeam')?'<p class="document">На старой балке осталась отметка прежнего уровня. Новая площадка стоит примерно на ладонь выше.</p>':'');
  showModal('Журнал Кайона','<nav class="tabs">'+sections.map((name,i)=>btn('tab:'+i,esc(name),journalTab===i?'active':'')).join('')+'</nav><div class="tab-content">'+content+'</div>','journal');
}
function inventory(){
  panelName='inventory';
  let content=state.bag.filter(id=>objects[id]).map(id=>
    '<article class="record"><div><h3>'+esc(objects[id].title)+'</h3><p>'+esc(objects[id].desc)+'</p></div>'+btn('equip:'+id,carried===id?'В руках':'Взять в руки','minor',carried===id)+'</article>').join('');
  if(state.statement)content+='<article class="record"><div><h3>Подписанное заявление</h3><p>'+esc(state.statement.suspect)+'</p></div>'+btn('readStatement','Читать')+'</article>';
  if(remembered('visitDocument'))content+='<article class="record"><div><h3>Выписка объекта Ш-01</h3><p>Первичный осмотр завершён</p></div>'+btn('readVisit','Читать')+'</article>';
  showModal('Инвентарь',content||'<p class="muted">Пока пусто.</p>');
}
function pause(){
  panelName='pause';setMode('pause');modal.hidden=false;
  modal.innerHTML='<section class="sheet narrow" role="dialog" aria-modal="true" aria-label="Пауза"><header><div><small>Объект Ш-01</small><h2>Пауза</h2></div>'+btn('resume',icons.cross,'close')+'</header><div class="sheet-body pause-actions">'+
    btn('resume','Продолжить','primary')+btn('save','Сохранить')+btn('settings','Настройки')+
    (state.chapter===8?btn('weather','Погода · '+esc(state.weather))+btn('clock','Перевести часы на два часа'):'')+btn('exit','В главное меню')+'</div></section>';
}
function startChapter(n:number){
  const next=empty();next.chapter=n;next.pos=[1.35,0,13.7];
  Object.entries(required).forEach(([ch,req])=>{if(Number(ch)<n)next.visited.push(...req);});
  if(n>=5)next.statement={suspect:'Неизвестный гражданин',evidence:['notes','footprints','pawprints'],incident:'Пропажа картофеля'};
  if(n>=1)next.choices.push('first');
  if(n>=5)next.time=19.1;
  if(n===6)next.pos=[16.2,0,-13.1];
  if(n===8){next.time=18.4;next.visited=[...new Set([...exterior,...interior,...loft,'zlabel','zstone','zpatch','notes'])];}
  start(next,true);
}
function command(cmd:string){
  const [action,value]=cmd.split(':');
  if(actions.has(cmd)&&mode==='panel'){actions.get(cmd)!();return;}
  switch(action){
    case 'new':
      if(hasSave){
        panelName='new';
        showModal('Начать заново?','<p>Новое прохождение заменит текущий автосейв. Достижения и открытые главы сохранятся.</p><div class="sheet-actions">'+btn('start','Начать новую игру','primary')+btn('close','Отмена')+'</div>','narrow');
      }else start();break;
    case 'start': start();break;
    case 'continue': {const stored=read<Progress|null>('progress',null);if(stored)start({...empty(),...stored});break;}
    case 'chapters': showChapters();break;
    case 'chapter':
      if(+value<=opened&&+value>=0&&+value<8){panelName='chapter';showModal('Глава '+two(+value+1),'Сохранение прохождения заменится.<div class="sheet-actions">'+btn('beginChapter:'+value,'Играть с этой главы','primary')+btn('close','Отмена')+'</div>','narrow');}break;
    case 'beginChapter': if(+value<=opened)startChapter(+value);break;
    case 'free':
      if(hasSave&&read<Progress|null>('progress',null)?.chapter!==8){
        panelName='free';showModal('Свободный режим','<p>Можно сразу бродить по Капаням и выполнять поручения. Свободный режим займёт текущий слот сохранения.</p><div class="sheet-actions">'+btn('beginFree','Войти в свободный режим','primary')+btn('close','Отмена')+'</div>','narrow');
      }else if(hasSave&&read<Progress|null>('progress',null)?.chapter===8)command('continue');
      else startChapter(8);break;
    case 'beginFree': startChapter(8);break;
    case 'about':
      panelName='about';showModal('Об игре','<p>«Капаневская больница №46: Первое поступление» — одиночное приключение о самодельном штабе, соседях и пропавшей картошке.</p><p>Разработчик и издатель · <strong>KapaniPride</strong>.</p><p>Русские реплики предварительно синтезированы на моделях Piper. Музыка и звуковое окружение созданы для игры.</p>','narrow');break;
    case 'menu-audio': {
      const alreadyPlaying=Boolean(audio&&options.music>0);
      sound();options.music=alreadyPlaying?0:.53;audio?.configure(options);
      write('options',options);toast(options.music?'Музыка включена':'Музыка выключена','Звук');break;
    }
    case 'achievements': showAwards();break;
    case 'settings': settings();break;
    case 'close':
      if(mode==='panel'){
        if(parentMode==='menu')menu();else if(parentMode==='pause')pause();else resume();
      }break;
    case 'journal': journal();break;
    case 'tab': journalTab=+value;journal();break;
    case 'track': tracked=tracked===value?'':value;resume();break;
    case 'inventory': if(playing)inventory();break;
    case 'equip': if(kept(value)){carried=value;resume();}break;
    case 'readStatement': showModal('Заявление',statementText()+'<div class="sheet-actions">'+btn('inventory','В инвентарь')+'</div>','narrow','Документ');break;
    case 'readVisit': showModal('Выписка','<p class="document">'+esc(visitDocument)+'</p><div class="sheet-actions">'+btn('inventory','В инвентарь')+'</div>','narrow','Документ');break;
    case 'pause': if(mode==='play')pause();break;
    case 'resume': resume();break;
    case 'save': save(false);break;
    case 'exit': save();menu();break;
    case 'weather': view.nextWeather(state);save();pause();break;
    case 'clock': state.time=(state.time+2)%24;save();pause();break;
    case 'creditsEnd': screen.innerHTML='';resume();save();break;
    case 'skip': finishIntro();break;
    case 'repeat': audio?.tts.replay();if(dialogue)dialogue.at=view.time;break;
    case 'next': nextLine();break;
    case 'choice': choices[+value]?.run();break;
    case 'capture': requestMouse();break;
    case 'interact': if(mode==='play'&&mouseLocked()&&target)act(target);break;
  }
}
game.addEventListener('click',event=>{const ctl=(event.target as HTMLElement).closest<HTMLButtonElement>('[data-cmd]');if(ctl&&!ctl.disabled)command(ctl.dataset.cmd!);});
game.addEventListener('input',event=>{
  const field=event.target as HTMLInputElement;if(!field.dataset.setting)return;
  switch(field.dataset.setting){
    case 'subtitles':options.subtitles=field.checked;break;
    case 'quality':options.quality=Number(field.value);view.setQuality(options.quality);break;
    case 'voice':case 'effects':case 'music':case 'sensitivity':{
      const k=field.dataset.setting;options[k]=Number(field.value);
      const output=field.parentElement?.querySelector('output');if(output)output.textContent=Math.round(options[k]*100)+'%';
      break;
    }
  }
  audio?.configure(options);write('options',options);
});
const sensitivity=(d:number)=>d*options.sensitivity;
canvas.addEventListener('click',()=>{if(mode==='play'){sound();requestMouse();}});
document.addEventListener('mousemove',event=>{
  if(mode==='play'&&mouseLocked())view.lookBy(sensitivity(event.movementX),sensitivity(event.movementY));
});
addEventListener('keydown',event=>{
  if(!view||event.ctrlKey&&mode!=='play'&&['KeyR','KeyW','KeyT','KeyL'].includes(event.code))return;
  if((event.target as HTMLElement)?.matches?.('input,select,textarea')&&event.code!=='Escape')return;
  const code=event.code;
  if(code==='Escape'){
    if(mode==='intro'){finishIntro();event.preventDefault();}
    else if(mode==='panel')command('close');
    else if(mode==='talk')resume();
    else if(mode==='play')pause();else if(mode==='pause')resume();
    else if(mode==='credits')command('creditsEnd');
    return;
  }
  if(event.repeat&&['KeyE','KeyI','KeyF','KeyG','Tab','KeyR','Space'].includes(code))return;
  if(mode==='talk'){
    if(code==='Space'||code==='Enter'&&event.target===document.body){nextLine();event.preventDefault();}
    if(code==='KeyR')command('repeat');
    if(/^Digit[1-9]$/.test(code)){choices[+code.slice(5)-1]?.run();event.preventDefault();}
    return;
  }
  if(mode==='panel'&&panelName==='journal'&&code==='Tab'&&!event.shiftKey&&event.target===document.body){resume();event.preventDefault();return;}
  if(mode!=='play'||!mouseLocked())return;
  if(event.ctrlKey&&code==='KeyW')event.preventDefault();
  if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(code))event.preventDefault();
  if(code==='KeyE'){command('interact');return;}
  if(code==='KeyG'){drop();return;}
  if(code==='KeyF'){view.flash=!view.flash;audio?.effect('item');return;}
  if(code==='Tab'){journal();return;}
  if(code==='KeyI'){inventory();return;}
  view.keys.add(code);
});
addEventListener('keyup',event=>view?.keys.delete(event.code));
addEventListener('blur',()=>view?.keys.clear());
addEventListener('pagehide',()=>save());
document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
let locked=false;
document.addEventListener('pointerlockchange',()=>{
  const now=mouseLocked(),wasLocked=locked;
  locked=now;
  capture.hidden=mode!=='play'||now;
  if(now&&mode!=='play')escapeLock();
  if(!now&&wasLocked){view.keys.clear();if(mode==='play')pause();}
});
type Marker={id:string;node:HTMLElement;pos:()=>T.Vector3;kind:string};
let markerItems:Marker[]=[];
const worldPoint=new T.Vector3(),projected=new T.Vector3(),cameraOffset=new T.Vector3();
function point(id:string){
  if(id.startsWith('@')){
    const rig=view.cast.rig[id.slice(1) as Speaker];
    return worldPoint.copy(rig.root.position).add(new T.Vector3(0,rig.anchor+.16,0));
  }
  return worldPoint.copy(view.land.locations.find(l=>l.id===id)!.at);
}
function allowed(id:string){
  const f=objects[id];
  if(kept(id)||state.props[id]===true&&f.item||f.from>state.chapter||f.task&&!seen(f.task))return false;
  if(id==='potato'&&state.chapter>=4||id==='pan'&&state.chapter>=4&&!seen('panEmpty')||id==='panEmpty'&&seen('panEmpty'))return false;
  if(id==='windowOut'&&view.indoors||id==='windowIn'&&!view.indoors)return false;
  if(id==='secretBasket'&&state.chapter<4)return false;
  return true;
}
function potential(){
  return (['l','d','z'] as const).filter(n=>n!=='z'||state.chapter>=5).map(n=>'@'+n).concat(Object.keys(objects).filter(allowed));
}
function guidance(){
  const req=required[state.chapter]??[];
  if(tracked){
    const s=sides.find(s=>s.id===tracked);
    if(s&&!state.side.includes(s.id)){
      const custom:Record<string,string[]>={engineer:['washer','bracket','latch','loftTools'],veg:['carrot','cabbage','spuds','vegStand'],music:['dialA','dialB','speaker'],diplomacy:['meetingNotice'],noise:['signNoise']};
      const missing=(custom[s.id]??[...s.deps]).filter(id=>objects[id]&&allowed(id)&&!seen(id));
      return {ids:missing.length?missing:[s.id==='engineer'?'loftTools':s.id==='veg'?'vegStand':s.id==='music'?'speaker':s.id==='diplomacy'?'meetingNotice':'@'+s.who],title:s.title,sub:s.text};
    }
  }
  let ids=req.filter(id=>!seen(id));
  let sub=req.length?req.length-ids.length+' / '+req.length+' осмотрено':'';
  if(state.chapter===0){ids=['@l'];sub='Лёха работает во дворе';}
  if(state.chapter===2&&!state.props.door&&!view.indoors){ids=['door',...ids];sub='Открой дверь и войди в шалаш';}
  if(state.chapter===3&&view.hero.y<2.8)sub='Лестница снаружи, справа от входа';
  if(state.chapter===4){
    const have=clues.filter(seen).length;
    sub=have<3?'Для заявления нужны хотя бы три улики':have+' / 7 улик · Бланк на столе во дворе';
    if(have>=3)ids=['desk',...ids];
  }
  if(state.chapter===5){ids=['@z'];sub='Калитка в северо-восточном углу огорода';}
  if(state.chapter===6&&view.hero.distanceTo(point('zlabel'))>30)sub='Иди по лесной тропе за калиткой';
  if(state.chapter===7){ids=['desk'];sub='Возвращайся к столу во дворе';}
  if(state.chapter===8)sub='Лес, шалаш и огород Зиры открыты';
  return {ids,title:goals[state.chapter],sub};
}
function interactionLabel(id:string){
  if(id.startsWith('@'))return 'Поговорить · '+names[id.slice(1) as Speaker];
  if(id==='door')return (state.props.door?'Закрыть':'Открыть')+' дверь';
  if(id==='desk'&&state.chapter===7)return 'Начать заседание';
  if(id==='desk'&&state.chapter===4)return 'Составить заявление';
  return objects[id].title;
}
function updateHUD(){
  const p=view.hero, info=guidance();
  const ids=new Set(info.ids);
  const nearest=info.ids.map(id=>({id,distance:Math.hypot(point(id).x-p.x,point(id).z-p.z)})).sort((a,b)=>a.distance-b.distance)[0];
  const frontX=-Math.sin(view.yaw),frontZ=-Math.cos(view.yaw);
  let min=Infinity, best='';
  for(const id of potential()){
    const at=point(id),dx=at.x-p.x,dz=at.z-p.z,dist=Math.hypot(dx,dz),dy=Math.abs(at.y-p.y-.92);
    if(dist>(id.startsWith('@')?3.5:2.48)||dy>1.55)continue;
    if(id==='door'&&view.indoors&&dist>1.7)continue;
    if(id==='loftTools'&&p.y<2.9)continue;
    if(id==='potato'&&!view.indoors)continue;
    const dot=(dx*frontX+dz*frontZ)/Math.max(.1,dist);
    if(dot<-.04&&dist>1.18)continue;
    if(!view.indoors&&['stove','pan','tools','foam','mop','panEmpty','notes','docBox','speaker','dialA','seat','lamp','docWindow'].includes(id))continue;
    const score=dist+(1-dot)*1.23-(ids.has(id)?.53:0);
    if(score<min){min=score;best=id;}
  }
  if(best!==target){target=best;const i=q('#interaction');i.innerHTML=best?btn('interact','<kbd>E</kbd><span>'+esc(interactionLabel(best))+'</span>'):'';
    document.body.classList.toggle('has-target',Boolean(best));
  }else if(best==='door')q('#interaction span').textContent=interactionLabel(best);
  const goal=info.title+'|'+info.sub+'|'+state.chapter;
  if(goal!==currentGoal){currentGoal=goal;q('#chapter-name').textContent=state.chapter===8?'Свободный режим':'Глава '+two(state.chapter+1)+' · '+chapters[state.chapter];q('#goal').textContent=info.title;q('#subgoal').textContent=info.sub;}
  q('#bearing').textContent=nearest?Math.round(nearest.distance)+' м до цели':'';
  const h=Math.floor(state.time),m=Math.floor((state.time-h)*60);
  q('#day').textContent=two(h)+':'+two(m)+' · '+state.weather;
  q('#location').textContent=view.indoors?p.y>2.9?'Второй этаж':'Шалаш · первый этаж':Math.hypot(p.x-111,p.z+106)<24?'Огород Зиры':Math.hypot(p.x*.8,p.z*.7)<19?'Двор объекта Ш-01':'Капаневский лес';
  q('#carry').innerHTML=carried?'<kbd>G</kbd> Положить '+esc(objects[carried].title.toLowerCase()):'';
  const keep=[...info.ids].filter(id=>id.startsWith('@')||allowed(id));
  if(keep.join()!==markerItems.map(m=>m.id).join()){
    markers.innerHTML='';markerItems=keep.map((id,i)=>{
      const node=document.createElement('span');node.className='marker';node.innerHTML='<b></b><small></small>';markers.append(node);
      return {id,node,pos:()=>point(id),kind:i===0?'main':'secondary'};
    });
  }
}
function drawMarkers(){
  if(mode!=='play')return;
  for(const marker of markerItems){
    const pos=marker.pos(),p=view.hero;
    const d=Math.hypot(p.x-pos.x,p.z-pos.z);
    const visible=(d>1.15||Math.abs(p.y-(pos.y-.8))>2)&&(d<60||marker.kind==='main');
    const on=visible&&cameraOffset.copy(pos).sub(view.camera.position).dot(view.direction)>.1;
    projected.copy(pos);projected.y+=marker.id.startsWith('@')?.35:.5;projected.project(view.camera);
    const offscreen=!on||Math.abs(projected.x)>1||Math.abs(projected.y)>1;
    marker.node.hidden=!visible||offscreen&&marker.kind!=='main';
    const px=offscreen&&!on?Math.sin(Math.atan2(pos.x-p.x,-(pos.z-p.z))+view.yaw)*.94:projected.x;
    const py=offscreen&&!on?-.21:projected.y;
    marker.node.style.left=(50+T.MathUtils.clamp(px,-.88,.88)*50)+'%';
    marker.node.style.top=(50-T.MathUtils.clamp(py,-.78,.66)*50)+'%';
    marker.node.classList.toggle('near',!offscreen&&d<18);
    marker.node.querySelector('small')!.textContent=marker.kind==='main'&&d>8?Math.round(d)+' м':'';
  }
}
function updateModels(){
  for(const [id,model] of Object.entries(view.land.models)){
    model.visible=objects[id].from<=state.chapter && (id!=='potato'||state.chapter<4) && (id!=='secretBasket'||seen('secretNote'))&&state.props[id]!==true&&!kept(id);
    if(id===carried&&mode==='play'){
      model.visible=true;
      model.position.copy(view.camera.position).add(cameraOffset.set(.32,-.38,-.83).applyQuaternion(view.camera.quaternion));
      model.rotation.y=view.yaw;
    }else{
      const source=view.land.locations.find(l=>l.id===id)!.at;model.position.copy(source);model.rotation.y=0;
    }
  }
}
function tick(ms:number){
  try{
    const line=dialogue?.lines[dialogue.index];
    const speaker=line?.who??(choices.length?askReturn:undefined);
    view.update(ms,state,speaker,audio?.tts.mouth()??0,dialogue?.shot,dialogue?.cut);
    audio?.update(view.camera.position,view.direction,view.indoors&&mode!=='menu',state.weather,state.time);
    if(mode==='intro'&&view.time-introAt>9.2)finishIntro();
    if(mode==='talk'&&line&&dialogue&&view.time-dialogue.at>(audio?.tts.duration(line)??Math.max(1.7,line.text.length/14+.55))+.72)nextLine();
    if(mode==='credits'&&view.time-creditsAt>23)command('creditsEnd');
    if(mode==='play'){
      state.time=(state.time+view.dt*(state.chapter===8?.019:.0022))%24;
      if(state.chapter===8&&view.time-weatherAt>124){view.nextWeather(state);weatherAt=view.time;save();}
      if(view.time-lastHud>.10){updateHUD();lastHud=view.time;}
      if(view.time-lastSave>18){lastSave=view.time;save();}
      if(state.chapter>=1&&!seen('quietSign')&&view.time>knockAt){
        const distance=Math.hypot(view.hero.x-24.4,view.hero.z+22.3);
        if(distance<24){audio?.knock(distance);knockAt=view.time+7;}
      }
      if(state.chapter===8&&Math.hypot(view.hero.x,view.hero.z)>130&&!notified.includes('forest')){notified.push('forest');award('forest');}
      drawMarkers();
    }
    if(mode!=='menu'&&sceneCue()!==undefined)audio?.setCue(sceneCue()!);
    updateModels();
    requestAnimationFrame(tick);
  }catch(error){console.error(error);showProblem();}
}
function sceneCue(){return mode==='intro'?'intro':mode==='credits'?'credits':state.chapter===4?'investigation':state.chapter===5||state.chapter===6?'zira':state.time>20?'night':'trail';}
function showProblem(){
  document.body.dataset.mode='menu';
  screen.innerHTML='<main class="failure"><h1>Не удалось запустить 3D-сцену</h1><p>Обнови страницу и проверь, поддерживает ли браузер WebGL 2.</p><button class="primary" onclick="location.reload()">Перезагрузить</button></main>';
}
try{view=new View(canvas);view.setQuality(options.quality);menu();requestAnimationFrame(tick);}
catch(error){console.error(error);showProblem();}
