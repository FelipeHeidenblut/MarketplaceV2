/* === js/ui/mass-pricing-ui.js === */
/* Interface da aba "Precificação em massa" (Mercado Livre — matriz 2026) */
(function () {
  "use strict";

  const Core = window.MassPricingCore;
  if (!Core) return;

  const $ = (id) => document.getElementById(id);
  const esc = (v) =>
    typeof window.escapeHtml === "function"
      ? window.escapeHtml(v)
      : String(v == null ? "" : v)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")
          .replace(/>/g, "&gt;")
          .replace(/"/g, "&quot;");

  const fmtMoney = (v) => {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
    return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  };

  const fmtPct = (v) => {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
    return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + "%";
  };

  const fmtKg = (v) => {
    if (v === null || v === undefined || !Number.isFinite(Number(v))) return "—";
    return Number(v).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 3 }) + " kg";
  };

  const PAGE_SIZE = 50;

  const state = {
    fileName: "",
    parsed: null,
    rawItems: [],
    customMatrix: null,
    params: Object.assign({}, Core.DEFAULT_PARAMS),
    groupMode: "all",
    statusFilter: "all",
    search: "",
    page: 1,
    lastBatch: null
  };

  function notify(msg) {
    if (typeof window.toast === "function") window.toast(msg);
  }

  function activeMatrix() {
    return state.customMatrix || Core.ML_2026_WEIGHT_MATRIX;
  }

  function readParamsFromUI() {
    const commMode = $("mpCommissionMode")?.value || "sheet";
    const commValue = Core.parseNumber($("mpCommissionValue")?.value);
    const repMode = $("mpReputationMode")?.value || "green";
    const repCustom = Core.parseNumber($("mpReputationMult")?.value);

    state.params = {
      commissionMode: commMode,
      classicCommissionPct: commMode === "classic" && commValue !== null ? commValue : 14,
      premiumCommissionPct: commMode === "premium" && commValue !== null ? commValue : 19,
      customCommissionPct: commMode === "custom" && commValue !== null ? commValue : 14,
      fallbackCommissionPct: commMode === "sheet" && commValue !== null ? commValue : 14,
      taxPct: Math.max(0, Core.parseNumber($("mpTaxPct")?.value) ?? 0),
      adsPct: Math.max(0, Core.parseNumber($("mpAdsPct")?.value) ?? 0),
      otherPct: Math.max(0, Core.parseNumber($("mpOtherPct")?.value) ?? 0),
      extraFixed: Math.max(0, Core.parseNumber($("mpExtraFixed")?.value) ?? 0),
      targetType: $("mpTargetType")?.value === "profit" ? "profit" : "margin",
      targetValue: Math.max(0, Core.parseNumber($("mpTargetValue")?.value) ?? 0),
      promoDiscountPct: Math.min(90, Math.max(0, Core.parseNumber($("mpPromoDiscount")?.value) ?? 0)),
      rounding: $("mpRounding")?.value || "99",
      listPriceRounding: $("mpListRounding")?.value || "exact",
      reputationMultiplier: repMode === "custom" && repCustom && repCustom > 0 ? repCustom : 1.0,
      applyLowPriceCap: Boolean($("mpLowPriceCap")?.checked),
      inferWeightFromShipping: $("mpInferWeight") ? Boolean($("mpInferWeight").checked) : true
    };
  }

  function syncParamsToUI() {
    const p = state.params;
    if ($("mpCommissionMode")) $("mpCommissionMode").value = p.commissionMode;
    if ($("mpCommissionValue")) {
      const val =
        p.commissionMode === "classic"
          ? p.classicCommissionPct
          : p.commissionMode === "premium"
            ? p.premiumCommissionPct
            : p.commissionMode === "custom"
              ? p.customCommissionPct
              : p.fallbackCommissionPct;
      $("mpCommissionValue").value = val;
    }
    if ($("mpTaxPct")) $("mpTaxPct").value = p.taxPct;
    if ($("mpAdsPct")) $("mpAdsPct").value = p.adsPct;
    if ($("mpOtherPct")) $("mpOtherPct").value = p.otherPct;
    if ($("mpExtraFixed")) $("mpExtraFixed").value = p.extraFixed;
    if ($("mpTargetType")) $("mpTargetType").value = p.targetType;
    if ($("mpTargetValue")) $("mpTargetValue").value = p.targetValue;
    if ($("mpPromoDiscount")) $("mpPromoDiscount").value = p.promoDiscountPct;
    if ($("mpRounding")) $("mpRounding").value = p.rounding;
    if ($("mpListRounding")) $("mpListRounding").value = p.listPriceRounding;
    if ($("mpInferWeight")) $("mpInferWeight").checked = p.inferWeightFromShipping;
    if ($("mpLowPriceCap")) $("mpLowPriceCap").checked = p.applyLowPriceCap;
    updateParamHints();
  }

  function updateParamHints() {
    const mode = $("mpCommissionMode")?.value || "sheet";
    const commLabel = $("mpCommissionValueLabel");
    if (commLabel) {
      commLabel.textContent =
        mode === "sheet"
          ? "Comissão padrão se vazia (%)"
          : mode === "classic"
            ? "Comissão Clássico (%)"
            : mode === "premium"
              ? "Comissão Premium (%)"
              : "Comissão personalizada (%)";
    }
    const targetType = $("mpTargetType")?.value || "margin";
    const targetLabel = $("mpTargetValueLabel");
    if (targetLabel) {
      targetLabel.textContent = targetType === "profit" ? "Lucro líquido desejado (R$)" : "Margem líquida desejada (%)";
    }
    const disc = Math.min(90, Math.max(0, Core.parseNumber($("mpPromoDiscount")?.value) ?? 0));
    const factor = 1 - disc / 100;
    const hint = $("mpPromoFactorHint");
    if (hint) {
      hint.textContent =
        disc > 0
          ? `Fator: Venda ÷ ${factor.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} (${disc}% de desconto na Central de Promoções)`
          : "Sem acréscimo promocional (Cadastro = Venda)";
    }
    const repMode = $("mpReputationMode")?.value || "green";
    const repWrap = $("mpReputationMultWrap");
    if (repWrap) repWrap.hidden = repMode !== "custom";
  }

  function renderMatrixTable() {
    const container = $("mpMatrixPreview");
    if (!container) return;
    const matrix = activeMatrix();
    const tiers = Core.ML_2026_PRICE_TIERS;
    const headerCells = tiers.map((t) => `<th>${esc(t.shortLabel)}</th>`).join("");
    const bodyRows = matrix
      .map(
        (row) =>
          `<tr><td><strong>${esc(row.label)}</strong></td>${row.fees
            .map((f) => `<td>${esc(fmtMoney(f))}</td>`)
            .join("")}</tr>`
      )
      .join("");
    container.innerHTML = `<div class="table-wrap mp-matrix-wrap"><table class="mp-matrix-table"><thead><tr><th>Faixa de peso</th>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
  }

  function renderImportMeta() {
    const el = $("mpImportStatus");
    if (!el) return;
    if (!state.parsed) {
      el.innerHTML = "";
      el.hidden = true;
      return;
    }
    const m = state.parsed.meta;
    const parts = [
      `<strong>${esc(state.fileName || "Planilha carregada")}</strong>`,
      state.parsed.format === "ml-database" ? "Modelo Base Mercado Livre" : "Planilha tabular",
      `${m.totalRows} ${m.totalRows === 1 ? "linha" : "linhas"}`
    ];
    if (m.hasClientCostsSheet && state.parsed.clientDefaults) {
      const d = state.parsed.clientDefaults;
      parts.push(
        `Custos do cliente aplicados (Imposto ${fmtPct(d.taxPct ?? 0)}, Ads ${fmtPct(d.adsPct ?? 0)}, Outros ${fmtPct(d.otherPct ?? 0)})`
      );
    }
    if (m.hasCustomMatrix) parts.push("Tabela_Faixas da planilha ativa");
    if (m.hasDimensionsSheet && m.dimensionsLoaded === 0) {
      parts.push("Aba Dimensões vazia — usando inferência de peso pelo frete atual quando disponível");
    }
    el.innerHTML = parts.join(" · ");
    el.hidden = false;
  }

  function getFilteredRows(batchRows) {
    const q = Core.normalizeText(state.search);
    return batchRows.filter(({ item, calc }) => {
      if (state.statusFilter === "ok" && calc.status !== "ok") return false;
      if (state.statusFilter === "jump" && !calc.jumpAlert) return false;
      if (state.statusFilter === "pending" && calc.status !== "pending") return false;
      if (state.statusFilter === "error" && calc.status !== "error") return false;
      if (q) {
        const hay = Core.normalizeText(
          `${item.listingId} ${item.sku} ${item.product} ${item.variation} ${item.abcClass}`
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  function updateRawItemField(rowId, field, value) {
    // Atualiza o item original (e todos os itens do grupo se estiver agrupado)
    const grouped = Core.groupItems(state.rawItems, state.groupMode);
    const targetGroup = grouped.find((g) => g.id === rowId);
    const ids = targetGroup && Array.isArray(targetGroup.groupedIds) ? targetGroup.groupedIds : [rowId];
    const idSet = new Set(ids);
    for (let i = 0; i < state.rawItems.length; i++) {
      if (idSet.has(state.rawItems[i].id)) {
        state.rawItems[i][field] = value;
        if (field !== "pinnedPrice") {
          state.rawItems[i].pinnedPrice = null;
        }
      }
    }
  }

  function renderSummary(summary) {
    const box = $("mpSummaryCards");
    if (!box) return;
    const isActive = (f) => (state.statusFilter === f ? " is-active" : "");
    box.innerHTML = `
      <button type="button" class="mp-kpi-card${isActive("all")}" data-mp-filter="all">
        <span>Itens na visão</span>
        <strong>${esc(summary.total)}</strong>
        <small>${state.groupMode === "all" ? "Todas as variações" : state.groupMode === "listing" ? "Agrupado por anúncio" : "Agrupado por SKU"}</small>
      </button>
      <button type="button" class="mp-kpi-card mp-kpi-ok${isActive("ok")}" data-mp-filter="ok">
        <span>Precificados</span>
        <strong>${esc(summary.pricedCount)}</strong>
        <small>Margem média: ${summary.avgMarginPct !== null ? esc(fmtPct(summary.avgMarginPct)) : "—"}</small>
      </button>
      <button type="button" class="mp-kpi-card mp-kpi-warn${isActive("jump")}" data-mp-filter="jump">
        <span>Zona de salto de faixa</span>
        <strong>${esc(summary.jumpAlertCount)}</strong>
        <small>${summary.jumpAlertCount ? "Clique para revisar saltos" : "Nenhum salto crítico"}</small>
      </button>
      <button type="button" class="mp-kpi-card mp-kpi-pending${isActive("pending")}" data-mp-filter="pending">
        <span>Pendentes (custo/peso)</span>
        <strong>${esc(summary.pendingCount + summary.errorCount)}</strong>
        <small>${summary.inferredWeightCount ? `${summary.inferredWeightCount} com peso inferido` : "Edite direto na tabela"}</small>
      </button>
    `;
  }

  function renderTable() {
    const workspace = $("mpWorkspace");
    const emptyState = $("mpEmptyState");
    const hasData = state.rawItems.length > 0;
    if (workspace) workspace.hidden = !hasData;
    if (emptyState) emptyState.hidden = hasData;
    if (!hasData) return;

    readParamsFromUI();
    const grouped = Core.groupItems(state.rawItems, state.groupMode);
    const batch = Core.calculateBatch(grouped, state.params, activeMatrix());
    state.lastBatch = batch;

    renderSummary(batch.summary);

    const filtered = getFilteredRows(batch.rows);
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;
    const start = (state.page - 1) * PAGE_SIZE;
    const slice = filtered.slice(start, start + PAGE_SIZE);

    const betterProfitCount = batch.rows.filter(
      (r) => r.calc.jumpAlert && r.calc.jumpAlert.type === "better_profit"
    ).length;
    const pinnedCount = batch.rows.filter((r) => r.calc.pinnedApplied).length;

    const bulkBtn = $("mpApplyAllCeilings");
    if (bulkBtn) {
      bulkBtn.hidden = betterProfitCount === 0;
      bulkBtn.textContent = `Aplicar teto em ${betterProfitCount} ${betterProfitCount === 1 ? "item" : "itens"} com lucro maior`;
    }
    const resetPinBtn = $("mpResetPinned");
    if (resetPinBtn) {
      resetPinBtn.hidden = pinnedCount === 0;
    }

    const tbody = $("mpTableBody");
    if (!tbody) return;

    if (!slice.length) {
      tbody.innerHTML = `<tr><td colspan="9" class="mp-empty-row">Nenhum item encontrado com os filtros atuais.</td></tr>`;
    } else {
      tbody.innerHTML = slice
        .map(({ item, calc }) => {
          const rowClass =
            calc.status === "pending"
              ? "mp-row-pending"
              : calc.status === "error"
                ? "mp-row-error"
                : calc.jumpAlert && calc.jumpAlert.type === "better_profit"
                  ? "mp-row-jump-high"
                  : calc.jumpAlert
                    ? "mp-row-jump-med"
                    : calc.pinnedApplied
                      ? "mp-row-pinned"
                      : "";

          const originMap = {
            real: ["Real", "mp-pill-neutral"],
            cubado: ["Cubado", "mp-pill-info"],
            inferido: ["Inferido", "mp-pill-warn"],
            ausente: ["Ausente", "mp-pill-danger"]
          };
          const [originText, originCls] = originMap[calc.weightInfo.source] || ["—", "mp-pill-neutral"];

          const costInputVal = calc.cost !== null ? calc.cost : "";
          const weightInputVal =
            item.overrideWeightKg !== null && item.overrideWeightKg !== ""
              ? item.overrideWeightKg
              : calc.weightInfo.consideredKg !== null
                ? calc.weightInfo.consideredKg
                : "";

          const currentPriceDelta =
            calc.salePrice !== null && item.currentSalePrice
              ? Core.round2(calc.salePrice - item.currentSalePrice)
              : null;

          const currentHint =
            item.currentSalePrice !== null
              ? `<small class="mp-sub">Atual: ${esc(fmtMoney(item.currentSalePrice))}${
                  currentPriceDelta !== null && Math.abs(currentPriceDelta) >= 0.01
                    ? ` (${currentPriceDelta > 0 ? "+" : ""}${esc(fmtMoney(currentPriceDelta))})`
                    : ""
                }</small>`
              : "";

          let alertCell = `<span class="mp-pill mp-pill-ok">OK</span>`;
          if (calc.status === "pending") {
            alertCell = `<span class="mp-pill mp-pill-danger">${esc(calc.pendingReasons.join(" · "))}</span>`;
          } else if (calc.status === "error") {
            alertCell = `<span class="mp-pill mp-pill-danger">${esc(calc.error)}</span>`;
          } else if (calc.pinnedApplied) {
            alertCell = `
              <div class="mp-alert-box">
                <span class="mp-pill mp-pill-info">Teto aplicado</span>
                <button type="button" class="mp-link-btn" data-mp-unpin="${esc(item.id)}">Voltar ao automático</button>
              </div>
            `;
          } else if (calc.jumpAlert) {
            const ja = calc.jumpAlert;
            const badgeText =
              ja.type === "better_profit"
                ? `Lucro maior no teto (+${fmtMoney(ja.profitGain)})`
                : `Salto de faixa (+${fmtMoney(ja.feeJump)} tarifa)`;
            const badgeCls = ja.type === "better_profit" ? "mp-pill-danger" : "mp-pill-warn";
            alertCell = `
              <div class="mp-alert-box" title="${esc(ja.message)}">
                <span class="mp-pill ${badgeCls}">${esc(badgeText)}</span>
                <small class="mp-sub">A ${esc(fmtMoney(ja.ceilingPrice))}: lucro ${esc(fmtMoney(ja.ceilingProfit))} (${esc(fmtPct(ja.ceilingMarginPct))})</small>
                <button type="button" class="mp-action-btn" data-mp-pin="${esc(item.id)}" data-mp-pin-price="${esc(ja.ceilingPrice)}">Usar ${esc(fmtMoney(ja.ceilingPrice))}</button>
              </div>
            `;
          }

          return `
            <tr class="${rowClass}" data-row-id="${esc(item.id)}">
              <td class="mp-col-product">
                <div class="mp-prod-title">${esc(item.product)}</div>
                <div class="mp-prod-meta">
                  ${item.listingId ? `<code>${esc(item.listingId)}</code>` : ""}
                  ${item.sku ? `<span>SKU: <strong>${esc(item.sku)}</strong></span>` : ""}
                  ${item.variation ? `<span>${esc(item.variation)}</span>` : ""}
                  ${item.abcClass ? `<span class="mp-abc mp-abc-${esc(item.abcClass.toLowerCase())}">Curva ${esc(item.abcClass)}</span>` : ""}
                  ${item.groupCount > 1 ? `<span class="mp-pill mp-pill-neutral">${esc(item.groupCount)} variações</span>` : ""}
                </div>
              </td>
              <td>
                <input type="number" step="0.01" min="0" class="mp-inline-input" data-mp-edit="overrideCost" data-mp-id="${esc(item.id)}" value="${esc(costInputVal)}" placeholder="0,00" aria-label="Custo de ${esc(item.product)}">
              </td>
              <td>
                <input type="number" step="0.01" min="0" class="mp-inline-input mp-inline-sm" data-mp-edit="overrideWeightKg" data-mp-id="${esc(item.id)}" value="${esc(weightInputVal)}" placeholder="kg" aria-label="Peso em kg de ${esc(item.product)}">
                <div class="mp-weight-meta">
                  <span class="mp-pill ${originCls}">${esc(originText)}</span>
                  <small class="mp-sub">${calc.weightInfo.bracket ? esc(calc.weightInfo.bracket.label) : "Sem faixa"}</small>
                </div>
              </td>
              <td>
                <input type="number" step="0.1" min="0" max="90" class="mp-inline-input mp-inline-xs" data-mp-edit="overrideCommissionPct" data-mp-id="${esc(item.id)}" value="${esc(calc.commissionPct)}" aria-label="Comissão % de ${esc(item.product)}">
              </td>
              <td>
                <strong>${esc(fmtMoney(calc.operationalFee))}</strong>
                <small class="mp-sub">${calc.tier ? esc(calc.tier.shortLabel) : "—"}</small>
              </td>
              <td>
                <strong class="mp-price-main">${esc(fmtMoney(calc.salePrice))}</strong>
                ${currentHint}
              </td>
              <td>
                <strong class="mp-price-list">${esc(fmtMoney(calc.listPrice))}</strong>
                <small class="mp-sub">${state.params.promoDiscountPct > 0 ? `-${state.params.promoDiscountPct}% promo` : "Sem promo"}</small>
              </td>
              <td>
                <strong class="${calc.netProfit !== null && calc.netProfit > 0 ? "mp-profit-pos" : calc.netProfit !== null ? "mp-profit-neg" : ""}">${esc(fmtMoney(calc.netProfit))}</strong>
                <small class="mp-sub">${esc(fmtPct(calc.netMarginPct))}</small>
              </td>
              <td class="mp-col-alert">${alertCell}</td>
            </tr>
          `;
        })
        .join("");
    }

    const pager = $("mpPagination");
    if (pager) {
      if (filtered.length <= PAGE_SIZE) {
        pager.innerHTML = `<span class="mp-page-info">Exibindo ${filtered.length} de ${batch.rows.length} itens</span>`;
      } else {
        pager.innerHTML = `
          <span class="mp-page-info">Exibindo ${start + 1}–${Math.min(start + PAGE_SIZE, filtered.length)} de ${filtered.length} itens</span>
          <div class="mp-page-btns">
            <button type="button" class="button button-secondary" id="mpPrevPage" ${state.page <= 1 ? "disabled" : ""}>Anterior</button>
            <span>Página ${state.page} / ${totalPages}</span>
            <button type="button" class="button button-secondary" id="mpNextPage" ${state.page >= totalPages ? "disabled" : ""}>Próxima</button>
          </div>
        `;
      }
    }
  }

  async function handleFile(file) {
    if (!file) return;
    if (typeof window.XLSX === "undefined") {
      notify("Biblioteca XLSX não carregada.");
      return;
    }
    try {
      const buffer = await file.arrayBuffer();
      const workbook = window.XLSX.read(buffer, { type: "array" });
      const parsed = Core.parseWorkbook(workbook, window.XLSX);

      state.fileName = file.name;
      state.parsed = parsed;
      state.rawItems = parsed.items;
      state.customMatrix = parsed.customMatrix || null;
      state.page = 1;
      state.statusFilter = "all";
      state.search = "";
      if ($("mpSearch")) $("mpSearch").value = "";
      if ($("mpStatusFilter")) $("mpStatusFilter").value = "all";

      // Aplica os parâmetros da aba "Custos - Cliente" quando presentes
      if (parsed.clientDefaults) {
        if (parsed.clientDefaults.taxPct !== undefined) state.params.taxPct = parsed.clientDefaults.taxPct;
        if (parsed.clientDefaults.adsPct !== undefined) state.params.adsPct = parsed.clientDefaults.adsPct;
        if (parsed.clientDefaults.otherPct !== undefined) state.params.otherPct = parsed.clientDefaults.otherPct;
        if (parsed.clientDefaults.extraFixed !== undefined) state.params.extraFixed = parsed.clientDefaults.extraFixed;
        syncParamsToUI();
      }

      renderMatrixTable();
      renderImportMeta();
      renderTable();
      notify(`Planilha importada: ${parsed.items.length} ${parsed.items.length === 1 ? "item" : "itens"} carregados.`);
    } catch (err) {
      notify("Erro ao ler planilha: " + (err && err.message ? err.message : String(err)));
    }
  }

  function exportExcel() {
    if (!state.lastBatch || !state.lastBatch.rows.length) {
      notify("Importe uma planilha antes de exportar.");
      return;
    }
    const wb = Core.buildExportWorkbook(state.lastBatch.rows, state.params, window.XLSX);
    const stamp = new Date().toISOString().slice(0, 10);
    window.XLSX.writeFile(wb, `precificacao-massa-ml-${stamp}.xlsx`);
    notify("Excel precificado gerado com sucesso.");
  }

  function downloadTemplate() {
    const wb = Core.buildTemplateWorkbook(window.XLSX);
    window.XLSX.writeFile(wb, "modelo-precificacao-massa-ml.xlsx");
    notify("Planilha modelo baixada.");
  }

  function bindEvents() {
    const panel = $("panel-mass-pricing");
    if (!panel) return;

    const fileInput = $("mpFileInput");
    if (fileInput) {
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) handleFile(file);
        e.target.value = "";
      });
    }

    const dropzone = $("mpDropzone");
    if (dropzone) {
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
      });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleFile(file);
      });
    }

    $("mpDownloadTemplate")?.addEventListener("click", downloadTemplate);
    $("mpExportExcel")?.addEventListener("click", exportExcel);
    $("mpClearData")?.addEventListener("click", () => {
      state.fileName = "";
      state.parsed = null;
      state.rawItems = [];
      state.customMatrix = null;
      state.lastBatch = null;
      state.page = 1;
      renderMatrixTable();
      renderImportMeta();
      renderTable();
      notify("Base limpa.");
    });

    // Inputs de parâmetros globais
    const paramIds = [
      "mpCommissionMode",
      "mpCommissionValue",
      "mpTaxPct",
      "mpAdsPct",
      "mpOtherPct",
      "mpExtraFixed",
      "mpTargetType",
      "mpTargetValue",
      "mpPromoDiscount",
      "mpRounding",
      "mpListRounding",
      "mpReputationMode",
      "mpReputationMult",
      "mpInferWeight",
      "mpLowPriceCap"
    ];
    paramIds.forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", () => {
        updateParamHints();
        renderTable();
      });
      el.addEventListener("change", () => {
        if (id === "mpCommissionMode") {
          const mode = el.value;
          if ($("mpCommissionValue")) {
            $("mpCommissionValue").value = mode === "premium" ? 19 : 14;
          }
        }
        updateParamHints();
        renderTable();
      });
    });

    // Presets rápidos de desconto promocional
    panel.addEventListener("click", (e) => {
      const promoBtn = e.target.closest("[data-mp-promo]");
      if (promoBtn && $("mpPromoDiscount")) {
        $("mpPromoDiscount").value = promoBtn.dataset.mpPromo;
        updateParamHints();
        renderTable();
        return;
      }

      const kpiBtn = e.target.closest("[data-mp-filter]");
      if (kpiBtn) {
        state.statusFilter = kpiBtn.dataset.mpFilter;
        if ($("mpStatusFilter")) $("mpStatusFilter").value = state.statusFilter;
        state.page = 1;
        renderTable();
        return;
      }

      const pinBtn = e.target.closest("[data-mp-pin]");
      if (pinBtn) {
        const id = pinBtn.dataset.mpPin;
        const price = Core.parseNumber(pinBtn.dataset.mpPinPrice);
        if (price) {
          updateRawItemField(id, "pinnedPrice", price);
          renderTable();
          notify(`Preço fixado no teto ${fmtMoney(price)}.`);
        }
        return;
      }

      const unpinBtn = e.target.closest("[data-mp-unpin]");
      if (unpinBtn) {
        updateRawItemField(unpinBtn.dataset.mpUnpin, "pinnedPrice", null);
        renderTable();
        return;
      }

      if (e.target.id === "mpPrevPage") {
        if (state.page > 1) {
          state.page--;
          renderTable();
        }
        return;
      }
      if (e.target.id === "mpNextPage") {
        state.page++;
        renderTable();
        return;
      }
    });

    $("mpApplyAllCeilings")?.addEventListener("click", () => {
      if (!state.lastBatch) return;
      let count = 0;
      for (const { item, calc } of state.lastBatch.rows) {
        if (calc.jumpAlert && calc.jumpAlert.type === "better_profit") {
          updateRawItemField(item.id, "pinnedPrice", calc.jumpAlert.ceilingPrice);
          count++;
        }
      }
      if (count) {
        renderTable();
        notify(`Teto aplicado em ${count} ${count === 1 ? "item" : "itens"} com ganho de lucro.`);
      }
    });

    $("mpResetPinned")?.addEventListener("click", () => {
      for (let i = 0; i < state.rawItems.length; i++) {
        state.rawItems[i].pinnedPrice = null;
      }
      renderTable();
      notify("Todos os tetos fixados foram revertidos para o cálculo automático.");
    });

    $("mpSearch")?.addEventListener("input", (e) => {
      state.search = e.target.value || "";
      state.page = 1;
      renderTable();
    });

    $("mpStatusFilter")?.addEventListener("change", (e) => {
      state.statusFilter = e.target.value || "all";
      state.page = 1;
      renderTable();
    });

    $("mpGroupMode")?.addEventListener("change", (e) => {
      state.groupMode = e.target.value || "all";
      state.page = 1;
      renderTable();
    });

    // Edição inline na tabela
    $("mpTableBody")?.addEventListener("change", (e) => {
      const input = e.target.closest("[data-mp-edit]");
      if (!input) return;
      const field = input.dataset.mpEdit;
      const id = input.dataset.mpId;
      const val = input.value === "" ? null : Core.parseNumber(input.value);
      updateRawItemField(id, field, val);
      renderTable();
    });

    syncParamsToUI();
    renderMatrixTable();
    renderTable();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bindEvents);
  } else {
    bindEvents();
  }
})();
