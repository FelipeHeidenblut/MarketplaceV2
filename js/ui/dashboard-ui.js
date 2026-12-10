/* === js/ui/dashboard.js === */

;
'use strict';
(function(){

  const $=id=>document.getElementById(id),D=DashboardCore,esc=escapeHtml;
  const scope=()=>window.AccountProfiles?.activeId()||'unassigned';
  const market=v=>({
    'shopee':'Shopee','mercado-livre':'Mercado Livre','tiktok-shop':'TikTok Shop',amazon:'Amazon',magalu:'Magalu',other:'Outro'
  }
  [v]||v||'');
  const time=v=>v&&!isNaN(Date.parse(v))?new Date(v).toLocaleString('pt-BR',{
    dateStyle:'short',timeStyle:'short'
  }):'Data não disponível';
  let sourceKey='',abcAt=null;
  function liveABC(){
    const s=window.ABCWorkspace?.current();
    if(!s)return;
    const entry=D.abc({
      ...s,generatedAt:abcAt
    },'abc-session');
    if(entry){
      const p=window.AccountProfiles?.current();
      window.DashboardSignals.source('abc-session',{
        ...entry,account:p?p.client+' · '+p.account:''
      });
    }

  }
  function go(panel,operation){
    showPanel(panel);
    if(operation){
      const button=document.querySelector('[data-op-mode="'+operation+'"]');
      if(button&&button.getAttribute('aria-selected')!=='true')button.click();
    }
    document.getElementById('panel-'+panel)?.querySelector('h2')?.scrollIntoView({
      behavior:'smooth',block:'start'
    });
  }
  function render(){

    const p=window.AccountProfiles?.current(),saved=AnalysisHistory.list(),state=DashboardSignals.get(),sources=D.sources(state,saved,scope(),p);
    $('dashAccount').textContent=p?p.client+' · '+p.account:'Nenhuma loja selecionada';
    $('dashMarket').textContent=p?market(p.marketplace):'Selecione uma loja no topo para separar suas análises.';
    if(!sources.some(s=>s.key===sourceKey))sourceKey=sources[0]?.key||'';
    $('dashSource').innerHTML=sources.length?sources.map(s=>`<option value="${esc(s.key)}">${esc(s.label)}${s.kind==='abc'?' · só vendas':''}</option>`).join(''):'<option value="">Nenhuma análise disponível</option>';
    $('dashSource').value=sourceKey;
    $('dashSource').disabled=!sources.length;
    const s=sources.find(s=>s.key===sourceKey),currency=v=>v===null||v===undefined?'—':money(v);
    $('dashRevenue').textContent=currency(s?.revenue);
    $('dashSpend').textContent=currency(s?.spend);
    $('dashRoas').textContent=s?.roas===null||s?.roas===undefined?'—':s.roas.toLocaleString('pt-BR',{
      minimumFractionDigits:2,maximumFractionDigits:2
    })+'x';
    $('dashTacos').textContent=s?.tacos===null||s?.tacos===undefined?'—':percent(s.tacos);
    $('dashRevenueNote').textContent=s?'Faturamento da fonte selecionada.':'Importe vendas para analisar.';
    $('dashSpendNote').textContent=s?.spend===null||s?.spend===undefined?'Publicidade não informada.':'Investimento da mesma análise.';
    $('dashRoasNote').textContent=s&&s.spend===0?'Não calculado: investimento igual a zero.':'Receita atribuída ÷ investimento.';
    $('dashTacosNote').textContent=s&&s.revenue===0?'Não calculado: faturamento igual a zero.':'Investimento ÷ faturamento.';
    $('dashPeriod').textContent=s?.period||'Nenhuma análise disponível';
    $('dashSourceDate').textContent=s?(s.key.startsWith('saved:')?'Salva em ':'Analisada em ')+time(s.at):'O período acompanha a fonte escolhida.';
    const ignored=Object.values(state.sources).some(v=>v.scope===scope()&&!D.matches(v.account,p,v.market));
    $('dashSourceNote').textContent=s?(s.key.startsWith('saved:')?'Fonte salva: ':'Fonte da sessão: ')+s.label+(s.account?' · '+s.account:'')+(s.kind==='abc'?'. Apenas faturamento; Ads não disponível.':'. Sem combinação com outras análises.'):(ignored?'Há uma análise com conta ou marketplace diferente da loja ativa. Confira a conta na ferramenta de origem.':'Gere um relatório, um resumo semanal ou uma Curva ABC para preencher os indicadores.');
    $('dashEmpty').hidden=!!s;
    const imports=Object.values(state.imports).filter(v=>v.scope===scope()).sort((a,b)=>b.at.localeCompare(a.at)),last=imports[0];
    $('dashImport').textContent=last?time(last.at):'Nenhuma importação';
    $('dashImportTool').textContent=last?last.label:'Envie um arquivo para começar.';
    const checks=D.checks(state,scope());
    $('dashCheckCount').textContent=checks.length?(checks.length===1?'1 revisão':checks.length+' revisões'):'Não analisado';
    $('dashIssues').innerHTML=checks.length?checks.map(c=>`<article class="dash-check"><div><strong>${esc(c.label)}</strong><small>Revisada em ${esc(time(c.at))}</small>${c.entries.map(e=>`<p><span>${esc(e.label)}</span><b class="${e.count?'dash-warning':'dash-checked'}">${esc(e.count)}</b></p>`).join('')}</div><button type="button" class="button button-secondary" data-dash-panel="${esc(c.panel)}" ${c.operation?'data-dash-operation="'+esc(c.operation)+'"':''}>Conferir</button></article>`).join(''):'<div class="dash-unchecked"><strong>Ainda não há conferências nesta sessão</strong><p>Importe sua base para encontrar campos incompletos ou planeje ofertas para revisar as margens.</p><button class="button button-secondary" type="button" data-dash-panel="sheets">Conferir base</button></div>';
  }
  document.querySelectorAll('[data-dashboard-operation]').forEach(b=>b.addEventListener('click',()=>go('operations',b.dataset.dashboardOperation)));
  $('dashIssues').addEventListener('click',e=>{
    const b=e.target.closest('[data-dash-panel]');
    if(b)go(b.dataset.dashPanel,b.dataset.dashOperation);
  });
  $('dashSource').addEventListener('change',()=>{
    sourceKey=$('dashSource').value;
    render();
  });
  window.addEventListener('abc-analysis-changed',e=>{
    DashboardSignals.source('abc-session',null);
    if(e.detail){
      abcAt=new Date().toISOString();
      liveABC();
    }

  });
  $('abcPeriod').addEventListener('change',()=>{
    DashboardSignals.source('abc-session',null);
    liveABC();
  });
  for(const event of ['dashboard-updated','analysis-history-updated','workspace-panel-changed','backup-restored'])window.addEventListener(event,e=>{
    if(e.detail?.sourceKey)sourceKey=e.detail.sourceKey;
    render();
  });
  for(const id of ['accountClientSelect','accountSelect','accountDelete'])$(id).addEventListener('change',render);
  $('accountDelete').addEventListener('click',()=>{
    if(!window.AccountProfiles?.current())DashboardSignals.clear();
    render();
  });
  render();
})();

/* === js/ui/performance.js === */

