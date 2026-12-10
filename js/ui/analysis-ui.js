/* === js/ui/abc-compare.js === */

;
'use strict';
(function(){

  const C=window.ABCCompare,X=window.XLSX,$=id=>document.getElementById(id);
  let loaded=[null,null],tickets=[0,0],rows=[],page=0;
  const account=window.AccountProfiles?.current();
  if(account){
    $('compareAccount').value=account.client+' · '+account.account;
    $('compareMarket').value=account.marketplace;
  }
  const money=n=>n===null||n===undefined?'—':n.toLocaleString('pt-BR',{
    style:'currency',currency:'BRL'
  });
  const pct=n=>n===null||n===undefined?'Sem base':(n*100).toLocaleString('pt-BR',{
    maximumFractionDigits:2
  })+'%';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  function invalidate(){
    rows=[];
    $('compareOutput').hidden=true;
    $('compareDownload').disabled=true;
  }
  function visible(){
    return C.filter(rows,$('compareFilter').value,$('compareSearch').value);
  }
  function render(){
    const list=visible();
    page=Math.max(0,Math.min(page,Math.ceil(list.length/50)-1));
    $('compareDownload').disabled=!list.length;
    $('compareSummary').textContent=`${rows.length} anúncios · ${rows.filter(r=>r.delta>0).length} em crescimento · ${rows.filter(r=>r.delta<0).length} em queda · ${rows.filter(r=>!r.before||!r.after).length} ausentes de um período. Totais dos arquivos: ${money(loaded[0].data.total)} → ${money(loaded[1].data.total)}.`;
    $('compareBody').innerHTML=list.slice(page*50,page*50+50).map(r=>`<tr><td><strong>${esc(r.name)}</strong><small>${esc(r.id)}</small></td><td>${esc(r.status)}</td><td>${money(r.before?.revenue)}</td><td>${money(r.after?.revenue)}</td><td>${money(r.delta)}</td><td>${pct(r.percent)}</td><td>${r.before?.units??'—'} → ${r.after?.units??'—'}</td><td>${esc(r.before?.cls??'Não encontrado')} → ${esc(r.after?.cls??'Não encontrado')}</td><td>${r.before?pct(r.before.share):'—'} → ${r.after?pct(r.after.share):'—'}</td><td>${r.before?.rank??'—'} → ${r.after?.rank??'—'}</td></tr>`).join('')||'<tr><td colspan="10">Nenhum anúncio neste filtro.</td></tr>';
    $('comparePage').textContent=`${list.length} resultados · Página ${page+1} de ${Math.max(1,Math.ceil(list.length/50))}`;
    $('comparePrev').disabled=page===0;
    $('compareNext').disabled=(page+1)*50>=list.length;
  }
  ['compareBefore','compareAfter'].forEach((id,i)=>$(id).addEventListener('change',async e=>{
    const ticket=++tickets[i];
    loaded[i]=null;
    invalidate();
    $('compareConfirmed').checked=false;
    const file=e.target.files[0];
    $(id+'Status').textContent=file?'Lendo…':'';
    if(!file)return;
    try{
      const bytes=await file.arrayBuffer();
      if(ticket!==tickets[i])return;
      const data=C.parse(X,X.read(bytes,{
        type:'array'
      }),$('compareMarket').value);
      loaded[i]={
        data,name:file.name
      };
      $(id+'Status').textContent=`${data.map.size} anúncios · ${money(data.total)}`;
    } catch(err){
      $(id+'Status').textContent=err.message;
    }

  }));
  $('compareMarket').addEventListener('change',()=>{
    tickets=tickets.map(n=>n+1);
    loaded=[null,null];
    ['compareBefore','compareAfter'].forEach(id=>{
      $(id).value='';
      $(id+'Status').textContent='';
    });
    $('compareConfirmed').checked=false;
    invalidate();
  });
  ['compareMonthBefore','compareMonthAfter','compareConfirmed','compareAccount'].forEach(id=>$(id).addEventListener('change',invalidate));
  function savedOptions(){
    const list=window.AnalysisHistory.list();
    for(const id of ['compareSavedBefore','compareSavedAfter']){
      const input=$(id),value=input.value;
      input.innerHTML='<option value="">Selecionar análise</option>'+list.filter(a=>a.period).map(a=>`<option value="${esc(a.id)}">${esc(a.period+' · '+a.marketplace+' · '+a.analysis.items.length+' anúncios')}</option>`).join('');
      if([...input.options].some(o=>o.value===value))input.value=value;
    }

  }
  window.addEventListener('analysis-history-updated',savedOptions);
  window.addEventListener('backup-restored',savedOptions);
  savedOptions();
  $('compareLoadSaved').addEventListener('click',()=>{
    invalidate();
    try{
      const a=window.AnalysisHistory.get($('compareSavedBefore').value),b=window.AnalysisHistory.get($('compareSavedAfter').value);
      if(!a||!b||a.id===b.id)throw Error('Selecione duas análises diferentes desta loja.');
      if(a.marketplace!==b.marketplace)throw Error('Escolha análises do mesmo marketplace.');
      if(a.thresholdA!==b.thresholdA||a.thresholdB!==b.thresholdB)throw Error('As análises usam limites ABC diferentes. Gere as curvas com os mesmos critérios.');
      if(!['shopee','mercado-livre','tiktok-shop'].includes(a.marketplace))throw Error('Comparação disponível para Shopee, Mercado Livre e TikTok Shop.');
      tickets=tickets.map(t=>t+1);
      $('compareMarket').value=a.marketplace;
      $('compareMonthBefore').value=a.period;
      $('compareMonthAfter').value=b.period;
      $('compareAccount').value=a.account;
      loaded=[a,b].map(v=>({
        name:'Análise salva '+v.period,data:C.parse(X,window.ABCExport.workbook(X,v.datasets,v.analysis,v.marketplace),v.marketplace)
      }));
      ['compareBefore','compareAfter'].forEach((id,i)=>{
        $(id).value='';
        $(id+'Status').textContent=`Análise salva · ${money(loaded[i].data.total)}`;
      });
      $('compareConfirmed').checked=false;
      toast('Análises carregadas. Confira os períodos e confirme a origem.');
    } catch(error){
      loaded=[null,null];
      toast(error.message);
    }

  });
  $('compareRun').addEventListener('click',()=>{
    invalidate();
    if(loaded.some(v=>!v))return toast('Carregue os dois arquivos válidos.');
    const a=$('compareMonthBefore').value,b=$('compareMonthAfter').value;
    if(!a||!b||a>=b)return toast('Informe os meses, com o período anterior antes do atual.');
    if(!$('compareAccount').value.trim()||!$('compareConfirmed').checked)return toast('Informe a conta e confirme a origem e os períodos dos arquivos.');
    if($('compareMarket').value==='tiktok-shop'&&(!C.matchesMonth(loaded[0].data,a)||!C.matchesMonth(loaded[1].data,b)))return toast('As curvas TikTok devem corresponder aos meses completos selecionados. Exporte uma curva por mês; períodos móveis de 30 dias não são meses fechados.');
    rows=C.compare(loaded[0].data,loaded[1].data);
    page=0;
    $('compareOutput').hidden=false;
    render();
  });
  ['compareFilter','compareSearch'].forEach(id=>$(id).addEventListener('input',()=>{
    page=0;
    if(rows.length)render();
  }));
  $('comparePrev').addEventListener('click',()=>{
    page--;
    render();
  });
  $('compareNext').addEventListener('click',()=>{
    page++;
    render();
  });
  $('compareDownload').addEventListener('click',()=>{
    if(!rows.length)return;
    X.writeFile(C.workbook(X,visible(),{
      'Conta':$('compareAccount').value.trim(),'Marketplace':$('compareMarket').value,'Período anterior':$('compareMonthBefore').value,'Período atual':$('compareMonthAfter').value,'Arquivo anterior':loaded[0].name,'Arquivo atual':loaded[1].name,'Filtro':$('compareFilter').selectedOptions[0].textContent,'Busca':$('compareSearch').value,'Faturamento anterior (arquivo completo)':loaded[0].data.total,'Faturamento atual (arquivo completo)':loaded[1].data.total
    }),`Comparativo_ABC_${$('compareMonthBefore').value}_${$('compareMonthAfter').value}.xlsx`);
  });
})();

/* === js/ui/ads.js === */

