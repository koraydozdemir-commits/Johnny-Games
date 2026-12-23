// Everything heard is synthesised here: no audio files. Original music.
import {rnd,pick,clamp} from './engine.js';
let c,master,sfx,mus,verb,nb,muf,vox;export const vol={sfx:.9,mus:.55,vox:.6};
export function unlock(){if(c){if(c.state!=='running')c.resume();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;c=new AC();master=c.createDynamicsCompressor();master.threshold.value=-14;master.ratio.value=5;master.connect(c.destination);sfx=c.createGain();mus=c.createGain();muf=c.createBiquadFilter();muf.type='lowpass';muf.frequency.value=20000;muf.Q.value=.3;muf.connect(master);vox=c.createGain();sfx.connect(muf);mus.connect(muf);vox.connect(muf);setVol();
  nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate);const d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  verb=c.createConvolver();const L=c.sampleRate*2.2|0,ir=c.createBuffer(2,L,c.sampleRate);for(let k=0;k<2;k++){const x=ir.getChannelData(k);let lp=0;for(let i=0;i<L;i++){const e=Math.exp(-i/c.sampleRate*3.1);lp+=(Math.random()*2-1-lp)*(.12+.5*e);x[i]=lp*e*(i<600?i/600*.4:1)}}verb.buffer=ir;const vg=c.createGain();vg.gain.value=.7;verb.connect(vg);vg.connect(sfx);amb();c.resume()}
