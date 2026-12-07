(function(){
  'use strict';
  function points(el){
    try{const p=JSON.parse(el.dataset.areaPoints||'null');if(Array.isArray(p)&&p.length===4)return p;}
    catch(_){ }
    return [[0,0],[100,0],[100,100],[0,100]];
  }
  function warp(el){
    const target=el.querySelector('svg,img');if(!target)return;
    const p=points(el);target.style.clipPath='polygon('+p.map(x=>x[0]+'% '+x[1]+'%').join(',')+')';
    const xs=p.map(x=>x[0]),ys=p.map(x=>x[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys);
    const sx=Math.max(.35,(maxX-minX)/100),sy=Math.max(.35,(maxY-minY)/100),tx=(minX+maxX)/2-50,ty=(minY+maxY)/2-50;
    target.style.transform='translate('+tx+'%,'+ty+'%) scale('+sx+','+sy+')';target.style.transformOrigin='50% 50%';
  }
  function close(el){
    el?.querySelectorAll('.brow-area-v201-handle,.brow-area-v201-label').forEach(x=>x.remove());
    el?.classList.remove('area-editing');
  }
  function open(el,button){
    if(!el||/^기존 눈썹 /.test(el.dataset.name||''))return;
    if(el.classList.contains('area-editing')){close(el);button.textContent='↔ 영역 조정';return;}
    el.classList.add('area-editing');const p=points(el);el.dataset.areaPoints=JSON.stringify(p);
    p.forEach((_,i)=>{const h=document.createElement('button');h.type='button';h.className='brow-area-v201-handle';h.dataset.i=i;el.appendChild(h);
      let drag=false;h.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();drag=true;h.setPointerCapture?.(e.pointerId);});
      const end=e=>{if(!drag)return;drag=false;};h.addEventListener('pointerup',end);h.addEventListener('pointercancel',end);
      h.addEventListener('pointermove',e=>{if(!drag)return;const r=el.getBoundingClientRect(),q=points(el);q[i]=[Math.max(0,Math.min(100,(e.clientX-r.left)/r.width*100)),Math.max(0,Math.min(100,(e.clientY-r.top)/r.height*100))];el.dataset.areaPoints=JSON.stringify(q);warp(el);render(el);});
    });
    const label=document.createElement('span');label.className='brow-area-v201-label';label.textContent='눈썹 영역 조정';el.appendChild(label);button.textContent='✓ 영역 완료';warp(el);render(el);
  }
  function render(el){if(!el)return;const p=points(el);el.querySelectorAll('.brow-area-v201-handle').forEach((h,i)=>{h.style.left=p[i][0]+'%';h.style.top=p[i][1]+'%';});}
  function install(){
    const editbar=document.getElementById('editbar');if(!editbar||document.getElementById('areaAdjustV201'))return;
    const style=document.createElement('style');style.textContent='.brow.area-editing{outline:1px dashed #d94f7c!important;overflow:visible!important}.brow-area-v201-handle{position:absolute!important;width:14px!important;height:14px!important;padding:0!important;margin:-7px 0 0 -7px!important;border:2px solid #d94f7c!important;background:#fff!important;border-radius:50%!important;z-index:2147483000!important;display:block!important;touch-action:none!important;box-shadow:0 1px 4px #0003!important}.brow-area-v201-handle:after{content:"";position:absolute;inset:-10px}.brow-area-v201-label{position:absolute;left:50%;top:-28px;transform:translateX(-50%);white-space:nowrap;background:#d94f7c;color:#fff;border-radius:10px;padding:3px 7px;font:11px sans-serif;z-index:2147483001;pointer-events:none}';document.head.appendChild(style);
    const b=document.createElement('button');b.id='areaAdjustV201';b.type='button';b.textContent='↔ 영역 조정';editbar.insertBefore(b,editbar.firstChild);b.onclick=()=>open(document.querySelector('.brow.selected'),b);
    document.addEventListener('click',e=>{const el=e.target.closest?.('.brow');if(el&&!el.classList.contains('area-editing'))warp(el);});
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
