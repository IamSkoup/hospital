import * as T from 'three';
import {M, batch, beam, box, cyl, foliage, ground, group, height, label, mesh, oval, random, surface, type Solid} from './landscape';
import {objects} from './map-points';
import type {XYZ} from './story';
const rand=random(465);
const old=()=>M.old[Math.floor(rand()*M.old.length)],fresh=()=>M.fresh[Math.floor(rand()*M.fresh.length)];
const soot=M.soot,metal=M.iron;
const torus=(g:T.Object3D,m:T.Material,x:number,y:number,z:number,r:number,t:number)=>mesh(g,new T.TorusGeometry(r,t,8,24),m,x,y,z);
const plaque=(g:T.Object3D,text:string,sub:string,x:number,z:number,h=1.5)=>{box(g,old(),x,h/2,z,.11,h,.11);box(g,old(),x,h,z,1.52,.47,.12);label(g,text,sub,x,h,z+.066,1.43,.43);};
function stool(g:T.Object3D,x:number,y:number,z:number,isNew=false){
  const m=isNew?M.fresh[1]:M.old[3];
  box(g,m,x,y+.48,z,.54,.08,.51);
  for(const a of [-1,1])for(const b of [-1,1])beam(g,m,[x+a*.17,y+.46,z+b*.17],[x+a*.22,y,z+b*.22],.066);
}
function crate(g:T.Object3D,x:number,y:number,z:number,w=.8){
  box(g,M.old[0],x,y+.055,z,w,.09,w*.75);
  for(const a of [-1,1])for(let n=0;n<3;n++){
    box(g,old(),x+a*w*.49,y+.11+n*.102,z,.052,.095,w*.77);
    box(g,old(),x,y+.11+n*.102,z+a*w*.37,w,.095,.05);
  }
  for(const a of [-1,1])for(const b of [-1,1])box(g,M.old[2],x+a*w*.44,y+.18,z+b*w*.32,.084,.4,.084);
}
function basket(g:T.Object3D,x=0,y=0,z=0,kind='empty',blue=false){
  cyl(g,M.reed,x,y+.22,z,.343,.22,.38,18);
  for(let i=0;i<6;i++)torus(g,i%2?M.old[2]:M.reed,x,y+.065+i*.062,z,.228+i*.021,.013).rotation.x=Math.PI/2;
  const handle=mesh(g,new T.TorusGeometry(.3,.025,7,18,Math.PI),blue?M.blue:M.old[2],x,y+.375,z);
  handle.scale.y=.74;
  if(kind!=='empty')for(let i=0;i<8;i++){
    const a=i*2.39,b=.1+rand()*.16,c=x+Math.sin(a)*b,d=z+Math.cos(a)*b;
    if(kind==='carrot'){oval(g,M.orange,c,y+.41,d,.055,.083,.05).rotation.z=i*.6;oval(g,M.leaf,c+.027,y+.48,d,.036,.065,.028);}
    else if(kind==='cabbage'){oval(g,M.leaf,c,y+.41,d,.132,.093,.13);oval(g,M.foam,c,y+.469,d,.079,.04,.078);}
    else oval(g,M.potato,c,y+.419,d,.071,.053,.06).rotation.y=a;
  }
}
function windowFrame(g:T.Object3D,x:number,y:number,z:number,w:number,h:number,isNew=false,panes=g){
  const m=isNew?M.fresh[1]:M.old[1];
  box(panes,M.glass,x,y,z,w,h,.032);
  for(const a of [-1,1]){
    box(g,m,x+a*w/2,y,z,.09,h+.14,.12);box(g,m,x,y+a*h/2,z,w+.16,.088,.14);
  }
  box(g,m,x,y,z,.065,h,.10);box(g,m,x,y,z,w,.061,.10);
  box(g,m,x,y-h/2-.07,z,w+.25,.085,.31);
}
function table(g:T.Object3D,x:number,y:number,z:number,w:number,d:number){
  for(let i=0;i<5;i++)box(g,old(),x,y+.91,z+(i-2)*d/5,w,.075,d/5-.009);
  for(const i of [-1,1])for(const j of [-1,1])beam(g,M.old[1],[x+i*w*.42,y,z+j*d*.44],[x+i*w*.39,y+.9,z+j*d*.39],.089);
}
function scooter(g:T.Object3D,x:number,z:number,az:number,color:T.Material){
  const b=group(g,x,0,z);b.rotation.y=az;
  for(const sign of [-1,1]){
    const pz=sign*.62;
    cyl(b,M.rubber,0,.24,pz,.227,.227,.09).rotation.z=Math.PI/2;
    cyl(b,M.silver,0,.24,pz,.106,.106,.105).rotation.z=Math.PI/2;
  }
  box(b,color,0,.24,0,.29,.12,1.12);
  beam(b,M.iron,[0,.25,.58],[0,1.34,.32],.065);
  beam(b,M.rubber,[-.29,1.34,.32],[.29,1.34,.32],.063);
  box(b,M.light,0,1.29,.37,.11,.075,.05);
  box(b,color,0,.4,-.54,.21,.062,.36).rotation.x=.12;
}
function fenceLine(g:T.Object3D,solids:Solid[],ax:number,az:number,bx:number,bz:number){
  const d=Math.hypot(bx-ax,bz-az),n=Math.ceil(d/.33),angle=Math.atan2(bz-az,bx-ax);
  const a=group(g,(ax+bx)/2,0,(az+bz)/2);a.rotation.y=-angle;
  for(const h of [.43,.91])box(a,M.old[3],0,h,0,d,.1,.096);
  for(let i=0;i<=n;i++){
    const l=i/n-.5, x=l*d,y=.95+rand()*.37;
    box(a,old(),x,y/2,0,.245+rand()*.062,y,.067).rotation.z=(rand()-.5)*.11;
    if(i%10===0)box(a,M.old[1],x,.67,-.086,.16,1.4,.15);
  }
  solids.push({x:(ax+bx)/2,z:(az+bz)/2,w:Math.abs(bx-ax)+.095,d:Math.abs(bz-az)+.11,low:-.2,high:1.28});
}
function crops(g:T.Object3D,x:number,z:number,len:number,kind:number,count:number){
  oval(g,M.soil,x,.025,z,.79,.18,len/2);
  for(let j=0;j<count;j++){
    const az=z-len/2+.24+j*(len-.48)/(count-1),ax=x+(rand()-.5)*.42;
    for(let i=0;i<(kind===2?5:3);i++){
      const phase=i*2.4,spread=(kind===2?.18:.14)*(.86+rand()*.25);
      oval(g,i%2?M.leaf:M.foam,ax+Math.sin(phase)*spread,.18+rand()*.14,az+Math.cos(phase)*spread,kind===2?.15:.07,.08,.16).rotation.set(.4,phase,.16*(i-2));
    }
  }
}
export function floor(x:number,z:number,y:number) {
  let base=height(x,z);
  if(Math.abs(x)<4.03&&Math.abs(z)<3.72){
    base=.14;
    if(y>3.04&&y<6.2)base=3.23;
  }
  if(x>4.32&&x<5.96&&z>=-2.95&&z<=3.73)base=Math.max(base,T.MathUtils.clamp((3.63-z)*.484,.025,3.23));
  if(x>=3.89&&x<=6.03&&z>=-3.85&&z< -2.91&&y>2.65)base=3.23;
  if(Math.hypot(x-72,z+66)<2.05)base=height(72,-66)+.24;
  return base;
}
export function buildLand(scene:T.Scene){
  const solids:Solid[]=[];
  const solid=(x:number,z:number,w:number,d:number,high:number,low=-.15,door?:string)=>solids.push({x,z,w,d,high,low,door});
  ground(scene);
  const leafUpdate=foliage(scene,solids);
  const yard=group(scene), indoors=group(scene), upstairs=group(scene), zyard=group(scene), track=group(scene);
  const models:Record<string,T.Group>={};
  const get=(id:string)=>{const [x,y,z]=objects[id].pos;const g=group(scene,x,y,z);g.userData.defaultPosition=[x,y,z];models[id]=g;return g;};
  const breakableFloor=group(scene), glass=group(scene);
  for(let i=0;i<28;i++){
    const z=-3.68+i*.271;
    box(indoors,old(),0,.075,z,8.05,.14,.262);
    if(z>-.38&&z<1.18){
      box(upstairs,fresh(),-2.95,3.15,z,2.15,.16,.265);
      box(breakableFloor,fresh(),-1.2,3.15,z,1.35,.16,.265);
      box(upstairs,fresh(),1.75,3.15,z,4.56,.16,.265);
    }else box(upstairs,fresh(),0,3.15,z,8.05,.16,.265);
  }
  function wall(parent:T.Group,isNew:boolean,y:number,h:number,side:number,holes:{a:number;b:number;lo:number;hi:number}[]){
    const pick=isNew?fresh:old,d=side%2?7.46:8, count=Math.round(d/.23);
    for(let i=0;i<count;i++){
      const value=-d/2+(i+.5)*d/count;
      const hole=holes.find(hole=>value>=hole.a&&value<=hole.b);
      const pieces=hole?[[0,hole.lo],[hole.hi,h]]:[[0,h]];
      for(const [lo,hi] of pieces){
        if(hi-lo<.08)continue;
        const thick=.104+rand()*.06, cylCoord=(side===0||side===1?1:-1)*(side%2?4:3.73)+(rand()-.5)*.048;
        const p=side%2?box(parent,pick(),cylCoord,y+(lo+hi)/2,value,thick,hi-lo+.01,d/count-.008):box(parent,pick(),value,y+(lo+hi)/2,cylCoord,d/count-.008,hi-lo+.01,thick);p.rotation.z=(rand()-.5)*.027;
        if(!isNew&&rand()<.25)oval(parent,M.iron,p.position.x+(side%2===1?(side===1?.085:-.085):0),y+hi-.05,p.position.z+(side%2===0?(side===0?.085:-.085):0),.017,.017,.017);
      }
    }
  }
  wall(yard,false,.15,3,0,[{a:-.68,b:.68,lo:0,hi:2.31},{a:-2.63,b:-1.38,lo:.92,hi:1.98}]);
  wall(yard,false,.15,3,1,[]);wall(yard,false,.15,3,2,[]);wall(yard,false,.15,3,3,[]);
  wall(upstairs,true,3.23,2.38,0,[{a:-2.25,b:-1.32,lo:.88,hi:1.72}]);
  wall(upstairs,true,3.23,2.38,1,[{a:-3.72,b:-2.53,lo:0,hi:2.14}]);
  wall(upstairs,true,3.23,2.38,2,[]);wall(upstairs,true,3.23,2.38,3,[]);
  windowFrame(yard,-2,1.59,3.755,1.2,1.04,false,glass);windowFrame(upstairs,-1.8,4.52,3.757,.87,.79,true);
  for(const side of [-1,1]){
    for(const z of [-3.61,3.61]){
      box(yard,M.old[1],side*3.96,2.82,z,.19,5.62,.21);
      beam(yard,M.old[3],[side*3.91,.35,z],[side*2.77,2.8,z],.104);
    }
    for(let i=0;i<6;i++){
      const z=side*(i+.5)*.64;
      box(yard,M.old[2],0,3.023,z,8.24,.19,.175);
    }
  }
  for(const z of [-3.75,3.75]){
    box(yard,M.old[1],0,2.985,z,8.45,.18,.19);
    for(let i=0;i<35;i++){
      const x=-4+(i+.5)*8/35,h=1.88*(1-Math.abs(x)/4);
      box(yard,fresh(),x,5.58+h/2,z,.219,h,.125);
    }
  }
  for(const s of [-1,1]){
    const roof=group(yard,s*2.11,6.45,0);roof.rotation.z=-s*.443;
    const sheets=[surface('metal',0x635f4d),surface('metal',0x837f66),surface('metal',0x5d6868),surface('metal',0x665041)];
    for(let i=0;i<12;i++){
      const z=-4.25+(i+.5)*.708;
      box(roof,sheets[Math.floor(rand()*sheets.length)],0,(rand()-.5)*.052,z,4.94,.087,.724);
      for(let j=0;j<7;j++)box(roof,sheets[0],0,.055,z+(j-3)*.10,4.93,.038,.033);
    }
    for(const z of [-4.3,4.3])box(roof,M.old[0],0,-.055,z,5.02,.224,.108);
  }
  beam(yard,M.rust,[0,7.53,-4.36],[0,7.53,4.36],.122,.16);
  cyl(yard,M.iron,-3.18,7.23,-2.62,.16,.18,2.82);
  cyl(yard,M.rust,-3.18,8.7,-2.62,.26,.21,.08);
  const door=group(scene,-.645,.15,3.79);
  for(let i=0;i<8;i++)box(door,old(),.081+i*.161,1.1,0,.156,2.2,.09);
  for(const y of [.23,1.93])box(door,M.old[0],.65,y,.083,1.3,.185,.092);
  beam(door,M.old[2],[.07,.26,.078],[1.23,1.92,.078],.14,.08);
  box(door,M.iron,1.12,1.15,.12,.13,.087,.077);
  label(yard,'КАПАНЕВСКАЯ БОЛЬНИЦА №46','ОБЪЕКТ Ш-01 · ПРИЁМ ВО ДВОРЕ',.6,2.68,3.86,3.96,.68);
  label(yard,'ВТОРОЙ ЭТАЖ','ВОССТАНОВЛЕН',1.55,4.62,3.866,1.58,.51);
  solid(0,-3.74,8.27,.15,5.65);solid(-4,0,.17,7.52,5.65);solid(4,.59,.17,6.32,5.65);solid(4,-3.12,.16,1.19,3.18);
  solid(-2.39,3.75,3.42,.15,5.65);solid(2.39,3.75,3.42,.15,5.65);solid(0,3.77,1.34,.145,2.39,.11,'door');
  solid(0,3.75,1.42,.15,5.7,2.4);
  for(let i=0;i<18;i++){
    const z=3.58-i*.366,y=(i+1)*.172;
    box(yard,fresh(),5.15,y-.09,z,1.52,.17,.365);
    if(i%3===0)box(yard,M.fresh[2],5.94,y+.41,z,.082,.91,.083);
  }
  beam(yard,M.fresh[3],[5.94,.96,3.74],[5.94,4.11,-2.99],.11);
  box(yard,M.fresh[2],5.04,3.151,-3.32,2.12,.16,.96);
  solid(6.035,.16,.11,6.55,3.96);
  box(indoors,M.soot,-3.17,.54,-2.53,1.05,.82,1.13);
  box(indoors,M.iron,-3.17,.99,-2.53,1.14,.09,1.2);
  box(indoors,M.rust,-3.17,.57,-1.945,.61,.41,.075);
  box(indoors,M.light,-3.17,.56,-1.905,.35,.064,.017);
  cyl(indoors,M.iron,-3.16,2.05,-2.6,.15,.15,2.25);
  table(indoors,-1.93,.14,-2.59,1.22,.72);table(indoors,2.8,.14,-1.32,1.46,2.04);
  const pan=cyl(indoors,M.iron,-2,1.1,-2.71,.26,.242,.085,24);pan.rotation.y=.18;
  torus(indoors,soot,-2,1.144,-2.71,.247,.022).rotation.x=Math.PI/2;
  box(indoors,M.iron,-1.65,1.13,-2.61,.36,.044,.065).rotation.y=-.28;
  basket(get('potato'),0,-.49,0,'spuds',true);
  for(let i=0;i<14;i++){
    const y=1.1+Math.floor(i/5)*.33,z=-.99+(i%5)*.36;
    box(indoors,i%3===0?M.chalk:M.foam,-3.89,y,z,.10,.27+rand()*.05,.29).rotation.x=(rand()-.5)*.22;
  }
  stool(indoors,-.15,.14,.8);stool(upstairs,.75,3.23,2.2,true);
  crate(indoors,-2.8,.14,-.94,.75);crate(upstairs,2.4,3.23,.7,.83);
  const chestLid=group(scene,-2.8,.523,-1.23);
  for(let i=0;i<5;i++)box(chestLid,old(),(i-2)*.151,0,.286,.147,.05,.577);
  box(chestLid,M.iron,0,.003,.55,.084,.063,.056);
  for(let i=0;i<3;i++)box(indoors,M.fresh[i],3.71,.47+i*.33,-2.65,.21,.08,1.26);
  beam(indoors,M.old[2],[3.57,.29,2.81],[3.22,2.23,2.69],.033);
  box(indoors,M.chalk,3.55,.21,2.81,.38,.085,.16);
  box(indoors,M.iron,2.85,1.15,-1.73,.32,.115,.13);
  box(indoors,M.rust,2.85,1.227,-1.75,.36,.054,.126).rotation.z=.15;
  label(indoors,'СТЕПЛЕР','ЭКСПОНАТ',2.85,1.25,-1.87,.44,.17,true).rotation.x=-.58;
  box(indoors,soot,3.02,.55,1.55,.51,.82,.39);
  for(const y of [.37,.65]){cyl(indoors,metal,3.02,y,1.757,.15,.15,.051).rotation.x=Math.PI/2;oval(indoors,soot,3.02,y,1.783,.143,.143,.036);}
  table(upstairs,-.21,3.23,-2.55,1.52,.76);table(upstairs,3,3.23,-1.8,1.11,.96);
  for(let i=0;i<8;i++){const o=box(upstairs,fresh(),-3.8+i*.072,4,-1.9+.068*i,.09,1.43+rand()*.29,.16);o.rotation.z=.14;}
  label(upstairs,'О  II  ▱','ПОЛКА ДЕТАЛЕЙ',3,4.31,-1.83,.82,.27,true);
  box(indoors,M.chalk,1.45,1.42,3.567,.106,.16,.038);
  box(indoors,M.iron,1.45,1.44,3.54,.04,.055,.042);
  const lamps=new T.Group();scene.add(lamps);
  const lamp=new T.PointLight(0xff9f4d,22,10,1.8);lamp.position.set(.9,2.65,1.15);lamps.add(lamp);
  const porch=new T.PointLight(0xffb56e,35,13,1.6);porch.position.set(1.78,2.73,4.11);lamps.add(porch);
  const glow=new T.PointLight(0xf48e40,9,4,2);glow.position.set(-3.06,.65,-1.82);scene.add(glow);
  const bulbMaterial=M.light.clone();
  for(const [x,y,z] of [[.9,2.72,1.15],[1.78,2.73,3.99]]){
    cyl(yard,metal,x,y+.13,z,.16,.21,.1);oval(yard,z<3?bulbMaterial:M.light,x,y,z,.078,.11,.075);
  }
  solid(-3.17,-2.53,1.07,1.14,1.02,.14);
  solid(2.8,-1.31,1.45,2.04,1.07,.14);
  solid(-1.93,-2.59,1.19,.7,1.07,.14);
  cyl(yard,M.iron,-6,.62,5,.552,.54,1.44,24);cyl(yard,M.blue,-6,1.279,5,.505,.505,.027,24);
  for(const y of [.16,.64,1.14,1.33])torus(yard,M.rust,-6,y,5,.552,.034).rotation.x=Math.PI/2;
  label(yard,'ДОЖДЕВАЯ ВОДА','НЕ БАРАБАНИТЬ',-6,.84,5.56,.74,.24,true);
  solid(-6,5,1.16,1.13,1.34);
  const pottery=[[0,0],[.5,0],[.61,.17],[.68,.46],[.63,.76],[.53,1.03],[.41,1.19],[.32,1.22],[.30,1.16],[.40,.98]];
  mesh(yard,new T.LatheGeometry(pottery.map(p=>new T.Vector2(p[0],p[1])),28),M.brick,-5,-.05,10);
  cyl(yard,M.iron,-5,1.19,10,.342,.36,.072,28);
  beam(yard,M.iron,[-5.19,1.25,10],[-4.81,1.25,10],.038);
  for(let i=0;i<8;i++){const a=i*Math.PI/4;const b=box(yard,M.brick,-5+Math.cos(a)*.59,-.04,10+Math.sin(a)*.59,.31,.16,.2);b.rotation.y=-a;}
  solid(-5,10,1.3,1.3,1.17);
  for(let j=0;j<7;j++)for(let i=0;i<5;i++){
    const o=box(yard,j>4?fresh():old(),6.96+(rand()-.5)*.38,.043+j*.084,5.36+i*.30,3.12+rand()*.66,.077,.24+rand()*.05);o.rotation.y=(rand()-.5)*.067;
  }
  solid(7,6,3.8,1.81,.62);
  for(let i=0;i<4;i++){const o=box(yard,old(),-7-i*.49,1.5,2.82,.21,2.95+rand()*.5,.087);o.rotation.x=-.63;o.rotation.z=rand()*.21;}
  for(let i=0;i<9;i++){
    const g=group(yard,-9+(i%3)*.35,.14+Math.floor(i/3)*.247,-.45);g.rotation.x=Math.PI/2;cyl(g,M.bark,0,0,0,.139,.163,1.58,8);cyl(g,M.fresh[1],0,.799,0,.132,.137,.025,8);
  }
  crate(yard,9.1,-.12,-2.8,1.15);crate(yard,10.15,-.13,1.09);
  box(yard,M.old[3],8.96,.15,1.11,2,.29,.28).rotation.y=.22;
  scooter(yard,-6.69,.75,.19,M.blue);scooter(yard,-8.25,.78,.62,M.rust);
  table(yard,3.9,-.13,9.3,1.82,1.06);stool(yard,2.27,-.13,9.02);stool(yard,5.21,-.13,9.22);
  box(yard,M.chalk,3.87,.85,9.29,.51,.02,.36).rotation.y=.32;oval(yard,M.stone,4.05,.9,9.17,.105,.05,.083);
  plaque(yard,'ОБЪЕКТ Ш-01','ВХОД С ТРОПЫ',-3.9,16.3,1.38);
  fenceLine(yard,solids,-15,17,-2,17);fenceLine(yard,solids,3.98,17,14.4,17);
  fenceLine(yard,solids,-15,17,-15,-9);fenceLine(yard,solids,14.4,17,14.4,-5.7);
  fenceLine(yard,solids,-15,-9,10.3,-9);fenceLine(yard,solids,13.3,-9,15.2,-9);
  plaque(yard,'ТИХИЙ ЧАС','ПОСЛЕ ЗАКАТА',13.4,-9.6,1.03);
  for(let i=0;i<4;i++)crops(yard,-12.1+i*1.71,10.2,7.5,i%3,14);
  box(yard,M.old[0],-12.72,.35,3.43,2.14,.12,.54);box(yard,M.old[1],-13.53,.1,3.43,.23,.5,.5);box(yard,M.old[1],-11.9,.1,3.43,.23,.5,.5);
  for(let i=0;i<6;i++){
    crops(zyard,110.8+i*1.77,-107.68,9.45,i%3,16);
  }
  table(zyard,106,-.13,-110,1.45,.8);table(zyard,104,-.13,-99.3,1.92,.84);
  stool(zyard,103.12,-.13,-98.1);plaque(zyard,'ОГОРОД ЗИРЫ','КАРТОФЕЛЬ · МОРКОВЬ · КАПУСТА',101,-97.3,1.22);
  plaque(zyard,'ТЁМНАЯ / СИНЯЯ','ДОЩЕЧКА УЧЁТА',106,-102,.63);
  label(zyard,'—    О    ·','МЕСТА ДЛЯ КОРЗИН',106,.96,-109.87,1.28,.34);
  fenceLine(zyard,solids,99,-100,99,-115);fenceLine(zyard,solids,99,-115,123,-115);
  fenceLine(zyard,solids,123,-115,123,-97);fenceLine(zyard,solids,105,-97,123,-97);
  const stone=oval(zyard,M.stone,103,.13,-95,.79,.43,.72);stone.rotation.y=.44;
  oval(zyard,M.potato,102.9,.562,-95.12,.104,.057,.085);oval(zyard,M.potato,103.12,.564,-94.89,.12,.061,.073);
  const y=height(72,-66)+.14;
  for(let i=0;i<17;i++)box(track,old(),72,y,-68+i*.258,2.55,.125,.246).rotation.y=.61;
  const felledY=height(22.8,-20.3);
  beam(track,M.bark,[20.9,felledY+.38,-23.9],[25,felledY+.45,-18.4],.58);
  cyl(track,M.fresh[1],24.9,felledY+.45,-18.55,.275,.27,.11,12).rotation.x=Math.PI/2;
  for(let i=0;i<9;i++)beam(track,M.bark,[21.9+i*.29,felledY+.49,-23.4+i*.48],[21+i*.46,felledY+.64+i*.06,-22.3+i*.55],.022+i*.008);
  box(track,M.rust,24.4,.69,-22.3,.5,.32,.052).rotation.z=.18;
  plaque(track,'К ОГОРОДУ','ЧЕРЕЗ ОВРАГ',30,-29,1.64);
  for(const id of ['carrot','cabbage','spuds','movedBasket','secretBasket']){
    const g=get(id);basket(g,0,-.38,0,id==='secretBasket'?'spuds':id==='movedBasket'?'empty':id,id==='secretBasket');
    if(id==='movedBasket')for(let n=0;n<4;n++)box(g,old(),(n-2)*.07,-.195,0,.04,.086,.36).rotation.y=n*.23;
  }
  for(const id of ['potatoBoards','forestPotato']){const g=get(id);oval(g,M.potato,0,-.12,0,.12,.074,.09);if(id==='forestPotato')beam(g,M.blue,[.15,.12,.03],[.23,.22,.061],.017);}
  for(const id of ['footprints','pawprints']){
    const g=get(id);
    for(let i=0;i<8;i++){
      const x=.22*Math.sin(i*Math.PI/2),z=(i-4)*.31, yy=height(g.position.x+x,g.position.z+z)-g.position.y+.096;
      const spot=oval(g,M.soil,x,yy,z,id==='pawprints'?.1:.082,.012,id==='pawprints'?.108:.134);spot.rotation.y=.32;
      if(id==='pawprints')for(let j=0;j<4;j++)oval(g,M.soil,x+(j-1.5)*.055,yy,z-.105,.028,.012,.038);
    }
  }
  for(const id of ['washer','bracket','latch','lostBolt']){
    const g=get(id);
    if(id==='washer')torus(g,M.silver,0,.04,0,.081,.017).rotation.x=Math.PI/2;
    if(id==='bracket'){box(g,M.iron,0,-.03,0,.36,.045,.055);for(const x of [-.157,.157])box(g,M.iron,x,.026,0,.045,.13,.055);}
    if(id==='latch'){box(g,M.silver,0,-.011,0,.235,.047,.09);box(g,M.rust,.05,.035,0,.16,.065,.047);}
    if(id==='lostBolt'){const o=cyl(g,M.silver,0,-.13,0,.029,.03,.24,12);o.rotation.z=Math.PI/2;for(let i=0;i<7;i++)torus(g,M.iron,-.095+i*.021,-.13,0,.033,.005).rotation.y=Math.PI/2;}
  }
  for(const id of ['docWindow','docBox','docLoft','dialA','dialB','secretNote','notes']){
    const g=get(id);const a=label(g,id==='secretNote'?'6 6 6':id==='notes'?'БЛОКНОТ':'Ш-01',id==='secretNote'?'СМ. СТАРУЮ БАЛКУ':'ЗАПИСЬ',0,.015,0,.24,.14,true);a.rotation.x=-Math.PI*.42;
  }
  for(const g of [yard,indoors,upstairs,zyard,track])scene.add(batch(g));
  const grid=new Map<string,Solid[]>();
  for(const s of solids)for(let x=Math.floor((s.x-s.w/2-.4)/8);x<=Math.floor((s.x+s.w/2+.4)/8);x++)for(let z=Math.floor((s.z-s.d/2-.4)/8);z<=Math.floor((s.z+s.d/2+.4)/8);z++){
    const k=x+':'+z;if(!grid.has(k))grid.set(k,[]);grid.get(k)!.push(s);
  }
  const nearby=(x:number,z:number)=>grid.get(Math.floor(x/8)+':'+Math.floor(z/8))??[];
  function blocked(x:number,y:number,z:number,doorOpen:boolean,r=.235){
    return nearby(x,z).some(s=>!(s.door&&doorOpen)&&y+1.50>s.low&&y+.07<s.high&&Math.abs(x-s.x)<s.w/2+r&&Math.abs(z-s.z)<s.d/2+r);
  }
  const locations=Object.entries(objects).map(([id,f])=>({id,at:new T.Vector3(...f.pos)}));
  const applyPosition=(id:string,coords:XYZ)=>{models[id]?.position.set(...coords);locations.find(v=>v.id===id)?.at.set(...coords);};
  return {models,door,glass,breakableFloor,lamp,porch,chestLid,bulbMaterial,locations,applyPosition,leafUpdate,blocked,nearby};
}
