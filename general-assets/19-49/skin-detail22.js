/* Restore fine skin detail from a nearby clean patch, never from erased hair. */
(()=>{'use strict';
window.suriRefineInpaintSkin=function(out,original,mask,w,h){
 let minx=w,miny=h,maxx=-1,maxy=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(mask[y*w+x]){minx=Math.min(minx,x);miny=Math.min(miny,y);maxx=Math.max(maxx,x);maxy=Math.max(maxy,y);}
 if(maxx<0)return out;
 const bw=maxx-minx+1,bh=maxy-miny+1,margin=5;
 // A single translation keeps the source texture coherent across the whole fill.
 const shifts=[[0,-bh-margin],[-bw-margin,0],[bw+margin,0],[0,bh+margin]];
 const shift=shifts.find(([dx,dy])=>minx+dx>=3&&miny+dy>=3&&maxx+dx<w-3&&maxy+dy<h-3);
 if(!shift)return out;
 const lum=new Float32Array(w*h),stride=w+1,sum=new Float64Array((w+1)*(h+1)),squares=new Float64Array(sum.length);
 for(let y=0;y<h;y++){let row=0,row2=0;for(let x=0;x<w;x++){const i=y*w+x,k=i*4,v=.299*original[k]+.587*original[k+1]+.114*original[k+2];lum[i]=v;row+=v;row2+=v*v;sum[(y+1)*stride+x+1]=sum[y*stride+x+1]+row;squares[(y+1)*stride+x+1]=squares[y*stride+x+1]+row2;}}
 const box=(a,x0,y0,x1,y1)=>a[y1*stride+x1]-a[y0*stride+x1]-a[y1*stride+x0]+a[y0*stride+x0];
 const [dx,dy]=shift;
 for(let y=miny;y<=maxy;y++)for(let x=minx;x<=maxx;x++){
  const i=y*w+x;if(!mask[i])continue;
  const sx=x+dx,sy=y+dy,j=sy*w+sx;if(mask[j])continue;
  const x0=sx-2,y0=sy-2,x1=sx+3,y1=sy+3,mean=box(sum,x0,y0,x1,y1)/25,variance=Math.max(0,box(squares,x0,y0,x1,y1)/25-mean*mean);
  // Ignore hair edges or strong creases in a candidate patch; cap contrast.
  const quality=Math.max(0,Math.min(1,(22-Math.sqrt(variance))/10));
  const detail=Math.max(-12,Math.min(12,lum[j]-mean))*.85*quality,k=i*4;
  for(let c=0;c<3;c++)out[k+c]=Math.max(0,Math.min(255,out[k+c]+detail));
  // Blend just the inner edge when the original pixel is already skin colored.
  if(x>0&&y>0&&x<w-1&&y<h-1&&(!mask[i-1]||!mask[i+1]||!mask[i-w]||!mask[i+w])){
   const delta=Math.max(...[0,1,2].map(c=>Math.abs(original[k+c]-out[k+c])));
   if(delta<18)for(let c=0;c<3;c++)out[k+c]=out[k+c]*.65+original[k+c]*.35;
  }
 }
 return out;
};})();
