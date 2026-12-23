// Dying, waking up, and settling the score.
import * as T from 'three';
import {V,H,G,scene,camera,clamp,lerp,rnd,pick,kit} from './engine.js';
import {outU} from './engine.js';
import * as C from './actors.js';
import * as W from './world.js';
import * as F from './enemies.js';
import * as AU from './audio.js';
import * as PP from './people.js';
let X,d=null,wk=null,bag=null;const S=()=>X.S();
const up=V(0,1,0),NICK={raider:['Pinch','Hatchet','Little Dov','Rust','Mags the Lesser','Copper','Two-Tooth','Gravel'],spart:['Drakon','Kleon','Phylax','Myron'],troop:['Unit 4-4','Unit 7-1','Unit 0-9']};
const kindOf=e=>/spart|loch/.test(e.kind)?'spart':e.kind==='trooper'?'troop':'raider';
export const dying=()=>d;export const waking=()=>wk;
export function init(x){X=x;X.ints.push({p:()=>{const g=S().grudge;return g&&g.bag&&g.reg===S().reg&&(g.in||0)===(S().in||0)?V(g.p[0],g.p[1]+.3,g.p[2]):V(0,-99)},r:2.8,n:()=>`Pick up your ${S().grudge.n} chips`,act(){const g=S().grudge;S().grudge=null;X.give('chips',g.n);AU.play('mag');mark();X.save()}})}
function mark(){if(bag){scene.remove(bag);bag=null}const g=S().grudge;if(!g?.bag||g.reg!==S().reg||(g.in||0)!==(S().in||0))return;bag=kit('b_stash');bag.scale.setScalar(.42);bag.position.set(...g.p);bag.rotation.y=g.p[0]*7;scene.add(bag)}
const a_=n=>/^(Cutter|Lochagos|Unit|Pinch|The K)/.test(n)||NICK.raider.concat(NICK.spart).includes(n)?n:(/^[aeiou]/i.test(n)?'an ':'a ')+(/^(Direc|Spart|Scrap|House)/.test(n)?n:n.toLowerCase());
function verdict(who,e){if(who==='radiation')return['The air got you','Two hundred years of cold storage, undone by a bad patch of ground.'];if(who==='the blast')return['You launched it','And then you stood too close to it.'];if(who==='fall')return['The ground got you','It has been waiting there the whole time.'];if(!e)return[who?'Killed by '+a_(who):'You died',''];
  const n=a_(e.n),v=e.bot?'Shot to pieces by':!e.hum?'Brought down by':({machete:'Cut down by',gladius:'Run through by',lance:'Burned through by',shotgun:'Blown off your feet by'})[e.wep]||'Shot by';return[`${v} ${n}`,pick(e.hum?['They checked you were done. Then they checked your pockets.','They didn’t even stop walking.','You heard them laugh. Then you didn’t hear anything.']:e.bot?['It logged you as litter.','It went back to its route.']:['It dragged you a little way, then lost interest.'])]}
// ---------- the moment itself
export function begin(P,who,from,dmg){const near=F.foes.filter(e=>!e.dead&&!e.gone&&from&&e.pos.distanceTo(from)<.6)[0]||null;const s=S();const K=from?V(from.x-P.pos.x,0,from.z-P.pos.z):V(-Math.sin(P.yaw),0,-Math.cos(P.yaw));if(K.lengthSq()<.01)K.set(0,0,1);K.normalize();
  const gun=['pistol','rifle','shotgun','lance','machete'].includes(s.cur)?s.cur:null,b=new C.Human('boss',gun);
  b.pos.copy(P.pos);b.yaw=P.yaw+Math.PI;b.play(Math.hypot(P.vel.x,P.vel.z)>2.6?'m_run_neutral':'m_idle_neutral_01',{fade:0});b.update(.03,gun&&P.aim>.4?P.eye.clone().addScaledVector(K,9):null);b.root.visible=false;if(b.gun)b.gun.visible=false;
  const v=verdict(who,near);d={t:0,b,K,e:near,who,v,cut:false,cam:V(),at:V(),lost:0,yaw0:P.yaw,vel:P.vel.clone(),pow:clamp((dmg||20)/9,1.6,4.6)};
  if(near){d.home=near.home;near.home=near.pos.clone();near.patrol_=near.patrol;near.patrol=null}
  AU.music(null);AU.muffle(true);AU.ring();AU.play('hurt');G.shake=Math.max(G.shake,1.1);
  // what it costs
  const c=s.inv.chips||0,n=who==='the blast'?0:Math.min(c,Math.max(5,Math.floor(c*.25)));if(s.grudge&&!s.grudge.bag){const o=F.foes.find(e=>e.grudge);if(o&&o!==near){o.grudge=false}}if(n>0||near?.hum){if(n)s.inv.chips=c-n;const old=near?.grudge?s.grudge?.n||0:0;const take=near&&near.hum&&!near.team&&!near.nog;d.lost=n;
    if(take){let nm=near.n;if(near.kind!=='boss'&&near.kind!=='lochagos'&&!near.grudge)nm=pick(NICK[kindOf(near)]);d.nick=nm!==near.n?nm:'';s.grudge={n:n+old,nm,reg:s.reg,in:s.in||0,kind:near.kind,id:near.id||null,wep:near.wep,p:[+near.pos.x.toFixed(1),+near.pos.y.toFixed(1),+near.pos.z.toFixed(1)],t:clockN()};if(!near.grudge)arm(near)}
    else if(n)s.grudge={bag:1,n,reg:s.reg,in:s.in||0,p:[+P.pos.x.toFixed(1),+W.ground(P.pos.x,P.pos.z,P.pos.y+.3).toFixed(2),+P.pos.z.toFixed(1)]}}
  PP.died();s.mem.deadR=s.reg}
