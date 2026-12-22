// Particles, tracers, decals, fire, missile and mushroom cloud.
import * as T from 'three';
import {scene,camera,V,G,H,tex,rnd,clamp,lerp,sst,terrU,M,night} from './engine.js';
const N=900,P=new Float32Array(N*3),C=new Float32Array(N*4),S=new Float32Array(N*2);
const pt=[];for(let i=0;i<N;i++)pt.push({l:0});let pi=0,mesh,holes=[],hi=0,tr=[],ti=0,uT={value:0};
export const flashL=new T.PointLight(0xffb060,0,16,1.6), fireL=new T.PointLight(0xff8a3a,0,15,1.5), torch=new T.SpotLight(0xfff0d0,0,34,.5,.75,1.1);
export function initFx(){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(P,3).setUsage(T.DynamicDrawUsage));g.setAttribute('c',new T.BufferAttribute(C,4).setUsage(T.DynamicDrawUsage));g.setAttribute('s',new T.BufferAttribute(S,2).setUsage(T.DynamicDrawUsage));
  mesh=new T.Points(g,new T.ShaderMaterial({uniforms:{n:{value:tex('noise',{srgb:false})},h:{value:600}},transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
    vertexShader:`attribute vec4 c;attribute vec2 s;varying vec4 vc;varying vec2 vs;uniform float h;void main(){vc=c;vs=s;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=min(400.,s.x*h/-m.z);}`,
    fragmentShader:`varying vec4 vc;varying vec2 vs;uniform sampler2D n;void main(){vec2 p=gl_PointCoord-.5;float d=length(p)*2.;float k=smoothstep(1.,.1,d);float e=step(0.,vs.y);if(e>.5)k*=smoothstep(.15,.75,texture2D(n,gl_PointCoord*.5+vs.y).r+.35*(1.-d));float a=vc.a*k;gl_FragColor=vec4(vc.rgb*a,a*e);}`}));
  mesh.frustumCulled=false;mesh.renderOrder=5;scene.add(mesh);
  scene.add(flashL,fireL,torch,torch.target);
  const cv=document.createElement('canvas');cv.width=cv.height=64;const x=cv.getContext('2d'),r=x.createRadialGradient(32,32,2,32,32,30);r.addColorStop(0,'rgba(8,6,5,1)');r.addColorStop(.28,'rgba(18,14,11,.95)');r.addColorStop(.45,'rgba(90,75,60,.5)');r.addColorStop(1,'rgba(90,75,60,0)');x.fillStyle=r;x.fillRect(0,0,64,64);
  const hm=new T.MeshBasicMaterial({map:new T.CanvasTexture(cv),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4});for(let i=0;i<30;i++){const q=new T.Mesh(new T.PlaneGeometry(.12,.12),hm);q.visible=false;scene.add(q);holes.push(q)}
  const tm=new T.MeshBasicMaterial({color:new T.Color(5,3,1.2),transparent:true,opacity:.85,depthWrite:false,blending:T.AdditiveBlending});for(let i=0;i<14;i++){const q=new T.Mesh(new T.CylinderGeometry(.012,.012,1,4,1,true).rotateX(Math.PI/2),tm.clone());q.visible=false;q.l=0;scene.add(q);tr.push(q)}
  initNuke()}
