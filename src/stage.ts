import * as T from 'three';
import { M, beam, box, cyl, group, height, label, matte, oval } from './landscape';

const metal = matte(0x293138);
const red = matte(0x9a222b);
const brass = matte(0xa97c36);

export function stageProps(scene: T.Scene) {
  const bed = group(scene, -2.86, .14, .65);
  for (const x of [-.46,.46]) for (const z of [-.91,.91]) box(bed,M.old[1],x,.24,z,.11,.49,.12);
  box(bed,M.old[2],0,.43,0,1,.15,2.12);
  box(bed,M.chalk,0,.56,0,.99,.19,1.99);
  box(bed,M.blue,0,.67,-.22,.99,.05,1.44);
  oval(bed,M.chalk,0,.65,.68,.44,.16,.19);

  const broom = group(scene);
  beam(broom,M.old[1],[0,-.83,0],[0,.66,0],.055);
  for(let i=0;i<8;i++) beam(broom,M.reed,[0,-.7,.01],[(i-3.5)*.026,-1,0],.025);
  const stick = group(scene);
  beam(stick,M.old[2],[0,-.24,0],[0,.71,.10],.085);
  const tool = group(scene);
  box(tool,metal,0,.065,.06,.092,.09,.27);
  box(tool,metal,0,-.008,-.01,.083,.16,.082).rotation.x=.23;
  const torch = group(scene);
  cyl(torch,red,0,-.11,0,.067,.067,.28);
  box(torch,brass,0,.06,.04,.076,.065,.17);
  const flame = new T.Mesh(new T.ConeGeometry(.052,.23,7), new T.MeshBasicMaterial({color:0xff812d}));
  flame.position.set(0,.074,.20);
  flame.rotation.x=Math.PI/2; torch.add(flame);
  const fire = new T.PointLight(0xff792f,2.4,2,1.9);
  fire.position.copy(flame.position); torch.add(fire);
  const furniture = group(scene,-1.25,.11,2.15);
  box(furniture,M.old[3],0,.44,0,.56,.10,.45);
  for(const x of [-.22,.22])for(const z of [-.17,.17])box(furniture,M.old[1],x,.24,z,.065,.42,.065);

  const gardenLamp=new T.PointLight(0xffe0a1,0,24,1.3);
  gardenLamp.position.set(105,3.2,-103);scene.add(gardenLamp);
  box(scene,M.old[1],105,1.5,-103,.11,3.25,.11);
  oval(scene,M.light,105,3.14,-102.82,.12,.10,.12);
  const bins = [
    { x:103.8, z:-101, name:'Ящик у калитки', empty:'Внутри садовые перчатки.' },
    { x:107.7, z:-106.2, name:'Сундук у грядок', empty:'Внутри пустые цветочные горшки.' },
    { x:110.4, z:-110, name:'Ящик под навесом', empty:'Внутри моток бечёвки.' },
  ].map(({x,z,...data})=>{
    const base=group(scene,x,height(x,z),z);
    box(base,M.old[1],0,.16,0,.77,.32,.55);
    const lid=group(base,0,.33,-.27);
    box(lid,M.fresh[3],0,0,.27,.82,.075,.57);
    box(lid,brass,0,-.056,.54,.12,.096,.04);
    return { x,z,lid,...data,open:false };
  });
  const med = group(scene);
  box(med,red,0,.13,0,.44,.29,.28);
  for(const x of [-.16,.16])box(med,metal,x,.26,.145,.063,.072,.024);
  box(med,M.chalk,0,.13,.144,.146,.042,.012);
  box(med,M.chalk,0,.13,.145,.044,.13,.013);
  beam(med,metal,[-.08,.28,0],[-.06,.34,0],.031);
  beam(med,metal,[-.06,.34,0],[.06,.34,0],.031);
  beam(med,metal,[.06,.34,0],[.08,.28,0],.031);

  const fragments = group(scene);
  const pane = new T.MeshStandardMaterial({color:0x9bc7d0,transparent:true,opacity:.56,roughness:.19});
  const particles = Array.from({length:24},(_,i)=>box(fragments,i<12?pane:M.fresh[i%4],0,0,0,.07+i%4*.026,.032,.11+i%6*.035));
  function debris(type:'glass'|'wood', seconds:number) {
    for (let i=0;i<particles.length;i++) {
      const p=particles[i], glass=type==='glass', s=i*2.4, speed=1+i%5*.43;
      p.visible=(glass?i<12:i>=12)&&seconds<1.4;
      p.position.set((glass?-2:-1.2)+Math.cos(s)*speed*seconds,
        Math.max(.16,(glass?1.72:3.18)+Math.sin(s)*seconds-5.3*seconds*seconds),
        (glass?3.5:.39)+Math.sin(s)*speed*seconds);
      p.rotation.set(seconds*(i+2),s,seconds*(i%5+1));
    }
  }
  const eggs = [
    { x:-6,z:5, name:'Бочка-барабан', line:'egg-1' },
    { x:8.85,z:1.25, name:'Мерный кирпич', line:'egg-2' },
    { x:103,z:-95, name:'Караульная картошка', line:'egg-3' },
    { x:46,z:-46, name:'Лисья тропа', line:'egg-4' },
  ];
  const brick=eggs[1];
  box(scene,M.brick,brick.x,.35,brick.z,.29,.125,.143);
  const fox=eggs[3], y=height(fox.x,fox.z);
  box(scene,M.old[2],fox.x,y+.58,fox.z,.09,1.2,.09);
  box(scene,M.old[0],fox.x,y+1.13,fox.z,.92,.33,.10);
  label(scene,'ЛИСЬЯ ТРОПА','НЕ БЕГАТЬ',fox.x,y+1.13,fox.z+.056,.9,.31);
  return {bed,broom,stick,tool,torch,flame,furniture,gardenLamp,bins,med,fragments,debris,eggs};
}

export function wildlife(scene:T.Scene) {
  return [
    { kind:'кабан', x:32,z:32 },
    { kind:'лиса', x:47,z:-54 },
    { kind:'кабан', x:85,z:-90 },
    { kind:'лиса', x:-42,z:-24 },
  ].map(({kind,x,z},i)=>{
    const boar=kind==='кабан', animal=group(scene);
    const fur=matte(boar?0x4d372d:0xb45328), trim=matte(boar?0x231e1c:0xe7d6ae);
    oval(animal,fur,0,.47,0,boar?.35:.21,boar?.36:.24,.55);
    oval(animal,fur,0,.53,.45,.22,.21,.24);
    oval(animal,trim,0,.44,.66,boar?.145:.065,.077,.126);
    const tail=oval(animal,boar?trim:fur,0,.54,-.66,.105,.095,boar?.16:.38);
    tail.rotation.x=.21;
    if(!boar)oval(animal,trim,0,.47,-.94,.075,.088,.128);
    const legs:T.Group[]=[];
    for (const sign of [-1,1]){
      const ear=cyl(animal,fur,sign*.15,.78,.47,0,.10,.24,4);
      ear.rotation.z=sign*-.31;
      oval(animal,trim,sign*.125,.59,.62,.023,.022,.017);
      for(const dz of [-.34,.35]){
        const joint=group(animal,sign*.14,.36,dz);legs.push(joint);
        box(joint,trim,0,-.18,0,.092,.34,.102);
      }
    }
    animal.visible=false;
    return { animal, legs, tail, boar, kind, x, z, phase:i*2.7, alert:0 };
  });
}