const clockN=()=>Math.round(G.time*10);
function arm(e){const g=S().grudge;e.grudge=true;e.n=g.nm;e.max=Math.round(e.max*1.25);e.hp=e.max;e.quiet=false;e.gone=false}
function frameCam(){const o=d.b.pos.clone().add(V(0,.75,0)),base=Math.atan2(-d.K.x,-d.K.z);let best=null,bl=0;const tall=innerWidth<innerHeight,R=tall?4.3:3.5;for(const a of[.55,-.55,.95,-.95,.2,1.5,-1.5,2.2,-2.2,3.1]){const q=V(Math.sin(base+a),.36,Math.cos(base+a)).normalize(),h=W.ray(o,q,R+.4),L=h?h.t-.35:R;if(L>bl+.25){bl=L;best=q}if(L>=R-.05)break}
  const L=Math.max(.9,Math.min(R,bl));d.q=best||V(0,.4,1).normalize();d.L=L;d.cam.copy(o).addScaledVector(d.q,L);const g=W.ground(d.cam.x,d.cam.z,d.cam.y);d.cam.y=Math.max(d.cam.y,g+.5)}
export function step(dt,P){if(!d)return 1;d.t+=dt;const t=d.t,b=d.b;
  if(!d.cut&&t>.42){d.cut=true;b.root.visible=true;if(b.gun)b.gun.visible=true;const gy=W.ground(P.pos.x,P.pos.z,P.pos.y+.4);const I=d.K.clone().multiplyScalar(-d.pow).addScaledVector(d.vel,.35).add(V(0,.7,0));b.die(I,gy);b.rag.floor=p=>W.ground(p.x,p.z,p.y+.1)+.045;b.rag.wall=(p,r)=>{const y=p.y;p.y-=.25;W.slide(p,r,.4);p.y=y};frameCam();d.at.copy(b.pos).add(V(0,1,0));G.hurt=0;G.shake=0}
  const slow=t<.42?.25:t<1.7?.4:.95;if(d.cut){b.update(dt*slow);drop(b,dt*slow)}
  outU.uSat.value=lerp(1,.22,clamp((t-.3)/1.6));G.hurt=t<.42?1:Math.max(0,.5-(t-.42));
  if(d.e&&!d.e.dead){const e=d.e;let y=Math.atan2(P.pos.x-e.pos.x,P.pos.z-e.pos.z)-e.m.yaw;y=Math.atan2(Math.sin(y),Math.cos(y));e.m.yaw+=y*Math.min(1,dt*4)}
  if(t>3.5)G.fade=Math.max(G.fade,clamp((t-3.5)/1.5));
  if(!d.shown&&t>4.7){d.shown=true;card()}return slow}
function drop(h,dt){if(h.gunDrop&&h.gun){const g=h.gun,y=h.gv.g+.04;h.gv.y-=9.8*dt;g.position.y+=h.gv.y*dt;g.rotation.z+=dt*2;if(g.position.y<=y){g.position.y=y;h.gunDrop=false;g.rotation.set(Math.PI/2,0,rnd(6));AU.play('metal',3)}}}
export function shot(P){if(!d)return;const t=d.t;if(!d.cut){const k=clamp(t/.42),s=Math.sin(d.yaw0-Math.atan2(d.K.x,d.K.z))>0?1:-1;camera.position.copy(P.pos).add(V(0,lerp(1.66,1.05,k*k),0)).addScaledVector(d.K,-k*.3);camera.rotation.set(P.pitch+k*.55,P.yaw+s*k*.25,s*k*.65,'YXZ');return}
  const p=d.b.bone('Pelvis').getWorldPosition(V()),u=t-.42,to=p.clone().add(V(0,.3,0));if(d.e&&!d.e.dead){const e=d.e.pos,L=e.distanceTo(p);if(L<26)to.lerp(V(e.x,e.y+1.2,e.z),clamp(.95/Math.max(2.4,L))*clamp(1.3-u*.45))}d.at.lerp(to,.13);camera.position.copy(d.cam).add(V(0,u*.17,0)).addScaledVector(d.q,Math.min(.35,u*.07));camera.lookAt(d.at);camera.rotateZ(Math.sin(u*.5)*.02);const f=innerWidth<innerHeight?62:50;if(camera.fov!==f){camera.fov=f;camera.updateProjectionMatrix()}}