;
'use strict';
(function(){

  const $=id=>document.getElementById(id),X=window.XLSX,P=window.AdsPlanner;
  let source=null,filename='',ticket=0,result=null,options=null;
  const money=v=>v.toLocaleString('pt-BR',{
    style:'currency',currency:'BRL'
  });
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  const value=id=>Number($(id).value.replace(',','.'));
  function invalidate(){
    result=null;
    $('adsOutput').hidden=true;
    $('adsDownload').disabled=true;
    $('adsStockConfirmed').checked=false;
  }
  function settings(){
    return {
      budget:value('adsBudget'),count:value('adsCount'),perProduct:value('adsPerProduct'),margin:value('adsMargin'),goal:$('adsGoal').value,history:$('adsHistory').checked,spend:value('adsSpend'),attributed:value('adsAttributed')
    };
  }
  $('adsUseCurrent').addEventListener('click',()=>{
    try{
      const current=window.ABCWorkspace.current();
      if(!current)throw Error('Gere ou retome uma Curva ABC primeiro.');
      if(!['shopee','mercado-livre'].includes(current.marketplace))throw Error('O Planejador de Ads suporta Shopee e Mercado Livre.');
      ticket++;
      invalidate();
      $('adsMarket').value=current.marketplace;
      source=window.ABCCompare.parse(X,window.ABCWorkspace.workbook(),current.marketplace);
      filename='Curva ABC atual';
      $('adsFile').value='';
      $('adsMonth').value=current.period||'';
      $('adsSourceConfirmed').checked=false;
      $('adsFileStatus').textContent=`${source.map.size} anúncios · ${money(source.total)} · análise atual.`;
    } catch(error){
      toast(error.message);
    }

  });
  window.addEventListener('abc-analysis-changed',()=>{
    if(filename==='Curva ABC atual'){
      ticket++;
      source=null;
      filename='';
      invalidate();
      $('adsFileStatus').textContent='A Curva ABC mudou. Clique novamente em Usar Curva ABC atual.';
    }

  });
  $('adsFile').addEventListener('change',async e=>{
    const t=++ticket;
    source=null;
    filename='';
    invalidate();
    const f=e.target.files[0];
    $('adsFileStatus').textContent=f?'Lendo arquivo…':'';
    if(!f)return;
    try{
      const bytes=await f.arrayBuffer();
      if(t!==ticket)return;
      source=window.ABCCompare.parse(X,X.read(bytes,{
        type:'array'
      }),$('adsMarket').value);
      filename=f.name;
      window.DashboardSignals?.imported('ads','Planejador de Ads');
      $('adsFileStatus').textContent=`${source.map.size} anúncios · ${money(source.total)} no arquivo.`;
    } catch(err){
      $('adsFileStatus').textContent=err.message;
    }

  });
  $('adsMarket').addEventListener('change',()=>{
    ticket++;
    source=null;
    filename='';
    $('adsFile').value='';
    $('adsFileStatus').textContent='';
    invalidate();
  });
  ['adsBudget','adsCount','adsPerProduct','adsMargin','adsGoal','adsHistory','adsSpend','adsAttributed','adsAccount','adsMonth','adsHistoryPeriod','adsSourceConfirmed'].forEach(id=>$(id).addEventListener('input',invalidate));
  $('adsHistory').addEventListener('change',()=>{
    $('adsHistoryFields').hidden=!$('adsHistory').checked;
    invalidate();
  });
  function update(){
    if(!result)return;
    try{
      const sum=P.total(result.rows,options.budget),count=result.rows.filter(r=>r.selected).length;
      $('adsAllocation').textContent=`${count} produtos · ${money(sum)}/semana · média de ${money(sum/7)}/dia · ${money(options.budget-sum)} do teto não distribuídos.`;
      $('adsDownload').disabled=!$('adsStockConfirmed').checked;
    } catch(err){
      $('adsAllocation').textContent=err.message;
      $('adsDownload').disabled=true;
    }

  }
  $('adsRun').addEventListener('click',()=>{
    invalidate();
    try{
      if(!source)throw Error('Carregue uma Curva ABC válida.');
      if(!$('adsAccount').value.trim()||!$('adsMonth').value||!$('adsSourceConfirmed').checked)throw Error('Informe conta e mês e confirme a origem da Curva ABC.');
      options=settings();
      if(!$('adsPerProduct').value.trim()){
        if(!Number.isInteger(options.count)||options.count<1)throw Error('Informe uma quantidade inteira de produtos maior que zero.');
        const available=[...source.map.values()].filter(r=>r.revenue>0&&['A','B','C'].includes(r.cls)).length;
        options.perProduct=Math.floor(options.budget*50/Math.max(1,Math.min(options.count,available)))/100;
        options.automatic=true;
      }
      if(options.history&&!$('adsHistoryPeriod').value.trim())throw Error('Informe o período do histórico de Ads.');
      result=P.plan([...source.map.values()],options);
      $('adsCriteria').textContent=(options.automatic?'Regra inicial de teste: distribuir até metade do teto e manter o restante em reserva; é uma hipótese ajustável, não um orçamento ótimo calculado. ':'')+`Distribuição inicial igual: ${money(options.perProduct)} por produto por semana, limitado a ${money(options.budget)}. Solicitados: ${options.count}; selecionados: ${result.count}. A quantidade pode ser reduzida por falta de verba ou de candidatos. Critério: ${options.goal==='test'?'classes C, B e A':'classes A, B e C'}, depois maior faturamento. Você pode trocar os produtos e editar os valores abaixo.`;
      $('adsEconomics').textContent=`Com a margem estimada da loja de ${options.margin}% antes de Ads, o ACOS de equilíbrio teórico é ${options.margin}% e o ROAS de equilíbrio é ${result.breakEvenRoas.toFixed(2)}x. No equilíbrio não sobra essa margem após Ads; não é uma meta recomendada nem garantia de lucro. A margem real pode variar por produto.`;
      $('adsHistoryNote').textContent=options.history?`Histórico informado (${ $('adsHistoryPeriod').value }): ROAS ${result.historyRoas.toFixed(2)}x; ACOS ${result.historyAcos===null?'sem base (receita atribuída zero)':result.historyAcos.toFixed(2)+'%'}. ${result.historyAcos===null||result.historyAcos>=options.margin?'Revise as campanhas: o gasto atingiu ou superou a margem estimada sobre a receita atribuída.':'O indicador ficou abaixo do equilíbrio estimado, mas não garante o resultado futuro.'} O histórico é da loja; não identifica quais produtos tiveram retorno.`:'Sem histórico: esta é uma hipótese de teste. Não é possível prever vendas, cliques ou retorno.';
      $('adsBody').innerHTML=result.rows.map((r,i)=>`<tr><td><input type="checkbox" data-ads-select="${i}" aria-label="Selecionar ${esc(r.name)}" ${r.selected?'checked':''}></td><td><strong>${esc(r.name)}</strong><small>${esc(r.id)}</small></td><td>${r.cls}</td><td>${money(r.revenue)}</td><td><input type="number" min="0.01" step="0.01" data-ads-week="${i}" value="${r.weekly.toFixed(2)}" aria-label="Orçamento semanal para ${esc(r.name)}"></td><td>${esc(r.reason)}</td></tr>`).join('');
      $('adsOutput').hidden=false;
      update();
    } catch(e){
      toast(e.message);
    }

  });
  $('adsBody').addEventListener('input',e=>{
    if(!result)return;
    const select=e.target.dataset.adsSelect,week=e.target.dataset.adsWeek;
    if(select!==undefined)result.rows[Number(select)].selected=e.target.checked;
    if(week!==undefined)result.rows[Number(week)].weekly=Number(e.target.value);
    $('adsStockConfirmed').checked=false;
    update();
  });
  $('adsStockConfirmed').addEventListener('change',update);
  $('adsDownload').addEventListener('click',()=>{
    try{
      if(!result||!$('adsStockConfirmed').checked)throw Error('Confira o estoque antes de baixar.');
      const sum=P.total(result.rows,options.budget);
      const wb=X.utils.book_new(),rows=result.rows.filter(r=>r.selected).map(r=>[safeCellText(r.id),safeCellText(r.name),r.cls,r.revenue,r.weekly,r.weekly/7,safeCellText(r.reason)]);
      const ws=X.utils.aoa_to_sheet([['ID','Produto','Classe ABC','Faturamento no período','Orçamento semanal','Média diária (7 dias)','Motivo'],...rows]);
      ws['!cols']=[{
        wch:20
      },{
        wch:60
      },{
        wch:15
      },{
        wch:23
      },{
        wch:23
      },{
        wch:25
      },{
        wch:85
      }];
      ws['!autofilter']={
        ref:ws['!ref']
      };
      rows.forEach((r,i)=>['D','E','F'].forEach(c=>ws[c+(i+2)].z='"R$" #,##0.00'));
      X.utils.book_append_sheet(wb,ws,'Plano semanal');
      const notes=X.utils.aoa_to_sheet([['Critério','Informação'],['Conta',safeCellText($('adsAccount').value)],['Marketplace',safeCellText($('adsMarket').value)],['Mês da Curva ABC',safeCellText($('adsMonth').value)],['Arquivo',safeCellText(filename)],['Teto semanal',options.budget],['Total distribuído',sum],['Produtos solicitados',options.count],['Produtos selecionados',rows.length],['Distribuição',safeCellText($('adsCriteria').textContent)],['Margem',safeCellText($('adsEconomics').textContent)],['Histórico',safeCellText($('adsHistoryNote').textContent)],['Estoque','Disponibilidade conferida manualmente pelo usuário; não consultada em tempo real.'],['Acompanhamento',safeCellText($('adsFollowup').textContent)],['Limitação','Planejamento baseado em regras. Não prevê vendas e não configura campanhas. A média diária é referência de planejamento, não mínimo de plataforma.']]);
      notes['!cols']=[{
        wch:30
      },{
        wch:120
      }];
      X.utils.book_append_sheet(wb,notes,'Critérios e acompanhamento');
      X.writeFile(wb,'Planejamento_Ads_Semanal.xlsx');
    } catch(e){
      toast(e.message);
    }

  });
  const account=window.AccountProfiles?.current();
  if(account){
    $('adsAccount').value=account.client+' · '+account.account;
    $('adsMarket').value=account.marketplace;
  }

})();

