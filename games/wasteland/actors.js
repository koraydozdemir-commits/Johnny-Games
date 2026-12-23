// Skinned characters: clip playback, arm IK for weapons, hit capsules, verlet ragdolls, first-person arms, dog gait.
import * as T from 'three';
import {clone as skClone} from './lib/SkeletonUtils.js';
import {mergeGeometries} from './lib/BufferGeometryUtils.js';
import {A,G,V,tex,H,scene,fpScene,kit,mat,clamp,lerp,rnd,QUAL} from './engine.js';
import {Face} from './face.js';
const q1=new T.Quaternion(),q2=new T.Quaternion(),q3=new T.Quaternion(),v1=V(),v2=V(),v3=V(),v4=V(),m1=new T.Matrix4();
const san=s=>T.PropertyBinding.sanitizeNodeName(s);
const B=n=>san('Bip01 '+n);
// ---------- clips
const clips={};
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new Int16Array(u.buffer)};
function clip(name,hip){
  const k=name+hip.toFixed(3);if(clips[k])return clips[k];const c=A.json.anims[name],times=[];for(let i=0;i<c.n;i++)times.push(c.d*i/(c.n-1));const tr=[];
  const ref=name[0]=='f'?.9194:.8952;
  for(const b in c.t){const t=c.t[b],n=san(b);if(t.r){const r=b64(t.r),f=new Float32Array(r.length);for(let i=0;i<r.length;i++)f[i]=r[i]/32767;tr.push(new T.QuaternionKeyframeTrack(n+'.quaternion',times,f))}
    if(b==='Bip01'&&t.p){const p=t.p.slice();for(let i=0;i<p.length;i+=3){p[i]=0;p[i+1]*=hip/ref;p[i+2]=0}tr.push(new T.VectorKeyframeTrack(n+'.position',times,p))}}
  return clips[k]=new T.AnimationClip(name,c.d,tr)}
// ---------- templates
const TPL={};
const CIV=['lena','voss','gent','vest','lady','elder','denim','coat','scarf'];const MATS={...Object.fromEntries(CIV.map(n=>[n,{body:[n+'_body'],head:[n+'_head'],...(/vest|denim/.test(n)?{}:{opacity:[n+'_opacity']})}])),boss:{body:['boss_body','boss_body_n'],head:['boss_head'],helmet:['boss_helmet'],equipment:['boss_equipment'],pistol:['boss_pistol'],opacity:['boss_equipment']},raider1:{body:['raider1_body','raider1_body_n'],head:['raider1_head']},raider2:{body:['raider2_body','raider2_body_n'],head:['raider2_head'],helmet:['raider2_helmet'],tools:['raider2_tools'],opacity:null},nora:{body:['nora_body','nora_body_n'],head:['nora_head'],opacity:['nora_opacity']},trader:{body:['trader_body','trader_body_n'],head:['trader_head']},kaisar:{body:['kaisar_body','kaisar_body_n'],head:['kaisar_head']},spartan:{body:['spartan_body','spartan_body_n'],head:['spartan_head']},soldier:{body:['soldier_body','soldier_body_n'],head:['soldier_head']},captain:{body:['captain_body','captain_body_n'],head:['captain_head'],helmet:['captain_helmet'],equipment:['captain_equipment']},tech:{body:['tech_body'],head:['tech_head'],opacity:['tech_opacity']}};
const shM={};
function charMat(who,part){const k=who+part;if(shM[k])return shM[k];const d=MATS[who]?.[part];
  if((part==='opacity'||part==='glasses')&&!d)return shM[k]=new T.MeshStandardMaterial({color:0x6a5a40,transparent:true,opacity:.28,roughness:.1,depthWrite:false});
  const m=new T.MeshStandardMaterial({map:tex((d||[who])[0]),roughness:part==='head'?.62:.86,metalness:0});if(d&&d[1]&&QUAL[G.q].nm)m.normalMap=tex(d[1],{srgb:false});if((who==='nora'||who==='tech'||CIV.includes(who))&&part==='opacity'){m.alphaTest=.35;m.side=T.DoubleSide;}
  return shM[k]=m}