function card(){const s=S(),g=s.grudge,$=X.$,h=Math.floor(G.time),m=String(Math.floor(G.time%1*60)).padStart(2,'0');$('#dead h2').textContent=d.v[0];$('#dwhy').textContent=d.v[1];$('#dwhen').textContent=`Day ${s.day}, ${String(h).padStart(2,'0')}:${m}. ${X.where()}`;
  $('#dlost').textContent=g?.bag&&d.lost?`${d.lost} chips are lying where you fell.`:g&&!g.bag&&d.e?.hum?(d.lost?`${g.nm} is carrying ${g.n} of your chips now.`:`They call this one ${g.nm}. Remember it.`):'';X.show('dead')}
export function skip(){if(d&&!d.shown&&d.t>1.1)d.t=Math.max(d.t,4.2)}
// ---------- afterwards
export function clear(){if(d){if(d.e){d.e.home=d.home||d.e.home;d.e.patrol=d.e.patrol_||d.e.patrol;d.e.patrol_=null}d.b.dispose();d=null}outU.uSat.value=1;AU.muffle(false)}
export function wake(P){wk={t:0,s:Math.random()<.5?1:-1};G.fade=1}
export function wakeStep(dt,P){if(!wk)return false;wk.t+=dt;const t=wk.t;const lid=t<.7?1:t<1.1?lerp(1,.45,(t-.7)/.4):t<1.5?lerp(.45,1,(t-1.1)/.4):t<2.4?lerp(1,0,(t-1.5)/.9):0;G.fade=lid;if(t>4.2){wk=null;X.mode('play');X.grab();return false}return true}
export function wakeCam(P){if(!wk)return;const e=clamp((wk.t-1.9)/2.1),k=e*e*(3-2*e);camera.position.y=P.pos.y+lerp(.34,1.66,k);camera.rotation.set(lerp(1.05,0,k)+Math.sin(k*9)*.03*(1-k),P.yaw+(1-k)*.35*wk.s,(1-k)*.55*wk.s,'YXZ')}
// put the killer back in the world after a reload, a trip away or a night's sleep
export function pop(){for(const e of F.foes)e.grudge=e.grudge||false;const g=S().grudge;mark();if(!g||g.bag||g.reg!==S().reg||F.foes.some(e=>e.grudge&&!e.dead))return;if(g.in&&g.in!==S().in)return;let e=g.id&&F.foes.find(e=>e.id===g.id);if(!e){if((S().in||0)!==(g.in||0))return;let[x,y,z]=g.p;const base=X.safe();if(Math.hypot(x-base[0],z-base[1])<22){const a=Math.atan2(x-base[0],z-base[1]);for(let r=24;r<44;r+=3){const q=base[0]+Math.sin(a)*r,w=base[1]+Math.cos(a)*r;if(W.walk(q,w)){x=q;z=w;break}}}e=F.spawn(g.kind,x,z,{wep:g.wep,y:y+.3,id:undefined})}arm(e)}
export function kill(e){const g=S().grudge;if(!e.grudge||!g||g.bag)return;e.grudge=false;S().grudge=null;if(g.n)X.give('chips',g.n);X.xp(45,'Score settled');setTimeout(()=>{X.banner('Score settled',g.n?`You took your ${g.n} chips back from ${g.nm}`:`${g.nm} won’t be telling that story again`);AU.play('quest')},3200)}
export function marker(){const g=S().grudge;if(!g||g.reg!==S().reg||(g.in||0)!==(S().in||0))return null;if(g.bag)return{x:g.p[0],z:g.p[2],bag:1};const e=F.foes.find(e=>e.grudge&&!e.dead);return e?e.pos:null}
export const quest=()=>{const s=S(),g=s.grudge;if(!g)return null;const where={lucky:'around the Lucky Star',dam:'at Hoover Dam',strip:'on the Strip',base:'around Area 51',mon:'in Monument Valley',road:'on Route 66'}[g.reg];return g.bag?{n:'What you dropped',d:`${g.n} chips are lying where you fell, ${where}. Die again before you get there and they’re gone.`,s:`Collect your ${g.n} chips`,p:marker()}:{n:`Settle with ${g.nm}`,d:`${g.nm} put you down ${where}${g.n?` and walked off with ${g.n} of your chips`:''}. Killing you has done wonders for their confidence, and their health.`,s:`Find ${g.nm}`,p:marker()}};
