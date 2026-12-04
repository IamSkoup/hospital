import * as T from 'three';
import type { Soundscape } from './audio';
import { floor } from './props';
import { lines, type Line, type Progress, type Speaker, type XYZ } from './story';
import type { stageProps } from './stage';
import type { View } from './view';

type Cue = { seconds:number; frame?:(u:number, s:number)=>void; line?:Line };
export type Sequence = Generator<Cue,void,void>;
type Person = Exclude<Speaker,'k'>;
export const blend = (a:number,b:number,u:number)=>T.MathUtils.lerp(a,b,u);
const smooth=(u:number)=>u*u*(3-2*u);

export class Cinema {
  private sequence?:Sequence;
  private cue?:Cue;
  private elapsed=0;
  private last?:()=>void;
  activeLine?:Line;
  readonly poses:Record<Person,Parameters<View['cast']['rig']['l']['pose']>[1]> = {
    l:{speed:0},d:{speed:0},z:{speed:0}
  };
  constructor(readonly v:View, readonly p:ReturnType<typeof stageProps>, readonly w:Progress,
    readonly sound:()=>Soundscape|undefined, readonly caption:(line?:Line)=>void) {}

  start(sequence:Sequence, then:()=>void) {
    this.sequence=sequence;this.last=then;
    this.advance();
  }
  clear(){
    this.sequence=undefined;this.cue=undefined;this.activeLine=undefined;
    this.caption();this.sound()?.tts.stop();this.v.shot=undefined;
  }
  private advance(){
    const next=this.sequence?.next();
    if(!next||next.done){
      this.clear();
      const nextScene=this.last;this.last=undefined;nextScene?.();
      return;
    }
    this.cue=next.value;this.elapsed=0;
    this.activeLine=this.cue.line;
    this.caption(this.activeLine);
    if(this.activeLine)this.sound()?.tts.play(this.activeLine);
    this.cue.frame?.(0,0);
  }
  step(dt:number){
    if(!this.cue)return;
    this.elapsed+=dt;
    this.cue.frame?.(Math.min(1,this.elapsed/this.cue.seconds),this.elapsed);
    if(this.elapsed>=this.cue.seconds)this.advance();
  }
  skipLine(){if(this.cue?.line){this.sound()?.tts.stop();this.advance();}}
  *wait(seconds:number,frame?:Cue['frame']):Sequence { yield {seconds,frame}; }
  *say(...ids:string[]):Sequence {
    const upcoming=ids.map(id=>lines[id]);
    this.sound()?.tts.prefetch(upcoming);
    for(const line of upcoming)yield {line,seconds:(this.sound()?.tts.duration(line)??Math.max(1.5,line.text.length/13))+.27};
  }
  action(person:Person,pose:Partial<typeof this.poses.l>={}){
    this.poses[person]={speed:0,...pose};
  }
  put(person:Person,x:number,z:number,y=floor(x,z,0)){
    const a=this.v.cast.rig[person].root;a.position.set(x,y,z);a.visible=true;
  }
  face(person:Person,x:number,z:number){
    const a=this.v.cast.rig[person].root;
    a.rotation.y=Math.atan2(x-a.position.x,z-a.position.z);
  }
  hide(person:Person){this.v.cast.rig[person].root.visible=false;}
  carry(person:'l'|'d',prop:T.Group){
    this.v.cast.rig[person].hand!.add(prop);
    prop.position.set(0,-.25,.027);
    prop.rotation.set(prop===this.p.broom?.3:-.12,0,0);
    prop.visible=true;
  }
  shot(at:XYZ,target:XYZ,fov=66,roll=0){
    this.v.shot={at,target,fov,roll,snap:true};
    this.v.hero.set(at[0],at[1]-1.65,at[2]);
  }

