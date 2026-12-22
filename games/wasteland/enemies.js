// Raiders, hounds and the sentry robot: perception, movement, attacks, damage.
import * as T from 'three';
import {V,G,H,scene,kit,camera,rnd,pick,clamp,lerp,mat,night} from './engine.js';
import {Human,Dog} from './actors.js';
import * as W from './world.js';
import * as FX from './fx.js';
import {play} from './audio.js';
import {NAMES,WEP} from './data.js';
export const foes=[],allies=[]; // allies fight beside the player and can't be hurt by them
const both=()=>allies.length?foes.concat(allies):foes;
const TEAM={spartan:'spa',spartanr:'spa',lochagos:'spa',trooper:'dir',soldier:'tpr',house:'john'};
let X; // game hooks: player, hit(dmg,from), onKill(e), turrets
export const link=x=>X=x;
class Bot{ // rigid robot
  constructor(){this.root=new T.Group();this.base=kit('sentry_base');this.top=kit('sentry_top');this.base.rotation.y=-Math.PI/2;this.piv=new T.Group();this.piv.position.y=1.12;this.top.rotation.y=-Math.PI/2;this.top.position.set(0,0,0);this.piv.add(this.top);this.root.add(this.base,this.piv);scene.add(this.root);this.pos=this.root.position;this.yaw=0;this.ty=0;this.sp=0;this.flinch=0}
  update(dt){this.root.rotation.y=this.yaw;if(this.dead){this.piv.rotation.x=lerp(this.piv.rotation.x,.62,dt*3);this.piv.rotation.z=lerp(this.piv.rotation.z,.22,dt*3);if(Math.random()<dt*7)FX.part(this.piv.getWorldPosition(V()),{s:.4,gr:.7,l:2,c:[.1,.09,.08],a:.4,v:[.2,1.2,0]});if(Math.random()<dt*2)FX.sparks(this.piv.getWorldPosition(V()),5);return}
    this.piv.rotation.y=this.ty-this.yaw;this.piv.position.y=1.12+Math.sin(performance.now()*.004)*.006*(1+this.sp*3);this.piv.rotation.x=this.px||0}
  parts(){const p=o=>this.piv.localToWorld(V(...o));return[{p:p([0,.5,.12]),r:.17,part:'head',d:3},{p:p([0,.05,0]),r:.42,part:'torso',d:.6},{p:p([-.5,-.1,.3]),r:.17,part:'arms',d:.7},{p:p([.5,-.1,.3]),r:.17,part:'arms',d:.7},{p:this.root.localToWorld(V(-.42,.25,0)),r:.42,part:'legs',d:.5},{p:this.root.localToWorld(V(.42,.25,0)),r:.42,part:'legs',d:.5}]}
  muzzle(){return this.piv.localToWorld(V(pick([.5,-.5]),-.07,.95))}
  die(){this.dead=true}dispose(){scene.remove(this.root)}}
