// Renderer, sky, terrain, materials, weather and post-processing.
import * as T from 'three';
import {GLTFLoader} from './lib/GLTFLoader.js';
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)};
export const rnd=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a), pick=a=>a[Math.random()*a.length|0];
export function seeded(s){return()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
export const scene=new T.Scene(), camera=new T.PerspectiveCamera(72,1,.08,1600);
export const fpScene=new T.Scene(), fpCam=new T.PerspectiveCamera(52,1,.01,10);
export const G={time:9.2,storm:0,rad:0,hurt:0,focus:0,flash:0,shake:0,q:1,fade:0};
export let renderer;
const touch=matchMedia('(pointer:coarse)').matches;
export const isTouch=touch||new URLSearchParams(location.search).has('touch');
// ---------- quality
export const QUAL=[{n:'Low',px:.62,sh:1024,sr:26,aa:0,grass:500,nm:false,bloom:true,far:420},{n:'Medium',px:.85,sh:1536,sr:32,aa:2,grass:1000,nm:true,bloom:true,far:900},{n:'High',px:1.15,sh:2048,sr:42,aa:4,grass:1700,nm:true,bloom:true,far:1500}];
// ---------- loading
const tl=new T.TextureLoader(), gl=new GLTFLoader();
export const A={tex:{},glb:{},json:{}};
let done=0,total=0,onprog=()=>{};
const tick=p=>{total++;return p.then(r=>{done++;onprog(done/total);return r})};
export function tex(n,{srgb=true,rep=true,an=4}={}){
  if(A.tex[n])return A.tex[n];
  let res;const p=new Promise((ok,no)=>{res=ok});const t=tl.load('a/'+n+'.'+(n==='gao'?'png':'webp'),()=>res(),undefined,()=>{console.warn('missing',n);res()});tick(p);waits.push(p);
  t.flipY=!(n.startsWith('t_')&&!/grass|bush|road/.test(n))&&!/_|^dog/.test(n.replace(/^t_/,''))||n==='gao'||/grass|bush|road/.test(n);t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;if(rep)t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=an;return A.tex[n]=t}
const waits=[];
// Models are big and never change within a version, so keep them on the device after the first download.
const VER='wasteland-3';let box=null;try{box=caches.open(VER).catch(()=>null);caches.keys().then(k=>k.forEach(n=>/^wasteland-/.test(n)&&n!==VER&&caches.delete(n))).catch(()=>{})}catch{}
const model=async u=>{const c=await box,h=c&&await c.match(u).catch(()=>null);if(h)return h.json();const r=await fetch(u);if(!r.ok)throw Error(u);if(c)c.put(u,r.clone()).catch(()=>{});return r.json()};
export const glb=n=>{const p=tick(model('a/'+n+'.model.json').then(j=>{const s=atob(j.glb),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u.buffer}).then(b=>gl.parseAsync(b,'')).then(g=>A.glb[n]=g));waits.push(p);return p};
export const json=n=>{const p=tick(fetch('a/'+n+'.json').then(r=>r.json()).then(j=>A.json[n]=j));waits.push(p);return p};
export const allLoaded=async f=>{onprog=f;await Promise.all(waits)};
// ---------- materials
export const M={};
const aoFix=(m,k=1)=>{m.vertexColors=true;m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','').replace('#include <aomap_fragment>',`float vAO=clamp(vColor.r*1.12,0.,1.);vAO=pow(vAO,1.35);reflectedLight.indirectDiffuse*=vAO;reflectedLight.indirectSpecular*=vAO*vAO;reflectedLight.directDiffuse*=mix(.55,1.,vAO);`)};m.customProgramCacheKey=()=>'ao';return m};
export const cryU={uA:{value:new T.Color(0,0,0)},uB:{value:new T.Color(0,0,0)}};
const cryFix=m=>{m.vertexColors=true;m.onBeforeCompile=s=>{Object.assign(s.uniforms,cryU);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uA,uB;').replace('#include <color_fragment>','').replace('#include <aomap_fragment>','float vAO=clamp(vColor.r*1.1,0.,1.);reflectedLight.indirectDiffuse*=vAO;reflectedLight.indirectSpecular*=vAO;reflectedLight.directDiffuse*=mix(.5,1.,vAO);reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vColor.g*uA+vColor.b*uB)*mix(.5,1.,vAO);')};m.customProgramCacheKey=()=>'cry';return m};
export function matCry(n){const k=n+'$c';if(!M[k]){const m=(M[n]||M.steel).clone();m.name=n;if(/^occ|podglass|cool|amber|inst|ifl|satin|pad/.test(n))M[n+'$']=m;M[k]=/glass|cool|amber/.test(n)?m:cryFix(m)}return M[k]}
let S_,X_;export function makeMats(){
  const nm=QUAL[G.q].nm, S=S_=(n,o={},nn,ns=1)=>{const m=new T.MeshStandardMaterial({roughness:.9,metalness:0,...o});if(nn&&nm){m.normalMap=tex('t_'+nn,{srgb:false});m.normalScale.set(ns,ns)}m.name=n;M[n]=m;return m};
  const X=X_=(n,o={},nn,ns)=>S(n,{map:tex('t_'+(o.t||n)),...(delete o.t,o)},nn,ns);
  X('plaster',{},'plaster_n');X('brick',{},'brick_n');X('concrete',{},'concrete_n');X('planks',{},'planks_n');X('checker',{roughness:.62},'checker_n');
  X('rust',{roughness:.85,metalness:.25},'rust_n');X('corr',{roughness:.58,metalness:.55,side:T.DoubleSide},'corr_n',.9);
  for(const c of['teal','red','cream'])X(c,{roughness:.52,metalness:.18,side:c=='cream'?T.DoubleSide:T.FrontSide},'paint_n');
  X('steel',{roughness:.5,metalness:.5},'paint_n');X('leather',{roughness:.48,color:0xa08888},'leather_n');X('cloth',{side:T.DoubleSide});X('gun',{roughness:.38,metalness:.75},'gun_n');X('stock',{roughness:.5});X('rock',{},'rock_n',1.3);
  X('hazard',{t:'cream',color:0xe8a818,roughness:.6},'paint_n');X('olive',{t:'steel',color:0xb8b27e,roughness:.55,metalness:.4},'paint_n');
  X('signs',{roughness:.6,side:T.DoubleSide});X('signsE',{t:'signs',emissive:0xffffff,emissiveMap:tex('t_signs'),emissiveIntensity:1.6});
  X('signsL',{t:'signs',emissive:0xffffff,emissiveMap:tex('t_signs'),emissiveIntensity:0});S('rubber',{color:0x1b1a19,roughness:.95});S('dark',{color:0x100f0e,roughness:.9});S('chrome',{color:0xb9b4aa,roughness:.24,metalness:.95,roughnessMap:null});
  S('glass',{color:0x9fb0a4,roughness:.12,metalness:0,transparent:true,opacity:.26,side:T.DoubleSide,depthWrite:false});S('glassd',{color:0x1a2221,roughness:.13,metalness:.3});
  S('bulb',{color:0xffd9a0,emissive:0xffb45a,emissiveIntensity:2.2});S('bulbd',{color:0x887f70,roughness:.4});S('neon',{color:0x552018,emissive:0xff4a26,emissiveIntensity:.0});S('neon2',{color:0x2a4a48,emissive:0x38ffe0,emissiveIntensity:0});S('juke',{color:0x503018,emissive:0xff9a30,emissiveIntensity:1.4});S('tail',{color:0x6a1410,roughness:.25});S('eye',{color:0x300,emissive:0xff2410,emissiveIntensity:4});
  X('inst',{roughness:.3},'inst_n');X('ifl',{roughness:.22});tex('t_inst_d');tex('t_ifl_d');S('satin',{color:0xb9c2c6,roughness:.34,metalness:.35});S('pad',{color:0x6f8894,roughness:.7});S('blackg',{color:0x10161a,roughness:.1,metalness:.2});X('dirtpile',{t:'dirt'});X('signs3',{roughness:.7,side:T.DoubleSide});X('johnE',{t:'signs3',color:0x222222,emissive:0xffffff,emissiveMap:tex('t_signs3'),emissiveIntensity:1.5});X('crock',{},'rock_n',1.4);X('damc',{});X('hallc',{t:'damc',roughness:.75});X('terz',{roughness:.28});X('asph',{t:'gun',color:0xb9b2a6,roughness:.92,metalness:0});X('redc',{t:'cloth',color:0xc23a28,side:T.DoubleSide});
  S('bronze',{color:0xb98744,roughness:.34,metalness:.85});S('ironw',{color:0x8d9290,roughness:.4,metalness:.5});S('visor',{color:0x5a2408,emissive:0xff7a1e,emissiveIntensity:3.2});S('amberx',{color:0x5a3410,emissive:0xff9a30,emissiveIntensity:2.4});S('greent',{color:0x35564a,roughness:.4,metalness:.2});S('genp',{color:0x8c2f20,roughness:.36,metalness:.35});S('redl',{color:0x400,emissive:0xff2a14,emissiveIntensity:2.6});S('teall',{color:0x0f4a48,emissive:0x46ffe6,emissiveIntensity:2.4});S('winlit',{color:0x6a5530,emissive:0xffc070,emissiveIntensity:.55});
  X('signs2',{roughness:.6});X('signs2E',{t:'signs2',emissive:0xffffff,emissiveMap:tex('t_signs2'),emissiveIntensity:1.5});for(const i of[0,1,2]){X('occ'+i,{roughness:.8,side:T.DoubleSide});tex('t_ded'+i)}
  S('podglass',{color:0xbfe0dc,roughness:.08,transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false});S('cool',{color:0xdfe8e8,emissive:0xd2efff,emissiveIntensity:0});S('amber',{color:0x5a3410,emissive:0xff9a30,emissiveIntensity:0});
  S('bark',{color:0x6b5a44});S('yucca',{color:0x7d8450,side:T.DoubleSide});
  S('puddle',{color:0x4d6b12,emissive:0x6cff1e,emissiveIntensity:.75,roughness:.08,transparent:true,opacity:.9});
}
let smd=0;export function stripMats(){if(smd++)return;const S=S_,X=X_;X('signs5',{roughness:.5,emissive:0xffffff,emissiveMap:tex('t_signs5'),emissiveIntensity:1});X('signs5d',{t:'signs5',roughness:.8});X('corrb',{t:'corr',color:0xb9c0ba,roughness:.6,metalness:.4,side:T.DoubleSide});X('fence',{alphaTest:.4,side:T.DoubleSide,roughness:.6,metalness:.4});S('flood',{color:0x555555,emissive:0xeaf4ff,emissiveIntensity:5});X('signs4',{roughness:.5,emissive:0xffffff,emissiveMap:tex('t_signs4'),emissiveIntensity:1.2});X('signs4d',{t:'signs4',roughness:.75});
  X('towerf',{t:'tower',roughness:.8,emissive:0xffffff,emissiveMap:tex('t_tower_e'),emissiveIntensity:1});X('towerd',{t:'tower',roughness:.85,color:0xc9bba6});X('tarm',{t:'concrete',color:0x8d877e,roughness:.7});X('curt',{roughness:.35,emissive:0xffffff,emissiveMap:tex('t_curt'),emissiveIntensity:.9});X('carpet',{roughness:.95});X('marb',{t:'damc',color:0xe9e2d4,roughness:.42});S('felt',{color:0x0f4a34,roughness:.95});
  for(const[n,c,k]of[['npink',0xff2f86,3],['nteal',0x2fffe4,2.8],['ngold',0xffa63a,2.6]])S(n,{color:0x2a2020,emissive:c,emissiveIntensity:k});S('palmt',{color:0x6e5a44});S('palml',{color:0x5f7a38,side:T.DoubleSide});S('palmd',{color:0x8a6d42,side:T.DoubleSide})}
export const neoU={uNA:{value:new T.Color()},uNB:{value:new T.Color()}};
const NEO=[['signs4',1.15,1.75],['towerf',.12,1.5],['npink',1.8,3.6],['nteal',1.7,3.4],['ngold',1.7,3.2],['flood',.3,7],['signs5',.8,1.35],['curt',.35,1.15],['johnE',1.3,1.5]];
let nk=-1;export function neonTick(t,pw=1,base=0){const fl=1+.03*Math.sin(t*31)*Math.sin(t*7);neoU.uNA.value.setRGB(1,.56,.36).multiplyScalar((.12+2.9*night)*fl);if(base){neoU.uNA.value.multiplyScalar(pw);neoU.uNB.value.setRGB(.86,.96,1.05).multiplyScalar((.06+2.6*night)*pw)}else neoU.uNB.value.setRGB(.42,.92,1.05).multiplyScalar(.1+2.7*night);const ky=night+pw*3+base*9;if(Math.abs(ky-nk)<.01)return;nk=ky;for(const[n,a,b]of NEO){const m=M[n+'$n'];if(m)m.emissiveIntensity=lerp(a,b,night)*(base&&n!=='signs5'?Math.max(pw,.02):1)}}
const neoFix=m=>{m.vertexColors=true;m.onBeforeCompile=s=>{Object.assign(s.uniforms,neoU);s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uNA,uNB;').replace('#include <color_fragment>','').replace('#include <aomap_fragment>',`float vAO=clamp(vColor.r*1.12,0.,1.);vAO=pow(vAO,1.35);reflectedLight.indirectDiffuse*=vAO;reflectedLight.indirectSpecular*=vAO*vAO;reflectedLight.directDiffuse*=mix(.55,1.,vAO);reflectedLight.indirectDiffuse+=(diffuseColor.rgb+.02)*(vColor.g*uNA+vColor.b*uNB)*mix(.5,1.,vAO);`)};m.customProgramCacheKey=()=>'neo';return m};
const matNeo=n=>{const k=n+'$n';if(!M[k]){const m=(M[n]||M.steel).clone();m.name=n;M[k]=/glass$|^n(pink|teal|gold)/.test(n)?m:neoFix(m)}return M[k]};
const NOAO=new Set(['yucca']);
export function mat(n,ao=true){const k=n+(ao?'':'_');if(!ao)return M[n]||M.steel;if(!M[k+'$']){const m=(M[n]||M.steel).clone();m.name=n;if(!NOAO.has(n))aoFix(m);M[k+'$']=m}return M[k+'$']}
// ---------- terrain height
const nrng=seeded(5),NG=[];for(let i=0;i<4096;i++)NG.push(nrng());
const vn=(x,z)=>{const X=Math.floor(x),Z=Math.floor(z),f=x-X,g=z-Z,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>NG[((a*73+b*179)&4095)];return lerp(lerp(h(X,Z),h(X+1,Z),u),lerp(h(X,Z+1),h(X+1,Z+1),u),v)};
const fbm=(x,z)=>vn(x,z)*.55+vn(x*2.1+7,z*2.1)*.28+vn(x*4.3,z*4.3+3)*.17;
const mounds=[[4,24,9,1.3],[-20,27,8,1],[24,34,12,2],[62,30,12,2.4],[-68,-24,10,2],[66,-26,11,2.2],[-26,-42,8,1.2],[70,10,6,.9],[-14,17,5,.6],[2,-44,10,1.6],[-12,54,8.5,6]];
export function HD(u,z){const s=Math.abs(u),dz=Math.abs(z-14.7),n=vn(z*.035+(u>0?40:7),3),W=59+4.5*n+(z<-6?14*sst(6,60,-z)*vn(z*.02,u>0?9:5):0);let rim=0;const dx=Math.max(0,s-112),dd=Math.hypot(dx,Math.max(0,dz-31)),rd=sst(6,18,dz);
  rim+=sst(0,46,dd)*(9+fbm(u*.021+30,z*.021)*44)*Math.max(rd,s>112?sst(6,20,dz):1);if(dz>31)rim+=sst(31,52,dz)*3;rim+=sst(120,240,Math.hypot(u,z))*(6+fbm(u*.012,z*.012+7)*34)*Math.max(rd,.0);
  const fl=z<4?-34:-62,k=sst(W-(z<4?13:19),W,s+2.2*vn(z*.21,s*.2));return Math.min(46,lerp(fl,rim,k))}
function HS(u,z){const d=Math.hypot(Math.max(0,Math.abs(u)-122),Math.max(0,Math.abs(z)-52));return Math.min(z>400?30:99,-.1+sst(0,90,d)*(fbm(u*.022+4,z*.022)*9-1)+sst(90,420,d)*(8+fbm(u*.008+3,z*.008)*52))}
function HA(u,z){const d=Math.hypot(Math.max(0,Math.abs(u)-118),Math.max(0,Math.abs(z)-56));return Math.min(z>400?30:99,-.02+sst(0,70,d)*fbm(u*.03+8,z*.03)*3+sst(150,460,d)*(10+fbm(u*.007+13,z*.007)*88))}
// Monument Valley: level sand, low dunes, hills a long way off
function HM(u,z){const d=Math.hypot(Math.max(0,Math.abs(u)-114),Math.max(0,Math.abs(z)-52)),rd=u>0?sst(5,40,Math.abs(z)):1;return -.02+(sst(0,80,d)*(fbm(u*.018+21,z*.018)*8-2.2)+sst(520,900,Math.hypot(u,z))*fbm(u*.004+3,z*.004)*46)*rd}
// Route 66 between places: a level corridor, dry hills either side
function HR(u,z){const a=Math.abs(z),d=Math.max(0,a-(17+7*vn(u*.03+9,z>0?2:6)));return sst(0,26,d)*(fbm(u*.035+15,z*.035)*7+1.2)+sst(20,230,d)*(6+fbm(u*.007+2,z*.007)*74)}
export const H=(x,z)=>x>9000?HR(x-10000,z):x>7000?HM(x-8000,z):x>5000?HA(x-6000,z):x>3000?HS(x-4000,z):x>1400?HD(x-2000,z):HL(x,z);
function HL(x,z){
  let dx=Math.max(0,-70-x,x-60),dz=Math.max(0,-46-z,z-34),d=Math.hypot(dx,dz),road=sst(7,26,Math.abs(z));
  let h=sst(0,45,d)*(fbm(x*.03,z*.03)*7-1.6)*road;
  const R=Math.hypot(x*.92,z);h+=sst(105,190,R)*(8+fbm(x*.018+9,z*.018)*26)*sst(9,60,Math.abs(z));
  for(const[a,b,r,k]of mounds){const q=((x-a)**2+(z-b)**2)/(r*r);if(q<4)h+=k*Math.exp(-q*1.6)*sst(6,11,Math.abs(z))}
  return h}
// ---------- sky + lights
export const sun=new T.DirectionalLight(0xffe2b8,3), hemi=new T.HemisphereLight(0xb8c4c8,0x8a6a48,1), fpSun=sun.clone(), fpHemi=hemi.clone();
export const sunDir=V(.5,.6,.3);
const skyU={uSun:{value:sunDir},uTop:{value:new T.Color()},uHor:{value:new T.Color()},uGlow:{value:new T.Color()},uN:{value:null},uT:{value:0},uNight:{value:0},uStorm:{value:0},uFlash:{value:0}};
let sky;
function makeSky(){
  skyU.uN.value=tex('noise',{srgb:false});
  sky=new T.Mesh(new T.SphereGeometry(1200,32,20),new T.ShaderMaterial({uniforms:skyU,side:T.BackSide,depthWrite:false,fog:false,
  vertexShader:`varying vec3 d;void main(){d=normalize(position);vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`,
  fragmentShader:`varying vec3 d;uniform vec3 uSun,uTop,uHor,uGlow;uniform sampler2D uN;uniform float uT,uNight,uStorm,uFlash;
  void main(){vec3 v=normalize(d);float h=max(v.y,0.),s=max(dot(v,normalize(uSun)),0.);
   vec3 c=mix(uHor,uTop,1.-exp(-h*3.4));c+=uGlow*(pow(s,6.)*.35+pow(s,60.)*.6)*(1.-uStorm*.8);
   c+=vec3(1.,.86,.62)*smoothstep(.99935,.9997,s)*14.*(1.-uNight)*(1.-uStorm);
   vec2 q=v.xz/(v.y+.14);float n=texture2D(uN,q*.045+uT*.0006).r*.6+texture2D(uN,q*.13-uT*.0009).g*.4;float cl=smoothstep(.48,.78,n)*smoothstep(.0,.2,v.y);
   vec3 cc=mix(uHor*1.12,uGlow+uHor*.6,pow(s,3.)*.8);c=mix(c,cc,cl*.72*(1.-uNight*.5));
   vec2 g=v.xz/(1.+v.y)*70.;vec2 id=floor(g);float r=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5);vec2 f=fract(g)-.5;c+=uNight*(1.-cl)*step(.93,r)*smoothstep(.16,.0,length(f))*vec3(.9,.95,1.)*fract(r*91.)*1.3*smoothstep(.03,.3,v.y);
   float m=max(dot(v,normalize(vec3(-uSun.x,max(.35,-uSun.y),-uSun.z))),0.);c+=uNight*(smoothstep(.9993,.9995,m)*vec3(1.6,1.6,1.5)+pow(m,300.)*.12);
   c=mix(c,uHor,uStorm*.9);c+=uFlash*vec3(1.,.9,.7)*2.5;gl_FragColor=vec4(c,1.);}`}));
  sky.renderOrder=-10;sky.frustumCulled=false;scene.add(sky)}
const col=h=>new T.Color(h);
// hour, top, horizon, glow, sun colour, sun intensity, hemi sky, hemi ground, hemi intensity
const KEY=[[0,0x070b16,0x141a24,0x0a0c12,0x8fa6d6,.45,0x3a4a6a,0x1c1a1a,.62],[5,0x0c1424,0x2a2a30,0x3a2418,0x8fa6d6,.4,0x46526a,0x221c18,.62],[6.6,0x3d5a70,0xc98a58,0xff8a3c,0xffa866,1.7,0x9aa0a0,0x6a4a30,.95],[9,0x5f8796,0xd6bb8c,0xffd89a,0xffdcae,3.5,0xc6cbbf,0x94724a,1.25],[13,0x6892a0,0xdcc79c,0xffe6b8,0xfff0d4,4.1,0xd2d6c8,0xa08058,1.35],[17,0x587a86,0xd8ac70,0xffc070,0xffcc8c,3.4,0xc4bca4,0x8e683e,1.2],[19.3,0x35465e,0xc27a3c,0xff7424,0xff8a48,1.8,0x9a8c88,0x5e3e2a,.95],[20.6,0x101a2e,0x3c2c30,0x4a2014,0x8fa6d6,.35,0x46506a,0x221c1a,.66],[24,0x070b16,0x141a24,0x0a0c12,0x8fa6d6,.45,0x3a4a6a,0x1c1a1a,.62]];
export const fogBase=col(0),sunCol=col(0);const stormC=col(0xb07a44),tmpC=col(0);
export let night=0;
export function setSky(){
  const t=((G.time%24)+24)%24;let i=0;while(KEY[i+1][0]<t)i++;const a=KEY[i],b=KEY[i+1],k=(t-a[0])/(b[0]-a[0]),L=(j,o)=>o.set(a[j]).lerp(tmpC.set(b[j]),k);
  L(1,skyU.uTop.value);L(2,skyU.uHor.value);L(3,skyU.uGlow.value);L(4,sun.color);sun.intensity=lerp(a[5],b[5],k);L(6,hemi.color);L(7,hemi.groundColor);hemi.intensity=lerp(a[8],b[8],k)*1.55;const nt=(region==='strip'||region==='base'||region==='mon'||region==='road'||region==='dam'&&G.last)&&!G.interior;
  const day=t>5.8&&t<20.1,an=day?(t-5.8)/14.3*Math.PI:((t<6?t+24:t)-20.1)/9.7*Math.PI;sunDir.set(Math.cos(an)*.9,Math.sin(an)*.95+.06,.42).normalize();
  const edge=Math.min(1,Math.abs(t-5.8)/.5,Math.abs(t-20.1)/.5);sun.intensity*=clamp(edge,.05,1);
  night=t<5.5||t>20.8?1:t<7?1-(t-5.5)/1.5:t>19.4?(t-19.4)/1.4:0;night=clamp(night);if(nt&&night>0&&(region==='base'||region==='dam'||region==='road')){hemi.intensity*=1+2.2*night;hemi.color.lerp(tmpC.set(0x8fa4c4),.4*night)}else if(nt&&night>0){hemi.intensity*=1+3*night;hemi.color.lerp(tmpC.set(0xd89a9c),.45*night);hemi.groundColor.lerp(tmpC.set(0x8a5a48),.6*night)}skyU.uNight.value=night;
  if(!day)skyU.uSun.value=V(-sunDir.x,-.4,-sunDir.z);else skyU.uSun.value=sunDir;
  const s=G.storm,sc=tmpC.copy(stormC).multiplyScalar(lerp(1,.14,night));skyU.uHor.value.lerp(sc,s*.85);skyU.uTop.value.lerp(sc,s*.8);skyU.uStorm.value=s;sun.intensity*=1-s*.75;hemi.color.lerp(sc,s*.5);
  if(G.rad>0){const g=tmpC.setRGB(.42*(1-night*.7),.44*(1-night*.7),.16);skyU.uHor.value.lerp(g,G.rad*.6);skyU.uTop.value.lerp(g,G.rad*.35)}
  if(G.interior){sun.intensity=0;hemi.color.setRGB(.8,.85,.9);hemi.groundColor.setRGB(.5,.48,.44);hemi.intensity=G.cryHemi;night=.35;fogBase.setRGB(.012,.012,.011);sunCol.setRGB(0,0,0);scene.environmentIntensity=fpScene.environmentIntensity=.1;if(G.interior==='house'){fogBase.setRGB(.04,.018,.016);scene.environmentIntensity=fpScene.environmentIntensity=.4}if(G.interior==='hall'){fogBase.setRGB(.05,.038,.025);scene.environmentIntensity=fpScene.environmentIntensity=.35}if(G.cool>.8)fogBase.setRGB(.5,.55,.58);return}
  fogBase.copy(skyU.uHor.value);sunCol.copy(skyU.uGlow.value);scene.environmentIntensity=lerp(.62,.1,night)*(1-s*.4);fpScene.environmentIntensity=scene.environmentIntensity*1.15}
// ---------- terrain mesh
function terrMesh(ox,w,rock,nn){
  const n=nn||(G.q?168:128),g=new T.PlaneGeometry(1,1,n,n),p=g.attributes.position;
  for(let i=0;i<p.count;i++){const x=w(p.getX(i)*2),z=w(-p.getY(i)*2);p.setXYZ(i,x+ox,H(x+ox,z),z)}g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({roughness:1,map:tex('t_ground',{an:8})});const u={tD:{value:tex('t_dirt')},tR:{value:tex(rock)},tN:{value:tex('noise',{srgb:false})},tA:{value:tex('gao',{srgb:false,rep:false})},tB:{value:tex('t_ground_n',{srgb:false})},uCr:terrU.uCr};
  m.onBeforeCompile=s=>{Object.assign(s.uniforms,u);
    s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wP;varying vec3 wN;').replace('#include <begin_vertex>','#include <begin_vertex>\nwP=position;wN=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wP;varying vec3 wN;uniform sampler2D tD,tR,tN,tA,tB;uniform vec4 uCr;float gAO;')
    .replace('#include <map_fragment>',`vec2 w=wP.xz;float n1=texture2D(tN,w*.011).r,n2=texture2D(tN,w*.05).g,n3=texture2D(tN,w*.0031).b;
      vec3 a=texture2D(map,w*.19).rgb,b=texture2D(tD,w*.23+.3).rgb;float far=smoothstep(20.,120.,length(vViewPosition));a=mix(a,texture2D(map,w*.043).rgb,far*.7+.15);b=mix(b,texture2D(tD,w*.05).rgb,far*.7+.1);
      vec3 c=mix(a,b,smoothstep(.35,.62,n1*.7+n2*.3));c*=.74+.5*n3;c=mix(c,c*vec3(1.08,.9,.74),smoothstep(.4,.7,n2));
      float sl=1.-smoothstep(.72,.88,normalize(wN).y);vec3 r=mix(texture2D(tR,wP.xy*.06).rgb,texture2D(tR,wP.zy*.06).rgb,step(abs(wN.z),abs(wN.x)));float bd=texture2D(tN,vec2(wP.y*.052+n3*.12,.31)).r,b2=texture2D(tN,vec2(wP.x+wP.z,wP.y*3.)*.013).g;r*=(.52+.95*bd)*(.72+.5*b2);c=mix(c,r*1.15,sl);
      vec2 q=vec2((w.x+100.)/200.,1.-(w.y+60.)/120.);gAO=(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)?texture2D(tA,q).r:1.;c*=mix(.62,1.,gAO);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.72)*vec3(1.,.99,.96);
      float cr=length(w-uCr.xy)/max(uCr.z,.01);c=mix(c,vec3(.035,.03,.026),uCr.w*(1.-smoothstep(.35,1.,cr+n2*.3))*.9);diffuseColor.rgb*=c;`)
    .replace('#include <normal_fragment_maps>',G.q?`vec3 bn=texture2D(tB,wP.xz*.21).xyz*2.-1.;normal=normalize(normal+(viewMatrix*vec4(bn.x,0.,-bn.y,0.)).xyz*.75*(1.-smoothstep(8.,60.,length(vViewPosition))));`:'')
    .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=gAO*gAO;')};
  const t=new T.Mesh(g,m);t.receiveShadow=true;scene.add(t);return t}
function makeTerrain(){terrMesh(0,s=>125*s+800*s*Math.abs(s)**3.4,'t_rock');roadStrip(0)}
function roadStrip(ox){
  // road ribbon
  const L=900,rg=new T.PlaneGeometry(L,10.4,300,4);rg.rotateX(-Math.PI/2);const rp=rg.attributes.position,uv=rg.attributes.uv;for(let i=0;i<rp.count;i++){const x=rp.getX(i),z=rp.getZ(i);rp.setY(i,Math.max(0,H(x+ox,z))+.028+.05*(1-(z/5.2)**2));uv.setXY(i,z/10.4+.5,x/10.4)}rg.computeVertexNormals();
  const rm=new T.MeshStandardMaterial({map:tex('t_road',{an:8}),transparent:true,roughness:.88,polygonOffset:true,polygonOffsetFactor:-2});if(G.q){rm.normalMap=tex('t_road_n',{srgb:false})}
  const r=new T.Mesh(rg,rm);r.position.x=ox;r.receiveShadow=true;scene.add(r)}
export const terrU={uCr:{value:new T.Vector4(0,0,1,0)}};
// ---------- distant land
function makeFar(){
  const R=seeded(12),mk=(x,z,r,h,seg=44)=>{const prof=[[1.9,-.02],[1.45,.16],[1.12,.36],[1.02,.4],[.97,.66],[.93,.7],[.9,.97],[.8,1],[0,1.01]],g=new T.BufferGeometry(),P=[],C=[],U=[],I=[],off=R()*99;
    prof.forEach(([a,b],j)=>{for(let i=0;i<=seg;i++){const t=(i%seg)/seg*6.2832,n=.7+.6*fbm(Math.cos(t)*2.2+off+9,Math.sin(t)*2.2+off+9)+.14*fbm(Math.cos(t)*9+off+20,Math.sin(t)*9+j*.4+20);const ra=r*a*n;P.push(x+Math.cos(t)*ra,H(x,z)*.3+b*h*(j>5?.93+.12*vn(t*3+off,1):1),z+Math.sin(t)*ra*.8);const s=.75+.3*vn(b*13+off,3);C.push(.95*s,.62*s,.44*s);U.push(i/seg*r*.11,b*h*.035)}});
    for(let j=0;j<prof.length-1;j++)for(let i=0;i<seg;i++){const a=j*(seg+1)+i,b=a+seg+1;I.push(a,b,a+1,b,b+1,a+1)}
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('color',new T.Float32BufferAttribute(C,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);g.computeVertexNormals();return g};
  const m=new T.MeshStandardMaterial({map:tex('t_rock'),vertexColors:true,roughness:1,flatShading:false});if(G.q){m.normalMap=tex('t_rock_n',{srgb:false});m.normalScale.set(2,2)}
  for(const[x,z,r,h]of[[330,-330,46,105],[430,-250,20,120],[120,-520,90,85],[-240,-430,60,120],[-150,-470,18,130],[-420,-330,80,90],[520,120,90,110],[330,380,60,100],[60,430,40,125],[-190,400,75,80],[-420,330,50,120]]){const q=new T.Mesh(mk(x,z,r,h),m);scene.add(q)}
  // the Strip, far to the west
  const bm=new T.MeshStandardMaterial({color:0x4c4038,roughness:1}),add=(g,x,y,z)=>{const q=new T.Mesh(g,bm);q.position.set(x,y,z);scene.add(q);return q};
  for(let i=0;i<26;i++){const h=18+R()*62,w=12+R()*20;const q=add(new T.BoxGeometry(w,h,w*.7),-640-R()*110,h/2+8,-150+i*11+R()*8);q.rotation.y=R();if(R()<.35)q.rotation.z=(R()-.5)*.22}
  add(new T.CylinderGeometry(3,7,150,10),-630,80,-40);add(new T.CylinderGeometry(17,8,13,16),-630,160,-40);add(new T.CylinderGeometry(4,15,9,14),-630,171,-40);add(new T.CylinderGeometry(.8,1.6,42,6),-630,194,-40)}
// ---------- scatter
export const plants=[];
function scatter(cols,ox=0,ok=()=>true,mul=1){
  const R=seeded(77),free=(x,z,pad)=>{if((!ox||ox===10000)&&Math.abs(z)<5.6+pad||!ok(x,z))return false;for(const c of cols){const dx=x-c[0],dz=z-c[2],a=c[6],lx=dx*Math.cos(a)-dz*Math.sin(a),lz=dx*Math.sin(a)+dz*Math.cos(a);if(Math.abs(lx)<c[3]+pad&&Math.abs(lz)<c[5]+pad)return false}return true};
  const Q=QUAL[G.q],o=new T.Object3D(),wind={value:0};plants.wind=wind;
  const card=(n,cnt,w,h,spread,sm)=>{const g=new T.BufferGeometry(),P=[],N=[],U=[],I=[];for(let k=0;k<3;k++){const a=k*Math.PI/3,c=Math.cos(a)*w/2,s=Math.sin(a)*w/2,b=k*4;P.push(-c,0,-s,c,0,s,c,h,s,-c,h,-s);U.push(0,0,1,0,1,1,0,1);for(let i=0;i<4;i++)N.push(0,1,0);I.push(b,b+1,b+2,b,b+2,b+3)}
    g.setAttribute('position',new T.Float32BufferAttribute(P,3));g.setAttribute('normal',new T.Float32BufferAttribute(N,3));g.setAttribute('uv',new T.Float32BufferAttribute(U,2));g.setIndex(I);
    const m=new T.MeshStandardMaterial({map:tex('t_'+n,{rep:false}),alphaTest:.42,side:T.DoubleSide,roughness:1});m.onBeforeCompile=s=>{s.uniforms.uW=wind;s.vertexShader='uniform float uW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat wx=mod(instanceMatrix[3][0],97.)+instanceMatrix[3][2];transformed.x+=sin(uW*2.1+wx)*uv.y*uv.y*.07;transformed.z+=cos(uW*1.7+wx*1.3)*uv.y*uv.y*.05;');s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;')};
    const cells={};let tries=0,k=0;while(k<cnt&&tries++<cnt*6){let x=ox+(R()-.5)*spread*2,z=(R()-.5)*spread*1.5;if(R()<.6&&k){const c=lastP;x=c[0]+(R()-.5)*5;z=c[1]+(R()-.5)*5}if(!free(x,z,.5))continue;lastP=[x,z];k++;const key=(x>0?1:0)+(z>0?2:0)+(Math.abs(x)>45?4:0);(cells[key]=cells[key]||[]).push([x,z])}
    for(const key in cells){const L=cells[key],im=new T.InstancedMesh(g,m,L.length);L.forEach(([x,z],i)=>{const s=.55+R()*.8;o.position.set(x,H(x,z)-.03,z);o.rotation.set(0,R()*6.28,0);o.scale.set(s,s*(.7+R()*.6),s);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,new T.Color().setScalar(.65+R()*.5))});im.castShadow=sm&&G.q>1;im.receiveShadow=true;im.computeBoundingSphere();scene.add(im)}};
  let lastP=[ox,20];card('grass',Q.grass*mul|0,.95,.62,95,false);card('bush',Q.grass*.22*mul|0,1.7,1.25,105,true);
  const kit=A.glb.kit.scene,inst=(name,cnt,fn,colr)=>{const src=kit.getObjectByName(name),ms=[];src.traverse(q=>q.isMesh&&ms.push(q));const L=[];let t=0;while(L.length<cnt&&t++<cnt*30){const e=fn();if(!e)continue;L.push(e);if(colr&&e.c)cols.push([e.x,H(e.x,e.z)-.5,e.z,e.c,e.ch,e.c,0,0])}
    for(const q of ms){const im=new T.InstancedMesh(q.geometry,mat(q.material.name,false),L.length);L.forEach((e,i)=>{o.position.set(e.x,H(e.x,e.z)-(e.sink||0),e.z);o.rotation.set(e.rx||0,e.r,0);o.scale.setScalar(e.s);o.updateMatrix();im.setMatrixAt(i,o.matrix)});im.castShadow=im.receiveShadow=true;im.computeBoundingSphere();scene.add(im)}};
  for(let k=0;k<3;k++){inst('rock'+k,34,()=>{const x=ox+(R()-.5)*250,z=(R()-.5)*190,big=R()<.3,s=big?1+R()*1.9:.18+R()*.5;if(!free(x,z,s+1.2))return;return{x,z,s,r:R()*6.28,sink:s*.25,c:big?s*.75:0,ch:s*1.1}},true)}
  for(let k=0;k<2;k++)inst('joshua'+k,ox?5:16,()=>{const x=ox+(R()-.5)*230,z=(R()-.5)*180;if(!free(x,z,2.5)||Math.hypot(x+42,z-24)<12)return;return{x,z,s:.95+R()*.75,r:R()*6.28,c:.24,ch:3}},true)}
// ---------- setup
export async function build(canvas){
  renderer=new T.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance',stencil:false});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.NoToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.info.autoReset=false;
  makeSky();setSky();
  sun.castShadow=true;scene.add(sun,sun.target,hemi);fpScene.add(fpSun,fpSun.target,fpHemi);scene.fog=new T.FogExp2(0xffffff,.0022);applyShadow();
  const pm=new T.PMREMGenerator(renderer),es=new T.Scene();es.add(sky.clone());const gd=new T.Mesh(new T.CircleGeometry(900,24),new T.MeshBasicMaterial({color:0x8a6a45}));gd.rotation.x=-Math.PI/2;gd.position.y=-3;es.add(gd);
  G.env=()=>{const e=pm.fromScene(es,.03,.1,2000).texture;scene.environment=e;fpScene.environment=e};
  makePost()}
function applyShadow(){const Q=QUAL[G.q];sun.shadow.mapSize.set(Q.sh,Q.sh);const s=sun.shadow.camera;s.left=s.bottom=-Q.sr;s.right=s.top=Q.sr;s.near=1;s.far=170;s.updateProjectionMatrix();sun.shadow.bias=-.0004;sun.shadow.normalBias=.035;if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
let lucky,damG,hall,water,stripG,house,baseG,office;
const regOf=f=>{const b=new Set(scene.children);f();const g=new T.Group();scene.children.filter(o=>!b.has(o)&&!o.isLight).forEach(o=>g.add(o));scene.add(g);return g};
export function buildWorld(){lucky=regOf(()=>{
  G.env();makeTerrain();makeFar();
  const W=A.glb.world.scene;W.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;o.material=mat(n);o.castShadow=!['glass','puddle','bulb','neon','neon2'].includes(n);o.receiveShadow=true;o.matrixAutoUpdate=false;o.updateMatrix()});scene.add(W);
  A.glb.kit.scene.traverse(o=>{if(o.isMesh){o.userData.mn=o.material.name;o.castShadow=o.receiveShadow=true}});
  const Y=A.glb.cryo.scene;Y.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;o.material=matCry(n);o.castShadow=false;o.receiveShadow=false;if(n==='podglass')o.renderOrder=2});scene.add(Y);inner=Y;Y.visible=false;
  scatter(A.json.world.cols)});scene.add(inner);markKit('kit2')}
const markKit=n=>A.glb[n].scene.traverse(o=>{if(o.isMesh)o.userData.mn=o.material.name});
let inner;export let region='lucky',damReady=false;export const ready=()=>{damReady=true};
export function setInterior(v){G.interior=v;inner.visible=v==='cryo'||v===true;if(hall)hall.visible=v==='hall';if(house)house.visible=v==='house';if(stripG)stripG.visible=!v&&region==='strip';if(office)office.visible=v==='office';if(baseG)baseG.visible=!v&&region==='base';if(monG)monG.visible=!v&&region==='mon';if(roadG)roadG.visible=!v&&region==='road';if(!v)G.cool=0;sky.visible=!v;lucky.visible=!v&&region==='lucky';if(damG)damG.visible=!v&&region==='dam';camera.far=v?72:1600;camera.updateProjectionMatrix()}
export function setRegion(r){region=r;setInterior(G.interior)}
export function hallLight(on){cryU.uA.value.setRGB(1,.9,.72).multiplyScalar(on?5.2:1.7);cryU.uB.value.setRGB(1,.35,.12).multiplyScalar(on?1.2:4);G.cryHemi=on?.6:.34;G.cool=0;const w=M.winlit$c;if(w)w.emissiveIntensity=on?1.3:.45}
export function buildDam(){damG=regOf(()=>{terrMesh(2000,s=>120*s+330*s*Math.abs(s)**2.6,'t_crock',G.q?190:140);
   const wm=new T.MeshStandardMaterial({color:0x1c4a4c,roughness:.13,metalness:.15,normalMap:tex('t_rock_n',{srgb:false}).clone()});wm.normalMap.repeat.set(46,46);wm.normalMap.needsUpdate=true;wm.normalScale.set(.16,.16);water=wm.normalMap;
   const pl=(w,h,x,y,z)=>{const m=new T.Mesh(new T.PlaneGeometry(w,h).rotateX(-Math.PI/2),wm);m.position.set(x,y,z);m.receiveShadow=true;scene.add(m)};pl(420,430,2000,-6,-219);pl(170,420,2000,-59,250);
   const W=A.glb.dam.scene;W.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;o.material=mat(n);o.castShadow=n!=='winlit';o.receiveShadow=true});scene.add(W);
   scatter(A.json.dam.cols,2000,(x,z)=>{const h=H(x,z),u=Math.abs(x-2000);return h>-1&&h<34&&u>69&&(Math.abs(z-14.7)>8)&&!(u<116&&Math.abs(z-14.7)<27&&Math.random()<.0)},.55)});
  hall=A.glb.thall.scene;hall.traverse(o=>{if(!o.isMesh)return;o.material=matCry(o.material.name)});scene.add(hall);hall.visible=false;damG.visible=false}
export let stripReady=false;export const readyS=()=>{stripReady=true};
export function houseLight(){cryU.uA.value.setRGB(1,.78,.5).multiplyScalar(4.4);cryU.uB.value.setRGB(.4,.95,1).multiplyScalar(4.2);G.cryHemi=.5;G.cool=0}
export function buildStrip(){stripG=regOf(()=>{const t=terrMesh(4000,s=>140*s+520*s*Math.abs(s)**2.8,'t_rock',G.q?120:90);t.receiveShadow=false;
   const W=A.glb.strip.scene;W.traverse(o=>{if(!o.isMesh)return;const n=o.material.name,z=o.parent?.name+o.name;o.material=matNeo(n);o.castShadow=!/^n(pink|teal|gold)|signs|curt|glass$|tarm/.test(n)&&!/skyline|string/.test(z);o.receiveShadow=true;o.matrixAutoUpdate=false;o.updateMatrix()});scene.add(W)});
  house=A.glb.house.scene;house.traverse(o=>{if(!o.isMesh)return;o.material=matCry(o.material.name)});scene.add(house);house.visible=false;stripG.visible=false}
export let monReady=false,mon={doors:[]};let monG;export const readyM=()=>{monReady=true};
export let baseReady=false,dish=null,bar=null;export const readyB=()=>{baseReady=true};
export function buildBase(){baseG=regOf(()=>{const t=terrMesh(6000,s=>140*s+560*s*Math.abs(s)**2.8,'t_rock',G.q?120:90);t.material.color.setRGB(1.5,1.5,1.52);
   const W=A.glb.a51.scene;const kids=[...W.children];for(const o of kids)if(o.name==='dish'){dish=new T.Group();dish.position.set(5904,7,34);o.position.sub(dish.position);W.add(dish);dish.add(o)}else if(o.name==='bar')bar=o;
   W.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;o.material=matNeo(n);o.castShadow=!/^n(pink|teal|gold)|signs|curt|glass|tarm|flood/.test(n);o.receiveShadow=true});scene.add(W)});
  office=A.glb.office.scene;office.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;o.material=matCry(n);if(n==='podglass')o.renderOrder=2});scene.add(office);office.visible=false;baseG.visible=false}
