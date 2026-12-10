/* === js/core/storage.js === */

;
"use strict";
(function(root){

  const keys=root.LocalDBCore?.keys||["marketplace-generator-v1","marketplace-supplier-profiles-v1","marketplace-supplier-mappings-v1","marketplace-import-history-v1","marketplace-account-profiles-v1","marketplace-store-matches-v1","marketplace-analysis-store-v1","marketplace-client-results-v1","marketplace-store-bases-v1","marketplace-analyst-v1"];
  const store=()=>root.MarketplaceUtils?.getStorage()||root.LocalDatabase?.storage||localStorage;
  function status(text,failed=false){
    const el=document.getElementById("saveStatus");
    if(el){
      el.textContent=text;
      el.classList.toggle("save-error",failed);
    }

  }
  function set(key,value){
    try{
      store().setItem(key,value);
      if(!root.LocalDatabase)status("Salvo neste navegador · "+new Date().toLocaleTimeString("pt-BR"));
    } catch(error){
      status("Não foi possível salvar. Baixe um backup antes de fechar.",true);
      throw new Error("Armazenamento indisponível ou cheio. Baixe um backup antes de fechar.");
    }

  }
  function extras(){
    return Object.fromEntries(keys.slice(1).map(key=>[key,JSON.parse(store().getItem(key)||(key.includes("history")?"[]":"{}")) ]));
  }
  function validate(extra){

    if(!extra || typeof extra!=="object" || Array.isArray(extra))throw new Error("Configurações inválidas.");
    keys.slice(1).forEach(key=>{
      if(!Object.hasOwn(extra,key))return;
      const value=extra[key];
      if(key==="marketplace-analyst-v1"){
        if(!value||typeof value!=="object"||Array.isArray(value))throw new Error("Dados do Analista inválidos.");
        if(Object.keys(value).length){
          if(!value.workspace||!root.AnalystCore)throw new Error("Dados do Analista inválidos.");
          root.AnalystCore.validate(value.workspace);
        }
        return;
      }
      if(key.includes("history")){
        if(!Array.isArray(value)||value.some(h=>!h||!Array.isArray(h.before)))throw new Error("Histórico inválido.");
      } else if(!value||typeof value!=="object"||Array.isArray(value)||Object.values(value).some(v=>!v||typeof v!=="object"||Array.isArray(v)))throw new Error("Perfil ou mapeamento inválido.");
    });
  }
  function restore(main,extra={}){
    validate(extra);
    const entries=[[keys[0],JSON.stringify(main)],...keys.slice(1).filter(k=>Object.hasOwn(extra,k)||k!=="marketplace-analyst-v1").map(k=>[k,Object.hasOwn(extra,k)?JSON.stringify(extra[k]):null])];
    if(root.LocalDatabase)return root.LocalDatabase.transaction(entries);
    const before=entries.map(([k])=>[k,(window.LocalDatabase?.storage||localStorage).getItem(k)]);
    try{
      entries.forEach(([k,v])=>v===null?(window.LocalDatabase?.storage||localStorage).removeItem(k):set(k,v));
    } catch(error){
      before.forEach(([k,v])=>{
        try{
          v===null?(window.LocalDatabase?.storage||localStorage).removeItem(k):(window.LocalDatabase?.storage||localStorage).setItem(k,v);
        } catch(_){}
      });
      throw error;
    }

  }
  root.AppStorage={
    keys,set,extras,restore,status,validate
  };
})(window);

/* === js/core/analysis-history.js === */

;
'use strict';
(function(root){

  const KEY='marketplace-analysis-store-v1';
  function read(){
    try{
      const v=JSON.parse((window.LocalDatabase?.storage||localStorage).getItem(KEY)||'{}');
      return v&&typeof v==='object'&&!Array.isArray(v)?v:{};
    } catch{
      return {};
    }

  }
  const scope=()=>root.AccountProfiles?.activeId()||'unassigned';
  function write(value){
    AppStorage.set(KEY,JSON.stringify(value));
    root.dispatchEvent(new Event('analysis-history-updated'));
  }
  root.AnalysisHistory={

    list:()=>Object.values(read()).filter(v=>v.kind==='abc'&&v.scope===scope()).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)),
    listClient(clientId){
      const ids=new Set(root.AccountProfiles?.stores(clientId).map(p=>p.id)||[]);
      return Object.values(read()).filter(v=>v.kind==='abc'&&ids.has(v.scope)).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
    },
    save(snapshot,id){
      const all=read(),key=id||crypto.randomUUID();
      if(!id&&Object.values(all).filter(v=>v.kind==='abc'&&v.scope===scope()).length>=20)throw Error('Limite de 20 análises por loja. Exclua uma análise antiga depois de baixar um backup.');
      const p=root.AccountProfiles?.current();
      all[key]={
        kind:'abc',id:key,scope:scope(),account:p?p.client+' · '+p.account:'Sem loja selecionada',updatedAt:new Date().toISOString(),...snapshot
      };
      write(all);
      return key;
    },
    get:id=>{
      const v=read()[id];
      return v?.kind==='abc'&&v.scope===scope()?v:null;
    },
    removeClient(id){
      const ids=new Set(root.AccountProfiles?.stores().map(p=>p.id)||[]),all=read();
      if(!ids.has(all[id]?.scope))return;
      delete all[id];
      write(all);
    },
    remove(id){
      const all=read();
      if(all[id]?.scope!==scope())return;
      delete all[id];
      write(all);
    },
    draft(value){
      const all=read();
      all['draft:'+scope()]={
        kind:'calculator',scope:scope(),values:value
      };
      write(all);
    },
    getDraft:()=>read()['draft:'+scope()]?.values||null
  };
})(window);
