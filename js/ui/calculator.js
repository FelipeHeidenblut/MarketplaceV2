"use strict";
(function () {

  const read = id => Core.number($(id).value);
  const localIsoDate=(d=new Date())=>globalThis.MarketplaceUtils?globalThis.MarketplaceUtils.localIsoDate(d):`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  const result = (id, value, isPercent = false) => {
     $(id).textContent = isPercent ? percent(value) : money(value);
  };
  function updateMode() {

    const reverse = $("#calcMode").value === "margin";
    $("#calcSalePriceLabel").hidden = !reverse;
    $("#calcMarginTypeLabel").hidden = reverse;
    $("#calcPromotionLabel").hidden = reverse;
    $("#calcResultLabel1").textContent = reverse ? "Ponto de Equilíbrio" : "Valor ideal calculado";
    $("#calcResultLabel2").textContent = reverse ? "Margem %" : "Preço final sugerido";
    $("#calcResultLabel3").textContent = reverse ? "Lucro em R$" : "Lucro no preço sugerido";
    $("#formulaNote").textContent = reverse ? "A margem mostra quanto sobra após custo, taxa fixa e despesas percentuais." : "O preço sugerido é arredondado e recalculado para preservar a margem.";
    updateMarginType();
    clearResults();
  }
  function updateMarginType() {

    if ($("#calcMode").value === "margin") {
       $("#calcMarginLabel").childNodes[0].nodeValue = "Margem mínima desejada (%)";
      $("#calcMarginUnit").textContent = "%";
      return;
    }
    const reais = $("#calcMarginType").value === "reais";
    $("#calcMarginLabel").childNodes[0].nodeValue = reais ? "Margem de Contribuição (R$)" : "Margem de Contribuição (%)";
    $("#calcMarginUnit").textContent = reais ? "R$" : "%";
  }
  function clearResults() {

    result("#calcResult1", 0);
    result("#calcResult2", 0, $("#calcMode").value === "margin");
    result("#calcResult3", 0);
    $$("#calculatorResults strong").forEach(el => el.classList.remove("calculator-error", "calculator-success"));
    updateViability({
      status:"not-evaluated",label:"Aguardando cálculo",detail:""
    },{
      status:"not-evaluated",label:"Sem referência",detail:""
    });
    $("#calculatorExtras").hidden = true;
    $("#marketplaceComparison").hidden = true;
  }
  function pastedPrices() {

    const matches = $("#calcCompetitorPrices").value.match(/\d{1,3}(?:\.\d{3})+,\d{1,2}|\d+,\d{1,2}|\d+\.\d{1,2}|\d+/g) || [];
    return matches.map(Core.number).filter(value => value > 0).sort((a,b) => a-b);
  }
  function referenceValues() {

    const prices = pastedPrices();
    if (prices.length) {
       const middle = Math.floor(prices.length / 2);
      const median = prices.length % 2 ? prices[middle] : (prices[middle - 1] + prices[middle]) / 2;
      return {
         min:prices[0], average:median, max:prices[prices.length - 1], date:localIsoDate()
      };
    }
    const min=read("#calcReferenceMin"), max=read("#calcReferenceMax"), informed=read("#calcReferenceAverage");
    return {
      min,average:informed || (min > 0 && max > 0 ? (min + max) / 2 : 0),max,date:$("#calcReferenceDate").value
    };
  }
  function updatePriceHint() {

    const prices = pastedPrices();
    if (!prices.length) return $("#competitorPricesHint").textContent = "A calculadora usa a mediana para evitar que valores muito fora do padrão distorçam a análise.";
    const ref = referenceValues();
    $("#competitorPricesHint").textContent = `${prices.length} preços encontrados · faixa ${money(ref.min)} a ${money(ref.max)} · mediana ${money(ref.average)}.`;
  }
  function updateViability(financial, competitive) {

    const set = (selector, value) => {
       const el=$(selector);
      el.className=`status-badge ${value.status}`;
      el.textContent=value.label;
    };
    set("#calcFinancialStatus",financial);
    set("#calcCompetitiveStatus",competitive);
    $("#calcViabilityDetail").textContent = [financial.detail,competitive.detail].filter(Boolean).join(" ") || "Informe os dados e faça o cálculo para avaliar o produto.";
  }
  function selectedMarket() {

    const marketId = $("#calcMarketplace").value;
    const base = Core.MARKETPLACES.find(item => item.id === marketId) || {
       id: "custom", name: "Personalizado"
    };
    const profile = $("#calcRateProfile").value || "custom";
    return Core.applyProfile({
       ...base, profile, commission:read("#calcCommission"), fixedFee:read("#calcFixedFee"), tax:read("#calcTax"), advertising:read("#calcAds"), otherExpenses:read("#calcOther"), amazonInstallments:$("#calcAmazonInstallments").checked, plan:$("#calcAmazonPlan").value
    }, profile);
  }
  function updateRateFields(resetProfile = false) {

    const marketId = $("#calcMarketplace").value;
    const profiles = Core.getProfiles(marketId);
    const select = $("#calcRateProfile");
    const previous = resetProfile ? "" : select.value;
    select.innerHTML = profiles.length ? profiles.map(profile => `<option value="${profile.id}">${profile.label}</option>`).join("") : '<option value="custom">Taxa personalizada</option>';
    if ([...select.options].some(option => option.value === previous)) select.value = previous;
    const profile = profiles.find(item => item.id === select.value) || {};
    const automaticShopee = ["shopee2026","shopee2026oct","shopee2026octCpf"].includes(profile.feeModel);
    const custom = select.value === "custom" || marketId === "custom";
    if (!custom) {
      $("#calcCommission").value = profile.commission ?? 0;
      $("#calcFixedFee").value = profile.fixedFee !== undefined ? String(profile.fixedFee).replace(".", ",") : "0";
    }
    if (automaticShopee) {
       $("#calcCommission").value = 0;
      $("#calcFixedFee").value = 0;
    }
    $("#calcCommission").disabled = !custom;
    $("#calcFixedFee").disabled = automaticShopee;
    $("#calcAmazonPlanLabel").hidden = marketId !== "amazon";
    $("#calcAmazonInstallmentsLabel").hidden = marketId !== "amazon";
    const sources={
      shopee:['Pendente de confirmação','Outubro/2026 CNPJ: referência setorial de R$ 4,50 na faixa abaixo de R$ 80; regra da metade do preço abaixo de R$ 9. Confirmação direta na Shopee pendente. <a href="https://lojexa.com/blog/shopee-taxa-fixa-por-item-4-50-outubro-2026" target="_blank" rel="noopener noreferrer">Referência setorial da alteração</a>. Perfis antigos foram preservados. Use a taxa do seu painel; CPF e campanhas podem exigir personalização.','https://seller.shopee.com.br/edu/article/26839/Comissao-para-vendedores-CNPJ-e-CPF-em-2026'], 'mercado-livre':['Faixas públicas conferidas em 20/10/2026','Clássico 10–14%; Premium 15–19%. Perfis usam os tetos. Informe o custo fixo e o frete da sua operação; a logística afeta os custos.','https://vendedores.mercadolivre.com.br/nota/como-funcionam-as-taxas-do-mercado-livre'],amazon:['Tabela pública conferida em 20/10/2026','Comissões e mínimos variam por categoria. Individual: R$ 2/item. Parcelamento opcional: 1,5% a partir de R$ 40. Frete, logística e rateio de mensalidade devem ser informados nos custos por unidade. Comissão sobre frete cobrado ao comprador não é simulada.','https://venda.amazon.com.br/precos'],magalu:[select.value==='magalu-new'?'Campanha conferida em 20/10/2026':'Condição contratual — conferir no portal','9,9% para novos cadastros elegíveis por 90 dias ou R$ 100 mil em vendas. Perfis PAS anteriores não foram reconfirmados. Custos fixos e logísticos dependem do contrato.','https://universo.magalu.com/blog/artigo/comissaonovosvendedores']
    };
    const source=sources[marketId];
    $("#calcRateSource").classList.toggle('pending',marketId==='shopee'||marketId==='magalu'&&select.value!=='magalu-new');
    $("#calcRateSource").innerHTML=source?`<strong>${source[0]}</strong><br>${source[1]} <a href="${source[2]}" target="_blank" rel="noopener noreferrer">Consultar fonte oficial ↗</a>`:'Taxas personalizadas: informe os valores do seu contrato.';
    $("#calcRateNote").textContent = profile.note || (custom ? "Informe a condição comercial desejada." : "Comissão preenchida automaticamente conforme o perfil selecionado.");
    clearResults();
  }
  function values() {

    const market = selectedMarket();
    const profile = Core.getProfile(market);
    return {
       salePrice:read("#calcSalePrice"), cost:read("#calcCost"), otherCosts:read("#calcOtherCosts"), fixedFee:read("#calcFixedFee"), tax:read("#calcTax"), commission:read("#calcCommission"), advertising:read("#calcAds"), otherExpenses:read("#calcOther"), promotion:read("#calcPromotion"), margin:read("#calcMargin"), marginType:$("#calcMarginType").value, marketId:market.id, profile:market.profile, plan:market.plan, amazonInstallments:market.amazonInstallments, feeModel:profile.feeModel || market.feeModel
    };
  }
  function quickProduct() {
     return {
       cost:read("#calcCost"), otherCosts:read("#calcOtherCosts"), margin:read("#calcMargin"), marginType:$("#calcMarginType").value, discount:read("#calcPromotion")
    };
  }
  function renderBreakdown(analyzed, calculated, market, registrationPrice) {

    $("#calculatorExtras").hidden = false;
    const rows = [["Custo de aquisição",money(analyzed.totalCost)],["Comissão",`− ${money(analyzed.commissionValue)}`],["Impostos",`− ${money(analyzed.taxValue)}`],["Publicidade",`− ${money(analyzed.advertisingValue)}`],["Outras despesas",`− ${money(analyzed.otherExpensesValue)}`],["Taxa fixa",`− ${money(analyzed.appliedFixedFee)}`],["Resultado líquido antes do custo",money(analyzed.netRevenue)],["Lucro estimado",money(analyzed.profit)],["Margem efetiva",percent(analyzed.effectiveMargin)]];
    $("#calculationBreakdown").innerHTML = `<div class="breakdown-summary"><span>Preço final <strong>${money(analyzed.salePrice)}</strong></span>${read("#calcPromotion") ? `<span>Preço para cadastrar <strong>${money(registrationPrice)}</strong></span>` : ""}<span>Taxa aplicada <strong>${escapeHtml(analyzed.appliedRateLabel)}</strong></span></div><div class="breakdown-list">${rows.map(([label,value])=>`<div><span>${label}</span><strong>${value}</strong></div>`).join("")}</div>`;
    const reference = referenceValues();
    $("#pricingScenarios").innerHTML = Core.pricingScenarios(quickProduct(), market, calculated).map(scenario => {
       const competitive = Core.evaluateCompetitiveness(reference, scenario.salePrice);
      return `<article class="scenario-option ${scenario.id === "recommended" ? "recommended" : ""}"><small>${scenario.label}</small><strong>${money(scenario.salePrice)}</strong><span>Lucro ${money(scenario.profit)} · ${percent(scenario.effectiveMargin)}</span><span class="status-badge ${competitive.status}">${competitive.label}</span><p>${scenario.description}</p></article>`;
    }).join("");
  }
  function calculatePricing() {

    const market = selectedMarket();
    const calculated = Core.priceProduct(values());
    const ending = $("#calcPriceEnding").value;
    const {
       suggestedSalePrice: suggested, suggestedRegistrationPrice: registration, analyzed
    }
    = Core.resolvePromotionalPricing(quickProduct(), market, calculated.idealSaleValue, ending);
    result("#calcResult1", calculated.idealSaleValue);
    result("#calcResult2", suggested);
    result("#calcResult3", analyzed.profit);
    $("#formulaNote").textContent = `Preço para cadastrar em promoção: ${money(registration)}. Taxa aplicada no preço final: ${analyzed.appliedRateLabel}.`;
    updateViability(Core.evaluateFinancialViability(quickProduct(), analyzed),Core.evaluateCompetitiveness(referenceValues(), suggested));
    renderBreakdown(analyzed, calculated, market, registration);
  }
  function compareAll() {

    if (read("#calcCost") <= 0) return toast("Informe o custo ou valor pago à fábrica para comparar.");
    try {

      const product = quickProduct();
      const ending = $("#calcPriceEnding").value;
      const rows = Core.MARKETPLACES.map(base => {
         const saved = state.markets.find(item => item.id === base.id) || {};
        const market = Core.applyProfile({
           ...base, ...saved, profile:saved.profile || base.profile, tax:read("#calcTax"), advertising:read("#calcAds"), otherExpenses:read("#calcOther"), plan:base.id==="amazon"?$("#calcAmazonPlan").value:saved.plan||base.plan, amazonInstallments:base.id==="amazon"&&$("#calcAmazonInstallments").checked, confirmed:true
        }, saved.profile || base.profile);
        const calculated = Core.calculate(product, market);
        const suggested = Core.suggestCommercialPrice(product, market, calculated.idealSaleValue, ending);
        const analyzed = Core.analyzeSalePrice(product, market, suggested);
        const financial = Core.evaluateFinancialViability(product, analyzed);
        return {
          market,suggested,analyzed,financial
        };
      });
      $("#comparisonBody").innerHTML = rows.map(row => `<tr><td><strong>${escapeHtml(row.market.name)}</strong></td><td class="price-main">${money(row.suggested)}</td><td>${escapeHtml(row.analyzed.appliedRateLabel)}</td><td>${money(row.analyzed.netRevenue)}</td><td class="${row.analyzed.profit >= 0 ? "positive" : "negative"}">${money(row.analyzed.profit)}</td><td>${percent(row.analyzed.effectiveMargin)}</td><td><span class="status-badge ${row.financial.status}">${row.financial.label}</span></td></tr>`).join("");
      $("#marketplaceComparison").hidden = false;
      $("#marketplaceComparison").scrollIntoView({
        behavior:"smooth",block:"start"
      });
    } catch (error) {
       toast(error.message);
    }

  }
  $("#quickCalculator").addEventListener("submit", event => {

    event.preventDefault();
    try {

      if (read("#calcCost") <= 0) {
         $("#calcCost").setAttribute("aria-invalid","true");
        $("#calcCost").focus();
        $("#calcResult1").textContent = "—";
        $("#calcResult2").textContent = "—";
        $("#calcResult3").textContent = "—";
        $("#formulaNote").textContent = "Sem custo não é possível calcular preço, lucro ou margem.";
        return updateViability({
          status:"not-evaluated",label:"Não avaliada",detail:"Informe o custo ou valor pago à fábrica."
        },{
          status:"not-evaluated",label:"Não avaliada",detail:"Sem preço calculado não há comparação."
        });
      }
      $("#calcCost").removeAttribute("aria-invalid");
      if ($("#calcMode").value === "margin") {
         const calculated = Core.discoverMargin(values());
        result("#calcResult1",calculated.breakEven);
        result("#calcResult2",calculated.effectiveMargin,true);
        result("#calcResult3",calculated.profit);
        $("#formulaNote").textContent = `Taxa aplicada: ${calculated.appliedRateLabel}.`;
        updateViability(Core.evaluateFinancialViability({
          cost:read("#calcCost"),otherCosts:read("#calcOtherCosts"),margin:read("#calcMargin"),marginType:"percentage"
        },calculated),Core.evaluateCompetitiveness(referenceValues(),read("#calcSalePrice")));
      } else calculatePricing();
    } catch (error) {
       clearResults();
      toast(error.message);
    }

  });
  $("#calcCompetitorPrices").addEventListener("input",updatePriceHint);
  $("#compareMarketplaces").addEventListener("click",compareAll);
  $("#calcMode").addEventListener("change",updateMode);
  $("#calcMarginType").addEventListener("change",updateMarginType);
  $("#calcMarketplace").addEventListener("change",()=>updateRateFields(true));
  $("#calcRateProfile").addEventListener("change",()=>updateRateFields(false));
  $("#calcAmazonPlan").addEventListener("change",clearResults);
  $("#calcAmazonInstallments").addEventListener("change",clearResults);
  $("#calcPriceEnding").addEventListener("change",clearResults);
  $("#clearCalculator").addEventListener("click",()=>{
     $("#quickCalculator").reset();
    updateRateFields(true);
    updateMode();
    updateMarginType();
    updatePriceHint();
  });
  $("#quickCalculator").addEventListener("input",clearResults);
  updateRateFields(true);
  updateMode();
  updateMarginType();
})();