// o: size,grow,life,col[r,g,b],a,vel,g(ravity),drag, add
export function part(p,o){const q=pt[pi];pi=(pi+1)%N;q.x=p.x;q.y=p.y;q.z=p.z;q.vx=o.v?.[0]||0;q.vy=o.v?.[1]||0;q.vz=o.v?.[2]||0;q.g=o.g||0;q.dr=o.dr??1.5;q.s=o.s||.2;q.gr=o.gr||0;q.l=q.m=o.l||1;q.c=o.c;q.a=o.a??1;q.n=o.add?-1:Math.random()*4+.01}
const lit=()=>lerp(1,.16,night);
export const puff=(p,n=6,c=[.62,.48,.33],s=.25,sp=1)=>{const k=lit();for(let i=0;i<n;i++)part(p,{s:s*rnd(.6,1.3),gr:s*2.2,l:rnd(.5,1.3),c:c.map(v=>v*k),a:.5,v:[rnd(-sp,sp),rnd(.2,1.4)*sp,rnd(-sp,sp)],dr:2.5})};
export const sparks=(p,n=7)=>{for(let i=0;i<n;i++)part(p,{s:.035,l:rnd(.15,.45),c:[5,2.6,.8],v:[rnd(-3,3),rnd(0,4),rnd(-3,3)],g:9,dr:.6,add:1})};
export const blood=(p,d,n=8,c=[.23,.02,.015])=>{const k=lit();for(let i=0;i<n;i++)part(p,{s:rnd(.05,.16),gr:.18,l:rnd(.25,.6),c:c.map(v=>v*k),a:.85,v:[d.x*rnd(1,3)+rnd(-1,1),rnd(-.2,1.6),d.z*rnd(1,3)+rnd(-1,1)],g:6,dr:2})};
export function hole(p,n){const q=holes[hi];hi=(hi+1)%holes.length;q.position.copy(p).addScaledVector(n,.006);q.lookAt(p.x+n.x,p.y+n.y,p.z+n.z);q.scale.setScalar(rnd(.7,1.2));q.visible=true}
export const BEAM=new T.Color(7,2.2,.5),TR=new T.Color(5,3,1.2);
export function tracer(a,b,beam){const q=tr[ti];q.material.color.copy(beam?BEAM:TR);q.w=beam?2.6:1;ti=(ti+1)%tr.length;q.a=a.clone();q.b=b.clone();q.len=a.distanceTo(b);q.l=0;q.visible=true}
export function muzzle(p,k=1){flashL.position.copy(p);flashL.intensity=26*k;part(p,{s:.32*k,l:.055,c:[6,3.4,1.2],add:1});part(p,{s:.3,gr:.8,l:.5,c:[.5,.46,.4].map(v=>v*lit()),a:.16,v:[0,.5,0]})}
export const fires=[];
export function addFire(p,s=1,light=true){const m=new T.ShaderMaterial({uniforms:{t:uT,n:{value:tex('noise',{srgb:false})},o:{value:Math.random()*9}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,vertexShader:`varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 u;uniform float t,o;uniform sampler2D n;void main(){float a=texture2D(n,vec2(u.x*.35+o,u.y*.4-t*.55)).g,b=texture2D(n,vec2(u.x*.6-o,u.y*.7-t*.9)).r;float x=abs(u.x-.5)*2.+(a-.5)*.9*u.y;float f=smoothstep(1.,.15,x+u.y*u.y*.9+(b-.5)*.8)*smoothstep(0.,.1,u.y);vec3 c=mix(vec3(1.5,.18,.02),vec3(4.,2.,.55),smoothstep(.25,.95,f));gl_FragColor=vec4(c*f*.95,1.);}`});
  const q=new T.Mesh(new T.PlaneGeometry(.75*s,1.15*s).translate(0,.5*s,0),m);q.position.copy(p);scene.add(q);const f={p:p.clone(),m:q,s,light,t:0};fires.push(f);return f}
export const lamps=[];
// ---------- nuke
let cap=[],nk=null,ring,mis,ball;const cU={value:0};
function initNuke(){const g=new T.PlaneGeometry(1,1);for(let i=0;i<110;i++){const m=new T.ShaderMaterial({uniforms:{n:{value:tex('noise',{srgb:false})},o:{value:Math.random()},hot:{value:0},a:{value:0},c:{value:new T.Color()},f:{value:new T.Color()}},transparent:true,depthWrite:false,vertexShader:`varying vec2 u;void main(){u=uv;vec4 m=modelViewMatrix*vec4(0.,0.,0.,1.);m.xy+=position.xy*vec2(length(modelMatrix[0].xyz));gl_Position=projectionMatrix*m;}`,
   fragmentShader:`varying vec2 u;uniform sampler2D n;uniform float o,hot,a;uniform vec3 c,f;void main(){vec2 p=u-.5;float d=length(p)*2.,k=texture2D(n,u*.42+o).r*.6+texture2D(n,u*.9-o).g*.4;float m=smoothstep(1.,.25,d+(.55-k)*.9);float sh=.45+.75*smoothstep(-.4,.5,p.y-p.x*.3+(k-.5)*1.3);vec3 q=mix(c*sh,vec3(6.,2.2,.5)*k*2.,hot*smoothstep(.35,.75,k+hot*.3));gl_FragColor=vec4(q,m*a);}`});const q=new T.Mesh(g,m);q.visible=false;q.frustumCulled=false;q.renderOrder=3;scene.add(q);cap.push(q)}
  ring=new T.Mesh(new T.RingGeometry(.86,1,64).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xe0b890,transparent:true,opacity:0,depthWrite:false,side:T.DoubleSide}));ring.visible=false;scene.add(ring);
  ball=new T.Mesh(new T.SphereGeometry(1,24,16),new T.MeshBasicMaterial({color:new T.Color(14,8,3),fog:false,transparent:true}));ball.visible=false;scene.add(ball);
  mis=new T.Mesh(new T.CylinderGeometry(.35,.5,5,10),new T.MeshBasicMaterial({color:0x2a2420}));mis.visible=false;scene.add(mis)}
