/* === js/core/flash-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.FlashPlanner=api;
})(globalThis,function(){

  'use strict';
  const norm=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  function number(v){
    if(typeof v==='number')return Number.isFinite(v)?v:null;
    let s=String(v??'').trim().replace(/R\$|\s/g,'');
    if(!s)return null;
    if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
    if(!/^\d+(?:\.\d+)?$/.test(s))return null;
    return Number(s);
  }
  function id(v){
    if(typeof v==='number'&&!Number.isSafeInteger(v))throw Error('ID numérico perdeu precisão. Exporte novamente com IDs em texto.');
    const s=String(v??'').trim();
    return /^\d+$/.test(s)?s:'';
  }
  const cents=v=>{
    const n=number(v);
    return n!==null&&n>=0&&Number.isSafeInteger(Math.round(n*100))?Math.round(n*100):null;
  };
  function index(headers,...names){
    return headers.findIndex(h=>names.map(norm).includes(norm(h)));
  }
  function parents(matrix){
    const h=matrix.findIndex(r=>index(r,'ID do Item')>=0&&index(r,'ID da Variação')>=0&&index(r,'Vendas (Pedido pago) (BRL)')>=0);
    if(h<0)throw Error('Envie parentskudetail da Shopee, com totais e IDs das variações.');
    const hs=matrix[h],m={
      product:index(hs,'ID do Item'),name:index(hs,'Produto'),variant:index(hs,'ID da Variação'),variation:index(hs,'Nome da Variação'),revenue:index(hs,'Vendas (Pedido pago) (BRL)'),orders:index(hs,'Produto Pago'),visits:index(hs,'Visitantes do Produto (Visita)'),clicks:index(hs,'Cliques Por Produto'),carts:index(hs,'Visitantes do Produto (Adicionar ao Carrinho)')
    };
    if(m.visits<0)throw Error('Faltam visitantes do produto para a seleção. Use o relatório parentskudetail completo.');
    const products=new Map(),variants=new Map();
    for(const r of matrix.slice(h+1)){
      const pid=id(r[m.product]);
      if(!pid)continue;
      const v=String(r[m.variant]??'').trim();
      if(v==='-'){
        if(products.has(pid))throw Error('Total do produto repetido: '+pid);
        const revenue=number(r[m.revenue]),orders=number(r[m.orders]),visits=number(r[m.visits]),carts=number(r[m.carts]);
        products.set(pid,{
          id:pid,name:String(r[m.name]||pid),revenue,orders,visits,carts,conversion:visits>0&&orders!==null?orders/visits:null
        });
      } else{
        const vid=id(r[m.variant]);
        if(!vid)continue;
        const key=pid+'|'+vid,entry={
          productId:pid,variantId:vid,variation:String(r[m.variation]??'').trim()
        };
        if(variants.has(key)&&norm(variants.get(key).variation)!==norm(entry.variation))throw Error('Variação repetida com nomes diferentes: '+vid);
        variants.set(key,entry);
      }

    }
    if(!products.size)throw Error('O relatório não contém totais dos produtos (variação “-”).');
    let acc=0;
    const list=[...products.values()].sort((a,b)=>(b.revenue||0)-(a.revenue||0)||a.id.localeCompare(b.id)),total=list.reduce((s,p)=>s+(p.revenue||0),0);
    list.forEach((p,i)=>{
      acc+=p.revenue||0;
      p.cls=!(p.revenue>0)?'Sem vendas':i===0||acc/total<=.8?'A':acc/total<=.95?'B':'C';
    });
    return {
      products:list,variants:[...variants.values()]
    };
  }
  function promotions(matrix,source){
    const h=matrix.findIndex(r=>index(r,'ID do Produto')>=0&&index(r,'Preço Descontado(R$)','Preço Descontado (R$)','Preço de desconto')>=0);
    if(h<0)throw Error(source+': não encontrei as colunas de produto e preço de desconto. Envie o relatório Produto Pago ou o arquivo discount_nominate da Shopee.');
    const hs=matrix[h],m={
      product:index(hs,'ID do Produto'),variantId:index(hs,'ID de variação','ID da variação'),variation:index(hs,'Variação','Variação de nome. (Opcional)'),original:index(hs,'Preço Original(R$)','Preço Original (R$)','Preço original (opcional)','Preço original'),price:index(hs,'Preço Descontado(R$)','Preço Descontado (R$)','Preço de desconto')
    };
    return matrix.slice(h+1).flatMap((r,i)=>{
      const pid=id(r[m.product]);
      if(!pid)return [];
      const original=m.original>=0?cents(r[m.original]):null,promo=cents(r[m.price]);
      if(!(promo>0&&(original===null||original>0&&promo<=original)))throw Error(source+': preço inválido na linha '+(h+i+2));
      const variantId=id(r[m.variantId]);
      if(m.variantId>=0&&!variantId)throw Error(source+': ID de variação inválido na linha '+(h+i+2));
      return [{
        productId:pid,variantId,variation:String(r[m.variation]??'').trim(),original,promo,source,line:h+i+2
      }];
    });
  }
  function recommend(products,minVisits=30){
    if(!Number.isSafeInteger(minVisits)||minVisits<1)throw Error('Informe um mínimo de visitantes inteiro, maior que zero.');
    const eligible=products.filter(p=>p.visits>=minVisits&&p.revenue!==null&&p.orders!==null),rank=(p,k)=>eligible.filter(q=>(q[k]??0)<(p[k]??0)).length/Math.max(eligible.length,1);
    const solid=eligible.filter(p=>p.orders>0&&p.revenue>0&&p.conversion!==null).map(p=>({
      ...p,group:'Comprovado',score:.45*rank(p,'revenue')+.35*rank(p,'orders')+.2*rank(p,'conversion'),reason:`Classe ${p.cls} · vendas, pedidos e conversão`
    })).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,15),taken=new Set(solid.map(p=>p.id));
    const opportunities=eligible.filter(p=>!taken.has(p.id)).map(p=>({
      ...p,group:'Teste',score:.65*rank(p,'visits')+.35*rank(p,'carts'),reason:'Interesse por visitas/carrinho; revisar preço, frete e anúncio'
    })).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id)).slice(0,5);
    return [...solid,...opportunities];
  }
  function offers(selected,variants,promos){
    const output=[];
    for(const p of selected){
      const vs=variants.filter(v=>v.productId===p.id),ps=promos.filter(r=>r.productId===p.id),names=new Map();
      for(const v of vs){
        const k=norm(v.variation);
        if(!names.has(k))names.set(k,[]);
        names.get(k).push(v);
      }
      const add=(v,prices,ambiguous=false)=>{
        const choices=[];
        for(const q of prices){
          const old=choices.find(x=>x.original===q.original&&x.promo===q.promo);
          if(old)old.sources.push(q.source);
          else choices.push({
            ...q,sources:[q.source]
          });
        }
        const choice=choices.length===1&&!ambiguous?choices[0]:null;
        output.push({
          productId:p.id,name:p.name,group:p.group||'Manual',variation:v.variation,variantId:ambiguous?'':v.variantId||'',choices,conflict:choices.length>1||ambiguous,original:choice?.original??null,promo:choice?.promo??null,final:choice?choice.promo-1:null,included:!!choice,reviewed:false
        });
      };
      for(const v of vs){

        const sameName=ps.filter(q=>!q.variantId&&norm(q.variation)===norm(v.variation));
        const exact=ps.filter(q=>q.variantId&&q.variantId===v.variantId);
        const ambiguous=(names.get(norm(v.variation))||[]).length>1;
        add(v,ambiguous&&exact.length?exact:[...exact,...sameName],ambiguous&&!exact.length&&sameName.length>0);
      }
      for(const q of ps){
        if(q.variantId||names.has(norm(q.variation)))continue;
        if(output.some(o=>o.productId===p.id&&norm(o.variation)===norm(q.variation)))continue;
        add({
          variation:q.variation,variantId:''
        },ps.filter(x=>!x.variantId&&norm(x.variation)===norm(q.variation)),true);
      }
      if(!vs.length&&!ps.some(q=>!q.variantId))add({
        variation:'Sem variação identificada',variantId:''
      },[],true);
    }
    return output;
  }
  function apply(row,mode,value){
    if(mode==='price')row.final=cents(value);
    else if(mode==='amount'){
      const amount=cents(value);
      row.final=row.promo!==null&&amount!==null?row.promo-amount:null;
    } else if(mode==='percent'){
      const pct=number(value);
      row.final=row.original!==null&&pct!==null&&pct>=0&&pct<100?Math.round(row.original*(100-pct)/100):null;
    }
    row.reviewed=false;
    return row;
  }
  function errors(row){
    const e=[];
    if(!id(row.productId)||!id(row.variantId))e.push('ID de variação pendente');
    if(!(row.original>0&&row.promo>0&&row.promo<=row.original))e.push('Preços de referência pendentes');
    if(!Number.isSafeInteger(row.final)||row.final<=0)e.push('Preço final inválido');
    else{
      if(row.promo!==null&&row.final>=row.promo)e.push('Oferta deve ficar abaixo da promoção');
      if(row.original!==null&&row.final*100>row.original*99)e.push('Desconto total menor que 1%');
    }
    if(row.conflict&&!row.reviewed)e.push('Confirme a resolução do conflito');
    return e;
  }
  function exportRows(rows){
    const included=rows.filter(r=>r.included);
    if(new Set(included.map(r=>r.productId)).size>20)throw Error('O planejamento aceita até 20 produtos por exportação.');
    if(!included.length)throw Error('Selecione pelo menos uma variação para exportar.');
    const seen=new Set();
    for(const r of included){
      const e=errors(r);
      if(e.length)throw Error(r.name+' · '+r.variation+': '+e.join('; '));
      const key=r.productId+'|'+r.variantId;
      if(seen.has(key))throw Error('Produto e variação repetidos no arquivo de saída.');
      seen.add(key);
    }
    return [['ID do produto','ID de variação','Preço de desconto'],...included.map(r=>[r.productId,r.variantId,r.final/100])];
  }
  function workbook(X,rows){
    const w=X.utils.book_new(),s=X.utils.aoa_to_sheet(exportRows(rows).map(r=>r.map(safeCellText)));
    Object.keys(s).filter(k=>/^C\d+$/.test(k)&&k!=='C1').forEach(k=>s[k].z='0.00');
    X.utils.book_append_sheet(w,s,'Sheet');
    return w;
  }
  return {
    norm,number,id,cents,parents,promotions,recommend,offers,apply,errors,exportRows,workbook
  };
});

/* === js/core/operations-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.Operations=api;
})(globalThis,function(){

  'use strict';
  const text=v=>String(v??'').trim(),sku=v=>text(v).toUpperCase();
  function number(v){
    if(v===null||v===undefined||text(v)==='')return null;
    if(typeof v==='number')return Number.isFinite(v)?v:null;
    let s=text(v).replace(/R\$|\s/g,'');
    if(s.includes(','))s=s.replace(/\./g,'').replace(',','.');
    return /^[-+]?\d*(?:\.\d+)?$/.test(s)&&s!==''&&Number.isFinite(Number(s))?Number(s):null;
  }
  function positive(v,label,zero=true){
    const n=number(v);
    if(n===null||n<0||!zero&&n===0)throw Error(label+' inválido.');
    return n;
  }
  function promotion(price,cost,rate,fixed,margin,discount){
    price=positive(price,'Preço',false);
    cost=positive(cost,'Custo');
    rate=positive(rate,'Taxas');
    fixed=positive(fixed,'Tarifa fixa');
    margin=positive(margin,'Margem');
    discount=positive(discount,'Desconto');
    if(rate+margin>=100||discount>=100)throw Error('Taxas + margem e desconto devem ser inferiores a 100%.');
    const minimum=Math.ceil((cost+fixed)/(1-(rate+margin)/100)*100-1e-9)/100,sale=Math.round(price*(1-discount/100)*100)/100;
    if(sale<=0)throw Error('Preço da oferta arredondado para zero. Reduza o desconto.');
    const profit=sale*(1-rate/100)-cost-fixed;
    return {
      sale,minimum,maxDiscount:Math.max(0,Math.floor((1-minimum/price)*10000+1e-9)/100),profit,margin:profit/sale*100,viable:sale+1e-9>=minimum
    };
  }
  function promotionBatch(rows,columns,defaults,overrides={}){

    // Validate shared rules once; invalid product inputs become row-level pendencies.
     promotion(100,0,defaults.rate,defaults.fixed,defaults.margin,defaults.discount);
    return rows.map((row,index)=>{
      const values={
        price:row[columns.price],cost:row[columns.cost],...defaults,...(overrides[index]||{})
      };
      const item={
        index,sku:text(row[columns.sku]),name:columns.title>=0?text(row[columns.title]):'',product:columns.product>=0?text(row[columns.product]):'',variation:columns.variationId>=0?text(row[columns.variationId]):'',values
      };
      try{
        if(!item.sku)throw Error('SKU vazio.');
        for(const col of [columns.product,columns.variationId])if(col>=0&&typeof row[col]==='number'&&!Number.isSafeInteger(row[col]))throw Error('ID numérico sem precisão segura. Exporte como texto.');
        item.calculation=promotion(...['price','cost','rate','fixed','margin','discount'].map(k=>values[k]));
        item.status=item.calculation.viable?'Dentro da margem':'Abaixo da margem';
        item.reason='';
      } catch(e){
        item.calculation=null;
        item.status='Pendente';
        item.reason=e.message;
      }
      return item;
    });
  }
  function costs(base,source,skuCol,costCol,sourceSku,sourceCost){
    const groups=new Map,issues=[],changes=[];
    source.forEach((r,i)=>{
      const k=sku(r[sourceSku]);
      if(!k)return;
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push({
        value:number(r[sourceCost]),row:i+1
      });
    });
    base.forEach((r,i)=>{
      const k=sku(r[skuCol]),g=groups.get(k);
      let reason;
      if(!k)reason='SKU vazio';
      else if(!g)reason='Custo não encontrado';
      else if(g.length!==1)reason='SKU repetido na tabela de custos';
      else if(g[0].value===null||g[0].value<0)reason='Custo inválido';
      if(reason){
        issues.push([i+1,k,reason]);
        return;
      }
      if(number(r[costCol])!==g[0].value)changes.push({
        index:i,before:r[costCol],after:g[0].value,sku:k
      });
    });
    return {
      changes,issues
    };
  }
  function profitability(rows,c,rate,fixed){
    rate=positive(rate,'Taxas');
    fixed=positive(fixed,'Tarifa fixa');
    if(rate>=100)throw Error('Taxas devem ser inferiores a 100%.');
    return rows.map((r,i)=>{
      const revenue=number(r[c.revenue]),units=number(r[c.units]),cost=number(r[c.cost]);
      if(revenue===null||revenue<0||units===null||units<0||cost===null||cost<0)return [i+1,text(r[c.sku]),null,null,'Dados financeiros inválidos ou ausentes'];
      const profit=revenue*(1-rate/100)-units*(cost+fixed);
      return [i+1,text(r[c.sku]),profit,revenue?profit/revenue*100:null,profit<0?'Prejuízo':'Lucro estimado'];
    });
  }
  function replenish(rows,c,days,lead,safety){
    days=positive(days,'Dias do período',false);
    lead=positive(lead,'Prazo de entrega');
    safety=positive(safety,'Dias de segurança');
    const groups=new Map();
    rows.forEach(r=>{
      const k=sku(r[c.sku]);
      if(k)groups.set(k,(groups.get(k)||0)+1);
    });
    return rows.map((r,i)=>{
      const k=sku(r[c.sku]);
      if(!k||groups.get(k)>1)return [i+1,text(r[c.sku]),null,null,!k?'SKU vazio':'SKU repetido: consolide vendas e estoque antes de calcular'];
      const units=number(r[c.units]),stock=number(r[c.stock]);
      if(units===null||units<0||stock===null||stock<0)return [i+1,text(r[c.sku]),null,null,'Vendas ou estoque inválidos'];
      const daily=units/days;
      return [i+1,text(r[c.sku]),daily?stock/daily:null,Math.max(0,Math.ceil(daily*(lead+safety)-stock)),daily?'Calculado':'Sem vendas no período'];
    });
  }
  function weekly(revenue,investment,adRevenue){
    revenue=positive(revenue,'Faturamento');
    investment=positive(investment,'Investimento');
    adRevenue=positive(adRevenue,'Receita atribuída');
    return {
      revenue,investment,roas:investment?adRevenue/investment:null,tacos:revenue?investment/revenue*100:null
    };
  }
  function validate(rows,c,min,max){
    min=positive(min,'Título mínimo');
    max=positive(max,'Título máximo',false);
    if(min>max)throw Error('O limite mínimo supera o máximo.');
    const out=[];
    rows.forEach((r,i)=>{
      const issues=[],title=text(r[c.title]),price=number(r[c.price]);
      if(!text(r[c.sku]))issues.push('SKU vazio');
      if(!title)issues.push('Título vazio');
      else if([...title].length<min||[...title].length>max)issues.push('Título fora do limite ('+[...title].length+')');
      if(price===null||price<=0)issues.push('Preço ausente, inválido ou zerado');
      if(c.variation>=0&&!text(r[c.variation]))issues.push('Variação vazia');
      if(issues.length)out.push([i+1,text(r[c.sku]),title,issues.join('; ')]);
    });
    return out;
  }
  return {
    number,promotion,promotionBatch,costs,profitability,replenish,weekly,validate
  };
});