// red sandstone, drawn from world position so no seam ever shows: beds of colour, varnish streaks, sand on the slopes
function mesaMat(){const m=new T.MeshStandardMaterial({roughness:.96,metalness:0,vertexColors:true});const u={tR:{value:tex('t_crock')},tD:{value:tex('t_dirt')},tN:{value:tex('noise',{srgb:false})}};m.onBeforeCompile=s=>{Object.assign(s.uniforms,u,neoU);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wP;varying vec3 wN;').replace('#include <begin_vertex>','#include <begin_vertex>\nwP=(modelMatrix*vec4(position,1.)).xyz-vec3(8000.,0.,0.);wN=normalize(mat3(modelMatrix)*normal);');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 wP;varying vec3 wN;uniform sampler2D tR,tD,tN;uniform vec3 uNA,uNB;').replace('#include <color_fragment>',`vec3 nn=normalize(wN),an=abs(nn);float far=smoothstep(18.,150.,length(vViewPosition));vec2 q=an.x>an.z?wP.zy:wP.xy;
   vec3 r=mix(texture2D(tR,q*.22).rgb,texture2D(tR,q*vec2(.035,.028)).rgb,.35+far*.55);float hs=wP.y+texture2D(tN,wP.xz*.004).r*9.;float b1=texture2D(tN,vec2(hs*.021,.37)).r,b2=texture2D(tN,vec2(hs*.11,.71)).g;float st=texture2D(tN,vec2((wP.x+wP.z)*.035,wP.y*.0045)).b;
   r=mix(r,vec3(dot(r,vec3(.33))),.55)*vec3(1.72,.83,.52)*(.62+.5*b1+.34*b2);r=mix(r,r*vec3(.55,.45,.45),smoothstep(.55,.82,st)*.6);r=mix(r,r*vec3(1.2,1.12,1.02),smoothstep(.6,.72,b1)*.6);
   float cr=texture2D(tN,vec2((wP.x*.8+wP.z)*.075+b2*.02,wP.y*.0016)).g;r*=1.-.26*smoothstep(.57,.66,cr)*(1.-smoothstep(.66,.76,cr))*smoothstep(.3,.65,b1+b2*.4);vec3 sd=mix(texture2D(tD,wP.xz*.21).rgb,texture2D(tD,wP.xz*.03).rgb,.3+far*.6)*vec3(1.5,.86,.58);diffuseColor.rgb=mix(r,sd,smoothstep(.55,.86,nn.y+.16*(b2-.5)));`).replace('#include <aomap_fragment>','float vAO=clamp(vColor.r*1.1,0.,1.);reflectedLight.indirectDiffuse*=vAO;reflectedLight.directDiffuse*=mix(.6,1.,vAO);reflectedLight.indirectDiffuse+=(diffuseColor.rgb+.02)*vColor.g*uNA*mix(.5,1.,vAO);')};return m}
export function monMats(){const S=S_,X=X_;X('signs6',{roughness:.85,side:T.DoubleSide});X('redt',{t:'damc',color:0xa83c26,side:T.DoubleSide,roughness:.95});X('canv',{t:'damc',color:0xcdb48c,side:T.DoubleSide,roughness:.95});S('timber',{color:0x5a4330,roughness:.9});S('ironb',{color:0x2a2624,roughness:.6,metalness:.6});S('coal',{color:0x1a0a06,emissive:0xff5a1a,emissiveIntensity:2.2});X('adobe',{t:'damc',color:0xe6b28a,roughness:.95},'plaster_n');X('chalk',{t:'damc',color:0xe8d9be},'plaster_n');X('sand',{t:'ground',color:0xffcf9c});S('sage',{color:0x8a8a62,side:T.DoubleSide,roughness:1});X('schoolb',{t:'damc',color:0xe09a22,roughness:.6,metalness:.2},'paint_n')}
export function buildMon(){monG=regOf(()=>{const t=terrMesh(8000,s=>140*s+640*s*Math.abs(s)**2.8,'t_crock',G.q?120:90);t.material.color.setRGB(1.75,.93,.62);const W=A.glb.mon.scene,mm=mesaMat();W.traverse(o=>{if(!o.isMesh)return;const n=o.material.name,z=(o.parent?.name||'')+o.name;o.material=n==='mesa'?mm:matNeo(n);o.castShadow=!/buttes|road|ring/.test(z)&&!/glass|tarm|sand|coal/.test(n);o.receiveShadow=true;const c=z.match(/cdoor(\d)/);if(c)(mon.doors[+c[1]]=mon.doors[+c[1]]||[]).push(o)});scene.add(W)});monG.visible=false}
export let roadReady=false;let roadG;export const readyR=()=>{roadReady=true};
export function buildRoad(){roadG=regOf(()=>{terrMesh(10000,s=>130*s+620*s*Math.abs(s)**3,'t_rock',G.q?130:96);roadStrip(10000);const W=A.glb.road.scene;W.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;o.material=mat(n);o.castShadow=!/glass/.test(n);o.receiveShadow=true});scene.add(W);scatter(A.json.road.cols,10000,()=>true,.8)});roadG.visible=false}
export function kit(name){const g=(A.glb.kit.scene.getObjectByName(name)||A.glb.kit2.scene.getObjectByName(name)).clone(true);g.traverse(o=>{if(o.isMesh){o.material=mat(o.userData.mn||o.material.name,false);o.castShadow=o.receiveShadow=true}});return g}
// ---------- post
let rt,b1,b2,fsq,cams,mDown,mBlur,mOut,pw=0,ph=0;
export const outU={tC:{value:null},tB:{value:null},uT:{value:0},uV:{value:new T.Vector4()},uSunP:{value:new T.Vector3()},uSat:{value:1},uCool:{value:0},uExp:{value:.92},uFade:{value:0}};
function makePost(){
  cams=new T.OrthographicCamera(-1,1,1,-1,0,1);const vs='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',P=(u,f)=>new T.ShaderMaterial({uniforms:u,vertexShader:vs,fragmentShader:f,depthTest:false,depthWrite:false});
  mDown=P({t:{value:null},px:{value:new T.Vector2()}},`varying vec2 u;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,mod(float(i),2.)*2.-1.)*px;c+=min(texture2D(t,u+o).rgb,vec3(12.));}c*=.25;float l=dot(c,vec3(.3,.59,.11));gl_FragColor=vec4(c*smoothstep(.85,2.2,l),1.);}`);
  mBlur=P({t:{value:null},d:{value:new T.Vector2()}},`varying vec2 u;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,u).rgb*.2;c+=(texture2D(t,u+d*1.4).rgb+texture2D(t,u-d*1.4).rgb)*.18;c+=(texture2D(t,u+d*3.4).rgb+texture2D(t,u-d*3.4).rgb)*.13;c+=(texture2D(t,u+d*6.).rgb+texture2D(t,u-d*6.).rgb)*.09;gl_FragColor=vec4(c,1.);}`);
  mOut=P(outU,`varying vec2 u;uniform sampler2D tC,tB;uniform float uT,uSat,uExp,uFade,uCool;uniform vec4 uV;uniform vec3 uSunP;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 c=u-.5;float r=dot(c,c);vec2 q=u;q.x+=uV.x*.004*sin(u.y*40.+uT*30.);
   vec3 a=texture2D(tC,q).rgb;if(uV.x>.02||uV.y>.02){float k=(uV.x+uV.y)*.006;a.r=texture2D(tC,q+c*k).r;a.b=texture2D(tC,q-c*k).b;}
   vec3 b=texture2D(tB,q).rgb;a+=b*.55;
   if(uSunP.z>0.){vec3 s=vec3(0.);vec2 d=(uSunP.xy-u)*.11,p=u;for(int i=0;i<8;i++){p+=d;s+=texture2D(tB,p).rgb*(1.-float(i)/8.);}a+=s*.045*uSunP.z;}
   a*=uExp;a=aces(a);float l=dot(a,vec3(.3,.59,.11));a=mix(vec3(l),a,.86*uSat);
   vec3 raw=mix(vec3(l),a,.95);a=mix(a*vec3(.98,1.,.93)+vec3(.012,.008,0.),a*vec3(1.06,.985,.85),smoothstep(.1,.8,l));a=mix(a,a*a*(3.-2.*a),.24);a=mix(a,raw*vec3(.95,1.,1.05),uCool);
   a*=1.-r*(.85+uV.y*1.4+uV.z*.8);a=mix(a,a*vec3(1.25,.55,.4),uV.y*smoothstep(.08,.5,r)*1.2);a=mix(a,vec3(l)*vec3(1.05,.86,.5)*1.15,uV.z*.55);
   float n=h(u*vec2(917.,613.)+fract(uT)*7.);a+=uV.w*vec3(1.,.95,.86);a*=1.-uFade;
   a=pow(max(a,0.),vec3(1./2.2));a+=(n-.5)*(.028+uV.x*.07);gl_FragColor=vec4(a,1.);}`);
  fsq=new T.Mesh(new T.PlaneGeometry(2,2),mOut);fsq.frustumCulled=false;resize()}
export function resize(){
  const Q=QUAL[G.q],w=innerWidth,h=innerHeight,dpr=Math.min(devicePixelRatio||1,3);let s=Q.px*Math.min(dpr,2)*(G.dyn||1);const maxP=[620e3,1.25e6,2.6e6][G.q];s=Math.min(s,Math.sqrt(maxP/(w*h)));pw=Math.max(2,w*s|0);ph=Math.max(2,h*s|0);
  renderer.setPixelRatio(1);renderer.setSize(pw,ph,false);[rt,b1,b2].forEach(r=>r&&r.dispose());rt=new T.WebGLRenderTarget(pw,ph,{type:T.HalfFloatType,samples:Q.aa});const o={type:T.HalfFloatType,depthBuffer:false};b1=new T.WebGLRenderTarget(pw>>2,ph>>2,o);b2=new T.WebGLRenderTarget(pw>>2,ph>>2,o);
  camera.aspect=fpCam.aspect=w/h;baseFov=w<h?80:68;fpCam.fov=w<h?74:52;camera.updateProjectionMatrix();fpCam.updateProjectionMatrix()}
export let baseFov=70;
export function setQuality(q){G.q=q;applyShadow();resize()}
const look=V(),sp=V();let frame=0;
export const S0={fp:true};
export function render(t){if(G.nr)return;if(water)water.offset.set(t*.004,t*.007);
  frame++;renderer.info.reset();setSky();skyU.uT.value=t;skyU.uFlash.value=G.flash;if(plants.wind)plants.wind.value=t*(1+G.storm*2.4);
  sky.position.copy(camera.position);camera.getWorldDirection(look);
  const f=Math.max(0,look.dot(skyU.uSun.value));scene.fog.color.copy(fogBase).lerp(sunCol,f*f*f*.32*(1-G.storm)*(1-night));scene.fog.density=G.interior?(G.cool>.8?.006:G.interior==='hall'?.012:.03):lerp(.0021,.021,G.storm)+G.rad*.006;
  const c=camera.position,st=.25,r=QUAL[G.q].sr*.62;look.y=0;look.normalize();const tx=Math.round((c.x+look.x*r)/st)*st,tz=Math.round((c.z+look.z*r)/st)*st;sun.target.position.set(tx,0,tz);sun.position.set(tx,0,tz).addScaledVector(sunDir,85);
  renderer.shadowMap.autoUpdate=!G.interior&&(G.q>1||frame%2==0);
  fpSun.color.copy(sun.color);fpSun.intensity=sun.intensity*(G.inShade?.12:1);fpSun.position.copy(sunDir).multiplyScalar(5).add(c);fpSun.target.position.copy(c);fpHemi.color.copy(hemi.color);fpHemi.groundColor.copy(hemi.groundColor);fpHemi.intensity=hemi.intensity*(G.inShade?.6:1.05);
  if(G.shake>.001){camera.rotation.z+=rnd(-1,1)*G.shake*.02;camera.position.x+=rnd(-1,1)*G.shake*.05;camera.position.y+=rnd(-1,1)*G.shake*.05}
  camera.updateMatrixWorld();renderer.setRenderTarget(rt);renderer.autoClear=true;renderer.render(scene,camera);
  if(S0.fp){fpCam.position.copy(camera.position);fpCam.quaternion.copy(camera.quaternion);renderer.autoClear=false;renderer.clearDepth();const a=renderer.shadowMap.autoUpdate;renderer.shadowMap.autoUpdate=false;renderer.render(fpScene,fpCam);renderer.shadowMap.autoUpdate=a;renderer.autoClear=true}
  const pass=(m,o)=>{fsq.material=m;renderer.setRenderTarget(o);renderer.render(fsq,cams)};
  mDown.uniforms.t.value=rt.texture;mDown.uniforms.px.value.set(1/pw,1/ph);pass(mDown,b1);
  for(let i=0;i<2;i++){const k=1+i*1.6;mBlur.uniforms.t.value=b1.texture;mBlur.uniforms.d.value.set(4*k/pw,0);pass(mBlur,b2);mBlur.uniforms.t.value=b2.texture;mBlur.uniforms.d.value.set(0,4*k/ph);pass(mBlur,b1)}
  sp.copy(camera.position).addScaledVector(skyU.uSun.value,500).project(camera);outU.uSunP.value.set(sp.x*.5+.5,sp.y*.5+.5,sp.z<1&&Math.abs(sp.x)<1.5&&Math.abs(sp.y)<1.5&&night<.5&&!G.interior?(1-G.storm)*(1-night):0);
  outU.tC.value=rt.texture;outU.tB.value=b1.texture;outU.uT.value=t%100;outU.uV.value.set(G.radFx||0,G.hurt,G.focus,G.flash);outU.uExp.value=lerp(.9,1.55,night)*(G.exp||1);outU.uFade.value=G.fade;outU.uCool.value=G.interior?G.cool||0:0;pass(mOut,null)}
