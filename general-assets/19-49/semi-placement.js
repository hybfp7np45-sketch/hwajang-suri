(function(root){
function match(points,asset,reference,placements,referencePlacements,pw,ph,inkScale=1){
 const pixel=i=>({x:points[i].x*pw,y:points[i].y*ph});
 const a=pixel(33),b=pixel(263),tilt=Math.atan2(b.y-a.y,b.x-a.x),ux=Math.cos(tilt),uy=Math.sin(tilt);
 const local=p=>({x:p.x*ux+p.y*uy,y:-p.x*uy+p.y*ux});
 const at=i=>local(pixel(i));
 const configs=[{head:244,nose:129,eye:33,tailEye:130,inner:133,pupil:468},{head:464,nose:358,eye:263,tailEye:359,inner:362,pupil:473}].sort((a,b)=>at(a.head).x-at(b.head).x);
 function offset(p,x,y,ratio,scale=1){
  const angle=p.rot*Math.PI/180-tilt,dx=(p.flip?-1:1)*(x-.5)*scale,dy=(y-.5)*ratio*scale;
  return {x:dx*Math.cos(angle)-dy*Math.sin(angle),y:dx*Math.sin(angle)+dy*Math.cos(angle)};
 }
 function profile(p,asset){return asset.profile.map(v=>offset(p,v.x,v.y,asset.ratio,inkScale)).sort((a,b)=>a.x-b.x);}
 function yAt(line,x,clamp=false){
  if(clamp)x=Math.max(line[0].x,Math.min(line.at(-1).x,x));
  if(x<line[0].x||x>line.at(-1).x)return null;
  for(let i=1;i<line.length;i++)if(line[i].x>=x){const a=line[i-1],b=line[i];return a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x||1);}
  return line.at(-1).y;
 }
 return placements.map((p,side)=>{
  if(!asset.profile?.length||!reference.profile?.length)return p;
  const cfg=configs[side],head=at(cfg.head),eye=at(cfg.eye),inner=at(cfg.inner),nose=at(cfg.nose),tailEye=at(cfg.tailEye);
  const pupil=points[cfg.pupil]?at(cfg.pupil):{x:(eye.x+inner.x)/2};
  const eyeWidth=Math.hypot(eye.x-inner.x,eye.y-inner.y),slope=(tailEye.x-nose.x)/(tailEye.y-nose.y);
  const ref=referencePlacements[side],refC=local(ref.autoCenter),refLine=profile(ref,reference).map(v=>({x:refC.x+ref.w*v.x,y:refC.y+ref.w*v.y}));
  const line=profile(p,asset),h=offset(p,asset.head,asset.headY,asset.ratio),t=offset(p,asset.tail,asset.tailY,asset.ratio);
  const samples=[];
  for(let i=1;i<=20;i++){
   const x=head.x+(pupil.x-head.x)*i/21,y=yAt(refLine,x);
   if(y!==null)samples.push({x,y});
  }
  if(samples.length<8)return p;
  let w=p.w,cx=local(p.autoCenter).x,cy=local(p.autoCenter).y;
  const target=samples.reduce((s,v)=>s+v.y,0)/samples.length;
  for(let step=0;step<30;step++){
   const ys=samples.map(v=>yAt(line,h.x+(v.x-head.x)/w,true));
   if(ys.some(y=>y===null))return p;
   const mean=ys.reduce((s,y)=>s+y,0)/ys.length;
   const next=(nose.x+slope*(target-nose.y)-head.x)/(t.x-h.x-slope*(t.y-mean));
   if(!Number.isFinite(next)||next<eyeWidth*.6||next>eyeWidth*3.5)return p;
   w=next;cx=head.x-w*h.x;cy=target-w*mean;
  }
  const errors=samples.map(v=>{const y=yAt(line,(v.x-cx)/w,true);return y===null?Infinity:cy+w*y-v.y;});
  if(Math.abs(errors.reduce((s,v)=>s+v,0)/errors.length)>.25)return p;
  return {...p,w,autoCenter:{x:cx*ux-cy*uy,y:cx*uy+cy*ux}};
 });
}
// Corrections measured from the owner's paired 19-24 automatic/manual examples.
// Independent controls: width never follows vertical movement or tail-ray solving.
const corrections={
 '기본형 · 섀도우1':[{scale:.98,angle:-1.9,dx:1.8,dy:.5},{scale:.94,angle:4.1,dx:-6.6,dy:.2}],
 '일자형 · 섀도우1':[{scale:.98,angle:-.3,dx:1.8,dy:.1},{scale:.93,angle:2.5,dx:-5.5,dy:.2}],
 '기본형 · 헤스1':[{scale:1,angle:-2.9,dx:-3.6,dy:2.6},{scale:.86,angle:5.8,dx:3.9,dy:2}]
};
function calibrated(points,asset,reference,placements,referencePlacements,pw,ph,inkScale=1,name=''){
 const correction=corrections[name];
 // Unmeasured templates retain 19-22 instead of inheriting the failed 19-24 fit.
 if(!correction)return placements;
 const candidate=match(points,asset,reference,placements,referencePlacements,pw,ph,inkScale);
 const tilt=Math.atan2((points[263].y-points[33].y)*ph,(points[263].x-points[33].x)*pw);
 return candidate.map((p,i)=>{
  const c=correction[i],unit=p.w*(asset.tail-asset.head)*inkScale/190;
  const dx=c.dx*unit,dy=c.dy*unit;
  return {...p,w:p.w*c.scale,rot:p.rot+c.angle,
   autoCenter:{x:p.autoCenter.x+dx*Math.cos(tilt)-dy*Math.sin(tilt),y:p.autoCenter.y+dx*Math.sin(tilt)+dy*Math.cos(tilt)}};
 });
}
root.suriMatchSemiArch=calibrated;
if(typeof module!=='undefined')module.exports=calibrated;
})(typeof window==='undefined'?globalThis:window);
