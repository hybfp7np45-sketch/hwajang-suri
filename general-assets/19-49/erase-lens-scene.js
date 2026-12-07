/* Paint the same photo/design scene in world coordinates; mask stays below designs. */
(()=>{
'use strict';
const svgImages=new WeakMap();
window.suriPaintEraseLens=function(ctx,wx,wy,view,size,activeLayer,brushCanvas){
 const photo=document.getElementById('photo'),stage=document.getElementById('stage');
 ctx.save();ctx.translate(size/2,size/2);ctx.scale(size/view,size/view);ctx.translate(-wx,-wy);
 const x=parseFloat(photo.style.left)||0,y=parseFloat(photo.style.top)||0,w=parseFloat(photo.style.width)||photo.naturalWidth,h=parseFloat(photo.style.height)||photo.naturalHeight;
 ctx.drawImage(photo,x,y,w,h);
 function flat(id,alpha=1){const c=document.getElementById(id);if(!c?.width||!c.height)return;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(c,0,0,stage.clientWidth,stage.clientHeight);ctx.restore();}
 flat('browEraseCanvas');flat('automaticSkin');flat('browEraseMask',.55);
 const ordered=[...document.querySelectorAll('#world > .brow')].sort((a,b)=>(parseInt(a.style.zIndex)||0)-(parseInt(b.style.zIndex)||0));
 for(const b of ordered){
  let node=b===activeLayer&&brushCanvas?brushCanvas:b.querySelector('img');if(node&&getComputedStyle(node).visibility==='hidden')node=b.querySelector('canvas')||node;
  if(!node){const svg=b.querySelector('svg');if(svg){node=svgImages.get(svg);if(!node){node=new Image();node.src='data:image/svg+xml,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));svgImages.set(svg,node);}}}
  if(!node||node.tagName==='IMG'&&(!node.complete||!node.naturalWidth))continue;
  const bw=b.offsetWidth,bh=b.offsetHeight,bx=parseFloat(b.style.left)||0,by=parseFloat(b.style.top)||0;
  ctx.save();ctx.translate(bx+bw/2,by+bh/2);ctx.rotate((+b.dataset.rot||0)*Math.PI/180);
  const style=node.nodeType===1&&node.isConnected?getComputedStyle(node):null;
  if(style){ctx.globalAlpha=Number(style.opacity);if(style.transform&&style.transform!=='none'){const m=new DOMMatrix(style.transform);ctx.transform(m.a,m.b,m.c,m.d,m.e,m.f);}}
  try{ctx.drawImage(node,-bw/2,-bh/2,bw,bh)}catch(_){}ctx.restore();
 }
 flat('existingBrow');ctx.restore();
};
})();