export function spawn(kind,x,z,o={}){const who={dog:'dog',hot:'dog',sentry:'sentry'}[kind]||kind;const SP=['spartan','spartanr','lochagos'].includes(kind);const m=who==='dog'?new Dog():who==='sentry'?new Bot():SP?new Human('spartan',o.wep||'gladius',{armor:'sp_',shield:(o.wep||'gladius')==='gladius',scale:kind==='lochagos'?1.09:1}):kind==='house'?new Bot():kind==='trooper'?new Human('boss','lance',{armor:'dr_',bodyOnly:true,scale:1.06}):new Human(who,o.wep||'pistol');if(SP&&!o.wep)o.wep='gladius';if(kind==='trooper')o.wep='lance';if(kind==='house')m.root.traverse(q=>{if(q.isMesh&&q.material.name==='eye')q.material=mat('teall',false)});
  const S={dog:[42,16,6.4],hot:[85,24,7],sentry:[190,8,1.5],boss:[190,11,3.2],raider2:[92,9,3.3],raider1:[66,8,3.3],spartan:[105,13,3.7],spartanr:[80,9,3.3],lochagos:[250,17,3.8],trooper:[200,9,2.3],soldier:[105,9,3.3],house:[230,8,1.7]}[kind];
  if(kind==='hot')m.meshes.forEach(q=>{q.material=q.material.clone();q.material.emissive.setHex(0x7dff2a);q.material.emissiveIntensity=.9;q.material.emissiveMap=q.material.map});
  const bot=who==='sentry'||kind==='house',e={kind,m,bot,ally:!!o.ally,team:o.war?TEAM[kind]:undefined,tt:rnd(.6),tg:null,rush:o.rush,blk:o.blk,acc:0,hp:S[0],max:S[0],dmg:S[1],spd:S[2],n:o.n||NAMES[kind],st:'idle',home:V(x,0,z),pos:m.pos,id:o.id,t:rnd(1),cd:rnd(1),wep:o.wep,anim:o.anim,patrol:o.patrol,pi:0,path:null,pt:0,alert:0,mag:0,limb:{legs:1,arms:1},hum:who!=='dog'&&!bot,ranged:who!=='dog'&&o.wep!=='machete'&&o.wep!=='gladius',view:o.view||(bot?19:who==='dog'?24:34),hold:o.hold};
  m.pos.set(x,W.ground(x,z,o.y??1),z);m.yaw=o.yaw??rnd(6.28);m.ty=m.yaw;if(e.hum)m.play(o.anim||'m_idle_neutral_01',{fade:0});(e.ally?allies:foes).push(e);return e}
export const alive=()=>foes.filter(e=>!e.dead);
const eye=e=>V(e.pos.x,e.pos.y+(e.kind==='dog'||e.kind==='hot'?.65:1.55),e.pos.z);
export function alertNear(p,r){for(const e of foes)if(!e.dead&&e.pos.distanceTo(p)<r&&!(e.hold&&e.pos.distanceTo(p)>r*.45)){if(e.st!=='fight')e.react=rnd(.25,.7);e.st='fight';e.seen=p.clone();e.lost=0}}
const say=['m_idle_angry_01','m_idle_look_around_01','m_idle_neutral_01'];
export function hurt(e,d,part,dir,by){if(e.dead)return;const npc=by==='npc';if(!npc&&e.tg){e.tg=null;e.tt=rnd(2,3.4)}if(e.kind==='trooper'&&by!=='nuke')d*=part==='head'?.75:.62;if(e.m.shield&&part==='torso'&&dir&&(dir.x*Math.sin(e.m.yaw)+dir.z*Math.cos(e.m.yaw))<-.3){d*=.35;play('metal',e.pos.distanceTo(camera.position))}e.hp-=d;e.m.flinch=Math.max(e.m.flinch,.0)||1;e.m.fs=Math.random()<.5?1:-1;if(e.limb[part]!==undefined)e.limb[part]=Math.max(.35,e.limb[part]-d/e.max*.9);
  if(e.hp<=0){e.dead=true;const dd=dir.clone().setY(0).normalize().multiplyScalar(clamp(d/16,1.4,5.2)).add(V(0,.5,0));if(e.hum){e.m.die(dd,W.ground(e.pos.x,e.pos.z,e.pos.y+.4));e.m.rag.floor=p=>W.ground(p.x,p.z,p.y+.1);e.m.rag.wall=(p,r)=>{const y=p.y;p.y-=.25;W.slide(p,r,.4);p.y=y}}else e.m.die(dd,W.ground(e.pos.x,e.pos.z,e.pos.y+.4));
    const ds=e.pos.distanceTo(camera.position);play(e.bot?'zap':e.hum?'grunt':'yelp',ds);X.onKill(e,by);if(!e.quiet&&!npc)alertNear(e.pos,11)}
  else if(npc){if(e.st!=='fight'){e.st='fight';e.react=.3}}
  else{if(e.st!=='fight'){e.st='fight';e.react=.35}e.seen=X.P.pos.clone();e.lost=0;alertNear(e.pos,13);if(Math.random()<.5)play(e.bot?'metal':e.hum?'grunt':'yelp',e.pos.distanceTo(camera.position))}}