export function missile(p,k){mis.visible=k<1;mis.position.set(p.x+(1-k)*140,p.y+(1-k)*260,p.z-(1-k)*90);mis.lookAt(p.x,p.y,p.z);mis.rotateX(Math.PI/2);if(k<1)for(let i=0;i<2;i++)part(mis.position,{s:4,gr:5,l:3,c:[.8,.75,.68],a:.5,v:[rnd(-1,1),rnd(-1,1),rnd(-1,1)]})}
export function detonate(p){mis.visible=false;nk={p:p.clone(),t:0};cap.forEach((q,i)=>{q.visible=true;q.k=i<62?'c':i<92?'s':'b';q.a=Math.random()*6.283;q.r=Math.random();q.h=Math.random();q.material.uniforms.o.value=Math.random()*3});ring.visible=ball.visible=true}
function nukeStep(dt){if(!nk)return;nk.t+=dt;const t=nk.t,p=nk.p,rise=30*(1-Math.exp(-t*.2))+t*.16,R=5+15*(1-Math.exp(-t*.24)),k=lit(),fade=clamp((75-t)/25);
  for(const q of cap){let x,y,z,s,hot=0;if(q.k==='c'){const th=q.a+t*.03,ph=(q.h*6.283-t*.5*(1-clamp(t/60)*.7)),mr=R*.62,rr=R*.42*Math.sqrt(q.r*.8+.2),cx=mr+Math.cos(ph)*rr;x=Math.cos(th)*cx;z=Math.sin(th)*cx;y=rise+Math.sin(ph)*rr*.85;s=R*.95;hot=clamp(1.15-t*.075)*(Math.sin(ph)<0?1:.65)}else if(q.k==='s'){const h=q.h;x=Math.cos(q.a+t*.1)*(1.6+R*.13*(1.3-h));z=Math.sin(q.a+t*.1)*(1.6+R*.13*(1.3-h));y=h*rise;s=R*.5+4*(1-h);hot=clamp(1-t*.09)*.8}else{const e=6+22*(1-Math.exp(-t*.3));x=Math.cos(q.a)*e*(.5+q.r*.5);z=Math.sin(q.a)*e*(.5+q.r*.5);y=1.5+q.h*2.5;s=7+t*.12;hot=clamp(.5-t*.12)}
    q.position.set(p.x+x,p.y+y,p.z+z);q.scale.setScalar(s);const u=q.material.uniforms;u.hot.value=hot;u.a.value=clamp(t*2)*fade*.92;u.c.value.setRGB(.5*k+hot*.3,.39*k+hot*.12,.3*k)}
  const rs=clamp(t/2.6);ring.scale.setScalar(1+rs*150);ring.position.set(p.x,p.y+1.2,p.z);ring.material.opacity=(1-rs)*.55;ring.visible=rs<1;
  const b=clamp(t/2.2);ball.scale.setScalar(3+11*Math.sqrt(b));ball.position.set(p.x,p.y+3+b*6,p.z);ball.material.opacity=1-b;ball.visible=b<1;
  const c=terrU.uCr.value;c.set(p.x,p.z,26,Math.min(1,t));if(t>75){nk=null;cap.forEach(q=>q.visible=false)}}
