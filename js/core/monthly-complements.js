/* === js/core/monthly-complements.js === */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.MonthlyComplements = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CONV_KEY = 'marketplace.monthly-conv-v1';
  const SHOPEE_OV_KEY = 'marketplace.monthly-shopee-overview-v1';
  const COMPLEMENT_KEY = 'marketplace.monthly-complements-v1';
  const ADS_PRODUCTS_KEY = 'marketplace.monthly-ads-products-v1';

  const getStore = () => globalThis.MarketplaceUtils?.getStorage?.() || globalThis.LocalDatabase?.storage || globalThis.localStorage;
  const normText = v => globalThis.MarketplaceUtils
    ? globalThis.MarketplaceUtils.normalizeText(v)
    : String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const ratio = (a, b) => a === null || b === null || !Number.isFinite(a) || !Number.isFinite(b) || b === 0 ? null : a / b;

  function notify() {
    if (typeof globalThis.dispatchEvent === 'function' && typeof globalThis.Event === 'function') {
      globalThis.dispatchEvent(new globalThis.Event('monthly-complements-updated'));
    }
  }

  function readJson(key) {
    try {
      const store = getStore();
      return JSON.parse(store?.getItem(key) || '{}') || {};
    } catch (_) {
      return {};
    }
  }

  function writeJson(key, obj) {
    try {
      const store = getStore();
      store?.setItem(key, JSON.stringify(obj));
    } catch (_) {}
  }

  // --- Number & Date helpers ---

  const PT_MONTHS = {
    jan: '01', janeiro: '01', january: '01',
    fev: '02', fevereiro: '02', feb: '02', february: '02',
    mar: '03', marco: '03', march: '03',
    abr: '04', abril: '04', apr: '04', april: '04',
    mai: '05', maio: '05', may: '05',
    jun: '06', junho: '06', june: '06',
    jul: '07', julho: '07', july: '07',
    ago: '08', agosto: '08', aug: '08', august: '08',
    set: '09', setembro: '09', sep: '09', sept: '09', september: '09',
    out: '10', outubro: '10', oct: '10', october: '10',
    nov: '11', novembro: '11', november: '11',
    dez: '12', dezembro: '12', dec: '12', december: '12',
  };

  function parseNumberFlex(raw, { isPercent = false } = {}) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
    let s = String(raw ?? '').trim().replace(/R\$|BRL|%|\s/gi, '');
    if (!s || s === '-' || s === '—') return null;
    if (!isPercent && /^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const lc = s.lastIndexOf(','), ld = s.lastIndexOf('.');
    if (lc > ld) s = s.replace(/\./g, '').replace(',', '.');
    else if (ld > lc && lc >= 0) s = s.replace(/,/g, '');
    else if (lc >= 0) s = s.replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  }

  function parsePctFlex(raw) {
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw > 1 ? raw / 100 : raw;
    const s = String(raw ?? '').trim();
    if (!s || s === '-' || s === '—') return null;
    const hasPct = s.includes('%');
    const n = parseNumberFlex(s, { isPercent: true });
    if (n === null) return null;
    return hasPct || n > 1 ? n / 100 : n;
  }

  function parseDateToYm(raw) {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 30000 && raw < 70000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.round(raw) * 86400000);
      return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    }
    const s = String(raw ?? '').trim();
    if (!s) return '';
    const ymd = s.match(/(20\d{2})([-/_])(0[1-9]|1[0-2])\2(0[1-9]|[12]\d|3[01])/);
    if (ymd) return `${ymd[1]}-${ymd[3]}`;
    const dmy = s.match(/(0[1-9]|[12]\d|3[01])([-/_])(0[1-9]|1[0-2])\2(20\d{2})/);
    if (dmy) return `${dmy[4]}-${dmy[3]}`;
    const norm = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const ptFull = norm.match(/\b(\d{1,2})\s+de\s+([a-z]{3,10})\s+de\s+(20\d{2})\b/);
    if (ptFull && PT_MONTHS[ptFull[2]]) return `${ptFull[3]}-${PT_MONTHS[ptFull[2]]}`;
    const mon = norm.match(/\b(\d{1,2})[-/\s.]([a-z]{3,10})[-/\s.](20\d{2})\b/);
    if (mon && PT_MONTHS[mon[2]]) return `${mon[3]}-${PT_MONTHS[mon[2]]}`;
    const monYear = norm.match(/\b([a-z]{3,10})(?:\s+de\s+|[-/\s.])(20\d{2})\b/);
    if (monYear && PT_MONTHS[monYear[1]]) return `${monYear[2]}-${PT_MONTHS[monYear[1]]}`;
    const compact = s.match(/(20\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])/);
    if (compact) return `${compact[1]}-${compact[2]}`;
    return '';
  }

  function extractMlListingId(raw) {
    if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 100000) {
      return 'MLB' + raw.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 0 });
    }
    const s = String(raw ?? '').trim().toUpperCase();
    if (!s) return '';
    const mlb = s.match(/MLB\d{6,}/);
    if (mlb) return mlb[0];
    const compact = s.replace(/\s+/g, '');
    if (/^\d{6,}$/.test(compact)) return 'MLB' + compact;
    return '';
  }

  function normProductId(raw) {
    const s = String(raw ?? '').trim().toUpperCase();
    if (!s || s === '-' || /total/i.test(s)) return '';
    const mlMatch = s.match(/MLB\d{6,}/);
    return mlMatch ? mlMatch[0] : (s.replace(/\D+/g, '') || s);
  }

  function parseAbcClassValue(raw) {
    const s = normText(raw);
    if (s === 'a' || s === 'curva a') return 'A';
    if (s === 'b' || s === 'curva b') return 'B';
    if (s === 'c' || s === 'curva c') return 'C';
    if (s.includes('sem venda')) return 'S';
    return '';
  }

  // --- Storage: Manual Conversion ---

  function readConvStore() {
    return readJson(CONV_KEY);
  }

  function saveConvValue(clientId, ym, storeId, field, value) {
    if (!clientId || !ym || !storeId) return;
    const all = readConvStore();
    const k = `${clientId}|${ym}`;
    if (!all[k]) all[k] = {};
    if (!all[k][storeId]) all[k][storeId] = {};
    const parsed = String(value ?? '').trim() === '' ? null : Number(String(value).replace(/\./g, '').replace(',', '.'));
    all[k][storeId][field] = Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
    writeJson(CONV_KEY, all);
    notify();
  }

  function getConvEntry(clientId, ym, storeId) {
    if (!clientId || !ym || !storeId) return {};
    const all = readConvStore();
    return all[`${clientId}|${ym}`]?.[storeId] || {};
  }

  // --- Storage: Complements (Visits, Conversion, Orders, Listings, TikTok Products) ---

  function readComplementStore() {
    const cur = readJson(COMPLEMENT_KEY);
    const legacy = readJson(SHOPEE_OV_KEY);
    for (const [k, storesObj] of Object.entries(legacy)) {
      if (!cur[k]) cur[k] = {};
      for (const [sid, val] of Object.entries(storesObj || {})) {
        if (!cur[k][sid]) cur[k][sid] = { ...val, sources: val.sources || ['Shopee Visão Geral'] };
      }
    }
    return cur;
  }

  function saveComplement(clientId, ym, storeId, patch) {
    if (!clientId || !ym || !storeId) return;
    const all = readComplementStore();
    const k = `${clientId}|${ym}`;
    if (!all[k]) all[k] = {};
    const prev = all[k][storeId] || {};
    const merged = { ...prev };
    for (const [field, val] of Object.entries(patch || {})) {
      if (field === 'source' || field === 'sources') continue;
      if (val !== null && val !== undefined) merged[field] = val;
    }
    const sources = new Set([
      ...(Array.isArray(prev.sources) ? prev.sources : []),
      ...(Array.isArray(patch?.sources) ? patch.sources : []),
      ...(patch?.source ? [patch.source] : []),
    ]);
    merged.sources = [...sources];
    all[k][storeId] = merged;
    writeJson(COMPLEMENT_KEY, all);
    notify();
  }

  function getComplement(clientId, ym, storeId) {
    if (!clientId || !ym || !storeId) return null;
    const all = readComplementStore();
    return all[`${clientId}|${ym}`]?.[storeId] || null;
  }

  function clearComplement(clientId, storeId) {
    if (!clientId) return;
    for (const key of [COMPLEMENT_KEY, SHOPEE_OV_KEY]) {
      const all = readJson(key);
      for (const k of Object.keys(all)) {
        if (!k.startsWith(clientId + '|')) continue;
        if (storeId) {
          delete all[k][storeId];
          if (!Object.keys(all[k]).length) delete all[k];
        } else {
          delete all[k];
        }
      }
      writeJson(key, all);
    }
    notify();
  }

  // --- Storage: Ads by Product & Optional ABC Override (for Slide 07) ---

  function readAdsProductsStore() {
    return readJson(ADS_PRODUCTS_KEY);
  }

  function saveAdsProducts(clientId, ym, storeId, fileKey, entry) {
    if (!clientId || !ym || !storeId || !fileKey) return;
    const all = readAdsProductsStore();
    const k = `${clientId}|${ym}`;
    if (!all[k]) all[k] = {};
    if (!all[k][storeId]) all[k][storeId] = { files: {}, abc: {} };
    if (entry.type === 'abc') {
      all[k][storeId].abc[fileKey] = {
        classById: entry.classById,
        revByClass: entry.revByClass,
        rows: entry.rows,
        updatedAt: new Date().toISOString(),
      };
    } else {
      all[k][storeId].files[fileKey] = {
        items: entry.items, // [[id, spend, attributed], ...]
        rows: entry.rows,
        source: entry.source || fileKey,
        updatedAt: new Date().toISOString(),
      };
    }
    writeJson(ADS_PRODUCTS_KEY, all);
    notify();
  }

  function getAdsProductsForStores(clientId, ym, storeIds) {
    const merged = new Map();
    const abcClassById = new Map();
    const abcRevByClass = { A: 0, B: 0, C: 0, S: 0 };
    let hasAbcOverride = false;
    const sources = [];
    if (!clientId || !ym || !Array.isArray(storeIds)) {
      return { adsByProduct: merged, abcClassById, abcRevByClass, hasAbcOverride, sources };
    }
    const all = readAdsProductsStore();
    const bucket = all[`${clientId}|${ym}`] || {};
    for (const sid of storeIds) {
      const st = bucket[sid];
      if (!st) continue;
      for (const [fname, f] of Object.entries(st.files || {})) {
        for (const [id, spend, attr] of (f.items || [])) {
          if (!merged.has(id)) merged.set(id, { spend: 0, attributed: 0 });
          const cur = merged.get(id);
          cur.spend += Number(spend) || 0;
          cur.attributed += Number(attr) || 0;
        }
        sources.push({ storeId: sid, name: f.source || fname, rows: f.rows || 0, kind: 'ads' });
      }
      for (const [fname, a] of Object.entries(st.abc || {})) {
        hasAbcOverride = true;
        for (const [id, cls] of Object.entries(a.classById || {})) abcClassById.set(id, cls);
        abcRevByClass.A += Number(a.revByClass?.A) || 0;
        abcRevByClass.B += Number(a.revByClass?.B) || 0;
        abcRevByClass.C += Number(a.revByClass?.C) || 0;
        sources.push({ storeId: sid, name: fname, rows: a.rows || 0, kind: 'abc' });
      }
    }
    return { adsByProduct: merged, abcClassById, abcRevByClass, hasAbcOverride, sources };
  }

  function clearAdsProducts(clientId, storeId, ym = null) {
    if (!clientId) return;
    const all = readAdsProductsStore();
    for (const k of Object.keys(all)) {
      if (!k.startsWith(clientId + '|')) continue;
      if (ym && k !== `${clientId}|${ym}`) continue;
      if (storeId) {
        delete all[k][storeId];
        if (!Object.keys(all[k]).length) delete all[k];
      } else {
        delete all[k];
      }
    }
    writeJson(ADS_PRODUCTS_KEY, all);
    notify();
  }

  // --- Complement Workbook Parsers ---

  function extractShopeeOverviewBlocks(rows) {
    const blocks = [];
    for (let i = 0; i < rows.length; i++) {
      const normRow = (rows[i] || []).map(normText);
      const iDate = normRow.indexOf('data');
      const iSales = normRow.findIndex(h => h === 'vendas brl' || h === 'vendas');
      const iOrders = normRow.indexOf('pedidos');
      const iTicket = normRow.findIndex(h => h === 'vendas por pedido');
      const iClicks = normRow.findIndex(h => h === 'cliques por produto');
      const iVisits = normRow.indexOf('visitantes');
      const iConv = normRow.findIndex(h => h.includes('taxa de conversao'));
      if (iDate < 0 || iSales < 0 || iOrders < 0 || iConv < 0) continue;

      const next = rows[i + 1] || [];
      const rangeMatch = String(next[iDate] ?? '').trim().match(/(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2})\/(\d{2})\/(\d{4})/);
      if (rangeMatch) {
        const ym = `${rangeMatch[3]}-${rangeMatch[2]}`;
        const sales = parseNumberFlex(next[iSales]);
        const orders = parseNumberFlex(next[iOrders]);
        const ticket = iTicket >= 0 ? parseNumberFlex(next[iTicket]) : ratio(sales, orders);
        const clicks = iClicks >= 0 ? parseNumberFlex(next[iClicks]) : null;
        const visits = iVisits >= 0 ? parseNumberFlex(next[iVisits]) : null;
        const conversion = parsePctFlex(next[iConv]);
        if (orders !== null) {
          blocks.push({
            ym,
            sales,
            orders: Math.round(orders),
            ticket,
            clicks: clicks !== null ? Math.round(clicks) : null,
            visits: visits !== null ? Math.round(visits) : null,
            conversion,
          });
        }
      }
    }
    return blocks;
  }

  function parseShopeeOverviewWorkbook(wb) {
    const X = globalThis.XLSX;
    if (!X || !wb?.SheetNames) return null;
    const pagoName = wb.SheetNames.find(n => normText(n) === 'produto pago');
    if (pagoName) {
      const rows = X.utils.sheet_to_json(wb.Sheets[pagoName], { header: 1, defval: '' });
      const blocks = extractShopeeOverviewBlocks(rows);
      if (blocks.length) return { ...blocks[0], sheetUsed: 'Produto Pago', source: 'Shopee Visão Geral' };
    }
    const allBlocks = [];
    for (const name of wb.SheetNames) {
      const rows = X.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
      const blocks = extractShopeeOverviewBlocks(rows);
      for (const b of blocks) allBlocks.push({ ...b, sheetUsed: name, source: 'Shopee Visão Geral' });
    }
    if (!allBlocks.length) return null;
    if (allBlocks.length >= 2 && allBlocks[0].ym === allBlocks[1].ym) {
      return { ...allBlocks[1], sheetUsed: 'Produto Pago', source: 'Shopee Visão Geral' };
    }
    return allBlocks[0];
  }

  function parseTikTokKeyMetricsWorkbook(wb, filename) {
    const X = globalThis.XLSX;
    if (!X || !wb?.SheetNames) return null;
    for (const name of wb.SheetNames) {
      const rows = X.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
      let ym = '';
      for (let i = 0; i < Math.min(rows.length, 10); i++) {
        const line = (rows[i] || []).map(c => String(c ?? '')).join(' ');
        if (/data\s+d[ae]\s+an[aá]lise/i.test(line)) {
          ym = parseDateToYm(line);
          if (ym) break;
        }
      }
      for (let i = 0; i < Math.min(rows.length, 20); i++) {
        const normRow = (rows[i] || []).map(normText);
        const iGmv = normRow.indexOf('gmv');
        const iOrders = normRow.indexOf('pedidos');
        const iVisits = normRow.findIndex(h => h === 'visitantes' || h === 'visitas');
        const iConv = normRow.findIndex(h => h === 'taxa de conversao' || h.includes('taxa de conversao'));
        const iAov = normRow.findIndex(h => h === 'aov' || h === 'valor medio do pedido' || h === 'ticket medio');
        if (iGmv < 0 || (iVisits < 0 && iConv < 0)) continue;

        let totalRow = null;
        for (let r = i + 1; r < Math.min(rows.length, i + 6); r++) {
          const c0 = normText(rows[r]?.[0]);
          if (c0.includes('valor total') || c0 === 'total') { totalRow = rows[r]; break; }
        }
        if (!totalRow) totalRow = rows[i + 1];
        if (!totalRow) continue;

        const sales = parseNumberFlex(totalRow[iGmv]);
        const orders = iOrders >= 0 ? parseNumberFlex(totalRow[iOrders]) : null;
        const visits = iVisits >= 0 ? parseNumberFlex(totalRow[iVisits]) : null;
        const conversion = iConv >= 0 ? parsePctFlex(totalRow[iConv]) : (visits && visits > 0 && orders !== null ? orders / visits : null);
        const ticket = iAov >= 0 ? parseNumberFlex(totalRow[iAov]) : ratio(sales, orders);
        const finalYm = ym || parseDateToYm(filename);
        if (finalYm && (conversion !== null || visits !== null || orders !== null)) {
          return {
            ym: finalYm,
            sales,
            orders: orders !== null ? Math.round(orders) : null,
            ticket,
            visits: visits !== null ? Math.round(visits) : null,
            conversion,
            source: 'TikTok Key Metrics',
          };
        }
      }
    }
    return null;
  }

  function parseTikTokProductsWorkbook(wb, filename) {
    const X = globalThis.XLSX;
    if (!X || !wb?.SheetNames) return null;
    for (const name of wb.SheetNames) {
      const rows = X.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
      let ym = '';
      for (let i = 0; i < Math.min(rows.length, 10); i++) {
        const line = (rows[i] || []).map(c => String(c ?? '')).join(' ');
        if (/data\s+d[ae]\s+an[aá]lise/i.test(line)) {
          ym = parseDateToYm(line);
          if (ym) break;
        }
      }
      let headerIdx = -1, nameCol = -1, idCol = -1, gmvCol = -1, unitsCol = -1;
      for (let i = 0; i < Math.min(rows.length, 15); i++) {
        const normRow = (rows[i] || []).map(normText);
        const iName = normRow.findIndex(h => h === 'nome do produto' || h === 'produto');
        const iId = normRow.findIndex(h => h === 'id de produto' || h === 'id do produto' || h === 'product id');
        const iGmv = normRow.indexOf('gmv');
        const iUnits = normRow.findIndex(h => h === 'itens vendidos' || h === 'unidades vendidas' || h === 'unidades');
        if (iName >= 0 && iId >= 0 && iGmv >= 0) {
          headerIdx = i; nameCol = iName; idCol = iId; gmvCol = iGmv; unitsCol = iUnits;
          break;
        }
      }
      if (headerIdx < 0) continue;

      const products = [];
      const seenIds = new Set();
      let soldCount = 0;
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const row = rows[r] || [];
        const rawName = String(row[nameCol] ?? '').trim();
        const rawId = row[idCol];
        const idStr = typeof rawId === 'number' && Number.isFinite(rawId)
          ? rawId.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 0 })
          : String(rawId ?? '').trim();
        if (!rawName && !idStr) continue;
        if (/^total$/i.test(rawName) || /^valor total$/i.test(rawName)) continue;
        const gmv = parseNumberFlex(row[gmvCol]) ?? 0;
        const units = unitsCol >= 0 ? (parseNumberFlex(row[unitsCol]) ?? 0) : 0;
        const key = idStr || rawName;
        if (seenIds.has(key)) continue;
        seenIds.add(key);
        if (gmv > 0) soldCount++;
        products.push([idStr, '', rawName || idStr, gmv, Math.round(units), false]);
      }
      const finalYm = ym || parseDateToYm(filename);
      if (finalYm && products.length) {
        return {
          ym: finalYm,
          listingsCount: products.length,
          soldCount,
          products,
          source: 'TikTok Produtos',
        };
      }
    }
    return null;
  }

  function parseMlComplementWorkbook(wb, filename, fallbackYm) {
    const X = globalThis.XLSX;
    if (!X || !wb?.SheetNames) return null;
    for (const name of wb.SheetNames) {
      const rows = X.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: '' });
      let headerIdx = -1, idCol = -1, visitsCol = -1, convCol = -1, ordersCol = -1, dateCol = -1, bestScore = -1;
      for (let i = 0; i < Math.min(rows.length, 60); i++) {
        const normRow = (rows[i] || []).map(normText);
        const iId = normRow.findIndex(h => ['# de anuncio', 'n o de anuncio', 'codigo do anuncio', 'id do anuncio', 'id de anuncio', 'anuncio'].includes(h));
        const iVis = normRow.findIndex(h => ['visitas', 'visitantes', 'visualizacoes', 'visitas unicas'].includes(h));
        const iConv = normRow.findIndex(h => ['taxa de conversao', 'conversao', 'conversao de visitas em vendas'].includes(h));
        const iOrd = normRow.findIndex(h => ['vendas', 'pedidos', 'quantidade de vendas', 'vendas brutas'].includes(h));
        const iDate = normRow.findIndex(h => ['desde', 'data', 'periodo'].includes(h));
        const valid = (iVis >= 0 || iConv >= 0) || (iId >= 0 && (iVis >= 0 || iConv >= 0 || iDate >= 0));
        if (!valid) continue;
        const score = (iId >= 0 ? 4 : 0) + (iVis >= 0 ? 2 : 0) + (iOrd >= 0 ? 2 : 0) + (iConv >= 0 ? 2 : 0) + (iDate >= 0 ? 1 : 0);
        if (score > bestScore) {
          bestScore = score;
          headerIdx = i; idCol = iId; visitsCol = iVis; convCol = iConv; ordersCol = iOrd; dateCol = iDate;
        }
      }
      if (headerIdx < 0) continue;

      let ym = '';
      for (let i = 0; i < headerIdx; i++) {
        const line = (rows[i] || []).map(c => String(c ?? '')).join(' ');
        const found = parseDateToYm(line);
        if (found) { ym = found; break; }
      }
      const mlbIds = new Set();
      const visitsByListingId = new Map();
      let noIdVisitsSum = 0, hasVisits = false;
      let ordersSum = 0, hasOrders = false;
      const convVals = [];
      for (let r = headerIdx + 1; r < rows.length; r++) {
        const row = rows[r] || [];
        if (!ym && dateCol >= 0) ym = parseDateToYm(row[dateCol]);
        const listingId = idCol >= 0 ? extractMlListingId(row[idCol]) : '';
        if (listingId) mlbIds.add(listingId);
        if (visitsCol >= 0) {
          const v = parseNumberFlex(row[visitsCol]);
          if (v !== null && v >= 0) {
            hasVisits = true;
            if (listingId) visitsByListingId.set(listingId, Math.max(visitsByListingId.get(listingId) || 0, v));
            else noIdVisitsSum += v;
          }
        }
        if (ordersCol >= 0) {
          const o = parseNumberFlex(row[ordersCol]);
          if (o !== null && o >= 0) { ordersSum += o; hasOrders = true; }
        }
        if (convCol >= 0) {
          const c = parsePctFlex(row[convCol]);
          if (c !== null && c >= 0) convVals.push(c);
        }
      }
      let visitsSum = noIdVisitsSum;
      for (const v of visitsByListingId.values()) visitsSum += v;
      const finalYm = ym || parseDateToYm(filename) || fallbackYm || '';
      const conversion = (hasVisits && visitsSum > 0 && hasOrders && ordersSum > 0)
        ? ordersSum / visitsSum
        : (convVals.length ? convVals.reduce((a, b) => a + b, 0) / convVals.length : null);
      if (finalYm && (hasVisits || conversion !== null || mlbIds.size > 0)) {
        return {
          ym: finalYm,
          orders: hasOrders ? Math.round(ordersSum) : null,
          visits: hasVisits ? Math.round(visitsSum) : null,
          conversion,
          listingsCount: mlbIds.size > 0 ? mlbIds.size : null,
          source: 'ML Complemento',
        };
      }
    }
    return null;
  }

  function parseComplementWorkbook(wb, marketplace, filename, fallbackYm) {
    if (marketplace === 'shopee') return parseShopeeOverviewWorkbook(wb);
    if (marketplace === 'tiktok-shop') return parseTikTokKeyMetricsWorkbook(wb, filename) || parseTikTokProductsWorkbook(wb, filename);
    if (marketplace === 'mercado-livre') return parseMlComplementWorkbook(wb, filename, fallbackYm);
    return parseShopeeOverviewWorkbook(wb)
      || parseTikTokKeyMetricsWorkbook(wb, filename)
      || parseTikTokProductsWorkbook(wb, filename)
      || parseMlComplementWorkbook(wb, filename, fallbackYm);
  }

  // --- Ads-by-Product & ABC Override Parser (from matrix or workbook) ---

  function extractAdsProductsFromRows(rows, fallbackYm = '', filename = '') {
    const findExactCol = (normRow, aliases) => {
      for (const k of aliases) {
        const idx = normRow.indexOf(k);
        if (idx >= 0) return idx;
      }
      return -1;
    };
    let periodYm = '';
    for (let i = 0; i < Math.min(rows.length, 10); i++) {
      const c0 = normText(rows[i]?.[0]);
      if (c0 === 'periodo') {
        const m = String(rows[i]?.[1] || '').match(/(\d{2})\/(\d{2})\/(\d{4})/);
        if (m) periodYm = `${m[3]}-${m[2]}`;
      }
    }
    let headerIdx = -1, idCol = -1, spendCol = -1, revCol = -1, dateCol = -1;
    for (let i = 0; i < Math.min(rows.length, 60); i++) {
      const normRow = (rows[i] || []).map(normText);
      const iId = findExactCol(normRow, ['id do produto', 'id do item', 'id do anuncio', 'codigo do anuncio', 'n o de anuncio', 'item id', 'product id', 'id de anuncio']);
      const iSp = findExactCol(normRow, ['despesas', 'investimento moeda local', 'investimento', 'custo', 'gasto', 'gastos', 'expense', 'spend']);
      const iRv = findExactCol(normRow, ['gmv', 'receita moeda local', 'receita bruta loja atual', 'receita atribuida', 'receita', 'vendas por publicidade', 'vendas brl', 'vendas r', 'vendas']);
      if (iId >= 0 && iSp >= 0 && iRv >= 0) {
        headerIdx = i; idCol = iId; spendCol = iSp; revCol = iRv;
        dateCol = findExactCol(normRow, ['desde', 'data', 'periodo']);
        break;
      }
    }
    if (headerIdx < 0) return null;
    const map = new Map();
    let matchedRows = 0;
    for (let r = headerIdx + 1; r < rows.length; r++) {
      const row = rows[r] || [];
      if (!periodYm && dateCol >= 0) periodYm = parseDateToYm(row[dateCol]);
      const id = normProductId(row[idCol]);
      if (!id) continue;
      const spend = parseNumberFlex(row[spendCol]);
      const attr = parseNumberFlex(row[revCol]);
      if (spend === null && attr === null) continue;
      if (!map.has(id)) map.set(id, { spend: 0, attributed: 0 });
      const cur = map.get(id);
      cur.spend += spend || 0;
      cur.attributed += attr || 0;
      matchedRows++;
    }
    if (!map.size) return null;
    const ym = periodYm || parseDateToYm(filename) || fallbackYm || '';
    const items = [...map.entries()].map(([id, v]) => [id, Math.round(v.spend * 100) / 100, Math.round(v.attributed * 100) / 100]);
    return { type: 'ads', ym, items, rows: matchedRows };
  }

  function parseAdsOrAbcWorkbook(wb, filename, fallbackYm = '') {
    const X = globalThis.XLSX;
    if (!X || !wb?.SheetNames) return null;
    let periodYm = '';
    const combined = new Map();
    let totalRows = 0;

    for (const sheetName of wb.SheetNames) {
      const rows = X.utils.sheet_to_json(wb.Sheets[sheetName], { header: 1, defval: '' });

      // 1. Check for exported Curva ABC
      let abcHeader = -1, abcIdCol = -1, abcClsCol = -1, abcRevCol = -1;
      for (let i = 0; i < Math.min(rows.length, 15); i++) {
        const normRow = (rows[i] || []).map(normText);
        const iId = normRow.findIndex(h => ['id do item', 'id do produto', 'id do anuncio', 'n o de anuncio', 'codigo do anuncio', 'id de anuncio'].some(k => h === k || h.includes(k)));
        const iCls = normRow.findIndex(h => h === 'curva abc' || h === 'classe abc' || h === 'curva');
        const iRev = normRow.findIndex(h => h === 'faturamento' || h.includes('faturamento'));
        if (iId >= 0 && iCls >= 0) {
          abcHeader = i; abcIdCol = iId; abcClsCol = iCls; abcRevCol = iRev;
          break;
        }
      }
      if (abcHeader >= 0) {
        const classById = {};
        const revByClass = { A: 0, B: 0, C: 0, S: 0 };
        let abcRows = 0;
        for (let r = abcHeader + 1; r < rows.length; r++) {
          const row = rows[r] || [];
          const cls = parseAbcClassValue(row[abcClsCol]);
          const id = normProductId(row[abcIdCol]);
          if (!id || !cls) continue;
          classById[id] = cls;
          const rev = abcRevCol >= 0 ? parseNumberFlex(row[abcRevCol]) : null;
          if (rev !== null && rev > 0 && revByClass[cls] !== undefined) revByClass[cls] += rev;
          abcRows++;
        }
        if (abcRows > 0) {
          return { type: 'abc', ym: parseDateToYm(filename) || fallbackYm || '', classById, revByClass, rows: abcRows };
        }
      }

      // 2. Check for Ads-by-product
      const ads = extractAdsProductsFromRows(rows, fallbackYm, filename);
      if (ads) {
        if (!periodYm && ads.ym) periodYm = ads.ym;
        totalRows += ads.rows;
        for (const [id, sp, at] of ads.items) {
          if (!combined.has(id)) combined.set(id, { spend: 0, attributed: 0 });
          const cur = combined.get(id);
          cur.spend += sp;
          cur.attributed += at;
        }
      }
    }
    if (!combined.size) return null;
    const items = [...combined.entries()].map(([id, v]) => [id, Math.round(v.spend * 100) / 100, Math.round(v.attributed * 100) / 100]);
    return { type: 'ads', ym: periodYm || parseDateToYm(filename) || fallbackYm || '', items, rows: totalRows };
  }

  async function readWorkbookFile(file) {
    const X = globalThis.XLSX;
    const isText = /\.(csv|tsv|txt)$/i.test(file.name || '');
    if (isText) {
      const text = await file.text();
      return X.read(text, { type: 'string', raw: true });
    }
    const buf = await file.arrayBuffer();
    return X.read(buf, { type: 'array', raw: true });
  }

  return {
    CONV_KEY,
    SHOPEE_OV_KEY,
    COMPLEMENT_KEY,
    ADS_PRODUCTS_KEY,
    parseNumberFlex,
    parsePctFlex,
    parseDateToYm,
    extractMlListingId,
    normProductId,
    parseAbcClassValue,
    readConvStore,
    saveConvValue,
    getConvEntry,
    readComplementStore,
    saveComplement,
    getComplement,
    clearComplement,
    readAdsProductsStore,
    saveAdsProducts,
    getAdsProductsForStores,
    clearAdsProducts,
    parseShopeeOverviewWorkbook,
    parseTikTokKeyMetricsWorkbook,
    parseTikTokProductsWorkbook,
    parseMlComplementWorkbook,
    parseComplementWorkbook,
    extractAdsProductsFromRows,
    parseAdsOrAbcWorkbook,
    readWorkbookFile,
  };
});
