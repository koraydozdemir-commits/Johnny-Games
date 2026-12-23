// In-engine cutscenes: a list of shots, each with a length, a camera path, subtitles and start/tick hooks.
import * as T from 'three';
import * as E from './engine.js';
import {G,V,clamp,lerp,sst,rnd,camera} from './engine.js';
import * as C from './actors.js';
import * as PP from './people.js';
import * as FX from './fx.js';
import * as AU from './audio.js';
import {$,show} from './ui.js';
const O=V(0,60,500);                       // facility origin
export const F={state:'dead',lamps:[],lid:0,door:null}; // shared facility state
const HOT=new T.Color(1.5,5,3.2),RED=new T.Color(6,.5,.2),AMB=new T.Color(6,3.2,.7),OFF=new T.Color(.02,.02,.02);
export function initFacility(){for(const m of E.A.json.cryo.marks)if(m.t==='pod'){const s=new T.Mesh(new T.SphereGeometry(.045,10,8),new T.MeshBasicMaterial({color:OFF.clone(),fog:false}));s.position.set(...m.p);E.scene.add(s);F.lamps.push({n:m.n,m:s,p:s.position})}
  F.lid=E.A.glb.cryo.scene.getObjectByName('lid');
  FX.lamps.push({p:V(0,63.2,493),c:0xe6f0e4,k:26,on:()=>G.interior&&F.state==='live'},{p:V(0,63,498),c:0xe6f0e4,k:12,on:()=>G.interior&&F.state==='live'},{p:V(-3.4,62.2,477.3),c:0xff9a3a,k:15,on:()=>G.interior&&F.state==='dead'},{p:V(1.9,62.8,468.6),c:0xff9a3a,k:13,on:()=>G.interior&&F.state==='dead'},{p:V(.2,62.1,497.2),c:0xffb060,k:11,on:()=>G.interior&&F.state==='dead'},{p:V(6.5,61.3,479.2),c:0x6dff96,k:5,w:5,on:()=>G.interior&&F.state==='dead'})}
const SW={inst:[.3,.62],ifl:[.2,.8]};
export function facility(s,lit=1){F.state=s;const d=s==='dead',A=E.cryU.uA.value,B=E.cryU.uB.value;if(!d){A.setRGB(.96,1.02,1.06).multiplyScalar(1.75*lit);B.setRGB(.25,.16,.08)}else{A.setRGB(.34,.4,.46);B.setRGB(5.8,2.8,.95)}
  G.cryHemi=d?.42:.5*lit;G.cool=d?.35:1;for(const l of F.lamps)l.m.material.color.copy(d?(l.n===7?AMB:OFF):HOT);
  for(const i of[0,1,2]){const m=E.M['occ'+i+'$'];if(m){m.map=E.tex((d?'t_ded':'t_occ')+i);m.color.setScalar(d?4:1.15)}}for(const k in SW){const m=E.M[k+'$'];if(m){m.map=E.tex('t_'+k+(d?'_d':''));m.roughness=SW[k][d?1:0]}}
  const P=(k,a,b)=>{const m=E.M[k+'$'];if(m)m.color.set(d?b:a)};P('satin',0xc4cdd1,0x6d675c);P('pad',0x7f9aa8,0x4c4a40);P('podglass',0xcfeaf0,0x7d785f);const g=E.M.podglass$;if(g){g.opacity=d?.13:.13;g.roughness=d?.5:.05}
  const q=E.M.cool$;if(q)q.emissiveIntensity=d?0:2.6*lit;const a=E.M.amber$;if(a)a.emissiveIntensity=d?5:1.3;const Y=E.A.glb.cryo.scene;for(const o of Y.children){if(o.name.startsWith('decay'))o.visible=d;if(o.name.startsWith('clean'))o.visible=!d}}
