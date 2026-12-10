(function(){
'use strict';
const KEY='assifit_latest_consult_summary';
const kind=location.pathname.includes('lips-ai')?'lip':'brow';
const history=[];let last='';
const text=el=>(el?.getAttribute('aria-label')||el?.dataset?.name||el?.textContent||'').replace(/\s+/g,' ').trim();
function record(value){value=text(value);if(!value||value.length>80||/줌|확대|축소|이동|드래그|되돌리기|저장|닫기|카메라|사진/.test(value))return;if(value===last)return;last=value;history.push(value);if(history.length>40)history.shift();}
function summary(){const compact=history.filter((v,i,a)=>i===0||v!==a[i-1]);const tail=compact.slice(-12);return `[비교 이력] ${tail.join(' → ')}`;}
function save(){const values=summary();const final=last?`\n[최종 확정] ${last}`:'';localStorage.setItem(KEY,values+final);const n=document.createElement('div');n.textContent='상담 이력을 기록지용으로 저장했습니다.';n.style.cssText='position:fixed;top:18px;left:50%;transform:translateX(-50%);z-index:2147483647;background:#3c8fb6;color:white;padding:10px 14px;border-radius:12px;font-size:13px';document.body.append(n);setTimeout(()=>n.remove(),1800);}
document.addEventListener('click',e=>{const b=e.target.closest('button,[role=button],.card,.swatch,.design-card');if(!b)return;if(/상담 확정/.test(b.textContent||''))return;record(b);},true);
const btn=document.createElement('button');btn.type='button';btn.textContent='상담 확정(기록지에 저장)';btn.style.cssText='position:fixed;right:12px;top:10px;z-index:2147483000;border:1px solid #b9ddea;background:#3c8fb6;color:#fff;border-radius:12px;padding:9px 11px;font-size:11px;font-weight:700';btn.onclick=save;document.body.append(btn);
window.assifitConsultHistory={record,save,summary};
})();
