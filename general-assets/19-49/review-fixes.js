/* Pixel-conserving hair reconstruction and press/hold original comparison. */
(function(root){
'use strict';
function reconstructHairPixel(original,background,matte,backgroundOpacity=1){
 const opacity=Math.max(0,Math.min(1,backgroundOpacity));
 // The skin patch is feathered, so its RGB is not the background actually
 // displayed. Reconstruct against skin OVER the original, including its alpha.
 const displayedBackground=[0,1,2].map(c=>Math.round(opacity*background[c]+(1-opacity)*original[c]));
 // Resolve coverage at photo resolution. A coarse model mask gives
 // skin between hairs the same opacity as the neighboring strands.
 const luminance=c=>.299*c[0]+.587*c[1]+.114*c[2];
 const skinLight=luminance(displayedBackground);
 const darkness=Math.max(0,skinLight-luminance(original));
 const coverage=darkness/Math.max(24,skinLight*.78);
 let alpha=Math.min(1,coverage);
 for(let c=0;c<3;c++){
  const i=original[c]/255,b=displayedBackground[c]/255;
  if(i<b&&b>0)alpha=Math.max(alpha,(b-i)/b);
  if(i>b&&b<1)alpha=Math.max(alpha,(i-b)/(1-b));
 }
 // Quantize alpha upwards so reconstructed foreground stays in RGB gamut.
 const aByte=Math.min(255,Math.ceil(alpha*255)),a=aByte/255;
 if(!a)return [0,0,0,0];
 return [0,1,2].map(c=>Math.round(Math.max(0,Math.min(255,(original[c]-(1-a)*displayedBackground[c])/a)))).concat(aByte);
}
root.suriReconstructHairPixel=reconstructHairPixel;
if(typeof module!=='undefined')module.exports={reconstructHairPixel};
if(typeof document==='undefined')return;
const stage=document.getElementById('stage'),photo=document.getElementById('photo');
const original=document.createElement('canvas'),view=document.createElement('canvas'),button=document.createElement('button');
view.id='originalViewport19';view.setAttribute('aria-hidden','true');
button.id='originalCompare19';button.type='button';
button.title='누르고 있는 동안 원본 보기';
button.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M15 5h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4z" fill="currentColor" opacity=".35" stroke="none"/><path d="M9 5H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h4m6-14h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4"/><path d="M12 2v20" stroke-dasharray="2 2" stroke-linecap="round"/></svg>';
button.disabled=true;button.setAttribute('aria-label','누르고 있는 동안 원본 보기');button.setAttribute('aria-pressed','false');
const controls=document.createElement('div');
controls.id='photoHistoryControls';
controls.append(document.getElementById('globalUndoV185'),document.getElementById('globalRedo'),button);
stage.append(view,controls);
for(const event of ['pointerdown','pointermove','pointerup','pointercancel']){
 controls.addEventListener(event,e=>e.stopPropagation());
}
const sheet=document.getElementById('sheet');
function positionOriginalButton(){
 const stageRect=stage.getBoundingClientRect();
 const sheetRect=sheet.getBoundingClientRect();
 const visible=sheetRect.height>0&&getComputedStyle(sheet).visibility!=='hidden';
 const panelTop=visible?Math.min(stageRect.bottom,sheetRect.top):stageRect.bottom;
 controls.style.bottom=Math.max(10,stageRect.bottom-panelTop+4)+'px';
}
const panelObserver=new ResizeObserver(positionOriginalButton);
panelObserver.observe(stage);
panelObserver.observe(sheet);
new MutationObserver(positionOriginalButton).observe(sheet,{attributes:true,attributeFilter:['class','style']});
window.addEventListener('resize',positionOriginalButton);
positionOriginalButton();
let active=false,frame=0;
function stop(){active=false;cancelAnimationFrame(frame);document.body.classList.remove('original-comparison19');button.setAttribute('aria-pressed','false');}
root.suriCaptureOriginalPhoto=function(image){stop();original.width=image.naturalWidth;original.height=image.naturalHeight;original.getContext('2d').drawImage(image,0,0);button.disabled=false;};
function draw(){
 if(!active)return;
 const w=stage.clientWidth,h=stage.clientHeight,d=window.devicePixelRatio||1;
 if(view.width!==Math.round(w*d)||view.height!==Math.round(h*d)){view.width=Math.round(w*d);view.height=Math.round(h*d);}
 const ctx=view.getContext('2d'),sr=stage.getBoundingClientRect(),pr=photo.getBoundingClientRect();
 ctx.setTransform(d,0,0,d,0,0);ctx.clearRect(0,0,w,h);ctx.imageSmoothingQuality='high';
 ctx.drawImage(original,pr.left-sr.left-stage.clientLeft,pr.top-sr.top-stage.clientTop,pr.width,pr.height);
 frame=requestAnimationFrame(draw);
}
function start(e){if(button.disabled)return;e.preventDefault();e.stopImmediatePropagation();active=true;button.setAttribute('aria-pressed','true');document.body.classList.add('original-comparison19');draw();}
button.addEventListener('pointerdown',e=>{start(e);try{button.setPointerCapture(e.pointerId)}catch(_){}},true);
for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{e.preventDefault();e.stopImmediatePropagation();stop();},true);
button.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();});
button.addEventListener('keydown',e=>{if((e.key===' '||e.key==='Enter')&&!e.repeat)start(e);});
button.addEventListener('keyup',stop);button.addEventListener('blur',stop);window.addEventListener('blur',stop);
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
})(typeof window!=='undefined'?window:globalThis);
