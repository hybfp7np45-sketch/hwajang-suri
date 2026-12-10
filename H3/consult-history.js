(function(){
'use strict';
const kind=location.pathname.includes('lips-ai')?'lip':'brow';
const sessionKey='assifit_consult_history_'+kind,saveKey='assifit_consult_'+kind;
let history=[];try{history=JSON.parse(sessionStorage.getItem(sessionKey)||'[]');if(!Array.isArray(history))history=[];}catch(_){history=[];}
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const label=el=>clean(el&&(el.getAttribute('aria-label')||el.dataset.name||el.textContent));
const selected=sel=>[...document.querySelectorAll(sel)].find(el=>el.matches('.sel,.selected,[aria-pressed="true"],[aria-selected="true"]'))||document.querySelector(sel+'.sel')||document.querySelector(sel+'.selected');
function record(el){const v=label(el);if(!v||v.length>80||history[history.length-1]===v)return;history.push(v);if(history.length>40)history=history.slice(-40);sessionStorage.setItem(sessionKey,JSON.stringify(history));}
function summary(){const vals=history.filter((v,i,a)=>i===0||v!==a[i-1]).slice(-16);return '[비교 이력] '+(vals.length?vals.join(' → '):'상담 중 선택 변경 없음');}
function browFinal(){const design=label(selected('.design-card[data-male],.design-card'))||'미선택',lastB=[...document.querySelectorAll('#world .brow')].pop(),parts=clean(lastB&&lastB.dataset.name).split('·').map(x=>x.trim()),tech=parts[1]||'미선택',sw=lastB&&lastB.dataset.color?label([...document.querySelectorAll('.swatch')].find(x=>x.getAttribute('aria-label')===lastB.dataset.color))||lastB.dataset.color:'색상 미선택',side=document.querySelector('#browPlacementSide'),sideText=clean(side&&((side.selectedOptions&&side.selectedOptions[0]&&side.selectedOptions[0].textContent)||side.value)||'양쪽'),opacity=document.querySelector('#intensity')&&document.querySelector('#intensity').value;return sideText+' · '+design+' · '+tech+' · '+sw+(opacity?' '+opacity+'%':'');}
function lipFinal(){const vals=[...document.querySelectorAll('#color-panel .swatch[aria-pressed="true"]')].map(label).filter(Boolean);return (vals[vals.length-1]||'현재 선택 상태').replace(/([A-Za-z])([가-힣])/g,'$1 $2').replace(/([가-힣])([A-Za-z])/g,'$1 $2');}
function save(){const text=summary()+'\n[최종 확정] '+(kind==='brow'?browFinal():lipFinal());localStorage.setItem(saveKey,JSON.stringify({at:new Date().toISOString(),text}));sessionStorage.removeItem(sessionKey);history.length=0;const n=document.createElement('div');n.textContent='상담 이력을 기록지용으로 저장했습니다.';n.style.cssText='position:fixed;top:34px;right:12px;z-index:2147483647;background:#3c8fb6;color:#fff;padding:10px 14px;border-radius:12px;font-size:13px';document.body.append(n);setTimeout(()=>n.remove(),1800);}
document.addEventListener('click',e=>{const el=e.target.closest('.design-card,.card.tech-card,.swatch,.design-card[data-male]');if(!el||el.closest('#paletteBuilder'))return;record(el);},true);
const btn=document.createElement('button');btn.type='button';btn.textContent='상담 확정(기록지에 저장)';btn.style.cssText='position:fixed;right:12px;top:34px;z-index:2147483000;border:1px solid #b9ddea;background:#3c8fb6;color:#fff;border-radius:12px;padding:9px 11px;font-size:11px;font-weight:700';btn.onclick=save;document.body.append(btn);
window.assifitConsultHistory={record,save,summary};
})();