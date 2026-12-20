
import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Reflector} from 'three/addons/objects/Reflector.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const $=id=>document.getElementById(id), all=s=>[...document.querySelectorAll(s)];
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), PI=Math.PI, TAU=PI*2, Y=V(0,1,0);
const {sin,cos,abs,max,min,sqrt,round,floor,sign,exp}=Math;
const clamp=T.MathUtils.clamp, mix=T.MathUtils.lerp, mod=T.MathUtils.euclideanModulo;
const damp=(x,y,k,dt)=>mix(x,y,1-exp(-k*dt));
function random(seed){return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)}
function canvas(w,h,draw){
 const c=document.createElement('canvas');c.width=w;c.height=h;
 draw?.(c.getContext('2d'),w,h);return c;
}
function texture(w,h,draw){
 const t=new T.CanvasTexture(canvas(w,h,draw));t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function gradient(c,h,colors){
 const g=c.createLinearGradient(0,0,0,h);colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
function button(parent,name,act){
 const b=document.createElement('button');b.textContent=name;b.onclick=act;$(parent).append(b);return b;
}
function active(id,index){
 [...$(id).children].forEach((b,i)=>{b.classList.toggle('on',i===index);b.setAttribute('aria-pressed',i===index)});
}
const models=[
 ['Sport','Apex R','998 cc  /  Inline four',308,96,88,95],
 ['Naked','Riot 09','890 cc  /  Triple',265,100,96,88],
 ['Cruiser','Vulcan','1,250 cc  /  V-twin',240,85,69,100],
 ['Dirt','Terra X','450 cc  /  Single',218,92,100,82]
];
const tracks=['City Night','Desert Canyon','Forest Rain'],levels=['Easy','Medium','Hard'];
const colors=['#ff3829','#ff961e','#fbe249','#28edba','#347cff','#ac62fa','#eff6ff'];
const defaults=()=>({body:'#ff3829',trim:'#eff6ff',finish:0,decal:1,suit:'#ff3829',helmet:'#eff6ff',number:27});
let paint=defaults(),type=0,track=0,level=1,riderShown=false,mode='garage',paused=false;
let W,H,quality=1,clock=0,preview,turn=-2.11,drag=null,rest=3;
const renderer=new T.WebGLRenderer({canvas:$('screen'),antialias:true,powerPreference:'high-performance'});
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(40,1,.035,750);
const target=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:renderer.capabilities.isWebGL2?2:0});
const composer=new EffectComposer(renderer,target),bloom=new UnrealBloomPass(new T.Vector2(1,1),.35,.47,1.02);
composer.addPass(new RenderPass(scene,camera));composer.addPass(bloom);composer.addPass(new OutputPass());
camera.layers.enable(1);
function resize(){
 W=max(1,innerWidth);H=max(1,innerHeight);
 const inGarage=mode==='garage';
 const ratio=min(devicePixelRatio,inGarage?1.5:1,sqrt((inGarage?1720000:820000)/(W*H)))*quality;
 for(const buf of [composer.renderTarget1,composer.renderTarget2]){
  const samples=inGarage&&renderer.capabilities.isWebGL2?2:0;
  if(buf.samples!==samples){buf.samples=samples;buf.dispose()}
 }
 renderer.setSize(round(W*ratio),round(H*ratio),false);composer.setSize(round(W*ratio),round(H*ratio));
 bloom.setSize(round(W*ratio*.42),round(H*ratio*.42));bloom.enabled=inGarage||quality>=.75;camera.aspect=W/H;
 if(!inGarage&&wetMirror&&world){
  const reduced=quality<.85;
  wetMirror.getRenderTarget().setSize(reduced?320:512,reduced?180:320);
  // The mirror camera only sees layer zero. Keep the road and trees in every reflection.
  player.model.root.traverse(o=>{if(o.isMesh)o.layers.set(reduced?1:0)});
 }
 $('fx').width=W;$('fx').height=H;frameView();
}
let viewWidth,viewHeight;
function frameView(){
 camera.clearViewOffset();
 let x=0,y=0,w=W,h=H;
 if(mode==='garage'){
  const r=$('anchor').getBoundingClientRect();x=r.x;y=r.y;w=r.width;h=r.height;
 }else if(mode==='podium'){
  const r=$('results').getBoundingClientRect();if(r.left<10)h=r.top;else w=r.left;
 }
 viewWidth=max(.14,w/W);viewHeight=max(.14,h/H);
 camera.setViewOffset(W,H,(W-w)*.5-x,(H-h)*.5-y,W,H);
 camera.updateProjectionMatrix();
}
window.addEventListener('resize',resize);
const standard=(color,metalness=.18,roughness=.43,extra={})=>new T.MeshStandardMaterial({color,metalness,roughness,...extra});
const basic=(color,power=1,extra={})=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(power),...extra});
const cube=new T.BoxGeometry(),sphere=new T.SphereGeometry(1,20,14),cyl=new T.CylinderGeometry(1,1,1,24),lowSphere=new T.SphereGeometry(1,9,6);
let lowDetail=false;
function group(parent,x=0,y=0,z=0){
 const o=new T.Group();parent.add(o);o.position.set(x,y,z);return o;
}
function mesh(parent,g,m,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o;
}
function box(p,m,x,y,z,w,h,d){const o=mesh(p,cube,m,x,y,z);o.scale.set(w,h,d);return o}
function oval(p,m,x,y,z,w,h,d){const o=mesh(p,lowDetail?lowSphere:sphere,m,x,y,z);o.scale.set(w,h,d);return o}
function tube(p,m,a,b,r,r2=r,n=12){
 const v=b.clone().sub(a),o=mesh(p,new T.CylinderGeometry(r2,r,v.length(),lowDetail?min(n,7):n),m);
 o.position.lerpVectors(a,b,.5);o.quaternion.setFromUnitVectors(Y,v.normalize());return o;
}
function ring(p,m,x,y,z,r,t,flat=false,arc=TAU){
 const o=mesh(p,new T.TorusGeometry(r,t,lowDetail?5:mode==='garage'?10:7,lowDetail?19:mode==='garage'?56:32,arc),m,x,y,z);
 if(flat)o.rotation.x=PI/2;else o.rotation.y=PI/2;return o;
}
function disc(p,m,y,r,h){const o=mesh(p,cyl,m,0,y,0);o.scale.set(r,h,r);return o}
function release(root){
 const materials=new Set(),geos=new Set();
 root.traverse(o=>{if(o.isMesh||o.isLine){geos.add(o.geometry);materials.add(o.material);if(o.isInstancedMesh)o.dispose()}});
 geos.forEach(g=>{if(![cube,sphere,cyl,lowSphere].includes(g))g.dispose()});
 materials.forEach(m=>{if(!shared.has(m)){if(m.map&&!shared.has(m.map))m.map.dispose();m.dispose()}});
 root.removeFromParent();
}
const black=standard(0x10151c,.45,.32),rubber=standard(0x101117,.04,.78),steel=standard(0xa2adbb,.86,.24),darkSteel=standard(0x36404b,.8,.29),gold=standard(0xf59b27,.76,.24),leather=standard(0x161c24,.1,.64);
const lamp=basic(0xceffff,4.6),tail=basic(0xff1821,4),cyan=basic(0x27ffda,2.3);
const shadowTex=texture(128,128,c=>{
 const g=c.createRadialGradient(64,64,4,64,64,64);g.addColorStop(0,'#000e');g.addColorStop(.6,'#0008');g.addColorStop(1,'#0000');c.fillStyle=g;c.fillRect(0,0,128,128);
});
const shadowMat=basic(0xffffff,1,{map:shadowTex,transparent:true,depthWrite:false});
const racingParts=standard(0xffffff,.32,.39,{vertexColors:true});
const shared=new Set([black,rubber,steel,darkSteel,gold,leather,lamp,tail,cyan,shadowMat,shadowTex,racingParts]);
const env=texture(1024,512,(c,w,h)=>{
 c.fillStyle=gradient(c,h,['#293f52','#8294aa','#17212e','#39444d','#151820']);c.fillRect(0,0,w,h);
 for(let i=0;i<8;i++){c.fillStyle=i%2?'#ffffff':'#b2e8ff';c.fillRect(i*128+18,80+(i%3)*31,i%2?76:19,117)}
 c.fillStyle='#cee4ec';c.fillRect(0,252,1024,9);
});
env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;
const hemi=new T.HemisphereLight(0xe5f4ff,0x625a70,1.35),sun=new T.DirectionalLight(0xffffff,2.35);
scene.add(hemi,sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.015;
function shadowRange(r){Object.assign(sun.shadow.camera,{left:-r,right:r,bottom:-r,top:r,near:.1,far:80});sun.shadow.camera.updateProjectionMatrix()}
const studio=group(scene),stage=group(studio);
function showroom(){
 const deck=standard(0x17232e,.63,.24),wall=standard(0x192634,.48,.55),strip=basic(0xaeefff,2.4);
 const floorMap=texture(512,512,(c,w,h)=>{
  c.fillStyle='#283341';c.fillRect(0,0,w,h);c.strokeStyle='#080e17';c.lineWidth=5;c.strokeRect(0,0,w,h);
  const rnd=random(36);for(let i=0;i<38000;i++){c.fillStyle=rnd()>.5?'#ffffff09':'#00000025';c.fillRect(rnd()*w,rnd()*h,2,2)}
 });
 floorMap.wrapS=floorMap.wrapT=T.RepeatWrapping;floorMap.repeat.set(14,14);
 const ground=mesh(studio,new T.PlaneGeometry(30,30),standard(0xffffff,.58,.29,{map:floorMap}),0,-.145,0);ground.rotation.x=-PI/2;ground.receiveShadow=true;
 disc(studio,black,-.085,1.94,.14);disc(studio,darkSteel,-.029,1.92,.038);
 ring(studio,cyan,0,-.055,0,1.934,.012,true);
 const mirror=new Reflector(new T.CircleGeometry(1.9,96),{textureWidth:768,textureHeight:512,color:0x475662,clipBias:.002});
 mirror.rotation.x=-PI/2;mirror.position.y=-.009;studio.add(mirror);
 const cover=mesh(studio,new T.CircleGeometry(1.9,96),standard(0x293440,.53,.26,{transparent:true,opacity:.69}),0,-.006,0);
 cover.rotation.x=-PI/2;cover.receiveShadow=true;
 ring(studio,steel,0,0,0,1.88,.009,true);ring(studio,cyan,0,0,0,1.77,.009,true);
 ring(studio,deck,0,0,0,1.49,.006,true);
 for(let i=0;i<72;i++){const g=group(stage);g.rotation.y=TAU*i/72;box(g,i%6?steel:cyan,0,.001,1.68,.008,.002,i%6?.045:.092)}
 for(let j=-6;j<=6;j++){
  const g=group(studio,j*1.48,0,-5.6);box(g,wall,0,2.8,0,1.45,6,.16);
  box(g,deck,0,.23,.13,1.46,.59,.13);
  box(g,cyan,0,.5,.21,1.46,.016,.025);
  box(g,black,0,1.57,.1,1.45,.105,.12);box(g,strip,0,1.57,.18,1.43,.023,.02);
  if(j%3!==0){const brace=group(g,0,2.9,.2);brace.rotation.z=-.48;
   box(brace,darkSteel,0,0,0,.21,2.76,.12);box(brace,strip,0,0,.07,.052,2.45,.015)}
 }
 for(const s of [-1,1]){
  const light=new T.SpotLight(s>0?0xffe5ce:0x9eeeff,68,11,.59,.66,2);light.position.set(2.6*s,4,1.5);studio.add(light);
  const g=group(studio,s*3.9,0,-3.2);g.rotation.y=-s*.76;
  box(g,deck,0,2,0,2,5,.28);
  for(let i=-1;i<=1;i++)box(g,i?strip:cyan,i*.5,1.7,.16,.04,3.6,.01);
 }
 const back=new T.PointLight(0x49c8ff,36,9);back.position.set(0,2,-2.7);studio.add(back);
}
showroom();
function pattern(c,w,h,id,base,accent){
 c.fillStyle=base;c.fillRect(0,0,w,h);c.fillStyle=accent;c.save();c.scale(w/256,h/128);
 if(id===0){
  for(let i=0;i<3;i++){c.beginPath();c.moveTo(0,20+36*i);c.bezierCurveTo(70,-9+36*i,102,70+32*i,245-i*26,5+33*i);c.bezierCurveTo(98,108+25*i,80,16+35*i,0,69+30*i);c.fill()}
 }else if(id===1){
  c.transform(1,-.27,.2,1,-20,48);for(const [y,s] of [[29,8],[45,26]])c.fillRect(-20,y,350,s);
 }else if(id===2){
  const r=random(57);for(let i=0;i<50;i++){const x=r()*270,y=r()*138;c.fillStyle=i%3?accent:'#111b27';c.globalAlpha=.4+r()*.6;c.beginPath();for(let j=0;j<9;j++)c.lineTo(x+cos(j*.7)*r()*53,y+sin(j*.7)*r()*31);c.fill()}
 }else{
  c.transform(1,-.17,.22,1,-15,18);for(let j=-1;j<6;j++)for(let i=-1;i<10;i++)if((i+j)%2)c.fillRect(i*30,j*30,30,30);
 }c.restore();
}
function badge(number){
 return basic(0xffffff,1,{map:texture(128,96,(c,w,h)=>{c.fillStyle='#0a1019';c.fillRect(0,0,w,h);c.fillStyle='white';c.font='italic 900 80px Arial';c.textAlign='center';c.fillText(number,61,77)})});
}
// Each section is [longitudinal position, center height, half-width, half-height].
function fairing(p,m,sections){
 const pts=[],uv=[],idx=[],n=12;
 sections.forEach(([z,y,w,h],i)=>{
  for(let j=0;j<=n;j++){
   const a=TAU*j/n,x=sin(a),dy=cos(a);
   pts.push(w*sign(x)*abs(x)**.72,y+h*sign(dy)*abs(dy)**.76,z);
   uv.push(i/(sections.length-1),dy*.5+.5);
   if(i&&j){const k=i*(n+1)+j;idx.push(k-n-2,k-n-1,k,k-n-2,k,k-1)}
  }
 });
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(idx.reverse());g.computeVertexNormals();return mesh(p,g,m);
}
// Batch rigid parts with the same finish without merging articulated parts.
function batch(g){
 const byMat=new Map();
 for(const o of [...g.children])if(o.isMesh&&!o.material.transparent){
  const m=lowDetail&&o.material.isMeshStandardMaterial&&!o.material.map?racingParts:o.material;
  const arr=byMat.get(m)||[];byMat.set(m,arr);arr.push(o);
 }
 for(const [m,list] of byMat)if(list.length>1){
  const parts=list.map(o=>{
   o.updateMatrix();const geo=o.geometry.clone().applyMatrix4(o.matrix);
   if(m===racingParts&&!geo.getAttribute('color')){
    const colors=new Float32Array(geo.getAttribute('position').count*3);
    for(let i=0;i<colors.length;i+=3)o.material.color.toArray(colors,i);
    geo.setAttribute('color',new T.BufferAttribute(colors,3));
   }
   g.remove(o);if(![cube,cyl,sphere,lowSphere].includes(o.geometry))o.geometry.dispose();
   return geo;
  });
  const merged=mergeGeometries(parts);parts.forEach(t=>t.dispose());mesh(g,merged,m);
 }
}
function rider(parent,cfg,seat,grip,num,compact){
 const body=group(parent,0,seat[0],seat[1]),joints=[];
 const suit=standard(cfg.suit,.13,.56),helmet=standard(cfg.helmet,.46,.2),glass=standard(0x152941,.91,.105);
 const reach=seat[1]-grip.z,headZ=-reach*.71,headY=grip.y-seat[0]+.43;
 const torso=group(body);torso.rotation.x=-Math.atan2(-headZ,headY)*.88;
 const len=Math.hypot(headZ,headY)*.83;
 oval(torso,leather,0,len*.45,0,.206,len*.61,.147);
 oval(torso,suit,0,len*.72,.014,.232,len*.34,.155);
 box(torso,num,0,len*.67,.167,.244,.182,.018);
 const head=group(body,0,headY,headZ);
 oval(head,helmet,0,0,0,.164,.178,.197);oval(head,glass,0,.018,-.066,.17,.108,.158);
 oval(head,helmet,0,-.093,-.073,.143,.066,.142);
 oval(head,suit,0,.005,.008,.05,.178,.197);
 for(const s of [-1,1]){
  const arm=group(body,s*.19,headY-.19,headZ+.109),elbow=V(s*.12,-.19,.055);
  const hand=grip.clone().sub(body.position).sub(arm.position);hand.x=s*grip.x-arm.position.x;
  tube(arm,suit,V(),elbow,.087,.064);oval(arm,leather,...elbow.toArray(),.078,.08,.08);
  tube(arm,leather,elbow,hand,.07,.048);oval(arm,black,...hand.toArray(),.064,.062,.08);
  oval(arm,suit,0,0,0,.107,.092,.103);
  const leg=group(body,s*.13,.056,0),knee=V(s*.117,-.236,-.34),ankle=V(s*.106,.344-seat[0],.21-seat[1]);
  tube(leg,leather,V(),knee,.107,.09);oval(leg,suit,...knee.toArray(),.1,.11,.114);
  tube(leg,leather,knee,ankle,.089,.067);oval(leg,black,ankle.x,ankle.y-.02,ankle.z-.055,.075,.08,.155);
  joints.push(arm,leg);
 }
 for(const j of [torso,head,...joints])batch(j);
 if(compact){
  for(const j of [torso,head,...joints])for(const o of [...j.children])body.attach(o);
  batch(body);
 }
 return {body,head,torso,joints};
}
function bike(parent,id,cfg,compact=false){
 lowDetail=compact;
 const sport=id===0,naked=id===1,cruise=id===2,dirt=id===3;
 const root=group(parent),lean=group(root),lift=group(lean,0,0,.78),chassis=group(lift,0,0,-.78);
 const [metal,rough]=[[.3,.19],[.12,.84],[.74,.29],[.97,.09]][cfg.finish];
 const paintMat=standard(cfg.body,metal,rough),trim=standard(cfg.trim,.59,.26);
 const decal=standard(0xffffff,metal,rough,{map:texture(512,256,(c,w,h)=>pattern(c,w,h,cfg.decal,cfg.body,cfg.trim))});
 const num=badge(cfg.number),front=cruise?-1.026:-.842,rear=cruise?.925:.826,R=dirt?.377:.34;
 const wheels=[];
 for(const z of [front,rear]){
  const back=z===rear,g=group(chassis,0,R,z),t=dirt?.063:back?.098:.078;
  wheels.push(g);
  ring(g,rubber,0,0,0,R-t,t);
  ring(g,darkSteel,0,0,0,R-.114,.039);
  for(const s of [-1,1]){
   ring(g,trim,s*.044,0,0,R-.109,.012);
   if(!compact)ring(g,black,s*.048,0,0,R-.132,.008);
  }
  const count=dirt?22:cruise?12:7;
  for(let i=0;i<count;i++){
   const a=i*TAU/count,b=a+(dirt?.15:.32);
   tube(g,dirt?steel:trim,V(0,.05*cos(a),.05*sin(a)),V(0,(R-.12)*cos(b),(R-.12)*sin(b)),dirt?.005:.024,dirt?.005:.012,6);
  }
  tube(g,darkSteel,V(-.098,0,0),V(.098,0,0),.058);
  tube(g,steel,V(-.075,0,0),V(-.064,0,0),back?.107:.147,undefined,28);
  ring(g,darkSteel,-.081,0,0,.085,.016);
  if(!compact){
   for(let j=0;j<32;j++){
    const a=j*TAU/32;
    if(dirt)box(g,rubber,0,R*cos(a),R*sin(a),.133,.023,.045).rotation.x=a;
    else if(j%2===0)tube(g,black,V(-.08,.122*cos(a),.122*sin(a)),V(-.074,.122*cos(a),.122*sin(a)),.008,.008,6);
   }
   for(const s of [-1,1])ring(g,rubber,s*t*.47,0,0,R-.012,.004);
  }
  batch(g);
 }
 const seat=cruise?[.655,.368]:dirt?[.947,.265]:[.825,.32];
 const grip=V(dirt?.432:.356,cruise?1.067:dirt?1.23:sport?.987:1.095,cruise?-.353:-.46);
 const fork=V(0,grip.y-.019,-.535);
 for(const s of [-1,1]){
  const a=V(.112*s,R,front),b=V(.112*s,fork.y,fork.z);
  tube(chassis,steel,a,b,.031);tube(chassis,cruise?steel:gold,a.clone().lerp(b,.37),b,.043);
  tube(chassis,darkSteel,V(s*.109,R,rear),V(s*.133,.433,.018),.048,.068);
  tube(chassis,cruise?steel:black,V(s*.11,.46,-.07),V(s*.137,seat[0]-.02,.62),.041);
  tube(chassis,naked?paintMat:darkSteel,V(s*.138,.42,.144),V(s*.14,.867,-.498),.044);
  tube(chassis,steel,V(s*.13,.327,.21),V(s*.29,.327,.21),.019);
  tube(chassis,black,V(0,fork.y,-.536),V(s*grip.x,grip.y,grip.z),.022);
  tube(chassis,rubber,V(s*(grip.x-.09),grip.y,grip.z),V(s*(grip.x+.042),grip.y,grip.z),.032);
  if(!dirt){
   tube(chassis,darkSteel,V(s*.242,grip.y,grip.z),V(s*.376,grip.y+.155,grip.z-.116),.012);
   oval(chassis,black,s*.38,grip.y+.16,grip.z-.11,.081,.047,.044);
   oval(chassis,steel,s*.38,grip.y+.163,grip.z-.089,.072,.038,.028);
  }
 }
 box(chassis,black,0,grip.y+.048,-.555,.213,.113,.04).rotation.x=-.49;
 box(chassis,cyan,0,grip.y+.055,-.529,.16,.054,.009).rotation.x=-.49;
 const fender=ring(chassis,paintMat,0,R,front,R+.044,.035,false,1.91);fender.rotation.order='YXZ';fender.rotation.y=PI/2;fender.rotation.z=.65;fender.scale.z=2.65;
 if(dirt)box(chassis,paintMat,0,.863,front,.195,.033,.65).rotation.x=.09;
 box(chassis,black,0,.474,-.035,.34,.343,.45);
 for(let s of [-1,1]){
  const block=group(chassis,0,.553,s*.119);block.rotation.x=s*.39;
  for(let j=0;j<6;j++)box(block,j%2?darkSteel:steel,0,j*.035,0,.377,.02,.195);
  tube(chassis,darkSteel,V(0,.459,0),V(.217*s,.459,0),.146);
  tube(chassis,cruise?steel:black,V(s*.218,.459,0),V(s*.229,.459,0),.105);
  tube(chassis,steel,V(s*.129,.562,-.259),V(s*.15,.248,-.323),.029);
  tube(chassis,steel,V(s*.15,.248,-.323),V(.178,.246,.361),.029);
 }
 const ex=V(.228,dirt?.84:cruise?.307:.544,dirt?.96:.921);
 const mid=V(.21,dirt?.721:.268,.359);
 tube(chassis,steel,V(.17,.25,.15),mid,.041);tube(chassis,cruise?steel:darkSteel,mid,ex,.064,.089);
 tube(chassis,steel,ex.clone().lerp(mid,.14),ex,.092,.078);
 tube(chassis,black,ex,ex.clone().add(V(0,.004,.019)),.055);
 const tankY=dirt?.939:cruise?.827:.898;
 fairing(chassis,decal,[[-.59,tankY,.016,.02],[-.388,tankY+.025,.208,.14],[-.19,tankY+.03,dirt?.16:.226,.173],[.067,tankY,.161,.117],[.227,seat[0]-.049,.09,.025]]);
 oval(chassis,steel,0,tankY+.201,-.177,.063,.009,.069);
 const sy=seat[0],up=cruise?.026:sport?.196:.11;
 fairing(chassis,leather,[[.045,sy,.085,.041],[.277,sy,.171,.054],[.483,sy+.036,.169,.066],[.71,sy+up,.138,.054],[.86,sy+up,.012,.008]]);
 fairing(chassis,paintMat,[[.149,sy-.084,.119,.054],[.431,sy-.048,.19,.09],[.777,sy+up-.046,.136,.069],[.977,sy+up,.03,.014]]);
 box(chassis,tail,0,sy+up-.018,.92,.195,.029,.037);
 box(chassis,num,0,sy+up-.137,.893,.19,.135,.02).rotation.x=-.31;
 if(sport||dirt)fairing(chassis,decal,[[-.695,.849,.136,.069],[-.542,.729,.256,.163],[-.366,.671,.274,.235],[-.073,.72,.218,.117],[.087,.768,.157,.017]]);
 if(sport){
  fairing(chassis,paintMat,[[-.553,.56,.148,.02],[-.393,.427,.218,.173],[-.182,.292,.224,.12],[.23,.219,.142,.051]]);
  fairing(chassis,decal,[[-1.016,.885,.033,.013],[-.85,.915,.19,.068],[-.674,.966,.253,.139],[-.502,.998,.19,.064]]);
  const glass=standard(0x152d43,.68,.105,{transparent:true,opacity:.81});
  oval(chassis,glass,0,1.1,-.662,.175,.073,.242).rotation.x=-.52;
  for(const s of [-1,1]){
   const eye=group(chassis,s*.115,.933,-.878);eye.rotation.y=-s*.62;eye.rotation.z=s*.28;
   oval(eye,black,0,0,0,.123,.044,.031);box(eye,lamp,0,.007,-.028,.187,.019,.017);
   const wing=box(chassis,black,.255*s,.654,-.367,.028,.074,.315);wing.rotation.x=-.36;
   box(chassis,num,s*.277,.733,-.38,.009,.134,.183).rotation.x=-.12;
  }
 }else{
  const y=dirt?1.047:.941;
  if(dirt){box(chassis,paintMat,0,y,-.692,.294,.302,.055);box(chassis,num,0,y,-.722,.23,.17,.018)}
  tube(chassis,cruise?steel:black,V(0,y,-.567),V(0,y,-.75),dirt?.064:.137);
  oval(chassis,lamp,0,dirt?y+.108:y,-.752,dirt?.103:.115,dirt?.023:.113,.033);
 }
 batch(chassis);
 const pilot=rider(chassis,cfg,seat,grip,num,compact);
 const flame=mesh(chassis,new T.ConeGeometry(.067,.53,10),basic(0x30caff,5),ex.x,ex.y+.052,ex.z+.257);
 flame.rotation.x=1.36;flame.visible=false;
 const shadow=mesh(root,new T.PlaneGeometry(1.29,3.23),shadowMat,0,.012,0);shadow.rotation.x=-PI/2;
 root.traverse(o=>{if(o.isMesh&&o!==shadow){o.castShadow=!compact;if(compact)o.layers.set(1)}});
 lowDetail=false;
 return {root,lean,lift,chassis,wheels,flame,pilot,shadow};
}
function thumbnail(id){
 return canvas(460,145,(c,w,h)=>{
  const r=random(140+id);
  c.fillStyle=gradient(c,111,[['#181642','#6d43c7','#fa78b5'],['#ae4144','#ff9056','#ffda89'],['#214457','#82aab0','#c7d9c8']][id]);c.fillRect(0,0,w,h);
  if(id===1){c.fillStyle='#fff6bc';c.beginPath();c.arc(296,60,33,0,TAU);c.fill()}
  for(let j=0;j<3;j++)for(let x=-5;x<w;x+=id===2?9:24){
   const d=abs(x-245)/230,y=105-(r()*.68+.32)*(d+.12)*125+j*9;
   c.fillStyle=[['#534282','#2d245d','#151839'],['#d66d47','#ad4639','#59283a'],['#517a79','#2c5757','#112f39']][id][j];
   if(!id){
    c.fillRect(x,y,27,145-y);c.fillStyle=r()>.5?'#6ceaff':'#ff68ad';c.fillRect(x,y,2,115-y);
    for(let a=x+6;a<x+24;a+=6)for(let b=y+6;b<109;b+=8)if(r()>.42)c.fillRect(a,b,3,3);
   }else{
    c.beginPath();c.moveTo(x-28,130);
    if(id===1){c.lineTo(x-12,y);c.lineTo(x+22,y);c.lineTo(x+30,130)}
    else{c.lineTo(x,y);c.lineTo(x+26,130)}
    c.fill();
   }
  }
  c.fillStyle=['#191c3e','#7c4241','#233844'][id];c.fillRect(0,110,w,35);
  for(const s of [-1,1]){
   c.beginPath();c.moveTo(244,108);c.lineTo(244+s*194,145);c.lineTo(244+s*158,145);
   c.fillStyle=id===0?s>0?'#35fafe':'#fc39ac':'#ffdfad';c.fill();
  }
 });
}
function silhouette(i){
 const path=['M13 22 24 13 31 15 37 10 47 11 52 6 48 15 42 23 28 25 24 19Z','M10 14 26 16 34 10 44 12 46 18 36 24 25 23 21 18Z','M8 17 17 14 26 20 34 19 40 13 49 16 41 25 27 26Z','M5 9 29 13 41 9 48 11 42 20 32 23 25 17Z'][i];
 return `<svg viewBox="0 0 72 36"><circle cx="14" cy="24" r="9"/><circle cx="58" cy="24" r="9"/><path d="M14 24 31 22 47 13 58 24M48 14 45 6 40 5"/><path d="${path}" fill="currentColor"/></svg>`;
}
function showPilot(v){riderShown=v;preview.pilot.body.visible=v;$('showRider').textContent=v?'Hide rider':'Show rider'}
function updatePreview(){
 if(preview)release(preview.root);
 preview=bike(stage,type,paint);showPilot(riderShown);
 const [name,model,info,...stats]=models[type];
 $('className').textContent=name+' bike';$('model').textContent=model;$('engine').textContent=info;
 $('stats').innerHTML=stats.map((n,i)=>`<div><div class="statname">${['Top speed','Acceleration','Handling','Braking'][i]}<b>${n}${i?'':' km/h'}</b></div><div class="bar"><i style="width:${i?n:n/3.2}%"></i></div></div>`).join('');
 active('models',type);active('finish',paint.finish);active('decals',paint.decal);
 for(const k of ['body','trim']){
  const a=$(k+'Color');[...a.querySelectorAll('button')].forEach((b,i)=>b.classList.toggle('on',colors[i]===paint[k]));
  a.querySelector('input').value=paint[k];a.lastChild.style.backgroundColor=paint[k];
  a.lastChild.style.backgroundImage=colors.includes(paint[k])?'':'none';
 }
 for(const k of ['suit','helmet']){$(k).value=paint[k];$(k).parentElement.style.background=paint[k]}
 if(document.activeElement!==$('number'))$('number').value=paint.number;
}
function raceSetup(){active('trackList',track);active('difficulty',level);$('start').dataset.meta=tracks[track]+' / '+levels[level]}
models.forEach(([name],i)=>{const b=button('models',name,()=>{type=i;updatePreview()});b.insertAdjacentHTML('afterbegin',silhouette(i))});
for(const k of ['body','trim']){
 const id=k+'Color';
 colors.forEach(hex=>{const b=button(id,'',()=>{paint[k]=hex;updatePreview()});b.className='swatch';b.style.background=hex;b.setAttribute('aria-label',k+' '+hex)});
 const picker=document.createElement('label');picker.className='picker';picker.innerHTML=`+<input type="color" aria-label="Custom ${k} color">`;$(id).append(picker);
 picker.lastChild.oninput=e=>{paint[k]=e.target.value;updatePreview()};
}
['Gloss','Matte','Metallic','Chrome'].forEach((name,i)=>button('finish',name,()=>{paint.finish=i;updatePreview()}));
['Flames','Stripes','Camo','Checkers'].forEach((name,i)=>{
 const b=button('decals',name,()=>{paint.decal=i;updatePreview()});
 b.prepend(canvas(116,58,(c,w,h)=>pattern(c,w,h,i,'#0000','#dce8f0')));
});
for(const k of ['suit','helmet'])$(k).oninput=e=>{paint[k]=e.target.value;riderShown=true;updatePreview()};
$('number').oninput=e=>{const n=clamp(floor(Number(e.target.value)||0),0,99);if(e.target.value!=='')e.target.value=n;paint.number=n;updatePreview()};
$('number').onblur=()=>$('number').value=paint.number;
$('showRider').onclick=()=>showPilot(!riderShown);
$('reset').onclick=()=>{paint=defaults();riderShown=false;updatePreview()};
tracks.forEach((name,i)=>{
 const b=button('trackList',name,()=>{track=i;raceSetup()});
 b.className='track';b.prepend(thumbnail(i));
});
levels.forEach((name,i)=>button('difficulty',name,()=>{level=i;raceSetup()}));
all('#tabs button').forEach((b,i)=>b.onclick=()=>{$('garage').dataset.tab=i;active('tabs',i)});
$('screen').onpointerdown=e=>{if(mode==='garage'){drag=e.clientX;e.target.setPointerCapture(e.pointerId)}};
$('screen').onpointermove=e=>{if(drag!==null){turn+=(e.clientX-drag)*.012;drag=e.clientX;rest=4}};
$('screen').onlostpointercapture=()=>drag=null;
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{$('full').hidden=true}
};
if(!document.fullscreenEnabled)$('full').hidden=true;
function garage(){
 mode='garage';studio.visible=true;paused=false;sun.castShadow=true;
 $('end').hidden=$('hud').hidden=true;$('garage').hidden=false;
 scene.background=new T.Color(0x09131f);scene.fog=new T.FogExp2(0x0c1723,.085);
 sun.position.set(-3,6,4);sun.target.position.set(0,0,0);shadowRange(3);
 sun.intensity=2.1;hemi.intensity=1.26;sun.color.set(0xeaf4ff);bloom.strength=.29;
 camera.fov=36;resize();camera.up.copy(Y);
}
function garageFrame(dt){
 if(drag===null&&(rest-=dt)<0)turn+=dt*.215;
 stage.rotation.y=turn;
 const d=max(1.365/(viewWidth*camera.aspect),(riderShown?1.15:.89)/viewHeight)/Math.tan(PI*.1);
 const h=riderShown?.76:.57;
 camera.position.set(0,h+d*.205,d*.979);camera.lookAt(0,h,0);
}
const L=1024,edge=7.1,limit=9.05,finish=L*3;
const paths=[
 [[-121,15],[-121,-88],[-88,-142],[36,-147],[117,-103],[127,-24],[49,46],[58,104],[1,149],[-91,126],[-121,88]],
 [[-119,55],[-119,-45],[-91,-117],[-14,-137],[46,-90],[114,-103],[157,-50],[94,42],[138,114],[49,156],[-9,92],[-95,130]],
 [[-151,12],[-150,-81],[-85,-146],[10,-96],[111,-141],[164,-81],[130,-6],[57,10],[38,64],[87,131],[-6,153],[-113,96],[-151,65]]
];
let world,samples,player,racers,sky,wetMirror,beam,particles,skids,rain,confetti,scenery;
let elapsed,countdown,rank,camMode,penalty,flash,flashLeft,crash,finishTime,order,camReset,look=V(),eye=V(),seed;
const nearGap=(a,b)=>mod(a-b+L/2,L)-L/2;
function course(){
 const path=new T.CatmullRomCurve3(paths[track].map(([x,z])=>V(x,0,z)),true);
 path.arcLengthDivisions=3000;
 const scale=L/path.getLength(),p=Array.from({length:L},(_,i)=>path.getPointAt(i/L).multiplyScalar(scale));
 const t=p.map((_,i)=>p[(i+1)%L].clone().sub(p[(i+L-1)%L]).normalize());
 samples=p.map((point,i)=>{
  const f=t[i],right=V(-f.z,0,f.x),curve=t[(i+7)%L].clone().sub(t[(i+L-7)%L]).dot(right)/14;
  const bank=clamp(curve*4.9,-.145,.145),angle=Math.atan2(-f.x,-f.z);
  let sharp=0;
  for(let j=0;j<=66;j+=6)sharp=max(sharp,abs(t[(i+j+6)%L].clone().sub(t[(i+j+L-6)%L]).dot(V(-t[(i+j)%L].z,0,t[(i+j)%L].x)))/12);
  return {point,right,f,angle,bank,curve,sharp};
 });
}
function at(d,x=0,h=0){
 const k=mod(d,L),i=floor(k),a=samples[i],b=samples[(i+1)%L],f=k-i;
 return V(mix(a.point.x,b.point.x,f)+x*mix(a.right.x,b.right.x,f),h-x*mix(a.bank,b.bank,f),mix(a.point.z,b.point.z,f)+x*mix(a.right.z,b.right.z,f));
}
const sample=d=>samples[floor(mod(d,L))];
function yaw(d){
 const a=sample(d).angle,b=sample(d+1).angle;
 return a+(mod(b-a+PI,TAU)-PI)*mod(d,1);
}
function roadTexture(){
 const t=texture(512,1024,(c,w,h)=>{
  const rnd=random(82);c.fillStyle=['#343747','#554947','#28323b'][track];c.fillRect(0,0,w,h);
  for(let j=0;j<130000;j++){c.fillStyle=rnd()<.5?'#ffffff13':'#0000002c';c.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*3)}
  for(let i=0;i<90;i++){c.fillStyle='#02041509';c.fillRect(rnd()*w,0,rnd()*12,h)}
  if(track===2)for(let i=0;i<240;i++){c.fillStyle='#89aec124';c.fillRect(rnd()*w,rnd()*h,4+rnd()*58,1+rnd()*3)}
 });
 t.wrapT=T.RepeatWrapping;return t;
}
function ribbon(left,right,height,material){
 const p=[],uv=[],idx=[];
 for(let i=0;i<=L;i++){
  for(const x of [left,right])p.push(...at(i,x,height).toArray());
  uv.push(0,i/24,1,i/24);
  if(i){const k=i*2;idx.push(k-2,k-1,k,k,k-1,k+1)}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setIndex(idx);g.computeVertexNormals();const o=mesh(world,g,material);o.receiveShadow=true;return o;
}
function cityTexture(){
 const t=texture(256,512,(c,w,h)=>{
  c.fillStyle='#161931';c.fillRect(0,0,w,h);const r=random(14);
  for(let y=9;y<h;y+=19)for(let x=6;x<w;x+=16){
   c.fillStyle=r()<.55?'#242841':['#ffe9ab','#38c4ff','#eb70de','#8296fa'][floor(r()*4)];c.fillRect(x,y,10,9);
  }
 });return t;
}
function makeWorld(){
 const city=track===0,wet=track===2,rnd=random(89+track);
 world=group(scene);course();
 const horizon=[0x393461,0xfab38c,0x879fa9][track];
 scene.fog=new T.FogExp2(horizon,city?.008:wet?.009:.0058);scene.background=new T.Color(horizon);
 hemi.intensity=city?.89:wet?1.37:1.7;sun.intensity=city?1.1:wet?1.32:3.05;
 sun.color.set([0x99caff,0xffcb8b,0xd8efff][track]);shadowRange(12);bloom.strength=city?.54:.32;
 const skyTex=texture(2048,768,(c,w,h)=>{
  c.fillStyle=gradient(c,410,[['#030522','#080c31','#181749','#543467'],['#393d77','#925687','#ff9066','#ffd6ab'],['#213448','#354d60','#718797','#a0afb4']][track]);c.fillRect(0,0,w,h);
  if(city)for(let i=0;i<1250;i++){c.fillStyle='#b9daff';c.fillRect(rnd()*w,rnd()*340,1.5,1.5)}
  if(!wet){c.fillStyle=city?'#bbecff':'#fff4ba';c.beginPath();c.arc(472,city?290:345,city?18:33,0,TAU);c.fill()}
 });
 sky=mesh(world,new T.SphereGeometry(460,48,24),basic(0xffffff,1,{map:skyTex,side:T.BackSide,fog:false,depthWrite:false}));sky.renderOrder=-10;
 const road=standard(0xffffff,wet?.44:.08,wet?.16:city?.47:.85,{map:roadTexture(),transparent:wet,opacity:wet?.78:1});
 ribbon(-edge,edge,0,road);
 wetMirror=null;
 if(wet){
  wetMirror=new Reflector(new T.PlaneGeometry(650,650),{textureWidth:512,textureHeight:320,color:0xa8bcd3,clipBias:.004});
  wetMirror.rotation.x=-PI/2;wetMirror.position.y=-1.12;world.add(wetMirror);
 }
 const dirt=standard([0x30313e,0xd89857,0x40633d][track],0,.95);
 for(const s of [-1,1])ribbon(s<0?-10:edge,s<0?-edge:10,-.014,dirt);
 box(world,dirt,0,-1.73,0,1000,1,1000);
 const types=new Map(),tmp=new T.Object3D(),lit=basic(0xffffff,1.9),flat=basic(0xffffff),mat=standard(0xffffff,.12,.71);
 const tower=city?basic(0xffffff,1.12,{map:cityTexture()}):null;
 const cone=new T.ConeGeometry(1,1,7,1,true),trunk=new T.CylinderGeometry(1,1,1,5,1,true),rock=new T.CylinderGeometry(.72,1,1,7);
 function add(g,m,col,pos,w,h,d,angle=0,roll=0){
  let bucket=types.get(m);if(!bucket)types.set(m,bucket=new Map());
  let arr=bucket.get(g);if(!arr)bucket.set(g,arr=[]);
  tmp.position.copy(pos);tmp.rotation.set(0,angle,roll,'YXZ');tmp.scale.set(w,h,d);tmp.updateMatrix();
  arr.push([tmp.matrix.clone(),new T.Color(col)]);
 }
 function bar(i,x,y,w,h,d,color,m=mat){
  add(cube,m,color,at(i,x,y),w,h,d,yaw(i),-sample(i).bank);
 }
 const hue=[0x32f9fc,0xff5929,0xafff55][track];
 for(let i=0;i<L;i++){
  if(i%8===0)for(const s of [-1,1])bar(i,2.39*s,.016,.114,.018,3.1,0xf6f6ed,flat);
  for(const s of [-1,1]){
   const turn=sample(i).curve;
   if(i%2===0){
    bar(i,s*6.85,.025,.145,.02,2.08,0xf9f5df,flat);
    bar(i,s*7.26,.035,.51,.066,2.12,i%4?0xffffff:city?0x1384ad:0xeb392c);
    bar(i,s*9.83,.41,.55,.93,2.45,city?0x263149:i%6?0x9ca6ab:0x454c56);
    bar(i,s*9.81,.905,.565,.072,2.45,city?s===1?0x18fff1:0xff369e:i%4?0xffffff:hue,city?lit:flat);
   }
   if(i%12===0&&abs(turn)>.009&&s*turn<0){
    bar(i,s*9.8,1.69,.19,1.54,.19,0x293341);
    const g=at(i,s*9.58,1.92),a=yaw(i)-s*.87;
    add(cube,flat,0x0e192b,g,1.98,1.13,.15,a);
    for(let n=-1;n<=1;n++)for(const k of [-1,1]){
     const v=V(n*.53,k*.185,.102).applyAxisAngle(Y,a).add(g);
     add(cube,lit,hue,v,.49,.128,.049,a,s*k*.79);
    }
   }
   if(i%24===0&&(city||i%72===0)){
    bar(i,s*10.43,3.1,.146,7.5,.146,0x343e50);
    bar(i,s*8.89,6.64,3.35,.18,.24,0x435268);
    bar(i,s*7.71,6.53,1.23,.115,.34,0xc2f7ff,lit);
   }
   if(city&&i%12===0){
    for(let j=0;j<2;j++){
     const x=s*(20+rnd()*4+j*21),h=14+rnd()*56,w=8+rnd()*6;
     const pos=at(i,x);pos.y=h*.5-2;
     add(cube,tower,0xffffff,pos,w,h,10+rnd()*2,yaw(i));
     const light=at(i,s*(abs(x)-w/2-.15));light.y=h*.4;
     add(cube,lit,[0xff3399,0x27eaff,0x9066ff][floor(rnd()*3)],light,.18,h*.84,.21,yaw(i));
    }
   }else if(wet&&i%3===0){
    for(let j=0;j<3;j++){
     const pos=at(i+rnd()*2,s*(13+rnd()*5+j*8)),h=7+rnd()*15;
     pos.y=h*.22-1;add(trunk,mat,0x473932,pos,.28,h*.54,.28);
     for(let q=0;q<3;q++){
      pos.y=h*(.39+q*.21)-.7;const r=h*(.234-q*.038);
      add(cone,mat,[0x163c39,0x1b4e46,0x26604d][q],pos,r,h*.56,r,rnd()*PI);
     }
    }
   }else if(!wet&&!city){
    if(i%23===0){
     const pos=at(i,s*(29+rnd()*13)),h=12+rnd()*35;
     pos.y=h/2-3;add(rock,mat,0xbb6040,pos,11+rnd()*6,h,14,yaw(i));
     pos.y=h-3;add(rock,mat,0xe89052,pos,10,2,12,yaw(i));
    }
    if(i%6===0){
     const pos=at(i,s*(12+rnd()*6)),h=2+rnd()*3;
     pos.y=h*.5-1;add(cyl,mat,0x518146,pos,.24,h,.24);
     for(const k of [-1,1]){
      const a=pos.clone();a.x+=k*.31;a.y+=k*.34;
      add(cube,mat,0x52874a,a,.78,.28,.28);a.x+=k*.39;a.y+=.51;add(cyl,mat,0x60954b,a,.147,1.23,.147);
     }
    }
   }
  }
 }
 for(let i=0;i<4;i++){
  const d=i*L/4;
  const banner=basic(0xffffff,1.45,{map:texture(1024,104,c=>{
   c.fillStyle='#081826';c.fillRect(0,0,1024,104);c.fillStyle='#55ffde';c.font='italic 1000 76px Arial';c.textAlign='center';
   c.fillText(i?`///   CHECKPOINT  0${i}   ///`:'///   MOTO RUSH   ///',510,80);
  })});
  for(const s of [-1,1]){
   bar(d,s*9.64,3,.55,6,.55,0x1b2839);
   bar(d,s*9.3,3,.12,6,.15,hue,lit);
  }
  bar(d,0,5.95,20,1.78,.51,0xffffff,banner);
  bar(d,0,5.02,19,.086,.24,hue,lit);
  if(i)bar(d,0,.018,14,.016,.2,hue,flat);
 }
 for(let i=0;i<28;i++)for(let j=0;j<3;j++)bar(j*.5-.5,i*.5-6.75,.031,.5,.022,.51,(i+j)%2?0x10141a:0xffffff,flat);
 for(let i=0;i<8;i++)bar(-3-floor(i/2)*4,(i%2?1:-1)*2.2,.02,2.1,.012,.16,0xffffff,flat);
  // Hanging shop banners across the road (Gokuldham-style)
  const shops=[
   {name:'GADA ELECTRONICS',sub:'TV  ·  FRIDGE  ·  AC',bg1:'#0b2f57',bg2:'#123c6b',fg:'#ffffff',accent:'#ffd23f'},
   {name:'SODHI GARAGE',sub:'REPAIR  ·  PAINT  ·  SERVICE',bg1:'#121212',bg2:'#2b2b2b',fg:'#ffe14d',accent:'#ff6b00'},
   {name:'BHIDE ONLINE COACHING',sub:'CLASSES  ·  TUITION  ·  RESULT',bg1:'#4d1010',bg2:'#7a1f1f',fg:'#fff3c4',accent:'#ffd23f'}
  ];
  const bannerMats=shops.map(shop=>basic(0xffffff,1.35,{
   side:T.DoubleSide,
   map:texture(1024,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,shop.bg1);g.addColorStop(1,shop.bg2);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.strokeStyle=shop.accent;c.lineWidth=12;c.strokeRect(12,12,w-24,h-24);
    c.fillStyle=shop.accent;c.fillRect(12,h-34,w-24,10);
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=shop.fg;
    let size=118;
    do{c.font=`900 ${size}px Arial`;size-=4}while(c.measureText(shop.name).width>w-90&&size>34);
    c.fillText(shop.name,w/2,h*.43);
    c.fillStyle=shop.accent;c.font='700 32px Arial';
    c.fillText(shop.sub,w/2,h*.72);
   })
  }));
  const bannerGeo=new T.PlaneGeometry(17.4,2.6);
  for(let k=0;k<10;k++){
   const d=26+k*(L/10);
   const board=mesh(world,bannerGeo,bannerMats[k%3],0,0,0);
   board.position.copy(at(d,0,6.05));board.rotation.y=yaw(d);
   bar(d,0,7.45,19.1,.12,.12,0x2b3444);
   for(const side of [-1,1])bar(d,side*9.55,3.65,.16,7.6,.16,0x2b3444);
  }

 scenery=[];
 for(const [m,geos] of types)for(const [g,arr] of geos){
  const chunk=arr.length>900?Math.ceil(arr.length/4):arr.length;
  for(let i=0;i<arr.length;i+=chunk){
   const slice=arr.slice(i,i+chunk),o=new T.InstancedMesh(g,m,slice.length);
   slice.forEach(([matrix,col],j)=>{o.setMatrixAt(j,matrix);o.setColorAt(j,col)});world.add(o);
   if(chunk<arr.length){o.computeBoundingSphere();scenery.push(o)}
  }
 }
 beam=null;
 if(city){
  beam=new T.SpotLight(0xc8eaff,340,42,.39,.69,1.4);world.add(beam,beam.target);
 }
 effects();
}
const names=['YOU','Mika','Rafa','Nova','Axel','Juno','Ezra','Luca'];
const rivals=['#00caeb','#ffbd12','#9471ff','#65ee55','#ff519a','#ff681d','#457aff'];
const keys=new Set(),held=new Map(),gear=v=>v<-.5?'R':v<.5?'N':min(6,1+floor(v/14));
const down=(...codes)=>codes.some(k=>keys.has(k)||[...held.values()].includes(k));
const time=t=>{
 if(!Number.isFinite(t))return '--:--.---';
 const v=round(max(0,t)*1000);
 return `${String(floor(v/60000)).padStart(2,'0')}:${String(floor(v/1000)%60).padStart(2,'0')}.${String(v%1000).padStart(3,'0')}`;
};
let accumulator=0,goLeft=0,tvPoint=null,tvDist=0,history=[],tape=null,captureAt=0,watch=null,cutaway=0;
function initRacers(){
 const used=new Set([paint.number]),palette=new Set([paint.body.toLowerCase()]);
 racers=names.map((name,i)=>{
  let number=paint.number,color=paint.body;
  if(i){
   number=[0,11,64,9,35,88,72,16][i];while(used.has(number))number=(number+1)%100;used.add(number);
   color=rivals[i-1];if(palette.has(color))color='#b2ffcb';palette.add(color);
  }
  const cfg=i?{...defaults(),body:color,trim:i%2?'#e3f2fa':'#202230',suit:color,helmet:i%2?color:'#ffffff',decal:i%4,number}:paint;
  const slot=i?i-1:7;
  const model=bike(world,i?[0,0,1,0,2,3,1,0][i]:type,cfg,!!i);
  return {i,name,color,number,model,skill:.89+seed()*.11,top:[60,73,84][level]*(.94+seed()*.07),
   line:(seed()-.5)*7.6,aggression:[.34,.57,.84][level]*(.84+seed()*.32),mistake:0,stumble:0,nextError:4+seed()*13,
   s:-4.1-floor(slot/2)*4,x:(slot%2?1:-1)*2.2,v:0,vx:0,lean:0,boost:false,nitro:1,wheelie:0,sliding:false,
   check:1,laps:[],lapStart:0,best:Infinity,done:0,cool:0,pass:0,passSide:1,impact:0};
 });
 player=racers[0];rank=8;
}
function message(text,seconds=1.2){flash=text;flashLeft=seconds}
function raceStart(){
 clearInputs();audioStart();disposeRace();$('garage').hidden=$('end').hidden=true;$('hud').hidden=false;
 studio.visible=false;mode='race';paused=false;sun.castShadow=false;seed=random(234+track*7+level+round(Math.random()*180));
 elapsed=penalty=goLeft=flashLeft=accumulator=finishTime=cutaway=captureAt=0;countdown=3;flash='';
 crash=tape=watch=tvPoint=null;history=[];camMode=0;
 makeWorld();initRacers();resize();changeCam(0);camReset=true;
 for(const a of racers)pose(a);
 camera.fov=63;updateCamera(0);hud();drawMap();
}
function disposeRace(){
 watch=null;crash=null;
 if(world){wetMirror?.dispose();release(world);world=null}
 const c=$('fx').getContext('2d');c.clearRect(0,0,W,H);
}
function leaveRace(){
 clearInputs();disposeRace();garage();updateAudio(0);
}
function updatePlayer(dt){
 const a=player,stats=models[type],surface=abs(a.x)>edge,wet=track===2;
 const gas=down('KeyW','ArrowUp'),brake=down('KeyS','ArrowDown');
 const steer=Number(down('KeyD','ArrowRight'))-Number(down('KeyA','ArrowLeft'));
 const road=sample(a.s),top=stats[3]/3.6,grip=surface?(type===3?.83:.54):wet?.91:1;
 a.sliding=down('ShiftLeft','ShiftRight')&&a.v>9;
 a.boost=down('Space')&&a.nitro>0&&!brake&&!a.sliding&&!surface&&a.v>=0&&a.cool<=0;
 a.nitro=clamp(a.nitro+dt*(a.boost?-.265:.045),0,1);
 if(a.nitro===0)a.cool=2.4;
 a.cool-=dt;
 const thrust=stats[4]*.156,dragForce=thrust*(a.v/top)**2;
 let force=(gas||a.boost?thrust*grip:0)-sign(a.v)*dragForce+(a.boost?17:0);
 if(brake)force=a.v>0?-stats[6]*.305*grip:-6;
 if(a.sliding)force-=13;
 if(!gas&&!brake&&!a.boost)force-=sign(a.v)*min(3,abs(a.v)/dt);
 if(surface)force-=a.v*(type===3?.5:1.02);
 a.v=clamp(a.v+force*dt,-9,top*(a.boost?1.25:1.09));
 const steerSpeed=min(abs(a.v)*.62,10.8+stats[5]*.054)*(a.sliding?1.36:1);
 const drift=road.curve*a.v*a.v*.071*(a.sliding?1.55:1)/grip;
 a.vx=damp(a.vx,steer*steerSpeed*grip-clamp(drift,-17,17),a.sliding?3.25:8.1*grip,dt);
 if(abs(a.v)<.5)a.vx=0;
 const bend=road.curve*a.v*abs(a.v)*.0037;
 a.lean=damp(a.lean,clamp((steer*.61+bend)*min(1,abs(a.v)/9),-.87,.87),7.3,dt);
 a.wheelie=damp(a.wheelie,(gas||a.boost)&&a.v>0&&a.v<18?.27*sin(a.v*PI/18):0,9,dt);
}
function updateAI(a,dt){
 const now=sample(a.s),ahead=sample(a.s+24);
 a.pass-=dt;a.mistake=max(0,a.mistake-dt);a.stumble=max(0,a.stumble-dt);
 if(elapsed>a.nextError&&abs(now.curve)>.007){
  a.nextError=elapsed+[8,14,21][level]+seed()*13;
  a.mistake=.68+seed()*.64;
  if(seed()<[.28,.16,.09][level])a.stumble=1.08;
 }
 let line=a.line*.69+sin(a.s*.024+a.i)*1.25+clamp(ahead.curve*135,-3.4,3.4);
 if(a.mistake)line=-sign(now.curve||1)*7.82;
 const band=clamp((player.s-a.s)/650,-.046,.046);
 let goal=a.top*a.skill*(1+band)/sqrt(1+max(0,now.sharp-.005)*[39,29,19][level]);
 if(a.stumble)goal=9;
 if(abs(a.x)>edge)goal*=.65;
 let obstacle=Infinity,passTarget=null;
 for(const b of racers){
  if(b===a||b.done)continue;
  const gap=nearGap(b.s,a.s),dx=b.x-a.x;
  if(gap>0&&gap<24&&abs(dx)<1.8&&gap<obstacle){
   obstacle=gap;passTarget=b;
  }else if(gap<0&&gap>-15&&gap<-5&&b.v>a.v+1&&a.pass<=0){
   line=mix(line,b.x,a.aggression*.77);
  }
  if(abs(gap)<4.5&&abs(dx)<2.16)line=a.x-(sign(dx)||1)*(2.3-abs(dx));
 }
 if(passTarget){
  if(a.pass<=0){
   a.passSide=abs(passTarget.x)>3?-sign(passTarget.x):(a.x>=passTarget.x?1:-1);
   a.pass=.72+a.aggression*.7;
  }
  line=passTarget.x+a.passSide*(2.38+a.aggression);
  if(obstacle<7&&abs(passTarget.x-a.x)<1.21)goal=min(goal,max(0,passTarget.v+(obstacle-4)*2.8));
 }else if(a.pass>0)line=a.x+a.passSide*1.25;
 line=clamp(line,a.mistake?-7.84:-6.27,a.mistake?7.84:6.27);
 a.boost=now.sharp<.009&&a.v>39&&a.nitro>.05&&obstacle>10&&!a.stumble&&(a.boost||a.nitro>.68);
 a.nitro=clamp(a.nitro+dt*(a.boost?-.39:.053),0,1);if(a.boost)goal*=1.135;
 a.v+=clamp(goal-a.v,-26*dt,dt*((10.5+level*1.72)*a.skill+(a.boost?7:0)));
 a.vx=damp(a.vx,clamp((line-a.x)*2.35,-8,8)*min(1,a.v/10),6.5,dt);
 a.lean=damp(a.lean,clamp(a.v*a.v*now.curve*.006+a.vx*.059,-.77,.77),6,dt);
 a.wheelie=damp(a.wheelie,elapsed<1.4?.17*sin(elapsed*2.24):0,9,dt);
}
function crashStart(){
 const a=player,b=a.model,p=b.pilot;
 pose(a);world.updateMatrixWorld(true);
 const pos=p.body.getWorldPosition(V()),q=p.body.getWorldQuaternion(new T.Quaternion());
 const drift=sample(a.s).f.clone().multiplyScalar(min(a.v*.21,16)).addScaledVector(sample(a.s).right,-sign(a.x)*4);
 drift.y=5.1;
 crash={t:0,pos,q,velocity:drift,origin:p.body.position.clone(),side:sign(a.x),spin:V(4.1,1.7,sign(a.x)*3.1)};
 world.attach(p.body);a.v=a.vx=a.wheelie=0;a.boost=false;a.sliding=false;penalty+=2;
 for(let i=0;i<28;i++)emit('spark',at(a.s,a.x,.42),1);
 message('CRASH  +2.0 s',2);tvPoint=null;
}
function tumble(dt){
 const c=crash,p=player.model.pilot,step=dt*(c.t<1?.34:.64);c.t+=dt;
 c.velocity.y-=15*step;c.pos.addScaledVector(c.velocity,step);
 const floorY=-player.x*sample(player.s).bank+.35;
 if(c.pos.y<floorY){c.pos.y=floorY;c.velocity.y=abs(c.velocity.y)*.34;c.velocity.x*=.86;c.velocity.z*=.86;c.spin.multiplyScalar(.79)}
 c.q.multiply(new T.Quaternion().setFromEuler(new T.Euler(c.spin.x*step,c.spin.y*step,c.spin.z*step)));
 p.body.position.copy(c.pos);p.body.quaternion.copy(c.q);
 p.joints.forEach((j,i)=>j.rotation.set(sin(c.t*8+i)*1.12,0,(i<2?1:-1)*cos(c.t*7+i)*.74));
 if(c.t>=2){
  player.model.chassis.add(p.body);p.body.position.copy(c.origin);p.body.quaternion.identity();p.joints.forEach(j=>j.rotation.set(0,0,0));
  const safe=[0,-2,2,-4,4,-6,6].find(x=>racers.slice(1).every(a=>abs(nearGap(a.s,player.s))>3||abs(a.x-x)>1.35));
  player.x=safe??0;player.lean=0;player.v=8;player.impact=.8;crash=null;camReset=true;message('BACK ON TRACK',.77);
 }
}
function collide(a,b){
 const dz=nearGap(b.s,a.s),dx=b.x-a.x;
 if(abs(dz)>=2.47||abs(dx)>=1.14)return;
 const ax=1.14-abs(dx),az=2.47-abs(dz),sgn=sign(dx)||1;
 if(ax<az&&abs(dx)>.18){
  const mid=clamp((a.x+b.x)/2,-limit+.572,limit-.572);
  a.x=mid-sgn*.571;b.x=mid+sgn*.571;
  if((a.vx-b.vx)*sgn>0){a.vx=-sgn*1.6;b.vx=sgn*1.6}
 }else{
  const front=dz>0?b:a,back=dz>0?a:b;
  back.s-=az+.001;
  if(back.v>front.v){const bump=min(2,(back.v-front.v)*.14);back.v=max(0,front.v-.6);front.v+=bump}
  if(back.i){back.pass=1;back.passSide=front.x>0?-1:1}
 }
 if(!a.i&&a.impact<=0){a.impact=.22;a.v*=.97;emit('spark',at(a.s,a.x,.38),.5)}
}
function progress(a){
 while(a.s>=a.check*L/4){
  if(a.check%4===0){
   const t=elapsed-a.lapStart;a.laps.push(t);a.best=min(a.best,t);a.lapStart=elapsed;
   if(a.laps.length===3){a.done=elapsed+(a.i?0:penalty);a.boost=false}
   else if(!a.i)message('LAP '+(a.laps.length+1)+'  /  3');
  }
  a.check++;
 }
}
function stepRace(dt){
 elapsed+=dt;
 for(const a of racers){
  if(a.done||(!a.i&&crash))continue;
  a.impact=max(0,a.impact-dt);
  if(a.i)updateAI(a,dt);else updatePlayer(dt);
  a.x+=a.vx*dt;
  a.s+=a.v*dt*max(.76,1-abs(a.vx)*.003-(a.sliding?.098:0));
  if(abs(a.x)>=limit){
   a.x=sign(a.x)*limit;
   if(!a.i&&a.v>29&&a.impact<=0&&(abs(a.vx)>4.6||a.v>52)){crashStart();continue}
   a.vx=-sign(a.x)*4.8;a.x*=.988;a.v*=.77;
   if(!a.i){a.impact=.28;for(let i=0;i<7;i++)emit('spark',at(a.s,a.x,.27),1)}
  }
 }
 for(let pass=0;pass<3;pass++)for(let i=0;i<7;i++)for(let j=i+1;j<8;j++){
  const a=racers[i],b=racers[j];if(!a.done&&!b.done)collide(a,b);
 }
 for(const a of racers)if(!a.done)progress(a);
 if(player.done){mode='finish';finishTime=0;camReset=false;$('hud').hidden=true;clearInputs();return}
 const next=1+racers.slice(1).filter(a=>a.s>player.s).length;
 if(next<rank&&!crash&&elapsed>1.1){
  message('OVERTAKE!',1.1);cutaway=1.12;
 }
 rank=next;
}
function pose(a){
 const b=a.model,road=sample(a.s),bank=road.bank;
 b.root.visible=!a.done||!a.i;
 b.root.position.copy(at(a.s,a.x,.035));
 const slip=clamp(a.vx/max(12,abs(a.v)),-.48,.48);
 b.root.rotation.set(0,yaw(a.s)-slip*(a.sliding?1.84:.7),-bank,'YXZ');
 b.lean.rotation.z=a.i&&a.stumble?-1.16*sin(a.stumble*PI/1.08):!a.i&&crash?crash.side*min(1.37,crash.t*4.5):-a.lean;
 b.lift.rotation.x=a.wheelie;
 b.wheels.forEach(o=>o.rotation.x=-a.s/.34);
 b.flame.visible=a.boost||a.v>12&&sin(clock*16+a.i)>.96;
 b.flame.scale.setScalar(a.boost?.85+.29*sin(clock*48):.32);
 if(!a.i)b.pilot.torso.visible=b.pilot.head.visible=camMode!==1||!!crash||mode!=='race';
}
const dummy=new T.Object3D(),colorTmp=new T.Color();
function pool(n,g,m){
 const obj=new T.InstancedMesh(g,m,n);obj.frustumCulled=false;obj.count=0;world.add(obj);
 return {obj,n,items:[],index:0};
}
function effects(){
 particles={spark:pool(120,cube,basic(0xffae28,4)),smoke:pool(86,new T.IcosahedronGeometry(1,1),basic(0xa4b4bc,1,{transparent:true,opacity:.14,depthWrite:false}))};
 skids=pool(540,cube,basic(0x090d12,1,{transparent:true,opacity:.63,depthWrite:false}));
 rain=null;
 if(track===2){
  rain=pool(1150,cube,basic(0xc3ecff,1,{transparent:true,opacity:.39,depthWrite:false}));
  rain.obj.layers.set(1);
  for(let i=0;i<rain.n;i++)rain.items.push(V(seed()*52-26,seed()*20,seed()*52-26));
 }
}
function emit(kind,p,k){
 const pool=particles[kind],smoke=kind==='smoke';if(pool.items.length>=pool.n)return;
 const v=V((Math.random()-.5)*4,Math.random()*(smoke?1.6:4),Math.random()*3-1.5);
 pool.items.push({p,v,life:(smoke?.74:.31)*k,age:0});
}
function put(pool,i,p,w,h,d,rx=0,ry=0,rz=0){
 dummy.position.copy(p);dummy.scale.set(w,h,d);dummy.rotation.set(rx,ry,rz,'YXZ');dummy.updateMatrix();pool.obj.setMatrixAt(i,dummy.matrix);
}
function upload(p,n){p.obj.count=n;p.obj.instanceMatrix.needsUpdate=true}
function updateEffects(dt){
 const a=player;
 if(!watch&&mode==='race'&&!crash){
  if(a.sliding||abs(a.lean)>.78){
   if(abs(a.lean)>.78)for(let i=0;i<3;i++)emit('spark',at(a.s-.16,a.x+sign(a.lean)*.41,.08),1);
   if(a.sliding){
    emit('smoke',at(a.s-.97,a.x,.14),1);
    put(skids,skids.index++%skids.n,at(a.s-.84,a.x,.033),.16,.012,max(.3,a.v*dt+.12),0,yaw(a.s)-a.vx/max(12,a.v),-sample(a.s).bank);
    upload(skids,min(skids.index,skids.n));
   }
  }
  for(const ai of racers.slice(1))if(ai.stumble)emit('smoke',at(ai.s,ai.x,.38),1);
 }
 for(const [kind,system] of Object.entries(particles)){
  const smoke=kind==='smoke';let n=0;
  for(const o of system.items){
   o.age+=dt;if(o.age>=o.life)continue;
   o.p.addScaledVector(o.v,dt);if(!smoke)o.v.y-=11*dt;
   const size=smoke?.087+o.age*.59:.025*(1-o.age/o.life);
   put(system,n,o.p,size,size,smoke?size:size*7,o.age*5,o.v.x,o.age*3);system.items[n++]=o;
  }
  system.items.length=n;upload(system,n);
 }
 if(rain){
  const center=camera.position;
  rain.items.forEach((o,i)=>{
   o.y=mod(o.y-dt*24,20);o.x=mod(o.x+26-dt*2,52)-26;
   put(rain,i,V(center.x+o.x,o.y-3,center.z+o.z),.014,.54,.014,.08,0,-.12);
  });upload(rain,rain.n);
 }
}
function speedLines(){
 const c=$('fx').getContext('2d');c.clearRect(0,0,W,H);
 if(mode!=='race'||watch)return;
 const n=clamp((player.v-49)/44+(player.boost?.49:0),0,1);
 if(n<=0)return;
 c.strokeStyle=player.boost?'#8ffeff':'#edfaff';c.lineWidth=1.3;c.globalAlpha=.29*n;
 for(let i=0;i<floor(85*n);i++){
  const a=i*2.406,r=.35+mod(i*.613+clock*1.22,.38),x=cos(a)*W,y=sin(a)*H;
  c.beginPath();c.moveTo(W/2+x*r,H/2+y*r);c.lineTo(W/2+x*(r+.065*n),H/2+y*(r+.065*n));c.stroke();
 }c.globalAlpha=1;
}
function snapshot(){
 const p=player.model.pilot;
 return {t:elapsed,states:racers.map(a=>[a.s,a.x,a.vx,a.v,a.lean,a.wheelie,a.boost,a.sliding,a.stumble]),fall:crash?{p:p.body.position.clone(),q:p.body.quaternion.clone(),j:p.joints.map(o=>o.quaternion.clone()),z:player.model.lean.rotation.z}:null};
}
function record(dt){
 if(elapsed>=captureAt){history.push(snapshot());captureAt=elapsed+.032}
 while(history.length&&elapsed-history[0].t>3.45)history.shift();
 if(cutaway>0){
  cutaway-=dt;
  if(cutaway<=0&&history.length>3)saveClip('OVERTAKE');
 }
}
function saveClip(label){
 if(history.length<3)return;
 tape={frames:history.slice(),label};
 if(camMode===4&&!crash)playClip();
}
function playClip(){
 if(!tape||crash||watch||mode!=='race')return;
 watch={...tape,t:tape.frames[0].t};
 const p=player.model.pilot;watch.local=p.body.position.clone();
 camReset=true;tvPoint=null;
}
function stopClip(){
 if(!watch)return;
 const b=player.model.pilot;player.model.chassis.add(b.body);b.body.position.copy(watch.local);b.body.quaternion.identity();
 b.joints.forEach(j=>j.quaternion.identity());watch=null;camReset=true;tvPoint=null;
}
function replayFrame(dt){
 const f=watch.frames;
 watch.t+=dt*.56;
 if(watch.t>=f.at(-1).t){stopClip();return}
 const k=max(1,f.findIndex(frame=>frame.t>=watch.t)),a=f[k-1],b=f[k],t=(watch.t-a.t)/max(.001,b.t-a.t);
 const poses=a.states.map((v,i)=>{
  const n=b.states[i],vals=v.map((x,j)=>typeof x==='boolean'?x:mix(x,n[j],t));
  const [s,x,vx,speed,lean,wheelie,boost,sliding,stumble]=vals;
  const rider={...racers[i],s,x,vx,v:speed,lean,wheelie,boost,sliding,stumble};pose(rider);return rider;
 });
 if(a.fall){
  const p=player.model.pilot,fall=a.fall,next=b.fall||fall;
  world.add(p.body);p.body.position.lerpVectors(fall.p,next.p,t);p.body.quaternion.slerpQuaternions(fall.q,next.q,t);
  p.joints.forEach((j,i)=>j.quaternion.slerpQuaternions(fall.j[i],next.j[i],t));
  player.model.lean.rotation.z=fall.z;
 }
 updateCamera(dt,poses[0]);
}
let transition=0;
function changeCam(i){
 stopClip();camMode=i;tvPoint=null;transition=.58;active('cameras',i);
 if(i===4&&tape&&!crash)playClip();
}
['Chase','Helmet','Side','Top-down','TV replay'].forEach((label,i)=>{
 const b=button('cameras',i===4?'TV':String(i+1),()=>changeCam(i));b.title=label;b.setAttribute('aria-label',label);
});
function updateCamera(dt,a=player){
 const {s,x,model}=a,up=Y.clone(),o=at(s,x),head=at(s,x,.93);
 let dst,focus,fov=61+(a.boost?13:0)+max(0,a.v)*.058;
 if(mode==='finish'){
  const angle=finishTime*1.32;
  dst=at(s-5.3*cos(angle),x+4.85*sin(angle),2.1+sin(angle)*.5);
  focus=head;fov=49;
 }else if(crash){
  dst=at(s+7,x-sign(x)*6.7,2.69);
  focus=head.clone().lerp(crash.pos,.6);fov=62;
 }else if(camMode===4||watch){
  if(!tvPoint||s>tvDist+7||s<tvDist-56){
   tvDist=s+min(36,13+a.v*.33);tvPoint=at(tvDist,sin(s*.1)>0?-8.3:8.3,2.25);camReset=true;
  }
  dst=tvPoint;focus=head;fov=clamp(350/max(1,dst.distanceTo(head)),22,68);
 }else if(camMode===3){
  dst=at(s,x,24);focus=at(s+2,x,0);up.copy(sample(s).f);fov=67;
 }else if(camMode===2){
  dst=at(s-1.4,x+(x>0?-1:1)*4.7,1.43);focus=at(s+1,x,.88);fov=54;
 }else if(camMode===1){
  model.root.updateMatrixWorld(true);
  dst=model.pilot.head.localToWorld(V(0,.052,.23));
  focus=at(s+13,x+a.vx*.123,-1.35);fov=89+(a.boost?10:0);
  up.applyAxisAngle(sample(s).f,a.lean*.41);
 }else{
  const portrait=W<H;
  dst=at(s-(portrait?6.4:4.72)-a.v*.007,x-a.vx*.048,2.08+a.v*.003);
  focus=at(s+6,x+a.vx*.06,1.19);up.applyAxisAngle(sample(s).f,a.lean*.12);
 }
 transition=max(0,transition-dt);
 const blend=camReset?1:transition?1-exp(-dt*8.8):1;
 eye.lerp(dst,blend);look.lerp(focus,blend);camera.position.copy(eye);
 const shake=a.boost?.029:a.impact>.01?.018:0;
 if(shake&&!watch)camera.position.add(V(sin(clock*83)*shake,sin(clock*114)*shake,0));
 camera.up.lerp(up,blend).normalize();camera.lookAt(look);
 camera.fov=camReset?fov:damp(camera.fov,fov,8,dt);camera.updateProjectionMatrix();camReset=false;
 for(const mesh of scenery)mesh.visible=mesh.boundingSphere.distanceToPoint(camera.position)<(track===1?340:222);
 sky.position.copy(camera.position);sun.target.position.copy(o);sun.position.copy(o).add(V(-11,21,9));
 if(beam){beam.position.copy(at(s+1,x,.91));beam.target.position.copy(at(s+15,x,-.26))}
}
function drawMap(){
 const c=$('map').getContext('2d');c.clearRect(0,0,400,320);
 const sx=samples.map(a=>a.point.x),sz=samples.map(a=>a.point.z);
 const x0=min(...sx),x1=max(...sx),z0=min(...sz),z1=max(...sz),k=min(340/(x1-x0),270/(z1-z0));
 const point=p=>[200+(p.x-(x1+x0)*.5)*k,160+(p.z-(z1+z0)*.5)*k];
 c.beginPath();for(let j=0;j<L;j+=5)c.lineTo(...point(samples[j].point));c.closePath();
 c.lineWidth=19;c.strokeStyle='#09111ecc';c.stroke();c.lineWidth=8;c.strokeStyle='#dbeaffb0';c.stroke();
 const [x,y]=point(samples[0].point);c.fillStyle='#fff';c.fillRect(x-10,y-2,20,5);
 for(let i=7;i>=0;i--){
  const a=racers[i];c.beginPath();c.arc(...point(at(a.s,a.x)),i?8:11,0,TAU);
  c.strokeStyle=i?'#0e1423':'white';c.lineWidth=i?3:5;c.fillStyle=a.color;c.fill();c.stroke();
 }
}
function hud(){
 const a=player;
 $('speed').textContent=round(abs(a.v)*3.6);$('gear').textContent=gear(a.v);
 $('nitroBar').firstChild.style.width=(100*a.nitro)+'%';$('charge').textContent=round(a.nitro*100)+'%';
 $('timer').textContent=time(elapsed-a.lapStart);$('best').textContent='BEST '+time(a.best);
 $('pos').textContent=rank;$('lap').textContent=min(3,1+a.laps.length);
 $('count').textContent=countdown>0?Math.ceil(countdown):goLeft>0?'GO!':'';
 $('notice').textContent=watch?'':a.v<-1?'WRONG WAY':flashLeft>0?flash:'';
 $('tvLabel').hidden=!watch&&camMode!==4;
 $('tvLabel').textContent=watch?`REPLAY â€¢ ${watch.label} â€¢ 0.56Ã—`:'TV â€¢ LIVE';
 drawMap();
}
let audio,master,motor,wind,rev,muted=false;
function audioStart(){
 if(audio){audio.resume();return}
 if(!window.AudioContext)return;
 audio=new AudioContext();master=audio.createGain();master.gain.value=0;master.connect(audio.destination);
 motor=audio.createGain();motor.gain.value=.075;motor.connect(master);
 const low=audio.createBiquadFilter();low.type='lowpass';low.frequency.value=520;low.connect(motor);
 rev=[1,1.013,2.02].map((k,i)=>{const o=audio.createOscillator();o.type=i?'triangle':'sawtooth';o.frequency.value=46*k;o.connect(low);o.start();return o});
 const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
 const noise=audio.createBufferSource(),filter=audio.createBiquadFilter();filter.frequency.value=1060;
 wind=audio.createGain();wind.gain.value=0;noise.buffer=buffer;noise.loop=true;noise.connect(filter);filter.connect(wind);wind.connect(master);noise.start();
}
function updateAudio(){
 if(!audio)return;
 const t=audio.currentTime,on=!paused&&!muted&&(mode==='race'||mode==='finish');
 master.gain.setTargetAtTime(on?.69:0,t,.04);if(!on)return;
 const v=abs(player.v),rpm=40+(v%14)*5.3+min(v,82)*.65+(player.boost?22:0);
 rev.forEach((o,i)=>o.frequency.setTargetAtTime(rpm*[1,1.013,2.02][i]*(watch||crash?.66:1),t,.047));
 motor.gain.setTargetAtTime(crash?.025:.059+v*.00074,t,.06);
 wind.gain.setTargetAtTime((v/100)**2*.42+(track===2?.048:0)+(player.sliding?.16:0),t,.08);
}
function soundButton(){
 all('.sound').forEach(b=>{
  b.setAttribute('aria-label',muted?'Enable audio':'Mute audio');
  b.innerHTML=`<svg viewBox="0 0 24 24"><path d="M3 9v6h4l6 5V4L7 9zM${muted?'17 9l5 6m-5 0 5-6':'16 8q4 4 0 8m3-11q7 7 0 14'}"/></svg>`;
 });
}
all('.sound').forEach(b=>b.onclick=()=>{muted=!muted;soundButton();updateAudio()});soundButton();
function clearInputs(){
 keys.clear();held.clear();all('#touch button').forEach(o=>o.classList.remove('held'));
}
all('#touch button').forEach(b=>{
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);held.set(e.pointerId,b.dataset.key);b.classList.add('held')};
 b.onlostpointercapture=e=>{held.delete(e.pointerId);b.classList.remove('held')};
});
$('helpRows').innerHTML=[['Accelerate','W / â†‘'],['Brake / reverse','S / â†“'],['Steer & lean','A D / â† â†’'],['Nitro','Space'],['Handbrake slide','Shift'],['Camera / TV replay','1â€“4 / 5'],['Pause / mute','Esc / M']].map(([k,v])=>`<div class="helpRow">${k}<kbd>${v}</kbd></div>`).join('');
function help(){
 paused=true;clearInputs();updateAudio();$('helpTitle').textContent=mode==='garage'?'Controls':'Race paused';
 $('pauseMenu').hidden=mode==='garage';$('help').showModal();
}
$('help').onclose=()=>{paused=false;last=performance.now();updateAudio()};
$('keysHelp').onclick=$('pause').onclick=help;
$('closeHelp').onclick=$('resume').onclick=()=>$('help').close();
$('start').onclick=$('again').onclick=$('restart').onclick=()=>{$('help').close();raceStart()};
$('leave').onclick=$('back').onclick=()=>{$('help').close();leaveRace()};
window.addEventListener('keydown',e=>{
 if(e.target.tagName==='INPUT'||e.ctrlKey||e.metaKey||e.altKey)return;
 if(!e.repeat&&e.code==='KeyM')$('garage').querySelector('.sound').click();
 if(mode!=='race'||paused)return;
 if(['Space','ArrowUp','ArrowLeft','ArrowRight','ArrowDown'].includes(e.code))e.preventDefault();
 keys.add(e.code);
 if(e.repeat)return;
 if(/^Digit[1-5]$/.test(e.code))changeCam(+e.key-1);
 if(e.code==='Escape'||e.code==='KeyP'){e.preventDefault();help()}
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',clearInputs);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='race'&&!paused)help()});
let podiumGroup;
function podium(){
 // Complete unfinished AI laps off-camera so penalties can change the final order.
 while(racers.some(a=>!a.done)){
  elapsed+=1/60;
  for(const a of racers)if(!a.done){
   updateAI(a,1/60);a.x=clamp(a.x+a.vx/60,-limit,limit);a.s+=a.v/60;progress(a);
  }
 }
 order=[...racers].sort((a,b)=>a.done-b.done);
 mode='podium';clearInputs();updateAudio();$('hud').hidden=true;$('end').hidden=false;
 $('venue').textContent=tracks[track]+'  /  '+levels[level];
 $('record').textContent=`You placed ${order.indexOf(player)+1}/8  â€¢  Best lap ${time(player.best)}`+(penalty?`  â€¢  +${penalty}s penalty`:'');
 $('ranking').innerHTML=order.map((a,i)=>`<tr class="${a.i?'':'me'}"><td>${i+1}</td><td><span style="color:${a.color}">â—</span> ${a.name} #${a.number}</td><td>${time(a.best)}</td><td>${i?'+'+((a.done-order[0].done).toFixed(3)):time(a.done)}</td></tr>`).join('');
 for(const a of racers)a.model.root.visible=false;
 podiumGroup=group(world);podiumGroup.position.copy(at(14,0,.08));podiumGroup.rotation.y=yaw(14);
 for(let i=0;i<3;i++){
  const x=[0,-2.52,2.52][i],h=[1.17,.77,.47][i],a=order[i],b=a.model;
  const m=standard([0xebb953,0xa5b7c8,0xc67746][i],.53,.31);
  box(podiumGroup,black,x,h/2,0,2.5,h,2);
  box(podiumGroup,m,x,h-.051,0,2.51,.102,2.02);
  const plate=basic(0xffffff,1,{map:texture(128,96,(c,w,h)=>{
   c.fillStyle='#111923';c.fillRect(0,0,w,h);c.fillStyle=['#ffce61','#d3e0f7','#f79868'][i];c.font='italic 900 85px Arial';c.textAlign='center';c.fillText(i+1,64,82);
  })});
  box(podiumGroup,plate,x,h*.55,1.012,.51,.38,.018);
  podiumGroup.add(b.root);b.root.visible=true;b.root.position.set(x,h,.01);b.root.rotation.set(0,PI+(i===0?0:i===1?.35:-.35),0);
  b.lean.rotation.z=b.lift.rotation.x=0;b.flame.visible=false;b.pilot.torso.visible=b.pilot.head.visible=true;
 }
 confetti=pool(310,cube,basic(0xffffff,1.6));
 for(let i=0;i<confetti.n;i++){
  confetti.items.push(V(seed()*10-5,seed()*7,seed()*4-1.5));confetti.obj.setColorAt(i,colorTmp.set([0xffb622,0xff4364,0x29ffc6,0xb464ff,0xeafaff][i%5]));
 }
 podiumGroup.add(confetti.obj);sun.target.position.copy(podiumGroup.position);sun.position.copy(podiumGroup.position).add(V(-5,8,4));
 sun.intensity=2.35;hemi.intensity=1.48;if(beam)beam.visible=false;
 frameView();podiumFrame(0);
}
function podiumFrame(dt){
 const dist=max(4.3/(viewWidth*camera.aspect),1.83/viewHeight)/Math.tan(PI*.115);
 camera.fov=41.4;camera.updateProjectionMatrix();camera.up.copy(Y);
 const pt=(podiumGroup.userData.t=(podiumGroup.userData.t||0)+dt),pe=1-Math.pow(1-min(1,pt/1.6),3),push=1.18-.18*pe;
 camera.position.copy(podiumGroup.localToWorld(V(sin(pt*.55)*.16,1.41+.184*dist*push,dist*push)));
 camera.lookAt(podiumGroup.localToWorld(V(0,1.4,0)));sky.position.copy(camera.position);
 confetti.items.forEach((o,i)=>{
  o.y=mod(o.y-dt*(1.03+.36*sin(i)),7);put(confetti,i,V(o.x+.32*cos(clock+i),o.y,o.z),.034,.084,.012,clock*3+i,i+clock,clock*6);
 });upload(confetti,confetti.n);
}
function raceFrame(dt){
 if(mode==='podium'){podiumFrame(dt);return}
 if(mode==='finish'){
  finishTime+=dt;
  player.s+=dt*max(0,13-7*finishTime);player.lean=damp(player.lean,0,5,dt);player.vx=0;
  pose(player);updateCamera(dt);speedLines();
  if(finishTime>=2.5)podium();
  return;
 }
 if(watch){
  replayFrame(dt);
  if(watch){hud();updateEffects(dt*.56);updateAudio();speedLines();return}
 }
 if(countdown>0){
  countdown=max(0,countdown-dt);if(countdown===0)goLeft=.88;
 }else{
  goLeft=max(0,goLeft-dt);flashLeft-=dt;
  const slow=crash&&crash.t<1?.34:1;
  accumulator+=dt*slow;
  while(accumulator>=1/120&&mode==='race'){stepRace(1/120);accumulator-=1/120}
  if(crash){
   tumble(dt);
   if(!crash){cutaway=0;saveClip('CRASH')}
  }
 }
 for(const a of racers)pose(a);
 if(mode==='race'&&!watch&&countdown===0)record(dt);
 updateCamera(dt);updateEffects(dt);speedLines();updateAudio();hud();
}
resize();raceSetup();updatePreview();garage();
let last=performance.now(),frameCount=0,period=0;
function animate(now){
 const dt=clamp((now-last)/1000,0,.12);last=now;
 if(!paused&&innerWidth&&innerHeight){
  clock+=dt;
  if(mode==='garage')garageFrame(dt);else raceFrame(dt);
  composer.render();
  $('boot').hidden=true;
  period+=dt;frameCount++;
  if(period>1){
   const fps=frameCount/period;frameCount=period=0;
   const next=clamp(quality+(fps<52?-.16:fps>59.5?.05:0),.42,1);
   if(abs(next-quality)>.01){quality=next;resize()}
  }
 }
 requestAnimationFrame(animate);
}
requestAnimationFrame(animate);
