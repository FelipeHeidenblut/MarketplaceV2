/* === js/ui/sheets-center.js === */

;
'use strict';
(function(){

  const C=window.SheetCenter,X=window.XLSX,$=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  const localIsoDate=(d=new Date())=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.localIsoDate(d):`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  let mode='update',slots=[null,null],tickets=[0,0],result=null,selected=new Set(),proposals={},page=0,revision=0,reading=[false,false],exporting=false;
  const config={
    update:{
      title:'Atualizar a base de dados',description:'Cruze os arquivos por produto e variação, revise as diferenças e baixe a base organizada.',labels:['Base atual','Nova exportação'],run:'Revisar atualização'
    },sku:{
      title:'Conferir e padronizar SKUs',description:'Encontre códigos vazios, repetidos ou fora do seu padrão. Revise as sugestões antes de aplicar.',labels:['Planilha para conferir',''],run:'Conferir SKUs'
    },compare:{
      title:'Comparar dois arquivos',description:'Identifique registros adicionados, removidos e alterações nos campos que você associar.',labels:['Arquivo anterior','Arquivo atual'],run:'Comparar arquivos'
    }

  };
  function notify(m,success=false){
    $('scMessage').textContent=m;
    $('scMessage').classList.toggle('sc-success',success);
  }
  function invalidate(){
    window.DashboardSignals?.check('sheets',null);
    revision++;
    result=null;
    selected.clear();
    proposals={};
    page=0;
    $('scOutput').hidden=true;
    $('scDownload').disabled=true;
    notify('');
    stages(1);
  }
  function stages(step){
    ['scStep1','scStep2','scStep3'].forEach((id,i)=>{
      if(i+1===step)$(id).setAttribute('aria-current','step');
      else $(id).removeAttribute('aria-current');
    });
  }
  function shopeeLayout(ws){
    const marker=String(ws.A2?.v||'').toLowerCase();
    return C.norm(ws.A1?.v)==='ettitleproductid'&&marker==='sales_info'?{
      header:3,start:7
    }:null;
  }
  function sheetHeaders(ws,header){
    const dimension=X.utils.decode_range(ws['!ref']||'A1');
    const row=X.utils.sheet_to_json(ws,{
      header:1,defval:null,range:{
        s:{
          r:header-1,c:0
        },e:{
          r:header-1,c:Math.min(dimension.e.c,199)
        }

      },blankrows:true
    })[0]||[];
    while(row.length&&(row.at(-1)===null||row.at(-1)===''))row.pop();
    return row.map(v=>v===null?'':String(v).trim());
  }
  function table(index){
    const s=slots[index];
    if(!s)return null;
    const ws=s.workbook.Sheets[$('scSheet'+index).value],header=Number($('scHeader'+index).value);
    if(!Number.isInteger(header)||header<1||header>100)throw Error('Informe uma linha de cabeçalho entre 1 e 100.');
    const range=X.utils.decode_range(ws['!ref']||'A1');
    if(range.e.r>100000||(range.e.r+1)*(range.e.c+1)>2000000)throw Error('A aba excede o limite de 100 mil linhas ou 2 milhões de células. Divida o arquivo.');
    const layout=shopeeLayout(ws),start=layout&&header<=layout.header?layout.start:header+1,headers=sheetHeaders(ws,header);
    const matrix=X.utils.sheet_to_json(ws,{
      header:1,defval:null,raw:true,range:start-1,blankrows:true
    });
    const rows=[],lineNumbers=[];
    matrix.forEach((r,i)=>{
      if(r.some(v=>v!==null&&v!=='')){
        rows.push(headers.map((_,c)=>r[c]??null));
        lineNumbers.push(start+i);
      }

    });
    const fields={};
    ['product','variation','sku','name'].forEach(f=>fields[f]=Number($('scField'+index+f).value));
    const formulas=Object.keys(ws).filter(k=>!k.startsWith('!')&&ws[k]?.f),missingFormulaValues=formulas.filter(k=>ws[k].v===undefined||ws[k].v===null).length;
    return {
      headers,rows,fields,source:s.file.name+' · '+$('scSheet'+index).value,offset:start-1,lineNumbers,hasFormulas:formulas.length>0,missingFormulaValues
    };
  }
  function findHeader(ws){
    const layout=shopeeLayout(ws);
    if(layout)return layout.header;
    const range=X.utils.decode_range(ws['!ref']||'A1'),end=Math.min(range.e.r,29);
    let best=0,score=-1;
    const m=X.utils.sheet_to_json(ws,{
      header:1,defval:null,range:{
        s:{
          r:0,c:0
        },e:{
          r:end,c:Math.min(range.e.c,199)
        }

      },blankrows:true
    });
    m.forEach((r,i)=>{
      const d=C.detect(r),s=(d.product>=0?10:0)+(d.variation>=0?4:0)+(d.sku>=0?5:0)+(d.name>=0?3:0)+Math.min(r.filter(Boolean).length,20)*.01;
      if(s>score){
        score=s;
        best=i;
      }

    });
    return best+1;
  }
  function formulaNotice(){
    let base;
    try{
      base=slots[0]?table(0):null;
    } catch{}$('scFormulaOptions').hidden=mode==='compare'||!base?.hasFormulas;
  }
  function renderFields(index){
    const s=slots[index];
    if(!s)return;
    const ws=s.workbook.Sheets[$('scSheet'+index).value],header=Number($('scHeader'+index).value);
    if(!Number.isInteger(header)||header<1||header>100){
      notify('A linha do cabeçalho deve estar entre 1 e 100.');
      return;
    }
    const row=sheetHeaders(ws,header),detected=C.detect(row);
    $('scFields'+index).innerHTML=Object.entries({
      product:'ID do produto',variation:'ID da variação',sku:'SKU',name:'Nome do produto'
    }).map(([key,label])=>`<label>${label}<select id="scField${index}${key}"><option value="-1">Não disponível</option>${row.map((h,c)=>`<option value="${c}" ${detected[key]===c?'selected':''}>${esc(h||'Coluna '+(c+1))}</option>`).join('')}</select></label>`).join('');
    $('scFields'+index).querySelectorAll('select').forEach(input=>input.addEventListener('change',()=>{
      invalidate();
      renderLinks();
    }));
    renderLinks();
    formulaNotice();
  }
  function renderLinks(){
    const host=$('scLinks');
    host.replaceChildren();
    if(mode==='sku'||!slots[0]||!slots[1])return;
    try{
      const a=table(0),b=table(1),links=C.mapping(a.headers,b.headers);
      $('scMapping').open=mode==='update';
      host.innerHTML=a.headers.map((h,i)=>`<label>${esc(h)}<select data-sc-link="${i}"><option value="-1">Não associar</option>${b.headers.map((v,j)=>`<option value="${j}" ${links[i]===j?'selected':''}>${esc(v)}</option>`).join('')}</select></label>`).join('');
    } catch(e){
      notify(e.message);
    }

  }
  async function load(index,file){
    const ticket=++tickets[index];
    slots[index]=null;
    reading[index]=!!file;
    invalidate();
    $('scConfig'+index).hidden=true;
    $('scFileStatus'+index).textContent=file?'Lendo arquivo…':'';
    if(index===0)$('scValuesOnly').checked=false;
    if(!file)return;
    try{
      if(file.size>50*1024*1024)throw Error('O arquivo deve ter até 50 MB.');
      const bytes=await file.arrayBuffer();
      if(ticket!==tickets[index])return;
      const workbook=X.read(bytes,{
        type:'array',raw:true,cellDates:false
      });
      if(!workbook.SheetNames.length)throw Error('Nenhuma aba encontrada.');
      slots[index]={
        file,workbook
      };
      $('scSheet'+index).innerHTML=workbook.SheetNames.map(n=>`<option>${esc(n)}</option>`).join('');
      $('scHeader'+index).value=findHeader(workbook.Sheets[workbook.SheetNames[0]]);
      $('scConfig'+index).hidden=false;
      $('scFileStatus'+index).textContent=file.name;
      window.DashboardSignals?.imported('sheets','Central de planilhas');
      renderFields(index);
    } catch(e){
      if(ticket!==tickets[index])return;
      slots[index]=null;
      notify('Não foi possível ler '+file.name+': '+e.message);
      $('scFileStatus'+index).textContent='Arquivo não carregado.';
    } finally{
      if(ticket===tickets[index])reading[index]=false;
    }

  }
  function changeMode(next){
    invalidate();
    mode=next;
    const c=config[mode];
    $('scTaskTitle').textContent=c.title;
    $('scTaskDescription').textContent=c.description;
    $('scSlot1').hidden=mode==='sku';
    $('scUpdateOptions').hidden=mode!=='update';
    $('scSkuOptions').hidden=mode!=='sku';
    $('scCompareOptions').hidden=mode!=='compare';
    $('scMapping').hidden=mode==='sku';
    $('scRun').textContent=c.run;
    [0,1].forEach(i=>$('scSlotTitle'+i).textContent=c.labels[i]);
    document.querySelectorAll('[data-sc-mode]').forEach(b=>{
      const active=b.dataset.scMode===mode;
      b.setAttribute('aria-selected',active);
      b.tabIndex=active?0:-1;
    });
    renderLinks();
    formulaNotice();
  }
  function linksFor(a,b){
    const links=C.mapping(a.headers,b.headers);
    document.querySelectorAll('[data-sc-link]').forEach(s=>links[Number(s.dataset.scLink)]=Number(s.value));
    for(const f of ['product','variation'])if(a.fields[f]>=0)links[a.fields[f]]=b.fields[f];
    return links;
  }
  function run(){
    invalidate();
    try{
      if(reading.some(Boolean))throw Error('Aguarde a leitura dos arquivos.');
      if(!slots[0]||mode!=='sku'&&!slots[1])throw Error('Envie os arquivos necessários para esta tarefa.');
      const a=table(0),b=mode!=='sku'?table(1):null;
      if(a.hasFormulas&&mode!=='compare'&&!$('scValuesOnly').checked)throw Error('Esta base contém fórmulas. Para trabalhar com uma cópia, marque “Exportar uma cópia somente com valores”. O arquivo original não será alterado.');
      if(a.hasFormulas&&mode!=='compare'&&a.missingFormulaValues)throw Error('Há fórmulas sem resultado salvo. Abra a base no Excel, recalcule e salve antes de enviar novamente.');
      if(mode==='update')result=C.update(a,b,{
        links:linksFor(a,b),valuesOnly:$('scValuesOnly').checked,variantKey:$('scVariantKey').value,overwrite:$('scOverwrite').checked,addNew:$('scAddNew').checked
      });
      if(mode==='compare')result=C.compare(a,b,{
        links:linksFor(a,b),keyField:$('scKey').value,variantKey:$('scVariantKey').value
      });
      if(mode==='sku')result=C.audit(a,{
        prefix:$('scPrefix').value,template:$('scTemplate').value,pattern:$('scPattern').value,valuesOnly:$('scValuesOnly').checked
      });
      selected=new Set(result.operations.filter(o=>o.type!=='Sem alteração').map(o=>o.id));
      proposals=Object.fromEntries(result.operations.map(o=>[o.id,o.proposed]));
      page=0;
      $('scFilter').innerHTML='<option value="all">Todos os registros</option>'+[...new Set(result.operations.map(o=>o.type))].map(t=>`<option>${esc(t)}</option>`).join('');
      $('scSearch').value='';
      $('scOutput').hidden=false;
      stages(2);
      render();
      $('scOutput').scrollIntoView({
        behavior:'smooth',block:'start'
      });
    } catch(e){
      result=null;
      notify(e.message);
    }

  }
  function visible(){
    const q=$('scSearch').value.trim().toLocaleLowerCase('pt-BR'),filter=$('scFilter').value;
    return (result?.operations||[]).filter(o=>(filter==='all'||o.type===filter)&&(!q||[o.product,o.variation,o.name,o.before,o.proposed].map(v=>Array.isArray(v)?v.join(' '):String(v??'')).join(' ').toLocaleLowerCase('pt-BR').includes(q)));
  }
  function render(){
    if(!result)return;
    window.DashboardSignals?.check('sheets',{
      label:'Central de planilhas',panel:'sheets',entries:[{
        label:'Pendências de identificação',count:result.issues.length
      },{
        label:'Novos registros incompletos',count:result.operations.filter(o=>o.incomplete?.length).length
      }]
    });
    const rows=visible();
    page=Math.max(0,Math.min(page,Math.ceil(rows.length/50)-1));
    const subset=rows.slice(page*50,page*50+50),counts={};
    result.operations.forEach(o=>counts[o.type]=(counts[o.type]||0)+1);
    $('scCounts').innerHTML=Object.entries(counts).map(([label,n])=>`<div class="kpi"><small>${esc(label)}</small><strong>${n}</strong></div>`).join('')+`<div class="kpi"><small>Pendências de identificação</small><strong>${result.issues.length}</strong></div>`;
    $('scSelected').textContent=selected.size+' registros selecionados para exportação.';
    $('scExportNote').textContent=result.mode==='compare'?'O download inclui os registros selecionados, suas diferenças e as pendências. “Removido” significa ausente do arquivo atual.':'O download inclui a base inteira, aplicando somente as alterações selecionadas. Registros pendentes da base são mantidos. Novos registros sem identificação segura não são incluídos.';
    $('scIssues').textContent=result.issues.length?result.issues.map(i=>`${i.source} · linha ${i.row}: ${i.reason}`).join('\n'):'Nenhuma pendência de identificação.';
    $('scIssueTitle').textContent='Conferir pendências ('+result.issues.length+')';
    $('scSchema').textContent=result.mode==='compare'&&(result.unmatchedBefore.length||result.unmatchedAfter.length)?'Colunas sem associação não entram na comparação. Anterior: '+(result.unmatchedBefore.join(', ')||'nenhuma')+'. Atual: '+(result.unmatchedAfter.join(', ')||'nenhuma')+'.':'';
    if(result.mode==='update'){
      const incomplete=result.operations.filter(o=>o.incomplete?.length);
      $('scSchema').textContent=incomplete.length+' novos registros com campos incompletos. Confira especialmente preços e custos na associação de colunas. A ferramenta não calcula lucro nem classificação ABC.';
    }
    if(result.keyLabel)$('scSchema').textContent='Identificação usada: '+result.keyLabel+'. '+$('scSchema').textContent;
    $('scBody').innerHTML=subset.map(o=>{
      const detail=result.mode==='sku'?`<span>${esc(o.reasons.join(' · '))}</span><label class="sc-proposal">SKU sugerido<input data-sc-proposal="${esc(o.id)}" value="${esc(proposals[o.id]||'')}" maxlength="150"></label><small>Atual: ${esc(o.before||'vazio')}</small>`:o.changes.length?o.changes.map(c=>`<div><strong>${esc(c.field)}</strong>: <del>${esc(c.before??'vazio')}</del> → <ins>${esc(c.after??'vazio')}</ins></div>`).join(''):o.type==='Sem alteração'?'Nenhuma diferença nos campos associados.':'<details><summary>Ver dados do registro</summary>'+((o.next?result.base.headers:o.after?result.afterTable.headers:result.beforeTable.headers).map((h,i)=>'<div><strong>'+esc(h)+'</strong>: '+esc((o.next||o.after||o.before)[i]??'vazio')+'</div>').join(''))+'</details>';
      return `<tr><td><input type="checkbox" data-sc-select="${esc(o.id)}" aria-label="Selecionar registro ${esc(o.product||o.sourceRow||o.id)}" ${selected.has(o.id)?'checked':''}></td><td><span class="sc-badge">${esc(o.type)}</span></td><td><strong>${esc(o.name||'Nome indisponível')}</strong><small>Produto: ${esc(o.product||'não disponível')}${o.variation?' · Variação: '+esc(o.variation):''}${o.sourceRow?' · Linha: '+o.sourceRow:''}</small></td><td>${o.incomplete?.length?'<p class="sc-formula-options"><strong>Preenchimento pendente:</strong> '+esc(o.incomplete.join(', '))+'</p>':''}${detail}</td></tr>`;
    }).join('')||'<tr><td colspan="4">Nenhum registro nesta visualização.</td></tr>';
    $('scPage').textContent=`${rows.length} registros · Página ${page+1} de ${Math.max(1,Math.ceil(rows.length/50))}`;
    $('scPrev').disabled=page===0;
    $('scNext').disabled=(page+1)*50>=rows.length;
    $('scSelectPage').checked=subset.length>0&&subset.every(o=>selected.has(o.id));
    $('scSelectPage').indeterminate=subset.some(o=>selected.has(o.id))&&!$('scSelectPage').checked;
    $('scDownload').disabled=exporting||(!selected.size&&!result.issues.length);
  }
  function sheet(wb,name,headers,rows){
    const safe=rows.map(r=>headers.map((_,i)=>safeCellText(r[i]??null))),ws=X.utils.aoa_to_sheet([headers,...safe]);
    ws['!cols']=headers.map((h,i)=>({
      wch:i===0?23:Math.min(70,Math.max(20,String(h).length+4))
    }));
    ws['!autofilter']={
      ref:ws['!ref']
    };
    X.utils.book_append_sheet(wb,ws,name);
    return ws;
  }
  async function download(){
    if(!result||exporting)return;
    const snapshot=result,rev=revision,chosen=new Set(selected);
    try{
      exporting=true;
      render();
      const wb=X.utils.book_new();
      if(snapshot.mode!=='compare'){
        const rows=snapshot.mode==='update'?C.applyUpdate(snapshot,chosen):C.applySkus(snapshot,chosen,proposals);
        const fields=snapshot.base.originalFields||snapshot.base.fields;
        for(const row of rows)for(const f of ['product','variation','sku'])if(fields[f]>=0&&row[fields[f]]!==null)row[fields[f]]=String(row[fields[f]]);
        sheet(wb,'Base atualizada',snapshot.base.headers,rows);
      }
      const report=[];
      for(const o of snapshot.operations){
        if(!chosen.has(o.id))continue;
        if(snapshot.mode==='sku')report.push([o.type,o.product,o.variation,o.name,'SKU',o.before,proposals[o.id]??o.proposed]);
        else if(o.changes.length)for(const c of o.changes)report.push([o.type,o.product,o.variation,o.name,c.field,c.before,c.after]);
        else report.push([o.type,o.product,o.variation,o.name,'Registro',o.before?JSON.stringify(o.before):'',o.after?JSON.stringify(o.after):o.next?JSON.stringify(o.next):'']);
      }
      sheet(wb,'Alterações',['Situação','ID do produto / chave','ID da variação','Produto','Campo','Antes','Depois'],report);
      sheet(wb,'Pendências',['Arquivo e aba','Linha','Motivo'],snapshot.issues.map(i=>[i.source,i.row,i.reason]));
      if(snapshot.mode==='update')sheet(wb,'Campos incompletos',['Produto','Variação','Campos pendentes'],snapshot.operations.filter(o=>chosen.has(o.id)&&o.incomplete?.length).map(o=>[o.product,o.variation,o.incomplete.join('; ')]));
      sheet(wb,'Critérios',['Critério','Informação'],[['Tarefa',config[snapshot.mode].title],['Conta',window.AccountProfiles?.current()?.account||'Não selecionada'],['Arquivos',slots.filter(Boolean).map(s=>s.file.name).join('; ')],['Linhas de cabeçalho',slots.map((s,i)=>s?$('scHeader'+i).value:'').filter(Boolean).join('; ')],['Selecionados',chosen.size],['Fórmulas na origem',snapshot.base?.hasFormulas?'Cópia somente de valores autorizada na revisão. Os resultados não serão recalculados.':'Não aplicável'],['Dados','Exportação somente de valores. Não recria formatação original, macros, imagens ou abas do arquivo de entrada.'],['Atualização',snapshot.mode==='update'?($('scOverwrite').checked?'Preencher vazios e substituir valores preenchidos.':'Somente preencher campos vazios.'):'Não aplicável'],['Campos vazios','Não apagam valores já existentes durante a atualização.'],['Novos registros','Adicionados apenas se selecionados.'],['Identificação',(snapshot.keyLabel||'SKU')+'. Chaves duplicadas ficam pendentes.'],['Sugestões de SKU','São propostas editáveis. Códigos de cores, medidas e padrões internos não são inferidos.']]);
      const bytes=await window.ABCXlsxStyles.serialize(X,window.JSZip,wb);
      if(rev!==revision||snapshot!==result){
        notify('A configuração mudou durante a exportação. Faça a revisão novamente.');
        return;
      }
      const url=URL.createObjectURL(new Blob([bytes],{
        type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })),a=document.createElement('a');
      a.href=url;
      a.download='Central_Planilhas_'+snapshot.mode+'_'+localIsoDate()+'.xlsx';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
      stages(3);
      notify('Planilha exportada com as alterações selecionadas.',true);
    } catch(e){
      notify(e.message);
    } finally{
      exporting=false;
      render();
    }

  }
  [0,1].forEach(i=>{
    $('scFile'+i).addEventListener('change',e=>load(i,e.target.files[0]));
    $('scSheet'+i).addEventListener('change',()=>{
      invalidate();
      $('scHeader'+i).value=findHeader(slots[i].workbook.Sheets[$('scSheet'+i).value]);
      renderFields(i);
    });
    $('scHeader'+i).addEventListener('change',()=>{
      invalidate();
      renderFields(i);
    });
  });
  document.querySelectorAll('[data-sc-mode]').forEach(b=>b.addEventListener('click',()=>changeMode(b.dataset.scMode)));
  $('scTabs').addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const modes=['update','sku','compare'],next=e.key==='Home'?0:e.key==='End'?2:(modes.indexOf(mode)+(e.key==='ArrowRight'?1:2))%3;
    changeMode(modes[next]);
    document.querySelector('[data-sc-mode="'+modes[next]+'"]').focus();
  });
  $('scLinks').addEventListener('change',invalidate);
  ['scOverwrite','scAddNew','scPrefix','scTemplate','scPattern','scKey','scVariantKey','scValuesOnly'].forEach(id=>$(id).addEventListener('input',invalidate));
  $('scRun').addEventListener('click',run);
  $('scDownload').addEventListener('click',download);
  $('scFilter').addEventListener('change',()=>{
    page=0;
    render();
  });
  $('scSearch').addEventListener('input',()=>{
    page=0;
    render();
  });
  $('scPrev').addEventListener('click',()=>{
    page--;
    render();
  });
  $('scNext').addEventListener('click',()=>{
    page++;
    render();
  });
  $('scBody').addEventListener('change',e=>{
    const id=e.target.dataset.scSelect;
    if(id){
      revision++;
      e.target.checked?selected.add(id):selected.delete(id);
      render();
    }

  });
  $('scBody').addEventListener('input',e=>{
    const id=e.target.dataset.scProposal;
    if(id){
      revision++;
      proposals[id]=e.target.value;
    }

  });
  $('scSelectPage').addEventListener('change',e=>{
    revision++;
    visible().slice(page*50,page*50+50).forEach(o=>e.target.checked?selected.add(o.id):selected.delete(o.id));
    render();
  });
  $('scClear').addEventListener('click',()=>{
    tickets=tickets.map(t=>t+1);
    slots=[null,null];
    reading=[false,false];
    [0,1].forEach(i=>{
      $('scFile'+i).value='';
      $('scConfig'+i).hidden=true;
      $('scFileStatus'+i).textContent='';
    });
    invalidate();
    renderLinks();
    formulaNotice();
    $('scValuesOnly').checked=false;
  });
  const session=window.WorkspaceSession;
  if(session){
    const before=session.beforeSwitch;
    session.beforeSwitch=()=>{
      if(slots.some(Boolean)&&!confirm('Os arquivos da Central de planilhas não são salvos ao trocar de loja. Exporte seu resultado antes de continuar. Deseja trocar?'))return false;
      return before();
    };
  }
  window.addEventListener('backup-restored',()=>$('scClear').click());
  changeMode('update');
})();

/* === js/ui/store-base.js === */

;
'use strict';
(function(){
  const $=id=>document.getElementById(id),S=window.SheetCenter,X=window.XLSX,KEY='marketplace-store-bases-v1',esc=escapeHtml;
  let table=null,book=null,page=0,owner='',dirty=false,ticket=0,editRevision=0,saving=false;
  const storage=()=>window.LocalDatabase?.storage||localStorage;
  function context(){
    const p=window.AccountProfiles?.current(),id=window.AccountProfiles?.activeId();
    if(!p||!id)throw Error('Selecione uma loja antes de criar ou carregar a base.');
    if(owner&&owner!==id)throw Error('A loja mudou. Reabra a base da loja atual.');
    return {
      p,id
    };
  }
  function read(){
    const r=JSON.parse(storage().getItem(KEY)||'{}');
    if(!r||Array.isArray(r))throw Error('Base local inválida. Restaure um backup.');
    return r;
  }
  function status(message){
    $('storeBaseStatus').textContent=message;
  }
  const money=new Intl.NumberFormat('pt-BR',{
    style:'currency',currency:'BRL'
  }),pct=new Intl.NumberFormat('pt-BR',{
    style:'percent',maximumFractionDigits:2
  });
  const F=window.BaseFinance,K=window.ShopeeSkuCore;
  let skuPreview=null,skuPage=0,skuBaseVersion=null;
  let promoBooks=[],promoOwner='',promoLoading=false,promoError='',promoTicket=0,promoRevision=0,previewPromoRevision=0;
  const tabs={
    Ads:'baseAds',Costs:'baseCostsView',Bulk:'baseBulkView',Imports:'baseImportsView'
  };
  let calcRevision=-1,issues=[],costPage=0,rowEdit=null,costEdit=null,rateDirty=false;
  const display=(v,formatter)=>{
    const n=F.num(v);
    return formatter?(n===null?'—':formatter.format(n)):String(v??'').trim()||'—';
  };
  function showView(key){
    for(const [k,id] of Object.entries(tabs)){
      $(id).hidden=k!==key;
      $('baseView'+k).setAttribute('aria-pressed',String(k===key));
    }
    if(key==='Imports')window.dispatchEvent(new Event('base-imports-open'));
  }
  function readonly(c,i,j){
    return !!table.protectedCells?.[i]?.includes(j)||!!table.finance&&([c.cost,c.profit,c.margin].includes(j)||j===c.fee&&table.finance.feeRules.includes(i)||j===c.freight&&table.finance.freightRules.includes(i));
  }
  function render(){

    $('shopeeSkuPreview').hidden=!skuPreview;
    $('baseWorkspace').hidden=!table||!!skuPreview;
    if(skuPreview){
      renderSkuPreview();
      return;
    }
    if(!table){
      $('storeBaseTable').innerHTML='';
      return;
    }
    if(calcRevision!==editRevision){
      issues=F.recalc(table);
      calcRevision=editRevision;
    }
    const c=F.cols(table),d=S.detect(table.headers),product=table.headers.findIndex(h=>S.norm(h)==='produto'),all=table.headers.map((_,i)=>i);
    const main=[product,d.product,c.sku>=0?c.sku:d.sku,c.sale,c.cost,c.profit,c.margin].filter(i=>i>=0);
    const cols=$('baseColumns').value==='all'||main.length<2?all:[...new Set(main)];
    const query=S.norm($('baseSearch').value),keys=[...new Set([product,d.product,d.variation,d.sku,c.sku,...all.filter(i=>/produto|sku|variacao|^id/.test(S.norm(table.headers[i])))])].filter(i=>i>=0);
    const hits=[];
    table.rows.forEach((r,i)=>{
      if(!query||(keys.length?keys:all).some(j=>S.norm(r[j]).includes(query)))hits.push(i);
    });
    page=Math.min(Math.max(0,page),Math.max(0,Math.ceil(hits.length/30)-1));
    $('baseOrigin').textContent=table.source||'Base local';
    $('storeBaseInfo').textContent=hits.length+' de '+table.rows.length+' anúncios · '+(dirty?'Alterações não salvas':'Base salva');
    $('baseFinanceInfo').textContent=table.finance?(issues.length?issues.length+' anúncios com pendências de cálculo. '+issues.slice(0,3).map(x=>'Linha '+x.row+': '+x.reason).join(' · '):'Custos por SKU e margens calculados.'):'Base sem cálculo financeiro.';
    $('storeBasePage').textContent='Página '+(page+1)+' de '+Math.max(1,Math.ceil(hits.length/30));
    $('storeBasePrev').disabled=page===0;
    $('storeBaseNext').disabled=(page+1)*30>=hits.length;
    const cell=(r,j)=>{
      const format=table.finance&&([c.margin,c.fee].includes(j)?pct:[c.sale,c.list,c.cost,c.profit,c.freight].includes(j)?money:null);
      return '<td'+(j===product?' data-product':'')+' class="'+(format?'base-number':'')+(j===c.profit&&F.num(r[j])<0?' base-negative':'')+'">'+esc(display(r[j],format))+'</td>';
    };
    $('storeBaseTable').innerHTML=hits.length?'<table><thead><tr>'+cols.map(j=>'<th scope="col">'+esc(table.headers[j])+'</th>').join('')+'<th scope="col">Ação</th></tr></thead><tbody>'+hits.slice(page*30,page*30+30).map(i=>'<tr>'+cols.map(j=>cell(table.rows[i],j)).join('')+'<td><button type="button" class="button button-secondary" data-base-edit="'+i+'" aria-label="Editar anúncio na linha '+(i+2)+'">Editar</button></td></tr>').join('')+'</tbody></table>':'<p>Nenhum anúncio encontrado.</p>';
    renderCosts();
  }
  function discard(){
    if(saving){
      status('Aguarde o salvamento da base.');
      return false;
    }
    return !(dirty||rowEdit!==null||costEdit!==null||rateDirty)||confirm('Descartar as alterações não salvas desta base?');
  }
  function resetView(){

    rowEdit=costEdit=null;
    rateDirty=false;
    page=costPage=0;
    $('baseRowEditor').hidden=$('baseCostEditor').hidden=true;
    for(const id of ['baseSearch','baseCostSearch','baseBulkSkus','baseBulkValue'])$(id).value='';
    $('baseColumns').value='summary';
    $('baseSources').open=!table;
    showView('Ads');
    bulk=null;
    $('baseBulkApply').disabled=true;
    $('baseBulkResult').innerHTML='';
    for(let i=0;i<3;i++)$('baseRate'+i).value=table?.finance?String(+(table.finance.rates[i]*100).toFixed(8)).replace('.',','):'';
  }
  function change(message){
    dirty=true;
    editRevision++;
    bulk=null;
    $('baseBulkApply').disabled=true;
    $('baseBulkResult').innerHTML='';
    render();
    status(message);
  }
  function run(fn){
    try{
      fn();
    } catch(e){
      status(e.message);
    }

  }
  $('baseImportShortcut').onclick=()=>{
    $('baseSources').open=true;
    $('storeBaseFile').focus?.();
  };
  $('baseNew').onclick=()=>run(()=>{
    if(!discard())return;
    const {
      id
    }
    =context();
    owner=id;
    skuPreview=null;
    table={
      headers:['ID do produto','Produto','ID de variação','SKU'],rows:[['','','','']],source:'Base criada manualmente'
    };
    if(/shopee|mercado/i.test(context().p.marketplace||'')){
      const sh=/shopee/i.test(context().p.marketplace);
      table={
        headers:[sh?'ID de Anúncio':'Código do Anúncio','ID de Variação','SKU Interno','Produto','Preço de Cadastro','Preço de Venda','Preço de Custo Total','Lucro Atual','Lucro Atual (%)',sh?'Taxa Shopee':'Tarifa de Venda',sh?'Frete':'Custo de Envio'],rows:[Array(11).fill(null)],source:'Base financeira criada manualmente',finance:{
          market:sh?'shopee':'ml',rates:[0,0,0],costs:[],feeRules:[],freightRules:[],bands:[]
        }

      };
    }
    dirty=true;
    editRevision++;
    resetView();
    render();
    status('Preencha os registros, custos e despesas antes de salvar. Em bases novas, informe a taxa como decimal (ex.: 0,14 = 14%) e frete em reais por anúncio.');
  });
  $('storeBaseFile').addEventListener('change',async e=>{
    const t=++ticket;
    try{
      const {
        id
      }
      =context();
      book=null;
      const f=e.target.files[0];
      if(!f)return;
      if(f.size>50*1024*1024)throw Error('Use arquivos menores que 50 MB.');
      status('Lendo arquivo…');
      const w=X.read(await f.arrayBuffer(),{
        type:'array',raw:true,cellFormula:true
      });
      if(t!==ticket)return;
      for(const n of w.SheetNames)if(w.Sheets[n]['!ref']&&X.utils.decode_range(w.Sheets[n]['!ref']).e.r>200000)throw Error('Use planilhas com até 200 mil linhas.');
      if(context().id!==id)return;
      book={
        w,name:f.name,id
      };
      $('storeBaseSheet').replaceChildren();
      w.SheetNames.forEach(n=>$('storeBaseSheet').add(new Option(n,n)));
      $('storeBaseSheet').value=(w.SheetNames.includes('Anúncios')?'Anúncios':w.SheetNames[0])||'';
      if(context().p.marketplace==='mercado-livre'&&!isFinancialModel()&&window.MarketplaceImports?.isMlCatalog(X,w)){
        status('Planilha de anúncios do Mercado Livre reconhecida automaticamente. Clique em Carregar para revisão para montar a base.');
      } else {
        status('Arquivo lido. Confira aba e cabeçalho e clique em Carregar para revisão.');
      }
    } catch(e){
      status(e.message);
    }

  });
  $('storeBaseRead').onclick=()=>run(()=>{
    if(!discard())return;
    const {
      id
    }
    =context();
    if(!book||book.id!==id)throw Error('Selecione uma planilha.');
    if(context().p.marketplace==='shopee')checkPromotionSources();
    if(context().p.marketplace==='shopee'&&!isFinancialModel()){
      loadSkuPreview(id);
      return;
    }
    if(context().p.marketplace==='mercado-livre'&&!isFinancialModel()&&window.MarketplaceImports?.isMlCatalog(X,book.w)){
      const saved=read()[id];
      if(saved&&saved.clientId!==context().p.clientId)throw Error('A base salva pertence a outro cliente. Confira a loja selecionada.');
      const built=window.MarketplaceImports.buildMlBase(X,book.w,saved?.table||null,{
        filename:book.name
      });
      owner=id;
      skuPreview=null;
      table=built.table;
      dirty=true;
      editRevision++;
      resetView();
      render();
      status('Base do Mercado Livre montada automaticamente: '+built.summary.ads+' anúncios ('+built.summary.rows+' linhas/variações)'+(built.summary.withDims?' · '+built.summary.withDims+' com dimensões':'')+'. Confira os dados e clique em Salvar base nesta loja.');
      return;
    }
    const h=Number($('storeBaseHeader').value)-1;
    if(!Number.isSafeInteger(h)||h<0)throw Error('Cabeçalho inválido.');
    const name=$('storeBaseSheet').value,a=X.utils.sheet_to_json(book.w.Sheets[name],{
      header:1,defval:null,raw:true
    }),headers=(a[h]||[]).map(v=>String(v??'').trim()),rows=a.slice(h+1).filter(r=>r.some(v=>v!==null&&String(v).trim()));
    const next={
      headers,rows:rows.map(r=>headers.map((_,i)=>r[i]??null)),source:book.name+' · '+name
    };
    const ws=book.w.Sheets[name],offset=X.utils.decode_range(ws['!ref']).s;
    const protect={};
    let index=0;
    for(let i=h+1;i<a.length;i++){
      if(!a[i].some(v=>v!==null&&String(v).trim()))continue;
      const cols=headers.map((_,j)=>j).filter(j=>{
        const c=ws[X.utils.encode_cell({
          r:i+offset.r,c:j+offset.c
        })];
        return c?.f||c?.F;
      });
      if(cols.length)protect[index]=cols;
      index++;
    }
    if(Object.keys(protect).length)next.protectedCells=protect;
    S.validateTable(next);
    BaseFinance.load(X,book.w,next,name,context().p.marketplace);
    if(context().p.marketplace==='shopee'&&(promoBooks.length||$('shopeeNoPromotions').checked)){
      const priced=K.aplicarPromocoesShopee(X,next,promoBooks,{
        noPromotions:$('shopeeNoPromotions').checked
      });
      if(priced.prices.unmatched.length)throw Error('Há promoções sem correspondência no modelo financeiro. Use o catálogo mass_update_sales para revisar esses itens.');
      Object.assign(next,priced.table);
      next.source+=' · '+priced.prices.discounted+' com promoção / '+priced.prices.regular+' com preço de cadastro';
    }
    const fields=S.detect(next.headers);
    if(fields.product<0&&fields.sku<0)throw Error('A base precisa de uma coluna reconhecida de ID do produto ou SKU. Revise o cabeçalho.');
    for(const r of next.rows)for(const f of ['product','variation','sku'])if(fields[f]>=0)S.id(r[fields[f]]);
    owner=id;
    skuPreview=null;
    table=next;
    dirty=true;
    editRevision++;
    resetView();
    render();
    status('Base carregada com um único arquivo. Confira os dados e salve nesta loja.');
  });
  $('storeBaseSaved').onclick=()=>run(()=>{
    if(!discard())return;
    const {
      id,p
    }
    =context(),r=read()[id];
    if(!r||r.clientId!==p.clientId)throw Error('Esta loja ainda não tem uma base salva.');
    skuPreview=null;
    table=structuredClone(r.table);
    owner=id;
    $('storeBaseName').value=r.name;
    dirty=false;
    editRevision++;
    resetView();
    render();
    status('Base salva carregada.');
  });
  function editRow(i){
    context();
    if(!table||!Number.isInteger(i)||i< -1||i>=table.rows.length)return;
    if(rowEdit!==null&&!confirm('Descartar a edição do anúncio aberto?'))return;
    rowEdit=i;
    const r=table.rows[i]||[],c=F.cols(table);
    $('baseRowTitle').textContent=i<0?'Adicionar anúncio':'Editar anúncio · linha '+(i+2);
    $('baseRowFields').innerHTML=table.headers.map((h,j)=>readonly(c,i,j)?'':'<label>'+esc(h)+'<input data-base-col="'+j+'" value="'+esc(r[j]??'')+'"></label>').join('');
    $('baseRowEditor').hidden=false;
    $('baseRowFields').querySelector('input')?.focus();
  }
  $('storeBaseTable').addEventListener('click',e=>{
    if(e.target.dataset.baseEdit!==undefined)run(()=>editRow(Number(e.target.dataset.baseEdit)));
  });
  $('storeBaseAdd').onclick=()=>run(()=>editRow(-1));
  $('baseRowCancel').onclick=()=>{
    rowEdit=null;
    $('baseRowEditor').hidden=true;
  };
  $('baseRowApply').onclick=()=>run(()=>{
    context();
    if(rowEdit===null)return;
    const r=table.rows[rowEdit]?.slice()||table.headers.map(()=>null);
    for(const el of $('baseRowFields').querySelectorAll('input')){
      const j=Number(el.dataset.baseCol);
      if(el.value!==String(r[j]??''))r[j]=el.value;
    }
    if(!r.some((v,j)=>!readonly(F.cols(table),rowEdit,j)&&String(v??'').trim()))throw Error('Preencha pelo menos um campo.');
    const d=S.detect(table.headers);
    for(const j of [d.product,d.variation,d.sku])if(j>=0)S.id(r[j]);
    if(rowEdit<0){
      table.rows.push(r);
      $('baseSearch').value='';
      page=Math.floor((table.rows.length-1)/30);
    } else table.rows[rowEdit]=r;
    $('baseRowCancel').onclick();
    change('Anúncio atualizado. Salve a base para guardar a alteração.');
  });
  for(const k of Object.keys(tabs))$('baseView'+k).onclick=()=>run(()=>{
    context();
    showView(k);
  });
  for(const id of ['baseSearch','baseColumns'])$(id).addEventListener(id==='baseSearch'?'input':'change',()=>{
    page=0;
    render();
  });
  $('storeBaseName').addEventListener('input',()=>{
    if(table){
      dirty=true;
      editRevision++;
      render();
    }

  });
  $('storeBaseSave').onclick=async()=>{
    try{

      const {
        id,p
      }
      =context();
      if(!table)throw Error('Abra uma base primeiro.');
      if(saving)return;
      if(skuPreview){
        checkPromotionSources();
        if(previewPromoRevision!==promoRevision)throw Error('As promoções mudaram. Clique em Carregar para revisão novamente antes de salvar.');
      }
      if(rowEdit!==null||costEdit!==null||rateDirty)throw Error('Aplique ou cancele a edição aberta antes de salvar.');
      saving=true;
      $('storeBaseSave').disabled=$('shopeeSkuSave').disabled=true;
      const revision=editRevision,preview=skuPreview,expectedVersion=skuBaseVersion;
      const pending=preview?K.confirmarPrevia(preview):structuredClone(table);
      BaseFinance.recalc(pending);
      const keep=pending.rows.map((r,i)=>r.some(v=>v!==null&&String(v).trim())?i:-1).filter(i=>i>=0);
      const clean={
        ...pending,rows:keep.map(i=>pending.rows[i])
      },map=new Map(keep.map((i,j)=>[i,j]));
      if(clean.protectedCells)clean.protectedCells=Object.fromEntries(Object.entries(clean.protectedCells).filter(([i])=>map.has(+i)).map(([i,v])=>[map.get(+i),v]));
      if(clean.finance)for(const k of ['feeRules','freightRules'])clean.finance[k]=clean.finance[k].filter(i=>map.has(i)).map(i=>map.get(i));
      S.validateTable(clean);
      const fields=S.detect(clean.headers);
      if(fields.product<0&&fields.sku<0)throw Error('Falta ID do produto ou SKU.');
      for(const r of clean.rows)for(const f of ['product','variation','sku'])if(fields[f]>=0)S.id(r[fields[f]]);
      const name=$(preview?'shopeeBaseName':'storeBaseName').value.trim()||'Base de anúncios';
      if(window.LocalDatabase)await LocalDatabase.flush();
      if(editRevision!==revision||context().id!==id||context().p.clientId!==p.clientId)throw Error('A loja ou a base mudou durante o salvamento. Confira a loja e gere outra prévia.');
      const all=read();
      if(preview&&JSON.stringify(all[id]||null)!==expectedVersion)throw Error('A base salva mudou após a prévia. Carregue a planilha para revisão novamente.');
      if(all[id]&&all[id].clientId!==p.clientId)throw Error('A base salva pertence a outro cliente. Confira a loja selecionada.');
      if(all[id]&&!confirm('Substituir a base salva desta loja pelos dados revisados?'))return;
      all[id]={
        clientId:p.clientId,storeId:id,name,table:clean,updatedAt:new Date().toISOString()
      };
      if(window.LocalDatabase)await LocalDatabase.transaction([[KEY,JSON.stringify(all)]]);
      else AppStorage.set(KEY,JSON.stringify(all));
      if(revision===editRevision&&window.AccountProfiles?.activeId()===id){
        table=clean;
        dirty=false;
        skuPreview=null;
        skuBaseVersion=null;
        $('storeBaseName').value=name;
        resetView();
        render();
        status('Base salva nesta loja. Custos ausentes continuam pendentes.');
      }
      window.dispatchEvent(new Event('store-base-updated'));
    } catch(e){
      status(e.message);
    } finally{
      saving=false;
      $('storeBaseSave').disabled=false;
      syncPromotionControls();
    }

  };
  $('storeBaseExport').onclick=()=>run(()=>{
    context();
    if(!table)throw Error('Abra uma base primeiro.');
    if(rowEdit!==null||costEdit!==null||rateDirty)throw Error('Aplique ou cancele a edição aberta antes de exportar.');
    const wb=BaseFinance.workbook(X,table);
    if(window.ABCXlsxStyles&&window.JSZip&&typeof Blob!=='undefined'&&typeof URL!=='undefined'&&typeof URL.createObjectURL==='function'){
      status('Gerando planilha formatada...');
      window.ABCXlsxStyles.serialize(X,window.JSZip,wb).then(bytes=>{
        const url=URL.createObjectURL(new Blob([bytes],{
          type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        })),a=document.createElement('a');
        a.href=url;
        a.download='Base_da_loja.xlsx';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(()=>URL.revokeObjectURL(url),10000);
        status('Base exportada em Base_da_loja.xlsx.');
      }).catch(e=>status(e.message));
      return;
    }
    X.writeFile(wb,'Base_da_loja.xlsx');
  });
  $('storeBasePrev').onclick=()=>{
    page--;
    render();
  };
  $('storeBaseNext').onclick=()=>{
    page++;
    render();
  };
  let bulk=null;
  ['baseBulkSkus','baseBulkField','baseBulkMode','baseBulkValue'].forEach(id=>$(id).addEventListener('input',()=>{
    bulk=null;
    $('baseBulkApply').disabled=true;
  }));
  $('baseBulkPreview').onclick=()=>run(()=>{
    context();
    if(!table)throw Error('Abra uma base.');
    bulk={
      revision:editRevision,owner,changes:BaseFinance.preview(table,$('baseBulkSkus').value.split(/[\n;,]+/),$('baseBulkField').value,$('baseBulkMode').value,BaseFinance.num($('baseBulkValue').value))
    };
    const trial=structuredClone(table);
    bulk.changes.forEach(x=>trial.rows[x.i]=x.after.slice());
    BaseFinance.recalc(trial);
    const c=BaseFinance.cols(table);
    $('baseBulkResult').innerHTML='<p>'+bulk.changes.length+' registros nesta loja. Desmarque os que deseja manter.</p><table><thead><tr><th>Aplicar</th><th>Linha</th><th>Venda atual → nova</th><th>Cadastro atual → novo</th><th>Lucro previsto</th></tr></thead><tbody>'+bulk.changes.map((x,j)=>'<tr><td><input type="checkbox" data-bulk="'+j+'" checked></td><td>'+(x.i+2)+'</td><td>'+esc(x.before[c.sale]??'')+' → '+esc(x.after[c.sale]??'')+'</td><td>'+esc(x.before[c.list]??'')+' → '+esc(x.after[c.list]??'')+'</td><td>'+esc(trial.rows[x.i][c.profit]===null||trial.rows[x.i][c.profit]===undefined?'Pendente':display(trial.rows[x.i][c.profit],money))+'</td></tr>').join('')+'</tbody></table>';
    $('baseBulkApply').disabled=false;
  });
  $('baseBulkApply').onclick=()=>run(()=>{
    context();
    if(rowEdit!==null)throw Error('Aplique ou cancele a edição do anúncio antes de alterar preços.');
    if(!bulk||bulk.owner!==owner||bulk.revision!==editRevision)throw Error('A base mudou. Gere outra prévia.');
    const chosen=[...$('baseBulkResult').querySelectorAll('input[data-bulk]:checked')];
    if(!chosen.length)throw Error('Selecione registros.');
    chosen.forEach(el=>{
      const x=bulk.changes[Number(el.dataset.bulk)];
      table.rows[x.i]=x.after.slice();
    });
    dirty=true;
    editRevision++;
    bulk=null;
    $('baseBulkApply').disabled=true;
    $('baseBulkResult').innerHTML='';
    render();
    status('Preços alterados na base local. Salve para conservar. Nenhuma alteração foi enviada ao marketplace.');
  });
  function renderCosts(){

    const f=table?.finance;
    $('baseFinanceFields').hidden=!f;
    $('baseCostsEmpty').textContent=f?'Custos vinculados aos anúncios pelo SKU interno.':'Importe a aba Anúncios do modelo financeiro para carregar custos e despesas.';
    if(!f){
      $('baseCostTable').innerHTML='';
      return;
    }
    const q=S.norm($('baseCostSearch').value),hits=[];
    f.costs.forEach((r,i)=>{
      if(S.norm(r[0]).includes(q))hits.push(i);
    });
    costPage=Math.min(Math.max(0,costPage),Math.max(0,Math.ceil(hits.length/25)-1));
    $('baseCostPage').textContent=(costPage+1)+' / '+Math.max(1,Math.ceil(hits.length/25))+' · '+hits.length+' registros';
    $('baseCostPrev').disabled=costPage===0;
    $('baseCostNext').disabled=(costPage+1)*25>=hits.length;
    $('baseCostTable').innerHTML=hits.length?'<table><thead><tr><th>SKU interno</th><th>Compra / produção</th><th>Extras</th><th>Custo total</th><th>Ação</th></tr></thead><tbody>'+hits.slice(costPage*25,costPage*25+25).map(i=>{
      const [sku,b,e]=f.costs[i],buy=F.num(b),extra=F.num(e);
      return '<tr><td>'+esc(sku)+'</td>'+[buy,extra,buy===null&&extra===null?null:(buy??0)+(extra??0)].map(n=>'<td class="base-number">'+display(n,money)+'</td>').join('')+'<td><button type="button" class="button button-secondary" data-cost-edit="'+i+'" aria-label="Editar custo de '+esc(sku)+'">Editar</button></td></tr>';
    }).join('')+'</tbody></table>':'<p>Nenhum custo encontrado.</p>';
  }
  function editCost(i){
    context();
    const f=table?.finance;
    if(!f||!Number.isInteger(i)||i< -1||i>=f.costs.length)return;
    if(costEdit!==null&&!confirm('Descartar a edição do custo aberto?'))return;
    costEdit=i;
    const r=f.costs[i]||[];
    ['baseCostSku','baseCostBuy','baseCostExtra'].forEach((id,j)=>$(id).value=String(r[j]??''));
    $('baseCostEditor').hidden=false;
    $('baseCostSku').focus();
  }
  $('baseCostTable').addEventListener('click',e=>{
    if(e.target.dataset.costEdit!==undefined)run(()=>editCost(Number(e.target.dataset.costEdit)));
  });
  $('baseCostAdd').onclick=()=>run(()=>editCost(-1));
  $('baseCostCancel').onclick=()=>{
    costEdit=null;
    $('baseCostEditor').hidden=true;
  };
  $('baseCostApply').onclick=()=>run(()=>{
    context();
    if(costEdit===null)return;
    const f=table.finance,sku=$('baseCostSku').value.trim();
    const values=['baseCostBuy','baseCostExtra'].map(id=>{
      const text=$(id).value.trim(),v=F.num(text);
      if(text&&(v===null||v<0))throw Error('Informe um valor de custo válido.');
      return v;
    });
    if(!sku)throw Error('Informe o SKU interno.');
    if(values.every(v=>v===null))throw Error('Informe pelo menos um custo.');
    if(String(f.costs[costEdit]?.[0]??'').trim()!==sku&&f.costs.some((r,i)=>i!==costEdit&&String(r[0]).trim()===sku))throw Error('Já existe um custo para este SKU.');
    if(costEdit<0)f.costs.push([sku,...values]);
    else f.costs[costEdit]=[sku,...values];
    $('baseCostCancel').onclick();
    change('Custo aplicado. Os anúncios vinculados foram recalculados.');
  });
  $('baseCostSearch').addEventListener('input',()=>{
    costPage=0;
    renderCosts();
  });
  $('baseCostPrev').onclick=()=>{
    costPage--;
    renderCosts();
  };
  $('baseCostNext').onclick=()=>{
    costPage++;
    renderCosts();
  };
  for(let i=0;i<3;i++)$('baseRate'+i).addEventListener('input',()=>{
    rateDirty=true;
  });
  $('baseFinanceCancel').onclick=()=>{
    for(let i=0;i<3;i++)$('baseRate'+i).value=String(+(table.finance.rates[i]*100).toFixed(8)).replace('.',',');
    rateDirty=false;
  };
  $('baseFinanceApply').onclick=()=>run(()=>{
    context();
    if(!table?.finance)return;
    const rates=[0,1,2].map(i=>F.num($('baseRate'+i).value));
    if(rates.some(v=>v===null||v<0||v>100))throw Error('Informe três percentuais entre 0 e 100.');
    if(rates.reduce((a,b)=>a+b,0)>=100)throw Error('A soma das despesas percentuais deve ser menor que 100%.');
    table.finance.rates=rates.map(v=>v/100);
    rateDirty=false;
    change('Despesas aplicadas. Lucro e margem recalculados.');
  });
  function checkPromotionSources(){

    if(promoLoading)throw Error('Aguarde a leitura das planilhas de promoções.');
    if(promoError)throw Error(promoError);
    const {
      id
    }
    =context();
    if(promoOwner&&promoOwner!==id)throw Error('As promoções pertencem a outra loja. Carregue os arquivos novamente.');
  }
  function syncPromotionControls(){

    const stale=skuPreview&&previewPromoRevision!==promoRevision;
    $('storeBaseRead').disabled=promoLoading;
    $('shopeeSkuSave').disabled=saving||promoLoading||!!promoError||!!stale;
    $('shopeePromotionFiles').disabled=$('shopeeNoPromotions').checked;
    $('shopeePreviewStale').hidden=!stale;
  }
  function clearPromotionFiles(){

    promoTicket++;
    promoRevision++;
    if(skuPreview)editRevision++;
    promoBooks=[];
    promoOwner='';
    promoLoading=false;
    promoError='';
    $('shopeePromotionFiles').value='';
    $('shopeeNoPromotions').checked=false;
    $('shopeePromotionStatus').textContent='Sem planilhas de desconto carregadas. Preços já salvos serão mantidos; novos produtos usam o preço de cadastro.';
    syncPromotionControls();
  }
  $('shopeePromotionFiles').addEventListener('change',async e=>{

    const t=++promoTicket;
    promoRevision++;
    if(skuPreview)editRevision++;
    promoBooks=[];
    promoError='';
    promoLoading=true;
    syncPromotionControls();
    try{

      const {
        id,p
      }
      =context();
      if(p.marketplace!=='shopee')throw Error('Selecione uma loja Shopee para carregar promoções.');
      promoOwner=id;
      const files=[...e.target.files];
      if(!files.length){
        clearPromotionFiles();
        return;
      }
      if(files.some(f=>!f.name.toLowerCase().endsWith('.xlsx')))throw Error('Use planilhas de descontos no formato XLSX.');
      if(files.reduce((total,f)=>total+f.size,0)>50*1024*1024)throw Error('Use até 50 MB no conjunto de planilhas de promoções.');
      $('shopeePromotionStatus').textContent='Lendo promoções…';
      const next=await Promise.all(files.map(async f=>{

        const w=X.read(await f.arrayBuffer(),{
          type:'array',raw:true
        });
        for(const n of w.SheetNames)if(w.Sheets[n]['!ref']&&X.utils.decode_range(w.Sheets[n]['!ref']).e.r>200000)throw Error('Use planilhas de promoções com até 200 mil linhas.');
        return {
          w,name:f.name
        };
      }));
      if(t!==promoTicket)return;
      if(context().id!==id)throw Error('A loja mudou. Carregue as promoções novamente.');
      const result=K.lerPromocoesShopee(X,next);
      promoBooks=next;
      $('shopeePromotionStatus').textContent=next.length+' arquivo(s) · '+result.records.size+' variações com desconto · '+next.map(f=>f.name).join(' · ');
      status('Promoções lidas. Clique em Carregar para revisão para conferir os preços de venda.');
    } catch(e){
      if(t!==promoTicket)return;
      promoError=e.message;
      $('shopeePromotionStatus').textContent=promoError;
      status(promoError);
    } finally{
      if(t===promoTicket){
        promoLoading=false;
        syncPromotionControls();
      }

    }

  });
  $('shopeePromotionClear').onclick=()=>{
    if(saving)return;
    clearPromotionFiles();
    status('Seleção de promoções limpa. Clique em Carregar para revisão para atualizar a prévia.');
  };
  $('shopeeNoPromotions').addEventListener('change',()=>run(()=>{

    const checked=$('shopeeNoPromotions').checked;
    clearPromotionFiles();
    $('shopeeNoPromotions').checked=checked;
    promoOwner=context().id;
    if(checked)$('shopeePromotionStatus').textContent='Sem promoções ativas: todos os preços de venda serão iguais ao preço de cadastro após a revisão e o salvamento.';
    syncPromotionControls();
  }));
  function isFinancialModel(){

    const name=$('storeBaseSheet').value;
    return name==='Anúncios'&&!!book.w.Sheets['SKUs e Custos']&&!!book.w.Sheets['Custos - Cliente'];
  }
  function sourceGuide(){

    const mkt=window.AccountProfiles?.current()?.marketplace||'',sh=mkt==='shopee',ml=mkt==='mercado-livre';
    $('shopeePromotionSource').hidden=!sh;
    $('baseSourceGuide').textContent=sh?'Shopee: carregue a planilha de catálogo mass_update_sales (Atualização em massa → Informações de vendas). O cabeçalho é reconhecido automaticamente, incluindo linhas sales_info. Você revisará os SKUs antes de salvar. O modelo financeiro com a aba Anúncios também continua disponível.':ml?'Mercado Livre: carregue a planilha de anúncios (Anuncios-....xlsx, aba Anúncios) para montar ou atualizar a base automaticamente com preços, tarifas e dimensões, ou importe o modelo financeiro com as abas Anúncios, SKUs e Custos e Custos - Cliente.':'Nos modelos da Shopee e do Mercado Livre, use a aba Anúncios. Os custos e despesas vêm do mesmo arquivo.';
  }
  function loadSkuPreview(id){

    const {
      p
    }
    =context(),saved=read()[id];
    if(saved&&saved.clientId!==p.clientId)throw Error('A base salva pertence a outro cliente. Confira a loja selecionada.');
    const preview=K.prepararPreviaShopee(X,book.w,saved?.table||null,{
      sheetName:$('storeBaseSheet').value,filename:book.name,promotions:promoBooks,noPromotions:$('shopeeNoPromotions').checked
    });
    owner=id;
    skuPreview=preview;
    previewPromoRevision=promoRevision;
    skuBaseVersion=JSON.stringify(saved||null);
    table=preview.table;
    dirty=true;
    editRevision++;
    skuPage=0;
    resetView();
    $('shopeeSkuFilter').value='all';
    $('shopeeSkuSearch').value='';
    $('shopeeBaseName').value=saved?.name||'Base de anúncios';
    render();
    status('Prévia pronta. Confira os SKUs e os preços de venda e confirme para salvar nesta loja. Nenhuma alteração foi gravada.');
  }
  function renderSkuPreview(){

    if(!skuPreview)return;
    const summary=K.resumo(skuPreview);
    $('shopeePreviewSource').textContent=table.source;
    $('shopeeSkuCounts').innerHTML=[['Anúncios pai',summary.parents],['Variações',summary.variations],['SKUs existentes mantidos',skuPreview.items.filter(x=>x.status==='Existente'&&!x.edited).length],['SKUs gerados',summary.generated],['Itens para revisão',summary.review]].map(([label,n])=>'<div><span>'+label+'</span><strong>'+n+'</strong></div>').join('');
    $('shopeePreviewNote').textContent=(summary.retained?summary.retained+' variações ausentes deste arquivo foram mantidas na base. ':'')+'Os SKUs existentes são preservados. '+(skuPreview.prices?'Os preços de venda seguem as promoções carregadas; itens sem promoção usam o cadastro. ':'Sem planilhas de promoções, os preços de venda existentes são mantidos. ')+'Itens “Revisar” não tiveram tamanho nem material identificados.';
    const prices=skuPreview.prices;
    $('shopeePriceSummary').textContent=prices?prices.discounted+' variações com preço de promoção · '+prices.regular+' com preço de cadastro · '+prices.changed+' preços alterados. '+(prices.sources.length?'Fontes: '+prices.sources.join(' · '):'Loja informada como sem promoções ativas.'):'Preços: novos produtos usam o cadastro; preços já salvos foram mantidos.';
    const unmatched=prices?.unmatched||[];
    $('shopeePromotionUnmatched').hidden=!unmatched.length;
    $('shopeePromotionUnmatchedTitle').textContent=unmatched.length+' variações das promoções não encontradas na base';
    $('shopeePromotionUnmatchedRows').innerHTML=unmatched.length?'<table><thead><tr><th>Anúncio | variação</th><th>Desconto</th><th>Arquivo</th></tr></thead><tbody>'+unmatched.slice(0,50).map(x=>'<tr><td>'+esc(x.key)+'</td><td>'+esc(display(x.price,money))+'</td><td>'+esc(x.source)+'</td></tr>').join('')+'</tbody></table>'+(unmatched.length>50?'<p>Exibindo os primeiros 50 de '+unmatched.length+' itens.</p>':''):'';
    syncPromotionControls();
    const filter=$('shopeeSkuFilter').value,q=S.norm($('shopeeSkuSearch').value),hits=skuPreview.items.filter(x=>(filter==='all'||x.status===filter)&&(!q||[0,1,2,3,4,5].some(j=>S.norm(table.rows[x.index][j]).includes(q))));
    skuPage=Math.min(Math.max(0,skuPage),Math.max(0,Math.ceil(hits.length/30)-1));
    $('shopeeSkuPage').textContent='Página '+(skuPage+1)+' de '+Math.max(1,Math.ceil(hits.length/30))+' · '+hits.length+' variações';
    $('shopeeSkuPrev').disabled=skuPage===0;
    $('shopeeSkuNext').disabled=(skuPage+1)*30>=hits.length;
    $('shopeeSkuTable').innerHTML=hits.length?'<table><thead><tr><th>Situação</th><th>Produto / anúncio</th><th>Variação / ID</th><th>SKU da Shopee</th><th>SKU Interno</th><th>Cadastro</th><th>Venda</th></tr></thead><tbody>'+hits.slice(skuPage*30,skuPage*30+30).map(x=>{
      const r=table.rows[x.index];
      return '<tr><td><span class="base-sku-badge'+(x.status==='Revisar'?' base-sku-review':'')+'">'+x.status+'</span>'+(x.edited?'<small>Editado em grupo</small>':'')+'</td><td data-product>'+esc(r[2])+'<small>'+esc(r[0])+'</small></td><td>'+esc(r[3])+'<small>'+esc(r[1])+'</small></td><td>'+esc(r[4]??'')+'</td><td><input data-shopee-sku="'+x.index+'" aria-label="SKU Interno da variação '+esc(r[1])+'" value="'+esc(r[5]??'')+'" maxlength="100" autocomplete="off" spellcheck="false"></td><td class="base-number">'+esc(display(r[6],money))+'</td><td class="base-number">'+esc(display(r[7],money))+'<small>'+esc(x.priceOrigin||'Preço mantido')+'</small></td></tr>';
    }).join('')+'</tbody></table>':'<p>Nenhuma variação encontrada.</p>';
  }
  $('shopeeSkuTable').addEventListener('change',e=>{
    const input=e.target;
    if(input.dataset.shopeeSku===undefined)return;
    try{
      context();
      if(saving)throw Error('Aguarde o salvamento.');
      const n=K.editarSku(skuPreview,Number(input.dataset.shopeeSku),input.value);
      editRevision++;
      dirty=true;
      renderSkuPreview();
      status('SKU atualizado em '+n+' variações do mesmo anúncio, tamanho e material. Confirme para salvar.');
    } catch(error){
      input.value=table.rows[Number(input.dataset.shopeeSku)][5]??'';
      status(error.message);
    }

  });
  $('shopeeSkuTable').addEventListener('keydown',e=>{
    if(e.key==='Enter'&&e.target.dataset.shopeeSku!==undefined){
      e.preventDefault();
      e.target.blur();
    }

  });
  for(const id of ['shopeeSkuFilter','shopeeSkuSearch'])$(id).addEventListener(id==='shopeeSkuSearch'?'input':'change',()=>{
    skuPage=0;
    renderSkuPreview();
  });
  $('shopeeBaseName').addEventListener('input',()=>{
    dirty=true;
    editRevision++;
  });
  $('shopeeSkuPrev').onclick=()=>{
    skuPage--;
    renderSkuPreview();
  };
  $('shopeeSkuNext').onclick=()=>{
    skuPage++;
    renderSkuPreview();
  };
  $('shopeeSkuSave').onclick=()=>$('storeBaseSave').onclick();
  $('shopeeSkuCancel').onclick=()=>{
    if(discard())reset();
  };
  window.addEventListener('account-profiles-changed',sourceGuide);
  sourceGuide();
  function reset(){
    ticket++;
    editRevision++;
    skuPreview=null;
    skuBaseVersion=null;
    table=null;
    book=null;
    owner='';
    dirty=false;
    clearPromotionFiles();
    $('storeBaseFile').value='';
    $('storeBaseSheet').replaceChildren();
    resetView();
    render();
    status('Carregue uma planilha ou abra a base salva desta loja.');
  }
  window.addEventListener('account-profiles-changed',()=>{
    const id=window.AccountProfiles?.activeId();
    if(owner&&owner!==id||book&&book.id!==id||promoOwner&&promoOwner!==id)reset();
  });
  window.addEventListener('backup-restored',reset);
  window.addEventListener('seller-deleted',e=>{
    if(e.detail?.storeIds?.includes(owner))reset();
  });
  function integrationContext(){

    const {
      id,p
    }
    =context();
    if(!table)throw Error('Carregue ou abra a base da loja primeiro.');
    if(skuPreview)throw Error('Confirme ou cancele a prévia de SKU antes de importar.');
    if(saving||rowEdit!==null||costEdit!==null||rateDirty)throw Error('Conclua a edição ou o salvamento da base antes de importar.');
    return {
      id,market:p.marketplace,shop:p.account,revision:editRevision
    };
  }
  window.StoreBaseWorkspace={
    pending:()=>dirty||rowEdit!==null||costEdit!==null||rateDirty,
    integrationContext,
    snapshot(){
      return {
        ...integrationContext(),table:structuredClone(table)
      };
    },
    applyImport(expected,next){

      const now=integrationContext();
      if(now.id!==expected.id||now.market!==expected.market||now.revision!==expected.revision)throw Error('A loja ou a base mudou. Gere uma nova prévia.');
      S.validateTable(next);
      const d=S.detect(next.headers);
      for(const r of next.rows)for(const j of [d.product,d.variation,d.sku])if(j>=0)S.id(r[j]);
      table=next;
      change('Importação aplicada. Salve a base para guardar as alterações.');
    }

  };
  reset();
})();

/* === js/ui/marketplace-imports-ui.js === */

;
'use strict';
(function(){

  const $=id=>document.getElementById(id), X=window.XLSX, M=window.MarketplaceImports, B=window.StoreBaseWorkspace;
  const names={
    anuncios:'Atualizar cadastro e incluir anúncios',precos:'Atualizar preços',dimensoes:'Atualizar dimensões',abc:'Atualizar Curva ABC',financeiro:'Gerar demonstrativo financeiro'
  };
  const formats={
    shopee:{
      anuncios:'mass_update_sales',precos:'discount com IDs e preço de desconto',abc:'parentskudetail',financeiro:'parentskudetail original de 30 dias'
    },'mercado-livre':{
      anuncios:'Anuncios com a aba Anúncios',precos:'Anuncios com preço, promoção, envio e tarifa',dimensoes:'Anuncios com as medidas e o peso físico',abc:'Vendas BR',financeiro:'Vendas BR com Total (BRL)'
    }

  };
  const modes=$('baseIntegrationMode'),file=$('baseIntegrationFile'),full=$('baseIntegrationFull'),apply=$('baseIntegrationApply'),download=$('baseIntegrationExport'),review=$('baseIntegrationReview'),out=$('baseIntegrationPreview');
  let current=null,market='',serial=0;
  const status=m=>{
    $('baseIntegrationStatus').textContent=m;
  };
  const reset=()=>{
    serial++;
    current=null;
    apply.disabled=download.disabled=true;
    out.replaceChildren();
    status('');
  };
  function guide(){

    $('baseIntegrationCoverage').hidden=!(market==='shopee'&&modes.value==='precos');
    const f=formats[market]?.[modes.value];
    $('baseIntegrationGuide').textContent=f?'Use a exportação XLSX da loja ativa: '+f+'.':'Disponível para lojas Shopee e Mercado Livre.';
  }
  function sync(){

    try{

      const next=B.integrationContext().market;
      if(next!==market){

        market=next;
        reset();
        file.value='';
        full.checked=false;
        modes.replaceChildren(...Object.keys(formats[market]||{}).map(k=>new Option(names[k],k)));
      }
      review.disabled=!modes.value;
      guide();
    } catch(e){
      review.disabled=true;
      status(e.message);
    }

  }
  function table(title,header,data){

    const node=document.createElement('section'),h=document.createElement('h4');
    h.textContent=title;
    node.append(h);
    const wrap=document.createElement('div');
    wrap.className='table-wrap';
    wrap.tabIndex=0;
    wrap.setAttribute('aria-label',title);
    const grid=document.createElement('table'),theader=grid.createTHead().insertRow();
    header.forEach(v=>{
      const c=document.createElement('th');
      c.scope='col';
      c.textContent=v;
      theader.append(c);
    });
    const body=grid.createTBody();
    for(const row of data.slice(0,50)){
      const tr=body.insertRow();
      header.forEach((_,j)=>{
        tr.insertCell().textContent=String(row[j]??'');
      });
    }
    wrap.append(grid);
    node.append(wrap);
    out.append(node);
  }
  window.addEventListener('base-imports-open',sync);
  for(const event of ['account-profiles-changed','backup-restored','seller-deleted'])window.addEventListener(event,()=>{
    reset();
    market='';
    file.value='';
  });
  modes.onchange=()=>{
    reset();
    full.checked=false;
    guide();
  };
  file.onchange=full.onchange=reset;
  review.onclick=async()=>{

    reset();
    const ticket=serial;
    try{

      const before=B.snapshot(),source=file.files[0],mode=modes.value,fullDiscount=full.checked;
      if(!source||!/\.xlsx$/i.test(source.name)||!source.size||source.size>20*1024*1024)throw Error('Selecione um arquivo XLSX de até 20 MB.');
      status('Lendo planilha…');
      const bytes=await source.arrayBuffer();
      if(ticket!==serial)return;
      const now=B.integrationContext();
      if(before.revision!==now.revision||before.id!==now.id||before.market!==now.market)throw Error('A loja ou a base mudou. Gere uma nova prévia.');
      const w=X.read(bytes,{
        type:'array',cellFormula:true
      }),p=M.plan(X,w,before.table,before.market,mode,{
        fullDiscount,filename:source.name
      });
      current={
        before:{
          id:before.id,market:before.market,shop:before.shop,revision:before.revision
        },p,mode,filename:source.name
      };
      const changed=new Set(p.changes.map(r=>r[0])).size;
      const message=mode==='financeiro'?'Demonstrativo pronto para exportar. Complete as despesas no Excel.':changed+' identificadores com mudanças · '+p.added+' linhas novas.';
      status((before.shop||'Loja ativa')+' · '+message+' '+p.issues.length+' pendências. A prévia mostra até 50 linhas por tabela; o Excel inclui a revisão completa.');
      if(mode==='financeiro'){

        const sh=p.report.kind==='finance-shopee',data=sh?p.report.result.totals:p.report.model.stats;
        const brl=n=>new Intl.NumberFormat('pt-BR',{
          style:'currency',currency:'BRL'
        }).format(n/100);
        table('Resumo do demonstrativo',['Indicador','Valor'],[[sh?'Faturamento pago':'Faturamento bruto',brl(sh?data.total:data.revenue)],[sh?'Receita com dados completos':'Repasse informado no relatório',brl(sh?data.covered:data.repasse)],['Período',p.report.period]]);
      }
      if(p.changes.length)table('Alterações propostas',['Identificador','Campo','Anterior','Proposto'],p.changes);
      if(p.issues.length)table('Pendências',['Identificador','Campo ou motivo','Motivo'],p.issues);
      apply.disabled=!p.baseChanged;
      download.disabled=false;
    } catch(e){
      if(ticket===serial)status(e.message);
    }

  };
  apply.onclick=()=>{

    if(!current||!current.p.baseChanged||apply.disabled)return;
    try{
      B.applyImport(current.before,current.p.table);
      apply.disabled=true;
      current.before.revision=B.integrationContext().revision;
      status('Alterações aplicadas à base local. Clique em “Salvar base nesta loja” para guardar.');
    } catch(e){
      status(e.message);
      apply.disabled=true;
    }

  };
  download.onclick=()=>{

    if(!current)return;
    try{
      const now=B.integrationContext();
      if(now.id!==current.before.id||now.market!==current.before.market||now.revision!==current.before.revision)throw Error('A base ou a loja mudou. Gere nova prévia.');
      X.writeFile(M.workbook(X,current.p,{
        shop:current.before.shop,filename:current.filename
      }),current.mode==='financeiro'?'Demonstrativo_financeiro.xlsx':'Revisao_'+current.mode+'.xlsx');
    } catch(e){
      status(e.message);
    }

  };
})();
