// DOM interface: HUD, handheld device, loot, trade, dialogue, build bar, menus.
export const $=s=>document.querySelector(s), el=(t,c,h)=>{const e=document.createElement(t);if(c)e.className=c;if(h!=null)e.innerHTML=h;return e};
export const show=(id,on=true)=>{const e=$('#'+id);if(e)e.hidden=!on};
export const vis=id=>!$('#'+id).hidden;
let nt=0;export function note(t,k=''){const b=$('#notes'),e=el('div','note '+k,t);b.append(e);while(b.children.length>4)b.firstChild.remove();setTimeout(()=>e.classList.add('out'),2600);setTimeout(()=>e.remove(),3100)}
let st;export function sub(who,t,ms=4200){const e=$('#subs');e.innerHTML=(who?`<b>${who}</b> `:'')+t;e.hidden=false;clearTimeout(st);st=setTimeout(()=>e.hidden=true,ms)}
let bt;export function banner(a,b=''){const e=$('#banner');e.innerHTML=`<i>${a}</i><span>${b}</span>`;e.hidden=false;e.style.animation='none';e.offsetWidth;e.style.animation='';clearTimeout(bt);bt=setTimeout(()=>e.hidden=true,4300)}
