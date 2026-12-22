// Shelter building: snapping, costs, damage and saved pieces.
import * as T from 'three';
import {V,H,scene,kit,camera,clamp} from './engine.js';
import * as W from './world.js';
import * as FX from './fx.js';
import {play} from './audio.js';
import {PARTS} from './data.js';
export const B={on:false,cur:'b_floor',rot:0,ghost:null,ok:false,list:[]};
const gm=[new T.MeshBasicMaterial({color:0xb7e05a,transparent:true,opacity:.42,depthWrite:false}),new T.MeshBasicMaterial({color:0xff5030,transparent:true,opacity:.42,depthWrite:false})];
const mk=k=>{if(k!=='b_turret'){const g=kit(k);if(k==='b_doorway'){const d=kit('b_door');d.position.set(-.48,0,0);d.name='door';g.add(d)}return g}const g=new T.Group(),h=kit('turret_head');h.position.y=.86;h.name='head';g.add(kit('turret_base'),h);return g};
const CB={b_floor:[[0,0,0,1.5,.15,1.5]],b_wall:[[0,0,0,1.5,2.7,.08]],b_window:[[0,0,0,1.5,.95,.08],[0,2.05,0,1.5,.65,.08],[-1.1,.95,0,.4,1.1,.08],[1.1,.95,0,.4,1.1,.08],[0,.95,0,.75,1.1,.05,2]],b_doorway:[[-1,0,0,.48,2.7,.08],[1,0,0,.48,2.7,.08],[0,2.17,0,.5,.5,.08],[0,0,0,.5,2.1,.06,0,'door']],b_roof:[[0,.02,0,1.5,.15,1.5]],b_bed:[[0,0,0,.52,.55,1.05]],b_stash:[[0,0,0,.52,.64,.32]],b_bench:[[0,0,0,1,.95,.4]],b_turret:[[0,0,0,.3,1.1,.3]],b_lamp:[[0,0,0,.08,2.2,.08]]};
export function put(k,x,y,z,r,o={}){const m=mk(k);m.position.set(x,y,z);m.rotation.y=r;scene.add(m);const p={k,x,y,z,r,m,dmg:!!o.dmg,open:false,cols:[]};for(const c of CB[k]){const cs=Math.cos(r),sn=Math.sin(r),q=[x+c[0]*cs+c[2]*sn,y+c[1],z-c[0]*sn+c[2]*cs,c[3],c[4],c[5],r,c[6]||0];W.addCol(q);if(c[7])p.door=q;p.cols.push(q)}B.list.push(p);if(p.dmg)look(p);
  if(k==='b_lamp'){p.lamp={p:V(x+Math.cos(r)*.24,y+2.05,z-Math.sin(r)*.24),c:0xffb35a,k:11,on:()=>!p.dmg};FX.lamps.push(p.lamp)}return p}