/* === js/ui/stores.js === */

;
'use strict';
(function(){
  const $=id=>document.getElementById(id),C=window.StoreCompare,X=window.XLSX,KEY='marketplace-store-matches-v1';
  let stores=[],rows=[],revision=0,page=0;
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  const money=n=>n===null||n===undefined?'—':n.toLocaleString('pt-BR',{
    style:'currency',currency:'BRL'
  });
  function saved(){
    try{
      return JSON.parse((window.LocalDatabase?.storage||localStorage).getItem(KEY)||'{}');
    } catch{
      return {};
    }

  }
  function scope(){
    return JSON.stringify([$('storesClient').value.trim(),$('storesMarket').value]);
  }
  function matchKey(s,r){
    return JSON.stringify([scope(),s.name,r.id]);
  }
  function invalidate(){
    revision++;
    stores=[];
    rows=[];
    $('storesReview').hidden=true;
    $('storesOutput').hidden=true;
    $('storesStatus').textContent='';
  }
  ['storesClient','storesMarket','storesMonth',...Array.from({
    length:3
  },(_,i)=>'storeName'+i),...Array.from({
    length:3
  },(_,i)=>'storeFile'+i)].forEach(id=>$(id).addEventListener('change',()=>{
    invalidate();
    $('storesConfirmed').checked=false;
  }));
  $('storesLoad').addEventListener('click',async()=>{
    invalidate();
    const rev=revision;
    try{
      if(!$('storesClient').value.trim()||!$('storesMonth').value||!$('storesConfirmed').checked)throw Error('Informe cliente e mês e confirme a origem dos arquivos.');
      const entries=[];
      for(let i=0;i<3;i++){
        const file=$('storeFile'+i).files[0],name=$('storeName'+i).value.trim();
        if(file&&!name||name&&!file)throw Error('Preencha o nome e o arquivo de cada loja utilizada.');
        if(file)entries.push({
          name,file
        });
      }
      if(entries.length<2)throw Error('Carregue duas ou três lojas.');
      if(new Set(entries.map(e=>e.name.toLocaleLowerCase())).size!==entries.length)throw Error('Use nomes diferentes para as lojas.');
      $('storesStatus').textContent='Lendo curvas…';
      const next=[];
      for(const e of entries){
        const bytes=await e.file.arrayBuffer();
        if(rev!==revision)return;
        const wb=X.read(bytes,{
          type:'array'
        }),parsed=window.ABCCompare.parse(X,wb,$('storesMarket').value),sku=C.skus(X,wb);
        if($('storesMarket').value==='tiktok-shop'&&!window.ABCCompare.matchesMonth(parsed,$('storesMonth').value))throw Error('A curva TikTok de '+e.name+' deve conter o mês completo selecionado. Gere a Curva ABC a partir do relatório mensal.');
        next.push({
          name:e.name,file:e.file.name,rows:[...parsed.map.values()].map(r=>({
            ...r,skus:[...(sku.get(r.id)||[])],group:''
          }))
        });
      }
      if(rev!==revision)return;
      C.suggest(next);
      const old=saved();
      next.forEach(s=>s.rows.forEach(r=>{
        const m=old[matchKey(s,r)];
        r.group=typeof m?.group==='string'?m.group:r.suggestion;
      }));
      stores=next;
      $('storesMatches').innerHTML=stores.map((s,i)=>`<details class="product-options" open><summary>${esc(s.name)} · ${s.rows.length} anúncios</summary><div class="table-wrap"><table><thead><tr><th>Produto / ID</th><th>SKU disponível</th><th>Código do produto equivalente</th></tr></thead><tbody>${s.rows.map((r,j)=>`<tr><td>${esc(r.name)}<small>${esc(r.id)}</small></td><td>${esc(r.skus.join(', ')||'Não disponível')}</td><td><input data-store="${i}" data-row="${j}" value="${esc(r.group)}" placeholder="Mesmo código nas outras lojas" aria-label="Correspondência para ${esc(r.name)}"></td></tr>`).join('')}</tbody></table></div></details>`).join('');
      $('storesReview').hidden=false;
      $('storesStatus').textContent='Revise as equivalências. Campos vazios ficam como pendência; IDs iguais não são associados automaticamente.';
    } catch(e){
      if(rev===revision)$('storesStatus').textContent=e.message;
    }

  });
  $('storesMatches').addEventListener('input',e=>{
    if(e.target.dataset.store===undefined)return;
    stores[Number(e.target.dataset.store)].rows[Number(e.target.dataset.row)].group=e.target.value;
    rows=[];
    $('storesOutput').hidden=true;
  });
  function visible(){
    return C.filter(rows,$('storesFilter').value,$('storesSearch').value);
  }
  function render(){
    const list=visible();
    page=Math.max(0,Math.min(page,Math.ceil(list.length/50)-1));
    $('storesHead').innerHTML='<tr><th>Produto equivalente</th>'+stores.map(s=>`<th>${esc(s.name)}</th>`).join('')+'<th>Leitura</th></tr>';
    $('storesBody').innerHTML=list.slice(page*50,page*50+50).map(r=>`<tr><td>${esc(r.label)}</td>${r.cells.map(c=>`<td>${c?`<strong>Classe ${esc(c.cls)}</strong>${money(c.revenue)}<small>${c.units??'—'} un. · ${c.share===null?'—':(c.share*100).toFixed(2)+'%'} · posição ${c.rank}</small>`:'Não encontrado'}</td>`).join('')}<td>${esc(r.reading)}</td></tr>`).join('')||`<tr><td colspan="${stores.length+2}">Nenhum resultado neste filtro.</td></tr>`;
    $('storesPage').textContent=`${list.length} resultados · página ${page+1} de ${Math.max(1,Math.ceil(list.length/50))}`;
    $('storesPrev').disabled=page===0;
    $('storesNext').disabled=(page+1)*50>=list.length;
    $('storesDownload').disabled=!list.length;
  }
  $('storesBuild').addEventListener('click',()=>{
    try{
      if(!stores.length)return;
      rows=C.compare(stores);
      page=0;
      $('storesOutput').hidden=false;
      render();
    } catch(e){
      toast(e.message);
    }

  });
  $('storesSave').addEventListener('click',()=>{
    try{
      if(!stores.length)return;
      C.compare(stores);
      const old=saved();
      stores.forEach(s=>s.rows.forEach(r=>old[matchKey(s,r)]={
        group:r.group.trim()
      }));
      AppStorage.set(KEY,JSON.stringify(old));
      toast('Associações salvas para este cliente e estas lojas. Use os mesmos nomes no próximo mês.');
    } catch(e){
      toast(e.message);
    }

  });
  ['storesFilter','storesSearch'].forEach(id=>$(id).addEventListener('input',()=>{
    page=0;
    if(rows.length)render();
  }));
  $('storesPrev').addEventListener('click',()=>{
    page--;
    render();
  });
  $('storesNext').addEventListener('click',()=>{
    page++;
    render();
  });
  $('storesDownload').addEventListener('click',()=>{
    if(!rows.length)return;
    X.writeFile(C.workbook(X,visible(),stores,{
      'Cliente':$('storesClient').value,'Mês':$('storesMonth').value,'Marketplace':$('storesMarket').value,'Filtro':$('storesFilter').selectedOptions[0].textContent,'Busca':$('storesSearch').value
    }),'Comparacao_Lojas_'+$('storesMonth').value+'.xlsx');
  });
  window.addEventListener('backup-restored',invalidate);
  const account=window.AccountProfiles?.current();
  if(account){
    $('storesClient').value=account.client;
    $('storesMarket').value=account.marketplace;
  }

})();

