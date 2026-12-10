/* === js/core/dashboard-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.DashboardCore=api;
})(globalThis,function(){

  'use strict';
  const numeric=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  function matches(account,profile,market){
    if(!profile)return true;
    if(market&&profile.marketplace!==market)return false;
    return [profile.account,profile.client+' · '+profile.account].some(v=>norm(v)===norm(account));
  }
  function demo(s){
    return !!s?.demo||s?.files?.some(f=>f.name==='exemplo_mercado_livre.xlsx'&&f.lastModified===0);
  }
  function abc(s,key){
    if(!s?.analysis||demo(s))return null;
    return {
      key,label:'Curva ABC'+(s.period?' · '+s.period:''),period:s.period||'Período não informado',at:s.updatedAt||s.generatedAt||null,market:s.marketplace,revenue:numeric(s.analysis.stats?.totalRevenue),spend:null,roas:null,tacos:null,kind:'abc',panel:'abc'
    };
  }
  function sources(state,saved,scope,profile){
    const output=[];
    for(const [key,s] of Object.entries(state.sources||{})){
      if(s.scope!==scope||!matches(s.account,profile,s.market))continue;
      output.push({
        ...s,key,revenue:numeric(s.revenue),spend:numeric(s.spend),roas:numeric(s.roas),tacos:numeric(s.tacos)
      });
    }
    for(const snapshot of saved){
      if(snapshot.scope&&snapshot.scope!==scope)continue;
      const s=abc(snapshot,'saved:'+snapshot.id);
      if(s&&(!profile||s.market===profile.marketplace))output.push(s);
    }
    return output.sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
  }
  function checks(state,scope){
    return Object.entries(state.checks||{}).filter(([,c])=>c.scope===scope).map(([key,c])=>({
      ...c,key
    }));
  }
  return {
    numeric,matches,demo,abc,sources,checks
  };
});

/* === js/ui/dashboard-signals.js === */

;
'use strict';
(function(root){

  const state={
    sources:{},checks:{},imports:{}
  };
  const scope=()=>root.AccountProfiles?.activeId()||'unassigned';
  const notify=sourceKey=>root.dispatchEvent(new CustomEvent('dashboard-updated',{
    detail:{
      sourceKey
    }

  }));
  root.DashboardSignals={

    source(key,value){
      if(value)state.sources[key]={
        ...value,scope:scope(),at:value.at||new Date().toISOString()
      };
      else delete state.sources[key];
      notify(value?key:null);
    },
    check(key,value){
      if(value)state.checks[key]={
        ...value,scope:scope(),at:value.at||new Date().toISOString()
      };
      else delete state.checks[key];
      notify();
    },
    imported(key,label){
      state.imports[key]={
        label,scope:scope(),at:new Date().toISOString()
      };
      notify();
    },
    get:()=>state,
    clear(){
      state.sources={};
      state.checks={};
      state.imports={};
      notify();
    }

  };
  root.addEventListener('backup-restored',()=>root.DashboardSignals.clear());
})(window);

