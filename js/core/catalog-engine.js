/* === js/core/sheets-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.SheetCenter=api;
})(globalThis,function(){

  'use strict';
  const text=v=>v===null||v===undefined?'':String(v).trim();
  const norm=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/%/g,' percentual ').replace(/[^a-z0-9]/g,'');
  const aliases={
    product:['codigodoanuncio','iddeanunciol','iddeanuncio','iddeproduto','ettitleproductid','iddoitem','idproduto','idproduct','productid','itemid','iddoproduto','iddoanuncio','listingid','id'],variation:['numerodavariacao','iddevariacao','varianteidentificador','identificadordavariante','ettitlemodelid','ettitlevariationid','iddavariante','idvariacao','iddavariacao','variationid','modelid','skuid','idmodelo'],sku:['codigodoprodutosku','ettitlevariationsku','ettitlemodelsku','sku','skudavariacao','sellersku','modelsku','skudovendedor','codigosku'],name:['ettitleproductname','produto','nomeproduto','nomedoproduto','productname','itemname','producttitle','nome']
  };
  function detect(headers){
    const result={};
    for(const [field,names] of Object.entries(aliases))result[field]=headers.findIndex(h=>names.includes(norm(h)));
    return result;
  }
  function mapping(base,incoming){
    const detectedA=detect(base),detectedB=detect(incoming);
    return base.map((h,i)=>{
      const candidates=incoming.map((v,j)=>norm(v)===norm(h)?j:-1).filter(j=>j>=0);
      if(candidates.length===1)return candidates[0];
      const field=Object.keys(detectedA).find(f=>detectedA[f]===i);
      if(field)return detectedB[field];
      const variationNames=['nomedavariacao','nomedavariante','variationname','ettitlevariationname'];
      if(variationNames.includes(norm(h))){
        const found=incoming.map((v,j)=>variationNames.includes(norm(v))||norm(v)==='nome'?j:-1).filter(j=>j>=0);
        if(found.length===1)return found[0];
      }
      return -1;
    });
  }
  const equal=(a,b)=>text(a)===text(b);
  function validateTable(t){
    if(!t||!Array.isArray(t.headers)||!t.headers.length||t.headers.some(h=>!text(h)))throw Error('Todas as colunas precisam ter um nome. Ajuste a linha do cabeçalho.');
    const groups=new Map();
    t.headers.forEach((h,i)=>{
      const k=norm(h);
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(i);
    });
    const duplicates=[...groups.values()].filter(g=>g.length>1);
    if(duplicates.length)throw Error('Colunas com nomes repetidos: '+duplicates.map(g=>g.map(i=>'“'+t.headers[i]+'” (coluna '+(i+1)+')').join(' e ')).join('; ')+'. Ajuste a linha do cabeçalho ou os nomes dessas colunas.');
    if(!t.rows.length)throw Error('A aba selecionada não contém registros abaixo do cabeçalho.');
  }
  const value=(t,row,field)=>t.fields[field]>=0?row[t.fields[field]]:null;
  function id(v){
    if(typeof v==='number'&&(!Number.isSafeInteger(v)||v<0))throw Error('ID numérico sem precisão segura. Exporte essa coluna como texto.');
    const s=text(v);
    if(/^[+-]?\d+(?:\.\d+)?e[+-]?\d+$/i.test(s))throw Error('ID em notação científica. Exporte essa coluna como texto.');
    return s;
  }
  function rowKey(t,row,useVariation,keyField='product'){
    const a=id(value(t,row,keyField));
    if(!a)throw Error(keyField==='sku'?'SKU vazio.':'ID do produto vazio.');
    const b=useVariation?id(value(t,row,'variation')):'';
    if(useVariation&&!b)throw Error('ID da variação vazio.');
    return JSON.stringify([a,b]);
  }
  function index(t,useVariation,keyField='product'){
    const groups=new Map(),issues=[];
    t.rows.forEach((row,i)=>{
      try{
        const k=rowKey(t,row,useVariation,keyField);
        if(!groups.has(k))groups.set(k,[]);
        groups.get(k).push(i);
      } catch(e){
        issues.push({
          source:t.source,row:t.lineNumbers?.[i]??((t.offset||1)+i+1),reason:e.message
        });
      }

    });
    const map=new Map(),ambiguous=new Set();
    for(const [k,indices] of groups){
      if(indices.length===1)map.set(k,indices[0]);
      else{
        ambiguous.add(k);
        indices.forEach(i=>issues.push({
          source:t.source,row:t.lineNumbers?.[i]??((t.offset||1)+i+1),reason:'Chave repetida. Registro mantido para conferência, sem associação automática.'
        }));
      }

    }
    return {
      map,ambiguous,issues
    };
  }
  function keys(a,b,keyField='product'){
    for(const t of [a,b]){
      validateTable(t);
      if(!(t.fields[keyField]>=0))throw Error(keyField==='sku'?'Mapeie a coluna SKU nos dois arquivos.':'Mapeie o ID do produto nos dois arquivos.');
    }
    for(const t of [a,b])if(t.fields.product>=0&&t.fields.product===t.fields.variation)throw Error('Use colunas diferentes para o ID do produto e o ID da variação.');
    const useVariation=a.fields.variation>=0||b.fields.variation>=0;
    if(useVariation&&!(a.fields.variation>=0&&b.fields.variation>=0))throw Error('Para cruzar variações com segurança, mapeie o ID da variação nos dois arquivos.');
    return useVariation;
  }
  function configureKeys(a,b,choice='strict',keyField='product'){
    if(choice==='strict')return [a,b,'ID do produto + ID da variação quando disponível'];
    let field=choice;
    if(choice==='auto')field=a.fields.variation>=0&&b.fields.variation>=0?'variation':keyField==='sku'?'none':a.fields.sku>=0&&b.fields.sku>=0?'sku':a.fields.variation<0&&b.fields.variation<0?'none':'variation';
    if(!['variation','sku','none'].includes(field))throw Error('Critério de variação inválido.');
    if(field!=='none'&&!(a.fields[field]>=0&&b.fields[field]>=0))throw Error('Mapeie '+(field==='sku'?'SKU':'ID da variação')+' nos dois arquivos ou escolha outro critério de identificação.');
    return [a,b].map(t=>({
      ...t,originalFields:t.originalFields||t.fields,fields:{
        ...t.fields,variation:field==='none'?-1:t.fields[field]
      }

    })).concat((keyField==='sku'?'SKU':'ID do produto')+(field==='none'?'':field==='sku'?' + SKU':' + ID da variação'));
  }
  function update(base,incoming,options={}){
    let keyLabel;
    [base,incoming,keyLabel]=configureKeys(base,incoming,options.variantKey);
    const useVariation=keys(base,incoming),a=index(base,useVariation),b=index(incoming,useVariation),links=options.links||mapping(base.headers,incoming.headers);
    if(base.hasFormulas&&!options.valuesOnly)throw Error('A base selecionada contém fórmulas. Use uma cópia somente com valores para esta ferramenta.');
    const operations=[],issues=[...a.issues,...b.issues];
    for(const [key,i] of b.map){
      if(a.ambiguous.has(key))continue;
      const row=incoming.rows[i],oldIndex=a.map.get(key),changes=[];
      let next;
      if(oldIndex===undefined){
        next=base.headers.map((_,c)=>links[c]>=0?(row[links[c]]??null):null);
        if(!options.addNew)continue;
        operations.push({
          id:'new:'+i,type:'Novo',key,product:text(value(incoming,row,'product')),variation:text(value(incoming,row,'variation')),name:text(value(incoming,row,'name')),sourceRow:incoming.lineNumbers?.[i]??((incoming.offset||1)+i+1),oldIndex:null,next,incomplete:base.headers.filter((_,c)=>text(next[c])===''),changes:[]
        });
        continue;
      }
      next=[...base.rows[oldIndex]];
      for(let c=0;c<base.headers.length;c++){
        if(links[c]<0||[base.fields.product,base.fields.variation].includes(c))continue;
        const v=row[links[c]],old=next[c];
        if(text(v)===''||equal(old,v)||!options.overwrite&&text(old)!=='')continue;
        changes.push({
          field:base.headers[c],before:old??null,after:v
        });
        next[c]=v;
      }
      if(changes.length)operations.push({
        id:'edit:'+i,type:'Atualizado',key,product:text(value(base,next,'product')),variation:text(value(base,next,'variation')),name:text(value(base,next,'name')),sourceRow:incoming.lineNumbers?.[i]??((incoming.offset||1)+i+1),oldIndex,next,changes
      });
    }
    return {
      mode:'update',base,incoming,keyLabel,operations,issues,total:base.rows.length
    };
  }
  function groupRows(rows,productColumn){
    if(productColumn<0)return rows;
    const groups=new Map();
    rows.forEach((r,i)=>{
      let k;
      try{
        k=id(r[productColumn])||'__missing:'+i;
      } catch{
        k='__unsafe:'+i;
      }
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(r);
    });
    return [...groups.values()].flat();
  }
  function applyUpdate(result,selected){
    const rows=result.base.rows.map(r=>[...r]);
    for(const op of result.operations){
      if(!selected.has(op.id))continue;
      if(op.oldIndex===null)rows.push([...op.next]);
      else rows[op.oldIndex]=[...op.next];
    }
    return groupRows(rows,result.base.fields.product);
  }
  function compare(before,after,options={}){
    let keyLabel;
    const keyField=options.keyField||'product';
    [before,after,keyLabel]=configureKeys(before,after,options.variantKey,keyField);
    const useVariation=keys(before,after,keyField),a=index(before,useVariation,keyField),b=index(after,useVariation,keyField),links=options.links||mapping(before.headers,after.headers),operations=[],issues=[...a.issues,...b.issues];
    for(const key of new Set([...a.map.keys(),...b.map.keys()])){
      if(a.ambiguous.has(key)||b.ambiguous.has(key))continue;
      const i=a.map.get(key),j=b.map.get(key),left=i===undefined?null:before.rows[i],right=j===undefined?null:after.rows[j],t=right?after:before,row=right||left,changes=[];
      if(left&&right)for(let c=0;c<before.headers.length;c++){
        if(links[c]>=0&&!equal(left[c],right[links[c]]))changes.push({
          field:before.headers[c],before:left[c]??null,after:right[links[c]]??null
        });
      }
      const type=!left?'Adicionado':!right?'Removido':changes.length?'Alterado':'Sem alteração';
      operations.push({
        id:'compare:'+operations.length,type,key,product:text(value(t,row,keyField)),variation:text(value(t,row,'variation')),name:text(value(t,row,'name')),changes,before:left,after:right
      });
    }
    const mapped=new Set(links.filter(i=>i>=0));
    return {
      mode:'compare',keyLabel,beforeTable:before,afterTable:after,operations,issues,unmatchedBefore:before.headers.filter((_,i)=>links[i]<0),unmatchedAfter:after.headers.filter((_,i)=>!mapped.has(i))
    };
  }
  const clean=v=>text(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9+._/-]+/g,'-').replace(/^-+|-+$/g,'');
  function audit(table,options={}){
    validateTable(table);
    if(!(table.fields.sku>=0))throw Error('Mapeie a coluna SKU.');
    let pattern;
    try{
      pattern=options.pattern?new RegExp('^(?:'+options.pattern+')$'):null;
    } catch{
      throw Error('O padrão de SKU não é uma expressão válida.');
    }
    if(/[{}]/.test((options.template||'').replace(/\{(?:prefixo|produto|variacao|linha)\}/g,'')))throw Error('Use somente {prefixo}, {produto}, {variacao} e {linha} no modelo de SKU.');
    const skuIndex=table.fields.sku,groups=new Map();
    table.rows.forEach((r,i)=>{
      const s=text(r[skuIndex]);
      if(s){
        const k=s.toUpperCase();
        if(!groups.has(k))groups.set(k,[]);
        groups.get(k).push(i);
      }

    });
    const reserved=new Set(groups.keys()),operations=[];
    table.rows.forEach((row,i)=>{
      const old=text(row[skuIndex]),reasons=[];
      if(!old)reasons.push('SKU vazio');
      if(old&&groups.get(old.toUpperCase()).length>1)reasons.push('SKU repetido');
      if(old&&pattern&&!pattern.test(old))reasons.push('Fora do padrão');
      if(!reasons.length)return;
      const vars={
        prefixo:clean(options.prefix||'SKU'),produto:clean(value(table,row,'product')),variacao:clean(value(table,row,'variation')),linha:String(table.lineNumbers?.[i]??((table.offset||1)+i+1))
      };
      let proposed=(options.template||'{prefixo}-{produto}-{variacao}').replace(/\{(prefixo|produto|variacao|linha)\}/g,(_,k)=>vars[k]);
      proposed=clean(proposed).replace(/-{2,}/g,'-');
      if(!vars.produto&&!vars.variacao)proposed=clean(vars.prefixo+'-L'+vars.linha);
      if(reserved.has(proposed.toUpperCase()))proposed+='-L'+vars.linha;
      while(reserved.has(proposed.toUpperCase()))proposed+='X';
      reserved.add(proposed.toUpperCase());
      operations.push({
        id:'sku:'+i,type:reasons[0],product:text(value(table,row,'product')),variation:text(value(table,row,'variation')),name:text(value(table,row,'name')),rowIndex:i,sourceRow:table.lineNumbers?.[i]??((table.offset||1)+i+1),before:old,proposed,reasons,changes:[]
      });
    });
    return {
      mode:'sku',valuesOnly:!!options.valuesOnly,base:table,operations,issues:[],pattern:options.pattern||''
    };
  }
  function applySkus(result,selected,proposals){
    if(result.base.hasFormulas&&!result.valuesOnly)throw Error('A planilha contém fórmulas. Use uma cópia somente com valores para aplicar os SKUs.');
    const rows=result.base.rows.map(r=>[...r]),p=result.pattern?new RegExp('^(?:'+result.pattern+')$'):null;
    for(const op of result.operations){
      if(!selected.has(op.id))continue;
      const proposal=text(proposals[op.id]??op.proposed);
      if(!proposal)throw Error('Há uma sugestão selecionada com SKU vazio.');
      if(p&&!p.test(proposal))throw Error('A sugestão '+proposal+' não atende ao padrão informado.');
      rows[op.rowIndex][result.base.fields.sku]=proposal;
    }
    const counts=new Map();
    rows.forEach(r=>{
      const key=text(r[result.base.fields.sku]).toUpperCase();
      if(key)counts.set(key,(counts.get(key)||0)+1);
    });
    for(const op of result.operations)if(selected.has(op.id)&&counts.get(text(rows[op.rowIndex][result.base.fields.sku]).toUpperCase())>1)throw Error('Uma sugestão selecionada criaria ou manteria SKU repetido. Revise os códigos.');
    return rows;
  }
  return {
    id,norm,detect,mapping,update,compare,audit,applyUpdate,applySkus,validateTable
  };
});

/* === js/core/base-finance.js === */