export function prepChars(names){for(const n of names)if(n==='dog')tex('dog');else for(const p in MATS[n])charMat(n,p)}
function tpl(n){if(TPL[n])return TPL[n];const s=A.glb[n].scene;s.traverse(o=>{if(o.isMesh){const p=(o.material.name||'').split('_').pop();o.material=n==='dog'?charMat('dog','dog'):charMat(n,p);o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false}});s.updateMatrixWorld(true);return TPL[n]=s}
// ---------- shared rig helpers
export class Rig{
  constructor(who){this.root=skClone(tpl(who));this.b={};this.root.traverse(o=>{if(o.isBone||o.name===san('Bip01'))this.b[o.name]=o});this.bone=n=>this.b[B(n)];this.root.updateMatrixWorld(true);this.meshes=[];this.root.traverse(o=>o.isSkinnedMesh&&this.meshes.push(o));this.hip=this.b[san('Bip01')]?.position.y||.9;this.rest={};for(const k in this.b)this.rest[k]=this.b[k].quaternion.clone();
    if(this.bone('L Hand')){this.hf={};for(const s of['L','R']){const h=this.bone(s+' Hand'),p=h.getWorldPosition(V()),f=this.bone(s+' Finger2').getWorldPosition(V()).sub(p).normalize(),t=this.bone(s+' Finger0').getWorldPosition(V()).sub(p).normalize(),n=V().crossVectors(f,t).normalize();if(s==='L')n.negate();const th=V().crossVectors(n,f);
      m1.makeBasis(f,th,n);const wq=new T.Quaternion().setFromRotationMatrix(m1);this.hf[s]=h.getWorldQuaternion(new T.Quaternion()).invert().multiply(wq);if(s==='L')this.hf[s].fl=1;
      this.fing=this.fing||{};this.fing[s]=[];for(const i of[1,2,3,4])for(const j of['','1','2']){const b=this.bone(`${s} Finger${i}${j}`);if(b)this.fing[s].push([b,b.quaternion.clone(),th.clone().applyQuaternion(b.getWorldQuaternion(q1).invert()),j===''?.95:j==='1'?1.25:.7,i])}
      this.fing[s].th=['','1','2'].map(j=>{const b=this.bone(`${s} Finger0${j}`);return b&&[b,b.quaternion.clone(),th.clone().applyQuaternion(b.getWorldQuaternion(q1).invert()),f.clone().applyQuaternion(b.getWorldQuaternion(q1))]}).filter(Boolean)}}
  }
  curl(s,a,trig=1,thumb=.5){const sg=s==='L'?1:-1;for(const[b,r,ax,k,i]of this.fing[s])b.quaternion.copy(r).multiply(q1.setFromAxisAngle(ax,(this.cs||-1)*a*k*(i===1?trig:1)*(s==='L'?-1:1)));for(const[b,r,ax]of this.fing[s].th)b.quaternion.copy(r).multiply(q1.setFromAxisAngle(ax,(this.cs||-1)*thumb*(s==='L'?-1:1)))}
  // rotate bone so that (child-bone) points along dir (world)
  aim(b,child,dir){b.getWorldPosition(v1);child.getWorldPosition(v2).sub(v1).normalize();q1.setFromUnitVectors(v2,dir);b.getWorldQuaternion(q2);q1.multiply(q2);b.parent.getWorldQuaternion(q3).invert();b.quaternion.copy(q3.multiply(q1));b.updateMatrixWorld(true)}
  // two-bone IK, target & pole in world space
  arm(s,target,pole,hq){const u=this.bone(s+' UpperArm'),f=this.bone(s+' Forearm'),h=this.bone(s+' Hand');u.parent.updateWorldMatrix(true,false);u.updateMatrixWorld(true);const a=u.getWorldPosition(V()),e=f.getWorldPosition(V()),w=h.getWorldPosition(V());const l1=a.distanceTo(e),l2=e.distanceTo(w),d=target.clone().sub(a);let L=clamp(d.length(),.05,(l1+l2)*.999);d.normalize();const c=clamp((l1*l1+L*L-l2*l2)/(2*l1*L),-1,1),sn=Math.sqrt(1-c*c);const p=pole.clone().sub(a);p.addScaledVector(d,-p.dot(d)).normalize();const el=a.clone().addScaledVector(d,c*l1).addScaledVector(p,sn*l1);
    this.aim(u,f,el.clone().sub(a).normalize());const ta=a.clone().addScaledVector(d,L);this.aim(f,h,ta.sub(f.getWorldPosition(v3)).normalize());
    if(hq){q1.copy(hq).multiply(q2.copy(this.hf[s]).invert());f.getWorldQuaternion(q3).invert();h.quaternion.copy(q3.multiply(q1));h.updateMatrixWorld(true)}}
}
// hand frame: fingers dir f, thumb dir t  -> quaternion for arm()
export const handQ=(f,t)=>{const n=V().crossVectors(f,t).normalize(),th=V().crossVectors(n,f);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f.clone().normalize(),th,n))};
export const handQL=(f,t)=>{const n=V().crossVectors(t,f).normalize(),th=V().crossVectors(n,f);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(f.clone().normalize(),th,n))};
// weapon hold data: local offsets on the gun (x forward, y up, z right)
export const HOLD={
  pistol:{R:[-.03,-.02,.012],L:[-.02,-.035,-.03],two:true,rf:[.75,-.35,-.35],lf:[.6,-.2,.7]},
  rifle:{R:[-.075,-.035,.012],L:[.27,-.005,-.012],rf:[.72,-.5,-.3],lf:[.55,.35,.65]},
  lance:{R:[-.03,-.03,.012],L:[.25,-.03,-.03],rf:[.75,-.35,-.35],lf:[.55,.35,.65]},
  shotgun:{R:[-.09,-.035,.012],L:[.27,.0,-.012],rf:[.72,-.5,-.3],lf:[.55,.35,.65]},
  machete:{R:[-.05,0,.02],rf:[.1,-.1,-1]},gladius:{R:[-.05,0,.02],rf:[.1,-.1,-1]}};
