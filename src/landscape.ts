import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function random(seed:number) { return () => {seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}; }
const r=random(46108);
export const route=[[0,70],[1,24],[3,12],[12,-7],[19,-19],[30,-29],[40,-43],[55,-49],[72,-66],[82,-87],[103,-95],[112,-107]];
export function pathDistance(x:number,z:number){
  let nearest=Infinity;
  for(let i=1;i<route.length;i++){
    const [a,b]=route[i-1],[c,d]=route[i],dx=c-a,dz=d-b;
    const k=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    nearest=Math.min(nearest,Math.hypot(x-a-dx*k,z-b-dz*k));
  }
  return nearest;
}
export function height(x:number,z:number){
  const taper=T.MathUtils.smoothstep(Math.hypot(x*.8,z*.62),22,43)*T.MathUtils.smoothstep(Math.hypot(x-111,z+106),14,24);
  const terrain=Math.sin(x*.027+z*.016)*2.1+Math.sin(z*.041)*1.5+Math.cos(x*.092-z*.035)*.95+Math.sin(x*.19+z*.21)*.28;
  const cut=(x-72)+Math.sin(z*.054)*10;
  return (terrain-2.1*Math.exp(-cut*cut/88)*T.MathUtils.smoothstep(-z,30,55))*taper-.13;
}
export type Solid={ x:number; z:number; w:number; d:number; low:number; high:number; door?:string };
export const group=(parent:T.Object3D,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;};
export const matte=(color:number)=>new T.MeshStandardMaterial({color,roughness:.86});
export function surface(kind:string,color:number){
  const c=document.createElement('canvas');c.width=c.height=256;
  const q=c.getContext('2d')!,rng=random(1739+color),img=q.createImageData(256,256);
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
    let n=155+rng()*60;
    if(kind==='wood')n+=Math.sin(x*1.1+Math.sin(y*.05+x*.09)*2)*15+Math.sin(x*.28+y*.01)*22;
    if(kind==='earth')n+=Math.sin(x*.13+Math.sin(y*.07)*1.6)*17+Math.sin(y*.19+x*.07)*14;
    if(kind==='metal')n+=Math.sin(x*.05-y*.07)*17+Math.sin(y*.19)*11;
    if(kind==='cloth')n+=Math.sin(x*2.7)*12+Math.cos(y*2.7)*12;
    const i=(y*256+x)*4;img.data[i]=img.data[i+1]=img.data[i+2]=n;img.data[i+3]=255;
  }
  q.putImageData(img,0,0);
  if(kind==='wood')for(let i=0;i<20;i++){q.strokeStyle='#321e1940';q.lineWidth=.25+rng()*1.5;q.beginPath();q.ellipse(rng()*256,rng()*256,1+rng()*4,7+rng()*28,rng()*.12,0,Math.PI*2);q.stroke();}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.wrapS=map.wrapT=T.RepeatWrapping;map.anisotropy=4;
  return new T.MeshStandardMaterial({color,map,roughness:kind==='metal'?.69:.96,metalness:kind==='metal'?.42:0,bumpMap:map,bumpScale:.023});
}
export const M={
  old:[0x937653,0x806144,0xa58057,0x88674b,0x9d7751,0x725742].map(c=>surface('wood',c)),
  fresh:[0xc89562,0xd4ac7d,0xc0a17b,0xba9468].map(c=>surface('wood',c)),bark:matte(0x51483a),soot:matte(0x2d312a),chalk:matte(0xe4cfab),
  brick:surface('earth',0xa45740),iron:surface('metal',0x475456),rust:surface('metal',0x946047),silver:surface('metal',0x929992),reed:surface('wood',0xb1915a),
  tarp:surface('cloth',0x455b60),foam:matte(0xa6a27a),leaf:matte(0x637b36),soil:surface('earth',0x65503a),rubber:matte(0x222522),
  light:new T.MeshStandardMaterial({color:0xfac37e,emissive:0xffa345,emissiveIntensity:1.9}),stone:surface('earth',0x8e8d7e),
  glass:new T.MeshStandardMaterial({color:0xb6ccd0,transparent:true,opacity:.22,roughness:.2,metalness:.18,side:T.DoubleSide}),
  blue:matte(0x507889),orange:matte(0xd6853d),potato:surface('earth',0xc2a066),
};
const cube=new T.BoxGeometry(1,1,1),ball=new T.SphereGeometry(1,14,10);
export function mesh(parent:T.Object3D,geom:T.BufferGeometry,mat:T.Material,x:number,y:number,z:number,sx=1,sy=1,sz=1,shadow=true){
  const m=new T.Mesh(geom,mat);m.position.set(x,y,z);m.scale.set(sx,sy,sz);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
export const box=(g:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>mesh(g,cube,m,x,y,z,w,h,d);
export const oval=(g:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number)=>mesh(g,ball,m,x,y,z,w,h,d);
export const cyl=(g:T.Object3D,m:T.Material,x:number,y:number,z:number,rt:number,rb:number,h:number,n=16)=>mesh(g,new T.CylinderGeometry(rt,rb,h,n),m,x,y,z);
export function beam(g:T.Object3D,m:T.Material,a:number[],b:number[],w:number,d=w){
  const start=new T.Vector3(a[0],a[1],a[2]),end=new T.Vector3(b[0],b[1],b[2]),dir=end.clone().sub(start);
  const o=box(g,m,(start.x+end.x)/2,(start.y+end.y)/2,(start.z+end.z)/2,w,dir.length(),d);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return o;
}
export function label(g:T.Object3D,title:string,second:string,x:number,y:number,z:number,w:number,h:number,paper=false){
  const c=document.createElement('canvas');c.width=768;c.height=256;
  const q=c.getContext('2d')!,rnd=random(1564);q.fillStyle=paper?'#e4d8b8':'#d6b17e';q.fillRect(0,0,768,256);
  for(let i=0;i<800;i++){q.fillStyle=i%3?'#3f291014':'#ffffff21';q.fillRect(rnd()*768,rnd()*256,10+rnd()*220,1+rnd()*2);}
  q.strokeStyle='#4b4539';q.lineWidth=5;q.strokeRect(17,17,734,222);q.fillStyle='#242820';q.textAlign='center';
  q.font='bold 54px Arial';q.fillText(title,384,112,690);q.font='bold 31px Arial';q.fillText(second,384,180,690);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;return mesh(g,new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map,roughness:.93}),x,y,z,1,1,1,false);
}
export function batch(staticGroup:T.Group){
  staticGroup.updateWorldMatrix(true,true);
  const sets=new Map<T.Material,T.BufferGeometry[]>();
  staticGroup.traverse(o=>{
    if(!(o instanceof T.Mesh)||Array.isArray(o.material))return;
    if(!sets.has(o.material))sets.set(o.material,[]);
    const geo=(o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone()).applyMatrix4(o.matrixWorld);
    for(const key of Object.keys(geo.attributes))if(!['position','normal','uv'].includes(key))geo.deleteAttribute(key);
    sets.get(o.material)!.push(geo);
  });
  const result=new T.Group();
  for(const [mat,geos] of sets){const merged=mergeGeometries(geos);geos.forEach(g=>g.dispose());if(merged)mesh(result,merged,mat,0,0,0,1,1,1,!mat.transparent);}
  staticGroup.parent?.remove(staticGroup);return result;
}
const dirtColors=[0x747650,0x4c593a,0x6a6746,0xa58a64,0x605039].map(n=>new T.Color(n));
export function ground(scene:T.Scene){
  const geo=new T.PlaneGeometry(920,920,230,230);geo.rotateX(-Math.PI/2);
  const p=geo.getAttribute('position'),uv=geo.getAttribute('uv'),rgb:number[]=[];
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);p.setY(i,height(x,z));uv.setXY(i,x/5,z/5);
    const mix=(1+Math.sin(x*.65+Math.sin(z*.19)*2)*Math.cos(z*.27))/2;
    const tint=dirtColors[0].clone().lerp(dirtColors[1],mix*.72).lerp(dirtColors[2],r()*.22);
    tint.lerp(dirtColors[3],Math.max(0,1-T.MathUtils.smoothstep(pathDistance(x,z),.7,3.8))*.87);
    if(Math.hypot(x,z)<13)tint.lerp(dirtColors[4],.37);
    rgb.push(tint.r,tint.g,tint.b);
  }
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));geo.computeVertexNormals();
  const mat=surface('earth',0xffffff);mat.vertexColors=true;mesh(scene,geo,mat,0,0,0,1,1,1,false);
  const trail=new T.BufferGeometry(),pts:number[]=[],tex:number[]=[],idx:number[]=[];let row=0;
  for(let i=1;i<route.length;i++){
    const [x,z]=route[i-1],[u,v]=route[i], len=Math.hypot(u-x,v-z),steps=Math.ceil(len/.6);
    for(let n=0;n<steps;n++){
      const s=n/steps,a=T.MathUtils.lerp(x,u,s),b=T.MathUtils.lerp(z,v,s);
      for(const side of [-1,1]){
        const w=1.04+.22*Math.sin(row*.64)+.1*Math.sin(row*1.5);
        const tx=a+side*w*(v-z)/len,tz=b-side*w*(u-x)/len;
        pts.push(tx,height(tx,tz)+.055,tz);tex.push((side+1)*.35,row*.17);
      }
      if(row){const j=row*2;idx.push(j-2,j,j-1,j-1,j,j+1);}row++;
    }
  }
  trail.setAttribute('position',new T.Float32BufferAttribute(pts,3));trail.setAttribute('uv',new T.Float32BufferAttribute(tex,2));trail.setIndex(idx);trail.computeVertexNormals();
  const pathMat=surface('earth',0xa88b63);pathMat.side=T.DoubleSide;mesh(scene,trail,pathMat,0,0,0,1,1,1,false);
}
type Instance={x:number;y:number;z:number;sx:number;sy:number;sz:number;rot:number;tint:number};
const temp=new T.Object3D();
function instances(scene:T.Object3D,geo:T.BufferGeometry,mat:T.Material,list:Instance[],casts:boolean){
  if(!list.length)return;
  const set=new T.InstancedMesh(geo,mat,list.length),color=new T.Color();
  list.forEach((v,i)=>{temp.position.set(v.x,v.y,v.z);temp.rotation.set(0,v.rot,0);temp.scale.set(v.sx,v.sy,v.sz);temp.updateMatrix();set.setMatrixAt(i,temp.matrix);set.setColorAt(i,color.setHex(v.tint));});
  set.computeBoundingSphere();set.castShadow=casts;set.receiveShadow=true;scene.add(set);
}
function canopy(seed:number,detail:number){
  const geo=new T.IcosahedronGeometry(1,detail),p=geo.getAttribute('position');
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),f=1+.14*Math.sin(x*11+seed)*Math.cos(z*9-y*3)+.09*Math.sin(z*16+y*7);p.setXYZ(i,x*f,y*f,z*f);}
  geo.computeVertexNormals();return geo;
}
export function foliage(scene:T.Scene,solids:Solid[]){
  const clock={value:0},green=matte(0xffffff),grass=matte(0xffffff);grass.side=T.DoubleSide;green.flatShading=true;
  for(const [mat,factor] of [[green,.16],[grass,.38]] as const){
    mat.onBeforeCompile=shader=>{
      shader.uniforms.windTime=clock;
      shader.vertexShader='uniform float windTime;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 w=instanceMatrix[3].xyz; transformed.x += '+factor+' * sin(windTime*1.6+w.x*.19+w.z*.14) * (position.y+.22);\n#endif');
    };mat.customProgramCacheKey=()=>String(factor);
  }
  const leafGeo=[canopy(5,2),canopy(13,1)],farLeaf=canopy(13,0),rockGeo=canopy(27,0);
  const trunks=[new T.CylinderGeometry(.42,.91,1,7),new T.CylinderGeometry(.31,1,1,6)];
  const bark=[surface('wood',0x978470),surface('wood',0xc6c0a9)];
  const colors=[0x658047,0x72954b,0x52764a,0x83924f,0x8f874f,0x637b48,0x577454,0x939d55];
  const blade=new T.BufferGeometry(), blades:number[]=[];
  for(let i=0;i<6;i++){
    const x=(r()-.5)*.8,z=(r()-.5)*.8,h=.5+r()*.5,a=r()*6.28,dx=Math.sin(a)*.06,dz=Math.cos(a)*.06;
    blades.push(x-dx,0,z-dz,x+dx,0,z+dz,x+dx*.6,h*.64,z+dz*.6,x-dx,0,z-dz,x+dx*.6,h*.64,z+dz*.6,x-dx*.4,h*.58,z-dz*.4,x-dx*.4,h*.58,z-dz*.4,x+dx*.6,h*.64,z+dz*.6,x+dx*2,h,z+dz*1.5);
  }
  blade.setAttribute('position',new T.Float32BufferAttribute(blades,3));blade.computeVertexNormals();
  const chunks:{root:T.Group;x:number;z:number;near:T.Group;far:T.Group;outer:boolean}[]=[];
  const item=(x:number,y:number,z:number,sx:number,sy:number,sz:number,tint:number):Instance=>({x,y,z,sx,sy,sz,tint,rot:r()*6.283});
  for(let tx=-7;tx<=7;tx++)for(let tz=-7;tz<=7;tz++){
    const x=tx*56,z=tz*56,root=group(scene),near=group(root),far=group(root),outer=Math.max(Math.abs(tx),Math.abs(tz))>5;
    const logs:Instance[][]=[[],[]],leaves:Instance[][]=[[],[]],distant:Instance[]=[],grasses:Instance[]=[],stones:Instance[]=[],limbs:Instance[]=[];
    for(let i=0;i<(outer?44:82);i++){
      const a=x+(r()-.5)*56,b=z+(r()-.5)*56;
      if(Math.hypot(a*.71,b*.68)<16||Math.hypot(a-111,b+106)<17||pathDistance(a,b)<2.95)continue;
      if(r()<.34&&Math.sin(a*.12+b*.08)+Math.cos(b*.2)>1.1)continue;
      const base=height(a,b),h=7+r()*10,tr=.23+r()*.25,birch=Number(r()<.29);
      logs[birch].push(item(a,base+h*.405,b,tr,h*.82,tr,birch?0xffffff:0x95816f));
      const tint=colors[Math.floor(r()*colors.length)],spread=2+r()*2.6;
      distant.push(item(a,base+h*.77,b,spread,h*.34,spread*.94,tint));
      if(!outer)for(let k=0;k<4;k++){
        const angle=k*2.4+r(),s=spread*(.64+r()*.3),edge=k?spread*.48:.1;
        leaves[k%2].push(item(a+Math.sin(angle)*edge,base+h*(.68+r()*.26),b+Math.cos(angle)*edge,s,s*(.63+r()*.52),s,tint));
      }
      if(!outer)solids.push({x:a,z:b,w:tr*1.65,d:tr*1.65,low:base,high:base+h*.8});
    }
    if(!outer)for(let i=0;i<230;i++){
      const a=x+(r()-.5)*56,b=z+(r()-.5)*56;
      if((Math.abs(a)<9&&Math.abs(b)<4.4)||(Math.abs(a-113)<6&&Math.abs(b+106)<7)||pathDistance(a,b)<1.17)continue;
      const y=height(a,b),tint=colors[Math.floor(r()*colors.length)];
      if(i%13===0&&Math.hypot(a*.8,b*.7)>12){const s=.45+r()*.75;leaves[1].push(item(a,y+s*.42,b,s,s*.62,s,tint));}
      else if(i%19===0){const s=.14+r()*.57;stones.push(item(a,y+.06,b,s,s*.46,s*.7,0xb1a993));}
      else {grasses.push(item(a,y,b,.6+r()*.65,.18+r()*.52,.6+r()*.65,tint));if(i%3===0)limbs.push(item(a+.09,y+.027,b,.07,.023,.24,i%4?0x96673b:0xaf8d50));}
    }
    logs.forEach((set,i)=>instances(root,trunks[i],bark[i],set,Math.abs(tx)<2&&Math.abs(tz)<2));
    leaves.forEach((set,i)=>instances(near,leafGeo[i],green,set,Math.abs(tx)<2&&Math.abs(tz)<2));
    instances(far,farLeaf,green,distant,false);instances(near,blade,grass,grasses,false);
    instances(near,rockGeo,M.stone,stones,false);instances(near,rockGeo,green,limbs,false);
    chunks.push({root,x,z,near,far,outer});
  }
  const accents:Instance[]=[];
  for(const side of [-1,1])for(let i=0;i<220;i++){
    const x=side*(4+r()*16),z=9+r()*42;
    if(pathDistance(x,z)>1.75)accents.push(item(x,height(x,z),z,.55+r()*.65,.26+r()*.6,.55+r()*.65,colors[Math.floor(r()*colors.length)]));
  }
  instances(scene,blade,grass,accents,false);
  return (time:number,camera:T.Vector3,quality:number,lowVisibility:boolean)=>{
    clock.value=time;
    const detailDistance=[34,57,83][quality];
    const forestDistance=(lowVisibility?[112,153,205]:[155,235,339])[quality];
    for(const c of chunks){
      const dist=Math.hypot(c.x-camera.x,c.z-camera.z);
      c.root.visible=dist<forestDistance;
      if(!c.root.visible)continue;
      const detail=dist<detailDistance&&!c.outer;
      c.near.visible=detail;c.far.visible=!detail;
    }
  };
}
