/* === js/core/abc-core.js === */

;
(function (root, factory) {

  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MarketplaceABC = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {

  "use strict";
  const FIELD_ALIASES = {

    listingId: [
    "de anuncio", "id do anuncio", "id anuncio", "numero do anuncio", "n do anuncio", "anuncio",
    "anuncios com este produto", "codigo do anuncio", "id do item", "item id", "item_id", "mlb"
    ],
    parentSku: ["sku principal", "sku principle", "parent sku"],
    orders: ["n de vendas", "numero de vendas", "pedidos pagos", "pedidos pedido pago", "pedidos"],
    peq: ["peq"],
    visits: ["visitas", "visitantes do produto", "visitantes", "product visitors"],
    clicks: ["cliques em buscas", "cliques na busca", "cliques de pesquisa", "search clicks"],
    conversion: ["taxa de conversao", "taxa de conversao pedido pago", "conversion rate"],
    variationId: ["id da variacao", "id variacao", "variation id", "variation_id"],
    sku: [
    "sku da variacao", "sku principal", "sku principle", "sku", "seller sku", "sku vendedor",
    "sku do vendedor", "codigo do vendedor", "codigo sku"
    ],
    name: ["produto", "nome do produto", "titulo", "titulo do anuncio", "descricao do produto", "item"],
    revenue: [
    "receita por produtos brl", "receita por produtos",
    "vendas pedido pago brl", "vendas pedidos pagos brl", "vendas pedido realizado brl",
    "faturamento", "faturamento total", "receita", "receita total", "valor total", "total",
    "vendas ultimos 30 dias r", "vendas ult 30 dias r", "vendas r", "valor vendido",
    "valor da venda", "total pago", "subtotal", "total amount", "total_amount"
    ],
    units: [
    "unidades pedido pago", "unidades pedidos pagos", "unidades pedido realizado",
    "un vendidas", "unidades vendidas", "unidades vendidas ultimos 30 dias", "vendas ultimos 30 dias un",
    "quantidade vendida", "quantidade", "qtd", "itens vendidos", "units sold", "unidades"
    ]
  };
  function normalizeText(value) {

    return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR")
    .replace(/r\$/g, " r ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  }
  function toNumber(value) {

    if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
    let text = String(value ?? "").trim();
    if (!text) return NaN;
    text = text.replace(/\s/g, "").replace(/R\$/gi, "").replace(/[^0-9,.-]/g, "");
    if (!text) return NaN;
    const comma = text.lastIndexOf(",");
    const dot = text.lastIndexOf(".");
    if (/^-?\d{1,3}(\.\d{3})+$/.test(text)) text = text.replace(/\./g, "");
    else if (/^-?\d{1,3}(,\d{3})+$/.test(text)) text = text.replace(/,/g, "");
    else if (comma > dot) text = text.replace(/\./g, "").replace(",", ".");
    else if (dot > comma && comma >= 0) text = text.replace(/,/g, "");
    else if (comma >= 0) text = text.replace(",", ".");
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : NaN;
  }
  function aliasMatch(header, alias) {

    if (!header || !alias) return false;
    if (header === alias) return true;
    return alias.length >= 6 && header.includes(alias);
  }
  function detectColumns(headers) {

    const normalized = headers.map(normalizeText);
    const mapping = {};
    for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {

      let index = -1;
      for (const alias of aliases) {

        index = normalized.findIndex(header => header === alias);
        if (index >= 0) break;
      }
      if (index < 0) {

        for (const alias of aliases) {

          index = normalized.findIndex(header => aliasMatch(header, alias));
          if (index >= 0) break;
        }

      }
      mapping[field] = index;
    }
    return mapping;
  }
  function findHeaderRow(matrix, maxRows = 25) {

    let best = null;
    const limit = Math.min(maxRows, matrix.length);
    // Prefer complete, explicit header rows. Never concatenate product data
     // into a recognized header (reports may have several preamble rows).
     for (let rowIndex = 0; rowIndex < limit; rowIndex += 1) {

      const headers = Array.isArray(matrix[rowIndex]) ? matrix[rowIndex] : [];
      const mapping = detectColumns(headers);
      const exact = field => mapping[field] >= 0 &&
      FIELD_ALIASES[field].includes(normalizeText(headers[mapping[field]]));
      if (exact("listingId") && exact("revenue")) {

        return {
           rowIndex, headers, mapping, headerDepth: 1, dataStartRow: rowIndex + 1
        };
      }

    }
    for (let rowIndex = 0; rowIndex < limit; rowIndex += 1) {

      const candidateRows = matrix.slice(rowIndex, rowIndex + 3);
      const width = Math.max(0, ...candidateRows.map(row => Array.isArray(row) ? row.length : 0));
      const headers = Array.from({
         length: width
      }, (_, column) => candidateRows
      .map(row => Array.isArray(row) ? row[column] : null)
      .filter(value => value !== null && value !== "")
      .map(String)
      .join(" "));
      const mapping = detectColumns(headers);
      const score = (mapping.listingId >= 0 ? 5 : 0) + (mapping.revenue >= 0 ? 5 : 0) +
      (mapping.name >= 0 ? 2 : 0) + (mapping.sku >= 0 ? 1 : 0) + (mapping.units >= 0 ? 1 : 0);
      if (!best || score > best.score || (score === best.score && rowIndex > best.rowIndex)) best = {
         rowIndex, headers, mapping, score
      };
    }
    if (!best || best.mapping.listingId < 0 || best.mapping.revenue < 0) return null;
    let dataStartRow = best.rowIndex + 1;
    const scanLimit = Math.min(matrix.length, best.rowIndex + 4);
    while (dataStartRow < scanLimit) {

      const row = Array.isArray(matrix[dataStartRow]) ? matrix[dataStartRow] : [];
      const idValue = row[best.mapping.listingId];
      const revenueValue = toNumber(row[best.mapping.revenue]);
      if (String(idValue ?? "").trim() && Number.isFinite(revenueValue)) break;
      dataStartRow += 1;
    }
    const actualHeaderRows = matrix.slice(best.rowIndex, dataStartRow);
    const width = Math.max(0, ...actualHeaderRows.map(row => Array.isArray(row) ? row.length : 0));
    const headers = Array.from({
       length: width
    }, (_, column) => actualHeaderRows
    .map(row => Array.isArray(row) ? row[column] : null)
    .filter(value => value !== null && value !== "")
    .map(String)
    .join(" "));
    return {
       ...best, headers, mapping: detectColumns(headers), headerDepth: dataStartRow - best.rowIndex, dataStartRow
    };
  }
  function findTikTokHeader(matrix) {

    for(let i=1;i<Math.min(25,matrix.length);i++){

      const headers=matrix[i]||[],groups=matrix[i-1]||[],h=headers.map(normalizeText);
      const id=h.indexOf('id de produto'),name=h.indexOf('nome do produto');
      const inAll=key=>h.findIndex((v,c)=>v===key&&normalizeText(groups[c])==='tudo');
      const revenue=inAll('gmv'),units=inAll('itens vendidos');
      if(id<0||name<0||revenue<0||units<0)continue;
      const mapping=Object.fromEntries(Object.keys(FIELD_ALIASES).map(k=>[k,-1]));
      Object.assign(mapping,{
        listingId:id,name,revenue,units,orders:inAll('pedidos'),clicks:inAll('cliques no produto')
      });
      const period=matrix.slice(0,i).flat().find(v=>/Data de an[aá]lise:/i.test(String(v)))||'';
      return {
        headers,mapping,rowIndex:i,dataStartRow:i+1,headerDepth:1,period:String(period).replace(/^Data de an[aá]lise:\s*/i,''),revenueBasis:'GMV · Tudo'
      };
    }
    return null;
  }
  function extractListingIds(value, sku, marketplace = "mercado-livre") {

    if (typeof value === "number" && !Number.isSafeInteger(value)) return [];
    const field = String(value ?? "");
    if (/\d(?:[.,]\d+)?e[+-]?\d+/i.test(field)) return [];
    if(marketplace==='tiktok-shop'){

      return /^\d{6,}$/.test(field.trim())?[field.trim()]:[];
    }
    if (marketplace !== "mercado-livre") {

      const digits = field.match(/\d{6,}/g) || [];
      if (digits.length) return [...new Set(digits)];
      return [...new Set(field.split("|").map(part => part.trim()).filter(Boolean))];
    }
    const combined = `${field} ${String(sku ?? "")}`;
    const mlbMatches = [...combined.matchAll(/MLB\s*[-:]?\s*(\d{6,})/gi)].map(match => `MLB${match[1]}`);
    if (mlbMatches.length) return [...new Set(mlbMatches)];
    const digits = field.match(/\d{6,}/g) || [];
    if (!digits.length) return [];
    return [...new Set(digits)].map(id => `MLB${id}`);
  }
  function meaningfulSku(value) {

    const sku = String(value ?? "").trim();
    return ["", "n a", "na"].includes(normalizeText(sku)) ? "" : sku;
  }
  function isSummaryVariation(value) {

    const variation = String(value ?? "").trim();
    return !variation || variation === "-" || variation === "—";
  }
  function chooseName(current, incoming) {

    const next = String(incoming ?? "").trim();
    if (!current) return next;
    return next.length > current.length ? next : current;
  }
  function selectDatasets(datasets, marketplace) {

    const all = [...(datasets || [])].filter(d=>d.role!=="ignore");
    if(all.some(d=>d.role))return {
      datasets:all,skippedAuxiliarySheets:0
    };
    if (marketplace !== "shopee") return {
       datasets: all, skippedAuxiliarySheets: 0
    };
    const byFile = new Map();
    all.forEach((dataset, index) => {

      const key = dataset.fileName || `__dataset_${index}`;
      if (!byFile.has(key)) byFile.set(key, []);
      byFile.get(key).push(dataset);
    });
    const selected = [];
    let skippedAuxiliarySheets = 0;
    for (const fileDatasets of byFile.values()) {

      const detailed = fileDatasets.filter(dataset => {

        const mapping = dataset.mapping || detectColumns(dataset.headers || []);
        return mapping.variationId >= 0;
      });
      if (!detailed.length) {

        selected.push(...fileDatasets);
        continue;
      }
      detailed.sort((a, b) => (b.rows || []).length - (a.rows || []).length);
      selected.push(detailed[0]);
      skippedAuxiliarySheets += fileDatasets.length - 1;
    }
    return {
       datasets: selected, skippedAuxiliarySheets
    };
  }
  function analyzeDatasets(datasets, options = {}) {

    const marketplace = options.marketplace || "mercado-livre";
    const parsedA = toNumber(options.thresholdA);
    const parsedB = toNumber(options.thresholdB);
    const thresholdA = Math.max(0, Math.min(100, Number.isFinite(parsedA) ? parsedA : 80));
    const thresholdB = Math.max(thresholdA, Math.min(100, Number.isFinite(parsedB) ? parsedB : 95));
    const groups = new Map();
    const selected = selectDatasets(datasets, marketplace);
    const stats = {

      files: new Set(), sheetsRead: 0, rowsRead: 0, revenueRows: 0, zeroRevenueRows: 0,
      missingIdRows: 0, ambiguousIdRows: 0, duplicateDetailRows: 0,
      skippedAuxiliarySheets: selected.skippedAuxiliarySheets, consolidatedRows: 0
    };
    const audit=[], inconsistencies=[], fingerprints=new Set();
    for (const dataset of selected.datasets) {

      const fingerprint=JSON.stringify([dataset.headers,dataset.rows]);
      if(dataset.role!=="auxiliary"&&fingerprints.has(fingerprint)){
        audit.push({
          Arquivo:dataset.fileName,Aba:dataset.sheetName,Funcao:"Duplicada",Linhas:dataset.rows?.length||0,Faturamento_Considerado:0
        });
        continue;
      }
      if(dataset.role!=="auxiliary")fingerprints.add(fingerprint);
      const log={
        Arquivo:dataset.fileName,Aba:dataset.sheetName,Funcao:dataset.role==="auxiliary"?"Complementar":"Vendas",Linhas:dataset.rows?.length||0,Faturamento_Considerado:0,Linhas_Consideradas:0,Linhas_Descartadas:0
      };
      audit.push(log);
      const reject=(row,reason)=>{
        log.Linhas_Descartadas++;
        inconsistencies.push({
          Arquivo:dataset.fileName,Aba:dataset.sheetName,Motivo:reason,Dados:JSON.stringify(row)
        });
      };
      const headers = dataset.headers || [];
      const mapping = dataset.mapping || detectColumns(headers);
      if (mapping.listingId < 0 || (mapping.revenue < 0 && dataset.role!=="auxiliary")) {
        log.Funcao="Sem colunas obrigatórias";
        continue;
      }
      stats.sheetsRead += 1;
      if (dataset.fileName) stats.files.add(dataset.fileName);
      const shopeeSummaryIds = new Set();
      if (marketplace === "shopee" && mapping.variationId >= 0) {

        for (const row of dataset.rows || []) {

          if (!Array.isArray(row)) continue;
          const ids = extractListingIds(row[mapping.listingId], "", marketplace);
          if (ids.length === 1 && isSummaryVariation(row[mapping.variationId])) shopeeSummaryIds.add(ids[0]);
        }

      }
      for (const row of dataset.rows || []) {

        if (!Array.isArray(row) || row.every(value => value === null || value === "")) continue;
        stats.rowsRead += 1;
        const sku = mapping.sku >= 0 ? row[mapping.sku] : "";
        const ids = extractListingIds(row[mapping.listingId], marketplace === "mercado-livre" ? sku : "", marketplace);
        if (!ids.length) {
           stats.missingIdRows += 1;
          reject(row,marketplace==="tiktok-shop"?"ID ausente, inválido ou número sem precisão segura; use ID como texto":"ID ausente");
          continue;
        }
        if (ids.length > 1) {
           stats.ambiguousIdRows += 1;
          reject(row,"Mais de um ID");
          continue;
        }
        const id = ids[0];
        const name = mapping.name >= 0 ? row[mapping.name] : "";
        const skuText = meaningfulSku(sku);
        if (!groups.has(id)) groups.set(id, {
           id, name: "", revenue: 0, units: 0, skus: new Set(), sourceRows: 0
        });
        const group = groups.get(id);
        group.name = chooseName(group.name, name) || id;
        if (skuText) group.skus.add(skuText);
        group.sourceRows += 1;
        if(dataset.role==="auxiliary")continue;
        const isShopeeVariationDetail = marketplace === "shopee" && mapping.variationId >= 0 &&
        shopeeSummaryIds.has(id) && !isSummaryVariation(row[mapping.variationId]);
        if (isShopeeVariationDetail) {

          stats.duplicateDetailRows += 1;
          reject(row,"Variação já incluída na linha-resumo");
          continue;
        }
        const revenue = toNumber(row[mapping.revenue]);
        if (!Number.isFinite(revenue) || revenue <= 0) {
           stats.zeroRevenueRows += 1;
          reject(row,"Faturamento inválido, zero ou negativo");
          continue;
        }
        const unitsValue = mapping.units >= 0 ? toNumber(row[mapping.units]) : NaN;
        const units = Number.isFinite(unitsValue) && unitsValue > 0 ? unitsValue : 0;
        group.revenue += revenue;
        group.units += units;
        stats.revenueRows += 1;
        log.Faturamento_Considerado+=revenue;
        log.Linhas_Consideradas++;
      }

    }
    const revenueGroups = [...groups.values()].filter(item => item.revenue > 0);
    const totalRevenue = revenueGroups.reduce((sum, item) => sum + item.revenue, 0);
    let cumulativeRevenue = 0;
    const items = revenueGroups
    .sort((a, b) => b.revenue - a.revenue || a.id.localeCompare(b.id, "pt-BR"))
    .map((item, index) => {

      const share = totalRevenue > 0 ? (item.revenue / totalRevenue) * 100 : 0;
      cumulativeRevenue += item.revenue;
      const cumulative = totalRevenue > 0 ? (cumulativeRevenue / totalRevenue) * 100 : 0;
      const abcClass = index === 0 || cumulative <= thresholdA + 1e-9 ? "A" : cumulative <= thresholdB + 1e-9 ? "B" : "C";
      return {

        position: index + 1,
        id: item.id,
        name: item.name || item.id,
        revenue: item.revenue,
        units: item.units,
        share,
        cumulative,
        abcClass,
        skus: [...item.skus],
        sourceRows: item.sourceRows,
        averageTicket: item.units > 0 ? item.revenue / item.units : null
      };
    });
    stats.files = stats.files.size;
    stats.uniqueListings = items.length;
    stats.groupedRows = items.reduce((sum, item) => sum + item.sourceRows, 0);
    stats.consolidatedRows = Math.max(0, stats.groupedRows - items.length);
    stats.totalRevenue = totalRevenue;
    stats.classA = items.filter(item => item.abcClass === "A").length;
    stats.classB = items.filter(item => item.abcClass === "B").length;
    stats.classC = items.filter(item => item.abcClass === "C").length;
    return {
       items, stats, audit, inconsistencies, noSales:[...groups.values()].filter(g=>g.revenue<=0).map(g=>({
        ID:g.id,Produto:g.name,SKUs:[...g.skus].join(" | ")
      })), thresholds: {
         A: thresholdA, B: thresholdB
      }

    };
  }
  return {
     FIELD_ALIASES, normalizeText, toNumber, detectColumns, findHeaderRow, findTikTokHeader, extractListingIds, selectDatasets, analyzeDatasets
  };
});

/* === js/core/abc-export.js === */

;
(function(root,factory){
  const api=factory(typeof module==='object'&&module.exports?require('./abc-core.js'):root.MarketplaceABC);
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ABCExport=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(ABC){

  'use strict';
  const metrics=['orders','peq','visits','clicks','conversion'];
  const text=v=>String(v??'').trim();
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  const meaningfulSku=v=>{
    const s=text(v);
    return ['','n a','na'].includes(ABC.normalizeText(s))?'':s;
  };
  const chooseName=(current,incoming)=>{
    const next=text(incoming);
    if(!current)return next;
    return next.length>current.length?next:current;
  };
  const value=(row,m,key)=>m[key]>=0?row[m[key]]:null;
  function metric(raw,key){
    if(raw===null||raw===undefined||text(raw)==='')return null;
    let n=ABC.toNumber(raw);
    if(!Number.isFinite(n))return null;
    if(['conversion','peq'].includes(key)&&text(raw).includes('%'))n/=100;
    return n;
  }
  function details(datasets,analysis,marketplace){

    const selected=ABC.selectDatasets(datasets,marketplace).datasets;
    const meta=new Map(),summaryMeta=new Map(),variants=new Map(),seen=new Set();
    const readMeta=(map,id,row,m)=>{
      if(!map.has(id))map.set(id,Object.fromEntries(metrics.map(k=>[k,new Set()])));
      const target=map.get(id);
      metrics.forEach(k=>{
        const n=metric(value(row,m,k),k);
        if(n!==null)target[k].add(n);
      });
    };
    for(const d of selected){

      const m=d.mapping||ABC.detectColumns(d.headers||[]),fingerprint=JSON.stringify([d.headers,d.rows]);
      if(d.role!=='auxiliary'&&seen.has(fingerprint))continue;
      if(d.role!=='auxiliary')seen.add(fingerprint);
      for(const row of d.rows||[]){

        const ids=ABC.extractListingIds(value(row,m,'listingId'),marketplace==='mercado-livre'?value(row,m,'sku'):'',marketplace);
        if(ids.length!==1)continue;
        const id=ids[0];
        readMeta(meta,id,row,m);
        const variationId=text(value(row,m,'variationId')),sku=meaningfulSku(value(row,m,'sku')),parentSku=meaningfulSku(value(row,m,'parentSku'));
        const isSummary=m.variationId>=0&&(!variationId||variationId==='-'||variationId==='—');
        if(isSummary)readMeta(summaryMeta,id,row,m);
        if(isSummary)continue;
        // A parent SKU alone does not establish the existence of a variation.
        const hasVariant=(variationId&&variationId!=='-'&&variationId!=='—')||(sku&&m.sku!==m.parentSku);
        if(!hasVariant)continue;
        let revenue=0;
        if(d.role!=='auxiliary'&&m.revenue>=0){
          const rawRev=text(value(row,m,'revenue'));
          if(rawRev!==''&&rawRev!=='-'&&rawRev!=='—'){
            const parsedRev=ABC.toNumber(rawRev);
            if(!Number.isFinite(parsedRev)||parsedRev<0)continue;
            revenue=parsedRev;
          }
        }
        const key=JSON.stringify([id,variationId||sku]);
        if(!variants.has(key))variants.set(key,{
          id,variationId,name:text(value(row,m,'name')),sku,parentSku,units:0,revenue:0
        });
        const v=variants.get(key);
        v.name=chooseName(v.name,value(row,m,'name'));
        if(d.role!=='auxiliary'&&m.revenue>=0){
          v.revenue+=revenue;
          const units=ABC.toNumber(value(row,m,'units'));
          if(Number.isFinite(units)&&units>=0)v.units+=units;
        }
      }

    }
    if(marketplace==='mercado-livre'&&(analysis.noSales||[]).length){
      const variantIds=new Set([...variants.values()].map(v=>v.id));
      for(const item of analysis.noSales){
        if(variantIds.has(item.ID))continue;
        const skus=text(item.SKUs)?text(item.SKUs).split('|').map(s=>s.trim()).filter(Boolean):[''];
        for(const sku of skus){
          const key=JSON.stringify([item.ID,sku||'__nosku__']);
          if(!variants.has(key))variants.set(key,{
            id:item.ID,variationId:'',name:item.Produto||item.ID,sku,parentSku:'',units:0,revenue:0
          });
        }
      }
    }
    function get(id,key){
      const preferred=summaryMeta.get(id)?.[key];
      const candidates=preferred?.size?preferred:meta.get(id)?.[key];
      return candidates?.size===1?[...candidates][0]:null;
    }
    const rank=(rows)=>{
      const total=rows.reduce((sum,r)=>sum+r.revenue,0);
      let cumulativeRevenue=0;
      return rows.sort((a,b)=>b.revenue-a.revenue||a.id.localeCompare(b.id,'pt-BR')||(a.variationId||a.sku||'').localeCompare(b.variationId||b.sku||'','pt-BR')).map((r,index)=>{
        const share=total?r.revenue/total:0;
        cumulativeRevenue+=r.revenue;
        const cumulative=total?(cumulativeRevenue/total)*100:0;
        return {
          ...r,share,abcClass:r.revenue<=0?'Sem vendas':index===0||cumulative<=analysis.thresholds.A+1e-9?'Curva A':cumulative<=analysis.thresholds.B+1e-9?'Curva B':'Curva C'
        };
      });
    };
    const variationRows=rank([...variants.values()]).map(r=>[r.id,r.name,r.sku||null,r.parentSku||null,r.units,r.revenue,r.share,r.abcClass,get(r.id,'visits'),get(r.id,'clicks'),get(r.id,'conversion')]);
    const listingRows=[...analysis.items.map(r=>[r.id,r.name,r.units,get(r.id,'orders'),get(r.id,'peq'),r.revenue,r.share/100,'Curva '+r.abcClass,get(r.id,'visits'),get(r.id,'clicks'),get(r.id,'conversion')]),...(analysis.noSales||[]).map(r=>[r.ID,r.Produto,0,get(r.ID,'orders'),get(r.ID,'peq'),0,0,'Sem vendas',get(r.ID,'visits'),get(r.ID,'clicks'),get(r.ID,'conversion')])];
    return {
      variationRows,listingRows,variationTotal:variationRows.reduce((sum,r)=>sum+r[5],0)
    };
  }
  function workbook(XLSX,datasets,analysis,marketplace,view='combined'){

    if(!['combined','id','variations'].includes(view))throw Error('Tipo de exportação inválido.');
    const data=details(datasets,analysis,marketplace),wb=XLSX.utils.book_new();
    function sheet(name,headers,rows,widths){
      const ws=XLSX.utils.aoa_to_sheet([headers,...rows.map(r=>r.map(safeCellText))]);
      ws['!cols']=widths.map(value=>['Curva ABC','Curva ABC ID'].includes(name)?{
        width:value
      }:{
        wch:value
      });
      ws['!autofilter']={
        ref:ws['!ref']
      };
      XLSX.utils.book_append_sheet(wb,ws,name);
      return ws;
    }
    function format(ws,rows,percentCols){
      for(let i=2;i<=rows.length+1;i++){
        if(ws['F'+i])ws['F'+i].z='"R$" #,##0.00';
        for(const col of percentCols)if(ws[col+i])ws[col+i].z='0.00%';
      }

    }
    const idHeaders=['ID do Item','Produto','Un. Vendidas','N° de vendas','PEQ','Faturamento','Participação','Curva ABC','Visitas','Cliques em buscas','Taxa de conversão'];
    const variantHeaders=['ID do Item','Produto','SKU da Variação','SKU Principal','Un. Vendidas','Faturamento','Participação','Curva ABC','Visitas','Cliques em buscas','Taxa de conversão'];
    if(data.variationRows.length){
      const ws=sheet('Curva ABC',variantHeaders,data.variationRows,[20,134,32,30,22,21,22,19,17,27,27]);
      format(ws,data.variationRows,['G','K']);
    }
    if(marketplace==='tiktok-shop'){
      idHeaders[5]='GMV';
      idHeaders[9]='Cliques no produto';
    }
    const ids=sheet('Curva ABC ID',idHeaders,data.listingRows,[20,134,22,22,16,21,22,19,17,27,27]);
    format(ids,data.listingRows,['E','G','K']);
    sheet('Resumo',['Indicador','Valor'],[
    [marketplace==='tiktok-shop'?'GMV por ID · Tudo':'Faturamento por ID',analysis.stats.totalRevenue],['Anúncios com vendas',analysis.items.length],['Produtos sem vendas',(analysis.noSales||[]).length],['Linhas de variações',data.variationRows.length],['Faturamento das variações disponíveis',data.variationTotal],
    ['Conferência das variações',data.variationRows.length?Math.abs(data.variationTotal-analysis.stats.totalRevenue)<.02?'Total compatível com os IDs':'Totais diferentes: as fontes podem não conter todas as variações. Consulte a Conferência.':'A fonte não contém detalhamento por variação. Consulte Curva ABC ID.'],
    ...(marketplace==='tiktok-shop'?[['Marketplace','TikTok Shop'],['Períodos dos arquivos',[...new Set(datasets.map(d=>d.period).filter(Boolean))].join('; ')],['Base de cálculo','GMV do grupo Tudo. Não soma detalhamentos de canais nem cofinanciamento. Não é repasse líquido. Reembolsos não abatidos.']]:[]),
    ['Métricas ausentes','Células vazias significam dado indisponível ou conflitante.'],['Visitas e cliques','Métricas do anúncio podem se repetir nas variações; não some essas colunas.'],['PEQ','Preservado somente quando a coluna PEQ existe na origem.'],['Curva ABC','Calculada separadamente por ID e por variação, a partir do faturamento positivo. Linhas sem receita são identificadas como Sem vendas.']
    ],[43,100]);
    for(const [name,rows] of [['Conferência',analysis.audit||[]],['Inconsistências',analysis.inconsistencies||[]]]){
      const values=rows.length?rows:[{
        Informação:'Nenhuma ocorrência'
      }],headers=Object.keys(values[0]);
      sheet(name,headers,values.map(r=>headers.map(h=>r[h]??null)),headers.map(()=>30));
    }
    if(view==='variations'&&!data.variationRows.length)throw Error('A fonte não contém variações. Envie um relatório com IDs ou SKUs de variação; o arquivo por ID continua disponível.');
    const remove=view==='id'?'Curva ABC':view==='variations'?'Curva ABC ID':null;
    if(remove){
      wb.SheetNames=wb.SheetNames.filter(n=>n!==remove);
      delete wb.Sheets[remove];
    }
    if(marketplace==='mercado-livre'){

      // The reference layout applies only to ML. Financial metrics keep their existing calculation.
       const shipping=new Map();
      for(const d of ABC.selectDatasets(datasets,marketplace).datasets){

        const col=(d.headers||[]).findIndex(h=>String(h).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()==='tarifas de envio (brl)');
        if(col<0)continue;
        const m=d.mapping||ABC.detectColumns(d.headers);
        for(const row of d.rows||[]){
          const ids=ABC.extractListingIds(value(row,m,'listingId'),value(row,m,'sku'),marketplace);
          if(ids.length!==1||text(row[col])==='')continue;
          const n=ABC.toNumber(row[col]);
          if(!Number.isFinite(n))continue;
          const id=ids[0],sku=text(value(row,m,'sku'));
          for(const key of [id,JSON.stringify([id,sku])]){
            if(!shipping.has(key))shipping.set(key,new Set());
            shipping.get(key).add(n);
          }

        }

      }
      const fee=key=>shipping.get(key)?.size===1?[...shipping.get(key)][0]:null;
      for(const [oldName,newName,variant] of [['Curva ABC ID','Curva ABC por Anúncio',false],['Curva ABC','Curva ABC MLB e SKU',true]]){

        if(!wb.Sheets[oldName])continue;
        const rows=(variant?data.variationRows:data.listingRows).map(r=>variant?[r[0],r[2]||'(sem SKU)',r[1],r[4],r[5],r[6],r[7].replace(/^Curva /,''),fee(JSON.stringify([r[0],r[2]||'']))]:[r[0],r[1],r[2],r[5],r[6],r[7].replace(/^Curva /,''),fee(r[0])]);
        const headers=['N.º de anúncio',...(variant?['SKU']:[]),'Título do anúncio','Un. Vendidas','Faturamento','Participação','Curva ABC','Tarifas de envio (BRL)'];
        const ws=XLSX.utils.aoa_to_sheet([headers,...rows.map(r=>r.map(safeCellText))]),unit=variant?'D':'C',revenue=variant?'E':'D',share=variant?'F':'E',last=variant?'H':'G',total=rows.length+2;
        const totals=Array(headers.length).fill(null);
        totals[0]='TOTAL ('+rows.length+' itens)';
        XLSX.utils.sheet_add_aoa(ws,[totals],{
          origin:'A'+total
        });
        for(const col of [unit,revenue]){
          const index=XLSX.utils.decode_col(col);
          ws[col+total]={
            t:'n',v:rows.reduce((n,r)=>n+(Number(r[index])||0),0),...(rows.length?{
              f:'SUM('+col+'2:'+col+(total-1)+')'
            }:{})
          };
        }
        const fees=rows.map(r=>r.at(-1)).filter(n=>Number.isFinite(n));
        ws[last+total]={
          t:fees.length?'n':'s',v:fees.length?fees.reduce((a,b)=>a+b,0)/fees.length:'',...(rows.length?{
            f:'IF(COUNT('+last+'2:'+last+(total-1)+')=0,"",AVERAGE('+last+'2:'+last+(total-1)+'))'
          }:{})
        };
        for(let row=2;row<=total;row++){
          for(const col of [revenue,last])if(ws[col+row])ws[col+row].z='"R$" #,##0.00';
          if(ws[unit+row])ws[unit+row].z='#,##0';
          if(ws[share+row])ws[share+row].z='0.00%';
        }
        ws['!cols']=(variant?[19,37,94,12,15,16,9,15]:[19,94,12,15,16,9,15]).map(width=>({
          width
        }));
        ws['!autofilter']={
          ref:'A1:'+last+(rows.length+1)
        };
        ws['!abcML']={
          classCol:variant?'G':'F',textCols:variant?3:2,totalRow:total
        };
        wb.SheetNames[wb.SheetNames.indexOf(oldName)]=newName;
        delete wb.Sheets[oldName];
        wb.Sheets[newName]=ws;
      }
      const summary=wb.Sheets.Resumo;
      XLSX.utils.sheet_add_aoa(summary,[['Tarifas de envio (BRL)','Valor preservado quando a fonte contém um único valor por anúncio/SKU; ausente ou conflitante fica vazio. O total é a média dos valores disponíveis, não a soma de despesas.']],{
        origin:-1
      });
    }
    wb.Workbook={
      Views:[{
        activeTab:0
      }]
    };
    return wb;
  }
  return {
    details,workbook
  };
});

/* === js/core/abc-xlsx-styles.js === */

;
/* Styles the XLSX produced by the bundled writer. No source data is changed. */
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ABCXlsxStyles=api;
})(globalThis,function(){

  'use strict';
  const colors={
    header:'17354B',abcHeader:'4F81BD',A:'DBFFC9',B:'FAFCBB',C:'FFD1D1','Sem vendas':'C0C0C0',promoGood:'E6F5EC',promoLow:'FCECEB',promoPending:'FFF3D6',mlHeader:'1F3864',mlA:'C6EFCE',mlB:'FFEB9C',mlC:'FFC7CE',mlNone:'C0C0C0',mlTotal:'D9D9D9',baseHeader:'356854',baseGreen:'356854',baseBlue:'B4C6E7',basePlain:'FFFFFF'
  };
  async function serialize(X,Zip,wb){

    if(!Zip)throw Error('Recarregue a página: o componente de exportação não foi carregado.');
    const zip=await Zip.loadAsync(X.write(wb,{
      type:'array',bookType:'xlsx'
    }));
    let styles=await zip.file('xl/styles.xml').async('string');
    function extend(tag,element,add){
      const re=new RegExp('<'+tag+'\\b[^>]*>([\\s\\S]*?)</'+tag+'>'),m=styles.match(re);
      if(!m)throw Error('Estrutura de estilos Excel inválida.');
      const items=m[1].match(new RegExp('<'+element+'\\b[^>]*(?:/>|>[\\s\\S]*?</'+element+'>)','g'))||[];
      styles=styles.replace(re,'<'+tag+' count="'+(items.length+add.length)+'">'+m[1]+add.join('')+'</'+tag+'>');
      return items;
    }
    const fonts=extend('fonts','font',['<font><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/><b/></font>','<font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/></font>']);
    const fills=extend('fills','fill',Object.values(colors).map(c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>'));
    const mlBold=extend('fonts','font',['<font><sz val="11"/><color rgb="FF000000"/><name val="Calibri"/><b/></font>']).length;
    const baseWhite=extend('fonts','font',['<font><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>']).length;
    const mlBorder=extend('borders','border',['<border>'+['left','right','top','bottom'].map(side=>'<'+side+' style="thin"><color rgb="FFBFBFBF"/></'+side+'>').join('')+'<diagonal/></border>']).length;
    const baseBorder=extend('borders','border',['<border>'+['left','right','top','bottom'].map(side=>'<'+side+' style="thin"><color rgb="FFD9D9D9"/></'+side+'>').join('')+'<diagonal/></border>']).length;
    const xfMatch=styles.match(/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/);
    if(!xfMatch)throw Error('Estilos de células ausentes.');
    const originals=xfMatch[1].match(/<xf\b[^>]*(?:\/>|>[\s\S]*?<\/xf>)/g)||[],added=[],cache=new Map();
    const attr=(s,k,v)=>{
      const re=new RegExp('\\s'+k+'="[^"]*"');
      return re.test(s)?s.replace(re,' '+k+'="'+v+'"'):s.replace(/\s*\/?>$/,' '+k+'="'+v+'">');
    };
    function style(base,kind,align='',bold=false){
      const key=[base,kind,align,bold].join(':');
      if(cache.has(key))return cache.get(key);
      const original=originals[base];
      if(!original)throw Error('Formato de célula desconhecido.');
      let opening=original.match(/^<xf\b[^>]*>/)[0].replace(/\/>$/,'>');
      const fontId=bold?mlBold:(['header','abcHeader','mlHeader','baseHeader'].includes(kind)?fonts.length:kind==='baseGreen'?baseWhite:fonts.length+1);
      for(const [k,v] of Object.entries({
        fontId,fillId:fills.length+Object.keys(colors).indexOf(kind),applyFont:1,applyFill:1,applyAlignment:1
      }))opening=attr(opening,k,v);
      if(kind.startsWith('ml')){
        opening=attr(opening,'borderId',mlBorder);
        opening=attr(opening,'applyBorder',1);
      } else if(kind.startsWith('base')){
        opening=attr(opening,'borderId',baseBorder);
        opening=attr(opening,'applyBorder',1);
      }
      const children=original.endsWith('/>')?'':original.slice(original.indexOf('>')+1,-5).replace(/<alignment\b[^>]*(?:\/>|>[\s\S]*?<\/alignment>)/g,'');
      const alignment=kind.startsWith('ml')?'<alignment horizontal="'+align+'" vertical="center"'+(kind==='mlHeader'?' wrapText="1"':'')+'/>':kind==='baseHeader'?'<alignment horizontal="center" vertical="center" wrapText="1"/>':kind.startsWith('base')?'<alignment horizontal="center" vertical="center"/>':kind.startsWith('promo')?'<alignment vertical="center" wrapText="1"/>':kind==='header'?'<alignment vertical="center" wrapText="1"/>':'<alignment horizontal="center" vertical="center"/>';
      const result=opening+children+alignment+'</xf>',id=originals.length+added.length;
      added.push(result);
      cache.set(key,id);
      return id;
    }
    for(let i=0;i<wb.SheetNames.length;i++){

      const name=wb.SheetNames[i],ws=wb.Sheets[name],range=X.utils.decode_range(ws['!ref']||'A1'),path='xl/worksheets/sheet'+(i+1)+'.xml';
      let xml=await zip.file(path).async('string');
      const ml=ws['!abcML'],baseMeta=ws['!baseStyle'],abc=['Curva ABC','Curva ABC ID'].includes(name);
      xml=xml.replace(/<row\b([^>]*)>([\s\S]*?)<\/row>/g,(whole,attrs,body)=>{

        const row=Number(attrs.match(/\br="(\d+)"/)?.[1]);
        const cls=String(ws[(ml?ml.classCol:'H')+row]?.v||'').replace(/^Curva /,'').replace(/^Sem venda$/,'Sem vendas');
        const custom=ws['!rowKinds']?.[row];
        const kind=baseMeta?(row===1?'baseHeader':'baseRow'):ml?(row===1?'mlHeader':row===ml.totalRow?'mlTotal':({
          A:'mlA',B:'mlB',C:'mlC','Sem vendas':'mlNone'
        }
        [cls]||'mlNone')):row===1?(abc?'abcHeader':'header'):abc&&['A','B','C','Sem vendas'].includes(cls)?cls:['promoGood','promoLow','promoPending'].includes(custom)?custom:null;
        if(!kind)return whole;
        const cells=new Map();
        for(const c of body.match(/<c\b[^>]*(?:\/>|>[\s\S]*?<\/c>)/g)||[]){
          const addr=c.match(/\br="([A-Z]+\d+)"/)?.[1];
          if(addr)cells.set(addr,c);
        }
        let out='';
        for(let col=0;col<=range.e.c;col++){
          const addr=X.utils.encode_col(col)+row;
          let c=cells.get(addr)||'<c r="'+addr+'"/>';
          const colKind=baseMeta?(row===1?'baseHeader':(baseMeta.colKinds?.[col]||'basePlain')):kind;
          const base=Number(c.match(/\bs="(\d+)"/)?.[1]||0),id=style(base,colKind,ml?(row===1?'center':X.utils.encode_col(col)===ml.classCol?'center':col<ml.textCols?'left':'right'):'',!!ml&&(row===ml.totalRow||(row!==1&&X.utils.encode_col(col)===ml.classCol)));
          c=c.replace(/\s+s="\d+"/,'').replace('<c ','<c s="'+id+'" ');
          out+=c;
        }
        attrs=attrs.replace(/\s+(ht|customHeight)="[^"]*"/g,'');
        return '<row'+attrs+' ht="'+(baseMeta?(row===1?28:20):ml?(row===1?42:15):abc?15:row===1?36:48)+'" customHeight="1">'+out+'</row>';
      });
      const views='<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>';
      xml=/<sheetViews\b/.test(xml)?xml.replace(/<sheetViews\b[^>]*>[\s\S]*?<\/sheetViews>/,views):xml.replace(/(<dimension\b[^>]*\/>)/,'$1'+views);
      if(abc&&range.e.r>0){

        const tableId=i+1,tablePath='xl/tables/table'+tableId+'.xml',relationId='rIdABCFormat';
        const escapeXml=value=>String(value).replace(/[&<>"']/g,c=>({
          '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'
        }
        [c]));
        const ref=X.utils.encode_range(range),tableName=name==='Curva ABC ID'?'CurvaABCAnuncios':'CurvaABCVariacoes';
        const headers=Array.from({
          length:range.e.c+1
        },(_,col)=>'<tableColumn id="'+(col+1)+'" name="'+escapeXml(ws[X.utils.encode_col(col)+'1']?.v||'Coluna '+(col+1))+'"/>').join('');
        zip.file(tablePath,'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><table xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" id="'+tableId+'" name="'+tableName+'" displayName="'+tableName+'" ref="'+ref+'" headerRowCount="1" totalsRowShown="0"><autoFilter ref="'+ref+'"/><tableColumns count="'+(range.e.c+1)+'">'+headers+'</tableColumns><tableStyleInfo name="TableStyleMedium9" showFirstColumn="0" showLastColumn="0" showRowStripes="1" showColumnStripes="0"/></table>');
        const relPath='xl/worksheets/_rels/sheet'+tableId+'.xml.rels',rel=zip.file(relPath);
        let relations=rel?await rel.async('string'):'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';
        relations=relations.replace('</Relationships>','<Relationship Id="'+relationId+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/table" Target="../tables/table'+tableId+'.xml"/></Relationships>');
        zip.file(relPath,relations);
        let types=await zip.file('[Content_Types].xml').async('string');
        types=types.replace('</Types>','<Override PartName="/'+tablePath+'" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.table+xml"/></Types>');
        zip.file('[Content_Types].xml',types);
        xml=xml.replace(/<autoFilter\b[^>]*(?:\/>|>[\s\S]*?<\/autoFilter>)/g,'');
        xml=xml.replace('</worksheet>','<tableParts count="1"><tablePart r:id="'+relationId+'"/></tableParts></worksheet>');
      }
      zip.file(path,xml);
    }
    styles=styles.replace(/<cellXfs\b[^>]*>[\s\S]*?<\/cellXfs>/,'<cellXfs count="'+(originals.length+added.length)+'">'+originals.join('')+added.join('')+'</cellXfs>');
    zip.file('xl/styles.xml',styles);
    return zip.generateAsync({
      type:'uint8array',compression:'DEFLATE'
    });
  }
  return {
    serialize,colors
  };
});

/* === js/core/file-guides.js === */

;
'use strict';
(function(){

  const $=id=>document.getElementById(id);
  const guides={
    shopee:{
      sales:'parentskudetail (vendas por produto) ou resumo diário da loja, aba Produto Pago. O arquivo por produto não fornece pedidos únicos nem ticket médio.',ads:'Dados Gerais de Anúncios Shopee (CSV), com Despesas e GMV, do mesmo período das vendas.',abc:'parentskudetail da Shopee: contém totais por ID e linhas das variações. Carregue o arquivo original completo; não some manualmente os totais às variações.'
    },'mercado-livre':{
      sales:'Vendas BR / Mercado Livre e Mercado Shops: relatório de vendas por transação, com Data de venda e Receita por produtos (BRL).',ads:'Product Ads / Anúncios patrocinados (report-pads): Investimento e Receita em moeda local. Se estiver agregado por mês, use esse mês completo.',abc:'Relatório de desempenho de publicações ou relatório de vendas com ID do anúncio e faturamento. O detalhamento de variações depende dos IDs/SKUs presentes no arquivo.'
    },'tiktok-shop':{
      sales:'Shop Analytics · Key metrics (XLSX): GMV, pedidos e itens vendidos por dia. Não contém investimento de publicidade.',ads:'Campaign overview data por dia do GMV Max (XLSX), com Custo e Receita bruta, cobrindo todas as campanhas da loja. Product data não substitui o investimento total.',abc:'Relatório de produtos do TikTok Shop (product_list), com ID do produto e GMV do grupo Tudo. Key metrics serve para resultados diários, mas não para ABC por produto. Sem variações na origem, só o arquivo por ID estará disponível.'
    },generic:{
      abc:'Planilha com ID do anúncio e faturamento. Para gerar o segundo arquivo, inclua os IDs ou SKUs das variações e suas vendas.'
    }

  };
  function render(){
    const market=$('reportMarket')?.value,g=guides[market];
    for(const slot of ['sales','ads','previousSales','previousAds']){
      const input=$('reportFile-'+slot);
      if(!input)continue;
      let help=$('reportFileHelp-'+slot);
      if(!help){
        help=document.createElement('p');
        help.id='reportFileHelp-'+slot;
        help.className='file-guide';
        input.parentElement.insertAdjacentElement('afterend',help);
      }
      help.textContent=(/sales/i.test(slot)?'Vendas: ':'Ads (opcional): ')+(g?.[/sales/i.test(slot)?'sales':'ads']||'Escolha o marketplace da loja para conferir o relatório correto.');
    }
    if($('abcFileGuide'))$('abcFileGuide').textContent='Arquivo necessário: '+(guides[$('abcMarketplace').value]?.abc||guides.generic.abc)+' Exportação em dois arquivos separados: ABC por ID e ABC com variações. Para comparar períodos, lojas ou importar na reposição, use ABC por ID.';
  }
  // Some upload cards are created by reports.js, which runs later.
  window.addEventListener('workspace-panel-changed',render);
  window.addEventListener('account-profiles-changed',render);
  ['reportMarket','abcMarketplace'].forEach(id=>{
    const el=$(id);
    if(el){
      el.addEventListener('change',render);
      el.addEventListener('input',render);
    }

  });
  window.addEventListener('DOMContentLoaded',render);
  window.addEventListener('database-app-ready',render);
})();

/* === js/core/abc-compare-core.js === */

;
(function(root,factory){
  const api=factory();
  if(typeof module==='object'&&module.exports)module.exports=api;
  else root.ABCCompare=api;
})(globalThis,function(){

  'use strict';
  const num=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0?v:null;
  const safeCellText=v=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.safeCellText(v):(typeof v==='string'&&/^[=+\-@\t\r]/.test(v)?"'"+v:v);
  function parse(X,wb,platform){

    if(!["shopee","mercado-livre","tiktok-shop"].includes(platform))throw Error("Esta ferramenta aceita Curvas ABC de Shopee, Mercado Livre e TikTok Shop. Selecione uma loja compatível.");
    const ws=platform==='mercado-livre'?(wb.Sheets['Curva ABC por Anúncio']||wb.Sheets['Curva ABC ID']||wb.Sheets['Curva ABC MLB e SKU']):wb.Sheets['Curva ABC ID'];
    if(!ws)throw Error(platform==='mercado-livre'?'Use o arquivo ABC do Mercado Livre exportado pelo programa (aba Curva ABC por Anúncio ou Curva ABC ID).':'Use o arquivo ABC por ID exportado pelo programa (aba Curva ABC ID). O arquivo com variações não serve para esta comparação.');
    const matrix=X.utils.sheet_to_json(ws,{
      header:1,defval:null
    });
    const h=matrix[0]||[];
    let cols=null;
    if(h[0]==='ID do Item'&&h[1]==='Produto'&&h[5]===(platform==='tiktok-shop'?'GMV':'Faturamento')&&h[7]==='Curva ABC'){

      cols={
        id:0,name:1,units:2,rev:5,cls:7,ml:false
      };
    } else if(platform==='mercado-livre'&&h[0]==='N.º de anúncio'&&h[1]==='Título do anúncio'&&h[3]==='Faturamento'&&h[5]==='Curva ABC'){

      cols={
        id:0,name:1,units:2,rev:3,cls:5,ml:true
      };
    } else if(platform==='mercado-livre'&&h[0]==='N.º de anúncio'&&h[1]==='SKU'&&h[2]==='Título do anúncio'&&h[4]==='Faturamento'&&h[6]==='Curva ABC'){

      cols={
        id:0,name:2,units:3,rev:4,cls:6,ml:true
      };
    }
    if(!cols)throw Error('Cabeçalho diferente do modelo exportado pelo programa.');
    const map=new Map();
    for(const r of matrix.slice(1)){

      if(r.every(v=>v===null||v===''))continue;
      if(typeof r[cols.id]==='number'&&!Number.isSafeInteger(r[cols.id]))throw Error('ID numérico sem precisão. Exporte novamente mantendo o ID como texto.');
      const raw=String(r[cols.id]??'').trim();
      if(cols.ml&&/^TOTAL\s*\(/i.test(raw))continue;
      const id=platform==='mercado-livre'?raw.toUpperCase():raw;
      if(!(platform==='mercado-livre'?/^MLB\d{6,}$/:/^\d{6,}$/).test(id))throw Error('ID incompatível com o marketplace selecionado: '+raw);
      if(map.has(id))throw Error('ID repetido na Curva ABC: '+id+'. Revise o arquivo antes de comparar.');
      const revenue=num(r[cols.rev]);
      if(revenue===null)throw Error('Faturamento ausente ou inválido no anúncio '+id+'.');
      const cls=String(r[cols.cls]??'').replace(/^(Curva|Classe)\s+/i,'').trim();
      map.set(id,{
        id,name:String(r[cols.name]??''),revenue,units:num(r[cols.units]),cls:['A','B','C','Sem vendas'].includes(cls)?cls:'Não informada'
      });
    }
    if(!map.size)throw Error('A Curva ABC não contém anúncios.');
    const items=[...map.values()].sort((a,b)=>b.revenue-a.revenue||a.id.localeCompare(b.id));
    const total=items.reduce((s,r)=>s+r.revenue,0);
    let period=null;
    if(platform==='tiktok-shop'&&wb.Sheets.Resumo){
      const summary=X.utils.sheet_to_json(wb.Sheets.Resumo,{
        header:1,defval:null
      }),text=String(summary.find(r=>r[0]==='Períodos dos arquivos')?.[1]??'');
      const m=text.match(/^(\d{2})\/(\d{2})\/(\d{4})~(\d{2})\/(\d{2})\/(\d{4})$/);
      if(m)period={
        start:m[3]+'-'+m[2]+'-'+m[1],end:m[6]+'-'+m[5]+'-'+m[4]
      };
    }
    items.forEach((r,i)=>{
      r.rank=i&&r.revenue===items[i-1].revenue?items[i-1].rank:i+1;
      r.share=total?r.revenue/total:null;
    });
    return {
      map,total,period
    };
  }
  function matchesMonth(data,month){
    if(!data.period)return false;
    const last=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)).toISOString().slice(0,10);
    return data.period.start===month+'-01'&&data.period.end===last;
  }
  function compare(before,after){
    return [...new Set([...before.map.keys(),...after.map.keys()])].map(id=>{

      const a=before.map.get(id),b=after.map.get(id),delta=a&&b?Math.round((b.revenue-a.revenue)*100)/100:null;
      return {
        id,name:b?.name||a.name,before:a||null,after:b||null,delta,percent:a&&b&&a.revenue>0?delta/a.revenue:null,unitDelta:a&&b&&a.units!==null&&b.units!==null?b.units-a.units:null,rankDelta:a&&b?a.rank-b.rank:null,status:!a?'Não encontrado no período anterior':!b?'Não encontrado no período atual':delta>0?'Crescimento':delta<0?'Queda':'Estável',changed:!!(a&&b&&a.cls!==b.cls)
      };
    }).sort((a,b)=>Math.abs(b.delta??0)-Math.abs(a.delta??0)||a.id.localeCompare(b.id));
  }
  function filter(rows,mode,query=''){
    const q=query.toLocaleLowerCase('pt-BR');
    return rows.filter(r=>(!q||(r.id+' '+r.name).toLocaleLowerCase('pt-BR').includes(q))&&(mode==='all'||mode==='up'&&r.delta>0||mode==='down'&&r.delta<0||mode==='class'&&r.changed||mode==='missing'&&(!r.before||!r.after)));
  }
  function workbook(X,rows,meta){

    const headers=['ID do anúncio','Produto','Situação','Faturamento anterior','Faturamento atual','Diferença R$','Variação %','Unidades anteriores','Unidades atuais','Diferença unidades','Classe anterior','Classe atual','Participação anterior','Participação atual','Posição anterior','Posição atual','Posições ganhas'];
    const data=rows.map(r=>[r.id,r.name,r.status,r.before?.revenue??null,r.after?.revenue??null,r.delta,r.percent??'Sem base de comparação',r.before?.units??null,r.after?.units??null,r.unitDelta,r.before?.cls??'Não encontrado',r.after?.cls??'Não encontrado',r.before?.share??null,r.after?.share??null,r.before?.rank??null,r.after?.rank??null,r.rankDelta]);
    const ws=X.utils.aoa_to_sheet([headers,...data.map(r=>r.map(safeCellText))]);
    ws['!cols']=headers.map((_,i)=>({
      wch:i===1?60:i===2?40:23
    }));
    ws['!autofilter']={
      ref:ws['!ref']
    };
    data.forEach((_,i)=>{
      ['D','E','F'].forEach(c=>{
        if(ws[c+(i+2)]?.t==='n')ws[c+(i+2)].z='"R$" #,##0.00';
      });
      ['G','M','N'].forEach(c=>{
        if(ws[c+(i+2)]?.t==='n')ws[c+(i+2)].z='0.00%';
      });
    });
    const wb=X.utils.book_new();
    X.utils.book_append_sheet(wb,ws,'Comparativo ABC');
    const notes=X.utils.aoa_to_sheet([['Critério','Informação'],...Object.entries(meta).map(([k,v])=>[k,safeCellText(v)]),['Ausências','Não encontrado não significa venda zero.'],['Classes','Preservadas dos arquivos; confira se os critérios ABC são iguais.'],['Posições','Recalculadas por faturamento; empates compartilham posição.'],['Participação','Calculada sobre o total de cada arquivo; períodos não normalizados por dias.'],['Variação percentual','Sem base quando o período anterior é zero ou algum registro está ausente.']]);
    notes['!cols']=[{
      wch:30
    },{
      wch:110
    }];
    X.utils.book_append_sheet(wb,notes,'Conferência');
    return wb;
  }
  return {
    parse,matchesMonth,compare,filter,workbook
  };
});