/* === js/core/performance-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PerformanceAnalyst=api;
})(globalThis,function(){

  'use strict';
  const numeric=v=>typeof v==='number'&&Number.isFinite(v)?v:null;
  const safeRatio=(a,b)=>numeric(a)===null||numeric(b)===null||b===0?null:a/b;
  const definitions=[['revenue','Faturamento','money'],['orders','Pedidos','count'],['units','Unidades','count'],['ticket','Ticket médio','money'],['spend','Investimento em Ads','money'],['roas','ROAS','ratio'],['tacos','TACOS','percent']];
  function metrics(current,previous,days,previousDays){
    const rows=definitions.map(([key,label,unit])=>{
      const now=numeric(current[key]),before=numeric(previous[key]),delta=now===null||before===null?null:now-before;
      return {
        key,label,unit,current:now,previous:before,delta,relative:safeRatio(delta,before)
      };
    });
    rows.push({
      key:'daily',label:'Faturamento médio diário',unit:'money',current:safeRatio(current.revenue,days),previous:safeRatio(previous.revenue,previousDays)
    });
    const daily=rows.at(-1);
    daily.delta=daily.current===null||daily.previous===null?null:daily.current-daily.previous;
    daily.relative=safeRatio(daily.delta,daily.previous);
    return rows;
  }
  function group(products){
    const result=new Map(),unidentified=[];
    for(const p of products||[]){
      const id=String(p.id??'').trim(),sku=String(p.sku??'').trim(),revenue=numeric(p.revenue);
      if(p.unidentified||!id&&!sku||revenue===null||revenue<0){
        unidentified.push(p);
        continue;
      }
      const key=id?'id:'+id:'sku:'+sku;
      if(!result.has(key))result.set(key,{
        key,id,sku,name:p.name||'Produto sem nome',revenue:0
      });
      result.get(key).revenue+=revenue;
    }
    return {
      map:result,unidentified
    };
  }
  function concentration(sales){
    if(sales?.accountDaily||!Array.isArray(sales?.products)||!sales.products.length||!(sales.revenue>0))return null;
    const revenues=sales.products.map(p=>numeric(p.revenue));
    if(revenues.some(v=>v===null||v<0))return null;
    const total=revenues.reduce((s,v)=>s+v,0);
    if(Math.abs(total-sales.revenue)>.01)return null;
    const top=[...revenues].sort((a,b)=>b-a).slice(0,5).reduce((s,v)=>s+v,0);
    return {
      top5:top/sales.revenue,top5Revenue:top,count:Math.min(5,revenues.length),products:revenues.length
    };
  }
  function contributions(current,previous,assumeAbsent=false){

    const a=group(current?.products),b=group(previous?.products);
    if(current?.accountDaily||previous?.accountDaily||!a.map.size||!b.map.size)return {
      available:false,rows:[],gains:[],losses:[],reason:'Uma das fontes não fornece produtos identificáveis. Importe vendas detalhadas por produto nos dois períodos.'
    };
    const rows=[];
    for(const key of new Set([...a.map.keys(),...b.map.keys()])){
      const now=a.map.get(key),before=b.map.get(key),p=now||before;
      const currentRevenue=now?now.revenue:assumeAbsent?0:null,previousRevenue=before?before.revenue:assumeAbsent?0:null,delta=currentRevenue===null||previousRevenue===null?null:currentRevenue-previousRevenue;
      let status=!before?'Só no atual':!now?'Só no anterior':previousRevenue===0&&currentRevenue>0?'Começou a vender':previousRevenue>0&&currentRevenue===0?'Parou de vender':delta>0?'Crescimento':delta<0?'Queda':'Estável';
      if(assumeAbsent&&!before)status=currentRevenue>0?'Começou a vender':'Estável';
      if(assumeAbsent&&!now)status=previousRevenue>0?'Parou de vender':'Estável';
      rows.push({
        ...p,current:currentRevenue,previous:previousRevenue,delta,relative:safeRatio(delta,previousRevenue),evolutionPP:safeRatio(delta,previous.revenue),status,assumed:!now||!before
      });
    }
    const comparable=rows.filter(p=>p.delta!==null),gains=comparable.filter(p=>p.delta>0).sort((a,b)=>b.delta-a.delta),losses=comparable.filter(p=>p.delta<0).sort((a,b)=>a.delta-b.delta),grossGain=gains.reduce((s,p)=>s+p.delta,0),grossLoss=-losses.reduce((s,p)=>s+p.delta,0),identified=comparable.reduce((s,p)=>s+p.delta,0),net=numeric(current.revenue)===null||numeric(previous.revenue)===null?null:current.revenue-previous.revenue;
    for(const p of rows)p.directionShare=p.delta>0?safeRatio(p.delta,grossGain):p.delta<0?safeRatio(-p.delta,grossLoss):null;
    const residual=net===null?null:net-identified;
    return {
      available:true,rows:rows.sort((a,b)=>Math.abs(b.delta??0)-Math.abs(a.delta??0)),gains,losses,grossGain,grossLoss,identified,net,residual,unmatched:rows.filter(p=>p.current===null||p.previous===null).length,unidentified:a.unidentified.length+b.unidentified.length,assumeAbsent,top5LossShare:safeRatio(-losses.slice(0,5).reduce((s,p)=>s+p.delta,0),grossLoss),top5GainShare:safeRatio(gains.slice(0,5).reduce((s,p)=>s+p.delta,0),grossGain)
    };
  }
  function analyze(report,options={}){
    if(!report?.previous?.metrics)throw Error('Gere um relatório com período atual e anterior.');
    const warnings=[];
    const rows=metrics(report.metrics,report.previous.metrics,report.days,report.previous.days),products=contributions(report.sales,report.previous.sales,!!options.assumeAbsent),currentConcentration=concentration(report.sales),previousConcentration=concentration(report.previous.sales);
    if(report.ads?.attribution==='gmv-max-paid-organic'){
      rows.find(r=>r.key==='roas').label='ROI GMV Max';
      warnings.push('ROI GMV Max inclui receita paga e orgânica; não equivale a ROAS exclusivamente pago.');
    }
    if(report.ads?.attribution==='mixed')warnings.push('ROAS consolidado indisponível: bases de atribuição de publicidade diferentes.');
    if(report.days!==report.previous.days)warnings.push('Os períodos têm durações diferentes. Compare também o faturamento médio diário.');
    if(report.ads?.missing||report.previous.ads?.missing)warnings.push('Publicidade ausente em pelo menos um período. Indicadores sem dados permanecem indisponíveis.');
    if(!products.available)warnings.push(products.reason);
    else{
      if(products.unmatched)warnings.push(products.unmatched+' produtos aparecem em apenas um arquivo. Ausência não foi tratada como venda zero.');
      if(products.unidentified)warnings.push(products.unidentified+' registros sem identificação ou com valores inválidos não foram associados.');
      if(products.residual!==null&&Math.abs(products.residual)>.01)warnings.push('Parte da variação não foi associada aos produtos comparáveis. Confira a conciliação.');
    }
    if(options.assumeAbsent)warnings.push('Hipótese ativada pelo usuário: arquivos representam o catálogo completo; produtos ausentes são considerados sem vendas.');
    return {
      account:report.account,market:report.market,start:report.start,end:report.end,previousStart:report.previous.start,previousEnd:report.previous.end,days:report.days,previousDays:report.previous.days,metrics:rows,products,currentConcentration,previousConcentration,warnings,sources:[report.sales?.source,report.ads?.source,report.previous.sales?.source,report.previous.ads?.source].filter(Boolean),assumeAbsent:!!options.assumeAbsent
    };
  }
  return {
    metrics,contributions,concentration,analyze
  };
});

/* === js/core/performance-export.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.PerformanceExport=api;
})(globalThis,function(){

  'use strict';
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  function format(unit,value){
    if(value===null||value===undefined)return 'Não disponível';
    if(unit==='money')return value.toLocaleString('pt-BR',{
      style:'currency',currency:'BRL'
    });
    if(unit==='percent')return (value*100).toLocaleString('pt-BR',{
      maximumFractionDigits:2
    })+'%';
    if(unit==='pp')return (value*100).toLocaleString('pt-BR',{
      maximumFractionDigits:2
    })+' p.p.';
    return value.toLocaleString('pt-BR',{
      maximumFractionDigits:2
    })+(unit==='ratio'?'x':'');
  }
  function reading(a){
    const revenue=a.metrics.find(m=>m.key==='revenue'),orders=a.metrics.find(m=>m.key==='orders'),ticket=a.metrics.find(m=>m.key==='ticket'),p=a.products,lines=[];
    if(revenue.delta===0)lines.push('O faturamento permaneceu em '+format('money',revenue.current)+'.');
    else if(revenue.delta!==null)lines.push('O faturamento '+(revenue.delta>0?'aumentou ':revenue.delta<0?'caiu ':'ficou estável em ')+format('money',Math.abs(revenue.delta))+(revenue.relative!==null?' ('+format('percent',Math.abs(revenue.relative))+')':' — sem base percentual anterior')+'.');
    if(orders.delta!==null&&ticket.delta!==null)lines.push('Pedidos: '+format('count',orders.previous)+' → '+format('count',orders.current)+'. Ticket médio: '+format('money',ticket.previous)+' → '+format('money',ticket.current)+'. Confira os produtos e o mix de vendas; esses movimentos não comprovam uma causa.');
    if(p.available&&p.losses.length)lines.push('Os '+Math.min(5,p.losses.length)+' produtos com maiores reduções representam '+format('percent',p.top5LossShare)+' das reduções identificadas, antes de compensar os aumentos.');
    if(p.available&&p.gains.length&&p.losses.length)lines.push('Aumentos identificados de '+format('money',p.grossGain)+' compensaram parte das reduções identificadas de '+format('money',p.grossLoss)+'.');
    return lines;
  }
  function workbook(X,a){
    const wb=X.utils.book_new();
    function sheet(name,headers,rows){
      const ws=X.utils.aoa_to_sheet([headers,...rows]);
      ws['!cols']=headers.map(h=>({
        wch:/Produto|Informação|Critério|Fonte/.test(h)?65:26
      }));
      ws['!autofilter']={
        ref:ws['!ref']
      };
      X.utils.book_append_sheet(wb,ws,name);
      return ws;
    }
    const ws=sheet('Indicadores',['Indicador','Anterior','Atual','Diferença','Unidade da diferença','Variação relativa'],a.metrics.map(m=>[m.label,m.previous,m.current,m.unit==='percent'&&m.delta!==null?m.delta*100:m.delta,m.unit==='percent'?'Pontos percentuais':m.unit==='ratio'?'Multiplicador':m.unit==='money'?'BRL':'Quantidade',m.relative]));
    a.metrics.forEach((m,i)=>{
      const z=m.unit==='money'?'"R$" #,##0.00':m.unit==='percent'?'0.00%':m.unit==='ratio'?'0.00"x"':'#,##0';
      for(const c of ['B','C'])if(ws[c+(i+2)])ws[c+(i+2)].z=z;
      if(ws['D'+(i+2)])ws['D'+(i+2)].z=m.unit==='percent'?'0.00" p.p."':z;
      if(ws['F'+(i+2)])ws['F'+(i+2)].z='0.00%';
    });
    const p=a.products;
    if(p.available){
      const ps=sheet('Produtos e contribuições',['ID do produto','SKU','Produto','Anterior','Atual','Diferença (R$)','Variação relativa','Participação no sentido','Contribuição na evolução (p.p.)','Situação','Ausência em um arquivo'],p.rows.map(r=>[safeCellText(r.id),safeCellText(r.sku),safeCellText(r.name),r.previous,r.current,r.delta,r.relative,r.directionShare,r.evolutionPP===null?null:r.evolutionPP*100,r.status,r.assumed?(a.assumeAbsent?'Tratada como zero por confirmação':'Sem valor presumido'):'Não']));
      p.rows.forEach((r,i)=>{
        for(const c of ['D','E','F'])if(ps[c+(i+2)])ps[c+(i+2)].z='"R$" #,##0.00';
        for(const c of ['G','H'])if(ps[c+(i+2)])ps[c+(i+2)].z='0.00%';
        if(ps['I'+(i+2)])ps['I'+(i+2)].z='0.00" p.p."';
      });
      sheet('Conciliação',['Componente','Valor (R$)'],[['Variação total da conta',p.net],['Variação identificada em produtos comparáveis',p.identified],['Variação sem associação',p.residual],['Aumentos identificados',p.grossGain],['Reduções identificadas',p.grossLoss]]);
    } else sheet('Produtos e contribuições',['Disponibilidade'],[[p.reason]]);
    sheet('Concentração',['Período','Participação dos 5 maiores','Quantidade disponível'],[['Atual',a.currentConcentration?.top5??null,a.currentConcentration?.count??null],['Anterior',a.previousConcentration?.top5??null,a.previousConcentration?.count??null]]);
    const cs=wb.Sheets['Concentração'];
    for(const addr of ['B2','B3'])if(cs[addr])cs[addr].z='0.00%';
    sheet('Critérios',['Critério','Informação'],[['Conta',safeCellText(a.account)],['Marketplace',safeCellText(a.market)],['Atual',a.start+' a '+a.end+' · '+a.days+' dias'],['Anterior',a.previousStart+' a '+a.previousEnd+' · '+a.previousDays+' dias'],['Produtos ausentes',a.assumeAbsent?'Venda zero por confirmação de catálogo completo':'Valor desconhecido; sem variação calculada'],['Correspondência','ID exato do produto; quando ausente, SKU exato. Não associa ID de um arquivo ao SKU de outro. Sem correspondência por título.'],['Participação no sentido','Aumento de cada produto / soma dos aumentos; redução de cada produto / soma das reduções. Não divide pela variação líquida da conta.'],['Contribuição na evolução','Diferença em reais do produto / faturamento anterior da conta, expressa em pontos percentuais.'],['Conciliação','Variação total = variação identificada + variação sem associação. O saldo não é atribuído a produtos por suposição.'],['Início/fim de vendas','Exige zero explícito ou confirmação de ausência como zero. Não comprova criação ou exclusão de anúncio.'],['Exportação','Todos os produtos analisados; busca e filtros da prévia não alteram a exportação. Somente valores.'],...reading(a).map(s=>['Leitura',safeCellText(s)]),...a.warnings.map(s=>['Atenção',safeCellText(s)]),...a.sources.map(s=>['Fonte',safeCellText(s)])]);
    return wb;
  }
  return {
    format,reading,workbook
  };
});

/* === js/core/portfolio-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ClientPortfolioCore=api;
})(globalThis,function(){

  'use strict';
  const num=v=>typeof v==='number'&&Number.isFinite(v)?v:null,ratio=(a,b)=>a===null||b===null||b===0?null:a/b;
  let serial=0;
  const periodKey=(start,end)=>start+'|'+end;
  function dates(start,end){
    return /^\d{4}-\d{2}-\d{2}$/.test(start)&&/^\d{4}-\d{2}-\d{2}$/.test(end)&&!isNaN(Date.parse(start))&&!isNaN(Date.parse(end))&&new Date(start).toISOString().slice(0,10)===start&&new Date(end).toISOString().slice(0,10)===end&&start<=end;
  }
  function validRecord(r){
    return !!r&&typeof r.storeId==='string'&&typeof r.clientId==='string'&&dates(r.start,r.end)&&r.metrics&&num(r.metrics.revenue)!==null&&r.metrics.revenue>=0&&Array.isArray(r.products)&&r.products.every(p=>Array.isArray(p)&&p.length>=6)&&typeof r.updatedAt==='string'&&!isNaN(Date.parse(r.updatedAt))&&(!r.previousKey||typeof r.previousKey==='string'&&r.previousKey.split('|').length===2&&dates(...r.previousKey.split('|')));
  }
  function compact(report,profile,id){
    if(!id||!profile?.clientId)throw Error('Selecione uma loja cadastrada antes de salvar os resultados.');
    if(report.market!==profile.marketplace||![profile.account,profile.client+' · '+profile.account].some(s=>s.trim().toLocaleLowerCase('pt-BR')===String(report.account||'').trim().toLocaleLowerCase('pt-BR')))throw Error('A conta ou marketplace do relatório não corresponde à loja aplicada. Resultados não salvos no consolidado.');
    const snapshot=(r,previousKey)=>{
      if(!dates(r.start,r.end))throw Error('Período inválido para o consolidado.');
      if(num(r.metrics?.revenue)===null||r.metrics.revenue<0)throw Error('Faturamento inválido para o consolidado.');
      return {
        revision:++serial,kind:'report',storeId:id,clientId:profile.clientId,start:r.start,end:r.end,days:r.days,previousKey,updatedAt:new Date().toISOString(),metrics:Object.fromEntries(['revenue','grossRevenue','netRevenue','cancelledAmount','orders','units','ticket','spend','attributed','roas','tacos'].map(k=>[k,num(r.metrics[k])])),source:r.sales?.source||'Relatório',adsSource:r.ads?.source||'Publicidade não informada',salesRefund:num(r.sales?.refund),adsSnapshot:{
          clicks:num(r.ads?.clicks),impressions:num(r.ads?.impressions),conversions:num(r.ads?.conversions),headers:r.ads?.headers||{}
        },adsAttribution:r.ads?.attribution||(report.market==='tiktok-shop'?'gmv-max-paid-organic':'paid'),accountDaily:!!r.sales?.accountDaily,headers:r.sales?.headers||{},products:(r.sales?.products||[]).map(p=>[String(p.id||''),String(p.sku||''),String(p.name||''),num(p.revenue),num(p.units),!!p.unidentified])
      };
    };
    const out=[snapshot(report,report.previous?periodKey(report.previous.start,report.previous.end):null)];
    if(report.previous)out.push(snapshot(report.previous,null));
    return out;
  }
  function dashboardKey(start,end){
    if(!dates(start,end))return periodKey(start,end);
    const days=Math.round((Date.parse(end)-Date.parse(start))/86400000)+1;
    if(days>20&&start.slice(0,7)===end.slice(0,7)){
      const full=monthBounds(start.slice(0,7));
      return periodKey(full.start,full.end);
    }
    return periodKey(start,end);
  }
  function dashboardRecords(records){
    const chosen=new Map();
    for(const r of records){
      const k=dashboardKey(r.start,r.end),id=JSON.stringify([r.clientId,r.storeId,k]),days=Math.round((Date.parse(r.end)-Date.parse(r.start))/86400000)+1,old=chosen.get(id);
      if(!old||days>old.days||days===old.days&&String(r.updatedAt)>=String(old.record.updatedAt))chosen.set(id,{
        record:r,days,key:k
      });
    }
    return [...chosen.values()].map(({
      record:r,key
    })=>{
      const [start,end]=key.split('|');
      return {
        ...r,start,end,previousKey:r.previousKey?dashboardKey(...r.previousKey.split('|')):r.previousKey,actualStart:r.start,actualEnd:r.end,partialMonth:start!==r.start||end!==r.end
      };
    });
  }
  function aggregate(stores,records,key){
    const rows=stores.map(store=>({
      store,record:records.find(r=>r.storeId===store.id&&r.clientId===store.clientId&&periodKey(r.start,r.end)===key)||null
    })),available=rows.filter(r=>r.record&&num(r.record.metrics?.revenue)!==null),completeSales=stores.length>0&&available.length===stores.length,completeAds=completeSales&&available.every(r=>num(r.record.metrics.spend)!==null&&num(r.record.metrics.attributed)!==null);
    const sum=(field,all=true)=>available.length&&( !all||available.every(r=>num(r.record.metrics[field])!==null))?available.reduce((s,r)=>s+(num(r.record.metrics[field])||0),0):null;
    const revenue=sum('revenue'),spendKnown=sum('spend',false),adCoverage=available.filter(r=>num(r.record.metrics.spend)!==null&&num(r.record.metrics.attributed)!==null).length;
    const recGross=r=>num(r.metrics?.grossRevenue)!==null?num(r.metrics.grossRevenue):(num(r.salesRefund)!==null&&num(r.metrics?.revenue)!==null?num(r.metrics.revenue):null);
    const recCancel=r=>num(r.metrics?.cancelledAmount)!==null?num(r.metrics.cancelledAmount):(num(r.salesRefund)!==null?Math.abs(num(r.salesRefund)):null);
    const recNet=r=>num(r.metrics?.netRevenue)!==null?num(r.metrics.netRevenue):(num(r.salesRefund)!==null&&num(r.metrics?.revenue)!==null?Math.max(0,num(r.metrics.revenue)-Math.abs(num(r.salesRefund))):null);
    const hasGrossNet=available.length>0&&available.every(x=>recGross(x.record)!==null&&recNet(x.record)!==null);
    const grossRevenue=hasGrossNet?available.reduce((s,x)=>s+recGross(x.record),0):null;
    const netRevenue=hasGrossNet?available.reduce((s,x)=>s+recNet(x.record),0):null;
    const cancelledAmount=hasGrossNet?available.reduce((s,x)=>s+(recCancel(x.record)||0),0):null;
    const attributions=new Set(available.map(r=>r.record.adsAttribution||(r.store.marketplace==='tiktok-shop'?'gmv-max-paid-organic':'paid'))),adsAttribution=attributions.size===1?[...attributions][0]:'mixed';
    const spend=completeAds?sum('spend'):null,attributed=completeAds?sum('attributed'):null,orders=completeSales?sum('orders'):null,units=completeSales?sum('units'):null;
    return {
      rows,available,completeSales,completeAds,adsAttribution,coverage:available.length,adCoverage,spendKnown:available.some(r=>num(r.record.metrics.spend)!==null)?spendKnown:null,metrics:{
        revenue,grossRevenue,netRevenue,cancelledAmount,orders,units,ticket:ratio(revenue,orders),spend,attributed,roas:adsAttribution==='mixed'?null:ratio(attributed,spend),tacos:ratio(spend,revenue)
      }

    };
  }
  function comparison(stores,records,key,account,rawRecords=records){

    const current=aggregate(stores,records,key),day=86400000;
    if(!current.completeSales)return {
      report:null,reason:'Importe vendas de todas as lojas selecionadas para este período.'
    };
    const [start,end]=key.split('|'),month=monthBounds(start.slice(0,7)),monthly=start===month.start&&end===month.end;
    let currentKey=key,previousKey,previous,mode='period';
    if(monthly){

      const priorEnd=new Date(Date.parse(start)-day).toISOString().slice(0,10),prior=monthBounds(priorEnd.slice(0,7));
      mode='month';
      if(current.available.some(r=>r.record.partialMonth)){

        // Only compare a common month-to-date interval, never an incomplete month to a full one.
         const intervals=[...new Set(current.available.map(({
          record:r
        })=>periodKey(r.actualStart||r.start,r.actualEnd||r.end)))];
        const [actualStart,actualEnd]=intervals[0].split('|');
        if(intervals.length!==1||actualStart!==start)return {
          report:null,reason:'Mês com cobertura parcial: importe o mesmo intervalo desde o dia 1 para todas as lojas selecionadas.'
        };
        const priorPartialEnd=prior.start.slice(0,8)+actualEnd.slice(-2);
        if(priorPartialEnd>prior.end)return {
          report:null,reason:'Mês com cobertura parcial: o mês anterior não possui o mesmo número de dias. Compare intervalos reais iguais em Relatórios.'
        };
        currentKey=intervals[0];
        previousKey=periodKey(prior.start,priorPartialEnd);
        mode='month-to-date';
        // Exact original interval can be hidden by the monthly grouping. Never estimate or sum overlapping imports.
         previous=aggregate(stores,rawRecords,previousKey);
      } else{

        previousKey=periodKey(prior.start,prior.end);
        previous=aggregate(stores,records,previousKey);
      }

    } else{

      const refs=[...new Set(current.available.map(r=>r.record.previousKey).filter(Boolean))];
      if(refs.length>1)return {
        report:null,reason:'As lojas usam períodos anteriores diferentes. Gere comparativos com os mesmos intervalos.'
      };
      const days=Math.round((Date.parse(end)-Date.parse(start))/day)+1;
      previousKey=refs[0]||periodKey(new Date(Date.parse(start)-days*day).toISOString().slice(0,10),new Date(Date.parse(start)-day).toISOString().slice(0,10));
      previous=aggregate(stores,records,previousKey);
    }
    if(previous.available.some(r=>r.record.partialMonth))return {
      report:null,reason:'O mês anterior tem cobertura parcial. Compare intervalos reais iguais em Relatórios.'
    };
    if(!previous.completeSales)return {
      report:null,reason:(mode==='month-to-date'?'Importe o intervalo equivalente do mês anterior ('+periodLabel(...previousKey.split('|'))+')':mode==='month'?'Importe o mês anterior completo ('+periodLabel(...previousKey.split('|'))+')':'Importe o período anterior')+' para todas as lojas selecionadas. Não comparamos conjuntos de lojas diferentes.'
    };
    const pack=(group,k)=>{
      const [s,e]=k.split('|'),products=group.available.flatMap(({
        store,record
      })=>record.products.map(p=>({
        id:p[0]?(stores.length===1?p[0]:store.account+' · '+store.marketplace+' | '+p[0]):'',sku:p[1]?(stores.length===1?p[1]:store.account+' · '+store.marketplace+' | '+p[1]):'',name:(stores.length===1?'':store.account+' · '+store.marketplace+' — ')+p[2],revenue:p[3],units:p[4],unidentified:p[5]
      }))),accountDaily=group.available.some(r=>r.record.accountDaily||!r.record.products.length);
      return {
        start:s,end:e,days:Math.round((Date.parse(e)-Date.parse(s))/day)+1,metrics:group.metrics,sales:{
          revenue:group.metrics.revenue,products:accountDaily?[]:products,accountDaily,source:group.available.map(r=>r.store.account+' · '+r.store.marketplace+' · '+r.record.source).join('; '),headers:{
            revenue:'Faturamento confirmado por loja'
          }

        },ads:{
          missing:!group.completeAds,attribution:group.adsAttribution,source:group.available.map(r=>r.record.adsSource).join('; ')
        }

      };
    };
    const baseline=pack(previous,previousKey);
    if(current.adsAttribution!==previous.adsAttribution)baseline.metrics={
      ...baseline.metrics,roas:null
    };
    return {
      report:{
        account,market:stores.length===1?stores[0].marketplace:'Consolidado',...pack(current,currentKey),previous:baseline
      },mode,reason:''
    };
  }
  function monthBounds(month){
    if(!/^\d{4}-\d{2}$/.test(month))throw Error('Informe um mês válido.');
    const start=month+'-01',end=new Date(Date.UTC(+month.slice(0,4),+month.slice(5,7),0)).toISOString().slice(0,10);
    if(!dates(start,end)||end.slice(0,7)!==month)throw Error('Informe um mês válido.');
    return {
      start,end
    };
  }
  function correctMonth(all,{
    storeId,clientId,start,end,month,confirmed
  }){
    if(!confirmed)throw Error('Confirme que os dias acrescentados não tiveram vendas, unidades, pedidos nem investimento ou receita de Ads.');
    const target=monthBounds(month),key=JSON.stringify([storeId,start,end]),to=JSON.stringify([storeId,target.start,target.end]),record=all[key];
    if(!validRecord(record)||record.storeId!==storeId||record.clientId!==clientId)throw Error('Resultado não encontrado para esta loja e cliente.');
    if(start<target.start||end>target.end)throw Error('Só é permitido completar o mesmo mês, sem remover dias ou misturar meses.');
    if(key===to)throw Error('Este resultado já corresponde ao mês completo.');
    if(all[to])throw Error('Já existe um resultado para esta loja no mês completo. Reimporte o período correto ou revise o registro existente; nenhum dado foi sobrescrito.');
    const next={
      ...all
    },updatedAt=new Date().toISOString(),from=periodKey(start,end),replacement=periodKey(target.start,target.end);
    delete next[key];
    next[to]={
      ...record,start:target.start,end:target.end,days:Math.round((Date.parse(target.end)-Date.parse(target.start))/86400000)+1,updatedAt,revision:(record.revision||0)+1,periodCorrection:{
        fromStart:start,fromEnd:end,confirmedNoActivity:true,at:updatedAt
      },periodCorrectionHistory:[...(record.periodCorrectionHistory||[]),{
        start,end,at:updatedAt
      }].slice(-5)
    };
    for(const [k,r] of Object.entries(next))if(r.storeId===storeId&&r.clientId===clientId&&r.previousKey===from)next[k]={
      ...r,previousKey:replacement,updatedAt,revision:(r.revision||0)+1
    };
    return {
      records:next,key:replacement,record:next[to]
    };
  }
  function periodLabel(start,end){
    let full=false;
    try{
      const m=monthBounds(start.slice(0,7));
      full=m.start===start&&m.end===end;
    } catch{}const date=s=>s.split('-').reverse().join('/');
    return date(start)+' a '+date(end)+(full?' · mês completo':' · personalizado');
  }
  return {
    dashboardKey,dashboardRecords,monthBounds,correctMonth,periodLabel,num,periodKey,validRecord,compact,aggregate,comparison
  };
});

/* === js/core/portfolio-store.js === */

