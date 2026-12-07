(function(root){
 'use strict';
 function rotate(x,y,r){return {x:x*Math.cos(r)-y*Math.sin(r),y:x*Math.sin(r)+y*Math.cos(r)};}
 // Match the complete visible envelope, not two points on its centreline.
 // apply() renders shadows at scale 1; match the displayed dimensions, not the discarded .88 option.
 function match(asset,reference,placements,scale=1,referenceScale=1,keepOriginalRatio=false){
  const a=asset.bounds,b=reference.bounds;
  if(!a||!b)return placements;
  return placements.map(p=>{
   const rw=p.w,rh=p.h||rw*reference.ratio;
   const w=rw*referenceScale*(b.right-b.left)/(scale*(a.right-a.left));
   const h=keepOriginalRatio ? w*asset.ratio : rh*referenceScale*(b.bottom-b.top)/(scale*(a.bottom-a.top));
   if(!Number.isFinite(w+h)||w<=0||h<=0)return p;
   const sign=p.flip?-1:1,angle=p.rot*Math.PI/180;
   const dx=sign*(rw*referenceScale*((b.left+b.right)/2-.5)-w*scale*((a.left+a.right)/2-.5));
   const dy=rh*referenceScale*((b.top+b.bottom)/2-.5)-h*scale*((a.top+a.bottom)/2-.5);
   const delta=rotate(dx,dy,angle);
   return {...p,w,h,autoCenter:{x:p.autoCenter.x+delta.x,y:p.autoCenter.y+delta.y}};
  });
 }
 // Measured from IMG_7030 (automatic) -> IMG_7031 (owner placement).
 // Screen-left and screen-right have independent rotation; translations scale
 // with visible eyebrow width and rotate with the face, never fixed screen px.
 function angular(points,asset,placements,pw,ph,scale=1){
  const tilt=Math.atan2((points[263].y-points[33].y)*ph,(points[263].x-points[33].x)*pw);
  const corrections=[{size:1.04,angle:-1.9,dx:-3.4,dy:.1},{size:1.03,angle:3.1,dx:-2.8,dy:-.8}];
  return placements.map((p,i)=>{
   const c=corrections[i],span=asset.bounds?(asset.bounds.right-asset.bounds.left):asset.tail-asset.head;
   const unit=p.w*scale*span/180;
   const delta=rotate(c.dx*unit,c.dy*unit,tilt);
   return {...p,w:p.w*c.size,...(p.h?{h:p.h*c.size}:{}),rot:p.rot+c.angle,
    autoCenter:{x:p.autoCenter.x+delta.x,y:p.autoCenter.y+delta.y}};
  });
 }
 // Screenshot pairs: arch IMG_7035 -> IMG_7034; semi IMG_7032 -> IMG_7033.
 // Register the photo first: the semi pair has 1.0600x viewport magnification.
 // Only residual brow pose is applied; image dimensions and internal proportions stay fixed.
 function archPair(points,asset,placements,pw,ph,design){
  const table={
   '아치형':[{angle:-2.4,dx:-.5,dy:1.3},{angle:5,dx:.6,dy:.8}],
   '세미아치':[{angle:0,dx:0,dy:0},{angle:2.4,dx:.5,dy:.7}]
  };
  if(!table[design]||!asset.bounds)return placements;
  const tilt=Math.atan2((points[263].y-points[33].y)*ph,(points[263].x-points[33].x)*pw);
  const b=asset.bounds;
  return placements.map((p,i)=>{
   const c=table[design][i];if(!c.angle&&!c.dx&&!c.dy)return p;
   const unit=p.w*(b.right-b.left)/190;
   const x=(p.flip?-1:1)*p.w*((b.left+b.right)/2-.5),y=(p.h||p.w*asset.ratio)*((b.top+b.bottom)/2-.5);
   const before=rotate(x,y,p.rot*Math.PI/180),after=rotate(x,y,(p.rot+c.angle)*Math.PI/180);
   const delta=rotate(c.dx*unit,c.dy*unit,tilt);
   return {...p,rot:p.rot+c.angle,autoCenter:{x:p.autoCenter.x+before.x-after.x+delta.x,y:p.autoCenter.y+before.y-after.y+delta.y}};
  });
 }
 // IMG_7038 automatic -> IMG_7040 manual: same photo pixels (no viewport
 // scale change). Left unchanged; right shadow ink 203.42x38.51 -> 195.19x36.85,
 // centre (-5.43,-1.61) screenshot pixels, rotation -0.79 degrees.
 function semiManual(points,asset,placements,pw,ph){
  const tilt=Math.atan2((points[263].y-points[33].y)*ph,(points[263].x-points[33].x)*pw),b=asset.bounds;
  return placements.map((p,i)=>{
   if(i===0)return p;
   const h=p.h||p.w*asset.ratio,w=p.w*.95956,nh=h*.95686,rot=p.rot-.79;
   const x=(p.flip?-1:1)*((b.left+b.right)/2-.5),y=(b.top+b.bottom)/2-.5;
   const before=rotate(x*p.w,y*h,p.rot*Math.PI/180),after=rotate(x*w,y*nh,rot*Math.PI/180);
   const unit=p.w*(b.right-b.left)/203.4182,delta=rotate(-5.4284*unit,-1.6088*unit,tilt);
   return {...p,w,h:nh,rot,autoCenter:{x:p.autoCenter.x+before.x-after.x+delta.x,y:p.autoCenter.y+before.y-after.y+delta.y}};
  });
 }
 root.suriCorrectSemiManual=semiManual;
 root.suriCorrectArchPair=archPair;
 root.suriMatchDesignInk=match;root.suriCorrectAngular=angular;
 if(typeof module!=='undefined')module.exports={match,angular,archPair,semiManual};
})(typeof window==='undefined'?globalThis:window);