export function clearFoe(e){for(const L of[foes,allies]){const i=L.indexOf(e);if(i>=0)L.splice(i,1)}e.m.dispose()}
function moveTo(e,p,sp,dt){if(!p)return true;e.pt-=dt;if(e.pt<=0||!e.path&&!e.nop){const far=Math.hypot(p.x-e.pos.x,p.z-e.pos.z)>18;e.path=W.path(e.pos,p);e.nop=!e.path;e.pt=e.nop?rnd(1.6,2.8):rnd(.7,1.2)*(far?2.6:1)}if(!e.path){e.m.sp=0;return true}let q=e.path[0];if(q&&Math.hypot(q.x-e.pos.x,q.z-e.pos.z)<.45){e.path.shift();q=e.path[0]}if(!q){e.m.sp=0;return true}
  const dx=q.x-e.pos.x,dz=q.z-e.pos.z,L=Math.hypot(dx,dz)||1,v=sp*(e.limb.legs**1.2)*(e.m.flinch>.3?.3:1);let mx=dx/L,mz=dz/L;for(const o of both())if(o!==e&&!o.dead){const ax=e.pos.x-o.pos.x,az=e.pos.z-o.pos.z,d=Math.hypot(ax,az);if(d<1.1&&d>.01){mx+=ax/d*(1.1-d);mz+=az/d*(1.1-d)}}
  e.pos.x+=mx*v*dt;e.pos.z+=mz*v*dt;W.slide(e.pos,.32);e.face=Math.atan2(mx,mz);e.m.sp=v;return false}