;
'use strict';
(function(){

  const $=id=>document.getElementById(id),A=PerformanceAnalyst,E=PerformanceExport,esc=escapeHtml;
  let report=null,source=null,analysis=null,page=0,view='analyst',revision=0,exporting=false;
  try{
    const saved=(window.LocalDatabase?.storage||localStorage).getItem('marketplace.dashboardView');
    if(['analyst','general'].includes(saved))view=saved;
  } catch{}
  function setView(next){
    view=next;
    $('dashAnalyst').hidden=view!=='analyst';
    $('dashGeneral').hidden=view!=='general';
    document.querySelectorAll('[data-dashboard-view]').forEach(b=>{
      const active=b.dataset.dashboardView===view;
      b.setAttribute('aria-selected',String(active));
      b.tabIndex=active?0:-1;
    });
    const title=document.querySelector('.dash-heading h2');
    if(title&&!window.ClientDashboard)title.textContent=view==='analyst'?'Entenda o desempenho da conta.':'Seu próximo passo, mais claro.';
    try{
      (window.LocalDatabase?.storage||localStorage).setItem('marketplace.dashboardView',view);
    } catch{}
  }
  function prepare(){
    if(window.ClientDashboard){
      window.ClientDashboard.importForStore(true);
      return;
    }
    showPanel('reports');
    const input=$('reportUsePrevious');
    if(!input.checked){
      input.checked=true;
      input.dispatchEvent(new Event('change',{
        bubbles:true
      }));
    }
    $('reportCurrentSources').scrollIntoView({
      behavior:'smooth',block:'start'
    });
  }
  function refresh(){
    const current=window.ClientDashboard?window.ClientDashboard.analysisSource():window.DashboardSignals?.get().sources.report,scope=window.AccountProfiles?.activeId()||'unassigned',profile=window.AccountProfiles?.current();
    const valid=current&&(current.clientContext?current.clientId===window.AccountProfiles?.clientId():current.scope===scope&&DashboardCore.matches(current.account,profile,current.market));
    const next=valid?current.report:null;
    if(next===report&&analysis)return;
    revision++;
    report=next;
    source=current;
    analysis=null;
    $('anMessage').textContent='';
    $('anOutput').hidden=true;
    $('anEmpty').hidden=false;
    $('anAbsentZero').checked=false;
    if(!valid){
      $('anEmptyReason').textContent=window.ClientDashboard?window.ClientDashboard.comparisonReason():current?'O relatório disponível pertence a outra conta ou marketplace. Confira a loja em Relatórios.':'';
      return;
    }
    if(!next?.previous){
      $('anEmptyReason').textContent='O último relatório não contém período anterior. Ative a comparação em Relatórios e gere novamente.';
      return;
    }
    $('anEmptyReason').textContent='';
    recalculate();
  }
  function recalculate(){
    if(!report)return;
    try{
      analysis=A.analyze(report,{
        assumeAbsent:$('anAbsentZero').checked
      });
      revision++;
      page=0;
      $('anSearch').value='';
      $('anFilter').value='all';
      $('anEmpty').hidden=true;
      $('anOutput').hidden=false;
      render();
    } catch(e){
      analysis=null;
      $('anOutput').hidden=true;
      $('anEmpty').hidden=false;
      $('anMessage').textContent=e.message;
    }

  }
  function difference(m){
    return E.format(m.unit==='percent'?'pp':m.unit,m.delta);
  }
  function render(){
    if(!analysis)return;
    const a=analysis,p=a.products;
    $('anAccount').textContent=a.account+' · '+({
      'shopee':'Shopee','mercado-livre':'Mercado Livre','tiktok-shop':'TikTok Shop'
    }
    [a.market]||a.market);
    const generatedAt=source?.at&&!isNaN(Date.parse(source.at))?new Date(source.at).toLocaleString('pt-BR'):'data não disponível';
    $('anGenerated').textContent='Dados da análise · '+generatedAt;
    $('anCurrentPeriod').textContent=a.start+' a '+a.end;
    $('anPreviousPeriod').textContent=a.previousStart+' a '+a.previousEnd;
    $('anCurrentDays').textContent=a.days+' dias';
    $('anPreviousDays').textContent=a.previousDays+' dias';
    $('anHighlights').innerHTML=['revenue','orders','ticket','tacos'].map(key=>{
      const m=a.metrics.find(m=>m.key===key);
      return `<article class="dash-metric card"><span>${esc(m.label)}</span><strong>${esc(E.format(m.unit,m.current))}</strong><small>Anterior: ${esc(E.format(m.unit,m.previous))}<br>Diferença: ${esc(difference(m))}${m.unit!=='percent'?' · '+esc(E.format('percent',m.relative)):''}</small></article>`;
    }).join('');
    $('anMetricBody').innerHTML=a.metrics.map(m=>`<tr><td><strong>${esc(m.label)}</strong></td><td>${esc(E.format(m.unit,m.previous))}</td><td>${esc(E.format(m.unit,m.current))}</td><td>${esc(difference(m))}</td><td>${esc(E.format('percent',m.relative))}</td></tr>`).join('');
    const reading=E.reading(a);
    $('anReading').innerHTML=reading.length?reading.map(s=>'<li>'+esc(s)+'</li>').join(''):'<li>Não há valores suficientes para resumir a variação.</li>';
    $('anProductOutput').hidden=!p.available;
    $('anAbsentZero').disabled=!p.available;
    $('anProductAvailability').textContent=p.available?p.rows.length+' produtos identificados na união dos arquivos. '+p.unmatched+' sem valores comparáveis.':p.reason;
    if(p.available){
      const list=items=>items.slice(0,5).map(r=>`<li><div><strong>${esc(r.name)}</strong><small>${esc(r.id||r.sku)}</small></div><div><b>${esc(E.format('money',r.delta))}</b><small>${esc(E.format('percent',r.directionShare))} do sentido</small></div></li>`).join('')||'<li>Nenhuma variação identificada neste sentido.</li>';
      $('anLosses').innerHTML=list(p.losses);
      $('anGains').innerHTML=list(p.gains);
      $('anLossSummary').textContent='Reduções identificadas: '+E.format('money',p.grossLoss);
      $('anGainSummary').textContent='Aumentos identificados: '+E.format('money',p.grossGain);
      $('anReconcile').innerHTML=[['Variação total da conta',p.net],['Identificada em produtos',p.identified],['Sem associação',p.residual]].map(([label,value])=>'<div><small>'+esc(label)+'</small><strong>'+esc(E.format('money',value))+'</strong></div>').join('');
      $('anReconcileNote').textContent='Total = identificada + sem associação. O saldo pode incluir produtos ausentes, registros sem ID ou diferenças de cobertura dos arquivos. Não é atribuído por suposição.';
      renderProducts();
    }
    const c=a.currentConcentration,b=a.previousConcentration;
    $('anConcentration').textContent='Atual: '+E.format('percent',c?.top5??null)+' nos '+(c?.count??5)+' maiores produtos; anterior: '+E.format('percent',b?.top5??null)+' nos '+(b?.count??5)+' maiores produtos'+'. '+(!c||!b?'A concentração exige dados detalhados que conciliem com o faturamento da conta.':'Acompanhe a dependência dos produtos com maior faturamento.');
    $('anWarnings').innerHTML=a.warnings.length?a.warnings.map(w=>'<li>'+esc(w)+'</li>').join(''):'<li>Nenhum alerta adicional nos critérios desta análise.</li>';
    $('anSources').innerHTML=a.sources.map(s=>'<li>'+esc(s)+'</li>').join('');
  }
  function visible(){
    const f=$('anFilter').value,q=$('anSearch').value.trim().toLocaleLowerCase('pt-BR');
    return analysis.products.rows.filter(r=>(f==='all'||f==='loss'&&r.delta<0||f==='gain'&&r.delta>0||f==='started'&&r.status==='Começou a vender'||f==='stopped'&&r.status==='Parou de vender'||f==='unmatched'&&(r.current===null||r.previous===null))&&(!q||[r.id,r.sku,r.name].join(' ').toLocaleLowerCase('pt-BR').includes(q)));
  }
  function renderProducts(){
    if(!analysis?.products.available)return;
    const rows=visible();
    page=Math.max(0,Math.min(page,Math.max(0,Math.ceil(rows.length/50)-1)));
    $('anProductBody').innerHTML=rows.slice(page*50,page*50+50).map(r=>`<tr><td><strong>${esc(r.name)}</strong><small>ID: ${esc(r.id||'não disponível')} · SKU: ${esc(r.sku||'não disponível')}</small></td><td>${esc(E.format('money',r.previous))}</td><td>${esc(E.format('money',r.current))}</td><td>${esc(E.format('money',r.delta))}</td><td>${esc(E.format('percent',r.relative))}</td><td>${esc(E.format('percent',r.directionShare))}${r.delta===null?'':r.delta>0?' dos aumentos':r.delta<0?' das reduções':''}</td><td><span class="sc-badge">${esc(r.status)}</span>${r.assumed&&analysis.assumeAbsent?'<small>Ausência tratada como zero por confirmação.</small>':''}</td></tr>`).join('')||'<tr><td colspan="7">Nenhum produto nesta visualização.</td></tr>';
    $('anPage').textContent=rows.length+' produtos · Página '+(page+1)+' de '+Math.max(1,Math.ceil(rows.length/50));
    $('anPrev').disabled=page===0;
    $('anNext').disabled=(page+1)*50>=rows.length;
  }
  async function download(){
    if(!analysis||exporting)return;
    const snapshot=analysis,rev=revision;
    exporting=true;
    $('anDownload').disabled=true;
    try{
      const wb=E.workbook(XLSX,snapshot),bytes=await ABCXlsxStyles.serialize(XLSX,JSZip,wb);
      if(rev!==revision||snapshot!==analysis)throw Error('A análise mudou. Revise o resultado e exporte novamente.');
      const url=URL.createObjectURL(new Blob([bytes],{
        type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })),link=document.createElement('a');
      link.href=url;
      link.download='Analise_desempenho_'+snapshot.start+'.xlsx';
      link.click();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
      $('anMessage').textContent='Análise exportada com todos os produtos e os critérios utilizados.';
    } catch(e){
      $('anMessage').textContent=e.message;
    } finally{
      exporting=false;
      $('anDownload').disabled=false;
    }

  }
  $('anPrepare').addEventListener('click',prepare);
  $('reportOpenAnalyst').addEventListener('click',()=>{
    setView('analyst');
    showPanel('overview');
    refresh();
  });
  document.querySelectorAll('[data-dashboard-view]').forEach(b=>b.addEventListener('click',()=>setView(b.dataset.dashboardView)));
  document.querySelector('.dash-view-tabs').addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='Home'?'analyst':e.key==='End'?'general':view==='analyst'?'general':'analyst';
    setView(next);
    $(next==='analyst'?'dashViewAnalyst':'dashViewGeneral').focus();
  });
  $('anAbsentZero').addEventListener('change',recalculate);
  $('anSearch').addEventListener('input',()=>{
    page=0;
    renderProducts();
  });
  $('anFilter').addEventListener('change',()=>{
    page=0;
    renderProducts();
  });
  $('anPrev').addEventListener('click',()=>{
    page--;
    renderProducts();
  });
  $('anNext').addEventListener('click',()=>{
    page++;
    renderProducts();
  });
  $('anDownload').addEventListener('click',download);
  $('anCopy').addEventListener('click',async()=>{
    if(!analysis)return;
    try{
      await navigator.clipboard.writeText('ANÁLISE DE DESEMPENHO\n'+analysis.account+'\nAtual: '+analysis.start+' a '+analysis.end+'\nAnterior: '+analysis.previousStart+' a '+analysis.previousEnd+'\n\n'+analysis.metrics.map(m=>m.label+': '+E.format(m.unit,m.previous)+' → '+E.format(m.unit,m.current)+' · diferença '+difference(m)+' · variação '+E.format('percent',m.relative)).join('\n')+'\n\n'+E.reading(analysis).join('\n')+'\n\n'+analysis.warnings.join('\n'));
      $('anMessage').textContent='Resumo copiado.';
    } catch{
      $('anMessage').textContent='Não foi possível copiar. Baixe o Excel.';
    }

  });
  for(const event of ['dashboard-updated','workspace-panel-changed','backup-restored','client-dashboard-updated'])window.addEventListener(event,refresh);
  setView(view);
  refresh();
})();

