/* AssiFit device backup v2
 * Test-only migration backup. No Firebase writes and no local deletion.
 * iPhone-safe: prepares JSON files and lets the user download each file manually.
 */
(function(){
  'use strict';

  const MAX_PART_BYTES = 760 * 1024;
  const VERSION = 'assifit-device-backup-v2';
  const EXCLUDE = /^(firebase|google|gapi|auth|oauth|csrf|token|accessToken|refreshToken)/i;
  const INCLUDE = /(suri|assifit|booking|customer|consent|document|palette|brow|lip|practitioner|signature|record|message|setting)/i;

  function byteLength(value){ return new Blob([value]).size; }
  function safeParse(value){ try{return JSON.parse(value);}catch(_){return value;} }

  function collect(){
    const items=[];
    for(let i=0;i<localStorage.length;i++){
      const key=localStorage.key(i);
      if(!key||EXCLUDE.test(key)||!INCLUDE.test(key)) continue;
      const raw=localStorage.getItem(key);
      items.push({key,value:safeParse(raw),rawBytes:byteLength(String(raw||''))});
    }
    items.sort((a,b)=>a.key.localeCompare(b.key));
    return items;
  }

  async function collectAsync(){
    const items=collect();
    try{
      if(window.CustomDocuments&&typeof window.CustomDocuments.all==='function'){
        const templates=await window.CustomDocuments.all();
        items.push({
          key:'indexedDB:hwajang-suri-custom-documents-v1/templates',
          value:templates,
          rawBytes:byteLength(JSON.stringify(templates||[]))
        });
      }
    }catch(error){
      items.push({
        key:'indexedDB:hwajang-suri-custom-documents-v1/templates',
        value:null,
        error:'IndexedDB 읽기 실패: '+String(error&&error.message||error),
        rawBytes:0
      });
    }
    return items;
  }

  function makeRecords(items){
    const records=[];
    for(const item of items){
      const serialized=JSON.stringify(item.value);
      if(byteLength(serialized)<=MAX_PART_BYTES-1200){
        records.push({type:'data',source:item.key,value:item.value,rawBytes:item.rawBytes});
        continue;
      }
      const chunkSize=Math.max(1024,MAX_PART_BYTES-2600);
      const total=Math.ceil(serialized.length/chunkSize);
      for(let n=0;n<total;n++){
        records.push({
          type:'data-chunk',source:item.key,chunk:n+1,chunks:total,
          encoding:'json-text',value:serialized.slice(n*chunkSize,(n+1)*chunkSize),
          rawBytes:item.rawBytes
        });
      }
    }
    return records;
  }

  function split(records,meta){
    const parts=[],limit=MAX_PART_BYTES;
    let current=[];
    for(const record of records){
      const candidate=JSON.stringify({meta,records:current.concat(record)});
      if(current.length&&byteLength(candidate)>limit){
        parts.push(current);current=[];
      }
      current.push(record);
    }
    if(current.length||!parts.length) parts.push(current);
    return parts;
  }

  function buildFiles(items){
    const exportedAt=new Date().toISOString();
    const records=makeRecords(items);
    const meta={
      format:VERSION,exportedAt,source:'device-local-storage-and-indexeddb',
      itemCount:items.length,recordCount:records.length,maxPartBytes:MAX_PART_BYTES,
      warning:'서버 이전 전 원본 보관용입니다. 이 백업 기능은 기기 데이터를 삭제하지 않습니다.'
    };
    const parts=split(records,meta);
    const id=exportedAt.replace(/[.:]/g,'-');
    const manifest={
      ...meta,partCount:parts.length,
      parts:parts.map((rows,index)=>({
        file:'assifit-device-backup-'+id+'-part-'+String(index+1).padStart(3,'0')+'.json',
        recordCount:rows.length
      }))
    };
    const files=[{
      name:'assifit-device-backup-'+id+'-manifest.json',
      text:JSON.stringify(manifest,null,2),
      description:'백업 구성표'
    }];
    parts.forEach((rows,index)=>files.push({
      name:manifest.parts[index].file,
      text:JSON.stringify({...meta,part:index+1,partCount:parts.length,records:rows},null,2),
      description:'데이터 파일 '+(index+1)+'/'+parts.length
    }));
    return {items,records,parts,manifest,files};
  }

  function downloadOne(file){
    const url=URL.createObjectURL(new Blob([file.text],{type:'application/json;charset=utf-8'}));
    const a=document.createElement('a');
    a.href=url;a.download=file.name;a.rel='noopener';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  function renderDownloadPanel(result){
    const old=document.getElementById('asfBackupPanel');
    if(old) old.remove();
    const panel=document.createElement('div');
    panel.id='asfBackupPanel';
    panel.innerHTML='<div class="asf-backup-card"><h2>백업 파일 다운로드</h2><p>아이폰에서는 파일을 한 번에 여러 개 받지 않고, 아래 버튼을 하나씩 눌러 저장하세요.</p><p class="asf-backup-count">총 '+result.files.length+'개 파일 · 원본 데이터 '+result.items.length+'개 항목</p><div class="asf-backup-files"></div><button type="button" class="asf-backup-close">닫기</button></div>';
    const list=panel.querySelector('.asf-backup-files');
    result.files.forEach((file,index)=>{
      const button=document.createElement('button');
      button.type='button';button.className='asf-backup-file';
      button.textContent=(index+1)+'. '+file.description+' · '+file.name;
      button.onclick=()=>{downloadOne(file);button.textContent='저장 요청됨 · '+file.name;};
      list.appendChild(button);
    });
    panel.querySelector('.asf-backup-close').onclick=()=>panel.remove();
    document.body.appendChild(panel);
  }

  async function exportBackup(){
    const items=await collectAsync();
    const result=buildFiles(items);
    renderDownloadPanel(result);
    return result;
  }

  function addUi(){
    if(document.getElementById('asfDeviceBackupButton')) return;
    const style=document.createElement('style');
    style.textContent='#asfBackupPanel{position:fixed;inset:0;z-index:99999;background:#17364e70;display:grid;place-items:center;padding:18px;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo",sans-serif}.asf-backup-card{width:min(470px,100%);max-height:88vh;overflow:auto;background:#fff;border-radius:20px;padding:20px;box-shadow:0 16px 55px #1235;color:#29475c}.asf-backup-card h2{margin:0 0 10px;font-size:19px}.asf-backup-card p{font-size:13px;line-height:1.6;color:#6c8492}.asf-backup-count{font-weight:700;color:#2c789b!important}.asf-backup-files{display:grid;gap:8px;margin:16px 0}.asf-backup-file,.asf-backup-close{width:100%;border:1px solid #b9d8e6;border-radius:10px;background:#f5fbfe;color:#2c789b;padding:11px;text-align:left;font:600 12px inherit;word-break:break-all}.asf-backup-close{text-align:center;background:#edf3f6;color:#526f80}';
    document.head.appendChild(style);
    const button=document.createElement('button');
    button.id='asfDeviceBackupButton';button.type='button';button.textContent='기기 데이터 백업';
    Object.assign(button.style,{position:'fixed',right:'14px',bottom:'18px',zIndex:'99998',border:'1px solid #91bfd3',borderRadius:'18px',padding:'10px 14px',background:'#fff',color:'#2c789b',font:'600 12px -apple-system,BlinkMacSystemFont,sans-serif',boxShadow:'0 4px 14px #1c516322'});
    button.title='서버 이전 전에 현재 기기 데이터를 JSON 파일로 내려받습니다.';
    button.onclick=async()=>{
      const items=await collectAsync();
      const message=items.length
        ? '현재 기기의 앱 데이터를 백업 파일로 준비할까요?\\n\\n준비가 끝나면 화면에서 파일을 하나씩 저장해야 합니다.'
        : '백업할 앱 데이터가 발견되지 않았습니다. 그래도 빈 백업 파일을 만들까요?';
      if(!window.confirm(message)) return;
      button.disabled=true;
      try{await exportBackup();}
      catch(error){window.alert('백업 파일을 준비하지 못했습니다. '+String(error&&error.message||error));}
      finally{button.disabled=false;}
    };
    document.body.appendChild(button);
  }

  window.AssifitDeviceBackup={collect,collectAsync,exportBackup,version:VERSION};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',addUi);
  else addUi();
})();