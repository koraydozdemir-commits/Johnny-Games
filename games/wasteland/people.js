// The people director: who they look at, how they hold themselves, what they notice and what they remember.
import {V,G,camera,rnd,pick,clamp} from './engine.js';
import * as AU from './audio.js';
let X;const has=a=>a&&a.play&&a.root;
// voice pitch and size, resting mood, resting habits
export const WHO={
 nora:{g:'f',f:196,k:1.12,mood:'calm',idle:['idle_neutral_01','idle_touch_face_01','idle_look_around_01','gestic_thoughtful_01']},
 trader:{g:'m',f:116,mood:'warm',idle:['work_table','work_table','idle_neutral_01','idle_look_around_01']},
 ward1:{g:'m',f:102,mood:'hard',idle:['idle_look_around_01']},
 capt:{g:'f',f:180,k:1.08,mood:'hard',idle:['documents_note','idle_neutral_01','gestic_thoughtful_01']},
 comm:{g:'m',f:94,k:.95,mood:'calm',idle:['gestic_thoughtful_01','idle_neutral_01','idle_touch_face_01']},
 sal:{g:'m',f:126,mood:'warm',idle:['idle_neutral_01','documents_note','idle_touch_face_01','idle_look_around_01']},
 vera:{g:'f',f:188,k:1.1,mood:'warm',idle:['work_table','work_table','idle_neutral_01','gestic_thoughtful_01']},
 dot:{g:'f',f:216,k:1.14,mood:'warm',idle:['work_table','idle_look_around_01','idle_touch_face_01']},
 voss:{g:'f',f:168,k:1.06,mood:'hard',idle:['gestic_thoughtful_01','idle_neutral_01']},
 lena:{g:'f',f:172,k:1.06,mood:'calm',idle:['idle_look_around_01','idle_neutral_01','idle_touch_face_01']},
 kais:{g:'m',f:86,k:.92,mood:'hard',idle:['idle_neutral_01','gestic_thoughtful_01']},
 john:{g:'m',f:112,k:.98,radio:true},bigj:{g:'m',f:112,k:.98,radio:true}};
