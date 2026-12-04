import type {Line,Speaker} from './story';
import type {Vector3} from 'three';
type SoundSettings={ voice:number; effects:number; music:number };
const audioBase=import.meta.env.BASE_URL+'voices/';
export class LocalTTSProvider {
  private cache=new Map<string,Promise<AudioBuffer|undefined>>();
  private manifest:Record<string,number>={};
  private generation=0;
  private active?:AudioBufferSourceNode;
  private panner:PannerNode;
  private filter:BiquadFilterNode;
  private meter:AnalyserNode;
  private audioSignal:Uint8Array<ArrayBuffer>;
  private voiceBus:GainNode;
  private last?:Line;
  private volume=.85;
  constructor(private context:AudioContext, private from:(who:Speaker)=>Vector3) {
    this.panner=new PannerNode(context,{panningModel:'HRTF',distanceModel:'inverse',refDistance:3,rolloffFactor:.38,maxDistance:120});
    this.filter=new BiquadFilterNode(context,{type:'lowpass',frequency:18000});
    this.voiceBus=new GainNode(context,{gain:this.volume});this.meter=new AnalyserNode(context,{fftSize:128});
    this.audioSignal=new Uint8Array(new ArrayBuffer(this.meter.fftSize));
    this.panner.connect(this.filter).connect(this.voiceBus).connect(this.meter).connect(context.destination);
    for(const who of ['l','d','z','k'])void fetch(audioBase+who+'.json').then(r=>r.ok?r.json():{}).then(d=>Object.assign(this.manifest,d)).catch(()=>{});
  }
  duration(line:Line) {return this.manifest[line.id] ?? Math.max(1.7,line.text.length/14+.55);}
  private get(id:string) {
    if(!this.cache.has(id)){
      if(this.cache.size>=42)this.cache.delete(this.cache.keys().next().value!);
      this.cache.set(id,fetch(audioBase+id+'.ogg').then(r=>r.ok?r.arrayBuffer():undefined).then(b=>b&&this.context.decodeAudioData(b)).catch(()=>undefined));
    }
    return this.cache.get(id)!;
  }
  prefetch(lines:Line[]) { for(const line of lines.slice(0,4))void this.get(line.id); }
  async available(line:Line) { return Boolean(await this.get(line.id)); }
  play(line:Line) {
    this.stop();this.last=line;const generation=this.generation;
    if(!this.volume)return;
    void this.get(line.id).then(buffer=>{
      if(!buffer||generation!==this.generation)return;
      const source=new AudioBufferSourceNode(this.context,{buffer});source.connect(this.panner);
      this.active=source;this.position(false);source.start();
      source.onended=()=>{if(this.active===source)this.active=undefined;source.disconnect();};
    });
  }
  replay() { if(this.last)this.play(this.last); }
  stop(){this.generation++;if(this.active){try{this.active.stop();}catch{}this.active=undefined;} }
  configure(volume:number){this.volume=volume;this.voiceBus.gain.setTargetAtTime(volume,this.context.currentTime,.12);if(!volume)this.stop();}
  position(inside:boolean){
    if(!this.last||!this.active)return;
    const p=this.from(this.last.who),t=this.context.currentTime;
    this.panner.positionX.setTargetAtTime(p.x,t,.03);
    this.panner.positionY.setTargetAtTime(p.y,t,.03);this.panner.positionZ.setTargetAtTime(p.z,t,.03);
    this.filter.frequency.setTargetAtTime(inside?4800:18000,t,.14);
  }
  mouth(){
    if(!this.active)return 0;this.meter.getByteTimeDomainData(this.audioSignal);
    let sum=0;for(const value of this.audioSignal)sum+=Math.abs(value-128);
    return Math.min(1,sum/(this.audioSignal.length*17));
  }
}
type Cue='menu'|'intro'|'trail'|'investigation'|'zira'|'credits'|'night'|'chase';
const cueNotes:Record<Cue,number[]>={menu:[48,55,60,62,63,58,55,50],intro:[50,57,62,67,65,57,53,52],trail:[57,64,67,69,65,62,60,55],investigation:[45,52,55,56,50,53,47,51],zira:[43,55,58,62,60,63,55,46],credits:[48,55,62,64,67,62,57,55],chase:[34,34,37,34,33,33,36,33],night:[43,50,57,60,53,55,52,48]};
export class Soundscape{
  readonly ctx:AudioContext;
  readonly tts:LocalTTSProvider;
  private effects:GainNode;
  private music:GainNode;
  private wind:GainNode;
  private windFilter:BiquadFilterNode;
  private noise:AudioBuffer;
  private cue:Cue='menu';
  private index=0;
  private next=0;
  private bird=3;
  private stove=0;
  constructor(from:(who:Speaker)=>Vector3){
    const c=this.ctx=new AudioContext();
    this.tts=new LocalTTSProvider(c,from);
    this.effects=new GainNode(c,{gain:.65});this.music=new GainNode(c,{gain:.55});
    this.effects.connect(c.destination);this.music.connect(c.destination);
    this.noise=c.createBuffer(1,2*c.sampleRate,c.sampleRate);
    const data=this.noise.getChannelData(0);for(let i=0,v=0;i<data.length;i++){v=(v+(Math.random()*2-1)*.025)/1.025;data[i]=v*3.1;}
    const source=new AudioBufferSourceNode(c,{buffer:this.noise,loop:true});
    this.wind=new GainNode(c,{gain:0});this.windFilter=new BiquadFilterNode(c,{type:'lowpass',frequency:390});
    source.connect(this.windFilter).connect(this.wind).connect(this.effects);source.start();
  }
  enable(){if(this.ctx.state!=='running')void this.ctx.resume().catch(()=>{});}
  configure(settings:SoundSettings){this.tts.configure(settings.voice);this.effects.gain.setTargetAtTime(settings.effects,this.ctx.currentTime,.13);this.music.gain.setTargetAtTime(settings.music,this.ctx.currentTime,.13);}
  setCue(next:Cue){if(next!==this.cue){this.cue=next;this.index=0;this.next=this.ctx.currentTime+.22;}}
  private tone(hz:number,end:number,at:number,duration:number,amp:number,output:AudioNode,type:OscillatorType='sine'){
    const c=this.ctx,o=new OscillatorNode(c,{type,frequency:hz}),g=new GainNode(c,{gain:.0001});o.connect(g).connect(output);
    o.frequency.exponentialRampToValueAtTime(end,at+duration);
    g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(amp,at+Math.min(.13,duration*.34));g.gain.exponentialRampToValueAtTime(.0001,at+duration);
    o.start(at);o.stop(at+duration+.01);
  }
  private noiseBurst(at:number,duration:number,frequency:number,amount:number,type:BiquadFilterType='bandpass'){
    const c=this.ctx,o=new AudioBufferSourceNode(c,{buffer:this.noise}),g=new GainNode(c,{gain:amount}),f=new BiquadFilterNode(c,{type,frequency,Q:.75});
    o.connect(f).connect(g).connect(this.effects);g.gain.setValueAtTime(amount,at);g.gain.exponentialRampToValueAtTime(.0001,at+duration);
    o.start(at,Math.random());o.stop(at+duration+.01);
  }
  event(kind:'breath'|'bang'|'glass'|'fall'|'growl'|'burner'|'ring'){
    const t=this.ctx.currentTime;
    switch(kind){
      case 'breath': this.noiseBurst(t,.34,825,.68); this.noiseBurst(t+.35,.41,570,.50); break;
      case 'bang': this.noiseBurst(t,.29,1440,1.2); this.tone(114,35,t,.38,.39,this.effects); break;
      case 'glass': for(let i=0;i<8;i++)this.noiseBurst(t+i*.027,.18,2350+i*460,.60); break;
      case 'fall': this.noiseBurst(t,.54,415,.92); this.tone(126,38,t,.44,.45,this.effects,'triangle'); break;
      case 'growl': this.noiseBurst(t,.68,260,.70); this.tone(69,43,t,.54,.34,this.effects,'sawtooth'); break;
      case 'burner': this.noiseBurst(t,.72,1110,.64); break;
      case 'ring': this.tone(440,440,t,.28,.10,this.effects); this.tone(520,520,t+.34,.27,.08,this.effects); break;
    }
  }
  step(surface:'wood'|'leaves'|'soil'){const t=this.ctx.currentTime;this.noiseBurst(t,.15,surface==='wood'?305:surface==='leaves'?1050:545,surface==='leaves'?.49:.38);if(surface==='wood')this.tone(138,61,t,.18,.035,this.effects,'triangle');}
  effect(kind:'door'|'item'|'hint'){const t=this.ctx.currentTime;if(kind==='door'){this.noiseBurst(t,.46,660,.38);this.tone(228,105,t,.38,.032,this.effects,'triangle');}else if(kind==='item')this.noiseBurst(t,.2,900,.36);else {this.tone(441,440,t,.21,.038,this.effects);this.tone(660,660,t+.12,.33,.041,this.effects);}}
  knock(distance:number){
    const now=this.ctx.currentTime,amp=Math.max(.012,.06-distance*.0015);
    for(const period of [0,.16,.55])this.tone(211,77,now+period,.17,amp,this.effects,'triangle');
  }
  speaker(ok=true) {
    const t=this.ctx.currentTime;
    (ok?[220,329.6,261.6,293.7,392,329.6,293.7,261.6]:[166,194]).forEach((n,i)=>this.tone(n,n*1.003,t+i*.195,.61,.077,this.effects,'triangle'));
  }
  update(position:Vector3,direction:Vector3,inside:boolean,weather:string,hour:number) {
    const c=this.ctx,t=c.currentTime;
    if(c.state!=='running')return;
    c.listener.positionX.value=position.x;c.listener.positionY.value=position.y;c.listener.positionZ.value=position.z;
    c.listener.forwardX.value=direction.x;c.listener.forwardY.value=direction.y;c.listener.forwardZ.value=direction.z;
    this.tts.position(inside);
    if(this.next<t-.2)this.next=t+.02;
    if(this.next<t+.08){
      const sequence=cueNotes[this.cue],n=sequence[this.index%sequence.length],hz=440*2**((n-69)/12);
      this.tone(hz,hz*1.001,this.next,2.4,.046,this.music,'triangle');
      if(this.index%4===0){
        this.tone(hz*.5,hz*.5004,this.next,4.7,.054,this.music);
        this.tone(hz*1.498,hz*1.496,this.next+.25,2.5,.022,this.music);
      }
      this.next+=this.cue==='investigation'?1.09:this.cue==='chase'?.46:1.48;this.index++;
    }
    const rain=weather==='Дождь';
    this.wind.gain.setTargetAtTime(inside?.036:(rain?.22:.112)+Math.sin(t*.61)*.036,t,.34);
    this.windFilter.frequency.setTargetAtTime(inside?210:rain?1540:480,t,.35);
    if(t>this.bird&&hour<20.5&&!rain){
      const p=new PannerNode(c,{refDistance:7,rolloffFactor:.44});p.positionX.value=position.x+Math.sin(t)*11;p.positionZ.value=position.z+Math.cos(t)*11;p.positionY.value=position.y+6;p.connect(this.effects);
      for(let i=0;i<3;i++){const hz=1380+Math.sin(i+t)*280;this.tone(hz,hz*(i%2?.77:1.38),t+i*.13,.11,.015*(inside?.25:1),p);}
      setTimeout(()=>p.disconnect(),850);this.bird=t+4+Math.random()*5;
    }
    if(t>this.stove&&inside){this.noiseBurst(t,.104,660,.23);this.stove=t+.55+Math.random()*1.7;}
  }
}
