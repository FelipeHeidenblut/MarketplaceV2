/* === js/core/stock-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.StockABC=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){

  'use strict';
  const clean=v=>String(v??'').trim();
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  const norm=v=>clean(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const aliases={
    id:['ITEM_ID','Código do anúncio','ID do Produto','ID do Item','ID do anúncio','MLB do Produto','MLB','et_title_product_id'],name:['TITLE','Nome do Produto','Produto','Título','et_title_product_name'],variationId:['VARIATION_ID','Número da variação','Variante Identificador','ID da Variação','et_title_variation_id'],variation:['VARIATIONS','Variações','Nome','Variação','Nome da Variação','et_title_variation_name'],sku:['SKU','SKU da Variação','et_title_variation_sku'],stock:['Estoque do Vendedor','Estoque disponível','Estoque','Quantidade disponível','et_title_variation_stock']
  };
  function columns(row){
    const headers=row.map(norm);
    return Object.fromEntries(Object.entries(aliases).map(([k,values])=>[k,values.map(norm).map(v=>headers.indexOf(v)).find(i=>i>=0)??-1]));
  }
  function id(value,platform){
    if(typeof value==='number'&&!Number.isSafeInteger(value))return '';
    let s=clean(value);
    if(/\d(?:[.,]\d+)?e[+-]?\d+/i.test(s))return '';
    if(platform==='mercado-livre'){
      const m=s.match(/^(?:MLB\s*[-:]?\s*)?(\d{6,})(?:_\d+)?$/i);
      return m?'MLB'+m[1]:'';
    }
    return /^\d+$/.test(s)?s:'';
  }
  function qty(value){
    if(value===null||value===undefined||clean(value)==='')return null;
    const s=clean(value).replace(/\s/g,'');
    if(!/^\d+(?:[.,]\d+)?$/.test(s))return null;
    const n=Number(s.replace(',','.'));
    return Number.isSafeInteger(n)&&n>=0?n:null;
  }
  function parse(matrix,platform){
    let start=-1,mapping;
    for(let i=0;i<Math.min(25,matrix.length);i++){
      const m=columns(matrix[i]||[]);
      if(platform==='mercado-livre'){
        const deposits=(matrix[i]||[]).map((v,j)=>/^STORE_STOCK_QUANTITY_/.test(clean(v))?j:-1).filter(j=>j>=0);
        if(deposits.length>1)throw new Error('Esta planilha do Mercado Livre contém múltiplos depósitos (STORE_STOCK_QUANTITY_*). Exporte ou mantenha apenas a coluna do depósito desejado.');
        if(deposits.length===1)m.stock=deposits[0];
      }
      if(m.id>=0&&m.stock>=0){
        start=i;
        mapping=m;
        break;
      }

    }
    if(start<0)return null;
    const rows=[],issues=[],warnings=[];
    for(const row of matrix.slice(0,6))for(const cell of row){
      if(typeof cell==='string'&&cell.includes('search_condition')){
        try{
          const search=JSON.parse(cell).search_condition;
          if(search){
            const stock=search.stock_condition;
            warnings.push('A planilha de estoque foi exportada com filtros e pode não conter todo o catálogo.'+(stock?' Faixa selecionada: '+(stock.stock_min??'sem mínimo')+' a '+(stock.stock_max??'sem máximo')+' unidades.':''));
          }

        } catch{}
      }

    }
    const val=(r,k)=>mapping[k]>=0?r[mapping[k]]:null;
    const mlTemplate=platform==='mercado-livre'&&norm(matrix[start][mapping.id])==='item id';
    const parents=new Map(),withVariants=new Set();
    if(mlTemplate){

      warnings.push('Saldo considerado: estoque do depósito do vendedor (Flex). O estoque no Full não está incluído.');
      warnings.push('Este arquivo não contém SKU: o cruzamento disponível é pela curva do anúncio.');
      for(const r of matrix.slice(start+1)){
        const key=id(val(r,'id'),platform);
        if(!key)continue;
        if(clean(val(r,'variationId'))&&clean(val(r,'variationId'))!=='0')withVariants.add(key);
        else if(clean(val(r,'name'))&&clean(val(r,'name'))!=='0')parents.set(key,clean(val(r,'name')));
      }

    }
    let seenValid=false;
    for(let i=start+1;i<matrix.length;i++){
      const r=matrix[i]||[],key=id(val(r,'id'),platform);
      if(!key){
        if(r.some(v=>clean(v))&&(seenValid||i>start+5))issues.push({
          line:i+1,reason:'ID não reconhecido'
        });
        continue;
      }
      seenValid=true;
      if(mlTemplate&&withVariants.has(key)&&(!clean(val(r,'variationId'))||clean(val(r,'variationId'))==='0'))continue;
      const stock=qty(val(r,'stock'));
      if(stock===null){
        issues.push({
          line:i+1,id:key,reason:'Estoque ausente, inválido ou fracionário'
        });
        continue;
      }
      rows.push({
        id:key,variationId:clean(val(r,'variationId')),name:mlTemplate&&(!clean(val(r,'name'))||clean(val(r,'name'))==='0')?(parents.get(key)||'Produto sem título'):clean(val(r,'name')),variation:clean(val(r,'variation'))||'Sem nome de variação',sku:clean(val(r,'sku')),stock,line:i+1
      });
    }
    const counts=new Map();
    rows.forEach(r=>{
      r.key=JSON.stringify([r.id,r.variationId||r.sku||'__listing']);
      counts.set(r.key,(counts.get(r.key)||0)+1);
    });
    const valid=rows.filter(r=>{
      if(counts.get(r.key)>1){
        issues.push({
          line:r.line,id:r.id,reason:'Identificador repetido no estoque: não foi somado nem escolhido um saldo'
        });
        return false;
      }
      return true;
    });
    return {
      rows:valid,issues,warnings
    };
  }
  const classification=v=>{
    const s=norm(v);
    if(['a','curva a','classe a'].includes(s))return 'A';
    if(['b','curva b','classe b'].includes(s))return 'B';
    if(['c','curva c','classe c'].includes(s))return 'C';
    return s==='sem vendas'?'Sem vendas':'Sem correspondência';
  };
  function index(rows,key){
    const map=new Map();
    rows.forEach(r=>{
      const k=key(r);
      if(!k)return;
      map.set(k,map.has(k)?null:r);
    });
    return map;
  }
  function cross(stock,details,platform){
    const ids=index(details.listingRows||[],r=>id(r[0],platform));
    const variants=index(details.variationRows||[],r=>clean(r[2])?JSON.stringify([id(r[0],platform),clean(r[2])]):null);
    return stock.map(r=>{
      const a=ids.get(r.id),v=r.sku?variants.get(JSON.stringify([r.id,r.sku])):null;
      return {
        ...r,listingClass:a?classification(a[7]):'Sem correspondência',variationClass:v?classification(v[7]):'Sem correspondência',units:v?.[4]??null,revenue:v?.[5]??null
      };
    });
  }
  function filter(rows,{
    limit=5,mode='low',curve='all',basis='listingClass',query=''
  }
  ={}){
    if(!Number.isSafeInteger(limit)||limit<0)throw new Error('Informe um limite inteiro maior ou igual a zero.');
    const rank=c=>({
      A:0,B:1,C:2,'Sem vendas':3
    }
    [c]??4),q=norm(query);
    return rows.filter(r=>(mode==='all'||(mode==='zero'?r.stock===0:r.stock<=limit))&&(curve==='all'||r[basis]===curve)&&(!q||norm([r.name,r.variation,r.sku,r.id].join(' ')).includes(q))).sort((a,b)=>rank(a[basis])-rank(b[basis])||a.stock-b.stock||a.name.localeCompare(b.name,'pt-BR'));
  }
  function fromWorkbook(XLSX,book){

    const get=name=>{
      const sheet=book.Sheets[name];
      return sheet?XLSX.utils.sheet_to_json(sheet,{
        header:1,defval:null
      }):[];
    };
    const isTotal=r=>/^TOTAL\s*\(/i.test(clean(r?.[0]));
    const mlListing=get('Curva ABC por Anúncio'),mlVariation=get('Curva ABC MLB e SKU');
    if(mlListing.length||mlVariation.length){

      const mlListExp=['n de anuncio','titulo do anuncio','un vendidas','faturamento','participacao','curva abc'];
      const mlVarExp=['n de anuncio','sku','titulo do anuncio','un vendidas','faturamento','participacao','curva abc'];
      if(mlListing.length&&mlListExp.some((v,i)=>norm(mlListing[0][i])!==v))throw new Error('A aba Curva ABC por Anúncio está em formato diferente do esperado.');
      if(mlVariation.length&&mlVarExp.some((v,i)=>norm(mlVariation[0][i])!==v))throw new Error('A aba Curva ABC MLB e SKU está em formato diferente do esperado.');
      const listingRows=mlListing.slice(1).filter(r=>r.some(v=>clean(v))&&!isTotal(r)).map(r=>[r[0],r[1],r[2],null,null,r[3],r[4],r[5]]);
      const variationRows=mlVariation.slice(1).filter(r=>r.some(v=>clean(v))&&!isTotal(r)).map(r=>[r[0],r[2],clean(r[1])==='(sem SKU)'?null:r[1],null,r[3],r[4],r[5],r[6]]);
      return {
        listingRows,variationRows
      };
    }
    const listing=get('Curva ABC ID'),variation=get('Curva ABC');
    const expected=['id do item','produto','un vendidas','n de vendas','peq','faturamento','participacao','curva abc'];
    if(!listing.length||expected.some((v,i)=>norm(listing[0][i])!==v))throw new Error('Use uma Curva ABC exportada pelo projeto, com a aba Curva ABC ID ou Curva ABC por Anúncio.');
    const vheaders=['id do item','produto','sku da variacao','sku principal'];
    if(variation.length&&vheaders.some((v,i)=>norm(variation[0][i])!==v))throw new Error('A aba de variações está em formato diferente do esperado.');
    return {
      listingRows:listing.slice(1),variationRows:variation.slice(1)
    };
  }
  function workbook(XLSX,rows,platform,basis,notes,issues=[]){
    const wb=XLSX.utils.book_new();
    for(const name of ['Shopee','Mercado Livre']){
      const active=name===(platform==='mercado-livre'?'Mercado Livre':'Shopee');
      const headers=[name==='Shopee'?'ID do Produto':'MLB do Produto','Nome do Produto','Variação','Un. Em Estoque','Curva ABC'];
      const data=active?rows.map(r=>[safeCellText(r.id),safeCellText(r.name),safeCellText(r.variation),r.stock,['A','B','C'].includes(r[basis])?'Curva '+r[basis]:r[basis]]):[];
      const ws=XLSX.utils.aoa_to_sheet([headers,...data]);
      ws['!cols']=[{
        wch:20
      },{
        wch:65
      },{
        wch:30
      },{
        wch:20
      },{
        wch:24
      }];
      if(data.length)ws['!autofilter']={
        ref:ws['!ref']
      };
      XLSX.utils.book_append_sheet(wb,ws,name);
    }
    const check=XLSX.utils.aoa_to_sheet([['Informação','Detalhe'],...notes.map(n=>['Critério',safeCellText(n)]),...issues.map(r=>['Linha '+r.line,safeCellText((r.id?r.id+' — ':'')+r.reason)])]);
    check['!cols']=[{
      wch:22
    },{
      wch:110
    }];
    XLSX.utils.book_append_sheet(wb,check,'Conferência');
    wb.Workbook={
      Views:[{
        activeTab:platform==='mercado-livre'?1:0
      }]
    };
    return wb;
  }
  return {
    parse,cross,filter,fromWorkbook,workbook,classification
  };
});

/* === js/core/ads-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.AdsPlanner=api;
})(globalThis,function(){

  'use strict';
  function centsValid(n){
    return Number.isFinite(n)&&Math.abs(n*100-Math.round(n*100))<1e-6;
  }
  function validate(o){

    if(!centsValid(o.budget)||!centsValid(o.perProduct))throw Error('Use no máximo duas casas decimais nos orçamentos.');
    if(!Number.isFinite(o.budget)||o.budget<=0||o.budget>1e9)throw Error('Informe um teto semanal positivo de até R$ 1 bilhão.');
    if(!Number.isInteger(o.count)||o.count<1)throw Error('Informe uma quantidade inteira de produtos maior que zero.');
    if(!Number.isFinite(o.perProduct)||o.perProduct<=0||o.perProduct>o.budget)throw Error('A verba de teste por produto deve ser positiva e caber no teto semanal.');
    if(!Number.isFinite(o.margin)||o.margin<=0||o.margin>=100)throw Error('Informe uma margem antes de Ads maior que 0% e menor que 100%.');
    if(o.history&&(!Number.isFinite(o.spend)||o.spend<=0||!Number.isFinite(o.attributed)||o.attributed<0))throw Error('Revise gasto e receita atribuída do histórico. O gasto deve ser positivo.');
  }
  function plan(items,o){
    validate(o);
    const candidates=items.filter(r=>r.revenue>0&&['A','B','C'].includes(r.cls));
    const rank=cls=>o.goal==='test'?({
      C:0,B:1,A:2
    }
    [cls]):({
      A:0,B:1,C:2
    }
    [cls]);
    candidates.sort((a,b)=>rank(a.cls)-rank(b.cls)||b.revenue-a.revenue||a.id.localeCompare(b.id));
    const cents=Math.round(o.budget*100),per=Math.round(o.perProduct*100);
    if(per<1)throw Error('A verba por produto deve ser de pelo menos R$ 0,01.');
    const count=Math.min(o.count,Math.floor(cents/per),candidates.length);
    if(!count)throw Error('Nenhum candidato com receita positiva e classe A, B ou C.');
    const selected=candidates.slice(0,count);
    const ids=new Set(selected.map(r=>r.id));
    return {
      rows:candidates.map(r=>({
        ...r,selected:ids.has(r.id),weekly:per/100,reason:o.goal==='test'&&r.cls==='C'?'Teste exploratório: classe C, sem evidência de retorno em Ads.':`Classe ${r.cls} e faturamento no período; vendas não comprovam desempenho em Ads.`
      })),total:count*per/100,count,breakEvenRoas:100/o.margin,breakEvenAcos:o.margin,historyAcos:o.history&&o.attributed>0?o.spend/o.attributed*100:null,historyRoas:o.history?o.attributed/o.spend:null
    };
  }
  function total(rows,budget){
    const selected=rows.filter(r=>r.selected);
    if(!selected.length)throw Error('Selecione ao menos um produto.');
    let cents=0;
    for(const r of selected){
      if(!centsValid(r.weekly)||r.weekly<0.01)throw Error('Revise o orçamento dos produtos selecionados.');
      cents+=Math.round(r.weekly*100);
    }
    if(cents>Math.round(budget*100))throw Error('A distribuição ultrapassa o teto semanal. Reduza os valores ou a quantidade de produtos.');
    return cents/100;
  }
  return {
    plan,total
  };
});

/* === js/core/stores-core.js === */