/* === js/ui/client-dashboard.js === */

;
'use strict';
(function(){

  const $=id=>document.getElementById(id),C=ClientPortfolioCore,esc=escapeHtml;
  const colors=['var(--chart-1)','var(--chart-2)','var(--chart-3)','var(--chart-4)','var(--chart-5)','var(--chart-6)'];
  const market=k=>({
    'shopee':'Shopee','mercado-livre':'Mercado Livre','tiktok-shop':'TikTok Shop',amazon:'Amazon',magalu:'Magalu',other:'Outro'
  }
  [k]||k);
  const cash=n=>n===null||n===undefined?'—':money(n),pct=n=>n===null||n===undefined?'—':percent(n),ratio=(a,b)=>a===null||b===null||b===0?null:a/b;
  let storeColors=new Map();
  let clientId='',storeId='all',period='',analysisRecord=null,analysisKey='',reason='',wantsComparison=false,targetPanel='reports',routing=false;
  function state(){
    return {
      client:AccountProfiles.currentClient(),stores:AccountProfiles.stores(),records:ClientResultsStore.list()
    };
  }
  function preferences(){
    try{
      (window.LocalDatabase?.storage||localStorage).setItem('marketplace.client-dashboard-preferences',JSON.stringify({
        clientId,storeId,period
      }));
    } catch{}
  }
  function initial(){
    const c=AccountProfiles.currentClient();
    clientId=c?.id||'';
    try{
      const p=JSON.parse((window.LocalDatabase?.storage||localStorage).getItem('marketplace.client-dashboard-preferences')||'{}');
      if(p.clientId===clientId){
        storeId=p.storeId||'all';
        period=p.period||'';
      }

    } catch{}
  }
  function appliedBar(){
    const client=AccountProfiles.currentClient(),p=AccountProfiles.current(),stores=AccountProfiles.stores(),panel=document.querySelector('.panel.active')?.id;
    const valid=!!p&&p.clientId===client?.id;
    document.body.classList.toggle('client-needs-store',!valid);
    const bar=$('toolStoreBar'),main=$('workspaceMain'),slot=valid&&panel?$('toolContext-'+panel.slice(6)):null;
    const host=slot||main;
    if(bar.parentElement!==host){
      if(slot)slot.append(bar);
      else main.insertBefore?.(bar,$('panel-overview'));
    }
    $('toolStoreLabel').textContent=slot?'Loja ativa':'Loja usada nesta ferramenta';
    bar.hidden=['panel-overview','panel-settings','panel-analyst','panel-monthly'].includes(panel)||!panel;
    $('toolClientName').textContent=client?client.name:'Nenhum cliente selecionado';
    $('toolStoreHelp').textContent=valid?'Arquivos e alterações ficam vinculados à loja selecionada.':'Selecione a loja antes de usar esta ferramenta. Cadastre clientes e lojas em Configurações.';
    $('toolStoreSelect').innerHTML='<option value="">Selecione uma loja</option>'+stores.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.account+' · '+market(s.marketplace))+'</option>').join('');
    $('toolStoreSelect').value=valid?AccountProfiles.activeId():'';
  }
  function delta(v,b){
    return v===null||b===null||b===0?null:(v-b)/b;
  }
  const icon=art=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+art+'</svg>';
  const reportIcon=icon('<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6m-6 4h6"/>');
  const sparkBars={

    revenue:'<svg class="metric-spark metric-spark-hero" viewBox="0 0 88 40" aria-hidden="true"><rect x="2" y="24" width="5" height="16" rx="2"/><rect x="11" y="18" width="5" height="22" rx="2"/><rect x="20" y="21" width="5" height="19" rx="2"/><rect x="29" y="12" width="5" height="28" rx="2"/><rect x="38" y="15" width="5" height="25" rx="2"/><rect x="47" y="8" width="5" height="32" rx="2" class="spark-hi"/><rect x="56" y="4" width="5" height="36" rx="2" class="spark-hi"/><rect x="65" y="10" width="5" height="30" rx="2" class="spark-hi"/><rect x="74" y="6" width="5" height="34" rx="2" class="spark-hi"/><rect x="83" y="2" width="5" height="38" rx="2" class="spark-hi"/></svg>',
    spend:'<svg class="metric-spark" viewBox="0 0 58 30" aria-hidden="true"><rect x="2" y="18" width="3" height="12" rx="1.5"/><rect x="8" y="14" width="3" height="16" rx="1.5"/><rect x="14" y="19" width="3" height="11" rx="1.5"/><rect x="20" y="8" width="3" height="22" rx="1.5" class="spark-hi"/><rect x="26" y="4" width="3" height="26" rx="1.5" class="spark-hi"/><rect x="32" y="6" width="3" height="24" rx="1.5" class="spark-hi"/><rect x="38" y="11" width="3" height="19" rx="1.5" class="spark-hi"/><rect x="44" y="16" width="3" height="14" rx="1.5"/><rect x="50" y="13" width="3" height="17" rx="1.5"/></svg>',
    roas:'<svg class="metric-spark" viewBox="0 0 58 30" aria-hidden="true"><rect x="2" y="20" width="3" height="10" rx="1.5"/><rect x="8" y="17" width="3" height="13" rx="1.5"/><rect x="14" y="13" width="3" height="17" rx="1.5"/><rect x="20" y="15" width="3" height="15" rx="1.5"/><rect x="26" y="9" width="3" height="21" rx="1.5" class="spark-hi"/><rect x="32" y="5" width="3" height="25" rx="1.5" class="spark-hi"/><rect x="38" y="3" width="3" height="27" rx="1.5" class="spark-hi"/><rect x="44" y="7" width="3" height="23" rx="1.5" class="spark-hi"/><rect x="50" y="12" width="3" height="18" rx="1.5"/></svg>',
    tacos:'<svg class="metric-spark" viewBox="0 0 58 30" aria-hidden="true"><rect x="2" y="12" width="3" height="18" rx="1.5"/><rect x="8" y="16" width="3" height="14" rx="1.5"/><rect x="14" y="10" width="3" height="20" rx="1.5" class="spark-hi"/><rect x="20" y="6" width="3" height="24" rx="1.5" class="spark-hi"/><rect x="26" y="8" width="3" height="22" rx="1.5" class="spark-hi"/><rect x="32" y="14" width="3" height="16" rx="1.5"/><rect x="38" y="18" width="3" height="12" rx="1.5"/><rect x="44" y="15" width="3" height="15" rx="1.5"/><rect x="50" y="19" width="3" height="11" rx="1.5"/></svg>'
  };
  function metric(label,value,change,kind,note,previousValue=null,comparisonLabel='período anterior',extraHtml=''){

    const direction=change===null||change===0?'':change>0?'↑ ':'↓ ';
    const status=change===null||change===0?'client-neutral':kind==='spend'?'client-yellow':(kind==='tacos'?change<0:change>0)?'client-green':'client-red';
    const splitCents=kind==='revenue'&&/^(.*)(,\d{2})$/.exec(String(value));
    const displayVal=splitCents?esc(splitCents[1])+'<em class="hero-cents">'+esc(splitCents[2])+'</em>':esc(value);
    const spark=sparkBars[kind]||'';
    return `<article class="client-metric card client-metric-${kind}"><div class="metric-heading"><span>${esc(label)}</span><span class="metric-info" title="${esc(note)}" aria-hidden="true">i</span></div><div class="metric-body"><div class="metric-main"><strong>${displayVal}</strong><small class="metric-sub">${change===null?esc(note):'<span class="client-delta '+status+'">'+direction+esc(pct(Math.abs(change)))+'</span> <span class="metric-vs">vs. '+esc(comparisonLabel)+'</span>'}</small>${previousValue===null?'':'<small class="metric-context">Anterior: '+esc(previousValue)+(change===null?' · sem variação calculável':'')+'</small>'}</div>${spark}</div>${extraHtml}</article>`;
  }
  function coverageCard(group,total){

    const full=group.available.filter(({
      record
    })=>!record.partialMonth&&C.num(record.metrics.spend)!==null&&C.num(record.metrics.attributed)!==null).length;
    const partial=group.available.length-full,absent=total-group.available.length;
    const state=!total?'neutral':full===total?'green':absent===total?'red':'yellow';
    const label=!total?'Sem lojas':full===total?'Completa':absent===total?'Sem dados':'Parcial';
    const title='Cobertura no período: '+full+' com vendas e Ads completos, '+partial+' com dados parciais, '+absent+' sem vendas informadas.';
    const ratioFull=total?full/total:0,arcLen=213.63,dash=(ratioFull*arcLen).toFixed(2);
    const pctText=total?Math.round(ratioFull*100)+'%':'—';
    const segment=(name,n)=>n?'<i class="coverage-'+name+'" style="flex-grow:'+n+'"></i>':'';
    const gauge='<div class="coverage-gauge-wrap" aria-hidden="true"><svg class="coverage-gauge" viewBox="0 0 180 98"><path class="gauge-track" d="M 22 86 A 68 68 0 0 1 158 86" fill="none" stroke-width="10" stroke-linecap="round"/><path class="gauge-fill gauge-'+state+'" d="M 22 86 A 68 68 0 0 1 158 86" fill="none" stroke-width="10" stroke-linecap="round" stroke-dasharray="'+dash+' '+arcLen+'"/></svg><div class="coverage-gauge-center"><span class="coverage-pct">'+pctText+'</span><small>'+(total?full+' de '+total+' lojas':'Nenhuma loja')+'</small></div></div>';
    return '<article class="client-metric card coverage-metric" data-coverage="'+state+'"><div class="metric-heading"><span>Cobertura dos dados</span><span class="metric-info" title="'+esc(title)+'">i</span></div><div class="coverage-reading"><strong>'+(total?full+'/'+total:'—')+'</strong><span class="client-delta client-'+state+'">'+label+'</span></div>'+gauge+'<div class="coverage-track" role="img" aria-label="'+esc(title)+'">'+segment('green',full)+segment('yellow',partial)+segment('red',absent)+'</div><div class="coverage-legend"><span><i class="dot-green"></i>'+full+' compl.</span><span><i class="dot-yellow"></i>'+partial+' parc.</span><span><i class="dot-red"></i>'+absent+' aus.</span></div></article>';
  }
  function color(id){
    return storeColors.get(id)||colors[0];
  }
  function chart(all,client){
    const available=all.available.filter(r=>r.record.metrics.revenue>=0),total=all.metrics.revenue||0;
    let angle=-Math.PI/2,paths='';
    const point=(a,r)=>[120+Math.cos(a)*r,120+Math.sin(a)*r];
    if(total>0)for(const {
      store,record
    }
    of available){
      const share=record.metrics.revenue/total;
      if(!share)continue;
      const fill=color(store.id),opacity=storeId==='all'||store.id===storeId?1:.3;
      if(share>1-1e-10){
        paths+='<circle cx="120" cy="120" r="91" fill="'+fill+'" opacity="'+opacity+'"/><circle cx="120" cy="120" r="65" class="donut-cutout"/>';
        break;
      }
      const next=angle+share*Math.PI*2,a=point(angle,91),b=point(next,91),c=point(next,65),d=point(angle,65),large=share>.5?1:0;
      paths+='<path d="M '+a.join(' ')+' A 91 91 0 '+large+' 1 '+b.join(' ')+' L '+c.join(' ')+' A 65 65 0 '+large+' 0 '+d.join(' ')+' Z" fill="'+fill+'" stroke="var(--bg-surface)" stroke-width="3" stroke-linejoin="round" opacity="'+opacity+'"/>';
      angle=next;
    }
    if(!paths)paths='<circle cx="120" cy="120" r="91" class="donut-empty"/><circle cx="120" cy="120" r="65" class="donut-cutout"/>';
    $('clientPie').innerHTML='<svg viewBox="0 0 240 240" role="img" aria-label="'+esc(total?available.map(r=>r.store.account+' '+market(r.store.marketplace)+': '+pct(r.record.metrics.revenue/total)).join('; '):'Nenhum faturamento positivo disponível')+'"><title>Participação no faturamento do cliente</title>'+paths+'<text x="120" y="112" text-anchor="middle" font-size="20" font-weight="650" class="donut-count">'+all.rows.length+(all.rows.length===1?' loja':' lojas')+'</text><text x="120" y="133" text-anchor="middle" font-size="11" class="donut-caption">Consolidado</text></svg>';
    $('clientLegend').innerHTML=all.rows.map(({
      store,record
    })=>'<button class="client-legend" type="button" data-client-filter="'+esc(store.id)+'" aria-pressed="'+(storeId===store.id)+'"><span style="background:'+color(store.id)+'" class="client-swatch"></span><span>'+esc(store.account)+'<small>'+esc(market(store.marketplace))+'</small></span><b>'+esc(record?(total?pct(record.metrics.revenue/total):'—'):'Sem dados')+'</b></button>').join('')||'<p class="client-note">Cadastre uma loja para começar.</p>';
    $('clientPieNote').textContent='Todas as lojas de '+(client?.name||'seu cliente')+' no período selecionado. '+(!all.completeSales?'Lojas sem dados não são consideradas como faturamento zero. Percentuais usam apenas o faturamento informado.':'A participação não representa rentabilidade.');
  }
  function trend(selected,owned,periods){

    const ordered=[...periods].sort((a,b)=>a.split('|')[1].localeCompare(b.split('|')[1])||a.localeCompare(b));
    const selectedIndex=ordered.indexOf(period),first=Math.max(0,Math.min(selectedIndex,ordered.length-7));
    const visible=selectedIndex<0?[]:ordered.slice(first,first+7);
    const points=visible.map(key=>({
      key,...C.aggregate(selected,owned,key)
    }));
    if(!points.some(p=>p.metrics.revenue!==null)){

      $('clientTrend').innerHTML='<div class="trend-empty"><strong>Sem histórico para esta seleção</strong><span>Importe vendas para visualizar os períodos salvos.</span></div>';
      $('clientTrendHint').textContent='';
      return;
    }
    const values=points.map(p=>p.metrics.revenue).filter(v=>v!=null);
    const top=Math.max(1,...values),bottom=Math.min(0,...values);
    const y=v=>(top-v)/(top-bottom)*100;
    const zero=y(0);
    const rows=points.map(p=>{

      const v=p.metrics.revenue;
      const [start,end]=p.key.split('|'),short=d=>d.slice(5).split('-').reverse().join('/');
      const month=C.monthBounds(start.slice(0,7));
      const label=month.start===start&&month.end===end?start.slice(5)+'/'+start.slice(0,4):short(start)+'–'+short(end);
      const partial=!p.completeSales||p.available.some(r=>r.record.partialMonth);
      const formatted=cash(v),desc=C.periodLabel(start,end)+' · Faturamento: '+formatted+(partial?' · Vendas com cobertura parcial':'');
      const bar=v==null?'':'<span class="revenue-column" style="--column-start:'+Math.min(zero,y(v)).toFixed(4)+'%;--column-size:'+Math.abs(zero-y(v)).toFixed(4)+'%;--column-peak:'+y(v).toFixed(4)+'%" aria-hidden="true"><i></i><b></b></span>';
      return '<button type="button" class="revenue-period" data-trend-period="'+esc(p.key)+'" aria-pressed="'+(p.key===period)+'" aria-label="'+esc(desc)+'" title="'+esc(desc)+'">'+bar+'<span class="revenue-period-label">'+esc(label)+(partial?'*':'')+'</span></button>';
    });
    const shortMoney=new Intl.NumberFormat('pt-BR',{
      style:'currency',currency:'BRL',notation:'compact',maximumFractionDigits:1
    });
    const labels=Array.from({
      length:5
    },(_,i)=>'<span>'+esc(shortMoney.format(top-(top-bottom)*i/4))+'</span>').join('');
    $('clientTrend').innerHTML='<div class="revenue-trend"><div class="revenue-axis" aria-hidden="true">'+labels+'</div><div class="revenue-scroll"><div class="revenue-columns" style="--periods:'+points.length+';--zero:'+zero.toFixed(4)+'%">'+rows.join('')+'</div></div></div>';
    $('clientTrendHint').textContent='Selecione um período no gráfico. * Cobertura parcial de vendas.';
  }
  const calendarMonthFormat=new Intl.DateTimeFormat('pt-BR',{
    month:'long',year:'numeric',timeZone:'UTC'
  });
  const localDateFormat=new Intl.DateTimeFormat('sv-SE',{
    timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'
  });
  const shortLocalDate=new Intl.DateTimeFormat('pt-BR',{
    timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit'
  });
  const longLocalDate=new Intl.DateTimeFormat('pt-BR',{
    timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'
  });
  let calendarMonth='',calendarDay='',activityAnchor='',activityEntries=[];
  const entryEnd=r=>r.actualEnd||r.end;
  const entryKey=r=>C.periodKey(r.start,r.end);
  function renderCalendar(){

    const today=localDateFormat.format(new Date()),first=new Date(calendarMonth+'-01T12:00:00Z');
    const {
      end
    }
    =C.monthBounds(calendarMonth);
    const byDay=new Map();
    for(const {
      record
    }
    of activityEntries){

      const date=entryEnd(record);
      if(date.startsWith(calendarMonth))byDay.set(date,(byDay.get(date)||0)+1);
    }
    $('periodCalendarMonth').textContent=calendarMonthFormat.format(first);
    const weekday=['D','S','T','Q','Q','S','S'].map(d=>'<span class="ops-weekday">'+d+'</span>').join('');
    const offset='<span aria-hidden="true"></span>'.repeat(first.getUTCDay());
    const days=Array.from({
      length:Number(end.slice(-2))
    },(_,i)=>{

      const day=i+1,date=calendarMonth+'-'+String(day).padStart(2,'0'),count=byDay.get(date);
      const current=date===today?' aria-current="date"':'';
      if(!count)return '<span class="ops-calendar-day"'+current+'>'+day+'</span>';
      return '<button class="ops-calendar-day" type="button" data-calendar-date="'+date+'" aria-pressed="'+(date===calendarDay)+'" aria-label="'+date.split('-').reverse().join('/')+': '+count+(count===1?' relatório':' relatórios')+'"'+current+'>'+day+'<i aria-hidden="true"></i></button>';
    }).join('');
    $('periodCalendarDays').innerHTML=weekday+offset+days;
    const matches=activityEntries.filter(({
      record
    })=>entryEnd(record)===calendarDay);
    $('periodCalendarMatches').innerHTML=matches.map(({
      record,store
    })=>'<button type="button" class="ops-calendar-result" data-activity-period="'+esc(entryKey(record))+'"><strong>'+esc(store.account)+'</strong><small>'+esc(market(store.marketplace))+' · '+esc(C.periodLabel(record.actualStart||record.start,entryEnd(record)))+'</small></button>').join('');
  }
  function renderActivity(stores,records){

    const anchor=JSON.stringify([clientId,storeId,period]);
    const included=new Map(stores.map(s=>[s.id,s]));
    activityEntries=records.filter(r=>included.has(r.storeId)).map(record=>({
      record,store:included.get(record.storeId)
    }));
    if(anchor!==activityAnchor){

      activityAnchor=anchor;
      calendarDay='';
      const selectedEntry=activityEntries.find(({
        record
      })=>entryKey(record)===period);
      calendarMonth=(selectedEntry?entryEnd(selectedEntry.record):period.split('|')[1]||localDateFormat.format(new Date())).slice(0,7);
    }
    renderCalendar();
    $('recentReports').innerHTML=[...activityEntries].sort((a,b)=>String(b.record.updatedAt).localeCompare(String(a.record.updatedAt))).slice(0,5).map(({
      store,record
    })=>{

      const date=new Date(record.updatedAt),valid=Number.isFinite(date.getTime());
      return '<button type="button" class="ops-recent-item" data-activity-period="'+esc(entryKey(record))+'"><span class="ops-activity-icon">'+reportIcon+'</span><span><strong>'+esc(store.account)+'</strong><small>'+esc(market(store.marketplace))+'</small><small>'+esc(C.periodLabel(record.actualStart||record.start,entryEnd(record)))+'</small></span>'+(valid?'<time datetime="'+date.toISOString()+'" title="'+esc(longLocalDate.format(date))+'">'+esc(shortLocalDate.format(date))+'</time>':'')+'</button>';
    }).join('')||'<p class="client-note">Nenhum relatório salvo para esta seleção.</p>';
  }
  function changeCalendarMonth(step){

    const date=new Date(calendarMonth+'-01T12:00:00Z');
    date.setUTCMonth(date.getUTCMonth()+step);
    const year=date.getUTCFullYear();
    if(year<1||year>9999)return;
    calendarMonth=date.toISOString().slice(0,7);
    calendarDay='';
    renderCalendar();
  }
  function openActivityPeriod(e){

    const button=e.target.closest('[data-activity-period]');
    if(!button)return;
    period=button.dataset.activityPeriod;
    render();
    $('clientPeriod').focus?.();
  }
  function render(){

    const {
      client,stores,records
    }
    =state();
    storeColors=new Map(stores.map((s,i)=>[s.id,colors[i%colors.length]]));
    clientId=client?.id||'';
    if(!stores.some(s=>s.id===storeId))storeId='all';
    const owned=C.dashboardRecords(records.filter(r=>stores.some(s=>s.id===r.storeId&&s.clientId===r.clientId))),periods=[...new Set(owned.map(r=>C.periodKey(r.start,r.end)))].sort((a,b)=>b.split('|')[1].localeCompare(a.split('|')[1]));
    if(!periods.includes(period))period=periods[0]||'';
    $('clientPickerName').textContent=client?.name||'Selecionar cliente';
    $('clientAvatar').textContent=client?.name?.slice(0,1).toUpperCase()||'—';
    $('clientOptions').innerHTML=AccountProfiles.clients().map(c=>'<button type="button" data-client-id="'+esc(c.id)+'" aria-pressed="'+(c.id===clientId)+'"><span>'+esc(c.name)+'</span><small>'+AccountProfiles.stores(c.id).length+' lojas</small></button>').join('')||'<p>Nenhum cliente cadastrado.</p>';
    $('clientTitle').textContent='Visão geral';
    $('clientSubtitle').textContent=client?'Acompanhe a operação por loja.':'Cadastre clientes e lojas em Configurações para começar.';
    $('clientStoreFilter').innerHTML='<option value="all">Todas as lojas</option>'+stores.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.account+' · '+market(s.marketplace))+'</option>').join('');
    $('clientStoreFilter').value=storeId;
    $('clientStoreFilter').disabled=!stores.length;
    $('clientPeriod').innerHTML=periods.length?periods.map(k=>'<option value="'+esc(k)+'">'+esc(C.periodLabel(...k.split('|')).replace(' · mês completo',' · mensal')+(owned.some(r=>C.periodKey(r.start,r.end)===k&&r.partialMonth)?' · cobertura parcial':''))+'</option>').join(''):'<option value="">Nenhum resultado salvo</option>';
    $('clientPeriod').value=period;
    $('clientPeriod').disabled=!periods.length;
    const selected=storeId==='all'?stores:stores.filter(s=>s.id===storeId),all=C.aggregate(stores,owned,period),group=C.aggregate(selected,owned,period),comparison=period?C.comparison(selected,owned,period,storeId==='all'?client?.name:selected[0]?.client+' · '+selected[0]?.account,records):{
      report:null,reason:'Importe resultados em Relatórios para preencher esta visão.'
    };
    reason=comparison.reason;
    const key=JSON.stringify([clientId,storeId,period,selected.map(s=>s.id),records.filter(r=>selected.some(s=>s.id===r.storeId&&s.clientId===r.clientId)).map(r=>[r.storeId,r.start,r.end,r.updatedAt,r.revision,r.metrics.revenue,r.metrics.spend,r.metrics.attributed,r.adsAttribution])]);
    if(key!==analysisKey){
      analysisKey=key;
      analysisRecord=comparison.report?{
        clientContext:true,clientId,scope:'client:'+clientId,report:comparison.report,at:group.available.map(r=>r.record.updatedAt).sort().at(-1)
      }:null;
    }
    const now=group.metrics,prev=comparison.report?.previous.metrics;
    const rel=k=>prev?delta(now[k],prev[k]):null;
    const comparisonLabel=comparison.mode==='month'||comparison.mode==='month-to-date'?'mês anterior':'período anterior';
    const priorValue=(k,format)=>prev&&C.num(prev[k])!==null?format(prev[k]):null;
    const formatRoas=n=>n.toLocaleString('pt-BR',{
      maximumFractionDigits:2,minimumFractionDigits:2
    })+'x';
    const hasNetSplit=now.netRevenue!==null&&now.grossRevenue!==null;
    const displayRevenue=hasNetSplit?now.netRevenue:now.revenue;
    const cancelRate=hasNetSplit&&now.grossRevenue>0?now.cancelledAmount/now.grossRevenue:null;
    const revenueStrip=hasNetSplit
      ?'<div class="revenue-gross-strip"><span>Bruto (antes de cancel./devol.): <b>'+esc(cash(now.grossRevenue))+'</b></span><span class="client-delta '+(now.cancelledAmount>0?'client-red':'client-green')+'">Cancel./devol.: '+(now.cancelledAmount>0?'− ':'')+esc(cash(now.cancelledAmount))+(cancelRate!==null?' ('+esc(pct(cancelRate))+')':'')+'</span></div>'
      :(now.revenue!==null?'<div class="revenue-gross-strip revenue-gross-muted"><span>Bruto antes de cancel./devol.: não separado nesta fonte</span></div>':'');
    const revenueLabel=hasNetSplit?'Faturamento (após cancel. e devol.)':'Faturamento';
    const revenue=metric(revenueLabel,cash(displayRevenue),rel('revenue'),'revenue',group.available.some(r=>r.record.partialMonth)?'Acumulado com cobertura parcial':group.completeSales?(hasNetSplit?'Valor após pedidos cancelados e devolvidos':'Receita do período'):group.coverage+' de '+selected.length+' lojas com vendas · parcial',priorValue('revenue',cash),comparisonLabel,revenueStrip);
    const indicators=metric('Ads',cash(group.completeAds?now.spend:group.spendKnown),rel('spend'),'spend',group.completeAds?'Investimento do período':group.adCoverage+' de '+selected.length+' lojas com Ads · parcial',priorValue('spend',cash),comparisonLabel)+metric(group.adsAttribution==='gmv-max-paid-organic'?'ROI GMV Max':'ROAS',now.roas===null?'—':formatRoas(now.roas),rel('roas'),'roas',group.adsAttribution==='gmv-max-paid-organic'?'Receita paga + orgânica ÷ custo':'Receita atribuída ÷ investimento',priorValue('roas',formatRoas),comparisonLabel)+metric('TACOS',pct(now.tacos),rel('tacos'),'tacos','Investimento ÷ faturamento',priorValue('tacos',pct),comparisonLabel);
    $('clientMetrics').innerHTML=coverageCard(group,selected.length)+revenue+indicators;
    $('clientComparisonNote').textContent=comparison.report?(comparison.mode==='month-to-date'?'Comparação mensal acumulada (mesmos dias): ':comparison.mode==='month'?'Comparação mensal: ':'Comparação de períodos: ')+C.periodLabel(comparison.report.start,comparison.report.end)+' vs. '+C.periodLabel(comparison.report.previous.start,comparison.report.previous.end)+'.':reason;
    $('clientComparisonNote').hidden=!period;
    $('clientTrendTotal').textContent=cash(now.revenue);
    const warnings=[];
    if(group.available.some(r=>r.record.partialMonth))warnings.push('Agrupado no mês pela regra de mais de 20 dias. Cobertura parcial: cada loja mostra o intervalo real; valores não foram estimados nem somados a outra importação da mesma loja.');
    if(period&&periods.some(k=>k!==period&&k.slice(0,7)===period.slice(0,7)))warnings.push('Há intervalos diferentes no mesmo mês. Use Ajustar período salvo se os dias faltantes não tiveram movimento; caso contrário, importe datas iguais para consolidar.');
    if(group.adsAttribution==='mixed')warnings.push('ROAS consolidado indisponível: ROI GMV Max e ROAS usam atribuições diferentes. Consulte o indicador de cada loja.');
    if(selected.length&&!group.completeSales)warnings.push(group.coverage+' de '+selected.length+' lojas com vendas neste período. Faturamento parcial.');
    if(selected.length&&!group.completeAds)warnings.push('Publicidade incompleta. Investimento informado é parcial; ROAS e TACOS ficam indisponíveis.');
    if(!period)warnings.push('Sem resultados salvos. Use Importar dados e gere um relatório para cada loja.');
    $('clientCoverage').textContent=warnings.join(' ');
    $('clientCoverage').hidden=!warnings.length;
    const updated=group.available.map(r=>r.record.updatedAt).sort().at(-1);
    $('clientUpdated').textContent=updated?'Dados salvos em '+longLocalDate.format(new Date(updated)):'';
    chart(all,client);
    trend(selected,owned,periods);
    renderActivity(selected,owned);
    $('clientStoreCount').textContent=selected.length+(selected.length===1?' loja':' lojas');
    const storeRevenueCell=(m,record)=>{
      const netVal=C.num(m?.netRevenue)!==null?C.num(m.netRevenue):(C.num(record?.salesRefund)!==null&&C.num(m?.revenue)!==null?Math.max(0,C.num(m.revenue)-Math.abs(C.num(record.salesRefund))):C.num(m?.revenue));
      const grossVal=C.num(m?.grossRevenue)!==null?C.num(m.grossRevenue):(C.num(record?.salesRefund)!==null&&C.num(m?.revenue)!==null?C.num(m.revenue):null);
      const cancelVal=C.num(m?.cancelledAmount)!==null?C.num(m.cancelledAmount):(C.num(record?.salesRefund)!==null?Math.abs(C.num(record.salesRefund)):null);
      return '<td><strong>'+esc(cash(netVal))+'</strong>'+(grossVal!==null?'<small class="store-gross-note">Bruto: '+esc(cash(grossVal))+(cancelVal!==null?' · Cancel.: '+esc(cash(cancelVal)):'')+'</small>':'')+'</td>';
    };
    const result=(m,store,record)=>[cash(m?.spend),m?.roas==null?'—':m.roas.toLocaleString('pt-BR',{
      minimumFractionDigits:2,maximumFractionDigits:2
    })+'x'+(record?.adsAttribution==='gmv-max-paid-organic'||store.marketplace==='tiktok-shop'?' ROI':''),pct(m?.tacos)];
    $('clientStoreResults').innerHTML=group.rows.length?'<div class="client-store-table" tabindex="0" role="region" aria-label="Indicadores por loja"><table><thead><tr><th scope="col">Loja</th><th scope="col">Faturamento (após cancel.)</th><th scope="col">Ads</th><th scope="col">ROAS / ROI</th><th scope="col">TACOS</th><th scope="col">Cobertura</th><th scope="col"><span class="reference-sr">Ações</span></th></tr></thead><tbody>'+group.rows.map(({
      store,record
    })=>{

      const m=record?.metrics,note=record?record.source+(record.partialMonth?' · Cobertura real: '+C.periodLabel(record.actualStart,record.actualEnd):'')+(record.periodCorrection?' · Mês completado por confirmação de dias sem movimento.':'')+' · '+(m?.spend==null?'Ads não informado':'Ads: '+record.adsSource):'Sem dados para o período';
      const state=!record?'red':record.partialMonth||C.num(m.spend)===null||C.num(m.attributed)===null?'yellow':'green';
      const status=state==='red'?'Sem dados':state==='yellow'?'Parcial':'Completa';
      return '<tr><th scope="row"><strong>'+esc(store.account)+'</strong><small>'+esc(market(store.marketplace))+'</small><details><summary>Fonte</summary><p>'+esc(note)+'</p></details></th>'+storeRevenueCell(m,record)+result(m,store,record).map(v=>'<td>'+esc(v)+'</td>').join('')+'<td><span class="client-delta client-'+state+'">'+status+'</span></td><td><button class="store-open" type="button" data-client-open="'+esc(store.id)+'" aria-label="Usar loja '+esc(store.account+' · '+market(store.marketplace))+'">Usar loja <span aria-hidden="true">›</span></button></td></tr>';
    }).join('')+'</tbody></table></div>':'<p class="client-note">Nenhuma loja cadastrada para este cliente.</p>';
    $('clientSaveNote').textContent=owned.some(r=>r.sessionOnly)?'Há resultados apenas nesta sessão porque o armazenamento falhou. Baixe o relatório antes de sair; eles não estarão no backup.':'Resultados salvos por loja e período neste navegador, incluídos no backup. Resultados do mesmo período não são somados novamente. Relatórios detalhados têm prioridade sobre resumos semanais. Confira as bases e janelas de atribuição de Ads entre marketplaces.';
    $('dashHistoryCount').textContent=String(AnalysisHistory.listClient(clientId).length);
    appliedBar();
    preferences();
    window.dispatchEvent(new Event('client-dashboard-updated'));
  }
  function direct(panel){
    routing=true;
    try{
      showPanel(panel);
    } finally{
      routing=false;
    }

  }
  function useStore(id,comparison=false){
    wantsComparison=comparison;
    if(AccountProfiles.activeId()===id){
      try{
        (window.LocalDatabase?.storage||localStorage).setItem('marketplace.lastTool',targetPanel);
      } catch{}direct(targetPanel);
      if(comparison&&!$('reportUsePrevious').checked){
        $('reportUsePrevious').checked=true;
        $('reportUsePrevious').dispatchEvent(new Event('change',{
          bubbles:true
        }));
      }
      $('clientImportDialog').close();
    } else if(AccountProfiles.activate(id,targetPanel)){
      try{
        (window.LocalDatabase?.storage||localStorage).setItem('marketplace.pending-report-comparison',comparison?'1':'0');
      } catch{}
    }

  }
  function chooseStore(panel,comparison=false){
    targetPanel=panel;
    const stores=AccountProfiles.stores();
    if(!stores.length){
      showPanel('settings');
      toast('Cadastre uma loja para importar seus arquivos.');
      return;
    }
    if(storeId!=='all'){
      useStore(storeId,comparison);
      return;
    }
    wantsComparison=comparison;
    $('clientImportChoices').innerHTML=stores.map(s=>'<button type="button" class="button button-secondary" data-import-store="'+esc(s.id)+'">'+esc(s.account+' · '+market(s.marketplace))+'</button>').join('');
    $('clientImportDialog').showModal();
  }
  function importForStore(comparison=false){
    chooseStore('reports',comparison);
  }
  function openTool(panel){
    if(['overview','settings','analyst','monthly'].includes(panel)){
      direct(panel);
      return;
    }
    if(storeId!=='all'){
      targetPanel=panel;
      useStore(storeId,false);
      return;
    }
    const active=AccountProfiles.current(),currentPanel=document.querySelector('.panel.active')?.id;
    if(active?.clientId===clientId&&currentPanel!=='panel-overview'){
      direct(panel);
      return;
    }
    chooseStore(panel,false);
  }
  window.ClientDashboard={
    selectPeriod(key){
      period=key;
      render();
    },rememberStore(id){
      storeId=id;
      preferences();
    },openAppliedTool(panel){
      storeId=AccountProfiles.activeId();
      preferences();
      direct(panel);
    },openTool,get routing(){
      return routing;
    },analysisSource:()=>analysisRecord,comparisonReason:()=>reason,importForStore,filterStore:()=>storeId,clientId:()=>clientId
  };
  $('accountSelectorsSettings').append(document.querySelector('.account-panel'));
  $('clientOptions').addEventListener('click',e=>{
    const b=e.target.closest('[data-client-id]');
    if(!b)return;
    $('clientPicker').open=false;
    const same=b.dataset.clientId===clientId;
    if(AccountProfiles.chooseClient(b.dataset.clientId)&&same){
      storeId='all';
      render();
    }

  });
  $('clientManage').addEventListener('click',()=>{
    $('clientPicker').open=false;
    showPanel('settings');
  });
  $('clientStoreFilter').addEventListener('change',()=>{
    storeId=$('clientStoreFilter').value;
    preferences();
    render();
  });
  $('clientPeriod').addEventListener('change',()=>{
    period=$('clientPeriod').value;
    render();
  });
  $('toolStoreSelect').addEventListener('change',()=>{
    if($('toolStoreSelect').value)AccountProfiles.activate($('toolStoreSelect').value);
  });
  $('clientTrend').addEventListener('click',e=>{
    const b=e.target.closest('[data-trend-period]');
    if(b){
      period=b.dataset.trendPeriod;
      render();
      $('clientTrend').querySelector?.('[aria-pressed=true]')?.focus();
    }

  });
  $('clientLegend').addEventListener('click',e=>{
    const b=e.target.closest('[data-client-filter]');
    if(b){
      storeId=storeId===b.dataset.clientFilter?'all':b.dataset.clientFilter;
      render();
    }

  });
  $('clientStoreResults').addEventListener('click',e=>{
    const b=e.target.closest('[data-client-open]');
    if(b){
      storeId=b.dataset.clientOpen;
      preferences();
      if(AccountProfiles.activeId()!==storeId)AccountProfiles.activate(storeId);
      else render();
    }

  });
  $('periodCalendarPrev').addEventListener('click',()=>changeCalendarMonth(-1));
  $('periodCalendarNext').addEventListener('click',()=>changeCalendarMonth(1));
  $('periodCalendarDays').addEventListener('click',e=>{

    const b=e.target.closest('[data-calendar-date]');
    if(!b)return;
    calendarDay=calendarDay===b.dataset.calendarDate?'':b.dataset.calendarDate;
    renderCalendar();
    $('periodCalendarDays').querySelector?.('[data-calendar-date="'+b.dataset.calendarDate+'"]')?.focus();
  });
  $('periodCalendarMatches').addEventListener('click',openActivityPeriod);
  $('recentReports').addEventListener('click',openActivityPeriod);
  $('clientImport').addEventListener('click',()=>importForStore(false));
  $('clientImportClose').addEventListener('click',()=>$('clientImportDialog').close());
  $('clientImportChoices').addEventListener('click',e=>{
    const b=e.target.closest('[data-import-store]');
    if(b)useStore(b.dataset.importStore,wantsComparison);
  });
  for(const event of ['client-results-updated','account-profiles-changed','analysis-history-updated','backup-restored'])window.addEventListener(event,render);
  window.addEventListener('workspace-panel-changed',appliedBar);
  window.addEventListener('storage',e=>{
    if([ClientResultsStore.key,'marketplace-account-profiles-v1'].includes(e.key))render();
  });
  initial();
  render();
  try{
    const pending=JSON.parse((window.LocalDatabase?.storage||localStorage).getItem('marketplace.resumeABC')||'null');
    if(pending?.storeId===AccountProfiles.activeId()){
      (window.LocalDatabase?.storage||localStorage).removeItem('marketplace.resumeABC');
      const item=AnalysisHistory.get(pending.id);
      if(item){
        window.ABCWorkspace.restore(item);
        direct('abc');
      }

    }

  } catch(e){
    toast(e.message);
  }
  try{
    if((window.LocalDatabase?.storage||localStorage).getItem('marketplace.pending-report-comparison')==='1'&&AccountProfiles.current()){
      (window.LocalDatabase?.storage||localStorage).removeItem('marketplace.pending-report-comparison');
      if(!$('reportUsePrevious').checked){
        $('reportUsePrevious').checked=true;
        $('reportUsePrevious').dispatchEvent(new Event('change',{
          bubbles:true
        }));
      }

    }

  } catch{}
})();

