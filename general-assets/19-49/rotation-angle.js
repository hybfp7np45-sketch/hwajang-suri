/* Absolute angle readout, paired with the lower rotation handle. */
(()=>{
'use strict';
const label=document.createElement('div');label.id='suriRotationLens';label.setAttribute('aria-label','회전 각도');const number=document.createElement('output');label.append(number);document.body.appendChild(label);
let active=null,frame=0;
function angle(value){let a=((value+180)%360+360)%360-180;a=Math.round(a*10)/10;return Object.is(a,-0)?0:a;}
function draw(){frame=0;if(!active)return;const a=angle(+active.dataset.rot||0);number.value=(a>0?'+':'')+a.toFixed(1)+'°';let anchor=active.querySelector('.rotation-angle-anchor');if(!anchor){anchor=document.createElement('span');anchor.className='rotation-angle-anchor';anchor.style.cssText='position:absolute;left:calc(50% - 8px);top:-34px;width:16px;height:16px;visibility:hidden;pointer-events:none';active.appendChild(anchor);}const r=anchor.getBoundingClientRect();label.style.left=Math.max(28,Math.min(innerWidth-28,r.left+r.width/2))+'px';label.style.top=Math.max(16,r.top+r.height/2)+'px';label.style.display='block';}
function hide(){active=null;if(frame)cancelAnimationFrame(frame);frame=0;label.style.display='none';}
window.suriRotationLens={show(el){active=el;if(!frame)frame=requestAnimationFrame(draw);},hide,angle};
window.addEventListener('blur',hide);document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});document.addEventListener('lostpointercapture',hide);document.addEventListener('pointerup',hide);document.addEventListener('pointercancel',hide);
})();
