(function(root){
 'use strict';
 const full={left:0,top:0,right:1,bottom:1};
 const imageBounds=new Map(),boundsByLayer=new WeakMap();
 const points={nw:[0,0],n:[.5,0],ne:[1,0],e:[1,.5],se:[1,1],s:[.5,1],sw:[0,1],w:[0,.5]};
 function rotate(x,y,angle){return {x:x*Math.cos(angle)-y*Math.sin(angle),y:x*Math.sin(angle)+y*Math.cos(angle)};}
 function bounds(el){
  const b=boundsByLayer.get(el)||full;
  return el.dataset.flip==='1'?{...b,left:1-b.right,right:1-b.left}:b;
 }
 function update(el,zoom=1){
  const b=bounds(el),w=parseFloat(el.style.width)||el.offsetWidth,h=parseFloat(el.style.height)||el.offsetHeight;
  const scale=Math.max(.01,zoom),size=Math.max(6/scale,Math.min(8/scale,w/12,h/5));
  el.style.setProperty('--hs',size+'px');
  el.style.setProperty('--hb',Math.min(1.5/scale,size/4)+'px');
  el.style.setProperty('--hit',24/scale+'px');
  for(const [key,value] of Object.entries(b))el.style.setProperty('--ink-'+key,value*100+'%');
  el.style.setProperty('--ink-cx',(b.left+b.right)*50+'%');
  el.style.setProperty('--ink-cy',(b.top+b.bottom)*50+'%');
 }
 function measure(image){
  const src=image.currentSrc||image.src;
  if(imageBounds.has(src))return imageBounds.get(src);
  const canvas=document.createElement('canvas'),scale=Math.min(1,1024/Math.max(image.naturalWidth,image.naturalHeight));
  canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
  const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0,canvas.width,canvas.height);
  const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let left=canvas.width,right=0,top=canvas.height,bottom=0;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
   if(data[(y*canvas.width+x)*4+3]<=8)continue;
   left=Math.min(left,x);right=Math.max(right,x+1);top=Math.min(top,y);bottom=Math.max(bottom,y+1);
  }
  const b=right>left&&bottom>top?{left:left/canvas.width,right:right/canvas.width,top:top/canvas.height,bottom:bottom/canvas.height}:full;
  imageBounds.set(src,b);return b;
 }
 function attach(el,getZoom){
  const image=el.querySelector('img');
  if(!image)return;
  const refresh=()=>{
   if(!image.naturalWidth)return;
   try{boundsByLayer.set(el,measure(image));}catch(_){boundsByLayer.set(el,full);}
   update(el,getZoom());
  };
  image.addEventListener('load',refresh);
  if(image.complete)refresh();
 }
 function hit(el,event){
  const direct=event.target.closest('[data-h]')?.dataset.h;
  if(direct==='del'||direct==='rot')return direct;
  const first=el.querySelector('[data-h="nw"]').getBoundingClientRect();
  const last=el.querySelector('[data-h="se"]').getBoundingClientRect();
  const cx=(first.left+first.width/2+last.left+last.width/2)/2;
  const cy=(first.top+first.height/2+last.top+last.height/2)/2;
  const angle=-(+el.dataset.rot||0)*Math.PI/180;
  const local=rotate(event.clientX-cx,event.clientY-cy,angle);
  const diagonal=rotate(last.left+last.width/2-first.left-first.width/2,last.top+last.height/2-first.top-first.height/2,angle);
  // Keep the middle available for moving when expanded handle targets overlap.
  if(Math.abs(local.x)<Math.abs(diagonal.x)*.2&&Math.abs(local.y)<Math.abs(diagonal.y)*.2)return null;
  let nearest=null,distance=15;
  for(const key of Object.keys(points)){
   const box=el.querySelector('[data-h="'+key+'"]').getBoundingClientRect();
   const d=Math.hypot(event.clientX-box.left-box.width/2,event.clientY-box.top-box.height/2);
   if(d<distance){distance=d;nearest=key;}
  }
  return nearest||direct;
 }
 function resize(state,dx,dy){
  const b=state.bounds||full,angle=state.rot*Math.PI/180;
  const delta=rotate(dx/state.zoom,dy/state.zoom,-angle),point=points[state.h];
  const spanX=b.right-b.left,spanY=b.bottom-b.top,inkW=state.w*spanX,inkH=state.hgt*spanY;
  const sx=point[0]===0?-1:1,sy=point[1]===0?-1:1;
  let w=state.w,h=state.hgt;
  if(point[0]!==.5&&point[1]!==.5){
   const factor=Math.max(12/inkW,6/inkH,1+(sx*delta.x*inkW+sy*delta.y*inkH)/(inkW*inkW+inkH*inkH));
   w*=factor;h*=factor;
  }else if(point[0]!==.5)w=Math.max(12,inkW+sx*delta.x)/spanX;
  else h=Math.max(6,inkH+sy*delta.y)/spanY;
  const ax=point[0]===0?b.right:point[0]===1?b.left:(b.left+b.right)/2;
  const ay=point[1]===0?b.bottom:point[1]===1?b.top:(b.top+b.bottom)/2;
  const before=rotate((ax-.5)*state.w,(ay-.5)*state.hgt,angle),after=rotate((ax-.5)*w,(ay-.5)*h,angle);
  return {left:state.left+state.w/2+before.x-after.x-w/2,top:state.top+state.hgt/2+before.y-after.y-h/2,width:w,height:h};
 }
 const api={attach,update,bounds,hit,resize};
 root.suriBrowSelection=api;
 if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