export const lid=y=>{if(F.lid)F.lid.position.y=y+(F.lid.userData.y??=F.lid.position.y)};
const cap=(t,k='')=>{const e=$('#cap');e.className=k;e.textContent=t;e.hidden=!t};
const sub=(w,t)=>{const e=$('#csub');e.innerHTML=t?(w?`<b>${w}</b> `:'')+t:'';e.hidden=!t};
const ice=o=>$('#ice').style.opacity=o;
let cs=null;export const playing=()=>!!cs;
export function skip(){if(!cs)return;const c=cs;cs=null;fin(c)}
function fin(c){AU.hushVoice();c.off?.();show('cine',false);cap('');sub();ice(0);G.fade=0;G.flash=0;G.shake=0;c.end()}
export function run(shots,{end,off}){cs={shots,i:-1,t:0,end,off};show('cine');next()}
function next(){cs.i++;cs.t=0;cs.si=0;sub();cap('');ice(0);const s=cs.shots[cs.i];if(!s){const c=cs;cs=null;fin(c);return}G.fade=s.fi===0?0:1;s.on?.()}
const look=(p,t,f=50,r=0)=>{camera.position.copy(p);camera.lookAt(t);if(r)camera.rotateZ(r);const w=innerWidth<innerHeight?1.38:1;if(camera.fov!==f*w){camera.fov=f*w;camera.updateProjectionMatrix()}};
const mixv=(a,b,k)=>a.clone().lerp(b,k);
export function step(dt){if(!cs)return;const s=cs.shots[cs.i];cs.t+=dt;const t=cs.t,k=clamp(t/s.d);const fi=s.fi??.7,fo=s.fo??.6;G.fade=Math.max(fi?1-t/fi:0,fo?1-(s.d-t)/fo:0,0);if(s.black)G.fade=1;
  while(s.subs&&cs.si<s.subs.length&&t>=s.subs[cs.si][0]){const q=s.subs[cs.si++];{q[3]?cap(q[2],q[3]):sub(q[1],q[2]);if(q[1]==='Technician:'&&cs.tech)PP.speak(cs.tech,'',q[2],{w:{g:'m',f:121},mood:'warm'})}}
  if(s.from)look(mixv(s.from,s.to||s.from,k*k*(3-2*k)),mixv(s.at,s.at2||s.at,k*k*(3-2*k)),s.fov,s.roll);s.tick?.(t,k,dt);if(t>=s.d)next()}