  *opening():Sequence {
    const {p,v}=this;
    this.sound()?.setCue('night');
    this.put('l',-2.33,3.25);this.put('d',-1.72,3.11, .28);
    this.face('l',-2,13);this.face('d',-2,13);
    let breathAt=0;
    yield* this.wait(5.2,(u,s)=>{
      const z=blend(41,13.4,u),x=.6-.42*u+Math.sin(s*3)*.13;
      const y=floor(x,z,0)+1.65+.066*Math.sin(s*14);
      this.put('z',x-.35,z+5.7);
      this.face('z',x,z);this.action('z',{speed:5.2});v.cast.rig.z.eyes!.visible=true;
      if(s>=breathAt){this.sound()?.event('breath');this.sound()?.step('soil');breathAt+=.56;}
      const turn=s<2.15?smooth(T.MathUtils.clamp((s-1.05)/.61,0,1)):1-smooth(T.MathUtils.clamp((s-2.45)/.63,0,1));
      this.shot([x,y,z],[x-Math.sin(Math.PI*turn)*7,y-.46,z-Math.cos(Math.PI*turn)*8],69,Math.sin(s*8)*.035);
    });
    const window:XYZ=[-1.98,1.6,3.4];
    yield* this.wait(1.1,u=>this.shot([-2.35,1.64,blend(10.2,5.6,smooth(u))],window,blend(60,34,u)));
    this.sound()?.event('fall');
    this.action('d',{fallen:true});this.put('d',-1.6,2.8);
    yield* this.wait(.8,u=>{p.furniture.rotation.z=-1.53*smooth(u);this.action('l',{hold:true});});
    this.w.props.door=true;
    this.action('d');this.carry('l',p.tool);
    yield* this.wait(1.6,u=>{
      this.put('l',.15,blend(2.65,4.85,u));this.face('l',.55,18);this.action('l',{speed:2.1,hold:true});
      this.shot([.25,1.58,blend(13.4,8.6,u)],[.18,1.47,4.52]);
    });
    this.sound()?.event('bang');this.sound()?.setCue('intro');
    v.land.porch.color.set(0xffd2a0);
    yield* this.wait(.20,u=>this.shot([.25,1.58,8.6],[.18,1.52,4.52],66,(1-u)*.08));
    v.land.porch.color.set(0xffb56e);
    yield* this.wait(1.35,(u)=>{
      this.put('z',blend(.42,4.2,u),blend(16,23,u));this.face('z',5,28);
      this.shot([.25,1.58,8.6],[blend(0,2,u),1,blend(11,17,u)]);
    });
    this.hide('z');p.tool.visible=false;this.action('l');
    yield* this.wait(.95,u=>this.shot([.32,1.55,blend(8.6,6.22,u)],[.15,1.51,4.85]));
    yield* this.say('door-l','door-k','door-call');
    this.put('l',-1.24,4.75);this.face('l',0,6);
    this.put('d',.28,4.96);this.face('d',.32,6);this.carry('d',p.broom);this.action('d',{hold:true});
    this.shot([.32,1.55,6.22],[.28,1.06,4.96]);
    yield* this.say('broom-d');
  }