const ARM={};
function armour(rig,who,pre){const k=who+pre,sk=rig.meshes[0].skeleton;if(!ARM[k]){const by={};for(const o of A.glb.kit2.scene.children){const kz=pre==='kz_'&&o.name.startsWith('sp_')&&!/Head|Spine2/.test(o.name);if(!o.name.startsWith(pre)&&!kz)continue;const b=san('Bip01 '+o.name.slice(pre.length).replace(/^([LR])(?=[A-Z])/,'$1 ')),bi=sk.bones.findIndex(x=>x.name===b);if(bi<0){console.warn('no bone',b);continue}o.updateMatrixWorld(true);o.traverse(m=>{if(!m.isMesh)return;let g=m.geometry.clone().applyMatrix4(m.matrixWorld);for(const a of Object.keys(g.attributes))if(!['position','normal','uv'].includes(a))g.deleteAttribute(a);const n=g.attributes.position.count,si=new Uint16Array(n*4),sw=new Float32Array(n*4);for(let i=0;i<n;i++){si[i*4]=bi;sw[i*4]=1}g.setAttribute('skinIndex',new T.BufferAttribute(si,4));g.setAttribute('skinWeight',new T.BufferAttribute(sw,4));const q=m.userData.mn||m.material.name;(by[q]=by[q]||[]).push(g)})}
    ARM[k]=Object.entries(by).map(([n,L])=>[n,mergeGeometries(L)])}
  for(const[n,g]of ARM[k]){const m=new T.SkinnedMesh(g,mat(n,false));m.castShadow=m.receiveShadow=true;m.frustumCulled=false;rig.root.add(m);m.bind(sk,new T.Matrix4());rig.extra=rig.extra||[];rig.extra.push(m)}}
