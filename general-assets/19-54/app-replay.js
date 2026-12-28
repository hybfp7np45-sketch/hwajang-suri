function replayViewport(){
  const v=window.visualViewport;
  return {left:v?.offsetLeft||0,top:v?.offsetTop||0,width:v?.width||innerWidth,height:v?.height||innerHeight};
}
// Freeze scroll positions, native range controls and the live loupe before the
// asynchronous DOM copy. The capture renderer cannot paint native range thumbs.
function replayControls(press){
  const geometry=[];
  const nodes=document.body.querySelectorAll('*');
  // Walk matching live/clone element trees using element paths (ignored scripts
  // and iframes can change sibling indexes in the clone).
  function key(el){
    if(el.id)return '#'+CSS.escape(el.id);
    const parent=el.parentElement;
    if(!parent||el===document.body)return 'body';
    let n=1;
    for(let prev=el.previousElementSibling;prev;prev=prev.previousElementSibling)if(prev.localName===el.localName)n++;
    return key(parent)+' > '+el.localName+':nth-of-type('+n+')';
  }
  const hidden=[];
  for(const el of nodes){
    if(!(el instanceof HTMLElement)||el.closest('dialog,iframe'))continue;
    const rect=el.getBoundingClientRect();
    if(!el.getClientRects().length){if(getComputedStyle(el).display==='none')hidden.push(key(el));continue;}
    if(!rect.width||!rect.height||rect.right<0||rect.left>innerWidth||rect.bottom<0||rect.top>innerHeight)continue;
    const css=getComputedStyle(el);
    if(css.display==='inline')continue;
    let fitted=null;
    if(el instanceof HTMLImageElement&&el.complete&&el.naturalWidth&&['cover','contain','scale-down'].includes(css.objectFit)){
      const w=el.clientWidth,h=el.clientHeight;
      if(w&&h){
        const max=css.objectFit==='cover'?Math.max:Math.min;
        let z=max(w/el.naturalWidth,h/el.naturalHeight);
        if(css.objectFit==='scale-down')z=Math.min(1,z);
        const dw=el.naturalWidth*z,dh=el.naturalHeight*z;
        const pos=css.objectPosition.split(' ');
        const offset=(v,space)=>v?.endsWith('%')?parseFloat(v)*space/100:parseFloat(v)||0;
        fitted=document.createElement('canvas');const d=Math.min(2,devicePixelRatio||1);
        fitted.width=Math.max(1,Math.round(w*d));fitted.height=Math.max(1,Math.round(h*d));
        const c=fitted.getContext('2d');c.scale(d,d);c.drawImage(el,offset(pos[0],w-dw),offset(pos[1],h-dh),dw,dh);
      }
    }
    const layout={};
    for(const prop of ['display','position','box-sizing','width','height','min-width','max-width','min-height','max-height','top','bottom','left','right','transform','transform-origin','opacity','visibility','overflow-x','overflow-y','flex','margin-top','margin-bottom','padding-top','padding-bottom']){
      layout[prop]=css.getPropertyValue(prop);
    }
    // The stage and its sibling panels use separate containing blocks in the editor.
    // Pin each visible panel to its measured viewport box in the export clone.
    if(['stage','sheet','editbar','colorbar','layers'].includes(el.id)){
      Object.assign(layout,{position:'fixed',left:rect.left+'px',top:rect.top+'px',right:'auto',bottom:'auto',
        width:rect.width+'px',height:rect.height+'px','box-sizing':'border-box',
        'margin-left':'0','margin-top':'0',transform:'none'});
    }
    const panel=el.closest('#sheet,#colorbar,#editbar,#layers');
    if(panel){
      // Place the panel on the viewport and its children in their measured boxes.
      // This also freezes a partially scrolled rail without a second scroll offset.
      const parent=el.parentElement;
      const base=parent.getBoundingClientRect();
      Object.assign(layout,{position:el===panel?'fixed':'absolute',
        left:(el===panel?rect.left:rect.left-base.left-parent.clientLeft)+'px',
        top:(el===panel?rect.top:rect.top-base.top-parent.clientTop)+'px',
        width:rect.width+'px',height:rect.height+'px','box-sizing':'border-box',
        right:'auto',bottom:'auto',margin:'0',transform:'none'});
      if(el.scrollWidth>el.clientWidth && el.clientWidth)layout['overflow-x']='hidden';
    }
    geometry.push({selector:key(el),layout,fitted,root:panel===el,pressed:press?.target===el});
  }
  const rails=[...document.querySelectorAll('[id]')].filter(el=>!el.closest('#sheet,#colorbar,#editbar,#layers')&&(el.scrollLeft||el.scrollTop))
    .map(el=>({id:el.id,left:el.scrollLeft,top:el.scrollTop}));
  const ranges=[...document.querySelectorAll('input[type=range]')].map(input=>{
    const r=input.getBoundingClientRect(),min=Number(input.min||0),max=Number(input.max||100);
    return {r,fraction:(input.valueAsNumber-min)/(max-min),rtl:getComputedStyle(input).direction==='rtl'};
  });
  const lenses=[];
  for(const lens of document.querySelectorAll('#beLensV133,#suriMaskLens188,#lipLens,#lipEraseLens')){
    const r=lens.getBoundingClientRect(),source=lens.querySelector('canvas');
    if(!r.width||!source?.width)continue;
    const image=document.createElement('canvas');image.width=source.width;image.height=source.height;
    const c=image.getContext('2d');c.drawImage(source,0,0);
    const ring=lens.querySelector('#beLensCursorV134');
    if(ring){c.beginPath();c.arc(image.width/2,image.height/2,ring.offsetWidth*image.width/(2*r.width),0,2*Math.PI);c.strokeStyle=getComputedStyle(ring).borderColor;c.lineWidth=image.width/r.width*1.5;c.stroke();}
    lenses.push({id:lens.id,r,image});
  }
  return doc=>{
    const style=doc.createElement('style');
    style.textContent='*,*::before,*::after{animation:none!important;transition:none!important;scroll-snap-type:none!important}';
    doc.head.append(style);
    for(const selector of hidden)doc.querySelector(selector)?.style.setProperty('display','none','important');
    const matches=geometry.map(item=>doc.querySelector(item.selector));
    let target=null;
    for(const [i,{layout,fitted,root,pressed}] of geometry.entries()){
      const el=matches[i];if(!el)continue;
      if(root){doc.body.append(el);el.style.setProperty('z-index',String(100000+i),'important')}
      if(pressed)target=el;
      if(el.closest('#sheet,#colorbar,#editbar,#layers')){el.scrollLeft=0;el.scrollTop=0}
      for(const [prop,value] of Object.entries(layout))el.style.setProperty(prop,value,'important');
      if(fitted){
        const css=doc.defaultView.getComputedStyle(el),copy=doc.createElement('canvas');
        for(let i=0;i<css.length;i++){const name=css[i];copy.style.setProperty(name,css.getPropertyValue(name));}
        copy.width=fitted.width;copy.height=fitted.height;copy.getContext('2d').drawImage(fitted,0,0);
        el.replaceWith(copy);
      }
    }
    for(const item of rails){
      const rail=doc.getElementById(item.id);if(!rail)continue;
      rail.scrollLeft=0;rail.scrollTop=0;
      for(const child of rail.children){child.style.translate='none';const transform=doc.defaultView.getComputedStyle(child).transform;child.style.setProperty('transform','translate('+(-item.left)+'px,'+(-item.top)+'px) '+(transform==='none'?'':transform),'important');}
    }
    [...doc.querySelectorAll('input[type=range]')].forEach((input,i)=>{
      const info=ranges[i];if(!info?.r.width)return;
      const bar=doc.createElement('span'),rect=info.r;
      bar.style.cssText='display:inline-block;box-sizing:border-box;position:relative;vertical-align:middle;align-self:center;width:'+rect.width+'px;height:'+rect.height+'px;flex:'+doc.defaultView.getComputedStyle(input).flex+';';
      const track=doc.createElement('span'),thumb=doc.createElement('span');
      const f=info.rtl?1-info.fraction:info.fraction,p=Math.round(100*f);
      track.style.cssText='position:absolute;left:0;right:0;top:50%;height:4px;margin-top:-2px;border-radius:4px;background:linear-gradient(to right,#168bf1 '+p+'%,#dedede '+p+'%)';
      thumb.style.cssText='position:absolute;left:calc('+p+'% + '+(8-16*f)+'px);top:50%;width:20px;height:16px;transform:translate(-50%,-50%);background:white;border:1px solid #ddd;border-radius:12px';
      if(input.closest('#colorbar,#sheet,#layers,#editbar')){
        for(const prop of ['position','left','top','margin','width','height'])
          bar.style.setProperty(prop,input.style.getPropertyValue(prop),'important');
      }
      bar.append(track,thumb);if(input===target)target=bar;input.replaceWith(bar);
    });
    for(const {id,r,image} of lenses){
      doc.getElementById(id)?.remove();
      const layer=doc.createElement('div');layer.style.cssText='position:fixed;box-sizing:border-box;z-index:2147483647;overflow:hidden;border:2px solid white;border-radius:50%;left:'+r.left+'px;top:'+r.top+'px;width:'+r.width+'px;height:'+r.height+'px';
      const copy=doc.createElement('canvas');copy.width=image.width;copy.height=image.height;copy.style.cssText='display:block;width:100%;height:100%';copy.getContext('2d').drawImage(image,0,0);layer.append(copy);doc.body.append(layer);
    }
    if(press){
      const r=target?.getBoundingClientRect();
      if(press.target && (!r?.width || !r.height))return;
      const x=r?r.left+press.fx*r.width:press.x;
      const y=r?r.top+press.fy*r.height:press.y;
      const mark=doc.createElement('canvas'),v=doc.defaultView;
      mark.width=v.innerWidth*2;mark.height=v.innerHeight*2;
      mark.style.cssText='position:fixed;inset:0;pointer-events:none;z-index:2147483647;width:'+v.innerWidth+'px;height:'+v.innerHeight+'px';
      const c=mark.getContext('2d');c.scale(2,2);
      if(r){
        c.beginPath();c.roundRect(r.left,r.top,r.width,r.height,Math.min(press.radius,r.width/2,r.height/2));
        c.fillStyle='rgba(228,61,127,.10)';c.fill();c.lineWidth=4;c.strokeStyle='white';c.stroke();
        c.lineWidth=2.4;c.strokeStyle='#d43879';c.stroke();
      }
      drawTouchHand(c,x,y,Math.min(v.innerWidth,v.innerHeight)*.075);
      doc.body.append(mark);
    }
  };
}
// Reclaim space where adjacent scenes are closest together in editing time.
function trimReplayFrames(frames, bytes, limit){
  if(bytes<=limit || frames.length<=2)return bytes;
  frames.sort((a,b)=>a.time-b.time||(a.serial||0)-(b.serial||0));
  while(bytes>limit*.95 && frames.length>2){
    let index=1,min=Infinity;
    for(let i=1;i<frames.length-1;i++){
      const prev=frames[i-1],cur=frames[i],next=frames[i+1];
      const transition=cur.pressed!==prev.pressed || cur.base!==prev.base;
      const cost=(next.time-prev.time+1)*(transition?4:1);
      if(cost<min){min=cost;index=i;}
    }
    bytes-=frames[index].data.length;
    frames.splice(index,1);
  }
  return bytes;
}
// Each frame holds references to compressed tiles. Repeated regions, including
// the underlying photo, share their storage across successive frames.
function replayTiles(canvas, state){
  const size=192, w=canvas.width, h=canvas.height;
  if(state.width!==w || state.height!==h){
    state.width=w;state.height=h;state.tiles=[];
  }
  const context=canvas.getContext('2d');
  const pixels=context.getImageData(0,0,w,h);
  const current=new Uint32Array(pixels.data.buffer);
  const previous=state.pixels;
  const tiles=[];
  for(let y=0;y<h;y+=size){
    for(let x=0;x<w;x+=size){
      const width=Math.min(size,w-x),height=Math.min(size,h-y);
      let tile=state.tiles[tiles.length];
      if(tile){
        outer:for(let row=y;row<y+height;row++){
          for(let i=row*w+x,end=i+width;i<end;i++){
            if(current[i]!==previous[i]){tile=null;break outer;}
          }
        }
      }
      if(!tile){
        const patch=document.createElement('canvas');
        patch.width=width;patch.height=height;
        patch.getContext('2d').drawImage(canvas,x,y,width,height,0,0,width,height);
        const blob=new Promise(resolve=>patch.toBlob(resolve,'image/jpeg',.94));
        tile={x,y,blob};
      }
      tiles.push(tile);
    }
  }
  state.pixels=current;state.tiles=tiles;
  return tiles;
}
function replayTileRenderer(){
  const canvas=document.createElement('canvas');
  let previous=[];
  return async frame=>{
    if(canvas.width!==frame.w || canvas.height!==frame.h){
      canvas.width=frame.w;canvas.height=frame.h;previous=[];
    }
    const context=canvas.getContext('2d');
    await Promise.all(frame.tiles.map(async(tile,i)=>{
      if(tile===previous[i])return;
      const blob=await tile.blob;
      const url=URL.createObjectURL(blob);
      try{
        const image=new Image();image.src=url;await image.decode();
        context.drawImage(image,tile.x,tile.y);
      }finally{URL.revokeObjectURL(url)}
    }));
    previous=frame.tiles;
    return canvas;
  };
}
// Capture the touch and the controls it belongs to in the same image.
// options.liteAppReplay (lips page, reel recordings): smaller captures, no capture
// during a touch/drag, at least 700ms between captures, and hard caps of 60 frames
// or 8MB so iOS Safari doesn't run out of memory. Default behaviour is unchanged.
function createAppReplay(dialog, clock, options) {
  let session, pending, timer;
  const transitions=new Set();
  const lite=options?.liteAppReplay===true;
  const LITE_MAX_FRAMES=60, LITE_MAX_BYTES=8*1024*1024, LITE_DEBOUNCE=700;
  let liteLastAt=-Infinity;
  function begin() {
    clearTimeout(timer);timer=0;
    liteLastAt=-Infinity;
    session={tileState:{},shots:[],press:null,serial:0,pointer:null,bytes:0,start:clock.read()};
    snap();
  }
  async function capture(state, press=state.press) {
    const {left,top,width,height}=replayViewport();
    if (!width || !height) return;
    const time=clock.read();
    const serial=++state.serial;
    try {
      const canvas=await html2canvas(document.body,{
        x:scrollX+left,y:scrollY+top,width,height,windowWidth:innerWidth,windowHeight:innerHeight,
        // Lite drops the touch marker overlay and caps the capture at 960px on the long
        // side with scale <= 1 (about a quarter of the pixels of the 2x capture).
        onclone:replayControls(lite?null:press),
        scale:lite?Math.min(1,960/Math.max(width,height)):Math.min(devicePixelRatio||1,2,1920/Math.max(width,height)),
        backgroundColor:'#ffffff',logging:false,useCORS:true,imageTimeout:3000,
        ignoreElements:el=>el===dialog || el.tagName==='IFRAME' || el.tagName==='VIDEO'
      });
      if(session!==state)return;
      const tiles=replayTiles(canvas,state.tileState);
      const shot={time,serial,tiles,w:canvas.width,h:canvas.height};
      if(lite)await weighLiteShot(state,shot);
      state.shots.push(shot);
      if(lite)trimLiteShots(state);
    } catch(err) {
      // In lite mode a failed capture (out of memory etc.) is skipped quietly so the
      // editor keeps working; frames captured so far are still saved.
      if(!lite)throw err;
    }
  }
  // Lite memory accounting: only tiles that changed since the previous frame add bytes.
  async function weighLiteShot(state, shot) {
    const prev=state.shots.at(-1);
    let size=0;
    await Promise.all(shot.tiles.map(async(tile,i)=>{
      if(prev && prev.tiles && prev.tiles[i]===tile)return;
      try{const blob=await tile.blob;size+=(blob && blob.size)||0}catch(_){}
    }));
    shot.data={length:size+1024};
    state.bytes=(state.bytes||0)+(size+1024);
  }
  function trimLiteShots(state) {
    // Keep at most 60 frames, then trim middle frames until the byte total fits 8MB.
    while(state.shots.length>LITE_MAX_FRAMES){
      let index=1,min=Infinity;
      for(let i=1;i<state.shots.length-1;i++){
        const cost=state.shots[i+1].time-state.shots[i-1].time+1;
        if(cost<min){min=cost;index=i;}
      }
      state.bytes-=state.shots[index].data?.length||0;
      state.shots.splice(index,1);
    }
    state.bytes=trimReplayFrames(state.shots,state.bytes,LITE_MAX_BYTES);
    if(state.bytes<0)state.bytes=0;
  }
  async function snap(){
    if(!session)return;
    if(pending){await pending;return}
    pending=capture(session).catch(()=>{}).finally(()=>{pending=null});
    await pending;
  }
  function schedule(){
    // Skip while a finger is down: this capture clones and paints the whole page and
    // is what made dragging feel heavy. It resumes as soon as the gesture ends.
    if(!session || dialog.open || timer || window.__suriHeavyDrag)return;
    if(lite){
      // Lite: never capture while a touch/drag is active or another capture is running,
      // and keep at least 700ms between captures.
      if(session.pointer!==null || pending)return;
      const wait=Math.max(16,LITE_DEBOUNCE-(clock.read()-liteLastAt));
      timer=setTimeout(async()=>{
        timer=0;
        if(dialog.open || session.pointer!==null)return;
        if(pending){pending.finally(()=>schedule());return}
        liteLastAt=clock.read();
        await snap();
      },wait);
      return;
    }
    timer=setTimeout(async()=>{
      timer=0;
      if(dialog.open)return;
      if(pending){schedule();return}
      await snap();
    },16);
  }
  // Clone the live DOM before the target click can replace the open panel.
  function captureControl(){
    if(!session || dialog.open)return;
    if(lite){schedule();return}
    const task=capture(session).catch(()=>{}).finally(()=>transitions.delete(task));
    transitions.add(task);
  }
  function endTouch(){
    if (!session || session.pointer === null) return;
    session.press=null;
    session.pointer=null;
  }
  function touch(e){
    if(!session || dialog.open || !e.isPrimary || !e.type.startsWith('pointer'))return;
    if(e.type==='pointerup'||e.type==='pointercancel'){
      if(session.pointer===e.pointerId)endTouch();
      return;
    }
    if(e.type==='pointerdown'){
      if(e.button!==0)return;
      session.pointer=e.pointerId;
    }else if(session.pointer!==e.pointerId)return;
    const target=e.target.closest('button,a[href],input,select,label,[role="button"],[role="tab"],.swatch,.card');
    const r=target?.getBoundingClientRect();
    session.press={x:e.clientX,y:e.clientY,target,fx:r?.width?(e.clientX-r.left)/r.width:0,
      fy:r?.height?(e.clientY-r.top)/r.height:0,radius:target?parseFloat(getComputedStyle(target).borderTopLeftRadius)||0:0};
    // A finger landing on the photo itself only starts a drag or a look; capturing that
    // full-page frame cost more than a frame and delayed the start of the drag. Controls
    // still capture their pressed state, and the state after the gesture is captured too.
    if(e.type==='pointerdown'){
      if(!target && e.target&&e.target.closest&&e.target.closest('#stage'))return;
      captureControl();
    }else schedule();
  }
  async function finish(){
    clearTimeout(timer);timer=0;
    const last=lite?capture(session).catch(()=>{}):capture(session);
    await Promise.all([...transitions,pending,last]);
    const shots=session?.shots||[];
    if(!shots.length)throw Error('app capture');
    return shots.slice().sort((a,b)=>a.time-b.time||a.serial-b.serial);
  }
  return {begin,schedule,captureControl,touch,endTouch,finish};
}
