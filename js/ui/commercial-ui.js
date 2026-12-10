/* === js/ui/flash.js === */

;
'use strict';
(function(){

  const F=window.FlashPlanner,X=window.XLSX,$=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  let data=null,promos=[],candidates=[],selected=new Set(),rows=[],revision=0,scope=window.AccountProfiles?.activeId()||'',page=0;
  const fmt=n=>n===null?'':(n/100).toFixed(2),cash=n=>n===null?'—':(n/100).toLocaleString('pt-BR',{
    style:'currency',currency:'BRL'
  });
  function error(e){
    $('flashStatus').textContent=e.message||String(e);
  }
  function check(){
    const p=window.AccountProfiles?.current();
    if(!p||p.marketplace!=='shopee')throw Error('Selecione uma loja Shopee para usar este planejador.');
    if(scope!==AccountProfiles.activeId())throw Error('A loja mudou. Recarregue os arquivos para esta loja.');
  }
  function clear(){
    scope=window.AccountProfiles?.activeId()||'';
    revision++;
    data=null;
    promos=[];
    candidates=[];
    selected.clear();
    rows=[];
    $('flashCandidates').innerHTML='';
    $('flashOffers').innerHTML='';
    $('flashExport').disabled=true;
    $('flashSources').textContent='';
    $('flashReview').hidden=true;
    $('flashStatus').textContent='Arquivos limpos. Carregue dados da loja selecionada.';
    ['flashParents','flashPromotions'].forEach(id=>$(id).value='');
  }
  async function load(file){
    if(file.size>50*1024*1024)throw Error('Use arquivos menores que 50 MB.');
    const w=X.read(await file.arrayBuffer(),{
      type:'array',raw:true
    });
    for(const name of w.SheetNames){
      const ws=w.Sheets[name];
      if(ws['!ref']&&X.utils.decode_range(ws['!ref']).e.r>200000)throw Error('Use planilhas com até 200 mil linhas.');
    }
    return w;
  }
  const matrix=(w,n)=>X.utils.sheet_to_json(w.Sheets[n],{
    header:1,defval:null,raw:true
  });
  function renderCandidates(){
    const recommended=new Map(candidates.map(p=>[p.id,p]));
    const list=[...candidates,...data.products.filter(p=>!recommended.has(p.id))];
    $('flashCandidates').innerHTML='<table><thead><tr><th>Selecionar</th><th>Produto</th><th>Grupo / motivo</th><th>ABC</th><th>Vendas pagas</th><th>Pedidos do produto</th><th>Visitantes</th><th>Conversão</th></tr></thead><tbody>'+list.map(p=>'<tr><td><input type="checkbox" data-flash-product="'+esc(p.id)+'" '+(selected.has(p.id)?'checked':'')+' aria-label="Selecionar '+esc(p.name)+'"></td><td>'+esc(p.name)+'<small>'+esc(p.id)+'</small></td><td>'+esc(p.group||'Seleção manual')+'<small>'+esc(p.reason||'Disponível para substituir uma sugestão')+'</small></td><td>'+esc(p.cls)+'</td><td>'+cash(F.cents(p.revenue))+'</td><td>'+esc(p.orders??'—')+'</td><td>'+esc(p.visits??'—')+'</td><td>'+(p.conversion===null?'—':(p.conversion*100).toFixed(2)+'%')+'</td></tr>').join('')+'</tbody></table>';
    $('flashCount').textContent=selected.size+' de até 20 produtos selecionados · '+candidates.filter(p=>p.group==='Comprovado').length+' comprovados e '+candidates.filter(p=>p.group==='Teste').length+' testes sugeridos.';
  }
  function summary(){
    const included=rows.filter(r=>r.included),bad=included.filter(r=>F.errors(r).length);
    $('flashExport').disabled=!included.length||!!bad.length||!$('flashConfirmed').checked;
    $('flashOfferCount').textContent=selected.size+' produtos · '+rows.length+' variações encontradas · '+included.length+' incluídas · '+bad.length+' incluídas com pendência. As variações sem preço ficam desmarcadas. Você pode preencher os preços ou escolher outro produto.';
  }
  function renderOffers(){
     const filtered=rows.map((r,i)=>({
      r,i
    })).filter(({
      r
    })=>(!$('flashProductFilter').value||r.productId===$('flashProductFilter').value)&&(!$('flashPendingOnly').checked||F.errors(r).length));
    page=Math.max(0,Math.min(page,Math.ceil(filtered.length/50)-1));
    $('flashPage').textContent=(page+1)+' / '+Math.max(1,Math.ceil(filtered.length/50))+' · '+filtered.length+' variações no filtro';
    $('flashPrev').disabled=page===0;
    $('flashNext').disabled=(page+1)*50>=filtered.length;
    $('flashOffers').innerHTML='<table><thead><tr><th>Incluir</th><th>Produto / variação</th><th>Preço de origem</th><th>ID da variação</th><th>Original R$</th><th>Promoção R$</th><th>Oferta R$</th><th>Desconto total %</th><th>Revisão</th></tr></thead><tbody>'+filtered.slice(page*50,page*50+50).map(({
      r,i
    })=>'<tr data-flash-row="'+i+'"><td><input type="checkbox" data-field="included" '+(r.included?'checked':'')+' aria-label="Incluir variação '+esc(r.variation)+'"></td><td>'+esc(r.name)+'<small>'+esc(r.variation||'Sem nome de variação')+' · '+esc(r.productId)+'</small></td><td><select data-field="choice" aria-label="Promoção de origem"><option value="">'+(r.choices.length>1?'Escolha entre preços diferentes':'Preenchimento manual')+'</option>'+r.choices.map((c,j)=>'<option value="'+j+'" '+(r.choiceIndex===j||r.choiceIndex===undefined&&r.choices.length===1&&!r.conflict?'selected':'')+'>'+esc(c.sources.join(' / '))+' · '+cash(c.promo)+'</option>').join('')+'</select></td><td><input data-field="variantId" value="'+esc(r.variantId)+'" inputmode="numeric" aria-label="ID da variação"></td>'+['original','promo','final'].map(k=>'<td><input type="number" min="0.01" step="0.01" data-field="'+k+'" value="'+fmt(r[k])+'" aria-label="'+k+' '+esc(r.variation)+'"></td>').join('')+'<td><input type="number" min="1" max="99.99" step="0.01" data-field="percent" value="'+(r.original>0&&r.final>0?((1-r.final/r.original)*100).toFixed(2):'')+'" aria-label="Desconto total sobre original"></td><td><span data-issues>'+esc(F.errors(r).join('; ')||'Pronta')+'</span>'+(r.conflict?'<label><input type="checkbox" data-field="reviewed" '+(r.reviewed?'checked':'')+'>Revisei ID e preço deste conflito</label>':'')+'</td></tr>').join('')+'</tbody></table>';
    summary();
  }
  function build(){
    page=0;
    $('flashProductFilter').innerHTML='<option value="">Todos os produtos</option>'+data.products.filter(p=>selected.has(p.id)).map(p=>'<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>').join('');
    const map=new Map(candidates.map(p=>[p.id,p]));
    rows=F.offers(data.products.filter(p=>selected.has(p.id)).map(p=>map.get(p.id)||p),data.variants,promos);
    $('flashConfirmed').checked=false;
    renderOffers();
  }
  $('flashLoad').addEventListener('click',async()=>{
    const ticket=++revision;
    try{
      scope=window.AccountProfiles?.activeId()||'';
      check();
      data=null;
      rows=[];
      $('flashReview').hidden=true;
      $('flashExport').disabled=true;
      const pf=$('flashParents').files[0],files=[...$('flashPromotions').files];
      if(!pf)throw Error('Carregue parentskudetail.');
      if(!files.length)throw Error('Carregue uma ou mais planilhas de promoções.');
      $('flashStatus').textContent='Lendo arquivos…';
      const pw=await load(pf);
      if(ticket!==revision)return;
      const name=pw.SheetNames.find(n=>{
        try{
          F.parents(matrix(pw,n));
          return true;
        } catch{
          return false;
        }

      });
      if(!name)throw Error('Nenhuma aba contém os totais e as variações de parentskudetail.');
      const next=F.parents(matrix(pw,name)),prices=[],sources=[];
      for(const file of files){
        const w=await load(file);
        if(ticket!==revision)return;
        const sheet=w.SheetNames.find(n=>F.norm(n)==='produto pago')||w.SheetNames[0];
        prices.push(...F.promotions(matrix(w,sheet),file.name));
        sources.push(file.name+' · '+sheet);
      }
      if(ticket!==revision)return;
      check();
      data=next;
      promos=prices;
      candidates=F.recommend(data.products,Number($('flashMinVisits').value));
      selected=new Set(candidates.map(p=>p.id));
      renderCandidates();
      build();
      $('flashReview').hidden=false;
      $('flashSources').textContent='Base: '+pf.name+' · '+name+'. Promoções: '+sources.join('; ');
      const overlap=prices.some(r=>data.products.some(p=>p.id===r.productId));
      const selectedWithPrice=new Set(rows.filter(r=>r.choices.length).map(r=>r.productId)).size;
      $('flashStatus').textContent=(overlap?'':'Nenhum ID de produto das promoções coincide com a base. Confira se são da mesma loja e se a base está atualizada. ')+'Arquivos lidos. '+selectedWithPrice+' de '+selected.size+' produtos sugeridos têm preço de referência. Confira se todos pertencem à mesma loja. Use preços de uma promoção vigente. Se o arquivo for um modelo de cadastro, confirme se o preço de desconto já está em vigor. '+(candidates.length<20?'A base não atingiu 20 sugestões com o mínimo de visitantes.':'');
    } catch(e){
      error(e);
    }

  });
  $('flashCandidates').addEventListener('change',e=>{
    const id=e.target.dataset.flashProduct;
    if(!id)return;
    try{
      check();
      if(e.target.checked){
        if(selected.size>=20){
          e.target.checked=false;
          throw Error('Limite de 20 produtos. Desmarque outro antes de substituir.');
        }
        selected.add(id);
      } else selected.delete(id);
      renderCandidates();
      build();
    } catch(err){
      error(err);
    }

  });
  $('flashOffers').addEventListener('change',e=>{
    const tr=e.target.closest('[data-flash-row]');
    if(!tr)return;
    const r=rows[Number(tr.dataset.flashRow)],k=e.target.dataset.field;
    if(!r||!k)return;
    try{
      check();
      $('flashConfirmed').checked=false;
      if(k==='included'||k==='reviewed')r[k]=e.target.checked;
      else if(k==='choice'&&e.target.value!==''){
        const c=r.choices[Number(e.target.value)];
        r.choiceIndex=Number(e.target.value);
        r.original=c.original;
        r.promo=c.promo;
        r.final=c.promo-1;
        r.reviewed=false;
        renderOffers();
        return;
      } else if(k==='original'||k==='promo'){
        r[k]=F.cents(e.target.value);
        r.choiceIndex=null;
        r.reviewed=false;
      } else if(k==='final')F.apply(r,'price',e.target.value);
      else if(k==='percent'){
        F.apply(r,'percent',e.target.value);
        tr.querySelector('[data-field="final"]').value=fmt(r.final);
      } else if(k==='variantId'){
        r.variantId=e.target.value.trim();
        r.reviewed=false;
      }
      tr.querySelector('[data-issues]').textContent=F.errors(r).join('; ')||'Pronta';
      if(k!=='percent'){
        const pct=tr.querySelector('[data-field="percent"]');
        pct.value=r.original>0&&r.final>0?((1-r.final/r.original)*100).toFixed(2):'';
      }
      const reviewed=tr.querySelector('[data-field="reviewed"]');
      if(reviewed)reviewed.checked=r.reviewed;
      summary();
    } catch(err){
      error(err);
    }

  });
  $('flashBulk').addEventListener('click',()=>{
    try{
      check();
      for(const r of rows.filter(r=>r.included))F.apply(r,$('flashAdjustment').value,$('flashValue').value);
      $('flashConfirmed').checked=false;
      renderOffers();
    } catch(e){
      error(e);
    }

  });
  $('flashProductFilter').addEventListener('change',()=>{
    page=0;
    renderOffers();
  });
  $('flashPendingOnly').addEventListener('change',()=>{
    page=0;
    renderOffers();
  });
  $('flashPrev').addEventListener('click',()=>{
    page--;
    renderOffers();
  });
  $('flashNext').addEventListener('click',()=>{
    page++;
    renderOffers();
  });
  $('flashConfirmed').addEventListener('change',summary);
  $('flashExport').addEventListener('click',()=>{
    try{
      check();
      if(!$('flashConfirmed').checked)throw Error('Confirme os preços atuais e a loja antes de exportar.');
      X.writeFile(F.workbook(X,rows),'Oferta_Relampago_Shopee.xlsx');
      $('flashStatus').textContent='Arquivo gerado no modelo Shopee: produto, variação e preço final. Ajuste o estoque ao criar a oferta.';
    } catch(e){
      error(e);
    }

  });
  $('flashClear').addEventListener('click',clear);
  ['flashParents','flashPromotions'].forEach(id=>$(id).addEventListener('change',()=>{
    revision++;
    data=null;
    rows=[];
    $('flashReview').hidden=true;
    $('flashExport').disabled=true;
    $('flashCandidates').innerHTML='';
    $('flashSources').textContent='';
    $('flashStatus').textContent='Arquivos alterados. Clique em Analisar e sugerir novamente.';
  }));
  $('flashMinVisits').addEventListener('change',()=>{
    if(!data)return;
    try{
      candidates=F.recommend(data.products,Number($('flashMinVisits').value));
      selected=new Set(candidates.map(p=>p.id));
      renderCandidates();
      build();
    } catch(e){
      error(e);
    }

  });
  window.addEventListener('account-profiles-changed',()=>{
    const next=window.AccountProfiles?.activeId()||'';
    if(data&&scope!==next)clear();
    else scope=next;
  });
  window.addEventListener('backup-restored',clear);
  window.addEventListener('seller-deleted',clear);
  window.FlashOfferWorkspace={
    pending:()=>!!data,reset:clear
  };
})();