// ---------- before the bombs: fresh paint on the surface, swapped back when the shot ends
const NEW={red:0xb5322b,cream:0xe9dfc6,teal:0x3f9d95,rust:0x8d9298,corr:0xb4b9bd,steel:0x5d6f80,hazard:0xe9dfc6,plaster:0xd6c9ae},old={};
export function prewar(on){for(const b in NEW)for(const n of[b,b+'$']){const m=E.M[n];if(!m||!m.map)continue;if(on&&!old[n]){old[n]=m.map;const c=new T.Color(NEW[b]).convertLinearToSRGB(),d=new T.DataTexture(new Uint8Array([c.r*255,c.g*255,c.b*255,255]),1,1);d.colorSpace=T.SRGBColorSpace;d.needsUpdate=true;m.map=d}else if(!on&&old[n]){m.map.dispose();m.map=old[n];delete old[n]}}}
// ---------- the opening
export function opening(hook){let tech;const I=(x,y,z)=>V(x,O.y+y,O.z+z);const clean=()=>{prewar(false);tech&&tech.dispose();tech=null;AU.setSiren(false)};
  const pov=I(0,1.93,-1.1),tT=0;const inside=on=>hook.inside(on);
  const S=[
   {d:7.5,from:I(0,2.6,-14.6),to:I(0,1.9,-9.2),at:I(-2.6,1.2,-20+9),at2:I(-1.4,1.35,-1),fov:46,fi:1.6,on(){inside(true);facility('live');lid(2.02);AU.play('throb')},subs:[[.9,'','The last night of the old world','c'],[4.4,'','Continuity Site 3','c']]},
   {d:9.4,from:pov,to:pov,at:I(.1,1.5,-3),fov:50,fi:.35,on(){tech=cs.tech=new C.Human('tech');tech.pos.copy(I(.16,0,-2.42));tech.yaw=0;tech.play('m_gestic_talk_neutral_01',{fade:0})},subs:[[.4,'Technician:','Comfortable, Secretary? Ten years asleep, and you won’t feel one of them.'],[5,'Technician:','The others all run off the mains. You’re the only one who paid for a backup generator.']],tick(t,k,dt){tech.face.look=camera.position;if(tech.say&&(tech.say.t+=dt)>tech.say.end){tech.say=null;tech.play('m_idle_neutral_01',{fade:.4})}tech.update(dt);camera.position.y+=Math.sin(t*1.4)*.004}},
   {d:4.8,from:pov,to:pov,at:I(.1,1.5,-3),at2:I(0,1.7,-3),fov:50,fi:0,fo:.2,on(){tech&&tech.play('m_idle_neutral_01');AU.play('door')},subs:[[.5,'Technician:','Between us? I’d have paid too.']],tick(t,k,dt){tech.face.look=camera.position;if(tech.say&&(tech.say.t+=dt)>tech.say.end){tech.say=null;tech.play('m_idle_neutral_01',{fade:.4})}tech.update(dt);lid(2.02*(1-sst(1.2,3.4,t)));if(t>3.4&&!this.a){this.a=1;AU.play('hiss');G.shake=.3}}},
   {d:9.5,from:V(-9.5,1.3,3.4),to:V(-10.6,1.6,2.9),at:V(-60,9,-15),at2:V(-60,14,-16),fov:44,fi:.6,fo:.9,on(){tech.dispose();tech=null;inside(false);prewar(true);G.time=20.05;hook.neon(true);AU.setSiren(true);this.b=0},subs:[[1,'Radio:','…this is not a test. Repeat, this is not…']],tick(t){if(t>3.6&&!this.b){this.b=1;AU.setSiren(false);sub();FX.detonate(V(-128,E.H(-128,-34),-34));G.flash=1.6;setTimeout(()=>{if(cs){AU.play('nuke',6);G.shake=2.2}},700)}}},
   {d:6.2,from:pov,to:pov,at:I(0,1.5,-6),fov:56,fi:.3,fo:1.3,on(){prewar(false);inside(true);hook.neon(false);facility('live');lid(0);AU.play('hiss');G.flash=0},subs:[[.6,'Cradle:','Blast door sealed. Goodnight, Secretary.']],tick(t){const f=t<2.4&&Math.random()<.25?.25:1;facility('live',f);if(t<2.2)G.shake=.5;ice(sst(1.2,5.4,t))}},
   {d:6.4,black:1,on(){AU.play('throb')},subs:[[.3,'','Year 10','c big'],[1.9,'','Year 90','c big'],[3.5,'','Year 200','c big']]},
   {d:14.2,fi:1.4,fo:0,on(){facility('dead');lid(0);AU.play('hiss')},subs:[[1.6,'Cradle:','Good morning, Secretary.'],[4.4,'Cradle:','You have overslept.'],[8.9,'Cradle:','All other occupants: no life signs.']],tick(t){ice(1-sst(.2,2.6,t));lid(2.02*sst(2.2,3.6,t));if(t>2.2&&!this.a){this.a=1;AU.play('door')}const f=sst(3.8,4.5,t),u=sst(5.7,7.6,t),s=sst(7.8,9,t)*(1-sst(11.9,13.6,t)),s2=sst(10.1,11.1,t),y=lerp(lerp(1.93,.32,f*f),1.66,u),z=lerp(lerp(-1.1,-2.15,f),-2.7,u);if(t>4.4&&!this.b){this.b=1;AU.play('land');G.shake=.5}
     const at=I(lerp(0,.5,f)*(1-u),lerp(lerp(1.5,.02,f),1.66,u),lerp(lerp(-6,-3.1,f),-9,u)),L=I(-3.9,1.55,-3.1),R=I(3.9,1.55,-3.1),m=L.lerp(I(0,1.5,-8),Math.sin(s2*Math.PI)).lerp(R,s2);look(I(0,y,z),at.lerp(m,s),lerp(lerp(56,68,u),42,s),f*(1-u)*.55)}}];
  run(S,{end:hook.end,off:clean})}
// ---------- first sight of the desert
export function reveal(hook){const S=[
   {d:3.6,fi:0,fo:0,from:V(-12,1.66,40.2),to:V(-12,1.7,37.6),at:V(-10,2,0),at2:V(4,3.4,-14),fov:60,on(){hook.inside(false);G.flash=1.25;AU.play('door')}},
   {d:9,fi:0,fo:0,from:V(-12,1.7,37.6),to:V(-9,9.5,45),at:V(4,3.4,-14),at2:V(-150,16,-22),fov:56,on(){},subs:[[2.6,'','Wasteland','logo']]},
   {d:3.4,fi:.5,fo:0,from:V(-12,3.4,39.6),to:V(-12,1.66,38.4),at:V(-4,1.6,0),at2:V(-12,1.66,0),fov:64}];
  run(S,{end:hook.end})}
