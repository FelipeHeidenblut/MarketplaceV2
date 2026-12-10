/* === js/ui/stock.js === */

;
'use strict';
(function(){

  const S=window.StockABC,X=window.XLSX,$=id=>document.getElementById(id);
  if(!S||!X)return;
  let inventory=null,books=[],fileName='',current=null,external=null,useExternal=false,abcName='',page=0,revision=0,stockTicket=0,abcTicket=0,loadingStock=false,loadingABC=false;
  const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
  }
  [c]));
  const localIsoDate=(d=new Date())=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.localIsoDate(d):`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const badge=value=>`<span class="stock-class ${['A','B','C'].includes(value)?'abc-'+value.toLowerCase():'stock-class-muted'}">${escape(value)}</span>`;
  const platform=()=>$('abcMarketplace').value;
  const notify=m=>typeof toast==='function'?toast(m):console.info(m);
  const controls=()=>({
    limit:$('stockLimit').value.trim()===''?NaN:Number($('stockLimit').value),mode:$('stockMode').value,curve:$('stockClass').value,basis:$('stockBasis').value,query:$('stockSearch').value
  });
  const details=()=>useExternal?external:current;
  function rows(){
    return inventory&&details()?S.cross(inventory.rows,details(),platform()):[];
  }
  function notes(){
    const o=controls();
    return [`Estoque: ${fileName} · ${books[Number($('stockSheet').value)]?.name||''}`,`Curva: ${useExternal?abcName:current?.files?.join(', ')||'gerada acima'}`,`Limite de estoque baixo: ${o.limit}. Exibição: ${$('stockMode').selectedOptions[0].textContent}. Classe: ${o.curve}. Busca: ${o.query||'nenhuma'}.`,`Classificação escolhida: ${o.basis==='listingClass'?'anúncio (ID exato)':'variação (ID + SKU exatos e únicos)'}.`,`Nenhuma correspondência por nome. Sem correspondência não significa classe C ou ausência de vendas.`,`Saldo da exportação, não atualizado em tempo real. Confira a loja e as datas dos arquivos.`,...(inventory?.warnings||[])];
  }
  function render(){

    $('stockKpis').innerHTML='';
    $('stockExport').disabled=true;
    $('stockBody').innerHTML='';
    $('stockSummary').textContent='';
    $('stockPage').textContent='';
    $('stockPrev').disabled=true;
    $('stockNext').disabled=true;
    if(!['shopee','mercado-livre'].includes(platform())){
      $('stockSource').textContent='Selecione Shopee ou Mercado Livre acima para cruzar o estoque.';
      return;
    }
    $('stockSource').textContent=`Estoque: ${loadingStock?'lendo…':fileName||'não enviado'} · Curva: ${loadingABC?'lendo…':useExternal?(external?abcName:'não carregada'):(current?'gerada acima':'aguardando geração')}`;
    $('stockIssues').textContent=inventory?.issues.map(r=>`Linha ${r.line}${r.id?' ('+r.id+')':''}: ${r.reason}`).join('\n')||'Nenhuma linha descartada.';
    $('stockWarnings').textContent=inventory?[...(inventory.warnings||[]),inventory.issues.length?`${inventory.issues.length} linhas com problemas foram excluídas. Consulte a conferência no download.`:''].filter(Boolean).join(' '):'';
    if(loadingStock||loadingABC||!inventory||!details())return;
    try{
      const all=rows(),visible=S.filter(all,controls()),low=S.filter(all,{
        limit:controls().limit
      }),zero=all.filter(r=>r.stock===0),missing=all.filter(r=>r.listingClass==='Sem correspondência');
      $('stockKpis').innerHTML=[['Estoque baixo',low.length],['Saldo zerado',zero.length],['Anúncios A · estoque baixo',low.filter(r=>r.listingClass==='A').length],['Produtos no filtro',visible.length]].map(([label,n])=>`<div class="kpi"><small>${label}</small><strong>${n}</strong></div>`).join('');
      $('stockSummary').textContent=`${all.length} registros válidos · ${missing.length} sem curva do anúncio · ${visible.length} no filtro.`;
      page=Math.min(page,Math.max(0,Math.ceil(visible.length/50)-1));
      $('stockPage').textContent=`Página ${page+1} de ${Math.max(1,Math.ceil(visible.length/50))}`;
      $('stockPrev').disabled=page===0;
      $('stockNext').disabled=(page+1)*50>=visible.length;
      $('stockBody').innerHTML=visible.length?visible.slice(page*50,page*50+50).map(r=>`<tr class="${r.stock===0?'stock-zero':''}"><td>${escape(r.name)}<small>${escape(r.id)}</small></td><td>${escape(r.variation)}<small>${escape(r.sku||'SKU ausente')}</small></td><td><span class="stock-quantity">${r.stock}</span></td><td>${badge(r.listingClass)}</td><td>${badge(r.variationClass)}</td></tr>`).join(''):'<tr><td colspan="5">Nenhum produto neste filtro.</td></tr>';
      $('stockExport').disabled=visible.length===0;
    } catch(error){
      $('stockSummary').textContent=error.message;
    }

  }
  async function read(file){
    if(file.size>50*1024*1024)throw new Error('Divida arquivos maiores que 50 MB.');
    return X.read(await file.arrayBuffer(),{
      type:'array'
    });
  }
  $('stockFile').addEventListener('change',async event=>{
    const file=event.target.files[0];
    if(!file)return;
    const task=++stockTicket,rev=revision;
    inventory=null;
    books=[];
    fileName='';
    loadingStock=true;
    $('stockSheet').innerHTML='';
    $('stockSheet').disabled=true;
    render();
    try{

      const w=await read(file);
      if(task!==stockTicket||rev!==revision)return;
      window.DashboardSignals?.imported('stock','Estoque');
      for(const name of w.SheetNames){
        const matrix=X.utils.sheet_to_json(w.Sheets[name],{
          header:1,defval:null
        });
        if(matrix[0]?.includes('et_title_product_id')&&platform()!=='shopee')throw new Error('Esta planilha é da Shopee. Selecione Shopee no campo Marketplace e envie novamente.');
        const parsed=S.parse(matrix,platform());
        if(parsed)books.push({
          name,parsed
        });
      }
      if(!books.length)throw new Error('Não encontrei colunas de ID do produto e estoque. Use a planilha de estoque, não o relatório de desempenho.');
      fileName=file.name;
      $('stockSheet').innerHTML=books.map((b,i)=>`<option value="${i}">${escape(b.name)} · ${b.parsed.rows.length} registros válidos</option>`).join('');
      $('stockSheet').disabled=false;
      inventory=books[0].parsed;
      page=0;
    } catch(error){
      if(task!==stockTicket||rev!==revision)return;
      books=[];
      inventory=null;
      fileName='';
      notify(error.message);
    } finally{
      if(task===stockTicket&&rev===revision){
        loadingStock=false;
        render();
      }

    }

  });
  $('stockABCFile').addEventListener('change',async event=>{
    const file=event.target.files[0];
    if(!file)return;
    const task=++abcTicket,rev=revision;
    external=null;
    useExternal=true;
    loadingABC=true;
    render();
    try{
      const w=await read(file);
      if(task!==abcTicket||rev!==revision)return;
      external=S.fromWorkbook(X,w);
      window.DashboardSignals?.imported('stock','Estoque · Curva ABC');
      abcName=file.name;
      page=0;
    } catch(error){
      if(task!==abcTicket||rev!==revision)return;
      external=null;
      notify(error.message);
    } finally{
      if(task===abcTicket&&rev===revision){
        loadingABC=false;
        render();
      }

    }

  });
  $('stockSheet').addEventListener('change',()=>{
    inventory=books[Number($('stockSheet').value)]?.parsed||null;
    page=0;
    render();
  });
  $('stockUseCurrent').addEventListener('click',()=>{
    abcTicket++;
    loadingABC=false;
    useExternal=false;
    page=0;
    render();
  });
  $('stockClear').addEventListener('click',()=>{
    revision++;
    stockTicket++;
    abcTicket++;
    loadingABC=loadingStock=false;
    inventory=null;
    books=[];
    fileName='';
    external=null;
    useExternal=false;
    abcName='';
    $('stockFile').value='';
    $('stockABCFile').value='';
    $('stockSheet').innerHTML='';
    $('stockSheet').disabled=true;
    render();
  });
  window.addEventListener('abc-analysis-changed',event=>{
    current=event.detail;
    page=0;
    render();
  });
  $('abcMarketplace').addEventListener('change',()=>{
    current=null;
    $('stockClear').click();
  });
  ['stockLimit','stockSearch'].forEach(id=>$(id).addEventListener('input',()=>{
    page=0;
    render();
  }));
  ['stockMode','stockBasis','stockClass'].forEach(id=>$(id).addEventListener('change',()=>{
    page=0;
    render();
  }));
  $('stockPrev').addEventListener('click',()=>{
    page=Math.max(0,page-1);
    render();
  });
  $('stockNext').addEventListener('click',()=>{
    page++;
    render();
  });
  $('stockExport').addEventListener('click',()=>{
    try{
      if(!inventory||!details()||loadingStock||loadingABC)return;
      const filtered=S.filter(rows(),controls());
      if(!filtered.length)return;
      X.writeFile(S.workbook(X,filtered,platform(),controls().basis,notes(),inventory.issues),`Contagem_Estoque_${platform()}_${localIsoDate()}.xlsx`);
    } catch(error){
      notify(error.message);
    }

  });
  render();
})();

/* === js/ui/abc.js === */

;
"use strict";
(function () {

  const ABC = window.MarketplaceABC;
  if (!ABC || !window.XLSX) return;
  const abcState = {
     files: [], datasets: [], analysis: null
  };
  let reading=false, savedId=null;
  let orderKey="position",orderDirection=1;
  const byId = id => document.getElementById(id);
  const abcMoney = value => new Intl.NumberFormat("pt-BR", {
     style: "currency", currency: "BRL"
  }).format(value || 0);
  const abcPercent = value => new Intl.NumberFormat("pt-BR", {
     minimumFractionDigits: 2, maximumFractionDigits: 2
  }).format(value || 0) + "%";
  const abcEscape = value => String(value ?? "").replace(/[&<>'"]/g, char => ({
     "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  }
  [char]));
  const localIsoDate=(d=new Date())=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.localIsoDate(d):`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const notify = message => typeof toast === "function" ? toast(message) : console.info(message);
  function fieldLabel(dataset, field) {

    const index = dataset.mapping[field];
    return index >= 0 ? String(dataset.headers[index] || field) : "não encontrada";
  }
  function clearAnalysis() {

    abcState.analysis = null;
    savedId=null;
    window.dispatchEvent(new CustomEvent("abc-analysis-changed",{
      detail:null
    }));
    byId("abcResults").hidden = true;
    byId("abcResultBody").innerHTML = "";
    byId("abcAudit").innerHTML="";
  }
  function renderFileList() {

    const list = byId("abcFileList");
    document.querySelectorAll(".import-progress li").forEach(n=>n.removeAttribute("aria-current"));
    byId(abcState.datasets.length?"stageReview":"stageUpload").setAttribute("aria-current","step");
    if (!abcState.files.length) {

      list.innerHTML = "";
      byId("abcDetectionSummary").hidden = true;
      byId("abcAnalyze").disabled = true;
      return;
    }
    list.innerHTML = abcState.files.map(file => `<div class="file-item"><div><strong>${abcEscape(file.name)}</strong><small>${new Intl.NumberFormat("pt-BR").format(file.size)} bytes</small></div><span class="source-chip ready">Selecionado</span></div>`).join("");
    const detected = byId("abcDetectionSummary");
    detected.hidden = false;
    detected.innerHTML = abcState.datasets.length
    ? `<strong>${abcState.datasets.length} aba${abcState.datasets.length === 1 ? "" : "s"} compatível${abcState.datasets.length === 1 ? "" : "eis"} encontrada${abcState.datasets.length === 1 ? "" : "s"}.</strong>` +
    abcState.datasets.map((dataset,index) => `<span><b>${abcEscape(dataset.fileName)} · ${abcEscape(dataset.sheetName)}</b> ID: ${abcEscape(fieldLabel(dataset, "listingId"))} · Faturamento: ${abcEscape(fieldLabel(dataset, "revenue"))} <label>Função da aba <select data-abc-role="${index}"><option value="revenue" ${dataset.role==="revenue"?"selected":""}>Fonte de vendas</option><option value="auxiliary" ${dataset.role==="auxiliary"?"selected":""}>Complementar: nomes e SKUs</option><option value="ignore" ${dataset.role==="ignore"?"selected":""}>Ignorar</option></select></label></span>`).join("")
    : "<strong>Nenhuma aba com ID do anúncio e faturamento foi reconhecida.</strong><span>Confira se o relatório possui as duas colunas obrigatórias.</span>";
    byId("abcAnalyze").disabled = abcState.datasets.length === 0;
  }
  async function parseFiles(files) {

    if(reading)return notify("Aguarde a leitura atual.");
    reading=true;
    const unique = [];
    const seen = new Set();
    for (const file of files) {

      const key = `${file.name}|${file.size}|${file.lastModified}`;
      if (!seen.has(key)) {
         seen.add(key);
        unique.push(file);
      }

    }
    abcState.demo=false;
    abcState.files = unique;
    abcState.datasets = [];
    clearAnalysis();
    byId("abcAnalyze").disabled = true;
    byId("abcMarketplace").disabled = true;
    byId("abcProcessing").hidden = false;
    byId("abcFileList").innerHTML = unique.map(file => `<div class="file-item"><div><strong>${abcEscape(file.name)}</strong><small>Processando…</small></div></div>`).join("");
    try {

      for (const file of unique) {

        if(file.size>50*1024*1024)throw new Error("Divida arquivos maiores que 50 MB.");
        const workbook = XLSX.read(await file.arrayBuffer(), {
           type: "array", cellDates: true
        });
        for (const sheetName of workbook.SheetNames) {

          const matrix = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
             header: 1, defval: null, raw: true
          });
          const tiktok=byId("abcMarketplace").value==="tiktok-shop";
          let detected = tiktok?ABC.findTikTokHeader(matrix):ABC.findHeaderRow(matrix);
          if(!detected&&!tiktok){
            for(let i=0;i<Math.min(25,matrix.length);i++){
              const headers=matrix[i]||[],mapping=ABC.detectColumns(headers);
              if(mapping.listingId>=0&&(mapping.name>=0||mapping.sku>=0)){
                detected={
                  headers,mapping,dataStartRow:i+1
                };
                break;
              }

            }

          }
          if (!detected) continue;
          abcState.datasets.push({

            fileName: file.name,
            sheetName,
            period:detected.period||"",revenueBasis:detected.revenueBasis||"",
            headers: detected.headers,
            mapping: detected.mapping,
            rows: matrix.slice(detected.dataStartRow)
          });
        }

      }
      // Uma única fonte financeira por padrão; demais abas enriquecem cadastro.
       let primary=abcState.datasets.find(d=>d.mapping.revenue>=0&&/vendas|sales|parentsku/i.test(d.fileName+" "+d.sheetName))||abcState.datasets.find(d=>d.mapping.revenue>=0);
      abcState.datasets.forEach(d=>d.role=d===primary?"revenue":"auxiliary");
      renderFileList();
      if(abcState.datasets.length)window.DashboardSignals?.imported('abc','Curva ABC');
      if (!abcState.datasets.length) notify("Não encontrei as colunas de ID do anúncio e faturamento.");
    } catch (error) {

      abcState.datasets = [];
      renderFileList();
      notify(`Não foi possível ler os arquivos: ${error.message}`);
    } finally {

      reading=false;
      byId("abcMarketplace").disabled=false;
      byId("abcProcessing").hidden = true;
    }

  }
  function runAnalysis() {

    const thresholdA = ABC.toNumber(byId("abcThresholdA").value);
    const thresholdB = ABC.toNumber(byId("abcThresholdB").value);
    if (!Number.isFinite(thresholdA) || !Number.isFinite(thresholdB) || thresholdA <= 0 || thresholdA >= thresholdB || thresholdB > 100) {

      return notify("Use limites válidos: A deve ser menor que B e B não pode ultrapassar 100%.");
    }
    const sources=abcState.datasets.filter(d=>d.role!=="auxiliary"&&d.role!=="ignore");
    if(sources.some(d=>d.mapping.revenue<0))return notify("A fonte de vendas precisa ter uma coluna de faturamento.");
    if(!sources.length)return notify("Selecione uma aba como fonte de vendas.");
    if(sources.length>1&&!confirm("Você selecionou mais de uma fonte de vendas. Confirma que elas não contêm vendas sobrepostas e pertencem ao período desejado? Abas idênticas serão ignoradas, mas sobreposições parciais precisam ser conferidas."))return;
    abcState.analysis = ABC.analyzeDatasets(abcState.datasets, {

      marketplace: byId("abcMarketplace").value,
      thresholdA,
      thresholdB
    });
    renderAnalysis();
    window.dispatchEvent(new CustomEvent("abc-analysis-changed",{
      detail:{
        marketplace:byId("abcMarketplace").value,files:abcState.files.map(f=>f.name),...window.ABCExport.details(abcState.datasets,abcState.analysis,byId("abcMarketplace").value)
      }

    }));
    if (!abcState.analysis.items.length) notify("Nenhuma linha com ID e faturamento positivo foi encontrada.");
    else notify(`${abcState.analysis.items.length} anúncios classificados.`);
  }
  function filteredItems() {

    if (!abcState.analysis) return [];
    const selectedClass = byId("abcClassFilter").value;
    const search = byId("abcSearch").value.trim().toLocaleLowerCase("pt-BR");
    return abcState.analysis.items.filter(item =>
    (selectedClass === "all" || item.abcClass === selectedClass) &&
    (!search || `${item.id} ${item.name} ${item.skus.join(" ")}`.toLocaleLowerCase("pt-BR").includes(search))
    ).sort((a,b)=>orderDirection*(typeof a[orderKey]==="number"?a[orderKey]-b[orderKey]:String(a[orderKey]).localeCompare(String(b[orderKey]),"pt-BR")));
  }
  function renderAnalysis() {

    if (!abcState.analysis) return clearAnalysis();
    const {
       items, stats, thresholds
    }
    = abcState.analysis;
    document.querySelectorAll(".import-progress li").forEach(n=>n.removeAttribute("aria-current"));
    byId("stageAnalyze").setAttribute("aria-current","step");
    byId("abcResults").hidden = false;
    byId("abcKpis").innerHTML = [
    [byId("abcMarketplace").value==="tiktok-shop"?"GMV analisado · Tudo":"Faturamento analisado", abcMoney(stats.totalRevenue)],
    ["Anúncios únicos", stats.uniqueListings],
    ["Classe A", stats.classA],
    ["Classe B", stats.classB],
    ["Classe C", stats.classC],
    ["Variações consolidadas", stats.consolidatedRows]
    ].map(([label, value]) => `<div class="kpi"><small>${abcEscape(label)}</small><strong>${abcEscape(value)}</strong></div>`).join("");
    const audit=abcState.analysis.audit||[];
    byId("abcAudit").innerHTML='<details><summary>Conferência por arquivo e aba</summary><p>Somente fontes de vendas entram no faturamento. Confira o período nos relatórios originais antes de exportar.</p><div class="review-table"><table><thead><tr><th>Arquivo / aba</th><th>Função</th><th>Linhas</th><th>Consideradas</th><th>Descartadas</th><th>Faturamento</th></tr></thead><tbody>'+audit.map(a=>`<tr><td>${abcEscape(a.Arquivo)} · ${abcEscape(a.Aba)}</td><td>${abcEscape(a.Funcao)}</td><td>${a.Linhas}</td><td>${a.Linhas_Consideradas||0}</td><td>${a.Linhas_Descartadas||0}</td><td>${abcMoney(a.Faturamento_Considerado)}</td></tr>`).join("")+'</tbody></table></div></details>';
    const notices = [];
    if(byId("abcMarketplace").value==="tiktok-shop")notices.push('TikTok Shop: base GMV do grupo Tudo, sem somar lives, vídeos, afiliados ou cofinanciamento. Não é valor líquido; reembolsos não são abatidos. Período(s): '+[...new Set(abcState.datasets.map(d=>d.period).filter(Boolean))].join('; ')+'. Produtos sem vendas constam no Excel.');
    notices.push(`${stats.revenueRows} linha${stats.revenueRows === 1 ? "" : "s"} com faturamento agrupada${stats.revenueRows === 1 ? "" : "s"} por ID-base do anúncio.`);
    if (stats.skippedAuxiliarySheets) notices.push(`${stats.skippedAuxiliarySheets} aba${stats.skippedAuxiliarySheets === 1 ? "" : "s"} auxiliar${stats.skippedAuxiliarySheets === 1 ? "" : "es"} da Shopee ignorada${stats.skippedAuxiliarySheets === 1 ? "" : "s"} para não repetir o faturamento da aba principal.`);
    if (stats.duplicateDetailRows) notices.push(`${stats.duplicateDetailRows} linha${stats.duplicateDetailRows === 1 ? "" : "s"} de variação da Shopee usada${stats.duplicateDetailRows === 1 ? "" : "s"} apenas para identificar os SKUs, sem somar o faturamento novamente.`);
    if (stats.zeroRevenueRows) notices.push(`${stats.zeroRevenueRows} linha${stats.zeroRevenueRows === 1 ? "" : "s"} sem faturamento positivo ignorada${stats.zeroRevenueRows === 1 ? "" : "s"}.`);
    if (stats.missingIdRows) notices.push(`${stats.missingIdRows} linha${stats.missingIdRows === 1 ? "" : "s"} sem ID reconhecido.`);
    if (stats.ambiguousIdRows) notices.push(`${stats.ambiguousIdRows} linha${stats.ambiguousIdRows === 1 ? "" : "s"} com mais de um ID foi ignorada por não permitir atribuição segura do faturamento.`);
    byId("abcAnalysisNotice").innerHTML = `<strong>Critério:</strong> A até ${abcPercent(thresholds.A)}, B até ${abcPercent(thresholds.B)} e C para o restante.<span>${notices.map(abcEscape).join(" ")}</span>`;
    const rows = filteredItems();
    byId("abcTableMeta").textContent=`${rows.length} de ${items.length} anúncios · O Excel inclui a análise completa.`;
    byId("abcResultBody").innerHTML = rows.map(item => `<tr>
      <td>${item.position}</td>
      <td><span class="abc-badge abc-${item.abcClass.toLowerCase()}">${item.abcClass}</span></td>
      <td><strong>${abcEscape(item.name)}</strong><small>${abcEscape(item.id)}${item.skus.length ? ` · ${item.skus.length} SKU${item.skus.length === 1 ? "" : "s"}` : ""}</small></td>
      <td>${abcMoney(item.revenue)}</td>
      <td>${abcPercent(item.share)}</td>
      <td>${abcPercent(item.cumulative)}</td>
      <td>${new Intl.NumberFormat("pt-BR").format(item.units)}</td>
      <td>${item.sourceRows > 1 ? `${item.sourceRows} linhas` : "1 linha"}</td>
    </tr>`).join("");
    byId("abcEmpty").hidden = rows.length > 0;
    byId("abcExportExcel").disabled = items.length === 0;
    byId("abcExportVariations").disabled = items.length === 0;
  }
  async function exportExcel(view="id") {

    if (!abcState.analysis?.items.length) return notify("Gere a Curva ABC primeiro.");
    const button=byId(view==="variations"?"abcExportVariations":"abcExportExcel");
    if(byId("abcExportExcel").dataset.exporting||byId("abcExportVariations").dataset.exporting)return;
    button.dataset.exporting="true";
    button.disabled=true;
    try {

      const workbook=window.ABCExport.workbook(XLSX,abcState.datasets,abcState.analysis,byId("abcMarketplace").value,view);
      const bytes=await window.ABCXlsxStyles.serialize(XLSX,window.JSZip,workbook);
      const url=URL.createObjectURL(new Blob([bytes],{
        type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      }));
      const link=document.createElement("a");
      link.href=url;
      link.download=`curva_abc_${view==="variations"?"variacoes":"por_id"}_${localIsoDate()}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(()=>URL.revokeObjectURL(url),10000);
      notify(view==="variations"?"Arquivo de variações da Curva ABC baixado.":"Arquivo por ID da Curva ABC baixado.");
    } catch(error){
      notify("Não foi possível exportar: "+error.message);
    } finally {
      delete button.dataset.exporting;
      button.disabled=!abcState.analysis?.items.length;
    }

  }
  function loadExample() {

    abcState.demo=true;
    byId("abcMarketplace").value="mercado-livre";
    abcState.files = [{
       name: "exemplo_mercado_livre.xlsx", size: 24576, lastModified: 0
    }];
    const headers = ["ID do anúncio", "SKU", "Produto", "Faturamento", "Unidades vendidas"];
    const rows = [
    ["MLB5334113522_183238691734", "CAPA-BEGE-2L", "Kit Capa Protetora para Sofá", 18500, 126],
    ["5334113522", "CAPA-BEGE-3L", "Kit Capa Protetora para Sofá", 7200, 48],
    ["MLB5300165036_183005740668", "LENCOL-PINK", "Kit Lençol Microfibra", 10400, 93],
    ["MLB3571263934", "LENCOL-QUEEN", "Jogo de Lençol Queen", 4100, 29],
    ["MLB2172037360", "EDREDOM-ELEELA", "Kit Edredom Dupla Face", 1800, 9]
    ];
    abcState.datasets = [{
       fileName: abcState.files[0].name, sheetName: "Vendas", headers, mapping: ABC.detectColumns(headers), rows
    }];
    clearAnalysis();
    renderFileList();
    runAnalysis();
  }
  function reset() {

    abcState.files = [];
    abcState.datasets = [];
    byId("abcFiles").value = "";
    byId("abcClassFilter").value = "all";
    byId("abcSearch").value = "";
    clearAnalysis();
    renderFileList();
  }
  byId("abcDetectionSummary").addEventListener("change",event=>{
    if(event.target.dataset.abcRole!==undefined){
      abcState.datasets[Number(event.target.dataset.abcRole)].role=event.target.value;
      clearAnalysis();
    }

  });
  byId("abcMarketplace").addEventListener("change",()=>{
    clearAnalysis();
    if(abcState.files.length&&abcState.files.every(f=>typeof f.arrayBuffer==="function"))parseFiles([...abcState.files]);
    else{
      abcState.datasets=[];
      renderFileList();
    }

  });
  ["abcThresholdA","abcThresholdB"].forEach(id=>byId(id).addEventListener("input",clearAnalysis));
  const drop = byId("abcDropZone");
  byId("abcSelectFiles").addEventListener("click", () => byId("abcFiles").click());
  drop.addEventListener("click", event => {
     if (!event.target.closest("button")) byId("abcFiles").click();
  });
  byId("abcFiles").addEventListener("change", event => parseFiles([...event.target.files]));
  drop.addEventListener("dragover", event => {
     event.preventDefault();
    drop.classList.add("dragging");
  });
  drop.addEventListener("dragleave", () => drop.classList.remove("dragging"));
  drop.addEventListener("drop", event => {
     event.preventDefault();
    drop.classList.remove("dragging");
    parseFiles([...event.dataTransfer.files]);
  });
  byId("abcAnalyze").addEventListener("click", runAnalysis);
  byId("abcClear").addEventListener("click", reset);
  byId("abcLoadExample").addEventListener("click", loadExample);
  byId("abcClassFilter").addEventListener("change", renderAnalysis);
  byId("abcSearch").addEventListener("input", renderAnalysis);
  byId("abcExportExcel").addEventListener("click", ()=>exportExcel("id"));
  byId("abcExportVariations").addEventListener("click", ()=>exportExcel("variations"));
  const columns=['position','abcClass','name','revenue','share','cumulative','units','sourceRows'];
  document.querySelectorAll('.abc-result-table th').forEach((th,i)=>{
    const label=th.textContent;
    const button=document.createElement('button');
    button.type='button';
    button.textContent=label+' ↕';
    button.setAttribute('aria-label','Ordenar por '+label);
    button.addEventListener('click',()=>{
      orderDirection=orderKey===columns[i]?-orderDirection:1;
      orderKey=columns[i];
      document.querySelectorAll('.abc-result-table th').forEach(n=>n.removeAttribute('aria-sort'));
      th.setAttribute('aria-sort',orderDirection===1?'ascending':'descending');
      renderAnalysis();
    });
    th.replaceChildren(button);
  });
  function snapshot(){
    return {
      demo:!!abcState.demo,marketplace:byId('abcMarketplace').value,period:byId('abcPeriod').value,files:abcState.files.map(f=>({
        name:f.name,size:f.size,lastModified:f.lastModified
      })),datasets:abcState.datasets,analysis:abcState.analysis,thresholdA:byId('abcThresholdA').value,thresholdB:byId('abcThresholdB').value
    };
  }
  function saveAnalysis(){
    if(!abcState.analysis)return true;
    try{
      savedId=window.AnalysisHistory.save(snapshot(),savedId);
      notify('Análise salva nesta loja.');
      return true;
    } catch(error){
      notify(error.message);
      return false;
    }

  }
  byId('abcPeriod').addEventListener('change',()=>{
    savedId=null;
  });
  byId('abcSaveAnalysis').addEventListener('click',saveAnalysis);
  byId('abcResetFilters').addEventListener('click',()=>{
    byId('abcClassFilter').value='all';
    byId('abcSearch').value='';
    renderAnalysis();
  });
  window.ABCWorkspace={
    reset,current:()=>abcState.analysis?snapshot():null,workbook:()=>{
      if(!abcState.analysis)throw Error('Gere ou retome uma Curva ABC primeiro.');
      return window.ABCExport.workbook(XLSX,abcState.datasets,abcState.analysis,byId('abcMarketplace').value);
    },beforeSwitch(){
      if(reading){
        notify('Aguarde a leitura das planilhas antes de trocar de loja.');
        return false;
      }
      if(abcState.analysis)return saveAnalysis();
      if(abcState.datasets.length)return confirm('Esta importação ainda não foi analisada. Trocar de loja e descartar os arquivos pendentes?');
      return true;
    },restore(data){
      if(!data?.analysis?.items||!Array.isArray(data.datasets))throw Error('Análise salva inválida.');
      abcState.files=[];
      byId('abcMarketplace').value=data.marketplace;
      byId('abcMarketplace').dispatchEvent(new Event('change'));
      abcState.demo=!!data.demo;
      abcState.files=data.files;
      abcState.datasets=data.datasets;
      abcState.analysis=data.analysis;
      savedId=data.id;
      byId('abcPeriod').value=data.period||'';
      byId('abcThresholdA').value=data.thresholdA;
      byId('abcThresholdB').value=data.thresholdB;
      byId('abcClassFilter').value='all';
      byId('abcSearch').value='';
      renderFileList();
      renderAnalysis();
      window.dispatchEvent(new CustomEvent('abc-analysis-changed',{
        detail:{
          marketplace:data.marketplace,files:data.files.map(f=>f.name),...window.ABCExport.details(data.datasets,data.analysis,data.marketplace)
        }

      }));
    }

  };
  renderFileList();
})();