export function remove(p){scene.remove(p.m);p.cols.forEach(W.rmCol);B.list.splice(B.list.indexOf(p),1);if(p.lamp)FX.lamps.splice(FX.lamps.indexOf(p.lamp),1)}
const look=p=>{const s=p.dmg;p.m.rotation.set(s?.07*Math.sin(p.x*9):0,p.r,s?.09*Math.cos(p.z*7):0,'YXZ');p.m.position.y=p.y-(s?.06:0)};
export function damage(p,on){p.dmg=on;look(p)}
export function toggle(p){p.open=!p.open;p.door.off=p.open;W.rebuildNav();play('door')}
export function step(dt){for(const p of B.list)if(p.door){const d=p.m.getObjectByName('door');d.rotation.y+=((p.open?1.75:0)-d.rotation.y)*Math.min(1,dt*7)}}
export const save=()=>B.list.map(p=>[p.k,+p.x.toFixed(2),+p.y.toFixed(2),+p.z.toFixed(2),+p.r.toFixed(3),p.dmg?1:0]);
export const can=(k,inv)=>Object.entries(PARTS[k].c).every(([i,n])=>(inv[i]||0)>=n);
const base=()=>B.list.find(p=>p.k==='b_floor');
export function legal(x,z){if(Math.abs(z)<8)return'Too close to the road';if(Math.hypot(x+41,z-24)<17)return'Too close to camp';if(Math.abs(x)>95||Math.abs(z)>62)return'Out of range';return''}
export function aim(P){ // position the ghost
  if(!B.ghost||B.gk!==B.cur){if(B.ghost)scene.remove(B.ghost);B.ghost=mk(B.cur);B.gk=B.cur;B.ghost.traverse(o=>{if(o.isMesh){o.castShadow=false;o.material=gm[0]}});scene.add(B.ghost)}
  const d=camera.getWorldDirection(V());const h=W.ray(P.eye,d,7,{solid:true});let x,z,y;const fl=V(d.x,0,d.z).normalize();const dist=h?clamp(h.t*Math.hypot(d.x,d.z),1.2,6):4.6;x=P.pos.x+fl.x*dist;z=P.pos.z+fl.z*dist;y=W.ground(x,z,P.pos.y+.6);const b=base(),k=B.cur;let r=B.rot*Math.PI/2,why='';
  const loc=(px,pz)=>{const dx=px-b.x,dz=pz-b.z,c=Math.cos(b.r),s=Math.sin(b.r);return[dx*c-dz*s,dx*s+dz*c]},wor=(a,q)=>{const c=Math.cos(b.r),s=Math.sin(b.r);return[b.x+a*c+q*s,b.z-a*s+q*c]};
  const has=(k2,X,Z)=>B.list.some(p=>k2.includes(p.k)&&Math.hypot(p.x-X,p.z-Z)<.4);
  if(k==='b_floor'){if(b){let[a,q]=loc(x,z);a=Math.round(a/3)*3;q=Math.round(q/3)*3;[x,z]=wor(a,q);y=b.y;r=b.r;if(has(['b_floor'],x,z))why='Already a floor here';else if(!B.list.some(p=>p.k==='b_floor'&&Math.abs(Math.hypot(p.x-x,p.z-z)-3)<.3))why='Join it to your shelter'}else{r=Math.round(Math.atan2(fl.x,fl.z)/(Math.PI/12))*Math.PI/12+B.rot*Math.PI/12;let mx=-99;for(const i of[-1.4,0,1.4])for(const j of[-1.4,0,1.4])mx=Math.max(mx,H(x+i,z+j));y=mx+.02;const lo=H(x,z);if(mx-lo>.8)why='Ground too steep'}}
  else if(['b_wall','b_window','b_doorway'].includes(k)){if(!b)why='Place a floor first';else{let best=null,bd=9;for(const p of B.list)if(p.k==='b_floor')for(let i=0;i<4;i++){const a=p.r+i*Math.PI/2,ex=p.x+Math.sin(a)*1.5,ez=p.z+Math.cos(a)*1.5,q=Math.hypot(ex-x,ez-z);if(q<bd){bd=q;best=[ex,ez,a]}}x=best[0];z=best[1];r=best[2]+(B.rot%2?Math.PI:0);y=b.y+.14;if(bd>3)why='Aim at the edge of a floor';else if(has(['b_wall','b_window','b_doorway'],x,z))why='Edge already used'}}
  else if(k==='b_roof'){if(!b)why='Place a floor first';else{let best=null,bd=9;for(const p of B.list)if(p.k==='b_floor'&&!has(['b_roof'],p.x,p.z)){const q=Math.hypot(p.x-x,p.z-z);if(q<bd){bd=q;best=p}}if(!best||bd>4)why='Aim over a floor';else{x=best.x;z=best.z;r=best.r;y=b.y+2.84;if(!B.list.some(p=>['b_wall','b_window','b_doorway'].includes(p.k)&&Math.hypot(p.x-x,p.z-z)<1.7))why='Needs a wall under it'}}}
  else{r=Math.round((P.yaw)/(Math.PI/4))*Math.PI/4+B.rot*Math.PI/4+Math.PI;if(!b&&k!=='b_lamp'&&k!=='b_turret')why='Place a floor first';else if(b&&Math.hypot(x-b.x,z-b.z)>16)why='Too far from your shelter';if(P.pos.distanceTo(V(x,P.pos.y,z))<1.1)why=why||'Step back'}
  why=why||legal(x,z);if(!why&&(k==='b_floor'))for(const c of W.cols){if(B.list.some(p=>p.cols.includes(c)))continue;if(Math.hypot(c[0]-x,c[2]-z)<Math.min(c[3],c[5])+1.7&&c[1]+c[4]>y+.2){why='Something is in the way';break}}
  B.ghost.position.set(x,y,z);B.ghost.rotation.y=r;B.at=[x,y,z,r];B.why=why;B.ok=!why;const m=gm[B.ok?0:1];B.ghost.traverse(o=>{if(o.isMesh)o.material=m})}
export function stop(){B.on=false;if(B.ghost){scene.remove(B.ghost);B.ghost=null}}
export const SHACK=[['b_floor',0,0,0],['b_doorway',0,1.5,0],['b_wall',0,-1.5,2],['b_wall',-1.5,0,3],['b_window',1.5,0,1],['b_roof',0,0,0],['b_bed',-.85,-.35,0],['b_stash',.9,-1.1,0]];
export function shackCost(){const c={};for(const[k]of SHACK)for(const i in PARTS[k].c)c[i]=(c[i]||0)+PARTS[k].c[i];return c}
export function shack(x,y,z,r){for(const[k,a,b,q]of SHACK){const c=Math.cos(r),s=Math.sin(r),X=x+a*c+b*s,Z=z-a*s+b*c;put(k,X,y+(k==='b_floor'?0:k==='b_roof'?2.84:.15),Z,r+q*Math.PI/2)}}