export class Usher{constructor(){this.hum=0;this.root=new T.Group();this.base=kit('sentry_base');this.top=kit('usher_top');this.base.rotation.y=-Math.PI/2;this.base.scale.setScalar(.8);this.top.rotation.y=-Math.PI/2;this.top.position.y=1.12;this.root.add(this.base,this.top);scene.add(this.root);this.pos=this.root.position;this.yaw=0;this.t=Math.random()*9}play(){}update(dt){this.t+=dt;this.root.rotation.y=this.yaw;this.top.position.y=1.12+Math.sin(this.t*1.6)*.012;this.top.rotation.x=Math.sin(this.t*.8)*.03}dispose(){scene.remove(this.root)}}
export class Human extends Rig{
  constructor(who,wep,o={}){super(who);this.who=who;scene.add(this.root);this.mix=new T.AnimationMixer(this.root);this.acts={};this.cur=null;this.pos=this.root.position;this.yaw=0;this.wep=wep;this.aimK=0;this.recoil=0;this.flinch=0;this.pitch=0;this.sp=0;if(this.bone('MJaw'))this.face=new Face(this);if(o.bodyOnly)for(const m of this.meshes)if(m.material!==charMat(who,'body'))m.visible=false;if(o.armor)armour(this,who,o.armor);if(o.scale)this.root.scale.setScalar(o.scale);if(o.shield){this.shield=kit('shield');scene.add(this.shield)}
    if(wep){this.gun=kit(wep);scene.add(this.gun)}}
  play(n,o={}){const f=o.fade??.22;if(this.cur===n)return;const c=clip(n,this.hip),a=this.acts[n]||(this.acts[n]=this.mix.clipAction(c));if(!/walk|run|shrug|wave/.test(n))a.setLoop(T.LoopPingPong,1e9);a.reset();a.timeScale=o.ts||1;a.enabled=true;a.setEffectiveWeight(1).play();if(o.at!==undefined)a.time=o.at;else if(!/walk|run|shrug|wave/.test(n))a.time=Math.random()*c.duration*.8;if(this.cur)this.acts[this.cur].crossFadeTo(a,f,false);this.cur=n}
  update(dt,aimAt){
    if(this.rag){this.rag.step(dt);return}
    this.root.rotation.y=this.yaw;this.face?.undo();this.mix.update(dt);
    if(this.lean)this.bone('Spine1').rotateZ(this.lean);
    if(this.flinch>0){this.flinch=Math.max(0,this.flinch-dt*3.2);const f=Math.sin(this.flinch*Math.PI)*.42;this.bone('Spine1').rotateZ(f*(this.fs||1));this.bone('Spine2').rotateX(f*.5*(this.fs||1))}
    this.root.updateMatrixWorld(true);this.face?.update(dt);if(!this.gun)return;
    this.aimK=lerp(this.aimK,aimAt?1:0,1-Math.exp(-dt*9));this.recoil=Math.max(0,this.recoil-dt*6);
    const ch=this.bone('Spine2').getWorldPosition(V()),fw=V(Math.sin(this.yaw),0,Math.cos(this.yaw)),rt=V(-fw.z,0,fw.x),k=this.aimK,long=['rifle','shotgun','lance'].includes(this.wep);
    const dir=aimAt?aimAt.clone().sub(ch).normalize():fw.clone();this.lastDir=(this.lastDir||fw.clone()).lerp(dir,1-Math.exp(-dt*12)).normalize();
    if(this.wep==='machete'||this.wep==='gladius'){const s=this.swing||0;if(s>0)this.swing=Math.max(0,s-dt*1.9);const p=s>0?1-s:0,arc=p<.35?p/.35:1-(p-.35)/.65,up=lerp(-.25,.42,s>0?(p<.35?arc:Math.max(0,1-(p-.35)*4)):0)*1,out=s>0&&p>=.35?.55:.28;const tp=ch.clone().addScaledVector(rt,.24-(p>.35?(p-.35)*.5:0)).addScaledVector(fw,out).add(V(0,s>0?up:-.28+(this.wind||0)*.66,0));const bd=fw.clone().multiplyScalar(s>0&&p>.35?1:.35).add(V(0,s>0&&p>.35?-.3+.2*p:.9,0)).normalize();
      this.arm('R',tp,ch.clone().addScaledVector(rt,.8).add(V(0,-.8,0)).addScaledVector(fw,-.3),handQ(fw.clone().multiplyScalar(.6).addScaledVector(rt,-.7),bd));this.curl('R',1.25,1,1);const h=this.bone('R Hand').getWorldPosition(V()),f1=this.bone('R Finger2').getWorldPosition(V()).lerp(h,.35);const side=V().crossVectors(bd,rt).normalize();m1.makeBasis(bd,V().crossVectors(rt,bd).normalize(),rt.clone().negate().normalize());m1.makeBasis(bd,side,V().crossVectors(bd,side));this.gun.quaternion.setFromRotationMatrix(m1);this.gun.position.copy(f1).addScaledVector(bd,.05);if(this.shield){const lp=ch.clone().addScaledVector(rt,-.2+(s>0?-.1:0)).addScaledVector(fw,.34).add(V(0,-.1,0));this.arm('L',lp,ch.clone().addScaledVector(rt,-.7).add(V(0,-.5,0)),handQL(rt.clone(),V(0,1,0)));this.curl('L',1.1,1,.6);const up=V(0,1,0),z=up.clone().negate();m1.makeBasis(V().crossVectors(fw,z),fw,z);this.shield.quaternion.setFromRotationMatrix(m1);this.shield.position.copy(this.bone('L Hand').getWorldPosition(V())).addScaledVector(rt,.06).addScaledVector(fw,-.02)}return}
    const ld=fw.clone().multiplyScalar(.55).addScaledVector(rt,-.62).add(V(0,long?-.32:-.75,0)).normalize(),gd=ld.lerp(this.lastDir,k).normalize(),gp=V();
    if(long)gp.copy(ch).addScaledVector(rt,lerp(.1,.13,k)).addScaledVector(fw,lerp(.2,.3,k)-this.recoil*.06).add(V(0,lerp(-.2,.13,k),0));else gp.copy(ch).addScaledVector(rt,lerp(.16,.04,k)).addScaledVector(fw,lerp(.24,.5,k)-this.recoil*.06).add(V(0,lerp(-.3,.16,k),0));
    if(this.recoil>0)gd.add(V(0,this.recoil*.16,0)).normalize();
    const gr=V().crossVectors(gd,V(0,1,0)).normalize(),gu=V().crossVectors(gr,gd);m1.makeBasis(gd,gu,gr);const gq=new T.Quaternion().setFromRotationMatrix(m1);this.gun.position.copy(gp);this.gun.quaternion.copy(gq);this.gun.visible=true;
    holdHands(this,this.wep,gp,gq,ch.clone().addScaledVector(rt,.7).add(V(0,-.6,0)).addScaledVector(fw,-.1),ch.clone().addScaledVector(rt,-.6).add(V(0,-.8,0)).addScaledVector(fw,.1))}
  muzzle(o=V()){return this.gun.localToWorld(o.set(({pistol:.2,rifle:.86,lance:.64})[this.wep]||.7,.05,0))}
  parts(){const g=(n,r,p,d)=>({p:this.bone(n).getWorldPosition(V()),r,part:p,d});const hd=g('Head',.135,'head',2.6);hd.p.y+=.08;return[hd,g('Spine2',.215,'torso',1),g('Spine',.2,'torso',1),g('L UpperArm',.09,'arms',.7),g('R UpperArm',.09,'arms',.7),g('L Forearm',.085,'arms',.7),g('R Forearm',.085,'arms',.7),g('L Thigh',.125,'legs',.75),g('R Thigh',.125,'legs',.75),g('L Calf',.11,'legs',.75),g('R Calf',.11,'legs',.75),g('L Foot',.1,'legs',.6),g('R Foot',.1,'legs',.6)]}
  die(imp,ground){this.root.updateMatrixWorld(true);if(this.gun){const g=this.gun;g.position.y=Math.max(g.position.y,ground+.05);this.gv={y:0,g:ground};this.gunDrop=true}if(this.shield){this.shield.position.y=ground+.05;this.shield.rotation.set(.08,rnd(6),.05)}this.rag=new Ragdoll(this,imp,ground)}
  dispose(){scene.remove(this.root);if(this.gun)scene.remove(this.gun);if(this.shield)scene.remove(this.shield);this.meshes.forEach(m=>m.skeleton.dispose())}
}
export function holdHands(rig,wep,gp,gq,poleR,poleL,offL,curlL=1){const h=HOLD[wep],w=a=>V(...a).applyQuaternion(gq),pt=a=>w(a).add(gp);const up=V(0,1,0).applyQuaternion(gq);
  const rf=w(h.rf).normalize();const back=rf.clone().multiplyScalar(-.085);rig.arm('R',pt(h.R).add(back),poleR,handQ(rf,up.clone().addScaledVector(V(1,0,0).applyQuaternion(gq),.3)));rig.curl('R',1.05,.55,.55);
  if(h.L){const lf=w(h.lf).normalize();rig.arm('L',offL||pt(h.L).addScaledVector(lf,-.085),poleL,handQL(lf,wep==='pistol'?up.clone():up.clone().addScaledVector(V(1,0,0).applyQuaternion(gq),.9)));rig.curl('L',.95*curlL,1,.35)}}
