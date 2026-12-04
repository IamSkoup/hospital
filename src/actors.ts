import * as T from 'three';
import {M, box, cyl, group, height, matte, oval, route, surface} from './landscape';
import { floor } from './props';
import type {Progress,Speaker} from './story';
const tau=2*Math.PI;
const fabric=(color:number)=>surface('cloth',color);
const darker=(color:number)=>matte(color);
const eye=darker(0xe4ddca),pupil=darker(0x30291e),white=darker(0xdac6a0);
type Motion={speed:number; crouch?:boolean; sit?:boolean; lie?:boolean; talk?:number; look?:number; work?:boolean; air?:boolean};
type Rig={root:T.Group; anchor:number; pose:(time:number,m:Motion)=>void; feet:T.Group};
function human(scene:T.Scene,variant:'k'|'l'|'d'):Rig{
  const k=variant==='d'?.755:variant==='l'?1.045:1;
  const root=group(scene),body=group(root);root.scale.setScalar(k);
  const pants=fabric(variant==='l'?0x566258:variant==='d'?0x57524b:0x444c48);
  const top=fabric(variant==='l'?0x7d8671:variant==='d'?0xb38450:0x586752);
  const seams=fabric(variant==='l'?0x515e50:variant==='d'?0x744d35:0x373f36);
  const skin=darker(variant==='l'?0xc89b7b:variant==='d'?0xc69b7a:0xc19678);
  const skinShadow=darker(0x986955),hair=darker(variant==='l'?0x5c5143:0x473b32);
  const lip=darker(0x6a453b),boots=fabric(0x403e36);
  oval(body,pants,0,.92,0,.193,.144,.123);
  oval(body,top,0,1.235,.004,.215,.27,.112);
  oval(body,top,0,1.386,.009,.246,.115,.118);
  cyl(body,skin,0,1.49,.01,.055,.077,.124);
  box(body,seams,0,1.228,.12,.021,.41,.019);
  box(body,seams,.09,1.29,.109,.108,.107,.026).rotation.z=.085;
  for(const s of [-1,1]){
    box(body,seams,s*.124,.987,.085,.076,.065,.028).rotation.z=s*.21;
    oval(body,seams,s*.184,.996,-.006,.025,.073,.105);
  }
  if(variant==='k'){
    const bag=fabric(0x9f653d),edge=fabric(0x6e4a36);
    oval(body,edge,0,1.239,-.145,.192,.25,.095);
    oval(body,bag,0,1.24,-.191,.175,.221,.095);
    oval(body,bag,0,1.142,-.268,.143,.097,.04);
    box(body,edge,0,1.195,-.282,.20,.019,.016);
    for(const s of [-1,1]){oval(body,edge,s*.166,1.379,.047,.032,.123,.082).rotation.z=s*.15;box(body,edge,s*.151,1.235,.1,.049,.27,.031).rotation.z=-s*.12;}
  }
  const arms:{shoulder:T.Group;elbow:T.Group}[]=[],legs:{hip:T.Group;knee:T.Group}[]=[];
  for(const s of [-1,1]){
    const hip=group(body,s*.105,.9,0);
    oval(hip,pants,0,-.17,0,.09,.232,.093);
    const knee=group(hip,0,-.39,.012);
    oval(knee,pants,0,-.155,-.018,.073,.205,.075);
    oval(knee,boots,0,-.414,.058,.079,.065,.142);
    oval(knee,M.rubber,0,-.45,.057,.086,.029,.147);
    legs.push({hip,knee});
    const shoulder=group(body,s*.224,1.376,.019);
    oval(shoulder,top,s*.016,-.146,0,.071,.19,.076);
    oval(shoulder,seams,0,-.237,.009,.063,.029,.065);
    const elbow=group(shoulder,s*.027,-.279,.002);
    oval(elbow,variant==='l'?skin:top,0,-.091,.002,.055,.138,.059);
    oval(elbow,skin,.003,-.249,.01,.053,.085,.039);
    oval(elbow,skin,s*-.037,-.214,.032,.021,.044,.022);
    arms.push({shoulder,elbow});
  }
  const head=group(body,0,1.636,.012);
  oval(head,skin,0,.031,0,.108,.145,.105);
  oval(head,skin,0,-.034,.037,.087,.089,.082);
  oval(head,variant==='l'?skinShadow:hair,0,.103,-.015,.109,variant==='l'?.073:.088,.108);
  if(variant==='d'){
    oval(head,M.blue,0,.135,-.013,.115,.079,.122);
    oval(head,M.blue,0,.112,.104,.104,.015,.089);
  }
  oval(head,skin,0,.021,.105,.025,.038,.034);
  const jaw=group(head,0,-.067,.095);
  oval(jaw,lip,0,.004,.015,.041,.009,.009);
  oval(jaw,skin,0,-.018,0,.045,.02,.023);
  for(const s of [-1,1]){
    oval(head,skin,s*.107,.003,-.003,.022,.042,.022);
    oval(head,skinShadow,s*.116,.002,.004,.013,.028,.012);
    oval(head,skinShadow,s*.044,.043,.09,.035,.017,.022);
    oval(head,eye,s*.045,.041,.103,.024,.011,.014);
    oval(head,pupil,s*.042,.041,.114,.009,.009,.007);
    oval(head,hair,s*.043,.059,.098,.029,.006,.009).rotation.z=s*.17;
  }
  function pose(time:number,m:Motion) {
    const stride=Math.min(1,m.speed*.54), phase=time*(m.speed>4?13:8.7), sit=m.sit?1:0,c=m.crouch?.65:0;
    body.position.y=-sit*.31-c*.29+Math.abs(Math.sin(phase))*stride*.032;
    body.rotation.x=.1*stride+c*.53+(m.air?.09:0);
    arms.forEach(({shoulder,elbow},i)=>{
      const s=i?1:-1;shoulder.rotation.z=.115*s;
      shoulder.rotation.x=-s*Math.sin(phase)*.72*stride-(m.work?.55+.38*Math.sin(time*5+i):0)-sit*.26;
      elbow.rotation.x=-.11-.31*stride-(m.work?.65:0)-(m.talk??0)*.20;
    });
    legs.forEach(({hip,knee},i)=>{
      const s=i?1:-1,step=Math.sin(phase)*s;hip.rotation.x=step*.78*stride-sit*1.16-c*.63;
      knee.rotation.x=Math.max(0,-step)*.68*stride+sit*1.54+c*.85;
    });
    head.rotation.y=(m.look??Math.sin(time*.66)*.14);
    head.rotation.x=(m.work?.16:0)+Math.sin(time*3)*((m.talk??0)*.07+.019);
    jaw.position.y=-.065-(m.talk??0)*(.018+.018*Math.abs(Math.sin(time*18)));
  }
  return {root,pose,anchor:1.66*k,feet:body};
}
function lion(scene:T.Scene):Rig{
  const root=group(scene),body=group(root);
  const fur=surface('cloth',0xbb8b57),shade=matte(0x98673e),cream=matte(0xd2a879),dark=matte(0x563f33),nose=matte(0x654730);
  oval(body,fur,0,.73,-.08,.245,.31,.72);
  oval(body,cream,0,.56,-.02,.198,.164,.51);
  oval(body,fur,0,.77,.44,.261,.345,.33);
  oval(body,fur,0,.73,-.56,.225,.264,.296);
  const head=group(body,0,.988,.61);
  oval(head,fur,0,.055,.129,.232,.232,.27);
  oval(head,shade,0,.224,.117,.077,.057,.219);
  for(const s of [-1,1]){
    oval(head,shade,s*.166,-.026,.256,.078,.115,.125);
    oval(head,cream,s*.078,-.027,.357,.113,.083,.127);
    oval(head,dark,s*.118,.082,.336,.077,.048,.045).rotation.z=-s*.28;
    oval(head,M.orange,s*.118,.088,.368,.049,.028,.02).rotation.z=-s*.25;
    oval(head,pupil,s*.114,.09,.385,.012,.024,.008);
    oval(head,white,s*.119,.1,.39,.009,.007,.004);
    oval(head,fur,s*.114,.124,.347,.082,.038,.042).rotation.z=-s*.3;
    for(let i=0;i<3;i++)oval(head,shade,s*(.092+.021*i),-.033-.012*(i%2),.465-.012*i,.009,.007,.006);
  }
  oval(head,nose,0,.025,.474,.092,.057,.061);
  const jaw=group(head,0,-.073,.289);
  oval(jaw,dark,0,-.018,.066,.136,.05,.106);oval(jaw,cream,0,-.044,.039,.127,.044,.129);
  const ears:T.Group[]=[];
  for(const s of [-1,1]){
    const ear=group(head,s*.185,.226,.103);ear.rotation.z=-s*.31;
    oval(ear,dark,0,.047,-.007,.102,.107,.06);oval(ear,fur,0,.052,.025,.077,.074,.042);
    oval(ear,shade,0,.05,.055,.054,.052,.019);ears.push(ear);
  }
  const legs:{hip:T.Group;knee:T.Group}[]=[];
  for(const z of [.397,-.51])for(const s of [-1,1]){
    const hip=group(body,s*.174,.64,z);oval(hip,fur,0,-.11,z>0?0:-.045,z>0?.09:.125,.218,z>0?.091:.153);
    const knee=group(hip,0,-.29,z>0?.028:-.052);
    oval(knee,fur,0,-.10,.023,.058,.193,.074);
    oval(knee,cream,0,-.292,.074,.081,.068,.142);
    for(let i=0;i<3;i++)oval(knee,cream,(i-1)*.043,-.31,.152,.025,.035,.062);
    legs.push({hip,knee});
  }
  const tail=group(body,0,.77,-.752),segments:T.Group[]=[];
  let parent=tail;
  for(let n=0;n<6;n++){
    const seg=group(parent,0,0,n?-.185:0);seg.rotation.x=n===0?-.44:.095;
    const c=cyl(seg,n===5?dark:fur,0,0,-.097,n===5?.063:.043,.048-n*.003,.22,10);c.rotation.x=Math.PI/2;
    segments.push(seg);parent=seg;
  }
  function pose(time:number,m:Motion){
    const stride=Math.min(1,m.speed*.53),phase=time*(m.speed>3?12.5:8),s=m.sit?1:0,l=m.lie?1:0;
    body.position.y=-.23*s-.46*l+Math.sin(phase*2)*stride*.034;body.rotation.x=-s*.19;
    legs.forEach(({hip,knee},i)=>{
      const side=i%2?1:-1,back=i>1?1:-1, wave=Math.sin(phase+side*back*Math.PI*.5);
      hip.rotation.x=(wave*.52)*stride+(i>1?-.77:0)*s+l*(i>1?-1.35:1.24);
      knee.rotation.x=-Math.max(0,wave)*.62*stride+(i>1?1.32:.12)*s-l*.86;
    });
    tail.rotation.y=Math.sin(time*2.7)*.53;segments.forEach((g,i)=>{g.rotation.y=.27*Math.sin(time*3-i*.64);});
    ears.forEach((g,i)=>{g.rotation.x=Math.sin(time*2.2+i)*.16+(m.talk??0)*.11;});
    head.rotation.y=m.look??Math.sin(time*.81)*.19;
    head.rotation.x=Math.sin(time*3)*.035-(m.talk??0)*.075+l*.18;
    jaw.rotation.x=(m.talk??0)*(.14+.24*Math.abs(Math.sin(time*15)));
  }
  return {root,pose,anchor:1.11,feet:body};
}
type Walk=[number,number];
type Cast=Record<'k'|Speaker,Rig>;
const points:Record<Speaker,Walk[]>={l:[[1.8,6.1],[5.3,7.42],[-3.4,6],[-5,3],[2.5,9.1]],d:[[2.3,9.82],[8.65,8.35],[10.8,3.8],[5.4,12.8],[-1.88,11.2]],z:[[103,-98],[104,-104],[109.4,-112],[120,-103],[119,-99]]};
type NPC={who:Speaker; node:number; wait:number; path:Walk[]; speed:number; pose:Motion; key:string};
function navigation(start:T.Vector3,goal:Walk,can:(x:number,z:number)=>boolean):Walk[]{
  const sx=Math.round(start.x),sz=Math.round(start.z),tx=Math.round(goal[0]),tz=Math.round(goal[1]);
  type Node={x:number;z:number;cost:number;score:number;parent?:Node};
  const list:Node[]=[{x:sx,z:sz,cost:0,score:0}];const seen=new Map<string,number>();let iter=0;
  while(list.length&&iter++<750){
    list.sort((a,b)=>b.score-a.score);const best=list.pop()!;
    if(Math.hypot(tx-best.x,tz-best.z)<1.2){
      const path:Walk[]=[goal];let n:Node|undefined=best;
      while(n?.parent){path.push([n.x,n.z]);n=n.parent;}
      return path.reverse();
    }
    for(const [dx,dz] of [[1,0],[0,1],[-1,0],[0,-1],[1,1],[-1,1],[-1,-1],[1,-1]]){
      const x=best.x+dx,z=best.z+dz,cost=best.cost+Math.hypot(dx,dz),key=x+':'+z;
      if((seen.get(key)??Infinity)<=cost||!can(x,z)||(dx&&dz&&(!can(best.x+dx,best.z)||!can(best.x,best.z+dz))))continue;
      seen.set(key,cost);list.push({x,z,cost,score:cost+Math.hypot(tx-x,tz-z),parent:best});
    }
  }
  return [];
}
const angle=(n:number)=>Math.atan2(Math.sin(n),Math.cos(n));
export function actors(scene:T.Scene, blocked:(x:number,y:number,z:number,door:boolean,r?:number)=>boolean){
  const rig:Cast={k:human(scene,'k'),l:human(scene,'l'),d:human(scene,'d'),z:lion(scene)};
  const npcs:NPC[]=(['l','d','z'] as const).map(who=>({who,node:0,wait:2,path:[],speed:0,pose:{speed:0},key:''}));
  function put(who:Speaker,x:number,z:number,y=height(x,z)){
    rig[who].root.position.set(x,y,z);const n=npcs.find(n=>n.who===who)!;n.path=[];n.wait=1;n.key='';
  }
  points.l[0]=[1.9,6.15];
  for(const who of ['l','d','z'] as const)put(who,...points[who][0]);
  function update(time:number,dt:number,state:Progress,hero:T.Vector3,dialogue:Speaker|undefined,voice:number,cut?:'arrival'|'garden'|'commission'){
    for(const n of npcs){
      const {who}=n,a=rig[who],p=a.root.position, distance=Math.hypot(hero.x-p.x,hero.z-p.z);
      const home=!cut&&state.chapter===7&&who==='z'&&p.x<40;
      const atFence=who==='z'&&state.chapter===5;
      const nearPlayer=distance<3.6&&Math.abs(hero.y-p.y)<2 && state.chapter!==7;
      const hold=!!dialogue&&!cut;
      const pace=who==='z'?1.62:1.16;
      let way:Walk[];
      if(cut==='arrival'){
        way=who==='z'?[[15.85,-11.92]]:who==='l'?[[.2,5.4]]:[[1.5,6.1]];
      }else if(cut==='garden'||state.chapter===6&&who==='z'&&p.x<97){
        way=who==='z'?route.slice(4).map(([x,z])=>[x,z] as Walk):points[who];
      }else if(cut==='commission'||home){
        way=who==='z'?[[5.65,10.75]]:who==='l'?[[3.8,8.28]]:[[2.21,9.73]];
      }else if(atFence){
        way=[[15.85,-11.92],[16.4,-13.6]];
      }else if(who!=='z'&&(state.weather==='Дождь'||state.time>21)){
        way=who==='l'?[[.75,4.87],[1.55,4.82]]:[[2.75,4.82],[3.6,4.64]];
      }else {way=points[who];}
      if(!hold&&(!nearPlayer||cut)){
        const key=way.map(v=>v.join(',')).join('/');
        if(key!==n.key){n.path=[];n.node=0;n.wait=0;n.key=key;}
        if(!n.path.length){
          n.wait-=dt;
          if(n.wait<=0){
            const target=way[n.node%way.length];n.node++;
            if(Math.hypot(p.x-target[0],p.z-target[1])>.35)n.path=navigation(p,target,(x,z)=>!blocked(x,floor(x,z,0),z,!!state.props.door,.18));
            if(!n.path.length)n.wait=2.8;
          }
        }
        const next=n.path[0];
        if(next){
          const dx=next[0]-p.x,dz=next[1]-p.z,len=Math.hypot(dx,dz),run=cut==='arrival'?who!=='z':cut==='garden'||who==='z'&&state.chapter===6&&p.x<97;
          n.speed=run?(who==='z'?4.2:3.35):pace;
          if(len<.15){n.path.shift();if(!n.path.length)n.wait=4.2+Math.sin(time*2)*1.6;}
          else {
            const step=Math.min(len,n.speed*dt);p.x+=dx/len*step;p.z+=dz/len*step;p.y=floor(p.x,p.z,p.y);
            a.root.rotation.y+=angle(Math.atan2(dx,dz)-a.root.rotation.y)*Math.min(1,dt*7);
          }
        }else n.speed=0;
      }else n.speed=0;
      const target=dialogue && dialogue!==who?rig[dialogue].root.position:hero;
      const facing=angle(Math.atan2(target.x-p.x,target.z-p.z)-a.root.rotation.y);
      if(!n.speed&&(nearPlayer||dialogue===who)&&!cut)a.root.rotation.y+=facing*Math.min(1,dt*3);
      n.pose={speed:n.speed,talk:dialogue===who?voice:0,look:nearPlayer||dialogue?T.MathUtils.clamp(facing,-.48,.48):undefined,
        sit:!n.speed&&!dialogue&&!nearPlayer&&!cut&&((who==='z'&&n.node%3===0)||(who==='d'&&n.node%4===0)),
        lie:who==='z'&&!n.speed&&!dialogue&&!nearPlayer&&!cut&&n.node%4===1,
        work:who==='l'&&!n.speed&&!dialogue&&!cut};
      a.pose(time,n.pose);
    }
  }
  return {rig,put,update};
}