export const setVol=()=>{if(!c)return;sfx.gain.value=vol.sfx;mus.gain.value=vol.mus;vox.gain.value=vol.vox};
export const suspend=()=>c&&c.suspend(),resume=()=>c&&c.resume();
const env=(g,t,a,d,v)=>{g.gain.setValueAtTime(1e-4,t);g.gain.linearRampToValueAtTime(v,t+a);g.gain.exponentialRampToValueAtTime(1e-4,t+a+d)};
function noise(t,dur,v,type,f,q=.7,f2,out=sfx,a=.001){const s=c.createBufferSource(),b=c.createBiquadFilter(),g=c.createGain();s.buffer=nb;b.type=type;b.frequency.setValueAtTime(f,t);if(f2)b.frequency.exponentialRampToValueAtTime(f2,t+dur);b.Q.value=q;env(g,t,a,dur,v);s.connect(b);b.connect(g);g.connect(out);s.start(t,Math.random());s.stop(t+dur+.1);return g}
function tone(t,dur,v,f,f2,type='sine',out=sfx,a=.002){const o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+dur);env(g,t,a,dur,v);o.connect(g);g.connect(out);o.start(t);o.stop(t+dur+.1);return g}
const at=(d,pan=0)=>{const g=c.createGain(),lp=c.createBiquadFilter(),p=c.createStereoPanner?c.createStereoPanner():c.createGain();lp.type='lowpass';lp.frequency.value=clamp(16000/(1+d*.09),500,16000);g.gain.value=1/(1+d*.075);if(p.pan)p.pan.value=clamp(pan,-1,1);g.connect(lp);lp.connect(p);p.connect(sfx);const w=c.createGain();w.gain.value=.16+Math.min(.5,d*.012);g.connect(w);w.connect(verb);return g};
export function play(n,d=0,pan=0){if(!c||c.state!=='running'||d>140)return;const t=c.currentTime+.002+(d>8?d/340:0),o=at(d,pan),r=rnd(.94,1.06);switch(n){
  case'pistol':noise(t,.12,1.1,'bandpass',2100*r,.5,700,o);noise(t,.3,.5,'lowpass',1300,.6,200,o);tone(t,.13,1.1,190*r,48,'triangle',o);break;
  case'rifle':noise(t,.16,1.5,'bandpass',1500*r,.4,400,o);noise(t,.7,.75,'lowpass',1100,.5,110,o);tone(t,.24,1.5,150*r,34,'triangle',o);tone(t,.03,.6,1800,500,'square',o);break;
  case'shotgun':noise(t,.22,1.6,'lowpass',2600*r,.4,300,o);noise(t,.6,.8,'lowpass',800,.5,90,o);tone(t,.28,1.6,120*r,30,'triangle',o);break;
  case'minigun':noise(t,.07,.9,'bandpass',1700*r,.6,700,o);tone(t,.07,.9,210,60,'triangle',o);break;
  case'lance':tone(t,.2,.7,1500*r,190,'sawtooth',o);tone(t,.26,.8,420*r,60,'square',o);noise(t,.16,.5,'highpass',2600,1,900,o);break;
  case'swing':noise(t,.2,.35,'bandpass',500,1.2,1700,o,.06);break;
  case'chop':noise(t,.09,.9,'lowpass',900,.8,200,o);noise(t,.16,.35,'bandpass',2600,2,900,o);break;
  case'dry':tone(t,.03,.25,1400,900,'square',o);break;
  case'mag':noise(t,.04,.5,'bandpass',1500,3,900,o);tone(t,.03,.25,700,300,'square',o);noise(t+.07,.03,.35,'bandpass',2500,4,0,o);break;
  case'bolt':noise(t,.05,.5,'bandpass',2200,4,1300,o);noise(t+.16,.06,.6,'bandpass',1500,4,900,o);break;
  case'hit':noise(t,.08,.7,'lowpass',700,1,180,o);break;
  case'metal':tone(t,.18,.3,rnd(1500,2600),900,'triangle',o);noise(t,.05,.4,'highpass',3000,1,0,o);break;
  case'dirt':noise(t,.1,.45,'lowpass',1000,.7,250,o);break;
  case'mark':tone(t,.05,.16,1900,1500,'square',o);break;
  case'kill':tone(t,.09,.18,1200,700,'square',o);tone(t+.07,.12,.18,800,420,'square',o);break;
  case'hurt':noise(t,.16,.8,'lowpass',500,1,120,o);tone(t,.16,.5,140,70,'sawtooth',o);break;
  case'step':noise(t,.07,.17,'lowpass',620*r,.8,180,o,.006);noise(t+.02,.06,.06,'bandpass',2600*r,1,1300,o,.01);break;
  case'stepi':noise(t,.05,.2,'lowpass',420*r,1.5,160,o);noise(t,.03,.07,'bandpass',1800,2,0,o);break;
  case'land':noise(t,.13,.45,'lowpass',420,1,90,o);break;
  case'ui':tone(t,.035,.12,880,800,'square',o);break;
  case'tab':noise(t,.03,.3,'bandpass',1800,5,900,o);tone(t,.03,.1,520,430,'square',o);break;
  case'loot':noise(t,.09,.25,'bandpass',900,1.4,2200,o,.02);tone(t+.05,.07,.09,660,880,'triangle',o);break;
  case'build':noise(t,.06,.7,'lowpass',1200,2,300,o);tone(t,.07,.4,240,120,'square',o);noise(t+.13,.06,.6,'lowpass',1200,2,300,o);break;
  case'heal':noise(t,.35,.2,'highpass',3500,1,6500,o,.05);tone(t+.1,.3,.1,440,660,'sine',o);break;
  case'level':[392,494,587,784].forEach((f,i)=>tone(t+i*.09,.5,.16,f,f,'triangle',o));break;
  case'quest':[294,440,587].forEach((f,i)=>tone(t+i*.13,.9,.14,f,f,'triangle',o,.02));noise(t,.5,.05,'highpass',5000,1,0,o,.1);break;
  case'geiger':noise(t,.008,.4,'highpass',2500,1,0,o);break;
  case'bark':for(let i=0;i<2;i++){tone(t+i*.2,.12,.6,330*r,140,'sawtooth',o);noise(t+i*.2,.12,.5,'bandpass',800,1.2,350,o)}break;
  case'growl':{const g=tone(t,.7,.45,82*r,66,'sawtooth',o,.1);noise(t,.7,.25,'bandpass',300,1,200,o,.1);break}
  case'yelp':tone(t,.22,.5,760*r,380,'triangle',o);tone(t+.05,.2,.3,1100,520,'sawtooth',o);break;
  case'grunt':tone(t,.2,.42,170*r,92,'sawtooth',o,.02);noise(t,.18,.35,'bandpass',620,1.6,330,o,.02);break;
  case'beep':tone(t,.09,.22,1250,1250,'square',o);tone(t+.13,.09,.22,1650,1650,'square',o);break;
  case'throb':tone(t,1.1,.3,46,44,'sawtooth',o,.2);tone(t,1.1,.2,92,90,'triangle',o,.2);break;
  case'hiss':noise(t,1.8,.5,'highpass',2600,.7,6500,o,.05);noise(t,.5,.4,'lowpass',500,1,120,o);break;
  case'servo':tone(t,.35,.08,180,260,'sawtooth',o,.05);break;
  case'zap':noise(t,.4,.7,'highpass',1500,1,400,o);tone(t,.4,.4,90,40,'sawtooth',o);break;
  case'door':tone(t,.4,.1,110,190,'sawtooth',o,.06);noise(t+.36,.08,.6,'lowpass',500,1,120,o);break;
  case'nuke':noise(t,5.5,2.2,'lowpass',900,.4,45,o,.02);tone(t,4.5,2.2,62,18,'sine',o);noise(t+.7,7,1,'lowpass',260,.4,40,o,1);break}}