/* === js/ui/operations.js === */

;
'use strict';
(function(){

  const O=Operations,X=XLSX,$=id=>document.getElementById(id);
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  const fmt=n=>n===null||n===undefined?'Não disponível':Number(n).toLocaleString('pt-BR',{
    minimumFractionDigits:2,maximumFractionDigits:2
  });
  const cash=n=>n===null||n===undefined?'Não disponível':'R$ '+fmt(n);
  let mode='promotion',promotionMode='batch',files=[null,null],tickets=[0,0],result=null,page=0,revision=0,exporting=false;
  const configs={

    promotion:{
      title:'Planejador de promoções',description:'Importe seus produtos, defina as regras do lote e ajuste cada oferta na revisão.',fields:[['sku','SKU'],['title','Nome do produto (opcional)'],['product','ID do produto (opcional)'],['variationId','ID da variação (opcional)'],['price','Preço atual'],['cost','Custo total por unidade']],params:[['rate','Taxas e despesas sobre a venda (%)',0],['fixed','Tarifa fixa por unidade (R$)',0],['margin','Margem mínima (%)',20],['discount','Desconto planejado (%)',10]]
    },
    costs:{
      title:'Atualizar custos por SKU',description:'Cruze sua base com a tabela de custos. Revise e selecione as alterações antes de aplicar.',fields:[['sku','SKU'],['cost','Custo total por unidade']],params:[]
    },
    profit:{
      title:'Analisar rentabilidade',description:'Confira o lucro estimado dos produtos com faturamento, unidades vendidas e custo por unidade.',fields:[['sku','SKU'],['revenue','Faturamento da linha'],['units','Unidades vendidas'],['cost','Custo por unidade']],params:[['rate','Taxas e despesas sobre a venda (%)',0],['fixed','Tarifa fixa por unidade (R$)',0]]
    },
    stock:{
      title:'Planejar reposição',description:'Estime a cobertura do estoque e a necessidade de compra a partir das vendas do período.',fields:[['sku','SKU'],['units','Unidades vendidas'],['stock','Estoque disponível']],params:[['days','Dias do período de vendas',30],['lead','Prazo de entrega (dias)',7],['safety','Dias de segurança',7]]
    },
    weekly:{
      title:'Preparar resumo semanal',description:'Reúna vendas e publicidade da mesma loja e período para gerar faturamento, investimento, ROAS e TACOS.',fields:[['revenue','Faturamento']],params:[['store','Loja / plataforma',''],['start','Data inicial','','date'],['end','Data final','','date']]
    },
    validate:{
      title:'Validar anúncios',description:'Identifique campos ausentes, títulos fora do limite e preços que precisam de correção.',fields:[['sku','SKU'],['title','Título'],['price','Preço'],['variation','Nome da variação (opcional)']],params:[['min','Título mínimo (caracteres)',80],['max','Título máximo (caracteres)',100]]
    }

  };
  const aliases={
    sku:['sku','codigodoprodutosku','ettitlevariationsku'],cost:['custototal','precodecustototal','custoporunidade'],revenue:['faturamento','receita','vendas','receitatotal'],units:['unidades','unidadesvendidas','quantidade','quantidadevendida'],stock:['estoque','estoquedisponivel','estoquedovendedor'],title:['produto','titulo','nomedoproduto','ettitleproductname'],price:['preco','precoatual','precodevenda','ettitlevariationprice'],product:['iddoproduto','iddeanuncio','iddoanuncio','idproduto','ettitleproductid'],variationId:['iddevariacao','iddavariacao','varianteidentificador','ettitlevariationid'],variation:['nomedavariacao','nomedavariante'],investment:['investimento','gasto','investimentoemads'],adRevenue:['receitaatribuida','vendasads','receitaads']
  };
  const isBatch=()=>mode==='promotion'&&promotionMode==='batch';
  const isQuick=()=>mode==='promotion'&&promotionMode==='quick';
  const fields=i=>mode==='weekly'&&i===1?[['investment','Investimento em Ads'],['adRevenue','Receita atribuída aos Ads']]:configs[mode].fields;
  function stage(n){
    [1,2,3].forEach(i=>{
      if(i===n)$('opStep'+i).setAttribute('aria-current','step');
      else $('opStep'+i).removeAttribute('aria-current');
    });
  }
  function invalidate(){
    window.DashboardSignals?.check('operations:'+mode,null);
    if(mode==='weekly')window.DashboardSignals?.source('weekly',null);
    revision++;
    result=null;
    $('opOutput').hidden=true;
    $('opMessage').textContent='';
    stage(1);
  }
  function header(ws){
    if(SheetCenter.norm(ws.A1?.v)==='ettitleproductid'&&String(ws.A2?.v).toLowerCase()==='sales_info')return 3;
    const range=X.utils.decode_range(ws['!ref']||'A1'),rows=X.utils.sheet_to_json(ws,{
      header:1,range:{
        s:{
          r:0,c:0
        },e:{
          r:Math.min(range.e.r,29),c:Math.min(range.e.c,199)
        }

      },blankrows:true
    });
    let best=0,score=-1;
    rows.forEach((r,i)=>{
      const s=r.filter(v=>Object.values(aliases).flat().includes(SheetCenter.norm(v))).length;
      if(s>score){
        score=s;
        best=i;
      }

    });
    return best+1;
  }
  function table(i){

    const file=files[i];
    if(!file)throw Error('Envie os arquivos necessários.');
    const ws=file.wb.Sheets[$('opSheet'+i).value];
    if(!ws)throw Error('Selecione uma aba válida.');
    const h=Number($('opHeader'+i).value),range=X.utils.decode_range(ws['!ref']||'A1');
    if(!Number.isInteger(h)||h<1||h>100)throw Error('Cabeçalho deve estar entre 1 e 100.');
    if(range.e.r>100000||(range.e.r+1)*(range.e.c+1)>2000000)throw Error('Arquivo excede o limite de 100 mil linhas ou 2 milhões de células.');
    const headers=X.utils.sheet_to_json(ws,{
      header:1,range:{
        s:{
          r:h-1,c:0
        },e:{
          r:h-1,c:range.e.c
        }

      },blankrows:true,defval:null
    })[0]||[];
    while(headers.length&&headers.at(-1)===null)headers.pop();
    const shopee=SheetCenter.norm(ws.A1?.v)==='ettitleproductid'&&String(ws.A2?.v).toLowerCase()==='sales_info',start=shopee&&h<=3?7:h+1,rows=[],lines=[];
    X.utils.sheet_to_json(ws,{
      header:1,range:start-1,blankrows:true,defval:null
    }).forEach((r,j)=>{
      if(r.some(v=>v!==null&&v!=='')){
        rows.push(headers.map((_,c)=>r[c]??null));
        lines.push(start+j);
      }

    });
    const formula=Object.entries(ws).filter(([k,v])=>!k.startsWith('!')&&v.f);
    return {
      headers,rows,lines,formula:formula.length,missing:formula.some(([k,v])=>v.v===undefined||v.v===null)
    };
  }
  function optional(key){
    return key==='variation'||mode==='promotion'&&['title','product','variationId'].includes(key);
  }
  function mappings(i){
    if(!files[i])return;
    try{
      const t=table(i);
      $('opMap'+i).innerHTML=fields(i).map(([key,label])=>{
        const hits=t.headers.map((h,j)=>(aliases[key]||[]).includes(SheetCenter.norm(h))?j:-1).filter(j=>j>=0);
        return `<label>${esc(label)}<select data-op-field="${key}" data-slot="${i}"><option value="-1">${optional(key)?'Não disponível':'Selecione a coluna'}</option>${t.headers.map((h,j)=>`<option value="${j}" ${hits.length===1&&hits[0]===j?'selected':''}>${esc(h||'Coluna '+(j+1))}</option>`).join('')}</select></label>`;
      }).join('');
      $('opSnapshotLabel').hidden=mode!=='costs'||!table(0).formula;
    } catch(e){
      $('opMessage').textContent=e.message;
    }

  }
  function params(){
    return isQuick()?[['price','Preço atual (R$)',100],['cost','Custo total por unidade (R$)',40],...configs[mode].params]:configs[mode].params;
  }
  function setup(){

    invalidate();
    files=[null,null];
    tickets=tickets.map(t=>t+1);
    $('opSnapshot').checked=false;
    $('opSnapshotLabel').hidden=true;
    const c=configs[mode];
    $('opTaskTitle').textContent=c.title;
    $('opDescription').textContent=isQuick()?'Faça uma simulação individual. Para trabalhar com vários produtos, escolha Importar planilha.':c.description;
    document.querySelectorAll('[data-op-mode]').forEach(b=>{
      b.setAttribute('aria-selected',String(b.dataset.opMode===mode));
      b.tabIndex=b.dataset.opMode===mode?0:-1;
    });
    document.querySelectorAll('[data-promo-mode]').forEach(b=>{
      b.setAttribute('aria-selected',String(b.dataset.promoMode===promotionMode));
      b.tabIndex=b.dataset.promoMode===promotionMode?0:-1;
    });
    $('opWorkspace').setAttribute('aria-labelledby','opTab-'+mode);
    $('opPromotionModes').hidden=mode!=='promotion';
    $('opParametersTitle').textContent=isBatch()?'Regras padrão do lote':isQuick()?'Dados da simulação':'Regras da análise';
    $('opParameterHelp').textContent=isBatch()?'Estas regras são aplicadas a todos os produtos. Depois de analisar, você pode ajustar preço, custo, taxas, margem e desconto individualmente. Informe percentuais em pontos: 20 significa 20%.':mode==='costs'?'Somente o custo selecionado será atualizado. SKUs repetidos na tabela de custos ficam pendentes. O mesmo SKU pode existir em anúncios diferentes da base.':mode==='stock'?'Use uma linha por SKU, com vendas consolidadas e estoque disponível. A sugestão considera prazo de entrega + dias de segurança. Não considera sazonalidade nem pedidos em trânsito.':mode==='profit'?'Use faturamento e unidades do mesmo período. Não repita totais de pedidos. O custo e a tarifa fixa são descontados por unidade vendida.':mode==='validate'?'Selecione a coluna de variação apenas se deseja conferir seu preenchimento. SKU repetido em anúncios diferentes pode ser válido.':'';
    $('opNotice').textContent=(['promotion','profit'].includes(mode)?'Confira as taxas aplicáveis ao preço da oferta e inclua impostos e despesas. Taxas por faixa não são ajustadas automaticamente. ':mode==='costs'?'Atualizar custos não recalcula lucros ou preços. ':mode==='weekly'?'As datas identificam o resumo e não filtram os arquivos. Envie dados do mesmo intervalo, sem totais ou subtotais. ':'')+'Exportações contêm valores, sem fórmulas ou outras abas.';
    $('opParameters').innerHTML=params().map(([key,label,value,type])=>`<label>${esc(label)}<input id="opParam_${key}" type="${type||(typeof value==='number'?'number':'text')}" ${typeof value==='number'?'min="0" step="any"':''} value="${esc(value)}"></label>`).join('');
    $('opParameters').hidden=!params().length;
    if(mode==='weekly'){
      const profile=window.AccountProfiles?.current();
      if(profile)$('opParam_store').value=profile.client+' · '+profile.account;
    }
    $('opRun').textContent=mode==='promotion'?'Revisar planejamento':mode==='costs'?'Revisar custos':'Analisar dados';
    const count=isQuick()?0:['costs','weekly'].includes(mode)?2:1;
    $('opSources').innerHTML=Array.from({
      length:count
    },(_,i)=>`<section class="card sc-file-card"><h3>${i===0?(mode==='costs'?'Base atual':mode==='weekly'?'Vendas':'Planilha de produtos'):(mode==='costs'?'Tabela de custos':'Publicidade')}</h3><label class="sc-file-label">Selecionar planilha<input type="file" id="opFile${i}" accept=".xlsx,.xls,.csv,.tsv"></label><p id="opFileStatus${i}" class="sc-file-status" role="status"></p><div id="opConfig${i}" hidden><div class="sc-source-options"><label>Aba<select id="opSheet${i}"></select></label><label>Linha do cabeçalho<input id="opHeader${i}" type="number" min="1" max="100" value="1"></label></div><div id="opMap${i}" class="sc-fields"></div></div></section>`).join('');
    $('opSources').hidden=count===0;
    for(let i=0;i<count;i++){

      $('opFile'+i).onchange=async e=>{
        const ticket=++tickets[i];
        files[i]=null;
        invalidate();
        $('opConfig'+i).hidden=true;
        $('opSnapshot').checked=false;
        const f=e.target.files[0];
        if(!f)return;
        $('opFileStatus'+i).textContent='Lendo…';
        try{
          if(f.size>50*1024*1024)throw Error('Limite de 50 MB por arquivo.');
          const bytes=await f.arrayBuffer();
          if(tickets[i]!==ticket)return;
          const wb=X.read(bytes,{
            type:'array'
          });
          if(!wb.SheetNames.length)throw Error('Nenhuma aba encontrada.');
          files[i]={
            wb,name:f.name
          };
          $('opSheet'+i).innerHTML=wb.SheetNames.map(n=>`<option>${esc(n)}</option>`).join('');
          $('opHeader'+i).value=header(wb.Sheets[wb.SheetNames[0]]);
          $('opConfig'+i).hidden=false;
          window.DashboardSignals?.imported('operations',configs[mode].title);
          $('opFileStatus'+i).textContent=f.name;
          mappings(i);
        } catch(e){
          if(tickets[i]!==ticket)return;
          files[i]=null;
          $('opMessage').textContent=e.message;
          $('opFileStatus'+i).textContent='Arquivo não carregado.';
        }

      };
      $('opSheet'+i).onchange=()=>{
        invalidate();
        $('opHeader'+i).value=header(files[i].wb.Sheets[$('opSheet'+i).value]);
        mappings(i);
      };
      $('opHeader'+i).onchange=()=>{
        invalidate();
        mappings(i);
      };
    }

  }
  function cols(i){
    const c={};
    document.querySelectorAll(`[data-op-field][data-slot="${i}"]`).forEach(s=>{
      c[s.dataset.opField]=Number(s.value);
      if(c[s.dataset.opField]<0&&!optional(s.dataset.opField))throw Error('Associe a coluna '+s.closest('label').firstChild.textContent+'.');
    });
    const indices=Object.values(c).filter(n=>n>=0);
    if(new Set(indices).size!==indices.length)throw Error('Associe uma coluna diferente a cada campo.');
    return c;
  }
  function notifyPortfolioFailure(e){
    $('opMessage').textContent='Resumo gerado. Consolidado não salvo: '+e.message;
  }
  const param=k=>$('opParam_'+k).value;
  const rules=()=>Object.fromEntries(['rate','fixed','margin','discount'].map(k=>[k,param(k)]));
  const promotionHeaders=['Linha de origem','ID do produto','ID da variação','SKU','Produto','Preço atual (R$)','Custo unitário (R$)','Taxas (%)','Tarifa unitária (R$)','Margem mínima (%)','Desconto (%)','Preço promocional (R$)','Preço mínimo (R$)','Desconto máximo (%)','Lucro (R$)','Margem (%)','Situação','Pendência'];
  function promotionRow(item,t){
    const c=item.calculation;
    return [t.lines[item.index],item.product,item.variation,item.sku,item.name,...['price','cost','rate','fixed','margin','discount'].map(k=>O.number(item.values[k])),c?.sale??null,c?.minimum??null,c?.maxDiscount??null,c?.profit??null,c?.margin??null,item.status,item.reason];
  }
  function batchResult(t,c,defaults,overrides={}){
    const items=O.promotionBatch(t.rows,c,defaults,overrides);
    return {
      items,rows:items.map(item=>promotionRow(item,t)),table:t,columns:c,defaults,overrides,headers:promotionHeaders,selected:new Set(items.filter(o=>o.status!=='Pendente').map(o=>o.index))
    };
  }
  function run(){
    invalidate();
    try{

      let headers,rows,base=null,changes=null,issues=[],batch=null,weeklyAttributed=null;
      if(isQuick()){
        const r=O.promotion(...['price','cost','rate','fixed','margin','discount'].map(param));
        headers=['Preço promocional (R$)','Preço mínimo (R$)','Desconto máximo (%)','Lucro (R$)','Margem (%)','Situação'];
        rows=[[r.sale,r.minimum,r.maxDiscount,r.profit,r.margin,r.viable?'Dentro da margem mínima':'Abaixo da margem mínima']];
      } else{
        const a=table(0);
        SheetCenter.validateTable(a);
        if(a.missing)throw Error('Há fórmulas sem resultado salvo. Recalcule e salve no Excel.');
        const c=cols(0);
        if(isBatch()){
          batch=batchResult(a,c,rules());
          headers=batch.headers;
          rows=batch.rows;
        }
        if(mode==='costs'){
          const b=table(1),d=cols(1);
          SheetCenter.validateTable(b);
          if(b.missing)throw Error('Recalcule e salve a tabela de custos antes de enviar.');
          if(a.formula&&!$('opSnapshot').checked)throw Error('Autorize a cópia somente de valores para atualizar custos. O lucro não será recalculado.');
          const r=O.costs(a.rows,b.rows,c.sku,c.cost,d.sku,d.cost);
          base={
            ...a,costColumn:c.cost
          };
          changes=r.changes;
          issues=r.issues.map(r=>[a.lines[r[0]-1],r[1],r[2]]);
          headers=['Linha na base','SKU','Custo anterior','Novo custo'];
          rows=changes.map(o=>[a.lines[o.index],o.sku,o.before,o.after]);
        }
        if(mode==='profit'){
          headers=['Linha','SKU','Lucro estimado (R$)','Margem (%)','Situação'];
          rows=O.profitability(a.rows,c,param('rate'),param('fixed'));
        }
        if(mode==='stock'){
          headers=['Linha','SKU','Cobertura (dias)','Reposição (unidades)','Situação'];
          rows=O.replenish(a.rows,c,param('days'),param('lead'),param('safety'));
        }
        if(mode==='validate'){
          headers=['Linha','SKU','Título','Pendências'];
          rows=O.validate(a.rows,c,param('min'),param('max'));
        }
        if(['profit','stock','validate'].includes(mode))rows.forEach(r=>r[0]=a.lines[r[0]-1]);
        if(mode==='weekly'){
          const b=table(1),d=cols(1);
          SheetCenter.validateTable(b);
          if(b.missing)throw Error('Publicidade contém fórmulas sem resultado salvo.');
          if(!param('store').trim()||!param('start')||!param('end')||param('start')>param('end'))throw Error('Informe loja e um intervalo de datas válido.');
          const sum=(t,col)=>t.rows.reduce((s,r,i)=>{
            const n=O.number(r[col]);
            if(n===null||n<0)throw Error('Valor inválido na linha '+t.lines[i]+'. Remova totais e instruções antes de importar.');
            return s+n;
          },0);
          weeklyAttributed=sum(b,d.adRevenue);
          const w=O.weekly(sum(a,c.revenue),sum(b,d.investment),weeklyAttributed);
          headers=['Loja / plataforma','Início','Fim','Faturamento (R$)','Investimento em Ads (R$)','ROAS','TACOS (%)'];
          rows=[[param('store'),param('start'),param('end'),w.revenue,w.investment,w.roas,w.tacos]];
        }

      }
      result={
        weeklyAttributed,analyzedAt:new Date().toISOString(),headers,rows,base,changes,issues,selected:new Set((changes||[]).map((_,i)=>i)),mode,promotionMode,criteria:params().map(([k,label])=>[label,param(k)]),...batch
      };
      if(mode==='weekly'){
        const r=rows[0];
        try{
          window.ClientResultsStore?.saveWeekly({
            account:r[0],start:r[1],end:r[2],revenue:r[3],spend:r[4],attributed:weeklyAttributed,roas:r[5],tacos:r[6]===null?null:r[6]/100
          });
        } catch(e){
          notifyPortfolioFailure(e);
        }

      }
      page=0;
      $('opSearch').value='';
      $('opFilter').value='all';
      $('opOutput').hidden=false;
      stage(2);
      render();
    } catch(e){
      $('opMessage').textContent=e.message;
    }

  }
  function filtered(){
    const q=$('opSearch').value.toLocaleLowerCase('pt-BR'),filter=$('opFilter').value;
    return result.rows.map((r,i)=>({
      r,i
    })).filter(o=>(!result.items||filter==='all'||result.items[o.i].status===filter)&&o.r.some(v=>String(v??'').toLocaleLowerCase('pt-BR').includes(q)));
  }
  function pill(status){
    return `<span class="op-badge ${status.startsWith('Dentro')?'op-good':status==='Pendente'?'op-pending':'op-low'}">${esc(status)}</span>`;
  }
  function promotionPreview(item){
    const c=item.calculation,i=item.index;
    return `<tr><td><input type="checkbox" data-op-select="${i}" aria-label="Exportar ${esc(item.sku||'linha '+result.table.lines[i])}" ${result.selected.has(i)?'checked':''} ${c?'':'disabled'}></td><td><strong>${esc(item.name||item.sku||'Produto sem SKU')}</strong><small>SKU: ${esc(item.sku||'vazio')} · Linha ${result.table.lines[i]}</small>${item.product?'<small>ID: '+esc(item.product)+(item.variation?' · Variação: '+esc(item.variation):'')+'</small>':''}<small>Preço atual: ${cash(O.number(item.values.price))} · Custo: ${cash(O.number(item.values.cost))}</small></td><td><label class="op-discount">Desconto (%)<input type="number" min="0" max="99.99" step="any" value="${esc(item.values.discount)}" data-op-override="discount" data-op-index="${i}" aria-label="Desconto de ${esc(item.sku)}"></label><details class="op-row-rules" ${result.openIndex===i?'open':''}><summary>Ajustar condições</summary><div class="op-row-fields">${[['price','Preço atual (R$)'],['cost','Custo unitário (R$)'],['rate','Taxas (%)'],['fixed','Tarifa unitária (R$)'],['margin','Margem mínima (%)']].map(([key,label])=>`<label>${label}<input type="number" min="0" step="any" data-op-override="${key}" data-op-index="${i}" value="${esc(item.values[key]??'')}" aria-label="${label} de ${esc(item.sku)}"></label>`).join('')}</div></details></td><td><strong>${cash(c?.sale)}</strong><small>Lucro: ${cash(c?.profit)}</small><small>Margem: ${c?fmt(c.margin)+'%':'Não disponível'}</small><small>Mínimo: ${cash(c?.minimum)}</small><small>Desconto máximo: ${c?fmt(c.maxDiscount)+'%':'Não disponível'}</small></td><td>${pill(item.status)}${item.reason?'<p class="op-row-error">'+esc(item.reason)+'</p>':''}</td></tr>`;
  }
  function publishDashboard(){
    if(!result)return;
    if(result.items)window.DashboardSignals?.check('operations:promotion',{
      at:result.analyzedAt,label:'Planejamento de promoções',panel:'operations',operation:'promotion',entries:[{
        label:'Ofertas abaixo da margem',count:result.items.filter(o=>o.status==='Abaixo da margem').length
      },{
        label:'Produtos com dados pendentes',count:result.items.filter(o=>o.status==='Pendente').length
      }]
    });
    if(mode==='costs')window.DashboardSignals?.check('operations:costs',{
      at:result.analyzedAt,label:'Tabela de custos',panel:'operations',operation:'costs',entries:[{
        label:'Custos ausentes ou inválidos',count:result.issues.length
      }]
    });
    if(mode==='validate')window.DashboardSignals?.check('operations:validate',{
      at:result.analyzedAt,label:'Validação de anúncios',panel:'operations',operation:'validate',entries:[{
        label:'Anúncios para conferir',count:result.rows.length
      }]
    });
    if(mode==='weekly'){
      const r=result.rows[0];
      window.DashboardSignals?.source('weekly',{
        at:result.analyzedAt,label:'Resumo semanal',kind:'weekly',panel:'operations',operation:'weekly',account:r[0],period:r[1]+' a '+r[2],revenue:r[3],spend:r[4],roas:r[5],tacos:r[6]===null?null:r[6]/100
      });
    }

  }
  function render(){
    if(!result)return;
    publishDashboard();
    const batch=!!result.items;
    $('opFilterLabel').hidden=!batch;
    $('opIssueDetails').hidden=!result.issues.length;
    $('opIssues').textContent=result.issues.map(r=>'Linha '+r[0]+' · '+r[1]+': '+r[2]).join('\n');
    const list=filtered();
    page=Math.max(0,Math.min(page,Math.max(0,Math.ceil(list.length/50)-1)));
    const columns=batch?['Exportar','Produto / identificação','Condições da oferta','Resultado estimado','Situação']:result.headers;
    $('opHead').innerHTML='<tr>'+(!batch&&mode==='costs'?'<th>Aplicar</th>':'')+columns.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr>';
    $('opBody').innerHTML=list.slice(page*50,page*50+50).map(({
      r,i
    })=>batch?promotionPreview(result.items[i]):'<tr>'+(mode==='costs'?`<td><input type="checkbox" aria-label="Aplicar custo na linha ${r[0]}" data-op-select="${i}" ${result.selected.has(i)?'checked':''}></td>`:'')+r.map(v=>'<td>'+esc(typeof v==='number'?fmt(v):v??'Não disponível')+'</td>').join('')+'</tr>').join('')||`<tr><td colspan="${columns.length+(mode==='costs'?1:0)}">Nenhum registro nesta visualização.</td></tr>`;
    const counts=batch?[['Produtos',result.items.length],['Dentro da margem',result.items.filter(i=>i.status==='Dentro da margem').length],['Abaixo da margem',result.items.filter(i=>i.status==='Abaixo da margem').length],['Pendentes',result.items.filter(i=>i.status==='Pendente').length]]:[['Registros analisados',result.rows.length],...(mode==='costs'?[['Selecionados',result.selected.size],['Pendências',result.issues.length]]:[])];
    $('opKpis').innerHTML=counts.map(([label,n])=>`<div class="kpi"><small>${esc(label)}</small><strong>${n}</strong></div>`).join('');
    $('opSummary').textContent=batch?'Ajuste as condições de cada produto e escolha quais ofertas deseja exportar.':result.rows.length+' registros no resultado.';
    $('opReviewHelp').textContent=batch?'Alterações individuais são recalculadas ao sair do campo. Produtos sem dados válidos ficam pendentes e não entram na aba Ofertas. Ofertas abaixo da margem são destacadas e podem ser desmarcadas.':mode==='costs'?'Somente os custos marcados serão alterados. O Excel mantém a base inteira e inclui as pendências. Lucros não são recalculados.':'A busca filtra apenas a prévia. O download inclui o resultado completo.';
    $('opSelected').textContent=batch?result.selected.size+' ofertas selecionadas':mode==='costs'?result.selected.size+' alterações selecionadas':'Resultado pronto para exportar';
    $('opExportNote').textContent=batch?'O Excel inclui Ofertas selecionadas, Revisão completa, Pendências e Critérios. A busca e o filtro não alteram a seleção. O arquivo é para planejamento; não publica promoções no marketplace.':'A saída contém somente valores em um novo arquivo. Seus arquivos originais permanecem intactos.';
    $('opPage').textContent=`${list.length} registros · Página ${page+1} de ${Math.max(1,Math.ceil(list.length/50))}`;
    $('opPrev').disabled=page===0;
    $('opNext').disabled=(page+1)*50>=list.length;
    $('opCopy').hidden=mode!=='weekly';
    $('opDownload').disabled=exporting;
  }
  function override(e){
    const key=e.target.dataset.opOverride;
    if(!key||!result?.items)return;
    const index=Number(e.target.dataset.opIndex),value=e.target.value,wasPending=result.items[index].status==='Pendente';
    if(e.target.closest('details'))result.openIndex=index;
    result.overrides[index]={
      ...result.overrides[index],[key]:value
    };
    const next=O.promotionBatch([result.table.rows[index]],result.columns,result.defaults,{
      0:result.overrides[index]
    })[0];
    next.index=index;
    result.items[index]=next;
    result.rows[index]=promotionRow(next,result.table);
    if(next.status==='Pendente')result.selected.delete(index);
    else if(wasPending)result.selected.add(index);
    revision++;
    stage(2);
    render();
  }
  async function download(){
    if(!result||exporting)return;
    const snapshot=result,rev=revision;
    exporting=true;
    $('opDownload').disabled=true;
    try{

      const wb=X.utils.book_new(),append=(name,headers,rows)=>{
        const ws=X.utils.aoa_to_sheet([headers,...rows.map(r=>r.map(safeCellText))]);
        ws['!cols']=headers.map(h=>({
          wch:/Produto|Pendência|Situação/.test(h)?45:23
        }));
        X.utils.book_append_sheet(wb,ws,name);
        return ws;
      };
      if(snapshot.base){
        const rows=snapshot.base.rows.map(r=>[...r]),identifiers=SheetCenter.detect(snapshot.base.headers);
        for(const row of rows)for(const field of ['product','variation','sku']){
          const column=identifiers[field];
          if(column>=0&&row[column]!==null){
            if(field!=='sku'&&typeof row[column]==='number'&&!Number.isSafeInteger(row[column]))throw Error('ID sem precisão segura. Exporte os IDs de origem como texto.');
            row[column]=String(row[column]);
          }

        }
        snapshot.changes.forEach((c,i)=>{
          if(snapshot.selected.has(i))rows[c.index][snapshot.base.costColumn]=c.after;
        });
        append('Base atualizada',snapshot.base.headers,rows);
      }
      if(snapshot.items){
        const offers=snapshot.rows.filter((r,i)=>snapshot.selected.has(i)&&snapshot.items[i].calculation);
        append('Ofertas',snapshot.headers,offers);
        append('Revisão completa',snapshot.headers,snapshot.rows);
        append('Pendências',['Linha de origem','SKU','Motivo'],snapshot.items.filter(o=>o.status==='Pendente').map(o=>[snapshot.table.lines[o.index],o.sku,o.reason]));
        for(const name of ['Ofertas','Revisão completa']){
          const ws=wb.Sheets[name],sheetRows=name==='Ofertas'?offers:snapshot.rows;
          ws['!rowKinds']=Object.fromEntries(sheetRows.map((r,i)=>[i+2,r[16]==='Dentro da margem'?'promoGood':r[16]==='Abaixo da margem'?'promoLow':'promoPending']));
          ws['!autofilter']={
            ref:ws['!ref']
          };
          for(let r=1;r<=(name==='Ofertas'?offers.length:snapshot.rows.length);r++)for(let c=5;c<=15;c++){
            const cell=ws[X.utils.encode_cell({
              r,c
            })];
            if(cell?.t==='n')cell.z='0.00';
          }

        }

      } else append('Resultado',snapshot.headers,snapshot.rows.filter((r,i)=>!snapshot.base||snapshot.selected.has(i)));
      if(snapshot.base)append('Pendências',['Linha na base','SKU','Motivo'],snapshot.issues);
      append('Critérios',['Critério','Valor'],[['Ferramenta',configs[snapshot.mode].title],['Arquivos',files.filter(Boolean).map(f=>f.name).join('; ')],['Formato','Somente valores. Sem recálculo, fórmulas ou outras abas.'],['Taxas','Manuais; tarifas por faixa precisam ser conferidas para o preço de cada oferta.'],...(snapshot.items?[['Seleção',snapshot.selected.size+' ofertas. Pendentes excluídas. Busca e filtro não limitam a exportação.'],['Regras individuais','Condições efetivas de cada produto constam nas abas Ofertas e Revisão completa.'],['Cálculo','Preço arredondado a centavos; preço mínimo arredondado para cima. Lucro = oferta × (1 − taxas/100) − custo − tarifa.']]:[]),...snapshot.criteria]);
      const bytes=await ABCXlsxStyles.serialize(X,JSZip,wb);
      if(rev!==revision||result!==snapshot)throw Error('Configuração alterada. Analise novamente.');
      const url=URL.createObjectURL(new Blob([bytes],{
        type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      })),a=document.createElement('a');
      a.href=url;
      a.download=snapshot.items?'Planejamento_promocoes.xlsx':'Rotinas_'+snapshot.mode+'.xlsx';
      a.click();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
      stage(3);
      $('opMessage').textContent='Planilha exportada. As promoções não são publicadas automaticamente.';
    } catch(e){
      $('opMessage').textContent=e.message;
    } finally{
      exporting=false;
      $('opDownload').disabled=false;
    }

  }
  function selectMode(next){
    window.DashboardSignals?.check('operations:'+mode,null);
    mode=next;
    setup();
  }
  document.querySelectorAll('[data-op-mode]').forEach(b=>{
    b.id='opTab-'+b.dataset.opMode;
    b.onclick=()=>selectMode(b.dataset.opMode);
  });
  document.querySelectorAll('[data-promo-mode]').forEach(b=>{
    b.id='opPromo-'+b.dataset.promoMode;
    b.onclick=()=>{
      promotionMode=b.dataset.promoMode;
      setup();
    };
  });
  function keyboardTabs(host,selector){
    $(host).addEventListener('keydown',e=>{
      if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
      const buttons=[...document.querySelectorAll(selector)],index=buttons.indexOf(document.activeElement);
      if(index<0)return;
      e.preventDefault();
      const next=e.key==='Home'?0:e.key==='End'?buttons.length-1:(index+(e.key==='ArrowRight'?1:buttons.length-1))%buttons.length;
      buttons[next].click();
      buttons[next].focus();
    });
  }
  keyboardTabs('opTabs','[data-op-mode]');
  keyboardTabs('opPromotionModes','[data-promo-mode]');
  $('opParameters').oninput=invalidate;
  $('opSources').addEventListener('change',e=>{
    if(e.target.matches('[data-op-field]'))invalidate();
  });
  $('opSnapshot').onchange=invalidate;
  $('opRun').onclick=run;
  $('opClear').onclick=setup;
  $('opSearch').oninput=()=>{
    page=0;
    render();
  };
  $('opFilter').onchange=()=>{
    page=0;
    render();
  };
  $('opPrev').onclick=()=>{
    page--;
    render();
  };
  $('opNext').onclick=()=>{
    page++;
    render();
  };
  $('opBody').onchange=e=>{
    if(e.target.dataset.opSelect!==undefined){
      revision++;
      const i=Number(e.target.dataset.opSelect);
      e.target.checked?result.selected.add(i):result.selected.delete(i);
      stage(2);
      render();
    } else override(e);
  };
  $('opDownload').onclick=download;
  $('opCopy').onclick=async()=>{
    if(!result)return;
    const r=result.rows[0];
    try{
      await navigator.clipboard.writeText(`${(Date.parse(r[2])-Date.parse(r[1]))/86400000===6?'MÉTRICAS DOS ÚLTIMOS 7 DIAS':'MÉTRICAS DO PERÍODO'} — ${r[1]} a ${r[2]}\n${r[0]}\nFaturamento total: R$ ${fmt(r[3])}\nInvestimento em Ads: R$ ${fmt(r[4])}\nROAS: ${fmt(r[5])}${r[5]===null?'':'x'}\nTACOS: ${fmt(r[6])}${r[6]===null?'':'%'}`);
      $('opMessage').textContent='Resumo copiado.';
    } catch{
      $('opMessage').textContent='Não foi possível copiar. Baixe o Excel.';
    }

  };
  window.addEventListener('backup-restored',setup);
  $('accountSelect').addEventListener('change',setup);
  $('accountClientSelect').addEventListener('change',setup);
  const session=window.WorkspaceSession;
  if(session){
    const before=session.beforeSwitch;
    session.beforeSwitch=()=>{
      if(files.some(Boolean)&&!confirm('Os arquivos de Rotinas comerciais não são salvos ao trocar de loja. Exporte o resultado antes de continuar. Deseja trocar?'))return false;
      return before();
    };
  }
  setup();
})();
