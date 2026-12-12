/* Chart-referenced pigment colour. Source pixels supply lightness detail only;
   they never refine the lip boundary or choose its coordinates. */
(function(root){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function linear(x){x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;}
function srgb(x){return 255*(x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055);}
function rgbToOklab(rgb){
 const r=linear(rgb[0]),g=linear(rgb[1]),b=linear(rgb[2]);
 const l=Math.cbrt(.4122214708*r+.5363325363*g+.0514459929*b);
 const m=Math.cbrt(.2119034982*r+.6806995451*g+.1073969566*b);
 const s=Math.cbrt(.0883024619*r+.2817188376*g+.6299787005*b);
 return [.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.8086757660*s];
}
function oklabToLinear([L,a,b]){
 const l=(L+.3963377774*a+.2158037573*b)**3;
 const m=(L-.1055613458*a-.0638541728*b)**3;
 const s=(L-.0894841775*a-1.2914855480*b)**3;
 return [4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.7076147010*s];
}
function inGamut(rgb){return rgb.every(x=>x>=-1e-7&&x<=1+1e-7);}
function oklabToRgb(lab){
 let rgb=oklabToLinear(lab);
 if(!inGamut(rgb)){
  // Reduce chroma at fixed hue/lightness instead of clipping RGB channels.
  let lo=0,hi=1;
  for(let i=0;i<14;i++){const t=(lo+hi)/2;if(inGamut(oklabToLinear([lab[0],lab[1]*t,lab[2]*t])))lo=t;else hi=t;}
  rgb=oklabToLinear([lab[0],lab[1]*lo,lab[2]*lo]);
 }
 return rgb.map(x=>Math.round(clamp(srgb(clamp(x,0,1)),0,255)));
}
function createPigmentShader(rgb,sourceMidLightness){
 const chart=rgbToOklab(rgb);
 // A shared matte-style display adjustment keeps pigment from looking like an
 // illuminated swatch: preserve hue, gently temper chroma, retain deep texture.
 const target=[clamp(chart[0]-.025,.001,.999),chart[1]*.90,chart[2]*.90];
 // A 256-entry table keeps rendering responsive on phones and gives every
 // catalogue, custom and blended colour exactly the same treatment.
 const shades=Array.from({length:256},(_,i)=>{
  const detail=clamp((i/255-sourceMidLightness)*.85,-.12,.025);
  return oklabToRgb([clamp(target[0]+detail,.001,.999),target[1],target[2]]);
 });
 return lightness=>shades[clamp(Math.round(lightness*255),0,255)];
}
const api={rgbToOklab,oklabToRgb,createPigmentShader};
root.suriLipColor=api;
if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
