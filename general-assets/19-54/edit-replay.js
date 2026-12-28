// 입술 라이트/다크 페이지는 iOS Safari 메모리 핫픽스(e2c4e4e)로 app-replay.js를 더 이상
// 로드하지 않는다. app-replay.js에 정의되어 있던 아래 전역 함수는 그대로 내장하고,
// 눈썹 페이지(20-7)처럼 app-replay.js가 먼저 로드된 경우에는 중복 정의하지 않는다.
if (typeof window.trimReplayFrames !== 'function') {
  window.trimReplayFrames = function trimReplayFrames(frames, bytes, limit){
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
  };
}

function installEditReplay(photo, paint, options) {
  const disableAppReplay = !!(options && options.disableAppReplay) || window.ASSIFIT_DISABLE_APP_REPLAY === true;
  const save = document.getElementById('save');
  const savePhoto = save.onclick;
  const supported = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  // Dark pages use :root{color-scheme:dark}; follow it so the save dialog stays readable
  // in both themes (the button/select colors are inline, so swap the palette here).
  const darkTheme = /dark/i.test(getComputedStyle(document.documentElement).colorScheme || '');
  const palette = darkTheme
    ? {dialog:'background:#0B0B0D;color:#EDEDEF;border:1px solid rgba(255,255,255,.1);box-shadow:0 18px 46px rgba(0,0,0,.55)', status:'color:#A0A6B0', field:'background:#1C1C1E;border:1px solid rgba(255,255,255,.14);color:#EDEDEF', button:'border:1px solid rgba(255,255,255,.12);background:#1C1C1E;color:#EDEDEF', ring:'#F06292'}
    : {dialog:'color:#25394a;box-shadow:0 8px 40px #0003', status:'', field:'border:1px solid #cadee9;background:white;color:#295772', button:'border:1px solid #cadee9;background:#f4faff;color:#295772', ring:'#72c7f2'};
  if (!document.getElementById('suriSaveDialogStyle')) {
    const style = document.createElement('style');
    style.id = 'suriSaveDialogStyle';
    style.textContent = 'dialog.suri-save-dialog button:focus,dialog.suri-save-dialog select:focus{outline:none}dialog.suri-save-dialog button:focus-visible,dialog.suri-save-dialog select:focus-visible{outline:2px solid ' + palette.ring + ';outline-offset:2px}' + (darkTheme ? 'dialog.suri-save-dialog::backdrop{background:rgba(0,0,0,.72)}' : '');
    document.head.append(style);
  }
  const dialog = document.createElement('dialog');
  dialog.classList.add('suri-save-dialog');
  dialog.setAttribute('aria-label', '저장');
  dialog.style.cssText = 'width:min(240px,88vw);border:0;border-radius:18px;padding:14px;font-size:12px;' + palette.dialog;
  dialog.innerHTML = '<strong>저장</strong><p role="status" style="line-height:1.5;font-size:10.5px;' + palette.status + '"></p><div style="display:grid;gap:5px"></div>';
  document.body.append(dialog);
  const status = dialog.querySelector('p');
  const buttons = dialog.querySelector('div');
  const quality=document.createElement('select');
  quality.setAttribute('aria-label','영상 저장 크기');
  quality.innerHTML='<option value="full">영상 크기 · 고화질</option><option value="compact">작은 파일 · 최대 1280px</option>';
  quality.style.cssText='display:block;width:100%;margin-bottom:5px;font:inherit;font-size:10.5px;padding:3px;border-radius:7px;' + palette.field;
  status.after(quality);
  let frames = [], bytes = 0, interval = 125, last = 0, awakeUntil = 0;
  const clock=createReplayClock();
  const screenReplay=disableAppReplay?{begin(){},schedule(){},captureControl(){},touch(){},endTouch(){},finish(){return Promise.resolve([])}}:createAppReplay(dialog,clock);
  let frozen=null;
  let base, baseSource;
  let job, result, captureFailed = false;

  function button(label, action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'position:static;width:100%;height:auto;min-height:30px;padding:4px 6px;border-radius:12px;' + palette.button + ';font:inherit;font-size:10.5px';
    b.onclick = action;
    buttons.append(b);
    return b;
  }

  function begin(image) {
    if (!supported) return;
    const scale = Math.min(1, 3840 / Math.max(image.naturalWidth,image.naturalHeight), Math.sqrt(8294400/(image.naturalWidth*image.naturalHeight)));
    canvas.width = Math.max(2, 2*Math.round(image.naturalWidth*scale/2));
    canvas.height = Math.max(2, 2*Math.round(image.naturalHeight*scale/2));
    frames = []; bytes = 0; interval = 125; last = 0; captureFailed = false;
    clock.reset();frozen=null;
    baseSource=null;
    cachePhoto(image);
    screenReplay.begin();
    append(clock.read());
    wake();
  }

  function cachePhoto(image) {
    const source=image.currentSrc || image.src;
    if(source===baseSource)return;
    const background=document.createElement('canvas');
    background.width=canvas.width; background.height=canvas.height;
    const c=background.getContext('2d');
    c.imageSmoothingQuality='high';
    c.drawImage(image,0,0,background.width,background.height);
    base=background; baseSource=source;
  }

  function append(now) {
    const data = canvas.toDataURL('image/png');
    if (frames.at(-1)?.data === data && frames.at(-1).base === base) return;
    frames.push({time:now,data,base});
    bytes += data.length;
    bytes=trimReplayFrames(frames,bytes,24*1024*1024);
  }

  function sample() {
    if (!frames.length || !photo.complete || !photo.naturalWidth) return;
    const now = performance.now();
    ctx.save();
    try {
      ctx.setTransform(1,0,0,1,0,0);
      cachePhoto(photo);
      ctx.clearRect(0,0,canvas.width,canvas.height);
      paint(canvas);
      ctx.setTransform(1,0,0,1,0,0);
      append(clock.read());
    } catch { captureFailed = true; } finally { ctx.restore(); }
    last=now;
  }
  let timer;
  function wake() {
    if (!frames.length || dialog.open || frozen) return;
    awakeUntil=performance.now()+1200;
    if (!timer) timer=setTimeout(tick,16);
  }
  function tick() {
    timer=0;
    if (dialog.open || document.hidden || frozen) return;
    // A finger held on the screen (dragging a brow, pinching, using a slider) is
    // excluded: the full-size composite and the app screen capture cost more than a
    // frame, which made dragging stutter. The next tick after release samples the
    // state the gesture ended on.
    const now=performance.now();
    if (now-last>=interval && !window.__suriHeavyDrag){sample();screenReplay.schedule()}
    if (now<awakeUntil) timer=setTimeout(tick,interval);
  }
  window.editReplay={begin};
  photo.addEventListener('load',wake);
  for (const type of ['pointerdown','pointermove','pointerup','pointercancel','click','input','change']) {
    document.addEventListener(type,e=>{
      if (dialog.open || (type==='pointermove' && !e.buttons)) return;
      if (!frames.length) return;
      if (e.target.closest?.('#save,dialog')) { screenReplay.endTouch(); return; }
      clock.touch();frozen=null;
      screenReplay.touch(e);
      if(e.type==='click')requestAnimationFrame(()=>{if(!frozen)screenReplay.captureControl()});
      wake();
    },true);
  }
  window.addEventListener('blur',screenReplay.endTouch);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)screenReplay.endTouch()});
  function close() { if(job)job.abort(); result=null; dialog.close(); }
  dialog.addEventListener('cancel',event=>{event.preventDefault();close()});
  save.onclick=()=>{
    if (!photo.naturalWidth || photo.style.display==='none') return savePhoto.call(save);
    quality.hidden=!supported;
    if(supported && !frozen){
      clock.pause();clearTimeout(timer);timer=0;
      sample();
      frozen={end:clock.read(),photo:frames.slice(),app:screenReplay.finish()};
      frozen.app.catch(()=>{});
    }
    buttons.replaceChildren();
    status.textContent=supported?'사진이나 편집 과정을 저장하세요.':'이 브라우저에서는 사진 저장을 사용할 수 있어요.';
    button('사진 저장',()=>{close(); savePhoto.call(save)});
    if(supported){
      if(!disableAppReplay)button('앱 전체 영상 저장',()=>encode(1,true));
      button('사진만 영상 저장',()=>encode(1,false));
      if(!disableAppReplay)button('앱 전체 타임랩스 저장',()=>encode(4,true));
      button('사진만 타임랩스 저장',()=>encode(4,false));
    }
    button('닫기',close);
    dialog.showModal();
  };

  async function encode(speed,wholeApp) {
    if(job)return;
    if(!frames.length || (!wholeApp && captureFailed)){status.textContent='편집 장면을 읽을 수 없어요. 사진을 다시 열어 주세요.';return}
    const controller=new AbortController();
    job=controller;
    const output=document.createElement('canvas');
    output.width=canvas.width; output.height=canvas.height;
    const out=output.getContext('2d');
    let stream,recorder;
    try {
      quality.hidden=true;buttons.replaceChildren(); button('취소',close);
      status.textContent='영상을 만드는 중이에요. 이 화면을 열어 두세요.';
      const snapshot=frozen;

      const captured=wholeApp?await snapshot.app:snapshot.photo;
      const sequence=replaySequence(captured,snapshot.end,speed);
      if(controller.signal.aborted)return;
      if(wholeApp){
        output.width=Math.max(2,Math.round(sequence[0].w/2)*2);
        output.height=Math.max(2,Math.round(sequence[0].h/2)*2);
      }
      const small=quality.value==='compact';
      const maxSide=small?1280:Math.max(output.width,output.height);
      const ratio=Math.min(1,maxSide/Math.max(output.width,output.height));
      output.width=Math.max(2,2*Math.round(output.width*ratio/2));
      output.height=Math.max(2,2*Math.round(output.height*ratio/2));
      const bitrate=Math.max(2200000,Math.min(small?7000000:32000000,output.width*output.height*(small?4:6)));
      const renderTiles=typeof replayTileRenderer==='function'?replayTileRenderer():null;
      let lastData,lastImage;
      async function prepare(frame){
        if(wholeApp){
          if(frame.tiles!==lastData){lastImage=await renderTiles(frame);lastData=frame.tiles;}
        }else if(frame.data!==lastData){
          const img=new Image();img.src=frame.data;await img.decode();
          lastData=frame.data;lastImage=img;
        }
        const img=lastImage;
        return ()=>{
          out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high';
          if(!wholeApp){
            out.drawImage(frame.base,0,0,output.width,output.height);
            out.drawImage(img,0,0,output.width,output.height);return;
          }
          const scale=Math.min(output.width/img.width,output.height/img.height);
          const w=img.width*scale,h=img.height*scale,x=(output.width-w)/2,y=(output.height-h)/2;
          out.fillStyle='#fff';out.fillRect(0,0,output.width,output.height);out.drawImage(img,x,y,w,h);

        };
      }
      async function fastMP4(){
        if(!window.VideoEncoder||!window.VideoFrame||!window.Mp4Muxer)return null;
        const config={codec:'avc1.420033',width:output.width,height:output.height,bitrate,framerate:24,latencyMode:'realtime',avc:{format:'avc'}};
        if(!(await VideoEncoder.isConfigSupported(config)).supported)return null;
        const target=new Mp4Muxer.ArrayBufferTarget();
        const mux=new Mp4Muxer.Muxer({target,video:{codec:'avc',width:output.width,height:output.height},fastStart:'in-memory',firstTimestampBehavior:'offset'});
        let failure;
        const enc=new VideoEncoder({output:(chunk,meta)=>mux.addVideoChunk(chunk,meta),error:e=>{failure=e}});
        try{
          enc.configure(config);
          for(let i=0;i<sequence.length;i++){
            if(controller.signal.aborted)throw Error('cancel');
            (await prepare(sequence[i]))();
            const us=sequence[i].duration;
            const frame=new VideoFrame(output,{timestamp:sequence[i].timestamp,duration:us});
            try{enc.encode(frame,{keyFrame:i===0||i%45===0})}finally{frame.close()}

            if(enc.encodeQueueSize>4)await enc.flush();
            if(failure)throw failure;
            status.textContent='영상 만들기 '+Math.round(100*(i+1)/sequence.length)+'%';
          }
          await enc.flush();if(failure)throw failure;
          mux.finalize();return new Blob([target.buffer],{type:'video/mp4'});
        }finally{if(enc.state!=='closed')enc.close()}
      }
      let movie;
      try{movie=await fastMP4()}catch{movie=null}
      if(controller.signal.aborted)return;
      if(!movie){
      const kind=['video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
      stream=output.captureStream(24);
      const track=stream.getVideoTracks()[0];
      const options={videoBitsPerSecond:bitrate};
      if(kind)options.mimeType=kind;
      recorder=new MediaRecorder(stream,options);
      const chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      const stopped=new Promise(resolve=>{recorder.onstop=resolve});
      let failed=false;
      recorder.onerror=()=>{failed=true;controller.abort()};

      const total=(sequence.at(-1).timestamp+sequence.at(-1).duration)/1000;
      let index=0;
      let drawFrame=await prepare(sequence[0]);
      drawFrame();recorder.start(250);
      const started=performance.now();
      while(!controller.signal.aborted){
        const elapsed=performance.now()-started;
        if(elapsed>=total)break;
        while(index+1<sequence.length && sequence[index+1].timestamp/1000<=elapsed)index++;
        drawFrame=await prepare(sequence[index]);
        if(controller.signal.aborted || performance.now()-started>=total)break;
        drawFrame();track.requestFrame?.();
        status.textContent='영상 만들기 '+Math.round(100*(performance.now()-started)/total)+'%';
        await new Promise(resolve=>setTimeout(resolve,Math.max(0,Math.min(1000/24,total-(performance.now()-started)))));
      }
      if(recorder.state!=='inactive'){
        recorder.stop();track.stop();
        let timeout;
        try{await Promise.race([stopped,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('video finalize')),8000)})])}finally{clearTimeout(timeout)}
      }
      if(failed)throw new Error('recording');
      if(controller.signal.aborted)return;
      if(!chunks.length)throw new Error('empty');
      const mime=recorder.mimeType||chunks[0].type;
      movie=new Blob(chunks,{type:mime.split(';')[0]});
      }
      const mime=movie.type;
      const ext=mime.includes('mp4')?'mp4':'webm';
      result=new File([movie],'화장수리-'+(wholeApp?'앱전체-':'사진만-')+(speed===1?'편집과정':'타임랩스')+'-'+Date.now()+'.'+ext,{type:mime.split(';')[0]});
      buttons.replaceChildren();
      status.textContent='영상이 준비됐어요.';
      button('영상 저장 또는 공유',async()=>{
        const file=result;
        if(navigator.canShare?.({files:[file]})){
          try{await navigator.share({files:[file]});close();return}catch(e){if(e.name==='AbortError')return}
        }
        const url=URL.createObjectURL(file);
        const a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();close();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
      });
      button('닫기',close);
    } catch {
      if(dialog.open){status.textContent='영상을 만들지 못했어요. 다시 시도해 주세요.';buttons.replaceChildren();button('다시 시도',()=>encode(speed,wholeApp));button('닫기',close)}
    } finally {
      if(recorder && recorder.state!=='inactive')recorder.stop();
      stream?.getTracks().forEach(t=>t.stop());
      job=null;
    }
  }
}
