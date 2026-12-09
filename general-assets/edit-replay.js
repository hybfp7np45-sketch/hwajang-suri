function installEditReplay(photo, paint) {
  const save = document.getElementById('save');
  const savePhoto = save.onclick;
  const supported = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', '저장');
  dialog.style.cssText = 'width:min(320px,88vw);border:0;border-radius:18px;padding:20px;color:#25394a;box-shadow:0 8px 40px #0003';
  dialog.innerHTML = '<strong>저장</strong><p role="status" style="line-height:1.5;font-size:14px"></p><div style="display:grid;gap:8px"></div>';
  document.body.append(dialog);
  const status = dialog.querySelector('p');
  const buttons = dialog.querySelector('div');
  let frames = [], bytes = 0, interval = 125, last = 0, awakeUntil = 0;
  let cursor = null, color = '', colorUntil = 0, job, result, captureFailed = false;

  function button(label, action) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.style.cssText = 'position:static;width:100%;height:auto;min-height:42px;padding:8px;border:1px solid #cadee9;border-radius:12px;background:#f4faff;color:#295772;font:inherit';
    b.onclick = action;
    buttons.append(b);
    return b;
  }

  function begin(image) {
    if (!supported) return;
    const scale = Math.min(1, 960 / Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width = Math.max(2, 2*Math.round(image.naturalWidth*scale/2));
    canvas.height = Math.max(2, 2*Math.round(image.naturalHeight*scale/2));
    frames = []; bytes = 0; interval = 125; last = 0; cursor = null; color = ''; captureFailed = false;
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    append(performance.now());
    wake();
  }

  function append(now) {
    const data = canvas.toDataURL('image/jpeg', .86);
    if (frames.at(-1)?.data === data) return;
    frames.push({time:now,data});
    bytes += data.length;
    // Retain the full session on long edits while reducing temporal detail.
    if (bytes > 24*1024*1024 && frames.length > 3) {
      frames = frames.filter((_,i)=>i%2===0 || i===frames.length-1);
      bytes = frames.reduce((sum,f)=>sum+f.data.length,0);
      interval = Math.min(1000,interval*1.5);
    }
  }

  function sample() {
    if (!frames.length || !photo.complete || !photo.naturalWidth) return;
    const now = performance.now();
    ctx.save();
    try {
      ctx.setTransform(1,0,0,1,0,0);
      paint(canvas);
      ctx.setTransform(1,0,0,1,0,0);
      if (cursor) {
        ctx.beginPath();
        ctx.arc(cursor.x*canvas.width,cursor.y*canvas.height,canvas.width*.014,0,2*Math.PI);
        ctx.strokeStyle='rgba(255,255,255,.9)'; ctx.lineWidth=2; ctx.stroke();
      }
      if (color && now<colorUntil) {
        ctx.beginPath(); ctx.arc(canvas.width*.93,canvas.height-canvas.width*.07,canvas.width*.025,0,2*Math.PI);
        ctx.fillStyle=color; ctx.fill(); ctx.strokeStyle='white'; ctx.lineWidth=2; ctx.stroke();
      }
      append(now);
    } catch { captureFailed = true; } finally { ctx.restore(); }
    last=now;
  }
  let timer;
  function wake() {
    if (!frames.length || dialog.open) return;
    awakeUntil=performance.now()+1200;
    if (!timer) timer=setTimeout(tick,16);
  }
  function tick() {
    timer=0;
    if (dialog.open || document.hidden) return;
    const now=performance.now();
    if (now-last>=interval) sample();
    if (now<awakeUntil) timer=setTimeout(tick,interval);
  }
  window.editReplay={begin};
  photo.addEventListener('load',wake);
  for (const type of ['pointerdown','pointermove','pointerup','pointercancel','click','input','change']) {
    document.addEventListener(type,e=>{
      if (dialog.open || (type==='pointermove' && !e.buttons)) return;
      if (type==='pointerup' || type==='pointercancel') cursor=null;
      if ((type==='pointerdown'||type==='pointermove') && e.target.closest('#stage,.stage')) {
        const r=photo.getBoundingClientRect();
        const scale=Math.min(r.width/photo.naturalWidth,r.height/photo.naturalHeight);
        const w=scale*photo.naturalWidth,h=scale*photo.naturalHeight;
        const x=(e.clientX-r.left-(r.width-w)/2)/w, y=(e.clientY-r.top-(r.height-h)/2)/h;
        cursor=x>=0&&x<=1&&y>=0&&y<=1?{x,y}:null;
      }
      const swatch=e.target.closest('.swatch');
      if(type==='click' && swatch){
        color=swatch.dataset.c || swatch.querySelector('.chip')?.style.getPropertyValue('--c') || '';
        colorUntil=performance.now()+800;
      }
      wake();
    },true);
  }
  function close() { dialog.close(); }
  dialog.addEventListener('close',()=>{ if(job)job.abort(); result=null; });
  save.onclick=()=>{
    if (!photo.naturalWidth || photo.style.display==='none') return savePhoto.call(save);
    cursor=null; color=''; sample();
    buttons.replaceChildren();
    status.textContent=supported?'사진이나 편집 과정을 저장하세요.':'이 브라우저에서는 사진 저장을 사용할 수 있어요.';
    button('사진 저장',()=>{close(); savePhoto.call(save)});
    if(supported){
      button('일반 영상 저장',()=>encode(1));
      button('타임랩스 저장 · 4배속',()=>encode(4));
    }
    button('닫기',close);
    dialog.showModal();
  };

  async function encode(speed) {
    if(job)return;
    if(!frames.length || captureFailed){status.textContent='편집 장면을 읽을 수 없어요. 사진을 다시 열어 주세요.';return}
    const controller=new AbortController();
    job=controller;
    const output=document.createElement('canvas');
    output.width=canvas.width; output.height=canvas.height;
    const out=output.getContext('2d');
    let stream,recorder;
    try {
      buttons.replaceChildren(); button('취소',close);
      status.textContent='영상을 만드는 중이에요. 이 화면을 열어 두세요.';
      const kind=['video/mp4','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));
      stream=output.captureStream(24);
      recorder=new MediaRecorder(stream,kind?{mimeType:kind}:undefined);
      const chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      const stopped=new Promise(resolve=>{recorder.onstop=resolve});
      let failed=false;
      recorder.onerror=()=>{failed=true;controller.abort()};
      const sequence=frames.slice();
      let due=0;
      for(let i=0;i<sequence.length;i++){
        if(controller.signal.aborted)break;
        const img=new Image();img.src=sequence[i].data;await img.decode();
        if(controller.signal.aborted)break;
        out.drawImage(img,0,0);
        if(i===0){recorder.start();due=performance.now()}
        const gap=sequence[i+1]?Math.min(1000,sequence[i+1].time-sequence[i].time):1200;
        due+=Math.max(i===0?450:42,gap/speed);
        // Refresh still frames so captureStream also encodes the ending hold.
        do {
          await new Promise(r=>setTimeout(r,42));
          out.drawImage(img,0,0);
        } while(performance.now()<due && !controller.signal.aborted);
        status.textContent='영상 만들기 '+Math.round(100*(i+1)/sequence.length)+'%';
      }
      if(recorder.state!=='inactive'){recorder.stop();await stopped}
      if(failed)throw new Error('recording');
      if(controller.signal.aborted)return;
      if(!chunks.length)throw new Error('empty');
      const mime=recorder.mimeType||chunks[0].type;
      const ext=mime.includes('mp4')?'mp4':'webm';
      result=new File(chunks,'화장수리-'+(speed===1?'편집과정':'타임랩스')+'-'+Date.now()+'.'+ext,{type:mime.split(';')[0]});
      buttons.replaceChildren();
      status.textContent='영상이 준비됐어요.';
      button('영상 저장 또는 공유',async()=>{
        const file=result;
        if(navigator.canShare?.({files:[file]})){
          try{await navigator.share({files:[file]});return}catch(e){if(e.name==='AbortError')return}
        }
        const url=URL.createObjectURL(file);
        const a=document.createElement('a');a.href=url;a.download=file.name;document.body.append(a);a.click();a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),60000);
      });
      button('닫기',close);
    } catch {
      if(dialog.open){status.textContent='영상을 만들지 못했어요. 다시 시도해 주세요.';buttons.replaceChildren();button('다시 시도',()=>encode(speed));button('닫기',close)}
    } finally {
      if(recorder && recorder.state!=='inactive')recorder.stop();
      stream?.getTracks().forEach(t=>t.stop());
      job=null;
    }
  }
}