;
'use strict';
(function(root){

  const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  function num(v){
    if(v==null||String(v).trim()==='')return null;
    let s=String(v).replace(/R\$|\s/g,'');
    if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
    const n=Number(s);
    return Number.isFinite(n)?n:null;
  }
  function cols(t){
    const h=t.headers.map(norm),get=(...a)=>h.findIndex(x=>a.includes(x));
    return {
      sku:get('sku interno'),sale:get('preco de venda'),list:get('preco de cadastro'),cost:get('preco de custo total'),profit:get('lucro atual'),margin:get('lucro atual (%)'),fee:get('taxa shopee','tarifa de venda'),freight:get('frete','custo de envio')
    };
  }
  function load(X,w,t,name,market){
    const c=cols(t);
    if(name!=='Anúncios'||Object.values(c).some(v=>v<0)||!w.Sheets['SKUs e Custos']||!w.Sheets['Custos - Cliente'])return;
    const sh=norm(t.headers[c.fee])==='taxa shopee';
    if(sh?!/shopee/i.test(market):!/mercado/i.test(market))throw Error('Modelo incompatível com o marketplace desta loja.');
    const a=n=>X.utils.sheet_to_json(w.Sheets[n],{
      header:1,raw:true,defval:null
    }),cfg=a('Custos - Cliente')[1];
    const f={
      market:sh?'shopee':'ml',rates:cfg.slice(1,4).map(v=>num(v)??0),costs:a('SKUs e Custos').slice(1).filter(r=>r[0]!=null).map(r=>[String(r[0]),r[1],r[2]]),feeRules:[],freightRules:[],bands:sh?a('Tabela_Faixas').slice(2).filter(r=>num(r[0])!==null).map(r=>r.slice(0,6)):[]
    };
    t.rows.forEach((r,i)=>{
      for(const [col,key] of [[c.fee,'feeRules'],[c.freight,'freightRules']]){
        const formula=w.Sheets[name][X.utils.encode_cell({
          r:i+1,c:col
        })]?.f;
        if(!formula)continue;
        if(!sh)throw Error('Fórmula de tarifa/envio não reconhecida.');
        if(key==='feeRules'&&!/^IF\(I\d+<80,0\.2,0\.14\)$/i.test(formula))throw Error('Regra de taxa não reconhecida.');
        if(key==='freightRules'&&!/MATCH\(1,Tabela_Taxas\[Peso\],1\)/i.test(formula.replace(/\s/g,'')))throw Error('Regra de frete não reconhecida.');
        f[key].push(i);
      }

    });
    t.finance=f;
    recalc(t);
  }
  function recalc(t){
    if(!t.finance)return [];
    const c=cols(t),f=t.finance,map=new Map(),issues=[],fees=new Set(f.feeRules),freights=new Set(f.freightRules);
    f.costs.forEach(r=>{
      const k=String(r[0]).trim();
      map.set(k,[...(map.get(k)||[]),r]);
    });
    t.rows.forEach((r,i)=>{
      const matches=map.get(String(r[c.sku]??'').trim())||[],cost=matches[0],a=cost?num(cost[1]):null,b=cost?num(cost[2]):null;
      r[c.cost]=matches.length===1&&(a!==null||b!==null)?(a??0)+(b??0):null;
      const p=num(r[c.sale]);
      if(fees.has(i))r[c.fee]=p===null?null:p<80?.2:.14;
      if(freights.has(i)){
        const band=f.bands.filter(x=>num(x[0])<=1).sort((a,b)=>num(a[0])-num(b[0])).pop(),j=p===null?0:[0,80,100,200,500].filter(x=>x<=p).length;
        r[c.freight]=band&&j?num(band[j]):null;
      }
      const fee=num(r[c.fee]),freight=num(r[c.freight]);
      const reason=r[c.cost]===null?(matches.length>1?'SKU com custo duplicado':'Custo não informado'):p===null||p<=0?'Preço inválido':fee===null||fee<0||fee>1?'Taxa inválida':freight===null||freight<0?'Frete não informado':'';
      if(reason){
        r[c.profit]=r[c.margin]=null;
        issues.push({
          row:i+2,reason
        });
      } else{
        r[c.profit]=p*(1-fee-f.rates.reduce((a,b)=>a+b,0))-r[c.cost]-freight;
        r[c.margin]=r[c.profit]/p;
      }

    });
    return issues;
  }
  function preview(t,skus,field,mode,value){
    const c=cols(t),fields=field==='both'?[c.sale,c.list]:[c[field]],keys=new Set(skus.map(s=>s.trim()).filter(Boolean));
    if(c.sku<0||fields.some(x=>x<0))throw Error('Faltam colunas de SKU interno ou preço.');
    if(!keys.size||!Number.isFinite(value))throw Error('Informe SKU interno e valor válidos.');
    const changes=[];
    t.rows.forEach((r,i)=>{
      if(!keys.has(String(r[c.sku]??'').trim()))return;
      const after=r.slice();
      fields.forEach(j=>{
        const old=num(r[j]);
        if(mode!=='fixed'&&old===null)throw Error('Preço inválido na linha '+(i+2));
        const n=mode==='fixed'?value:mode==='percent'?old*(1+value/100):old+value;
        if(!Number.isFinite(n)||n<=0)throw Error('O novo preço deve ser positivo.');
        after[j]=Math.round((n+Number.EPSILON)*100)/100;
      });
      changes.push({
        i,before:r.slice(),after
      });
    });
    if(!changes.length)throw Error('Nenhum SKU correspondente.');
    return changes;
  }
  const CURRENCY_FMT='"R$"#,##0.00';
  const PCT2_FMT='0.00%';
  const PCT1_FMT='0.0%';
  const BASE_GREEN_COLS=new Set(['preco de custo total','lucro atual','lucro atual (%)']);
  const BASE_BLUE_COLS=new Set(['forma de envio','tipo de envio','modalidade de envio','tarifa de venda','taxa shopee','custo de envio','frete']);
  const BASE_CURRENCY_COLS=new Set(['preco de cadastro','preco de venda','preco de custo total','lucro atual','custo de envio','frete','custo de compra/producao','custos extras','custo total']);
  const BASE_PCT2_COLS=new Set(['lucro atual (%)','publicidade','impostos','outras despesas']);
  const BASE_PCT1_COLS=new Set(['tarifa de venda','taxa shopee']);
  const BASE_TEXT_COLS=new Set(['codigo do anuncio','numero do produto','numero da variacao','codigo do produto (sku)','sku interno','id de produto','id de variacao','id do produto','id do anuncio','sku']);
  function styleBaseSheet(X,ws,headers,rows,opts={}){
    const colKinds=headers.map(h=>{
      const k=norm(h);
      if(opts.plainOnly)return 'basePlain';
      if(BASE_GREEN_COLS.has(k))return 'baseGreen';
      if(BASE_BLUE_COLS.has(k))return 'baseBlue';
      return 'basePlain';
    });
    const widths=headers.map((h,j)=>{
      const k=norm(h);
      let max=String(h??'').length+4;
      const limit=Math.min(rows.length,250);
      for(let i=0;i<limit;i++){
        const v=rows[i]?.[j];
        if(v===null||v===undefined||v==='')continue;
        let len=String(v).length;
        if(BASE_CURRENCY_COLS.has(k))len=Math.max(len+5,14);
        else if(BASE_PCT2_COLS.has(k)||BASE_PCT1_COLS.has(k))len=Math.max(len+4,12);
        if(len+3>max)max=len+3;
      }
      if(k==='produto')return {wch:Math.min(54,Math.max(36,max))};
      if(k==='forma de envio')return {wch:Math.min(30,Math.max(24,max))};
      if(k==='sku interno'||k==='nome da variacao')return {wch:Math.min(32,Math.max(20,max))};
      return {wch:Math.min(42,Math.max(15,max))};
    });
    ws['!cols']=widths;
    if(opts.autoFilter&&ws['!ref']&&rows.length)ws['!autofilter']={ref:ws['!ref']};
    headers.forEach((h,j)=>{
      const k=norm(h);
      const isCurrency=opts.forceCurrencyCols?.has(j)||BASE_CURRENCY_COLS.has(k);
      const isPct2=BASE_PCT2_COLS.has(k);
      const isPct1=BASE_PCT1_COLS.has(k);
      const isText=BASE_TEXT_COLS.has(k);
      for(let i=0;i<rows.length;i++){
        const addr=X.utils.encode_cell({r:i+1,c:j});
        const cell=ws[addr];
        if(!cell)continue;
        if(isText&&cell.v!==null&&cell.v!==undefined&&cell.v!==''){
          cell.t='s';
          cell.v=String(cell.v);
          cell.z='@';
        } else if(isCurrency&&(cell.t==='n'||cell.f)){
          cell.z=CURRENCY_FMT;
        } else if(isPct2&&(cell.t==='n'||cell.f)){
          cell.z=PCT2_FMT;
        } else if(isPct1&&(cell.t==='n'||cell.f)){
          cell.z=PCT1_FMT;
        }
      }
    });
    ws['!baseStyle']={colKinds};
    return ws;
  }
  function workbook(X,t){
    recalc(t);
    const w=X.utils.book_new(),s=X.utils.aoa_to_sheet([t.headers,...t.rows.map(r=>r.map(safeCellText))]);
    X.utils.book_append_sheet(w,s,t.finance?'Anúncios':'Base');
    if(!t.finance){
      styleBaseSheet(X,s,t.headers,t.rows,{autoFilter:true});
      return w;
    }
    const f=t.finance,c=cols(t);
    const cfgHeaders=['Publicidade','Impostos','Outras despesas'];
    const cfgSheet=X.utils.aoa_to_sheet([cfgHeaders,f.rates]);
    X.utils.book_append_sheet(w,cfgSheet,'Configuração');
    const costHeaders=['SKU','Custo de Compra/Produção','Custos Extras','Custo Total'];
    const costRows=f.costs.map(r=>[safeCellText(r[0]),num(r[1]),num(r[2])]);
    X.utils.book_append_sheet(w,X.utils.aoa_to_sheet([['SKU','Custo de Compra/Produção','Custos Extras'],...costRows]),'SKUs e Custos');
    const cs=w.Sheets['SKUs e Custos'];
    cs.D1={
      t:'s',v:'Custo Total'
    };
    f.costs.forEach((r,i)=>{
      const n=i+2,a=num(r[1]),b=num(r[2]),fStr=`IF(COUNT(B${n}:C${n})>0,SUM(B${n}:C${n}),"")`;
      cs['D'+n]=a===null&&b===null?{
        t:'s',v:'',f:fStr
      }:{
        t:'n',v:(a??0)+(b??0),f:fStr
      };
    });
    cs['!ref']='A1:D'+Math.max(2,f.costs.length+1);
    if(f.market==='shopee'){
      const bandHeaders=['Peso',0,80,100,200,500];
      const bs=X.utils.aoa_to_sheet([bandHeaders,...f.bands]);
      X.utils.book_append_sheet(w,bs,'Tabela_Faixas');
      styleBaseSheet(X,bs,bandHeaders,f.bands,{plainOnly:true,forceCurrencyCols:new Set([1,2,3,4,5])});
    }
    // Cost is resolved and validated by SKU before export. Profit formulas remain editable in Excel.
    t.rows.forEach((r,i)=>{
      const n=i+2,ref=j=>X.utils.encode_col(j)+n,set=(j,formula)=>{
        const v=num(r[j]);
        s[ref(j)]=v===null?{
          t:'s',v:'',f:formula
        }:{
          t:'n',v,f:formula
        };
      };
      const end=Math.max(2,f.costs.length+1),range="'SKUs e Custos'!$A$2:$A$"+end;
      set(c.cost,`IFERROR(IF(SUMPRODUCT(--(${range}=${ref(c.sku)}))=1,IF(ISNUMBER(INDEX('SKUs e Custos'!$D$2:$D$${end},MATCH(TRUE,INDEX(${range}=${ref(c.sku)},0),0))),INDEX('SKUs e Custos'!$D$2:$D$${end},MATCH(TRUE,INDEX(${range}=${ref(c.sku)},0),0)),""),""),"")`);
      if(f.freightRules.includes(i)&&f.bands.length)set(c.freight,`IFERROR(INDEX(Tabela_Faixas!$B$2:$F$${f.bands.length+1},MATCH(1,Tabela_Faixas!$A$2:$A$${f.bands.length+1},1),MATCH(${ref(c.sale)},Tabela_Faixas!$B$1:$F$1,1)),"")`);
      if(f.feeRules.includes(i))set(c.fee,`IF(${ref(c.sale)}<80,0.2,0.14)`);
      {
        set(c.profit,`IF(AND(ISNUMBER(${ref(c.cost)}),ISNUMBER(${ref(c.freight)}),ISNUMBER(${ref(c.fee)}),${ref(c.sale)}>0),${ref(c.sale)}*(1-${ref(c.fee)}-SUM('Configuração'!$A$2:$C$2))-${ref(c.cost)}-${ref(c.freight)},"")`);
        set(c.margin,`IFERROR(IF(ISNUMBER(${ref(c.profit)}),${ref(c.profit)}/${ref(c.sale)},""),"")`);
      }

    });
    styleBaseSheet(X,s,t.headers,t.rows,{autoFilter:true});
    styleBaseSheet(X,cfgSheet,cfgHeaders,[f.rates],{plainOnly:true});
    styleBaseSheet(X,cs,costHeaders,costRows,{plainOnly:true,autoFilter:true});
    return w;
  }
  const api={
    num,cols,load,recalc,preview,workbook
  };
  root.BaseFinance=api;
  if(typeof module!=='undefined')module.exports=api;
})(typeof window!=='undefined'?window:globalThis);

/* === js/core/marketplace-imports-core.js === */