let siren;export function setSiren(on){if(!c)return;if(on&&!siren){const o=c.createOscillator(),o2=c.createOscillator(),g=c.createGain(),l=c.createOscillator(),lg=c.createGain();o.type='sawtooth';o2.type='square';o.frequency.value=430;o2.frequency.value=344;l.frequency.value=.13;lg.gain.value=165;l.connect(lg);lg.connect(o.frequency);lg.connect(o2.frequency);const f=c.createBiquadFilter();f.type='bandpass';f.frequency.value=700;f.Q.value=.7;g.gain.value=0;g.gain.linearRampToValueAtTime(.22,c.currentTime+2);o.connect(f);o2.connect(f);f.connect(g);g.connect(sfx);g.connect(verb);[o,o2,l].forEach(x=>x.start());siren={g,n:[o,o2,l]}}else if(!on&&siren){const s=siren;siren=null;s.g.gain.linearRampToValueAtTime(0,c.currentTime+2.5);setTimeout(()=>s.n.forEach(x=>x.stop()),3000)}}
let wind,windF;function amb(){const s=c.createBufferSource();s.buffer=nb;s.loop=true;windF=c.createBiquadFilter();windF.type='bandpass';windF.frequency.value=340;windF.Q.value=.6;wind=c.createGain();wind.gain.value=.05;const l=c.createOscillator(),lg=c.createGain();l.frequency.value=.09;lg.gain.value=130;l.connect(lg);lg.connect(windF.frequency);l.start();s.connect(windF);windF.connect(wind);wind.connect(sfx);s.start()}
export const setWind=(storm,ind)=>{if(c)wind.gain.setTargetAtTime((.045+storm*.42)*(ind?.4:1),c.currentTime,.5)};
// ---------- music: plucked strings (Karplus-Strong), sequenced ahead of time
const ks={};function pluck(f,br=.5,len=3){const k=f.toFixed(1)+br;if(ks[k])return ks[k];const sr=c.sampleRate,n=Math.round(sr/f),L=sr*len|0,b=c.createBuffer(1,L,sr),d=b.getChannelData(0),r=new Float32Array(n);let lp=0;for(let i=0;i<n;i++){lp+=((Math.random()*2-1)-lp)*br;r[i]=lp}let j=0,dc=.9975;for(let i=0;i<L;i++){const m=(j+1)%n;d[i]=r[j]*Math.min(1,(L-i)/2000);r[j]=(r[j]+r[m])*.5*dc;j=m}return ks[k]=b}
const hz=m=>440*2**((m-69)/12);
function str(t,m,v,o={}){const s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter();s.buffer=pluck(hz(m),o.br||.5,o.len||3);f.type='lowpass';f.frequency.value=o.lp||2600;g.gain.value=v*2.2;if(o.bend){s.playbackRate.setValueAtTime(2**(-o.bend/12),t);s.playbackRate.linearRampToValueAtTime(1,t+.22)}if(o.vib){const l=c.createOscillator(),lg=c.createGain();l.frequency.value=5.2;lg.gain.value=.012;l.connect(lg);lg.connect(s.playbackRate);l.start(t+.25);l.stop(t+3)}s.connect(f);f.connect(g);g.connect(o.out||mus);const w=c.createGain();w.gain.value=o.wet??.35;g.connect(w);w.connect(musV());s.start(t);return s}
let mv;const musV=()=>{if(!mv){mv=c.createConvolver();mv.buffer=verb.buffer;const g=c.createGain();g.gain.value=.8;mv.connect(g);g.connect(mus)}return mv};
function pad(t,m,d,v){for(const x of[0,.06,-.07]){const o=c.createOscillator(),g=c.createGain(),f=c.createBiquadFilter();o.type='sawtooth';o.frequency.value=hz(m+x);f.type='lowpass';f.frequency.value=520;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+d*.35);g.gain.linearRampToValueAtTime(0,t+d*1.1);o.connect(f);f.connect(g);g.connect(mus);g.connect(musV());o.start(t);o.stop(t+d*1.15)}}
const drum=(t,k,v)=>{if(k==='k'){tone(t,.16,.5*v,110,42,'sine',mus)}else if(k==='s'){noise(t,.13,.22*v,'bandpass',1700,.7,900,mus)}else noise(t,.04,.07*v,'highpass',7000,1,0,mus)};
let mode=null,next=0,bar=0,timer;
const SONGS={
 theme(t,b){const ch=[[38,45,50,53,57],[38,45,50,53,57],[34,46,50,53,58],[36,43,48,52,55]][b%4],B=3.6;pad(t,ch[0],B,.05);pad(t,ch[2],B,.03);[0,2,3,4,3,2].forEach((i,k)=>str(t+k*B/6,ch[i]+(k===3?12:0),.13,{lp:2100}));const mel=[[0,69],[1.2,65],[2.4,64],null,[0,62],[1.8,57],null,null][b%8];if(mel)str(t+mel[0],mel[1],.24,{bend:2,vib:1,lp:3000,wet:.7});return B},
 blues(t,b){const r=[40,40,45,40,47,45,40,47][b%8],B=2.7,e=B/8;for(let i=0;i<8;i++){const w=t+i*e+(i%2?e*.28:0);if(i%2===0)str(w,r+(i%4===2?7:0),.16,{lp:900,br:.35});if(i===2||i===6){drum(w,'s',1);[0,7,16].forEach((x,k)=>str(w+k*.012,r+12+x,.055,{lp:2600,len:1}))}if(i===0||i===5)drum(w,'k',1);drum(w,'h',1)}const L=[0,3,5,6,7,10,12,15];if(b%2===0||Math.random()<.4){let w=t+pick([0,e,2*e]);for(let k=0;k<pick([3,4,5]);k++){str(w,r%12+60+pick(L)-(r%12>6?12:0),.17,{bend:Math.random()<.5?pick([1,2]):0,vib:Math.random()<.4,lp:3400,wet:.5});w+=e*pick([1,1,1.5,2])}}return B},
 lounge(t,b){const ch=[[38,53,57,60,64],[43,53,57,59,64],[36,52,55,59,62],[45,52,55,61,64]][b%4],B=2.9,e=B/8,W_=[0,7,12,10];for(let i=0;i<4;i++)str(t+i*B/4,ch[0]+W_[i]-(i===3&&b%2?1:0),.2,{lp:700,br:.3,len:1});for(let i=0;i<8;i++)drum(t+i*e+(i%2?e*.3:0),'h',i%2?.9:.5);[2.6,6.6].forEach(i=>ch.slice(1).forEach((m,k)=>tone(t+i*e+k*.008,1,.035,440*2**((m-69)/12),440*2**((m-69)/12),'sine',mus,.01)));if(Math.random()<.75){let w=t+pick([0,e,2*e]);for(let k=0;k<pick([2,3,5]);k++){const f=440*2**((pick(ch.slice(1))+12-69)/12);tone(w,.7,.06,f,f,'triangle',mus,.01);w+=e*pick([1,1.3,2])}}return B},
 lull(t,b){const ch=[[45,52,57,60,64],[41,48,53,57,60],[43,50,55,59,62],[40,47,52,55,59]][b%4],B=4.4;[0,1,2,3,4,3,2,1].forEach((i,k)=>str(t+k*B/8,ch[i],.13,{lp:1900}));pad(t,ch[0]-0,B,.022);if(b%2)str(t+B*.25,ch[pick([2,3,4])]+12,.18,{bend:1,vib:1,wet:.8});return B},
 fight(t,b){const r=[38,38,41,36][b>>1&3],B=1.9,e=B/8;for(let i=0;i<8;i++){const w=t+i*e;if([0,3,4,6].includes(i))drum(w,'k',1.3);if(i%4===2)drum(w,'s',1.4);str(w,r+(i%3===2?12:0),.15,{lp:800,br:.4,len:1})}pad(t,r+12,B,.03);if(b%2)str(t+e*2,r+24+pick([0,3,5,7]),.18,{bend:1,lp:3000,wet:.6});return B}};