const turn=(a,b,k)=>{let d=(b-a)%6.2832;if(d>Math.PI)d-=6.2832;if(d<-Math.PI)d+=6.2832;return a+d*k};
const chest=o=>V(o.pos.x,o.pos.y+(o.bot?1.3:1.42),o.pos.z);
function quarry(e,pf){const L=[];for(const o of(e.ally?foes:both()))if(!o.dead&&o.team&&o.team!==e.team){const d=e.pos.distanceTo(o.pos);if(d<44)L.push([d,o])}L.sort((a,b)=>a[0]-b[0]);const lim=e.ally||e.st!=='fight'||!e.sees&&!e.tg?99:pf*.8;for(const[d,o]of L.slice(0,3))if(d<lim&&W.los(eye(e),chest(o)))return o;return e.tg&&!e.tg.dead&&e.pos.distanceTo(e.tg.pos)<30?e.tg:null}
let fr=0;const vis=(e,v)=>{if(e.m.root.visible!==v){e.m.root.visible=v;if(e.m.gun)e.m.gun.visible=v;if(e.m.shield)e.m.shield.visible=v}};
const cd=V();export const inView=(p,far)=>{const dx=p.x-camera.position.x,dz=p.z-camera.position.z,d=Math.hypot(dx,dz);return d<4||d<far&&(dx*cd.x+dz*cd.z)/d>(d<9?-.1:.34)};export const viewDir=()=>{camera.getWorldDirection(cd);cd.y=0;cd.normalize()};
export function update(dt,t){fr++;viewDir();const P_=X.P;let n_=0;for(const e of both()){n_++;let P=P_;if(e.dead){e.age=(e.age||0)+dt;if(e.age<6||e.bot&&e.age<30)e.m.update(dt);if(e.m.gunDrop&&e.m.gun){const g=e.m.gun,y=e.m.gv.g+.04;e.m.gv.y-=9.8*dt;g.position.y+=e.m.gv.y*dt;if(g.position.y<=y){g.position.y=y;e.m.gunDrop=false;const d=V(1,0,0).applyQuaternion(g.quaternion);g.rotation.set(Math.PI/2,0,Math.atan2(d.z,d.x)*-1)}}continue}
    const pf=e.pos.distanceTo(P_.pos);const iv=!e.team||e.dead||inView(e.pos,100);if(e.team)vis(e,iv);if(pf>(e.team?112:130))continue;e.t-=dt;e.cd-=dt;
    if(e.team){if((e.tt-=dt)<0){e.tt=rnd(.45,.95);e.tg=quarry(e,pf)}if(e.tg?.dead)e.tg=null}const npc=!!e.tg;if(npc)P={pos:e.tg.pos,eye:chest(e.tg).add(V(0,.3,0)),vel:{x:0,z:0},dead:false};const far=npc?e.pos.distanceTo(P.pos):pf;
    // perception
    e.look=(e.look||rnd(.2))-dt;if(e.look<=0){e.look=.2;const ey=eye(e),tp=P.eye.clone();tp.y-=.25;const fd=Math.atan2(tp.x-ey.x,tp.z-ey.z),df=Math.abs(turn(0,fd-(e.bot?e.m.ty:e.m.yaw),1));const vr=e.view*(1-night*.35)*(1-G.storm*.5);e.sees=npc?far<58&&W.los(ey,tp):!e.ally&&!P.dead&&!X.peace()&&far<(e.st==='fight'?70:vr)&&(e.st==='fight'||df<1.25||far<4)&&W.los(ey,tp);
      if(e.sees){e.seen=P.pos.clone();e.lost=0;if(npc){if(e.st!=='fight'){e.st='fight';e.react=rnd(.2,.6)}}else if(e.st!=='fight'){e.alert+=.2*(far<12?2.4:1.1);if(e.alert>.55){e.st='fight';e.react=rnd(.4,.9);alertNear(e.pos,e.hold?6:15);play(e.bot?'beep':e.hum?'grunt':'growl',pf);if(e.hum&&far<30&&X.bark)X.bark(e)}}}else if(e.st==='fight'){e.lost+=.2;if(e.lost>(e.ally?1.5:e.team?5:14)||P.dead){e.st='idle';e.alert=0;e.path=null}}else e.alert=Math.max(0,e.alert-.05)}
    if(e.react>0)e.react-=dt;let aim=null,spd=0;
    if(e.st!=='fight'){ // idle or patrol
      if(e.patrol&&!e.m.flinch){const q=e.patrol[e.pi];if(e.wait>0){e.wait-=dt;e.m.sp=0;if(e.hum)e.m.play('m_idle_look_around_01')}else{const done=moveTo(e,V(q[0],0,q[1]),e.rush?(e.bot?2.1:3.1):e.bot?1.1:1.4,dt);if(e.hum)e.m.play(e.rush&&!done?'m_run_neutral':'m_walk_neutral');if(done){e.pi=(e.pi+1)%e.patrol.length;e.wait=rnd(2,5)}e.m.yaw=turn(e.m.yaw,e.face??e.m.yaw,dt*5)}}
      else{const hd=Math.hypot(e.pos.x-e.home.x,e.pos.z-e.home.z);if(hd>2){moveTo(e,e.home,e.hum?1.5:1.7,dt);if(e.hum)e.m.play('m_walk_neutral');e.m.yaw=turn(e.m.yaw,e.face,dt*5)}else{e.m.sp=0;if(e.hum)e.m.play(e.anim||'m_idle_neutral_01');else if(!e.bot&&e.t<0){e.t=rnd(4,9);e.wander=V(e.home.x+rnd(-1.8,1.8),0,e.home.z+rnd(-1.8,1.8))}if(e.wander&&moveTo(e,e.wander,1.1,dt))e.wander=null;if(e.wander)e.m.yaw=turn(e.m.yaw,e.face??0,dt*4)}}if(e.bot)e.m.ty=turn(e.m.ty,e.m.yaw+Math.sin(t*.7)*.6,dt*2)}
    else{const tp=P.eye.clone();tp.y-=.32;const td=Math.atan2(tp.x-e.pos.x,tp.z-e.pos.z);
      if(e.ranged){
        if(e.sees){aim=tp;const near=far<(e.wep==='shotgun'?6:9);if(e.hold&&far>14){}else if(!e.goal&&(e.t<0||near&&e.t<.8)){e.t=rnd(2.2,4.4);const w=e.wep==='shotgun'?7:e.bot?12:15;for(let i=0;i<10;i++){const a=td+Math.PI+rnd(-.9,.9),r=clamp(far+rnd(-6,4),w*.55,w*1.5),g=V(P.pos.x+Math.sin(a)*r,0,P.pos.z+Math.cos(a)*r);if(W.walk(g.x,g.z)&&g.distanceTo(e.pos)<11){e.goal=g;e.path=null;break}}}
          if(e.cd<0&&e.react<=0&&!(e.m.flinch>.45)&&(npc||!X.hush())){if(e.burst===undefined||e.burst<=0){e.burst=e.bot?11:e.wep==='pistol'?pick([2,3]):e.wep==='lance'?3:1}
            e.burst--;const wr=e.bot?.085:e.wep==='pistol'?.32:e.wep==='lance'?.4:e.wep==='shotgun'?1.7:1.9;e.cd=e.burst>0?wr:e.bot?rnd(1.7,2.5):e.wep==='pistol'?rnd(1,1.7):rnd(1.7,2.5);fire(e,tp,far,e.tg,pf)}}
        else if(!e.goal&&e.seen){if(!e.hold||far<12||e.kind==='boss'&&X.stage()>1)e.goal=e.seen.clone();e.path=null;e.m.yaw=turn(e.m.yaw,td,dt*2)}
        if(e.goal){spd=e.spd*(e.sees?.62:.85);if(moveTo(e,e.goal,spd,dt)){e.goal=null;spd=0}else if(e.sees&&!e.bot&&Math.hypot(e.goal.x-e.pos.x,e.goal.z-e.pos.z)<.7)e.goal=null}else e.m.sp=0;
        if(e.bot){if(e.goal)e.m.yaw=turn(e.m.yaw,e.face,dt*2.4);e.m.ty=turn(e.m.ty,td,dt*3.2);e.m.px=clamp(-(tp.y-e.pos.y-1.1)/Math.max(far,2),-.4,.4);if(e.sees&&e.cd<.55&&e.cd>.4&&(e.burst||0)<=0)play('beep',pf)}
        else{e.m.yaw=turn(e.m.yaw,e.sees?td:(e.goal?e.face:td),dt*7);const back=e.goal&&e.sees&&Math.cos(e.face-e.m.yaw)<-.2;const a=spd>0?(spd>2.3?'m_run_neutral':'m_walk_neutral'):'m_idle_neutral_01';e.m.play(a);if(spd>0&&e.m.acts[a])e.m.acts[a].timeScale=(back?-1:1)*(spd>2.3?e.m.sp/3.06:e.m.sp/1.4)}
      }else{ // melee
        const reach=e.hum?1.75:1.65,dogk=!e.hum;let goal=P.pos;if(dogk&&far>7&&!e.flank)e.flank=pick([-1,1])*rnd(.5,1.1);if(dogk&&far>5&&e.flank){const a=Math.atan2(e.pos.x-P.pos.x,e.pos.z-P.pos.z)+e.flank;goal=V(P.pos.x+Math.sin(a)*far*.6,0,P.pos.z+Math.cos(a)*far*.6);if(!W.walk(goal.x,goal.z))goal=P.pos}
        if(far>reach*.86||!e.sees&&far>1){spd=e.spd*(e.hum?1.15:1);if(moveTo(e,goal,spd,dt)&&far>3&&e.kind)e.path=null;e.m.yaw=turn(e.m.yaw,far<4?td:e.face??td,dt*8)}else{e.m.sp=0;e.m.yaw=turn(e.m.yaw,td,dt*9)}
        if(far<reach&&e.cd<0&&e.react<=0&&Math.abs(P.pos.y-e.pos.y)<1.6&&(npc||!X.hush())){e.cd=e.hum?1.35:rnd(.95,1.5);if(e.hum)e.m.swing=1;else e.m.bite=1;play(e.hum?'swing':'bark',pf);e.hitAt=e.hum?.26:.16}
        if(e.hitAt>0&&(e.hitAt-=dt)<=0&&far<reach+.35){if(npc)hurt(e.tg,e.dmg*rnd(1,1.6),'torso',P.pos.clone().sub(e.pos).normalize(),'npc');else X.hit(e.dmg*rnd(.85,1.2)*(e.hum?1.5:1),e.pos,e.n);if(e.kind==='hot')X.irr(6)}
        if(e.hum){const a=e.m.sp>.3?'m_run_neutral':'m_idle_angry_01';e.m.play(a);if(e.m.sp>.3&&e.m.acts[a])e.m.acts[a].timeScale=e.m.sp/3.06}}}
    e.pos.y=lerp(e.pos.y,W.ground(e.pos.x,e.pos.z,e.pos.y+.1),1-Math.exp(-dt*14));
    if(e.kind==='hot'&&Math.random()<dt*9)FX.part(V(e.pos.x+rnd(-.3,.3),e.pos.y+rnd(.3,.8),e.pos.z+rnd(-.3,.3)),{s:.05,l:1,c:[1.2,3,.3],v:[0,.4,0],add:1});
    e.acc+=dt;if(!iv&&!aim){e.acc=Math.min(e.acc,.1)}else if(!iv?(fr+n_)%4===0:pf<26||(fr+n_)%(pf<50?2:3)===0){e.m.update(e.acc,aim&&e.react<.3?aim:null);e.acc=0}}}