;
'use strict';
(function(root){

  /* Pure import and reconciliation functions adapted from the supplied spreadsheet scripts. */
  const ABC_CFG={
    a:0.8,b:0.95
  }, ML_CONFIG={
    INCLUIR_INATIVOS:true
  };
  function msNome(v) {
     return String(v == null ? '' : v).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
  }
  function msCol(h, names, optional) {

    const matches = h.map((x,i) => names.some(n => msNome(n) === msNome(x)) ? i : -1).filter(i => i >= 0);
    if (matches.length === 0 && optional) return -1;
    if (matches.length !== 1) throw Error('Cabeçalho ausente ou ambíguo: ' + names.join(' / '));
    return matches[0];
  }
  function msId(v) {

    if (typeof v === 'number' && (!Number.isSafeInteger(v) || v < 0)) throw Error('ID numérico sem precisão. Reimporte o ID como texto a partir da fonte original.');
    const s = String(v == null ? '' : v).trim().replace(/\.0+$/, '');
    if (!/^\d+$/.test(s)) throw Error('ID ausente ou inválido: ' + s);
    return s.replace(/^0+(?=\d)/, '');
  }
  function msPreco(v) {

    if (typeof v === 'number') {

      if (Number.isFinite(v) && v > 0 && Math.abs(v * 100 - Math.round(v * 100)) < 0.00001) return v;
      throw Error('Preço inválido: ' + v);
    }
    let s = String(v == null ? '' : v).trim().replace(/^R\$\s*/,'').replace(/\s/g,'');
    if(s.includes(',')) s = s.replace(/\./g,'').replace(',','.');
    if(!/^\d+(\.\d{1,2})?$/.test(s) || Number(s) <= 0) throw Error('Preço inválido: ' + v);
    return Number(s);
  }
  function msLerFonte(rows) {

    let header = -1, cols;
    for(let i=0;i<Math.min(10,rows.length);i++) {

      const h=rows[i];
      if(h.some(x => msNome(x)==='et_title_product_id')) {

        cols = {
          id:msCol(h,['et_title_product_id']),variacao:msCol(h,['et_title_variation_id']),
          titulo:msCol(h,['et_title_product_name']),nome:msCol(h,['et_title_variation_name']),
          preco:msCol(h,['et_title_variation_price']),sku:msCol(h,['et_title_variation_sku'],true)
        };
        header=i;
        break;
      }
      if(h.some(x=>msNome(x)==='id do produto') && h.some(x=>msNome(x)==='variante identificador')) {

        cols={
          id:msCol(h,['ID do Produto']),variacao:msCol(h,['Variante Identificador']),
          titulo:msCol(h,['Nome do Produto']),nome:msCol(h,['Nome']),preco:msCol(h,['Preço']),sku:msCol(h,['SKU'],true)
        };
        header=i;
        break;
      }

    }
    if(header<0) throw Error('Formato mass_update_sales não reconhecido.');
    const map=new Map();
    let started=false;
    for(let i=header+1;i<rows.length;i++) {

      const r=rows[i], raw=r[cols.id];
      if(r.every(x=>x===''||x==null))continue;
      if(!started && !/^\d+(\.0+)?$/.test(String(raw == null ? '' : raw).trim()))continue;
      started=true;
      try {

        const id=msId(raw), variacao=msId(r[cols.variacao]);
        const titulo=String(r[cols.titulo] == null ? '' : r[cols.titulo]).trim();
        if(!titulo)throw Error('Título vazio.');
        const record={
          id,variacao,titulo,nome:String(r[cols.nome] == null ? '' : r[cols.nome]).trim(),
          preco:msPreco(r[cols.preco]),sku:cols.sku<0?'':String(r[cols.sku] == null ? '' : r[cols.sku]).trim()
        };
        const key=id+'|'+variacao;
        if(map.has(key) && JSON.stringify(map.get(key))!==JSON.stringify(record))throw Error('Chave repetida com dados conflitantes: '+key);
        map.set(key,record);
      } catch(e){
        throw Error('Fonte, linha '+(i+1)+': '+e.message);
      }

    }
    if(!map.size)throw Error('Arquivo sem anúncios válidos.');
    return map;
  }
  function msDestino(h) {

    return {
      id:msCol(h,['ID de Anúncio']),variacao:msCol(h,['ID de Variação']),
      titulo:msCol(h,['Produto']),nome:msCol(h,['Nome da Variação']),preco:msCol(h,['Preço de Cadastro']),
      sku:msCol(h,['Código do Produto (SKU)'],true)
    };
  }
  function msPlanejar(rows, formulas, source) {

    const cols=msDestino(rows[0]), existing=new Map(), products=new Set(), edits=[], inserts=[];
    for(let i=1;i<rows.length;i++) {

      const r=rows[i];
      if((r[cols.id]===''||r[cols.id]==null)&&(r[cols.variacao]===''||r[cols.variacao]==null))continue;
      const key=msId(r[cols.id])+'|'+msId(r[cols.variacao]);
      if(existing.has(key))throw Error('Chave duplicada na base: '+key);
      existing.set(key,i);
      products.add(msId(r[cols.id]));
    }
    let matched=0, same=0, newProducts=new Set(), newVariations=0;
    source.forEach((s,key)=>{

      const fields=[['titulo',s.titulo],['nome',s.nome],['preco',s.preco]];
      // SKU vazio na fonte não apaga o SKU existente.
       if(cols.sku>=0 && s.sku!=='')fields.push(['sku',s.sku]);
      if(existing.has(key)) {

        matched++;
        const row=existing.get(key);
        let changed=false;
        fields.forEach(([field,value])=>{

          const col=cols[field],old=rows[row][col];
          const equal=field==='preco'?typeof old==='number'&&Math.round(old*100)===Math.round(value*100):String(old==null?'':old)===value;
          if(equal)return;
          if(formulas[row]&&formulas[row][col])throw Error('Fórmula no campo de cadastro, linha '+(row+1)+', coluna '+rows[0][col]+'.');
          edits.push({
            row,col,value,old:old==null?'':old,key,field:rows[0][col]
          });
          changed=true;
        });
        if(!changed)same++;
      } else {

        inserts.push({
          key,record:s
        });
        if(products.has(s.id))newVariations++;
        else newProducts.add(s.id);
      }

    });
    return {
      cols,existing,edits,inserts,matched,same,newProducts:newProducts.size,newVariations
    };
  }
  function normalizarIdShopee(v) {

    if (typeof v === 'number') {

      if (!Number.isSafeInteger(v) || v < 0) throw new Error('ID numérico inválido.');
      return String(v);
    }
    const s = String(v == null ? '' : v).trim().replace(/\.0+$/, '');
    if (!/^\d+$/.test(s)) throw new Error('ID ausente ou inválido: ' + s);
    return s.replace(/^0+(?=\d)/, '');
  }
  function precoShopee(v) {

    if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? v : null;
    let s = String(v == null ? '' : v).trim().replace(/^R\$\s*/, '').replace(/\s/g, '');
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
    const n = Number(s);
    return Number.isFinite(n) && n > 0 ? n : null;
  }
  function colunaShopee(headers, name) {

    const found = headers.map((v, i) => String(v).trim() === name ? i : -1).filter(i => i >= 0);
    if (found.length !== 1) throw new Error('Cabeçalho ausente ou duplicado: ' + name);
    return found[0];
  }
  function mapaDiscountShopee(rows) {

    const h = rows[0] || [];
    const a = colunaShopee(h, 'ID do produto'), b = colunaShopee(h, 'ID de variação');
    const p = colunaShopee(h, 'Preço de desconto');
    const map = new Map(), issues = [], present = new Set();
    rows.slice(1).forEach((r, i) => {

      if (r.every(v => v === '' || v == null)) return;
      let key;
      try {
         key = normalizarIdShopee(r[a]) + '|' + normalizarIdShopee(r[b]);
      } catch (e) {
         throw new Error('Discount, linha ' + (i + 2) + ': ' + e.message);
      }
      present.add(key);
      const price = precoShopee(r[p]);
      if (price === null) {
         issues.push([key, 'Preço inválido, linha ' + (i + 2)]);
        return;
      }
      const cents = Math.round(price * 100);
      if (map.has(key) && map.get(key) !== cents) throw new Error('Preços conflitantes para ' + key + '. Nenhum preço foi alterado.');
      map.set(key, cents);
    });
    if (!map.size) throw new Error('Nenhum preço válido no arquivo.');
    return {
      map, issues, present
    };
  }
  function abcNorm(v){
    return String(v==null?'':v).trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ');
  }
  function abcCol(h,name){
    const a=h.map((v,i)=>abcNorm(v)===abcNorm(name)?i:-1).filter(i=>i>=0);
    if(a.length!==1)throw Error('Cabeçalho ausente ou duplicado: '+name);
    return a[0];
  }
  function abcId(v){
    if(typeof v==='number'&&!Number.isSafeInteger(v))throw Error('ID numérico sem precisão; restaure como texto a partir da fonte.');
    const s=String(v==null?'':v).trim().replace(/\.0+$/,'');
    if(!/^\d+$/.test(s))throw Error('ID inválido: '+s);
    return s.replace(/^0+(?=\d)/,'');
  }
  function abcNum(v){

    if(v==null||String(v).trim()===''||String(v).trim()==='-')return null;
    if(typeof v==='number'){
      if(!Number.isFinite(v)||v<0)throw Error('Valor inválido: '+v);
      return v;
    }
    let s=String(v).trim(),pct=s.endsWith('%');
    s=s.replace(/%$/,'').replace(/\s/g,'');
    // Exportação Shopee pt-BR: ponto separa milhares, vírgula separa decimais.
     if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
    else if(/^\d{1,3}(\.\d{3})+$/.test(s))s=s.replace(/\./g,'');
    if(!/^\d+(\.\d+)?$/.test(s))throw Error('Valor não reconhecido: '+v);
    return Number(s)/(pct?100:1);
  }
  function abcPeriodo(name){

    const m=name.match(/parentskudetail\.(\d{8})_(\d{8})/i);
    if(!m)throw Error('Mantenha o nome original parentskudetail.YYYYMMDD_YYYYMMDD.xlsx.');
    const date=s=>{
      const d=new Date(Date.UTC(+s.slice(0,4),+s.slice(4,6)-1,+s.slice(6,8)));
      if(d.toISOString().slice(0,10).replace(/-/g,'')!==s)throw Error('Data inválida no nome.');
      return d;
    };
    const days=(date(m[2])-date(m[1]))/86400000+1;
    if(days!==30)throw Error('O período do nome tem '+days+' dias. Use um relatório de 30 dias.');
    const fmt=s=>s.slice(6,8)+'/'+s.slice(4,6)+'/'+s.slice(0,4);
    return fmt(m[1])+' a '+fmt(m[2]);
  }
  function abcLer(rows){

    const h=rows[0],ix={};
    const names={
      id:'ID do Item',variacao:'ID da Variação',titulo:'Produto',status:'Status Atual do Item',receita:'Vendas (Pedido pago) (BRL)',realizado:'Vendas (Pedido realizado) (BRL)',unidades:'Unidades (Pedido pago)',pedidos:'Produto Pago',impressoes:'Impressão do Produto',cliques:'Cliques Por Produto',ctr:'CTR',visitantes:'Visitantes do Produto (Visita)',conversao:'Taxa de conversão (Pedido pago)',carrinho:'Visitantes do Produto (Adicionar ao Carrinho)',taxaCarrinho:'Taxa de Conversão (adicionar ao carrinho)',rejeicao:'Taxa de Rejeição do Produto',ticket:'Vendas por Pedido (Pedido Pago) (BRL)'
    };
    Object.entries(names).forEach(([k,v])=>ix[k]=abcCol(h,v));
    const map=new Map();
    rows.slice(1).forEach((r,i)=>{

      if(r.every(v=>v==null||v===''))return;
      const variant=String(r[ix.variacao]==null?'':r[ix.variacao]).trim();
      if(variant!==''&&variant!=='-')return;
      // Só o consolidado do anúncio.
       try{

        const id=abcId(r[ix.id]);
        if(map.has(id))throw Error('Total do anúncio duplicado: '+id);
        const p={
          id,titulo:String(r[ix.titulo]||''),status:String(r[ix.status]||'')
        };
        Object.keys(names).filter(k=>!['id','variacao','titulo','status'].includes(k)).forEach(k=>p[k]=abcNum(r[ix[k]]));
        if(p.receita===null)throw Error('Faturamento pago ausente; não pode ser tratado como zero.');
        p.centavos=Math.round(p.receita*100);
        map.set(id,p);
      } catch(e){
        throw Error('Linha '+(i+2)+': '+e.message);
      }

    });
    if(!map.size)throw Error('Nenhum total de anúncio encontrado.');
    return [...map.values()];
  }
  function abcClassificar(products){

    const sorted=products.map(p=>({
      ...p
    })).sort((a,b)=>b.centavos-a.centavos||a.id.localeCompare(b.id));
    const total=sorted.reduce((s,p)=>s+p.centavos,0);
    let acc=0,i=0;
    while(i<sorted.length){
      let j=i;
      while(j<sorted.length&&sorted[j].centavos===sorted[i].centavos)j++;
      const curva=sorted[i].centavos===0?'Sem venda':acc<total*ABC_CFG.a?'Curva A':acc<total*ABC_CFG.b?'Curva B':'Curva C';
      for(let k=i;k<j;k++){
        const p=sorted[k];
        acc+=p.centavos;
        p.curva=curva;
        p.participacao=total?p.centavos/total:0;
        p.acumulado=total?acc/total:0;
      }
      i=j;
    }
    return {
      products:sorted,total:total/100
    };
  }
  function abcPlano(rows,formulas,products){

    const idCol=abcCol(rows[0],'ID de Anúncio'),col=abcCol(rows[0],'Curva ABC'),map=new Map(products.map(p=>[p.id,p]));
    const edits=[],missing=new Set(),found=new Set();
    rows.slice(1).forEach((r,i)=>{
      if(r[idCol]==null||r[idCol]==='')return;
      const id=abcId(r[idCol]),p=map.get(id),value=p?p.curva:'Sem venda';
      if(p)found.add(id);
      else missing.add(id);
      if(String(r[col]||'')!==value){
        if(formulas[i+1]&&formulas[i+1][col])throw Error('Curva ABC contém fórmula na linha '+(i+2)+'.');
        edits.push({
          row:i+1,col,id,old:r[col]||'',value
        });
      }

    });
    return {
      edits,missing:[...missing],found:[...found]
    };
  }
  function finValor(v){
    try{
      return abcNum(v);
    } catch(e){
      return null;
    }

  }
  function finCent(v){
    const n=abcNum(v);
    if(n===null)throw Error('Faturamento pago ausente.');
    return Math.round(n*100);
  }
  function finTaxa(v){
    const n=finValor(v);
    return n!==null&&n>=0&&n<=1?n:null;
  }
  function finFonte(rows){

    if(!rows.length)throw Error('Relatório vazio.');
    const h=rows[0],col={};
    const names={
      id:'ID do Item',var:'ID da Variação',title:'Produto',name:'Nome da Variação',revenue:'Vendas (Pedido pago) (BRL)',units:'Unidades (Pedido pago)'
    };
    Object.keys(names).forEach(k=>col[k]=abcCol(h,names[k]));
    const parents=new Map(),variants=new Map();
    rows.slice(1).forEach((r,i)=>{

      if(r.every(v=>v==null||v===''))return;
      try{

        const id=abcId(r[col.id]),raw=String(r[col.var]==null?'':r[col.var]).trim();
        const revenue=finCent(r[col.revenue]),units=abcNum(r[col.units]);
        const p={
          id,variation:'',title:String(r[col.title]||''),name:String(r[col.name]||''),revenue,originalRevenue:revenue,rounding:0,units,line:i+2
        };
        if(!raw||raw==='-'){

          if(parents.has(id))throw Error('Total de anúncio duplicado: '+id);
          parents.set(id,p);
        } else{

          p.variation=abcId(raw);
          if(p.variation==='0')throw Error('ID de variação zero não identifica uma variação.');
          if(variants.has(p.variation))throw Error('ID de variação duplicado no relatório: '+p.variation);
          variants.set(p.variation,p);
        }

      } catch(e){
        throw Error('Relatório, linha '+(i+2)+': '+e.message);
      }

    });
    if(!parents.size)throw Error('Relatório sem totais de anúncio para conciliar.');
    const sums=new Map();
    variants.forEach(p=>{

      if(!parents.has(p.id))throw Error('Variação sem total do anúncio: '+p.variation);
      sums.set(p.id,(sums.get(p.id)||0)+p.revenue);
    });
    const residual=[];
    let total=0,rounding=0,roundingCount=0;
    parents.forEach(p=>{

      const delta=p.revenue-(sums.get(p.id)||0);
      total+=p.revenue;
      if(delta!==0&&Math.abs(delta)<=1&&sums.has(p.id)){

        const largest=[...variants.values()].filter(v=>v.id===p.id)
        .sort((a,b)=>b.revenue-a.revenue||a.variation.localeCompare(b.variation))[0];
        largest.revenue+=delta;
        largest.rounding=delta;
        rounding+=delta;
        roundingCount++;
        return;
        // Receita conciliada; o ajuste permanece visível no detalhe e resumo.

      }
      if(delta<0)throw Error('A soma das variações excede o total do anúncio '+p.id+' em R$ '+(-delta/100).toFixed(2)+'. Confira o relatório.');
      if(delta>0)residual.push({
        ...p,revenue:delta,reason:'Faturamento do anúncio sem detalhamento por ID de variação; excluído do resultado.'
      });
    });
    return {
      variants:[...variants.values()],parents:[...parents.values()],residual,total,rounding,roundingCount
    };
  }
  function finBase(rows){

    const names={
      id:'ID de Anúncio',var:'ID de Variação',cost:'Preço de Custo Total',fee:'Taxa Shopee',freight:'Frete'
    };
    const cols={};
    Object.keys(names).forEach(k=>cols[k]=abcCol(rows[0],names[k]));
    const map=new Map(),duplicates=new Set();
    rows.slice(1).forEach((r,i)=>{

      const raw=r[cols.var];
      if(raw==null||raw===''||raw==='-')return;
      let v;
      try{
        v=abcId(raw);
      } catch(e){
        throw Error('Base: ID de variação inválido na linha '+(i+2));
      }
      if(map.has(v))duplicates.add(v);
      map.set(v,{
        id:r[cols.id]===''?'':abcId(r[cols.id]),cost:finValor(r[cols.cost]),fee:finTaxa(r[cols.fee]),freight:finValor(r[cols.freight]),row:i+2
      });
    });
    return {
      map,duplicates
    };
  }
  function finCalcular(source,base,tax){

    if(tax===null)throw Error('Preencha Impostos Venda em Custos - Cliente com uma taxa de 0% a 100% (zero se não houver).');
    const totals={
      total:source.total,covered:0,missingCost:0,missingOther:0,unidentified:0,cmv:0,fee:0,freight:0,tax:0,units:0,count:0,rounding:source.rounding||0,roundingCount:source.roundingCount||0
    };
    const detail=[],pending=[];
    source.variants.forEach(p=>{

      const b=base.map.get(p.variation),reasons=[];
      let missingCost=false;
      if(!b){
        reasons.push('Variação não cadastrada na base');
        missingCost=true;
      } else if(base.duplicates.has(p.variation)){
        reasons.push('ID de variação duplicado na base');
        missingCost=true;
      } else if(b.id!==p.id){
        reasons.push('ID de anúncio da base difere do relatório');
        missingCost=true;
      } else {

        if(b.cost===null||b.cost<=0){
          reasons.push('Custo unitário vazio, zero ou inválido');
          missingCost=true;
        }
        if(b.fee===null)reasons.push('Taxa Shopee ausente ou inválida');
        if(b.freight===null)reasons.push('Frete/taxa fixa unitária ausente ou inválida');
      }
      if(p.units===null||!Number.isInteger(p.units)||p.units<0||(p.revenue>0&&p.units===0))reasons.push('Unidades pagas ausentes ou incompatíveis com a receita');
      if(p.revenue===0&&p.units>0)reasons.push('Unidades pagas sem faturamento: revisar');
      const active=p.revenue>0||p.units>0,eligible=active&&!reasons.length;
      let cmv='',fee='',freight='',taxValue='',margin='';
      if(eligible){

        cmv=Math.round(b.cost*p.units*100);
        fee=Math.round(p.revenue*b.fee);
        freight=Math.round(b.freight*p.units*100);
        taxValue=Math.round(p.revenue*tax);
        margin=p.revenue-cmv-fee-freight-taxValue;
        totals.covered+=p.revenue;
        totals.cmv+=cmv;
        totals.fee+=fee;
        totals.freight+=freight;
        totals.tax+=taxValue;
        totals.units+=p.units;
        totals.count++;
      } else if(active){

        if(missingCost)totals.missingCost+=p.revenue;
        else totals.missingOther+=p.revenue;
        pending.push([p.id,p.variation,p.title,p.name,p.units===null?'':p.units,p.revenue/100,reasons.join('; ')]);
      }
      detail.push([p.id,p.variation,p.title,p.name,p.units===null?'':p.units,p.revenue/100,
      b&&b.cost!==null?b.cost:'',b&&b.fee!==null?b.fee:'',b&&b.freight!==null?b.freight:'',tax,
      ...[cmv,fee,freight,taxValue,margin].map(v=>v===''?'':v/100),
      !active?'Sem venda':eligible?'Incluído':'Excluído',active?reasons.join('; '):'',b?b.row:'',
      (p.originalRevenue===undefined?p.revenue:p.originalRevenue)/100,(p.rounding||0)/100]);
    });
    source.residual.forEach(p=>{

      totals.unidentified+=p.revenue;
      pending.push([p.id,'',p.title,'','',p.revenue/100,p.reason]);
    });
    if(totals.covered+totals.missingCost+totals.missingOther+totals.unidentified!==totals.total)throw Error('Falha na conciliação de faturamento. Nenhum dado foi gravado.');
    pending.sort((a,b)=>b[5]-a[5]);
    detail.sort((a,b)=>b[5]-a[5]||a[1].localeCompare(b[1]));
    return {
      totals,detail,pending
    };
  }
  function mlNorm_(v) {
     return String(v==null?'':v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  }
  function mlString_(v) {
     return String(v==null?'':v).trim();
  }
  function mlNum_(v) {

    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    let s = mlString_(v).replace(/^R\$\s*/,'').replace(/\s/g,'');
    if (!s || s==='-') return null;
    if (s.includes(',')) s=s.replace(/\./g,'').replace(',','.');
    if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
    const n=Number(s);
    return Number.isFinite(n) ? n : null;
  }
  function mlPos_(v) {
     const n=mlNum_(v);
    return n!==null&&n>0 ? n : null;
  }
  function mlKey_(id,variation) {
     return mlString_(id).toUpperCase()+'|'+mlString_(variation);
  }
  function mlNormalizar_(rows) {

    const h={};
    (rows[0]||[]).forEach((c,i)=>{
      if(c)h[c.v]=i;
    });
    const required=['ITEM_ID'];
    required.forEach(k=>{
      if(h[k]===undefined)throw new Error('Não é possível associar registros sem o identificador '+k+'.');
    });
    const campos=['PRODUCT_NUMBER','VARIATION_ID','SKU','TITLE','VARIATIONS','PRICE','SALE_PRICE','CURRENCY_ID','SHIPPING_METHOD','LISTING_TYPE','FEE_PER_SALE','STATUS','SHIPPING_HEIGHT','SHIPPING_WIDTH','SHIPPING_DEPTH','SHIPPING_WEIGHT'];
    const missing=campos.filter(k=>h[k]===undefined);
    function cell(row,k) {
       return h[k]===undefined ? {
        v:'',f:null
      } : ((row||[])[h[k]]||{
        v:'',f:null
      });
    }
    function literal(row,k) {
       const c=cell(row,k);
      return c.f===null ? mlString_(c.v) : '';
    }
    const parents=new Map(), children=new Map(), issues=missing.map(k=>['FONTE',k,'Coluna ausente: dados anteriores preservados.']);
    rows.forEach((row,i)=>{

      if(i<5||!row)return;
      const id=literal(row,'ITEM_ID').toUpperCase();
      if(!id)return;
      if(!/^MLB\d+$/.test(id))throw new Error('Código de anúncio inválido na linha '+(i+1)+': '+id);
      if(cell(row,'VARIATION_ID').f!==null)throw new Error('ID de variação calculado não suportado: linha '+(i+1));
      const variation=literal(row,'VARIATION_ID');
      const obj={
        row:row,line:i+1,id:id,variation:variation
      };
      if(variation) {
         if(!children.has(id))children.set(id,[]);
        children.get(id).push(obj);
      } else {
         if(parents.has(id)) {
           issues.push([id,'ITEM_ID','Linha principal repetida na fonte; primeira ocorrência utilizada.']);
          return;
        }
        parents.set(id,obj);
      }

    });
    if(!parents.size)throw new Error('Nenhum anúncio principal encontrado. A base não foi alterada.');
    children.forEach((_,id)=>{
      if(!parents.has(id))throw new Error('Variações sem anúncio principal: '+id);
    });
    const records=[], seen=new Set();
    parents.forEach(parent=>{

      const status=literal(parent.row,'STATUS');
      if (status && !['ativo','inativo'].includes(mlNorm_(status))) issues.push([parent.id,'STATUS','Estado não reconhecido; registro processado sem filtro.']);
      if(!ML_CONFIG.INCLUIR_INATIVOS && status && mlNorm_(status)!=='ativo')return;
      const selected=children.get(parent.id)||[parent];
      selected.forEach(obj=>{

        function value(k,inherit,unknown='') {

          const c=cell(obj.row,k);
          if(c.invalid)return unknown;
          if(c.f===null)return mlString_(c.v);
          if(!inherit){
            issues.push([obj.id+'|'+obj.variation,k,'Fórmula não suportada; campo preservado.']);
            return unknown;
          }
          const p=cell(parent.row,k);
          if(obj===parent||p.f!==null) {
             issues.push([parent.id+'|'+obj.variation,k,'Fórmula principal não suportada; campo preservado.']);
            return unknown;
          }
          // Só aceita referências simples à MESMA coluna e à linha principal.
           const f=c.f.replace(/^=/,'').replace(/\$/g,'').replace(/\s/g,'');
          const col=mlLetras_(h[k]);
          const ref=col+parent.line;
          if(![ref,'""&'+ref,ref+'&""'].includes(f)){
            issues.push([obj.id+'|'+obj.variation,k,'Fórmula de variação não reconhecida; campo preservado.']);
            return unknown;
          }
          return mlString_(p.v);
        }
        const key=mlKey_(obj.id,obj.variation);
        if(seen.has(key)) {
           issues.push([key,'VARIATION_ID','Chave de variação repetida na fonte; ocorrência extra ignorada.']);
          return;
        }
        seen.add(key);
        const currency=value('CURRENCY_ID',true);
        if(currency && currency!=='R$' && currency!=='BRL') {
          issues.push([key,'CURRENCY_ID','Moeda não reconhecida; preços preservados.']);
        }
        const rawSku=value('SKU',false);
        const rec={
          id:obj.id,variation:obj.variation,product:value('PRODUCT_NUMBER',false),sku:/^gerar automaticamente$/i.test(rawSku)?'':rawSku,
          title:value('TITLE',true),name:value('VARIATIONS',false),price:(!currency||currency==='R$'||currency==='BRL')?value('PRICE',true):'',sale:(!currency||currency==='R$'||currency==='BRL')&&h.SALE_PRICE!==undefined?value('SALE_PRICE',true,'INVÁLIDO'):'INVÁLIDO',
          shipping:value('SHIPPING_METHOD',true),fee:mlTarifa_(cell(parent.row,'FEE_PER_SALE'),literal(parent.row,'LISTING_TYPE')),
          dims:['SHIPPING_HEIGHT','SHIPPING_WIDTH','SHIPPING_DEPTH','SHIPPING_WEIGHT'].map(k=>value(k,true)),key:key
        };
        records.push(rec);
      });
    });
    return {
      records:records,ads:parents.size,issues:issues,missing:missing
    };
  }
  function mlLetras_(index) {
     let s='',n=index+1;
    while(n){
      const r=(n-1)%26;
      s=String.fromCharCode(65+r)+s;
      n=Math.floor((n-1)/26);
    }
    return s;
  }
  function mlTarifa_(cell,type) {

    if(cell.f===null) {

      const s=mlString_(cell.v), n=mlNum_(s.replace('%',''));
      if(n===null)return null;
      const v=s.includes('%')||n>1?n/100:n;
      return v>0&&v<1?v:null;
    }
    // Extrai percentuais da fórmula do próprio arquivo; não usa taxas fixas de mercado.
     const f=cell.f.replace(/^=/,'');
    const pattern=/^IF\(INDIRECT\("([A-Z]+\d+)"\)="([^"]+)","([\d.,]+)%",IF\(INDIRECT\("\1"\)="([^"]+)","([\d.,]+)%","-"\)\)$/;
    const m=f.match(pattern);
    if(!m) {

      const one=f.match(/^IF\(INDIRECT\("[A-Z]+\d+"\)="([^"]+)","([\d.,]+)%","-"\)$/);
      const n=one&&mlNorm_(type)===mlNorm_(one[1])?mlNum_(one[2]):null;
      return n!==null&&n>0&&n<100?n/100:null;
    }
    const n=mlNorm_(type)===mlNorm_(m[2])?mlNum_(m[3]):mlNorm_(type)===mlNorm_(m[4])?mlNum_(m[5]):null;
    return n!==null&&n>0&&n<100?n/100:null;
  }
  function mlHeader_(base,name) {
     const col=base.headers[mlNorm_(name)];
    if(col===undefined)throw new Error('Coluna ausente em '+base.name+': '+name);
    return col;
  }
  function mlConferirConta_(base,source) {

    const c=mlHeader_(base,'Código do Anúncio'), ids=new Set(base.values.slice(1).map(r=>mlString_(r[c]).toUpperCase()).filter(Boolean));
    if(ids.size&&!source.records.some(r=>ids.has(r.id)))throw new Error('Nenhum anúncio coincide com a base. Confira a conta e o arquivo selecionado.');
  }
  /** Atualiza por anúncio + variação, nunca por MLB isolado.
 * Chaves repetidas sem identificação suficiente são pendências, não falhas gerais.
 */
  function mlPlanejar_(tipo,base,source) {

    const names=['Código do Anúncio','Número do Produto','Número da Variação'];
    const cols=names.map(n=>mlHeader_(base,n));
    const skuCol=base.headers[mlNorm_('Código do Produto (SKU)')];
    const index=new Map(), byAd=new Map();
    let last=0;
    base.values.slice(1).forEach((r,i)=>{

      const id=mlString_(r[cols[0]]).toUpperCase();
      if(!id) {

        if(r.some((v,c)=>v!==''&&v!==null&&!base.formulas[i+1][c]))last=i+1;
        return;
      }
      last=i+1;
      const row=i+1, key=mlKey_(id,r[cols[2]]);
      if(!index.has(key))index.set(key,[]);
      index.get(key).push(row);
      if(!byAd.has(id))byAd.set(id,[]);
      byAd.get(id).push(row);
    });
    const p={
      changes:new Map(),updated:new Set(),added:0,issues:source.issues.slice(),next:last+1
    };
    function put(row,col,value,rec,isNew) {

      if(value===null||value===undefined||value==='')return;
      if(base.formulas[row]&&base.formulas[row][col]) {
        p.issues.push([rec.key,names[col]||base.values[0][col],'Fórmula existente preservada.']);
        return;
      }
      const old=base.values[row]?base.values[row][col]:'';
      if(old===value)return;
      if(!p.changes.has(row))p.changes.set(row,new Map());
      p.changes.get(row).set(col,value);
      if(!isNew)p.updated.add(row);
    }
    const processed=new Set();
    source.records.forEach(rec=>{

      // Não confundir anúncio com variação: MLB sozinho não é identificador único.
       if(processed.has(rec.key)) {

        p.issues.push([rec.key,'Variação','Registro repetido na fonte; ocorrência extra ignorada.']);
        return;
      }
      processed.add(rec.key);
      let matches=index.get(rec.key)||[];
      const ads=byAd.get(rec.id)||[];
      // Alguns cadastros antigos possuem várias linhas MLB sem ID de variação.
       // É permitido reconciliar SOMENTE quando Número do Produto ou SKU identifica UMA linha.
       if(matches.length===0 && ads.length) {

        let candidates=[];
        if(rec.product) candidates=ads.filter(r=>!mlString_(base.values[r][cols[2]])&&mlString_(base.values[r][cols[1]])===mlString_(rec.product));
        if(candidates.length!==1 && rec.sku && skuCol!==undefined)
        candidates=ads.filter(r=>!mlString_(base.values[r][cols[2]])&&mlString_(base.values[r][skuCol])===mlString_(rec.sku));
        if(candidates.length===1)matches=candidates;
        else if(ads.some(r=>!mlString_(base.values[r][cols[2]]))) {

          p.issues.push([rec.key,'Correspondência','MLB já existe com variação sem identificação; preencha o Número da Variação na base para associar sem risco. Registro não alterado.']);
          return;
        }

      }
      if(matches.length>1) {

        p.issues.push([rec.key,'Correspondência','Mais de uma linha existente com o mesmo anúncio e ID de variação; linhas ambíguas preservadas.']);
        return;
      }
      let row=matches.length?matches[0]:undefined, isNew=row===undefined;
      if(isNew&&tipo==='precos') {
        p.issues.push([rec.key,'Cadastro','Registro não encontrado. Execute primeiro Atualizar anúncios.']);
        return;
      }
      if(isNew) {
        row=p.next++;
        p.added++;
        index.set(rec.key,[row]);
      }
      const set=(name,v)=>put(row,mlHeader_(base,name),v,rec,isNew);
      if(tipo==='anuncios'||tipo==='dimensoes') {

        [rec.id,rec.product,rec.variation].forEach((v,i)=>put(row,cols[i],v,rec,isNew));
      }
      if(tipo==='anuncios') {

        set('Código do Produto (SKU)',rec.sku);
        set('Nome da Variação',rec.name==='-'?'':rec.name);
        set('Produto',rec.title);
        if(!rec.title)p.issues.push([rec.key,'Produto','Título vazio; valor anterior preservado.']);
      } else if(tipo==='precos') mlPrecosRegistro_(rec,base,row,set,p);
      else if(tipo==='dimensoes') mlDimensoesRegistro_(rec,set,p);
      else throw new Error('Operação desconhecida: '+tipo);
    });
    return p;
  }
  function mlvNorm_(s){
    return String(s==null?'':s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  }
  function mlvString_(s){
    return String(s==null?'':s).trim();
  }
  function mlvNum_(v){

    if(typeof v==='number')return Number.isFinite(v)?v:null;
    let s=mlvString_(v).replace(/^(R\$)\s*/i,'').replace(/\s/g,'').replace(/%$/,'');
    if(!s||s==='-')return null;
    if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
    const n=Number(s);
    return Number.isFinite(n)?n:null;
  }
  function mlvCent_(v){
    const n=mlvNum_(v);
    return n===null?null:Math.round(n*100);
  }
  function mlvPct_(v){

    const n=mlvNum_(v);
    if(n===null)return null;
    const result=typeof v==='string'&&v.includes('%')?n/100:n;
    return result>=0&&result<=1?result:null;
  }
  function mlvCols_(r){
    const m=new Map();
    r.forEach((v,i)=>{
      const k=mlvNorm_(v);
      if(k&&!m.has(k))m.set(k,i);
    });
    return m;
  }
  function mlvVal_(row,cols,label){
    const c=cols.get(mlvNorm_(label));
    return c===undefined?'':row[c];
  }
  function mlvParse_(rows){

    const at=rows.findIndex(r=>r&&r.some(x=>mlvNorm_(x)==='n.º de venda')&&r.some(x=>mlvNorm_(x)==='# de anuncio'));
    if(at<0)throw Error('Cabeçalho com N.º de venda e # de anúncio ausente.');
    const cols=mlvCols_(rows[at]);
    const required=['N.º de venda','Estado','Unidades','Receita por produtos (BRL)','Tarifa de venda e impostos (BRL)',
    'Total (BRL)','SKU','# de anúncio','Título do anúncio','Variação','Preço unitário de venda do anúncio (BRL)'];
    required.forEach(k=>{
      if(!cols.has(mlvNorm_(k)))throw Error('Campo essencial ausente no relatório de vendas: '+k);
    });
    const data=[];
    rows.slice(at+1).forEach((r,i)=>{

      if(!r||r.every(x=>x===''||x==null))return;
      const order=mlvVal_(r,cols,'N.º de venda');
      if(typeof order==='number'&&!Number.isSafeInteger(order))throw Error('Número de venda perdeu precisão na linha '+(at+i+2)+'. Use o arquivo original.');
      const sale=mlvString_(order);
      if(!/^\d{8,}$/.test(sale))return;
      // ignora rodapé, notas e totais não identificados
       const ad=mlvString_(mlvVal_(r,cols,'# de anúncio')).toUpperCase();
      const status=mlvString_(mlvVal_(r,cols,'Estado'));
      const units=mlvNum_(mlvVal_(r,cols,'Unidades'));
      const rev=mlvCent_(mlvVal_(r,cols,'Receita por produtos (BRL)'));
      const repasse=mlvCent_(mlvVal_(r,cols,'Total (BRL)'));
      const charge=mlvCent_(mlvVal_(r,cols,'Tarifa de venda e impostos (BRL)'));
      data.push({
        sale,status,ad,sku:mlvString_(mlvVal_(r,cols,'SKU')),title:mlvString_(mlvVal_(r,cols,'Título do anúncio')),
        label:mlvString_(mlvVal_(r,cols,'Variação')),units,rev,repasse,charge,
        price:mlvCent_(mlvVal_(r,cols,'Preço unitário de venda do anúncio (BRL)')),
        date:mlvVal_(r,cols,'Data de venda'),line:at+i+2
      });
    });
    if(!data.length)throw Error('Nenhum registro de venda identificado.');
    return data;
  }
  function mlvWords_(v){

    return mlvNorm_(v).replace(/[\\/_|:;(),]/g,' ').replace(/[^a-z0-9.\-\s]/g,' ').replace(/\s+/g,' ').trim().split(' ').filter(Boolean).sort().join(' ');
  }
  function mlvLabel_(v){

    const segments=mlvString_(v).split('|').map(p=>p.includes(':')?p.slice(p.indexOf(':')+1):p).join(' ');
    return mlvWords_(segments);
  }
  function mlvTokensSubset_(sub,sup){

    if(!sub||!sup)return false;
    const a=sub.split(' ').filter(Boolean),b=sup.split(' ').filter(Boolean);
    return a.length>0&&a.every(x=>b.includes(x));
  }
  function mlvResolve_(sale,base){

    const opts=base.byAd.get(sale.ad)||[];
    if(!opts.length)return {
      item:null,why:'Anúncio não cadastrado na base'
    };
    if(sale.sku){

      const a=opts.filter(o=>o.sku&&mlvNorm_(o.sku)===mlvNorm_(sale.sku));
      if(a.length===1)return {
        item:a[0],why:'SKU'
      };
      if(a.length>1)return {
        item:null,why:'SKU duplicado no anúncio'
      };
    }
    const label=mlvLabel_(sale.label);
    if(label){

      const exact=opts.filter(o=>mlvWords_(o.name)===label);
      if(exact.length===1)return {
        item:exact[0],why:'Descrição exata'
      };
      if(exact.length>1)return {
        item:null,why:'Descrição repetida na base'
      };
      const subset=opts.filter(o=>mlvTokensSubset_(label,mlvWords_(o.name)));
      if(subset.length===1)return {
        item:subset[0],why:'Descrição parcial inequívoca'
      };
    }
    if(opts.length===1)return {
      item:opts[0],why:'Anúncio único'
    };
    return {
      item:null,why:'Variação não identificada: SKU/descrição insuficientes'
    };
  }
  function mlvAllocate_(total,weights){

    if(total===null)return weights.map(()=>null);
    const sum=weights.reduce((s,n)=>s+n,0);
    if(!(sum>0))return weights.map(()=>null);
    let done=0;
    return weights.map((w,i)=>{

      const n=i===weights.length-1?total-done:Math.round(total*w/sum);
      done+=n;
      return n;
    });
  }
  function mlvItens_(source){

    const result=[],issues=[],residual=[],counted=new Set();
    let unassigned=0;
    for(let i=0;i<source.length;i++){

      const r=source[i];
      if(counted.has(i))continue;
      const nMatch=mlvNorm_(r.status).match(/^pacote de (\d+) produtos?$/);
      if(nMatch&&!r.ad){

        const count=Number(nMatch[1]),children=source.slice(i+1,i+count+1);
        const safe=children.length===count && children.every(c=>/^MLB\d+$/.test(c.ad)&&
        Number.isInteger(c.units)&&c.units>0&&c.price!==null&&c.price>0&&c.rev===null&&c.repasse===null);
        if(!safe){
          issues.push(['Pacote linha '+r.line,'Pacote não atribuível com segurança: conferência manual necessária']);
          unassigned+=r.rev||0;
          residual.push({
            ...r,reason:'Pacote não atribuível com segurança'
          });
          continue;
        }
        const weights=children.map(c=>c.price*c.units),revs=mlvAllocate_(r.rev,weights),reps=mlvAllocate_(r.repasse,weights);
        children.forEach((c,j)=>{
          counted.add(i+j+1);
          result.push({
            ...c,rev:revs[j],repasse:reps[j],
            originalPackage:r.sale,method:'Rateio proporcional estimado',charge:null
          });
        });
        continue;
      }
      if(!r.ad){
        issues.push(['Linha '+r.line,'Linha financeira sem MLB; não atribuída a anúncio']);
        unassigned+=r.rev||0;
        residual.push({
          ...r,reason:'Receita sem MLB'
        });
        continue;
      }
      if(!/^MLB\d+$/.test(r.ad)){
        issues.push(['Linha '+r.line,'Código MLB inválido']);
        unassigned+=r.rev||0;
        residual.push({
          ...r,reason:'Código de anúncio inválido'
        });
        continue;
      }
      result.push({
        ...r,method:'Direto'
      });
    }
    return {
      items:result,issues,unassigned,residual
    };
  }
  function mlvRanking_(list){

    const total=list.reduce((n,x)=>n+Math.max(0,x.revenue),0);
    const sorted=list.slice().sort((a,b)=>b.revenue-a.revenue||a.key.localeCompare(b.key));
    let acc=0;
    for(let i=0;i<sorted.length;){
      let j=i+1;
      while(j<sorted.length&&sorted[j].revenue===sorted[i].revenue)j++;
      const value=sorted[i].revenue;
      const rank=value<=0?'Sem venda':acc<total*.8?'Curva A':acc<total*.95?'Curva B':'Curva C';
      for(let k=i;k<j;k++){
        acc+=Math.max(0,sorted[k].revenue);
        sorted[k].curve=rank;
        sorted[k].share=total?Math.max(0,sorted[k].revenue)/total:0;
        sorted[k].cumulative=total?acc/total:0;
      }
      i=j;
    }
    return {
      list:sorted,total
    };
  }
  function mlvConsolidar_(source,base){

    const input=mlvItens_(source),byAd=new Map(),byVar=new Map(),issues=input.issues.slice();
    const stats={
      sources:source.length,rows:0,revenue:0,repasse:0,packItems:0,unassignedPackage:input.unassigned,notMatched:0,negative:0
    };
    function take(map,key,data){
      if(!map.has(key))map.set(key,{
        ...data,revenue:0,repasse:0,units:0,rows:0,unknown:0,methods:new Set()
      });
      return map.get(key);
    }
    input.items.forEach(s=>{

      if(s.rev===null&&s.repasse===null)return;
      // Linha de pacote sem valores já somados no pai
       // Faturamento BRUTO = coluna "Receita por produtos (BRL)" integral.
       // Não ajustar por status, cancelamento ou devolução: o usuário pediu valor bruto.
       const revenue=s.rev===null?0:s.rev;
      const repasse=s.repasse===null?0:s.repasse;
      const units=Number.isInteger(s.units)&&s.units>0&&revenue>0?s.units:0;
      const {
        item,why
      }
      =mlvResolve_(s,base);
      const a=take(byAd,s.ad,{
        key:s.ad,id:s.ad,title:s.title||((base.byAd.get(s.ad)||[])[0]||{}).title||'',method:''
      });
      a.revenue+=revenue;
      a.repasse+=repasse;
      a.units+=units;
      a.rows++;
      if(!item){
        a.unknown+=revenue;
        stats.notMatched++;
        issues.push([s.ad+' linha '+s.line,why]);
      }
      const key=item?s.ad+'|'+item.row:s.ad+'|?'+mlvLabel_(s.label)+'|'+mlvNorm_(s.sku);
      const row=take(byVar,key,{
        key,id:s.ad,varId:item?item.varId:'',sku:s.sku||item&&item.sku||'',
        title:item?item.title:s.title,label:item?item.name:s.label,cost:item?item.cost:null,baseRow:item?item.row:null,
        match:item?'Vinculada':'Sem identificação',reason:item?'':why
      });
      row.revenue+=revenue;
      row.repasse+=repasse;
      row.units+=units;
      row.rows++;
      row.methods.add(s.method);
      if(s.repasse===null){
        row.missingRepasse=true;
        issues.push([s.ad+' linha '+s.line,'Repasse ausente; variação excluída da apuração até revisão.']);
      }
      if(s.method!=='Direto')stats.packItems++;
      if(repasse<0)stats.negative++;
      stats.revenue+=revenue;
      stats.repasse+=repasse;
      stats.rows++;
    });
    // Linhas não atribuíveis são exibidas como pendências financeiras (não participam da ABC).
     input.residual.forEach(s=>{

      const id='SEM MLB',key='residual|'+s.line;
      const r=take(byVar,key,{
        key,id,varId:'',sku:'',title:s.status,label:'Linha '+s.line,
        cost:null,baseRow:null,match:'Sem identificação',reason:s.reason
      });
      r.revenue+=s.rev||0;
      r.repasse+=s.repasse||0;
      r.rows++;
      r.methods.add('Sem identificação do anúncio');
      stats.revenue+=s.rev||0;
      stats.repasse+=s.repasse||0;
    });
    // Base completa: também criar linhas sem venda (não confundir com não identificadas).
     base.byAd.forEach((rows,id)=>{

      take(byAd,id,{
        key:id,id,title:rows[0].title,method:''
      });
      rows.forEach(r=>{

        const key=id+'|'+r.row;
        take(byVar,key,{
          key,id,varId:r.varId,sku:r.sku,title:r.title,label:r.name,cost:r.cost,baseRow:r.row,
          match:'Vinculada',reason:''
        });
      });
    });
    // Não atribuir zero para variações de um anúncio com vendas não identificadas.
     const ra=mlvRanking_([...byAd.values()]);
    // Itens sem correspondência não são variações identificadas: não entram no
     // denominador ABC por variação, mas continuam visíveis no financeiro.
     const rv=mlvRanking_([...byVar.values()].filter(x=>x.baseRow!==null));
    const unknown=[...byVar.values()].filter(x=>x.baseRow===null).map(x=>({
      ...x,curve:'Não identificada',share:0,cumulative:0
    }));
    const allVariations=rv.list.concat(unknown);
    const byRow=new Map(rv.list.map(x=>[x.baseRow,x]));
    // Conciliar também o faturamento bruto com todas as linhas financeiras do XLSX.
     // Impede reduzir o total por estado de venda, problema identificado na v8.
     const expectedGross=source.reduce((t,x)=>t+(x.rev||0),0);
    if(expectedGross!==stats.revenue)
    throw Error('Falha de conciliação do FATURAMENTO BRUTO: relatório '+(expectedGross/100).toFixed(2)+
    ', itens tratados '+(stats.revenue/100).toFixed(2)+'. Nenhum dado foi gravado.');
    const expectedRepasse=source.reduce((t,x)=>t+(x.repasse||0),0);
    if(expectedRepasse!==stats.repasse)
    throw Error('Falha de conciliação do REPASSE: relatório '+(expectedRepasse/100).toFixed(2)+
    ', itens tratados '+(stats.repasse/100).toFixed(2)+'. Não foi gravado nada.');
    return {
      byAd:ra.list,byVar:allVariations,byRow,issues,stats,byAds:byAd
    };
  }
  function mlvPeriodo_(source){

    // O nome do arquivo é a DATA de extração, não necessariamente o período.
     // O Excel contém datas em português; guardar o nome em vez de presumir 30 dias.
     const months={
      janeiro:1,fevereiro:2,marco:3,abril:4,maio:5,junho:6,julho:7,
      agosto:8,setembro:9,outubro:10,novembro:11,dezembro:12
    };
    const localIsoDate=(d=new Date())=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.localIsoDate(d):`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const ds=[];
    source.forEach(x=>{

      if(x.date instanceof Date){
        ds.push(localIsoDate(x.date));
        return;
      }
      let m=mlvNorm_(x.date).match(/(\d{1,2}) de ([a-z]+) de (\d{4})/);
      if(m&&months[m[2]])ds.push(m[3]+'-'+('0'+months[m[2]]).slice(-2)+'-'+('0'+m[1]).slice(-2));
    });
    ds.sort();
    return ds.length?ds[0]+' a '+ds[ds.length-1]:'Período não identificado no relatório';
  }
  const dims=['Altura (cm)','Largura (cm)','Profundidade (cm)','Peso físico (kg)\nProduto dentro da embalagem'];
  function mlPrecosRegistro_(rec,base,row,set,p) {

    const price=mlPos_(rec.price), sale=mlPos_(rec.sale), col=mlHeader_(base,'Preço de Cadastro');
    const fallback=(!base.formulas[row]?.[col]&&price!==null)?price:mlPos_(base.values[row][col]);
    if(price!==null)set('Preço de Cadastro',price);
    else p.issues.push([rec.key,'Preço de Cadastro','Preço inválido ou ausente; valor anterior preservado.']);
    if(sale!==null)set('Preço de Venda',sale);
    else if((rec.sale===''||rec.sale==='-')&&fallback!==null)set('Preço de Venda',fallback);
    else p.issues.push([rec.key,'Preço de Venda','Preço promocional inválido, ausente ou sem cadastro válido; valor anterior preservado.']);
    set('Forma de Envio',rec.shipping);
    if(rec.fee!==null)set('Tarifa de Venda',rec.fee);
    else p.issues.push([rec.key,'Tarifa de Venda','Tarifa ausente ou não reconhecida.']);
  }
  function mlDimensoesRegistro_(rec,set,p) {

    rec.dims.forEach((value,i)=>{
      const n=mlPos_(value);
      if(n!==null)set(dims[i],n);
      else p.issues.push([rec.key,dims[i],'Dimensão ausente ou inválida.']);
    });
  }
  function ensure(t,fields){

    for(const field of fields)if(!t.headers.some(h=>abcNorm(h)===abcNorm(field))){

      t.headers.push(field);
      t.rows.forEach(r=>r.push(null));
    }

  }
  function values(X,w,name){

    const ws=w.Sheets[name];
    if(!ws?.['!ref'])throw Error('Aba vazia: '+name);
    const range=X.utils.decode_range(ws['!ref']);
    if(range.e.r>=100000||range.e.c>=300||((range.e.r+1)*(range.e.c+1)>2500000))throw Error('Arquivo muito grande. Divida em planilhas menores.');
    return X.utils.sheet_to_json(ws,{
      header:1,defval:null,raw:true,range:{
        s:{
          r:0,c:0
        },e:range.e
      },blankrows:true
    });
  }
  function sheet(w,name){
    const n=w.SheetNames.find(s=>abcNorm(s)===abcNorm(name));
    if(!n)throw Error('Aba '+name+' não encontrada.');
    return n;
  }
  function protect(t,table){

    const c=t.headers.map(abcNorm), formulas=[[],...t.rows.map((r,i)=>Object.assign([],t.protectedCells?.[i]?.reduce((a,j)=>(a[j]=true,a),{})||{}))];
    if(table.finance){

      for(const k of ['preco de custo total','lucro atual','lucro atual (%)']){

        const j=c.indexOf(k);
        if(j>=0)for(const f of formulas.slice(1))f[j]=true;
      }
      for(const [rule,field] of [['feeRules','taxa shopee'],['freightRules','frete']]){

        const j=c.indexOf(field);
        if(j>=0)for(const i of table.finance[rule])if(formulas[i+1])formulas[i+1][j]=true;
      }

    }
    return formulas;
  }
  function mlBase(t,formula){

    const headers=Object.create(null);
    t.headers.forEach((h,i)=>{
      const k=mlNorm_(h);
      if(Object.hasOwn(headers,k))throw Error('Cabeçalho duplicado: '+h);
      headers[k]=i;
    });
    return {
      name:'Base da loja',values:[t.headers,...t.rows],headers,formulas:formula
    };
  }
  function mlSource(X,w){

    const name=sheet(w,'Anúncios'),ws=w.Sheets[name],raw=values(X,w,name);
    const cells=raw.map((r,i)=>r.map((v,j)=>{

      const cell=ws[X.utils.encode_cell({
        r:i,c:j
      })],k=raw[0][j];
      if(i>0&&['VARIATION_ID','PRODUCT_NUMBER','SKU'].includes(k)&&typeof v==='number'&&!Number.isSafeInteger(v))throw Error('Identificador numérico sem precisão na linha '+(i+1)+'.');
      return {
        v:cell?.t==='e'?'':v,f:cell?.f??(cell?.F?'':null),invalid:cell?.t==='e'
      };
    }));
    return mlNormalizar_(cells);
  }
  function financialML(t,source){

    const cols=mlvCols_(t.headers),byAd=new Map();
    for(const label of ['Código do Anúncio','Número da Variação'])if(!cols.has(mlvNorm_(label)))throw Error('Campo ausente na base: '+label);
    t.rows.forEach((r,i)=>{

      const get=k=>mlvString_(mlvVal_(r,cols,k)),ad=get('Código do Anúncio').toUpperCase();
      if(!/^MLB\d+$/.test(ad))return;
      const row={
        ad,varId:get('Número da Variação'),sku:get('Código do Produto (SKU)'),name:get('Nome da Variação'),title:get('Produto'),cost:mlvNum_(mlvVal_(r,cols,'Preço de Custo Total')),row:i+2
      };
      if(!byAd.has(ad))byAd.set(ad,[]);
      byAd.get(ad).push(row);
    });
    const parsed=mlvParse_(source),items=mlvItens_(parsed);
    if(!items.items.some(x=>byAd.has(x.ad)))throw Error('Nenhum anúncio coincide com a base desta loja.');
    return {
      model:mlvConsolidar_(parsed,{
        byAd
      }),period:mlvPeriodo_(parsed)
    };
  }
  function plan(X,w,table,market,mode,options={}){

    const sh=market==='shopee', ml=market==='mercado-livre';
    if(!sh&&!ml)throw Error('As rotinas estão disponíveis para Shopee e Mercado Livre.');
    if(!['anuncios','precos','dimensoes','abc','financeiro'].includes(mode)||sh&&mode==='dimensoes')throw Error('Rotina incompatível com o marketplace.');
    const t=structuredClone(table),changes=[],issues=[],initial=t.rows.length;
    const keyCol=abcCol(t.headers,sh?'ID de Anúncio':'Código do Anúncio');
    if(mode==='abc')ensure(t,['Curva ABC']);
    if(ml&&['anuncios','precos','dimensoes'].includes(mode)){

      ensure(t,['Número do Produto','Código do Produto (SKU)','Nome da Variação','Produto']);
      if(!t.headers.some(h=>abcNorm(h)==='numero da variacao')){

        const old=t.headers.findIndex(h=>abcNorm(h)==='id de variacao');
        if(old>=0)t.headers[old]='Número da Variação';
        else ensure(t,['Número da Variação']);
      }
      if(mode==='dimensoes')ensure(t,dims);
      if(mode==='precos')ensure(t,['Forma de Envio','Tarifa de Venda']);
    }
    if(sh&&mode==='anuncios')ensure(t,['Nome da Variação','Código do Produto (SKU)']);
    const formulas=protect(t,table),full=[t.headers,...t.rows];
    let report=null;
    const update=(i,j,v,key)=>{

      if(j<0||formulas[i+1]?.[j]||t.rows[i]?.[j]===v)return;
      while(t.rows.length<=i)t.rows.push(Array(t.headers.length).fill(null));
      changes.push([key,t.headers[j],t.rows[i][j]??'',v]);
      t.rows[i][j]=v;
    };
    const known=normalize=>new Set(t.rows.filter(r=>String(r[keyCol]??'').trim()).map(r=>normalize(r[keyCol])));
    const overlap=(ids,selected)=>{
      if(ids.size&&![...selected].some(i=>ids.has(i)))throw Error('Nenhum anúncio coincide com a base desta loja. Confira o arquivo.');
    };
    if(mode==='abc'||mode==='financeiro'){

      if(sh){

        const raw=values(X,w,sheet(w,'Produtos com Melhor Desempenho'));
        const scores=abcClassificar(abcLer(raw)).products;
        overlap(known(abcId),scores.map(r=>r.id));
        const classified=new Map(scores.map(p=>[p.id,p.curva]));
        if(mode==='abc'){

          // Atualiza somente anúncios efetivamente presentes no relatório.
           const j=abcCol(t.headers,'Curva ABC');
          t.rows.forEach((r,i)=>{
            if(!String(r[keyCol]??'').trim())return;
            const id=abcId(r[keyCol]);
            if(classified.has(id))update(i,j,classified.get(id),id);
          });
          report={
            kind:'abc-shopee',scores
          };
        } else {

          const tax=t.finance?.rates?.[1];
          if(!Number.isFinite(tax)||tax<0||tax>1)throw Error('Importe a base financeira com Custos - Cliente ou preencha o imposto nas despesas da loja.');
          const result=finCalcular(finFonte(raw),finBase(full),tax);
          issues.push(...result.pending.map(r=>[r[0]+' | '+r[1],r[6]]));
          report={
            kind:'finance-shopee',result,period:abcPeriodo(options.filename||'')
          };
        }

      } else{

        const raw=values(X,w,w.SheetNames.find(n=>/^vendas(?: br)?$/i.test(n))||sheet(w,'Vendas BR')), {
          model,period
        }
        =financialML(t,raw);
        issues.push(...model.issues);
        if(mode==='abc'){

          const j=abcCol(t.headers,'Curva ABC');
          for(const [row,r] of model.byRow) {

            // Não atribuir sem venda quando parte das vendas do anúncio não foi vinculada.
             if(r.rows===0&&model.byAds.get(r.id)?.unknown>0)continue;
            update(row-2,j,r.curve,r.id+'|'+r.varId);
          }
          report={
            kind:'abc-ml',model,period
          };
        } else{

          const tax=t.finance?.rates?.[1];
          if(!Number.isFinite(tax)||tax<0||tax>1)throw Error('Preencha o imposto nas despesas da loja (zero se não houver).');
          report={
            kind:'finance-ml',model,period,tax
          };
        }

      }

    } else if(sh&&mode==='anuncios'){

      const sources=[];
      for(const n of w.SheetNames){
        const raw=values(X,w,n);
        if(raw.slice(0,10).some(r=>r.some(x=>['et_title_product_id','variante identificador'].includes(msNome(x)))))sources.push(msLerFonte(raw));
      }
      if(sources.length!==1)throw Error('O arquivo mass_update_sales deve ter uma única aba de cadastro reconhecida.');
      const source=sources[0];
      overlap(known(msId),[...source.values()].map(r=>r.id));
      const p=msPlanejar(full,formulas,source);
      p.edits.forEach(e=>update(e.row-1,e.col,e.value,e.key));
      p.inserts.forEach(({
        key,record
      },k)=>Object.entries(p.cols).forEach(([field,j])=>{
        if(j>=0&&record[field]!=='')update(initial+k,j,record[field],key);
      }));
    } else if(sh){

      const tabs=w.SheetNames.map(n=>values(X,w,n)).filter(r=>['id do produto','id de variacao','preco de desconto'].every(h=>r[0]?.some(x=>abcNorm(x)===h)));
      if(tabs.length!==1)throw Error('Use uma planilha discount com ID do produto, ID de variação e Preço de desconto em uma única aba.');
      const source=mapaDiscountShopee(tabs[0]),varCol=abcCol(t.headers,'ID de Variação'),sale=abcCol(t.headers,'Preço de Venda'),list=abcCol(t.headers,'Preço de Cadastro'),seen=new Set(),invalid=new Map(source.issues);
      let matched=0;
      t.rows.forEach((r,i)=>{

        if(!String(r[keyCol]??'').trim())return;
        const key=normalizarIdShopee(r[keyCol])+'|'+normalizarIdShopee(r[varCol]);
        if(seen.has(key))throw Error('Chave duplicada na base: '+key);
        seen.add(key);
        if(source.map.has(key)&&!invalid.has(key))matched++;
        if(invalid.has(key)){
          issues.push([key,invalid.get(key)]);
          return;
        }
        if(formulas[i+1]?.[sale]){
          issues.push([key,'Preço de venda calculado foi preservado.']);
          return;
        }
        if(source.map.has(key))update(i,sale,source.map.get(key)/100,key);
        else if(options.fullDiscount){
          const price=precoShopee(r[list]);
          if(price!==null)update(i,sale,Math.round(price*100)/100,key);
          else issues.push([key,'Preço de cadastro inválido; venda anterior preservada.']);
        }

      });
      if(!matched)throw Error('Nenhuma variação com preço válido corresponde à base.');
      for(const key of source.present)if(!seen.has(key))issues.push([key,'Variação ausente na base.']);
    } else{

      const source=mlSource(X,w),base=mlBase(t,formulas);
      mlConferirConta_(base,source);
      if(mode==='dimensoes'){

        const ids=known(x=>String(x).trim().toUpperCase());
        source.records=source.records.filter(r=>{
          if(ids.has(r.id))return true;
          source.issues.push([r.key,'Dimensões','Cadastre o anúncio antes de importar dimensões.']);
          return false;
        });
      }
      const p=mlPlanejar_(mode,base,source);
      issues.push(...p.issues);
      // Dimensões só para linhas identificadas, sem criar cadastros incompletos.
       for(const [i,fields] of p.changes){

        if(mode==='dimensoes'&&(i>initial||!t.rows[i-1]?.[keyCol])){
          issues.push(['Linha '+i,'Dimensões','Variação ainda não cadastrada.']);
          continue;
        }
        const key=mlKey_(fields.get(keyCol)??t.rows[i-1]?.[keyCol],fields.get(mlHeader_(base,'Número da Variação'))??t.rows[i-1]?.[mlHeader_(base,'Número da Variação')]);
        for(const [j,v] of fields)update(i-1,j,v,key);
      }

    }
    const baseChanged=changes.length>0;
    return {
      table:t,changes,issues,added:t.rows.length-initial,report,baseChanged
    };
  }
  function workbook(X,preview,meta={}){

    const w=X.utils.book_new(),r=preview.report;
    const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
    const add=(name,rows)=>{

      const s=X.utils.aoa_to_sheet(rows.map((row,idx)=>idx===0?row:row.map(safeCellText)));
      s['!cols']=(rows[0]||[]).map((v,i)=>({
        wch:Math.min(42,Math.max(15,String(v??'').length+3))
      }));
      X.utils.book_append_sheet(w,s,name);
      return s;
    };
    if(r?.kind?.startsWith('abc')){

      if(r.kind==='abc-shopee'){

        add('Curva ABC por anúncio',[['ID do anúncio','Produto','Vendas pagas (R$)','Classe','Participação','Acumulado','Impressões','Cliques','Visitantes','CTR','Conversão de pedidos pagos','Unidades pagas'],...r.scores.map(p=>[p.id,p.titulo,p.receita,p.curva,p.participacao,p.acumulado,p.impressoes,p.cliques,p.visitantes,p.ctr,p.conversao,p.unidades])]);
      } else{

        const cols=['ID do anúncio','Variação','SKU','Produto','Descrição','Faturamento bruto (R$)','Repasse (R$)','Unidades','Classe','Participação','Acumulado','Identificação'];
        const row=p=>[p.id,p.varId||'',p.sku||'',p.title,p.label||'',p.revenue/100,p.repasse/100,p.units,p.curve,p.share,p.cumulative,p.match||''];
        add('ABC por anúncio',[cols,...r.model.byAd.map(row)]);
        add('ABC por variação',[cols,...r.model.byVar.map(row)]);
      }

    }
    if(r?.kind?.startsWith('finance')){

      const sh=r.kind==='finance-shopee',sum=sh?r.result.totals:r.model.stats;
      const summary=[
      ['Demonstrativo gerencial estimado','Valor'],
      ['Loja',meta.shop||''],['Marketplace',sh?'Shopee':'Mercado Livre'],
      ['Período',r.period],['Arquivo',meta.filename||''],
      [sh?'Faturamento pago':'Faturamento bruto', (sh?sum.total:sum.revenue)/100],
      [sh?'Receita considerada':'Repasse total do relatório',sh?sum.covered/100:sum.repasse/100],
      ['Resultado antes das despesas manuais',0],
      ['Faturamento excluído da apuração',0],
      ['Ads'],...(sh?[['Comissão de afiliados']]:[]),['Outras despesas 1'],['Outras despesas 2'],['Outras despesas 3'],
      ['Resultado após despesas',0],
      ['Edite as despesas em valores positivos; informe 0 quando não houver. O resultado considera apenas vendas com dados completos.'],
      [sh?'Taxas, frete e impostos estimados com os dados da base.':'Repasse = Total (BRL) do relatório. Frete cotado por API não entra na apuração. Rateios de pacotes são estimativas.']
      ];
      const s=add('Demonstrativo',summary);
      const headers=['ID','ID de variação','Produto','Descrição','Unidades','Faturamento (R$)','Repasse (R$)','Custo unitário (R$)','Taxa Shopee','Frete unitário (R$)','Imposto (%)','CMV (R$)','Taxa (R$)','Frete (R$)','Imposto (R$)','Resultado (R$)','Situação','Motivo','Origem'];
      const detail=sh?r.result.detail.map(p=>[p[0],p[1],p[2],p[3],p[4],p[5],null,p[6],p[7],p[8],p[9],p[10],p[11],p[12],p[13],p[14],p[15],p[16],p[19]?'Ajuste de '+p[19]:''])
      :r.model.byVar.filter(p=>p.rows>0).map(p=>[p.id,p.varId,p.title,p.label,p.units,p.revenue/100,p.missingRepasse?null:p.repasse/100,p.cost,null,null,r.tax,null,null,null,null,null,p.revenue===0&&p.repasse===0&&!p.missingRepasse?'Sem venda':!p.baseRow?'Excluído':!p.missingRepasse&&p.units>0&&p.cost>0?'Incluído':'Excluído',p.reason||(p.missingRepasse?'Repasse ausente no relatório':!(p.cost>0)?'Custo unitário ausente ou inválido':''),[...p.methods].join('; '),!!p.baseRow]);
      if(sh)for(const p of r.result.pending.filter(x=>!x[1]))detail.push([p[0],'',p[2],p[3],null,p[5],null,null,null,null,null,null,null,null,null,null,'Excluído',p[6],'']);
      const d=add('Custos por Variação',[headers,...detail.map(p=>p.slice(0,headers.length))]);
      const set=(ws,a,f,v=0,z='"R$" #,##0.00')=>{
        ws[a]={
          t:typeof v==='string'?'s':'n',v,f,...(z?{
            z
          }:{})
        };
      };
      const payable=sh?5:6;
      let subtotal=0,excluded=0;
      detail.forEach((p,i)=>{

        const n=i+2,units=p[4];
        // Match state is immutable. Editing a cost can resolve a cost issue, never an identity issue.
         const linked=sh?!!p[1]&&!/não cadastrada|duplicado|difere do relatório/i.test(p[17]||''):p[19];
        const valid=p[16]==='Incluído';
        const terms=sh?`,ISNUMBER(I${n}),I${n}>=0,I${n}<=1,ISNUMBER(J${n}),J${n}>=0`:`,ISNUMBER(G${n})`;
        const rule=`AND(${linked?'TRUE':'FALSE'},ISNUMBER(E${n}),E${n}>0,F${n}>0,ISNUMBER(H${n}),H${n}>0,ISNUMBER(K${n}),K${n}>=0,K${n}<=1${terms})`;
        set(d,'Q'+n,`IF(AND(F${n}=0,G${n}=0,E${n}=0),"Sem venda",IF(${rule},"Incluído","Excluído"))`,p[16],null);
        const ok=`Q${n}="Incluído"`,cmv=valid?Math.round(units*p[7]*100)/100:0,imposto=valid?Math.round(p[5]*p[10]*100)/100:0;
        const fee=sh&&valid?p[12]:0,freight=sh&&valid?p[13]:0;
        set(d,'L'+n,`IF(${ok},ROUND(E${n}*H${n},2),0)`,cmv);
        if(sh){
          set(d,'M'+n,`IF(${ok},ROUND(F${n}*I${n},2),0)`,fee);
          set(d,'N'+n,`IF(${ok},ROUND(E${n}*J${n},2),0)`,freight);
        }
        set(d,'O'+n,`IF(${ok},ROUND(F${n}*K${n},2),0)`,imposto);
        const net=valid?p[payable]-cmv-fee-freight-imposto:0;
        subtotal+=net;
        if(!valid)excluded+=p[5];
        set(d,'P'+n,`IF(${ok},ROUND(${sh?'F':'G'}${n}-SUM(L${n}:O${n}),2),0)`,Math.round(net*100)/100);
        for(const col of ['I','K'])if(d[col+n])d[col+n].z='0.00%';
      });
      const last=Math.max(2,detail.length+1),ref="'Custos por Variação'!";
      if(sh)set(s,'B7',`SUMIF(${ref}Q2:Q${last},"Incluído",${ref}F2:F${last})`,sum.covered/100);
      set(s,'B8',`SUM(${ref}P2:P${last})`,Math.round(subtotal*100)/100);
      set(s,'B9',`B6-SUMIF(${ref}Q2:Q${last},"Incluído",${ref}F2:F${last})`,Math.round(excluded*100)/100);
      const end=sh?14:13,out=end+1;
      set(s,'B'+out,`IF(AND(COUNT(B10:B${end})=${end-9},MIN(B10:B${end})>=0),B8-SUM(B10:B${end}),"Informe as despesas")`,'Informe as despesas',null);
      s.B6.z='"R$" #,##0.00';
      s.B7.z='"R$" #,##0.00';
    }
    add('Revisão',[['Loja',meta.shop||''],['Arquivo',meta.filename||''],['Identificador','Campo','Valor anterior','Valor proposto'],...preview.changes]);
    add('Pendências',[['Identificador','Campo ou motivo','Motivo'],...preview.issues]);
    return w;
  }
  function isMlCatalog(X,w){
    if(!w||!Array.isArray(w.SheetNames))return false;
    if(w.Sheets['SKUs e Custos']&&w.Sheets['Custos - Cliente'])return false;
    const name=w.SheetNames.find(s=>abcNorm(s)==='anuncios');
    if(!name||!w.Sheets[name]?.['!ref'])return false;
    const row0=X.utils.sheet_to_json(w.Sheets[name],{
      header:1,defval:null,raw:true,range:{s:{r:0,c:0},e:{r:0,c:60}},blankrows:true
    })[0]||[];
    const keys=new Set(row0.map(v=>String(v??'').trim()));
    return keys.has('ITEM_ID')&&(keys.has('TITLE')||keys.has('PRICE')||keys.has('VARIATION_ID')||keys.has('SKU')||keys.has('FEE_PER_SALE'));
  }
  function buildMlBase(X,w,savedTable,options={}){
    const source=mlSource(X,w);
    const headers=[
      'Código do Anúncio','Número do Produto','Número da Variação','Código do Produto (SKU)',
      'SKU Interno','Nome da Variação','Curva ABC','Produto',
      'Preço de Cadastro','Preço de Venda','Preço de Custo Total','Lucro Atual','Lucro Atual (%)',
      'Forma de Envio','Tarifa de Venda','Custo de Envio',
      ...dims
    ];
    const savedMap=new Map();
    if(savedTable&&Array.isArray(savedTable.headers)&&Array.isArray(savedTable.rows)){
      const sc=mlvCols_(savedTable.headers);
      const colId=sc.get(mlvNorm_('Código do Anúncio'));
      const colVar=sc.get(mlvNorm_('Número da Variação'))??sc.get(mlvNorm_('ID de Variação'));
      if(colId!==undefined){
        savedTable.rows.forEach(r=>{
          const k=mlKey_(r[colId],colVar!==undefined?r[colVar]:'');
          if(!savedMap.has(k))savedMap.set(k,{
            skuInt:mlvVal_(r,sc,'SKU Interno'),
            abc:mlvVal_(r,sc,'Curva ABC'),
            freight:mlvVal_(r,sc,'Custo de Envio')
          });
        });
      }
    }
    let withPrice=0,withPromo=0,withFee=0,withDims=0;
    const rows=source.records.map(rec=>{
      const prev=savedMap.get(rec.key);
      const price=mlPos_(rec.price);
      const promo=mlPos_(rec.sale);
      const sale=promo!==null?promo:price;
      const fee=rec.fee!==null?rec.fee:null;
      const dimVals=rec.dims.map(v=>mlPos_(v));
      if(price!==null)withPrice++;
      if(promo!==null)withPromo++;
      if(fee!==null)withFee++;
      if(dimVals.every(v=>v!==null))withDims++;
      const freightPrev=prev&&mlPos_(prev.freight)!==null?mlPos_(prev.freight):null;
      return [
        rec.id,
        rec.product||null,
        rec.variation||null,
        rec.sku||null,
        prev&&String(prev.skuInt??'').trim()?String(prev.skuInt).trim():null,
        rec.name&&rec.name!=='-'?rec.name:null,
        prev&&String(prev.abc??'').trim()?String(prev.abc).trim():null,
        rec.title||null,
        price,
        sale,
        null,
        null,
        null,
        rec.shipping||null,
        fee,
        freightPrev,
        dimVals[0],
        dimVals[1],
        dimVals[2],
        dimVals[3]
      ];
    });
    const finance=savedTable?.finance&&savedTable.finance.market==='ml'
      ?structuredClone(savedTable.finance)
      :{market:'ml',rates:[0,0,0],costs:[],feeRules:[],freightRules:[],bands:[]};
    finance.feeRules=[];
    finance.freightRules=[];
    const next={
      headers,
      rows,
      source:(options.filename||'Anúncios ML')+' · Anúncios ('+source.ads+' anúncios · '+rows.length+' linhas)',
      finance
    };
    if(globalThis.BaseFinance)globalThis.BaseFinance.recalc(next);
    return {
      table:next,
      issues:source.issues,
      summary:{
        ads:source.ads,
        rows:rows.length,
        withPrice,
        withPromo,
        withFee,
        withDims,
        preserved:savedMap.size
      }
    };
  }
  const api={
    plan,workbook,dims,isMlCatalog,buildMlBase,lerFonteShopee:msLerFonte,lerDescontosShopee:mapaDiscountShopee
  };
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.MarketplaceImports=api;
})(typeof window==='undefined'?globalThis:window);

/* === js/core/shopee-sku-core.js === */

;
(function(root,factory){

  const api=typeof module==='object'&&module.exports?factory(require('./sheets-core'),require('./marketplace-imports-core')):factory(root.SheetCenter,root.MarketplaceImports);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ShopeeSkuCore=api;
})(typeof window==='undefined'?globalThis:window,function(S,M){

  'use strict';
  const HEADERS=['ID de Anúncio','ID de Variação','Produto','Nome da Variação','Código do Produto (SKU)','SKU Interno','Preço de Cadastro','Preço de Venda','Preço de Custo Total','Lucro Atual','Lucro Atual (%)','Taxa Shopee','Frete'];
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
  const text=v=>String(v??'').trim(),clone=v=>structuredClone(v);
  const sizes=[['super king','SKI'],['queen','QUE'],['king','KIN'],['casal','CAS'],['solteiro','SOL'],['viuva','VIU'],['berco','BER']];
  const materials=[['antiderrapante','EMB'],['emborrachado','EMB'],['oxford','OXF'],['cetim','CET'],['jacquard','JAC'],['microfibra','MIC'],['pelucia','PEL'],['algodao','ALG'],['percal','PER'],['malha','MAL'],['impermeavel','IMP']];
  const colors=new Set(('branco branca brancos brancas preto preta pretos pretas cinza cinzas bege beje azul azuis vermelho vermelha vermelhos vermelhas verde verdes rosa rosas amarelo amarela amarelos amarelas marrom marrons roxo roxa roxos roxas lilas laranja laranjas vinho bordo nude creme palha areia gelo off white offwhite prata dourado dourada dourados douradas douradas ouro chumbo grafite caramelo caqui terracota mostarda coral salmao turquesa rose lavanda fendi taupe cappuccino chocolate tabaco pessego petroleo royal marinho militar oliva musgo claro clara claros claras escuro escura escuros escuras mescla colorido colorida multicolor sortido sortida cores cor').split(' '));
  const stop=new Set(('kit kits jogo jogos conjunto conjuntos pecas peca pcs pc un unidade unidades promocao oferta luxo barato anti frizz para com sem de da do das dos em e c').split(' '));
  const families={
    passadeira:'TAP',passadeiras:'TAP',tapete:'TAP',tapetes:'TAP',lencol:'LEN',lencois:'LEN',fronha:'FRO',fronhas:'FRO',cortina:'COR',cortinas:'COR',toalha:'TOA',toalhas:'TOA',almofada:'ALM',almofadas:'ALM',colcha:'COL',colchas:'COL',edredom:'EDR',edredons:'EDR',capa:'CAP',capas:'CAP'
  };
  const words=s=>norm(s).replace(/[^a-z0-9]+/g,' ');
  const has=(s,term)=>new RegExp('(?:^|\\s)'+term.replace(/ /g,'\\s+')+'(?:\\s|$)').test(words(s));
  function quantity(s){

    const re=/(?:\b(?:kit|jogo|conjunto)\s*(?:com\s*|c\s*\/\s*)?|\bc\s*\/\s*)(\d+)\b|\b(\d+)\s*(?:pecas?|pcs?|un(?:idades?)?)\b/g;
    for(const m of norm(s).matchAll(re)){
      const n=Number(m[1]||m[2]);
      if(Number.isSafeInteger(n)&&n>1)return 'KIT'+n;
    }
    return 'UN';
  }
  const dimensionPattern=()=>/(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(mm|cm|m)?\b/g;
  function size(s){

    for(const [term,code] of sizes)if(has(s,term))return code;
    for(const m of norm(s).matchAll(dimensionPattern())){

      const cm=(value,unit)=>{
        const n=Number(value.replace(',','.'));
        return Math.round(n*(unit==='mm'?.1:unit==='m'||!unit&&n<15?100:1));
      };
      const a=cm(m[1],m[2]||m[4]),b=cm(m[3],m[4]||m[2]);
      if(Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>0&&b>0)return Math.max(a,b)+'X'+Math.min(a,b);
    }
    return null;
  }
  function material(s){
    for(const [term,code] of materials)if(has(s,term))return code;
    return null;
  }
  function radical(title){

    let s=norm(title).replace(dimensionPattern(),' ');
    for(const [term] of [...sizes,...materials])s=s.replace(new RegExp('\\b'+term.replace(/ /g,'\\s+')+'\\b','g'),' ');
    const found=[];
    for(const word of s.match(/[a-z]+/g)||[]){

      if(word.length<3||stop.has(word)||colors.has(word)||['cm','mm','fios'].includes(word))continue;
      const code=families[word]||word.slice(0,3).toUpperCase();
      if(!found.includes(code))found.push(code);
      if(found.length===2)break;
    }
    return found.join('')||'PROD';
  }
  function analisarSku(title,variation=''){

    const blocks=[quantity(text(variation)+' '+text(title)),radical(title),size(variation)||size(title)||'PAD',material(variation)||material(title)||'GER'];
    return {
      sku:blocks.join('-'),blocks,status:blocks[2]==='PAD'&&blocks[3]==='GER'?'Revisar':'Gerado'
    };
  }
  function parseSku(value){

    const sku=norm(value).toUpperCase(),blocks=sku.split('-');
    if(blocks.length!==4||!(/^(?:UN|KIT[1-9]\d*)$/.test(blocks[0]))||blocks[0]==='KIT1'||!(/^(?:[A-Z]{3}|[A-Z]{6}|PROD)$/.test(blocks[1]))||!(/^(?:SKI|QUE|KIN|CAS|SOL|VIU|BER|PAD|[1-9]\d*X[1-9]\d*)$/.test(blocks[2]))||!(/^[A-Z]{3}$/.test(blocks[3])))throw Error('Use SKU Interno em 4 blocos: UN ou KITN-PRODUTO-TAMANHO-MATERIAL.');
    if(blocks[2].includes('X')){
      const [a,b]=blocks[2].split('X').map(Number);
      if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<b)throw Error('No tamanho, informe MAIORXMenor em centímetros (ex.: 200X140).');
    }
    return {
      sku,blocks
    };
  }
  function safeId(value){
    const s=S.id(value).replace(/\.0+$/,'');
    if(!/^\d+$/.test(s))throw Error('ID ausente ou inválido: '+s);
    return s.replace(/^0+(?=\d)/,'');
  }
  const sourceAliases=[['et_title_product_id','ID de Anúncio','ID do Produto'],['et_title_variation_id','ID de Variação','Variante Identificador'],['et_title_product_name','Produto','Nome do Produto'],['et_title_variation_name','Nome da Variação','Nome'],['et_title_variation_price','Preço de Cadastro','Preço'],['et_title_variation_sku','Código do Produto (SKU)','SKU']];
  function sourceHeader(rows){

    for(let i=0;i<Math.min(100,rows.length);i++){

      const h=rows[i]||[];
      if(!sourceAliases[0].some(n=>h.some(v=>S.norm(v)===S.norm(n))))continue;
      const cols=sourceAliases.map((aliases,k)=>{
        const hits=h.map((v,j)=>aliases.some(a=>S.norm(a)===S.norm(v))?j:-1).filter(j=>j>=0);
        if(hits.length>1||!hits.length&&k<5)throw Error('Cabeçalho ausente ou ambíguo: '+aliases[1]);
        return hits[0]??-1;
      });
      return {
        row:i,cols
      };
    }
    return null;
  }
  function lerFonteShopee(X,w,options={}){

    const names=options.sheetName?[options.sheetName]:w.SheetNames,found=[];
    for(const name of names){
      if(!w.Sheets[name])throw Error('Aba não encontrada.');
      const rows=X.utils.sheet_to_json(w.Sheets[name],{
        header:1,defval:null,raw:true
      }),header=sourceHeader(rows);
      if(header)found.push({
        name,rows,header
      });
    }
    if(found.length!==1)throw Error('Selecione uma única aba de catálogo Shopee mass_update_sales com IDs, produto, variação e preço.');
    const {
      name,rows,header
    }
    =found[0],adapted=[sourceAliases.map(a=>a[0])];
    let started=false;
    for(let i=header.row+1;i<rows.length;i++){

      const row=rows[i];
      if(!row.some(v=>v!=null&&text(v)!==''))continue;
      const r=header.cols.map(j=>j<0?'':row[j]??'');
      if(!started&&r.every(v=>!text(v)))continue;
      // Only named instruction/header rows may precede the catalogue. Never skip a malformed ID.
       if(!started&&/^(?:sales_info(?:_|$)|et_(?:title|instruction)_)/i.test(text(r[0])))continue;
      if(!started&&sourceAliases[0].some(a=>S.norm(a)===S.norm(r[0])))continue;
      if(!started&&[0,1,2,3,5].every(j=>!text(r[j]))&&/^(?:obrigatorio|opcional|insira|preencha)\b/.test(norm(r[4])))continue;
      try{
        r[0]=safeId(r[0]);
        r[1]=safeId(r[1]);
      } catch(e){
        throw Error('Fonte, linha '+(i+1)+': '+e.message);
      }
      started=true;
      adapted.push(r);
    }
    // Reuse the price, title and duplicate validation of the existing importer.
     return {
      name,records:[...M.lerFonteShopee(adapted).values()]
    };
  }
  const discountHeaders=['ID do produto','ID de variação','Preço de desconto'];
  function lerPromocoesShopee(X,sources){

    const records=new Map(),files=[];
    for(const [fileIndex,source] of sources.entries()){

      const w=source.w,name=source.name||'Promoção '+(fileIndex+1),sheets=[];
      if(!w||!Array.isArray(w.SheetNames))throw Error('Planilha de promoção inválida: '+name);
      for(const sheetName of w.SheetNames){

        const rows=X.utils.sheet_to_json(w.Sheets[sheetName],{
          header:1,raw:true,defval:null
        });
        for(let i=0;i<Math.min(rows.length,100);i++){

          const h=rows[i]||[];
          if(!discountHeaders.every(label=>h.some(v=>S.norm(v)===S.norm(label))))continue;
          const cols=discountHeaders.map(label=>{
            const found=h.map((v,j)=>S.norm(v)===S.norm(label)?j:-1).filter(j=>j>=0);
            if(found.length!==1)throw Error(name+': cabeçalho ambíguo: '+label);
            return found[0];
          });
          sheets.push({
            sheetName,rows,header:i,cols
          });
          break;
        }

      }
      if(sheets.length!==1)throw Error(name+': use uma única aba discount_nominate com ID do produto, ID de variação e Preço de desconto.');
      const {
        rows,header,cols
      }
      =sheets[0],adapted=[discountHeaders],lines=[];
      for(let i=header+1;i<rows.length;i++){

        const row=rows[i];
        if(!row.some(v=>v!=null&&text(v)))continue;
        try{
          const id=safeId(row[cols[0]]),variation=safeId(row[cols[1]]),price=moneyValue(row[cols[2]]);
          if(price===null)throw Error('Preço de desconto inválido para '+id+'|'+variation+'. Informe um valor positivo com até duas casas decimais.');
          adapted.push([id,variation,price]);
          lines.push(i+1);
        } catch(e){
          throw Error(name+', linha '+(i+1)+': '+e.message);
        }

      }
      if(!lines.length)throw Error(name+': nenhuma promoção informada. Use a opção “Sem promoções ativas” se a loja não possui descontos.');
      let parsed;
      try{
        parsed=M.lerDescontosShopee(adapted);
      } catch(e){
        throw Error(name+': '+e.message);
      }
      if(parsed.issues.length)throw Error(name+': preço de desconto inválido para '+parsed.issues.slice(0,3).map(x=>x[0]).join(', ')+'. Corrija a planilha antes de atualizar os preços.');
      for(const [key,cents] of parsed.map){

        const previous=records.get(key);
        if(previous&&previous.cents!==cents)throw Error('Preços de desconto conflitantes para '+key+' em “'+previous.source+'” e “'+name+'”. Confira qual promoção está ativa.');
        if(!previous)records.set(key,{
          key,cents,source:name
        });
      }
      files.push(name);
    }
    return {
      records,files
    };
  }
  function aplicarPromocoesShopee(X,table,sources=[],options={}){

    if(options.noPromotions&&sources.length)throw Error('Escolha as planilhas de descontos ou a opção sem promoções ativas.');
    if(!sources.length&&!options.noPromotions)throw Error('Carregue as promoções ativas ou informe que a loja não tem promoções.');
    const t=canonical(table),{
      records,files
    }
    =lerPromocoesShopee(X,sources),known=new Set(),origins=[],changes=[];
    for(const r of t.rows){
      const key=safeId(r[0])+'|'+safeId(r[1]);
      if(known.has(key))throw Error('Chave duplicada na base: '+key);
      known.add(key);
    }
    const unmatched=[...records.values()].filter(r=>!known.has(r.key)).map(r=>({
      key:r.key,price:r.cents/100,source:r.source
    }));
    if(records.size&&unmatched.length===records.size)throw Error('Nenhuma variação das promoções corresponde à base desta loja. Confira os arquivos antes de atualizar os preços.');
    let discounted=0,regular=0;
    t.rows.forEach((r,i)=>{

      const key=safeId(r[0])+'|'+safeId(r[1]),discount=records.get(key);
      // The catalogue is authoritative for list price; the optional original-price column is ignored.
       const list=moneyValue(r[6]);
      if(list===null||list<=0)throw Error('Preço de cadastro inválido para '+key+'. Corrija a base antes de atualizar as promoções.');
      const price=discount?discount.cents/100:list,origin=discount?'Promoção ativa':'Preço de cadastro';
      if(discount&&price>list)throw Error('Preço de desconto maior que o cadastro para '+key+'. Confira o catálogo e a promoção.');
      if(t.protectedCells?.[i]?.includes(7)&&moneyValue(r[7])!==price)throw Error('Preço de venda protegido por fórmula para '+key+'. Revise a base de origem antes de atualizar as promoções.');
      if(moneyValue(r[7])!==price)changes.push({
        key,before:r[7],after:price
      });
      if(!t.protectedCells?.[i]?.includes(7))r[7]=price;
      origins.push(origin);
      if(discount)discounted++;
      else regular++;
    });
    return {
      table:t,origins,prices:{
        mode:options.noPromotions?'none':'discounts',discounted,regular,changed:changes.length,unmatched,sources:files
      }

    };
  }
  function moneyValue(v){

    if(v==null||text(v)==='')return null;
    if(typeof v==='number')return Number.isFinite(v)&&v>0&&Number.isSafeInteger(Math.round(v*100))&&Math.abs(v*100-Math.round(v*100))<.00001?Math.round(v*100)/100:null;
    let s=text(v).replace(/^R\$\s*/,'').replace(/\s/g,'');
    if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
    if(!/^\d+(?:\.\d{1,2})?$/.test(s))return null;
    return moneyValue(Number(s));
  }
  const emptyFinance=()=>({
    market:'shopee',rates:[0,0,0],costs:[],feeRules:[],freightRules:[],bands:[]
  });
  function canonical(saved){

    if(!saved)return {
      headers:HEADERS.slice(),rows:[],finance:emptyFinance()
    };
    S.validateTable(saved);
    if(saved.finance&&saved.finance.market!=='shopee')throw Error('A base salva não pertence à Shopee.');
    const old=saved.headers.map(S.norm),indices=HEADERS.map(h=>old.indexOf(S.norm(h)));
    if(indices[0]<0||indices[1]<0)throw Error('A base salva precisa dos IDs de anúncio e variação para atualizar com segurança.');
    const extras=old.map((h,i)=>!HEADERS.some(c=>S.norm(c)===h)?i:-1).filter(i=>i>=0),map=[...indices,...extras];
    const t={
      ...clone(saved),headers:[...HEADERS,...extras.map(i=>saved.headers[i])],rows:saved.rows.map(r=>map.map(i=>i<0?null:r[i]??null)),finance:saved.finance?clone(saved.finance):emptyFinance()
    };
    if(saved.protectedCells)t.protectedCells=Object.fromEntries(Object.entries(saved.protectedCells).map(([i,cols])=>[i,cols.map(c=>map.indexOf(c)).filter(c=>c>=0)]));
    // A value-only legacy base can already contain costs. Retain them in the SKU lookup.
     if(!saved.finance){

      const costs=new Map();
      for(const r of t.rows)if(r[8]!=null&&text(r[8])!==''){

        const sku=text(r[5]);
        if(!sku)throw Error('Custo existente sem SKU Interno. Vincule o custo antes de importar.');
        if(costs.has(sku)&&costs.get(sku)!==r[8])throw Error('Custos conflitantes para o SKU '+sku+'. Revise a base salva.');
        costs.set(sku,r[8]);
      }
      t.finance.costs=[...costs].map(([sku,cost])=>[sku,cost,null]);
    }
    return t;
  }
  function prepararPreviaShopee(X,w,saved=null,options={}){

    const source=lerFonteShopee(X,w,options),table=canonical(saved),items=[],known=new Map();
    table.rows.forEach((row,i)=>{

      const key=safeId(row[0])+'|'+safeId(row[1]);
      if(known.has(key))throw Error('Chave duplicada na base salva: '+key);
      known.set(key,i);
      const generated=analisarSku(row[2],row[3]);
      items.push({
        key,index:i,status:'Existente',blocks:generated.blocks,group:safeId(row[0])+'|'+generated.blocks[2]+'|'+generated.blocks[3],imported:false,edited:false
      });
    });
    for(const rec of source.records){

      const key=rec.id+'|'+rec.variacao,generated=analisarSku(rec.titulo,rec.nome);
      let i=known.get(key);
      if(i!==undefined){

        const r=table.rows[i],protectedCols=new Set(table.protectedCells?.[i]||[]);
        for(const [j,v] of [[2,rec.titulo],[3,rec.nome],[4,rec.sku],[6,rec.preco]])if(!protectedCols.has(j)&&(j!==4||v!==''))r[j]=v;
        const actual=analisarSku(r[2],r[3]);
        Object.assign(items[i],{
          blocks:actual.blocks,group:rec.id+'|'+actual.blocks[2]+'|'+actual.blocks[3],imported:true
        });
      } else{

        i=table.rows.length;
        known.set(key,i);
        const r=Array(table.headers.length).fill(null);
        [rec.id,rec.variacao,rec.titulo,rec.nome,rec.sku,generated.sku,rec.preco,rec.preco].forEach((v,j)=>r[j]=v);
        table.rows.push(r);
        items.push({
          key,index:i,status:generated.status,blocks:generated.blocks,group:rec.id+'|'+generated.blocks[2]+'|'+generated.blocks[3],imported:true,edited:false
        });
      }

    }
    table.source=[options.filename,source.name].filter(Boolean).join(' · ');
    S.validateTable(table);
    const promotions=options.promotions||[];
    if(promotions.length||options.noPromotions){

      const result=aplicarPromocoesShopee(X,table,promotions,{
        noPromotions:options.noPromotions
      });
      items.forEach((item,i)=>item.priceOrigin=result.origins[i]);
      return {
        table:result.table,items,prices:result.prices
      };
    }
    items.forEach(item=>item.priceOrigin=item.status==='Existente'?'Preço mantido':'Preço de cadastro');
    return {
      table,items
    };
  }
  function resumo(preview){

    return {
      parents:new Set(preview.items.map(x=>x.key.split('|')[0])).size,variations:preview.items.length,existing:preview.items.filter(x=>x.status==='Existente').length,generated:preview.items.filter(x=>x.status==='Gerado').length,review:preview.items.filter(x=>x.status==='Revisar').length,retained:preview.items.filter(x=>!x.imported).length
    };
  }
  function editarSku(preview,index,value){

    const item=preview.items[index];
    if(!item)throw Error('Variação não encontrada.');
    const {
      sku
    }
    =parseSku(value),group=preview.items.filter(x=>x.group===item.group);
    if(group.some(x=>preview.table.protectedCells?.[x.index]?.includes(5)))throw Error('O grupo contém SKU Interno protegido por fórmula. Revise a base de origem.');
    const costs=preview.table.finance.costs,oldSkus=new Set(group.map(x=>text(preview.table.rows[x.index][5]))),related=costs.filter(r=>oldSkus.has(text(r[0]))||text(r[0])===sku);
    if(related.length&&new Set(related.map(r=>JSON.stringify(r.slice(1)))).size>1)throw Error('O grupo ou SKU de destino possui custos diferentes. Revise os custos antes de agrupar.');
    if(related.length&&!costs.some(r=>text(r[0])===sku))costs.push([sku,...clone(related[0].slice(1))]);
    for(const x of group){
      preview.table.rows[x.index][5]=sku;
      x.edited=true;
      if(x.status==='Revisar')x.status='Gerado';
    }
    return group.length;
  }
  function confirmarPrevia(preview){

    const table=clone(preview.table);
    S.validateTable(table);
    const seen=new Set();
    table.rows.forEach((r,i)=>{
      const key=safeId(r[0])+'|'+safeId(r[1]);
      if(seen.has(key))throw Error('Chave duplicada: '+key);
      seen.add(key);
      if(preview.items[i].status!=='Existente'||preview.items[i].edited)parseSku(r[5]);
    });
    return table;
  }
  return {
    HEADERS:HEADERS.slice(),analisarSku,gerarSku:(title,variation)=>analisarSku(title,variation).sku,parseSku,lerFonteShopee,lerPromocoesShopee,aplicarPromocoesShopee,prepararPreviaShopee,resumo,editarSku,confirmarPrevia
  };
});
