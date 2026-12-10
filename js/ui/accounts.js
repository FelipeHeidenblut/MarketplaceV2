'use strict';
(function(){

  const KEY='marketplace-account-profiles-v1',ACTIVE='marketplace-active-account-v1',CLIENT='marketplace-selected-client-v1';
  const names={
    'shopee':'Shopee','mercado-livre':'Mercado Livre','tiktok-shop':'TikTok Shop','amazon':'Amazon','magalu':'Magalu','other':'Outro'
  };
  const el=id=>document.getElementById(id),norm=v=>String(v||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
  const fields=['stockLimit','abcThresholdA','abcThresholdB','calcRateProfile','calcAmazonPlan','calcTax','calcCommission','calcFixedFee','calcAds','calcOther','calcMargin','calcMarginType','calcPromotion','calcPriceEnding','calcOtherCosts'];
  const read=()=>{
    try{
      const p=JSON.parse((window.LocalDatabase?.storage||localStorage).getItem(KEY)||'{}');
      return p&&typeof p==='object'&&!Array.isArray(p)?p:{};
    } catch{
      return {};
    }

  };
  let active='',selected='',workspaceClient='';
  try{
    active=(window.LocalDatabase?.storage||localStorage).getItem(ACTIVE)||'';
    selected=(window.LocalDatabase?.storage||localStorage).getItem(CLIENT)||'';
  } catch{}
  function valid(p){
    return p&&typeof p.client==='string'&&typeof p.account==='string'&&Object.hasOwn(names,p.marketplace)&&Array.isArray(p.markets)&&p.markets.length===Core.MARKETPLACES.length&&new Set(p.markets.map(m=>m?.id)).size===Core.MARKETPLACES.length&&p.markets.every(m=>m&&Core.MARKETPLACES.some(base=>base.id===m.id))&&p.values&&typeof p.values==='object'&&!Array.isArray(p.values);
  }
  const clients=all=>Object.entries(all).filter(([,p])=>p?.type==='client'&&typeof p.name==='string');
  function migrate(){
    const all=read();
    let changed=false;
    const byName=new Map(clients(all).map(([id,c])=>[norm(c.name),id]));
    for(const p of Object.values({
      ...all
    })){
      if(!valid(p))continue;
      if(all[p.clientId]?.type==='client')continue;
      let id=byName.get(norm(p.client));
      if(!id){
        id=crypto.randomUUID();
        all[id]={
          type:'client',name:p.client.trim()
        };
        byName.set(norm(p.client),id);
      }
      p.clientId=id;
      changed=true;
    }
    if(changed)AppStorage.set(KEY,JSON.stringify(all));
  }
  function render(){

    const all=read(),cs=clients(all).sort((a,b)=>a[1].name.localeCompare(b[1].name,'pt-BR'));
    if(!all[selected]||all[selected].type!=='client')selected=all[active]?.clientId||cs[0]?.[0]||'';
    if(!all[workspaceClient]||all[workspaceClient].type!=='client')workspaceClient=all[active]?.clientId||selected;
    const clientSelect=el('accountClientSelect');
    clientSelect.replaceChildren(new Option('Selecione um cliente',''));
    cs.forEach(([id,p])=>clientSelect.add(new Option(p.name,id)));
    clientSelect.value=selected;
    const select=el('accountSelect');
    select.replaceChildren(new Option('Selecione uma loja para aplicar',''));
    const stores=Object.entries(all).filter(([,p])=>valid(p)&&p.clientId===selected).sort((a,b)=>a[1].account.localeCompare(b[1].account,'pt-BR'));
    stores.forEach(([id,p])=>select.add(new Option(`${p.account} · ${names[p.marketplace]}`,id)));
    select.value=stores.some(([id])=>id===active)?active:'';
    const p=all[active],editing=valid(p)&&p.clientId===selected;
    el('accountName').value=editing?p.account:'';
    el('accountMarket').value=editing?p.marketplace:'shopee';
    el('accountClientDelete').disabled=!selected;
    el('accountUpdate').disabled=!editing;
    el('accountDelete').disabled=!editing;
    el('accountClientInfo').textContent=selected?`${all[selected].name} · ${stores.length} loja(s) cadastrada(s). Adicione quantas lojas precisar, inclusive no mesmo marketplace.`:'Cadastre o primeiro cliente para adicionar suas lojas.';
    el('accountStatus').textContent=valid(p)?`Em uso: ${p.client} · ${p.account} · ${names[p.marketplace]}. Selecionar um cliente organiza a lista; selecionar uma loja aplica suas configurações.`:'Nenhuma loja aplicada. Selecione uma loja para usar suas configurações.';
    window.dispatchEvent(new Event('account-profiles-changed'));
    el('accountSupport').textContent=editing?({
      shopee:'', 'mercado-livre':'','tiktok-shop':'TikTok Shop: Curva ABC, comparação mensal, comparação entre lojas e resultados de vendas disponíveis. Estoque, precificação e Ads ainda dependem de suporte específico.',amazon:'Amazon: precificação disponível; Curva ABC usa importação genérica.',magalu:'Magalu: precificação disponível; Curva ABC usa importação genérica.',other:'Outro marketplace: use a calculadora personalizada e a importação genérica. Confira manualmente taxas e colunas.'
    }
    [p.marketplace]):'';
  }
  function setField(id,value,event='change'){
    const input=el(id);
    if(!input||value===undefined)return;
    if(input.tagName==='SELECT'&&![...input.options].some(o=>o.value===String(value)))return;
    input.value=String(value);
    input.dispatchEvent(new Event(event,{
      bubbles:true
    }));
  }
  function apply(p){
    if(!valid(p))return;
    state.markets=structuredClone(p.markets);
    state.results=[];
    renderSettings();
    renderResults();
    setField('abcMarketplace',['shopee','mercado-livre','tiktok-shop'].includes(p.marketplace)?p.marketplace:'generic');
    const pricing=Core.MARKETPLACES.some(m=>m.id===p.marketplace);
    if(pricing)setField('calcMarketplace',p.marketplace);
    else setField('calcMarketplace','custom');
    ['supplierProfile','calcRateProfile','calcAmazonPlan'].filter(id=>pricing||!id.startsWith('calc')).forEach(id=>setField(id,p.values[id]));
    fields.filter(id=>!['supplierProfile','calcRateProfile','calcAmazonPlan'].includes(id)&&(pricing||!id.startsWith('calc'))).forEach(id=>setField(id,p.values[id],id.startsWith('abcThreshold')||id==='stockLimit'?'input':'change'));
    updateProductMarginUnit();
  }
  function capture(all){
    let clientId=selected;
    const client=all[clientId];
    if(client?.type!=='client')throw Error('Cadastre ou selecione o cliente primeiro.');
    const account=el('accountName').value.trim(),marketplace=el('accountMarket').value;
    if(!account||!Object.hasOwn(names,marketplace))throw Error('Informe o nome da loja e o marketplace.');
    const limit=Number(el('stockLimit').value);
    if(el('stockLimit').value.trim()===''||!Number.isSafeInteger(limit)||limit<0)throw Error('Revise o limite de estoque baixo.');
    const A=Number(el('abcThresholdA').value),B=Number(el('abcThresholdB').value);
    if(!(A>0&&A<B&&B<=100))throw Error('Revise os limites A e B da Curva ABC.');
    const values=Object.fromEntries(fields.filter(id=>el(id)).map(id=>[id,el(id).value]));
    const m=state.markets.find(m=>m.id===marketplace);
    if(!m){
      for(const k of Object.keys(values))if(k.startsWith('calc'))delete values[k];
    } else if(el('calcMarketplace').value!==marketplace)Object.assign(values,{
      calcRateProfile:m.profile,calcTax:m.tax??0,calcCommission:m.commission??0,calcFixedFee:m.fixedFee??0,calcAds:m.advertising??0,calcOther:m.otherExpenses??0
    });
    return {
      client:client.name,clientId,account,marketplace,markets:structuredClone(state.markets),values,updatedAt:new Date().toISOString()
    };
  }
  function switchTo(id,panel){
    if(id===active)return true;
    if(!id)return false;
    if(window.WorkspaceSession&&!window.WorkspaceSession.beforeSwitch()){
      render();
      return false;
    }
    try{
      (window.LocalDatabase?.storage||localStorage).setItem(ACTIVE,id);
      (window.LocalDatabase?.storage||localStorage).setItem(CLIENT,read()[id]?.clientId||selected);
      if(panel)(window.LocalDatabase?.storage||localStorage).setItem('marketplace.lastTool',panel);
      if(window.LocalDatabase)window.LocalDatabase.reload();
      else location.reload();
      return true;
    } catch(e){
      toast('Não foi possível selecionar a loja: '+e.message);
      render();
    }

  }
  function saveProfile(update){
    try{
      const all=read(),p=capture(all);
      if(update&&(!valid(all[active])||all[active].clientId!==selected))throw Error('Selecione a loja para atualizar.');
      const duplicate=Object.entries(all).find(([id,v])=>id!==(update?active:'')&&valid(v)&&v.clientId===selected&&norm(v.account)===norm(p.account)&&v.marketplace===p.marketplace);
      if(duplicate)throw Error('Já existe uma loja com esse nome e marketplace neste cliente.');
      const id=update?active:crypto.randomUUID();
      all[id]=p;
      AppStorage.set(KEY,JSON.stringify(all));
      render();
      toast('Loja salva. Selecione-a para aplicar as configurações.');
    } catch(e){
      toast(e.message);
    }

  }
  el('accountClientCreate').addEventListener('click',()=>{
    try{
      const name=el('accountClient').value.trim();
      if(!name)throw Error('Informe o nome do cliente.');
      const all=read(),existing=clients(all).find(([,p])=>norm(p.name)===norm(name));
      if(existing){
        selected=existing[0];
        render();
        toast('Cliente já cadastrado. Adicione as lojas abaixo.');
        return;
      }
      const id=crypto.randomUUID();
      all[id]={
        type:'client',name
      };
      AppStorage.set(KEY,JSON.stringify(all));
      selected=id;
      el('accountClient').value='';
      render();
      toast('Cliente cadastrado. Agora adicione suas lojas.');
    } catch(e){
      toast(e.message);
    }

  });
  el('accountClientSelect').addEventListener('change',e=>{
    selected=e.target.value;
    render();
  });
  el('accountSelect').addEventListener('change',e=>switchTo(e.target.value));
  el('accountCreate').addEventListener('click',()=>saveProfile(false));
  el('accountUpdate').addEventListener('click',()=>saveProfile(true));
  el('accountDelete').addEventListener('click',()=>{
    if(!active||!confirm('Excluir somente as configurações desta loja? O cliente e as outras lojas serão mantidos.'))return;
    try{
      const all=read();
      delete all[active];
      AppStorage.set(KEY,JSON.stringify(all));
      active='';
      try{
        (window.LocalDatabase?.storage||localStorage).removeItem(ACTIVE);
      } catch{}render();
    } catch(e){
      toast(e.message);
    }

  });
  // Delete only records owned by the selected seller; global catalogues remain shared.
   el('accountClientDelete').addEventListener('click',async()=>{

    try{

      const all=read(),id=selected,client=all[id];
      if(client?.type!=='client')return;
      const ids=new Set(Object.entries(all).filter(([,p])=>p?.clientId===id).map(([key])=>key));
      const entries=new Map(),counts={
        analyses:0,results:0,matches:0,bases:0
      };
      const load=key=>{
        const raw=(window.LocalDatabase?.storage||localStorage).getItem(key);
        const value=JSON.parse(raw||'{}');
        if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Dados salvos inválidos. Restaure um backup antes de excluir.');
        return value;
      };
      for(const [key,kind] of [['marketplace-analysis-store-v1','analyses'],['marketplace-client-results-v1','results'],['marketplace-store-bases-v1','bases']]){

        const records=load(key);
        for(const [rid,r] of Object.entries(records)){
          if(ids.has(r?.scope)||ids.has(r?.storeId)||r?.clientId===id){
            delete records[rid];
            counts[kind]++;
          }

        }
        entries.set(key,JSON.stringify(records));
      }
      const matches=load('marketplace-store-matches-v1');
      for(const key of Object.keys(matches)){
        try{
          const scope=JSON.parse(JSON.parse(key)[0]);
          if(norm(scope[0])===norm(client.name)){
            delete matches[key];
            counts.matches++;
          }

        } catch{}
      }
      entries.set('marketplace-store-matches-v1',JSON.stringify(matches));
      if(!confirm(`Excluir o seller “${client.name}” inteiro?\n\n${ids.size} loja(s)\n${counts.analyses} análise(s) e rascunho(s)\n${counts.results} resultado(s) salvo(s)\n${counts.bases} base(s) da loja\n${counts.matches} associação(ões) de produtos\n\nOs resultados temporários dessas lojas também serão descartados. Esta ação não pode ser desfeita. Baixe um backup em Configurações se precisar recuperar esses dados. O catálogo geral e os fornecedores serão mantidos.`))return;
      const reset=workspaceClient===id||ids.has(active);
      delete all[id];
      ids.forEach(key=>delete all[key]);
      entries.set(KEY,JSON.stringify(all));
      if(ids.has(active))entries.set(ACTIVE,null);
      if((window.LocalDatabase?.storage||localStorage).getItem(CLIENT)===id)entries.set(CLIENT,null);
      let prefs=null;
      try{
        prefs=JSON.parse((window.LocalDatabase?.storage||localStorage).getItem('marketplace.client-dashboard-preferences')||'null');
      } catch{
        entries.set('marketplace.client-dashboard-preferences',null);
      }
      if(prefs&&(prefs.clientId===id||ids.has(prefs.storeId)))entries.set('marketplace.client-dashboard-preferences',null);
      let resume=null;
      try{
        resume=JSON.parse((window.LocalDatabase?.storage||localStorage).getItem('marketplace.resumeABC')||'null');
      } catch{
        entries.set('marketplace.resumeABC',null);
      }
      if(resume&&ids.has(resume.storeId))entries.set('marketplace.resumeABC',null);
      if(reset){
        entries.set('marketplace.lastTool','overview');
        entries.set('marketplace.pending-report-comparison',null);
      }
      const before=[...entries].map(([key])=>[key,(window.LocalDatabase?.storage||localStorage).getItem(key)]);
      if(window.LocalDatabase)await window.LocalDatabase.transaction([...entries]);
      else try{
        for(const [key,value] of entries)value===null?(window.LocalDatabase?.storage||localStorage).removeItem(key):AppStorage.set(key,value);
      } catch(error){
        for(const [key,value] of before)value===null?(window.LocalDatabase?.storage||localStorage).removeItem(key):(window.LocalDatabase?.storage||localStorage).setItem(key,value);
        throw error;
      }
      window.dispatchEvent(new CustomEvent('seller-deleted',{
        detail:{
          clientId:id,storeIds:[...ids]
        }

      }));
      if(ids.has(active))active='';
      selected='';
      if(reset)workspaceClient='';
      render();
      toast('Seller e dados vinculados excluídos.');
      if(reset)if(window.LocalDatabase)window.LocalDatabase.reload();
      else location.reload();
    } catch(error){
      toast('Não foi possível excluir o seller: '+error.message);
    }

  });
  window.addEventListener('backup-restored',()=>{
    active='';
    selected='';
    workspaceClient='';
    try{
      (window.LocalDatabase?.storage||localStorage).removeItem(ACTIVE);
      (window.LocalDatabase?.storage||localStorage).removeItem(CLIENT);
      migrate();
    } catch(e){
      toast(e.message);
    }
    render();
  });
  window.AccountProfiles={
    activeId:()=>active,current:()=>valid(read()[active])?read()[active]:null,
    clientId:()=>workspaceClient,currentClient:()=>{
      const c=read()[workspaceClient];
      return c?.type==='client'?{
        id:workspaceClient,...c
      }:null;
    },
    clients:()=>clients(read()).map(([id,c])=>({
      id,name:c.name
    })).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')),
    stores:(clientId=workspaceClient)=>Object.entries(read()).filter(([,p])=>valid(p)&&p.clientId===clientId).map(([id,p])=>({
      id,clientId:p.clientId,client:p.client,account:p.account,marketplace:p.marketplace
    })),
    activate(id,panel){
      const p=read()[id];
      if(!valid(p))return false;
      return switchTo(id,panel);
    },
    chooseClient(id){
      const c=read()[id];
      if(c?.type!=='client')return false;
      if(id===workspaceClient){
        showPanel('overview');
        return true;
      }
      if(window.WorkspaceSession&&!window.WorkspaceSession.beforeSwitch())return false;
      try{
        (window.LocalDatabase?.storage||localStorage).setItem(CLIENT,id);
        (window.LocalDatabase?.storage||localStorage).removeItem(ACTIVE);
        (window.LocalDatabase?.storage||localStorage).setItem('marketplace.lastTool','overview');
        if(window.LocalDatabase)window.LocalDatabase.reload();
        else location.reload();
        return true;
      } catch(e){
        toast('Não foi possível trocar o cliente: '+e.message);
        return false;
      }

    }

  };
  try{
    migrate();
  } catch(e){
    toast('Não foi possível organizar os clientes: '+e.message);
  }
  render();
  apply(read()[active]);
})();
