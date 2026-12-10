/* === js/core/mass-pricing-core.js === */
/* Motor de Precificação em Massa — Mercado Livre (Matriz 2026 peso × faixa de preço) */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.MassPricingCore = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const ML_2026_PRICE_TIERS = Object.freeze([
    Object.freeze({ index: 0, id: "t0", min: 0, max: 19, ceiling: 18.99, label: "Até R$ 18,99", shortLabel: "0 a 18,99", highTier: false }),
    Object.freeze({ index: 1, id: "t1", min: 19, max: 49, ceiling: 48.99, label: "R$ 19 a R$ 48,99", shortLabel: "19 a 48,99", highTier: false }),
    Object.freeze({ index: 2, id: "t2", min: 49, max: 79, ceiling: 78.99, label: "R$ 49 a R$ 78,99", shortLabel: "49 a 78,99", highTier: false }),
    Object.freeze({ index: 3, id: "t3", min: 79, max: 100, ceiling: 99.99, label: "R$ 79 a R$ 99,99", shortLabel: "79 a 99,99", highTier: true }),
    Object.freeze({ index: 4, id: "t4", min: 100, max: 120, ceiling: 119.99, label: "R$ 100 a R$ 119,99", shortLabel: "100 a 119,99", highTier: true }),
    Object.freeze({ index: 5, id: "t5", min: 120, max: 150, ceiling: 149.99, label: "R$ 120 a R$ 149,99", shortLabel: "120 a 149,99", highTier: true }),
    Object.freeze({ index: 6, id: "t6", min: 150, max: 200, ceiling: 199.99, label: "R$ 150 a R$ 199,99", shortLabel: "150 a 199,99", highTier: true }),
    Object.freeze({ index: 7, id: "t7", min: 200, max: Infinity, ceiling: null, label: "A partir de R$ 200", shortLabel: "A partir de 200", highTier: true })
  ]);

  // Matriz oficial 2026 (30 faixas de peso × 8 faixas de preço) — reputação verde / MercadoLíder
  // Fonte alinhada à aba Tabela_Faixas da base Mercado Livre
  const RAW_WEIGHT_ROWS = [
    [0.00, 0.30, "Até 0,3 kg", [5.65, 6.85, 8.15, 12.95, 14.95, 16.95, 19.05, 21.65]],
    [0.30, 0.50, "0,3 a 0,5 kg", [5.95, 6.95, 8.25, 13.85, 16.15, 18.15, 20.45, 23.25]],
    [0.50, 1.00, "0,5 a 1 kg", [6.05, 7.15, 8.45, 14.45, 16.85, 19.05, 21.35, 24.45]],
    [1.00, 1.50, "1 a 1,5 kg", [6.15, 7.35, 8.65, 14.75, 17.15, 19.45, 21.75, 25.45]],
    [1.50, 2.00, "1,5 a 2 kg", [6.25, 7.45, 8.75, 15.05, 17.65, 19.85, 22.25, 25.55]],
    [2.00, 3.00, "2 a 3 kg", [6.35, 8.65, 9.15, 16.45, 19.15, 21.65, 24.35, 27.05]],
    [3.00, 4.00, "3 a 4 kg", [6.45, 8.75, 9.75, 17.85, 20.75, 23.35, 26.35, 29.25]],
    [4.00, 5.00, "4 a 5 kg", [6.55, 8.85, 10.25, 19.75, 22.85, 26.05, 29.25, 32.45]],
    [5.00, 6.00, "5 a 6 kg", [6.65, 8.95, 10.35, 25.95, 29.15, 33.35, 36.45, 40.85]],
    [6.00, 7.00, "6 a 7 kg", [6.75, 9.05, 10.45, 27.55, 31.65, 36.75, 40.85, 45.25]],
    [7.00, 8.00, "7 a 8 kg", [6.85, 9.25, 10.55, 29.45, 34.35, 39.25, 44.15, 49.35]],
    [8.00, 9.00, "8 a 9 kg", [6.95, 9.35, 10.65, 30.25, 35.25, 40.35, 45.35, 50.75]],
    [9.00, 10.00, "9 a 10 kg", [7.05, 9.45, 10.85, 38.25, 45.05, 51.95, 58.75, 65.85]],
    [10.00, 11.00, "10 a 11 kg", [7.05, 9.65, 11.05, 41.65, 48.55, 55.45, 62.35, 69.35]],
    [11.00, 13.00, "11 a 13 kg", [7.15, 10.05, 11.45, 42.55, 49.75, 56.85, 63.85, 70.95]],
    [13.00, 15.00, "13 a 15 kg", [7.25, 10.25, 11.65, 45.55, 52.95, 60.55, 68.15, 75.65]],
    [15.00, 17.00, "15 a 17 kg", [7.35, 10.45, 11.85, 48.95, 56.55, 64.05, 71.35, 79.35]],
    [17.00, 20.00, "17 a 20 kg", [7.45, 10.65, 12.05, 55.15, 64.35, 73.55, 82.75, 91.95]],
    [20.00, 25.00, "20 a 25 kg", [7.65, 11.05, 12.25, 64.55, 75.75, 85.45, 96.25, 106.85]],
    [25.00, 30.00, "25 a 30 kg", [7.75, 11.25, 12.45, 66.45, 76.05, 86.25, 97.15, 107.85]],
    [30.00, 40.00, "30 a 40 kg", [7.85, 11.45, 12.65, 68.35, 79.65, 89.75, 100.05, 107.95]],
    [40.00, 50.00, "40 a 50 kg", [7.95, 11.65, 12.85, 70.95, 81.85, 92.85, 103.45, 111.65]],
    [50.00, 60.00, "50 a 60 kg", [8.05, 11.85, 13.05, 75.55, 87.25, 99.05, 110.25, 119.05]],
    [60.00, 70.00, "60 a 70 kg", [8.15, 12.05, 13.25, 80.95, 93.75, 105.95, 118.05, 127.45]],
    [70.00, 80.00, "70 a 80 kg", [8.25, 12.25, 13.45, 84.65, 97.95, 110.75, 123.35, 133.15]],
    [80.00, 90.00, "80 a 90 kg", [8.35, 12.45, 13.65, 94.05, 108.35, 122.95, 136.95, 147.85]],
    [90.00, 100.00, "90 a 100 kg", [8.45, 12.65, 13.85, 107.45, 124.85, 140.45, 156.45, 168.85]],
    [100.00, 125.00, "100 a 125 kg", [8.55, 12.85, 14.05, 120.15, 138.95, 156.95, 174.85, 188.85]],
    [125.00, 150.00, "125 a 150 kg", [8.65, 12.85, 14.25, 127.45, 147.05, 166.55, 185.55, 200.35]],
    [150.00, Infinity, "Acima de 150 kg", [8.75, 12.85, 14.45, 167.05, 193.35, 218.45, 243.45, 262.85]]
  ];

  const ML_2026_WEIGHT_MATRIX = Object.freeze(
    RAW_WEIGHT_ROWS.map((row, idx) =>
      Object.freeze({
        index: idx,
        minWeightKg: row[0],
        maxWeightKg: row[1],
        label: row[2],
        fees: Object.freeze(row[3].slice())
      })
    )
  );

  const DEFAULT_PARAMS = Object.freeze({
    commissionMode: "sheet", // "sheet" | "classic" | "premium" | "custom"
    classicCommissionPct: 14,
    premiumCommissionPct: 19,
    customCommissionPct: 14,
    fallbackCommissionPct: 14,
    taxPct: 8,
    adsPct: 3,
    otherPct: 1,
    extraFixed: 0,
    targetType: "margin", // "margin" | "profit"
    targetValue: 20,
    promoDiscountPct: 15, // 15% => Preço de Cadastro = Preço de Venda / 0.85
    rounding: "99", // "exact" | "90" | "99"
    listPriceRounding: "exact", // "exact" | "90" | "99"
    reputationMultiplier: 1.0, // 1.0 = Verde / MercadoLíder; >1 para ajuste fora do verde (>= R$ 79)
    applyLowPriceCap: false, // opcional: limitar taxa a 50% do preço na faixa < R$ 19
    inferWeightFromShipping: true
  });

  function round2(n) {
    return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
  }

  function round3(n) {
    return Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
  }

  function normalizeText(value) {
    return String(value == null ? "" : value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function cleanId(value) {
    if (value == null) return "";
    if (typeof value === "number" && Number.isFinite(value)) {
      return Number.isInteger(value) ? String(value) : String(value);
    }
    return String(value).trim();
  }

  function parseNumber(value) {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "number") return Number.isFinite(value) ? value : null;
    const raw = String(value).trim();
    if (!raw || raw === "-" || raw === "—" || /^#(ref|n\/d|div|value|name|num)/i.test(raw)) return null;
    const cleaned = raw
      .replace(/R\$/gi, "")
      .replace(/kg|cm|g/gi, "")
      .replace(/%/g, "")
      .replace(/\s+/g, "");
    if (!cleaned) return null;
    let normalized = cleaned;
    if (cleaned.includes(",") && cleaned.includes(".")) {
      normalized = cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")
        ? cleaned.replace(/\./g, "").replace(",", ".")
        : cleaned.replace(/,/g, "");
    } else if (cleaned.includes(",")) {
      normalized = cleaned.replace(",", ".");
    }
    const num = Number(normalized);
    return Number.isFinite(num) ? num : null;
  }

  function parsePercent(value) {
    if (value === null || value === undefined || value === "") return null;
    const isStringPct = typeof value === "string" && value.includes("%");
    const num = parseNumber(value);
    if (num === null) return null;
    if (isStringPct) return round2(num);
    // No Excel, percentuais como 14% vêm como 0.14 (<= 1)
    if (num > 0 && num <= 1) return round2(num * 100);
    return round2(num);
  }

  function computeVolumetricWeight(heightCm, widthCm, lengthCm) {
    const h = parseNumber(heightCm);
    const w = parseNumber(widthCm);
    const l = parseNumber(lengthCm);
    if (!h || !w || !l || h <= 0 || w <= 0 || l <= 0) return null;
    return round3((h * w * l) / 6000);
  }

  function resolvePriceTier(price) {
    const p = Number(price);
    if (!Number.isFinite(p) || p < 0) return null;
    for (let i = 0; i < ML_2026_PRICE_TIERS.length; i++) {
      const tier = ML_2026_PRICE_TIERS[i];
      if (p >= tier.min && p < tier.max) return tier;
    }
    return ML_2026_PRICE_TIERS[ML_2026_PRICE_TIERS.length - 1];
  }

  function resolveWeightBracket(weightKg, matrix) {
    const table = Array.isArray(matrix) && matrix.length ? matrix : ML_2026_WEIGHT_MATRIX;
    const w = Number(weightKg);
    if (!Number.isFinite(w) || w <= 0) return null;
    for (let i = 0; i < table.length; i++) {
      const row = table[i];
      if (w <= row.maxWeightKg + 1e-9) return row;
    }
    return table[table.length - 1];
  }

  function inferWeightBracketFromShipping(currentSalePrice, currentShipping, matrix) {
    const price = parseNumber(currentSalePrice);
    const ship = parseNumber(currentShipping);
    if (!price || price <= 0 || !ship || ship <= 0) return null;
    const tier = resolvePriceTier(price);
    if (!tier) return null;
    const table = Array.isArray(matrix) && matrix.length ? matrix : ML_2026_WEIGHT_MATRIX;
    const matches = [];
    for (let i = 0; i < table.length; i++) {
      const row = table[i];
      const fee = row.fees[tier.index];
      if (Number.isFinite(fee) && Math.abs(fee - ship) <= 0.025) {
        matches.push(row);
      }
    }
    if (!matches.length) return null;
    const chosen = matches[0];
    const representativeKg = Number.isFinite(chosen.maxWeightKg) ? chosen.maxWeightKg : chosen.minWeightKg;
    return {
      bracket: chosen,
      weightKg: representativeKg,
      ambiguous: matches.length > 1,
      matchCount: matches.length
    };
  }

  function getOperationalFee(bracket, tierIndex, salePrice, options) {
    if (!bracket || tierIndex < 0 || tierIndex >= ML_2026_PRICE_TIERS.length) return null;
    const opts = options || {};
    const tier = ML_2026_PRICE_TIERS[tierIndex];
    let fee = Number(bracket.fees[tierIndex]);
    if (!Number.isFinite(fee)) return null;
    const mult = Number(opts.reputationMultiplier);
    if (tier.highTier && Number.isFinite(mult) && mult > 0 && mult !== 1) {
      fee = fee * mult;
    }
    if (tierIndex === 0 && opts.applyLowPriceCap && Number.isFinite(salePrice) && salePrice > 0) {
      fee = Math.min(fee, salePrice * 0.5);
    }
    return round2(fee);
  }

  function applyCommercialRounding(value, mode) {
    const v = Number(value);
    if (!Number.isFinite(v) || v <= 0) return 0;
    const eps = 1e-9;
    if (mode === "90") {
      const floorInt = Math.floor(v + eps);
      const candidate = floorInt + 0.9;
      return round2(candidate + eps >= v ? candidate : floorInt + 1.9);
    }
    if (mode === "99") {
      const floorInt = Math.floor(v + eps);
      const candidate = floorInt + 0.99;
      return round2(candidate + eps >= v ? candidate : floorInt + 1.99);
    }
    // "exact": arredonda para cima no centavo para garantir a margem/lucro escolhidos
    return round2(Math.ceil((v - eps) * 100) / 100);
  }

  function resolveItemWeight(item, params, matrix) {
    const physicalKg = parseNumber(item.physicalWeightKg);
    const volumetricKg =
      parseNumber(item.volumetricWeightKg) ||
      computeVolumetricWeight(item.heightCm, item.widthCm, item.lengthCm);

    if (physicalKg && physicalKg > 0 && volumetricKg && volumetricKg > 0) {
      const consideredKg = round3(Math.max(physicalKg, volumetricKg));
      const source = volumetricKg > physicalKg ? "cubado" : "real";
      return {
        physicalKg: round3(physicalKg),
        volumetricKg: round3(volumetricKg),
        consideredKg,
        source,
        bracket: resolveWeightBracket(consideredKg, matrix),
        ambiguous: false
      };
    }
    if (physicalKg && physicalKg > 0) {
      return {
        physicalKg: round3(physicalKg),
        volumetricKg: null,
        consideredKg: round3(physicalKg),
        source: "real",
        bracket: resolveWeightBracket(physicalKg, matrix),
        ambiguous: false
      };
    }
    if (volumetricKg && volumetricKg > 0) {
      return {
        physicalKg: null,
        volumetricKg: round3(volumetricKg),
        consideredKg: round3(volumetricKg),
        source: "cubado",
        bracket: resolveWeightBracket(volumetricKg, matrix),
        ambiguous: false
      };
    }

    if (params.inferWeightFromShipping !== false) {
      const inferred = inferWeightBracketFromShipping(item.currentSalePrice, item.currentShipping, matrix);
      if (inferred) {
        return {
          physicalKg: null,
          volumetricKg: null,
          consideredKg: inferred.weightKg,
          source: "inferido",
          bracket: inferred.bracket,
          ambiguous: inferred.ambiguous
        };
      }
    }

    return {
      physicalKg: null,
      volumetricKg: null,
      consideredKg: null,
      source: "ausente",
      bracket: null,
      ambiguous: false
    };
  }

  function resolveCommissionPct(item, params) {
    if (item.overrideCommissionPct !== null && item.overrideCommissionPct !== undefined && item.overrideCommissionPct !== "") {
      const ov = parseNumber(item.overrideCommissionPct);
      if (ov !== null && ov >= 0) return round2(ov);
    }
    const mode = params.commissionMode || "sheet";
    if (mode === "classic") return round2(Number(params.classicCommissionPct ?? 14));
    if (mode === "premium") return round2(Number(params.premiumCommissionPct ?? 19));
    if (mode === "custom") return round2(Number(params.customCommissionPct ?? 14));
    // mode === "sheet": usa a Tarifa de Venda da planilha se disponível; senão fallback
    const sheetComm = parseNumber(item.sheetCommissionPct);
    if (sheetComm !== null && sheetComm >= 0) return round2(sheetComm);
    return round2(Number(params.fallbackCommissionPct ?? params.classicCommissionPct ?? 14));
  }

  function evaluatePrice(salePrice, cost, extraFixed, commissionPct, taxPct, adsPct, otherPct, bracket, options) {
    const tier = resolvePriceTier(salePrice);
    if (!tier || !bracket) return null;
    const operationalFee = getOperationalFee(bracket, tier.index, salePrice, options);
    const variablePct = round2(commissionPct + taxPct + adsPct + otherPct);
    const commissionValue = round2(salePrice * (commissionPct / 100));
    const taxValue = round2(salePrice * (taxPct / 100));
    const adsValue = round2(salePrice * (adsPct / 100));
    const otherValue = round2(salePrice * (otherPct / 100));
    const youReceive = round2(salePrice - commissionValue - operationalFee);
    const netProfit = round2(salePrice - commissionValue - taxValue - adsValue - otherValue - operationalFee - cost - extraFixed);
    const netMarginPct = salePrice > 0 ? round2((netProfit / salePrice) * 100) : 0;

    return {
      salePrice: round2(salePrice),
      tier,
      operationalFee,
      variablePct,
      commissionPct: round2(commissionPct),
      commissionValue,
      taxValue,
      adsValue,
      otherValue,
      youReceive,
      netProfit,
      netMarginPct
    };
  }

  function computeListPrice(salePrice, promoDiscountPct, listPriceRounding) {
    const disc = Number(promoDiscountPct);
    if (!Number.isFinite(disc) || disc <= 0) return round2(salePrice);
    if (disc >= 95) return round2(salePrice);
    const factor = 1 - disc / 100;
    const raw = salePrice / factor;
    if (listPriceRounding === "90" || listPriceRounding === "99") {
      return applyCommercialRounding(raw, listPriceRounding);
    }
    return round2(raw);
  }

  function detectJumpAlert(chosenEval, cost, extraFixed, commissionPct, taxPct, adsPct, otherPct, bracket, options) {
    if (!chosenEval || !chosenEval.tier || chosenEval.tier.index === 0) return null;
    const prevTier = ML_2026_PRICE_TIERS[chosenEval.tier.index - 1];
    if (!prevTier || !Number.isFinite(prevTier.ceiling)) return null;

    const ceilingPrice = prevTier.ceiling;
    const ceilingEval = evaluatePrice(
      ceilingPrice,
      cost,
      extraFixed,
      commissionPct,
      taxPct,
      adsPct,
      otherPct,
      bracket,
      options
    );
    if (!ceilingEval) return null;

    const feeJump = round2(chosenEval.operationalFee - ceilingEval.operationalFee);
    if (feeJump <= 0.05) return null;

    const profitGain = round2(ceilingEval.netProfit - chosenEval.netProfit);
    const priceDrop = round2(chosenEval.salePrice - ceilingPrice);

    // Caso 1: vender no teto da faixa anterior dá LUCRO MAIOR em R$ vendendo mais barato!
    if (profitGain > 0.01) {
      return {
        type: "better_profit",
        severity: "high",
        prevTierLabel: prevTier.shortLabel,
        ceilingPrice,
        ceilingFee: ceilingEval.operationalFee,
        ceilingProfit: ceilingEval.netProfit,
        ceilingMarginPct: ceilingEval.netMarginPct,
        feeJump,
        profitGain,
        priceDrop,
        message: `Vender a R$ ${ceilingPrice.toFixed(2).replace(".", ",")} economiza R$ ${feeJump.toFixed(2).replace(".", ",")} na tarifa e aumenta o lucro em +R$ ${profitGain.toFixed(2).replace(".", ",")}.`
      };
    }

    // Caso 2: preço caiu na zona logo após o salto de faixa — vender no teto da faixa anterior
    // mantém lucro positivo e margem muito próxima (diferença <= 3 p.p. ou perda <= R$ 3,00) evitando o salto da tarifa
    const marginDrop = round2(chosenEval.netMarginPct - ceilingEval.netMarginPct);
    if (
      ceilingEval.netProfit > 0 &&
      feeJump >= 1.0 &&
      (profitGain >= -3.0 || (marginDrop <= 3.0 && priceDrop <= Math.max(feeJump * 2.5, 12)))
    ) {
      return {
        type: "near_ceiling",
        severity: "medium",
        prevTierLabel: prevTier.shortLabel,
        ceilingPrice,
        ceilingFee: ceilingEval.operationalFee,
        ceilingProfit: ceilingEval.netProfit,
        ceilingMarginPct: ceilingEval.netMarginPct,
        feeJump,
        profitGain,
        priceDrop,
        message: `Zona de salto de faixa (tarifa sobe R$ ${feeJump.toFixed(2).replace(".", ",")}). A R$ ${ceilingPrice.toFixed(2).replace(".", ",")} o lucro fica em R$ ${ceilingEval.netProfit.toFixed(2).replace(".", ",")} (${ceilingEval.netMarginPct.toFixed(1).replace(".", ",")}%).`
      };
    }

    return null;
  }

  function solveMlPrice(item, rawParams, matrix) {
    const params = Object.assign({}, DEFAULT_PARAMS, rawParams || {});
    const cost = parseNumber(item.overrideCost !== undefined && item.overrideCost !== null && item.overrideCost !== "" ? item.overrideCost : item.cost);
    const itemExtra = parseNumber(item.extraCost) || 0;
    const globalExtra = parseNumber(params.extraFixed) || 0;
    const extraFixed = round2(itemExtra + globalExtra);

    const effectiveItem = Object.assign({}, item);
    if (item.overrideWeightKg !== undefined && item.overrideWeightKg !== null && item.overrideWeightKg !== "") {
      effectiveItem.physicalWeightKg = parseNumber(item.overrideWeightKg);
      effectiveItem.volumetricWeightKg = null;
    }

    const weightInfo = resolveItemWeight(effectiveItem, params, matrix);
    const commissionPct = resolveCommissionPct(item, params);
    const taxPct = round2(Number(params.taxPct) || 0);
    const adsPct = round2(Number(params.adsPct) || 0);
    const otherPct = round2(Number(params.otherPct) || 0);
    const variablePct = round2(commissionPct + taxPct + adsPct + otherPct);

    const pendingReasons = [];
    if (cost === null || cost <= 0) pendingReasons.push("Custo não informado");
    if (!weightInfo.bracket) pendingReasons.push("Peso/dimensões ausentes");

    const baseOut = {
      cost: cost !== null && cost > 0 ? round2(cost) : null,
      extraFixed,
      weightInfo,
      commissionPct,
      taxPct,
      adsPct,
      otherPct,
      variablePct
    };

    if (pendingReasons.length) {
      return Object.assign(baseOut, {
        status: "pending",
        pendingReasons,
        error: null,
        salePrice: null,
        listPrice: null,
        tier: null,
        operationalFee: null,
        youReceive: null,
        netProfit: null,
        netMarginPct: null,
        jumpAlert: null,
        pinnedApplied: false
      });
    }

    const feeOptions = {
      reputationMultiplier: Number(params.reputationMultiplier) || 1.0,
      applyLowPriceCap: Boolean(params.applyLowPriceCap)
    };

    // Se o usuário fixou o preço da linha (ex.: clicou em "Usar teto R$ 78,99")
    const pinnedPrice = parseNumber(item.pinnedPrice);
    if (pinnedPrice !== null && pinnedPrice > 0) {
      const pinnedEval = evaluatePrice(
        pinnedPrice,
        cost,
        extraFixed,
        commissionPct,
        taxPct,
        adsPct,
        otherPct,
        weightInfo.bracket,
        feeOptions
      );
      const listPrice = computeListPrice(pinnedEval.salePrice, params.promoDiscountPct, params.listPriceRounding);
      return Object.assign(baseOut, pinnedEval, {
        status: "ok",
        pendingReasons: [],
        error: null,
        listPrice,
        jumpAlert: null,
        pinnedApplied: true
      });
    }

    const v = variablePct / 100;
    const targetType = params.targetType === "profit" ? "profit" : "margin";
    const targetValue = Number(params.targetValue) || 0;

    if (targetType === "margin") {
      if (v + targetValue / 100 >= 0.999) {
        return Object.assign(baseOut, {
          status: "error",
          pendingReasons: [],
          error: "Taxas + margem desejada atingem ou superam 100%.",
          salePrice: null,
          listPrice: null,
          tier: null,
          operationalFee: null,
          youReceive: null,
          netProfit: null,
          netMarginPct: null,
          jumpAlert: null,
          pinnedApplied: false
        });
      }
    } else if (v >= 0.999) {
      return Object.assign(baseOut, {
        status: "error",
        pendingReasons: [],
        error: "Soma das taxas percentuais atinge ou supera 100%.",
        salePrice: null,
        listPrice: null,
        tier: null,
        operationalFee: null,
        youReceive: null,
        netProfit: null,
        netMarginPct: null,
        jumpAlert: null,
        pinnedApplied: false
      });
    }

    let chosenEval = null;

    for (let i = 0; i < ML_2026_PRICE_TIERS.length; i++) {
      const tier = ML_2026_PRICE_TIERS[i];
      const fee = getOperationalFee(weightInfo.bracket, i, tier.min > 0 ? tier.min : 10, feeOptions);
      if (fee === null) continue;

      let rawPrice;
      if (targetType === "margin") {
        const denom = 1 - v - targetValue / 100;
        rawPrice = (cost + extraFixed + fee) / denom;
      } else {
        const denom = 1 - v;
        rawPrice = (cost + extraFixed + fee + targetValue) / denom;
      }

      // Se a taxa < R$ 19 tiver teto de 50% ativado, pode existir solução com fee = 0.5*P
      if (i === 0 && feeOptions.applyLowPriceCap && rawPrice < 19) {
        const denomCap = targetType === "margin" ? 0.5 - v - targetValue / 100 : 0.5 - v;
        if (denomCap > 0) {
          const capPrice = targetType === "margin"
            ? (cost + extraFixed) / denomCap
            : (cost + extraFixed + targetValue) / denomCap;
          if (capPrice > 0 && capPrice * 0.5 < fee) {
            rawPrice = Math.min(rawPrice, capPrice);
          }
        }
      }

      const minBound = tier.min > 0 ? tier.min : 0.01;
      const baseCandidate = Math.max(rawPrice, minBound);
      const roundedPrice = applyCommercialRounding(baseCandidate, params.rounding);

      if (roundedPrice >= tier.min && roundedPrice < tier.max) {
        const evaluated = evaluatePrice(
          roundedPrice,
          cost,
          extraFixed,
          commissionPct,
          taxPct,
          adsPct,
          otherPct,
          weightInfo.bracket,
          feeOptions
        );
        // Garante que o preço arredondado realmente cumpre a meta dentro da faixa
        const meetsTarget =
          targetType === "margin"
            ? evaluated.netMarginPct >= round2(targetValue) - 0.05
            : evaluated.netProfit >= round2(targetValue) - 0.02;

        if (meetsTarget) {
          chosenEval = evaluated;
          break;
        }
      }
    }

    if (!chosenEval) {
      return Object.assign(baseOut, {
        status: "error",
        pendingReasons: [],
        error: "Não foi possível fechar o preço nas faixas disponíveis.",
        salePrice: null,
        listPrice: null,
        tier: null,
        operationalFee: null,
        youReceive: null,
        netProfit: null,
        netMarginPct: null,
        jumpAlert: null,
        pinnedApplied: false
      });
    }

    const listPrice = computeListPrice(chosenEval.salePrice, params.promoDiscountPct, params.listPriceRounding);
    const jumpAlert = detectJumpAlert(
      chosenEval,
      cost,
      extraFixed,
      commissionPct,
      taxPct,
      adsPct,
      otherPct,
      weightInfo.bracket,
      feeOptions
    );

    return Object.assign(baseOut, chosenEval, {
      status: "ok",
      pendingReasons: [],
      error: null,
      listPrice,
      jumpAlert,
      pinnedApplied: false
    });
  }

  function findSheetName(workbook, candidates) {
    const names = workbook && Array.isArray(workbook.SheetNames) ? workbook.SheetNames : [];
    const normalizedCandidates = candidates.map(normalizeText);
    for (let i = 0; i < names.length; i++) {
      const norm = normalizeText(names[i]);
      if (normalizedCandidates.includes(norm)) return names[i];
    }
    for (let i = 0; i < names.length; i++) {
      const norm = normalizeText(names[i]);
      if (normalizedCandidates.some((c) => norm.includes(c))) return names[i];
    }
    return null;
  }

  function sheetToMatrix(sheet, XLSX) {
    return XLSX.utils.sheet_to_json(sheet, { header: 1, defval: null, raw: true });
  }

  function findHeaderRow(rows, keywords) {
    const maxScan = Math.min(rows.length, 15);
    let bestIdx = 0;
    let bestScore = -1;
    for (let i = 0; i < maxScan; i++) {
      const row = rows[i];
      if (!Array.isArray(row)) continue;
      let score = 0;
      for (let c = 0; c < row.length; c++) {
        const cell = normalizeText(row[c]);
        if (!cell) continue;
        if (keywords.some((k) => cell === k || cell.includes(k))) score++;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    return bestScore > 0 ? bestIdx : 0;
  }

  function mapColumns(headerRow, spec) {
    const headers = (headerRow || []).map(normalizeText);
    const result = {};
    for (const key of Object.keys(spec)) {
      const patterns = spec[key].map(normalizeText);
      let found = -1;
      // 1) match exato primeiro
      for (let p = 0; p < patterns.length && found === -1; p++) {
        const idx = headers.findIndex((h) => h === patterns[p]);
        if (idx !== -1) found = idx;
      }
      // 2) match por inclusão depois
      for (let p = 0; p < patterns.length && found === -1; p++) {
        const idx = headers.findIndex((h) => h && h.includes(patterns[p]));
        if (idx !== -1) found = idx;
      }
      result[key] = found;
    }
    return result;
  }

  function parseTabelaFaixas(rows) {
    if (!Array.isArray(rows) || rows.length < 3) return null;
    const parsed = [];
    for (let r = 0; r < rows.length; r++) {
      const row = rows[r];
      if (!Array.isArray(row) || row.length < 9) continue;
      const minW = parseNumber(row[0]);
      if (minW === null || minW < 0) continue;
      const fees = [];
      let valid = true;
      for (let c = 1; c <= 8; c++) {
        const f = parseNumber(row[c]);
        if (f === null || f < 0) {
          valid = false;
          break;
        }
        fees.push(round2(f));
      }
      if (valid) parsed.push({ minWeightKg: minW, fees });
    }
    if (parsed.length < 5) return null;
    parsed.sort((a, b) => a.minWeightKg - b.minWeightKg);
    return parsed.map((entry, idx) => {
      const next = parsed[idx + 1];
      const maxWeightKg = next ? next.minWeightKg : Infinity;
      const label = idx === 0
        ? `Até ${String(maxWeightKg).replace(".", ",")} kg`
        : Number.isFinite(maxWeightKg)
          ? `${String(entry.minWeightKg).replace(".", ",")} a ${String(maxWeightKg).replace(".", ",")} kg`
          : `Acima de ${String(entry.minWeightKg).replace(".", ",")} kg`;
      return {
        index: idx,
        minWeightKg: entry.minWeightKg,
        maxWeightKg,
        label,
        fees: entry.fees
      };
    });
  }

  function parseClientCostsSheet(rows) {
    if (!Array.isArray(rows) || rows.length < 2) return null;
    const hIdx = findHeaderRow(rows, ["taxa fixa", "publicidade", "impostos", "outras despesas"]);
    const headers = rows[hIdx] || [];
    const values = rows[hIdx + 1] || [];
    const cols = mapColumns(headers, {
      fixedFee: ["taxa fixa", "embalagem", "custo fixo"],
      adsPct: ["publicidade", "ads", "investimento"],
      taxPct: ["impostos venda", "impostos", "imposto"],
      otherPct: ["outras despesas", "outros"]
    });
    const out = {};
    if (cols.fixedFee >= 0) {
      const v = parseNumber(values[cols.fixedFee]);
      if (v !== null && v >= 0) out.extraFixed = round2(v);
    }
    if (cols.adsPct >= 0) {
      const v = parsePercent(values[cols.adsPct]);
      if (v !== null && v >= 0) out.adsPct = v;
    }
    if (cols.taxPct >= 0) {
      const v = parsePercent(values[cols.taxPct]);
      if (v !== null && v >= 0) out.taxPct = v;
    }
    if (cols.otherPct >= 0) {
      const v = parsePercent(values[cols.otherPct]);
      if (v !== null && v >= 0) out.otherPct = v;
    }
    return Object.keys(out).length ? out : null;
  }

  function parseSkusCostsSheet(rows) {
    const map = new Map();
    if (!Array.isArray(rows) || rows.length < 2) return map;
    const hIdx = findHeaderRow(rows, ["sku interno", "custo de compra", "custo total"]);
    const cols = mapColumns(rows[hIdx], {
      sku: ["sku interno", "sku"],
      purchaseCost: ["custo de compra/producao", "custo de compra", "custo compra"],
      extraCost: ["custos extras", "custo extra"],
      totalCost: ["custo total", "custo"]
    });
    if (cols.sku < 0) return map;
    for (let r = hIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      const sku = cleanId(row[cols.sku]);
      if (!sku) continue;
      const purchase = cols.purchaseCost >= 0 ? parseNumber(row[cols.purchaseCost]) : null;
      const extra = cols.extraCost >= 0 ? parseNumber(row[cols.extraCost]) : null;
      let total = cols.totalCost >= 0 ? parseNumber(row[cols.totalCost]) : null;
      if ((total === null || total <= 0) && purchase !== null && purchase > 0) {
        total = round2(purchase + (extra && extra > 0 ? extra : 0));
      }
      if (total !== null && total > 0) {
        map.set(sku.toUpperCase(), {
          sku,
          purchaseCost: purchase && purchase > 0 ? round2(purchase) : null,
          extraCost: extra && extra > 0 ? round2(extra) : 0,
          totalCost: round2(total)
        });
      }
    }
    return map;
  }

  function parseDimensionsSheet(rows) {
    const byVariation = new Map();
    const byListing = new Map();
    if (!Array.isArray(rows) || rows.length < 2) return { byVariation, byListing };
    const hIdx = findHeaderRow(rows, ["codigo do anuncio", "altura", "largura", "peso fisico"]);
    const cols = mapColumns(rows[hIdx], {
      listingId: ["codigo do anuncio", "anuncio", "mlb"],
      productNum: ["numero do produto"],
      variationNum: ["numero da variacao"],
      heightCm: ["altura (cm)", "altura"],
      widthCm: ["largura (cm)", "largura"],
      lengthCm: ["profundidade (cm)", "comprimento (cm)", "profundidade", "comprimento"],
      physicalWeightKg: ["peso fisico", "peso (kg)", "peso"],
      volumetricWeightKg: ["peso cubado"]
    });
    if (cols.listingId < 0) return { byVariation, byListing };
    for (let r = hIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;
      const listingId = cleanId(row[cols.listingId]);
      if (!listingId) continue;
      const variationNum = cols.variationNum >= 0 ? cleanId(row[cols.variationNum]) : "";
      const productNum = cols.productNum >= 0 ? cleanId(row[cols.productNum]) : "";
      const heightCm = cols.heightCm >= 0 ? parseNumber(row[cols.heightCm]) : null;
      const widthCm = cols.widthCm >= 0 ? parseNumber(row[cols.widthCm]) : null;
      const lengthCm = cols.lengthCm >= 0 ? parseNumber(row[cols.lengthCm]) : null;
      const physicalWeightKg = cols.physicalWeightKg >= 0 ? parseNumber(row[cols.physicalWeightKg]) : null;
      const volumetricWeightKg =
        (cols.volumetricWeightKg >= 0 ? parseNumber(row[cols.volumetricWeightKg]) : null) ||
        computeVolumetricWeight(heightCm, widthCm, lengthCm);
      if (!heightCm && !widthCm && !lengthCm && !physicalWeightKg && !volumetricWeightKg) continue;
      const dim = { heightCm, widthCm, lengthCm, physicalWeightKg, volumetricWeightKg };
      if (variationNum) byVariation.set(`${listingId}::${variationNum}`, dim);
      if (productNum) byVariation.set(`${listingId}::P:${productNum}`, dim);
      if (!byListing.has(listingId)) byListing.set(listingId, dim);
    }
    return { byVariation, byListing };
  }

  function parseWorkbook(workbook, XLSX) {
    if (!workbook || !Array.isArray(workbook.SheetNames) || !workbook.SheetNames.length) {
      throw new Error("Arquivo sem abas legíveis.");
    }

    const anunciosSheetName = findSheetName(workbook, ["anuncios", "anúncios"]);
    const skusSheetName = findSheetName(workbook, ["skus e custos", "custos sku"]);
    const clientCostsSheetName = findSheetName(workbook, ["custos - cliente", "custos cliente"]);
    const dimensionsSheetName = findSheetName(workbook, ["dimensoes dos anuncios", "dimensoes", "dimensões"]);
    const matrixSheetName = findSheetName(workbook, ["tabela_faixas", "tabela faixas"]);

    const customMatrix = matrixSheetName
      ? parseTabelaFaixas(sheetToMatrix(workbook.Sheets[matrixSheetName], XLSX))
      : null;

    const clientDefaults = clientCostsSheetName
      ? parseClientCostsSheet(sheetToMatrix(workbook.Sheets[clientCostsSheetName], XLSX))
      : null;

    const skusMap = skusSheetName
      ? parseSkusCostsSheet(sheetToMatrix(workbook.Sheets[skusSheetName], XLSX))
      : new Map();

    const dimsMaps = dimensionsSheetName
      ? parseDimensionsSheet(sheetToMatrix(workbook.Sheets[dimensionsSheetName], XLSX))
      : { byVariation: new Map(), byListing: new Map() };

    const isMlModel = Boolean(anunciosSheetName);
    const targetSheetName = anunciosSheetName || workbook.SheetNames[0];
    const rows = sheetToMatrix(workbook.Sheets[targetSheetName], XLSX);

    if (!rows.length) throw new Error("A aba principal está vazia.");

    const hIdx = findHeaderRow(rows, [
      "codigo do anuncio",
      "sku interno",
      "sku",
      "produto",
      "custo",
      "preco de venda",
      "peso"
    ]);

    const cols = mapColumns(rows[hIdx], {
      listingId: ["codigo do anuncio", "id do anuncio", "mlb", "anuncio"],
      productNum: ["numero do produto"],
      variationNum: ["numero da variacao"],
      productSku: ["codigo do produto (sku)", "codigo do produto"],
      internalSku: ["sku interno", "sku", "codigo", "referencia"],
      variation: ["nome da variacao", "variacao"],
      abcClass: ["curva abc", "classe abc", "curva"],
      product: ["produto", "titulo", "nome do produto", "nome", "descricao"],
      currentListPrice: ["preco de cadastro", "preco cheio", "preco original"],
      currentSalePrice: ["preco de venda", "preco atual", "valor de venda"],
      cost: ["preco de custo total", "custo total", "preco de custo", "custo de compra", "custo", "cmv"],
      extraCost: ["custos extras", "custo extra", "embalagem"],
      shippingType: ["forma de envio", "logistica", "envio"],
      commissionPct: ["tarifa de venda", "comissao (%)", "comissao", "taxa ml"],
      currentShipping: ["custo de envio", "frete plataforma", "frete teorico", "frete atual", "frete"],
      physicalWeightKg: ["peso fisico", "peso (kg)", "peso kg", "peso real", "peso"],
      physicalWeightG: ["peso (g)", "peso g", "peso gramas"],
      heightCm: ["altura (cm)", "altura"],
      widthCm: ["largura (cm)", "largura"],
      lengthCm: ["comprimento (cm)", "profundidade (cm)", "comprimento", "profundidade"]
    });

    const items = [];
    for (let r = hIdx + 1; r < rows.length; r++) {
      const row = rows[r];
      if (!Array.isArray(row)) continue;

      const listingId = cols.listingId >= 0 ? cleanId(row[cols.listingId]) : "";
      const productNum = cols.productNum >= 0 ? cleanId(row[cols.productNum]) : "";
      const variationNum = cols.variationNum >= 0 ? cleanId(row[cols.variationNum]) : "";
      const internalSku = cols.internalSku >= 0 ? cleanId(row[cols.internalSku]) : "";
      const productSku = cols.productSku >= 0 ? cleanId(row[cols.productSku]) : "";
      const sku = internalSku || productSku;
      const product = cols.product >= 0 ? cleanId(row[cols.product]) : "";
      const variation = cols.variation >= 0 ? cleanId(row[cols.variation]) : "";

      if (!listingId && !sku && !product) continue;

      let cost = cols.cost >= 0 ? parseNumber(row[cols.cost]) : null;
      let extraCost = cols.extraCost >= 0 ? parseNumber(row[cols.extraCost]) : null;

      if ((cost === null || cost <= 0) && sku && skusMap.has(sku.toUpperCase())) {
        const skuCost = skusMap.get(sku.toUpperCase());
        cost = skuCost.totalCost;
      }

      let physicalWeightKg = cols.physicalWeightKg >= 0 ? parseNumber(row[cols.physicalWeightKg]) : null;
      if ((physicalWeightKg === null || physicalWeightKg <= 0) && cols.physicalWeightG >= 0) {
        const g = parseNumber(row[cols.physicalWeightG]);
        if (g !== null && g > 0) physicalWeightKg = round3(g / 1000);
      }
      let heightCm = cols.heightCm >= 0 ? parseNumber(row[cols.heightCm]) : null;
      let widthCm = cols.widthCm >= 0 ? parseNumber(row[cols.widthCm]) : null;
      let lengthCm = cols.lengthCm >= 0 ? parseNumber(row[cols.lengthCm]) : null;
      let volumetricWeightKg = computeVolumetricWeight(heightCm, widthCm, lengthCm);

      // Complementa com a aba Dimensões dos Anúncios se disponível
      if (listingId) {
        const dim =
          (variationNum && dimsMaps.byVariation.get(`${listingId}::${variationNum}`)) ||
          (productNum && dimsMaps.byVariation.get(`${listingId}::P:${productNum}`)) ||
          dimsMaps.byListing.get(listingId) ||
          null;
        if (dim) {
          if (!physicalWeightKg && dim.physicalWeightKg) physicalWeightKg = dim.physicalWeightKg;
          if (!heightCm && dim.heightCm) heightCm = dim.heightCm;
          if (!widthCm && dim.widthCm) widthCm = dim.widthCm;
          if (!lengthCm && dim.lengthCm) lengthCm = dim.lengthCm;
          if (!volumetricWeightKg && dim.volumetricWeightKg) volumetricWeightKg = dim.volumetricWeightKg;
        }
      }

      const sheetCommissionPct = cols.commissionPct >= 0 ? parsePercent(row[cols.commissionPct]) : null;
      const currentSalePrice = cols.currentSalePrice >= 0 ? parseNumber(row[cols.currentSalePrice]) : null;
      const currentListPrice = cols.currentListPrice >= 0 ? parseNumber(row[cols.currentListPrice]) : null;
      const currentShipping = cols.currentShipping >= 0 ? parseNumber(row[cols.currentShipping]) : null;
      const abcClass = cols.abcClass >= 0 ? cleanId(row[cols.abcClass]) : "";
      const shippingType = cols.shippingType >= 0 ? cleanId(row[cols.shippingType]) : "";

      items.push({
        id: `row_${items.length + 1}`,
        rowNumber: r + 1,
        listingId,
        productNum,
        variationNum,
        sku,
        productSku,
        product: product || sku || listingId,
        variation,
        abcClass,
        shippingType,
        cost: cost !== null && cost > 0 ? round2(cost) : null,
        extraCost: extraCost !== null && extraCost > 0 ? round2(extraCost) : 0,
        physicalWeightKg: physicalWeightKg !== null && physicalWeightKg > 0 ? round3(physicalWeightKg) : null,
        heightCm: heightCm !== null && heightCm > 0 ? heightCm : null,
        widthCm: widthCm !== null && widthCm > 0 ? widthCm : null,
        lengthCm: lengthCm !== null && lengthCm > 0 ? lengthCm : null,
        volumetricWeightKg,
        sheetCommissionPct,
        currentSalePrice: currentSalePrice !== null && currentSalePrice > 0 ? round2(currentSalePrice) : null,
        currentListPrice: currentListPrice !== null && currentListPrice > 0 ? round2(currentListPrice) : null,
        currentShipping: currentShipping !== null && currentShipping > 0 ? round2(currentShipping) : null,
        overrideCost: null,
        overrideWeightKg: null,
        overrideCommissionPct: null,
        pinnedPrice: null
      });
    }

    return {
      format: isMlModel ? "ml-database" : "generic-table",
      sheetName: targetSheetName,
      items,
      clientDefaults,
      customMatrix,
      meta: {
        totalRows: items.length,
        hasSkusSheet: Boolean(skusSheetName),
        hasClientCostsSheet: Boolean(clientCostsSheetName),
        hasDimensionsSheet: Boolean(dimensionsSheetName),
        hasCustomMatrix: Boolean(customMatrix),
        dimensionsLoaded: dimsMaps.byListing.size + dimsMaps.byVariation.size
      }
    };
  }

  function groupItems(items, mode) {
    if (!Array.isArray(items) || mode === "all" || !mode) {
      return (items || []).map((it) => Object.assign({}, it, { groupCount: 1 }));
    }
    const groups = new Map();
    const out = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const key = mode === "listing"
        ? (it.listingId ? `L:${it.listingId}` : `R:${it.id}`)
        : (it.sku ? `S:${it.sku.toUpperCase()}` : `R:${it.id}`);
      if (!groups.has(key)) {
        const clone = Object.assign({}, it, { groupCount: 1, groupedIds: [it.id] });
        groups.set(key, clone);
        out.push(clone);
      } else {
        const g = groups.get(key);
        g.groupCount++;
        g.groupedIds.push(it.id);
        // Se o representante não tinha custo ou peso mas outra variação do grupo tem, aproveita
        if ((g.cost === null || g.cost <= 0) && it.cost > 0) g.cost = it.cost;
        if (!g.physicalWeightKg && it.physicalWeightKg) g.physicalWeightKg = it.physicalWeightKg;
        if (!g.volumetricWeightKg && it.volumetricWeightKg) g.volumetricWeightKg = it.volumetricWeightKg;
        if (!g.currentShipping && it.currentShipping) {
          g.currentShipping = it.currentShipping;
          g.currentSalePrice = it.currentSalePrice;
        }
      }
    }
    return out;
  }

  function calculateBatch(items, params, matrix) {
    const results = [];
    let pricedCount = 0;
    let pendingCount = 0;
    let errorCount = 0;
    let jumpAlertCount = 0;
    let inferredWeightCount = 0;
    let marginSum = 0;

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const calc = solveMlPrice(item, params, matrix);
      if (calc.status === "ok") {
        pricedCount++;
        marginSum += calc.netMarginPct;
        if (calc.jumpAlert) jumpAlertCount++;
        if (calc.weightInfo.source === "inferido") inferredWeightCount++;
      } else if (calc.status === "pending") {
        pendingCount++;
      } else {
        errorCount++;
      }
      results.push({ item, calc });
    }

    return {
      rows: results,
      summary: {
        total: items.length,
        pricedCount,
        pendingCount,
        errorCount,
        jumpAlertCount,
        inferredWeightCount,
        avgMarginPct: pricedCount > 0 ? round2(marginSum / pricedCount) : null
      }
    };
  }

  function forceTextCells(sheet, textColIndices, rowCount) {
    for (let r = 1; r <= rowCount; r++) {
      for (let i = 0; i < textColIndices.length; i++) {
        const c = textColIndices[i];
        const addr = encodeCell(r, c);
        if (sheet[addr] && sheet[addr].v !== null && sheet[addr].v !== undefined && sheet[addr].v !== "") {
          sheet[addr].t = "s";
          sheet[addr].v = String(sheet[addr].v);
        }
      }
    }
  }

  function encodeCell(r, c) {
    let col = "";
    let n = c + 1;
    while (n > 0) {
      const rem = (n - 1) % 26;
      col = String.fromCharCode(65 + rem) + col;
      n = Math.floor((n - 1) / 26);
    }
    return col + (r + 1);
  }

  function buildExportWorkbook(batchRows, params, XLSX) {
    const p = Object.assign({}, DEFAULT_PARAMS, params || {});
    const headers = [
      "Código do Anúncio",
      "SKU Interno",
      "Produto",
      "Variação",
      "Curva ABC",
      "Status",
      "Custo (R$)",
      "Peso Real (kg)",
      "Peso Cubado (kg)",
      "Peso Considerado (kg)",
      "Origem do Peso",
      "Faixa de Peso ML",
      "Faixa de Preço ML",
      "Tarifa ML (R$)",
      "Comissão (%)",
      "Impostos + Ads + Outros (%)",
      "Preço Atual (R$)",
      "Preço de Venda Sugerido (R$)",
      "Preço de Cadastro (R$)",
      "Você Recebe (R$)",
      "Lucro Líquido (R$)",
      "Margem Líquida (%)",
      "Alerta Salto de Faixa",
      "Preço Alternativo Teto (R$)",
      "Lucro no Teto (R$)"
    ];

    const originLabels = {
      real: "Peso real",
      cubado: "Peso cubado",
      inferido: "Inferido do frete atual",
      ausente: "Ausente"
    };

    const aoa = [headers];
    for (let i = 0; i < batchRows.length; i++) {
      const { item, calc } = batchRows[i];
      const statusText = calc.status === "ok"
        ? (calc.pinnedApplied ? "Preço fixado no teto" : "Precificado")
        : calc.status === "pending"
          ? `Pendente: ${calc.pendingReasons.join("; ")}`
          : `Erro: ${calc.error || "inviável"}`;

      aoa.push([
        item.listingId || "",
        item.sku || "",
        item.product || "",
        item.variation || "",
        item.abcClass || "",
        statusText,
        calc.cost !== null ? calc.cost : "",
        calc.weightInfo.physicalKg !== null ? calc.weightInfo.physicalKg : "",
        calc.weightInfo.volumetricKg !== null ? calc.weightInfo.volumetricKg : "",
        calc.weightInfo.consideredKg !== null ? calc.weightInfo.consideredKg : "",
        originLabels[calc.weightInfo.source] || "",
        calc.weightInfo.bracket ? calc.weightInfo.bracket.label : "",
        calc.tier ? calc.tier.label : "",
        calc.operationalFee !== null ? calc.operationalFee : "",
        calc.commissionPct,
        round2(calc.taxPct + calc.adsPct + calc.otherPct),
        item.currentSalePrice !== null ? item.currentSalePrice : "",
        calc.salePrice !== null ? calc.salePrice : "",
        calc.listPrice !== null ? calc.listPrice : "",
        calc.youReceive !== null ? calc.youReceive : "",
        calc.netProfit !== null ? calc.netProfit : "",
        calc.netMarginPct !== null ? calc.netMarginPct : "",
        calc.jumpAlert ? calc.jumpAlert.message : "",
        calc.jumpAlert ? calc.jumpAlert.ceilingPrice : "",
        calc.jumpAlert ? calc.jumpAlert.ceilingProfit : ""
      ]);
    }

    const ws = XLSX.utils.aoa_to_sheet(aoa);
    // Preserva Código do Anúncio (0) e SKU Interno (1) estritamente como texto
    forceTextCells(ws, [0, 1], batchRows.length);
    ws["!cols"] = [
      { wch: 18 }, { wch: 18 }, { wch: 42 }, { wch: 22 }, { wch: 10 }, { wch: 24 },
      { wch: 12 }, { wch: 13 }, { wch: 14 }, { wch: 16 }, { wch: 20 }, { wch: 16 },
      { wch: 18 }, { wch: 14 }, { wch: 13 }, { wch: 20 }, { wch: 14 }, { wch: 20 },
      { wch: 18 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 44 }, { wch: 18 }, { wch: 16 }
    ];

    const paramsRows = [
      ["Parâmetro", "Valor"],
      ["Marketplace", "Mercado Livre (Matriz 2026 peso × faixa de preço)"],
      ["Modo de comissão", p.commissionMode === "sheet" ? "Usar Tarifa de Venda da planilha (fallback " + p.fallbackCommissionPct + "%)" : p.commissionMode],
      ["Imposto sobre venda (%)", p.taxPct],
      ["Publicidade / Ads (%)", p.adsPct],
      ["Outras despesas (%)", p.otherPct],
      ["Embalagem / custo extra fixo (R$)", p.extraFixed],
      ["Meta de lucro", p.targetType === "margin" ? `Margem líquida de ${p.targetValue}%` : `Lucro líquido de R$ ${p.targetValue}`],
      ["Desconto promocional p/ Preço de Cadastro (%)", p.promoDiscountPct],
      ["Arredondamento Preço de Venda", p.rounding === "exact" ? "Exato" : `Final ,${p.rounding}`],
      ["Multiplicador reputação (>= R$ 79)", p.reputationMultiplier]
    ];
    const wsParams = XLSX.utils.aoa_to_sheet(paramsRows);
    wsParams["!cols"] = [{ wch: 42 }, { wch: 44 }];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Precificação ML");
    XLSX.utils.book_append_sheet(wb, wsParams, "Parâmetros");
    return wb;
  }

  function buildTemplateWorkbook(XLSX) {
    const aoa = [
      [
        "Código do Anúncio",
        "SKU Interno",
        "Produto",
        "Variação",
        "Custo Total",
        "Peso (kg)",
        "Altura (cm)",
        "Largura (cm)",
        "Comprimento (cm)",
        "Tarifa de Venda (%)"
      ],
      ["MLB1234567890", "SKU-001", "Kit Capa de Almofada 45x45 (4 peças)", "Cinza", 26.5, 0.45, 8, 25, 30, 14],
      ["MLB1234567891", "SKU-002", "Jogo de Lençol Casal 4 Peças", "Branco", 48.0, 0.9, 10, 28, 36, 19],
      ["MLB1234567892", "SKU-003", "Travesseiro Fibra Siliconada (peso cubado)", "Padrão", 29.0, 0.8, 20, 45, 65, 14]
    ];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    forceTextCells(ws, [0, 1], 3);
    ws["!cols"] = [
      { wch: 18 }, { wch: 14 }, { wch: 40 }, { wch: 16 }, { wch: 13 },
      { wch: 11 }, { wch: 12 }, { wch: 13 }, { wch: 16 }, { wch: 18 }
    ];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Produtos ML");
    return wb;
  }

  return {
    ML_2026_PRICE_TIERS,
    ML_2026_WEIGHT_MATRIX,
    DEFAULT_PARAMS,
    round2,
    round3,
    normalizeText,
    parseNumber,
    parsePercent,
    computeVolumetricWeight,
    resolvePriceTier,
    resolveWeightBracket,
    inferWeightBracketFromShipping,
    getOperationalFee,
    applyCommercialRounding,
    resolveItemWeight,
    resolveCommissionPct,
    evaluatePrice,
    computeListPrice,
    detectJumpAlert,
    solveMlPrice,
    parseTabelaFaixas,
    parseWorkbook,
    groupItems,
    calculateBatch,
    buildExportWorkbook,
    buildTemplateWorkbook
  };
});
