// Collision, ray casts, ground height and path-finding on a grid.
import {V,H,clamp,A} from './engine.js';
export const cols=[];const CELL=4,hash=new Map();const key=(i,j)=>i*4096+j;
export function addCol(c){c.id=c.id||cols.length+Math.random();cols.push(c);const r=Math.hypot(c[3],c[5]);c.cs=Math.cos(c[6]);c.sn=Math.sin(c[6]);c.r=r;for(let i=Math.floor((c[0]-r)/CELL);i<=Math.floor((c[0]+r)/CELL);i++)for(let j=Math.floor((c[2]-r)/CELL);j<=Math.floor((c[2]+r)/CELL);j++){const k=key(i+512,j+512);(hash.get(k)||hash.set(k,[]).get(k)).push(c)}markNav(c,1);return c}
export function rmCol(c){const i=cols.indexOf(c);if(i>=0)cols.splice(i,1);for(const l of hash.values()){const j=l.indexOf(c);if(j>=0)l.splice(j,1)}rebuildNav()}
const near=(x,z)=>hash.get(key(Math.floor(x/CELL)+512,Math.floor(z/CELL)+512))||[];
const loc=(c,x,z)=>{const dx=x-c[0],dz=z-c[2];return[dx*c.cs-dz*c.sn,dx*c.sn+dz*c.cs]};
export function ground(x,z,y=99){let g=H(x,z);for(const c of near(x,z)){const t=c[1]+c[4];if(t<=y+.5&&t>g&&!c.off){const[a,b]=loc(c,x,z);if(Math.abs(a)<c[3]&&Math.abs(b)<c[5])g=t}}return g}
export function slide(p,r,h=1.7){ // push a standing cylinder out of boxes
  for(let it=0;it<3;it++){let hit=false;for(const c of near(p.x,p.z).concat(near(p.x+r,p.z+r),near(p.x-r,p.z-r))){if(c.off||c[1]+c[4]<=p.y+.5||c[1]>=p.y+h)continue;const[a,b]=loc(c,p.x,p.z),qa=clamp(a,-c[3],c[3]),qb=clamp(b,-c[5],c[5]);let da=a-qa,db=b-qb,d=Math.hypot(da,db);if(d>=r)continue;hit=true;if(d>1e-5){const k=(r-d)/d;da*=k;db*=k}else{const pa=c[3]-Math.abs(a),pb=c[5]-Math.abs(b);if(pa<pb){da=Math.sign(a||1)*(pa+r);db=0}else{da=0;db=Math.sign(b||1)*(pb+r)}}p.x+=da*c.cs+db*c.sn;p.z+=-da*c.sn+db*c.cs}if(!hit)break}}
const O=V();
export function ray(o,d,max,o2={}){let best=max,hc=null,n=V();const seen=new Set();
  let ci=Math.floor(o.x/CELL),cj=Math.floor(o.z/CELL);const si=Math.sign(d.x),sj=Math.sign(d.z);let tx=si?((ci+(si>0?1:0))*CELL-o.x)/d.x:1e9,tz=sj?((cj+(sj>0?1:0))*CELL-o.z)/d.z:1e9;const dx=si?CELL/Math.abs(d.x):1e9,dz=sj?CELL/Math.abs(d.z):1e9;let t0=0;
  for(let s=0;s<90&&t0<best;s++){const l=hash.get(key(ci+512,cj+512));if(l)for(const c of l){if(c.off||seen.has(c)||(c[7]&&!o2.solid))continue;seen.add(c);const[a,b]=loc(c,o.x,o.z),da=d.x*c.cs-d.z*c.sn,db=d.x*c.sn+d.z*c.cs,y=o.y-c[1]-c[4]/2;let t1=0,t2=best,ax=-1,sg=0,ok=true;for(const[p,v,e,i]of[[a,da,c[3],0],[y,d.y,c[4]/2,1],[b,db,c[5],2]]){if(Math.abs(v)<1e-7){if(Math.abs(p)>e){ok=false;break}continue}let u=(-e-p)/v,w=(e-p)/v,q=-1;if(u>w){[u,w]=[w,u];q=1}if(u>t1){t1=u;ax=i;sg=q}if(w<t2)t2=w;if(t1>t2){ok=false;break}}if(ok&&ax>=0&&t1<best){best=t1;hc=c;if(ax===1)n.set(0,sg,0);else{const na=ax===0?sg:0,nb=ax===2?sg:0;n.set(na*c.cs+nb*c.sn,0,-na*c.sn+nb*c.cs)}}}
    if(tx<tz){t0=tx;tx+=dx;ci+=si}else{t0=tz;tz+=dz;cj+=sj}}
  if(!o2.noGround){const st=1.5;for(let t=st;t<Math.min(best,160)+st;t+=st){const T=Math.min(t,best),y=o.y+d.y*T;if(y<H(o.x+d.x*T,o.z+d.z*T)){let a=T-st,b=T;for(let i=0;i<7;i++){const m=(a+b)/2;o.y+d.y*m<H(o.x+d.x*m,o.z+d.z*m)?b=m:a=m}if(b<best){best=b;hc='g';n.set(0,1,0)}break}}}
  return hc?{t:best,p:O.copy(o).addScaledVector(d,best).clone(),n,c:hc}:null}