export function music(m){if(m===mode)return;mode=m;bar=0;if(!c)return;next=c.currentTime+.5;clearInterval(timer);if(m)timer=setInterval(()=>{if(c.state!=='running')return;if(next<c.currentTime)next=c.currentTime+.05;while(next<c.currentTime+.7){next+=SONGS[mode](next,bar++)}},220)}
export const curMusic=()=>mode;
export const kickMusic=()=>{const m=mode;mode=null;music(m)};
export const hum=()=>{if(c&&c.state==='running'){const t=c.currentTime;noise(t,.25,.12,'bandpass',1800,.6,900,mus,.03);tone(t+.05,.06,.05,700,500,'square',mus)}};

// the world goes underwater while you are dying
export function muffle(on){if(!c)return;const t=c.currentTime;muf.frequency.cancelScheduledValues(t);muf.frequency.setValueAtTime(Math.max(200,muf.frequency.value),t);muf.frequency.exponentialRampToValueAtTime(on?260:20000,t+(on?.16:1.6))}
export function ring(){if(!c||c.state!=='running')return;const t=c.currentTime;for(const[f,v]of[[3140,.05],[3155,.04],[6260,.012]]){const o=c.createOscillator(),g=c.createGain();o.frequency.value=f;g.gain.setValueAtTime(1e-4,t);g.gain.linearRampToValueAtTime(v*vol.sfx,t+.05);g.gain.exponentialRampToValueAtTime(1e-4,t+4.2);o.connect(g);g.connect(master);o.start(t);o.stop(t+4.3)}
  for(const[a,v]of[[.25,1],[.5,.7],[1.35,.85],[1.62,.6],[2.75,.6],[3.05,.4],[4.5,.35]]){const o=c.createOscillator(),g=c.createGain();o.frequency.setValueAtTime(64,t+a);o.frequency.exponentialRampToValueAtTime(34,t+a+.16);env(g,t+a,.008,.2,v*.7*vol.sfx);o.connect(g);g.connect(master);o.start(t+a);o.stop(t+a+.3)}}
