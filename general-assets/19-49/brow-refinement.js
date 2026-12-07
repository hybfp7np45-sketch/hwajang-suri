(function(root){
'use strict';
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
function sample(a,w,h,x,y){
 x=clamp(x,0,w-1);y=clamp(y,0,h-1);
 const ix=Math.floor(x),iy=Math.floor(y),right=Math.min(ix+1,w-1),bottom=Math.min(iy+1,h-1);
 const fx=x-ix,fy=y-iy;
 return (1-fy)*((1-fx)*a[iy*w+ix]+fx*a[iy*w+right])+fy*((1-fx)*a[bottom*w+ix]+fx*a[bottom*w+right]);
}
// FaceMesh provides five ordered pairs along each brow. A rounded envelope
// through those pairs excludes the hairline in the padded model crop.
function refineBrowMatte(pixels,model,w,h,anchors,eraseAlpha){
 const lum=new Float32Array(w*h),alpha=new Float32Array(w*h);
 const span=Math.hypot(anchors[4].x-anchors[0].x,anchors[4].y-anchors[0].y);
 const radius=clamp(span*.013,1.3,5),directions=8;
 const axes=Array.from({length:directions},(_,i)=>[Math.cos(i*Math.PI/directions),Math.sin(i*Math.PI/directions)]);
 for(let i=0;i<lum.length;i++)lum[i]=pixels[4*i]*.299+pixels[4*i+1]*.587+pixels[4*i+2]*.114;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let coverage=0;
  for(let j=1;j<anchors.length;j++){
   const a=anchors[j-1],b=anchors[j],dx=b.x-a.x,dy=b.y-a.y;
   const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
   const radiusAt=a.r+(b.r-a.r)*t;
   const d=Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
   coverage=Math.max(coverage,clamp((radiusAt-d)/Math.max(1,span*.022),0,1));
  }
  if(!coverage)continue;
  const i=y*w+x;
  let strand=0, broadStrand=0;
  for(const [nx,ny] of axes){
   // A strand is darker on both flanks and continues along its tangent.
   const tx=-ny*radius,ty=nx*radius;
   const contrasts=[];
   for(const t of [-1,0,1]){
    const cx=x+t*tx,cy=y+t*ty,mid=sample(lum,w,h,cx,cy);
    contrasts.push(Math.min(sample(lum,w,h,cx+nx*radius,cy+ny*radius),sample(lum,w,h,cx-nx*radius,cy-ny*radius))-mid);
   }
   const [a,b,c]=contrasts;
   broadStrand=Math.max(broadStrand,(a+b+c)/3);
   strand=Math.max(strand,Math.min(b,Math.max(a,c)*.8+(a+c)*.1));
  }
  if(eraseAlpha)eraseAlpha[i]=coverage*Math.max(model[i],clamp((broadStrand-1.8)/27,0,.86));
  alpha[i]=coverage*clamp((strand-1.8)/7,0,1)*Math.max(model[i],clamp(strand/27,0,.86));
 }
 return alpha;
}
// Interpolate local skin colour across each selected column. Preserve fine
// luminance from the repair and keep the surrounding skin exactly unchanged.
function matchSkinTone(repaired,original,mask,w,h){
 const radius=clamp(Math.round(w*.014),3,14);
 function reference(x,y,step){
  let r=0,g=0,b=0,n=0;
  for(let k=0;k<radius;k++){
   const yy=y+step*k;if(yy<0||yy>=h)break;
   for(let xx=Math.max(0,x-radius);xx<=Math.min(w-1,x+radius);xx+=2){
    const i=yy*w+xx;if(mask[i])continue;
    r+=original[4*i];g+=original[4*i+1];b+=original[4*i+2];n++;
   }
  }
  return n?[r/n,g/n,b/n]:null;
 }
 for(let x=0;x<w;x++)for(let y=0;y<h;){
  if(!mask[y*w+x]){y++;continue}
  const first=y;
  while(y<h&&mask[y*w+x])y++;
  const above=reference(x,first-1,-1),below=reference(x,y,1);
  if(!above&&!below)continue;
  const a=above||below,b=below||above;
  for(let row=first;row<y;row++){
   const k=4*(row*w+x),t=(row-first+1)/(y-first+1);
   const rr=a[0]+t*(b[0]-a[0]),gg=a[1]+t*(b[1]-a[1]),bb=a[2]+t*(b[2]-a[2]);
   const baseL=.299*rr+.587*gg+.114*bb,predL=.299*repaired[k]+.587*repaired[k+1]+.114*repaired[k+2];
   const detail=clamp(predL-baseL,-9,9);
   repaired[k]=rr+detail;repaired[k+1]=gg+detail;repaired[k+2]=bb+detail;
  }
 }
}
root.suriBrowRefinement={refineBrowMatte,matchSkinTone};
if(typeof module!=='undefined')module.exports=root.suriBrowRefinement;
})(typeof window!=='undefined'?window:globalThis);