export const los=(a,b)=>{const d=b.clone().sub(a),L=d.length();return!ray(a,d.divideScalar(L),L-.1,{noGround:Math.abs(a.x)<62&&Math.abs(a.z)<30&&Math.abs(b.z)<30})};
// ---------- nav grid
let X0=-110,Z0=-62,base=null;const NS=.5,NX=480,NZ=230,nav=new Uint8Array(NX*NZ);
export function setNav(ox,oz,b=null){X0=ox-110;Z0=oz-62;base=b;rebuildNav()}
function markNav(c){const hb=base??H(c[0],c[2]);if(c.off||c[1]+c[4]<hb+.55||c[1]>hb+1.75)return;const r=c.r+.3;if(Math.abs(c[0]-X0-120)>170||Math.abs(c[2]-Z0-57)>120||base!==null&&Math.abs(c[1]-base)>20)return;const i0=Math.max(0,(c[0]-r-X0)/NS|0),i1=Math.min(NX-1,(c[0]+r-X0)/NS|0),j0=Math.max(0,(c[2]-r-Z0)/NS|0),j1=Math.min(NZ-1,(c[2]+r-Z0)/NS|0);for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const[a,b]=loc(c,X0+(i+.5)*NS,Z0+(j+.5)*NS);if(Math.abs(a)<c[3]+.3&&Math.abs(b)<c[5]+.3)nav[j*NX+i]=1}}
export function rebuildNav(){nav.fill(0);cols.forEach(markNav)}
const cell=(x,z)=>{const i=(x-X0)/NS|0,j=(z-Z0)/NS|0;return i<0||j<0||i>=NX||j>=NZ?-1:j*NX+i};
export const walk=(x,z)=>{const c=cell(x,z);return c>=0&&!nav[c]};
const free=k=>{if(k<0)return-1;if(!nav[k])return k;for(let r=1;r<6;r++)for(let a=-r;a<=r;a++)for(let b=-r;b<=r;b++){const q=k+a*NX+b;if(q>=0&&q<nav.length&&!nav[q])return q}return-1};
const gs=new Float32Array(NX*NZ),from=new Int32Array(NX*NZ),stamp=new Uint16Array(NX*NZ);let gen=0;
const clear=(x0,z0,x1,z1)=>{const L=Math.hypot(x1-x0,z1-z0),n=Math.ceil(L/.25);for(let i=0;i<=n;i++)if(!walk(x0+(x1-x0)*i/n,z0+(z1-z0)*i/n))return false;return true};
export function path(a,b,lim=5000){if(clear(a.x,a.z,b.x,b.z))return[V(b.x,0,b.z)];const s=free(cell(a.x,a.z)),e=free(cell(b.x,b.z));if(s<0||e<0)return null;gen++;if(gen>65000){stamp.fill(0);gen=1}const ex=e%NX,ez=e/NX|0,h=k=>Math.hypot(k%NX-ex,(k/NX|0)-ez),hp=[[h(s),s]];gs[s]=0;stamp[s]=gen;from[s]=-1;
  const push=x=>{let i=hp.push(x)-1;while(i){const p=i-1>>1;if(hp[p][0]<=x[0])break;hp[i]=hp[p];i=p}hp[i]=x},pop=()=>{const t=hp[0],x=hp.pop();if(hp.length){let i=0;for(;;){let c=2*i+1;if(c>=hp.length)break;if(c+1<hp.length&&hp[c+1][0]<hp[c][0])c++;if(hp[c][0]>=x[0])break;hp[i]=hp[c];i=c}hp[i]=x}return t};
  let n=0,ok=false;while(hp.length&&n++<lim){const[,k]=pop();if(k===e){ok=true;break}const i=k%NX;for(const[d,w]of[[1,1],[-1,1],[NX,1],[-NX,1],[NX+1,1.42],[NX-1,1.42],[-NX+1,1.42],[-NX-1,1.42]]){const q=k+d;if(q<0||q>=nav.length||nav[q]||Math.abs(q%NX-i)>1)continue;if(w>1&&(nav[k+(d>0?NX:-NX)]||nav[k+(((d+NX*2)%NX)===1?1:-1)]))continue;const g=gs[k]+w;if(stamp[q]===gen&&gs[q]<=g)continue;stamp[q]=gen;gs[q]=g;from[q]=k;push([g+h(q)*1.3,q])}}
  if(!ok)return null;const P=[];for(let k=e;k>=0;k=from[k])P.push(V(X0+(k%NX+.5)*NS,0,Z0+((k/NX|0)+.5)*NS));P.reverse();const R=[];let i=0;while(i<P.length-1){let j=Math.min(P.length-1,i+40);while(j>i+1&&!clear(P[i].x,P[i].z,P[j].x,P[j].z))j--;R.push(P[j]);i=j}return R}
export function initWorld(){for(const c of A.json.world.cols.concat(A.json.cryo.cols)){if(!cols.includes(c))addCol(c)}}