// A wordless voice: one pitched source through three moving resonances, following the mouth track.
let vs=null;export function hushVoice(){if(!vs||!c)return;const t=c.currentTime;vs.g.gain.cancelScheduledValues(t);vs.g.gain.setTargetAtTime(0,t,.03);const o=vs.o;setTimeout(()=>{try{o.forEach(x=>x.stop())}catch{}},200);vs=null}
export function voice(L,{f=120,v=1,d=0,pan=0,radio=false,k=1,mood='calm'}={}){hushVoice();if(!c||c.state!=='running'||d>16||!vol.vox)return;const t=c.currentTime+.01,out=c.createGain(),src=c.createGain(),o=c.createOscillator(),n=c.createBufferSource(),ng=c.createGain(),nf=c.createBiquadFilter(),p=c.createStereoPanner?c.createStereoPanner():c.createGain();
  o.type='sawtooth';n.buffer=nb;n.loop=true;nf.type='bandpass';nf.frequency.value=4600;nf.Q.value=.8;ng.gain.value=0;src.gain.value=0;const br=c.createGain();br.gain.value=.05;o.connect(src);n.connect(br);br.connect(src);n.connect(nf);nf.connect(ng);const F=[[600,7,1],[1400,9,.55],[2700*k,9,.2]].map(([fr,q,g])=>{const b=c.createBiquadFilter(),a=c.createGain();b.type='bandpass';b.frequency.value=fr;b.Q.value=q;a.gain.value=g;src.connect(b);b.connect(a);a.connect(out);return b});const bass=c.createBiquadFilter(),bg=c.createGain();bass.type='lowpass';bass.frequency.value=f*2.2;bg.gain.value=.16;src.connect(bass);bass.connect(bg);bg.connect(out);ng.connect(out);
  let e=out;if(radio){const h=c.createBiquadFilter(),l=c.createBiquadFilter();h.type='highpass';h.frequency.value=420;l.type='lowpass';l.frequency.value=2600;out.connect(h);h.connect(l);e=l}
  out.gain.value=2.4*v/(1+Math.max(0,d-1.5)*.35);if(p.pan)p.pan.value=clamp(pan,-1,1);e.connect(p);p.connect(vox);const w=c.createGain();w.gain.value=.1;p.connect(w);w.connect(verb);
  const lift={warm:1.05,angry:1.08,worry:1.09,sad:.93,hard:.96}[mood]||1,rng={warm:.2,angry:.24,worry:.2,sad:.07,hard:.06}[mood]||.13;let st=0;const T=L.end;o.frequency.setValueAtTime(f*lift,t);let i=0;
  for(const q of L){const a=t+q.t,z=a+q.d,K=q.k;if(q.gap){src.gain.setTargetAtTime(0,a,.03);st=q.t+q.d;continue}
    const nx=L.slice(i,i+40).findIndex(x=>x.gap===2),rem=nx<0?1:clamp(nx/22),pit=f*lift*(1+rng*(.55*rem-.45*(1-rem))+(Math.random()-.5)*rng*.8);
    if(q.vow){o.frequency.setTargetAtTime(pit,a,.035);F[0].frequency.setTargetAtTime(K[3]*k,a,.018);F[1].frequency.setTargetAtTime(K[4]*k,a,.018);src.gain.setTargetAtTime(.5+Math.random()*.14,a,.014)}
    else if(/[sfhtckxz]/.test(q.c)){src.gain.setTargetAtTime(.02,a,.008);nf.frequency.setValueAtTime(q.c==='s'||q.c==='z'?5600:q.c==='h'?1500:3400,a);ng.gain.setTargetAtTime(q.c==='s'?.05:.035,a,.006);ng.gain.setTargetAtTime(0,z,.012)}
    else if(/[mnlrwgvj]/.test(q.c)){F[0].frequency.setTargetAtTime(290*k,a,.012);src.gain.setTargetAtTime(.24,a,.01)}else src.gain.setTargetAtTime(.03,a,.006);i++}
  src.gain.setTargetAtTime(0,t+T-.08,.03);o.start(t);n.start(t,Math.random());o.stop(t+T+.4);n.stop(t+T+.4);vs={g:out,o:[o,n]}}