// ---------- ragdoll
const RB=[['Pelvis',12],['Spine2',10],['Head',5],['L UpperArm',2],['L Forearm',2],['L Hand',1],['R UpperArm',2],['R Forearm',2],['R Hand',1],['L Thigh',4],['L Calf',3],['L Foot',2],['R Thigh',4],['R Calf',3],['R Foot',2]];
const RC=[[0,1],[1,2],[1,3],[3,4],[4,5],[1,6],[6,7],[7,8],[0,9],[9,10],[10,11],[0,12],[12,13],[13,14],[3,6],[9,12],[0,3],[0,6],[1,9],[1,12],[0,2,.9],[3,9],[6,12],[2,3],[2,6]],RL=[[3,5,.5],[6,8,.5],[9,11,.62],[12,14,.62],[10,13,.3],[11,14,.3],[2,0,.85]],RD=[['Spine',0,1,'Spine2'],['Neck',1,2,'Head'],['L UpperArm',3,4],['L Forearm',4,5],['R UpperArm',6,7],['R Forearm',7,8],['L Thigh',9,10],['L Calf',10,11],['R Thigh',12,13],['R Calf',13,14]];
class Ragdoll{
  constructor(h,imp,ground){this.h=h;this.t=0;this.gy=ground;this.p=RB.map(([n])=>h.bone(n).getWorldPosition(V()));this.o=this.p.map((p,i)=>p.clone().addScaledVector(imp,-.0075*(i<3?1:.45)*(rnd(.8,1.2))).add(V(0,-.004,0)));this.len=RC.map(([a,b])=>this.p[a].distanceTo(this.p[b]));this.w=RB.map(r=>1/r[1]);
    const P=h.bone('Pelvis'),bas=this.basis();this.pq=bas.invert().multiply(P.getWorldQuaternion(new T.Quaternion()));this.pp=h.b[san('Bip01')];this.root0=h.b[san('Bip01')].getWorldQuaternion(new T.Quaternion());this.pOff=this.basis().invert().multiply(this.root0);this.rad=[.12,.13,.11,.07,.06,.05,.07,.06,.05,.1,.07,.05,.1,.07,.05]}
  basis(){const p=this.p,up=V().subVectors(p[1],p[0]).normalize(),x=V().subVectors(p[9],p[12]).normalize(),z=V().crossVectors(x,up).normalize();x.crossVectors(up,z);return new T.Quaternion().setFromRotationMatrix(m1.makeBasis(x,up,z))}
  step(dt){if(this.t>4.2)return;this.t+=dt;const n=Math.min(4,Math.ceil(dt/.0085));for(let s=0;s<n;s++){const h=dt/n,dmp=this.t>2.6?.93:.987;
      this.p.forEach((p,i)=>{v1.copy(p).sub(this.o[i]).multiplyScalar(dmp);this.o[i].copy(p);p.add(v1);p.y-=9.8*h*h});
      for(let k=0;k<7;k++){RC.forEach(([a,b],i)=>this.con(a,b,this.len[i],0));for(const[a,b,f]of RL){const L=f*1.6*this.len[1]*(1/1);const d=this.p[a].distanceTo(this.p[b]),mn=f*.55;if(d<mn)this.con(a,b,mn,0)}
        this.p.forEach((p,i)=>{const g=Math.max(this.gy,this.floor?this.floor(p):H(p.x,p.z)<this.gy-.6?H(p.x,p.z):this.gy)+this.rad[i];if(p.y<g){p.y=g;this.o[i].x=lerp(this.o[i].x,p.x,.35);this.o[i].z=lerp(this.o[i].z,p.z,.35)}if(this.wall)this.wall(p,this.rad[i])})}}
    this.pose()}
  con(a,b,L){const p=this.p[a],q=this.p[b];v2.subVectors(q,p);const d=v2.length()||1e-4,wa=this.w[a],wb=this.w[b],k=(d-L)/d/(wa+wb);p.addScaledVector(v2,k*wa);q.addScaledVector(v2,-k*wb)}
  pose(){const h=this.h,r=this.pp,wq=this.basis().multiply(this.pOff);r.parent.getWorldQuaternion(q3).invert();r.quaternion.copy(q3.multiply(wq));r.position.copy(r.parent.worldToLocal(v1.copy(this.p[0])));r.updateMatrixWorld(true);
    for(const[n,a,b,c]of RD){const bn=h.bone(n),ch=h.bone(c||RB[b][0]);h.aim(bn,ch,v4.subVectors(this.p[b],c?bn.getWorldPosition(v3):this.p[a]).normalize().clone())}}
}
// ---------- dog
const D=n=>san('dog '+n);
export class Dog extends Rig{
  constructor(){super('dog');scene.add(this.root);this.pos=this.root.position;this.yaw=0;this.ph=rnd(6);this.sp=0;this.bite=0;this.flinch=0;this.d=n=>this.b[D(n)];this.base={};for(const k in this.b)this.base[k]=this.b[k].quaternion.clone();const s=rnd(.98,1.12);this.root.scale.setScalar(s);this.r0=this.b[san('Bip01')].position.clone();
    this.ax={};const X=V(1,0,0);for(const k in this.b)this.ax[k]=X.clone().applyQuaternion(this.b[k].getWorldQuaternion(q1).invert())}
  rot(n,a){const b=this.d(n);if(b)b.quaternion.copy(this.base[D(n)]).multiply(q1.setFromAxisAngle(this.ax[D(n)],a))}
  update(dt){const r=this.b[san('Bip01')];if(this.dead){this.dt=Math.min(1,(this.dt||0)+dt*2.6);const e=1-(1-this.dt)**3;this.root.rotation.set(0,this.yaw,e*1.45*this.side,'YXZ');this.root.position.y=this.gy+Math.sin(e*Math.PI)*.12+e*.13;const k=e;for(const l of['L','R']){this.rot(l+' UpperArm',-.5*k);this.rot(l+' Forearm',.7*k);this.rot(l+' Thigh',.5*k);this.rot(l+' Calf',-.4*k)}this.rot('Neck',-.4*k);return}
    this.ph+=dt*(this.sp>3?this.sp*2.05:this.sp*4.2);const run=clamp((this.sp-2)/3),w=clamp(this.sp/1.2),p=this.ph;this.root.rotation.set(0,this.yaw,0);
    const sw=(o,a)=>Math.sin(p+o)*a*w,A1=lerp(.38,.78,run),of=run>.5?[0,.5,3.4,3.9]:[0,Math.PI,Math.PI*1.5,Math.PI*.5],br=Math.sin(performance.now()*.003)*.015;
    ['L','R'].forEach((s,i)=>{this.rot(s+' UpperArm',sw(of[i],A1));this.rot(s+' Forearm',-Math.max(0,Math.cos(p+of[i]))*A1*1.5*w);this.rot(s+' Hand',Math.max(0,Math.cos(p+of[i]))*A1*.9*w);this.rot(s+' Thigh',sw(of[i+2],A1));this.rot(s+' Calf',Math.max(0,Math.cos(p+of[i+2]))*A1*1.1*w);this.rot(s+' Foot',-Math.max(0,Math.cos(p+of[i+2]))*A1*.9*w)});
    this.rot('Spine1',sw(1,.16*run)+br);this.rot('Spine2',sw(1.6,.12*run));if(this.bite>0)this.bite=Math.max(0,this.bite-dt*2.4);const b=Math.sin(this.bite*Math.PI);if(this.flinch>0)this.flinch-=dt*3;this.rot('Neck',lerp(.28,.12,run)-b*.45+Math.max(0,this.flinch)*.4);this.rot('Head',-.1+b*.3);this.rot('Tail',.3+Math.sin(p*.5)*.1);this.rot('Tail1',Math.sin(p)*.1);
    r.position.copy(this.r0);r.position.y+=Math.abs(Math.sin(p))*.05*run-(.03*run)+b*.06}
  parts(){const s=this.root.scale.x,g=(n,r,p,d)=>({p:this.d(n).getWorldPosition(V()),r:r*s,part:p,d});return[g('Head',.16,'head',2.2),g('Neck1',.15,'torso',1),g('Spine2',.24,'torso',1),g('Spine',.23,'torso',1),g('L Calf',.11,'legs',.8),g('R Calf',.11,'legs',.8),g('L Forearm',.11,'legs',.8),g('R Forearm',.11,'legs',.8)]}
  die(imp,ground){this.dead=true;this.gy=ground;this.side=Math.random()<.5?1:-1}
  dispose(){scene.remove(this.root)}
}
// ---------- first-person arms
export class FPArms extends Rig{
  constructor(){super('boss');fpScene.add(this.root);const keep=/Forearm|Hand|Finger|UpperArm/;
    for(const m of this.meshes){const part=m.material===charMat('boss','body');if(!part){m.visible=false;continue}
      const g=m.geometry=m.geometry.clone(),si=g.attributes.skinIndex,sw=g.attributes.skinWeight,ok=new Uint8Array(si.count),bn=m.skeleton.bones.map(b=>keep.test(b.name));for(let i=0;i<si.count;i++){let w=0;for(let k=0;k<4;k++)if(bn[si.getComponent(i,k)])w+=sw.getComponent(i,k);ok[i]=w>.55}
      const ix=g.index.array,o=[];for(let i=0;i<ix.length;i+=3)if(ok[ix[i]]&&ok[ix[i+1]]&&ok[ix[i+2]])o.push(ix[i],ix[i+1],ix[i+2]);g.setIndex(o);m.castShadow=m.receiveShadow=false;m.material=m.material.clone();m.material.color.set(0xffe9d2)}
    this.guns={};for(const n of['pistol','rifle','shotgun','machete','lance','gladius']){const g=kit(n);g.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false});g.visible=false;fpScene.add(g);this.guns[n]=g}
    this.stim=kit('stim');this.stim.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=false});this.stim.visible=false;fpScene.add(this.stim)}
}
