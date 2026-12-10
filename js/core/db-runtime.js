/* === js/core/utils.js === */

;
(function (root, factory) {

  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.MarketplaceUtils = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {

  'use strict';
  const MARKET_NAMES = Object.freeze({

    shopee: 'Shopee',
    'mercado-livre': 'Mercado Livre',
    'tiktok-shop': 'TikTok Shop',
    amazon: 'Amazon',
    magalu: 'Magalu',
    custom: 'Personalizado',
    generic: 'Outro / genérico',
    other: 'Outro',
  });
  function marketName(key) {

    return MARKET_NAMES[key] || key || '';
  }
  function escapeHtml(value) {

    return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
  }
  function safeCellText(value) {

    return typeof value === 'string' && /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
  }
  function localIsoDate(date = new Date()) {

    const d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function normalizeText(value) {

    return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  }
  function getStorage() {

    return (typeof window !== 'undefined' && window.LocalDatabase?.storage)
    || (typeof localStorage !== 'undefined' ? localStorage : null);
  }
  function downloadBlob(blob, filename) {

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  return {

    MARKET_NAMES,
    marketName,
    escapeHtml,
    safeCellText,
    localIsoDate,
    normalizeText,
    getStorage,
    downloadBlob,
  };
});

/* === js/core/db-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.LocalDBCore=api;
})(globalThis,function(){

  'use strict';
  const keys=['marketplace-generator-v1','marketplace-supplier-profiles-v1','marketplace-supplier-mappings-v1','marketplace-import-history-v1','marketplace-account-profiles-v1','marketplace-store-matches-v1','marketplace-analysis-store-v1','marketplace-client-results-v1','marketplace-store-bases-v1','marketplace-analyst-v1'];
  function create({
    adapter,legacy,encode,decode,onState=()=>{}
  }){
    const cache=new Map(),dirty=new Map(),versions=new Map();
    let running=null,lastError=null,ready=false,exclusive=false;
    const state=()=>({
      ready,pending:dirty.size,saving:!!running,error:lastError?.message||null
    });
    const notify=()=>onState(state());
    async function init(){
      const records=await adapter.all();
      for(const record of records){
        if(!keys.includes(record.key))continue;
        const value=await decode(record);
        JSON.parse(value);
        cache.set(record.key,value);
      }
      const migration=[];
      for(const key of keys){
        const value=legacy.getItem(key);
        if(value===null)continue;
        JSON.parse(value);
        if(cache.has(key)&&cache.get(key)!==value)throw Error('Há dados diferentes no banco e no armazenamento antigo. Abra a versão anterior e baixe um backup para conferir antes de migrar.');
        if(!cache.has(key))migration.push([key,value]);
      }
      if(migration.length){
        const records=await Promise.all(migration.map(async([key,value])=>encode(key,value)));
        await adapter.write(records);
        const verify=new Map((await adapter.all()).map(r=>[r.key,r]));
        for(const [key,value] of migration){
          if(!verify.has(key)||await decode(verify.get(key))!==value)throw Error('Falha ao conferir a migração. Os dados antigos foram mantidos.');
          cache.set(key,value);
        }

      }
      // Never free the old copy before verifying persisted bytes.
      for(const key of keys){
        const old=legacy.getItem(key);
        if(old!==null&&cache.get(key)===old)try{
          legacy.removeItem(key);
        } catch{}
      }
      ready=true;
      notify();
      return api;
    }
    function getItem(key){
      return keys.includes(key)?cache.get(key)??null:legacy.getItem(key);
    }
    function setItem(key,value){
      if(!keys.includes(key)){
        legacy.setItem(key,String(value));
        return;
      }
      if(!ready)throw Error('Banco ainda não está pronto.');
      if(exclusive)throw Error('Aguarde a operação de restauração ou exclusão terminar antes de editar.');
      value=String(value);
      JSON.parse(value);
      if(cache.get(key)===value)return;
      cache.set(key,value);
      versions.set(key,(versions.get(key)||0)+1);
      dirty.set(key,value);
      lastError=null;
      notify();
      schedule();
    }
    function removeItem(key){
      if(!keys.includes(key)){
        legacy.removeItem(key);
        return;
      }
      if(!ready)throw Error('Banco ainda não está pronto.');
      if(exclusive)throw Error('Aguarde a operação de restauração ou exclusão terminar antes de editar.');
      cache.delete(key);
      versions.set(key,(versions.get(key)||0)+1);
      dirty.set(key,null);
      lastError=null;
      notify();
      schedule();
    }
    function schedule(){
      if(!running)queueMicrotask(()=>{
        if(!running&&dirty.size)flush().catch(()=>{});
      });
    }
    async function drain(){
      while(dirty.size){
        const entries=[...dirty];
        const records=await Promise.all(entries.map(async([key,value])=>value===null?{
          key,deleted:true
        }:encode(key,value)));
        await adapter.write(records);
        for(const [key,value] of entries)if(dirty.get(key)===value)dirty.delete(key);
        lastError=null;
        notify();
      }

    }
    function flush(){
      if(running)return running.then(()=>dirty.size?flush():undefined);
      if(!dirty.size){
        lastError=null;
        notify();
        return Promise.resolve();
      }
      running=Promise.resolve().then(drain).catch(e=>{
        lastError=e;
        throw e;
      }).finally(()=>{
        running=null;
        notify();
      });
      notify();
      return running;
    }
    async function transaction(entries){
      while(running)await running;
      exclusive=true;
      const work=async()=>{
        await drain();
        for(const [key,value] of entries)if(keys.includes(key)&&value!==null)JSON.parse(String(value));
        const old=entries.map(([key])=>[key,getItem(key)]),vs=new Map(entries.map(([key])=>[key,versions.get(key)||0]));
        const records=await Promise.all(entries.filter(([key])=>keys.includes(key)).map(async([key,value])=>value===null?{
          key,deleted:true
        }:encode(key,String(value))));
        const native=entries.filter(([key])=>!keys.includes(key));
        try{
          for(const [key,value] of native)value===null?legacy.removeItem(key):legacy.setItem(key,String(value));
          await adapter.write(records);
          lastError=null;
        } catch(e){
          for(const [key,value] of old.filter(([key])=>!keys.includes(key)))try{
            value===null?legacy.removeItem(key):legacy.setItem(key,value);
          } catch{}throw e;
        }
        for(const [key,value] of entries.filter(([key])=>keys.includes(key)))if((versions.get(key)||0)===vs.get(key))value===null?cache.delete(key):cache.set(key,String(value));
      };
      running=Promise.resolve().then(work).catch(e=>{
        lastError=e;
        throw e;
      }).finally(()=>{
        exclusive=false;
        running=null;
        notify();
        if(dirty.size&&!lastError)schedule();
      });
      notify();
      return running;
    }
    const api={
      keys,init,storage:{
        getItem,setItem,removeItem
      },flush,transaction,state,records:()=>adapter.all()
    };
    return api;
  }
  return {
    keys,create
  };
});

/* === js/ui/local-db.js === */

;
'use strict';
(function(root){

  const banner=document.getElementById('databaseStatus'),body=null,boot=document.getElementById('databaseBoot');
  let db=null,core=null,channel=null,locked=false;
  // Leave storage and recovery controls usable if this tab becomes read-only.
  function setWorkspaceInert(inert){

    const apply=e=>{
      if(!['databaseBoot','databaseStatus','databaseControls'].includes(e.id)&&e.tagName!=='SCRIPT')e.inert=inert;
    };
    for(const e of document.body.children){

      if(e.id==='workspaceSidebar'){
        for(const child of e.children)apply(child);
      } else apply(e);
    }

  }
  function lock(){
    setWorkspaceInert(true);
  }
  function unlock(){
    setWorkspaceInert(false);
  }
  function open(){
    return new Promise((resolve,reject)=>{
      const request=indexedDB.open('marketplace-local-db',1);
      request.onupgradeneeded=()=>{
        request.result.createObjectStore('records',{
          keyPath:'key'
        });
      };
      request.onsuccess=()=>{
        const value=request.result;
        value.onversionchange=()=>{
          value.close();
          locked=true;
          banner.hidden=false;
          banner.textContent='Banco atualizado em outra aba. Recarregue antes de editar.';
          lock();
        };
        resolve(value);
      };
      request.onerror=()=>reject(request.error);
      request.onblocked=()=>{
        boot.textContent='Feche outras abas do programa para liberar a atualização do banco.';
      };
    });
  }
  function adapter(value){
    let expectedRevision=null;
    return {
      all:()=>new Promise((resolve,reject)=>{
        const tx=value.transaction('records','readonly'),r=tx.objectStore('records').getAll();
        let records;
        r.onsuccess=()=>records=r.result;
        tx.oncomplete=()=>{
          if(expectedRevision===null)expectedRevision=records.find(r=>r.key==='__revision__')?.revision||0;
          resolve(records);
        };
        tx.onabort=()=>reject(tx.error||Error('Falha na leitura do banco.'));
        tx.onerror=()=>{};
      }),write:records=>new Promise((resolve,reject)=>{
        if(locked){
          reject(Error('Esta aba está desatualizada. Recarregue antes de salvar.'));
          return;
        }
        const tx=value.transaction('records','readwrite'),store=tx.objectStore('records'),revision=store.get('__revision__');
        let conflict=false;
        revision.onsuccess=()=>{
          if((revision.result?.revision||0)!==expectedRevision){
            conflict=true;
            locked=true;
            lock();
            tx.abort();
            return;
          }
          for(const r of records)r.deleted?store.delete(r.key):store.put(r);
          store.put({
            key:'__revision__',revision:expectedRevision+1
          });
        };
        tx.oncomplete=()=>{
          expectedRevision++;
          channel?.postMessage('changed');
          resolve();
        };
        tx.onabort=()=>reject(conflict?Error('Outra aba alterou o banco. Exporte um backup desta sessão antes de recarregar.'):tx.error||Error('A gravação foi cancelada.'));
        tx.onerror=()=>{};
      })
    };
  }
  async function encode(key,value){
    const z=new JSZip();
    z.file('data.json',value);
    const bytes=await z.generateAsync({
      type:'uint8array',compression:'DEFLATE',compressionOptions:{
        level:6
      }

    });
    return {
      key,codec:'zip-json-v1',bytes,rawBytes:new TextEncoder().encode(value).length,storedBytes:bytes.byteLength,updatedAt:new Date().toISOString()
    };
  }
  async function decode(record){
    if(record.codec!=='zip-json-v1')throw Error('Formato do banco local não reconhecido.');
    const z=await JSZip.loadAsync(record.bytes,{
      checkCRC32:true
    });
    if(!z.file('data.json'))throw Error('Registro compactado incompleto.');
    return z.file('data.json').async('string');
  }
  function onState(s){
    if(!locked){
      banner.hidden=!s.error&&!s.pending&&!s.saving;
      banner.textContent=s.error?'Falha ao gravar no banco: '+s.error+'. Mantenha esta aba aberta. Exporte um backup ou tente salvar novamente.':s.pending||s.saving?'Salvando no banco local… aguarde antes de fechar.':'';
    }
    const status=document.getElementById('saveStatus');
    if(status){
      status.textContent=s.error?'Alterações pendentes — banco não salvo.':s.pending||s.saving?'Salvando no banco local…':'Salvo no banco local · '+new Date().toLocaleTimeString('pt-BR');
      status.classList.toggle('save-error',!!s.error);
    }
    root.dispatchEvent(new Event('local-database-status'));
  }
  async function usage(){
    const records=(await core.records()).filter(r=>r.codec==='zip-json-v1'),raw=records.reduce((s,r)=>s+(r.rawBytes||0),0),stored=records.reduce((s,r)=>s+(r.storedBytes||r.bytes?.byteLength||0),0),estimate=await navigator.storage?.estimate?.();
    return {
      raw,stored,records:records.map(r=>({
        key:r.key,raw:r.rawBytes,stored:r.storedBytes
      })),quota:estimate?.quota??null,usage:estimate?.usage??null,persisted:await navigator.storage?.persisted?.()||false
    };
  }
  root.LocalDatabase={
    lock,unlock,storage:null,flush:()=>core.flush(),transaction:e=>core.transaction(e),usage,state:()=>core?.state()||{},async persist(){
      return navigator.storage?.persist?.()||false;
    },async reload(){
      try{
        await core.flush();
        location.reload();
      } catch(e){
        banner.hidden=false;
        banner.textContent='Não foi possível salvar antes de trocar de conta: '+e.message+'. Exporte um backup.';
      }

    }

  };
  root.addEventListener('beforeunload',e=>{
    root.WorkspaceSession?.prepareClose?.();
    if(core?.state().pending||core?.state().saving||root.StoreBaseWorkspace?.pending()||root.AnalystWorkspace?.pending()){
      e.preventDefault();
      e.returnValue='';
    }

  });
  async function acquire(){
    if(!navigator.locks)return;
    await new Promise((resolve,reject)=>{
      navigator.locks.request('marketplace-local-db-writer',{
        ifAvailable:true
      },async lock=>{
        if(!lock){
          reject(Error('O banco já está aberto em outra aba. Feche a outra aba e recarregue esta.'));
          return;
        }
        resolve();
        await new Promise(()=>{});
      }).catch(e=>['SecurityError','NotSupportedError'].includes(e.name)?resolve():reject(e));
    });
  }
  root.LocalDatabase.ready=(async()=>{
    await acquire();
    if(!root.indexedDB)throw Error('IndexedDB indisponível. Use uma janela normal do navegador com armazenamento permitido.');
    db=await open();
    core=LocalDBCore.create({
      adapter:adapter(db),legacy:localStorage,encode,decode,onState
    });
    await core.init();
    root.LocalDatabase.storage=core.storage;
    if(root.BroadcastChannel){
      channel=new BroadcastChannel('marketplace-local-db');
      channel.onmessage=()=>{
        locked=true;
        lock();
        banner.hidden=false;
        banner.textContent='Outra aba alterou o banco. Para evitar sobrescrever dados, continue na aba que fez a alteração. Se esta aba tiver alterações pendentes, exporte um backup antes de recarregar.';
        document.getElementById('exportBackup')?.removeAttribute('inert');
      };
    }
    return root.LocalDatabase;
  })();
})(window);