function fire(e,tp,far,tg,pf=far){const o=e.m.muzzle(),P=tg?{eye:tp,vel:{x:0,z:0}}:X.P;play(e.bot?'minigun':e.wep,pf,X.pan(e.pos));FX.muzzle(o,e.wep==='shotgun'?1.4:1);e.m.recoil=1;
  const n=e.wep==='shotgun'?4:1,mv=Math.hypot(P.vel.x,P.vel.z),base={pistol:.62,rifle:.68,shotgun:.66,lance:.6,undefined:.36}[e.wep]*(e.kind==='boss'?1.12:1)*e.limb.arms;
  for(let i=0;i<n;i++){const ch=clamp(base*(1-far/(e.wep==='rifle'?90:e.wep==='shotgun'?24:44))*(1-Math.min(.45,mv*.075))*(1-G.storm*.35),.05,.92),hit=Math.random()<ch;const d=tp.clone().sub(o).normalize();if(!hit||n>1)d.add(V(rnd(-1,1),rnd(-.5,.7),rnd(-1,1)).multiplyScalar(hit?.02:.075)).normalize();const r=W.ray(o,d,80),pd=tp.distanceTo(o);
    const end=hit&&(!r||r.t>pd-.4)?tp.clone().addScaledVector(d,1.5):r?r.p:o.clone().addScaledVector(d,70);if(!e.bot||i%1===0)FX.tracer(o,end,e.wep==='lance');
    if(hit&&(!r||r.t>pd-.4)&&tg){hurt(tg,e.dmg*rnd(.8,1.3)*({rifle:1.5,shotgun:.6,lance:1.1}[e.wep]||1)*(e.bot?.6:1),'torso',d,'npc');if(pf<40)FX[tg.bot?'sparks':'blood'](end,tg.bot?3:d,4)}else if(hit&&(!r||r.t>pd-.4))X.hit(e.dmg*rnd(.8,1.2)*({rifle:1.7,shotgun:.62,lance:1.35}[e.wep]||1)*(e.bot?.42:1),e.pos,e.n);else if(r){FX.puff(r.p,3,[.6,.5,.36],.14);if(r.p.distanceTo(P.eye)<4)play('metal',3)}}}