const GEST={calm:['talk_neutral_01','talk_neutral_02','talk_relaxed_01','talk_cool'],warm:['talk_relaxed_01','talk_neutral_02','talk_cool','talk_neutral_01'],worry:['talk_nervous_01','talk_neutral_01'],sad:['talk_sad_01','talk_nervous_01'],angry:['talk_angry_01','talk_neutral_01'],hard:['talk_neutral_01','talk_neutral_02']};
const clip=(g,n)=>{if(g==='m'){if(n==='talk_neutral_02')n='talk_neutral_01';if(n==='talk_angry_01')n='talk_excited_01'}return g+'_'+(/^talk/.test(n)?'gestic_'+n:n)};
export function moodOf(k,t){const base=WHO[k]?.mood||'calm';if(/\b(dead|died|killed|bodies|buried|grave|lost|miss the|gone\b|cold|sorry)/i.test(t))return base==='hard'?'hard':'sad';if(/\b(rape|enslave|cages|afraid|careful|don’t let|don't tell|run\b|warn)/i.test(t))return'worry';if(/!|\b(never|get out|damn|liar|dare|touch that)\b/i.test(t)&&base!=='warm')return'angry';if(/\b(welcome|on the house|cheers|thank|coffee|friend|smile|lovel|good to|glad)/i.test(t))return'warm';return base}
// what they say without being asked. Each fires on its own condition, once in a while.
export const HELLO={
 nora:[['You’re back. Good.','There you are.','Still in one piece, then.'],'You’re bleeding on your shoes. Sit down before you fall down.'],
 trader:[['There’s my best customer.','Pot’s on. Don’t ask what’s in it.','Mind the floor, I just swept it.'],'Good grief. Napkins are there. Take the lot.'],
 ward1:[['Road’s quiet.','Keep it moving.'],'You’re hurt. Get off my road before you die on it.'],
 capt:[['Secretary.','Make it quick, I’ve a wall to hold.','Still breathing. That puts you ahead of most.'],'Medic’s tent is behind you. That was not a suggestion.'],
 comm:[['Ah. The signature walks in.','You look tired. Good. So does everyone who’s doing something.'],'Somebody find our Secretary a bandage and a form. In that order.'],
 sal:[['Hey, big spender.','You again! My luck’s turning.','Lookin’ sharp. Lookin’ alive, anyway.'],'Whoa, whoa. Who did that to you? No, don’t tell me.'],
 vera:[['The usual? You don’t have a usual. Let’s fix that.','Your stool’s free.','He’s been asking about you.'],'Honey, you’re leaking on my bar.'],
 dot:[['Back again! They all come back.','Sit down, love. Boots off the stool.','See any lights last night?'],'Oh, love. Look at the state of you.'],
 lena:[['Heads down.','You’re back. Were you followed?','Kettle’s on. Quietly.'],'Get in. Now. You’re leaving a trail.'],kais:[['Secretary.','You take the steps like a person with something to say.'],'You’re bleeding on my steps. I like it.'],
 voss:[['Secretary.'],'You came down here like that? You always were stubborn.']};
export const GUN={
 nora:['Hey. Point that at someone who’s earned it.','I mean it. Down.'],trader:['Easy! It’s only coffee!','I’m putting my hands on the counter, all right? Nice and slow.'],ward1:['Lower it. I won’t ask again.','Three rifles on you right now. Think.'],capt:['Lower your weapon. That’s an order, and I’m the only one here who gives them.','You want to die on my dam? Keep that up.'],
 comm:['How very old-fashioned of you.','Put it away. We have a queue for that.'],sal:['Whoa! Hey! I got a kid! I don’t, but I could!','Not the face. Anything but the face.'],vera:['He’s watching, you know. He’s always watching.','Put it down, honey. The last fella’s still in the carpet.'],dot:['I’ve been abducted twice, love. You’ll have to do better.','Now that’s just rude.'],lena:['There are people behind me who’ve had enough of that.','I said put it down.'],kais:['Iron. How ordinary.','You’d be dead before the noise got back to you.'],voss:['Go on, then. You’d still have to live with the paperwork.','You signed the order for that sidearm. I remember the meeting.']};
const AFTER={nora:'Next time you talk to me, keep it in your belt. ',trader:'No pointing it this time, yeah? ',ward1:'Hands where I can see them. ',capt:'I haven’t forgotten where you pointed that. ',comm:'Unarmed today? Lovely. ',sal:'You gonna wave that thing at me again? ',vera:'Behaving ourselves tonight? ',dot:'No guns at the counter, love, I told you. ',lena:'You pointed that at my door. ',kais:'No iron in your hand this time. ',voss:'You aimed that at me. I respect it. '};
export const DIED={nora:'I dragged you in by your collar. Don’t make me do it twice.',trader:'Nora said you were dead. I’d already drunk your coffee.',capt:'My people carried you in. You owe four of them a drink.',comm:'You were listed as deceased for three hours. The form was half done.',sal:'You were dead! I sold your hat! I’ll, uh, get it back.',vera:'Two of the robots brought you in. They were almost gentle.',dot:'Found you by the road, love. Thought you were a coyote.',lena:'Two of mine carried you in. They’d been free for an hour, and they went back for you.',ward1:'We nearly buried you. Somebody had already dug the hole.'};
const M=()=>{const s=X.S();return s.mem||(s.mem={met:{},gun:{},seen:{}})};
export const NM={nora:'Nora:',trader:'Eli:',ward1:'Warden:',capt:'Captain Marlow:',comm:'Commissioner Hale:',sal:'Sal:',vera:'Vera:',dot:'Dot:',voss:'Voss:',lena:'Lena:',kais:'The Kaisar:'};
export function init(x){X=x}
// ---------- speaking
export function speak(a,k,t,o={}){if(!a)return 0;const w=WHO[k]||o.w||{g:'m',f:118},mood=o.mood||moodOf(k,t),pl=t.replace(/<[^>]+>/g,'');let L;if(a.face){L=a.face.speak(pl);a.face.mood=mood}else L=TR(pl);const d=a.pos.distanceTo(camera.position),dx=a.pos.x-camera.position.x,dz=a.pos.z-camera.position.z,r=Math.hypot(dx,dz)||1,rt=V(1,0,0).applyQuaternion(camera.quaternion);
  AU.voice(L,{f:w.f*(o.fv||1),k:w.k||1,radio:w.radio,mood,d,pan:r<1?0:(dx*rt.x+dz*rt.z)/r*.6});a.say={end:L.end,t:0,g:0,mood,w};if(has(a)&&w.g&&!a.kneel){const wave=o.wave;a.say.g=wave?2.6:rnd(2.4,3.8);a.play(wave?w.g+'_wave_01':clip(w.g,pick(GEST[mood]||GEST.calm)),{fade:.32})}return L.end}
import {track as TR} from './face.js';
export function hush(a){AU.hushVoice();if(a?.face){a.face.hush()}if(a)a.say=null}
const rest=(a,w,quiet)=>a.play(clip(w.g,quiet?'gestic_listen_neutral_01':pick(w.idle||['idle_neutral_01'])),{fade:.45});
// an actor's line spoken aloud in the world, no dialogue box
export function call(k,t,o={}){const a=X.actors[k];if(!has(a))return;X.sub(NM[k]||'',t,Math.max(2600,t.length*62));speak(a,k,t,o);M().last=k}
let quiet=6,gt=0,clock=0;
export function prefix(k){const m=M(),key={eli:'trader',ward:'ward1'}[k]||k;let p='';if(m.gun[key]===1){m.gun[key]=2;p=AFTER[key]||''}m.met[key]=(m.met[key]||0)+1;return p}
export function wakeLine(k){const m=M(),a=X.actors[k];if(!a||!DIED[k])return;(m.dead=m.dead||{})[k]=1;a.near_=true;if(typeof m.dn!=='object')m.dn={};const n=m.dn[k]=(m.dn[k]||0)+1;const t=n===1?DIED[k]:pick(AGAIN[k].filter(x=>x!==a.lt));a.lt=t;call(k,t,{mood:k==='capt'?'hard':'worry'})}
export const AGAIN={nora:['Again? You’re heavier than you look, you know that?','I’ve started leaving a blanket out for you.','Whoever’s doing this to you, do it back.'],capt:['Again, Secretary. My medic has a tally going.','Up. You’re blocking a stretcher.'],sal:['Hey, look who lives! Somebody owes me ten chips!','You gotta stop doing this to me.'],lena:['Again. Drink this. Don’t smell it first.','You keep dying on that road. Try the south side.'],dot:['There you are. I kept your seat.','You’re going to run out of these, love.']};
export function died(){const m=M();m.dead={}}
export function tick(dt,P,mode,fight,tk){clock+=dt;quiet-=dt;const S=X.S(),m=M(),eye=P.eye;let aimed=null;
  if(mode==='play'&&P.aim>.55){camera.getWorldDirection(dir);let b=.985;for(const k in X.actors){const a=X.actors[k];if(!has(a)||!WHO[k])continue;const v=V(a.pos.x,a.pos.y+1.35,a.pos.z).sub(eye),L=v.length();if(L>9)continue;const q=v.dot(dir)/L;if(q>b-.03/Math.max(1,L)){b=q;aimed=k}}}
  gt=aimed?gt+dt:0;
  for(const k in X.actors){const a=X.actors[k];if(!a)continue;const w=WHO[k];if(a.say){a.say.t+=dt;a.say.g-=dt;if(a.say.t>=a.say.end){const s=a.say;a.say=null;a.hb=rnd(5,9);if(has(a)&&s.w.g&&!a.kneel){rest(a,s.w,tk?.a===a);if(a.face&&tk?.a!==a)a.face.mood=w?.mood||'calm'}}else if(a.say.g<=0&&!a.kneel&&has(a)&&a.say.w.g&&a.say.end-a.say.t>1.1){a.say.g=rnd(2.6,4.4);a.play(clip(a.say.w.g,pick(GEST[a.say.mood]||GEST.calm)),{fade:.4})}}
    if(!has(a)||!w)continue;const d=a.pos.distanceTo(P.pos),inT=tk?.a===a;
    if(a.face){a.face.look=!P.dead&&(inT||d<6.5||a.say)?eye:k==='nora'&&d<30&&S.main===0?eye:null}
    if(inT||a.say||a.wary>0){if(a.wary>0)a.wary-=dt;if(a.wary<=0&&a.wary!==undefined){a.wary=undefined;if(!a.say){a.face&&(a.face.mood=w.mood);rest(a,w)}}a.was=d;continue}
    if(!a.gun&&d<34&&(a.hb=(a.hb??rnd(3,9))-dt)<0){a.hb=rnd(7,15);rest(a,w)}
    // walking up to them
    const near=d<4.6;if(near&&!a.near_&&mode==='play'&&!fight&&quiet<0&&P.aim<.4&&!P.dead){const L=HELLO[k],dd=m.dead&&!m.dead[k]&&DIED[k]&&m.dead;let t='';if(S.hp<34&&L)t=L[1];else if(dd&&S.reg===m.deadR){t=DIED[k];dd[k]=1}else if(L&&m.met[k]&&clock-(a.hi??-99)>70)t=pick(L[0].filter(x=>x!==a.lt));if(t){a.hi=clock;a.lt=t;quiet=9;call(k,t,S.hp<34?{mood:'worry'}:{})}}
    a.near_=d<(a.near_?9:4.6)}
  if(aimed&&gt>.45&&!fight){const a=X.actors[aimed];if(!(a.gc>clock)){const n=m.gun[aimed]===undefined||a.g1===undefined?0:1,L=GUN[aimed];a.g1=1;a.gc=clock+7;m.gun[aimed]=1;a.wary=7;if(L)call(aimed,L[n],{mood:aimed==='voss'||aimed==='comm'?'hard':/ward|capt/.test(aimed)?'angry':'worry'});if(a.say)a.say.g=99;a.play(clip(WHO[aimed].g,aimed==='voss'||aimed==='comm'?'idle_neutral_01':'idle_nervous_01'),{fade:.2})}}}
const dir=V();
// ---------- passers-by: the crowd on the Strip and in the casino
const CV={gent:['m',108],vest:['m',124],denim:['m',114],elder:['m',92],lady:['f',192],coat:['f',204],scarf:['f',182]};
export function local(c,t){const[g,f]=CV[c.who]||['m',115];speak(c.h,'',t,{w:{g,f:f*(c.fv||(c.fv=rnd(.92,1.08))),k:g==='f'?1.1:1},mood:moodOf('',t)});c.h.say=null}
const CHAT=['He said it to my face and he never blinked.','And then the whole wall came down on top of it.','No. No, that isn’t what she told me.','You can’t eat a flag, can you?','I’d go back if there was anywhere to go back to.'];
export function crowd(c,i,dt,P,eye,d){const f=c.h.face;if(!f)return;if(d>13){f.look=null;return}
  if(f.talking&&c.chatT>0){c.chatT-=dt;f.look=eye;return}
  if(c.mate&&!c.fear){f.look=c.mate.eyeP||(c.mate.eyeP=V());const h=c.h.pos;(c.eyeP||(c.eyeP=V())).set(h.x,h.y+1.6,h.z);if(c.lead!==undefined){if(!f.talking&&!c.mate.h.face?.talking){c.gapT=(c.gapT??0)-dt;if(c.gapT<0){c.gapT=rnd(.4,1.2);c.turn=!c.turn;const s=c.turn?c:c.mate;s.h.face?.speak(pick(CHAT));s.h.play(pick(s.a.talk));const l=s===c?c.mate:c;l.h.play(s===c&&CV[l.who]?CV[l.who][0]+'_gestic_listen_neutral_01':l.a.idle[0])}}}
    if(d<1.9)f.look=eye;return}
  f.look=c.fear?null:d<(c.look?5:3.6)?eye:null;c.look=!!f.look;f.mood=c.fear?'worry':c.md||(c.md=pick(['calm','calm','warm','hard','sad']))}