/* === js/ui/reports.js === */

;
'use strict';
(function(){

  const R=window.ResultsReports,E=window.ResultsReportExport,X=window.XLSX,$=id=>document.getElementById(id),esc=E.esc;
  const localIsoDate=(d=new Date())=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.localIsoDate(d):`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const sources={},slots=['sales','ads','previousSales','previousAds'];
  let result=null;
  function invalidate(){
    window.DashboardSignals?.source('report',null);
    result=null;
    $('reportOutput').hidden=true;
    $('reportError').textContent='';
  }
  function kind(slot){
    return /sales/i.test(slot)?'sales':'ads';
  }
  function label(slot){
    return {
      sales:'Vendas · período atual',ads:'Ads · período atual (opcional)',previousSales:'Vendas · período anterior',previousAds:'Ads · período anterior (opcional)'
    }
    [slot];
  }
  function sourceCard(slot){
    return `<details class="report-source" id="reportSource-${slot}" open><summary>${label(slot)}</summary><label>Arquivo Excel ou CSV<input type="file" id="reportFile-${slot}" accept=".xlsx,.xls,.csv"></label><p id="reportStatus-${slot}" role="status">Nenhum arquivo carregado.</p><div id="reportConfig-${slot}" hidden><div class="report-grid"><label>Aba<select id="reportSheet-${slot}"></select></label><label>Linha do cabeçalho<input id="reportHeader-${slot}" type="number" min="1" value="1"></label><label>Números em texto<select id="reportLocale-${slot}"><option value="br">Brasileiro: 1.234,56</option><option value="en">Internacional: 1,234.56</option></select></label></div><div id="reportMap-${slot}" class="report-grid report-mapping"></div>${kind(slot)==='sales'?`<div class="report-grid"><label>Nível das linhas<select id="reportLevel-${slot}"><option value="all">Linhas sem totais repetidos</option><option value="parents">Shopee: somente totais dos anúncios (variação “-”)</option><option value="variants">Shopee: somente variações</option></select></label><label>Contagem de pedidos<select id="reportOrders-${slot}"><option value="unique">Usar IDs únicos; sem ID = indisponível</option><option value="sum">Somar contagens (confirmo que não se repetem)</option></select></label></div><label class="report-check"><input type="checkbox" id="reportExclude-${slot}" checked>Excluir linhas com cancelamento, devolução ou reembolso no status mapeado.</label>`:''}<div class="table-wrap report-preview" id="reportPreview-${slot}"></div><label class="report-check"><input type="checkbox" id="reportConfirmed-${slot}">Conferi a loja e as colunas. Confirmei que a exportação abrange todo o período selecionado, inclusive dias sem vendas. As linhas não repetem totais. Arquivos sem data por linha contêm exatamente o intervalo informado.</label></div></details>`;
  }
  $('reportCurrentSources').innerHTML=slots.slice(0,2).map(sourceCard).join('');
  $('reportPreviousSources').innerHTML=slots.slice(2).map(sourceCard).join('');
  function matrix(slot){
    const s=sources[slot];
    return s?.matrices?.[$('reportSheet-'+slot).value];
  }
  function mapped(slot){
    return Object.fromEntries(Object.keys(R.fields[kind(slot)]).map(k=>[k,Number($(`reportMap-${slot}-${k}`).value)]));
  }
  function preview(slot){
    const a=matrix(slot);
    if(!a)return;
    const h=Number($('reportHeader-'+slot).value)-1,m=mapped(slot),cols=Object.entries(m).filter(([,i])=>i>=0);
    $('reportPreview-'+slot).innerHTML='<p>Prévia: primeiras 4 linhas após o cabeçalho. Confira totais, datas e colunas antes de continuar.</p><table><thead><tr>'+cols.map(([k])=>'<th>'+esc(R.labels[k])+'</th>').join('')+'</tr></thead><tbody>'+a.slice(h+1,h+5).map(r=>'<tr>'+cols.map(([,i])=>'<td>'+esc(r[i] instanceof Date?localIsoDate(r[i]):r[i])+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  function mapping(slot,auto=true){
    const a=matrix(slot);
    if(!a)return;
    const h=Number($('reportHeader-'+slot).value)-1;
    if(!Number.isInteger(h)||h<0||h>=a.length){
      $('reportMap-'+slot).innerHTML='';
      $('reportPreview-'+slot).textContent='Linha do cabeçalho inválida.';
      return;
    }
    const headers=a[h],d=R.detect(headers,kind(slot));
    $('reportMap-'+slot).innerHTML=Object.keys(R.fields[kind(slot)]).map(k=>`<label>${esc(R.labels[k])}<select id="reportMap-${slot}-${k}"><option value="-1">Não disponível / não usar</option>${headers.map((name,i)=>`<option value="${i}" ${d[k]===i?'selected':''}>${X.utils.encode_col(i)} · ${esc(name||'Sem nome')}</option>`).join('')}</select></label>`).join('');
    if(kind(slot)==='sales'&&auto){
      $('reportLevel-'+slot).value=d.variation>=0&&a.slice(h+1).some(r=>String(r[d.variation]).trim()==='-')?'parents':'all';
    }
    $('reportMap-'+slot).querySelectorAll('select').forEach(el=>el.addEventListener('change',()=>{
      invalidate();
      $('reportConfirmed-'+slot).checked=false;
      preview(slot);
    }));
    preview(slot);
  }
  function configure(slot){
    const a=matrix(slot),p=R.profile(a,kind(slot),$('reportSheet-'+slot).value,sources[slot].filename);
    sources[slot].profile=p;
    $('reportHeader-'+slot).value=(p?.header??R.header(a,kind(slot)))+1;
    if(p){
      if(p.invalidPeriod)throw Error('O relatório contém períodos de Ads diferentes ou inválidos. Exporte um único período.');
      if(p.account&&!$('reportAccount').value.trim())$('reportAccount').value=p.account;
      $('reportLocale-'+slot).value=p.locale;
      if(p.daily&&kind(slot)==='sales')$('reportOrders-'+slot).value='sum';
      if(p.start&&p.end&&$('reportPeriod').value!=='custom'){
        if(slot==='sales'&&!sources.ads.matrices){
          $('reportStart').value=p.start;
          $('reportEnd').value=p.end;
          $('reportPeriod').value=p.start.slice(0,7)===p.end.slice(0,7)?'monthly':'custom';
          if(p.observedOnly&&$('reportPeriod').value==='monthly'){
            const full=R.period(p.start,'monthly');
            $('reportStart').value=full.start;
            $('reportEnd').value=full.end;
          }
          const prev=R.period($('reportStart').value,$('reportPeriod').value,$('reportEnd').value);
          $('reportPreviousStart').value=prev.previousStart;
          $('reportPreviousEnd').value=prev.previousEnd;
        }
        if(slot==='ads'&&!sources.sales.matrices){
          $('reportStart').value=p.start;
          $('reportEnd').value=p.end;
        }
        if(slot.startsWith('previous')){
          $('reportPreviousStart').value=p.start;
          $('reportPreviousEnd').value=p.end;
        }

      }

    }

  }
  slots.forEach(slot=>{
    sources[slot]={
      ticket:0
    };
    $('reportFile-'+slot).addEventListener('change',async e=>{
      invalidate();
      const ticket=++sources[slot].ticket,f=e.target.files[0];
      sources[slot].matrices=null;
      sources[slot].profile=null;
      $('reportConfig-'+slot).hidden=true;
      $('reportConfirmed-'+slot).checked=false;
      $('reportStatus-'+slot).textContent=f?'Lendo arquivo…':'Nenhum arquivo carregado.';
      if(!f)return;
      try{
        if(f.size>50*1024*1024)throw Error('Use arquivos menores que 50 MB.');
        const bytes=await f.arrayBuffer();
        if(ticket!==sources[slot].ticket)return;
        const wb=X.read(bytes,{
          type:'array',cellDates:true,raw:true
        }),matrices=Object.create(null);
        for(const n of wb.SheetNames){
          const ws=wb.Sheets[n];
          if(ws['!ref']&&X.utils.decode_range(ws['!ref']).e.r>200000)throw Error('Divida planilhas com mais de 200 mil linhas.');
          matrices[n]=X.utils.sheet_to_json(ws,{
            header:1,defval:null,raw:true,blankrows:true
          });
        }
        if(!wb.SheetNames.length)throw Error('Arquivo sem abas.');
        sources[slot]={
          ticket,matrices,filename:f.name
        };
        $('reportSheet-'+slot).innerHTML=wb.SheetNames.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
        const dailyNames=wb.SheetNames.filter(n=>R.profile(matrices[n],kind(slot),n)?.daily);
        if(dailyNames.length){
          $('reportSheet-'+slot).innerHTML=dailyNames.map(n=>`<option value="${esc(n)}">${esc(n)}</option>`).join('');
        }
        const primary=(dailyNames.includes('Produto Pago')?'Produto Pago':dailyNames[0])||wb.SheetNames.find(n=>{
          const a=matrices[n],h=R.header(a,kind(slot)),d=R.detect(a[h]||[],kind(slot));
          return kind(slot)==='sales'?d.revenue>=0:d.spend>=0&&d.attributed>=0;
        });
        if(primary)$('reportSheet-'+slot).value=primary;
        configure(slot);
        mapping(slot);
        window.DashboardSignals?.imported('reports','Relatórios de resultados');
        $('reportConfig-'+slot).hidden=false;
        $('reportStatus-'+slot).textContent=`${f.name} · ${matrix(slot).length} linhas na aba. ${sources[slot].profile? sources[slot].profile.label+' · '+sources[slot].profile.start+' a '+sources[slot].profile.end+' · '+sources[slot].profile.account+(sources[slot].profile.observedOnly?' · Datas observadas nas transações; confira o período exportado.':''):''} Revise o reconhecimento abaixo.`;
      } catch(err){
        $('reportStatus-'+slot).textContent=err.message;
      }

    });
    $('reportSheet-'+slot).addEventListener('change',()=>{
      invalidate();
      $('reportConfirmed-'+slot).checked=false;
      configure(slot);
      mapping(slot);
    });
    $('reportHeader-'+slot).addEventListener('input',()=>{
      invalidate();
      $('reportConfirmed-'+slot).checked=false;
      mapping(slot);
    });
    ['Locale','Level','Orders','Exclude','Confirmed'].forEach(key=>{
      const el=$('report'+key+'-'+slot);
      if(el)el.addEventListener('change',()=>{
        invalidate();
        if(key!=='Confirmed')$('reportConfirmed-'+slot).checked=false;
      });
    });
  });
  function dates(){
    try{
      const p=R.period($('reportStart').value,$('reportPeriod').value,$('reportEnd').value);
      $('reportStart').value=p.start;
      $('reportEnd').value=p.end;
      $('reportPreviousStart').value=p.previousStart;
      $('reportPreviousEnd').value=p.previousEnd;
    } catch(_){}invalidate();
    slots.forEach(s=>$('reportConfirmed-'+s).checked=false);
  }
  $('reportPeriod').addEventListener('change',dates);
  $('reportStart').addEventListener('change',dates);
  $('reportEnd').addEventListener('input',()=>{
    $('reportPeriod').value='custom';
    dates();
  });
  $('reportEnd').addEventListener('change',()=>{
    $('reportPeriod').value='custom';
    dates();
  });
  ['reportPreviousStart','reportPreviousEnd','reportAccount','reportMarket'].forEach(id=>$(id).addEventListener('input',()=>{
    invalidate();
    slots.forEach(s=>$('reportConfirmed-'+s).checked=false);
  }));
  $('reportUsePrevious').addEventListener('change',()=>{
    $('reportPrevious').hidden=!$('reportUsePrevious').checked;
    invalidate();
  });
  $('reportComment').addEventListener('input',()=>{
    if(result)result.comment=$('reportComment').value;
  });
  function storedPeriod(start,end){
    const p=window.AccountProfiles?.current(),id=window.AccountProfiles?.activeId();
    if(!p||p.marketplace!==$('reportMarket').value||![p.account,p.client+' · '+p.account].some(v=>v.trim().toLocaleLowerCase('pt-BR')===$('reportAccount').value.trim().toLocaleLowerCase('pt-BR')))return null;
    return window.ClientResultsStore?.list().find(r=>r.storeId===id&&r.clientId===p.clientId&&r.start===start&&r.end===end)||null;
  }
  function reuse(slot,start,end){
    const r=storedPeriod(start,end),k=kind(slot);
    if(!r)return null;
    const meta={
      reused:true,source:(k==='sales'?r.source:r.adsSource)+' · recuperado do consolidado',accepted:0,outside:0,issues:[],rows:[],headers:k==='sales'?r.headers||{}:r.adsSnapshot?.headers||{},period:[start,end],dated:false
    };
    if(k==='ads'){
      if(typeof r.metrics.spend!=='number'||typeof r.metrics.attributed!=='number')return null;
      return {
        ...meta,kind:k,missing:false,spend:r.metrics.spend,attributed:r.metrics.attributed,clicks:r.adsSnapshot?.clicks??null,impressions:r.adsSnapshot?.impressions??null,conversions:r.adsSnapshot?.conversions??null,attribution:r.adsAttribution||(window.AccountProfiles.current().marketplace==='tiktok-shop'?'gmv-max-paid-organic':'paid')
      };
    }
    return {
      ...meta,kind:k,platform:window.AccountProfiles.current().marketplace,accountDaily:r.accountDaily,revenue:r.metrics.revenue,orders:r.metrics.orders??null,units:r.metrics.units??null,ticket:r.metrics.ticket??null,refund:r.salesRefund??null,products:(r.products||[]).map(p=>({
        id:p[0],sku:p[1],name:p[2],revenue:p[3],units:p[4],unidentified:p[5]
      }))
    };
  }
  ['reportUseSavedSales','reportKeepSavedAds'].forEach(id=>$(id).addEventListener('change',invalidate));
  function parse(slot,start,end){
    const a=matrix(slot);
    if(!a&&kind(slot)==='ads'){
      const cached=$('reportKeepSavedAds').checked?reuse(slot,start,end):null;
      return cached||R.emptyAds();
    }
    if(!a&&$('reportUseSavedSales').checked){
      const cached=reuse(slot,start,end);
      if(cached)return cached;
      throw Error('Não há vendas salvas para esta loja e este período exato. Carregue o arquivo de vendas.');
    }
    if(!a)throw Error('Carregue o arquivo: '+label(slot));
    if(!$('reportConfirmed-'+slot).checked)throw Error('Confira e confirme os dados de '+label(slot));
    const h=Number($('reportHeader-'+slot).value)-1;
    if(!Number.isInteger(h)||h<0||h>=a.length)throw Error('Linha de cabeçalho inválida: '+label(slot));
    const p=R.profile(a,kind(slot),$('reportSheet-'+slot).value,sources[slot].filename);
    R.validatePeriod(p,start,end,$('reportConfirmed-'+slot).checked);
    if(p?.unsupported)throw Error(p.error);
    if($('reportMarket').value==='tiktok-shop'&&p?.platform!=='tiktok-shop')throw Error('TikTok Shop: use Key metrics em Vendas e Campaign overview data por dia em Ads.');
    if(p?.platform&&p.platform!==$('reportMarket').value)throw Error('O arquivo pertence a '+({
      shopee:'Shopee','mercado-livre':'Mercado Livre','tiktok-shop':'TikTok Shop'
    }
    [p.platform])+'. Selecione uma loja desse marketplace.');
    const m=mapped(slot);
    if(p?.platform==='tiktok-shop'&&kind(slot)==='sales'){
      const expected=R.detect(a[p.header],'sales');
      if(h!==p.header||['date','revenue','orders','units','refund'].some(k=>m[k]!==expected[k])||$('reportLocale-'+slot).value!=='br')throw Error('Mantenha o cabeçalho diário, o formato brasileiro e as colunas GMV, Data, Pedidos, Itens vendidos e Reembolsos reconhecidas para TikTok.');
    }
    if(p?.daily&&(m.date<0||(kind(slot)==='sales'&&m.orders<0)))throw Error('Mantenha Data e Pedidos mapeados no resumo diário.');
    if(kind(slot)==='sales'&&m.variation>=0&&$('reportLevel-'+slot).value==='all'){
      const rows=a.slice(h+1),parent=rows.some(r=>String(r[m.variation]).trim()==='-'),variants=rows.some(r=>r[m.variation]!==null&&String(r[m.variation]).trim()!==''&&String(r[m.variation]).trim()!=='-');
      if(parent&&variants)throw Error('O arquivo mistura totais e variações. Selecione um nível em '+label(slot));
    }
    return R.read(a,m,kind(slot),{
      start,end,header:h,accountDaily:p?.daily,platform:p?.platform,locale:$('reportLocale-'+slot).value,level:$('reportLevel-'+slot)?.value,orderMode:p?.daily?'sum':$('reportOrders-'+slot)?.value,exclude:$('reportExclude-'+slot)?.checked,confirmed:true,sheet:$('reportSheet-'+slot).value,filename:sources[slot].filename,source:label(slot)+' · '+sources[slot].filename+' · '+$('reportSheet-'+slot).value
    });
  }
  $('reportRun').addEventListener('click',()=>{
    invalidate();
    try{
      if(!['shopee','mercado-livre','tiktok-shop'].includes($('reportMarket').value))throw Error('Relatórios disponíveis para Shopee, Mercado Livre e TikTok Shop. Selecione uma loja compatível.');
      const account=$('reportAccount').value.trim(),start=$('reportStart').value,end=$('reportEnd').value;
      if(!account)throw Error('Informe o cliente e a loja.');
      const sales=parse('sales',start,end),ads=parse('ads',start,end);
      let previous=null;
      if($('reportUsePrevious').checked){
        const ps=$('reportPreviousStart').value,pe=$('reportPreviousEnd').value;
        if(pe>=start)throw Error('O período anterior deve terminar antes do período atual.');
        const s=parse('previousSales',ps,pe),a=parse('previousAds',ps,pe);
        previous={
          start:ps,end:pe,days:R.days(ps,pe),sales:s,ads:a,metrics:R.metrics(s,a)
        };
      }
      const metrics=R.metrics(sales,ads);
      result={
        account,market:$('reportMarket').value,start,end,days:R.days(start,end),sales,ads,metrics,previous,comparison:R.compare(metrics,previous?.metrics),changes:previous?R.productChanges(sales.products,previous.sales.products):[],comment:$('reportComment').value
      };
      $('reportKpis').innerHTML=Object.entries(metrics).map(([k,v])=>`<article><span>${esc(R.metricLabel(result,k))}</span><strong>${esc(E.format(k,v))}</strong>${previous?`<small>Anterior: ${esc(E.format(k,previous.metrics[k]))}<br>Variação relativa: ${esc(E.format('change',result.comparison[k].change))}</small>`:''}</article>`).join('');
      $('reportInsights').innerHTML=E.insights(result).map(s=>'<li>'+esc(s)+'</li>').join('');
      $('reportProducts').innerHTML=sales.products.slice(0,50).map(p=>`<tr><td>${esc(p.id||p.sku||'Sem ID')}</td><td>${esc(p.name)}</td><td>${esc(E.format('units',p.units))}</td><td>${esc(E.format('revenue',p.revenue))}</td><td>${esc(E.format('change',p.share))}</td><td>${esc(p.cls)}</td></tr>`).join('');
      $('reportProductCount').textContent=sales.accountDaily?'Este arquivo contém totais da conta por dia. Produtos e Curva ABC não disponíveis; envie um relatório detalhado por produto para essa análise.':`${sales.products.length} produtos; prévia dos primeiros 50. Todos os produtos são incluídos no Excel e no relatório para o cliente.`;
      $('reportCriteria').innerHTML=E.notes(result).map(s=>'<li>'+esc(s)+'</li>').join('');
      const src=[sales,ads,...(previous?[previous.sales,previous.ads]:[])];
      $('reportAudit').innerHTML=src.map(s=>`<h4>${esc(s.source)}</h4><p>${s.issues.length} ocorrências. Prévia das primeiras 30; todas no Excel.</p><ul>${s.issues.slice(0,30).map(i=>`<li>Linha ${i.line}: ${esc(i.reason)}</li>`).join('')}</ul>`).join('');
      window.DashboardSignals?.source('report',{
        report:result,label:'Relatório de resultados',kind:'report',panel:'reports',account:result.account,market:result.market,period:result.start+' a '+result.end,revenue:metrics.revenue,spend:metrics.spend,roas:metrics.roas,tacos:metrics.tacos
      });
      try{
        window.ClientResultsStore?.saveReport(result);
        saveReportSideEffects(result);
      } catch(error){
        toast('Relatório gerado. Consolidado não salvo: '+error.message);
      }
      $('reportImportSummary').textContent=(sales.reused?'Vendas recuperadas do dashboard. ':'Vendas lidas do arquivo. ')+(ads.missing?'Ads não informado: investimento, ROI/ROAS e TACOS indisponíveis. Carregue o arquivo de Ads e gere novamente.':ads.reused?'Ads preservado do resultado salvo para esta loja e período.':'Ads lido do arquivo e incluído no resultado.')+($('reportMarket').value==='tiktok-shop'?' TikTok: pedidos e unidades vêm de Key metrics; investimento e ROI GMV Max vêm de Campaign overview.':'');
      $('reportOutput').hidden=false;
      $('reportOutput').scrollIntoView({
        behavior:'smooth',block:'start'
      });
    } catch(err){
      $('reportError').textContent=err.message;
    }

  });
  function blobDownload(content,type,name,open=false){
    const url=URL.createObjectURL(new Blob([content],{
      type
    }));
    if(open){
      const win=window.open(url,'_blank');
      if(!win){
        URL.revokeObjectURL(url);
        throw Error('Permita a abertura da prévia ou baixe o HTML e abra no navegador.');
      }

    } else{
      const a=document.createElement('a');
      a.href=url;
      a.download=name;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  $('reportExcel').addEventListener('click',()=>{
    if(!result)return;
    try{
      X.writeFile(E.workbook(X,result,R),'Relatorio_Resultados_'+result.start+'.xlsx');
    } catch(e){
      $('reportError').textContent=e.message;
    }

  });
  $('reportHtml').addEventListener('click',()=>{
    if(result)blobDownload(E.html(result,R),'text/html;charset=utf-8','Relatorio_Resultados_'+result.start+'.html');
  });
  $('reportPrint').addEventListener('click',()=>{
    if(result)try{
      blobDownload(E.html(result,R),'text/html;charset=utf-8','',true);
    } catch(e){
      $('reportError').textContent=e.message;
    }

  });
  // --- Dados complementares para o Relatório Mensal (unificados na aba Relatórios) ---
  const MC=window.MonthlyComplements;
  const shortMonthFmt=new Intl.DateTimeFormat('pt-BR',{month:'short',year:'2-digit',timeZone:'UTC'});
  const fmtYmShort=ym=>{
    if(!ym||!/^\d{4}-\d{2}$/.test(ym))return ym||'—';
    const txt=shortMonthFmt.format(new Date(ym+'-01T12:00:00Z')).replace('. de ','/').replace('.','');
    return txt.charAt(0).toUpperCase()+txt.slice(1);
  };
  const shiftYm=(ym,d)=>{
    if(!ym||!/^\d{4}-\d{2}$/.test(ym))return '';
    const [y,m]=ym.split('-').map(Number),dt=new Date(Date.UTC(y,m-1+d,1,12));
    return dt.getUTCFullYear()+'-'+String(dt.getUTCMonth()+1).padStart(2,'0');
  };
  const activeYm=()=>(($('reportStart')?.value||'').slice(0,7)||localIsoDate().slice(0,7));
  const fmtInt=n=>n===null||n===undefined||!Number.isFinite(n)?'—':Math.round(n).toLocaleString('pt-BR');
  const fmtPct=n=>n===null||n===undefined||!Number.isFinite(n)?'—':(n*100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2})+'%';
  const fmtCompSummary=comp=>{
    const parts=[];
    if(comp.orders!==null&&comp.orders!==undefined)parts.push(`${fmtInt(comp.orders)} ped.`);
    if(comp.visits!==null&&comp.visits!==undefined)parts.push(`${fmtInt(comp.visits)} vis.`);
    if(comp.conversion!==null&&comp.conversion!==undefined)parts.push(`Conv. ${fmtPct(comp.conversion)}`);
    if(comp.listingsCount!==null&&comp.listingsCount!==undefined)parts.push(`${fmtInt(comp.listingsCount)} anúncios`);
    return parts.join(' · ');
  };

  function saveReportSideEffects(rep){
    if(!MC)return;
    const profile=window.AccountProfiles?.current(),storeId=window.AccountProfiles?.activeId();
    if(!profile||!storeId||!profile.clientId)return;
    const pairs=[
      {adsSlot:'ads',salesSlot:'sales',ym:rep.start.slice(0,7)},
      ...(rep.previous?[{adsSlot:'previousAds',salesSlot:'previousSales',ym:rep.previous.start.slice(0,7)}]:[])
    ];
    for(const {adsSlot,salesSlot,ym} of pairs){
      const aMat=matrix(adsSlot);
      if(aMat){
        const extracted=MC.extractAdsProductsFromRows(aMat,ym,sources[adsSlot]?.filename||'');
        if(extracted&&extracted.items.length){
          MC.saveAdsProducts(profile.clientId,extracted.ym||ym,storeId,'report-ads:'+(sources[adsSlot]?.filename||adsSlot),{
            type:'ads',items:extracted.items,rows:extracted.rows,source:sources[adsSlot]?.filename||'Ads do relatório'
          });
        }
      }
      // Auto-extract TikTok Key Metrics or Shopee Overview visits/conversion when already uploaded in Sales
      const sMat=matrix(salesSlot);
      if(sMat&&sources[salesSlot]?.matrices){
        const fakeWb={SheetNames:Object.keys(sources[salesSlot].matrices),Sheets:{}};
        for(const sn of fakeWb.SheetNames)fakeWb.Sheets[sn]=X.utils.aoa_to_sheet(sources[salesSlot].matrices[sn]);
        let autoComp=null;
        if(profile.marketplace==='tiktok-shop')autoComp=MC.parseTikTokKeyMetricsWorkbook(fakeWb,sources[salesSlot]?.filename||'');
        else if(profile.marketplace==='shopee')autoComp=MC.parseShopeeOverviewWorkbook(fakeWb);
        if(autoComp&&autoComp.ym){
          MC.saveComplement(profile.clientId,autoComp.ym,storeId,autoComp);
        }
      }
    }
    renderReportComplements();
  }

  function renderReportComplements(){
    if(!MC)return;
    const profile=window.AccountProfiles?.current(),storeId=window.AccountProfiles?.activeId();
    const ym=activeYm(),prevYm=shiftYm(ym,-1);
    const compStatus=$('reportComplementStatus'),adsStatus=$('reportExtraAdsStatus'),convHost=$('reportConversionInputs');
    const compInp=$('reportComplementFiles'),compClr=$('reportComplementClear'),adsInp=$('reportExtraAdsFiles'),adsClr=$('reportExtraAdsClear');
    const hasStore=!!(profile&&storeId&&profile.clientId);
    for(const el of [compInp,compClr,adsInp,adsClr])if(el)el.disabled=!hasStore;
    if(!hasStore){
      if(compStatus)compStatus.textContent='Selecione uma loja cadastrada no topo para enviar dados complementares.';
      if(adsStatus)adsStatus.textContent='';
      if(convHost)convHost.innerHTML='<p class="client-note">Selecione uma loja cadastrada no topo.</p>';
      return;
    }
    if(compStatus){
      const notes=[];
      const curComp=MC.getComplement(profile.clientId,ym,storeId);
      const prevComp=MC.getComplement(profile.clientId,prevYm,storeId);
      if(curComp)notes.push(`${fmtYmShort(ym)}: ${fmtCompSummary(curComp)}`);
      if(prevComp)notes.push(`${fmtYmShort(prevYm)}: ${fmtCompSummary(prevComp)}`);
      compStatus.textContent=notes.length
        ?`Complementos salvos (${profile.account}): ${notes.join(' | ')}`
        :`Nenhuma planilha complementar salva para ${profile.account} em ${fmtYmShort(ym)} / ${fmtYmShort(prevYm)}.`;
    }
    if(adsStatus){
      const curAds=MC.getAdsProductsForStores(profile.clientId,ym,[storeId]);
      const prevAds=MC.getAdsProductsForStores(profile.clientId,prevYm,[storeId]);
      const parts=[];
      if(curAds.sources.length)parts.push(`${fmtYmShort(ym)}: ${curAds.sources.map(s=>s.name).join(', ')} (${curAds.adsByProduct.size} anúncios)`);
      if(prevAds.sources.length)parts.push(`${fmtYmShort(prevYm)}: ${prevAds.sources.map(s=>s.name).join(', ')} (${prevAds.adsByProduct.size} anúncios)`);
      adsStatus.textContent=parts.length
        ?`Ads por produto salvos: ${parts.join(' | ')}`
        :'Nenhum arquivo de Ads por produto salvo para este mês ainda (ao gerar o relatório com Ads do ML ou Shopee, o salvamento é automático).';
    }
    if(convHost){
      const cur=MC.getConvEntry(profile.clientId,ym,storeId);
      const prev=MC.getConvEntry(profile.clientId,prevYm,storeId);
      convHost.innerHTML=`<div class="mr-conv-row">
        <strong>${esc(profile.account)} <small>${esc(profile.marketplace)}</small></strong>
        <label>Visitas (${esc(fmtYmShort(ym))})<input type="text" inputmode="numeric" placeholder="Ex.: 95000" data-rep-conv="visits" data-rep-ym="${esc(ym)}" value="${cur.visits??''}"></label>
        <label>ou Conv. % (${esc(fmtYmShort(ym))})<input type="text" inputmode="decimal" placeholder="Ex.: 1,85" data-rep-conv="rate" data-rep-ym="${esc(ym)}" value="${cur.rate??''}"></label>
        <label>Conv. % (${esc(fmtYmShort(prevYm))})<input type="text" inputmode="decimal" placeholder="Ex.: 1,58" data-rep-conv="rate" data-rep-ym="${esc(prevYm)}" value="${prev.rate??''}"></label>
      </div>`;
    }
  }

  $('reportComplementFiles')?.addEventListener('change',async e=>{
    if(!MC)return;
    const files=[...(e.target.files||[])];
    if(!files.length)return;
    const profile=window.AccountProfiles?.current(),storeId=window.AccountProfiles?.activeId();
    if(!profile||!storeId||!profile.clientId){
      if($('reportComplementStatus'))$('reportComplementStatus').textContent='Selecione uma loja cadastrada antes de enviar os arquivos.';
      return;
    }
    const msgs=[];
    for(const file of files){
      try{
        const wb=await MC.readWorkbookFile(file);
        const parsed=MC.parseComplementWorkbook(wb,profile.marketplace,file.name,activeYm());
        if(!parsed){
          msgs.push(`${file.name}: formato não reconhecido para ${profile.marketplace}.`);
          continue;
        }
        MC.saveComplement(profile.clientId,parsed.ym,storeId,parsed);
        msgs.push(`${fmtYmShort(parsed.ym)} (${parsed.source}): ${fmtCompSummary(parsed)}`);
      } catch(err){
        msgs.push(`${file.name}: erro ao ler (${err.message})`);
      }
    }
    e.target.value='';
    renderReportComplements();
    if(msgs.length&&$('reportComplementStatus'))$('reportComplementStatus').textContent='Importado: '+msgs.join(' | ');
  });

  $('reportComplementClear')?.addEventListener('click',()=>{
    if(!MC)return;
    const profile=window.AccountProfiles?.current(),storeId=window.AccountProfiles?.activeId();
    if(!profile||!storeId||!profile.clientId)return;
    MC.clearComplement(profile.clientId,storeId);
    if($('reportComplementFiles'))$('reportComplementFiles').value='';
    renderReportComplements();
  });

  $('reportExtraAdsFiles')?.addEventListener('change',async e=>{
    if(!MC)return;
    const files=[...(e.target.files||[])];
    if(!files.length)return;
    const profile=window.AccountProfiles?.current(),storeId=window.AccountProfiles?.activeId();
    if(!profile||!storeId||!profile.clientId){
      if($('reportExtraAdsStatus'))$('reportExtraAdsStatus').textContent='Selecione uma loja cadastrada antes de enviar os arquivos.';
      return;
    }
    const msgs=[];
    for(const file of files){
      try{
        const wb=await MC.readWorkbookFile(file);
        const parsed=MC.parseAdsOrAbcWorkbook(wb,file.name,activeYm());
        if(!parsed){
          msgs.push(`${file.name}: não reconhecido como Ads por produto nem Curva ABC.`);
          continue;
        }
        const ym=parsed.ym||activeYm();
        MC.saveAdsProducts(profile.clientId,ym,storeId,file.name,{...parsed,source:file.name});
        msgs.push(`${fmtYmShort(ym)} · ${file.name} (${parsed.rows} ${parsed.type==='abc'?'itens ABC':'linhas Ads'})`);
      } catch(err){
        msgs.push(`${file.name}: erro ao ler (${err.message})`);
      }
    }
    e.target.value='';
    renderReportComplements();
    if(msgs.length&&$('reportExtraAdsStatus'))$('reportExtraAdsStatus').textContent='Importado: '+msgs.join(' | ');
  });

  $('reportExtraAdsClear')?.addEventListener('click',()=>{
    if(!MC)return;
    const profile=window.AccountProfiles?.current(),storeId=window.AccountProfiles?.activeId();
    if(!profile||!storeId||!profile.clientId)return;
    MC.clearAdsProducts(profile.clientId,storeId);
    if($('reportExtraAdsFiles'))$('reportExtraAdsFiles').value='';
    renderReportComplements();
  });

  $('reportConversionInputs')?.addEventListener('change',e=>{
    if(!MC)return;
    const inp=e.target.closest('[data-rep-conv]');
    if(!inp)return;
    const profile=window.AccountProfiles?.current(),storeId=window.AccountProfiles?.activeId();
    if(!profile||!storeId||!profile.clientId)return;
    MC.saveConvValue(profile.clientId,inp.dataset.repYm,storeId,inp.dataset.repConv,inp.value);
  });

  $('reportStart')?.addEventListener('change',renderReportComplements);
  $('reportPeriod')?.addEventListener('change',renderReportComplements);
  for(const ev of ['account-profiles-changed','monthly-complements-updated','backup-restored','client-results-updated'])window.addEventListener(ev,renderReportComplements);
  window.addEventListener('workspace-panel-changed',e=>{if(e.detail==='reports')renderReportComplements();});

  window.addEventListener('backup-restored',invalidate);
  $('reportStart').value=localIsoDate();
  dates();
  const p=window.AccountProfiles?.current();
  if(p){
    $('reportAccount').value=p.client+' · '+p.account;
    $('reportMarket').value=p.marketplace;
  }
  renderReportComplements();

})();

/* === js/ui/workspace.js === */

;
'use strict';
(function(){

  const el=id=>document.getElementById(id),esc=escapeHtml;
  const stockMarket=el('stockMarketplace');
  stockMarket.value=el('abcMarketplace').value;
  stockMarket.addEventListener('change',()=>{
    el('abcMarketplace').value=stockMarket.value;
    el('abcMarketplace').dispatchEvent(new Event('change'));
  });
  el('abcMarketplace').addEventListener('change',()=>{
    stockMarket.value=el('abcMarketplace').value;
  });
  const management=document.querySelector('.account-panel details');
  el('accountManagement').append(management);
  const manage=document.createElement('button');
  manage.type='button';
  manage.className='button button-secondary account-manage-link';
  manage.textContent='Gerenciar lojas';
  manage.onclick=()=>{
    showPanel('settings');
    management.open=true;
  };
  document.querySelector('.account-panel').append(manage);
  document.querySelectorAll('[data-open]').forEach(button=>button.addEventListener('click',()=>showPanel(button.dataset.open)));
  function history(){
    const items=window.AccountProfiles?.clientId?AnalysisHistory.listClient(AccountProfiles.clientId()):AnalysisHistory.list();
    el('analysisHistory').innerHTML=items.length?items.map((v,i)=>`${i===4?'<details class="dash-history-older"><summary>Ver análises anteriores</summary>':''}<article class="history-row"><div><strong>${v.demo||v.files?.some(f=>f.name==='exemplo_mercado_livre.xlsx'&&f.lastModified===0)?'Exemplo · ':''}${esc(v.account)} · ${esc(v.period||'Período não informado')}</strong><small>${esc(v.marketplace)} · ${v.analysis.items.length} anúncios · ${money(v.analysis.stats.totalRevenue)} · Salva em ${new Date(v.updatedAt).toLocaleString('pt-BR')}</small></div><div class="history-actions"><button class="button button-primary" data-resume="${esc(v.id)}">Retomar</button><button class="button button-secondary" data-remove="${esc(v.id)}">Excluir</button></div></article>${i===items.length-1&&i>=4?'</details>':''}`).join(''):'<div class="empty-state"><p>Nenhuma análise salva nesta loja.</p><small>Gere uma Curva ABC e clique em “Salvar análise”.</small></div>';
  }
  el('analysisHistory').addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    if(b.dataset.resume){
      try{
        const item=AnalysisHistory.get(b.dataset.resume)||AnalysisHistory.listClient(AccountProfiles.clientId()).find(v=>v.id===b.dataset.resume);
        if(!item)throw Error('Análise indisponível para este cliente.');
        if(item.scope!==AccountProfiles.activeId()){
          const store=window.LocalDatabase?.storage||localStorage,prevResume=store.getItem('marketplace.resumeABC'),prevPrefs=store.getItem('marketplace.client-dashboard-preferences');
          store.setItem('marketplace.resumeABC',JSON.stringify({
            id:item.id,storeId:item.scope
          }));
          window.ClientDashboard?.rememberStore(item.scope);
          if(!AccountProfiles.activate(item.scope,'abc')){
            prevResume===null?store.removeItem('marketplace.resumeABC'):store.setItem('marketplace.resumeABC',prevResume);
            prevPrefs===null?store.removeItem('marketplace.client-dashboard-preferences'):store.setItem('marketplace.client-dashboard-preferences',prevPrefs);
          }
          return;
        }
        window.ABCWorkspace.restore(item);
        if(window.ClientDashboard)ClientDashboard.openAppliedTool('abc');
        else showPanel('abc');
      } catch(err){
        toast(err.message);
      }

    }
    if(b.dataset.remove&&confirm('Excluir esta análise salva?')){
      AnalysisHistory.removeClient(b.dataset.remove);
      history();
    }

  });
  window.addEventListener('analysis-history-updated',history);
  window.addEventListener('backup-restored',()=>{
    window.ABCWorkspace.reset();
    history();
  });
  window.addEventListener('workspace-panel-changed',history);
  history();
  // Calculator drafts are isolated by store and restored after account defaults.
   const fields=[...document.querySelectorAll('#quickCalculator input,#quickCalculator select,#quickCalculator textarea')];
  const capture=()=>Object.fromEntries(fields.map(f=>[f.id,f.type==='checkbox'?f.checked:f.value]));
  let discardDraft=false;
  function saveDraft(){
    if(discardDraft)return true;
    try{
      AnalysisHistory.draft(capture());
      return true;
    } catch(err){
      toast(err.message);
      return false;
    }

  }
  const draft=AnalysisHistory.getDraft();
  if(draft){
    for(const id of ['calcMarketplace','calcRateProfile','calcMode','calcMarginType','calcAmazonPlan']){
      const input=el(id);
      if(draft[id]!==undefined){
        input.value=draft[id];
        input.dispatchEvent(new Event('change',{
          bubbles:true
        }));
      }

    }
    for(const f of fields){
      if(draft[f.id]===undefined)continue;
      if(f.type==='checkbox')f.checked=!!draft[f.id];
      else f.value=draft[f.id];
    }
    el('calcAmazonInstallments').dispatchEvent(new Event('change'));
  }
  let timer;
  el('quickCalculator').addEventListener('input',()=>{
    clearTimeout(timer);
    timer=setTimeout(saveDraft,450);
  });
  el('quickCalculator').addEventListener('change',()=>{
    clearTimeout(timer);
    saveDraft();
  });
  el('clearCalculator').addEventListener('click',saveDraft);
  window.WorkspaceSession={
    prepareClose(){
      clearTimeout(timer);
      return saveDraft();
    },beforeSwitch(){
      clearTimeout(timer);
      const draftSaved=saveDraft(),abcSaved=window.ABCWorkspace.beforeSwitch();
      if(!draftSaved||!abcSaved)return false;
      const pending=!!window.AnalystWorkspace?.pending()||!!window.StoreBaseWorkspace?.pending()||!!window.FlashOfferWorkspace?.pending()||!!el('stockFile').files.length||!!el('stockABCFile').files.length||[...document.querySelectorAll('#panel-reports input[type=file]')].some(i=>i.files.length);
      return !pending||confirm('A Curva ABC gerada e a calculadora estão salvas por loja. Formulários não salvos do Analista, bases não salvas, planejamento de oferta relâmpago e os arquivos de estoque e relatórios precisarão ser reenviados. Continuar?');
    }

  };
  window.addEventListener('seller-deleted',e=>{
    if(e.detail.storeIds.includes(AccountProfiles.activeId())){
      discardDraft=true;
      clearTimeout(timer);
    }

  });
  window.addEventListener('pagehide',saveDraft);
  const error=document.createElement('p');
  error.className='calc-inline-error';
  error.id='calculatorError';
  error.setAttribute('role','alert');
  el('quickCalculator').append(error);
  el('quickCalculator').addEventListener('submit',()=>{
    error.textContent=el('calcCost').getAttribute('aria-invalid')==='true'?'Informe um custo maior que zero para calcular.':'';
  });
})();
