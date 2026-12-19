(function(){
'use strict';
const kind=location.pathname.includes('lips-ai')?'lip':'brow';
const sessionKey='assifit_consult_history_'+kind,saveKey='assifit_consult_'+kind;
let history=[];try{history=JSON.parse(sessionStorage.getItem(sessionKey)||'[]');if(!Array.isArray(history))history=[];}catch(_){history=[];}
const clean=s=>String(s||'').replace(/\s+/g,' ').trim();
const label=el=>clean(el&&(el.getAttribute('aria-label')||el.dataset.name||el.textContent));
const selected=sel=>[...document.querySelectorAll(sel)].find(el=>el.matches('.sel,.selected,[aria-pressed="true"],[aria-selected="true"]'))||document.querySelector(sel+'.sel')||document.querySelector(sel+'.selected');
function spaceNames(s){return String(s||'').replace(/([A-Za-z])([가-힣])/g,'$1 $2').replace(/([가-힣])([A-Za-z])/g,'$1 $2');}
function record(el){const v=spaceNames(label(el));if(!v||v.length>80||history[history.length-1]===v)return;history.push(v);if(history.length>40)history=history.slice(-40);sessionStorage.setItem(sessionKey,JSON.stringify(history));if(typeof readyToMove!=='undefined'&&readyToMove){readyToMove=false;syncConsultButton();}}
function summary(){const vals=history.filter((v,i,a)=>i===0||v!==a[i-1]).slice(-16);return '[비교 이력] '+(vals.length?vals.join(' → '):'상담 중 선택 변경 없음');}
function browColorName(color){if(!color)return'';const key=String(color).trim().toLowerCase(),swatches=[...document.querySelectorAll('.swatch')];const hit=swatches.find(x=>x.dataset.browColor&&String(x.dataset.browColor).trim().toLowerCase()===key);if(!hit)return String(color).trim();const nameField=hit.parentElement&&hit.parentElement.querySelector('.brow-name'),typed=clean(nameField&&nameField.value);return typed||clean(hit.getAttribute('aria-label'))||String(hit.dataset.browColor||color).trim();}
function browFinal(){const design=label(selected('.design-card[data-male],.design-card'))||'미선택',lastB=[...document.querySelectorAll('#world .brow')].pop(),parts=clean(lastB&&lastB.dataset.name).split('·').map(x=>x.trim()),tech=parts[1]||'미선택',browColor=lastB&&(lastB.dataset.color||lastB.dataset.browColor),sw=browColor?browColorName(browColor)||'색상 미선택':'색상 미선택',side=document.querySelector('#browPlacementSide'),sideText=clean(side&&((side.selectedOptions&&side.selectedOptions[0]&&side.selectedOptions[0].textContent)||side.value)||'양쪽'),opacity=document.querySelector('#intensity')&&document.querySelector('#intensity').value;return sideText+' · '+design+' · '+tech+' · '+sw+(opacity?' '+opacity+'%':'');}
function lipFinal(){const vals=[...document.querySelectorAll('#color-panel .swatch[aria-pressed="true"]')].map(label).filter(Boolean);return (vals[vals.length-1]||'현재 선택 상태').replace(/([A-Za-z])([가-힣])/g,'$1 $2').replace(/([가-힣])([A-Za-z])/g,'$1 $2');}
function save(){const text=summary()+'\n[최종 확정] '+(kind==='brow'?browFinal():lipFinal());localStorage.setItem(saveKey,JSON.stringify({at:new Date().toISOString(),text}));sessionStorage.removeItem(sessionKey);history.length=0;const n=document.createElement('div');n.textContent='상담 이력을 기록지용으로 저장했습니다.';n.style.cssText='position:fixed;top:34px;right:12px;z-index:2147483647;background:#3c8fb6;color:#fff;padding:10px 14px;border-radius:12px;font-size:13px';document.body.append(n);setTimeout(()=>n.remove(),1800);}
document.addEventListener('click',e=>{const el=e.target.closest('.design-card,.card.tech-card,.swatch,.design-card[data-male]');if(!el||el.closest('#paletteBuilder'))return;record(el);},true);
let readyToMove=false;
/* 페이지 HTML에 이미 '상담 확정' 버튼이 있으면 그 버튼을 그대로 쓴다(스크립트가 늦게 와도 버튼이 사라지지 않게). */
const btn=document.getElementById('suriConsultConfirm')||document.createElement('button');btn.type='button';btn.id='suriConsultConfirm';
const saveButton=document.querySelector('#save');
const header=saveButton&&saveButton.closest('header');
/* 사진 저장(다운로드) 버튼과 한 가족처럼 보이도록 그 버튼의 실제 계산값을 그대로 쓴다. */
const saveTone=(()=>{const cs=saveButton?getComputedStyle(saveButton):null;const pick=(v,fallback)=>v&&v!=='rgba(0, 0, 0, 0)'?v:fallback;return{
  bg:pick(cs&&cs.backgroundColor,'rgb(238, 249, 254)'),
  fg:pick(cs&&cs.color,'rgb(114, 199, 242)'),
  radius:pick(cs&&cs.borderRadius,'13px'),
  h:(cs&&parseFloat(cs.height))?parseFloat(cs.height)+'px':'42px',
  shadow:pick(cs&&cs.boxShadow,'none')
};})();
function syncConsultButton(){
  const mint=readyToMove;
  btn.textContent=mint?'기록지 이동 →':'상담 확정';
  btn.style.background=mint?'#e6f7f1':saveTone.bg;
  btn.style.color=mint?'#1f7a5c':saveTone.fg;
  btn.style.border='0';
  btn.style.boxShadow=mint?'none':saveTone.shadow;
}
btn.style.cssText='position:static;z-index:auto;flex:0 0 auto;margin-left:auto;border:0;background:'+saveTone.bg+';color:'+saveTone.fg+';border-radius:'+saveTone.radius+';height:'+saveTone.h+';min-height:'+saveTone.h+';padding:0 12px;box-sizing:border-box;font-size:11px;font-weight:700;line-height:1;white-space:nowrap;margin:0 0 0 auto;cursor:pointer;touch-action:manipulation;box-shadow:'+saveTone.shadow;
syncConsultButton();
btn.onclick=()=>{if(!readyToMove){save();readyToMove=true;syncConsultButton();}else{location.href='/hwajang-suri/H3/chart.html?type='+kind;}};
if(header&&saveButton){saveButton.style.marginLeft='0';header.insertBefore(btn,saveButton)}else document.body.append(btn);
window.assifitConsultHistory={record,save,summary};
})();