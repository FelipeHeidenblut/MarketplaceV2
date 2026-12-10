'use strict';
(function () {
  const $ = id => document.getElementById(id);
  const C = window.ClientPortfolioCore;
  const U = window.MarketplaceUtils;
  const MC = window.MonthlyComplements;
  const esc = v => U ? U.escapeHtml(v) : escapeHtml(v);
  const market = k => U ? U.marketName(k) : ({ shopee: 'Shopee', 'mercado-livre': 'Mercado Livre', 'tiktok-shop': 'TikTok Shop', amazon: 'Amazon', magalu: 'Magalu', other: 'Outro' }[k] || k);
  const COLORS = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--chart-6)'];

  const cash = n => n === null || n === undefined || !Number.isFinite(n) ? '—' : money(n);
  const numInt = n => n === null || n === undefined || !Number.isFinite(n) ? '—' : Math.round(n).toLocaleString('pt-BR');
  const pct = n => n === null || n === undefined || !Number.isFinite(n) ? '—' : (n * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
  const roasFmt = n => n === null || n === undefined || !Number.isFinite(n) ? '—' : n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + 'x';
  const ratio = (a, b) => a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b) || b === 0 ? null : a / b;
  const relDelta = (cur, prev) => cur === null || prev === null || !Number.isFinite(cur) || !Number.isFinite(prev) || prev === 0 ? null : (cur - prev) / prev;
  const ppDelta = (cur, prev) => cur === null || prev === null || !Number.isFinite(cur) || !Number.isFinite(prev) ? null : (cur - prev) * 100;

  const monthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const shortMonthFmt = new Intl.DateTimeFormat('pt-BR', { month: 'short', year: '2-digit', timeZone: 'UTC' });

  let selectedMonth = '';
  let lastReportText = '';

  function formatMonth(ym, short = false) {
    if (!ym || !/^\d{4}-\d{2}$/.test(ym)) return ym || '—';
    const d = new Date(ym + '-01T12:00:00Z');
    const txt = (short ? shortMonthFmt : monthFmt).format(d).replace('. de ', '/').replace('.', '');
    return txt.charAt(0).toUpperCase() + txt.slice(1);
  }

  function shiftMonth(ym, delta) {
    const [y, m] = ym.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1, 12));
    return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
  }

  function getConvEntry(clientId, ym, storeId) {
    return MC ? MC.getConvEntry(clientId, ym, storeId) : {};
  }

  function getComplement(clientId, ym, storeId) {
    return MC ? MC.getComplement(clientId, ym, storeId) : null;
  }

  function storeConversion(clientId, ym, storeId, orders) {
    const e = getConvEntry(clientId, ym, storeId);
    if (e.rate !== null && e.rate !== undefined) return e.rate / 100;
    if (e.visits && e.visits > 0 && orders !== null && orders !== undefined) return orders / e.visits;
    const comp = getComplement(clientId, ym, storeId);
    if (comp) {
      if (comp.conversion !== null && comp.conversion !== undefined) return comp.conversion;
      if (comp.visits && comp.visits > 0 && orders !== null && orders !== undefined) return orders / comp.visits;
    }
    return null;
  }

  function countListingsForGroup(stores, group, clientId, ym) {
    try {
      const store = U?.getStorage() || window.LocalDatabase?.storage || localStorage;
      const bases = JSON.parse(store.getItem('marketplace-store-bases-v1') || '{}') || {};
      let totalListings = 0;
      let coveredStores = 0;
      let fromBases = 0;
      let fromComp = 0;
      let fromShopee = 0;
      for (const s of stores) {
        const b = bases[s.id];
        if (b && Array.isArray(b.rows) && b.rows.length) {
          coveredStores++;
          fromBases++;
          const headers = (b.headers || []).map(h => U ? U.normalizeText(h) : String(h || '').toLowerCase());
          const idCol = headers.findIndex(h => ['id de anuncio', 'id do produto', 'n o de anuncio', 'id', 'mlb'].some(k => h.includes(k)));
          if (idCol >= 0) {
            const ids = new Set(b.rows.map(r => String(r[idCol] ?? '').trim()).filter(Boolean));
            totalListings += ids.size;
          } else {
            totalListings += b.rows.length;
          }
          continue;
        }
        const comp = getComplement(clientId, ym, s.id);
        if (comp && C.num(comp.listingsCount) !== null && comp.listingsCount > 0) {
          totalListings += Math.round(comp.listingsCount);
          coveredStores++;
          fromComp++;
          continue;
        }
        if (s.marketplace === 'shopee' && group) {
          const rec = group.rows.find(x => x.store.id === s.id)?.record;
          if (rec && Array.isArray(rec.products) && rec.products.length) {
            const ids = new Set(rec.products.map(p => String(p[0] || p[1] || p[2] || '').trim()).filter(Boolean));
            totalListings += ids.size || rec.products.length;
            coveredStores++;
            fromShopee++;
          }
        }
      }
      const sourceParts = [fromBases ? 'Base' : '', fromComp ? 'Complemento' : '', fromShopee ? 'Shopee' : ''].filter(Boolean);
      const sourceNote = !coveredStores
        ? 'Salve a Base da loja ou envie complemento em Relatórios'
        : `${coveredStores} de ${stores.length} ${stores.length === 1 ? 'loja' : 'lojas'} (${sourceParts.join(' + ')})`;
      return { total: coveredStores ? totalListings : null, coveredStores, totalStores: stores.length, sourceNote };
    } catch (_) {
      return { total: null, coveredStores: 0, totalStores: stores.length, sourceNote: 'Salve a Base da loja para contar anúncios' };
    }
  }

  function deltaBadge(val, { invert = false, neutral = false, isPP = false, vsLabel = '' } = {}) {
    if (val === null || val === undefined || !Number.isFinite(val)) {
      return '<span class="client-delta client-neutral">Sem comparativo</span>';
    }
    const dir = val > 0 ? '▲ ' : val < 0 ? '▼ ' : '';
    const cls = val === 0 || neutral ? 'client-neutral' : (invert ? val < 0 : val > 0) ? 'client-green' : 'client-red';
    const text = isPP
      ? (val > 0 ? '+' : '') + val.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' p.p.'
      : (Math.abs(val) * 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '%';
    return `<span class="client-delta ${cls}">${dir}${esc(text)}</span>${vsLabel ? ` <span class="mr-vs">vs. ${esc(vsLabel)}</span>` : ''}`;
  }

  function extractMonthlyGroups(stores, owned) {
    const byMonth = new Map();
    for (const r of owned) {
      const ym = r.start.slice(0, 7);
      const bounds = C.monthBounds(ym);
      if (r.start === bounds.start && r.end === bounds.end) {
        if (!byMonth.has(ym)) byMonth.set(ym, C.periodKey(bounds.start, bounds.end));
      }
    }
    return [...byMonth.keys()].sort((a, b) => b.localeCompare(a));
  }

  function storeProductsFor(clientId, ym, store, record) {
    if (Array.isArray(record?.products) && record.products.length) return record.products;
    const comp = getComplement(clientId, ym, store?.id);
    if (comp && Array.isArray(comp.products) && comp.products.length) return comp.products;
    return [];
  }

  function countSoldProducts(group, clientId, ym) {
    if (!group.available.length) return null;
    const keys = new Set();
    let anyProducts = false;
    for (const { store, record } of group.available) {
      const prods = storeProductsFor(clientId, ym, store, record);
      if (prods.length) {
        anyProducts = true;
        for (const p of prods) {
          const rev = C.num(p[3]);
          if (rev !== null && rev > 0) keys.add(store.id + '|' + (p[0] || p[1] || p[2]));
        }
      }
    }
    return anyProducts ? keys.size : null;
  }

  function normProductId(raw) {
    return MC ? MC.normProductId(raw) : String(raw ?? '').trim().toUpperCase();
  }

  function buildTopProductsAndABC(group, clientId, ym, savedAdsData) {
    const items = [];
    const classById = new Map();
    const revByClass = { A: 0, B: 0, C: 0, S: 0 };

    for (const { store, record } of group.available) {
      const storePositive = [];
      for (const p of storeProductsFor(clientId, ym, store, record)) {
        const rev = C.num(p[3]);
        const id = normProductId(p[0]);
        const sku = String(p[1] || '').trim();
        const name = String(p[2] || id || sku || 'Produto sem nome').trim();
        const units = C.num(p[4]);
        if (rev === null || rev <= 0) {
          if (id && !classById.has(id)) classById.set(id, 'S');
          continue;
        }
        const entry = { store, id, sku, name, revenue: rev, units };
        items.push(entry);
        storePositive.push(entry);
      }
      storePositive.sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name, 'pt-BR'));
      const storeRev = storePositive.reduce((s, x) => s + x.revenue, 0);
      let cum = 0;
      storePositive.forEach((item, idx) => {
        cum += item.revenue;
        const pctCum = storeRev > 0 ? (cum / storeRev) * 100 : 0;
        const cls = idx === 0 || pctCum <= 80 + 1e-9 ? 'A' : pctCum <= 95 + 1e-9 ? 'B' : 'C';
        item.cls = cls;
        revByClass[cls] += item.revenue;
        if (item.id) classById.set(item.id, cls);
      });
    }

    if (savedAdsData?.hasAbcOverride) {
      for (const [id, cls] of savedAdsData.abcClassById.entries()) classById.set(id, cls);
      const up = savedAdsData.abcRevByClass;
      if (up.A + up.B + up.C > 0) {
        revByClass.A = up.A;
        revByClass.B = up.B;
        revByClass.C = up.C;
      }
    }

    items.sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name, 'pt-BR'));
    const totalRev = items.reduce((s, x) => s + x.revenue, 0);
    items.forEach(item => { item.share = totalRev > 0 ? item.revenue / totalRev : 0; });
    return { top5: items.slice(0, 5), totalRev, classById, revByClass, totalCount: items.length };
  }

  function computeAdsStrategy(adsByProduct, classById, revByClass) {
    if (!adsByProduct?.size || !classById.size) return null;
    const buckets = {
      A: { label: 'Rentabilidade (Curva A)', spend: 0, attributed: 0, rev: revByClass.A, matched: 0 },
      B: { label: 'Posicionamento (Curva B)', spend: 0, attributed: 0, rev: revByClass.B, matched: 0 },
      C: { label: 'Alavancagem (Curva C)', spend: 0, attributed: 0, rev: revByClass.C, matched: 0 },
      S: { label: 'Sem vendas (Curva ABC)', spend: 0, attributed: 0, rev: 0, matched: 0 },
    };
    let unmatched = 0;
    let unmatchedSpend = 0;
    for (const [id, data] of adsByProduct.entries()) {
      const cls = classById.get(id);
      if (cls && buckets[cls]) {
        buckets[cls].spend += data.spend;
        buckets[cls].attributed += data.attributed;
        if (data.spend > 0 || data.attributed > 0) buckets[cls].matched++;
      } else if (data.spend > 0 || data.attributed > 0) {
        unmatched++;
        unmatchedSpend += data.spend;
      }
    }
    const keys = buckets.S.spend > 0 || buckets.S.attributed > 0 || buckets.S.matched > 0 ? ['A', 'B', 'C', 'S'] : ['A', 'B', 'C'];
    const totalSpend = keys.reduce((s, k) => s + buckets[k].spend, 0);
    const totalAttr = keys.reduce((s, k) => s + buckets[k].attributed, 0);
    const totalRev = revByClass.A + revByClass.B + revByClass.C;
    return { buckets, keys, totalSpend, totalAttr, totalRev, unmatched, unmatchedSpend };
  }

  function buildStackedChart(stores, owned, ym, storeColors) {
    const months = [];
    for (let i = 5; i >= 0; i--) months.push(shiftMonth(ym, -i));
    const series = months.map(m => {
      const b = C.monthBounds(m);
      const grp = C.aggregate(stores, owned, C.periodKey(b.start, b.end));
      const segments = stores.map(s => {
        const rec = grp.rows.find(x => x.store.id === s.id)?.record;
        const val = rec ? (C.num(rec.metrics?.netRevenue) ?? C.num(rec.metrics?.revenue) ?? 0) : 0;
        return { store: s, val };
      });
      const total = segments.reduce((sum, x) => sum + x.val, 0);
      return { ym: m, label: formatMonth(m, true), segments, total };
    });
    const maxTotal = Math.max(1, ...series.map(s => s.total));
    const legendHtml = stores.map(s => `<span class="mr-legend-item"><i style="background:${storeColors.get(s.id)}"></i>${esc(s.account)} · ${esc(market(s.marketplace))}</span>`).join('');
    const barsHtml = series.map(col => {
      const hPct = col.total > 0 ? Math.max(4, (col.total / maxTotal) * 100) : 0;
      const segs = col.segments.filter(s => s.val > 0).map(s => {
        const segPct = (s.val / col.total) * 100;
        return `<span class="mr-stack-seg" style="height:${segPct.toFixed(2)}%;background:${storeColors.get(s.store.id)}" title="${esc(s.store.account)}: ${esc(cash(s.val))}"></span>`;
      }).join('');
      return `<div class="mr-stack-col ${col.ym === ym ? 'is-current' : ''}">
        <span class="mr-stack-total">${col.total > 0 ? esc(cash(col.total)) : '—'}</span>
        <div class="mr-stack-track"><div class="mr-stack-bar" style="height:${hPct.toFixed(2)}%">${segs}</div></div>
        <span class="mr-stack-label">${esc(col.label)}</span>
      </div>`;
    }).join('');
    const tableRows = stores.map(s => `<tr><th><span class="mr-dot" style="background:${storeColors.get(s.id)}"></span>${esc(s.account)} <small>${esc(market(s.marketplace))}</small></th>${series.map(col => {
      const v = col.segments.find(x => x.store.id === s.id)?.val || 0;
      return `<td class="base-number">${v > 0 ? esc(cash(v)) : '—'}</td>`;
    }).join('')}</tr>`).join('');
    const totalRow = `<tr class="mr-total-row"><th>Total consolidado</th>${series.map(col => `<td class="base-number"><strong>${col.total > 0 ? esc(cash(col.total)) : '—'}</strong></td>`).join('')}</tr>`;
    return {
      series,
      html: `<div class="mr-legend">${legendHtml}</div>
        <div class="mr-stack-chart">${barsHtml}</div>
        <div class="table-wrap" style="margin-top:16px"><table><thead><tr><th>Operação</th>${series.map(c => `<th class="base-number">${esc(c.label)}</th>`).join('')}</tr></thead><tbody>${tableRows}${totalRow}</tbody></table></div>`
    };
  }

  function buildDonutHtml(stores, curGroup, storeColors) {
    const total = curGroup.metrics.revenue || 0;
    const rows = curGroup.rows.map(({ store, record }) => {
      const rev = record ? (C.num(record.metrics?.netRevenue) ?? C.num(record.metrics?.revenue)) : null;
      return { store, rev, share: rev !== null && total > 0 ? rev / total : null };
    });
    let angle = -Math.PI / 2;
    let paths = '';
    const pt = (a, r) => [120 + Math.cos(a) * r, 120 + Math.sin(a) * r];
    if (total > 0) {
      for (const r of rows) {
        if (!r.share) continue;
        const fill = storeColors.get(r.store.id);
        if (r.share > 1 - 1e-10) {
          paths += `<circle cx="120" cy="120" r="90" fill="${fill}"/><circle cx="120" cy="120" r="60" class="donut-cutout"/>`;
          break;
        }
        const next = angle + r.share * Math.PI * 2;
        const a = pt(angle, 90), b = pt(next, 90), c = pt(next, 60), d = pt(angle, 60);
        const large = r.share > 0.5 ? 1 : 0;
        paths += `<path d="M ${a.join(' ')} A 90 90 0 ${large} 1 ${b.join(' ')} L ${c.join(' ')} A 60 60 0 ${large} 0 ${d.join(' ')} Z" fill="${fill}" stroke="var(--bg-surface)" stroke-width="3"/>`;
        angle = next;
      }
    }
    if (!paths) paths = '<circle cx="120" cy="120" r="90" class="donut-empty"/><circle cx="120" cy="120" r="60" class="donut-cutout"/>';
    const legend = rows.map(r => `<div class="mr-donut-row"><span class="mr-dot" style="background:${storeColors.get(r.store.id)}"></span><div><strong>${esc(r.store.account)}</strong><small>${esc(market(r.store.marketplace))}</small></div><div class="mr-donut-vals"><b>${esc(cash(r.rev))}</b><small>${esc(pct(r.share))}</small></div></div>`).join('');
    return `<div class="mr-donut-wrap">
      <div class="mr-donut-svg"><svg viewBox="0 0 240 240">${paths}<text x="120" y="114" text-anchor="middle" font-size="18" font-weight="700" class="donut-count">${rows.length} ${rows.length === 1 ? 'loja' : 'lojas'}</text><text x="120" y="134" text-anchor="middle" font-size="11" class="donut-caption">Consolidado</text></svg></div>
      <div class="mr-donut-legend">${legend}</div>
    </div>`;
  }

  function openReportsComplements() {
    if (typeof showPanel === 'function') showPanel('reports');
    const box = $('reportComplementsBox');
    if (box) {
      box.open = true;
      box.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function render() {
    const client = AccountProfiles.currentClient();
    const stores = AccountProfiles.stores();
    const records = ClientResultsStore.list();
    const clientNameEl = $('monthlyClientName');
    const periodSelect = $('monthlyPeriod');
    const badgeEl = $('monthlyCompareBadge');
    const summaryEl = $('monthlySourcesSummary');
    const content = $('monthlyContent');
    if (!clientNameEl || !periodSelect || !content) return;

    clientNameEl.value = client ? `${client.name} (${stores.length} ${stores.length === 1 ? 'loja' : 'lojas'})` : 'Nenhum cliente selecionado';
    if (!client || !stores.length) {
      periodSelect.innerHTML = '<option value="">Cadastre clientes e lojas</option>';
      periodSelect.disabled = true;
      badgeEl.textContent = 'Sem cliente ativo';
      if (summaryEl) summaryEl.textContent = 'Cadastre clientes e lojas em Configurações e importe as planilhas em Relatórios.';
      content.innerHTML = '<div class="empty-state"><strong>Selecione um cliente com lojas cadastradas</strong><p>Cadastre clientes e lojas em Configurações e importe os relatórios mensais em Relatórios.</p></div>';
      lastReportText = '';
      return;
    }

    const owned = C.dashboardRecords(records.filter(r => stores.some(s => s.id === r.storeId && s.clientId === r.clientId)));
    const months = extractMonthlyGroups(stores, owned);
    if (!months.length) {
      periodSelect.innerHTML = '<option value="">Nenhum mês salvo</option>';
      periodSelect.disabled = true;
      badgeEl.textContent = 'Sem meses salvos';
      if (summaryEl) summaryEl.textContent = 'Nenhuma importação mensal salva ainda. Envie Vendas, Ads e complementos na aba Relatórios.';
      content.innerHTML = '<div class="empty-state"><strong>Nenhum resultado mensal salvo para este cliente</strong><p>Importe vendas, Ads e planilhas complementares em <strong>Relatórios</strong> para preencher este relatório automaticamente.</p></div>';
      lastReportText = '';
      return;
    }

    if (!months.includes(selectedMonth)) selectedMonth = months[0];
    periodSelect.disabled = false;
    periodSelect.innerHTML = months.map(m => `<option value="${esc(m)}">${esc(formatMonth(m))}</option>`).join('');
    periodSelect.value = selectedMonth;

    const prevYm = shiftMonth(selectedMonth, -1);
    const curBounds = C.monthBounds(selectedMonth);
    const prevBounds = C.monthBounds(prevYm);
    const curGroup = C.aggregate(stores, owned, C.periodKey(curBounds.start, curBounds.end));
    const prevGroup = C.aggregate(stores, owned, C.periodKey(prevBounds.start, prevBounds.end));
    const vsShort = formatMonth(prevYm, true);
    const hasPrev = prevGroup.available.length > 0;
    badgeEl.textContent = hasPrev ? `${formatMonth(selectedMonth, true)} vs. ${vsShort}` : `${formatMonth(selectedMonth, true)} (mês anterior não importado)`;

    const storeIds = stores.map(s => s.id);
    const savedAdsData = MC ? MC.getAdsProductsForStores(client.id, selectedMonth, storeIds) : { adsByProduct: new Map(), abcClassById: new Map(), abcRevByClass: { A: 0, B: 0, C: 0, S: 0 }, hasAbcOverride: false, sources: [] };

    if (summaryEl) {
      const compCurCount = stores.filter(s => !!getComplement(client.id, selectedMonth, s.id)).length;
      const compPrevCount = stores.filter(s => !!getComplement(client.id, prevYm, s.id)).length;
      const adsProdCount = savedAdsData.adsByProduct.size;
      const parts = [
        `Vendas: ${curGroup.coverage}/${stores.length} lojas`,
        `Ads: ${curGroup.adCoverage}/${stores.length}`,
        `Complemento (${formatMonth(selectedMonth, true)}): ${compCurCount}/${stores.length}` + (hasPrev ? ` · (${vsShort}): ${compPrevCount}/${stores.length}` : ''),
        adsProdCount ? `Ads por Curva ABC: ${adsProdCount} anúncios` : 'Ads por Curva ABC: pendente',
      ];
      summaryEl.textContent = parts.join(' · ');
    }

    const storeColors = new Map(stores.map((s, i) => [s.id, COLORS[i % COLORS.length]]));
    const curM = curGroup.metrics;
    const prevM = prevGroup.metrics;
    const curRev = curM.netRevenue ?? curM.revenue;
    const prevRev = prevM.netRevenue ?? prevM.revenue;
    const curSpend = curGroup.completeAds ? curM.spend : curGroup.spendKnown;
    const prevSpend = prevGroup.completeAds ? prevM.spend : prevGroup.spendKnown;

    const enrichedOrders = (ym, store, record) => {
      const base = C.num(record?.metrics?.orders);
      if (base !== null) return base;
      const comp = getComplement(client.id, ym, store.id);
      if (comp && C.num(comp.orders) !== null) return comp.orders;
      return null;
    };

    const sumConsolidatedOrders = (ym, group) => {
      if (!group.available.length) return null;
      let total = 0;
      for (const { store, record } of group.available) {
        const ord = enrichedOrders(ym, store, record);
        if (ord === null) return null;
        total += ord;
      }
      return total;
    };

    const curOrders = sumConsolidatedOrders(selectedMonth, curGroup);
    const prevOrders = sumConsolidatedOrders(prevYm, prevGroup);
    const curTicket = ratio(curRev, curOrders);
    const prevTicket = ratio(prevRev, prevOrders);

    let curVisitsSum = 0, curOrdersForConv = 0, allHaveManualVisits = true;
    const curStoreConv = new Map();
    const prevStoreConv = new Map();
    for (const { store, record } of curGroup.rows) {
      const ord = enrichedOrders(selectedMonth, store, record);
      const e = getConvEntry(client.id, selectedMonth, store.id);
      const r = storeConversion(client.id, selectedMonth, store.id, ord);
      curStoreConv.set(store.id, r);
      if (e.visits && e.visits > 0 && ord !== null && e.rate === null) { curVisitsSum += e.visits; curOrdersForConv += ord; }
      else allHaveManualVisits = false;
    }
    let prevVisitsSum = 0, prevOrdersForConv = 0, prevAllManualVisits = true;
    for (const { store, record } of prevGroup.rows) {
      const ord = enrichedOrders(prevYm, store, record);
      const e = getConvEntry(client.id, prevYm, store.id);
      const r = storeConversion(client.id, prevYm, store.id, ord);
      prevStoreConv.set(store.id, r);
      if (e.visits && e.visits > 0 && ord !== null && e.rate === null) { prevVisitsSum += e.visits; prevOrdersForConv += ord; }
      else prevAllManualVisits = false;
    }
    const curConvVals = [...curStoreConv.values()].filter(v => v !== null);
    const prevConvVals = [...prevStoreConv.values()].filter(v => v !== null);
    const curConv = allHaveManualVisits && curVisitsSum > 0 ? curOrdersForConv / curVisitsSum : (curConvVals.length ? curConvVals.reduce((a, b) => a + b, 0) / curConvVals.length : null);
    const prevConv = prevAllManualVisits && prevVisitsSum > 0 ? prevOrdersForConv / prevVisitsSum : (prevConvVals.length ? prevConvVals.reduce((a, b) => a + b, 0) / prevConvVals.length : null);

    const storeRows = stores.map(store => {
      const curRec = curGroup.rows.find(x => x.store.id === store.id)?.record;
      const prevRec = prevGroup.rows.find(x => x.store.id === store.id)?.record;
      const cRev = curRec ? (C.num(curRec.metrics?.netRevenue) ?? C.num(curRec.metrics?.revenue)) : null;
      const pRev = prevRec ? (C.num(prevRec.metrics?.netRevenue) ?? C.num(prevRec.metrics?.revenue)) : null;
      const cOrd = enrichedOrders(selectedMonth, store, curRec), pOrd = enrichedOrders(prevYm, store, prevRec);
      const cUni = C.num(curRec?.metrics?.units), pUni = C.num(prevRec?.metrics?.units);
      const cSp = C.num(curRec?.metrics?.spend), pSp = C.num(prevRec?.metrics?.spend);
      const cRoas = C.num(curRec?.metrics?.roas), pRoas = C.num(prevRec?.metrics?.roas);
      const cConv = curStoreConv.get(store.id), pConv = prevStoreConv.get(store.id);
      const share = cRev !== null && curRev > 0 ? cRev / curRev : null;
      const prevShare = pRev !== null && prevRev > 0 ? pRev / prevRev : null;
      const growth = relDelta(cRev, pRev);
      return { store, curRec, prevRec, cRev, pRev, cOrd, pOrd, cUni, pUni, cSp, pSp, cRoas, pRoas, cConv, pConv, share, prevShare, growth };
    });

    const topGrowth = [...storeRows].filter(r => r.growth !== null).sort((a, b) => b.growth - a.growth)[0] || null;
    const topShare = [...storeRows].filter(r => r.share !== null).sort((a, b) => b.share - a.share)[0] || null;
    const gmvDelta = relDelta(curRev, prevRev);
    const highlightText = gmvDelta !== null
      ? `${gmvDelta >= 0 ? 'Crescimento' : 'Redução'} de ${pct(Math.abs(gmvDelta))} no GMV total vs. ${vsShort}` +
        (topGrowth ? `, com destaque para ${topGrowth.store.account} (${market(topGrowth.store.marketplace)}: ${topGrowth.growth >= 0 ? '+' : ''}${pct(topGrowth.growth)})` : '') +
        (topShare ? ` e liderança de participação da ${topShare.store.account} (${pct(topShare.share)}).` : '.')
      : (topShare ? `Maior participação no mês: ${topShare.store.account} (${market(topShare.store.marketplace)}) com ${pct(topShare.share)} do GMV total. Importe ${vsShort} para habilitar o comparativo.` : 'Importe os resultados do mês anterior para gerar o destaque comparativo.');

    const stacked = buildStackedChart(stores, owned, selectedMonth, storeColors);
    const basesInfo = countListingsForGroup(stores, curGroup, client.id, selectedMonth);
    const prevBasesInfo = hasPrev ? countListingsForGroup(stores, prevGroup, client.id, prevYm) : { total: null };
    const curSoldProds = countSoldProducts(curGroup, client.id, selectedMonth);
    const prevSoldProds = countSoldProducts(prevGroup, client.id, prevYm);

    const abcData = buildTopProductsAndABC(curGroup, client.id, selectedMonth, savedAdsData);
    const adsStrategy = computeAdsStrategy(savedAdsData.adsByProduct, abcData.classById, abcData.revByClass);
    const adsShare = ratio(curM.attributed, curRev);

    const s01 = `<section class="card mr-section">
      <div class="mr-sec-head"><span class="mr-num">01</span><div><h3>Resumo Consolidado</h3><p>${esc(formatMonth(selectedMonth))} · Visão geral de todas as operações</p></div></div>
      <div class="mr-kpi-grid mr-kpi-3">
        <article class="mr-kpi"><span>GMV Total</span><strong>${esc(cash(curRev))}</strong><div>${deltaBadge(gmvDelta, { vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Pedidos</span><strong>${esc(numInt(curOrders))}</strong><div>${deltaBadge(relDelta(curOrders, prevOrders), { vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Unidades</span><strong>${esc(numInt(curM.units))}</strong><div>${deltaBadge(relDelta(curM.units, prevM.units), { vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Investimento Ads</span><strong>${esc(cash(curSpend))}</strong><div>${deltaBadge(relDelta(curSpend, prevSpend), { neutral: true, vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>ROAS Geral</span><strong>${esc(roasFmt(curM.roas))}</strong><div>${deltaBadge(relDelta(curM.roas, prevM.roas), { vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Taxa de Conversão</span><strong>${esc(pct(curConv))}</strong><div>${deltaBadge(ppDelta(curConv, prevConv), { isPP: true, vsLabel: vsShort })}</div></article>
      </div>
      <div class="mr-highlight"><strong>Destaque do mês:</strong> <span>${esc(highlightText)}</span></div>
      <h4 class="mr-subhead">GMV por operação</h4>
      <div class="table-wrap"><table>
        <thead><tr><th>Operação</th><th class="base-number">GMV</th><th class="base-number">Participação</th><th class="base-number">% Mês anterior</th><th class="base-number">Variação</th></tr></thead>
        <tbody>${storeRows.map(r => `<tr>
          <td><span class="mr-dot" style="background:${storeColors.get(r.store.id)}"></span><strong>${esc(r.store.account)}</strong> <small style="display:inline;margin-left:6px">${esc(market(r.store.marketplace))}</small></td>
          <td class="base-number"><strong>${esc(cash(r.cRev))}</strong></td>
          <td class="base-number">${esc(pct(r.share))}</td>
          <td class="base-number">${esc(pct(r.prevShare))}</td>
          <td class="base-number">${deltaBadge(r.growth)}</td>
        </tr>`).join('')}</tbody>
      </table></div>
    </section>`;

    const s02 = `<section class="card mr-section">
      <div class="mr-sec-head"><span class="mr-num">02</span><div><h3>Evolução de Faturamento</h3><p>Últimos 6 meses consolidados (GMV por operação)</p></div></div>
      ${stacked.html}
    </section>`;

    const s03 = `<section class="card mr-section">
      <div class="mr-sec-head"><span class="mr-num">03</span><div><h3>Performance por Operação</h3><p>Comparativo individual de cada loja (${esc(formatMonth(selectedMonth, true))} vs. ${esc(vsShort)})</p></div></div>
      <div class="mr-ops-list">${storeRows.map(r => `<article class="mr-op-card">
        <div class="mr-op-brand"><span class="mr-dot mr-dot-lg" style="background:${storeColors.get(r.store.id)}"></span><div><strong>${esc(r.store.account)}</strong><small>${esc(market(r.store.marketplace))}</small></div></div>
        <div class="mr-op-grid">
          <div><span>GMV Total</span><strong>${esc(cash(r.cRev))}</strong>${deltaBadge(r.growth)}</div>
          <div><span>Pedidos</span><strong>${esc(numInt(r.cOrd))}</strong>${deltaBadge(relDelta(r.cOrd, r.pOrd))}</div>
          <div><span>Unidades</span><strong>${esc(numInt(r.cUni))}</strong>${deltaBadge(relDelta(r.cUni, r.pUni))}</div>
          <div><span>Investimento Ads</span><strong>${esc(cash(r.cSp))}</strong>${deltaBadge(relDelta(r.cSp, r.pSp), { neutral: true })}</div>
          <div><span>ROAS Geral</span><strong>${esc(roasFmt(r.cRoas))}</strong>${deltaBadge(relDelta(r.cRoas, r.pRoas))}</div>
          <div><span>Taxa de Conversão</span><strong>${esc(pct(r.cConv))}</strong>${deltaBadge(ppDelta(r.cConv, r.pConv), { isPP: true })}</div>
        </div>
      </article>`).join('')}</div>
    </section>`;

    const s04 = `<section class="card mr-section">
      <div class="mr-sec-head"><span class="mr-num">04</span><div><h3>Indicadores Consolidados</h3><p>Métricas gerais do mês (${esc(formatMonth(selectedMonth))})</p></div></div>
      <div class="mr-kpi-grid mr-kpi-3">
        <article class="mr-kpi"><span>Faturamento Total</span><strong>${esc(cash(curRev))}</strong><div>${deltaBadge(gmvDelta, { vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Ticket Médio</span><strong>${esc(cash(curTicket))}</strong><div>${deltaBadge(relDelta(curTicket, prevTicket), { vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Investimento Ads</span><strong>${esc(cash(curSpend))}</strong><div>${deltaBadge(relDelta(curSpend, prevSpend), { neutral: true, vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>TACOS (% Investimento)</span><strong>${esc(pct(curM.tacos))}</strong><div>${deltaBadge(ppDelta(curM.tacos, prevM.tacos), { invert: true, isPP: true, vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Qtd. de Anúncios</span><strong>${esc(numInt(basesInfo.total))}</strong><div>${prevBasesInfo.total !== null ? deltaBadge(relDelta(basesInfo.total, prevBasesInfo.total), { vsLabel: vsShort }) : ''}</div><small>${esc(basesInfo.sourceNote)}</small></article>
        <article class="mr-kpi"><span>Produtos com Venda</span><strong>${esc(numInt(curSoldProds))}</strong><div>${deltaBadge(relDelta(curSoldProds, prevSoldProds), { vsLabel: vsShort })}</div></article>
      </div>
    </section>`;

    const s05 = `<section class="card mr-section">
      <div class="mr-sec-head"><span class="mr-num">05</span><div><h3>Composição do Faturamento</h3><p>Participação por operação (GMV)</p></div></div>
      <div class="mr-comp-grid">
        <div class="mr-comp-cards">
          <article class="mr-kpi"><span>Maior Crescimento</span><strong>${topGrowth ? esc(topGrowth.store.account) : '—'}</strong><div>${topGrowth ? deltaBadge(topGrowth.growth, { vsLabel: vsShort }) : '<small>Importe o mês anterior</small>'}</div></article>
          <article class="mr-kpi"><span>Maior Participação</span><strong>${topShare ? esc(topShare.store.account) : '—'}</strong><div>${topShare ? `<span class="client-delta client-green">${esc(pct(topShare.share))} do GMV total</span>` : '<small>Sem dados</small>'}</div></article>
        </div>
        ${buildDonutHtml(stores, curGroup, storeColors)}
      </div>
    </section>`;

    const s06 = `<section class="card mr-section">
      <div class="mr-sec-head"><span class="mr-num">06</span><div><h3>Produtos em Destaque</h3><p>Ranking Top 5 por GMV consolidado</p></div></div>
      ${abcData.top5.length ? `<div class="table-wrap"><table>
        <thead><tr><th style="width:48px">#</th><th>Produto</th><th>Operação</th><th class="base-number">GMV</th><th class="base-number">Unidades</th><th class="base-number">Participação</th></tr></thead>
        <tbody>${abcData.top5.map((p, i) => `<tr>
          <td><span class="mr-rank">${i + 1}</span></td>
          <td><strong>${esc(p.name)}</strong>${p.id || p.sku ? `<small>${esc([p.id, p.sku].filter(Boolean).join(' · '))}</small>` : ''}</td>
          <td>${esc(p.store.account)} <small>${esc(market(p.store.marketplace))}</small></td>
          <td class="base-number"><strong>${esc(cash(p.revenue))}</strong></td>
          <td class="base-number">${esc(numInt(p.units))}</td>
          <td class="base-number">${esc(pct(ratio(p.revenue, curRev)))}</td>
        </tr>`).join('')}</tbody>
      </table></div>` : '<div class="empty-state"><strong>Sem detalhamento por produto neste mês</strong><p>Importe relatórios por produto (parentskudetail / Vendas BR / TikTok Produtos) em <strong>Relatórios</strong> para gerar o Top 5 automaticamente.</p></div>'}
    </section>`;

    const s07 = `<section class="card mr-section">
      <div class="mr-sec-head"><span class="mr-num">07</span><div><h3>Performance do Ads</h3><p>Visão geral e desempenho por estratégia (Curva A / B / C)</p></div></div>
      <div class="mr-kpi-grid mr-kpi-5">
        <article class="mr-kpi"><span>Investimento</span><strong>${esc(cash(curSpend))}</strong><div>${deltaBadge(relDelta(curSpend, prevSpend), { neutral: true, vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Receita Ads</span><strong>${esc(cash(curM.attributed))}</strong><div>${deltaBadge(relDelta(curM.attributed, prevM.attributed), { vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>ROAS</span><strong>${esc(roasFmt(curM.roas))}</strong><div>${deltaBadge(relDelta(curM.roas, prevM.roas), { vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>TACOS</span><strong>${esc(pct(curM.tacos))}</strong><div>${deltaBadge(ppDelta(curM.tacos, prevM.tacos), { invert: true, isPP: true, vsLabel: vsShort })}</div></article>
        <article class="mr-kpi"><span>Participação Ads</span><strong>${esc(pct(adsShare))}</strong><small>do GMV Total</small></article>
      </div>
      <h4 class="mr-subhead">Desempenho por estratégia (Curva ABC)</h4>
      ${adsStrategy ? `<div class="table-wrap"><table>
        <thead><tr><th>Estratégia</th><th class="base-number">Investimento</th><th class="base-number">Receita Ads</th><th class="base-number">ROAS</th><th class="base-number">TACOS</th></tr></thead>
        <tbody>${adsStrategy.keys.map(k => {
          const b = adsStrategy.buckets[k];
          return `<tr>
            <td><strong>${esc(b.label)}</strong> <small>${b.matched} anúncios com Ads</small></td>
            <td class="base-number">${esc(cash(b.spend))}</td>
            <td class="base-number">${esc(cash(b.attributed))}</td>
            <td class="base-number"><strong>${esc(roasFmt(ratio(b.attributed, b.spend)))}</strong></td>
            <td class="base-number">${esc(pct(ratio(b.spend, b.rev)))}</td>
          </tr>`;
        }).join('')}<tr class="mr-total-row">
          <td><strong>Total Ads cruzado</strong></td>
          <td class="base-number"><strong>${esc(cash(adsStrategy.totalSpend))}</strong></td>
          <td class="base-number"><strong>${esc(cash(adsStrategy.totalAttr))}</strong></td>
          <td class="base-number"><strong>${esc(roasFmt(ratio(adsStrategy.totalAttr, adsStrategy.totalSpend)))}</strong></td>
          <td class="base-number"><strong>${esc(pct(ratio(adsStrategy.totalSpend, adsStrategy.totalRev)))}</strong></td>
        </tr></tbody>
      </table></div>${adsStrategy.unmatched ? `<p class="client-note">${adsStrategy.unmatched} anúncios com Ads (${esc(cash(adsStrategy.unmatchedSpend))}) não constavam na Curva ABC do mês selecionado (verifique se o arquivo de Ads e a Curva ABC são do mesmo mês).</p>` : ''}` : '<div class="empty-state"><strong>Tabela por Curva A / B / C pendente</strong><p>Envie o arquivo de Ads (<em>Product Ads</em> / <em>Dados Gerais</em>) ao gerar o relatório ou adicione planilhas extras em <strong>Relatórios → Dados complementares para o Relatório Mensal</strong>.</p><button type="button" class="button button-secondary" data-mr-go-reports style="margin-top:8px">Ir para Relatórios</button></div>'}
    </section>`;

    content.innerHTML = s01 + s02 + s03 + s04 + s05 + s06 + s07;

    const lines = [
      `RELATÓRIO MENSAL — ${client.name} (${formatMonth(selectedMonth)} vs. ${vsShort})`,
      '',
      '01 · RESUMO CONSOLIDADO',
      `- GMV Total: ${cash(curRev)} (${gmvDelta !== null ? (gmvDelta >= 0 ? '+' : '') + pct(gmvDelta) : 'sem comparativo'})`,
      `- Pedidos: ${numInt(curOrders)} | Unidades: ${numInt(curM.units)} | Ticket Médio: ${cash(curTicket)}`,
      `- Investimento Ads: ${cash(curSpend)} | Receita Ads: ${cash(curM.attributed)} | ROAS: ${roasFmt(curM.roas)} | TACOS: ${pct(curM.tacos)}`,
      `- Taxa de Conversão: ${pct(curConv)}${ppDelta(curConv, prevConv) !== null ? ` (${ppDelta(curConv, prevConv) > 0 ? '+' : ''}${ppDelta(curConv, prevConv).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} p.p.)` : ''} | Participação Ads: ${pct(adsShare)}`,
      `- Qtd. Anúncios: ${numInt(basesInfo.total)} | Produtos com Venda: ${numInt(curSoldProds)}`,
      `- Destaque: ${highlightText}`,
      '',
      '02 · EVOLUÇÃO 6 MESES (GMV)',
      ...stacked.series.map(c => `- ${c.label}: ${cash(c.total)}`),
      '',
      '03 · PERFORMANCE POR OPERAÇÃO',
      ...storeRows.map(r => `- ${r.store.account} (${market(r.store.marketplace)}): GMV ${cash(r.cRev)} (${pct(r.share)}, var. ${r.growth !== null ? pct(r.growth) : '—'}) | Pedidos ${numInt(r.cOrd)} | Unid. ${numInt(r.cUni)} | Ads ${cash(r.cSp)} | ROAS ${roasFmt(r.cRoas)} | Conv. ${pct(r.cConv)}`),
      '',
      '06 · TOP 5 PRODUTOS',
      ...abcData.top5.map((p, i) => `${i + 1}. ${p.name} (${p.store.account}) — ${cash(p.revenue)} | ${numInt(p.units)} un. | ${pct(ratio(p.revenue, curRev))}`),
    ];
    if (adsStrategy) {
      lines.push('', '07 · ADS POR ESTRATÉGIA');
      for (const k of adsStrategy.keys) {
        const b = adsStrategy.buckets[k];
        lines.push(`- ${b.label}: Inv. ${cash(b.spend)} | Rec. ${cash(b.attributed)} | ROAS ${roasFmt(ratio(b.attributed, b.spend))} | TACOS ${pct(ratio(b.spend, b.rev))}`);
      }
      lines.push(`- Total Ads cruzado: Inv. ${cash(adsStrategy.totalSpend)} | Rec. ${cash(adsStrategy.totalAttr)} | ROAS ${roasFmt(ratio(adsStrategy.totalAttr, adsStrategy.totalSpend))} | TACOS ${pct(ratio(adsStrategy.totalSpend, adsStrategy.totalRev))}`);
    }
    lastReportText = lines.join('\n');
  }

  $('monthlyPeriod')?.addEventListener('change', e => {
    selectedMonth = e.target.value;
    render();
  });

  $('monthlyGoReports')?.addEventListener('click', openReportsComplements);
  $('monthlyContent')?.addEventListener('click', e => {
    if (e.target.closest('[data-mr-go-reports]')) openReportsComplements();
  });

  $('monthlyCopy')?.addEventListener('click', () => {
    if (!lastReportText) return toast('Nenhum dado mensal para copiar.');
    copy(lastReportText, 'Números do Relatório Mensal copiados!');
  });

  for (const ev of ['client-results-updated', 'account-profiles-changed', 'backup-restored', 'client-dashboard-updated', 'monthly-complements-updated']) {
    window.addEventListener(ev, render);
  }
  window.addEventListener('workspace-panel-changed', e => {
    if (e.detail === 'monthly') render();
  });

  render();
})();