/* === js/ui/period-manager.js === */

;
'use strict';
(function(){
  const $=id=>document.getElementById(id),C=ClientPortfolioCore,dialog=$('periodCorrectionDialog');
  let records=[],client='';
  function selected(){
    return records[Number($('periodCorrectionRecord').value)];
  }
  function details(){
    const r=selected();
    $('periodCorrectionConfirmed').checked=false;
    $('periodCorrectionStatus').textContent='';
    $('periodCorrectionMonth').value=r?.start.slice(0,7)||'';
    $('periodCorrectionDetails').textContent=r?'Intervalo original: '+C.periodLabel(r.start,r.end)+'. Os valores de vendas e publicidade serão mantidos, sem estimativa ou soma.':'';
  }
  $('clientPeriodAdjust').addEventListener('click',()=>{
    const stores=AccountProfiles.stores();
    client=AccountProfiles.clientId();
    records=ClientResultsStore.list().filter(r=>r.clientId===client&&stores.some(s=>s.id===r.storeId)).sort((a,b)=>b.end.localeCompare(a.end));
    const select=$('periodCorrectionRecord');
    select.replaceChildren();
    for(let i=0;i<records.length;i++){
      const r=records[i],s=stores.find(s=>s.id===r.storeId);
      select.add(new Option(s.account+' · '+({
        'shopee':'Shopee','mercado-livre':'Mercado Livre','tiktok-shop':'TikTok Shop'
      }
      [s.marketplace]||s.marketplace)+' · '+C.periodLabel(r.start,r.end),String(i)));
    }
    const current=$('clientPeriod')?.value;
    const preferred=records.findIndex(r=>C.periodKey(r.start,r.end)===current);
    select.value=records.length?String(preferred>=0?preferred:0):'';
    details();
    $('periodCorrectionSave').disabled=!records.length;
    if(!records.length)$('periodCorrectionStatus').textContent='Nenhum resultado salvo neste cliente.';
    dialog.showModal();
  });
  $('periodCorrectionRecord').addEventListener('change',details);
  $('periodCorrectionMonth').addEventListener('change',()=>{
    $('periodCorrectionConfirmed').checked=false;
  });
  $('periodCorrectionClose').addEventListener('click',()=>dialog.close());
  $('periodCorrectionSave').addEventListener('click',async()=>{
    const button=$('periodCorrectionSave');
    button.disabled=true;
    try{
      if(AccountProfiles.clientId()!==client)throw Error('O cliente mudou. Reabra o ajuste de períodos.');
      const r=selected();
      if(!r)throw Error('Selecione um resultado salvo.');
      const result=await ClientResultsStore.correctMonth({
        storeId:r.storeId,clientId:client,start:r.start,end:r.end,month:$('periodCorrectionMonth').value,confirmed:$('periodCorrectionConfirmed').checked
      });
      ClientDashboard.selectPeriod(result.key);
      dialog.close();
      toast('Período corrigido para o mês completo. Valores mantidos e sem duplicidade.');
    } catch(e){
      $('periodCorrectionStatus').textContent=e.message;
    } finally{
      button.disabled=false;
    }

  });
})();