;
'use strict';
(function(root){

  const KEY='marketplace-client-results-v1';
  let volatile={};
  const read=()=>{
    try{
      const v=JSON.parse((window.LocalDatabase?.storage||localStorage).getItem(KEY)||'{}');
      return v&&typeof v==='object'&&!Array.isArray(v)?v:{};
    } catch{
      return {};
    }

  };
  root.ClientResultsStore={
    key:KEY,saveWeekly(value){
      const p=root.AccountProfiles?.current(),id=root.AccountProfiles?.activeId();
      if(!p||!id)throw Error('Selecione uma loja cadastrada.');
      const all={
        ...read(),...volatile
      },key=JSON.stringify([id,value.start,value.end]);
      if(all[key]&&all[key].kind!=='weekly')return false;
      const report={
        account:value.account,market:p.marketplace,start:value.start,end:value.end,days:Math.round((Date.parse(value.end)-Date.parse(value.start))/86400000)+1,metrics:{
          revenue:value.revenue,spend:value.spend,attributed:value.attributed,roas:value.roas,tacos:value.tacos
        },sales:{
          accountDaily:true,products:[],source:'Resumo semanal · vendas'
        },ads:{
          source:'Resumo semanal · publicidade'
        }

      };
      const r=ClientPortfolioCore.compact(report,p,id)[0];
      r.kind='weekly';
      all[key]=r;
      try{
        AppStorage.set(KEY,JSON.stringify(all));
        volatile={};
      } catch(error){
        volatile[key]=r;
        root.dispatchEvent(new Event('client-results-updated'));
        throw error;
      }
      root.dispatchEvent(new Event('client-results-updated'));
      return true;
    },list:()=>Object.entries({
      ...read(),...volatile
    }).map(([key,r])=>({
      ...r,sessionOnly:Object.hasOwn(volatile,key)
    })).filter(ClientPortfolioCore.validRecord),saveReport(report){
      const p=root.AccountProfiles?.current(),id=root.AccountProfiles?.activeId();
      if(!p||!id)throw Error('Selecione uma loja cadastrada.');
      const records=ClientPortfolioCore.compact(report,p,id),all={
        ...read(),...volatile
      };
      for(const r of records)all[JSON.stringify([id,r.start,r.end])]=r;
      try{
        AppStorage.set(KEY,JSON.stringify(all));
        volatile={};
      } catch(e){
        for(const r of records)volatile[JSON.stringify([id,r.start,r.end])]=r;
        root.dispatchEvent(new Event('client-results-updated'));
        throw e;
      }
      root.dispatchEvent(new Event('client-results-updated'));
      return true;
    }

  };
  root.ClientResultsStore.correctMonth=async function(options){
    const stores=root.AccountProfiles?.stores?.()||[],store=stores.find(s=>s.id===options.storeId&&s.clientId===options.clientId);
    if(!store)throw Error('Escolha uma loja cadastrada do cliente atual.');
    if(root.LocalDatabase)await root.LocalDatabase.flush();
    const result=ClientPortfolioCore.correctMonth({
      ...read(),...volatile
    },options);
    if(root.LocalDatabase)await root.LocalDatabase.transaction([[KEY,JSON.stringify(result.records)]]);
    else AppStorage.set(KEY,JSON.stringify(result.records));
    volatile={};
    root.dispatchEvent(new Event('client-results-updated'));
    return result;
  };
  root.addEventListener('seller-deleted',e=>{
    for(const [key,r] of Object.entries(volatile))if(r.clientId===e.detail.clientId||e.detail.storeIds.includes(r.storeId))delete volatile[key];
  });
  root.addEventListener('backup-restored',()=>{
    volatile={};
    root.dispatchEvent(new Event('client-results-updated'));
  });
})(window);

