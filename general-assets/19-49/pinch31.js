(function(root){
'use strict';
function begin(a,b,view,origin){const cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;return {dist:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),zoom:view.zoom,origin,anchor:{x:(cx-origin.x-view.panX)/view.zoom,y:(cy-origin.y-view.panY)/view.zoom}};}
function move(state,a,b){const zoom=Math.max(1,Math.min(4,state.zoom*Math.max(1,Math.hypot(b.x-a.x,b.y-a.y))/state.dist));return {zoom,panX:(a.x+b.x)/2-state.origin.x-state.anchor.x*zoom,panY:(a.y+b.y)/2-state.origin.y-state.anchor.y*zoom};}
root.suriPinch={begin,move};if(typeof module!=='undefined')module.exports={begin,move};
})(typeof window==='undefined'?globalThis:window);