  *afterBroom(hit:boolean):Sequence {
    const {p,v}=this;
    if(!hit){
      this.sound()?.event('fall');
      yield* this.wait(1.45,(u)=>{
        const dip=Math.sin(u*Math.PI);
        this.shot([.30,1.55-dip,6.25+dip*.63],[.25,1.07,4.95],67,dip*.37);
      });
    }
    const broomStart=p.broom.getWorldPosition(new T.Vector3());
    v.scene.attach(p.broom);this.action('d');
    yield* this.wait(.37,u=>{
      p.broom.position.set(blend(broomStart.x,.66,u),blend(broomStart.y,1.26,u),blend(broomStart.z,5.56,u));
      p.broom.rotation.set(blend(.2,.59,u),0,blend(0,.72,u));
    });
    this.shot([.32,1.55,6.22],[-1.05,1.49,4.75]);
    yield* this.say('broom-l');
    this.put('z',.30,10.05);this.face('z',.32,6);
    this.sound()?.event('growl');this.action('z',{speed:0});
    yield* this.wait(.62,u=>{
      const a=blend(-.7,-Math.PI,smooth(u));
      this.shot([.32,1.55,6.22],[.32+Math.sin(a)*3,1.18,6.22-Math.cos(a)*3]);
    });
    yield* this.say('run-d');
    p.broom.visible=false;this.put('l',.7,1.65);this.put('d',1.6,1.6);
    yield* this.wait(1.15,(u,s)=>this.shot([.21,blend(1.55,1.8,u)+Math.sin(s*15)*.08,blend(6.22,2.51,u)],[.05,1.57,.12],72));
    this.w.props.door=false;this.sound()?.effect('door');
    this.shot([.14,1.79,2.39],[-2,1.44,3.67]);
    yield* this.wait(.49);
    v.land.glass.visible=false;this.sound()?.event('glass');this.sound()?.event('bang');
    yield* this.wait(.69,(u,s)=>{
      this.put('z',-2,blend(5.17,1.11,u),.14+Math.sin(u*Math.PI)*.84);
      this.face('z',.1,1.4);this.action('z',{speed:4,air:true});
      p.debris('glass',s);
      this.shot([.15,1.75,2.35],[-2,1.55,blend(3.69,1.12,u)],68,Math.sin(s*34)*.05*(1-u));
    });
    p.fragments.visible=false;this.action('z');
    this.put('l',-.56,.76);this.face('l',-2,1.1);this.carry('l',p.stick);this.action('l',{hold:true});
    this.face('z',0,1.9);
    yield* this.say('shoo-l','window-z','window-l');
    yield* this.wait(.9,u=>{
      this.put('z',-2,blend(1.11,5.8,u),.14+Math.sin(Math.PI*u)*.92);
      this.face('z',-2,9);this.action('z',{speed:4});
      this.shot([.15,1.75,2.35],[-2,1.52,blend(1.1,3.7,u)]);
    });
    this.hide('z');p.stick.visible=false;this.action('l');
    this.sound()?.event('breath');
    yield* this.wait(1.35,(u,s)=>{
      this.put('l',blend(-.56,-.13,u),blend(.76,1.97,u));
      this.face('l',.14,2.39);this.action('l',{speed:2,hold:true});
      this.shot([.14,1.77+Math.sin(s*6)*.026,2.39],[blend(-2,-.13,u),blend(1.42,1.64,u),blend(1,1.97,u)]);
    });
    yield* this.wait(.7,u=>this.shot([blend(.14,-2.84,u),blend(1.77,.86,u),blend(2.39,.76,u)],[.05,1.76,1.07],70,-.25*u));
    this.put('l',-1.29,1.24);this.face('l',-2.84,.76);this.action('l');
    this.put('d',-1.25,.38,3.23);this.face('d',-2,1.2);
    yield* this.say('bed-l','missing-d');
    this.sound()?.event('ring');
    this.action('l',{hold:true});
    this.shot([-2.86,.87,.85],[-1.28,1.65,.83],68,-.09);
    yield* this.wait(.81);
    p.fragments.visible=true;v.land.breakableFloor.visible=false;this.sound()?.event('fall');
    yield* this.wait(.91,(u,s)=>{
      const d=v.cast.rig.d.root;
      this.put('d',-1.22,.38,Math.max(.14,3.23-s*s*8.9));
      this.action('d',{fallen:u>.63});
      const spread=T.MathUtils.smoothstep(u,.63,1);
      d.scale.set(.755+spread*.45,.755-spread*.55,.755+spread*.12);
      p.debris('wood',s);
      this.shot([-2.86,blend(.87,1.39,u),.85],[-1.25,blend(2.05,.34,u),.39],66,.065*Math.sin(s*31)*(1-u));
    });
    p.fragments.visible=false;
    yield* this.say('phone-l','fall-d');
    yield* this.wait(.45,u=>this.shot([blend(-2.86,-2.1,u),blend(1.4,1.69,u),.86],[-1.25,.46,.38]));
    yield* this.say('help-k');
    this.put('l',-1.85,.66);this.face('l',-2.1,.86);
    yield* this.say('stop-l');
    this.carry('l',p.torch);this.action('l',{hold:true});
    yield* this.wait(.61,u=>this.shot([blend(-2.1,-2.88,u),blend(1.69,1.11,u),.89],[-1.87,1.16,.7],64));
    this.sound()?.event('burner');
    this.face('l',-1.24,.38);
    this.shot([-2.88,1.11,.89],[-3.78,1.14,-.35],64);
    yield* this.say('ow-d');
    p.torch.visible=false;
    this.put('d',-1.1,.26);v.cast.rig.d.root.scale.setScalar(.755);
    this.action('d');this.action('l');
    this.face('d',-2.9,.89);this.face('l',-2.9,.89);
    this.shot([-2.86,1.17,.89],[-1.17,1.33,.40],68);
    yield* this.say('laugh-d','confused-k','science-l','plan-d','refuse-l','offer-k','ask-l','answer-k','ask-d','yes-d','go-l');
    this.carry('l',p.tool);this.w.props.door=true;
    yield* this.wait(1.05,u=>{
      this.put('l',.25,blend(1.63,4.72,u));this.face('l',.25,8);this.action('l',{speed:2.6,hold:true});
      this.put('d',-.24,blend(1.02,4.27,u));this.face('d',-.24,8);this.action('d',{speed:2.6});
      this.shot([blend(-2.86,-.12,u),blend(1.17,1.74,u),blend(.89,2.25,u)],[.15,1.35,4.35]);
    });
  }