// ---------- arriving at the dam
export function damReveal(hook){const X=2000;run([
  {d:7,fi:1.2,fo:.5,from:V(X-34,-34,128),to:V(X+18,-22,112),at:V(X-6,-22,0),at2:V(X,-14,0),fov:58,on(){},subs:[[1.4,'','Hoover Dam','logo']]},
  {d:5.6,fi:.5,fo:.5,from:V(X-70,9,34),to:V(X-52,7,24),at:V(X+10,1,2),at2:V(X+40,1,6),fov:50,subs:[[.6,'Radio:','…all TPR units, hold the western gate. The Spartans have the far bank.']]},
  {d:3.6,fi:.5,fo:0,from:V(1884,4,17),to:V(1888,1.7,15.5),at:V(1930,1.5,14),at2:V(1940,1.6,14.4),fov:62}],{end:hook.end})}
// ---------- arriving on the Strip
export function stripReveal(hook){const X=4000;run([
  {d:7.4,fi:1.2,fo:.5,from:V(X+134,13,7),to:V(X+112,7.5,3),at:V(X+30,20,-8),at2:V(X+26,26,-16),fov:58,on(){},subs:[[1.6,'','The Strip','logo']]},
  {d:5.6,fi:.4,fo:.5,from:V(X+30,9,9),to:V(X+14,6.4,6),at:V(X-20,2,0),at2:V(X-40,2,-2),fov:50,subs:[[.5,'Radio:','…four flags on the boulevard tonight, folks. If you are parked west of the sandbags, you are not parked any more.']]},
  {d:3.4,fi:.5,fo:0,from:V(X+108,4,-1),to:V(X+101,1.7,-1.5),at:V(X+60,5,0),at2:V(X+60,4,0),fov:62}],{end:hook.end})}
// ---------- the road to Area 51
export function baseReveal(hook){const X=6000;run([
  {d:7,fi:1.2,fo:.5,from:V(X+122,15,16),to:V(X+100,9,10),at:V(X+30,3,-2),at2:V(X,5,-6),fov:56,on(){},subs:[[1.4,'','Area 51','logo']]},
  {d:5.4,fi:.4,fo:.5,from:V(X-60,11,40),to:V(X-74,9,30),at:V(X-96,9,34),at2:V(X-70,6,-12),fov:52,subs:[[.5,'Radio:','…Continuity to all posts. The Director wakes at six. Shoes will be clean.']]},
  {d:3.4,fi:.5,fo:0,from:V(X+110,4,2),to:V(X+103,1.7,1),at:V(X+70,3,-2),at2:V(X+66,3,-2),fov:62}],{end:hook.end})}

// ---------- the road into the valley
export function monReveal(hook){const X=8000;run([
  {d:8,fi:1.4,fo:.5,from:V(X+262,3.2,2.2),to:V(X+214,2.4,.6),at:V(X-160,30,0),at2:V(X-160,34,0),fov:34,on(){},subs:[[1.8,'','Monument Valley','logo']]},
  {d:5.6,fi:.4,fo:.5,from:V(X+34,17,26),to:V(X+16,14,18),at:V(X-40,2,2),at2:V(X-70,3,0),fov:52,subs:[[.5,'A voice in the camp:','…nine, ten, eleven. Twelve’s asleep. Wake twelve up and count him again.']]},
  {d:3.4,fi:.5,fo:0,from:V(X+110,4,3),to:V(X+104,1.7,1.4),at:V(X+60,2,0),at2:V(X+60,3,0),fov:62}],{end:hook.end})}

// ---------- the last night at the dam
export function lastReveal(hook){const X=2000;AU.setSiren(true);run([
  {d:7,fi:1.2,fo:.5,from:V(X-30,-30,120),to:V(X+10,-14,100),at:V(X,-16,0),at2:V(X,-6,0),fov:56,on(){},subs:[[1.2,'','The Last Order','logo'],[4.4,'The dam:','Signature not received. Continuity will conclude in seventy-three minutes.']]},
  {d:5.4,fi:.4,fo:.5,from:V(X+60,8,6),to:V(X+72,6,9),at:V(X+100,1,13),at2:V(X+104,1,14),fov:46,on(){AU.setSiren(false)},subs:[[.5,'Across the water:','Old Guard! Nobody turns it off! Nobody!']]},
  {d:3.2,fi:.5,fo:0,from:V(1886,4,18),to:V(1890,1.7,15.5),at:V(1930,1.5,14),at2:V(1940,1.6,14.4),fov:62}],{end(){AU.setSiren(false);hook.end()}})}
