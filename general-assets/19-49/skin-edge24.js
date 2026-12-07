/* Feather inward only: preserve the original photo outside the selection. */
(()=>{'use strict';
window.suriInpaintEdgeAlpha=function(predicted,original,mask,w,h,width){
 const dist=new Float32Array(w*h),alpha=new Uint8ClampedArray(w*h),diagonal=Math.SQRT2,feather=Math.max(1,Math.min(32,width));
 dist.fill(w+h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=y*w+x;if(!mask[i]){dist[i]=0;continue;}
  if(x===0||y===0||x===w-1||y===h-1)dist[i]=1;
  if(x>0)dist[i]=Math.min(dist[i],dist[i-1]+1);
  if(y>0){dist[i]=Math.min(dist[i],dist[i-w]+1);if(x>0)dist[i]=Math.min(dist[i],dist[i-w-1]+diagonal);if(x<w-1)dist[i]=Math.min(dist[i],dist[i-w+1]+diagonal);}
 }
 for(let y=h-1;y>=0;y--)for(let x=w-1;x>=0;x--){
  const i=y*w+x;if(!mask[i])continue;
  if(x<w-1)dist[i]=Math.min(dist[i],dist[i+1]+1);
  if(y<h-1){dist[i]=Math.min(dist[i],dist[i+w]+1);if(x>0)dist[i]=Math.min(dist[i],dist[i+w-1]+diagonal);if(x<w-1)dist[i]=Math.min(dist[i],dist[i+w+1]+diagonal);}
  const t=Math.max(0,Math.min(1,(dist[i]-.5)/feather)),soft=t*t*(3-2*t),k=i*4;
  const dark=.299*(predicted[k]-original[k])+.587*(predicted[k+1]-original[k+1])+.114*(predicted[k+2]-original[k+2]);
  // Keep full removal on dark hair pixels rather than fading that hair back in.
  const hair=Math.max(0,Math.min(1,(dark-18)/14));
  alpha[i]=255*(soft+(1-soft)*hair);
 }
 return alpha;
};})();