/* === js/ui/database-controls.js === */

;
'use strict';
(function(){
  const $=id=>document.getElementById(id),unit=n=>n===null?'não informado':(n/1048576).toLocaleString('pt-BR',{
    maximumFractionDigits:2
  })+' MB';
  async function refresh(){
    try{
      const s=await LocalDatabase.usage();
      $('databaseUsage').textContent='Banco compactado: '+unit(s.stored)+' · JSON equivalente: '+unit(s.raw)+' · Economia: '+(s.raw?Math.max(0,100-s.stored/s.raw*100).toFixed(1):0)+'%. Uso total desta origem: '+unit(s.usage)+' / cota estimada: '+unit(s.quota)+'. Retenção: '+(s.persisted?'concedida':'não concedida')+'.';
    } catch(e){
      $('databaseUsage').textContent=e.message;
    }

  }
  $('databaseRefresh').onclick=refresh;
  $('databaseControls').addEventListener('toggle',()=>{
    if($('databaseControls').open)refresh();
  });
  $('databaseRetry').onclick=async()=>{
    try{
      await LocalDatabase.flush();
      await refresh();
    } catch(e){
      $('databaseUsage').textContent='Não foi possível gravar: '+e.message;
    }

  };
  $('databasePersist').onclick=async()=>{
    try{
      $('databaseUsage').textContent=await LocalDatabase.persist()?'Retenção concedida pelo navegador. Continue exportando backups.':'O navegador não concedeu retenção. O banco continua local; mantenha backups.';
    } catch(e){
      $('databaseUsage').textContent='Não foi possível solicitar retenção: '+e.message;
    }

  };
  $('databaseEmergency').onclick=()=>exportBackup({
    emergency:true
  });
})();
