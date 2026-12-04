import * as T from 'three';
import { actors } from './actors';
import { buildLand,floor } from './props';
import { pathDistance,random } from './landscape';
import type {Progress,XYZ} from './story';
export type ViewMode='menu'|'play'|'cut'|'pause';
export type Shot = { at: XYZ; target: XYZ; fov?: number; roll?: number; snap?: boolean };
const pivot=new T.Vector3(),desired=new T.Vector3(),look=new T.Vector3(),out=new T.Vector3();
const day=new T.Color(0xa6b8ad),evening=new T.Color(0xc18964),night=new T.Color(0x101b22);
const gray=new T.Color(0x8d9996), tint=new T.Color();
export class View {
  readonly scene=new T.Scene();
  readonly camera=new T.PerspectiveCamera(54,1,.08,480);
  readonly renderer:T.WebGLRenderer;
  readonly land:ReturnType<typeof buildLand>;
  readonly cast:ReturnType<typeof actors>;
  readonly hero=new T.Vector3(0,0,43);
  readonly direction=new T.Vector3();
  readonly keys=new Set<string>();
  yaw=0;pitch=-.08;flash=false;sit=false;
  mode:ViewMode='menu';dt=0;time=0;quality=1;
  shot?:Shot;
  indoors=false;step=0;onStep?: (s:'wood'|'leaves'|'soil')=>void;
  private heightSpeed=0;private grounded=true;
  private speed=0;private camTarget=new T.Vector3();
  private amb=new T.HemisphereLight(0xffebcc,0x535f49,2.1);
  private sun=new T.DirectionalLight(0xffd49d,2.2);
  private torch=new T.SpotLight(0xffe6bc,48,28,.32,.6,1.7);
  private sky: T.ShaderMaterial;
  private fog=new T.FogExp2(0x929d86,.014);
  private rain:T.LineSegments;
  private rainPositions:Float32Array;
  private requestedQuality=1;
  private slowFrames=0;
  private fastFrames=0;
  private shadowAt=0;
  contextLost=false;
  onQualityChange?: (quality:number)=>void;
  onContextChange?: (lost:boolean)=>void;
  private sunRegion=new T.Vector3(0,0,4);
  private sunGlow=new T.Vector3();
  private skyMesh:T.Mesh;
  constructor(readonly canvas:HTMLCanvasElement){
    this.renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
    this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.04;
    this.renderer.shadowMap.autoUpdate=false;this.renderer.shadowMap.type=T.PCFSoftShadowMap;
    this.renderer.setClearColor(0xa4a992);this.scene.fog=this.fog;
    this.scene.add(this.amb,this.sun,this.sun.target,this.torch,this.torch.target);
    this.sun.shadow.mapSize.set(1024,1024);
    this.sun.shadow.normalBias=.035;this.sun.shadow.bias=-.0002;
    Object.assign(this.sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:116});
    this.land=buildLand(this.scene);
    this.cast=actors(this.scene);
    this.sky=new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false, uniforms:{daylight:{value:1},cloud:{value:0},sunDir:{value:this.sunGlow},clock:{value:0}},
      vertexShader:`varying vec3 dir; void main(){dir=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader:`varying vec3 dir; uniform float daylight,cloud,clock; uniform vec3 sunDir;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float n(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.0-2.0*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
      void main(){
        vec3 d=normalize(dir);float h=max(0.,d.y);
        vec3 zen=mix(vec3(.006,.012,.023),vec3(.31,.47,.54),daylight);
        vec3 horizon=mix(vec3(.016,.026,.04),vec3(.70,.71,.58),daylight);
        vec3 col=mix(horizon,zen,pow(h,.47));
        float a=max(0.,dot(d,sunDir));
        col+=vec3(1.,.61,.25)*pow(a,9.)*.28*daylight*(1.-cloud*.7);
        col+=vec3(1.,.85,.56)*pow(a,165.)*.64*daylight*(1.-cloud*.8);
        col+=vec3(.85,.73,.49)*smoothstep(.9988,.9994,a)*daylight;
        vec2 p=d.xz/(h+.35)*4.+vec2(clock*.013,clock*.004);
        float cs=n(p)*.62+n(p*2.7)*.25+n(p*7.3)*.125;
        float ca=smoothstep(.53-cloud*.12,.72-cloud*.12,cs)*smoothstep(.03,.31,h);
        col=mix(col,mix(vec3(.024,.032,.055),vec3(.71,.70,.61),daylight),ca*(.42+.5*cloud));
        col+=vec3(.65,.71,.79)*step(.9994,hash(floor(d.xz/(h+.02)*925.)))*(1.-cloud)*(1.-daylight)*smoothstep(.15,.7,h)*.42;
        gl_FragColor=vec4(col,1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace(' #include','\n#include'),
    });
    this.skyMesh=new T.Mesh(new T.SphereGeometry(405,32,16),this.sky);this.skyMesh.frustumCulled=false;this.skyMesh.renderOrder=-50;this.scene.add(this.skyMesh);
    this.rainPositions=new Float32Array(680*6);
    const rainGeo=new T.BufferGeometry();rainGeo.setAttribute('position',new T.BufferAttribute(this.rainPositions,3));
    this.rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xb6c1be,opacity:.27,transparent:true}));this.rain.frustumCulled=false;this.scene.add(this.rain);
    const rng=random(4631);for(let i=0;i<this.rainPositions.length;i+=6){this.rainPositions[i]=rng()*24-12;this.rainPositions[i+1]=rng()*12;this.rainPositions[i+2]=rng()*24-12;}
    canvas.addEventListener('webglcontextlost',event=>{
      event.preventDefault();
      this.contextLost=true;
      this.onContextChange?.(true);
    });
    canvas.addEventListener('webglcontextrestored',()=>{
      this.contextLost=false;
      this.slowFrames=0;this.fastFrames=0;
      this.applyQuality(0);
      this.renderer.shadowMap.needsUpdate=true;
      this.onContextChange?.(false);
    });
    window.addEventListener('resize',()=>this.resize());
    this.resize();
    this.camera.position.set(13,5.25,22);this.camTarget.set(-4.3,3.8,0);
  }
  private resize(){
    this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();
    const pixelBudget=[320_000,1_150_000,2_300_000][this.quality];
    const ratio=Math.min(devicePixelRatio,[.65,1,1.5][this.quality],Math.sqrt(pixelBudget/(innerWidth*innerHeight)));
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(innerWidth,innerHeight,false);
  }
  setQuality(quality:number) {
    this.requestedQuality=quality;
    this.slowFrames=0;this.fastFrames=0;
    this.applyQuality(quality);
  }
  private applyQuality(quality:number){
    if(this.quality===quality)return;
    this.quality=quality;
    const size=quality===2?1536:1024;
    if(this.sun.shadow.mapSize.width!==size){
      this.sun.shadow.mapSize.set(size,size);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map=null;
    }
    this.shadowAt=0;
    this.resize();
    this.onQualityChange?.(quality);
  }
  private adaptQuality(elapsed:number){
    if(this.mode==='pause'||elapsed>.7&&document.hidden)return;
    this.slowFrames=elapsed>.072?this.slowFrames+1:Math.max(0,this.slowFrames-1);
    this.fastFrames=elapsed<.021?this.fastFrames+1:0;
    if(this.slowFrames>=3&&this.quality>0){
      this.applyQuality(this.quality-1);
      this.slowFrames=0;this.fastFrames=0;
    }else if(this.fastFrames>=420&&this.quality<this.requestedQuality){
      this.applyQuality(this.quality+1);
      this.slowFrames=0;this.fastFrames=0;
    }
  }
  setMode(mode:ViewMode){if(mode!==this.mode){this.mode=mode;this.keys.clear();}}
  teleport(x:number,z:number,yaw:number,y=floor(x,z,0)){
    this.hero.set(x,y,z); this.yaw=yaw; this.pitch=-.045;
    this.grounded=true; this.heightSpeed=0; this.speed=0; this.sit=false;
  }
  lookBy(dx:number,dy:number){this.yaw-=dx*.0023;this.pitch=T.MathUtils.clamp(this.pitch-dy*.00195,-.91,.73);}
  private move(state:Progress,dt:number){
    const shift=this.keys.has('ShiftLeft')||this.keys.has('ShiftRight'), crouch=this.keys.has('ControlLeft')||this.keys.has('ControlRight')||this.keys.has('KeyC');
    const f=Number(this.keys.has('KeyW'))-Number(this.keys.has('KeyS')),s=Number(this.keys.has('KeyD'))-Number(this.keys.has('KeyA'));
    if(f||s)this.sit=false;
    const wanted=(f||s)?(crouch?1.35:shift?6.35:3.34):0;
    this.speed=T.MathUtils.lerp(this.speed,wanted,1-Math.exp(-dt*12));
    if(this.keys.has('ArrowLeft'))this.lookBy(-dt*725,0);if(this.keys.has('ArrowRight'))this.lookBy(dt*725,0);
    if(this.keys.has('ArrowUp'))this.lookBy(0,-dt*480);if(this.keys.has('ArrowDown'))this.lookBy(0,dt*480);
    if(this.grounded&&this.keys.has('Space')&&!this.sit){this.heightSpeed=4.75;this.grounded=false;this.keys.delete('Space');}
    const p=this.hero,horiz=Math.hypot(f,s)||1;
    const vx=(s*Math.cos(this.yaw)-f*Math.sin(this.yaw))/horiz;
    const vz=(-f*Math.cos(this.yaw)-s*Math.sin(this.yaw))/horiz;
    const open=state.props.door===true;
    const can=(x:number,z:number)=>Math.abs(x)<249&&Math.abs(z)<249
      && !this.land.blocked(x,Math.max(p.y,floor(x,z,p.y)),z,open);
    const x=p.x+vx*this.speed*dt,z=p.z+vz*this.speed*dt;
    if(can(x,p.z))p.x=x;
    if(can(p.x,z))p.z=z;
    const base=floor(p.x,p.z,p.y),prior=p.y;
    if(this.grounded&&base>=p.y-.075)p.y=base;
    else{
      this.grounded=false;this.heightSpeed-=dt*12;
      p.y+=this.heightSpeed*dt;
      if(p.y<=base){p.y=base;this.grounded=true;this.heightSpeed=0;if(prior-base>.08)this.onStep?.(this.indoors?'wood':'soil');}
    }
    const a=this.cast.rig.k.root;
    if(this.speed>.1&&wanted){const d=Math.atan2(vx,vz)-a.rotation.y;a.rotation.y+=Math.atan2(Math.sin(d),Math.cos(d))*Math.min(1,dt*11);}
    else a.rotation.y=-this.yaw+Math.PI;
    this.cast.rig.k.pose(this.time,{speed:this.speed,crouch,sit:this.sit,air:!this.grounded});
    if(this.grounded&&wanted){
      this.step-=this.speed*dt;
      if(this.step<=0){this.onStep?.(this.indoors||p.y>.25?'wood':pathDistance(p.x,p.z)<1.9?'soil':'leaves');this.step=shift?1.93:1.28;}
    }
  }
  private lookCamera(){
    const p=this.hero,t=this.time,dt=this.dt;
    const crouch=this.keys.has('ControlLeft')||this.keys.has('ControlRight')||this.keys.has('KeyC');
    if(this.mode==='pause')return;
    const shot=this.shot;
    const fov=shot?.fov ?? (this.mode==='menu'?51:67);
    this.camera.fov=shot?.snap?fov:T.MathUtils.lerp(this.camera.fov,fov,1-Math.exp(-dt*6));
    this.camera.updateProjectionMatrix();
    if(shot){
      desired.set(...shot.at); look.set(...shot.target);
    }else if(this.mode==='menu'){
      desired.set(12.3+Math.sin(t*.125)*1.45,5.42+Math.sin(t*.16)*.36,20.8+Math.cos(t*.11)*1.24);
      look.set(-4.8,3.84,.5);
    }else{
      pivot.copy(p).add(out.set(0,(crouch||this.sit?1.13:1.65)+Math.sin(t*12)*Math.min(this.speed,.9)*.026,0));
      look.copy(pivot).add(out.set(-Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch)).multiplyScalar(24));
      desired.copy(pivot);
    }
    const alpha=(this.mode==='play'||shot?.snap)?1:1-Math.exp(-dt*6);
    this.camera.position.lerp(desired,alpha);this.camTarget.lerp(look,alpha);this.camera.lookAt(this.camTarget);this.camera.rotateZ(shot?.roll??0);
    this.camera.getWorldDirection(this.direction);
    this.cast.rig.k.root.visible=false;
  }
  update(ms:number,state:Progress){
    const seconds=ms/1000,elapsed=this.time?seconds-this.time:.016;
    this.dt=Math.min(.045,Math.max(.002,elapsed));this.time=seconds;
    this.adaptQuality(elapsed);
    const dt=this.dt,p=this.hero;
    this.indoors=Math.abs(p.x)<4&&Math.abs(p.z)<3.72&&p.y<6;
    if(this.mode==='play'){this.move(state,dt);state.seconds+=dt;}
    this.cast.rig.k.root.position.copy(p);
    this.land.door.rotation.y=T.MathUtils.lerp(this.land.door.rotation.y,state.props.door?-Math.PI*.56:0,1-Math.exp(-dt*9));
    const hour=state.time;
    const power=T.MathUtils.smoothstep(Math.sin((hour-5.3)/14.9*Math.PI),-.16,.52);
    const sunset=T.MathUtils.smoothstep(hour,16.9,20.2)*(1-T.MathUtils.smoothstep(hour,20,22));
    const weather=state.weather,cloud=weather==='Ясно'?.06:weather==='Дождь'?.88:.51;
    const fog=weather==='Туман'?.033:weather==='Дождь'?.018:.0097;
    this.sky.uniforms.daylight.value=.018+power*.982;this.sky.uniforms.cloud.value=cloud;
    this.sky.uniforms.clock.value=seconds;
    tint.copy(day).lerp(evening,sunset*.44).lerp(gray,cloud*.55).lerp(night,1-power);
    this.fog.color.lerp(tint,1-Math.exp(-dt*3));this.fog.density=T.MathUtils.lerp(this.fog.density,fog,dt*1.35);
    const altitude=.19+power*.53-sunset*.21;this.sunGlow.set(-.7,altitude,.66).normalize();
    const tx=this.mode==='menu'?0:p.x,tz=this.mode==='menu'?3:p.z;
    if(Math.hypot(this.sunRegion.x-tx,this.sunRegion.z-tz)>7)this.sunRegion.set(Math.round(tx/6)*6,0,Math.round(tz/6)*6);
    this.sun.target.position.copy(this.sunRegion);this.sun.position.copy(this.sunRegion).addScaledVector(this.sunGlow,62);
    this.sun.color.set(0xffdfad).lerp(new T.Color(0xff985b),sunset*.57);this.sun.intensity=.035+power*(1.9-cloud*.95);
    this.amb.intensity=.16+power*1.64;
    this.land.lamp.intensity=state.props.lamp===false?0:15+(1-power)*23;
    this.land.bulbMaterial.emissiveIntensity=state.props.lamp===false?0:1.9;
    this.land.porch.intensity=(1-power)*47+9;
    this.lookCamera();
    this.skyMesh.position.copy(this.camera.position);
    this.torch.visible=this.flash&&(this.mode==='play'||this.mode==='cut');
    this.torch.position.copy(this.camera.position);this.torch.target.position.copy(this.camera.position).addScaledVector(this.direction,10);
    const shadow=power>.16&&this.quality>0;
    this.sun.castShadow=shadow; this.renderer.shadowMap.enabled=shadow;
    if(shadow&&seconds>=this.shadowAt){
      this.renderer.shadowMap.needsUpdate=true;
      this.shadowAt=seconds+.12;
    }
    this.land.leafUpdate(seconds,this.camera.position,this.quality,power<.2||weather==='Дождь');
    this.rain.visible=weather==='Дождь'&&!(Math.abs(this.camera.position.x)<4&&Math.abs(this.camera.position.z)<3.73);
    if(this.rain.visible){
      this.rain.position.set(this.camera.position.x,this.camera.position.y-4,this.camera.position.z);
      for(let i=0;i<this.rainPositions.length;i+=6){
        const x=this.rainPositions[i],y=this.rainPositions[i+1]-dt*12,z=this.rainPositions[i+2];
        this.rainPositions[i+1]=y<0?y+12:y;
        this.rainPositions[i+3]=x-.10;this.rainPositions[i+4]=this.rainPositions[i+1]+.51;this.rainPositions[i+5]=z+.04;
      }
      this.rain.geometry.getAttribute('position').needsUpdate=true;
    }
    this.renderer.render(this.scene,this.camera);
  }
}
