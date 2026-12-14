/* Automatic, browser-local existing-hair group. Imported designs stay independent. */
(()=>{
'use strict';
const photo=document.getElementById('photo'),world=document.getElementById('world'),stage=document.getElementById('stage'),hair=document.getElementById('existingBrow');
const skin=document.createElement('canvas');skin.id='automaticSkin';world.insertBefore(skin,hair);
const notice=document.createElement('div');notice.id='automaticStatus';notice.setAttribute('role','status');document.body.appendChild(notice);
const retry=document.createElement('button');retry.textContent='자동 분리 다시 시도';retry.hidden=true;notice.appendChild(retry);
const label=document.createElement('span');notice.prepend(label);
let offsetX=0,offsetY=0,detached=false;
let epoch=0,patches=[],undo=[],phase='empty',sessionPromise=null,jobQueue=Promise.resolve();
const separate=document.createElement('button');separate.id='separateExistingBrow';separate.type='button';separate.className='guide-toggle';separate.textContent='기존 눈썹 분리';separate.disabled=true;notice.appendChild(separate);
const combo=document.createElement('button');
combo.id='comboMode';combo.type='button';combo.className='guide-toggle';
function setCombo(active){
 combo.setAttribute('aria-pressed',String(active));
 combo.textContent=active?'콤보 ON':'콤보 OFF';
}
setCombo(false);
combo.onclick=()=>setCombo(combo.getAttribute('aria-pressed')!=='true');
document.getElementById('browPlacementControl').after(combo);
let separationId=0,serial=0;
const savedPatches=new Map();
function restoreHistory(id){
 const saved=savedPatches.get(id);patches=saved?.patches||[];
 patches.forEach((p,i)=>{p.remaining=saved.remaining[i].slice();rebuild(p)});undo=[];separationId=id;detached=!!id;phase=id?'ready':'empty';separate.disabled=!!id||!photo.naturalWidth;
 draw();report(id?'기존 눈썹 분리 완료':'기존 눈썹 분리 전');
}
let detectorPromise=null;
const detectOnCPU=async function(image){
 if(!detectorPromise)detectorPromise=(async()=>{
  const {FaceLandmarker,FilesetResolver}=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/vision_bundle.mjs');
  const files=await FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.18/wasm');
  return FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',delegate:'CPU'},runningMode:'IMAGE',numFaces:1,minFaceDetectionConfidence:.5,minFacePresenceConfidence:.5,outputFaceBlendshapes:false,outputFacialTransformationMatrixes:false});
 })().catch(e=>{detectorPromise=null;throw e});
 const detector=await detectorPromise;const pixels=image.getContext('2d').getImageData(0,0,image.width,image.height);return detector.detect(pixels).faceLandmarks?.[0]||null;
};
// Keep the proven 18.8 FaceMesh path on phones with WebGL.
const probe=document.createElement('canvas');const gl=probe.getContext('webgl2')||probe.getContext('webgl');if(!gl)window.suriDetectFaceCPU=detectOnCPU;else gl.getExtension('WEBGL_lose_context')?.loseContext();
const pause=()=>new Promise(r=>setTimeout(r,0));
function report(message){label.textContent=message;document.querySelectorAll('#hairMoveControls button').forEach(b=>{b.disabled=phase!=='ready';});const busy=!['empty','ready','error'].includes(phase);notice.classList.toggle('is-processing',busy);notice.setAttribute('aria-busy',String(busy));}
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function layout(){return {x:parseFloat(photo.style.left)||0,y:parseFloat(photo.style.top)||0,w:parseFloat(photo.style.width)||stage.clientWidth,h:parseFloat(photo.style.height)||stage.clientHeight};}
function paintSkin(ctx,x=0,y=0,z=1){const f=layout(),sx=f.w/photo.naturalWidth,sy=f.h/photo.naturalHeight;for(const p of patches){if(p.skin)ctx.drawImage(p.skin,x+(f.x+p.context.x*sx)*z,y+(f.y+p.context.y*sy)*z,p.context.w*sx*z,p.context.h*sy*z);/* 지운 자리를 피부로 정리한 결과(있을 때만) */if(p.heal)ctx.drawImage(p.heal,x+(f.x+p.context.x*sx)*z,y+(f.y+p.context.y*sy)*z,p.context.w*sx*z,p.context.h*sy*z);}}
function paintHair(ctx,x=0,y=0,z=1){if(detached)return;const f=layout(),sx=f.w/photo.naturalWidth,sy=f.h/photo.naturalHeight;for(const p of patches)ctx.drawImage(p.layer,x+(f.x+(p.rect.x+offsetX)*sx)*z,y+(f.y+(p.rect.y+offsetY)*sy)*z,p.rect.w*sx*z,p.rect.h*sy*z);}
function draw(){hair.style.setProperty('display','block','important');hair.style.setProperty('z-index','2147481000','important');if(world.lastElementChild!==hair)world.appendChild(hair);for(const c of [skin,hair]){const d=window.devicePixelRatio||1,w=stage.clientWidth,h=stage.clientHeight;if(c.width!==Math.round(w*d)||c.height!==Math.round(h*d)){c.width=Math.round(w*d);c.height=Math.round(h*d);}c.style.width=w+'px';c.style.height=h+'px';const cx=c.getContext('2d');cx.setTransform(d,0,0,d,0,0);cx.clearRect(0,0,w,h);if(c===skin)paintSkin(cx);else paintHair(cx);}}
function rebuild(p){const out=new Uint8ClampedArray(p.rgba);for(let i=0;i<p.remaining.length;i++)out[i*4+3]=Math.round(out[i*4+3]*p.remaining[i]);p.layer.getContext('2d').putImageData(new ImageData(out,p.w,p.h),0,0);}
// The visible existing brows are ordinary DOM layers after separation. Keep their
// displayed PNG and recoloring source in sync; imported design layers are excluded.
// With no edited layer or design, show the original photo directly to avoid
// independently resampling the skin and translucent hairs at display scale.
function refreshOriginal(){
 const layers=[...world.querySelectorAll('.brow')];
 const pristine=detached&&layers.length===patches.length&&layers.every(el=>{
  const im=el.querySelector('img'),patch=patches.find(p=>p.initialSrc===el.dataset.src);
  return patch&&im?.getAttribute('src')===patch.initialSrc&&!el.dataset.color&&Number(el.dataset.intensity)===100&&!el.querySelector('canvas')&&el.dataset.flip==='0'&&el.dataset.rot==='0'&&el.style.left===patch.left&&el.style.top===patch.top&&el.style.width===patch.width&&el.style.height===patch.height;
 });
 world.classList.toggle('original-hair-preview',pristine);
}
new MutationObserver(records=>{if(records.some(r=>r.target!==world))refreshOriginal();}).observe(world,{subtree:true,attributes:true,childList:true,attributeFilter:['src','style','data-color','data-intensity']});
function existingLayers(){return [...world.querySelectorAll('.brow')].filter(el=>/^기존 눈썹 (왼쪽|오른쪽)$/.test(el.dataset.name||''));}
function layerSnapshot(){return existingLayers().map(el=>{const im=el.querySelector('img');return {id:el.dataset.id,src:el.dataset.src,shown:im.getAttribute('src'),original:im.dataset.originalSrc};});}
function restoreLayers(states){for(const state of states||[]){const el=existingLayers().find(el=>el.dataset.id===state.id);if(!el)continue;const im=el.querySelector('img');el.dataset.src=state.src;im.src=state.shown;if(state.original===undefined)delete im.dataset.originalSrc;else im.dataset.originalSrc=state.original;}}
async function cutImage(src,p){
 const image=new Image();image.src=src;await image.decode();
 const c=canvas(image.naturalWidth,image.naturalHeight),ctx=c.getContext('2d');ctx.drawImage(image,0,0);
 const pixels=ctx.getImageData(0,0,c.width,c.height);
 for(let y=0;y<c.height;y++)for(let x=0;x<c.width;x++){
  const px=Math.min(p.w-1,Math.floor((x+.5)*p.w/c.width)),py=Math.min(p.h-1,Math.floor((y+.5)*p.h/c.height));
  if(!p.remaining[py*p.w+px])pixels.data[(y*c.width+x)*4+3]=0;
 }
 ctx.putImageData(pixels,0,0);return c.toDataURL('image/png');
}
async function syncCutLayers(){
 const updates=[];
 for(const el of existingLayers()){
  const index=el.dataset.name==='기존 눈썹 왼쪽'?0:1,p=patches[index],im=el.querySelector('img');if(!p||!im)continue;
  const src=el.dataset.src,shown=im.getAttribute('src');
  const base=await cutImage(src,p),visible=shown===src?base:await cutImage(shown,p);
  // Decode before committing so the display and saved composite use the same pixels.
  const ready=new Image();ready.src=visible;await ready.decode();updates.push({el,im,base,visible});
 }
 for(const {el,im,base,visible} of updates){el.dataset.src=base;im.dataset.originalSrc=base;im.src=visible;}
 await Promise.all(updates.map(({im})=>im.decode()));
}
function undoErase(){if(phase!=='ready'||!undo.length)return false;const last=undo.pop();separationId=last.id;patches.forEach((p,i)=>{p.remaining=last.remaining[i];if(last.heals)p.heal=last.heals[i];rebuild(p)});restoreLayers(last.layers);draw();return true;}
/* v20.14 ── 지운 자리를 '진짜 피부'로 정리한다.
 * 예전에는 눈썹 털로 판정된 좁은 알갱이만 피부로 바뀌어, 털 사이/가장자리의
 * 원본 사진(눈썹)이 그대로 남아 지운 자리가 얼룩처럼 보였다.
 * 이제 브러시로 칠한 자리 전체를 LaMa로 한 번 더 채워 넣어 깨끗한 피부가 된다. */
async function healPainted(painted,st){
 if(!window.suriLamaInpaint||!photo.naturalWidth)return;
 for(let i=0;i<patches.length;i++){
  const p=patches[i],pm=painted[i];if(!pm||!p.context)continue;
  let n=0;for(let k=0;k<pm.length;k++)if(pm[k])n++;
  if(!n)continue;
  const {x,y,w,h}=p.context,r=p.rect;
  const crop=canvas(w,h),cc=crop.getContext('2d',{willReadFrequently:true});
  cc.drawImage(photo,x,y,w,h,0,0,w,h);
  if(p.skin)cc.drawImage(p.skin,0,0);
  if(p.heal)cc.drawImage(p.heal,0,0);
  const hard=new Uint8Array(w*h);
  for(let yy=0;yy<r.h;yy++)for(let xx=0;xx<r.w;xx++){
   const ax=Math.min(p.w-1,Math.floor(xx*p.w/r.w)),ay=Math.min(p.h-1,Math.floor(yy*p.h/r.h));
   if(!pm[ay*p.w+ax])continue;
   const cx=r.x-x+xx,cy=r.y-y+yy;
   if(cx>=0&&cy>=0&&cx<w&&cy<h)hard[cy*w+cx]=1;
  }
  /* 칠한 자리 가장자리의 털까지 덮도록 2px 넓힌다 */
  const dil=new Uint8Array(hard.length),R=2;
  for(let cy=0;cy<h;cy++)for(let cx=0;cx<w;cx++){
   if(!hard[cy*w+cx])continue;
   for(let dy=-R;dy<=R;dy++){const ny=cy+dy;if(ny<0||ny>=h)continue;for(let dx=-R;dx<=R;dx++){const nx=cx+dx;if(nx<0||nx>=w)continue;dil[ny*w+nx]=1;}}
  }
  try{
   if(st)st.textContent='지운 자리 피부 정리 중…';
   const filled=await window.suriLamaInpaint(crop,dil,msg=>{if(st)st.textContent='지운 자리 피부 정리 · '+msg},{separatedHair:true});
   p.heal=blendHeal(filled,dil,cc.getImageData(0,0,w,h).data,w,h);
  }catch(e){console.error(e);}
 }
}
/* 정리한 피부가 주변과 같은 톤이 되도록 평균 색을 살짝 맞추고,
 * 가장자리는 부드럽게 녹여 '네모난 판'이 보이지 않게 한다. */
function blendHeal(filled,hard,ring,w,h){
 const fc=filled.getContext('2d',{willReadFrequently:true});
 const fd=fc.getImageData(0,0,w,h),d=fd.data;
 let ir=0,ig=0,ib=0,in_=0,orr=0,og=0,ob=0,on=0;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x,k=i*4;
  if(hard[i]){if(d[k+3]>240){ir+=d[k];ig+=d[k+1];ib+=d[k+2];in_++;}continue;}
  let near=false;
  for(let dy=-3;dy<=3&&!near;dy++){const yy=y+dy;if(yy<0||yy>=h)continue;for(let dx=-3;dx<=3;dx++){const xx=x+dx;if(xx<0||xx>=w)continue;if(hard[yy*w+xx]){near=true;break;}}}
  if(near&&ring){orr+=ring[k];og+=ring[k+1];ob+=ring[k+2];on++;}
 }
 if(in_>40&&on>40){
  const dr=Math.max(-14,Math.min(14,orr/on-ir/in_)),dg=Math.max(-14,Math.min(14,og/on-ig/in_)),db=Math.max(-14,Math.min(14,ob/on-ib/in_));
  for(let i=0;i<w*h;i++){if(!hard[i])continue;const k=i*4;d[k]=Math.max(0,Math.min(255,d[k]+dr));d[k+1]=Math.max(0,Math.min(255,d[k+1]+dg));d[k+2]=Math.max(0,Math.min(255,d[k+2]+db));}
  fc.putImageData(fd,0,0);
 }
 /* 부드러운 가장자리 */
 const out=canvas(w,h),oc=out.getContext('2d');oc.drawImage(filled,0,0);
 const mk=canvas(w,h),mc=mk.getContext('2d'),im=mc.createImageData(w,h);
 for(let i=0;i<w*h;i++){const k=i*4;im.data[k]=im.data[k+1]=im.data[k+2]=255;im.data[k+3]=hard[i]?255:0;}
 mc.putImageData(im,0,0);
 const bl=canvas(w,h),bc=bl.getContext('2d');
 try{bc.filter='blur(2.2px)'}catch(_){}
 bc.drawImage(mk,0,0);
 oc.globalCompositeOperation='destination-in';oc.drawImage(bl,0,0);oc.globalCompositeOperation='source-over';
 return out;
}
async function erase(mask){const st=document.getElementById('beStatus');if(phase!=='ready'){st.textContent='자동 눈썹 분리가 끝난 뒤 지울 수 있어요.';return;}
 const md=mask.getContext('2d').getImageData(0,0,mask.width,mask.height).data,f=layout(),sx=f.w/photo.naturalWidth,sy=f.h/photo.naturalHeight;
 const previous={id:separationId,remaining:patches.map(p=>p.remaining.slice()),layers:layerSnapshot(),heals:patches.map(p=>p.heal||null)};let changed=0;
 const painted=patches.map(p=>new Uint8Array(p.w*p.h));
 phase='erasing';
 try{
 patches.forEach((p,pi)=>{for(let y=0;y<p.h;y++)for(let x=0;x<p.w;x++){const i=y*p.w+x;
 const xx=Math.floor((f.x+(p.rect.x+offsetX+(x+.5)*p.rect.w/p.w)*sx)*mask.width/stage.clientWidth),yy=Math.floor((f.y+(p.rect.y+offsetY+(y+.5)*p.rect.h/p.h)*sy)*mask.height/stage.clientHeight);
 if(!(xx>=0&&xx<mask.width&&yy>=0&&yy<mask.height&&md[(yy*mask.width+xx)*4+3]>20))continue;
 painted[pi][i]=1;
 if(p.remaining[i]&&p.rgba[i*4+3]){p.remaining[i]=0;changed++;}}
 rebuild(p);});
 if(changed){if(detached)await syncCutLayers();separationId=++serial;savedPatches.set(separationId,{patches,remaining:patches.map(p=>p.remaining.slice())});undo.push(previous);if(undo.length>30)undo.shift();draw();
  await healPainted(painted,st);draw();
  st.textContent='기존 눈썹만 지웠어요. 추가한 디자인 눈썹과 마스크 밖 피부는 유지돼요.';}else st.textContent='지울 기존 눈썹 위를 문질러 주세요.';
 }catch(e){patches.forEach((p,i)=>{p.remaining=previous.remaining[i];if(previous.heals)p.heal=previous.heals[i];rebuild(p)});restoreLayers(previous.layers);draw();st.textContent='눈썹 지우기를 적용하지 못했어요. 다시 시도해 주세요.';throw e;}
 finally{phase='ready';}
}
async function bytes(path,onProgress){
 const cached=window.caches?await window.caches.open('suri-brow-model-v1').catch(()=>null):null;const old=await cached?.match(path);if(old)return new Uint8Array(await old.arrayBuffer());
 const controller=new AbortController();let timer;const reset=()=>{clearTimeout(timer);timer=setTimeout(()=>controller.abort(),90000)};reset();
 try{const r=await fetch(path,{signal:controller.signal});if(!r.ok)throw Error('AI 파일 HTTP '+r.status);const reader=r.body?.getReader();let data;
 if(reader){const chunks=[];let n=0;for(;;){const {done,value}=await reader.read();if(done)break;reset();chunks.push(value);n+=value.length;onProgress?.(n);}data=new Uint8Array(n);let pos=0;for(const chunk of chunks){data.set(chunk,pos);pos+=chunk.length;}}
 else data=new Uint8Array(await r.arrayBuffer());await cached?.put(path,new Response(data,{headers:{'Content-Type':'application/octet-stream'}})).catch(()=>{});return data;
 }finally{clearTimeout(timer);}
}
async function session(reportForJob){if(!sessionPromise)sessionPromise=(async()=>{
 ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('../ort/',location.href).href;
 const manifest=await(await fetch('../model/manifest.json')).json(),model=await bytes('../model/model.onnx');let total=model.length;const externalData=[];
 for(let i=0;i<manifest.parts.length;i++){const path=manifest.parts[i];reportForJob('자동 눈썹 분리 준비 · '+(i+1)+'/8');const data=await bytes('../model/'+path,n=>reportForJob('AI 준비 '+(i+1)+'/8 · '+Math.round((total+n)/1048576)+'MB'));total+=data.length;externalData.push({path,data});}
 reportForJob('자동 눈썹 분리 모델 시작 중…');return ort.InferenceSession.create(model,{executionProviders:['wasm'],externalData});})().catch(e=>{sessionPromise=null;throw e});return sessionPromise;}
function reflect(i,n){if(n===1)return 0;while(i<0||i>=n){if(i<0)i=-i;if(i>=n)i=2*n-2-i;}return i;}
// Landmark regions only locate the brows. The model, not the rectangles, defines the erase mask.
function browRegions(points,w,h){return [[70,63,105,66,107,55,65,52,53,46],[300,293,334,296,336,285,295,282,283,276]].map(ids=>{
 const ps=ids.map(i=>({x:points[i].x*w,y:points[i].y*h})),xs=ps.map(p=>p.x),ys=ps.map(p=>p.y),l=Math.min(...xs),r=Math.max(...xs),t=Math.min(...ys),b=Math.max(...ys),bw=r-l,bh=Math.max(b-t,bw*.14),padX=bw*.12,padY=bh*.45;
 const x=Math.max(0,Math.floor(l-padX)),y=Math.max(0,Math.floor((t+b)/2-bh/2-padY));const anchors=ps.slice(0,5).map((upper,i)=>{
  const lower=ps[9-i];
  return {x:(upper.x+lower.x)/2-x,y:(upper.y+lower.y)/2-y,r:Math.hypot(upper.x-lower.x,upper.y-lower.y)/2+bw*(i===0||i===4?.035:.052)};
 });
 return{x,y,w:Math.min(w-x,Math.ceil(bw+padX*2)),h:Math.min(h-y,Math.ceil(bh+padY*2)),anchors};});}
async function extract(source,rect,ss){
 const scale=Math.min(1,448/rect.w,192/rect.h),w=Math.max(2,Math.round(rect.w*scale)),h=Math.max(2,Math.round(rect.h*scale)),c=canvas(w,h),cx=c.getContext('2d');cx.drawImage(source,rect.x,rect.y,rect.w,rect.h,0,0,w,h);
 const pixels=cx.getImageData(0,0,w,h).data,W=512,H=256,N=W*H,left=Math.floor((W-w)/2),top=Math.floor((H-h)/2),image=new Float32Array(N*3),trimap=new Float32Array(N*3);trimap.fill(1,N,2*N);
 const mean=[.485,.456,.406],std=[.229,.224,.225];for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){const src=(reflect(yy-top,h)*w+reflect(xx-left,w))*4,k=yy*W+xx;for(let j=0;j<3;j++)image[j*N+k]=(pixels[src+j]/255-mean[j])/std[j];}
 const result=await ss.run({image:new ort.Tensor('float32',image,[1,3,H,W]),trimap:new ort.Tensor('float32',trimap,[1,3,H,W])});
 const modelAlpha=new Float32Array(w*h),rgb=new Float32Array(w*h*3);for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=y*w+x;modelAlpha[i]=Math.max(0,Math.min(1,result.alpha.data[(y+top)*W+x+left]));for(let j=0;j<3;j++)rgb[i*3+j]=pixels[i*4+j]/255;}
 for(const t of Object.values(result))t.dispose?.();
 const anchors=rect.anchors.map(p=>({x:p.x*w/rect.w,y:p.y*h/rect.h,r:p.r*w/rect.w}));
 const eraseAlpha=new Float32Array(w*h);
 const alpha=window.suriBrowRefinement.refineBrowMatte(pixels,modelAlpha,w,h,anchors,eraseAlpha);
 const fg=estimateForeground(rgb,alpha,w,h),rgba=new Uint8ClampedArray(w*h*4),remaining=new Float32Array(w*h);remaining.fill(1);
 for(let i=0;i<alpha.length;i++){for(let j=0;j<3;j++)rgba[i*4+j]=fg[i*3+j]*255;rgba[i*4+3]=alpha[i]*255;}
 const patch={rect,w,h,rgba,alpha,eraseAlpha,remaining,layer:canvas(w,h),skin:null};rebuild(patch);return patch;
}
async function prepareSkin(p,source,progress){
 // Reuse exactly the existing 18.8 LaMa function, with a fine, automatically computed mask.
 const r=p.rect,W=source.width,H=source.height,padX=r.w*.25,padY=r.h*1.3;
 const x=Math.max(0,Math.floor(r.x-padX)),y=Math.max(0,Math.floor(r.y-padY)),w=Math.min(W-x,Math.ceil(r.w+padX*2)),h=Math.min(H-y,Math.ceil(r.h+padY*2));
 const context={x,y,w,h},input=canvas(w,h);input.getContext('2d').drawImage(source,x,y,w,h,0,0,w,h);
 const hard=new Uint8Array(w*h);
 for(let yy=0;yy<r.h;yy++)for(let xx=0;xx<r.w;xx++){const ax=Math.min(p.w-1,Math.floor(xx*p.w/r.w)),ay=Math.min(p.h-1,Math.floor(yy*p.h/r.h));if(p.eraseAlpha[ay*p.w+ax]>.07){const ix=r.x-x+xx,iy=r.y-y+yy;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const qx=ix+dx,qy=iy+dy;if(qx>=r.x-x&&qx<r.x-x+r.w&&qy>=r.y-y&&qy<r.y-y+r.h)hard[qy*w+qx]=1;}}}
 if(!hard.some(Boolean))throw Error('눈썹 털을 충분히 찾지 못했어요. 선명한 사진으로 다시 시도해 주세요.');
 const filled=await window.suriLamaInpaint(input,hard,progress,{separatedHair:true});
 // Enforce an exact zero outside the automatic hair mask (including after model resizing).
 const fd=filled.getContext('2d').getImageData(0,0,w,h);for(let i=0;i<hard.length;i++)if(!hard[i])fd.data[i*4+3]=0;filled.getContext('2d').putImageData(fd,0,0);
 p.skin=filled;p.context=context;
 // Reconstruct the original against the actual inpainted background, in native
 // photo pixels. An independently estimated foreground can fade on this skin.
 const original=canvas(r.w,r.h),oc=original.getContext('2d');oc.drawImage(source,r.x,r.y,r.w,r.h,0,0,r.w,r.h);
 const originalData=oc.getImageData(0,0,r.w,r.h).data;
 const matte=canvas(r.w,r.h),mc=matte.getContext('2d'),small=canvas(p.w,p.h),sc=small.getContext('2d'),sd=sc.createImageData(p.w,p.h);
 for(let i=0;i<p.alpha.length;i++){sd.data[i*4+3]=Math.round(p.alpha[i]*255);}sc.putImageData(sd,0,0);mc.drawImage(small,0,0,r.w,r.h);
 const nativeAlpha=mc.getImageData(0,0,r.w,r.h).data,rgba=new Uint8ClampedArray(r.w*r.h*4),alpha=new Float32Array(r.w*r.h);
 p.tintWeights=new Uint8ClampedArray(r.w*r.h);
 for(let yy=0;yy<r.h;yy++)for(let xx=0;xx<r.w;xx++){
  const i=yy*r.w+xx,k=i*4,bk=((r.y-y+yy)*w+r.x-x+xx)*4;
  // Restrict tint to strands while retaining the full 19-5 skin repair.
  const support=Math.min(1,Math.max(0,(nativeAlpha[k+3]-8)/48));
  p.tintWeights[i]=Math.round(255*support);
  const bg=[0,1,2].map(c=>fd.data[bk+3]?fd.data[bk+c]:originalData[k+c]);
  const result=window.suriReconstructHairPixel(originalData.subarray(k,k+3),bg,nativeAlpha[k+3]/255,fd.data[bk+3]/255);
  rgba.set(result,k);alpha[i]=result[3]/255;
 }
 filled.getContext('2d').putImageData(fd,0,0);
 p.w=r.w;p.h=r.h;p.rgba=rgba;p.alpha=alpha;p.remaining=new Float32Array(r.w*r.h);p.remaining.fill(1);p.layer=canvas(r.w,r.h);rebuild(p);
}
async function begin(){if(!photo.naturalWidth){report('먼저 사진을 불러와 주세요.');return;}if(!['empty','error'].includes(phase))return;separate.disabled=true;const id=++epoch;patches=[];undo=[];phase='detecting';retry.hidden=true;draw();report('사진에서 양쪽 눈썹을 자동으로 찾고 있어요…');
 document.getElementById('magicEraseToggle').disabled=true;document.getElementById('save').disabled=true;
 const current=()=>id===epoch,jobReport=m=>{if(current())report(m)};
 const previous=jobQueue;let unlock,acquired=null;jobQueue=new Promise(r=>{unlock=r});await previous.catch(()=>{});if(!current()){unlock();return;}
 try{
 const points=await window.suriGetFaceLandmarks();if(!current())return;if(!points)throw Error('얼굴을 찾지 못했어요. 양쪽 눈과 눈썹이 보이는 사진을 사용해 주세요.');
 const source=canvas(photo.naturalWidth,photo.naturalHeight);source.getContext('2d').drawImage(photo,0,0);
 const rects=browRegions(points,source.width,source.height),ss=await session(jobReport);acquired=ss;if(!current())return;
 const next=[];for(let i=0;i<rects.length;i++){jobReport('눈썹 털 자동 분리 · '+(i+1)+'/2');await pause();const p=await extract(source,rects[i],ss);if(!current())return;next.push(p);}
 sessionPromise=null;await ss.release();acquired=null;if(!current())return;
 phase='skin';report('눈썹의 원래 색과 진하기를 보존하는 중…');
 for(let i=0;i<next.length;i++){jobReport('기존 지우기로 털 아래 피부 처리 · '+(i+1)+'/2');await pause();await prepareSkin(next[i],source,msg=>jobReport('피부 처리 '+(i+1)+'/2 · '+msg));if(!current())return;}
 window.suriBeforeSeparation();separationId=++serial;savedPatches.set(separationId,{patches:next,remaining:next.map(p=>p.remaining.slice())});patches=next;phase='ready';draw();report('피부 처리 완료');unlockHair();
 }catch(e){if(!current())return;patches=[];undo=[];phase='error';draw();report('원본을 유지했어요 · 분리 실패: '+(e.message||e));retry.hidden=false;console.error(e);}
 finally{if(acquired){sessionPromise=null;await acquired.release().catch(()=>{});}unlock();if(current()){separate.disabled=phase==='ready';document.getElementById('magicEraseToggle').disabled=false;document.getElementById('save').disabled=false;}}
}
function reset(){savedPatches.clear();separationId=0;detached=false;offsetX=0;offsetY=0;++epoch;patches=[];undo=[];phase='empty';retry.hidden=true;separate.disabled=!photo.naturalWidth;document.getElementById('magicEraseToggle').disabled=false;document.getElementById('save').disabled=false;draw();report(photo.naturalWidth?'필요할 때 ‘기존 눈썹 분리’를 눌러 주세요.':'사진을 불러온 뒤 필요할 때 기존 눈썹을 분리할 수 있어요.');}
function unlockHair(){
 if(detached||phase!=='ready'||!patches.length)return;
 const f=layout(),sx=f.w/photo.naturalWidth,sy=f.h/photo.naturalHeight;
 const items=patches.map((p,i)=>({name:'기존 눈썹 '+(i===0?'왼쪽':'오른쪽'),src:p.layer.toDataURL('image/png'),left:f.x+(p.rect.x+offsetX)*sx,top:f.y+(p.rect.y+offsetY)*sy,w:p.rect.w*sx,h:p.rect.h*sy}));
 detached=true;draw();window.suriImportExistingHair(items);existingLayers().forEach((el,i)=>Object.assign(patches[i],{initialSrc:items[i].src,left:el.style.left,top:el.style.top,width:el.style.width,height:el.style.height}));refreshOriginal();report('기존 눈썹 위치 고정 · 레이어 옆 자물쇠로 최상단 고정을 켜고 끌 수 있어요.');
}
separate.onclick=begin;retry.onclick=begin;
window.suriExistingLayerEditor= {patchFor:name=>patches[["기존 눈썹 왼쪽","기존 눈썹 오른쪽"].indexOf(name)],historyId:()=>separationId,restoreHistory,draw,erase,undo:undoErase,paintSkin,paintHair,begin,unlock:unlockHair,isUnlocked:()=>detached,hasSeparation:()=>phase==='ready'};
window.suriProcessLoadedPhoto=reset;
new ResizeObserver(draw).observe(stage);
reset();
})();
