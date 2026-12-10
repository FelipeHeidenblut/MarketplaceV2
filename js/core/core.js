(function (root, factory) {

  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MarketplaceCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {

  "use strict";
  const MARKETPLACES = [
  {
     id: "shopee", name: "Shopee", titleLimit: 120, profile: "shopee-2026-10"
  },
  {
     id: "mercado-livre", name: "Mercado Livre", titleLimit: 60, profile: "ml-classico"
  },
  {
     id: "amazon", name: "Amazon", titleLimit: 200, profile: "amazon-casa", plan: "professional"
  },
  {
     id: "magalu", name: "Magalu", titleLimit: 100, profile: "magalu-new"
  }
  ];
  const RATE_PROFILES = {

    shopee: [
    {
       id: "shopee-2026-10", label: "CNPJ / CPF (< 450 ped.) — outubro/2026", feeModel: "shopee2026oct", note: "20% + R$ 4,50 abaixo de R$ 80 (abaixo de R$ 9: 20% + metade do preço); 14% + R$ 16 / R$ 20 / R$ 26 nas faixas seguintes. Confira campanhas extras no painel."
    },
    {
       id: "shopee-2026-10-cpf", label: "CPF (> 450 pedidos/90d) — outubro/2026", feeModel: "shopee2026octCpf", note: "Inclui adicional de R$ 3,00/item para CPF com mais de 450 pedidos em 90 dias: 20% + R$ 7,50 (< R$ 80), 14% + R$ 19 (R$ 80–99,99), 14% + R$ 23 (R$ 100–199,99) e 14% + R$ 29 (>= R$ 200)."
    },
    {
       id: "shopee-2026", label: "Tabela anterior — pendente de conferência", feeModel: "shopee2026", note: "Tabela da versão 1.0.9 (R$ 4,00 abaixo de R$ 80), substituída pelo reajuste de outubro/2026. Preservada para compatibilidade."
    },
    {
       id: "custom", label: "Taxa personalizada", note: "Use somente quando houver uma condição comercial diferente."
    }
    ],
    "mercado-livre": [
    {
       id: "ml-classico", label: "Clássico — conservador", commission: 14, note: "Usa o teto da faixa pública de 10% a 14%. A tarifa operacional/logística permanece separada."
    },
    {
       id: "ml-premium", label: "Premium — conservador", commission: 19, note: "Usa o teto da faixa pública de 15% a 19%. A tarifa operacional/logística permanece separada."
    },
    {
       id: "custom", label: "Taxa personalizada", note: "Informe a comissão exata mostrada na categoria do anúncio."
    }
    ],
    amazon: [
    {
       id: "amazon-casa", label: "Casa", commission: 12, minimumFee: 2
    },
    {
       id: "amazon-cozinha", label: "Cozinha", commission: 12, minimumFee: 2
    },
    {
       id: "amazon-bebes", label: "Produtos para bebês", commission: 12, minimumFee: 2
    },
    {
       id: "amazon-pets", label: "Produtos para animais", commission: 12, minimumFee: 2
    },
    {
       id: "amazon-saude", label: "Saúde e cuidados pessoais", commission: 12, minimumFee: 1
    },
    {
       id: "amazon-beleza", label: "Beleza", commission: 13, minimumFee: 2
    },
    {
       id: "amazon-roupas", label: "Roupas e acessórios", commission: 14, minimumFee: 2
    },
    {
       id: "amazon-calcados", label: "Calçados, bolsas e óculos", commission: 14, minimumFee: 2
    },
    {
       id: "amazon-eletronicos", label: "Eletrônicos portáteis", commission: 13, minimumFee: 2
    },
    {
       id: "amazon-celulares", label: "Celulares", commission: 11, minimumFee: 2
    },
    {
       id: "amazon-esportes", label: "Esportes, aventura e lazer", commission: 12, minimumFee: 2
    },
    {
       id: "amazon-papelaria", label: "Papelaria e escritório", commission: 13, minimumFee: 2
    },
    {
       id: "amazon-livros", label: "Livros", commission: 15, minimumFee: 2
    },
    {
       id: "amazon-moveis", label: "Móveis", feeModel: "amazonFurniture", minimumFee: 2, note: "15% até R$ 200 e 10% sobre o excedente."
    },
    {
       id: "amazon-alimentos", label: "Comidas e bebidas", commission: 10, minimumFee: 1
    },
    {
       id: "amazon-jardim", label: "Jardim e piscina", commission: 12, minimumFee: 2
    },
    {
       id: "amazon-brinquedos", label: "Brinquedos e jogos", commission: 12, minimumFee: 2
    },
    {
       id: "amazon-acessorios", label: "Acessórios eletrônicos e PC", feeModel: "amazonAccessories", minimumFee: 2, note: "15% até R$ 100 e 10% sobre o excedente."
    },
    {
       id: "amazon-outras", label: "Demais categorias", commission: 15, minimumFee: 2
    },
    {
       id: "custom", label: "Taxa personalizada"
    }
    ],
    magalu: [
    {
       id: "magalu-new", label: "Novo seller — promocional (9,9% + R$ 5,00)", commission: 9.9, fixedFee: 5, note: "Campanha para novos vendedores: 9,9% por 90 dias ou até R$ 100 mil em vendas + tarifa fixa base de R$ 5,00/item (ajuste para R$ 5,50 em Moda/Beleza/Pet/Brinquedos)."
    },
    {
       id: "magalu-standard", label: "Tabela padrão — geral (18% + R$ 5,00)", commission: 18, fixedFee: 5, note: "Referência padrão após período promocional: 18% de comissão + tarifa fixa de R$ 5,00 por item vendido. Confira sua categoria no Portal do Seller."
    },
    {
       id: "magalu-standard-moda", label: "Tabela padrão — Moda/Beleza/Pet/Brinquedos (20% + R$ 5,50)", commission: 20, fixedFee: 5.5, note: "Referência para categorias com tarifa fixa reajustada para R$ 5,50/item e comissão de referência de 20%. Confira seu contrato no Portal do Seller."
    },
    {
       id: "magalu-pas-flow", label: "PAS — repasse fluxo (legado)", commission: 11, note: "Perfil anterior do PAS, preservado para compatibilidade. Confira seu contrato e tarifa fixa antes de usar."
    },
    {
       id: "magalu-pas-auto", label: "PAS — antecipado automático (legado)", commission: 13, note: "Perfil anterior do PAS, preservado para compatibilidade. Confira seu contrato e tarifa fixa antes de usar."
    },
    {
       id: "custom", label: "Condição do contrato", note: "Informe uma vez a comissão e o custo fixo exibidos no contrato/portal."
    }
    ]
  };
  const number = value => {

    if (typeof value === "number") return Number.isFinite(value) ? value : 0;
    let text = String(value ?? "").trim().replace(/R\$|%|\s/g, "");
    if (text.includes(",")) text = text.replace(/\./g, "").replace(",", ".");
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : 0;
  };
  const percentage = value => number(value) / 100;
  const clean = value => String(value ?? "").trim().replace(/\s+/g, " ");
  const splitItems = value => String(value ?? "").split(/[;|\n]+/).map(clean).filter(Boolean);
  const round = value => Math.round((value + Number.EPSILON) * 100) / 100;
  function commercialRound(value, ending = "90") {

    const price = Math.max(0, number(value));
    if (!price) return 0;
    const cents = ending === "99" ? .99 : ending === "00" ? 0 : .90;
    let candidate = Math.floor(price) + cents;
    if (candidate + .0001 < price) candidate = Math.floor(price) + 1 + cents;
    return round(candidate);
  }
  function getProfiles(marketId) {
     return RATE_PROFILES[marketId] || [];
  }
  function getProfile(market) {
     return getProfiles(market.id).find(profile => profile.id === market.profile) || getProfiles(market.id)[0] || {};
  }
  function applyProfile(market, profileId) {

    const profile = getProfiles(market.id).find(item => item.id === profileId) || getProfiles(market.id)[0] || {};
    const fixedFee = profile.fixedFee !== undefined && !(number(market.fixedFee) > 0 && market.profile === profile.id) ? profile.fixedFee : (market.fixedFee ?? 0);
    return {
       ...market, profile: profile.id, commission: profile.commission ?? market.commission ?? 0, fixedFee, feeModel: profile.feeModel || "static", minimumFee: profile.minimumFee ?? 0, rateNote: profile.note || ""
    };
  }
  function resolveMarketplaceFees(market, salePrice) {

    const price = Math.max(0, number(salePrice));
    const profile = getProfile(market);
    const feeModel = market.feeModel || profile.feeModel || "static";
    let commission = number(profile.commission ?? market.commission);
    let fixedFee = number(market.fixedFee);
    if (["shopee2026","shopee2026oct","shopee2026octCpf"].includes(feeModel)) {

      const isOct = feeModel === "shopee2026oct" || feeModel === "shopee2026octCpf";
      const cpfExtra = feeModel === "shopee2026octCpf" ? 3 : 0;
      const cutoff = isOct ? 9 : 8;
      const fee = (isOct ? 4.5 : 4) + cpfExtra;
      if (price < cutoff) return {
         commission: 70, fixedFee: 0, label: "20% + adicional equivalente a 50% do item"
      };
      if (price < 80) return {
         commission: 20, fixedFee: fee, label: `20% + R$ ${fee.toFixed(2).replace(".",",")}`
      };
      if (price < 100) return {
         commission: 14, fixedFee: 16 + cpfExtra, label: `14% + R$ ${16 + cpfExtra}`
      };
      if (price < 200) return {
         commission: 14, fixedFee: 20 + cpfExtra, label: `14% + R$ ${20 + cpfExtra}`
      };
      return {
         commission: 14, fixedFee: 26 + cpfExtra, label: `14% + R$ ${26 + cpfExtra}`
      };
    }
    if (["amazonFurniture","amazonAccessories"].includes(feeModel)) {

      const threshold=feeModel==="amazonFurniture"?200:100;
      commission = price <= threshold ? 15 : 10;
      if (price > threshold) fixedFee += threshold*.05;
    }
    if (market.id === "amazon") {

      const referral = Math.max(price * commission / 100, number(profile.minimumFee));
      commission = price ? referral / price * 100 : commission;
      if (market.amazonInstallments && price >= 40) commission += 1.5;
      if ((market.plan || "professional") === "individual") fixedFee += 2;
    }
    return {
       commission, fixedFee, label: `${round(commission)}%${fixedFee ? ` + R$ ${round(fixedFee).toFixed(2).replace(".", ",")}` : ""}`
    };
  }
  function calculateWithTerms(product, market, terms, forcedTarget) {

    const cost = number(product.cost);
    const otherCosts = number(product.otherCosts);
    const margin = product.marginType === "reais" ? number(product.margin) : percentage(product.margin);
    const discount = percentage(product.discount);
    const commission = percentage(terms.commission);
    const tax = percentage(market.tax);
    const advertising = percentage(market.advertising ?? market.campaign);
    const otherExpenses = percentage(market.otherExpenses);
    const fixedFee = number(terms.fixedFee);
    const variableRate = commission + tax + advertising + otherExpenses;
    if (cost <= 0) throw new Error("O custo do produto deve ser maior que zero.");
    if (margin < 0 || (product.marginType !== "reais" && margin >= 1) || discount < 0 || discount >= 1) throw new Error("Revise a margem e a promoção informadas.");
    if (variableRate >= 1) throw new Error(`As taxas variáveis de ${market.name} devem somar menos de 100%.`);
    const totalCost = cost + otherCosts;
    const breakEven = (totalCost + fixedFee) / (1 - variableRate);
    let targetPrice;
    if (product.marginType === "reais") targetPrice = (totalCost + fixedFee + margin) / (1 - variableRate);
    else {

      const denominator = 1 - variableRate - margin;
      if (denominator <= 0) throw new Error(`Taxas + margem de ${market.name} devem somar menos de 100%.`);
      targetPrice = (totalCost + fixedFee) / denominator;
    }
    if (forcedTarget !== undefined) targetPrice = Math.max(targetPrice, forcedTarget);
    const listPrice = targetPrice / (1 - discount);
    const promotionalPrice = listPrice * (1 - discount);
    const netRevenue = promotionalPrice * (1 - variableRate) - fixedFee;
    const profit = netRevenue - totalCost;
    return {

      totalCost: round(totalCost), variableRate, breakEven: round(breakEven), targetPrice: round(targetPrice), listPrice: round(listPrice),
      promotionalPrice: round(promotionalPrice), profit: round(profit), effectiveMargin: promotionalPrice ? profit / promotionalPrice : 0,
      idealSaleValue: round(targetPrice), registrationValue: round(listPrice), marginValue: round(profit),
      appliedCommission: round(terms.commission), appliedFixedFee: round(fixedFee), appliedRateLabel: terms.label
    };
  }
  function calculate(product, market) {

    const profile = getProfile(market);
    const activeFeeModel = market.feeModel || profile.feeModel;
    if (["shopee2026","shopee2026oct","shopee2026octCpf"].includes(activeFeeModel)) {

      const isOct = activeFeeModel === "shopee2026oct" || activeFeeModel === "shopee2026octCpf";
      const cpfExtra = activeFeeModel === "shopee2026octCpf" ? 3 : 0;
      const cutoff = isOct ? 9 : 8;
      const fee = (isOct ? 4.5 : 4) + cpfExtra;
      const tiers = [
      {
         min: 0, max: cutoff, commission: 70, fixedFee: 0, label: "20% + adicional equivalente a 50% do item"
      },
      {
         min: cutoff, max: 80, commission: 20, fixedFee: fee, label: `20% + R$ ${fee.toFixed(2).replace(".",",")}`
      },
      {
         min: 80, max: 100, commission: 14, fixedFee: 16 + cpfExtra, label: `14% + R$ ${16 + cpfExtra}`
      },
      {
         min: 100, max: 200, commission: 14, fixedFee: 20 + cpfExtra, label: `14% + R$ ${20 + cpfExtra}`
      },
      {
         min: 200, max: Infinity, commission: 14, fixedFee: 26 + cpfExtra, label: `14% + R$ ${26 + cpfExtra}`
      }
      ];
      const candidates = [];
      let lastError;
      for (const tier of tiers) {

        try {

          const result = calculateWithTerms(product, market, tier, tier.min);
          const price = Math.ceil((result.idealSaleValue - .0000001) * 100) / 100;
          if (price >= tier.min && price < tier.max) candidates.push(result);
        } catch (error) {
           lastError = error;
        }

      }
      if (!candidates.length) throw lastError || new Error("Não foi encontrado preço viável nas faixas cadastradas.");
      const best = candidates.sort((a, b) => a.idealSaleValue - b.idealSaleValue)[0];
      if (number(product.margin) > 0) best.breakEven = calculate({
         ...product, margin: 0, marginType: "percentage"
      }, market).idealSaleValue;
      return best;
    }
    if(market.id==="amazon"){

      // Solve each interval separately: the R$40 installment charge creates a jump.
       function solve(targetProduct){

        const total=number(targetProduct.cost)+number(targetProduct.otherCosts),margin=number(targetProduct.margin),amount=targetProduct.marginType==='reais';
        const score=price=>{
          const terms=resolveMarketplaceFees(market,price),rate=(terms.commission+number(market.tax)+number(market.advertising??market.campaign)+number(market.otherExpenses))/100;
          return price*(1-rate)-terms.fixedFee-total-(amount?margin:price*margin/100);
        };
        for(const [lo,hi] of [[.01,39.99],[40,99.99],[100,199.99],[200,Infinity]]){

          let upper=Number.isFinite(hi)?hi:Math.max(400,total*2+margin*2);
          while(!Number.isFinite(hi)&&score(upper)<0&&upper<1e12)upper*=2;
          if(score(upper)<-1e-8)continue;
          let lower=lo;
          if(score(lower)<0)for(let i=0;i<80;i++){
            const mid=(lower+upper)/2;
            if(score(mid)>=0)upper=mid;
            else lower=mid;
          } else upper=lower;
          const candidate=Math.ceil((upper-1e-8)*100)/100;
          if(candidate<=hi&&score(candidate)>=-1e-6)return candidate;
        }
        throw Error('Não há preço viável com estas taxas e margem.');
      }
      const target=solve(product),terms=resolveMarketplaceFees(market,target),result=calculateWithTerms(product,market,terms,target);
      result.breakEven=solve({
        ...product,margin:0,marginType:'percentage'
      });
      return result;
    }
    const initial = resolveMarketplaceFees(market, 100);
    let result = calculateWithTerms(product, market, initial);
    const resolved = resolveMarketplaceFees(market, result.idealSaleValue);
    result = calculateWithTerms(product, market, resolved);
    return result;
  }
  function priceProduct(input) {

    return calculate(
    {
       cost: input.cost, otherCosts: input.otherCosts || 0, margin: input.margin, marginType: input.marginType || "percentage", discount: input.promotion
    },
    {
       id: input.marketId || "custom", name: "Marketplace", profile: input.profile || "custom", plan: input.plan, amazonInstallments: input.amazonInstallments, feeModel: input.feeModel, commission: input.commission, fixedFee: input.fixedFee, tax: input.tax, advertising: input.advertising, otherExpenses: input.otherExpenses
    }
    );
  }
  function discoverMargin(input) {

    const salePrice = number(input.salePrice);
    const cost = number(input.cost) + number(input.otherCosts);
    const market = {
       id: input.marketId || "custom", profile: input.profile || "custom", plan: input.plan, amazonInstallments: input.amazonInstallments, feeModel: input.feeModel, commission: input.commission, fixedFee: input.fixedFee
    };
    const terms = resolveMarketplaceFees(market, salePrice);
    const fixedFee = number(terms.fixedFee);
    const variableRate = percentage(input.tax) + percentage(terms.commission) + percentage(input.advertising) + percentage(input.otherExpenses);
    if (salePrice <= 0 || cost <= 0) throw new Error("Preço de venda e custo devem ser maiores que zero.");
    if (variableRate >= 1) throw new Error("As despesas percentuais devem somar menos de 100%.");
    const breakEven = calculate({
      cost,margin:0,marginType:"percentage",discount:0
    },{
      ...market,name:"Marketplace",tax:input.tax,advertising:input.advertising,otherExpenses:input.otherExpenses
    }).breakEven;
    const profit = salePrice * (1 - variableRate) - cost - fixedFee;
    return {
       breakEven: round(breakEven), effectiveMargin: profit / salePrice, profit: round(profit), appliedCommission: round(terms.commission), appliedFixedFee: round(fixedFee), appliedRateLabel: terms.label
    };
  }
  function analyzeSalePrice(product, market, salePrice) {

    const price = number(salePrice);
    const totalCost = number(product.cost) + number(product.otherCosts);
    if (price <= 0 || totalCost <= 0) throw new Error("Preço e custo devem ser maiores que zero.");
    const terms = resolveMarketplaceFees(market, price);
    const variableRate = percentage(terms.commission) + percentage(market.tax) + percentage(market.advertising ?? market.campaign) + percentage(market.otherExpenses);
    if (variableRate >= 1) throw new Error(`As taxas variáveis de ${market.name || "marketplace"} devem somar menos de 100%.`);
    const profit = price * (1 - variableRate) - number(terms.fixedFee) - totalCost;
    return {

      salePrice: round(price), totalCost: round(totalCost), variableRate, profit: round(profit), marginValue: round(profit),
      effectiveMargin: price ? profit / price : 0, appliedCommission: round(terms.commission), appliedFixedFee: round(terms.fixedFee),
      appliedRateLabel: terms.label, netRevenue: round(price * (1 - variableRate) - number(terms.fixedFee)),
      taxValue: round(price * percentage(market.tax)), commissionValue: round(price * percentage(terms.commission)),
      advertisingValue: round(price * percentage(market.advertising ?? market.campaign)), otherExpensesValue: round(price * percentage(market.otherExpenses))
    };
  }
  function suggestCommercialPrice(product, market, idealPrice, ending = "90") {

    let candidate = commercialRound(idealPrice, ending);
    for (let attempt = 0; attempt < 100; attempt++) {

      const analyzed = analyzeSalePrice(product, market, candidate);
      const targetReached = product.marginType === "reais" ? analyzed.profit + .01 >= number(product.margin) : analyzed.effectiveMargin + .0001 >= percentage(product.margin);
      if (targetReached) return candidate;
      candidate = commercialRound(candidate + 1, ending);
    }
    throw new Error("Não foi possível preservar a margem no arredondamento. Revise as taxas.");
  }
  function resolvePromotionalPricing(product, market, idealPrice, ending = "90") {

    let suggestedSalePrice = suggestCommercialPrice(product, market, idealPrice, ending);
    let suggestedRegistrationPrice = commercialRound(suggestedSalePrice / (1 - percentage(product.discount)), ending);
    // O desconto incide sobre o preço de cadastro já arredondado.
     for (let attempt = 0; attempt < 100; attempt++) {

      suggestedSalePrice = round(suggestedRegistrationPrice * (1 - percentage(product.discount)));
      const analyzed = analyzeSalePrice(product, market, suggestedSalePrice);
      if (product.marginType === "reais" ? analyzed.profit + .001 >= number(product.margin) : analyzed.effectiveMargin + 1e-9 >= percentage(product.margin)) {

        return {
           suggestedSalePrice, suggestedRegistrationPrice, analyzed
        };
      }
      if (attempt === 99) throw new Error("Revise o preço de cadastro e a promoção.");
      suggestedRegistrationPrice = commercialRound(suggestedRegistrationPrice + 1, ending);
    }

  }
  function pricingScenarios(product, market, calculated) {

    const scenarios = [];
    try {

      const competitive = suggestCommercialPrice({
        ...product, margin:2, marginType:"percentage"
      }, market, calculate({
        ...product, margin:2, marginType:"percentage"
      }, market).idealSaleValue, "90");
      scenarios.push({
         id:"competitive", label:"Competitivo", description:"Cobre custos com uma pequena folga.", ...analyzeSalePrice(product, market, competitive)
      });
    } catch (_) {}
    const recommended = suggestCommercialPrice(product, market, calculated.idealSaleValue, "90");
    const higherMargin = commercialRound(Math.max(recommended * 1.10, recommended + 1), "90");
    scenarios.push(
    {
       id:"recommended", label:"Recomendado", description:"Preserva a margem desejada.", ...analyzeSalePrice(product, market, recommended)
    },
    {
       id:"higher-margin", label:"Maior margem", description:"Testa 10% acima do recomendado.", ...analyzeSalePrice(product, market, higherMargin)
    }
    );
    return scenarios;
  }
  function buildTitle(product, limit) {

    const raw = [product.brand, product.name, product.category, product.kit, product.material, product.color, product.size, product.keywords].map(clean).filter(Boolean).join(" ");
    const seen = new Set();
    const words = raw.split(" ").filter(word => {

      const key = word.toLocaleLowerCase("pt-BR").replace(/[^a-z0-9áàâãéèêíïóôõöúç-]/gi, "");
      // Repetições em medidas, unidades e códigos são significativas.
       if (/\d/.test(word) || /^(x|×|m|cm|mm|kg|g|ml|l)$/i.test(word)) return true;
      if (!key) return true;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    const title = words.join(" ");
    if (title.length <= limit) return title;
    const cut = title.slice(0, limit + 1).replace(/\s+\S*$/, "").replace(/[\s\-/,.;]+$/, "");
    return cut || title.slice(0, limit);
  }
  function buildDescription(product, marketId) {

    const intro = clean(product.baseDescription) || clean(product.name);
    const section = (title, items) => items.length ? `${title}\n${items.map(item => `• ${item}`).join("\n")}` : "";
    const details = [["Marca", product.brand], ["Material", product.material], ["Cor", product.color], ["Tamanho", product.size], ["Conteúdo da embalagem", product.packageContents], ["Garantia", product.warranty]].filter(([, value]) => clean(value)).map(([label, value]) => `${label}: ${clean(value)}`);
    const closing = marketId === "mercado-livre" ? "INFORMAÇÕES IMPORTANTES\n• Confira medidas e variações antes da compra.\n• Tire suas dúvidas antes de finalizar o pedido." : marketId === "amazon" ? "INFORMAÇÕES DO PRODUTO\n• Verifique medidas, compatibilidade e itens inclusos antes da compra." : marketId === "magalu" ? "IMPORTANTE\n• Confira medidas, cores e variações. As cores podem variar conforme a tela." : "OBSERVAÇÕES\n• Confira medidas, cores e variações antes da compra.\n• As cores podem variar conforme a tela e a iluminação.";
    return [intro, section("BENEFÍCIOS", splitItems(product.benefits)), section("CARACTERÍSTICAS", splitItems(product.features)), section("FICHA TÉCNICA", details), closing].filter(Boolean).join("\n\n");
  }
  function evaluateAdQuality(product, title, limit) {

    let score = 20;
    const missing = [];
    const checks = [
    ["marca", product.brand, 8], ["categoria", product.category, 6], ["cor", product.color, 6], ["tamanho ou medida", product.size, 10],
    ["material", product.material, 10], ["conteúdo da embalagem", product.packageContents || product.kit, 10], ["descrição-base", product.baseDescription, 8],
    ["características", product.features, 8], ["benefícios", product.benefits, 8], ["garantia", product.warranty, 6]
    ];
    checks.forEach(([label,value,points]) => {
       if (clean(value)) score += points;
      else missing.push(label);
    });
    if (!title || title.length < Math.min(40, limit * .55)) {
       score -= 8;
      missing.unshift("título mais completo");
    }
    if (title && title.length > limit) score -= 15;
    score = Math.max(0, Math.min(100, score));
    return {
       score, label: score >= 85 ? "Excelente" : score >= 70 ? "Bom" : score >= 50 ? "Pode melhorar" : "Incompleto", missing
    };
  }
  const REFERENCE_PREFIX = {
     shopee: "shopee", "mercado-livre": "mercadoLivre", amazon: "amazon", magalu: "magalu"
  };
  function parseReferenceDate(value) {

    const text = clean(value);
    if (!text) return null;
    const br = text.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    const normalized = br ? `${br[3]}-${br[2]}-${br[1]}` : text.slice(0,10);
    const date = new Date(`${normalized}T12:00:00`);
    return Number.isNaN(date.getTime()) ? null : date;
  }
  function getMarketReference(product, marketId) {

    const prefix = REFERENCE_PREFIX[marketId];
    if (!prefix) return {
       min:0, average:0, max:0, date:""
    };
    const min = number(product[`${prefix}PriceMin`]);
    const max = number(product[`${prefix}PriceMax`]);
    const informedAverage = number(product[`${prefix}PriceAverage`]);
    const average = informedAverage || (min > 0 && max > 0 ? (min + max) / 2 : 0);
    return {
       min:round(min), average:round(average), max:round(max), date:clean(product[`${prefix}ResearchDate`]), averageDerived:!informedAverage && average > 0
    };
  }
  function evaluateFinancialViability(product, values) {

    if (number(product.cost) <= 0 || !values || !Number.isFinite(values.profit)) return {
       status:"not-evaluated", label:"Não avaliada", detail:"Informe o custo de aquisição para avaliar lucro e margem."
    };
    if (values.profit <= 0) return {
       status:"unviable", label:"Inviável", detail:"O preço analisado não cobre todos os custos e despesas."
    };
    const target = number(product.margin);
    const reached = product.marginType === "reais" ? values.profit + .01 >= target : values.effectiveMargin + .0001 >= target / 100;
    if (reached) return {
       status:"viable", label:"Viável", detail:"O preço cobre os custos e alcança a margem definida."
    };
    return {
       status:"attention", label:"Atenção", detail:"A venda tem lucro, mas a margem ficou abaixo da meta definida."
    };
  }
  function evaluateCompetitiveness(reference, idealSaleValue, today = new Date()) {

    const price = number(idealSaleValue);
    const average = number(reference?.average);
    if (price <= 0 || average <= 0) return {
       status:"not-evaluated", label:"Não avaliada", detail:"Informe o preço médio de produtos semelhantes.", differencePercent:null, stale:false
    };
    const difference = (price - average) / average;
    const date = parseReferenceDate(reference.date);
    const ageDays = date ? Math.floor((today.getTime() - date.getTime()) / 86400000) : null;
    const stale = ageDays !== null && ageDays > 30;
    let result;
    if (difference <= .05) result = {
       status:"competitive", label:"Competitivo", detail:`Preço ideal ${Math.abs(difference * 100).toFixed(1).replace(".",",")}% ${difference < 0 ? "abaixo" : "acima"} da média.`
    };
    else if (difference <= .15) result = {
       status:"attention", label:"Atenção", detail:`Preço ideal ${(difference * 100).toFixed(1).replace(".",",")}% acima da média.`
    };
    else result = {
       status:"low", label:"Pouco competitivo", detail:`Preço ideal ${(difference * 100).toFixed(1).replace(".",",")}% acima da média.`
    };
    if (stale) result.detail += ` Referência pesquisada há ${ageDays} dias.`;
    return {
       ...result, differencePercent:round(difference * 100), stale, ageDays
    };
  }
  function generate(products, markets) {

    const confirmed = markets.filter(m => m.confirmed && m.active !== false);
    if (!products.length) throw new Error("Cadastre pelo menos um produto.");
    if (!confirmed.length) throw new Error("Confirme pelo menos um marketplace.");
    const expandedProducts = products.flatMap(product => {

      const variations = Array.isArray(product.variations) ? product.variations.filter(v => clean(v.color) || clean(v.size) || clean(v.sku) || number(v.cost) > 0) : [];
      if (!variations.length) return [product];
      return variations.map((variation,index) => ({
         ...product, id:`${product.id}-v${index}`, sku:clean(variation.sku) || `${product.sku}-${index+1}`, color:clean(variation.color) || product.color, size:clean(variation.size) || product.size, cost:number(variation.cost) > 0 ? variation.cost : product.cost, variationOf:product.id
      }));
    });
    return expandedProducts.flatMap(product => confirmed.map(market => {

      const hasCost = number(product.cost) > 0;
      const values = hasCost ? calculate(product, market) : {

        totalCost: null, variableRate: null, breakEven: null, targetPrice: null, listPrice: null,
        promotionalPrice: null, profit: null, effectiveMargin: null, idealSaleValue: null,
        registrationValue: null, marginValue: null, appliedCommission: null, appliedFixedFee: null,
        appliedRateLabel: "Depende do preço de venda", pricingAvailable: false
      };
      const marketReference = getMarketReference(product, market.id);
      let suggestedSalePrice = null, suggestedRegistrationPrice = null, scenarios = [];
      if (hasCost) {

        const resolvedPricing = resolvePromotionalPricing(product, market, values.idealSaleValue, "90");
        suggestedSalePrice = resolvedPricing.suggestedSalePrice;
        suggestedRegistrationPrice = resolvedPricing.suggestedRegistrationPrice;
        Object.assign(values, {
           ...resolvedPricing.analyzed, idealSaleValue:values.idealSaleValue, registrationValue:values.registrationValue, suggestedSalePrice, suggestedRegistrationPrice
        });
        scenarios = pricingScenarios(product, market, values);
      }
      const financial = evaluateFinancialViability(product, values);
      const competitiveness = evaluateCompetitiveness(marketReference, suggestedSalePrice || values.idealSaleValue);
      const title = buildTitle(product, market.titleLimit);
      const quality = evaluateAdQuality(product, title, market.titleLimit);
      return {
         id: `${product.id}-${market.id}`, sku: product.sku, productName: product.name, marketplace: market.name, marketId: market.id, title, description: buildDescription(product, market.id), adQualityScore:quality.score, adQualityLabel:quality.label, adQualityMissing:quality.missing, pricingAvailable: hasCost, scenarios, marketReferenceMin:marketReference.min || null, marketReferenceAverage:marketReference.average || null, marketReferenceMax:marketReference.max || null, marketReferenceDate:marketReference.date, marketReferenceAverageDerived:marketReference.averageDerived, financialStatus:financial.status, financialLabel:financial.label, financialDetail:financial.detail, competitivenessStatus:competitiveness.status, competitivenessLabel:competitiveness.label, competitivenessDetail:competitiveness.detail, marketDifferencePercent:competitiveness.differencePercent, marketReferenceStale:competitiveness.stale, ...values
      };
    }));
  }
  return {
     MARKETPLACES, RATE_PROFILES, getProfiles, getProfile, applyProfile, resolveMarketplaceFees, getMarketReference, evaluateFinancialViability, evaluateCompetitiveness, evaluateAdQuality, number, percentage, clean, calculate, priceProduct, discoverMargin, analyzeSalePrice, commercialRound, suggestCommercialPrice, resolvePromotionalPricing, pricingScenarios, buildTitle, buildDescription, generate
  };
});