/* === js/core/reports-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ResultsReports=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){

  'use strict';
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const fields={
    sales:{
      revenue:['GMV','Faturamento (R$)', 'Faturamento','Vendas (BRL)','Receita por produtos (BRL)','Vendas (Pedido pago) (BRL)','Total do produto','Subtotal'],id:['ID do Item','# de anúncio','ID do anúncio','Item ID'],name:['Produto','Título do anúncio','Nome do produto'],sku:['SKU da Variação','SKU'],variation:['ID da Variação'],units:['Itens vendidos','Unidades (Pedido pago)','Unidades','Quantidade'],order:['N.º de venda','ID do pedido','Número do pedido','Order ID'],orders:['Pedidos pagos','Pedidos'],date:['Data da venda','Data de venda','Data de criação do pedido','Data do pedido','Data'],status:['Estado','Status do pedido'],refund:['Reembolsos','Cancelamentos e reembolsos (BRL)']
    },ads:{
      spend:['Investimento (Moeda local)','Despesas','Investimento','Gasto','Gastos','Custo','Expense','Spend'],attributed:['Receita (Moeda local)','Receita bruta (Loja atual)','Receita atribuída','Receita','GMV','Vendas por publicidade','Vendas (BRL)','Vendas (R$)'],clicks:['Cliques','Clicks'],impressions:['Impressões','Impressions'],conversions:['Vendas por publicidade (Diretas + Indiretas)','Pedidos de SKU (loja atual)','Pedidos atribuídos','Pedidos','Conversões','Conversions'],date:['Por dia','Data','Dia','Date'],name:['Título do anúncio patrocinado','Nome do anúncio','Nome da campanha','Campanha','Produto']
    }

  };
  const labels={
    revenue:'Faturamento por linha (obrigatório)',id:'ID do anúncio',name:'Produto / campanha',sku:'SKU',variation:'ID da variação',units:'Unidades',order:'ID do pedido / venda',orders:'Quantidade de pedidos',date:'Data',status:'Status do pedido',refund:'Reembolso (para conferência)',spend:'Investimento em Ads (obrigatório)',attributed:'Receita atribuída (obrigatório)',clicks:'Cliques',impressions:'Impressões',conversions:'Pedidos atribuídos'
  };
  function detect(headers,kind){
    const h=headers.map(norm),out={};
    for(const [key,aliases] of Object.entries(fields[kind])){
      out[key]=-1;
      for(const a of aliases){
        const i=h.indexOf(norm(a));
        if(i>=0){
          out[key]=i;
          break;
        }

      }

    }
    return out;
  }
  function header(matrix,kind){
    let best={
      row:0,score:-1
    };
    matrix.slice(0,40).forEach((r,i)=>{
      const m=detect(r,kind),score=Object.values(m).filter(v=>v>=0).length+(kind==='sales'?m.revenue>=0:m.spend>=0&&m.attributed>=0)*10;
      if(score>best.score)best={
        row:i,score
      };
    });
    return best.row;
  }
  function profile(matrix,kind,sheet='',filename=''){

    const title=String(matrix[0]?.[0]??''),range=title.match(/Data da análise:\s*(\d{2}\/\d{2}\/\d{4}) a (\d{2}\/\d{2}\/\d{4})/i);
    const dailyRow=matrix.findIndex(r=>norm(r[0])==='dados diarios');
    if(kind==='sales'&&range&&dailyRow>=0&&matrix[dailyRow+1]?.some(v=>norm(v)==='gmv'))return {
      platform:'tiktok-shop',daily:true,locale:'br',header:dailyRow+1,start:date(range[1]),end:date(range[2]),account:'',label:'TikTok Shop · GMV · totais diários'
    };
    const mh=header(matrix,kind),mhNames=(matrix[mh]||[]).map(norm);
    if(kind==='sales'&&['n de venda','data de venda','receita por produtos brl','pacote de diversos produtos'].every(h=>mhNames.includes(h))){

      const i=mhNames.indexOf('data de venda'),ds=matrix.slice(mh+1).map(r=>date(r[i])).filter(Boolean).sort();
      return {
        platform:'mercado-livre',reportType:'ml-sales-transactions',header:mh,daily:false,dated:true,observedOnly:true,locale:'br',start:ds[0]||null,end:ds.at(-1)||null,account:'',label:'Mercado Livre · vendas por transação · receita dos produtos'
      };
    }
    if(kind==='ads'&&['desde','ate','codigo do anuncio','receita moeda local','investimento moeda local'].every(h=>mhNames.includes(h))){

      const pairs=matrix.slice(mh+1).filter(r=>r.some(v=>String(v??'').trim())).map(r=>[date(r[mhNames.indexOf('desde')]),date(r[mhNames.indexOf('ate')])]);
      return {
        platform:'mercado-livre',reportType:'ml-product-ads',header:mh,daily:false,locale:'br',start:pairs[0]?.[0]||null,end:pairs[0]?.[1]||null,invalidPeriod:!pairs.length||pairs.some(([a,b])=>!a||!b||a!==pairs[0][0]||b!==pairs[0][1]),account:'',label:'Mercado Livre · Product Ads · investimento e receita direta + indireta'
      };
    }
    if(kind==='sales'&&norm(matrix[0]?.[0]).includes('relatorio de todos os anuncios cpc shopee'))return {
      unsupported:true,error:'Este é um relatório de publicidade da Shopee. Carregue-o em Ads, não em Vendas.'
    };
    const first=(matrix[0]||[]).map(norm);
    if(kind==='sales'&&['id do item','id da variacao','sku principle','vendas pedido pago brl','unidades pedido pago'].every(h=>first.includes(h))){

      const range=String(filename).match(/parentskudetail\.(\d{4})(\d{2})(\d{2})_(\d{4})(\d{2})(\d{2})/i);
      return {
        platform:'shopee',reportType:'shopee-product-sales',daily:false,locale:'br',header:0,start:range?date(`${range[1]}-${range[2]}-${range[3]}`):null,end:range?date(`${range[4]}-${range[5]}-${range[6]}`):null,account:'',label:'Shopee · vendas pagas por produto · somente totais dos anúncios'
      };
    }
    const adsHeaders=(matrix[0]||[]).map(norm);
    if(kind==='ads'&&['por dia','custo','pedidos de sku loja atual','receita bruta loja atual','roi loja atual','moeda'].every(h=>adsHeaders.includes(h))){

      const i=adsHeaders.indexOf('por dia'),dates=matrix.slice(1).map(r=>date(r[i])).filter(Boolean).sort();
      return {
        platform:'tiktok-shop',reportType:'gmv-max-daily',daily:true,locale:'en',header:0,start:dates[0]||null,end:dates.at(-1)||null,account:'',label:'TikTok Shop · GMV Max · campanha por dia (pedidos pagos e orgânicos)'
      };
    }
    if(kind==='ads'&&['id do produto','custo','pedidos de sku','receita bruta','roi'].every(h=>adsHeaders.includes(h)))return {
      platform:'tiktok-shop',reportType:'gmv-max-products',unsupported:true,header:0,locale:'en',label:'TikTok Shop · GMV Max · produtos da campanha',error:'Este arquivo detalha produtos de uma campanha e não representa necessariamente o investimento total. Em Ads, use Campaign overview data por dia, incluindo todas as campanhas da loja.'
    };
    const h=matrix[0]||[],n=h.map(norm),isDaily=kind==='sales'&&['produto pago','pedido feito'].includes(norm(sheet))&&n.includes('vendas brl')&&n.includes('pedidos')&&n.includes('vendas por pedido');
    const isAds=kind==='ads'&&norm(matrix[0]?.[0]).includes('relatorio de todos os anuncios cpc shopee');
    if(!isDaily&&!isAds)return null;
    const periodRow=isDaily?matrix[1]:matrix.find(r=>norm(r[0])==='periodo');
    const text=String(periodRow?.[isDaily?0:1]??''),m=text.match(/(\d{2}\/\d{2}\/\d{4})\s*-\s*(\d{2}\/\d{2}\/\d{4})/);
    return {
      platform:'shopee',reportType:isAds?'shopee-ads':'shopee-daily-sales',daily:isDaily,locale:isAds?'en':'br',header:isDaily?3:header(matrix,kind),start:m?date(m[1]):null,end:m?date(m[2]):null,account:isAds?String(matrix.find(r=>norm(r[0])==='nome da loja')?.[1]??matrix.find(r=>norm(r[0])==='nome de usuario')?.[1]??''):'',label:isDaily?'Shopee · '+sheet+' · totais diários':'Shopee Ads · GMV e Despesas · período completo'
    };
  }
  function number(v,locale='br'){
    if(typeof v==='number')return Number.isFinite(v)?v:null;
    if(v===null||v===undefined||!String(v).trim())return null;
    let s=String(v).trim().replace(/R\$|BRL/gi,'').replace(/\s/g,'');
    if(!/^-?[\d.,]+$/.test(s))return null;
    if(locale==='br'){
      if(!/^-?(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/.test(s))return null;
      s=s.replace(/\./g,'').replace(',','.');
    } else{
      if(!/^-?(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/.test(s))return null;
      s=s.replace(/,/g,'');
    }
    const n=Number(s);
    return Number.isFinite(n)?n:null;
  }
  const localIsoDate=(d=new Date())=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.localIsoDate(d):`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  function date(v){
    if(v instanceof Date&&!isNaN(v))return localIsoDate(v);
    if(typeof v==='number'&&v>1&&v<100000)return new Date(Date.UTC(1899,11,30)+Math.floor(v)*86400000).toISOString().slice(0,10);
    let s=String(v??'').trim(),m=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:$|[ T])/);
    if(!m){
      const b=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:$|\s)/);
      if(b)m=[b[0],b[3],b[2],b[1]];
    }
    if(!m){
      const a=norm(s).match(/^(\d{1,2}) (jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez) (\d{4})$/);
      if(a)m=[a[0],a[3],['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'].indexOf(a[2])+1,a[1]];
    }
    if(!m){
      const p=norm(s).match(/^(\d{1,2}) de (\w+) de (\d{4})/),months=['janeiro','fevereiro','marco','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
      if(p&&months.includes(p[2]))m=[p[0],p[3],months.indexOf(p[2])+1,p[1]];
    }
    if(!m)return null;
    const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));
    return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()===+m[2]-1&&d.getUTCDate()===+m[3]?d.toISOString().slice(0,10):null;
  }
  const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/86400000)+1;
  const shift=(s,n)=>new Date(Date.parse(s)+n*86400000).toISOString().slice(0,10);
  function period(start,kind,customEnd){
    if(!date(start))throw Error('Informe uma data inicial válida.');
    const end=kind==='custom'?date(customEnd):kind==='monthly'?new Date(Date.UTC(+start.slice(0,4),+start.slice(5,7),0)).toISOString().slice(0,10):shift(start,kind==='weekly'?6:14);
    if(kind==='monthly')start=start.slice(0,8)+'01';
    if(!end||start>end)throw Error('Informe uma data final válida, igual ou posterior à inicial.');
    const n=days(start,end),previousEnd=shift(start,-1);
    return {
      start,end,previousStart:kind==='monthly'?previousEnd.slice(0,8)+'01':shift(start,-n),previousEnd
    };
  }
  function validatePeriod(p,start,end,confirmed){
    if(!date(start)||!date(end)||start>end)throw Error('Período inválido.');
    if(!p?.start||!p?.end)return '';
    if(p.observedOnly){
      if(!confirmed)throw Error('Confirme que a exportação de vendas abrange todo o período selecionado, inclusive dias sem vendas.');
      return 'As primeiras e últimas vendas registradas não definem o intervalo exportado. Abrangência do período confirmada pelo usuário; dias sem transações não são inseridos como linhas de venda.';
    }
    if(p.daily||p.dated){
      if(start<p.start||end>p.end)throw Error('O arquivo da conta não cobre todo o período selecionado.');
    } else if(start!==p.start||end!==p.end)throw Error('O relatório está agregado de '+p.start+' a '+p.end+'. Selecione esse período agregado ou exporte outro relatório.');
    return '';
  }
  const ratio=(a,b)=>a===null||b===null||b===0?null:a/b;
  function read(matrix,mapping,kind,opt){
    const native=profile(matrix,kind,opt.sheet||'',opt.filename||opt.source||'');
    const coverageNotice=validatePeriod(native,opt.start,opt.end,opt.confirmed);
    if(native?.reportType==='ml-product-ads'){
      if(native.invalidPeriod||opt.start!==native.start||opt.end!==native.end)throw Error('Product Ads: selecione exatamente o período agregado do arquivo. Não é possível dividir o investimento mensal por semana.');
      if(opt.header!==native.header||['spend','attributed','clicks','impressions','conversions'].some(k=>mapping[k]!==detect(matrix[native.header],'ads')[k]))throw Error('Mantenha as colunas reconhecidas de Product Ads.');
    }
    if(native?.reportType==='ml-sales-transactions'&&(mapping.date!==detect(matrix[native.header],'sales').date||mapping.revenue!==detect(matrix[native.header],'sales').revenue||mapping.id!==detect(matrix[native.header],'sales').id))throw Error('Mercado Livre: mantenha Data de venda, Receita por produtos e anúncio para filtrar datas e remover totais de pacotes.');
    if(native?.unsupported)throw Error(native.error);
    if(native?.reportType==='shopee-product-sales'&&(opt.level!=='parents'||opt.locale!=='br'||opt.header!==0||['revenue','id','variation','units'].some(k=>mapping[k]!==detect(matrix[0],'sales')[k])))throw Error('Shopee: mantenha vendas pagas, unidades pagas, formato brasileiro e somente totais dos anúncios para evitar duplicidade.');
    if(native?.reportType==='gmv-max-daily'){
      if(opt.locale!=='en'||opt.header!==0||['spend','attributed','date','conversions'].some(k=>mapping[k]!==detect(matrix[0],'ads')[k]))throw Error('Mantenha as colunas reconhecidas e o formato internacional do GMV Max.');
      const currency=matrix[0].map(norm).indexOf('moeda');
      if(matrix.slice(1).some(r=>date(r[mapping.date])&&String(r[currency]).trim()!=='BRL'))throw Error('GMV Max: o relatório deve estar em BRL.');
      opt={
        ...opt,accountDaily:true,platform:'tiktok-shop'
      };
    }
    const required=kind==='sales'?['revenue']:['spend','attributed'];
    for(const f of required)if(!(mapping[f]>=0))throw Error('Selecione a coluna: '+labels[f]);
    const selected=Object.values(mapping).filter(i=>i>=0);
    if(new Set(selected).size!==selected.length)throw Error('Uma coluna foi usada em dois campos. Revise o mapeamento.');
    if(!date(opt.start)||!date(opt.end)||opt.start>opt.end)throw Error('Período inválido.');
    if(mapping.date<0&&!opt.confirmed)throw Error('Sem coluna de data: confirme que o arquivo corresponde ao período inteiro.');
    const issues=[],accepted=[],seenDates=new Set(),raw=matrix.slice(opt.header+1),cell=(r,k)=>mapping[k]>=0?r[mapping[k]]:null;
    const isMlTx=native?.reportType==='ml-sales-transactions';
    const hdrNorm=isMlTx?(matrix[opt.header]||[]).map(norm):[];
    const mlPackCol=isMlTx?hdrNorm.indexOf('pacote de diversos produtos'):-1;
    const mlUnitPriceCol=isMlTx?(hdrNorm.indexOf('preco unitario de venda do anuncio brl')>=0?hdrNorm.indexOf('preco unitario de venda do anuncio brl'):hdrNorm.findIndex(h=>h.includes('preco unitario'))):-1;
    const mlPackChildRevenue=r=>{
      if(!isMlTx||mlPackCol<0||mlUnitPriceCol<0)return null;
      if(norm(r[mlPackCol])!=='sim')return null;
      const u=mapping.units>=0?number(cell(r,'units'),opt.locale):null;
      const up=number(r[mlUnitPriceCol],opt.locale);
      if(u===null||u<=0||!Number.isInteger(u)||up===null||up<0)return null;
      return Math.round(u*up*100)/100;
    };
    let outside=0,hasInvalidRefund=false,cancelledRevenue=0;
    raw.forEach((r,index)=>{
      const line=opt.header+index+2;
      if(!r.some(v=>v!==null&&v!==undefined&&String(v).trim()))return;
      const issue=reason=>issues.push({
        line,reason
      });
      if(['total','totais','total geral','resumo'].includes(norm(cell(r,'name')))||['total','totais','total geral'].includes(norm(cell(r,'id')))){
        issue('Linha de total ignorada');
        return;
      }
      if(mapping.date>=0){
        const d=date(cell(r,'date'));
        if(native?.reportType==='gmv-max-daily'&&String(cell(r,'date')).trim()==='-'){
          issue('Linha de total ignorada');
          return;
        }
        if(!d){
          issue('Data ausente ou inválida');
          return;
        }
        if(d<opt.start||d>opt.end){
          outside++;
          return;
        }
        if(opt.accountDaily){
          if(seenDates.has(d))throw Error('Data duplicada no resumo diário: '+d);
          seenDates.add(d);
        }

      }
      if(kind==='sales'&&mapping.variation>=0&&opt.level==='parents'&&String(cell(r,'variation')??'').trim()!=='-'){
        issue('Variação ignorada: modo total do anúncio');
        return;
      }
      if(kind==='sales'&&mapping.variation>=0&&opt.level==='variants'&&String(cell(r,'variation')??'').trim()==='-'){
        issue('Total do anúncio ignorado: modo variações');
        return;
      }
      const skipPack=kind==='sales'&&mapping.id>=0&&!String(cell(r,'id')??'').trim()&&!String(cell(r,'sku')??'').trim();
      const status=norm(cell(r,'status'));
      if(kind==='sales'&&opt.exclude&&/cancel|devol|reembols|refund|returned/.test(status)){
        let cRev=!skipPack&&mapping.revenue>=0?number(cell(r,'revenue'),opt.locale):null;
        if(cRev===null&&!skipPack)cRev=mlPackChildRevenue(r);
        if(cRev!==null&&cRev>=0)cancelledRevenue+=cRev;
        issue('Status excluído: '+String(cell(r,'status')));
        return;
      }
      if(skipPack&&isMlTx){
        issue('Sem ID e SKU: possível total de pacote ou linha sem produto');
        return;
      }
      const vals={};
      for(const key of Object.keys(fields[kind])){
        if(['revenue','units','orders','refund','spend','attributed','clicks','impressions','conversions'].includes(key)){
          vals[key]=mapping[key]>=0?number(cell(r,key),opt.platform==='tiktok-shop'&&key==='refund'?'en':opt.locale):null;
        }

      }
      if(kind==='sales'&&vals.revenue===null&&!skipPack){
        const packRev=mlPackChildRevenue(r);
        if(packRev!==null)vals.revenue=packRev;
      }
      if(required.some(f=>vals[f]===null||vals[f]<0)){
        issue('Valor obrigatório ausente, inválido ou negativo');
        return;
      }
      for(const key of ['units','orders','clicks','impressions','conversions'])if(mapping[key]>=0&&(vals[key]===null||vals[key]<0||!Number.isInteger(vals[key]))){
        vals[key]=null;
        issue(labels[key]+': contagem inválida; indicador indisponível');
      }
      const invalidRefund=mapping.refund>=0&&String(cell(r,'refund')??'').trim()&&vals.refund===null;
      if(invalidRefund)issue('Reembolso inválido');
      if(skipPack){
        issue('Sem ID e SKU: possível total de pacote ou linha sem produto');
        return;
      }
      if(invalidRefund)hasInvalidRefund=true;
      accepted.push({
        ...vals,id:String(cell(r,'id')??'').trim().toUpperCase(),name:String(cell(r,'name')??'').trim(),sku:String(cell(r,'sku')??'').trim(),order:String(cell(r,'order')??'').trim(),line
      });
    });
    if(native?.reportType==='gmv-max-daily'&&(accepted.length!==days(opt.start,opt.end)||issues.some(i=>i.reason!=='Linha de total ignorada')))throw Error('GMV Max: faltam dias ou existem valores inválidos. Exporte o período completo por dia.');
    if(!accepted.length)throw Error('Nenhuma linha válida no período. Confira datas, cabeçalho, números e nível dos dados.');
    const sum=k=>accepted.some(r=>r[k]===null||r[k]===undefined)?null:accepted.reduce((a,r)=>a+r[k],0);
    const meta={
      coverageNotice,accepted:accepted.length,outside,issues,mapping,source:opt.source,period:[opt.start,opt.end],dated:mapping.date>=0,accountDaily:!!opt.accountDaily,platform:opt.platform,attribution:native?.reportType==='gmv-max-daily'?'gmv-max-paid-organic':undefined,level:opt.level,exclude:opt.exclude,headers:Object.fromEntries(Object.entries(mapping).filter(([,i])=>i>=0).map(([k,i])=>[k,String(matrix[opt.header][i])]))
    };
    if(kind==='ads')return {
      ...meta,kind,spend:sum('spend'),attributed:sum('attributed'),clicks:sum('clicks'),impressions:sum('impressions'),conversions:sum('conversions'),rows:accepted
    };
    const orders=mapping.order>=0?(accepted.some(r=>!r.order)?null:new Set(accepted.map(r=>r.order)).size):opt.orderMode==='sum'?sum('orders'):null;
    const map=new Map();
    for(const r of opt.accountDaily?[]:accepted){
      const key=r.id||r.sku||'line:'+r.line;
      if(!map.has(key))map.set(key,{
        id:r.id,sku:r.sku,name:r.name||'Produto sem nome',revenue:0,units:0,unidentified:!r.id&&!r.sku
      });
      const p=map.get(key);
      p.revenue+=r.revenue;
      p.units=p.units===null||r.units===null?null:p.units+r.units;
    }
    const products=[...map.values()].sort((a,b)=>b.revenue-a.revenue||a.id.localeCompare(b.id)),revenue=sum('revenue');
    let acc=0;
    products.forEach((p,i)=>{
      p.share=ratio(p.revenue,revenue);
      acc+=p.revenue;
      p.accumulated=ratio(acc,revenue);
      p.rank=i+1;
      p.cls=p.revenue===0?'Sem vendas':i===0||p.accumulated<=.8+1e-10?'A':p.accumulated<=.95+1e-10?'B':'C';
    });
    const refundVal=hasInvalidRefund?null:accepted.some(r=>r.refund!==null)?accepted.reduce((a,r)=>a+(r.refund??0),0):null;
    const hasStatusCancel=mapping.status>=0&&!!opt.exclude;
    const cancelledAmount=hasStatusCancel?cancelledRevenue:(refundVal!==null?Math.abs(refundVal):null);
    const grossRevenue=hasStatusCancel?revenue+cancelledRevenue:(refundVal!==null?revenue:null);
    const netRevenue=hasStatusCancel?revenue:(refundVal!==null?Math.max(0,revenue-Math.abs(refundVal)):null);
    return {
      ...meta,kind,revenue,grossRevenue,netRevenue,cancelledAmount,units:sum('units'),orders,refund:refundVal,ticket:ratio(revenue,orders),products,rows:accepted
    };
  }
  function emptyAds(){
    return {
      missing:true,spend:null,attributed:null,clicks:null,impressions:null,conversions:null,issues:[],headers:{},source:'Ads não informado',accepted:0,outside:0,rows:[]
    };
  }
  function metrics(s,a=emptyAds()){
    return {
      revenue:s.revenue,grossRevenue:s.grossRevenue??null,netRevenue:s.netRevenue??null,cancelledAmount:s.cancelledAmount??null,orders:s.orders,units:s.units,ticket:s.ticket,spend:a.spend,attributed:a.attributed,roas:ratio(a.attributed,a.spend),acos:ratio(a.spend,a.attributed),tacos:ratio(a.spend,s.revenue),clicks:a.clicks,impressions:a.impressions,ctr:ratio(a.clicks,a.impressions),cpc:ratio(a.spend,a.clicks),conversions:a.conversions,conversion:ratio(a.conversions,a.clicks)
    };
  }
  const metricLabels={
    revenue:'Faturamento',orders:'Pedidos',units:'Unidades',ticket:'Ticket médio',spend:'Investimento em Ads',attributed:'Receita atribuída ao Ads',roas:'ROAS',acos:'ACOS',tacos:'TACOS',clicks:'Cliques',impressions:'Impressões',ctr:'CTR',cpc:'CPC',conversions:'Pedidos atribuídos',conversion:'Conversão de Ads'
  };
  function metricLabel(report,key){
    if(report?.ads?.attribution==='gmv-max-paid-organic')return ({
      roas:'ROI GMV Max',attributed:'Receita bruta GMV Max (paga + orgânica)',conversions:'Pedidos de SKU GMV Max',acos:'Custo / receita GMV Max'
    })[key]||metricLabels[key];
    return metricLabels[key];
  }
  function compare(current,previous){
    return Object.fromEntries(Object.keys(current).map(k=>[k,{
      current:current[k],previous:previous?previous[k]:null,change:previous?ratio(current[k]===null||previous[k]===null?null:current[k]-previous[k],previous[k]):null
    }]));
  }
  function productChanges(current,previous){
    const old=new Map(previous.filter(p=>p.id||p.sku).map(p=>[p.id||p.sku,p])),now=new Set(current.filter(p=>p.id||p.sku).map(p=>p.id||p.sku));
    return [...current.map(p=>{
      const b=old.get(p.id||p.sku);
      return {
        id:p.id,sku:p.sku,name:p.name,current:p.revenue,previous:b?.revenue??null,change:b?ratio(p.revenue-b.revenue,b.revenue):null,cls:p.cls,oldClass:b?.cls??'Sem correspondência'
      };
    }),...previous.filter(p=>(p.id||p.sku)&&!now.has(p.id||p.sku)).map(p=>({
      id:p.id,sku:p.sku,name:p.name,current:null,previous:p.revenue,change:null,cls:'Sem correspondência',oldClass:p.cls
    }))];
  }
  return {
    fields,labels,metricLabels,norm,detect,header,profile,number,date,days,period,validatePeriod,read,emptyAds,metrics,metricLabel,compare,productChanges
  };
});

/* === js/core/reports-export.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ResultsReportExport=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){

  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  const moneyKeys=['revenue','ticket','spend','attributed','cpc'],pctKeys=['acos','tacos','ctr','conversion'],countKeys=['orders','units','clicks','impressions','conversions'];
  function format(key,v){
    if(v===null||v===undefined)return 'Não disponível';
    if(moneyKeys.includes(key))return v.toLocaleString('pt-BR',{
      style:'currency',currency:'BRL'
    });
    if(pctKeys.includes(key)||key==='change')return (v*100).toLocaleString('pt-BR',{
      maximumFractionDigits:2
    })+'%';
    return v.toLocaleString('pt-BR',{
      maximumFractionDigits:2
    })+(key==='roas'?'x':'');
  }
  function notes(r){
    const s=r.sales,a=r.ads;
    return [
    ...(a.attribution==='gmv-max-paid-organic'?['GMV Max: a receita bruta e os pedidos incluem atribuição paga e orgânica. O ROI GMV Max usa receita bruta ÷ custo; não representa exclusivamente vendas geradas por cliques pagos. O custo abrange apenas as campanhas presentes no arquivo.']:[]),
    ...[s,a].filter(v=>v.coverageNotice).map(v=>v.coverageNotice),
    ...(a.missing?['Ads não informado. Investimento e indicadores de publicidade ficam indisponíveis, nunca zerados.']:[]),
    ...(s.platform==='tiktok-shop'?['TikTok Shop: faturamento representa GMV, sem somar receita bruta, canais ou cofinanciamento. Ticket = GMV / pedidos; pode diferir do AOV da plataforma. Clientes e visitantes únicos não são somados entre dias.']:[]),
    ...(a.attributed>s.revenue?['A receita atribuída ao Ads supera o faturamento selecionado. As bases e janelas podem diferir (por exemplo, pedidos realizados versus pagos); não interprete a diferença como vendas adicionais ou receita orgânica negativa.']:[]),
    ...(s.platform==='mercado-livre'?['Mercado Livre: receita dos produtos por data de venda, sem somar frete nem o total líquido após tarifas. Em pacotes de diversos produtos, a linha resumo sem anúncio é ignorada e os itens individuais são computados por Unidades × Preço unitário. O filtro de cancelamentos/devoluções depende do status atual na data da exportação.']:[]),
    ...(s.platform==='shopee'&&!s.accountDaily?['Shopee: base de vendas pagas por produto, usando somente totais dos anúncios. Não some as variações nem as outras abas, que podem repetir produtos. Pedidos únicos e ticket médio não são determinados por este arquivo; confirme no painel se a exportação cobre todas as vendas da loja.']:[]),
    ...(s.accountDaily?['Fonte de vendas: resumo diário da conta. Pedidos somados por dia, sem repetir o total mensal. Este arquivo não fornece o catálogo completo: produtos e Curva ABC ficam indisponíveis; unidades são exibidas quando fornecidas.']:[]),
    'Faturamento é a soma da coluna selecionada: '+s.headers.revenue+'. A receita atribuída ao Ads já pode estar incluída nas vendas e não é somada ao faturamento.',
    'ROAS = receita atribuída ÷ investimento. ACOS = investimento ÷ receita atribuída. TACOS = investimento ÷ faturamento. Sem denominador ou com denominador zero, o indicador fica indisponível. Não representam lucro.',
    'Pedidos: IDs únicos de venda/pedido, quando mapeados; ou soma de contagens somente após confirmação de que não se sobrepõem. Relatórios agregados por produto podem contar o mesmo pedido várias vezes. Ticket médio = faturamento ÷ pedidos.',
    'Curva ABC por faturamento: primeiro item sempre A; demais A até 80% acumulados, B até 95%, C acima. Produtos ausentes em um período não são tratados automaticamente como venda zero.',
    'Estornos não são abatidos automaticamente. A coluna de reembolso é apresentada para conferência. Filtro de status '+(s.exclude?'ativado: exclui linhas com cancelamento, devolução ou reembolso no status.':'desativado: mantém todas as linhas com valores válidos.'),
    'A atribuição de Ads pode usar janelas e datas diferentes das vendas. Revise os períodos e a metodologia da plataforma antes de comparar. CTR = cliques ÷ impressões; CPC = investimento ÷ cliques; conversão = pedidos atribuídos ÷ cliques.',
    ...[s,a,...(r.previous?[r.previous.sales,r.previous.ads]:[])].map(src=>src.reused?`${src.source}: resumo recuperado da mesma loja e período. Linhas originais não disponíveis nesta sessão.`:`${src.source}: ${src.accepted} linhas utilizadas, ${src.outside} fora do período, ${src.issues.length} ocorrências de conferência. ${src.dated?'Datas filtradas por linha.':'Arquivo agregado: período confirmado pelo usuário.'}`),
    ...(s.refund!==null?[`Soma dos valores preenchidos de reembolso nas linhas utilizadas: ${format('revenue',s.refund)} (sinal original; sem abatimento adicional; células vazias não informam reembolso).`]:[]),
    ...(s.products.some(p=>p.unidentified)?['Há produtos sem ID e SKU; eles aparecem separados por linha e não são comparados entre períodos.']:[]),
    ...(r.previous&&r.days!==r.previous.days?['Os períodos têm durações diferentes. Compare também o faturamento médio diário.']:[])
    ];
  }
  function insights(r){
    const lines=[`Faturamento de ${format('revenue',r.metrics.revenue)} em ${r.days} dias; média diária de ${format('revenue',r.metrics.revenue/r.days)}.`,r.ads.missing?'Relatório de vendas sem dados de publicidade.':`Investimento em Ads de ${format('spend',r.metrics.spend)}; ${r.ads.attribution==='gmv-max-paid-organic'?'ROI GMV Max':'ROAS'} ${format('roas',r.metrics.roas)} e TACOS ${format('tacos',r.metrics.tacos)}.`];
    const top=r.sales.products[0];
    if(top&&top.revenue>0)lines.push(`Maior faturamento: ${top.name}, com ${format('revenue',top.revenue)} (${format('change',top.share)} do total).`);
    const c=r.comparison.revenue;
    if(r.previous){
      lines.push(c.change===null?'Variação de faturamento sem base percentual no período anterior.':`O faturamento ${c.change>=0?'cresceu':'caiu'} ${format('change',Math.abs(c.change))} em relação ao período anterior.`);
      lines.push(`Média diária anterior: ${format('revenue',r.previous.metrics.revenue/r.previous.days)}.`);
    }
    return lines;
  }
  function html(r,R){
    const kpis=Object.entries(r.metrics).map(([k,v])=>`<div class="kpi"><span>${esc(R.metricLabel(r,k))}</span><strong>${esc(format(k,v))}</strong>${r.previous?`<small>Anterior: ${esc(format(k,r.previous.metrics[k]))}<br>Variação relativa: ${esc(format('change',r.comparison[k].change))}</small>`:''}</div>`).join('');
    const rows=r.sales.products.map(p=>`<tr><td>${esc(p.id||p.sku||'Sem ID')}</td><td>${esc(p.name)}</td><td>${esc(format('units',p.units))}</td><td>${esc(format('revenue',p.revenue))}</td><td>${esc(format('change',p.share))}</td><td>${esc(p.cls)}</td></tr>`).join('');
    const changes=r.previous?`<h2>Comparação de produtos</h2><table><thead><tr><th>ID / SKU</th><th>Produto</th><th>Anterior</th><th>Atual</th><th>Variação</th><th>Classe anterior → atual</th></tr></thead><tbody>${r.changes.map(p=>`<tr><td>${esc(p.id||p.sku)}</td><td>${esc(p.name)}</td><td>${esc(format('revenue',p.previous))}</td><td>${esc(format('revenue',p.current))}</td><td>${esc(format('change',p.change))}</td><td>${esc(p.oldClass)} → ${esc(p.cls)}</td></tr>`).join('')}</tbody></table>`:'';
    const top=r.sales.products.slice(0,5),max=top[0]?.revenue||1;
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Resultados — ${esc(r.account)}</title><style>body{font:15px/1.55 Arial,sans-serif;color:#17354b;background:#edf3f6;margin:0}main{max-width:1100px;margin:30px auto;padding:40px;background:white;border-radius:18px}h1{font-size:30px;margin:4px 0}h2{font-size:21px;margin-top:30px}p,li{color:#485d6b}header{border-bottom:3px solid #11b6a3;padding-bottom:20px}.eyebrow{color:#007d70;font-weight:bold}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:24px 0}.kpi{padding:18px;border:1px solid #dbe5ec;border-radius:12px}.kpi span,.kpi small{display:block}.kpi strong{display:block;font-size:23px;margin:6px 0}.kpi small{font-size:12px;color:#637988}table{width:100%;border-collapse:collapse;font-size:12px}th{background:#17354b;color:white}th,td{text-align:left;border-bottom:1px solid #dbe5ec;padding:10px;overflow-wrap:anywhere}td:nth-child(2){max-width:330px}tr{break-inside:avoid}.bar{height:12px;background:#10aa98;border-radius:4px;margin:4px 0 14px}.chart{max-width:700px}.notes{white-space:pre-wrap}.toolbar{padding:15px;text-align:center}button{background:#17354b;color:white;border:0;border-radius:8px;padding:12px 20px;cursor:pointer}small{color:#526b7b}@media(max-width:650px){main{padding:18px;margin:0}.grid{grid-template-columns:1fr 1fr}table{font-size:10px}th,td{padding:5px}}@media print{@page{size:A4;margin:14mm}body{background:white;font-size:11px}main{margin:0;padding:0;max-width:none}.toolbar{display:none}.grid{grid-template-columns:repeat(3,1fr)}.kpi{break-inside:avoid;padding:10px}.kpi strong{font-size:18px}h2{break-after:avoid}thead{display:table-header-group}th{color:#17354b;background:#edf3f6}a{color:inherit}table{font-size:10px}}</style></head><body><div class="toolbar"><button onclick="window.print()">Imprimir / Salvar como PDF</button></div><main><header><div class="eyebrow">RELATÓRIO DE RESULTADOS · ${esc(r.market)}</div><h1>${esc(r.account)}</h1><p>${esc(r.start)} a ${esc(r.end)} · ${r.days} dias${r.previous?`<br>Comparativo: ${esc(r.previous.start)} a ${esc(r.previous.end)}`:''}</p></header><div class="grid">${kpis}</div><h2>Leitura do período</h2><ul>${insights(r).map(s=>`<li>${esc(s)}</li>`).join('')}</ul>${r.sales.accountDaily?'<p>Produtos e Curva ABC indisponíveis nesta fonte: o relatório contém totais diários da conta.</p>':'<h2>Produtos com maior faturamento</h2>'}<div class="chart">${top.map(p=>`<div>${esc(p.name)} — ${esc(format('revenue',p.revenue))}</div><div class="bar" style="width:${Math.max(0,p.revenue/max*100).toFixed(2)}%"></div>`).join('')}</div>${r.comment?`<h2>Observações e próximos passos</h2><p class="notes">${esc(r.comment)}</p>`:''}<h2>Produtos e Curva ABC</h2><table><thead><tr><th>ID / SKU</th><th>Produto</th><th>Unidades</th><th>Faturamento</th><th>Participação</th><th>Classe</th></tr></thead><tbody>${rows}</tbody></table>${changes}<h2>Fontes e critérios</h2><ul>${notes(r).map(s=>`<li>${esc(s)}</li>`).join('')}</ul><p>Valores em BRL. Relatório preparado por Felipe Heidenblut · @felipe.social.</p></main></body></html>`;
  }
  function workbook(X,r,R){
    const wb=X.utils.book_new();
    function sheet(name,rows,widths){
      const ws=X.utils.aoa_to_sheet(rows);
      ws['!cols']=widths.map(wch=>({
        wch
      }));
      X.utils.book_append_sheet(wb,ws,name);
      return ws;
    }
    const summary=[['Indicador','Atual','Anterior','Variação relativa'],...Object.entries(r.metrics).map(([k,v])=>[R.metricLabel(r,k),v,r.previous?.metrics[k]??null,r.comparison[k].change])];
    const ws=sheet('Resultados',summary,[32,24,24,25]);
    Object.keys(r.metrics).forEach((k,i)=>{
      for(const c of ['B','C'])if(ws[c+(i+2)])ws[c+(i+2)].z=moneyKeys.includes(k)?'"R$" #,##0.00':pctKeys.includes(k)?'0.00%':k==='roas'?'0.00"x"':countKeys.includes(k)?'#,##0':'#,##0.00';
      if(ws['D'+(i+2)])ws['D'+(i+2)].z='0.00%';
    });
    function productSheet(name,products){
      const p=sheet(name,[['ID do anúncio','SKU','Produto','Unidades','Faturamento','Participação','Acumulado','Classe ABC'],...products.map(p=>[safeCellText(p.id),safeCellText(p.sku),safeCellText(p.name),p.units,p.revenue,p.share,p.accumulated,p.cls])],[22,22,65,14,23,18,18,18]);
      p['!autofilter']={
        ref:p['!ref']
      };
      products.forEach((_,i)=>{
        if(p['E'+(i+2)])p['E'+(i+2)].z='"R$" #,##0.00';
        for(const c of ['F','G'])if(p[c+(i+2)])p[c+(i+2)].z='0.00%';
      });
    }
    if(r.sales.accountDaily)sheet('Produtos', [['Disponibilidade'],['Não disponível: fonte de vendas contém totais diários da conta, sem catálogo completo por produto.']],[110]);
    else productSheet('Produtos',r.sales.products);
    if(r.previous){
      const c=sheet('Comparativo produtos',[['ID','SKU','Produto','Faturamento anterior','Faturamento atual','Variação relativa','Classe anterior','Classe atual'],...r.changes.map(p=>[safeCellText(p.id),safeCellText(p.sku),safeCellText(p.name),p.previous,p.current,p.change,p.oldClass,p.cls])],[22,22,60,24,24,24,22,22]);
      c['!autofilter']={
        ref:c['!ref']
      };
      r.changes.forEach((_,i)=>{
        for(const col of ['D','E'])if(c[col+(i+2)])c[col+(i+2)].z='"R$" #,##0.00';
        if(c['F'+(i+2)])c['F'+(i+2)].z='0.00%';
      });
    }
    const sources=[r.sales,r.ads,...(r.previous?[r.previous.sales,r.previous.ads]:[])];
    sheet('Conferência',[['Fonte','Linha','Ocorrência'],...sources.flatMap(s=>s.issues.map(i=>[safeCellText(s.source),i.line,safeCellText(i.reason)]))],[65,12,100]);
    sheet('Critérios',[['Campo','Informação'],['Conta',safeCellText(r.account)],['Marketplace',safeCellText(r.market)],['Período',r.start+' a '+r.end],['Comparativo',r.previous?r.previous.start+' a '+r.previous.end:'Não utilizado'],['Observações',safeCellText(r.comment)],...insights(r).map(s=>['Leitura',safeCellText(s)]),...notes(r).map(s=>['Critério',safeCellText(s)]),...sources.flatMap(s=>Object.entries(s.headers).map(([k,v])=>[safeCellText(s.source+' · '+R.labels[k]),safeCellText(v)]))],[65,120]);
    return wb;
  }
  return {
    esc,format,notes,insights,html,workbook
  };
});