export function clearNuke(){nk=null;cap.forEach(q=>q.visible=false);ring.visible=ball.visible=mis.visible=false}
export const cloudAge=()=>nk?nk.t:-1;
// ---------- update
let amb=0;
export function updateFx(dt,t,px){uT.value=t;flashL.intensity*=Math.exp(-dt*26);nukeStep(dt);
  mesh.material.uniforms.h.value=(G.ph||700)/(2*Math.tan(camera.fov*Math.PI/360));
  // drifting dust and storm streaks
  amb+=dt*(10+G.storm*95);while(amb>1){amb--;const a=Math.random()*6.283,r=rnd(1.5,G.storm>.3?13:9),q=V(px.x+Math.cos(a)*r,px.y+rnd(-.9,2.4),px.z+Math.sin(a)*r),k=lit();if(G.inShade&&G.storm>.2)continue;if(G.storm>.25)part(q,{s:rnd(.4,2.6),gr:.7,l:rnd(.5,1.1),c:[.62*k,.42*k,.25*k],a:.2*G.storm,v:[rnd(7,13),rnd(-.4,.6),rnd(1,4)],dr:0});else part(q,{s:rnd(.012,.026),l:rnd(2,4),c:[1.1*k,.95*k,.7*k],a:.55,v:[rnd(.1,.5),rnd(-.1,.12),rnd(-.1,.3)],dr:0,add:1})}
  for(let i=0;i<N;i++){const q=pt[i],j=i*3;if(q.l<=0){S[i*2]=0;C[i*4+3]=0;P[j+1]=-99;continue}q.l-=dt;const d=Math.exp(-q.dr*dt);q.vx*=d;q.vz*=d;q.vy=q.vy*d-q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.s+=q.gr*dt;const k=q.l/q.m;P[j]=q.x;P[j+1]=q.y;P[j+2]=q.z;S[i*2]=q.s;S[i*2+1]=q.n;C[i*4]=q.c[0];C[i*4+1]=q.c[1];C[i*4+2]=q.c[2];C[i*4+3]=q.a*Math.min(1,k*2,(1-k)*6+.25)}
  const g=mesh.geometry.attributes;g.position.needsUpdate=g.c.needsUpdate=g.s.needsUpdate=true;
  for(const q of tr)if(q.visible){q.l+=dt*170;const a=Math.min(q.l,q.len),b=Math.max(0,q.l-7);if(b>=q.len){q.visible=false;continue}q.position.lerpVectors(q.a,q.b,(a+b)/2/q.len);q.scale.set(q.w,q.w,Math.max(.1,a-b));q.lookAt(q.b)}
  let best=null,bd=1e9;for(const f of fires){f.m.rotation.y=Math.atan2(camera.position.x-f.p.x,camera.position.z-f.p.z);const d=f.p.distanceToSquared(px);if(d<900&&(f.t+=dt)>.16){f.t=0;part(V(f.p.x,f.p.y+.7*f.s,f.p.z),{s:.3*f.s,gr:.6,l:2.4,c:[.13,.12,.11],a:.3,v:[.3,1.1,.1],dr:.3});if(Math.random()<.5)part(V(f.p.x+rnd(-.15,.15),f.p.y+.4,f.p.z+rnd(-.15,.15)),{s:.025,l:1.3,c:[5,1.8,.4],v:[rnd(-.4,.5),rnd(1,2.2),rnd(-.4,.4)],dr:.4,add:1})}if(f.light&&d<bd){bd=d;best={p:f.p,y:.8,c:0xff7e34,k:13+Math.sin(t*11)*1.6+Math.sin(t*23)*1.1}}}
  for(const l of lamps){if(l.on&&!l.on())continue;const d=l.p.distanceToSquared(px)*(l.w||1);if(d<bd){bd=d;best={p:l.p,y:l.y||0,c:l.c,k:l.k}}}
  if(best&&bd<1600){fireL.position.set(best.p.x,best.p.y+best.y,best.p.z);fireL.color.setHex(best.c);fireL.intensity=lerp(fireL.intensity,best.k*lerp(.55,1,night),.3)}else fireL.intensity=0}