  *found():Sequence {
    const {v,p}=this;
    const {x,y,z}=v.hero;
    this.shot([x,y+1.65,z],[103.8,1.29,-100.5]);
    const med=p.med.position;
    this.shot([x,y+1.65,z],[med.x,med.y+.21,med.z]);
    yield* this.wait(.64);
    p.med.visible=false;
    this.shot([x,y+1.65,z],[103.8,1.29,-100.5]);
    this.face('l',103.8,-100.5);this.face('d',103.8,-100.5);
    yield* this.say('scared-l');
    this.put('z',103.77,-101.05);this.face('z',x,z);
    this.action('z',{lie:true});v.cast.rig.z.eyes!.visible=true;
    yield* this.wait(.4);
    p.gardenLamp.intensity=82;this.sound()?.effect('hint');this.action('z');
    yield* this.say('awake-d','case-z','yes-l','leave-z');
    this.sound()?.event('growl');this.action('z',{lie:true});v.cast.rig.z.eyes!.visible=false;
    yield* this.say('escape-l');
  }

  *finale():Sequence {
    const {p,w}=this;
    p.med.visible=true;p.med.position.set(-1.9,1.1,-2.45);
    this.put('l',-1.44,.6);this.put('d',.2,1.8);
    this.action('l');this.action('d');
    this.face('l',-2.89,.72);this.face('d',-2.89,.72);
    w.props.door=false;
    this.shot([-2.88,.94,.72],[-1.48,1.49,.62],62,-.08);
    yield* this.say('cure-l');
    let impact=0;
    this.sound()?.setCue('credits');
    yield {line:lines['final-k'],seconds:3.4,frame:(u,s)=>{
      if(s>=impact){impact+=.77;this.sound()?.event('fall');}
      this.shot([blend(6.9,11,u),blend(2.7,5.4,u),blend(11,18,u)],[0,3.2,0],55);
    }};
    yield* this.wait(6.5,u=>{
      w.time=blend(3.85,10.4,smooth(u));
      if(u>.53)w.weather='Ясно';
      this.shot([blend(11,17,u),blend(5.4,12.1,u),blend(18,27,u)],[0,3.56,0],52);
    });
  }
}
