/* AssiFit device backup v1
 * Test branch only: exports local app data to size-limited JSON files.
 * It never writes to Firebase and never deletes local data.
 */
(function(){
  'use strict';

  const MAX_PART_BYTES = 760 * 1024;
  const VERSION = 'assifit-device-backup-v1';
  const EXCLUDE = /^(firebase|google|gapi|auth|oauth|csrf|token|accessToken|refreshToken)/i;
  const INCLUDE = /(suri|assifit|booking|customer|consent|document|palette|brow|lip|practitioner|signature|record|message|setting)/i;

  function byteLength(value){
    return new Blob([value]).size;
  }

  function safeParse(value){
    try { return JSON.parse(value); } catch (_) { return value; }
  }

  function collect(){
    const items = [];
    for(let i=0;i<localStorage.length;i++){
      const key = localStorage.key(i);
      if(!key || EXCLUDE.test(key) || !INCLUDE.test(key)) continue;
      const raw = localStorage.getItem(key);
      items.push({
        key,
        value: safeParse(raw),
        rawBytes: byteLength(String(raw || ''))
      });
    }
    items.sort((a,b)=>a.key.localeCompare(b.key));
    return items;
  }

  async function collectAsync(){
    const items = collect();
    try{
      if(window.CustomDocuments && typeof window.CustomDocuments.all === 'function'){
        const templates = await window.CustomDocuments.all();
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
    const records = [];
    for(const item of items){
      const serialized = JSON.stringify(item.value);
      if(byteLength(serialized) <= MAX_PART_BYTES - 1200){
        records.push({type:'localStorage', key:item.key, value:item.value, rawBytes:item.rawBytes});
        continue;
      }
      const text = String(serialized);
      const chunkSize = Math.max(1024, MAX_PART_BYTES - 2200);
      const total = Math.ceil(text.length / chunkSize);
      for(let n=0;n<total;n++){
        records.push({
          type:'localStorage-chunk',
          key:item.key,
          chunk:n+1,
          chunks:total,
          encoding:'json-text',
          value:text.slice(n*chunkSize,(n+1)*chunkSize),
          rawBytes:item.rawBytes
        });
      }
    }
    return records;
  }

  function split(records, meta){
    const parts = [];
    let current = [];
    for(const record of records){
      const candidate = JSON.stringify({meta, records:current.concat(record)});
      if(current.length && byteLength(candidate) > MAX_PART_BYTES){
        parts.push(current);
        current = [];
      }
      current.push(record);
    }
    if(current.length || !parts.length) parts.push(current);
    return parts;
  }

  function download(name, text){
    const url = URL.createObjectURL(new Blob([text],{type:'application/json;charset=utf-8'}));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
  }

  function stamp(){
    const d = new Date();
    return d.toISOString().replace(/[.:]/g,'-');
  }

  async function exportBackup(){
    const items = await collectAsync();
    const records = makeRecords(items);
    const exportedAt = new Date().toISOString();
    const meta = {
      format: VERSION,
      exportedAt,
      source: 'device-localStorage',
      itemCount: items.length,
      recordCount: records.length,
      maxPartBytes: MAX_PART_BYTES,
      warning: '이 백업은 서버 이전 전 원본 보관용이며, 앱 데이터 삭제를 수행하지 않습니다.'
    };
    const parts = split(records, meta);
    const id = stamp();
    const manifest = {
      ...meta,
      partCount: parts.length,
      parts: parts.map((rows,index)=>({
        file:'assifit-device-backup-'+id+'-part-'+String(index+1).padStart(3,'0')+'.json',
        recordCount:rows.length
      }))
    };
    download('assifit-device-backup-'+id+'-manifest.json', JSON.stringify(manifest,null,2));
    parts.forEach((rows,index)=>{
      const file = manifest.parts[index].file;
      const payload = {...meta, part:index+1, partCount:parts.length, records:rows};
      setTimeout(()=>download(file, JSON.stringify(payload,null,2)), 350*(index+1));
    });
    return {items,records,parts,manifest};
  }

  function addUi(){
    if(document.getElementById('asfDeviceBackupButton')) return;
    const button = document.createElement('button');
    button.id = 'asfDeviceBackupButton';
    button.type = 'button';
    button.textContent = '기기 데이터 백업';
    Object.assign(button.style,{
      position:'fixed',right:'14px',bottom:'18px',zIndex:'99998',
      border:'1px solid #91bfd3',borderRadius:'18px',padding:'10px 14px',
      background:'#fff',color:'#2c789b',font:'600 12px -apple-system,BlinkMacSystemFont,sans-serif',
      boxShadow:'0 4px 14px #1c516322'
    });
    button.title='서버 이전 전에 현재 기기 데이터를 JSON 파일로 내려받습니다.';
    button.onclick=async()=>{
      const items=await collectAsync();
      const message=items.length
        ? '현재 기기의 앱 데이터를 여러 JSON 파일로 내려받을까요?\n\n파일을 모두 보관한 뒤 서버 이전을 진행해야 합니다.'
        : '백업할 앱 데이터가 발견되지 않았습니다. 그래도 빈 백업 파일을 만들까요?';
      if(!window.confirm(message)) return;
      const result=exportBackup();
      window.alert('백업 파일을 내려받기 시작했습니다.\n\n총 '+result.parts.length+'개 JSON 파일입니다. 모든 파일을 보관해 주세요.');
    };
    document.body.appendChild(button);
  }

  window.AssifitDeviceBackup = {collect, collectAsync, exportBackup, version:VERSION};
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',addUi);
  else addUi();
})();