// Living faces: lip movement built from the words, blinking, eye contact, moods and a wordless voice to match.
import * as T from 'three';
import {V,camera,clamp,lerp,rnd} from './engine.js';
const san=s=>T.PropertyBinding.sanitizeNodeName('Bip01 '+s),q=new T.Quaternion(),q2=new T.Quaternion(),v=V(),v2=V(),m=new T.Matrix4(),X=V(1,0,0),Y=V(0,1,0);
const BN=['MJaw','MBottomLip','MUpperLip','LMouthCorner','RMouthCorner','LEye','REye','LEyeBlinkTop','REyeBlinkTop','LInnerEyebrow','RInnerEyebrow'];
// mouth shapes: [jaw open, corners wide(+) or round(-), lips pressed, first and second voice resonance]
const VIS={a:[.85,.15,0,760,1250],e:[.5,.6,0,520,1850],i:[.34,.8,0,360,2150],o:[.66,-.75,0,500,900],u:[.32,-1,0,340,850],y:[.3,.7,0,320,2100],m:[0,0,1],b:[0,0,1],p:[0,0,1],f:[.12,.1,.55],v:[.12,.1,.55],w:[.18,-1,0],r:[.24,-.4,0],l:[.34,.2,0],t:[.2,.3,0],d:[.24,.3,0],n:[.2,.25,0],s:[.1,.55,0],z:[.1,.55,0],h:[.35,0,0],c:[.18,.3,0],k:[.3,.2,0],g:[.3,.2,0],j:[.2,-.4,0],q:[.2,-.7,0],x:[.15,.4,0]};
export function track(text){const L=[],s=text.toLowerCase().replace(/[“”"]/g,'').replace(/\d+/g,'seven').replace(/ck/g,'k').replace(/([a-z])\1/g,'$1');let t=.12;for(let i=0;i<s.length;i++){const c=s[i],k=VIS[c];
  if(k){const vow=k.length>3;if(c==='e'&&!/[a-z]/.test(s[i+1]||'')&&/[a-z]/.test(s[i-1]||'')&&/[aeiou]/.test(s[i-2]||''))continue;const d=vow?(VIS[s[i-1]]?.length>3?.05:.092)*rnd(.85,1.2):.043;L.push({t,d,k,vow,c});t+=d}
  else if(c===' ')t+=.022;else if(/[,;:–—]/.test(c)){L.push({t,d:.2,k:[0,0,.3],gap:1});t+=.2}else if(/[.?!…]/.test(c)){L.push({t,d:.36,k:[.02,0,.2],gap:2});t+=.36}}
  L.end=t+.1;return L}
export class Face{
  constructor(h){this.h=h;this.b={};for(const n of BN){const b=h.b[san(n)];if(!b)continue;const wq=b.getWorldQuaternion(new T.Quaternion()).invert(),pi=b.parent.matrixWorld.clone().invert(),o=b.parent.getWorldPosition(V()).applyMatrix4(pi),d=a=>a.clone().add(b.parent.getWorldPosition(V())).applyMatrix4(pi).sub(o);this.b[n]={b,r:b.quaternion.clone(),p:b.position.clone(),x:X.clone().applyQuaternion(wq),y:Y.clone().applyQuaternion(wq),dx:d(X),dy:d(Y),dz:d(V(0,0,1))}}
    const hd=h.bone('Head'),nk=h.bone('Neck'),sp=h.bone('Spine2'),lf=b=>V(0,0,1).applyQuaternion(b.getWorldQuaternion(q).invert());this.hd=hd;this.nk=nk;this.sp=sp;this.hf=lf(hd);this.jaw=this.wide=this.press=0;this.bl=0;this.bt=rnd(1,4);this.sc=0;this.sx=this.sy=0;this.lw=0;this.hy=this.hp=0;this.ey=this.ep=0;this.look=null;this.mood='calm';this.br=this.sm=this.sq=0;this.raise=0;this.tr=null;this.on=false}
  speak(text){this.tr=track(text);this.tt=0;this.ti=0;return this.tr}
  hush(){this.tr=null}
  undo(){if(this.kq){this.nk.quaternion.copy(this.kq[0]);this.hd.quaternion.copy(this.kq[1])}}
  get talking(){return!!this.tr}
  turn(n,ax,a){const k=this.b[n];if(k)k.b.quaternion.copy(k.r).multiply(q.setFromAxisAngle(k[ax],a))}
  move(n,x,y,z=0){const k=this.b[n];if(k)k.b.position.copy(k.p).addScaledVector(k.dx,x).addScaledVector(k.dy,y).addScaledVector(k.dz,z)}
  update(dt){
    if(this.tr){this.tt+=dt;if(this.tt>this.tr.end)this.tr=null}
    const far=this.h.pos.distanceTo(camera.position);if(far>16){if(this.on){this.on=false;for(const n in this.b){const k=this.b[n];k.b.quaternion.copy(k.r);k.b.position.copy(k.p)}}this.hy=this.hp=0;this.kq=null;return}this.on=true;
    // mouth
    let j=0,w=0,p=0;if(this.tr){const L=this.tr;while(this.ti<L.length-1&&L[this.ti+1].t<=this.tt+.03)this.ti++;const e=L[this.ti];if(e&&this.tt+.03>=e.t){if(this.tt<e.t+e.d+.05){[j,w,p]=e.k;if(e.vow)j*=this.amp||1}if(e.gap===2&&!e.done){e.done=1;this.raise=rnd(-.2,1);if(Math.random()<.6)this.bt=0}else if(e.vow&&!e.done){e.done=1;if(Math.random()<.13)this.raise=rnd(.4,1.1)}}}
    const k=1-Math.exp(-dt*24);this.jaw=lerp(this.jaw,j,k);this.wide=lerp(this.wide,w,k*.8);this.press=lerp(this.press,p,1-Math.exp(-dt*34));this.raise*=Math.exp(-dt*2.6);
    // mood: brow lift, brow pinch, smile, squint
    const M={calm:[0,0,.12,0],warm:[.25,0,.75,.12],worry:[.8,.5,-.35,-.05],sad:[.7,.6,-.6,.16],angry:[-1,-.6,-.4,.25],hard:[-.5,-.3,-.15,.18]}[this.mood]||[0,0,0,0],mk=1-Math.exp(-dt*4);this.br=lerp(this.br,M[0]+this.raise*.7,mk*1.6);this.pi=lerp(this.pi||0,M[1],mk);this.sm=lerp(this.sm,M[2],mk);this.sq=lerp(this.sq,M[3],mk);
    this.turn('MJaw','x',this.jaw*.135);
    const W=this.wide,R=Math.max(0,-W);for(const[s,g]of[['L',1],['R',-1]]){this.move(s+'MouthCorner',g*(Math.max(0,W)*.0035-R*.0075+Math.max(0,this.sm)*.0025),this.sm*.0036-this.jaw*.003,R*.003);this.move(s+'InnerEyebrow',-g*Math.abs(this.pi)*.0012,this.br*.0042,0)}
    this.move('MUpperLip',0,this.jaw*.0018-this.press*.0016,R*.003);this.move('MBottomLip',0,this.press*.0028,R*.003+this.press*.0008);
    // blinking
    this.bt-=dt;if(this.bt<=0){this.bl=1;this.bt=Math.random()<.14?.24:rnd(2,5.4)}this.bl=Math.max(0,this.bl-dt/.17);const c=clamp(this.bl>0?Math.sin(this.bl*Math.PI)*1.25:0),lid=Math.max(c,this.sq);
    // where the head and eyes go
    const cam=this.look,h=this.hd;let ty=0,tp=0,on=0;h.getWorldQuaternion(q);v.copy(this.hf).applyQuaternion(q);const cy=Math.atan2(v.x,v.z),cp=Math.asin(clamp(v.y,-1,1));
    if(cam){h.getWorldPosition(v2);v2.y+=.09;v2.subVectors(cam,v2);const by=this.h.yaw;let d=(Math.atan2(v2.x,v2.z)-by)%6.2832;if(d>3.1416)d-=6.2832;if(d<-3.1416)d+=6.2832;const a=Math.abs(d);if(a<1.75){on=1;const want=by+clamp(d,-1.1,1.1);let e=(want-cy)%6.2832;if(e>3.1416)e-=6.2832;if(e<-3.1416)e+=6.2832;ty=e;tp=clamp(Math.atan2(v2.y,Math.hypot(v2.x,v2.z)),-.5,.5)-cp}}
    this.lw=lerp(this.lw,on,1-Math.exp(-dt*3.2));const s=1-Math.exp(-dt*6);this.hy=lerp(this.hy,clamp(ty,-1.2,1.2),s);this.hp=lerp(this.hp,clamp(tp,-.7,.9),s);
    const nod=this.tr?Math.sin(this.tt*3.1)*.022+this.jaw*.02:0,A=this.hy*.86*this.lw,B=this.hp*.92*this.lw;this.kq=[this.nk.quaternion.clone(),h.quaternion.clone()];for(const[b,f]of[[this.nk,.45],[h,.55]]){b.parent.getWorldQuaternion(q2);b.getWorldQuaternion(q);const fy=this.h.yaw+A*.5;const rot=new T.Quaternion().setFromAxisAngle(Y,A*f).multiply(new T.Quaternion().setFromAxisAngle(v.set(Math.cos(fy),0,-Math.sin(fy)),-B*f+nod*f));b.quaternion.copy(q2.invert().multiply(rot).multiply(q));b.updateMatrixWorld(true)}
    this.sc-=dt;if(this.sc<0){this.sc=on?rnd(.5,1.9):rnd(.8,3);const g=on?.05:.24;this.sx=rnd(-g,g);this.sy=rnd(-g*.5,g*.35);if(on&&Math.random()<.16){this.sx=rnd(-.3,.3);this.sy=rnd(-.16,.05);this.sc=rnd(.3,.7)}}
    const ek=1-Math.exp(-dt*32);let ex=this.sx,ep=this.sy;if(cam&&on){h.getWorldQuaternion(q);v.copy(this.hf).applyQuaternion(q);let d=(Math.atan2(v2.x,v2.z)-Math.atan2(v.x,v.z))%6.2832;if(d>3.1416)d-=6.2832;if(d<-3.1416)d+=6.2832;ex+=clamp(d,-.42,.42);ep+=clamp(Math.atan2(v2.y,Math.hypot(v2.x,v2.z))-Math.asin(clamp(v.y,-1,1)),-.25,.25)}
    this.ey=lerp(this.ey,ex,ek);this.ep=lerp(this.ep,ep,ek);for(const n of['LEye','REye']){const k=this.b[n];if(k)k.b.quaternion.copy(k.r).multiply(q.setFromAxisAngle(k.y,this.ey)).multiply(q2.setFromAxisAngle(k.x,-this.ep))}
    const drop=lid-Math.max(0,this.ep)*.5+Math.max(0,-this.ep)*.8;for(const n of['LEyeBlinkTop','REyeBlinkTop'])this.move(n,0,-clamp(drop,-.2,1)*LID[0],-clamp(drop,-.2,1)*LID[1]);
    h.updateMatrixWorld(true)}
}
export const LID=[.0105,.001];