;
(function(r,f){
  const a=f();
  if(typeof module==='object'&&module.exports)module.exports=a;
  else r.StoreCompare=a;
})(globalThis,function(){

  function skus(X,wb){
    const map=new Map(),sheet=wb.Sheets['Curva ABC'];
    if(!sheet)return map;
    const rows=X.utils.sheet_to_json(sheet,{
      header:1,defval:null
    });
    if(rows[0]?.[0]!=='ID do Item'||rows[0]?.[2]!=='SKU da Variação')return map;
    for(const r of rows.slice(1)){
      const id=String(r[0]??'').trim().toUpperCase(),sku=String(r[2]??'').trim();
      if(!sku||sku==='-')continue;
      if(!map.has(id))map.set(id,new Set());
      map.get(id).add(sku);
    }
    return map;
  }
  function suggest(stores){
    const counts=stores.map(s=>{
      const c=new Map();
      s.rows.forEach(r=>{
        if(r.skus.length===1)c.set(r.skus[0],(c.get(r.skus[0])||0)+1);
      });
      return c;
    });
    stores.forEach((s,i)=>s.rows.forEach(r=>{
      const sku=r.skus.length===1?r.skus[0]:null;
      r.suggestion=sku&&counts[i].get(sku)===1&&counts.filter(c=>c.get(sku)===1).length>=2?'SKU: '+sku:'';
    }));
  }
  function compare(stores){
    const groups=new Map();
    for(let i=0;i<stores.length;i++){
      for(const r of stores[i].rows){
        const key=r.group.trim()?'matched:'+r.group.trim():'unmatched:'+i+':'+r.id;
        if(!groups.has(key))groups.set(key,{
          key,label:r.group.trim()||r.name,matched:!!r.group.trim(),cells:Array(stores.length).fill(null)
        });
        const g=groups.get(key);
        if(g.cells[i])throw Error('A associação “'+g.label+'” contém mais de um anúncio em '+stores[i].name+'. Use códigos diferentes para esses anúncios.');
        g.cells[i]=r;
      }

    }
    return [...groups.values()].map(g=>{
      const present=g.cells.filter(Boolean),a=present.filter(r=>r.cls==='A').length;
      return {
        ...g,present:present.length,a,reading:!g.matched?'Correspondência pendente':present.length===1?'Encontrado em apenas uma loja':a>=2?'Classe A em várias lojas':a===1?'Classe A em uma loja':'Presente em várias lojas'
      };
    }).sort((a,b)=>b.a-a.a||b.present-a.present||a.label.localeCompare(b.label,'pt-BR'));
  }
  function filter(rows,mode,q=''){
    q=q.toLocaleLowerCase('pt-BR');
    return rows.filter(r=>(mode==='all'||mode==='overlap'&&r.a>=2||mode==='different'&&r.a===1&&r.present>1||mode==='single'&&r.present===1&&r.matched||mode==='pending'&&!r.matched)&&(!q||[r.label,...r.cells.filter(Boolean).map(c=>c.name+' '+c.id)].join(' ').toLocaleLowerCase('pt-BR').includes(q)));
  }
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  function workbook(X,rows,stores,meta){
    const headers=['Produto equivalente','Leitura'];
    stores.forEach(s=>headers.push(safeCellText(s.name+' — ID'),safeCellText(s.name+' — Produto'),safeCellText(s.name+' — Classe'),safeCellText(s.name+' — Faturamento'),safeCellText(s.name+' — Unidades'),safeCellText(s.name+' — Participação'),safeCellText(s.name+' — Posição')));
    const data=rows.map(r=>[safeCellText(r.label),safeCellText(r.reading),...r.cells.flatMap(c=>c?[safeCellText(c.id),safeCellText(c.name),c.cls,c.revenue,c.units,c.share,c.rank]:['Não encontrado',null,null,null,null,null,null])]);
    const ws=X.utils.aoa_to_sheet([headers,...data]);
    ws['!cols']=headers.map((_,i)=>({
      wch:i<2?40:(i-2)%7===1?50:23
    }));
    ws['!autofilter']={
      ref:ws['!ref']
    };
    for(let i=0;i<data.length;i++)for(let j=0;j<stores.length;j++){
      for(const [offset,z] of [[3,'"R$" #,##0.00'],[5,'0.00%']]){
        const c=ws[X.utils.encode_cell({
          r:i+1,c:2+j*7+offset
        })];
        if(c?.t==='n')c.z=z;
      }

    }
    const wb=X.utils.book_new();
    X.utils.book_append_sheet(wb,ws,'Comparação de lojas');
    const notes=X.utils.aoa_to_sheet([['Critério','Informação'],...Object.entries(meta).map(([k,v])=>[safeCellText(k),safeCellText(v)]),...stores.map(s=>[safeCellText('Arquivo — '+s.name),safeCellText(s.file)]),['Ausência','Não encontrado não significa venda zero.'],['Correspondência','SKU sugerido ou associação manual confirmada; um anúncio por loja por grupo.'],['Interpretação','Sobreposição de vendas não comprova concorrência entre lojas.'],['Métricas','Classes preservadas; posição e participação calculadas sobre cada arquivo completo.']]);
    notes['!cols']=[{
      wch:32
    },{
      wch:110
    }];
    X.utils.book_append_sheet(wb,notes,'Conferência');
    return wb;
  }
  return {
    skus,suggest,compare,filter,workbook
  };
});
